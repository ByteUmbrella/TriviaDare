import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  Alert,
  Platform,
  Dimensions,
  ActivityIndicator,
  StyleSheet,
  Animated,
  TextInput,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import revenueCatManager from './RevenueCatManager';
import packService from '../Services/PackService';
import PromoCodeManager from './PromoCode';
import { useFirebase } from './multiplayer/FirebaseContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const ADMIN_LOOKUP_PIN = __DEV__ ? '0000' : '5639';

const ARCADE = {
  bgDeep: '#12082E',
  bgSurface: '#1B0D42',
  bgCard: '#231154',
  bgElevated: '#2D176B',
  gold: '#FFD700',
  cyan: '#00E5FF',
  magenta: '#FF2E93',
  mint: '#00F5A0',
  amber: '#FF9E00',
  textPrimary: '#FFFFFF',
  textMuted: '#C4B5FD',
};

const StoreScreen = ({
  navigation,
  isModal = false,
  onRestorePurchases,
  onRegisterSecretTap,
}) => {
  const { user, isAuthenticated, unlockedPacks, grantUnlockedPack } = useFirebase();

  const [currentTab, setCurrentTab] = useState('trivia');
  const [filterMode, setFilterMode] = useState('all');
  const [searchText, setSearchText] = useState('');
  const [loadingPurchases, setLoadingPurchases] = useState({});
  const [triviaCatalog, setTriviaCatalog] = useState([]);
  const [dareCatalog, setDareCatalog] = useState([]);
  const [purchasedPacks, setPurchasedPacks] = useState([]);
  const [purchasedDares, setPurchasedDares] = useState([]);
  const [everythingBundlePurchased, setEverythingBundlePurchased] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedPack, setExpandedPack] = useState(null);
  const [suggestionOffset, setSuggestionOffset] = useState(0);

  const [isProcessingPurchase, setIsProcessingPurchase] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  const [showComingSoonModal, setShowComingSoonModal] = useState(false);
  const [comingSoonPack, setComingSoonPack] = useState(null);
  const [showComingSoonSection, setShowComingSoonSection] = useState(false);

  const [subscriptionStatus, setSubscriptionStatus] = useState({
    isActive: false,
    hasSubscription: false,
    expiryDate: null,
    daysRemaining: 0,
  });
  const [isLoadingSubscription, setIsLoadingSubscription] = useState(false);
  const [showSubscriptionDetails, setShowSubscriptionDetails] = useState(false);

  const [promoCode, setPromoCode] = useState('');
  const [isRedeemingPromo, setIsRedeemingPromo] = useState(false);
  const [showPromoSection, setShowPromoSection] = useState(false);

  const secretTapCountRef = useRef(0);
  const secretTapTimerRef = useRef(null);
  const scrollViewRef = useRef(null);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [adminPromoData, setAdminPromoData] = useState(null);
  const [lookupPinInput, setLookupPinInput] = useState('');
  const [lookupUnlocked, setLookupUnlocked] = useState(false);
  const [lookupSearch, setLookupSearch] = useState('');
  const [devMockEnabled, setDevMockEnabled] = useState(revenueCatManager.isDevMockEnabled());

  const spinAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 2400,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [spinAnim]);

  useEffect(() => {
    loadPurchaseStates();
  }, [unlockedPacks]);

  useEffect(() => {
    return () => {
      if (secretTapTimerRef.current) clearTimeout(secretTapTimerRef.current);
    };
  }, []);

  const loadPurchaseStates = async () => {
    try {
      setIsLoading(true);
      await packService.syncManifest().catch(() => {});

      if (!revenueCatManager.isInitialized) {
        await revenueCatManager.initialize(user && !user.isAnonymous ? user.uid : null);
      }

      const [allTrivia, allDares, triviaList, daresList, bundleOwned, subStatus] =
        await Promise.all([
          packService.getAvailablePacks({ packType: 'trivia', tier: 'Premium' }),
          packService.getAvailablePacks({ packType: 'dares' }),
          revenueCatManager.getPurchasedPacks(unlockedPacks),
          revenueCatManager.getPurchasedDaresPacks(unlockedPacks),
          revenueCatManager.isPurchased(revenueCatManager.PRODUCT_IDS.EVERYTHING_BUNDLE),
          revenueCatManager.getSubscriptionStatus(),
        ]);

      setTriviaCatalog(allTrivia || []);
      setDareCatalog(allDares || []);
      setPurchasedPacks(triviaList || []);
      setPurchasedDares(daresList || []);
      setEverythingBundlePurchased(Boolean(bundleOwned));
      setSubscriptionStatus(
        subStatus || { isActive: false, hasSubscription: false, expiryDate: null, daysRemaining: 0 }
      );
    } catch (error) {
      if (__DEV__) console.error('Error loading purchase states:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const clearPurchaseLoading = (key) => {
    setLoadingPurchases((prev) => ({ ...prev, [key]: false }));
    if (Platform.OS === 'android') setIsProcessingPurchase(false);
  };

  const handlePurchase = async (packId, packType = 'trivia') => {
    try {
      if (packType === 'bundle') {
        setLoadingPurchases((prev) => ({ ...prev, [packId]: true }));
        if (Platform.OS === 'android') setIsProcessingPurchase(true);

        const started = await revenueCatManager.purchaseProductWithCallback(
          revenueCatManager.PRODUCT_IDS.EVERYTHING_BUNDLE,
          async (result) => {
            setLoadingPurchases((prev) => ({ ...prev, [packId]: false }));
            if (result?.success) {
              if (Platform.OS === 'android') {
                setTimeout(async () => {
                  await loadPurchaseStates();
                  setIsProcessingPurchase(false);
                }, 700);
              } else {
                await loadPurchaseStates();
              }
            } else if (Platform.OS === 'android') {
              setIsProcessingPurchase(false);
            }
          }
        );

        if (!started) clearPurchaseLoading(packId);
        return;
      }

      if (!isAuthenticated || !user || user.isAnonymous) {
        Alert.alert(
          'Sign In Required',
          'Sign in to your TriviaDARE account before unlocking a pack so it syncs permanently across all your devices.',
          [
            { text: 'Cancel', style: 'cancel' },
            ...(navigation ? [{ text: 'Sign In', onPress: () => navigation.navigate('SignIn') }] : []),
          ]
        );
        return;
      }

      setLoadingPurchases((prev) => ({ ...prev, [packId]: true }));
      if (Platform.OS === 'android') setIsProcessingPurchase(true);

      const started = await revenueCatManager.purchasePackCredit(packId, packType, {
        uid: user.uid,
        grantPackCallback: grantUnlockedPack,
        onComplete: async (result) => {
          setLoadingPurchases((prev) => ({ ...prev, [packId]: false }));
          if (result?.success) {
            if (Platform.OS === 'android') {
              setTimeout(async () => {
                await loadPurchaseStates();
                setIsProcessingPurchase(false);
              }, 700);
            } else {
              await loadPurchaseStates();
            }
          } else if (Platform.OS === 'android') {
            setIsProcessingPurchase(false);
          }
        },
      });

      if (!started) clearPurchaseLoading(packId);
    } catch (error) {
      if (__DEV__) console.error('Purchase error:', error);
      clearPurchaseLoading(packId);
      Alert.alert('Purchase Error', 'Something went wrong. Please try again.');
    }
  };

  const handleSubscriptionPurchase = async () => {
    try {
      setIsLoadingSubscription(true);
      if (Platform.OS === 'android') setIsProcessingPurchase(true);

      const started = await revenueCatManager.purchaseProductWithCallback(
        revenueCatManager.PRODUCT_IDS.SUBSCRIPTION_MONTHLY,
        async (result) => {
          setIsLoadingSubscription(false);
          if (result?.success) {
            if (Platform.OS === 'android') {
              setTimeout(async () => {
                await loadPurchaseStates();
                setIsProcessingPurchase(false);
              }, 700);
            } else {
              await loadPurchaseStates();
            }
          } else if (Platform.OS === 'android') {
            setIsProcessingPurchase(false);
          }
        }
      );

      if (!started) {
        setIsLoadingSubscription(false);
        if (Platform.OS === 'android') setIsProcessingPurchase(false);
      }
    } catch (error) {
      if (__DEV__) console.error('Subscription purchase error:', error);
      setIsLoadingSubscription(false);
      if (Platform.OS === 'android') setIsProcessingPurchase(false);
      Alert.alert('Subscription Error', 'Unable to start subscription.');
    }
  };

  const handleRestore = async () => {
    if (isRestoring) return;
    setIsRestoring(true);
    try {
      if (onRestorePurchases) {
        await onRestorePurchases();
      } else {
        await revenueCatManager.restorePurchases();
      }
      await loadPurchaseStates();
      Alert.alert('Purchases Restored', 'Your unlocked packs and pass status are up to date.');
    } catch {
      Alert.alert('Restore Failed', 'Could not restore purchases right now.');
    } finally {
      setIsRestoring(false);
    }
  };

  const handleRedeemPromoCode = async () => {
    if (!promoCode.trim()) {
      Alert.alert('Enter Code', 'Please enter a promo code first.');
      return;
    }
    if (!isAuthenticated || !user || user.isAnonymous) {
      Alert.alert('Sign In Required', 'Sign in to redeem a promo code to your account.');
      return;
    }
    setIsRedeemingPromo(true);
    try {
      const result = await PromoCodeManager.redeemPromoCode(promoCode, user);
      if (result?.success) {
        Alert.alert('Unlocked!', `${result.packName} is now synced to your account.`);
        setPromoCode('');
        setShowPromoSection(false);
        await loadPurchaseStates();
      } else {
        Alert.alert('Invalid Code', result?.error || 'Could not redeem promo code.');
      }
    } finally {
      setIsRedeemingPromo(false);
    }
  };

  const handleSecretTap = useCallback(async () => {
    if (secretTapTimerRef.current) clearTimeout(secretTapTimerRef.current);
    secretTapTimerRef.current = setTimeout(() => {
      secretTapCountRef.current = 0;
    }, 2500);

    const next = secretTapCountRef.current + 1;
    if (next >= 7) {
      secretTapCountRef.current = 0;
      const status = await PromoCodeManager.getPromoUnlockStatus();
      setAdminPromoData({ status });
      setDevMockEnabled(revenueCatManager.isDevMockEnabled());
      setShowAdminPanel(true);
      requestAnimationFrame(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      });
    } else {
      secretTapCountRef.current = next;
    }
  }, []);

  useEffect(() => {
    onRegisterSecretTap?.(handleSecretTap);
  }, [handleSecretTap, onRegisterSecretTap]);

  const handleUnlockLookupPin = () => {
    if (lookupPinInput.trim() === ADMIN_LOOKUP_PIN) {
      setLookupUnlocked(true);
      setLookupPinInput('');
    } else {
      Alert.alert('Invalid Code', 'Admin lookup PIN did not match.');
    }
  };

  const lookupRows = useMemo(() => {
    if (!lookupUnlocked) return [];
    const q = lookupSearch.trim().toLowerCase();
    return PromoCodeManager.getPromoCodesForLookup(true).filter(
      (item) =>
        !q ||
        item.packName.toLowerCase().includes(q) ||
        item.standardCode.toLowerCase().includes(q) ||
        item.alwaysCode.toLowerCase().includes(q)
    );
  }, [lookupUnlocked, lookupSearch]);

  const ownedCount = useMemo(() => {
    const enabledTrivia = triviaCatalog.filter((p) => p.enabled !== false && p.hide !== 'coming_soon');
    const triviaOwned = enabledTrivia.filter((p) => purchasedPacks.includes(p.id)).length;
    const daresOwned = dareCatalog.filter((p) => purchasedDares.includes(p.id)).length;
    return {
      triviaOwned,
      triviaTotal: enabledTrivia.length,
      daresOwned,
      daresTotal: dareCatalog.length,
    };
  }, [triviaCatalog, dareCatalog, purchasedPacks, purchasedDares]);

  const ownsEverything = useMemo(() => {
    if (everythingBundlePurchased || subscriptionStatus.isActive) return true;
    const totalAvailable = ownedCount.triviaTotal + ownedCount.daresTotal;
    if (totalAvailable === 0) return false;
    return (
      ownedCount.triviaOwned >= ownedCount.triviaTotal &&
      ownedCount.daresOwned >= ownedCount.daresTotal
    );
  }, [everythingBundlePurchased, subscriptionStatus.isActive, ownedCount]);

  const unownedPool = useMemo(() => {
    if (ownsEverything) return [];
    const unownedTrivia = triviaCatalog
      .filter((p) => p.enabled !== false && p.hide !== 'coming_soon' && !purchasedPacks.includes(p.id))
      .map((p) => ({ ...p, packType: 'trivia' }));
    const unownedDares = dareCatalog
      .filter((p) => !purchasedDares.includes(p.id))
      .map((p) => ({ ...p, packType: 'dares' }));
    const activePool = currentTab === 'trivia' ? unownedTrivia : unownedDares;
    return activePool.length > 0 ? activePool : [...unownedTrivia, ...unownedDares];
  }, [ownsEverything, currentTab, triviaCatalog, dareCatalog, purchasedPacks, purchasedDares]);

  const suggestedPack = useMemo(() => {
    if (unownedPool.length === 0) return null;
    return unownedPool[suggestionOffset % unownedPool.length];
  }, [unownedPool, suggestionOffset]);

  const visiblePacks = useMemo(() => {
    const source = currentTab === 'trivia' ? triviaCatalog : dareCatalog;
    const ownedIds = currentTab === 'trivia' ? purchasedPacks : purchasedDares;
    const q = searchText.trim().toLowerCase();

    return source
      .filter((pack) => {
        const isOwned =
          ownedIds.includes(pack.id) || everythingBundlePurchased || subscriptionStatus.isActive;
        const isComingSoon =
          currentTab === 'trivia' &&
          (pack.enabled === false || pack.hide === 'coming_soon') &&
          !ownedIds.includes(pack.id);
        if (isComingSoon) return false;
        if (filterMode === 'owned' && !isOwned) return false;
        if (filterMode === 'unowned' && isOwned) return false;
        if (!q) return true;
        return (
          pack.name?.toLowerCase().includes(q) ||
          pack.description?.toLowerCase().includes(q) ||
          pack.category?.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (ownedIds.includes(a.id) ? 1 : 0) - (ownedIds.includes(b.id) ? 1 : 0));
  }, [
    currentTab,
    triviaCatalog,
    dareCatalog,
    purchasedPacks,
    purchasedDares,
    everythingBundlePurchased,
    subscriptionStatus.isActive,
    filterMode,
    searchText,
  ]);

  const comingSoonPacks = useMemo(() => {
    if (currentTab !== 'trivia') return [];
    return triviaCatalog.filter(
      (pack) =>
        (pack.enabled === false || pack.hide === 'coming_soon') &&
        !purchasedPacks.includes(pack.id)
    );
  }, [currentTab, triviaCatalog, purchasedPacks]);

  if (isLoading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={ARCADE.gold} />
        <Text style={styles.loadingText}>Loading Arcade Store...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.root, isModal && styles.modalRoot]}>
      {Platform.OS === 'android' && isProcessingPurchase && (
        <View style={styles.processingOverlay}>
          <Animated.View
            style={{
              transform: [
                {
                  rotate: spinAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '360deg'],
                  }),
                },
              ],
            }}
          >
            <Ionicons name="diamond" size={38} color={ARCADE.gold} />
          </Animated.View>
          <Text style={styles.processingTitle}>Processing Purchase...</Text>
          <Text style={styles.processingSub}>Unlocking your party decks.</Text>
        </View>
      )}

      <ScrollView
        ref={scrollViewRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {!isModal && (
          <View style={styles.standaloneHeader}>
            <TouchableOpacity
              onPress={handleSecretTap}
              activeOpacity={0.85}
              style={styles.standaloneHeaderBtn}
            >
              <Ionicons name="cart" size={18} color={ARCADE.gold} />
              <Text style={styles.standaloneHeaderTitle}>Store</Text>
            </TouchableOpacity>
          </View>
        )}

        {!ownsEverything && suggestedPack && (
          <View style={styles.heroCard}>
            <LinearGradient
              colors={[ARCADE.bgElevated, ARCADE.bgCard]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroGradient}
            >
              <View style={styles.heroTopRow}>
                <View style={styles.heroTitleBlock}>
                  <Text style={styles.heroEyebrow}>
                    NEXT PICK FOR YOU • {ownedCount.triviaOwned + ownedCount.daresOwned}/
                    {ownedCount.triviaTotal + ownedCount.daresTotal} OWNED
                  </Text>
                  <Text style={styles.heroTitle} numberOfLines={1}>
                    {suggestedPack.name}
                  </Text>
                </View>

                <View style={styles.heroActions}>
                  {unownedPool.length > 1 && (
                    <TouchableOpacity
                      style={styles.cycleChip}
                      onPress={() => setSuggestionOffset((prev) => prev + 1)}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <Ionicons name="shuffle" size={14} color={ARCADE.gold} />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={styles.restoreChip}
                    onPress={handleRestore}
                    disabled={isRestoring}
                  >
                    <Ionicons
                      name={isRestoring ? 'hourglass-outline' : 'refresh'}
                      size={13}
                      color={ARCADE.cyan}
                    />
                    <Text style={styles.restoreChipText}>
                      {isRestoring ? 'Syncing' : 'Restore'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.spotlightRow}>
                <Image source={suggestedPack.image} style={styles.spotlightThumb} />
                <View style={styles.spotlightCopy}>
                  <View style={styles.spotlightBadges}>
                    <View style={styles.typePill}>
                      <Text style={styles.typePillText}>
                        {suggestedPack.packType === 'dares' ? 'DARE DECK' : 'TRIVIA DECK'}
                      </Text>
                    </View>
                    {suggestedPack.ageRestricted && (
                      <View style={styles.agePill}>
                        <Text style={styles.agePillText}>18+</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.heroSub} numberOfLines={2}>
                    {suggestedPack.description}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.spotlightBuyBtn}
                  onPress={() => handlePurchase(suggestedPack.id, suggestedPack.packType)}
                  disabled={Boolean(loadingPurchases[suggestedPack.id])}
                >
                  {loadingPurchases[suggestedPack.id] ? (
                    <ActivityIndicator size="small" color={ARCADE.bgDeep} />
                  ) : (
                    <>
                      <Text style={styles.spotlightBuyLabel}>UNLOCK</Text>
                      <Text style={styles.spotlightBuyPrice}>
                        {suggestedPack.defaultPrice || '$3.99'}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </LinearGradient>
          </View>
        )}

        {!ownsEverything && (
          <View style={styles.passRow}>
            <TouchableOpacity
              style={styles.passCard}
              onPress={() => setShowSubscriptionDetails((prev) => !prev)}
              activeOpacity={0.85}
            >
              <View style={styles.passBadgeRow}>
                <Text style={styles.passTag}>MONTHLY</Text>
                <Text style={styles.passPrice}>$4.99/mo</Text>
              </View>
              <Text style={styles.passTitle}>All-Access Pass</Text>
              <Text style={styles.passCopy}>Flexible monthly access, cancel anytime.</Text>
              <TouchableOpacity
                style={styles.passActionBtn}
                onPress={handleSubscriptionPurchase}
                disabled={isLoadingSubscription}
              >
                <Text style={styles.passActionText}>
                  {isLoadingSubscription ? 'Starting...' : 'Subscribe'}
                </Text>
              </TouchableOpacity>
            </TouchableOpacity>

            <View style={[styles.passCard, styles.bundleHighlight]}>
              <View style={styles.passBadgeRow}>
                <Text style={[styles.passTag, { color: ARCADE.gold }]}>BEST VALUE</Text>
                <Text style={[styles.passPrice, { color: ARCADE.gold }]}>$49.99</Text>
              </View>
              <Text style={styles.passTitle}>Everything Bundle</Text>
              <Text style={styles.passCopy}>Every pack now + future drops forever.</Text>
              <TouchableOpacity
                style={[styles.passActionBtn, { backgroundColor: ARCADE.gold }]}
                onPress={() => handlePurchase('everything', 'bundle')}
                disabled={Boolean(loadingPurchases.everything)}
              >
                <Text style={[styles.passActionText, { color: ARCADE.bgDeep }]}>
                  {loadingPurchases.everything ? 'Buying...' : 'Own Forever'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {showSubscriptionDetails && !ownsEverything && (
          <View style={styles.detailNoteCard}>
            <Text style={styles.detailNoteText}>
              Monthly Pass unlocks current trivia & dare decks while active. Upgrade to Everything Bundle for permanent ownership.
            </Text>
          </View>
        )}

        <View style={styles.tabRow}>
          {[
            { id: 'trivia', label: `Trivia Decks (${ownedCount.triviaOwned}/${ownedCount.triviaTotal})` },
            { id: 'dares', label: `Dare Decks (${ownedCount.daresOwned}/${ownedCount.daresTotal})` },
          ].map((t) => {
            const active = currentTab === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
                onPress={() => {
                  setCurrentTab(t.id);
                  setExpandedPack(null);
                  setSuggestionOffset(0);
                }}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.filterBar}>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={14} color={ARCADE.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search decks..."
              placeholderTextColor={ARCADE.textMuted}
              value={searchText}
              onChangeText={setSearchText}
              autoCorrect={false}
            />
          </View>
          <View style={styles.filterChips}>
            {[
              { id: 'all', label: 'All' },
              { id: 'unowned', label: 'New' },
              { id: 'owned', label: 'Owned' },
            ].map((f) => (
              <TouchableOpacity
                key={f.id}
                style={[styles.filterChip, filterMode === f.id && styles.filterChipActive]}
                onPress={() => setFilterMode(f.id)}
              >
                <Text style={[styles.filterChipText, filterMode === f.id && styles.filterChipTextActive]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.cardsList}>
          {visiblePacks.map((pack) => {
            const ownedList = currentTab === 'trivia' ? purchasedPacks : purchasedDares;
            const isDirectOwned = ownedList.includes(pack.id);
            const isUnlockedByPass = everythingBundlePurchased || subscriptionStatus.isActive;
            const isExpanded = expandedPack === pack.id;
            const busy = Boolean(loadingPurchases[pack.id]);

            return (
              <View
                key={pack.id}
                style={[styles.packCard, (isDirectOwned || isUnlockedByPass) && styles.packCardOwned]}
              >
                <TouchableOpacity
                  style={styles.packCardMain}
                  onPress={() => setExpandedPack(isExpanded ? null : pack.id)}
                  activeOpacity={0.85}
                >
                  <Image source={pack.image} style={styles.packThumb} />
                  <View style={styles.packCopy}>
                    <View style={styles.packTitleRow}>
                      <Text style={styles.packName} numberOfLines={1}>
                        {pack.name}
                      </Text>
                      {pack.ageRestricted && (
                        <View style={styles.agePill}>
                          <Text style={styles.agePillText}>18+</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.packHook} numberOfLines={isExpanded ? 6 : 2}>
                      {pack.description}
                    </Text>
                  </View>

                  {isDirectOwned ? (
                    <View style={styles.ownedPill}>
                      <Ionicons name="checkmark" size={13} color={ARCADE.mint} />
                      <Text style={styles.ownedPillText}>OWNED</Text>
                    </View>
                  ) : isUnlockedByPass ? (
                    <View style={styles.includedPill}>
                      <Text style={styles.includedPillText}>INCLUDED</Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={styles.priceBtn}
                      onPress={() => handlePurchase(pack.id, currentTab)}
                      disabled={busy}
                    >
                      {busy ? (
                        <ActivityIndicator size="small" color={ARCADE.bgDeep} />
                      ) : (
                        <Text style={styles.priceBtnText}>{pack.defaultPrice || '$3.99'}</Text>
                      )}
                    </TouchableOpacity>
                  )}
                </TouchableOpacity>

                {isExpanded && Array.isArray(pack.tags) && pack.tags.length > 0 && (
                  <View style={styles.tagRow}>
                    {pack.tags.map((tag) => (
                      <View key={tag} style={styles.tagPill}>
                        <Text style={styles.tagText}>#{tag}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            );
          })}

          {visiblePacks.length === 0 && (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No packs match that filter.</Text>
            </View>
          )}
        </View>

        {comingSoonPacks.length > 0 && (
          <View style={styles.comingSoonWrap}>
            <TouchableOpacity
              style={styles.comingSoonHeader}
              onPress={() => setShowComingSoonSection((prev) => !prev)}
            >
              <Text style={styles.comingSoonTitle}>Coming Soon ({comingSoonPacks.length})</Text>
              <Ionicons
                name={showComingSoonSection ? 'chevron-up' : 'chevron-down'}
                size={15}
                color={ARCADE.amber}
              />
            </TouchableOpacity>
            {showComingSoonSection && (
              <View style={styles.comingSoonList}>
                {comingSoonPacks.map((pack) => (
                  <TouchableOpacity
                    key={pack.id}
                    style={styles.soonRow}
                    onPress={() => {
                      setComingSoonPack(pack);
                      setShowComingSoonModal(true);
                    }}
                  >
                    <Text style={styles.soonName}>{pack.name}</Text>
                    <Text style={styles.soonBadge}>Preview</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}

        {!ownsEverything && (
          <View style={styles.promoWrap}>
            <TouchableOpacity
              style={styles.promoToggle}
              onPress={() => setShowPromoSection((prev) => !prev)}
            >
              <Text style={styles.promoToggleText}>Have a promo code?</Text>
              <Ionicons
                name={showPromoSection ? 'chevron-up' : 'chevron-down'}
                size={15}
                color={ARCADE.cyan}
              />
            </TouchableOpacity>
            {showPromoSection && (
              <View style={styles.promoBody}>
                <TextInput
                  style={styles.promoInput}
                  placeholder="ENTER CODE"
                  placeholderTextColor={ARCADE.textMuted}
                  value={promoCode}
                  onChangeText={setPromoCode}
                  autoCapitalize="characters"
                  autoCorrect={false}
                />
                <TouchableOpacity
                  style={styles.promoBtn}
                  onPress={handleRedeemPromoCode}
                  disabled={isRedeemingPromo}
                >
                  <Text style={styles.promoBtnText}>
                    {isRedeemingPromo ? 'REDEEMING...' : 'REDEEM'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {showAdminPanel && adminPromoData && (
          <View style={styles.devPanel}>
            <View style={styles.devHeader}>
              <Text style={styles.devTitle}>Dev & Promo Diagnostics</Text>
              <TouchableOpacity
                onPress={() => {
                  setShowAdminPanel(false);
                  setLookupUnlocked(false);
                }}
              >
                <Ionicons name="close" size={18} color={ARCADE.magenta} />
              </TouchableOpacity>
            </View>

            {!lookupUnlocked ? (
              <View style={styles.promoBody}>
                <TextInput
                  style={styles.promoInput}
                  placeholder="Admin PIN"
                  placeholderTextColor={ARCADE.textMuted}
                  value={lookupPinInput}
                  onChangeText={setLookupPinInput}
                  keyboardType="number-pad"
                  secureTextEntry
                  maxLength={6}
                />
                <TouchableOpacity style={styles.promoBtn} onPress={handleUnlockLookupPin}>
                  <Text style={styles.promoBtnText}>UNLOCK</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.lookupBox}>
                <TextInput
                  style={styles.lookupSearchInput}
                  placeholder="Search pack or code..."
                  placeholderTextColor={ARCADE.textMuted}
                  value={lookupSearch}
                  onChangeText={setLookupSearch}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {lookupRows.map((row) => (
                  <View key={row.productId} style={styles.lookupRow}>
                    <Text style={styles.lookupPack}>{row.packName}</Text>
                    <Text style={styles.lookupCodes}>
                      STD: {row.standardCode} ({row.standardMaxUses}) | ALL: {row.alwaysCode}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {__DEV__ && (
              <TouchableOpacity
                style={styles.devClearBtn}
                onPress={() => {
                  const next = !devMockEnabled;
                  revenueCatManager.setDevMockPurchases(next);
                  setDevMockEnabled(next);
                }}
              >
                <Text style={[styles.devClearText, { color: devMockEnabled ? ARCADE.mint : ARCADE.amber }]}>
                  DEV Mock Purchases: {devMockEnabled ? 'ON' : 'OFF'}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.devClearBtn}
              onPress={async () => {
                await PromoCodeManager.resetPromoData();
                await loadPurchaseStates();
                setShowAdminPanel(false);
                setLookupUnlocked(false);
              }}
            >
              <Text style={styles.devClearText}>Reset Device Promo Unlocks</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <Modal
        visible={showComingSoonModal && Boolean(comingSoonPack)}
        transparent
        animationType="fade"
        onRequestClose={() => setShowComingSoonModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{comingSoonPack?.name}</Text>
            <Text style={styles.modalBody}>{comingSoonPack?.description}</Text>
            <Text style={styles.modalNote}>
              Included automatically with the Everything Bundle or an active Monthly Pass at launch.
            </Text>
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setShowComingSoonModal(false)}
            >
              <Text style={styles.modalCloseText}>GOT IT</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ARCADE.bgDeep },
  modalRoot: { backgroundColor: 'transparent' },
  loadingWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 },
  loadingText: { color: ARCADE.gold, fontSize: 14, fontWeight: '700' },
  scroll: { flex: 1 },
  scrollContent: { padding: 14, gap: 12, paddingBottom: 28 },
  standaloneHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  standaloneHeaderBtn: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  standaloneHeaderTitle: { color: ARCADE.textPrimary, fontSize: 18, fontWeight: '900' },
  processingOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 50,
    backgroundColor: 'rgba(18, 8, 46, 0.94)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  processingTitle: { color: ARCADE.gold, fontSize: 18, fontWeight: '900' },
  processingSub: { color: ARCADE.textMuted, fontSize: 13 },
  heroCard: { borderRadius: 18, overflow: 'hidden', borderWidth: 1.5, borderColor: ARCADE.gold },
  heroGradient: { padding: 14, gap: 10 },
  heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  heroTitleBlock: { flex: 1 },
  heroEyebrow: { color: ARCADE.cyan, fontSize: 10, fontWeight: '900', letterSpacing: 0.9 },
  heroTitle: { color: ARCADE.textPrimary, fontSize: 19, fontWeight: '900', marginTop: 1 },
  heroActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cycleChip: {
    backgroundColor: ARCADE.bgDeep,
    borderWidth: 1,
    borderColor: ARCADE.gold,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  restoreChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: ARCADE.bgDeep,
    borderWidth: 1,
    borderColor: ARCADE.cyan,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  restoreChipText: { color: ARCADE.cyan, fontSize: 11, fontWeight: '800' },
  spotlightRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  spotlightThumb: { width: 56, height: 56, borderRadius: 12, borderWidth: 1.5, borderColor: ARCADE.gold },
  spotlightCopy: { flex: 1, gap: 4 },
  spotlightBadges: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  typePill: {
    backgroundColor: 'rgba(0, 229, 255, 0.16)',
    borderWidth: 1,
    borderColor: ARCADE.cyan,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  typePillText: { color: ARCADE.cyan, fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },
  heroSub: { color: ARCADE.textMuted, fontSize: 12, lineHeight: 16 },
  spotlightBuyBtn: {
    backgroundColor: ARCADE.gold,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
    minWidth: 72,
  },
  spotlightBuyLabel: { color: ARCADE.bgDeep, fontSize: 9, fontWeight: '900', letterSpacing: 0.6 },
  spotlightBuyPrice: { color: ARCADE.bgDeep, fontSize: 13, fontWeight: '900' },
  passRow: { flexDirection: 'row', gap: 10 },
  passCard: {
    flex: 1,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1.5,
    borderColor: ARCADE.bgElevated,
    gap: 6,
  },
  bundleHighlight: { borderColor: ARCADE.gold, backgroundColor: ARCADE.bgCard },
  passBadgeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  passTag: { color: ARCADE.cyan, fontSize: 10, fontWeight: '900', letterSpacing: 0.6 },
  passPrice: { color: ARCADE.textPrimary, fontSize: 13, fontWeight: '900' },
  passTitle: { color: ARCADE.textPrimary, fontSize: 14, fontWeight: '900' },
  passCopy: { color: ARCADE.textMuted, fontSize: 11, lineHeight: 15, flex: 1 },
  passActionBtn: { marginTop: 4, backgroundColor: ARCADE.cyan, borderRadius: 10, paddingVertical: 8, alignItems: 'center' },
  passActionText: { color: ARCADE.bgDeep, fontSize: 12, fontWeight: '900' },
  detailNoteCard: {
    backgroundColor: ARCADE.bgCard,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(0,229,255,0.35)',
  },
  detailNoteText: { color: ARCADE.textMuted, fontSize: 12 },
  tabRow: { flexDirection: 'row', gap: 8 },
  tabBtn: {
    flex: 1,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: ARCADE.bgElevated,
  },
  tabBtnActive: { backgroundColor: ARCADE.gold, borderColor: ARCADE.gold },
  tabText: { color: ARCADE.textMuted, fontSize: 12, fontWeight: '800' },
  tabTextActive: { color: ARCADE.bgDeep },
  filterBar: { gap: 8 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: ARCADE.bgElevated,
  },
  searchInput: { flex: 1, color: ARCADE.textPrimary, fontSize: 13, paddingVertical: 9 },
  filterChips: { flexDirection: 'row', gap: 6 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: ARCADE.bgSurface,
    borderWidth: 1,
    borderColor: ARCADE.bgElevated,
  },
  filterChipActive: { borderColor: ARCADE.cyan, backgroundColor: ARCADE.bgElevated },
  filterChipText: { color: ARCADE.textMuted, fontSize: 11, fontWeight: '800' },
  filterChipTextActive: { color: ARCADE.cyan },
  cardsList: { gap: 10 },
  packCard: {
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: ARCADE.bgElevated,
    overflow: 'hidden',
  },
  packCardOwned: { borderColor: 'rgba(52, 211, 153, 0.45)' },
  packCardMain: { flexDirection: 'row', alignItems: 'center', padding: 11, gap: 11 },
  packThumb: { width: 58, height: 58, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,215,0,0.4)' },
  packCopy: { flex: 1, gap: 3 },
  packTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  packName: { color: ARCADE.textPrimary, fontSize: 15, fontWeight: '900', flexShrink: 1 },
  agePill: {
    backgroundColor: 'rgba(255, 46, 147, 0.22)',
    borderWidth: 1,
    borderColor: ARCADE.magenta,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  agePillText: { color: ARCADE.magenta, fontSize: 9, fontWeight: '900' },
  packHook: { color: ARCADE.textMuted, fontSize: 12, lineHeight: 16 },
  priceBtn: {
    backgroundColor: ARCADE.gold,
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 9,
    minWidth: 70,
    alignItems: 'center',
  },
  priceBtnText: { color: ARCADE.bgDeep, fontSize: 12, fontWeight: '900' },
  ownedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0, 245, 160, 0.14)',
    borderWidth: 1,
    borderColor: ARCADE.mint,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  ownedPillText: { color: ARCADE.mint, fontSize: 10, fontWeight: '900' },
  includedPill: {
    backgroundColor: 'rgba(0, 229, 255, 0.14)',
    borderWidth: 1,
    borderColor: ARCADE.cyan,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  includedPillText: { color: ARCADE.cyan, fontSize: 10, fontWeight: '900' },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 12, paddingBottom: 10 },
  tagPill: { backgroundColor: ARCADE.bgDeep, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  tagText: { color: ARCADE.textMuted, fontSize: 10, fontWeight: '700' },
  emptyCard: { backgroundColor: ARCADE.bgSurface, borderRadius: 14, padding: 24, alignItems: 'center' },
  emptyText: { color: ARCADE.textMuted, fontSize: 13, fontWeight: '700' },
  comingSoonWrap: {
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 158, 0, 0.4)',
    overflow: 'hidden',
  },
  comingSoonHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12 },
  comingSoonTitle: { color: ARCADE.amber, fontSize: 13, fontWeight: '900' },
  comingSoonList: { paddingHorizontal: 12, paddingBottom: 10, gap: 6 },
  soonRow: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: ARCADE.bgDeep, padding: 10, borderRadius: 10 },
  soonName: { color: ARCADE.textPrimary, fontSize: 12, fontWeight: '800' },
  soonBadge: { color: ARCADE.amber, fontSize: 11, fontWeight: '800' },
  promoWrap: { backgroundColor: ARCADE.bgSurface, borderRadius: 14, borderWidth: 1, borderColor: ARCADE.bgElevated, overflow: 'hidden' },
  promoToggle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12 },
  promoToggleText: { color: ARCADE.cyan, fontSize: 13, fontWeight: '800' },
  promoBody: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingBottom: 12 },
  promoInput: {
    flex: 1,
    backgroundColor: ARCADE.bgDeep,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: ARCADE.cyan,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: ARCADE.textPrimary,
    fontSize: 13,
  },
  promoBtn: { backgroundColor: ARCADE.gold, borderRadius: 10, paddingHorizontal: 14, justifyContent: 'center' },
  promoBtnText: { color: ARCADE.bgDeep, fontSize: 12, fontWeight: '900' },
  devPanel: {
    backgroundColor: ARCADE.bgCard,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: ARCADE.magenta,
    padding: 12,
    gap: 8,
  },
  devHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  devTitle: { color: ARCADE.magenta, fontSize: 13, fontWeight: '900' },
  lookupBox: { gap: 6 },
  lookupSearchInput: {
    backgroundColor: ARCADE.bgDeep,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ARCADE.gold,
    paddingHorizontal: 10,
    paddingVertical: 7,
    color: ARCADE.textPrimary,
    fontSize: 12,
  },
  lookupRow: { backgroundColor: ARCADE.bgDeep, borderRadius: 8, padding: 8, gap: 2 },
  lookupPack: { color: ARCADE.textPrimary, fontSize: 12, fontWeight: '800' },
  lookupCodes: { color: ARCADE.cyan, fontSize: 11, fontWeight: '700' },
  devClearBtn: { backgroundColor: ARCADE.bgDeep, padding: 10, borderRadius: 10, alignItems: 'center' },
  devClearText: { color: ARCADE.gold, fontSize: 12, fontWeight: '800' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 4, 28, 0.86)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: SCREEN_WIDTH > 500 ? 400 : '100%',
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: ARCADE.gold,
    padding: 20,
    gap: 10,
  },
  modalTitle: { color: ARCADE.gold, fontSize: 20, fontWeight: '900', textAlign: 'center' },
  modalBody: { color: ARCADE.textPrimary, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  modalNote: { color: ARCADE.textMuted, fontSize: 12, lineHeight: 17, textAlign: 'center' },
  modalCloseBtn: { marginTop: 6, backgroundColor: ARCADE.gold, borderRadius: 12, paddingVertical: 11, alignItems: 'center' },
  modalCloseText: { color: ARCADE.bgDeep, fontSize: 13, fontWeight: '900' },
});

export default StoreScreen;

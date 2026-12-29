import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ImageBackground,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Animated,
  Platform,
  BackHandler,
  useWindowDimensions,
  TextInput,
  ScrollView,
  Modal,
  TouchableWithoutFeedback,
  Image,
} from 'react-native';
import {
  getDynamicTriviaPacks,
  checkPackAvailability,
  getPackStatistics,
  getFeaturedPacks,
  isBetaMode,
  shouldShowPack,
  isPackComingSoon,
} from '../Context/triviaPacks';
import packService from '../Services/PackService';
import { Ionicons } from '@expo/vector-icons';
import { Asset } from 'expo-asset';
import { useFirebase } from '../Context/multiplayer/FirebaseContext';
import { useFocusEffect } from '@react-navigation/native';
import { Audio } from '../config/AudioPlayer';
import { useSettings } from '../Context/Settings';
import { achievementTracker } from '../Context/AchievementTracker';
import revenueCatManager, { PRODUCT_IDS } from '../Context/RevenueCatManager';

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

const MARQUEE_COLORS = [ARCADE.gold, ARCADE.cyan, ARCADE.magenta, ARCADE.mint];
const MARQUEE_BULB_COUNT = 16;
const PACKS_PER_PAGE = 14;

const CATEGORY_FILTERS = [
  { key: 'All', label: 'All' },
  { key: 'TV', label: '📺 TV' },
  { key: 'Movies', label: '🎬 Movies' },
  { key: 'Anime', label: '🌸 Anime' },
  { key: 'Games', label: '🎮 Games' },
  { key: 'Books', label: '📖 Books' },
  { key: 'Other', label: '📦 Other' },
  { key: 'Coming Soon', label: '🔮 Soon' },
];

const resolveVisiblePacksAndComingSoon = async (userUnlockedPacks = []) => {
  const dynamicPacks = await getDynamicTriviaPacks();
  const basicPacks = [];
  const premiumPacks = [];
  const comingSoonSet = new Set();

  for (const pack of dynamicPacks.Basic) {
    if (await shouldShowPack(pack.id, userUnlockedPacks)) {
      basicPacks.push(pack);
    }
  }

  for (const pack of dynamicPacks.Premium) {
    if (await shouldShowPack(pack.id, userUnlockedPacks)) {
      premiumPacks.push(pack);
      if (await isPackComingSoon(pack.id)) {
        comingSoonSet.add(pack.id);
      }
    }
  }

  return {
    visible: { Basic: basicPacks, Premium: premiumPacks },
    comingSoonSet,
  };
};

const evaluatePackEntry = async (pack, comingSoonSet, userUnlockedPacks = []) => {
  try {
    const result = await checkPackAvailability(pack, userUnlockedPacks);
    const isUnlocked = await revenueCatManager.hasAccess(pack.id, userUnlockedPacks);
    return {
      id: pack.id,
      result: {
        ...result,
        purchased: isUnlocked,
        isComingSoon: comingSoonSet.has(pack.id),
      },
    };
  } catch (error) {
    return {
      id: pack.id,
      result: {
        isAvailable: false,
        stats: { total: 0 },
        purchased: false,
        isComingSoon: comingSoonSet.has(pack.id),
        validationErrors: ['Failed to load pack'],
      },
    };
  }
};

const MarqueeStrip = () => (
  <View style={styles.marqueeStrip}>
    {Array.from({ length: MARQUEE_BULB_COUNT }).map((_, index) => {
      const color = MARQUEE_COLORS[index % MARQUEE_COLORS.length];
      return (
        <View
          key={index}
          style={[
            styles.marqueeBulb,
            {
              backgroundColor: color,
              shadowColor: color,
            },
          ]}
        />
      );
    })}
  </View>
);

const PurchaseDialog = ({ visible, product, onClose, onConfirm }) => {
  if (!visible || !product) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.dialogOverlay}>
        <View style={styles.purchaseDialog}>
          <View style={styles.dialogHeader}>
            <Text style={styles.dialogTitle}>CONFIRM UNLOCK</Text>
            <TouchableOpacity onPress={onClose} style={styles.dialogCloseButton}>
              <Ionicons name="close" size={20} color={ARCADE.gold} />
            </TouchableOpacity>
          </View>

          <View style={styles.productPreview}>
            <Image source={product.image} style={styles.previewImage} />
            <View style={styles.previewInfo}>
              <Text style={styles.previewName}>{product.name}</Text>
              <View style={styles.previewPricePill}>
                <Text style={styles.previewPrice}>{product.price}</Text>
              </View>
            </View>
          </View>

          <View style={styles.purchaseDetails}>
            <Text style={styles.detailsTitle}>What you'll get:</Text>
            <View style={styles.benefitsList}>
              <View style={styles.benefit}>
                <Ionicons name="checkmark-circle" size={18} color={ARCADE.mint} />
                <Text style={styles.benefitText}>
                  {product.id === 'everything_bundle'
                    ? 'Permanent access to ALL current + future packs'
                    : 'Permanent access to this pack on your account'}
                </Text>
              </View>
              <View style={styles.benefit}>
                <Ionicons name="checkmark-circle" size={18} color={ARCADE.mint} />
                <Text style={styles.benefitText}>No subscription required</Text>
              </View>
              <View style={styles.benefit}>
                <Ionicons name="checkmark-circle" size={18} color={ARCADE.mint} />
                <Text style={styles.benefitText}>Synced across all your signed-in devices</Text>
              </View>
              {product.id === 'everything_bundle' && (
                <View style={styles.benefit}>
                  <Ionicons name="checkmark-circle" size={18} color={ARCADE.mint} />
                  <Text style={styles.benefitText}>Future packs included forever</Text>
                </View>
              )}
            </View>
          </View>

          <View style={styles.dialogActions}>
            <TouchableOpacity style={styles.cancelDialogButton} onPress={onClose}>
              <Text style={styles.cancelDialogText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.confirmButton} onPress={onConfirm}>
              <Text style={styles.confirmButtonText}>Unlock {product.price}</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.securityNote}>
            Secure payment processed by {Platform.OS === 'ios' ? 'Apple' : 'Google Play'}
          </Text>
        </View>
      </View>
    </Modal>
  );
};

const TriviaPackSelectionScreen = ({ navigation, route }) => {
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = (screenWidth - 48) / 2;
  const featuredCardWidth = screenWidth * 0.44;

  const { getEffectiveVolume, isAudioEnabled, audioVolume, isGloballyMuted } = useSettings();
  const screenId = 'triviaPackSelection';

  const { players, gameMode } = route.params || {};
  const isMultiplayerFlow = Boolean(route.params?.fromMultiplayer);

  const [activeTab, setActiveTab] = useState('Basic');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [packStats, setPackStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingImages, setLoadingImages] = useState(true);

  const backgroundMusicRef = useRef(null);

  const [packDetailVisible, setPackDetailVisible] = useState(false);
  const [selectedDetailPack, setSelectedDetailPack] = useState(null);
  const [featuredSectionCollapsed, setFeaturedSectionCollapsed] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const longPressTimer = useRef(null);
  const toastTimerRef = useRef(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [visiblePacks, setVisiblePacks] = useState({ Basic: [], Premium: [] });
  const [comingSoonPacks, setComingSoonPacks] = useState(() => new Set());

  const firebase = useFirebase();
  const user = firebase?.user;
  const isAuthenticated = Boolean(firebase?.isAuthenticated);
  const unlockedPacks = firebase?.unlockedPacks || [];
  const grantUnlockedPack = firebase?.grantUnlockedPack;

  const isDevMode = Boolean(firebase?.isDevMode);
  const isSimulatorDev = Platform.OS === 'ios' && __DEV__;

  const [devModePacksVisible, setDevModePacksVisible] = useState(false);
  const [betaMode, setBetaModeState] = useState(false);
  const [featuredPackIds, setFeaturedPackIds] = useState([]);
  const [showQuestionCounts, setShowQuestionCounts] = useState(false);

  const [purchasingPacks, setPurchasingPacks] = useState(() => new Set());
  const [showPurchaseDialog, setShowPurchaseDialog] = useState(false);
  const [pendingProduct, setPendingProduct] = useState(null);

  const [subscriptionStatus, setSubscriptionStatus] = useState({
    isActive: false,
    hasSubscription: false,
    expiryDate: null,
    daysRemaining: 0,
  });
  const [isLoadingSubscription, setIsLoadingSubscription] = useState(false);

  const [toastMessage, setToastMessage] = useState('');
  const [showToast, setShowToast] = useState(false);
  const [showValueComparison, setShowValueComparison] = useState(false);
  const [, setUserInteractionCount] = useState(0);

  const showToastMessage = useCallback((message, duration = 3000) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMessage(message);
    setShowToast(true);
    toastTimerRef.current = setTimeout(() => {
      setShowToast(false);
      toastTimerRef.current = null;
    }, duration);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (longPressTimer.current) clearTimeout(longPressTimer.current);
    };
  }, []);

  const categoryCounts = useMemo(() => {
    const counts = {
      All: visiblePacks.Premium.length,
      TV: 0,
      Movies: 0,
      Anime: 0,
      Games: 0,
      Books: 0,
      Other: 0,
      'Coming Soon': 0,
    };

    for (const pack of visiblePacks.Premium) {
      if (comingSoonPacks.has(pack.id) || pack.enabled === false) {
        counts['Coming Soon'] += 1;
      } else if (counts[pack.category] !== undefined) {
        counts[pack.category] += 1;
      } else {
        counts.Other += 1;
      }
    }

    return counts;
  }, [comingSoonPacks, visiblePacks.Premium]);

  const loadPackStats = useCallback(
    async (syncRemote = false) => {
      setLoading(true);
      const stats = {};

      try {
        if (syncRemote) {
          await packService.syncManifest().catch(() => {});
        }

        const [isBetaEnabled, featured] = await Promise.all([
          isBetaMode(),
          getFeaturedPacks(),
        ]);
        setBetaModeState(isBetaEnabled);
        setFeaturedPackIds(featured);

        if (!revenueCatManager.isInitialized) {
          await revenueCatManager.initialize(user && !user.isAnonymous ? user.uid : null);
        }

        const [bundlePurchased, subStatus, resolved] = await Promise.all([
          revenueCatManager.isPurchased(PRODUCT_IDS.EVERYTHING_BUNDLE),
          revenueCatManager.getSubscriptionStatus(),
          resolveVisiblePacksAndComingSoon(unlockedPacks),
        ]);

        setSubscriptionStatus(subStatus);
        setVisiblePacks(resolved.visible);
        setComingSoonPacks(resolved.comingSoonSet);

        const allVisiblePacks = [...resolved.visible.Basic, ...resolved.visible.Premium];
        const batchSize = Platform.OS === 'android' ? 5 : allVisiblePacks.length || 1;

        for (let i = 0; i < allVisiblePacks.length; i += batchSize) {
          const batch = allVisiblePacks.slice(i, i + batchSize);
          const batchResults = await Promise.all(
            batch.map((pack) => evaluatePackEntry(pack, resolved.comingSoonSet, unlockedPacks))
          );
          for (const { id, result } of batchResults) {
            stats[id] = result;
          }
        }

        stats[PRODUCT_IDS.EVERYTHING_BUNDLE] = {
          purchased: bundlePurchased,
          isAvailable: true,
          stats: { total: 0 },
        };
      } catch (error) {
        Alert.alert('Error', 'Failed to load pack statistics. Please try again.');
      } finally {
        setPackStats(stats);
        setLoading(false);
      }
    },
    [unlockedPacks, user]
  );

  useEffect(() => {
    revenueCatManager.initialize(user && !user.isAnonymous ? user.uid : null).catch(() => {});
    loadPackStats(true);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: Platform.OS === 'android' ? 200 : 300,
      useNativeDriver: true,
    }).start();
  }, [fadeAnim, loadPackStats, user]);

  // Background audio lifecycle
  useEffect(() => {
    let isMounted = true;

    const loadBackgroundMusic = async () => {
      try {
        if (!isAudioEnabled?.(screenId)) return;
        const effectiveVolume = getEffectiveVolume ? getEffectiveVolume(screenId) : 0.6;
        if (effectiveVolume === 0) return;

        const sound = new Audio.Sound();
        await sound.loadAsync(require('../assets/Sounds/TriviaPackSelectionScreenBackground.mp3'));
        await sound.setVolumeAsync(effectiveVolume);
        await sound.setIsLoopingAsync(true);

        if (isMounted) {
          backgroundMusicRef.current = sound;
          await sound.playAsync();
        } else {
          await sound.unloadAsync();
        }
      } catch {
        // Ignore audio load errors in restricted environments
      }
    };

    loadBackgroundMusic();

    return () => {
      isMounted = false;
      const currentSound = backgroundMusicRef.current;
      backgroundMusicRef.current = null;
      if (currentSound) {
        currentSound.stopAsync().catch(() => {});
        currentSound.unloadAsync().catch(() => {});
      }
    };
  }, [getEffectiveVolume, isAudioEnabled, screenId]);

  useEffect(() => {
    const handleAudioChange = async () => {
      const sound = backgroundMusicRef.current;
      if (!sound || !getEffectiveVolume) return;
      try {
        const volume = getEffectiveVolume(screenId);
        if (volume === 0) {
          await sound.pauseAsync();
        } else {
          await sound.setVolumeAsync(volume);
          const status = await sound.getStatusAsync();
          if (status.isLoaded && !status.isPlaying) {
            await sound.playAsync();
          }
        }
      } catch {
        // Ignore audio state errors
      }
    };

    handleAudioChange();
  }, [isGloballyMuted, audioVolume, getEffectiveVolume, screenId]);

  // Preload bundled pack cover assets once on mount (skips remote OTA { uri } objects)
  useEffect(() => {
    let isMounted = true;

    const preloadPackImages = async () => {
      setLoadingImages(true);
      try {
        const { visible } = await resolveVisiblePacksAndComingSoon(unlockedPacks);
        const allVisiblePacks = [...visible.Basic, ...visible.Premium].filter(
          (p) => typeof p.image === 'number'
        );
        const batchSize = Platform.OS === 'android' ? 4 : 10;

        for (let i = 0; i < allVisiblePacks.length; i += batchSize) {
          if (!isMounted) return;
          const batchPacks = allVisiblePacks.slice(i, i + batchSize);
          await Promise.all(
            batchPacks.map(async (pack) => {
              try {
                const loadPromise = Asset.loadAsync(pack.image);
                if (Platform.OS === 'android') {
                  await Promise.race([
                    loadPromise,
                    new Promise((_, reject) =>
                      setTimeout(() => reject(new Error('Image load timeout')), 5000)
                    ),
                  ]);
                } else {
                  await loadPromise;
                }
              } catch {
                // Non-fatal asset preload miss
              }
            })
          );
        }
      } finally {
        if (isMounted) setLoadingImages(false);
      }
    };

    preloadPackImages();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleBackPress = useCallback(() => {
    if (isMultiplayerFlow) {
      navigation.goBack();
    } else {
      navigation.reset({
        index: 0,
        routes: [{ name: 'Home' }],
      });
    }
  }, [isMultiplayerFlow, navigation]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;

      const onBackPress = () => {
        if (packDetailVisible) {
          setPackDetailVisible(false);
          return true;
        }
        if (showPurchaseDialog) {
          setShowPurchaseDialog(false);
          return true;
        }
        handleBackPress();
        return true;
      };

      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => subscription.remove();
    }, [handleBackPress, packDetailVisible, showPurchaseDialog])
  );

  useEffect(() => {
    setCurrentPage(1);
    setSelectedCategory('All');
  }, [activeTab]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadPackStats(true);
    } finally {
      setRefreshing(false);
    }
  }, [loadPackStats]);

  const isPurchasing = useCallback((packId) => purchasingPacks.has(packId), [purchasingPacks]);

  // Works for both legacy packs and any future OTA pack via generic consumable
  const handlePurchase = useCallback(
    (pack) => {
      if (!isAuthenticated || !user || user.isAnonymous) {
        Alert.alert(
          'Sign In Required',
          'Sign in to your TriviaDARE account before unlocking a pack so it syncs permanently across all your devices.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Sign In', onPress: () => navigation.navigate('SignIn') },
          ]
        );
        return;
      }

      setPendingProduct({
        ...pack,
        productId: PRODUCT_IDS.CONSUMABLE_TRIVIA_PACK,
        isConsumablePack: true,
        price: pack.defaultPrice || '$3.99',
        storeTitle: pack.name,
      });
      setShowPurchaseDialog(true);
    },
    [isAuthenticated, navigation, user]
  );

  const confirmPurchase = useCallback(async () => {
    if (!pendingProduct) return;

    const product = pendingProduct;
    setPendingProduct(null);
    setShowPurchaseDialog(false);
    setPurchasingPacks((prev) => new Set(prev).add(product.id));
    showToastMessage(`Starting purchase for ${product.name}...`);

    try {
      if (product.isConsumablePack) {
        await revenueCatManager.purchasePackCredit(product.id, 'trivia', {
          uid: user?.uid,
          grantPackCallback: grantUnlockedPack,
          onComplete: async (result) => {
            setPurchasingPacks((prev) => {
              const next = new Set(prev);
              next.delete(product.id);
              return next;
            });

            if (result.success) {
              showToastMessage('Pack unlocked!');
              achievementTracker.trackPackPurchase(product.id).catch(() => {});
              setTimeout(() => loadPackStats(false), 600);
            } else if (!result.cancelled) {
              showToastMessage(`Purchase failed: ${result.error}`);
            }
          },
        });
      } else {
        await revenueCatManager.purchaseProductWithCallback(product.productId, async (result) => {
          setPurchasingPacks((prev) => {
            const next = new Set(prev);
            next.delete(product.id);
            return next;
          });

          if (result.success) {
            showToastMessage('Purchase successful!');
            achievementTracker.trackPackPurchase(product.id).catch(() => {});
            setTimeout(() => loadPackStats(false), 1000);
          } else if (!result.cancelled) {
            showToastMessage(`Purchase failed: ${result.error}`);
          }
        });
      }
    } catch {
      setPurchasingPacks((prev) => {
        const next = new Set(prev);
        next.delete(product.id);
        return next;
      });
      showToastMessage('Failed to start purchase. Please try again.');
    }
  }, [grantUnlockedPack, loadPackStats, pendingProduct, showToastMessage, user?.uid]);

  const handleSubscriptionPurchaseFromDialog = useCallback(async () => {
    try {
      setIsLoadingSubscription(true);
      setShowPurchaseDialog(false);
      showToastMessage('Starting subscription purchase...');

      const success = await revenueCatManager.purchaseProductWithCallback(
        PRODUCT_IDS.SUBSCRIPTION_MONTHLY,
        (result) => {
          setIsLoadingSubscription(false);
          if (result.success) {
            loadPackStats(false);
            showToastMessage('Subscription activated successfully!');
          } else if (!result.cancelled) {
            showToastMessage(`Subscription failed: ${result.error}`);
          }
        }
      );

      if (!success) setIsLoadingSubscription(false);
    } catch {
      setIsLoadingSubscription(false);
      showToastMessage('Subscription failed. Please try again.');
    }
  }, [loadPackStats, showToastMessage]);

  const handleEverythingBundlePurchase = useCallback(() => {
    setPendingProduct({
      id: 'everything_bundle',
      name: 'Everything Bundle',
      productId: PRODUCT_IDS.EVERYTHING_BUNDLE,
      isConsumablePack: false,
      price: '$49.99',
      storeTitle: 'Everything Bundle',
      description: 'All Premium Packs + Future Updates',
      image: require('../assets/bundle-background.jpg'),
    });
    setShowPurchaseDialog(true);
  }, []);

  const navigateToLobbyWithPack = useCallback(
    (pack) => {
      const cameFromLobby = Boolean(route.params?.__fromLobby);
      if (cameFromLobby) {
        navigation.navigate('LobbyScreen', {
          selectedPack: pack.id,
          packName: pack.displayName || pack.name,
          packVersion: pack.version || 1,
          fromPackSelection: true,
          _timestamp: Date.now(),
        });
      } else {
        navigation.navigate('LobbyScreen', {
          selectedPack: pack.name,
          packId: pack.id,
          packName: pack.displayName || pack.name,
          packVersion: pack.version || 1,
          backgroundMusic: backgroundMusicRef.current,
        });
      }
    },
    [navigation, route.params?.__fromLobby]
  );

  const handleSelectPack = useCallback(
    async (pack) => {
      const isComingSoon = comingSoonPacks.has(pack.id) || pack.enabled === false;
      if (isComingSoon) {
        Alert.alert(
          'Coming Soon',
          `${pack.name} will be available soon! Stay tuned for updates.\n\nTip: Get the Everything Bundle ($49.99) for instant access when it's released, or subscribe ($4.99/month) for unlimited access!`,
          [
            { text: 'Maybe Later', style: 'cancel' },
            { text: 'Everything Bundle', onPress: handleEverythingBundlePurchase },
            { text: 'Subscribe', onPress: handleSubscriptionPurchaseFromDialog },
          ]
        );
        return;
      }

      const isPremium = pack.tier === 'Premium' || pack.isPaid === true;
      const isUnlocked = await revenueCatManager.hasAccess(pack.id, unlockedPacks);
      const shouldShowValueProp = isPremium && !isUnlocked && !betaMode && !isDevMode;

      if (shouldShowValueProp) {
        Alert.alert(
          `Unlock ${pack.name}`,
          `Choose how you'd like to access this premium content:\n\nThis Pack Only: $3.99 (yours forever)\nEverything Bundle: $49.99 (all current + future packs forever)\nMonthly Access: $4.99/month (all packs while subscribed)`,
          [
            { text: 'Not Now', style: 'cancel' },
            { text: 'Buy Pack ($3.99)', onPress: () => handlePurchase(pack) },
            { text: 'Everything Bundle', onPress: handleEverythingBundlePurchase },
            { text: 'Subscribe', onPress: handleSubscriptionPurchaseFromDialog },
          ]
        );
        return;
      }

      const packErrors = packStats[pack.id]?.validationErrors;
      if (!isDevMode && packErrors?.length > 0) {
        Alert.alert('Pack Validation Errors', `This pack has some issues:\n\n${packErrors.join('\n')}`, [
          { text: 'OK' },
        ]);
        return;
      }

      try {
        const stats = await getPackStatistics(pack.id);
        if (!isDevMode && stats.total === 0) {
          Alert.alert('Pack Not Available', "This pack doesn't have any questions yet.", [
            { text: 'OK' },
          ]);
          return;
        }

        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: Platform.OS === 'android' ? 150 : 200,
          useNativeDriver: true,
        }).start(() => {
          if (isMultiplayerFlow) {
            if (firebase?.currentRoom) {
              firebase
                .updateGameState({
                  packId: pack.id,
                  packVersion: pack.version || 1,
                  gameData: {
                    ...firebase.gameState?.gameData,
                    packName: pack.name,
                    packId: pack.id,
                    packVersion: pack.version || 1,
                    packDisplayName: pack.displayName || pack.name,
                  },
                })
                .then(() => {
                  setTimeout(() => navigateToLobbyWithPack(pack), 300);
                })
                .catch(() => {
                  Alert.alert('Error', 'Failed to update game with selected pack. Please try again.');
                  navigateToLobbyWithPack(pack);
                });
            } else {
              navigateToLobbyWithPack(pack);
            }
          } else if (gameMode === 'SoloBlitz') {
            navigation.navigate('SoloBlitzScreen', {
              selectedPack: pack.id,
              packName: pack.displayName || pack.name,
              players,
              gameMode,
            });
          } else {
            const navigationConfig =
              Platform.OS === 'android'
                ? { animationEnabled: true }
                : { animationEnabled: false, detachInactiveScreens: false };

            navigation.navigate('GameConfirmation', {
              selectedPack: pack.name,
              players,
              gameMode,
              packId: pack.id,
              packVersion: pack.version || 1,
              navigationConfig,
              backgroundMusic: backgroundMusicRef.current,
            });
          }
        });
      } catch {
        Alert.alert('Error', 'Failed to load pack. Please try again.');
      }
    },
    [
      betaMode,
      comingSoonPacks,
      fadeAnim,
      firebase,
      gameMode,
      handleEverythingBundlePurchase,
      handlePurchase,
      handleSubscriptionPurchaseFromDialog,
      isDevMode,
      isMultiplayerFlow,
      navigateToLobbyWithPack,
      navigation,
      packStats,
      players,
      unlockedPacks,
    ]
  );

  const handleLongPressStart = useCallback(() => {
    longPressTimer.current = setTimeout(() => {
      setShowQuestionCounts((prev) => !prev);
      if (Platform.OS === 'ios') {
        const Haptics = require('expo-haptics');
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
    }, 5000);
  }, []);

  const handleLongPressEnd = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  const showPackDetail = useCallback(
    async (pack) => {
      const isUnlocked = await revenueCatManager.hasAccess(pack.id, unlockedPacks);
      const isComingSoon = comingSoonPacks.has(pack.id) || pack.enabled === false;
      const isPremium = pack.tier === 'Premium' || pack.isPaid === true;

      if (isPremium && !isUnlocked) {
        setUserInteractionCount((prev) => {
          const next = prev + 1;
          if (
            next === 3 &&
            !subscriptionStatus.isActive &&
            !packStats[PRODUCT_IDS.EVERYTHING_BUNDLE]?.purchased
          ) {
            setTimeout(() => setShowValueComparison(true), 1000);
          }
          return next;
        });
      }

      setSelectedDetailPack({ ...pack, isUnlocked, isComingSoon });
      setPackDetailVisible(true);
    },
    [comingSoonPacks, packStats, subscriptionStatus.isActive, unlockedPacks]
  );

  const closePackDetail = useCallback(() => setPackDetailVisible(false), []);

  const handleTabChange = useCallback(
    (tab) => {
      const duration = Platform.OS === 'android' ? 100 : 150;

      if (
        tab === 'Premium' &&
        !subscriptionStatus.isActive &&
        !packStats[PRODUCT_IDS.EVERYTHING_BUNDLE]?.purchased
      ) {
        setUserInteractionCount((prev) => {
          const next = prev + 1;
          if (next === 2) {
            setTimeout(() => {
              showToastMessage(
                'Loving the premium content? Get all packs with our Everything Bundle ($49.99) or try our monthly subscription ($4.99)!',
                4000
              );
            }, 2000);
          }
          return next;
        });
      }

      Animated.timing(fadeAnim, {
        toValue: 0,
        duration,
        useNativeDriver: true,
      }).start(() => {
        setActiveTab(tab);
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration,
          useNativeDriver: true,
        }).start();
      });
    },
    [fadeAnim, packStats, showToastMessage, subscriptionStatus.isActive]
  );

  const actualFeaturedPacks = useMemo(() => {
    const availablePacks = visiblePacks.Premium.filter(
      (pack) => !comingSoonPacks.has(pack.id) && pack.enabled !== false
    );

    if (featuredPackIds?.length) {
      return featuredPackIds
        .map((id) => availablePacks.find((pack) => pack.id === id))
        .filter(Boolean);
    }

    if (availablePacks.length === 0) return [];

    const now = new Date();
    const dayOfYear = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
    return [...availablePacks]
      .sort(
        (a, b) =>
          ((dayOfYear + a.id.charCodeAt(0)) % 1000) - ((dayOfYear + b.id.charCodeAt(0)) % 1000)
      )
      .slice(0, 4);
  }, [comingSoonPacks, featuredPackIds, visiblePacks.Premium]);

  const filteredPacks = useMemo(() => {
    let packs = visiblePacks[activeTab] || [];

    if (activeTab === 'Premium' && selectedCategory !== 'All') {
      packs = packs.filter((pack) => {
        const isSoon = comingSoonPacks.has(pack.id) || pack.enabled === false;
        if (selectedCategory === 'Coming Soon') return isSoon;
        if (isSoon) return false;
        const normalizedCategory = CATEGORY_FILTERS.some(
          (c) => c.key === pack.category && c.key !== 'All' && c.key !== 'Coming Soon'
        )
          ? pack.category
          : 'Other';
        return normalizedCategory === selectedCategory;
      });
    }

    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      packs = packs.filter(
        (pack) =>
          pack.name.toLowerCase().includes(q) ||
          pack.tags?.some((tag) => tag.toLowerCase().includes(q))
      );
    }

    return [...packs].sort((a, b) => {
      const aPurchased = Boolean(packStats[a.id]?.purchased);
      const bPurchased = Boolean(packStats[b.id]?.purchased);
      if (aPurchased && !bPurchased) return -1;
      if (!aPurchased && bPurchased) return 1;

      const aSoon = comingSoonPacks.has(a.id) || a.enabled === false;
      const bSoon = comingSoonPacks.has(b.id) || b.enabled === false;
      if (!aSoon && bSoon) return -1;
      if (aSoon && !bSoon) return 1;

      return a.name.localeCompare(b.name);
    });
  }, [activeTab, comingSoonPacks, packStats, searchQuery, selectedCategory, visiblePacks]);

  const paginatedPacks = useMemo(
    () => filteredPacks.slice(0, currentPage * PACKS_PER_PAGE),
    [currentPage, filteredPacks]
  );

  const isEverythingBundlePurchased = Boolean(
    packStats[PRODUCT_IDS.EVERYTHING_BUNDLE]?.purchased || packStats.everything_bundle?.purchased
  );
  const hasFullAccess = subscriptionStatus.isActive || isEverythingBundlePurchased;

  const renderValueComparison = useCallback(() => {
    const hasAnyPurchase =
      hasFullAccess || Object.values(packStats).some((stat) => stat.purchased);
    if (hasAnyPurchase) return null;

    return (
      <View style={styles.valueComparisonCard}>
        <Text style={styles.valueComparisonTitle}>CHOOSE YOUR SHOW PASS</Text>

        <View style={styles.valueOption}>
          <View style={styles.valueOptionHeader}>
            <Text style={styles.valueOptionTitle}>Individual Packs</Text>
            <Text style={styles.valueOptionPrice}>$3.99 each</Text>
          </View>
          <Text style={styles.valueOptionDesc}>
            • Own forever{'\n'}• Perfect for picking favorite themes
          </Text>
        </View>

        <View style={[styles.valueOption, styles.valueOptionPopular]}>
          <View style={styles.valueOptionHeader}>
            <Text style={styles.valueOptionTitle}>Everything Bundle</Text>
            <Text style={styles.valueOptionPrice}>$49.99 once</Text>
          </View>
          <Text style={styles.valueOptionDesc}>
            • All current + future packs forever{'\n'}• Best value for trivia nights{'\n'}• No monthly fees
          </Text>
          <View style={styles.popularBadge}>
            <Text style={styles.popularBadgeText}>BEST VALUE</Text>
          </View>
        </View>

        <View style={styles.valueOption}>
          <View style={styles.valueOptionHeader}>
            <Text style={styles.valueOptionTitle}>Monthly All-Access</Text>
            <Text style={styles.valueOptionPrice}>$4.99/month</Text>
          </View>
          <Text style={styles.valueOptionDesc}>
            • All packs while subscribed{'\n'}• Great for party weekends{'\n'}• Cancel anytime
          </Text>
        </View>

        <TouchableOpacity
          style={styles.valueComparisonClose}
          onPress={() => setShowValueComparison(false)}
        >
          <Ionicons name="close" size={20} color={ARCADE.textMuted} />
        </TouchableOpacity>
      </View>
    );
  }, [hasFullAccess, packStats]);

  const renderCompactFeaturedPack = useCallback(
    (pack) => {
      const packStat = packStats[pack.id];
      const totalQuestions = packStat?.stats?.total || 0;
      const isPurchased = Boolean(packStat?.purchased);

      return (
        <TouchableOpacity
          key={pack.id}
          style={[
            styles.compactFeaturedPack,
            { width: featuredCardWidth },
            isPurchased && styles.compactFeaturedPackOwned,
          ]}
          onPress={() => showPackDetail(pack)}
          activeOpacity={0.85}
        >
          <ImageBackground
            source={pack.image}
            style={styles.compactFeaturedPackImage}
            imageStyle={{ borderRadius: 12, resizeMode: 'cover' }}
          >
            <View style={styles.compactFeaturedPackOverlay} />

            <View style={styles.compactFeaturedStar}>
              <Ionicons name="star" size={12} color={ARCADE.bgDeep} />
            </View>

            {isPurchased ? (
              <View style={styles.compactFeaturedPackPurchased}>
                <Ionicons name="checkmark" size={12} color={ARCADE.bgDeep} />
              </View>
            ) : !betaMode && !isDevMode ? (
              <View style={styles.compactFeaturedPricePill}>
                <Text style={styles.compactFeaturedPriceText}>{pack.defaultPrice || '$3.99'}</Text>
              </View>
            ) : null}

            <View style={styles.compactFeaturedTextContainer}>
              <Text style={styles.compactFeaturedPackName} numberOfLines={1} ellipsizeMode="tail">
                {pack.name}
              </Text>
              {totalQuestions > 0 && showQuestionCounts && (
                <Text style={styles.compactFeaturedPackQuestions}>{totalQuestions} Q</Text>
              )}
            </View>
          </ImageBackground>
        </TouchableOpacity>
      );
    },
    [betaMode, featuredCardWidth, isDevMode, packStats, showPackDetail, showQuestionCounts]
  );

  const renderPackItem = useCallback(
    ({ item }) => {
      const packStat = packStats[item.id];
      const isDisabled =
        devModePacksVisible && isDevMode ? false : !packStat?.isAvailable || !item.enabled;
      const errors = packStat?.validationErrors;
      const hasErrors = Boolean(errors?.length);
      const totalQuestions = packStat?.stats?.total || 0;
      const isPremium = activeTab === 'Premium';
      const isFeatured =
        featuredPackIds.includes(item.id) && !comingSoonPacks.has(item.id) && item.enabled !== false;
      const isPurchased = Boolean(packStat?.purchased);
      const isCurrentlyPurchasing = isPurchasing(item.id);
      const isComingSoon = comingSoonPacks.has(item.id) || item.enabled === false;
      const showPrice = isDevMode || (isPremium && !isPurchased && !betaMode && !isComingSoon);

      return (
        <TouchableOpacity
          style={[
            styles.packItem,
            { width: cardWidth },
            isDisabled && styles.disabledPack,
            hasErrors && !isDevMode && styles.errorPack,
            isFeatured && styles.featuredPackItem,
            isPurchased && isPremium && styles.purchasedPackItem,
            isComingSoon && styles.comingSoonPackItem,
          ]}
          onPress={() => !isDisabled && showPackDetail(item)}
          disabled={isDisabled || isCurrentlyPurchasing}
          activeOpacity={0.82}
        >
          <ImageBackground
            source={item.image}
            style={styles.imageBackground}
            fadeDuration={Platform.OS === 'android' ? 300 : 0}
            imageStyle={{ borderRadius: 13, resizeMode: 'cover' }}
          >
            <View style={styles.overlay} />
            <View style={styles.textGradient} />

            {item.category ? (
              <View style={styles.categoryBadge}>
                {isFeatured && (
                  <Ionicons name="star" size={10} color={ARCADE.gold} style={{ marginRight: 3 }} />
                )}
                <Text style={styles.categoryBadgeText}>{item.category}</Text>
              </View>
            ) : isFeatured ? (
              <View style={styles.featuredStarIndicator}>
                <Ionicons name="star" size={13} color={ARCADE.gold} />
              </View>
            ) : null}

            {hasErrors && !isDevMode ? (
              <View style={styles.errorIndicator}>
                <Ionicons name="warning" size={18} color={ARCADE.magenta} />
              </View>
            ) : isPurchased && isPremium ? (
              <View style={styles.purchasedCheckmark}>
                <Ionicons name="checkmark" size={13} color={ARCADE.bgDeep} />
              </View>
            ) : isComingSoon || (isDisabled && !isDevMode) ? (
              <View style={styles.comingSoonBadge}>
                <Text style={styles.comingSoonText}>SOON</Text>
              </View>
            ) : isPremium && showPrice ? (
              <View style={styles.priceTagContainer}>
                <Text style={styles.priceTagText}>{item.defaultPrice || '$3.99'}</Text>
              </View>
            ) : null}

            {isCurrentlyPurchasing && (
              <View style={styles.purchasingOverlay}>
                <ActivityIndicator size="large" color={ARCADE.gold} />
                <Text style={styles.purchasingText}>Unlocking...</Text>
              </View>
            )}

            <View style={styles.packTextContainer}>
              <Text
                style={styles.packText}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
                numberOfLines={2}
                ellipsizeMode="tail"
                allowFontScaling
                {...(Platform.OS === 'android' && {
                  textBreakStrategy: 'balanced',
                  includeFontPadding: false,
                })}
              >
                {item.name}
              </Text>
              {packStat?.isAvailable && showQuestionCounts && !isComingSoon && (
                <Text style={styles.questionCountText}>{`${totalQuestions} Q`}</Text>
              )}
            </View>
          </ImageBackground>
        </TouchableOpacity>
      );
    },
    [
      activeTab,
      betaMode,
      cardWidth,
      comingSoonPacks,
      devModePacksVisible,
      featuredPackIds,
      isDevMode,
      isPurchasing,
      packStats,
      showPackDetail,
      showQuestionCounts,
    ]
  );

  const renderListHeader = useCallback(() => {
    if (activeTab !== 'Premium') return null;

    return (
      <View style={styles.premiumHeaderBlock}>
        {!hasFullAccess && (
          <View style={styles.compactUpsellBar}>
            <TouchableOpacity
              style={[styles.compactUpsellPill, styles.compactBundlePill]}
              onPress={handleEverythingBundlePurchase}
              activeOpacity={0.85}
            >
              <Ionicons name="sparkles" size={14} color={ARCADE.bgDeep} />
              <Text style={styles.compactBundlePillText}>All Packs • $49.99</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.compactUpsellPill, styles.compactVipPill]}
              onPress={handleSubscriptionPurchaseFromDialog}
              disabled={isLoadingSubscription}
              activeOpacity={0.85}
            >
              <Ionicons name="flash" size={14} color={ARCADE.cyan} />
              <Text style={styles.compactVipPillText}>VIP • $4.99/mo</Text>
            </TouchableOpacity>
          </View>
        )}

        {showValueComparison && renderValueComparison()}

        {searchQuery.trim() === '' && actualFeaturedPacks.length > 0 && (
          <View style={styles.featuredSection}>
            <TouchableOpacity
              style={styles.featuredHeader}
              onPress={() => setFeaturedSectionCollapsed((prev) => !prev)}
              activeOpacity={0.8}
            >
              <View style={styles.featuredTitleRow}>
                <Ionicons name="sparkles" size={15} color={ARCADE.gold} style={{ marginRight: 6 }} />
                <Text style={styles.featuredTitle}>FEATURED SPOTLIGHT</Text>
              </View>
              <Ionicons
                name={featuredSectionCollapsed ? 'chevron-down' : 'chevron-up'}
                size={18}
                color={ARCADE.gold}
              />
            </TouchableOpacity>

            {!featuredSectionCollapsed && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.featuredScrollContent}
              >
                {actualFeaturedPacks.map(renderCompactFeaturedPack)}
              </ScrollView>
            )}
          </View>
        )}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryChipRow}
        >
          {CATEGORY_FILTERS.map(({ key, label }) => {
            const count = categoryCounts[key] || 0;
            if (key !== 'All' && count === 0) return null;
            const isActive = selectedCategory === key;
            return (
              <TouchableOpacity
                key={key}
                style={[styles.categoryChip, isActive && styles.categoryChipActive]}
                onPress={() => {
                  setSelectedCategory(key);
                  setCurrentPage(1);
                }}
                activeOpacity={0.8}
              >
                <Text style={[styles.categoryChipText, isActive && styles.categoryChipTextActive]}>
                  {label}
                </Text>
                <View style={[styles.categoryChipCount, isActive && styles.categoryChipCountActive]}>
                  <Text
                    style={[
                      styles.categoryChipCountText,
                      isActive && styles.categoryChipCountTextActive,
                    ]}
                  >
                    {count}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    );
  }, [
    activeTab,
    actualFeaturedPacks,
    categoryCounts,
    featuredSectionCollapsed,
    handleEverythingBundlePurchase,
    handleSubscriptionPurchaseFromDialog,
    hasFullAccess,
    isLoadingSubscription,
    renderCompactFeaturedPack,
    renderValueComparison,
    searchQuery,
    selectedCategory,
    showValueComparison,
  ]);

  const renderListFooter = useCallback(() => {
    const isBundlePurchasing = isPurchasing('everything_bundle');

    if (paginatedPacks.length < filteredPacks.length) {
      return (
        <View style={styles.loadMoreContainer}>
          <ActivityIndicator color={ARCADE.cyan} size="small" />
          <Text style={styles.loadMoreText}>Loading more packs...</Text>
        </View>
      );
    }

    if (activeTab !== 'Premium') {
      if (filteredPacks.length === 0) return null;
      return (
        <View style={styles.endOfListContainer}>
          <Text style={styles.endOfListText}>All free stage packs loaded</Text>
        </View>
      );
    }

    return (
      <View style={styles.everythingBundleContainer}>
        {!subscriptionStatus.isActive && !isEverythingBundlePurchased && (
          <TouchableOpacity
            style={styles.subscriptionButtonLarge}
            onPress={handleSubscriptionPurchaseFromDialog}
            disabled={isLoadingSubscription}
            activeOpacity={0.85}
          >
            <View style={styles.subscriptionBackground}>
              {isLoadingSubscription && (
                <View style={styles.subscriptionPurchasingOverlay}>
                  <ActivityIndicator size="large" color={ARCADE.gold} />
                  <Text style={styles.subscriptionPurchasingText}>Starting Subscription...</Text>
                </View>
              )}

              <View style={styles.subscriptionContent}>
                <View style={styles.subscriptionTitleContainer}>
                  <View style={styles.vipPill}>
                    <Text style={styles.vipPillText}>ALL-ACCESS PASS</Text>
                  </View>
                  <Text style={styles.subscriptionTitle}>MONTHLY VIP</Text>
                  <Text style={styles.subscriptionSubtitle}>
                    All Premium Packs • Cancel Anytime
                  </Text>
                </View>

                <View style={styles.subscriptionPriceContainer}>
                  <Text style={styles.subscriptionPrice}>$4.99</Text>
                  <Text style={styles.subscriptionSavings}>/ month</Text>
                </View>
              </View>
            </View>
          </TouchableOpacity>
        )}

        {!isEverythingBundlePurchased ? (
          <TouchableOpacity
            style={styles.everythingBundleButton}
            onPress={handleEverythingBundlePurchase}
            disabled={isBundlePurchasing}
            activeOpacity={0.85}
          >
            <ImageBackground
              source={require('../assets/bundle-background.jpg')}
              style={styles.bundleBackground}
              imageStyle={{ borderRadius: 16 }}
            >
              <View style={styles.bundleOverlay} />

              {isBundlePurchasing && (
                <View style={styles.bundlePurchasingOverlay}>
                  <ActivityIndicator size="large" color={ARCADE.gold} />
                  <Text style={styles.bundlePurchasingText}>Unlocking Bundle...</Text>
                </View>
              )}

              <View style={styles.bundleContent}>
                <View style={styles.bundleTitleContainer}>
                  <View style={styles.bestValuePill}>
                    <Text style={styles.bestValuePillText}>BEST VALUE • LIFETIME</Text>
                  </View>
                  <Text style={styles.bundleTitle}>EVERYTHING BUNDLE</Text>
                  <Text style={styles.bundleSubtitle}>
                    Every Current & Future Pack Forever
                  </Text>
                </View>

                <View style={styles.bundlePriceContainer}>
                  <Text style={styles.bundlePrice}>$49.99</Text>
                  <Text style={styles.bundleSavings}>ONE-TIME</Text>
                </View>
              </View>
            </ImageBackground>
          </TouchableOpacity>
        ) : (
          <View style={styles.everythingBundlePurchasedBar}>
            <Ionicons name="trophy" size={20} color={ARCADE.bgDeep} style={{ marginRight: 8 }} />
            <Text style={styles.bundlePurchasedBarText}>EVERYTHING BUNDLE UNLOCKED</Text>
          </View>
        )}
      </View>
    );
  }, [
    activeTab,
    filteredPacks.length,
    handleEverythingBundlePurchase,
    handleSubscriptionPurchaseFromDialog,
    isEverythingBundlePurchased,
    isLoadingSubscription,
    isPurchasing,
    paginatedPacks.length,
    subscriptionStatus.isActive,
  ]);

  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      tintColor={ARCADE.cyan}
      colors={[ARCADE.cyan]}
      progressBackgroundColor={Platform.OS === 'android' ? ARCADE.bgSurface : undefined}
    />
  );

  return (
    <ImageBackground
      source={require('../assets/gameshow.jpg')}
      style={styles.container}
      fadeDuration={Platform.OS === 'android' ? 300 : 0}
    >
      <View style={styles.stageBackdrop} pointerEvents="none" />

      {loading || loadingImages ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator
            size="large"
            color={ARCADE.cyan}
            style={Platform.OS === 'android' ? { transform: [{ scale: 1.2 }] } : undefined}
          />
          <Text style={styles.loadingText}>
            {loadingImages ? 'Loading Stage Decks...' : 'Tuning Trivia Packs...'}
          </Text>
        </View>
      ) : (
        <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBackPress}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="arrow-back" size={24} color={ARCADE.gold} />
            </TouchableOpacity>

            <View style={styles.headerTitleContainer}>
              <TouchableOpacity
                onPressIn={handleLongPressStart}
                onPressOut={handleLongPressEnd}
                onTouchCancel={handleLongPressEnd}
                activeOpacity={1}
              >
                <View style={styles.twoToneTitleRow}>
                  <Text style={styles.headerTitleGold}>TRIVIA </Text>
                  <Text style={styles.headerTitleCyan}>PACKS</Text>
                </View>
                {betaMode && <Text style={styles.betaBadgeText}>BETA MODE</Text>}
                {gameMode === 'TriviaONLY' && (
                  <Text style={styles.gameModeSubtitle}>KNOWLEDGE ONLY</Text>
                )}
                {gameMode === 'SoloBlitz' && (
                  <Text style={styles.gameModeSubtitle}>60s SOLO BLITZ</Text>
                )}
              </TouchableOpacity>
            </View>

            <View style={styles.headerActions}>
              {subscriptionStatus.isActive && (
                <View style={styles.subscribedLabel}>
                  <Ionicons
                    name="checkmark-circle"
                    size={14}
                    color={ARCADE.mint}
                    style={{ marginRight: 4 }}
                  />
                  <Text style={styles.subscribedLabelText}>VIP</Text>
                </View>
              )}
            </View>
          </View>

          <MarqueeStrip />

          {isDevMode && isSimulatorDev && (
            <View style={styles.devModeContainer}>
              <Text style={styles.devModeContainerText}>
                Dev Mode (Mock Purchases Active)
              </Text>
              <TouchableOpacity
                style={styles.devModeButton}
                onPress={() => setDevModePacksVisible((prev) => !prev)}
              >
                <Text style={styles.devModeButtonText}>
                  {devModePacksVisible ? 'Hide Dev' : 'Show Dev'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.devModeButton, { marginLeft: 8 }]}
                onPress={() => setShowValueComparison(true)}
              >
                <Text style={styles.devModeButtonText}>Value Card</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.tabContainerWrapper}>
            <View style={styles.tabContainer}>
              <TouchableOpacity
                style={[styles.tabButton, activeTab === 'Basic' && styles.activeBasicTabButton]}
                onPress={() => handleTabChange('Basic')}
                activeOpacity={0.85}
              >
                <Text
                  style={[styles.tabText, activeTab === 'Basic' && styles.activeBasicTabText]}
                >
                  Basic Packs
                </Text>
                {activeTab === 'Basic' && <View style={styles.basicTabIndicator} />}
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.tabButton,
                  activeTab === 'Premium' && styles.activePremiumTabButton,
                ]}
                onPress={() => handleTabChange('Premium')}
                activeOpacity={0.85}
              >
                <Text
                  style={[
                    styles.tabText,
                    activeTab === 'Premium' && styles.activePremiumTabText,
                  ]}
                >
                  Premium Packs
                </Text>
                {activeTab === 'Premium' && <View style={styles.premiumTabIndicator} />}

                <View style={styles.newBadge}>
                  <Text style={styles.newBadgeText}>
                    {visiblePacks.Premium.length > 0 ? `${visiblePacks.Premium.length}` : 'MORE'}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.searchContainer}>
            <Ionicons name="search" size={17} color={ARCADE.cyan} style={{ marginRight: 9 }} />
            <TextInput
              style={styles.searchInput}
              placeholder={
                activeTab === 'Basic' ? 'Search basic packs...' : 'Search premium packs...'
              }
              placeholderTextColor={ARCADE.textMuted}
              value={searchQuery}
              onChangeText={(text) => {
                setSearchQuery(text);
                setCurrentPage(1);
              }}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setSearchQuery('');
                  setCurrentPage(1);
                }}
              >
                <Ionicons name="close-circle" size={18} color={ARCADE.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <FlatList
            data={paginatedPacks}
            keyExtractor={(item) => `${activeTab}-${item.id}`}
            renderItem={renderPackItem}
            numColumns={2}
            columnWrapperStyle={styles.gridRow}
            refreshControl={refreshControl}
            initialNumToRender={Platform.OS === 'android' ? 6 : 8}
            maxToRenderPerBatch={Platform.OS === 'android' ? 4 : 6}
            windowSize={Platform.OS === 'android' ? 5 : 7}
            removeClippedSubviews
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            onEndReached={() => {
              if (paginatedPacks.length < filteredPacks.length) {
                setCurrentPage((prev) => prev + 1);
              }
            }}
            onEndReachedThreshold={0.5}
            ListHeaderComponent={renderListHeader}
            ListFooterComponent={renderListFooter}
            ListEmptyComponent={
              <View style={styles.noResultsContainer}>
                <Ionicons name="search-outline" size={40} color={ARCADE.gold} />
                <Text style={styles.noResultsText}>No packs found</Text>
                <Text style={styles.noResultsSubText}>Try a different search or category</Text>
              </View>
            }
          />

          <Modal
            transparent
            visible={packDetailVisible}
            onRequestClose={closePackDetail}
            animationType="fade"
            hardwareAccelerated
            presentationStyle="overFullScreen"
          >
            <TouchableOpacity
              style={styles.modalBackground}
              activeOpacity={1}
              onPress={closePackDetail}
            >
              <TouchableWithoutFeedback>
                <View style={styles.packDetailContainer}>
                  {selectedDetailPack && (
                    <>
                      <View style={styles.packDetailHeader}>
                        <Text style={styles.packDetailTitle}>{selectedDetailPack.name}</Text>
                        <TouchableOpacity
                          onPress={closePackDetail}
                          style={styles.dialogCloseButton}
                        >
                          <Ionicons name="close" size={20} color={ARCADE.gold} />
                        </TouchableOpacity>
                      </View>

                      <ImageBackground
                        source={selectedDetailPack.image}
                        style={styles.packDetailImage}
                        imageStyle={{ borderRadius: 12 }}
                      >
                        <View style={styles.packDetailOverlay} />

                        <View style={styles.detailBadgeRow}>
                          <View style={styles.detailBadgeLeftGroup}>
                            {selectedDetailPack.category && (
                              <View style={styles.packDetailCategory}>
                                <Text style={styles.packDetailCategoryText}>
                                  {selectedDetailPack.category}
                                </Text>
                              </View>
                            )}

                            {featuredPackIds.includes(selectedDetailPack.id) &&
                              !selectedDetailPack.isComingSoon && (
                                <View style={styles.packDetailFeatured}>
                                  <Ionicons name="star" size={13} color={ARCADE.bgDeep} />
                                </View>
                              )}
                          </View>

                          {selectedDetailPack.isUnlocked ? (
                            <View style={styles.detailPurchasedBadge}>
                              <Text style={styles.detailOwnedBadgeText}>OWNED</Text>
                            </View>
                          ) : selectedDetailPack.isComingSoon ? (
                            <View style={styles.detailComingSoonBadge}>
                              <Text style={styles.detailStatusBadgeText}>COMING SOON</Text>
                            </View>
                          ) : (selectedDetailPack.tier === 'Premium' || selectedDetailPack.isPaid) &&
                            !betaMode &&
                            !isDevMode ? (
                            <View style={styles.packDetailPrice}>
                              <Text style={styles.packDetailPriceText}>
                                {selectedDetailPack.defaultPrice || '$3.99'}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      </ImageBackground>

                      <View style={styles.packDetailInfo}>
                        <Text style={styles.packDetailDescription}>
                          {selectedDetailPack.description ||
                            `Test your knowledge with this exciting ${
                              selectedDetailPack.category || 'trivia'
                            } pack! Challenge your friends or play solo.`}
                        </Text>
                      </View>

                      {selectedDetailPack.isComingSoon ? (
                        <TouchableOpacity
                          style={styles.comingSoonButton}
                          onPress={() => {
                            closePackDetail();
                            handleEverythingBundlePurchase();
                          }}
                        >
                          <Text style={styles.comingSoonButtonText}>Get Everything Bundle</Text>
                          <Ionicons name="gift" size={22} color={ARCADE.bgDeep} />
                        </TouchableOpacity>
                      ) : (selectedDetailPack.tier === 'Premium' || selectedDetailPack.isPaid) &&
                        !selectedDetailPack.isUnlocked &&
                        !betaMode &&
                        !isDevMode ? (
                        <TouchableOpacity
                          style={styles.purchasePackButton}
                          onPress={() => {
                            closePackDetail();
                            handlePurchase(selectedDetailPack);
                          }}
                          disabled={isPurchasing(selectedDetailPack.id)}
                        >
                          {isPurchasing(selectedDetailPack.id) ? (
                            <>
                              <ActivityIndicator size="small" color={ARCADE.bgDeep} />
                              <Text style={styles.purchasePackButtonText}>Purchasing...</Text>
                            </>
                          ) : (
                            <>
                              <Text style={styles.purchasePackButtonText}>
                                Unlock Pack ({selectedDetailPack.defaultPrice || '$3.99'})
                              </Text>
                              <Ionicons name="sparkles" size={20} color={ARCADE.bgDeep} />
                            </>
                          )}
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          style={styles.playPackButton}
                          onPress={() => {
                            closePackDetail();
                            handleSelectPack(selectedDetailPack);
                          }}
                        >
                          <Text style={styles.playPackButtonText}>
                            {selectedDetailPack.isUnlocked ? 'START SHOW' : 'PLAY FREE PACK'}
                          </Text>
                          <Ionicons name="play" size={22} color={ARCADE.bgDeep} />
                        </TouchableOpacity>
                      )}
                    </>
                  )}
                </View>
              </TouchableWithoutFeedback>
            </TouchableOpacity>
          </Modal>

          <PurchaseDialog
            visible={showPurchaseDialog}
            product={pendingProduct}
            onClose={() => {
              setPendingProduct(null);
              setShowPurchaseDialog(false);
            }}
            onConfirm={confirmPurchase}
          />

          {showToast && (
            <Animated.View style={styles.toastContainer}>
              <Text style={styles.toastText}>{toastMessage}</Text>
            </Animated.View>
          )}
        </Animated.View>
      )}
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    backgroundColor: ARCADE.bgDeep,
    paddingTop: Platform.OS === 'android' ? 30 : 50,
    paddingBottom: Platform.OS === 'android' ? 28 : 16,
  },
  stageBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(18, 8, 46, 0.85)',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: ARCADE.cyan,
    fontSize: 17,
    fontWeight: '700',
    marginTop: 12,
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  content: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    position: 'relative',
    height: 48,
  },
  backButton: {
    position: 'absolute',
    left: 0,
    zIndex: 10,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 14,
    padding: 9,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    shadowColor: ARCADE.gold,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 6,
    elevation: 4,
  },
  headerTitleContainer: { flex: 1, alignItems: 'center', paddingHorizontal: 56 },
  twoToneTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  headerTitleGold: {
    fontSize: Platform.OS === 'android' ? 21 : 23,
    color: ARCADE.gold,
    fontWeight: '900',
    letterSpacing: 1.4,
    textShadowColor: 'rgba(255, 215, 0, 0.45)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  headerTitleCyan: {
    fontSize: Platform.OS === 'android' ? 21 : 23,
    color: ARCADE.cyan,
    fontWeight: '900',
    letterSpacing: 1.4,
    textShadowColor: 'rgba(0, 229, 255, 0.55)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  betaBadgeText: {
    color: ARCADE.mint,
    fontSize: 11,
    textAlign: 'center',
    fontWeight: '800',
    letterSpacing: 1,
  },
  gameModeSubtitle: {
    color: ARCADE.magenta,
    fontSize: 11,
    textAlign: 'center',
    fontWeight: '800',
    letterSpacing: 1.2,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    position: 'absolute',
    right: 0,
    zIndex: 10,
    alignItems: 'center',
  },
  subscribedLabel: {
    backgroundColor: 'rgba(0, 245, 160, 0.16)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: ARCADE.mint,
  },
  subscribedLabelText: { color: ARCADE.mint, fontWeight: '900', fontSize: 11, letterSpacing: 0.8 },
  marqueeStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6,
    marginBottom: 10,
    backgroundColor: 'rgba(27, 13, 66, 0.85)',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.28)',
  },
  marqueeBulb: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 4,
    elevation: 3,
  },
  tabContainerWrapper: { marginBottom: 10 },
  tabContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 16,
    padding: 4,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.35)',
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Platform.OS === 'android' ? 8 : 10,
    position: 'relative',
    borderRadius: 12,
  },
  activeBasicTabButton: {
    backgroundColor: 'rgba(0, 229, 255, 0.18)',
    borderWidth: 1,
    borderColor: ARCADE.cyan,
  },
  activePremiumTabButton: {
    backgroundColor: 'rgba(255, 46, 147, 0.22)',
    borderWidth: 1,
    borderColor: ARCADE.magenta,
  },
  tabText: {
    fontSize: Platform.OS === 'android' ? 14.5 : 15.5,
    color: ARCADE.textMuted,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  activeBasicTabText: { color: ARCADE.cyan },
  activePremiumTabText: { color: ARCADE.gold },
  basicTabIndicator: {
    position: 'absolute',
    bottom: 2,
    width: '34%',
    height: 2.5,
    backgroundColor: ARCADE.cyan,
    borderRadius: 2,
  },
  premiumTabIndicator: {
    position: 'absolute',
    bottom: 2,
    width: '34%',
    height: 2.5,
    backgroundColor: ARCADE.magenta,
    borderRadius: 2,
  },
  newBadge: {
    position: 'absolute',
    top: -7,
    right: 8,
    backgroundColor: ARCADE.magenta,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderWidth: 1,
    borderColor: ARCADE.gold,
  },
  newBadgeText: { color: ARCADE.textPrimary, fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: Platform.OS === 'android' ? 7 : 10,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.42)',
  },
  searchInput: { flex: 1, color: ARCADE.textPrimary, fontSize: 15, fontWeight: '600' },
  premiumHeaderBlock: { marginBottom: 8 },
  compactUpsellBar: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  compactUpsellPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  compactBundlePill: { backgroundColor: ARCADE.gold },
  compactBundlePillText: { color: ARCADE.bgDeep, fontSize: 12.5, fontWeight: '900', letterSpacing: 0.3 },
  compactVipPill: { backgroundColor: ARCADE.bgElevated, borderWidth: 1.5, borderColor: ARCADE.cyan },
  compactVipPillText: { color: ARCADE.cyan, fontSize: 12.5, fontWeight: '900', letterSpacing: 0.3 },
  featuredSection: {
    marginBottom: 12,
    backgroundColor: 'rgba(27, 13, 66, 0.78)',
    borderRadius: 15,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.38)',
  },
  featuredHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 2,
    paddingVertical: 6,
  },
  featuredTitleRow: { flexDirection: 'row', alignItems: 'center' },
  featuredTitle: { color: ARCADE.gold, fontSize: 13.5, fontWeight: '900', letterSpacing: 1.1 },
  featuredScrollContent: { paddingTop: 4, paddingBottom: 6 },
  compactFeaturedPack: {
    height: 92,
    marginRight: 10,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
  },
  compactFeaturedPackOwned: { borderColor: ARCADE.mint },
  compactFeaturedPackImage: { width: '100%', height: '100%', justifyContent: 'flex-end' },
  compactFeaturedPackOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(18, 8, 46, 0.22)' },
  compactFeaturedStar: {
    position: 'absolute',
    top: 7,
    left: 7,
    backgroundColor: ARCADE.gold,
    borderRadius: 10,
    padding: 3,
  },
  compactFeaturedPricePill: {
    position: 'absolute',
    top: 7,
    right: 7,
    backgroundColor: ARCADE.gold,
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  compactFeaturedPriceText: { color: ARCADE.bgDeep, fontSize: 10, fontWeight: '900' },
  compactFeaturedTextContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 8,
    paddingVertical: 5,
    backgroundColor: 'rgba(18, 8, 46, 0.9)',
  },
  compactFeaturedPackName: { color: ARCADE.textPrimary, fontSize: 13.5, fontWeight: '800' },
  compactFeaturedPackQuestions: { color: ARCADE.mint, fontSize: 10.5, fontWeight: '800' },
  compactFeaturedPackPurchased: {
    position: 'absolute',
    top: 7,
    right: 7,
    backgroundColor: ARCADE.mint,
    borderRadius: 10,
    width: 19,
    height: 19,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 3,
  },
  categoryChipRow: { paddingBottom: 8, gap: 8 },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ARCADE.bgSurface,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(196, 181, 253, 0.35)',
    gap: 6,
  },
  categoryChipActive: { backgroundColor: 'rgba(0, 229, 255, 0.2)', borderColor: ARCADE.cyan },
  categoryChipText: { color: ARCADE.textMuted, fontSize: 13, fontWeight: '800' },
  categoryChipTextActive: { color: ARCADE.textPrimary },
  categoryChipCount: {
    backgroundColor: ARCADE.bgElevated,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  categoryChipCountActive: { backgroundColor: ARCADE.cyan },
  categoryChipCountText: { color: ARCADE.textMuted, fontSize: 11, fontWeight: '900' },
  categoryChipCountTextActive: { color: ARCADE.bgDeep },
  gridRow: { justifyContent: 'space-between', marginBottom: 12 },
  listContent: { paddingBottom: Platform.OS === 'android' ? 40 : 20 },
  packItem: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.5)',
    height: 158,
    backgroundColor: ARCADE.bgCard,
    ...Platform.select({
      ios: {
        shadowColor: ARCADE.cyan,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 7,
      },
      android: { elevation: 5 },
    }),
  },
  disabledPack: { opacity: 0.72 },
  errorPack: { borderColor: ARCADE.magenta, borderWidth: 2 },
  featuredPackItem: { borderColor: ARCADE.gold, borderWidth: 2 },
  purchasedPackItem: {
    borderColor: ARCADE.mint,
    borderWidth: 2,
    shadowColor: ARCADE.mint,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 6,
  },
  comingSoonPackItem: { borderColor: ARCADE.amber, borderWidth: 1.5 },
  imageBackground: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(18, 8, 46, 0.16)' },
  textGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 58,
    backgroundColor: 'rgba(18, 8, 46, 0.9)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
  },
  packTextContainer: {
    position: 'absolute',
    bottom: 7,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    minHeight: 44,
  },
  packText: {
    color: ARCADE.textPrimary,
    fontSize: Platform.OS === 'android' ? 14 : 15.5,
    fontWeight: '900',
    textAlign: 'center',
    width: '100%',
    letterSpacing: 0.25,
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
    includeFontPadding: false,
  },
  questionCountText: { color: ARCADE.mint, fontSize: 10.5, fontWeight: '800', marginTop: 2 },
  purchasedCheckmark: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: ARCADE.mint,
    borderRadius: 11,
    width: 22,
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 3,
  },
  comingSoonBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: ARCADE.amber,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 7,
    zIndex: 3,
  },
  comingSoonText: { color: ARCADE.bgDeep, fontSize: 9.5, fontWeight: '900', letterSpacing: 0.4 },
  errorIndicator: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: ARCADE.bgDeep,
    padding: 4,
    borderRadius: 12,
    zIndex: 3,
  },
  categoryBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(18, 8, 46, 0.86)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.7)',
    zIndex: 2,
  },
  categoryBadgeText: { color: ARCADE.cyan, fontSize: 10, fontWeight: '800', letterSpacing: 0.3 },
  featuredStarIndicator: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: ARCADE.bgDeep,
    borderRadius: 11,
    padding: 4,
    borderWidth: 1,
    borderColor: ARCADE.gold,
    zIndex: 2,
  },
  priceTagContainer: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: ARCADE.gold,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    zIndex: 3,
  },
  priceTagText: { color: ARCADE.bgDeep, fontWeight: '900', fontSize: 12 },
  purchasingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(18, 8, 46, 0.84)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
  },
  purchasingText: {
    color: ARCADE.gold,
    fontSize: 13.5,
    fontWeight: '800',
    marginTop: 8,
    textAlign: 'center',
  },
  loadMoreContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 18,
  },
  loadMoreText: { color: ARCADE.cyan, marginLeft: 10, fontSize: 14.5, fontWeight: '700' },
  noResultsContainer: { justifyContent: 'center', alignItems: 'center', padding: 24, marginTop: 32 },
  noResultsText: { color: ARCADE.gold, fontSize: 19, fontWeight: '900', marginTop: 10 },
  noResultsSubText: { color: ARCADE.textMuted, fontSize: 14.5, marginTop: 4, textAlign: 'center' },
  endOfListContainer: { padding: 16, alignItems: 'center' },
  endOfListText: { color: ARCADE.textMuted, fontSize: 13, fontWeight: '600' },
  toastContainer: {
    position: 'absolute',
    top: 104,
    left: 16,
    right: 16,
    backgroundColor: ARCADE.bgElevated,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 10,
    zIndex: 10000,
  },
  toastText: {
    color: ARCADE.gold,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 19,
  },
  devModeContainer: {
    backgroundColor: 'rgba(255, 158, 0, 0.16)',
    padding: 9,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: ARCADE.amber,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  devModeContainerText: { color: ARCADE.amber, fontSize: 11.5, fontWeight: '800', flex: 1 },
  devModeButton: {
    backgroundColor: ARCADE.bgSurface,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ARCADE.amber,
  },
  devModeButtonText: { color: ARCADE.textPrimary, fontSize: 11, fontWeight: '700' },
  modalBackground: {
    flex: 1,
    backgroundColor: 'rgba(10, 4, 28, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  packDetailContainer: {
    backgroundColor: ARCADE.bgSurface,
    width: '88%',
    maxWidth: 400,
    borderRadius: 20,
    padding: 20,
    borderWidth: 2,
    borderColor: ARCADE.gold,
    ...Platform.select({
      ios: {
        shadowColor: ARCADE.gold,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.35,
        shadowRadius: 14,
      },
      android: { elevation: 12 },
    }),
  },
  packDetailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  packDetailTitle: {
    color: ARCADE.gold,
    fontSize: 21,
    fontWeight: '900',
    flex: 1,
    paddingRight: 10,
    letterSpacing: 0.4,
  },
  detailBadgeRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailBadgeLeftGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detailPurchasedBadge: {
    backgroundColor: ARCADE.mint,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  detailOwnedBadgeText: { color: ARCADE.bgDeep, fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },
  detailComingSoonBadge: {
    backgroundColor: ARCADE.amber,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  detailStatusBadgeText: { color: ARCADE.bgDeep, fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },
  packDetailImage: {
    height: 155,
    width: '100%',
    marginBottom: 15,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.4)',
  },
  packDetailOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(18, 8, 46, 0.25)' },
  packDetailCategory: {
    backgroundColor: 'rgba(18, 8, 46, 0.88)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ARCADE.cyan,
  },
  packDetailCategoryText: { color: ARCADE.cyan, fontSize: 11.5, fontWeight: '800' },
  packDetailPrice: {
    backgroundColor: ARCADE.gold,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  packDetailPriceText: { color: ARCADE.bgDeep, fontSize: 14, fontWeight: '900' },
  packDetailFeatured: { backgroundColor: ARCADE.gold, padding: 5, borderRadius: 12 },
  packDetailInfo: { marginBottom: 18 },
  packDetailDescription: { color: ARCADE.textPrimary, fontSize: 15, lineHeight: 22 },
  playPackButton: {
    flexDirection: 'row',
    backgroundColor: ARCADE.mint,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playPackButtonText: {
    color: ARCADE.bgDeep,
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 0.8,
    marginRight: 8,
  },
  purchasePackButton: {
    flexDirection: 'row',
    backgroundColor: ARCADE.gold,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  purchasePackButtonText: { color: ARCADE.bgDeep, fontSize: 17, fontWeight: '900', marginRight: 8 },
  comingSoonButton: {
    flexDirection: 'row',
    backgroundColor: ARCADE.amber,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  comingSoonButtonText: { color: ARCADE.bgDeep, fontSize: 17, fontWeight: '900', marginRight: 8 },
  everythingBundleContainer: {
    marginBottom: Platform.OS === 'android' ? 30 : 20,
    marginTop: 8,
  },
  subscriptionButtonLarge: {
    width: '100%',
    height: 112,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: ARCADE.cyan,
    marginBottom: 14,
    ...Platform.select({
      ios: {
        shadowColor: ARCADE.cyan,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.4,
        shadowRadius: 8,
      },
      android: { elevation: 6 },
    }),
  },
  subscriptionBackground: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    backgroundColor: ARCADE.bgElevated,
  },
  subscriptionPurchasingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(18, 8, 46, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
  },
  subscriptionPurchasingText: {
    color: ARCADE.gold,
    fontSize: 16,
    fontWeight: '800',
    marginTop: 12,
    textAlign: 'center',
  },
  subscriptionContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
  },
  subscriptionTitleContainer: { flex: 1, paddingRight: 10 },
  vipPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(0, 229, 255, 0.18)',
    borderColor: ARCADE.cyan,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginBottom: 4,
  },
  vipPillText: { color: ARCADE.cyan, fontSize: 9.5, fontWeight: '900', letterSpacing: 0.8 },
  subscriptionTitle: { color: ARCADE.textPrimary, fontSize: 20, fontWeight: '900', letterSpacing: 0.6 },
  subscriptionSubtitle: { color: ARCADE.textMuted, fontSize: 12.5, marginTop: 3, fontWeight: '600' },
  subscriptionPriceContainer: {
    backgroundColor: ARCADE.bgDeep,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
  },
  subscriptionPrice: { color: ARCADE.cyan, fontSize: 20, fontWeight: '900' },
  subscriptionSavings: { color: ARCADE.textMuted, fontSize: 11, fontWeight: '700', marginTop: 1 },
  everythingBundleButton: {
    width: '100%',
    height: 118,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: ARCADE.gold,
    ...Platform.select({
      ios: {
        shadowColor: ARCADE.gold,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.45,
        shadowRadius: 10,
      },
      android: { elevation: 8 },
    }),
  },
  bundleBackground: { width: '100%', height: '100%', justifyContent: 'center' },
  bundleOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(18, 8, 46, 0.72)' },
  bundlePurchasingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(18, 8, 46, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
    borderRadius: 16,
  },
  bundlePurchasingText: {
    color: ARCADE.gold,
    fontSize: 16,
    fontWeight: '800',
    marginTop: 12,
    textAlign: 'center',
  },
  bundleContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
  },
  bundleTitleContainer: { flex: 1, paddingRight: 10 },
  bestValuePill: {
    alignSelf: 'flex-start',
    backgroundColor: ARCADE.magenta,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginBottom: 4,
  },
  bestValuePillText: { color: ARCADE.textPrimary, fontSize: 9.5, fontWeight: '900', letterSpacing: 0.8 },
  bundleTitle: { color: ARCADE.gold, fontSize: 20, fontWeight: '900', letterSpacing: 0.6 },
  bundleSubtitle: { color: ARCADE.textPrimary, fontSize: 12.5, marginTop: 3, fontWeight: '600' },
  bundlePriceContainer: {
    backgroundColor: ARCADE.bgDeep,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
  },
  bundlePrice: { color: ARCADE.gold, fontSize: 20, fontWeight: '900' },
  bundleSavings: { color: ARCADE.mint, fontSize: 10.5, fontWeight: '900', marginTop: 2, letterSpacing: 0.5 },
  everythingBundlePurchasedBar: {
    flexDirection: 'row',
    justifyContent: 'center',
    backgroundColor: ARCADE.mint,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  bundlePurchasedBarText: { color: ARCADE.bgDeep, fontSize: 16, fontWeight: '900', letterSpacing: 0.6 },
  dialogOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 4, 28, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  purchaseDialog: {
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 20,
    padding: 20,
    width: '90%',
    maxWidth: 400,
    borderWidth: 2,
    borderColor: ARCADE.gold,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 12,
  },
  dialogHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  dialogTitle: { fontSize: 18, fontWeight: '900', color: ARCADE.gold, letterSpacing: 0.8 },
  dialogCloseButton: {
    backgroundColor: ARCADE.bgElevated,
    borderRadius: 12,
    padding: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.35)',
  },
  productPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
    padding: 12,
    backgroundColor: ARCADE.bgCard,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.35)',
  },
  previewImage: { width: 60, height: 60, borderRadius: 10, marginRight: 14 },
  previewInfo: { flex: 1 },
  previewName: { fontSize: 17, fontWeight: '900', color: ARCADE.textPrimary, marginBottom: 6 },
  previewPricePill: {
    alignSelf: 'flex-start',
    backgroundColor: ARCADE.gold,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
  },
  previewPrice: { fontSize: 14, color: ARCADE.bgDeep, fontWeight: '900' },
  purchaseDetails: { marginBottom: 18 },
  detailsTitle: { fontSize: 14, fontWeight: '800', color: ARCADE.cyan, marginBottom: 10, letterSpacing: 0.4 },
  benefitsList: { gap: 8 },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  benefitText: { fontSize: 13.5, color: ARCADE.textPrimary, flex: 1 },
  dialogActions: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  cancelDialogButton: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    backgroundColor: ARCADE.bgElevated,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(196, 181, 253, 0.35)',
  },
  cancelDialogText: { fontWeight: '800', color: ARCADE.textMuted },
  confirmButton: {
    flex: 2,
    padding: 14,
    borderRadius: 12,
    backgroundColor: ARCADE.gold,
    alignItems: 'center',
  },
  confirmButtonText: { fontWeight: '900', color: ARCADE.bgDeep, fontSize: 15 },
  securityNote: { fontSize: 11.5, color: ARCADE.textMuted, textAlign: 'center' },
  valueComparisonCard: {
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 18,
    padding: 18,
    marginBottom: 14,
    borderWidth: 2,
    borderColor: ARCADE.gold,
    position: 'relative',
  },
  valueComparisonTitle: {
    color: ARCADE.gold,
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.8,
    textAlign: 'center',
    marginBottom: 14,
  },
  valueOption: {
    backgroundColor: ARCADE.bgCard,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(196, 181, 253, 0.3)',
    position: 'relative',
  },
  valueOptionPopular: { borderColor: ARCADE.gold, borderWidth: 2, backgroundColor: ARCADE.bgElevated },
  valueOptionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  valueOptionTitle: { color: ARCADE.textPrimary, fontSize: 15, fontWeight: '800' },
  valueOptionPrice: { color: ARCADE.gold, fontSize: 14, fontWeight: '900' },
  valueOptionDesc: { color: ARCADE.textMuted, fontSize: 12, lineHeight: 17 },
  popularBadge: {
    position: 'absolute',
    top: -9,
    right: 10,
    backgroundColor: ARCADE.magenta,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  popularBadgeText: { color: ARCADE.textPrimary, fontSize: 9, fontWeight: '900' },
  valueComparisonClose: { position: 'absolute', top: 12, right: 12, padding: 4 },
});

export default TriviaPackSelectionScreen;
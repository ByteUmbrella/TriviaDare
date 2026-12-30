import React, { useState, useEffect, useCallback, memo, useRef, useMemo } from 'react';
import {
  Text,
  TouchableOpacity,
  StyleSheet,
  View,
  Modal,
  ImageBackground,
  Dimensions,
  Platform,
  TextInput,
  Alert,
  ScrollView,
  FlatList,
  Animated,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  TouchableWithoutFeedback,
  Pressable,
  ActivityIndicator,
  Image,
  Vibration,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Animatable from 'react-native-animatable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, CommonActions } from '@react-navigation/native';
import { debounce } from 'lodash';
import { database } from '../config/firebaseConfig';
import { useFirebase } from '../Context/multiplayer/FirebaseContext';
import { useCustomDares } from '../Context/CustomDaresContext';
import revenueCatManager, {
  PRODUCT_IDS,
  DARES_TO_PRODUCT_MAP,
} from '../Context/RevenueCatManager';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const ARCADE = {
  bgDeep: '#12082E',
  bgSurface: '#1B0D42',
  bgCard: '#231154',
  bgElevated: '#2D176B',
  scrim: 'rgba(18, 8, 46, 0.82)',
  gold: '#FFD700',
  cyan: '#00E5FF',
  magenta: '#FF2E93',
  mint: '#00F5A0',
  amber: '#FF9E00',
  textPrimary: '#FFFFFF',
  textMuted: '#C4B5FD',
};

const MARQUEE_BULBS = [ARCADE.gold, ARCADE.cyan, ARCADE.magenta, ARCADE.mint];

const IS_TABLET =
  Platform.OS === 'ios'
    ? SCREEN_WIDTH >= 744 && SCREEN_HEIGHT >= 1000
    : Platform.OS === 'android'
      ? SCREEN_WIDTH >= 600 && SCREEN_HEIGHT >= 600
      : false;

const GRID_PADDING = SCREEN_WIDTH * 0.04;
const COLUMNS = 2;
const CARD_MARGIN = SCREEN_WIDTH * 0.02;
const CARD_WIDTH =
  (SCREEN_WIDTH - GRID_PADDING * 2 - CARD_MARGIN * (COLUMNS + 1)) / COLUMNS;
const CARD_HEIGHT = CARD_WIDTH * 1.34;

const getModalWidth = () =>
  IS_TABLET ? Math.min(SCREEN_WIDTH * 0.7, 600) : SCREEN_WIDTH * 0.9;
const getModalMaxWidth = () => (IS_TABLET ? 600 : 400);

const DARE_PACKS = [
  {
    name: 'Family Friendly',
    image: require('../assets/DaresOnly/familyfun.jpg'),
    description: 'Fun for the whole family! Dares suitable for all ages.',
    dares: require('../Packs/DaresOnly/family_friendly.json'),
    isPremium: false,
  },
  {
    name: 'IceBreakers',
    image: require('../assets/DaresOnly/icebreakers.jpg'),
    description: 'More of a truth than a dare—simple prompts to learn about one another.',
    dares: require('../Packs/DaresOnly/icebreakers.json'),
    isPremium: false,
  },
  {
    name: 'Out In Public',
    image: require('../assets/DaresOnly/public.jpg'),
    description: 'Dares that involve playful interactions in social settings.',
    dares: require('../Packs/DaresOnly/out_in_public.json'),
    isPremium: false,
  },
  {
    name: 'Music Mania',
    image: require('../assets/DaresOnly/music.jpg'),
    description: 'Singing, dancing, and performing challenges for music lovers.',
    dares: require('../Packs/DaresOnly/music_mania.json'),
    isPremium: false,
  },
  {
    name: 'Office Fun',
    image: require('../assets/DaresOnly/office.jpg'),
    description: 'Lighten up the workday with office-appropriate dares that build camaraderie.',
    dares: require('../Packs/DaresOnly/office_fun.json'),
    isPremium: false,
  },
  {
    name: 'Adventure Seekers',
    image: require('../assets/DaresOnly/adventure.jpg'),
    description: 'Challenge your limits with bold, high-energy dares for the fearless.',
    dares: require('../Packs/DaresOnly/adventure_seekers.json'),
    isPremium: false,
  },
  {
    name: 'Guys Night Out',
    image: require('../assets/DaresOnly/guysnightout.jpg'),
    description: 'Late-night crew challenges built for unforgettable guys nights.',
    dares: require('../Packs/DaresOnly/guys_night_out.json'),
    isPremium: false,
  },
  {
    name: 'Girls Night Out',
    image: require('../assets/DaresOnly/girlsnightout.jpg'),
    description: 'Spotlight dares and party prompts made for girls night out.',
    dares: require('../Packs/DaresOnly/girls_night_out.json'),
    isPremium: false,
  },
  {
    name: 'Couples',
    productKey: 'couples',
    image: require('../assets/DaresOnly/couples.jpg'),
    description: 'Strengthen your spark with playful and romantic dares.',
    ageRestricted: true,
    dares: require('../Packs/DaresOnly/couples.json'),
    isPremium: true,
    price: '3.99',
  },
  {
    name: 'Bar',
    productKey: 'bar',
    image: require('../assets/DaresOnly/bar.jpg'),
    description: 'Night out? Spice it up with bar-themed dares. 18+ only.',
    ageRestricted: true,
    dares: require('../Packs/DaresOnly/bar.json'),
    isPremium: true,
    price: '3.99',
  },
  {
    name: 'House Party',
    productKey: 'houseparty',
    image: require('../assets/DaresOnly/houseparty.jpg'),
    description: 'Take the house party to the next level with wild group dares.',
    ageRestricted: true,
    dares: require('../Packs/DaresOnly/house_party.json'),
    isPremium: true,
    price: '3.99',
  },
  {
    name: 'Spicy',
    productKey: 'spicy',
    image: require('../assets/DaresOnly/spicy.jpg'),
    description: 'Turn up the heat with bold after-hours challenges. 18+ only.',
    ageRestricted: true,
    dares: require('../Packs/DaresOnly/spicy.json'),
    isPremium: true,
    price: '3.99',
  },
];

const MarqueeBulbBar = memo(({ count = 14 }) => (
  <View style={styles.marqueeBar} pointerEvents="none">
    {Array.from({ length: count }, (_, idx) => {
      const color = MARQUEE_BULBS[idx % MARQUEE_BULBS.length];
      return (
        <View
          key={`bulb-${idx}`}
          style={[styles.marqueeBulb, { backgroundColor: color, shadowColor: color }]}
        />
      );
    })}
  </View>
));

const PackCard = memo(
  ({
    item,
    counts,
    onPress,
    showDareCounts,
    isPurchased,
    onPurchase,
    isPurchasing,
  }) => {
    const baseCount = counts?.base || 0;
    const customCount = counts?.custom || 0;
    const totalCount = baseCount + customCount;
    const isLocked = Boolean(item.isPremium && !isPurchased);

    return (
      <View style={styles.cardContainer}>
        <TouchableOpacity
          style={[
            styles.card,
            item.isPremium && isPurchased && styles.purchasedCard,
            isLocked && styles.lockedCard,
          ]}
          onPress={() => (isPurchased ? onPress(item) : onPurchase(item))}
          disabled={isPurchasing}
          activeOpacity={0.82}
        >
          <ImageBackground
            source={item.image}
            style={styles.cardImage}
            imageStyle={styles.cardImageStyle}
            fadeDuration={Platform.OS === 'android' ? 250 : 0}
          >
            <View style={styles.cardScrim} />

            {item.ageRestricted && (
              <View style={styles.ageRestrictedBadge}>
                <Text style={styles.ageRestrictedText}>18+</Text>
              </View>
            )}

            {isLocked && item.price ? (
              <View style={styles.priceBadge}>
                <Text style={styles.priceText}>${item.price}</Text>
              </View>
            ) : item.isPremium && isPurchased ? (
              <View style={styles.purchasedBadge}>
                <Text style={styles.purchasedText}>OWNED</Text>
              </View>
            ) : null}

            {isPurchasing ? (
              <View style={styles.purchasingOverlay}>
                <ActivityIndicator size="large" color={ARCADE.cyan} />
                <Text style={styles.purchasingText}>Unlocking...</Text>
              </View>
            ) : isLocked ? (
              <View style={styles.lockOverlay}>
                <View style={styles.lockCircle}>
                  <Ionicons name="lock-closed" size={26} color={ARCADE.gold} />
                </View>
              </View>
            ) : null}

            <View style={styles.cardOverlay}>
              <Text style={styles.packName} numberOfLines={1} ellipsizeMode="tail">
                {item.name}
              </Text>
              {showDareCounts && (
                <Text style={styles.packDareCount}>
                  {totalCount} Dares{customCount > 0 ? ` (${customCount} Custom)` : ''}
                </Text>
              )}
            </View>
          </ImageBackground>
        </TouchableOpacity>
      </View>
    );
  }
);

const DarePackSelectionScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const firebase = useFirebase();
  const {
    addCustomDare,
    getCustomDares,
    getCustomDareCount,
    removeCustomDare,
    exportCustomDaresForReview,
  } = useCustomDares();

  const [modalVisible, setModalVisible] = useState(false);
  const [selectedPack, setSelectedPack] = useState(null);
  const [dareCount, setDareCount] = useState(5);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [dareCounts, setDareCounts] = useState({});
  const [previewDares, setPreviewDares] = useState([]);
  const [customDareText, setCustomDareText] = useState('');
  const [showCustomDareInput, setShowCustomDareInput] = useState(false);
  const [customDareSuccess, setCustomDareSuccess] = useState(false);
  const [showCustomDaresModal, setShowCustomDaresModal] = useState(false);
  const [customDares, setCustomDares] = useState([]);
  const [editingDare, setEditingDare] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showDareCounts, setShowDareCounts] = useState(false);
  const [purchaseStates, setPurchaseStates] = useState({});
  const [purchasingPacks, setPurchasingPacks] = useState(() => new Set());
  const [showPurchaseDialog, setShowPurchaseDialog] = useState(false);
  const [pendingProduct, setPendingProduct] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const [showToast, setShowToast] = useState(false);

  const contentOpacity = useRef(new Animated.Value(0)).current;
  const cardsAnimation = useRef(new Animated.Value(0)).current;
  const isMountedRef = useRef(true);
  const timersRef = useRef([]);
  const longPressTimerRef = useRef(null);
  const lastTapRef = useRef(0);

  const scheduleTimer = useCallback((fn, ms) => {
    const id = setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      if (isMountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
      }
      contentOpacity.stopAnimation();
      cardsAnimation.stopAnimation();
    };
  }, [cardsAnimation, contentOpacity]);

  const showToastMessage = useCallback(
    (message, duration = 2800) => {
      if (!isMountedRef.current) return;
      setToastMessage(message);
      setShowToast(true);
      scheduleTimer(() => {
        setShowToast(false);
      }, duration);
    },
    [scheduleTimer]
  );

  const syncPackToDashboardIfSignedIn = useCallback(
    async (packName) => {
      const authUser = firebase?.user;
      if (!packName || !authUser || authUser.isAnonymous) return;

      try {
        await exportCustomDaresForReview(
          database,
          authUser,
          packName,
          firebase?.userProfile?.username
        );
      } catch {
        // Non-blocking background sync; local dare is already saved
      }
    },
    [exportCustomDaresForReview, firebase?.user, firebase?.userProfile?.username]
  );

  const checkPurchaseStates = useCallback(async () => {
    try {
      if (!revenueCatManager.isInitialized) {
        await revenueCatManager.initialize();
      }

      const hasBundle = await revenueCatManager.isPurchased(PRODUCT_IDS.EVERYTHING_BUNDLE);
      const nextStates = {
        [PRODUCT_IDS.EVERYTHING_BUNDLE]: Boolean(hasBundle),
      };

      for (const pack of DARE_PACKS) {
        if (!pack.isPremium || hasBundle) {
          nextStates[pack.name] = true;
          continue;
        }
        if (pack.productKey) {
          const availability = await revenueCatManager.isDaresPackAvailable(pack.productKey);
          nextStates[pack.name] = Boolean(availability?.isAvailable);
        } else {
          nextStates[pack.name] = false;
        }
      }

      if (isMountedRef.current) {
        setPurchaseStates(nextStates);
      }
    } catch {
      const fallback = {};
      DARE_PACKS.forEach((pack) => {
        fallback[pack.name] = !pack.isPremium;
      });
      if (isMountedRef.current) {
        setPurchaseStates(fallback);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await revenueCatManager.initialize();
      } catch {
        // Non-fatal init error
      }
      if (active) {
        await checkPurchaseStates();
      }
    })();
    return () => {
      active = false;
    };
  }, [checkPurchaseStates]);

  useEffect(() => {
    Animated.timing(cardsAnimation, {
      toValue: 1,
      duration: 650,
      useNativeDriver: true,
    }).start();

    const unsubscribe = navigation.addListener('focus', () => {
      checkPurchaseStates();
    });

    return () => {
      unsubscribe?.();
      cardsAnimation.stopAnimation();
    };
  }, [navigation, checkPurchaseStates, cardsAnimation]);

  useEffect(() => {
    let active = true;
    (async () => {
      setIsLoading(true);
      const nextCounts = {};
      try {
        for (const pack of DARE_PACKS) {
          const custom = await getCustomDareCount(pack.name);
          nextCounts[pack.name] = {
            base: Array.isArray(pack.dares) ? pack.dares.length : 0,
            custom: Number(custom) || 0,
          };
        }
      } catch {
        // Non-fatal count load error
      } finally {
        if (active && isMountedRef.current) {
          setDareCounts(nextCounts);
          setIsLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [getCustomDareCount]);

  useEffect(() => {
    if (isFlipped) {
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: Platform.OS === 'android' ? 200 : 280,
        delay: Platform.OS === 'android' ? 220 : 320,
        useNativeDriver: true,
      }).start();
    } else {
      contentOpacity.setValue(0);
    }
    return () => contentOpacity.stopAnimation();
  }, [isFlipped, contentOpacity]);

  const handleBack = useCallback(() => {
    if (Platform.OS === 'android') {
      Keyboard.dismiss();
    }
    setIsFlipped(false);
    scheduleTimer(() => {
      setModalVisible(false);
      setShowPreview(false);
      setShowCustomDareInput(false);
      setCustomDareText('');
    }, Platform.OS === 'android' ? 350 : 450);
  }, [scheduleTimer]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;

      const onBackPress = () => {
        if (showPurchaseDialog) {
          setShowPurchaseDialog(false);
          return true;
        }
        if (showCustomDaresModal) {
          setShowCustomDaresModal(false);
          scheduleTimer(() => {
            setModalVisible(true);
            setIsFlipped(true);
          }, 220);
          return true;
        }
        if (modalVisible) {
          handleBack();
          return true;
        }
        return false;
      };

      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => subscription?.remove?.();
    }, [modalVisible, showCustomDaresModal, showPurchaseDialog, handleBack, scheduleTimer])
  );

  const setPackPurchasing = useCallback((key, active) => {
    if (!isMountedRef.current) return;
    setPurchasingPacks((prev) => {
      const next = new Set(prev);
      if (active) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);

  const handlePurchase = useCallback((pack) => {
    const productId = pack.productKey ? DARES_TO_PRODUCT_MAP[pack.productKey] : null;
    if (!productId) {
      Alert.alert('Purchase Error', 'Could not find product information for this pack.');
      return;
    }

    setPendingProduct({
      ...pack,
      productId,
      price: pack.price ? `$${pack.price}` : '$3.99',
    });
    setShowPurchaseDialog(true);
  }, []);

  const handleEverythingBundlePurchase = useCallback(() => {
    setPendingProduct({
      name: 'Everything Bundle',
      productId: PRODUCT_IDS.EVERYTHING_BUNDLE,
      price: '$49.99',
      description: 'All Premium Trivia & Dare Packs + Future Updates',
      isBundle: true,
    });
    setShowPurchaseDialog(true);
  }, []);

  const confirmPurchase = useCallback(async () => {
    if (!pendingProduct) return;
    const product = pendingProduct;
    const trackingKey =
      product.productId === PRODUCT_IDS.EVERYTHING_BUNDLE ? 'everything_bundle' : product.name;

    setShowPurchaseDialog(false);
    setPendingProduct(null);
    setPackPurchasing(trackingKey, true);
    showToastMessage(`Starting purchase for ${product.name}...`);

    try {
      await revenueCatManager.purchaseProductWithCallback(product.productId, (result) => {
        setPackPurchasing(trackingKey, false);

        if (result?.success) {
          showToastMessage('Purchase unlocked!');
          scheduleTimer(() => {
            checkPurchaseStates();
          }, 800);
        } else if (!result?.cancelled) {
          showToastMessage(`Purchase failed: ${result?.error || 'Please try again.'}`);
        }
      });
    } catch {
      setPackPurchasing(trackingKey, false);
      showToastMessage('Failed to start purchase. Please try again.');
    }
  }, [pendingProduct, setPackPurchasing, showToastMessage, scheduleTimer, checkPurchaseStates]);

  const getPreviewDares = useCallback(
    async (pack, count = 2) => {
      if (!pack || !Array.isArray(pack.dares)) return [];
      try {
        const custom = await getCustomDares(pack.name);
        const allDares = [...pack.dares, ...custom.map((d) => d.text)];
        return allDares.sort(() => 0.5 - Math.random()).slice(0, count);
      } catch {
        return [];
      }
    },
    [getCustomDares]
  );

  const handleSelectPack = useMemo(
    () =>
      debounce(
        async (pack) => {
          if (modalVisible) return;
          const now = Date.now();
          if (now - lastTapRef.current < 300) return;
          lastTapRef.current = now;

          setSelectedPack(pack);
          setDareCount(5);
          setModalVisible(true);
          scheduleTimer(() => setIsFlipped(true), Platform.OS === 'android' ? 50 : 100);

          const dares = await getPreviewDares(pack);
          if (isMountedRef.current) {
            setPreviewDares(dares);
          }
        },
        300,
        { leading: true, trailing: false }
      ),
    [modalVisible, getPreviewDares, scheduleTimer]
  );

  useEffect(() => () => handleSelectPack.cancel(), [handleSelectPack]);

  const handleCreateCustomDare = useCallback(async () => {
    if (!customDareText.trim() || !selectedPack) return;
    if (Platform.OS === 'android') {
      Keyboard.dismiss();
    }

    try {
      const success = await addCustomDare(selectedPack.name, customDareText.trim());
      if (!success) {
        Alert.alert('Error', 'Failed to add custom dare. Please try again.');
        return;
      }

      // Automatically sync to Admin Dashboard queue when signed in (no-op for guests)
      syncPackToDashboardIfSignedIn(selectedPack.name);

      setCustomDareSuccess(true);
      setCustomDareText('');
      const newCount = await getCustomDareCount(selectedPack.name);
      setDareCounts((prev) => ({
        ...prev,
        [selectedPack.name]: {
          base: prev[selectedPack.name]?.base ?? selectedPack.dares?.length ?? 0,
          custom: Number(newCount) || 0,
        },
      }));
      setPreviewDares(await getPreviewDares(selectedPack));

      scheduleTimer(() => {
        setCustomDareSuccess(false);
        setShowCustomDareInput(false);
      }, 1800);
    } catch {
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
    }
  }, [
    addCustomDare,
    customDareText,
    getCustomDareCount,
    getPreviewDares,
    scheduleTimer,
    selectedPack,
    syncPackToDashboardIfSignedIn,
  ]);

  const handleEditDare = useCallback(
    async (dare) => {
      if (!dare?.text?.trim() || !selectedPack) return;
      try {
        await removeCustomDare(selectedPack.name, dare.id);
        const success = await addCustomDare(selectedPack.name, dare.text.trim());
        if (success) {
          syncPackToDashboardIfSignedIn(selectedPack.name);
          const updatedDares = await getCustomDares(selectedPack.name);
          setCustomDares(updatedDares);
          setEditingDare(null);
        }
      } catch {
        Alert.alert('Error', 'Failed to edit the dare. Please try again.');
      }
    },
    [
      addCustomDare,
      getCustomDares,
      removeCustomDare,
      selectedPack,
      syncPackToDashboardIfSignedIn,
    ]
  );

  const handleConfirmDares = useCallback(() => {
    if (!selectedPack) return;
    const packName = selectedPack.name;
    const count = dareCount;

    setModalVisible(false);
    setIsFlipped(false);
    setShowPreview(false);
    setShowCustomDareInput(false);
    setCustomDareText('');

    navigation.navigate('DareOnlyScreen', {
      packName,
      dareCount: count,
    });
  }, [selectedPack, dareCount, navigation]);

  const handleTitleLongPress = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = setTimeout(() => {
      if (!isMountedRef.current) return;
      setShowDareCounts((prev) => !prev);
      if (Platform.OS === 'android') {
        try {
          Vibration.vibrate(80);
        } catch {
          // Ignore
        }
      }
    }, 1500);
  }, []);

  const renderItem = useCallback(
    ({ item }) => {
      const isPurchased = purchaseStates[item.name] === true;
      const isCurrentlyPurchasing = purchasingPacks.has(item.name);

      return (
        <Animated.View
          style={{
            opacity: cardsAnimation,
            transform: [
              {
                translateY: cardsAnimation.interpolate({
                  inputRange: [0, 1],
                  outputRange: [28, 0],
                }),
              },
            ],
          }}
        >
          <PackCard
            item={item}
            counts={dareCounts[item.name]}
            onPress={handleSelectPack}
            showDareCounts={showDareCounts}
            isPurchased={isPurchased}
            onPurchase={handlePurchase}
            isPurchasing={isCurrentlyPurchasing}
          />
        </Animated.View>
      );
    },
    [
      cardsAnimation,
      dareCounts,
      handlePurchase,
      handleSelectPack,
      purchasingPacks,
      purchaseStates,
      showDareCounts,
    ]
  );

  const renderEverythingBundle = () => {
    const isBundleOwned = purchaseStates[PRODUCT_IDS.EVERYTHING_BUNDLE] === true;
    const isBundlePurchasing = purchasingPacks.has('everything_bundle');

    if (isBundleOwned) {
      return (
        <View style={styles.everythingBundlePurchasedBar}>
          <Ionicons name="checkmark-circle" size={18} color={ARCADE.mint} />
          <Text style={styles.bundlePurchasedBarText}>Everything Bundle Unlocked</Text>
        </View>
      );
    }

    return (
      <TouchableOpacity
        style={styles.everythingBundleButton}
        onPress={handleEverythingBundlePurchase}
        disabled={isBundlePurchasing}
        activeOpacity={0.85}
      >
        <LinearGradient
          colors={[ARCADE.bgElevated, ARCADE.bgSurface, ARCADE.bgDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.bundleGradient}
        >
          <View style={styles.bundleTopAccent} />

          {isBundlePurchasing && (
            <View style={styles.bundlePurchasingOverlay}>
              <ActivityIndicator size="large" color={ARCADE.cyan} />
              <Text style={styles.bundlePurchasingText}>Unlocking Bundle...</Text>
            </View>
          )}

          <View style={styles.bundleContent}>
            <View style={styles.bundleIconBadge}>
              <Ionicons name="diamond" size={26} color={ARCADE.gold} />
              <View style={styles.bundleIconSparkle}>
                <Ionicons name="sparkles" size={12} color={ARCADE.cyan} />
              </View>
            </View>

            <View style={styles.bundleTitleContainer}>
              <View style={styles.bundleTag}>
                <Ionicons name="flash" size={11} color={ARCADE.bgDeep} />
                <Text style={styles.bundleTagText}>VIP ALL-ACCESS</Text>
              </View>
              <Text style={styles.bundleTitle} numberOfLines={1} adjustsFontSizeToFit>
                EVERYTHING BUNDLE
              </Text>
              <Text style={styles.bundleSubtitle}>
                All 20+ Trivia &amp; Dare Packs + Future Drops
              </Text>
            </View>

            <View style={styles.bundlePriceContainer}>
              <Text style={styles.bundlePrice}>$49.99</Text>
              <View style={styles.bundleSavingsPill}>
                <Text style={styles.bundleSavings}>SAVE 80%+</Text>
              </View>
            </View>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    );
  };

  const selectedPackCounts = selectedPack ? dareCounts[selectedPack.name] : null;
  const selectedTotalDares =
    (selectedPackCounts?.base || 0) + (selectedPackCounts?.custom || 0);

  return (
    <View style={styles.container}>
      <ImageBackground
        source={require('../assets/questionscreen.jpg')}
        style={styles.backgroundImage}
        fadeDuration={Platform.OS === 'android' ? 250 : 0}
      >
        <View style={styles.scrim} />

        <View
          style={[
            styles.mainContent,
            {
              paddingTop: Math.max(insets.top + 8, 22),
              paddingBottom: Math.max(insets.bottom, 10),
            },
          ]}
        >
          <View style={styles.topChrome}>
            <MarqueeBulbBar count={14} />

            <View style={styles.header}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => navigation.dispatch(CommonActions.goBack())}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <Ionicons name="arrow-back" size={20} color={ARCADE.gold} />
              </TouchableOpacity>

              <Pressable
                onLongPress={handleTitleLongPress}
                delayLongPress={1000}
                style={styles.titleCard}
              >
                <Text style={styles.title}>DARE DECKS</Text>
                <View style={styles.modeChip}>
                  <Ionicons name="sparkles" size={11} color={ARCADE.cyan} />
                  <Text style={styles.modeChipText}>DARES ONLY • VIP TABLE</Text>
                </View>
                {showDareCounts && (
                  <Text style={styles.developerModeText}>DEV COUNTS ACTIVE</Text>
                )}
              </Pressable>

              <View style={styles.headerSpacer} />
            </View>
          </View>

          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={ARCADE.cyan} />
              <Text style={styles.loadingText}>Loading dare decks...</Text>
            </View>
          ) : (
            <FlatList
              data={DARE_PACKS}
              renderItem={renderItem}
              keyExtractor={(item) => item.name}
              numColumns={COLUMNS}
              contentContainerStyle={styles.gridContent}
              showsVerticalScrollIndicator={false}
              columnWrapperStyle={styles.row}
              ListHeaderComponent={
                <View style={styles.instructionPill}>
                  <Text style={styles.instruction}>Pick a foil deck to deal dares</Text>
                </View>
              }
              ListFooterComponent={
                <View style={styles.footerContainer}>
                  {renderEverythingBundle()}
                  <View style={{ height: 18 }} />
                </View>
              }
              initialNumToRender={Platform.OS === 'android' ? 4 : 6}
              maxToRenderPerBatch={Platform.OS === 'android' ? 4 : 6}
              windowSize={Platform.OS === 'android' ? 4 : 5}
              removeClippedSubviews={Platform.OS === 'android'}
            />
          )}
        </View>

        {/* Pack Detail & Deal Modal */}
        <Modal
          animationType="fade"
          transparent
          visible={modalVisible}
          onRequestClose={handleBack}
          statusBarTranslucent={Platform.OS === 'android'}
        >
          <KeyboardAvoidingView
            style={styles.centeredView}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <TouchableWithoutFeedback
              onPress={Platform.OS === 'android' ? Keyboard.dismiss : undefined}
            >
              <View style={styles.centeredViewInner}>
                <Animatable.View
                  animation={isFlipped ? 'flipInY' : 'fadeOut'}
                  duration={Platform.OS === 'android' ? 400 : 500}
                  style={[
                    styles.modalView,
                    { width: getModalWidth(), maxWidth: getModalMaxWidth() },
                  ]}
                  useNativeDriver
                >
                  <Animated.View style={[styles.modalContent, { opacity: contentOpacity }]}>
                    <TouchableOpacity
                      style={styles.closeButton}
                      onPress={handleBack}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    >
                      <Ionicons name="close-circle" size={26} color={ARCADE.magenta} />
                    </TouchableOpacity>

                    <Text style={styles.modalTitle}>{selectedPack?.name}</Text>
                    <MarqueeBulbBar count={10} />

                    {showDareCounts && (
                      <Text style={styles.modalSubtitle}>
                        {selectedTotalDares} Dares Available
                        {(selectedPackCounts?.custom || 0) > 0
                          ? ` (${selectedPackCounts.custom} Custom)`
                          : ''}
                      </Text>
                    )}

                    <Text style={styles.modalDescription}>{selectedPack?.description}</Text>

                    <View style={styles.customDareButtonsContainer}>
                      <TouchableOpacity
                        style={[
                          styles.customDareButton,
                          showCustomDareInput && styles.customDareButtonActive,
                        ]}
                        onPress={() => {
                          setShowCustomDareInput((prev) => !prev);
                          if (showCustomDaresModal) setShowCustomDaresModal(false);
                        }}
                        activeOpacity={0.75}
                      >
                        <Text style={styles.customDareButtonText}>
                          {showCustomDareInput ? 'Cancel Custom' : '+ Custom Dare'}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.viewCustomButton}
                        onPress={async () => {
                          if (!selectedPack) return;
                          if (Platform.OS === 'android') Keyboard.dismiss();
                          try {
                            const dares = await getCustomDares(selectedPack.name);
                            setCustomDares(dares);
                            setModalVisible(false);
                            scheduleTimer(() => setShowCustomDaresModal(true), 120);
                          } catch {
                            Alert.alert('Error', 'Failed to load custom dares.');
                          }
                        }}
                        activeOpacity={0.75}
                      >
                        <Text style={styles.viewCustomButtonText}>View Custom</Text>
                      </TouchableOpacity>
                    </View>

                    {showCustomDareInput && (
                      <View style={styles.customDareInputContainer}>
                        <TextInput
                          style={styles.customDareInput}
                          value={customDareText}
                          onChangeText={setCustomDareText}
                          placeholder="Type your custom dare here..."
                          placeholderTextColor={ARCADE.textMuted}
                          multiline
                          maxLength={200}
                          autoFocus={Platform.OS !== 'android'}
                          blurOnSubmit={Platform.OS === 'android'}
                          returnKeyType="done"
                        />
                        <TouchableOpacity
                          style={[
                            styles.createDareButton,
                            !customDareText.trim() && styles.createDareButtonDisabled,
                          ]}
                          onPress={handleCreateCustomDare}
                          disabled={!customDareText.trim()}
                          activeOpacity={0.75}
                        >
                          <Text style={styles.createDareButtonText}>Add Custom Dare</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {customDareSuccess && (
                      <View style={styles.successMessage}>
                        <Text style={styles.successText}>Custom Dare Added!</Text>
                      </View>
                    )}

                    <TouchableOpacity
                      style={[styles.previewButton, showPreview && styles.previewButtonActive]}
                      onPress={() => setShowPreview((prev) => !prev)}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.previewButtonText}>
                        {showPreview ? 'Hide Preview' : 'Preview Dares'}
                      </Text>
                    </TouchableOpacity>

                    {showPreview && (
                      <View style={styles.previewContainer}>
                        {previewDares.map((dare, index) => (
                          <Text key={index} style={styles.previewDare}>
                            • {dare}
                          </Text>
                        ))}
                      </View>
                    )}

                    <View style={styles.counterContainer}>
                      <TouchableOpacity
                        style={styles.counterButton}
                        onPress={() => setDareCount((prev) => Math.max(prev - 1, 1))}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <Text style={styles.counterButtonText}>-</Text>
                      </TouchableOpacity>

                      <View style={styles.counterTextContainer}>
                        <Text style={styles.counterText}>{dareCount} CARDS</Text>
                      </View>

                      <TouchableOpacity
                        style={styles.counterButton}
                        onPress={() => setDareCount((prev) => Math.min(prev + 1, 10))}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <Text style={styles.counterButtonText}>+</Text>
                      </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                      style={styles.dealDaresButton}
                      onPress={handleConfirmDares}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.dealDaresButtonText}>DEAL DARES</Text>
                      <Ionicons name="card" size={19} color={ARCADE.bgDeep} />
                    </TouchableOpacity>
                  </Animated.View>
                </Animatable.View>
              </View>
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        </Modal>

        {/* Custom Dares List Modal */}
        <Modal
          visible={showCustomDaresModal}
          transparent
          animationType="slide"
          onRequestClose={() => {
            setShowCustomDaresModal(false);
            scheduleTimer(() => {
              setModalVisible(true);
              setIsFlipped(true);
            }, 220);
          }}
          statusBarTranslucent={Platform.OS === 'android'}
        >
          <View style={styles.centeredView}>
            <View
              style={[
                styles.modalView,
                styles.customDaresModalView,
                { width: getModalWidth(), maxWidth: getModalMaxWidth() },
              ]}
            >
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => {
                  if (Platform.OS === 'android') Keyboard.dismiss();
                  setShowCustomDaresModal(false);
                  scheduleTimer(() => {
                    setModalVisible(true);
                    setIsFlipped(true);
                  }, 220);
                }}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <Ionicons name="close-circle" size={26} color={ARCADE.magenta} />
              </TouchableOpacity>

              <Text style={styles.modalTitle}>Custom Dares</Text>
              <MarqueeBulbBar count={10} />
              {selectedPack && (
                <Text style={styles.modalSubtitle}>{selectedPack.name} Pack</Text>
              )}

              {customDares.length === 0 ? (
                <Text style={styles.noDaresText}>No custom dares yet</Text>
              ) : (
                <ScrollView
                  style={styles.daresList}
                  showsVerticalScrollIndicator
                  bounces={false}
                  keyboardShouldPersistTaps="handled"
                >
                  {customDares.map((dare) => (
                    <View key={dare.id} style={styles.dareItem}>
                      {editingDare?.id === dare.id ? (
                        <TextInput
                          style={styles.editDareInput}
                          value={editingDare.text}
                          onChangeText={(text) => setEditingDare({ ...editingDare, text })}
                          multiline
                          autoFocus={Platform.OS !== 'android'}
                          returnKeyType="done"
                          blurOnSubmit={Platform.OS === 'android'}
                        />
                      ) : (
                        <Text style={styles.dareText}>{dare.text}</Text>
                      )}

                      <View style={styles.dareActions}>
                        {editingDare?.id === dare.id ? (
                          <>
                            <TouchableOpacity
                              style={styles.iconActionBtn}
                              onPress={() => handleEditDare(editingDare)}
                            >
                              <Ionicons name="checkmark" size={20} color={ARCADE.mint} />
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.iconActionBtn}
                              onPress={() => {
                                if (Platform.OS === 'android') Keyboard.dismiss();
                                setEditingDare(null);
                              }}
                            >
                              <Ionicons name="close" size={20} color={ARCADE.textMuted} />
                            </TouchableOpacity>
                          </>
                        ) : (
                          <>
                            <TouchableOpacity
                              style={styles.iconActionBtn}
                              onPress={() => setEditingDare(dare)}
                            >
                              <Ionicons name="pencil" size={18} color={ARCADE.cyan} />
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.iconActionBtn}
                              onPress={() => {
                                Alert.alert(
                                  'Delete Dare',
                                  'Are you sure you want to delete this dare?',
                                  [
                                    { text: 'Cancel', style: 'cancel' },
                                    {
                                      text: 'Delete',
                                      style: 'destructive',
                                      onPress: async () => {
                                        if (!selectedPack) return;
                                        await removeCustomDare(selectedPack.name, dare.id);
                                        setCustomDares((prev) =>
                                          prev.filter((d) => d.id !== dare.id)
                                        );
                                        const newCount = await getCustomDareCount(
                                          selectedPack.name
                                        );
                                        setDareCounts((prev) => ({
                                          ...prev,
                                          [selectedPack.name]: {
                                            base: prev[selectedPack.name]?.base ?? 0,
                                            custom: Number(newCount) || 0,
                                          },
                                        }));
                                      },
                                    },
                                  ]
                                );
                              }}
                            >
                              <Ionicons name="trash" size={18} color={ARCADE.magenta} />
                            </TouchableOpacity>
                          </>
                        )}
                      </View>
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>

        {/* Purchase Confirmation Modal */}
        <Modal
          visible={showPurchaseDialog && Boolean(pendingProduct)}
          transparent
          animationType="fade"
        >
          <View style={styles.dialogOverlay}>
            <View style={styles.purchaseDialog}>
              <View style={styles.dialogHeader}>
                <Text style={styles.dialogTitle}>Confirm Unlock</Text>
                <TouchableOpacity onPress={() => setShowPurchaseDialog(false)}>
                  <Ionicons name="close" size={24} color={ARCADE.textMuted} />
                </TouchableOpacity>
              </View>

              {pendingProduct && (
                <>
                  <View style={styles.productPreview}>
                    {pendingProduct.image ? (
                      <Image source={pendingProduct.image} style={styles.previewImage} />
                    ) : (
                      <View style={styles.bundlePreviewIcon}>
                        <Ionicons name="diamond" size={30} color={ARCADE.gold} />
                      </View>
                    )}
                    <View style={styles.previewInfo}>
                      <Text style={styles.previewName}>{pendingProduct.name}</Text>
                      <Text style={styles.previewPrice}>{pendingProduct.price}</Text>
                    </View>
                  </View>

                  <View style={styles.purchaseDetails}>
                    <Text style={styles.detailsTitle}>What you get:</Text>
                    <View style={styles.benefitsList}>
                      <View style={styles.benefit}>
                        <Ionicons name="checkmark-circle" size={16} color={ARCADE.mint} />
                        <Text style={styles.benefitText}>Permanent access to all dares</Text>
                      </View>
                      <View style={styles.benefit}>
                        <Ionicons name="checkmark-circle" size={16} color={ARCADE.mint} />
                        <Text style={styles.benefitText}>Available on all your devices</Text>
                      </View>
                      <View style={styles.benefit}>
                        <Ionicons name="checkmark-circle" size={16} color={ARCADE.mint} />
                        <Text style={styles.benefitText}>Create custom dares</Text>
                      </View>
                      {pendingProduct.productId === PRODUCT_IDS.EVERYTHING_BUNDLE && (
                        <View style={styles.benefit}>
                          <Ionicons name="checkmark-circle" size={16} color={ARCADE.mint} />
                          <Text style={styles.benefitText}>
                            All current &amp; future packs included
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>

                  <View style={styles.dialogActions}>
                    <TouchableOpacity
                      style={styles.cancelDialogButton}
                      onPress={() => setShowPurchaseDialog(false)}
                    >
                      <Text style={styles.cancelDialogText}>Cancel</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.confirmButton} onPress={confirmPurchase}>
                      <Text style={styles.confirmButtonText}>
                        Purchase {pendingProduct.price}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.securityNote}>
                    Secure payment processed by{' '}
                    {Platform.OS === 'ios' ? 'Apple' : 'Google Play'}
                  </Text>
                </>
              )}
            </View>
          </View>
        </Modal>

        {showToast && (
          <View style={styles.toastContainer}>
            <Text style={styles.toastText}>{toastMessage}</Text>
          </View>
        )}
      </ImageBackground>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ARCADE.bgDeep,
  },
  backgroundImage: {
    flex: 1,
    resizeMode: 'cover',
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: ARCADE.scrim,
  },
  mainContent: {
    flex: 1,
  },
  topChrome: {
    paddingHorizontal: GRID_PADDING,
    gap: 10,
    marginBottom: 8,
  },
  marqueeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.5)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    width: '100%',
  },
  marqueeBulb: {
    width: 8,
    height: 8,
    borderRadius: 4,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 4,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: ARCADE.bgSurface,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: {
    width: 42,
    height: 42,
  },
  titleCard: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: ARCADE.gold,
    textAlign: 'center',
    letterSpacing: 1.1,
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: ARCADE.bgElevated,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ARCADE.cyan,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  modeChipText: {
    color: ARCADE.cyan,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  developerModeText: {
    color: ARCADE.mint,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  instructionPill: {
    alignSelf: 'center',
    backgroundColor: 'rgba(27, 13, 66, 0.9)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(196, 181, 253, 0.35)',
    paddingHorizontal: 14,
    paddingVertical: 5,
    marginTop: 2,
    marginBottom: 12,
  },
  instruction: {
    color: ARCADE.textPrimary,
    fontSize: 13,
    textAlign: 'center',
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  gridContent: {
    paddingHorizontal: GRID_PADDING,
    paddingBottom: 24,
  },
  row: {
    justifyContent: 'space-between',
    marginBottom: CARD_MARGIN * 1.5,
  },
  cardContainer: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
  },
  card: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: ARCADE.bgSurface,
    borderWidth: 2,
    borderColor: ARCADE.gold,
  },
  purchasedCard: {
    borderColor: ARCADE.mint,
  },
  lockedCard: {
    borderColor: 'rgba(0, 229, 255, 0.55)',
  },
  cardImage: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  cardImageStyle: {
    borderRadius: 14,
    resizeMode: 'cover',
  },
  cardScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(18, 8, 46, 0.32)',
  },
  cardOverlay: {
    backgroundColor: 'rgba(18, 8, 46, 0.92)',
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderTopWidth: 1.5,
    borderColor: 'rgba(255, 215, 0, 0.5)',
  },
  packName: {
    color: ARCADE.textPrimary,
    fontSize: 14.5,
    fontWeight: '900',
    textAlign: 'center',
  },
  packDareCount: {
    color: ARCADE.cyan,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 2,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    color: ARCADE.cyan,
    fontSize: 16,
    fontWeight: '800',
  },
  centeredView: {
    flex: 1,
    backgroundColor: 'rgba(10, 4, 28, 0.86)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  centeredViewInner: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  modalView: {
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 20,
    padding: IS_TABLET ? 26 : 18,
    width: '100%',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: ARCADE.gold,
  },
  modalContent: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
  },
  closeButton: {
    alignSelf: 'flex-end',
    padding: 2,
  },
  modalTitle: {
    color: ARCADE.gold,
    fontSize: 23,
    fontWeight: '900',
    textAlign: 'center',
  },
  modalSubtitle: {
    color: ARCADE.cyan,
    fontSize: 12.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  modalDescription: {
    color: ARCADE.textMuted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  customDareButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    gap: 8,
  },
  customDareButton: {
    backgroundColor: ARCADE.bgCard,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    flex: 1,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
  },
  customDareButtonActive: {
    borderColor: ARCADE.magenta,
    backgroundColor: ARCADE.bgElevated,
  },
  customDareButtonText: {
    color: ARCADE.cyan,
    fontWeight: '800',
    fontSize: 12,
  },
  viewCustomButton: {
    backgroundColor: ARCADE.bgElevated,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    flex: 1,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
  },
  viewCustomButtonText: {
    color: ARCADE.gold,
    fontWeight: '800',
    fontSize: 12,
  },
  customDareInputContainer: {
    width: '100%',
    gap: 8,
  },
  customDareInput: {
    backgroundColor: ARCADE.bgCard,
    borderRadius: 12,
    color: ARCADE.textPrimary,
    padding: 12,
    minHeight: 74,
    textAlignVertical: 'top',
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
  },
  createDareButton: {
    backgroundColor: ARCADE.mint,
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
  },
  createDareButtonDisabled: {
    opacity: 0.45,
  },
  createDareButtonText: {
    color: ARCADE.bgDeep,
    fontWeight: '900',
    fontSize: 14,
  },
  successMessage: {
    backgroundColor: 'rgba(0, 245, 160, 0.16)',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: ARCADE.mint,
    width: '100%',
    alignItems: 'center',
  },
  successText: {
    color: ARCADE.mint,
    fontWeight: '800',
    fontSize: 13,
  },
  previewButton: {
    backgroundColor: ARCADE.bgCard,
    paddingVertical: 9,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 215, 0, 0.5)',
  },
  previewButtonActive: {
    backgroundColor: ARCADE.bgElevated,
    borderColor: ARCADE.gold,
  },
  previewButtonText: {
    color: ARCADE.textPrimary,
    fontWeight: '800',
    fontSize: 13,
  },
  previewContainer: {
    backgroundColor: ARCADE.bgCard,
    padding: 12,
    borderRadius: 12,
    width: '100%',
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.4)',
    gap: 6,
  },
  previewDare: {
    color: ARCADE.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  counterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ARCADE.bgCard,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    padding: 6,
    gap: 10,
  },
  counterButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: ARCADE.bgElevated,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
  },
  counterButtonText: {
    color: ARCADE.cyan,
    fontSize: 20,
    fontWeight: '900',
  },
  counterTextContainer: {
    paddingHorizontal: 14,
  },
  counterText: {
    color: ARCADE.gold,
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  dealDaresButton: {
    backgroundColor: ARCADE.gold,
    borderRadius: 16,
    paddingVertical: 13,
    width: '100%',
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  dealDaresButtonText: {
    color: ARCADE.bgDeep,
    fontWeight: '900',
    fontSize: 16,
    letterSpacing: 0.7,
  },
  customDaresModalView: {
    height: '78%',
    alignItems: 'stretch',
    borderColor: ARCADE.cyan,
  },
  daresList: {
    width: '100%',
    marginTop: 10,
    flex: 1,
  },
  dareItem: {
    backgroundColor: ARCADE.bgCard,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.35)',
  },
  dareText: {
    color: ARCADE.textPrimary,
    flex: 1,
    fontSize: 13.5,
  },
  editDareInput: {
    color: ARCADE.textPrimary,
    backgroundColor: ARCADE.bgDeep,
    flex: 1,
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
    padding: 8,
    borderRadius: 8,
    marginRight: 8,
  },
  dareActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconActionBtn: {
    padding: 5,
  },
  noDaresText: {
    color: ARCADE.textMuted,
    textAlign: 'center',
    marginTop: 24,
    fontSize: 15,
  },
  priceBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: ARCADE.bgElevated,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    zIndex: 2,
  },
  priceText: {
    color: ARCADE.gold,
    fontWeight: '900',
    fontSize: 12,
  },
  ageRestrictedBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: ARCADE.magenta,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
    zIndex: 2,
  },
  ageRestrictedText: {
    color: ARCADE.textPrimary,
    fontWeight: '900',
    fontSize: 10,
  },
  lockOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(18, 8, 46, 0.52)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  lockCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: ARCADE.bgSurface,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  purchasedBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: ARCADE.bgDeep,
    borderWidth: 1.5,
    borderColor: ARCADE.mint,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
    zIndex: 3,
  },
  purchasedText: {
    color: ARCADE.mint,
    fontSize: 10,
    fontWeight: '900',
  },
  purchasingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(18, 8, 46, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
    gap: 6,
  },
  purchasingText: {
    color: ARCADE.cyan,
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
  toastContainer: {
    position: 'absolute',
    bottom: 28,
    left: 24,
    right: 24,
    backgroundColor: ARCADE.bgElevated,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
    zIndex: 1000,
  },
  toastText: {
    color: ARCADE.textPrimary,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  footerContainer: {
    marginTop: 10,
  },
  everythingBundleButton: {
    width: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: ARCADE.gold,
  },
  bundleGradient: {
    width: '100%',
    justifyContent: 'center',
  },
  bundleTopAccent: {
    height: 3,
    width: '100%',
    backgroundColor: ARCADE.cyan,
  },
  bundlePurchasingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(18, 8, 46, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
    gap: 6,
  },
  bundlePurchasingText: {
    color: ARCADE.cyan,
    fontSize: 14,
    fontWeight: '800',
  },
  bundleContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    gap: 12,
  },
  bundleIconBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: ARCADE.bgDeep,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bundleIconSparkle: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 9,
    padding: 2,
    borderWidth: 1,
    borderColor: ARCADE.cyan,
  },
  bundleTitleContainer: {
    flex: 1,
    gap: 4,
  },
  bundleTag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: ARCADE.gold,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  bundleTagText: {
    color: ARCADE.bgDeep,
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  bundleTitle: {
    color: ARCADE.textPrimary,
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  bundleSubtitle: {
    color: ARCADE.textMuted,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
  },
  bundlePriceContainer: {
    backgroundColor: ARCADE.bgDeep,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
    gap: 4,
  },
  bundlePrice: {
    color: ARCADE.gold,
    fontSize: 19,
    fontWeight: '900',
  },
  bundleSavingsPill: {
    backgroundColor: 'rgba(0, 245, 160, 0.16)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ARCADE.mint,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  bundleSavings: {
    color: ARCADE.mint,
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  everythingBundlePurchasedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
    marginBottom: 12,
    backgroundColor: ARCADE.bgSurface,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: ARCADE.mint,
  },
  bundlePurchasedBarText: {
    color: ARCADE.mint,
    fontSize: 15,
    fontWeight: '800',
  },
  dialogOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 4, 28, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  purchaseDialog: {
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: ARCADE.gold,
    padding: 18,
    width: '100%',
    maxWidth: 400,
    gap: 14,
  },
  dialogHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dialogTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: ARCADE.gold,
  },
  productPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: ARCADE.bgCard,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.4)',
    gap: 12,
  },
  previewImage: {
    width: 60,
    height: 60,
    borderRadius: 12,
  },
  bundlePreviewIcon: {
    width: 60,
    height: 60,
    borderRadius: 12,
    backgroundColor: ARCADE.bgDeep,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewInfo: {
    flex: 1,
  },
  previewName: {
    fontSize: 17,
    fontWeight: '900',
    color: ARCADE.textPrimary,
    marginBottom: 3,
  },
  previewPrice: {
    fontSize: 15,
    color: ARCADE.cyan,
    fontWeight: '800',
  },
  purchaseDetails: {
    gap: 8,
  },
  detailsTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: ARCADE.textPrimary,
  },
  benefitsList: {
    gap: 7,
  },
  benefit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  benefitText: {
    fontSize: 13.5,
    color: ARCADE.textMuted,
    flex: 1,
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelDialogButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: ARCADE.bgCard,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.45)',
    alignItems: 'center',
  },
  cancelDialogText: {
    fontWeight: '800',
    color: ARCADE.cyan,
  },
  confirmButton: {
    flex: 2,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: ARCADE.gold,
    alignItems: 'center',
  },
  confirmButtonText: {
    fontWeight: '900',
    color: ARCADE.bgDeep,
  },
  securityNote: {
    fontSize: 11.5,
    color: ARCADE.textMuted,
    textAlign: 'center',
  },
});

export default DarePackSelectionScreen;

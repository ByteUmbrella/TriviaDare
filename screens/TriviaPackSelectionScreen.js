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
  activeCategory,
  Platform,
  BackHandler,
  Dimensions,
  TextInput,
  ScrollView,
  Switch,
  Modal,
  TouchableWithoutFeedback,
  Image,
} from 'react-native';
import { 
  TRIVIA_PACKS, 
  checkPackAvailability, 
  getPackStatistics,
  getFeaturedPacks,
  setFeaturedPacksOverride,
  clearFeaturedPacksOverride,
  setBetaMode,
  isBetaMode,
  shouldShowPack,
  isPackComingSoon
} from '../Context/triviaPacks';
import { Ionicons } from '@expo/vector-icons';
import { Asset } from 'expo-asset';
import { useFirebase } from '../Context/multiplayer/FirebaseContext';
import { useFocusEffect } from '@react-navigation/native';
import { Audio } from 'expo-av';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useSettings } from '../Context/Settings';

import { achievementTracker } from '../Context/AchievementTracker';

import revenueCatManager, { 
  PRODUCT_IDS, 
  PACK_TO_PRODUCT_MAP,
  DARES_TO_PRODUCT_MAP
} from '../Context/RevenueCatManager';

const TriviaPackSelectionScreen = ({ navigation, route }) => {
  const { width: screenWidth } = Dimensions.get('window');
  const itemWidth = (screenWidth - 56) / 2;
  
  const { getEffectiveVolume, isAudioEnabled, audioVolume, isGloballyMuted } = useSettings();
  const screenId = 'triviaPackSelection';
  
  const { players, gameMode } = route.params || {};
  
  const [selectedPack, setSelectedPack] = useState(null);
  const [activeTab, setActiveTab] = useState('Basic');
  
  const [sortBy, setSortBy] = useState('alphabetical');
  const [expandedCategories, setExpandedCategories] = useState({
    'Featured': true,
    'TV': true,
    'Movies': false,
    'Anime': false,
    'Games': false,
    'Books': false,
    'Other': false,
    'Coming Soon': true
  });
  const [searchQuery, setSearchQuery] = useState('');
  
  const [packStats, setPackStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const [imageCache, setImageCache] = useState({});
  const [loadingImages, setLoadingImages] = useState(true);
  
  const [backgroundMusic, setBackgroundMusic] = useState(null);
  const backgroundMusicRef = useRef(null);
  
  const [isSearchVisible, setIsSearchVisible] = useState(false);
  const [viewMode, setViewMode] = useState('grid');
  const [packDetailVisible, setPackDetailVisible] = useState(false);
  const [selectedDetailPack, setSelectedDetailPack] = useState(null);
  
  const [featuredSectionCollapsed, setFeaturedSectionCollapsed] = useState(false);
  const [lastScrollPosition, setLastScrollPosition] = useState(0);
  const [autoCollapseEnabled, setAutoCollapseEnabled] = useState(true);
  const collapsedFeaturedHeight = 60;
  const expandedFeaturedHeight = 140;
  const featuredHeightValue = useRef(new Animated.Value(expandedFeaturedHeight)).current;

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const searchAnimation = useRef(new Animated.Value(0)).current;
  const packImages = useRef({});
  const searchInputRef = useRef(null);
  const flatListRef = useRef(null);
  
  const [premiumCategory, setPremiumCategory] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);
  const PACKS_PER_PAGE = 12;
  
  const [visiblePacks, setVisiblePacks] = useState({
    Basic: [],
    Premium: []
  });
  
  const [comingSoonPacks, setComingSoonPacks] = useState(new Set());
  
  const firebase = useFirebase();
  const isDevMode = firebase?.isDevMode || false;
  
  const isMultiplayerFlow = route.params?.fromMultiplayer || false;
  
  const [devModePacksVisible, setDevModePacksVisible] = useState(false);
  const [showDevMode, setShowDevMode] = useState(false);
  const [betaMode, setBetaModeState] = useState(false);
  const [featuredPackIds, setFeaturedPackIds] = useState([]);
  
  const [showQuestionCounts, setShowQuestionCounts] = useState(false);
  const longPressTimer = useRef(null);

  const [purchasingPacks, setPurchasingPacks] = useState(new Set());
  const [showPurchaseDialog, setShowPurchaseDialog] = useState(false);
  const [pendingProduct, setPendingProduct] = useState(null);

  const [subscriptionStatus, setSubscriptionStatus] = useState({
    isActive: false,
    hasSubscription: false,
    expiryDate: null,
    daysRemaining: 0
  });
  const [isLoadingSubscription, setIsLoadingSubscription] = useState(false);

  const [toastMessage, setToastMessage] = useState('');
  const [showToast, setShowToast] = useState(false);
  
  const [showValueComparison, setShowValueComparison] = useState(false);
  const [userInteractionCount, setUserInteractionCount] = useState(0);

  const showToastMessage = useCallback((message, duration = 3000) => {
    setToastMessage(message);
    setShowToast(true);
    setTimeout(() => {
      setShowToast(false);
    }, duration);
  }, []);

  const packsByCategory = useMemo(() => {
    const categories = {
      'TV': [],
      'Movies': [],
      'Anime': [],
      'Games': [],
      'Books': [],
      'Other': [],
      'Coming Soon': []
    };
    
    (visiblePacks.Premium || []).forEach(pack => {
      if (pack.enabled === false) {
        categories['Coming Soon'].push(pack);
      } else {
        const category = pack.category || 'Other';
        if (categories[category]) {
          categories[category].push(pack);
        } else {
          categories['Other'].push(pack);
        }
      }
    });
    
    return categories;
  }, [visiblePacks.Premium]);

  const toggleCategory = (categoryName) => {
    setExpandedCategories(prev => ({
      ...prev,
      [categoryName]: !prev[categoryName]
    }));
  };

  useEffect(() => {
    const initializeRevenueCat = async () => {
      try {
        await revenueCatManager.initialize();
      } catch (error) {
      }
    };
    
    if (Platform.OS === 'ios' && __DEV__) {
      setShowDevMode(true);
    }
    
    initializeRevenueCat();
  }, []);

  useEffect(() => {
    loadPackStats();
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: Platform.OS === 'android' ? 200 : 300,
      useNativeDriver: true
    }).start();
  }, []);

  useEffect(() => {
    let isMounted = true;
    
    const loadBackgroundMusic = async () => {
      try {
        if (!isAudioEnabled || !isAudioEnabled(screenId)) {
          return;
        }
        
        const effectiveVolume = getEffectiveVolume ? getEffectiveVolume(screenId) : 0.6;
        
        if (effectiveVolume === 0) {
          return;
        }
        
        const sound = new Audio.Sound();
        await sound.loadAsync(require('../assets/Sounds/TriviaPackSelectionScreenBackground.mp3'));
        
        await sound.setVolumeAsync(effectiveVolume);
        await sound.setIsLoopingAsync(true);
        
        if (isMounted) {
          backgroundMusicRef.current = sound;
          setBackgroundMusic(sound);
          await sound.playAsync();
        }
      } catch (error) {
      }
    };
    
    loadBackgroundMusic();
    
    return () => {
      isMounted = false;
      if (backgroundMusicRef.current) {
        backgroundMusicRef.current.stopAsync().catch(() => {});
        backgroundMusicRef.current.unloadAsync().catch(() => {});
        backgroundMusicRef.current = null;
      }
      if (longPressTimer.current) {
        clearTimeout(longPressTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleAudioChange = async () => {
      if (backgroundMusicRef.current && getEffectiveVolume) {
        try {
          const volume = getEffectiveVolume(screenId);
          
          if (volume === 0) {
            await backgroundMusicRef.current.pauseAsync();
          } else {
            await backgroundMusicRef.current.setVolumeAsync(volume);
            const status = await backgroundMusicRef.current.getStatusAsync();
            if (status.isLoaded && !status.isPlaying) {
              await backgroundMusicRef.current.playAsync();
            }
          }
        } catch (error) {
        }
      }
    };
    
    handleAudioChange();
  }, [isGloballyMuted, audioVolume, getEffectiveVolume]);

  useEffect(() => {
    const preloadPackImages = async () => {
      setLoadingImages(true);
      try {
        const batchSize = Platform.OS === 'android' ? 4 : 10;
        
        const basicPacks = [];
        const premiumPacks = [];
        const comingSoonSet = new Set();
        
        for (const pack of TRIVIA_PACKS.Basic) {
          const shouldShow = await shouldShowPack(pack.id);
          if (shouldShow) {
            basicPacks.push(pack);
          }
        }
        
        for (const pack of TRIVIA_PACKS.Premium) {
          const shouldShow = await shouldShowPack(pack.id);
          if (shouldShow) {
            premiumPacks.push(pack);
            
            const isComingSoon = await isPackComingSoon(pack.id);
            if (isComingSoon) {
              comingSoonSet.add(pack.id);
            }
          }
        }
        
        setVisiblePacks({
          Basic: basicPacks,
          Premium: premiumPacks
        });
        setComingSoonPacks(comingSoonSet);
        
        const allVisiblePacks = [...basicPacks, ...premiumPacks];
        let cacheResults = {};
        
        for (let i = 0; i < allVisiblePacks.length; i += batchSize) {
          const batchPacks = allVisiblePacks.slice(i, i + batchSize);
          const batchPromises = batchPacks.map(async pack => {
            try {
              const imagePromise = Asset.loadAsync(pack.image);
              
              if (Platform.OS === 'android') {
                const timeoutPromise = new Promise((_, reject) => 
                  setTimeout(() => reject(new Error('Image load timeout')), 5000)
                );
                
                await Promise.race([imagePromise, timeoutPromise]);
              } else {
                await imagePromise;
              }
              
              return { [pack.id]: true };
            } catch (error) {
              return { [pack.id]: false };
            }
          });

          const batchResults = await Promise.all(batchPromises);
          cacheResults = { ...cacheResults, ...Object.assign({}, ...batchResults) };
        }
        
        setImageCache(cacheResults);
      } catch (error) {
      } finally {
        setLoadingImages(false);
      }
    };

    preloadPackImages();
  }, []);

  useEffect(() => {
    const initializeBetaAndFeatured = async () => {
      try {
        const isBetaEnabled = await isBetaMode();
        setBetaModeState(isBetaEnabled);
        
        const featured = await getFeaturedPacks();
        setFeaturedPackIds(featured);
      } catch (error) {
      }
    };
    
    initializeBetaAndFeatured();
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'android') {
        const onBackPress = () => {
          if (packDetailVisible) {
            setPackDetailVisible(false);
            return true;
          }
          if (showPurchaseDialog) {
            setShowPurchaseDialog(false);
            return true;
          }
          
          if (backgroundMusicRef.current) {
            backgroundMusicRef.current.stopAsync().catch(() => {});
            backgroundMusicRef.current.unloadAsync().catch(() => {});
            backgroundMusicRef.current = null;
          }
          
          handleBackPress();
          return true;
        };

        BackHandler.addEventListener('hardwareBackPress', onBackPress);
        
        return () => {
          BackHandler.removeEventListener('hardwareBackPress', onBackPress);
        };
      }
    }, [isMultiplayerFlow, packDetailVisible, showPurchaseDialog])
  );

  useEffect(() => {
    setCurrentPage(1);
    setSearchQuery('');
    if (featuredSectionCollapsed) {
      toggleFeaturedSection();
    }
  }, [activeTab]);

  const loadPackStats = async () => {
    setLoading(true);
    const stats = {};
    const errors = {};
    
    try {
      const isProductionBuild = !__DEV__;
      const isBetaEnabled = await isBetaMode();
      setBetaModeState(isBetaEnabled);
      
      const featured = await getFeaturedPacks();
      setFeaturedPackIds(featured);
      
      if (!revenueCatManager.isInitialized) {
        await revenueCatManager.initialize();
      }

      const bundlePurchased = await revenueCatManager.isPurchased(PRODUCT_IDS.EVERYTHING_BUNDLE);
      
      const subStatus = await revenueCatManager.getSubscriptionStatus();
      setSubscriptionStatus(subStatus);
      
      const allBasicPacks = TRIVIA_PACKS.Basic;
      const allPremiumPacks = TRIVIA_PACKS.Premium;
      
      const visibleBasicPacks = [];
      const visiblePremiumPacks = [];
      const comingSoonSet = new Set();
      
      for (const pack of allBasicPacks) {
        const shouldShow = await shouldShowPack(pack.id);
        if (shouldShow) {
          visibleBasicPacks.push(pack);
        }
      }
      
      for (const pack of allPremiumPacks) {
        const shouldShow = await shouldShowPack(pack.id);
        if (shouldShow) {
          visiblePremiumPacks.push(pack);
          
          const isComingSoon = await isPackComingSoon(pack.id);
          if (isComingSoon) {
            comingSoonSet.add(pack.id);
          }
        }
      }
      
      setVisiblePacks({
        Basic: visibleBasicPacks,
        Premium: visiblePremiumPacks
      });
      setComingSoonPacks(comingSoonSet);
      
      const allVisiblePacks = [...visibleBasicPacks, ...visiblePremiumPacks];
      
      if (Platform.OS === 'android') {
        const batchSize = 5;
        
        for (let i = 0; i < allVisiblePacks.length; i += batchSize) {
          const batchPacks = allVisiblePacks.slice(i, i + batchSize);
          const batchPromises = batchPacks.map(async pack => {
            try {
              const result = await checkPackAvailability(pack);
              const isUnlocked = await revenueCatManager.isPackPurchased(pack.id);
              
              result.purchased = isUnlocked;
              result.isComingSoon = comingSoonSet.has(pack.id);
              
              return {
                id: pack.id,
                result,
                errors: result.validationErrors.length > 0 ? result.validationErrors : null
              };
            } catch (error) {
              return {
                id: pack.id,
                result: { 
                  isAvailable: false, 
                  stats: { total: 0 },
                  purchased: false,
                  isComingSoon: comingSoonSet.has(pack.id)
                },
                errors: ['Failed to load pack']
              };
            }
          });
          
          const batchResults = await Promise.all(batchPromises);
          batchResults.forEach(({ id, result, errors: packErrors }) => {
            stats[id] = result;
            if (packErrors) {
              errors[id] = packErrors;
            }
          });
        }
      } else {
        const packPromises = allVisiblePacks.map(async pack => {
          try {
            const result = await checkPackAvailability(pack);
            const isUnlocked = await revenueCatManager.isPackPurchased(pack.id);
            
            result.purchased = isUnlocked;
            result.isComingSoon = comingSoonSet.has(pack.id);
            
            return {
              id: pack.id,
              result,
              errors: result.validationErrors.length > 0 ? result.validationErrors : null
            };
          } catch (error) {
            return {
              id: pack.id,
              result: { 
                isAvailable: false, 
                stats: { total: 0 },
                purchased: false,
                isComingSoon: comingSoonSet.has(pack.id)
              },
              errors: ['Failed to load pack']
            };
          }
        });

        const results = await Promise.all(packPromises);
        
        results.forEach(({ id, result, errors: packErrors }) => {
          stats[id] = result;
          if (packErrors) {
            errors[id] = packErrors;
          }
        });
      }
      
      stats[PRODUCT_IDS.EVERYTHING_BUNDLE] = {
        purchased: bundlePurchased,
        isAvailable: true,
        stats: { total: 0 }
      };
      
    } catch (error) {
      Alert.alert('Error', 'Failed to load pack statistics. Please try again.');
    } finally {
      setPackStats(stats);
      setValidationErrors(errors);
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    
    try {
      const isBetaEnabled = await isBetaMode();
      setBetaModeState(isBetaEnabled);
      
      const featured = await getFeaturedPacks();
      setFeaturedPackIds(featured);
      
      await loadPackStats();
    } catch (error) {
    } finally {
      setRefreshing(false);
    }
  }, []);

  const handlePurchase = async (pack) => {
    
    let productId = null;
    if (PACK_TO_PRODUCT_MAP[pack.id]) {
      productId = PACK_TO_PRODUCT_MAP[pack.id];
    } else if (DARES_TO_PRODUCT_MAP[pack.id]) {
      productId = DARES_TO_PRODUCT_MAP[pack.id];
    }
    
    if (!productId) {
      Alert.alert('Error', 'Could not find product information for this pack.');
      return;
    }
    
    setPendingProduct({
      ...pack,
      productId,
      price: pack.defaultPrice || '$3.99',
      storeTitle: pack.name
    });
    setShowPurchaseDialog(true);
  };

  const confirmPurchase = async () => {
    if (!pendingProduct) return;
    
    setShowPurchaseDialog(false);
    
    setPurchasingPacks(prev => new Set(prev).add(pendingProduct.id));
    showToastMessage(`Starting purchase for ${pendingProduct.name}...`);
    
    try {
      await revenueCatManager.purchaseProductWithCallback(pendingProduct.productId, async (result) => {
        
        setPurchasingPacks(prev => {
          const newSet = new Set(prev);
          newSet.delete(pendingProduct.id);
          return newSet;
        });

        if (result.success) {
          showToastMessage('Purchase successful!');
          
          try {
            await achievementTracker.trackPackPurchase(pendingProduct.id);
          } catch (achievementError) {
          }
          
          setTimeout(() => {
            loadPackStats();
          }, 1000);
          
        } else if (!result.cancelled) {
          showToastMessage(`Purchase failed: ${result.error}`);
        }
      });

    } catch (error) {
      
      setPurchasingPacks(prev => {
        const newSet = new Set(prev);
        newSet.delete(pendingProduct.id);
        return newSet;
      });
      
      showToastMessage('Failed to start purchase. Please try again.');
    } finally {
      setPendingProduct(null);
    }
  };

  const isPurchasing = (packId) => {
    return purchasingPacks.has(packId);
  };

  const handleSubscriptionPurchaseFromDialog = async () => {
    try {
      setIsLoadingSubscription(true);
      setShowPurchaseDialog(false);
      showToastMessage('Starting subscription purchase...');

      const success = await revenueCatManager.purchaseProductWithCallback(
        PRODUCT_IDS.SUBSCRIPTION_MONTHLY,
        (result) => {
          setIsLoadingSubscription(false);
          
          if (result.success) {
            loadPackStats();
            showToastMessage('Subscription activated successfully!');
          } else if (!result.cancelled) {
            showToastMessage(`Subscription failed: ${result.error}`);
          }
        }
      );

      if (!success) {
        setIsLoadingSubscription(false);
      }

    } catch (error) {
      setIsLoadingSubscription(false);
      showToastMessage('Subscription failed. Please try again.');
    }
  };

  const handleEverythingBundlePurchase = () => {
    
    setPendingProduct({
      id: 'everything_bundle',
      name: 'Everything Bundle',
      productId: PRODUCT_IDS.EVERYTHING_BUNDLE,
      price: '$49.99',
      storeTitle: 'Everything Bundle',
      description: 'All Premium Packs + Future Updates',
      image: require('../assets/bundle-background.jpg')
    });
    setShowPurchaseDialog(true);
  };

  const handleSelectPack = async (pack) => {
    setSelectedPack(pack);
    
    const isComingSoon = comingSoonPacks.has(pack.id) || pack.enabled === false;
    if (isComingSoon) {
      Alert.alert(
        "Coming Soon",
        `${pack.name} will be available soon! Stay tuned for updates.\n\nTip: Get the Everything Bundle ($49.99) for instant access when it's released, or subscribe ($4.99/month) for unlimited access!`,
        [
          { text: "Maybe Later", style: "cancel" },
          { 
            text: "Everything Bundle", 
            style: "default",
            onPress: () => handleEverythingBundlePurchase()
          },
          { 
            text: "Subscribe", 
            style: "default",
            onPress: () => handleSubscriptionPurchaseFromDialog()
          }
        ]
      );
      return;
    }
    
    const isPremium = TRIVIA_PACKS.Premium.some(p => p.id === pack.id);
    const isUnlocked = await revenueCatManager.isPackPurchased(pack.id);
    
    const isSimulator = Platform.OS === 'ios' && __DEV__;
    const shouldShowValueProp = isPremium && !isUnlocked && !betaMode && (!isDevMode || isSimulator);
    
    if (shouldShowValueProp) {
      Alert.alert(
        `Unlock ${pack.name}`,
        `Choose how you'd like to access this premium content:

This Pack Only: $3.99 (yours forever)
Everything Bundle: $49.99 (all current + future packs forever)  
Monthly Access: $4.99/month (all packs while subscribed)`,
        [
          { text: "Not Now", style: "cancel" },
          { 
            text: "Buy Pack ($3.99)", 
            style: "default",
            onPress: () => {
              if (isSimulator) {
                Alert.alert("Development Mode", "IAP not available in simulator. This would normally start the purchase flow.");
              } else {
                handlePurchase(pack);
              }
            }
          },
          { 
            text: "Everything Bundle", 
            style: "default",
            onPress: () => {
              if (isSimulator) {
                Alert.alert("Development Mode", "IAP not available in simulator. This would normally start the Everything Bundle purchase.");
              } else {
                handleEverythingBundlePurchase();
              }
            }
          },
          { 
            text: "Subscribe", 
            style: "default",
            onPress: () => {
              if (isSimulator) {
                Alert.alert("Development Mode", "IAP not available in simulator. This would normally start the subscription purchase.");
              } else {
                handleSubscriptionPurchaseFromDialog();
              }
            }
          }
        ]
      );
      return;
    }
    
    if (!isDevMode && validationErrors[pack.id]?.length > 0) {
      Alert.alert(
        "Pack Validation Errors",
        `This pack has some issues:\n\n${validationErrors[pack.id].join('\n')}`,
        [{ text: "OK" }]
      );
      return;
    }
   
    try {
      const stats = await getPackStatistics(pack.id);
      if (!isDevMode && stats.total === 0) {
        Alert.alert(
          "Pack Not Available",
          "This pack doesn't have any questions yet.",
          [{ text: "OK" }]
        );
        return;
      }
   
      const animationDuration = Platform.OS === 'android' ? 150 : 200;
      
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: animationDuration,
        useNativeDriver: true
      }).start(() => {
        if (isMultiplayerFlow) {
          const cameFromLobby = route.params?.__fromLobby;
          
          if (firebase && firebase.currentRoom) {
            
            firebase.updateGameState({
              gameData: {
                ...firebase.gameState?.gameData,
                packName: pack.name,
                packId: pack.id,
                packDisplayName: pack.displayName || pack.name
              }
            }).then(() => {
              
              setTimeout(() => {
                if (cameFromLobby) {
                  
                  navigation.navigate('LobbyScreen', {
                    selectedPack: pack.id,
                    packName: pack.displayName || pack.name,
                    fromPackSelection: true,
                    _timestamp: Date.now()
                  });
                } else {
                  navigation.navigate('LobbyScreen', {
                    selectedPack: pack.name,
                    packName: pack.displayName || pack.name,
                    backgroundMusic: backgroundMusicRef.current
                  });
                }
              }, 300);
            }).catch(error => {
              Alert.alert('Error', 'Failed to update game with selected pack. Please try again.');
              
              if (cameFromLobby) {
                navigation.navigate('LobbyScreen', {
                  selectedPack: pack.id,
                  packName: pack.displayName || pack.name,
                  fromPackSelection: true,
                  _timestamp: Date.now()
                });
              }
            });
          } else {
            if (cameFromLobby) {
              navigation.navigate('LobbyScreen', {
                selectedPack: pack.id,
                packName: pack.displayName || pack.name,
                fromPackSelection: true,
                _timestamp: Date.now()
              });
            } else {
              navigation.navigate('LobbyScreen', {
                selectedPack: pack.name,
                packName: pack.displayName || pack.name
              });
            }
          }
        } else {
          const navigationConfig = Platform.OS === 'android' 
            ? { animationEnabled: true }
            : { animationEnabled: false, detachInactiveScreens: false };
            
          navigation.navigate('GameConfirmation', {
            selectedPack: pack.name,
            players,
            gameMode,
            packId: pack.id,
            navigationConfig,
            backgroundMusic: backgroundMusicRef.current
          });
        }
      });
    } catch (error) {
      Alert.alert('Error', 'Failed to load pack. Please try again.');
    }
  };

  const handleBackPress = () => {
    
    if (isMultiplayerFlow) {
      if (route.params?.__fromLobby) {
        navigation.goBack();
      } else {
        navigation.goBack();
      }
    } else {
      navigation.reset({
        index: 0,
        routes: [{ name: 'Home' }],
      });
    }
  };

  const toggleSearch = () => {
    if (isSearchVisible) {
      Animated.timing(searchAnimation, {
        toValue: 0,
        duration: 200,
        useNativeDriver: false
      }).start(() => {
        setIsSearchVisible(false);
        setSearchQuery('');
      });
    } else {
      setIsSearchVisible(true);
      Animated.timing(searchAnimation, {
        toValue: 1,
        duration: 200,
        useNativeDriver: false
      }).start(() => {
        searchInputRef.current?.focus();
      });
    }
  };

  const searchInputWidth = searchAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '85%']
  });

  const toggleFeaturedSection = () => {
    setFeaturedSectionCollapsed(prev => !prev);
    
    Animated.timing(featuredHeightValue, {
      toValue: featuredSectionCollapsed ? expandedFeaturedHeight : collapsedFeaturedHeight,
      duration: 250,
      useNativeDriver: false
    }).start();
  };

  const handleScroll = (event) => {
    if (!autoCollapseEnabled || activeTab !== 'Premium') return;
    
    const currentOffset = event.nativeEvent.contentOffset.y;
    const direction = currentOffset > lastScrollPosition ? 'down' : 'up';
    
    if (direction === 'down' && currentOffset > 100 && !featuredSectionCollapsed) {
      setFeaturedSectionCollapsed(true);
      Animated.timing(featuredHeightValue, {
        toValue: collapsedFeaturedHeight,
        duration: 250,
        useNativeDriver: false
      }).start();
    } else if (direction === 'up' && currentOffset < 20 && featuredSectionCollapsed) {
      setFeaturedSectionCollapsed(false);
      Animated.timing(featuredHeightValue, {
        toValue: expandedFeaturedHeight,
        duration: 250,
        useNativeDriver: false
      }).start();
    }
    
    setLastScrollPosition(currentOffset);
  };

  const toggleViewMode = () => {
    setViewMode(prev => prev === 'grid' ? 'list' : 'grid');
  };

  const handleLongPressStart = () => {
    longPressTimer.current = setTimeout(() => {
      setShowQuestionCounts(prev => !prev);
      if (Platform.OS === 'ios') {
        const Haptics = require('expo-haptics');
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
    }, 5000);
  };

  const handleLongPressEnd = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const showPackDetail = async (pack) => {
    const isUnlocked = await revenueCatManager.isPackPurchased(pack.id);
    const isComingSoon = comingSoonPacks.has(pack.id) || pack.enabled === false;
    
    const isPremium = TRIVIA_PACKS.Premium.some(p => p.id === pack.id);
    if (isPremium && !isUnlocked) {
      setUserInteractionCount(prev => {
        const newCount = prev + 1;
        if (newCount === 3 && !subscriptionStatus.isActive && !packStats[PRODUCT_IDS.EVERYTHING_BUNDLE]?.purchased) {
          setTimeout(() => setShowValueComparison(true), 1000);
        }
        return newCount;
      });
    }
    
    if (backgroundMusicRef.current) {
      backgroundMusicRef.current.getStatusAsync().then(status => {
        const wasPlaying = status.isLoaded && status.isPlaying;
        setSelectedDetailPack({ ...pack, isUnlocked, isComingSoon });
        setPackDetailVisible(true);
        
        if (wasPlaying) {
          setTimeout(() => {
            if (backgroundMusicRef.current) {
              backgroundMusicRef.current.playAsync().catch(() => {});
            }
          }, 100);
        }
      }).catch(() => {
        setSelectedDetailPack({ ...pack, isUnlocked, isComingSoon });
        setPackDetailVisible(true);
      });
    } else {
      setSelectedDetailPack({ ...pack, isUnlocked, isComingSoon });
      setPackDetailVisible(true);
    }
  };

  const closePackDetail = () => {
    setPackDetailVisible(false);
    
    if (backgroundMusicRef.current) {
      setTimeout(() => {
        if (backgroundMusicRef.current) {
          backgroundMusicRef.current.playAsync().catch(() => {});
        }
      }, 100);
    }
  };

  const handleTabChange = useCallback((tab) => {
    const duration = Platform.OS === 'android' ? 100 : 150;
    
    if (tab === 'Premium' && !subscriptionStatus.isActive && !packStats[PRODUCT_IDS.EVERYTHING_BUNDLE]?.purchased) {
      setUserInteractionCount(prev => {
        const newCount = prev + 1;
        if (newCount === 2) {
          setTimeout(() => {
            showSmartHint('third_premium_tap');
          }, 2000);
        }
        return newCount;
      });
    }
    
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: duration,
      useNativeDriver: true
    }).start(() => {
      setActiveTab(tab);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: duration,
        useNativeDriver: true
      }).start();
    });
  }, [subscriptionStatus.isActive, packStats]);

  const getDailyFeaturedPacks = useMemo(() => {
    const today = new Date();
    const dayOfYear = Math.floor((today - new Date(today.getFullYear(), 0, 0)) / 86400000);
    
    const availablePacks = visiblePacks.Premium.filter(pack => 
      !comingSoonPacks.has(pack.id) && pack.enabled !== false
    );
    
    if (availablePacks.length === 0) return [];
    
    const shuffledPacks = [...availablePacks].sort((a, b) => {
      const aHash = (dayOfYear + a.id.charCodeAt(0)) % 1000;
      const bHash = (dayOfYear + b.id.charCodeAt(0)) % 1000;
      return aHash - bHash;
    });
    
    return shuffledPacks.slice(0, 4);
  }, [visiblePacks.Premium, comingSoonPacks]);

  const actualFeaturedPacks = useMemo(() => {
    if (!featuredPackIds || !featuredPackIds.length) {
      return getDailyFeaturedPacks;
    }
    
    return featuredPackIds
      .map(id => visiblePacks.Premium.find(pack => pack.id === id))
      .filter(pack => pack && !comingSoonPacks.has(pack.id) && pack.enabled !== false);
  }, [featuredPackIds, visiblePacks.Premium, comingSoonPacks, getDailyFeaturedPacks]);

  const filteredPacks = useMemo(() => {
    let packs = visiblePacks[activeTab] || [];
    
    if (searchQuery.trim() !== '') {
      packs = packs.filter(pack => 
        pack.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (pack.tags && pack.tags.some(tag => 
          tag.toLowerCase().includes(searchQuery.toLowerCase())
        ))
      );
    }
    
    if (sortBy === 'alphabetical') {
      packs = [...packs].sort((a, b) => {
        const aPurchased = packStats[a.id]?.purchased || false;
        const bPurchased = packStats[b.id]?.purchased || false;
        if (aPurchased && !bPurchased) return -1;
        if (!aPurchased && bPurchased) return 1;
        
        return a.name.localeCompare(b.name);
      });
    } else if (sortBy === 'questions') {
      packs = [...packs].sort((a, b) => {
        const aPurchased = packStats[a.id]?.purchased || false;
        const bPurchased = packStats[b.id]?.purchased || false;
        if (aPurchased && !bPurchased) return -1;
        if (!aPurchased && bPurchased) return 1;
        
        const aCount = packStats[a.id]?.stats?.total || 0;
        const bCount = packStats[b.id]?.stats?.total || 0;
        return bCount - aCount;
      });
    } else if (sortBy === 'newest') {
      packs = [...packs].sort((a, b) => {
        const aPurchased = packStats[a.id]?.purchased || false;
        const bPurchased = packStats[b.id]?.purchased || false;
        if (aPurchased && !bPurchased) return -1;
        if (!aPurchased && bPurchased) return 1;
        
        const aDate = a.dateAdded ? new Date(a.dateAdded) : new Date(0);
        const bDate = b.dateAdded ? new Date(b.dateAdded) : new Date(0);
        return bDate - aDate;
      });
    } else if (sortBy === 'featured') {
      packs = [...packs].sort((a, b) => {
        const aPurchased = packStats[a.id]?.purchased || false;
        const bPurchased = packStats[b.id]?.purchased || false;
        if (aPurchased && !bPurchased) return -1;
        if (!aPurchased && bPurchased) return 1;
        
        const aFeatured = featuredPackIds.includes(a.id) && !comingSoonPacks.has(a.id);
        const bFeatured = featuredPackIds.includes(b.id) && !comingSoonPacks.has(b.id);
        if (aFeatured && !bFeatured) return -1;
        if (!aFeatured && bFeatured) return 1;
        
        return a.name.localeCompare(b.name);
      });
    } else if (sortBy === 'purchased') {
      packs = [...packs].sort((a, b) => {
        const aPurchased = packStats[a.id]?.purchased || false;
        const bPurchased = packStats[b.id]?.purchased || false;
        if (aPurchased && !bPurchased) return -1;
        if (!aPurchased && bPurchased) return 1;
        return a.name.localeCompare(b.name);
      });
    }
    
    return packs;
  }, [visiblePacks, activeTab, searchQuery, sortBy, packStats, featuredPackIds, comingSoonPacks]);

  const paginatedPacks = useMemo(() => {
    const endIndex = currentPage * PACKS_PER_PAGE;
    return filteredPacks.slice(0, endIndex);
  }, [filteredPacks, currentPage]);

  const showSmartHint = useCallback((context) => {
    const hints = {
      'third_premium_tap': "Loving the premium content? Get all packs with our Everything Bundle ($49.99) or try our monthly subscription ($4.99)!",
      'after_basic_completion': "Ready for more challenge? Premium packs offer deeper topics and tougher questions!",
      'weekend_special': "Weekend Discovery: Try our monthly subscription to explore all premium content!"
    };
    
    if (hints[context]) {
      showToastMessage(hints[context], 4000);
    }
  }, [showToastMessage]);

  const renderValueComparison = useCallback(() => {
    const hasAnyPurchase = subscriptionStatus.isActive || 
                          packStats[PRODUCT_IDS.EVERYTHING_BUNDLE]?.purchased ||
                          Object.values(packStats).some(stat => stat.purchased);
    
    if (hasAnyPurchase) return null;
    
    return (
      <View style={styles.valueComparisonCard}>
        <Text style={styles.valueComparisonTitle}>Choose Your Adventure</Text>
        
        <View style={styles.valueOption}>
          <View style={styles.valueOptionHeader}>
            <Text style={styles.valueOptionTitle}>Individual Packs</Text>
            <Text style={styles.valueOptionPrice}>$3.99 each</Text>
          </View>
          <Text style={styles.valueOptionDesc}>• Own forever{'\n'}• Perfect for trying specific topics</Text>
        </View>
        
        <View style={[styles.valueOption, styles.valueOptionPopular]}>
          <View style={styles.valueOptionHeader}>
            <Text style={styles.valueOptionTitle}>Everything Bundle</Text>
            <Text style={styles.valueOptionPrice}>$49.99 once</Text>
          </View>
          <Text style={styles.valueOptionDesc}>• All current + future packs forever{'\n'}• Best value for trivia lovers{'\n'}• No monthly fees</Text>
          <View style={styles.popularBadge}>
            <Text style={styles.popularBadgeText}>MOST POPULAR</Text>
          </View>
        </View>
        
        <View style={styles.valueOption}>
          <View style={styles.valueOptionHeader}>
            <Text style={styles.valueOptionTitle}>Monthly Subscription</Text>
            <Text style={styles.valueOptionPrice}>$4.99/month</Text>
          </View>
          <Text style={styles.valueOptionDesc}>• All packs while subscribed{'\n'}• Great for trying everything{'\n'}• Cancel anytime</Text>
        </View>
        
        <TouchableOpacity 
          style={styles.valueComparisonClose}
          onPress={() => setShowValueComparison(false)}
        >
          <Ionicons name="close" size={20} color="#666" />
        </TouchableOpacity>
      </View>
    );
  }, [subscriptionStatus.isActive, packStats]);

  const renderCompactPackCard = useCallback((pack) => {
    const packStat = packStats[pack.id];
    const isPurchased = packStat?.purchased || false;
    const isCurrentlyPurchasing = isPurchasing(pack.id);
    const isComingSoon = comingSoonPacks.has(pack.id) || pack.enabled === false;
    const totalQuestions = packStat?.stats?.total || 0;
    
    return (
      <TouchableOpacity 
        key={pack.id}
        style={[
          styles.compactPackCard,
          isPurchased && styles.compactPackCardPurchased,
          isComingSoon && styles.compactPackCardComingSoon
        ]}
        onPress={() => !isCurrentlyPurchasing && showPackDetail(pack)}
        disabled={isCurrentlyPurchasing}
      >
        <ImageBackground 
          source={pack.image} 
          style={styles.compactPackImage}
          imageStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12, resizeMode: 'cover' }}
        >
          <View style={styles.compactPackOverlay} />
          
          {isCurrentlyPurchasing && (
            <View style={styles.compactPackPurchasing}>
              <ActivityIndicator size="small" color="#FFD700" />
            </View>
          )}
          
          {isPurchased && !isComingSoon && (
            <View style={styles.compactPackPurchasedBadge}>
              <Ionicons name="checkmark" size={12} color="white" />
            </View>
          )}
          
          {isComingSoon && (
            <View style={styles.compactPackComingSoonBadge}>
              <Text style={styles.compactPackComingSoonText}>SOON</Text>
            </View>
          )}
          
          {!isPurchased && !isComingSoon && !betaMode && !isDevMode && (
            <View style={styles.compactPackPriceTag}>
              <Text style={styles.compactPackPriceText}>{pack.defaultPrice || '$3.99'}</Text>
            </View>
          )}
        </ImageBackground>
        
        <View style={styles.compactPackInfo}>
          <Text style={styles.compactPackName} numberOfLines={1}>{pack.name}</Text>
          {totalQuestions > 0 && showQuestionCounts && !isComingSoon && (
            <Text style={styles.compactPackQuestions}>{totalQuestions} Q</Text>
          )}
        </View>
      </TouchableOpacity>
    );
  }, [packStats, isPurchasing, comingSoonPacks, showQuestionCounts, betaMode, isDevMode]);

  const renderCategorySection = useCallback((categoryName, packs, icon) => (
    <View key={categoryName} style={styles.categorySection}>
      <TouchableOpacity 
        style={[
          styles.categoryHeader,
          categoryName === 'Coming Soon' && styles.comingSoonCategoryHeader
        ]}
        onPress={() => toggleCategory(categoryName)}
      >
        <View style={styles.categoryHeaderLeft}>
          <Text style={styles.categoryIcon}>{icon}</Text>
          <Text style={[
            styles.categoryName,
            categoryName === 'Coming Soon' && styles.comingSoonCategoryName
          ]}>
            {categoryName}
          </Text>
          <View style={[
            styles.categoryCount,
            categoryName === 'Coming Soon' && styles.comingSoonCategoryCount
          ]}>
            <Text style={[
              styles.categoryCountText,
              categoryName === 'Coming Soon' && styles.comingSoonCategoryCountText
            ]}>
              {packs.length}
            </Text>
          </View>
        </View>
        <Text style={[
          styles.expandIcon,
          { transform: [{ rotate: expandedCategories[categoryName] ? '90deg' : '0deg' }] },
          categoryName === 'Coming Soon' && styles.comingSoonExpandIcon
        ]}>
          ▶
        </Text>
      </TouchableOpacity>
      
      {expandedCategories[categoryName] && (
        <View style={styles.categoryContent}>
          {packs.map(pack => renderCompactPackCard(pack))}
        </View>
      )}
    </View>
  ), [expandedCategories, renderCompactPackCard]);

  const renderCompactFeaturedPack = useCallback((pack) => {
    const packStat = packStats[pack.id];
    const totalQuestions = packStat?.stats?.total || 0;
    const isFeatured = featuredPackIds.includes(pack.id) && !comingSoonPacks.has(pack.id);
    const isPurchased = packStat?.purchased || false;
    const isComingSoon = comingSoonPacks.has(pack.id);
    const isPremium = TRIVIA_PACKS.Premium.some(p => p.id === pack.id);
    
    return (
      <TouchableOpacity 
        key={pack.id}
        style={[
          styles.compactFeaturedPack,
          { width: (Dimensions.get('window').width / 2) - 28 },
          isFeatured && styles.compactFeaturedPackHighlighted,
          isPurchased && isPremium && { borderColor: '#00C853', borderWidth: 1.5 },
          isComingSoon && { borderColor: '#FF9800', borderWidth: 1.5 }
        ]}
        onPress={() => showPackDetail(pack)}
        onLongPress={() => setSelectedPack(pack)}
      >
        <ImageBackground 
          source={pack.image} 
          style={styles.compactFeaturedPackImage}
          imageStyle={{ borderRadius: 12, resizeMode: 'cover' }}
        >
          <View style={styles.compactFeaturedPackOverlay} />
          
          {isPurchased && isPremium && (
            <View style={styles.compactFeaturedPackPurchased}>
              <Ionicons name="checkmark" size={14} color="white" />
            </View>
          )}
          
          {isFeatured && (
            <View style={styles.compactFeaturedStar}>
              <Ionicons name="star" size={16} color="black" />
            </View>
          )}
          
          {isComingSoon && (
            <View style={styles.compactComingSoonBadge}>
              <Text style={styles.compactComingSoonText}>SOON</Text>
            </View>
          )}
          
          <View style={styles.compactFeaturedTextContainer}>
            <Text 
              style={styles.compactFeaturedPackName}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {pack.name}
            </Text>
            {totalQuestions > 0 && showQuestionCounts && !isComingSoon && (
              <Text style={styles.compactFeaturedPackQuestions}>
                {totalQuestions} Q
              </Text>
            )}
          </View>
        </ImageBackground>
      </TouchableOpacity>
    );
  }, [packStats, featuredPackIds, showQuestionCounts, comingSoonPacks]);

  const renderPackItem = useCallback(({ item }) => {
    const packStat = packStats[item.id];
    const isDisabled = (devModePacksVisible && isDevMode) ? 
      false : 
      !packStat?.isAvailable || !item.enabled;
    
    const hasErrors = validationErrors[item.id]?.length > 0;
    const totalQuestions = packStat?.stats?.total || 0;
    const isPremium = activeTab === 'Premium';
    const isFeatured = featuredPackIds.includes(item.id) && !comingSoonPacks.has(item.id) && item.enabled !== false;
    const isPurchased = packStat?.purchased || false;
    const isCurrentlyPurchasing = isPurchasing(item.id);
    
    const isComingSoon = comingSoonPacks.has(item.id) || item.enabled === false;
    
    const showPrice = isDevMode || (isPremium && !isPurchased && !betaMode && !isComingSoon);
   
    if (viewMode === 'grid') {
      return (
        <TouchableOpacity 
          style={[
            styles.packItem,
            { width: itemWidth },
            isDisabled && styles.disabledPack,
            hasErrors && !isDevMode && styles.errorPack,
            isFeatured && styles.featuredPackItem,
            isPurchased && isPremium && styles.purchasedPackItem,
            isComingSoon && styles.comingSoonPackItem
          ]}
          onPress={() => !isDisabled && showPackDetail(item)}
          onLongPress={() => setSelectedPack(item)}
          disabled={isDisabled || isCurrentlyPurchasing}
          activeOpacity={0.7}
        >
          <ImageBackground 
            source={item.image} 
            style={styles.imageBackground}
            fadeDuration={Platform.OS === 'android' ? 300 : 0}
            imageStyle={{ borderRadius: 12, resizeMode: 'cover' }}
          >
            <View style={styles.overlay} />
            <View style={styles.textGradient} />
            
            <View style={styles.packTextContainer}>
              <Text 
                style={styles.packText}
                adjustsFontSizeToFit={true}
                minimumFontScale={0.6}
                numberOfLines={2}
                ellipsizeMode="tail"
                allowFontScaling={true}
                {...(Platform.OS === 'android' && {
                  textBreakStrategy: 'balanced',
                  includeFontPadding: false,
                })}
              >
                {item.name}
              </Text>
            </View>

            {isPurchased && isPremium && (
              <View style={styles.purchasedCheckmark}>
                <Ionicons name="checkmark" size={16} color="white" />
              </View>
            )}

            {isCurrentlyPurchasing && (
              <View style={styles.purchasingOverlay}>
                <ActivityIndicator size="large" color="#FFD700" />
                <Text style={styles.purchasingText}>Purchasing...</Text>
              </View>
            )}
            
            {packStat && packStat.isAvailable && showQuestionCounts && !isComingSoon && (
              <View style={styles.packStatsContainer}>
                <Text style={styles.questionCountText}>
                  {`${totalQuestions} Questions`}
                </Text>
              </View>
            )}
   
            {hasErrors && !isDevMode && (
              <View style={styles.errorIndicator}>
                <Ionicons name="warning" size={24} color="#ff4500" />
              </View>
            )}
   
            {isDisabled && !hasErrors && !isDevMode && !isComingSoon && (
              <View style={styles.comingSoonBadge}>
                <Text style={styles.comingSoonText}>Coming Soon</Text>
              </View>
            )}
            
            {isComingSoon && (
              <View style={styles.comingSoonBadge}>
                <Text style={styles.comingSoonText}>Coming Soon</Text>
              </View>
            )}
            
            {isPremium && showPrice && (
              <View style={styles.priceTagContainer}>
                <Text style={styles.priceTagText}>{item.defaultPrice || '$3.99'}</Text>
                <Text style={styles.priceTagSubtext}>forever</Text>
              </View>
            )}
            
            {isPremium && !isPurchased && !betaMode && !isDevMode && !isCurrentlyPurchasing && !isComingSoon && (
              <View style={styles.lockOverlay}>
                <Ionicons name="lock-closed" size={40} color="#FFD700" />
              </View>
            )}
            
            {isFeatured && (
              <View style={styles.featuredStarIndicator}>
                <Ionicons name="star" size={16} color="#FFD700" />
              </View>
            )}
            
            {item.category && (
              <View style={styles.categoryBadge}>
                <Text style={styles.categoryBadgeText}>{item.category}</Text>
              </View>
            )}
            
          </ImageBackground>
        </TouchableOpacity>
      );
    } else {
      return (
        <TouchableOpacity 
          style={[
            styles.packItemList,
            isDisabled && styles.disabledPack,
            hasErrors && !isDevMode && styles.errorPackList,
            isFeatured && styles.featuredPackItemList,
            isPurchased && isPremium && styles.purchasedPackItemList,
            isComingSoon && styles.comingSoonPackItemList
          ]}
          onPress={() => !isDisabled && showPackDetail(item)}
          onLongPress={() => setSelectedPack(item)}
          disabled={isDisabled || isCurrentlyPurchasing}
          activeOpacity={0.7}
        >
          <ImageBackground 
            source={item.image} 
            style={styles.listThumbnail}
            imageStyle={{ borderRadius: 8 }}
          >
            <View style={styles.thumbnailOverlay} />
            
            {isPremium && !isPurchased && !betaMode && !isDevMode && !isCurrentlyPurchasing && !isComingSoon && (
              <View style={styles.thumbnailLockOverlay}>
                <Ionicons name="lock-closed" size={24} color="#FFD700" />
              </View>
            )}

            {isCurrentlyPurchasing && (
              <View style={styles.thumbnailPurchasingOverlay}>
                <ActivityIndicator size="small" color="#FFD700" />
              </View>
            )}
            
            {isFeatured && (
              <View style={styles.featuredIndicatorList}>
                <Ionicons name="star" size={16} color="black" />
              </View>
            )}
            
            {isPurchased && isPremium && (
              <View style={styles.purchasedIndicatorList}>
                <Text style={styles.purchasedIndicatorText}>OWNED</Text>
              </View>
            )}
            
            {isComingSoon && (
              <View style={styles.comingSoonIndicatorList}>
                <Text style={styles.comingSoonIndicatorText}>SOON</Text>
              </View>
            )}
          </ImageBackground>
          
          <View style={styles.packInfoList}>
            <Text 
              style={styles.packNameList}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {item.name}
            </Text>
            
            <View style={styles.packMetaList}>
              {item.category && (
                <View style={styles.categoryBadgeList}>
                  <Text style={styles.categoryBadgeTextList}>{item.category}</Text>
                </View>
              )}
              
              {packStat && packStat.isAvailable && showQuestionCounts && !isComingSoon && (
                <Text style={styles.questionCountTextList}>
                  {`${totalQuestions} Q`}
                </Text>
              )}
            </View>
          </View>
          
          <View style={styles.listIndicators}>
            {isPremium && showPrice && !isComingSoon && (
              <View style={styles.priceTagList}>
                <Text style={styles.priceTagTextList}>{item.defaultPrice || '$3.99'}</Text>
                <Text style={styles.priceTagSubtextList}>forever</Text>
              </View>
            )}
            
            {item.isNew && (
              <View style={styles.newIndicatorList}>
                <Text style={styles.newIndicatorTextList}>NEW</Text>
              </View>
            )}
          </View>
        </TouchableOpacity>
      );
    }
  }, [packStats, validationErrors, devModePacksVisible, isDevMode, itemWidth, activeTab, betaMode, featuredPackIds, viewMode, showQuestionCounts, isPurchasing, comingSoonPacks]);

  const renderPremiumListHeader = useCallback(() => {
    if (activeTab !== 'Premium') return null;
    
    return (
      <View style={styles.premiumControls}>
        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search packs..."
            placeholderTextColor="#9CA3AF"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {showValueComparison && renderValueComparison()}

        <Animated.View style={[styles.featuredSection, { height: featuredHeightValue }]}>
          <TouchableOpacity 
            style={styles.featuredHeader}
            onPress={toggleFeaturedSection}
            activeOpacity={0.8}
          >
            <Text style={styles.featuredTitle}>Featured Packs</Text>
            <Ionicons 
              name={featuredSectionCollapsed ? "chevron-down" : "chevron-up"} 
              size={20} 
              color="#FFD700" 
            />
          </TouchableOpacity>
          
          {!featuredSectionCollapsed && (
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.featuredScrollContent}
            >
              {actualFeaturedPacks.map(pack => renderCompactFeaturedPack(pack))}
            </ScrollView>
          )}
        </Animated.View>

        {[
          { name: 'TV', icon: '📺' },
          { name: 'Movies', icon: '🎬' },
          { name: 'Anime', icon: '🌸' },
          { name: 'Games', icon: '🎮' },
          { name: 'Books', icon: '📖' },
          { name: 'Other', icon: '📦' },
          { name: 'Coming Soon', icon: '🔮' }
        ].map(({ name, icon }) => {
          const packs = packsByCategory[name] || [];
          if (packs.length === 0) return null;
          
          return renderCategorySection(name, packs, icon);
        })}
      </View>
    );
  }, [
    activeTab, 
    featuredSectionCollapsed, 
    featuredHeightValue, 
    actualFeaturedPacks,
    searchQuery,
    packsByCategory,
    expandedCategories
  ]);

  const renderListHeader = useCallback(() => {
    if (activeTab === 'Premium') {
      return renderPremiumListHeader();
    }
    return null;
  }, [activeTab, renderPremiumListHeader]);

  const renderListFooter = useCallback(() => {
    const isEverythingBundlePurchased = packStats[PRODUCT_IDS.EVERYTHING_BUNDLE]?.purchased || 
                                       packStats['everything_bundle']?.purchased || 
                                       false;
    const isBundlePurchasing = isPurchasing('everything_bundle');
    
    if (activeTab !== 'Premium') {
      return paginatedPacks.length < filteredPacks.length ? (
        <View style={styles.loadMoreContainer}>
          <ActivityIndicator color="#00ff00" size="small" />
          <Text style={styles.loadMoreText}>Loading more packs...</Text>
        </View>
      ) : (filteredPacks.length === 0 ? (
        <View style={styles.noResultsContainer}>
          <Ionicons name="search-outline" size={40} color="#FFD700" />
          <Text style={styles.noResultsText}>No packs found</Text>
          <Text style={styles.noResultsSubText}>Try a different search</Text>
        </View>
      ) : (
        <View style={styles.endOfListContainer}>
          <Text style={styles.endOfListText}>You've seen all available packs</Text>
        </View>
      ));
    }

    if (searchQuery.trim() !== '') {
      return paginatedPacks.length < filteredPacks.length ? (
        <View style={styles.loadMoreContainer}>
          <ActivityIndicator color="#00ff00" size="small" />
          <Text style={styles.loadMoreText}>Loading more packs...</Text>
        </View>
      ) : (filteredPacks.length === 0 ? (
        <View style={styles.noResultsContainer}>
          <Ionicons name="search-outline" size={40} color="#FFD700" />
          <Text style={styles.noResultsText}>No packs found</Text>
          <Text style={styles.noResultsSubText}>Try a different search</Text>
        </View>
      ) : null);
    }
    
    return (
      <View style={styles.everythingBundleContainer}>
        {!subscriptionStatus.isActive && !isEverythingBundlePurchased && (
          <TouchableOpacity 
            style={styles.subscriptionButtonLarge}
            onPress={handleSubscriptionPurchaseFromDialog}
            disabled={isLoadingSubscription}
            activeOpacity={0.8}
          >
            <View style={styles.subscriptionBackground}>
              {isLoadingSubscription && (
                <View style={styles.subscriptionPurchasingOverlay}>
                  <ActivityIndicator size="large" color="#FFD700" />
                  <Text style={styles.subscriptionPurchasingText}>Starting Subscription...</Text>
                </View>
              )}
              
              <View style={styles.subscriptionContent}>
                <View style={styles.subscriptionTitleContainer}>
                  <Text style={styles.subscriptionTitle}>MONTHLY SUBSCRIPTION</Text>
                  <Text style={styles.subscriptionSubtitle}>All Premium Packs • Cancel Anytime</Text>
                  <Text style={styles.subscriptionValueProp}>
                    Perfect for exploring all content
                  </Text>
                </View>
                
                <View style={styles.subscriptionPriceContainer}>
                  <Text style={styles.subscriptionPrice}>$4.99</Text>
                  <Text style={styles.subscriptionSavings}>per month</Text>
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
            activeOpacity={0.8}
          >
            <ImageBackground 
              source={require('../assets/bundle-background.jpg')}
              style={styles.bundleBackground}
              imageStyle={{ borderRadius: 15 }}
            >
              <View style={styles.bundleOverlay} />
              
              {isBundlePurchasing && (
                <View style={styles.bundlePurchasingOverlay}>
                  <ActivityIndicator size="large" color="#FFD700" />
                  <Text style={styles.bundlePurchasingText}>Purchasing Bundle...</Text>
                </View>
              )}
              
              <View style={styles.bundleContent}>
                <View style={styles.bundleTitleContainer}>
                  <Text style={styles.bundleTitle}>EVERYTHING BUNDLE</Text>
                  <Text style={styles.bundleSubtitle}>All Packs Forever • Best Value</Text>
                  <Text style={styles.bundleValueProp}>
                    vs $3.99 each pack or $4.99/month subscription
                  </Text>
                </View>
                
                <View style={styles.bundlePriceContainer}>
                  <Text style={styles.bundlePrice}>$49.99</Text>
                  <Text style={styles.bundleSavings}>One-time!</Text>
                </View>
              </View>
            </ImageBackground>
          </TouchableOpacity>
        ) : (
          <View style={styles.everythingBundlePurchasedBar}>
            <Text style={styles.bundlePurchasedBarText}>Everything Bundle Was Purchased</Text>
          </View>
        )}
      </View>
    );
  }, [activeTab, paginatedPacks, filteredPacks, searchQuery, packStats, isPurchasing]);

  const PurchaseDialog = () => {
    if (!showPurchaseDialog || !pendingProduct) return null;
    
    return (
      <Modal
        visible={showPurchaseDialog}
        transparent={true}
        animationType="fade"
      >
        <View style={styles.dialogOverlay}>
          <View style={styles.purchaseDialog}>
            <View style={styles.dialogHeader}>
              <Text style={styles.dialogTitle}>Confirm Purchase</Text>
              <TouchableOpacity onPress={() => setShowPurchaseDialog(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.productPreview}>
              <Image source={pendingProduct.image} style={styles.previewImage} />
              <View style={styles.previewInfo}>
                <Text style={styles.previewName}>{pendingProduct.name}</Text>
                <Text style={styles.previewPrice}>{pendingProduct.price}</Text>
              </View>
            </View>
            
            <View style={styles.purchaseDetails}>
              <Text style={styles.detailsTitle}>What you'll get:</Text>
              <View style={styles.benefitsList}>
                <View style={styles.benefit}>
                  <Ionicons name="checkmark-circle" size={16} color="#00C853" />
                  <Text style={styles.benefitText}>
                    {pendingProduct.id === 'everything_bundle' 
                      ? 'Permanent access to ALL current + future packs'
                      : 'Permanent access to this pack'
                    }
                  </Text>
                </View>
                <View style={styles.benefit}>
                  <Ionicons name="checkmark-circle" size={16} color="#00C853" />
                  <Text style={styles.benefitText}>No subscription required</Text>
                </View>
                <View style={styles.benefit}>
                  <Ionicons name="checkmark-circle" size={16} color="#00C853" />
                  <Text style={styles.benefitText}>Available on all your devices</Text>
                </View>
                {pendingProduct.id === 'everything_bundle' && (
                  <View style={styles.benefit}>
                    <Ionicons name="checkmark-circle" size={16} color="#00C853" />
                    <Text style={styles.benefitText}>Future packs included forever</Text>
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
              
              <TouchableOpacity 
                style={styles.confirmButton}
                onPress={confirmPurchase}
              >
                <Text style={styles.confirmButtonText}>Purchase {pendingProduct.price}</Text>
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

  const getHeaderTitle = () => {
    if (gameMode === 'TriviaONLY') {
      return 'Trivia Packs';
    } else if (gameMode === 'TriviaDare') {
      return 'Trivia Packs';
    }
    return 'Trivia Packs';
  };
   
  return (
    <ImageBackground 
      source={require('../assets/gameshow.jpg')} 
      style={styles.container}
      fadeDuration={Platform.OS === 'android' ? 300 : 0}
    >
      {loading || loadingImages ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator 
            size="large" 
            color="#00ff00"
            style={Platform.OS === 'android' ? { transform: [{ scale: 1.2 }] } : undefined} 
          />
          <Text style={styles.loadingText}>
            {loadingImages ? "Loading Images..." : "Loading Trivia Packs..."}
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
              <Ionicons name="arrow-back" size={28} color="#FFD700" />
            </TouchableOpacity>
            
            {!isSearchVisible ? (
              <View style={styles.headerTitleContainer}>
                <TouchableOpacity 
                  onPressIn={handleLongPressStart}
                  onPressOut={handleLongPressEnd}
                  onTouchCancel={handleLongPressEnd}
                  activeOpacity={1}
                >
                  <Text 
                    style={styles.headerTitle}
                    numberOfLines={1}
                    adjustsFontSizeToFit={true}
                    minimumFontScale={0.8}
                  >
                    {getHeaderTitle()}
                  </Text>
                  {betaMode && (
                    <Text style={styles.betaBadgeText}>BETA MODE</Text>
                  )}
                  {gameMode && (
                    <Text style={styles.gameModeSubtitle}>
                      {gameMode === 'TriviaONLY' ? 'Knowledge Only' : ''}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            ) : null}
            
            <View style={styles.headerActions}>
              {subscriptionStatus.isActive && (
                <View style={styles.subscribedLabel}>
                  <Ionicons name="checkmark-circle" size={16} color="#00C853" style={{ marginRight: 4 }} />
                  <Text style={styles.subscribedLabelText}>Subscribed</Text>
                </View>
              )}
            </View>
          </View>
          
          {isDevMode && showDevMode && (
            <View style={styles.devModeContainer}>
              <Text style={styles.devModeContainerText}>
                Development Mode Active {Platform.OS === 'ios' && __DEV__ ? '(Simulator - IAP Disabled)' : ''}
              </Text>
              <TouchableOpacity 
                style={styles.devModeButton}
                onPress={() => setDevModePacksVisible(!devModePacksVisible)}
              >
                <Text style={styles.devModeButtonText}>
                  {devModePacksVisible ? 'Hide Dev Packs' : 'Show Dev Packs'}
                </Text>
              </TouchableOpacity>
              
              {Platform.OS === 'ios' && __DEV__ && (
                <TouchableOpacity 
                  style={[styles.devModeButton, { marginLeft: 10 }]}
                  onPress={() => setShowValueComparison(true)}
                >
                  <Text style={styles.devModeButtonText}>Test Value Card</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          
          <View style={styles.tabContainerWrapper}>
            <View style={styles.tabContainer}>
              <TouchableOpacity 
                style={[
                  styles.tabButton,
                  activeTab === 'Basic' ? styles.activeTabButton : {}
                ]}
                onPress={() => handleTabChange('Basic')}
              >
                <Text style={[
                  styles.tabText,
                  activeTab === 'Basic' ? styles.activeTabText : {}
                ]}>Basic Packs</Text>
                {activeTab === 'Basic' && <View style={styles.tabIndicator} />}
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[
                  styles.tabButton,
                  activeTab === 'Premium' ? styles.activeTabButton : {}
                ]}
                onPress={() => handleTabChange('Premium')}
              >
                <Text style={[
                  styles.tabText,
                  activeTab === 'Premium' ? styles.activeTabText : {}
                ]}>Premium Packs</Text>
                {activeTab === 'Premium' && <View style={styles.tabIndicator} />}
                
                <View style={styles.newBadge}>
                  <Text style={styles.newBadgeText}>MORE</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>

          {activeTab === 'Basic' || searchQuery.trim() !== '' ? (
            <FlatList
              ref={flatListRef}
              data={paginatedPacks}
              keyExtractor={(item) => `${activeTab}-${item.id}`}
              renderItem={renderPackItem}
              numColumns={viewMode === 'grid' ? 2 : 1}
              key={viewMode === 'grid' ? 'grid' : 'list'}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor="#00ff00"
                  colors={["#00ff00"]}
                  progressBackgroundColor={Platform.OS === 'android' ? '#222222' : undefined}
                />
              }
              initialNumToRender={Platform.OS === 'android' ? 4 : 6}
              maxToRenderPerBatch={Platform.OS === 'android' ? 2 : 4}
              windowSize={Platform.OS === 'android' ? 5 : 7}
              removeClippedSubviews={true}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.listContent}
              onEndReached={() => {
                if (paginatedPacks.length < filteredPacks.length) {
                  setCurrentPage(prev => prev + 1);
                }
              }}
              onEndReachedThreshold={0.5}
              ListHeaderComponent={renderListHeader}
              onScroll={handleScroll}
              scrollEventThrottle={16}
              ListFooterComponent={renderListFooter}
              ListEmptyComponent={() => (
                <View style={styles.noResultsContainer}>
                  <Ionicons name="search-outline" size={40} color="#FFD700" />
                  <Text style={styles.noResultsText}>No packs found</Text>
                  <Text style={styles.noResultsSubText}>Try a different search or category</Text>
                </View>
              )}
            />
          ) : (
            <ScrollView 
              style={styles.scrollContainer}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: Platform.OS === 'android' ? 40 : 20 }}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor="#00ff00"
                  colors={["#00ff00"]}
                  progressBackgroundColor={Platform.OS === 'android' ? '#222222' : undefined}
                />
              }
            >
              {renderPremiumListHeader()}
              {renderListFooter()}
            </ScrollView>
          )}
          
          <Modal
            transparent={true}
            visible={packDetailVisible}
            onRequestClose={closePackDetail}
            animationType="none"
            hardwareAccelerated={true}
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
                        <Text style={styles.packDetailTitle}>
                          {selectedDetailPack.name}
                        </Text>
                        <TouchableOpacity onPress={closePackDetail}>
                          <Ionicons name="close" size={24} color="#FFD700" />
                        </TouchableOpacity>
                      </View>
                      
                      {selectedDetailPack.isUnlocked && (
                        <View style={{
                          position: 'absolute',
                          top: 15,
                          right: 15,
                          backgroundColor: '#00C853',
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                          borderRadius: 8,
                          zIndex: 10,
                        }}>
                          <Text style={{
                            color: 'white',
                            fontSize: 12,
                            fontWeight: 'bold',
                          }}>PURCHASED</Text>
                        </View>
                      )}
                      
                      {selectedDetailPack.isComingSoon && (
                        <View style={{
                          position: 'absolute',
                          top: 15,
                          right: 15,
                          backgroundColor: '#FF9800',
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                          borderRadius: 8,
                          zIndex: 10,
                        }}>
                          <Text style={{
                            color: 'white',
                            fontSize: 12,
                            fontWeight: 'bold',
                          }}>COMING SOON</Text>
                        </View>
                      )}
                      
                      <ImageBackground 
                        source={selectedDetailPack.image}
                        style={styles.packDetailImage}
                        imageStyle={{ borderRadius: 10 }}
                      >
                        <View style={styles.packDetailOverlay} />
                        
                        {selectedDetailPack.category && (
                          <View style={styles.packDetailCategory}>
                            <Text style={styles.packDetailCategoryText}>
                              {selectedDetailPack.category}
                            </Text>
                          </View>
                        )}
                        
                        {TRIVIA_PACKS.Premium.some(p => p.id === selectedDetailPack.id) && 
                         !selectedDetailPack.isUnlocked && 
                         !selectedDetailPack.isComingSoon &&
                         !betaMode && 
                         !isDevMode && (
                          <View style={styles.packDetailPrice}>
                            <Text style={styles.packDetailPriceText}>
                              {selectedDetailPack.defaultPrice || '$3.99'}
                            </Text>
                          </View>
                        )}
                        
                        {featuredPackIds.includes(selectedDetailPack.id) && !selectedDetailPack.isComingSoon && (
                          <View style={styles.packDetailFeatured}>
                            <Ionicons name="star" size={18} color="black" />
                          </View>
                        )}
                      </ImageBackground>
                      
                      <View style={styles.packDetailInfo}>
                        <Text style={styles.packDetailDescription}>
                          {selectedDetailPack.description || 
                            `Test your knowledge with this exciting ${selectedDetailPack.category || 'trivia'} pack! Challenge your friends or play solo.`
                          }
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
                          <Ionicons name="gift" size={24} color="white" />
                        </TouchableOpacity>
                      ) : TRIVIA_PACKS.Premium.some(p => p.id === selectedDetailPack.id) && 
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
                              <ActivityIndicator size="small" color="white" />
                              <Text style={styles.purchasePackButtonText}>Purchasing...</Text>
                            </>
                          ) : (
                            <>
                              <Text style={styles.purchasePackButtonText}>Purchase</Text>
                              <Ionicons name="pricetag" size={24} color="white" />
                            </>
                          )}
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity 
                          style={[
                            styles.playPackButton,
                            selectedDetailPack.isUnlocked && {
                              borderColor: '#00C853',
                              borderWidth: 2,
                            }
                          ]}
                          onPress={() => {
                            if (backgroundMusicRef.current) {
                              backgroundMusicRef.current.playAsync().catch(() => {});
                            }
                            
                            setTimeout(() => {
                              closePackDetail();
                              handleSelectPack(selectedDetailPack);
                            }, 50);
                          }}
                        >
                          <Text style={styles.playPackButtonText}>
                            {selectedDetailPack.isUnlocked ? "Start Game" : "Play Free Pack"}
                          </Text>
                          <Ionicons name="play" size={24} color="black" />
                        </TouchableOpacity>
                      )}
                    </>
                  )}
                </View>
              </TouchableWithoutFeedback>
            </TouchableOpacity>
          </Modal>

          <PurchaseDialog />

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
    padding: 20,
    backgroundColor: 'rgba(0,0,0,0.7)', // Darker background for better contrast
    paddingTop: Platform.OS === 'android' ? 30 : 50,
    paddingBottom: Platform.OS === 'android' ? 40 : 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#fff',
    fontSize: 18,
    marginTop: 10,
    textAlign: 'center',
  },
  content: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
    position: 'relative',
    height: 50,
  },
  backButton: {
    position: 'absolute',
    left: 0,
    zIndex: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 20,
    padding: 8,
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 60,
  },
  headerTitle: {
    fontSize: Platform.OS === 'android' ? 20 : 22,
    color: '#FFD700',
    fontWeight: 'bold',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 5,
    letterSpacing: 1,
    textAlign: 'center',
  },
  betaBadgeText: {
    color: '#00C853',
    fontSize: 14,
    textAlign: 'center',
    fontWeight: 'bold',
    textShadowColor: 'black',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  gameModeSubtitle: {
    color: '#FFD700',
    fontSize: 12,
    textAlign: 'center',
    fontWeight: '600',
    opacity: 0.8,
    marginTop: 2,
    textShadowColor: 'black',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  headerActions: {
    flexDirection: 'row',
    position: 'absolute',
    right: 0,
    zIndex: 10,
    alignItems: 'center',
  },
  // NEW: Subscribed label styles
  subscribedLabel: {
    backgroundColor: 'rgba(0, 200, 83, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#00C853',
    minWidth: 85,
    maxHeight: 28,
    justifyContent: 'center',
  },
  subscribedLabelText: {
    color: '#00C853',
    fontWeight: 'bold',
    fontSize: 11,
  },
  headerIconButton: {
    padding: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FFD700',
    marginLeft: 10,
  },
  headerIconButtonActive: {
    backgroundColor: 'rgba(0, 180, 0, 0.6)',
  },
  tabContainerWrapper: {
    marginBottom: 15,
    marginTop: 5,
  },
  tabContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 20,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    marginHorizontal: 20,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Platform.OS === 'android' ? 8 : 10,
    position: 'relative',
    borderRadius: 17,
  },
  activeTabButton: {
    backgroundColor: 'rgba(0, 255, 0, 0.2)',
  },
  tabText: {
    fontSize: Platform.OS === 'android' ? 16 : 18,
    color: 'white',
    fontWeight: 'bold',
    textShadowColor: 'black',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  activeTabText: {
    color: '#00ff00',
    textShadowColor: 'rgba(0, 0, 0, 0.7)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 5,
  },
  tabIndicator: {
    position: 'absolute',
    bottom: -3,
    width: '50%',
    height: 3,
    backgroundColor: '#00ff00',
    borderRadius: 1.5,
  },
  newBadge: {
    position: 'absolute',
    top: -8,
    right: 8,
    backgroundColor: '#FF4500',
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  newBadgeText: {
    color: 'white',
    fontSize: 9,
    fontWeight: 'bold',
  },
  scrollContainer: {
    flex: 1,
  },
  
  // NEW: Premium controls and organization styles
  premiumControls: {
    marginBottom: 15,
    paddingBottom: Platform.OS === 'android' ? 20 : 10,
  },
  searchContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 25,
    paddingHorizontal: 15,
    paddingVertical: 12,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  searchInput: {
    color: 'white',
    fontSize: 16,
  },
  categoryScrollContent: {
    paddingVertical: 5,
    paddingHorizontal: 5,
  },
  categoryChip: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  categoryChipActive: {
    backgroundColor: 'rgba(0, 180, 0, 0.7)',
    borderColor: 'white',
  },
  categoryChipText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 14,
    textShadowColor: 'black',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  categoryChipTextActive: {
    color: 'white',
  },
  
  sortContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 10,
    paddingHorizontal: 5,
  },
  sortLabel: {
    color: 'white',
    fontSize: 14,
    marginRight: 10,
    fontWeight: 'bold',
    textShadowColor: 'black',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  sortButtonsContainer: {
    flexDirection: 'row',
    paddingRight: 10,
  },
  sortButton: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  sortButtonActive: {
    backgroundColor: 'rgba(0, 186, 0, 0.8)',
    borderColor: 'white',
  },
  sortButtonText: {
    color: 'white',
    fontSize: 13,
    fontWeight: 'bold',
    textShadowColor: 'black',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  sortButtonTextActive: {
    color: 'white',
  },
  
  featuredSection: {
    marginBottom: 15,
    overflow: 'hidden',
  },
  featuredHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 5,
    paddingVertical: 8,
  },
  featuredTitle: {
    color: '#FFD700',
    fontSize: 18,
    fontWeight: 'bold',
    textShadowColor: 'black',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 5,
  },
  featuredScrollContent: {
    paddingLeft: 5,
    paddingRight: 5,
    paddingBottom: 10,
  },
  
  compactFeaturedPack: {
    width: '45%',
    height: 95,
    marginRight: 11,
    marginBottom: 5,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255, 215, 0, 0.6)',
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.4,
        shadowRadius: 3,
      },
      android: {
        elevation: 4,
      }
    }),
  },
  compactFeaturedPackHighlighted: {
    borderColor: '#FFD700',
    borderWidth: 3,
  },
  compactFeaturedPackImage: {
    width: '100%',
    height: '100%',
    justifyContent: 'flex-end',
  },
  compactFeaturedPackOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  compactFeaturedStar: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(255, 215, 0, 0.9)',
    borderRadius: 12,
    padding: 3,
  },
  compactComingSoonBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255, 152, 0, 0.9)',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  compactComingSoonText: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
  compactFeaturedTextContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 2,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  compactFeaturedPackName: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 1,
    textShadowColor: 'black',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  compactFeaturedPackQuestions: {
    color: '#00ff00',
    fontSize: 12,
    fontWeight: 'bold',
  },
  compactFeaturedPackPurchased: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,200,83,0.9)',
    borderRadius: 10,
    width: 20, 
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 3,
  },

  // NEW: Category section styles
  categorySection: {
    marginBottom: 20,
  },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    padding: 15,
    borderRadius: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  // NEW: Special styling for Coming Soon category
  comingSoonCategoryHeader: {
    backgroundColor: 'rgba(255, 152, 0, 0.2)',
    borderColor: '#FF9800',
  },
  comingSoonCategoryName: {
    color: '#FF9800',
  },
  comingSoonCategoryCount: {
    backgroundColor: '#FF9800',
  },
  comingSoonCategoryCountText: {
    color: 'white',
  },
  comingSoonExpandIcon: {
    color: '#FF9800',
  },
  categoryHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  categoryIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  categoryName: {
    color: '#FFD700',
    fontSize: 18,
    fontWeight: 'bold',
  },
  categoryCount: {
    backgroundColor: '#FFD700',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginLeft: 8,
  },
  categoryCountText: {
    color: 'black',
    fontSize: 12,
    fontWeight: 'bold',
  },
  expandIcon: {
    color: '#FFD700',
    fontSize: 18,
  },
  categoryContent: {
    paddingLeft: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },

  // NEW: Compact pack card styles
  compactPackCard: {
    width: (Dimensions.get('window').width - 70) / 2,
    marginBottom: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    overflow: 'hidden',
  },
  compactPackCardPurchased: {
    borderColor: '#00C853',
    borderWidth: 2,
  },
  compactPackCardComingSoon: {
    borderColor: '#FF9800',
    borderWidth: 2,
  },
  compactPackImage: {
    width: '100%',
    height: 80,
    position: 'relative',
  },
  compactPackOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  compactPackPurchasing: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
  },
  compactPackPurchasedBadge: {
    position: 'absolute',
    top: 5,
    right: 5,
    backgroundColor: '#00C853',
    borderRadius: 8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 3,
  },
  compactPackComingSoonBadge: {
    position: 'absolute',
    top: 5,
    right: 5,
    backgroundColor: '#FF9800',
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 2,
    zIndex: 3,
  },
  compactPackComingSoonText: {
    color: 'white',
    fontSize: 8,
    fontWeight: 'bold',
  },
  compactPackPriceTag: {
    position: 'absolute',
    top: 5,
    right: 5,
    backgroundColor: '#FFD700',
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 2,
    zIndex: 2,
  },
  compactPackPriceText: {
    color: 'black',
    fontSize: 10,
    fontWeight: 'bold',
  },
  compactPackInfo: {
    padding: 8,
  },
  compactPackName: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  compactPackQuestions: {
    color: '#00ff00',
    fontSize: 10,
    fontWeight: 'bold',
  },

  // Load more section
  loadMoreContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
  },
  loadMoreText: {
    color: '#00ff00',
    marginLeft: 10,
    fontSize: 16,
    textShadowColor: 'black',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  
  // Empty results state
  noResultsContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    marginTop: 40,
  },
  noResultsText: {
    color: '#FFD700',
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 10,
    textShadowColor: 'black',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  noResultsSubText: {
    color: 'white',
    fontSize: 16,
    marginTop: 5,
    textAlign: 'center',
    textShadowColor: 'black',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  
  // End of list
  endOfListContainer: {
    padding: 20,
    alignItems: 'center',
  },
  endOfListText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 14,
    fontStyle: 'italic',
    textShadowColor: 'black',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  
  // Purchased pack styles for grid view
  purchasedPackItem: {
    borderColor: '#00C853',
    borderWidth: 2,
    shadowColor: '#00C853',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 5,
    elevation: 6,
  },

  // Purchased pack styles for list view
  purchasedPackItemList: {
    borderLeftColor: '#00C853',
    borderLeftWidth: 3,
  },

  // Coming soon pack styles
  comingSoonPackItem: {
    borderColor: '#FF9800',
    borderWidth: 2,
    shadowColor: '#FF9800',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 5,
    elevation: 6,
  },

  comingSoonPackItemList: {
    borderLeftColor: '#FF9800',
    borderLeftWidth: 3,
  },

  // Checkmark badge for grid view purchased packs
  purchasedCheckmark: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,200,83,0.9)',
    borderRadius: 12,
    width: 24, 
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 3,
  },

  // "OWNED" badge for list view purchased packs
  purchasedIndicatorList: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: '#00C853',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
    zIndex: 2,
  },
  purchasedIndicatorText: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },

  // Coming soon indicators
  comingSoonIndicatorList: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: '#FF9800',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
    zIndex: 2,
  },
  comingSoonIndicatorText: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },

  // Purchasing overlay styles
  purchasingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
  },
  purchasingText: {
    color: '#FFD700',
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: 10,
    textAlign: 'center',
  },
  thumbnailPurchasingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
    borderRadius: 8,
  },
  bundlePurchasingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
    borderRadius: 15,
  },
  bundlePurchasingText: {
    color: '#FFD700',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 15,
    textAlign: 'center',
  },

  // Toast and status styles
  toastContainer: {
    position: 'absolute',
    top: 100,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FFD700',
    zIndex: 10000,
  },
  toastText: {
    color: '#FFD700',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  
  // Grid view styles
  listContent: {
    paddingBottom: Platform.OS === 'android' ? 40 : 20,
  },
  packItem: {
    flex: 0.5,
    margin: 8,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    height: 160,
    ...Platform.select({
      ios: {
        shadowColor: '#fff',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.9,
        shadowRadius: 10,
      },
      android: {
        elevation: 8,
      }
    }),
  },
  disabledPack: {
    opacity: 0.6,
  },
  errorPack: {
    borderColor: '#ff4500',
    borderWidth: 3,
  },
  featuredPackItem: {
    borderColor: '#FFD700',
    borderWidth: 3,
  },
  imageBackground: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  textGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 70,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  packTextContainer: {
    position: 'absolute',
    bottom: 15,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    minHeight: 55,
    flex: 1,
  },
  packText: {
    color: 'white',
    fontSize: Platform.OS === 'android' ? 15 : 17,
    fontWeight: 'bold',
    textAlign: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    width: '100%',
    textShadowColor: 'black',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
    flexWrap: 'wrap',
    maxHeight: 55,
    includeFontPadding: false,
  },
  packStatsContainer: {
    position: 'absolute',
    bottom: 5,
    alignSelf: 'center',
  },
  questionCountText: {
    color: '#00ff00',
    fontSize: 14,
    fontWeight: 'bold',
    paddingHorizontal: 8,
    paddingVertical: 3,
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  comingSoonBadge: {
    position: 'absolute',
    bottom: 5,
    alignSelf: 'center',
    backgroundColor: 'rgba(255, 69, 0, 0.8)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'white',
  },
  comingSoonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  errorIndicator: {
    position: 'absolute',
    top: 5,
    right: 5,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    padding: 5,
    borderRadius: 15,
  },
  categoryBadge: {
    position: 'absolute',
    top: 5,
    left: 5,
    backgroundColor: 'rgba(0, 0, 155, 0.8)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'white',
  },
  categoryBadgeText: {
    color: 'white',
    fontSize: 11,
    fontWeight: 'bold',
    textShadowColor: 'black',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  featuredStarIndicator: {
    position: 'absolute',
    top: 5,
    left: 5,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 12,
    padding: 3,
    borderWidth: 1,
    borderColor: '#FFD700',
    zIndex: 2,
  },
  priceTagContainer: {
    position: 'absolute',
    top: 5,
    right: 5,
    backgroundColor: '#FFD700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'white',
    zIndex: 1,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3,
      },
      android: {
        elevation: 3,
      }
    }),
  },
  priceTagText: {
    color: '#000',
    fontWeight: 'bold',
    fontSize: 14,
  },
  priceTagSubtext: {
    color: '#000',
    fontSize: 9,
    opacity: 0.7,
    textAlign: 'center',
  },
  lockOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 3,
  },
  
  // List view styles
  packItemList: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 12,
    margin: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.6)',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#fff',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 5,
      },
      android: {
        elevation: 4,
      }
    }),
  },
  errorPackList: {
    borderColor: '#ff4500',
    borderWidth: 2,
  },
  featuredPackItemList: {
    borderColor: '#FFD700',
    borderWidth: 2,
  },
  listThumbnail: {
    width: 70,
    height: 70,
    borderRadius: 8,
    marginRight: 12,
  },
  thumbnailOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 8,
  },
  thumbnailLockOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 3,
    borderRadius: 8,
  },
  featuredIndicatorList: {
    position: 'absolute',
    top: 5,
    left: 5,
    backgroundColor: 'rgba(255, 215, 0, 0.9)',
    borderRadius: 12,
    padding: 3,
  },
  packInfoList: {
    flex: 1,
    justifyContent: 'center',
  },
  packNameList: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
    textShadowColor: 'black',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  packMetaList: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  categoryBadgeList: {
    backgroundColor: 'rgba(0, 0, 155, 0.8)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'white',
  },
  categoryBadgeTextList: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
  questionCountTextList: {
    color: '#00ff00',
    fontSize: 12,
    fontWeight: 'bold',
  },
  listIndicators: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  priceTagList: {
    backgroundColor: '#FFD700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: 'white',
  },
  priceTagTextList: {
    color: '#000',
    fontWeight: 'bold',
    fontSize: 14,
  },
  priceTagSubtextList: {
    color: '#000',
    fontSize: 8,
    opacity: 0.7,
    textAlign: 'center',
  },
  newIndicatorList: {
    backgroundColor: '#ff4500',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'white',
  },
  newIndicatorTextList: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
  
  // Dev mode specific styles
  devModeContainer: {
    backgroundColor: 'rgba(255, 153, 0, 0.2)',
    padding: 10,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#FF9800',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  devModeContainerText: {
    color: '#FF9800',
    fontWeight: 'bold',
    flex: 1,
  },
  devModeButton: {
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 5,
  },
  devModeButtonText: {
    color: '#FFFFFF'
  },

  // Pack detail modal styles
  modalBackground: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  packDetailContainer: {
    backgroundColor: 'rgba(26, 35, 126, 0.95)',
    width: '85%',
    maxWidth: 400,
    borderRadius: 15,
    padding: 20,
    borderWidth: 2,
    borderColor: '#FFD700',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.5,
        shadowRadius: 8,
      },
      android: {
        elevation: 12,
      }
    }),
  },
  packDetailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  packDetailTitle: {
    color: '#FFD700',
    fontSize: 22,
    fontWeight: 'bold',
    flex: 1,
    paddingRight: 10,
    textShadowColor: 'black',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  packDetailImage: {
    height: 150,
    width: '100%',
    marginBottom: 15,
    borderRadius: 10,
    overflow: 'hidden',
  },
  packDetailOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  packDetailCategory: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(0, 0, 155, 0.8)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'white',
  },
  packDetailCategoryText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  packDetailPrice: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: '#FFD700',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'white',
  },
  packDetailPriceText: {
    color: '#1A237E',
    fontSize: 16,
    fontWeight: 'bold',
  },
  packDetailFeatured: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(255, 215, 0, 0.9)',
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'white',
    marginLeft: 120,
  },
  packDetailInfo: {
    marginBottom: 20,
  },
  packDetailDescription: {
    color: 'white',
    fontSize: 16,
    marginBottom: 15,
    lineHeight: 22,
  },
  
  playPackButton: {
    flexDirection: 'row',
    backgroundColor: '#00ff00',
    borderRadius: 30,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
      },
      android: {
        elevation: 5,
      }
    }),
  },
  playPackButtonText: {
    color: 'black',
    fontSize: 18,
    fontWeight: 'bold',
    marginRight: 10,
  },
  purchasePackButton: {
    flexDirection: 'row',
    backgroundColor: '#1A237E',
    borderRadius: 30,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFD700',
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
      },
      android: {
        elevation: 5,
      }
    }),
  },
  purchasePackButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
    marginRight: 10,
  },
  
  comingSoonButton: {
    flexDirection: 'row',
    backgroundColor: '#FF9800',
    borderRadius: 30,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'white',
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
      },
      android: {
        elevation: 5,
      }
    }),
  },
  comingSoonButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
    marginRight: 10,
  },

  // Everything Bundle styles
  everythingBundleContainer: {
    paddingHorizontal: 8,
    marginBottom: Platform.OS === 'android' ? 30 : 20,
    marginTop: 15,
  },
  
  // NEW: Large subscription button styles
  subscriptionButtonLarge: {
    width: '100%',
    height: 120,
    borderRadius: 15,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: '#8A2BE2',
    marginBottom: 15,
    ...Platform.select({
      ios: {
        shadowColor: '#8A2BE2',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.6,
        shadowRadius: 10,
      },
      android: {
        elevation: 8,
      }
    }),
  },
  subscriptionBackground: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    backgroundColor: '#8A2BE2', // Solid purple background
    borderRadius: 15,
  },
  subscriptionPurchasingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
    borderRadius: 15,
  },
  subscriptionPurchasingText: {
    color: '#FFD700',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 15,
    textAlign: 'center',
  },
  subscriptionContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
  },
  subscriptionTitleContainer: {
    flex: 1,
  },
  subscriptionTitle: {
    color: '#FFD700',
    fontSize: 24,
    fontWeight: 'bold',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 5,
  },
  subscriptionSubtitle: {
    color: 'white',
    fontSize: 14,
    marginTop: 5,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  subscriptionValueProp: {
    color: '#FFD700',
    fontSize: 11,
    marginTop: 3,
    fontStyle: 'italic',
    opacity: 0.9,
  },
  subscriptionPriceContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  subscriptionPrice: {
    color: '#FFD700',
    fontSize: 22,
    fontWeight: 'bold',
  },
  subscriptionSavings: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
    marginTop: 2,
  },
  
  everythingBundleButton: {
    width: '100%',
    height: 120,
    borderRadius: 15,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: '#FFD700',
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.6,
        shadowRadius: 10,
      },
      android: {
        elevation: 8,
      }
    }),
  },
  bundleBackground: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
  },
  bundleOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  bundleContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
  },
  bundleTitleContainer: {
    flex: 1,
  },
  bundleTitle: {
    color: '#FFD700',
    fontSize: 24,
    fontWeight: 'bold',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 5,
  },
  bundleSubtitle: {
    color: 'white',
    fontSize: 14,
    marginTop: 5,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  bundleValueProp: {
    color: '#FFD700',
    fontSize: 11,
    marginTop: 3,
    fontStyle: 'italic',
    opacity: 0.9,
  },
  bundlePriceContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  bundlePrice: {
    color: '#FFD700',
    fontSize: 22,
    fontWeight: 'bold',
  },
  bundleSavings: {
    color: '#00ff00',
    fontSize: 12,
    fontWeight: 'bold',
    marginTop: 2,
  },
  everythingBundlePurchasedBar: {
    backgroundColor: '#00C853',
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  bundlePurchasedBarText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },

  // UPDATED: Enhanced Purchase Dialog Styles
  dialogOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  purchaseDialog: {
    backgroundColor: 'white',
    borderRadius: 15,
    padding: 20,
    width: '90%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  dialogHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  dialogTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  productPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    padding: 15,
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
  },
  previewImage: {
    width: 60,
    height: 60,
    borderRadius: 10,
    marginRight: 15,
  },
  previewInfo: {
    flex: 1,
  },
  previewName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  previewPrice: {
    fontSize: 16,
    color: '#FFD700',
    fontWeight: 'bold',
  },
  
  purchaseDetails: {
    marginBottom: 20,
  },
  detailsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  benefitsList: {
    gap: 8,
  },
  benefit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  benefitText: {
    fontSize: 14,
    color: '#666',
    flex: 1,
  },
  
  dialogActions: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 15,
  },
  cancelDialogButton: {
    flex: 1,
    padding: 15,
    borderRadius: 10,
    backgroundColor: '#E0E0E0',
    alignItems: 'center',
  },
  cancelDialogText: {
    fontWeight: 'bold',
    color: '#666',
  },
  confirmButton: {
    flex: 2,
    padding: 15,
    borderRadius: 10,
    backgroundColor: '#FFD700',
    alignItems: 'center',
  },
  confirmButtonText: {
    fontWeight: 'bold',
    color: '#000',
  },
  securityNote: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },

  // NEW: Value Comparison Card Styles
  valueComparisonCard: {
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    borderRadius: 15,
    padding: 20,
    marginBottom: 20,
    borderWidth: 2,
    borderColor: '#FFD700',
    position: 'relative',
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      }
    }),
  },
  valueComparisonTitle: {
    color: '#FFD700',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 15,
    textShadowColor: 'black',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  valueOption: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    position: 'relative',
  },
  valueOptionPopular: {
    borderColor: '#FFD700',
    borderWidth: 2,
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
  },
  valueOptionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  valueOptionTitle: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  valueOptionPrice: {
    color: '#FFD700',
    fontSize: 14,
    fontWeight: 'bold',
  },
  valueOptionDesc: {
    color: '#CCCCCC',
    fontSize: 12,
    lineHeight: 16,
  },
  popularBadge: {
    position: 'absolute',
    top: -8,
    right: 10,
    backgroundColor: '#FF4500',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  popularBadgeText: {
    color: 'white',
    fontSize: 9,
    fontWeight: 'bold',
  },
  valueComparisonClose: {
    position: 'absolute',
    top: 10,
    right: 10,
    padding: 5,
  },
});
 
export default TriviaPackSelectionScreen;
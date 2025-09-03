import React, { useState, useEffect, useRef } from 'react';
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
  TouchableNativeFeedback,
  Animated,
  TextInput,
  Modal
} from 'react-native';
import Icon from 'react-native-vector-icons/FontAwesome';
import { LinearGradient } from 'expo-linear-gradient';
import revenueCatManager from './RevenueCatManager';
import triviaPacks, { TRIVIA_PACKS, isPackComingSoon } from './triviaPacks';
import PromoCodeManager from './PromoCode';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Enhanced device type detection and responsive functions
const getDeviceType = () => {
  const aspectRatio = SCREEN_HEIGHT / SCREEN_WIDTH;
  
  if (Platform.OS === 'ios') {
    if ((SCREEN_WIDTH >= 768 && SCREEN_HEIGHT >= 1024) || aspectRatio < 1.6) {
      return 'tablet';
    }
  } else {
    if (SCREEN_WIDTH >= 600 || aspectRatio < 1.6) {
      return 'tablet';
    }
  }
  return 'phone';
};

const isTablet = () => getDeviceType() === 'tablet';

const getScreenScale = () => {
  if (isTablet()) {
    return 'large';
  } else if (SCREEN_HEIGHT < 600 || SCREEN_WIDTH < 350) {
    return 'small';
  } else if (SCREEN_HEIGHT < 700) {
    return 'medium';
  }
  return 'normal';
};

const responsiveFont = (phoneSize) => {
  const scale = getScreenScale();
  switch (scale) {
    case 'large': return Math.round(phoneSize * 1.3);
    case 'small': return Math.round(phoneSize * 0.85);
    case 'medium': return Math.round(phoneSize * 0.95);
    default: return phoneSize;
  }
};

const responsiveSpacing = (phoneSize) => {
  const scale = getScreenScale();
  switch (scale) {
    case 'large': return Math.round(phoneSize * 1.4);
    case 'small': return Math.round(phoneSize * 0.8);
    case 'medium': return Math.round(phoneSize * 0.9);
    default: return phoneSize;
  }
};

const responsiveSize = (phoneSize) => {
  const scale = getScreenScale();
  switch (scale) {
    case 'large': return Math.round(phoneSize * 1.25);
    case 'small': return Math.round(phoneSize * 0.8);
    case 'medium': return Math.round(phoneSize * 0.9);
    default: return phoneSize;
  }
};

// Dare Packs Configuration
const DARE_PACKS = [
  {
    id: 'couples',
    name: 'Couples',
    image: require('../assets/DaresOnly/couples.jpg'),
    description: 'Strengthen your bond with fun and romantic dares.',
    defaultPrice: '$3.99',
    category: 'Couples',
    tags: ['couples', 'romantic', 'intimate'],
    ageRestricted: true,
    isPremium: true
  },
  {
    id: 'bar',
    name: 'Bar',
    image: require('../assets/DaresOnly/bar.jpg'),
    description: 'Night out? Spice it up with these bar-themed dares. 18+ only.',
    defaultPrice: '$3.99',
    category: 'Nightlife',
    tags: ['bar', 'nightlife', 'drinks'],
    ageRestricted: true,
    isPremium: true
  },
  {
    id: 'houseparty',
    name: 'House Party',
    image: require('../assets/DaresOnly/houseparty.jpg'),
    description: 'Wanting to make the house party even more crazy? This pack is for you!',
    defaultPrice: '$3.99',
    category: 'Party',
    tags: ['party', 'fun', 'group'],
    ageRestricted: true,
    isPremium: true
  },
  {
    id: 'spicy',
    name: 'Spicy',
    image: require('../assets/DaresOnly/spicy.jpg'),
    description: 'Turn up the heat with these daring challenges. 18+ only.',
    defaultPrice: '$3.99',
    category: 'Adult',
    tags: ['spicy', 'adult', 'bold'],
    ageRestricted: true,
    isPremium: true
  }
];

const StoreScreen = ({ navigation, isModal = false, onRestorePurchases }) => {
  const [currentTab, setCurrentTab] = useState('trivia');
  const [loadingPurchases, setLoadingPurchases] = useState({});
  const [purchasedPacks, setPurchasedPacks] = useState([]);
  const [purchasedDares, setPurchasedDares] = useState([]);
  const [everythingBundlePurchased, setEverythingBundlePurchased] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedPack, setExpandedPack] = useState(null);
  
  // Processing purchase state - Android only
  const [isProcessingPurchase, setIsProcessingPurchase] = useState(false);
  
  // Coming Soon Modal state
  const [showComingSoonModal, setShowComingSoonModal] = useState(false);
  const [comingSoonPack, setComingSoonPack] = useState(null);
  
  // Coming Soon Section state
  const [showComingSoonSection, setShowComingSoonSection] = useState(false);
  
  // Subscription state
  const [subscriptionStatus, setSubscriptionStatus] = useState({
    isActive: false,
    hasSubscription: false,
    expiryDate: null,
    daysRemaining: 0
  });
  const [isLoadingSubscription, setIsLoadingSubscription] = useState(false);
  const [showSubscriptionDetails, setShowSubscriptionDetails] = useState(false);
  
  // Promo code state
  const [promoCode, setPromoCode] = useState('');
  const [isRedeemingPromo, setIsRedeemingPromo] = useState(false);
  const [showPromoSection, setShowPromoSection] = useState(false);
  
  // Secret admin panel state
  const [secretTapCount, setSecretTapCount] = useState(0);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [adminPromoData, setAdminPromoData] = useState(null);

  // Animation refs
  const slideAnim = useRef(new Animated.Value(0)).current;
  const sparkleAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadPurchaseStates();
    startAnimations();
  }, []);

  const startAnimations = () => {
    // Sparkle animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(sparkleAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(sparkleAnim, {
          toValue: 0,
          duration: 2000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Slide in animation
    Animated.timing(slideAnim, {
      toValue: 1,
      duration: 800,
      useNativeDriver: true,
    }).start();
  };

  const loadPurchaseStates = async () => {
    try {
      setIsLoading(true);
      
      if (!revenueCatManager.isInitialized) {
        await revenueCatManager.initialize();
      }

      const purchasedTriviaPacks = await revenueCatManager.getPurchasedPacks();
      setPurchasedPacks(purchasedTriviaPacks);

      const purchasedDaresPacks = await revenueCatManager.getPurchasedDaresPacks();
      setPurchasedDares(purchasedDaresPacks);

      const bundlePurchased = await revenueCatManager.isPurchased(revenueCatManager.PRODUCT_IDS.EVERYTHING_BUNDLE);
      setEverythingBundlePurchased(bundlePurchased);

      const subStatus = await revenueCatManager.getSubscriptionStatus();
      setSubscriptionStatus(subStatus);

    } catch (error) {
      console.error('Error loading purchase states:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePurchase = async (packId, packType = 'trivia') => {
    try {
      setLoadingPurchases(prev => ({ ...prev, [packId]: true }));
      
      // Only show processing overlay on Android
      if (Platform.OS === 'android') {
        setIsProcessingPurchase(true);
      }

      let productId;
      if (packType === 'trivia') {
        productId = revenueCatManager.PACK_TO_PRODUCT_MAP[packId];
      } else if (packType === 'dares') {
        productId = revenueCatManager.DARES_TO_PRODUCT_MAP[packId];
      } else if (packType === 'bundle') {
        productId = revenueCatManager.PRODUCT_IDS.EVERYTHING_BUNDLE;
      }

      if (!productId) {
        Alert.alert('Error', 'Product not found');
        if (Platform.OS === 'android') {
          setIsProcessingPurchase(false);
        }
        setLoadingPurchases(prev => ({ ...prev, [packId]: false }));
        return;
      }

      const success = await revenueCatManager.purchaseProductWithCallback(
        productId,
        async (result) => {
          setLoadingPurchases(prev => ({ ...prev, [packId]: false }));
          
          if (result.success) {
            if (Platform.OS === 'android') {
              // Add delay for Android to ensure purchase processing completes
              setTimeout(async () => {
                await loadPurchaseStates();
                setIsProcessingPurchase(false);
              }, 800);
            } else {
              // Immediate reload for iOS
              await loadPurchaseStates();
            }
          } else {
            if (Platform.OS === 'android') {
              setIsProcessingPurchase(false);
            }
          }
        }
      );

      if (!success) {
        setLoadingPurchases(prev => ({ ...prev, [packId]: false }));
        if (Platform.OS === 'android') {
          setIsProcessingPurchase(false);
        }
      }

    } catch (error) {
      console.error('Purchase error:', error);
      setLoadingPurchases(prev => ({ ...prev, [packId]: false }));
      if (Platform.OS === 'android') {
        setIsProcessingPurchase(false);
      }
      Alert.alert('Purchase Error', 'Something went wrong. Please try again.');
    }
  };

  // Handle coming soon pack tap
  const handleComingSoonTap = (pack) => {
    setComingSoonPack(pack);
    setShowComingSoonModal(true);
  };

  const handleSubscriptionPurchase = async () => {
    try {
      setIsLoadingSubscription(true);
      
      // Only show processing overlay on Android
      if (Platform.OS === 'android') {
        setIsProcessingPurchase(true);
      }

      const success = await revenueCatManager.purchaseProductWithCallback(
        revenueCatManager.PRODUCT_IDS.SUBSCRIPTION_MONTHLY,
        async (result) => {
          setIsLoadingSubscription(false);
          
          if (result.success) {
            if (Platform.OS === 'android') {
              setTimeout(async () => {
                await loadPurchaseStates();
                setIsProcessingPurchase(false);
              }, 800);
            } else {
              await loadPurchaseStates();
            }
          } else {
            if (Platform.OS === 'android') {
              setIsProcessingPurchase(false);
            }
          }
        }
      );

      if (!success) {
        setIsLoadingSubscription(false);
        if (Platform.OS === 'android') {
          setIsProcessingPurchase(false);
        }
      }

    } catch (error) {
      console.error('Subscription purchase error:', error);
      setIsLoadingSubscription(false);
      if (Platform.OS === 'android') {
        setIsProcessingPurchase(false);
      }
      Alert.alert('Subscription Error', 'Something went wrong. Please try again.');
    }
  };

  const handleRedeemPromoCode = async () => {
    if (!promoCode.trim()) {
      Alert.alert('Error', 'Please enter a promo code');
      return;
    }

    setIsRedeemingPromo(true);

    try {
      const result = await PromoCodeManager.redeemPromoCode(promoCode);
      
      if (result.success) {
        const packTypeText = result.packType === 'trivia' ? 'Trivia Pack' : 
                           result.packType === 'dares' ? 'Dares Pack' : 
                           result.packType === 'bundle' ? 'Bundle' : 'Pack';
        
        Alert.alert(
          'Success!', 
          `${result.packName} has been unlocked!\n\n🎉 ${packTypeText} is now available to play.\n\n⚠️ Note: This unlock is tied to your device.`,
          [
            {
              text: 'OK',
              onPress: () => {
                setPromoCode('');
                setShowPromoSection(false);
                loadPurchaseStates();
              }
            }
          ]
        );
      } else {
        Alert.alert('Error', result.error);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to redeem promo code. Please try again.');
      console.error('Promo code redemption error:', error);
    } finally {
      setIsRedeemingPromo(false);
    }
  };

  // Secret admin panel functions
  const handleSecretTap = () => {
    const newCount = secretTapCount + 1;
    setSecretTapCount(newCount);
    
    if (newCount >= 7) {
      setShowAdminPanel(true);
      setSecretTapCount(0);
      loadAdminData();
    } else {
      // Reset counter after 3 seconds if not completed
      setTimeout(() => {
        setSecretTapCount(0);
      }, 3000);
    }
  };

  const loadAdminData = async () => {
    try {
      const [promoStatus, allCodes] = await Promise.all([
        PromoCodeManager.getPromoUnlockStatus(),
        Promise.resolve(PromoCodeManager.getAvailablePromoCodes())
      ]);
      
      setAdminPromoData({
        status: promoStatus,
        allCodes: allCodes
      });
    } catch (error) {
      console.error('Error loading admin data:', error);
    }
  };

  // Sort packs to move purchased ones to bottom, filter out coming soon
  const sortPacks = (packs, packType) => {
    const purchasedList = packType === 'trivia' ? purchasedPacks : purchasedDares;
    
    // Filter out coming soon packs from main list (only for trivia packs)
    const availablePacks = packs.filter(pack => {
      if (packType === 'trivia') {
        const isComingSoon = pack.enabled === false && !purchasedList.includes(pack.id);
        return !isComingSoon; // Exclude coming soon packs
      }
      return true; // Include all dare packs
    });
    
    return [...availablePacks].sort((a, b) => {
      const aIsPurchased = purchasedList.includes(a.id);
      const bIsPurchased = purchasedList.includes(b.id);
      
      if (aIsPurchased && !bIsPurchased) return 1;
      if (!aIsPurchased && bIsPurchased) return -1;
      return 0;
    });
  };

  // Get coming soon packs
  const getComingSoonPacks = () => {
    if (currentTab !== 'trivia') return [];
    
    return TRIVIA_PACKS.Premium.filter(pack => {
      const isPurchased = purchasedPacks.includes(pack.id);
      return pack.enabled === false && !isPurchased;
    });
  };

  // Android Processing Overlay
  const renderProcessingOverlay = () => {
    if (Platform.OS !== 'android' || !isProcessingPurchase) return null;

    return (
      <View style={styles.processingOverlay}>
        <LinearGradient
          colors={['#1A237E', '#3949AB', '#1A237E']}
          style={styles.processingGradient}
        >
          <Animated.View style={{
            transform: [{
              rotate: sparkleAnim.interpolate({
                inputRange: [0, 1],
                outputRange: ['0deg', '360deg']
              })
            }]
          }}>
            <Text style={styles.processingIcon}>💎</Text>
          </Animated.View>
          <ActivityIndicator size="large" color="#FFD700" style={{ marginVertical: responsiveSpacing(15) }} />
          <Text style={styles.processingText}>Processing Purchase...</Text>
          <Text style={styles.processingSubtext}>Please wait while we unlock your content</Text>
          <View style={styles.processingDots}>
            <Text style={styles.processingDotsText}>• • •</Text>
          </View>
        </LinearGradient>
      </View>
    );
  };

  // Render Coming Soon Modal
  const renderComingSoonModal = () => {
    if (!showComingSoonModal || !comingSoonPack) return null;

    return (
      <Modal
        visible={showComingSoonModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowComingSoonModal(false)}
      >
        <View style={styles.comingSoonModalOverlay}>
          <TouchableOpacity 
            style={styles.comingSoonModalBackdrop}
            activeOpacity={1}
            onPress={() => setShowComingSoonModal(false)}
          />
          
          <View style={styles.comingSoonModalContainer}>
            <LinearGradient
              colors={['#1A237E', '#3949AB', '#1A237E']}
              style={styles.comingSoonModalGradient}
            >
              {/* Close Button */}
              <TouchableOpacity 
                style={styles.comingSoonModalClose}
                onPress={() => setShowComingSoonModal(false)}
              >
                <Icon name="times" size={responsiveSize(20)} color="#FFD700" />
              </TouchableOpacity>

              {/* Pack Image */}
              <View style={styles.comingSoonModalImageContainer}>
                <Image source={comingSoonPack.image} style={styles.comingSoonModalImage} />
                <View style={styles.comingSoonModalBadge}>
                  <Text style={styles.comingSoonModalBadgeText}>COMING SOON</Text>
                </View>
              </View>

              {/* Pack Info */}
              <View style={styles.comingSoonModalContent}>
                <Text style={styles.comingSoonModalTitle}>{comingSoonPack.name}</Text>
                <Text style={styles.comingSoonModalDescription}>{comingSoonPack.description}</Text>

                {/* Release Info */}
                <View style={styles.comingSoonModalReleaseInfo}>
                  <View style={styles.comingSoonModalInfoRow}>
                    <Icon name="calendar" size={responsiveSize(16)} color="#FFD700" />
                    <Text style={styles.comingSoonModalInfoText}>Coming Soon!</Text>
                  </View>
                  
                  <View style={styles.comingSoonModalInfoRow}>
                    <Icon name="star" size={responsiveSize(16)} color="#FFD700" />
                    <Text style={styles.comingSoonModalInfoText}>
                      With a Subscription or the Everything Bundle, this pack will instantly be unlocked at time of release!
                    </Text>
                  </View>
                </View>

                {/* Action Buttons */}
                <View style={styles.comingSoonModalActions}>
                  {!subscriptionStatus.isActive && !everythingBundlePurchased && (
                    <>
                      <TouchableOpacity 
                        style={styles.comingSoonModalSubscribeButton}
                        onPress={() => {
                          setShowComingSoonModal(false);
                          handleSubscriptionPurchase();
                        }}
                      >
                        <Icon name="credit-card" size={responsiveSize(14)} color="#FFFFFF" />
                        <Text style={styles.comingSoonModalSubscribeText}>Get Subscription</Text>
                      </TouchableOpacity>

                      <TouchableOpacity 
                        style={styles.comingSoonModalBundleButton}
                        onPress={() => {
                          setShowComingSoonModal(false);
                          handlePurchase('everything', 'bundle');
                        }}
                      >
                        <Icon name="gift" size={responsiveSize(14)} color="#FFFFFF" />
                        <Text style={styles.comingSoonModalBundleText}>Get Bundle</Text>
                      </TouchableOpacity>
                    </>
                  )}
                  
                  {(subscriptionStatus.isActive || everythingBundlePurchased) && (
                    <View style={styles.comingSoonModalAlreadyHaveAccess}>
                      <Icon name="check-circle" size={responsiveSize(20)} color="#4CAF50" />
                      <Text style={styles.comingSoonModalAlreadyHaveText}>
                        You're all set! This pack will be automatically unlocked when released.
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </LinearGradient>
          </View>
        </View>
      </Modal>
    );
  };

  // Render subscription card (simplified & expandable) with action button
  const renderSubscriptionCard = () => {
    // Don't show subscription if they already have everything bundle
    if (everythingBundlePurchased) {
      return null;
    }

    return (
      <View style={styles.subscriptionSection}>
        <TouchableOpacity 
          style={styles.subscriptionToggle}
          onPress={() => setShowSubscriptionDetails(!showSubscriptionDetails)}
          activeOpacity={0.7}
        >
          <View style={styles.subscriptionToggleContent}>
            <View style={styles.subscriptionHeaderInfo}>
              <Text style={styles.subscriptionToggleIcon}>
                {subscriptionStatus.isActive ? '✅' : '📋'}
              </Text>
              <View style={styles.subscriptionTitleContainer}>
                <Text style={styles.subscriptionToggleTitle}>
                  {subscriptionStatus.isActive ? 'Active Subscription' : 'Monthly Subscription'}
                </Text>
                <Text style={styles.subscriptionTogglePrice}>$4.99/month</Text>
              </View>
            </View>
            {subscriptionStatus.isActive && (
              <View style={styles.subscriptionQuickStatus}>
                <Text style={styles.subscriptionQuickStatusText}>
                  {subscriptionStatus.daysRemaining} days left
                </Text>
              </View>
            )}
          </View>

          {/* Action Container with Subscribe Button */}
          <View style={styles.subscriptionActionContainer}>
            {subscriptionStatus.isActive ? (
              <View style={styles.subscriptionOwnedButton}>
                <Icon name="check" size={responsiveSize(14)} color="#8A2BE2" />
              </View>
            ) : (
              <TouchableOpacity
                style={styles.subscriptionPurchaseButtonCompact}
                onPress={(e) => {
                  e.stopPropagation(); // Prevent expanding the dropdown
                  handleSubscriptionPurchase();
                }}
                disabled={isLoadingSubscription}
              >
                {isLoadingSubscription ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Icon name="credit-card" size={responsiveSize(14)} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            )}
            
            <Text style={[styles.subscriptionExpandIcon, showSubscriptionDetails && styles.subscriptionExpandIconRotated]}>
              ▼
            </Text>
          </View>
        </TouchableOpacity>

        {showSubscriptionDetails && (
          <View style={styles.subscriptionContent}>
            {subscriptionStatus.isActive ? (
              // Active subscription details
              <View style={styles.subscriptionActiveContent}>
                <Text style={styles.subscriptionActiveTitle}>🎉 You're All Set!</Text>
                <Text style={styles.subscriptionActiveDescription}>
                  You have full access to all trivia packs, dare packs, and future content.
                </Text>
                <View style={styles.subscriptionActiveStats}>
                  <Text style={styles.subscriptionActiveStat}>
                    📅 Expires: {new Date(subscriptionStatus.expiryDate).toLocaleDateString()}
                  </Text>
                  <Text style={styles.subscriptionActiveStat}>
                    🔄 Auto-renewing monthly
                  </Text>
                </View>
              </View>
            ) : (
              // Subscribe content
              <View style={styles.subscriptionInactiveContent}>
                <Text style={styles.subscriptionInactiveTitle}>Get Everything with a Subscription!</Text>
                <Text style={styles.subscriptionInactiveDescription}>
                  Unlock all current content plus everything we release in the future.
                </Text>
                
                <View style={styles.subscriptionBenefits}>
                  <Text style={styles.subscriptionBenefit}>• All current trivia & dare packs</Text>
                  <Text style={styles.subscriptionBenefit}>• Early access to new content</Text>
                  <Text style={styles.subscriptionBenefit}>• Cancel anytime</Text>
                  <Text style={styles.subscriptionBenefit}>• Same content as $49.99 bundle</Text>
                </View>
                
                <TouchableOpacity
                  style={styles.subscriptionPurchaseButton}
                  onPress={handleSubscriptionPurchase}
                  disabled={isLoadingSubscription}
                >
                  {isLoadingSubscription ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Icon name="credit-card" size={responsiveSize(16)} color="#FFFFFF" />
                      <Text style={styles.subscriptionPurchaseText}>Subscribe Now</Text>
                    </>
                  )}
                </TouchableOpacity>
                
                <Text style={styles.subscriptionFooterNote}>
                  💡 Or get the Everything Bundle below for permanent access
                </Text>
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  const renderCompactPackItem = (pack, packType = 'trivia') => {
    const isPurchased = packType === 'trivia' 
      ? purchasedPacks.includes(pack.id)
      : purchasedDares.includes(pack.id);
    
    const isLoading = loadingPurchases[pack.id];
    
    // Check if pack is coming soon (only for trivia packs)
    const isComingSoon = packType === 'trivia' && pack.enabled === false && !isPurchased;

    return (
      <TouchableOpacity 
        key={pack.id} 
        style={[
          styles.compactPackItem, 
          isPurchased && styles.compactPackItemPurchased,
          isComingSoon && styles.compactPackItemComingSoon
        ]}
        onPress={() => {
          if (isComingSoon) {
            handleComingSoonTap(pack);
          } else {
            setExpandedPack(expandedPack === pack.id ? null : pack.id);
          }
        }}
        activeOpacity={0.8}
      >
        <View style={styles.compactPackContent}>
          <View style={styles.compactImageContainer}>
            <Image source={pack.image} style={styles.compactPackImage} />
            
            {pack.ageRestricted && (
              <View style={styles.compactAgeBadge}>
                <Text style={styles.compactAgeText}>18+</Text>
              </View>
            )}
            
            {isPurchased && (
              <View style={styles.compactOwnedBadge}>
                <Icon name="check" size={responsiveSize(12)} color="#4CAF50" />
              </View>
            )}

            {pack.isNew && !isComingSoon && (
              <View style={styles.compactNewBadge}>
                <Text style={styles.compactNewText}>NEW</Text>
              </View>
            )}

            {/* Coming Soon Badge */}
            {isComingSoon && (
              <View style={styles.compactComingSoonBadge}>
                <Text style={styles.compactComingSoonText}>SOON</Text>
              </View>
            )}
          </View>

          <View style={styles.compactPackInfo}>
            <Text style={styles.compactPackName} numberOfLines={1}>{pack.name}</Text>
            <Text style={[
              styles.compactPackPrice,
              isComingSoon && styles.compactPackPriceComingSoon
            ]}>
              {isComingSoon ? 'Coming Soon' : pack.defaultPrice}
            </Text>
          </View>

          <View style={styles.compactActionContainer}>
            {isPurchased ? (
              <View style={styles.compactOwnedButton}>
                <Icon name="check" size={responsiveSize(14)} color="#4CAF50" />
              </View>
            ) : isComingSoon ? (
              // Coming Soon Button
              <TouchableOpacity
                style={styles.compactComingSoonButton}
                onPress={(e) => {
                  e.stopPropagation();
                  handleComingSoonTap(pack);
                }}
              >
                <Icon name="clock-o" size={responsiveSize(14)} color="#FFD700" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.compactPurchaseButton}
                onPress={(e) => {
                  e.stopPropagation();
                  handlePurchase(pack.id, packType);
                }}
                disabled={isLoading}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#1A237E" />
                ) : (
                  <Icon name="shopping-cart" size={responsiveSize(14)} color="#1A237E" />
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Expanded Details - Don't show for coming soon */}
        {expandedPack === pack.id && !isComingSoon && (
          <View style={styles.expandedDetails}>
            <Text style={styles.expandedDescription}>{pack.description}</Text>
            {pack.tags && (
              <View style={styles.tagsContainer}>
                {pack.tags.map(tag => (
                  <View key={tag} style={styles.tag}>
                    <Text style={styles.tagText}>{tag}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderEverythingBundle = () => {
    const isLoading = loadingPurchases['everything'];

    return (
      <View style={styles.compactBundleContainer}>
        <LinearGradient
          colors={everythingBundlePurchased ? 
            ['rgba(76,175,80,0.2)', 'rgba(76,175,80,0.1)'] : 
            ['rgba(255,215,0,0.2)', 'rgba(255,215,0,0.1)']}
          style={[styles.compactBundleGradient, everythingBundlePurchased && styles.compactBundlePurchased]}
        >
          <View style={styles.compactBundleContent}>
            <View style={styles.compactBundleInfo}>
              <Text style={styles.compactBundleTitle}>🎁 Everything Bundle</Text>
              <Text style={styles.compactBundlePrice}>$49.99</Text>
              <Text style={styles.compactBundleDescription}>
                {subscriptionStatus.isActive ? 
                  'Upgrade to permanent access - no more monthly payments!' :
                  'You get everything now and everything in the future ever released.'
                }
              </Text>
              {subscriptionStatus.isActive && (
                <Text style={styles.compactBundleUpgradeNote}>
                  💡 Cancel subscription after purchase
                </Text>
              )}
            </View>

            <View style={styles.compactBundleAction}>
              {everythingBundlePurchased ? (
                <View style={styles.compactBundleOwned}>
                  <Icon name="check-circle" size={responsiveSize(20)} color="#4CAF50" />
                  <Text style={styles.compactBundleOwnedText}>Owned</Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.compactBundlePurchase}
                  onPress={() => handlePurchase('everything', 'bundle')}
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Icon name="gift" size={responsiveSize(16)} color="#FFFFFF" />
                      <Text style={styles.compactBundleText}>
                        {subscriptionStatus.isActive ? 'Upgrade' : 'Buy Bundle'}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>
          </View>
        </LinearGradient>
      </View>
    );
  };

  const renderPurchasedBundleStatusBar = () => {
    if (!everythingBundlePurchased && !subscriptionStatus.isActive) return null;
    
    if (everythingBundlePurchased) {
      return (
        <View style={styles.purchasedBundleStatusBar}>
          <View style={styles.purchasedBundleStatusContent}>
            <Icon name="check-circle" size={responsiveSize(16)} color="#4CAF50" />
            <Text style={styles.purchasedBundleStatusText}>Everything will ALWAYS be Unlocked</Text>
          </View>
        </View>
      );
    }
    
    if (subscriptionStatus.isActive) {
      return (
        <View style={[styles.purchasedBundleStatusBar, styles.subscriptionStatusBar]}>
          <View style={styles.purchasedBundleStatusContent}>
            <Icon name="clock-o" size={responsiveSize(16)} color="#8A2BE2" />
            <Text style={[styles.purchasedBundleStatusText, styles.subscriptionStatusText]}>
              Subscription Active • {subscriptionStatus.daysRemaining} days remaining
            </Text>
          </View>
        </View>
      );
    }
    
    return null;
  };

  const renderPromoSection = () => {
    return (
      <View style={styles.promoSection}>
        <TouchableOpacity 
          style={styles.promoToggle}
          onPress={() => setShowPromoSection(!showPromoSection)}
          activeOpacity={0.7}
        >
          <View style={styles.promoToggleContent}>
            <Text style={styles.promoToggleIcon}>🎁</Text>
            <Text style={styles.promoToggleText}>Have a Promo Code?</Text>
          </View>
          <Text style={[styles.promoExpandIcon, showPromoSection && styles.promoExpandIconRotated]}>
            ▼
          </Text>
        </TouchableOpacity>

        {showPromoSection && (
          <View style={styles.promoContent}>
            <TextInput
              style={styles.promoInput}
              placeholder="Enter promo code"
              placeholderTextColor="#999"
              value={promoCode}
              onChangeText={setPromoCode}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={20}
              editable={!isRedeemingPromo}
            />
            
            <TouchableOpacity 
              style={[styles.promoRedeemButton, isRedeemingPromo && styles.promoRedeemButtonDisabled]}
              onPress={handleRedeemPromoCode}
              disabled={isRedeemingPromo}
              activeOpacity={0.7}
            >
              <Text style={styles.promoRedeemButtonText}>
                {isRedeemingPromo ? 'Redeeming...' : 'Redeem Code'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  // Render Coming Soon Section
  const renderComingSoonSection = () => {
    const comingSoonPacks = getComingSoonPacks();
    
    if (comingSoonPacks.length === 0) return null;

    return (
      <View style={styles.comingSoonSection}>
        <TouchableOpacity 
          style={styles.comingSoonToggle}
          onPress={() => setShowComingSoonSection(!showComingSoonSection)}
          activeOpacity={0.7}
        >
          <View style={styles.comingSoonToggleContent}>
            <Text style={styles.comingSoonToggleIcon}>🔮</Text>
            <View style={styles.comingSoonTitleContainer}>
              <Text style={styles.comingSoonToggleTitle}>Coming Soon</Text>
              <Text style={styles.comingSoonToggleSubtitle}>
                {comingSoonPacks.length} pack{comingSoonPacks.length !== 1 ? 's' : ''} in development
              </Text>
            </View>
          </View>
          
          <View style={styles.comingSoonToggleRight}>
            {(subscriptionStatus.isActive || everythingBundlePurchased) && (
              <View style={styles.comingSoonAutoUnlockBadge}>
                <Text style={styles.comingSoonAutoUnlockText}>Auto-Unlock</Text>
              </View>
            )}
            <Text style={[styles.comingSoonExpandIcon, showComingSoonSection && styles.comingSoonExpandIconRotated]}>
              ▼
            </Text>
          </View>
        </TouchableOpacity>

        {showComingSoonSection && (
          <View style={styles.comingSoonContent}>
            <View style={styles.comingSoonPacksGrid}>
              {comingSoonPacks.map(pack => renderCompactPackItem(pack, 'trivia'))}
            </View>
            
            {!subscriptionStatus.isActive && !everythingBundlePurchased && (
              <View style={styles.comingSoonCallToAction}>
                <Text style={styles.comingSoonCallToActionTitle}>
                  🚀 Get instant access when these packs are released!
                </Text>
                <View style={styles.comingSoonActionButtons}>
                  <TouchableOpacity 
                    style={styles.comingSoonSubscribeButton}
                    onPress={handleSubscriptionPurchase}
                    disabled={isLoadingSubscription}
                  >
                    {isLoadingSubscription ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Icon name="credit-card" size={responsiveSize(14)} color="#FFFFFF" />
                        <Text style={styles.comingSoonSubscribeText}>Subscribe $4.99/mo</Text>
                      </>
                    )}
                  </TouchableOpacity>
                  
                  <TouchableOpacity 
                    style={styles.comingSoonBundleButton}
                    onPress={() => handlePurchase('everything', 'bundle')}
                    disabled={loadingPurchases['everything']}
                  >
                    {loadingPurchases['everything'] ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Icon name="gift" size={responsiveSize(14)} color="#FFFFFF" />
                        <Text style={styles.comingSoonBundleText}>Bundle $49.99</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  const renderAdminPanel = () => {
    if (!showAdminPanel || !adminPromoData) return null;

    return (
      <View style={styles.adminPanel}>
        <View style={styles.adminHeader}>
          <Text style={styles.adminTitle}>🔧 Developer Panel</Text>
          <TouchableOpacity 
            style={styles.adminCloseButton}
            onPress={() => setShowAdminPanel(false)}
          >
            <Text style={styles.adminCloseText}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.adminContent} showsVerticalScrollIndicator={false}>
          {/* All Available Promo Codes - Compact Grid */}
          <Text style={styles.adminSectionTitle}>📋 All Promo Codes</Text>
          
          {/* Action Buttons Row - Always Visible */}
          <View style={styles.adminActionsRow}>
            {/* Clear Promo Codes Button */}
            <TouchableOpacity
              style={styles.adminClearPromoButton}
              onPress={async () => {
                Alert.alert(
                  'Clear Promo Codes',
                  'Remove all active promo code unlocks from this device?',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Clear',
                      style: 'destructive',
                      onPress: async () => {
                        await PromoCodeManager.resetPromoData();
                        await loadPurchaseStates(); // Refresh the store states
                        await loadAdminData(); // Refresh admin data
                        Alert.alert('Success', 'All promo code unlocks cleared');
                      }
                    }
                  ]
                );
              }}
            >
              <Text style={styles.adminClearPromoText}>🎫 Clear Promo Codes</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.adminCodesGrid}>
            {Object.entries(adminPromoData.allCodes).map(([productId, config]) => (
              <View key={productId} style={styles.adminCodeItemCompact}>
                <Text style={styles.adminCodePackCompact}>{config.packName}</Text>
                <View style={styles.adminCodeDetailsCompact}>
                  <View style={styles.adminCodeLineCompact}>
                    <Text style={styles.adminCodeTypeCompact}>STD:</Text>
                    <Text style={styles.adminCodeValueCompact}>{config.standardCode}</Text>
                    <Text style={styles.adminCodeLimitCompact}>({config.standardMaxUses})</Text>
                  </View>
                  <View style={styles.adminCodeLineCompact}>
                    <Text style={styles.adminCodeTypeCompact}>ALW:</Text>
                    <Text style={styles.adminCodeValueCompact}>{config.alwaysCode}</Text>
                    <Text style={styles.adminCodeUnlimitedCompact}>∞</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>

          {/* Quick Stats Summary */}
          <Text style={styles.adminSectionTitle}>📊 Quick Stats</Text>
          <View style={styles.adminStatsRow}>
            <Text style={styles.adminStatItem}>
              Unlocked: {adminPromoData.status.unlockedProducts.length}
            </Text>
            <Text style={styles.adminStatItem}>
              Codes Used: {Object.keys(adminPromoData.status.usageCounts).length}
            </Text>
          </View>

          {/* Usage Details - Compact */}
          {Object.keys(adminPromoData.status.usageCounts).length > 0 && (
            <>
              <Text style={styles.adminSectionTitle}>📈 Usage Details</Text>
              {Object.entries(adminPromoData.status.usageCounts).map(([productId, usage]) => (
                <View key={productId} style={styles.adminUsageCompact}>
                  <Text style={styles.adminUsagePackCompact}>{usage.packName}</Text>
                  <Text style={styles.adminUsageStatsCompact}>
                    {usage.used}/{usage.used + usage.remaining} uses
                  </Text>
                </View>
              ))}
            </>
          )}

          {/* Unlocked Products - Compact */}
          {adminPromoData.status.unlockedProducts.length > 0 && (
            <>
              <Text style={styles.adminSectionTitle}>🔓 Unlocked</Text>
              {adminPromoData.status.unlockedProducts.map((product, index) => (
                <View key={index} style={styles.adminUnlockedCompact}>
                  <Text style={styles.adminUnlockedPackCompact}>{product.packName}</Text>
                  <Text style={styles.adminUnlockedDetailsCompact}>
                    {product.codeUsed} • {product.unlockedAt}
                  </Text>
                </View>
              ))}
            </>
          )}
        </ScrollView>
      </View>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FFD700" />
        <Text style={styles.loadingText}>Loading Store...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, isModal && styles.modalContainer]}>
      {/* Android Processing Overlay - Only shows on Android during purchases */}
      {renderProcessingOverlay()}

      {/* Only show content when not processing purchase on Android, or always show on iOS */}
      {(Platform.OS !== 'android' || !isProcessingPurchase) && (
        <>
          {/* Coming Soon Modal */}
          {renderComingSoonModal()}

          {/* Compact Toggle */}
          <TouchableOpacity 
            style={styles.compactToggleContainer}
            onPress={handleSecretTap}
            activeOpacity={1}
          >
            <View style={styles.compactToggle}>
              <TouchableOpacity
                style={[
                  styles.compactToggleButton,
                  currentTab === 'trivia' && styles.compactToggleButtonActive
                ]}
                onPress={() => setCurrentTab('trivia')}
              >
                <Text style={[
                  styles.compactToggleText,
                  currentTab === 'trivia' && styles.compactToggleTextActive
                ]}>
                  📚 Trivia
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[
                  styles.compactToggleButton,
                  currentTab === 'dares' && styles.compactToggleButtonActive
                ]}
                onPress={() => setCurrentTab('dares')}
              >
                <Text style={[
                  styles.compactToggleText,
                  currentTab === 'dares' && styles.compactToggleTextActive
                ]}>
                  🎭 Dares
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>

          {/* Content */}
          <Animated.View 
            style={[
              styles.compactContent,
              { 
                opacity: slideAnim,
                transform: [{ translateY: slideAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [30, 0]
                })}]
              }
            ]}
          >
            <ScrollView 
              style={styles.compactScrollView}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.compactScrollContent}
            >
              {/* Admin Panel - Shown when activated */}
              {showAdminPanel && renderAdminPanel()}

              {/* Purchased Bundle Status Bar - Only shows when bundle is purchased */}
              {renderPurchasedBundleStatusBar()}

              {/* Subscription Card - Shows when bundle not purchased */}
              {renderSubscriptionCard()}

              {/* Promo Code Section */}
              {renderPromoSection()}

              {/* Premium Packs - Sorted with purchased at bottom, excluding coming soon */}
              <View style={styles.compactPacksGrid}>
                {currentTab === 'trivia' ? (
                  // Only Premium Trivia Packs - sorted, excluding coming soon
                  sortPacks(TRIVIA_PACKS.Premium, 'trivia').map(pack => renderCompactPackItem(pack, 'trivia'))
                ) : (
                  // Dare Packs - sorted
                  sortPacks(DARE_PACKS, 'dares').map(pack => renderCompactPackItem(pack, 'dares'))
                )}
              </View>

              {/* Everything Bundle - Always at Bottom */}
              {renderEverythingBundle()}

              {/* Coming Soon Section - Very Bottom */}
              {renderComingSoonSection()}

              {/* Bottom spacing */}
              <View style={{ height: responsiveSpacing(20) }} />
            </ScrollView>
          </Animated.View>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A237E',
  },
  modalContainer: {
    backgroundColor: 'transparent',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#1A237E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#FFD700',
    fontSize: responsiveFont(16),
    marginTop: responsiveSpacing(10),
  },

  // Android Processing Overlay Styles
  processingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    justifyContent: 'center',
    alignItems: 'center',
  },
  processingGradient: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: responsiveSpacing(40),
  },
  processingIcon: {
    fontSize: responsiveFont(40),
    textAlign: 'center',
    marginBottom: responsiveSpacing(10),
  },
  processingText: {
    color: '#FFD700',
    fontSize: responsiveFont(18),
    fontWeight: 'bold',
    marginTop: responsiveSpacing(10),
    textAlign: 'center',
  },
  processingSubtext: {
    color: '#CCCCCC',
    fontSize: responsiveFont(14),
    marginTop: responsiveSpacing(8),
    textAlign: 'center',
    lineHeight: responsiveFont(20),
  },
  processingDots: {
    marginTop: responsiveSpacing(15),
  },
  processingDotsText: {
    color: '#FFD700',
    fontSize: responsiveFont(20),
    textAlign: 'center',
  },

  // Compact Toggle
  compactToggleContainer: {
    paddingHorizontal: responsiveSpacing(20),
    paddingTop: responsiveSpacing(15),
    paddingBottom: responsiveSpacing(15),
  },
  compactToggle: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: responsiveSize(20),
    padding: responsiveSpacing(3),
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  compactToggleButton: {
    flex: 1,
    paddingVertical: responsiveSpacing(8),
    paddingHorizontal: responsiveSpacing(12),
    borderRadius: responsiveSize(17),
    alignItems: 'center',
  },
  compactToggleButtonActive: {
    backgroundColor: '#FFD700',
  },
  compactToggleText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(14),
    fontWeight: 'bold',
  },
  compactToggleTextActive: {
    color: '#1A237E',
  },

  // Content
  compactContent: {
    flex: 1,
  },
  compactScrollView: {
    flex: 1,
  },
  compactScrollContent: {
    paddingHorizontal: responsiveSpacing(15),
  },

  // Coming Soon Modal Styles
  comingSoonModalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  comingSoonModalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  comingSoonModalContainer: {
    width: SCREEN_WIDTH * 0.9,
    maxWidth: responsiveSize(400),
    borderRadius: responsiveSize(20),
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  comingSoonModalGradient: {
    padding: responsiveSpacing(25),
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  comingSoonModalClose: {
    position: 'absolute',
    top: responsiveSpacing(15),
    right: responsiveSpacing(15),
    zIndex: 10,
    padding: responsiveSpacing(5),
  },
  comingSoonModalImageContainer: {
    alignItems: 'center',
    marginBottom: responsiveSpacing(20),
    position: 'relative',
  },
  comingSoonModalImage: {
    width: responsiveSize(120),
    height: responsiveSize(120),
    borderRadius: responsiveSize(15),
    borderWidth: 3,
    borderColor: '#FFD700',
  },
  comingSoonModalBadge: {
    position: 'absolute',
    bottom: -responsiveSpacing(5),
    backgroundColor: '#FF6B35',
    paddingHorizontal: responsiveSpacing(12),
    paddingVertical: responsiveSpacing(5),
    borderRadius: responsiveSize(15),
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  comingSoonModalBadgeText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(12),
    fontWeight: 'bold',
  },
  comingSoonModalContent: {
    alignItems: 'center',
  },
  comingSoonModalTitle: {
    fontSize: responsiveFont(24),
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
    marginBottom: responsiveSpacing(10),
  },
  comingSoonModalDescription: {
    fontSize: responsiveFont(14),
    color: '#CCCCCC',
    textAlign: 'center',
    lineHeight: responsiveFont(20),
    marginBottom: responsiveSpacing(20),
  },
  comingSoonModalReleaseInfo: {
    backgroundColor: 'rgba(255,215,0,0.1)',
    borderRadius: responsiveSize(12),
    padding: responsiveSpacing(15),
    marginBottom: responsiveSpacing(20),
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.3)',
    width: '100%',
  },
  comingSoonModalInfoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: responsiveSpacing(10),
    gap: responsiveSpacing(10),
  },
  comingSoonModalInfoText: {
    fontSize: responsiveFont(13),
    color: '#E6E6FA',
    lineHeight: responsiveFont(18),
    flex: 1,
  },
  comingSoonModalActions: {
    width: '100%',
    gap: responsiveSpacing(10),
  },
  comingSoonModalSubscribeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: responsiveSpacing(8),
    backgroundColor: '#8A2BE2',
    paddingVertical: responsiveSpacing(12),
    paddingHorizontal: responsiveSpacing(20),
    borderRadius: responsiveSize(25),
    shadowColor: '#8A2BE2',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  comingSoonModalSubscribeText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(14),
    fontWeight: 'bold',
  },
  comingSoonModalBundleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: responsiveSpacing(8),
    backgroundColor: '#FF6B35',
    paddingVertical: responsiveSpacing(12),
    paddingHorizontal: responsiveSpacing(20),
    borderRadius: responsiveSize(25),
    shadowColor: '#FF6B35',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  comingSoonModalBundleText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(14),
    fontWeight: 'bold',
  },
  comingSoonModalAlreadyHaveAccess: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: responsiveSpacing(10),
    backgroundColor: 'rgba(76,175,80,0.2)',
    paddingVertical: responsiveSpacing(15),
    paddingHorizontal: responsiveSpacing(20),
    borderRadius: responsiveSize(15),
    borderWidth: 2,
    borderColor: '#4CAF50',
  },
  comingSoonModalAlreadyHaveText: {
    color: '#4CAF50',
    fontSize: responsiveFont(14),
    fontWeight: 'bold',
    textAlign: 'center',
    flex: 1,
  },

  // Subscription Section Styles (simplified & expandable) with action button
  subscriptionSection: {
    backgroundColor: 'rgba(138,43,226,0.1)',
    borderRadius: responsiveSize(12),
    marginBottom: responsiveSpacing(15),
    borderWidth: 1,
    borderColor: 'rgba(138,43,226,0.3)',
  },
  subscriptionToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: responsiveSpacing(12),
  },
  subscriptionToggleContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: responsiveSpacing(10), // Add margin to separate from action container
  },
  subscriptionHeaderInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  subscriptionToggleIcon: {
    fontSize: responsiveFont(16),
    marginRight: responsiveSpacing(10),
  },
  subscriptionTitleContainer: {
    flex: 1,
  },
  subscriptionToggleTitle: {
    fontSize: responsiveFont(14),
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: responsiveSpacing(2),
  },
  subscriptionTogglePrice: {
    fontSize: responsiveFont(12),
    fontWeight: '600',
    color: '#FFD700',
  },
  subscriptionQuickStatus: {
    backgroundColor: 'rgba(76,175,80,0.2)',
    paddingHorizontal: responsiveSpacing(8),
    paddingVertical: responsiveSpacing(4),
    borderRadius: responsiveSize(10),
    marginLeft: responsiveSpacing(10),
  },
  subscriptionQuickStatusText: {
    color: '#4CAF50',
    fontSize: responsiveFont(10),
    fontWeight: 'bold',
  },
  // Subscription Action Container and Buttons
  subscriptionActionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: responsiveSpacing(8),
  },
  subscriptionOwnedButton: {
    padding: responsiveSpacing(8),
    backgroundColor: 'rgba(138,43,226,0.2)',
    borderRadius: responsiveSize(8),
    borderWidth: 1,
    borderColor: 'rgba(138,43,226,0.4)',
  },
  subscriptionPurchaseButtonCompact: {
    padding: responsiveSpacing(8),
    backgroundColor: '#8A2BE2',
    borderRadius: responsiveSize(8),
    shadowColor: '#8A2BE2',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  subscriptionExpandIcon: {
    fontSize: responsiveFont(10),
    color: '#8A2BE2',
    transform: [{ rotate: '0deg' }],
  },
  subscriptionExpandIconRotated: {
    transform: [{ rotate: '180deg' }],
  },
  subscriptionContent: {
    padding: responsiveSpacing(12),
    borderTopWidth: 1,
    borderTopColor: 'rgba(138,43,226,0.2)',
  },
  
  // Active subscription content
  subscriptionActiveContent: {
    alignItems: 'center',
  },
  subscriptionActiveTitle: {
    fontSize: responsiveFont(16),
    fontWeight: 'bold',
    color: '#4CAF50',
    marginBottom: responsiveSpacing(8),
    textAlign: 'center',
  },
  subscriptionActiveDescription: {
    fontSize: responsiveFont(12),
    color: '#CCCCCC',
    textAlign: 'center',
    lineHeight: responsiveFont(16),
    marginBottom: responsiveSpacing(12),
  },
  subscriptionActiveStats: {
    gap: responsiveSpacing(4),
    alignItems: 'center',
  },
  subscriptionActiveStat: {
    fontSize: responsiveFont(11),
    color: '#E6E6FA',
    textAlign: 'center',
  },
  
  // Inactive subscription content
  subscriptionInactiveContent: {
    alignItems: 'center',
  },
  subscriptionInactiveTitle: {
    fontSize: responsiveFont(16),
    fontWeight: 'bold',
    color: '#8A2BE2',
    marginBottom: responsiveSpacing(8),
    textAlign: 'center',
  },
  subscriptionInactiveDescription: {
    fontSize: responsiveFont(12),
    color: '#CCCCCC',
    textAlign: 'center',
    lineHeight: responsiveFont(16),
    marginBottom: responsiveSpacing(12),
  },
  subscriptionBenefits: {
    gap: responsiveSpacing(3),
    marginBottom: responsiveSpacing(15),
    alignSelf: 'stretch',
  },
  subscriptionBenefit: {
    fontSize: responsiveFont(11),
    color: '#E6E6FA',
    lineHeight: responsiveFont(15),
  },
  subscriptionPurchaseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: responsiveSpacing(8),
    paddingHorizontal: responsiveSpacing(20),
    paddingVertical: responsiveSpacing(12),
    backgroundColor: '#8A2BE2',
    borderRadius: responsiveSize(25),
    shadowColor: '#8A2BE2',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    marginBottom: responsiveSpacing(12),
  },
  subscriptionPurchaseText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(14),
    fontWeight: 'bold',
  },
  subscriptionFooterNote: {
    fontSize: responsiveFont(10),
    color: '#999',
    textAlign: 'center',
    fontStyle: 'italic',
  },

  // Compact Packs
  compactPacksGrid: {
    gap: responsiveSpacing(8),
    marginBottom: responsiveSpacing(20),
  },
  compactPackItem: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: responsiveSize(12),
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.3)',
  },
  compactPackItemPurchased: {
    opacity: 0.7,
    backgroundColor: 'rgba(76,175,80,0.1)',
    borderColor: 'rgba(76,175,80,0.3)',
  },
  // Coming Soon Pack Item Style
  compactPackItemComingSoon: {
    backgroundColor: 'rgba(255,107,53,0.1)',
    borderColor: 'rgba(255,107,53,0.4)',
    borderWidth: 2,
  },
  compactPackContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: responsiveSpacing(12),
  },
  compactImageContainer: {
    position: 'relative',
    width: responsiveSize(50),
    height: responsiveSize(50),
    borderRadius: responsiveSize(8),
    overflow: 'hidden',
  },
  compactPackImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  compactAgeBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: '#FF4444',
    paddingHorizontal: responsiveSpacing(3),
    paddingVertical: responsiveSpacing(1),
    borderRadius: responsiveSize(4),
  },
  compactAgeText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(8),
    fontWeight: 'bold',
  },
  compactOwnedBadge: {
    position: 'absolute',
    top: 2,
    left: 2,
    backgroundColor: 'rgba(76,175,80,0.9)',
    borderRadius: responsiveSize(8),
    padding: responsiveSpacing(2),
  },
  compactNewBadge: {
    position: 'absolute',
    bottom: 2,
    left: 2,
    backgroundColor: '#FF4444',
    paddingHorizontal: responsiveSpacing(4),
    paddingVertical: responsiveSpacing(1),
    borderRadius: responsiveSize(4),
  },
  compactNewText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(8),
    fontWeight: 'bold',
  },
  // Coming Soon Badge
  compactComingSoonBadge: {
    position: 'absolute',
    bottom: 2,
    left: 2,
    backgroundColor: '#FF6B35',
    paddingHorizontal: responsiveSpacing(4),
    paddingVertical: responsiveSpacing(1),
    borderRadius: responsiveSize(4),
  },
  compactComingSoonText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(8),
    fontWeight: 'bold',
  },
  compactPackInfo: {
    flex: 1,
    marginLeft: responsiveSpacing(12),
  },
  compactPackName: {
    fontSize: responsiveFont(14),
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: responsiveSpacing(2),
  },
  compactPackPrice: {
    fontSize: responsiveFont(12),
    fontWeight: '600',
    color: '#FFD700',
  },
  // Coming Soon Price Style
  compactPackPriceComingSoon: {
    color: '#FF6B35',
    fontStyle: 'italic',
  },
  compactActionContainer: {
    marginLeft: responsiveSpacing(10),
  },
  compactOwnedButton: {
    padding: responsiveSpacing(8),
    backgroundColor: 'rgba(76,175,80,0.2)',
    borderRadius: responsiveSize(8),
  },
  compactPurchaseButton: {
    padding: responsiveSpacing(8),
    backgroundColor: '#FFD700',
    borderRadius: responsiveSize(8),
  },
  // Coming Soon Button
  compactComingSoonButton: {
    padding: responsiveSpacing(8),
    backgroundColor: 'rgba(255,107,53,0.2)',
    borderRadius: responsiveSize(8),
    borderWidth: 1,
    borderColor: '#FF6B35',
  },

  // Expanded Details
  expandedDetails: {
    paddingHorizontal: responsiveSpacing(12),
    paddingBottom: responsiveSpacing(12),
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,215,0,0.2)',
  },
  expandedDescription: {
    fontSize: responsiveFont(12),
    color: '#CCCCCC',
    lineHeight: responsiveFont(16),
    marginBottom: responsiveSpacing(8),
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: responsiveSpacing(5),
  },
  tag: {
    backgroundColor: 'rgba(255,215,0,0.2)',
    paddingHorizontal: responsiveSpacing(6),
    paddingVertical: responsiveSpacing(2),
    borderRadius: responsiveSize(8),
  },
  tagText: {
    fontSize: responsiveFont(10),
    color: '#FFD700',
  },

  // Promo Section
  promoSection: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: responsiveSize(12),
    marginBottom: responsiveSpacing(15),
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.2)',
  },
  promoToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: responsiveSpacing(12),
  },
  promoToggleContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  promoToggleIcon: {
    fontSize: responsiveFont(16),
    marginRight: responsiveSpacing(8),
  },
  promoToggleText: {
    fontSize: responsiveFont(14),
    fontWeight: '600',
    color: '#FFFFFF',
  },
  promoExpandIcon: {
    fontSize: responsiveFont(10),
    color: '#FFD700',
    transform: [{ rotate: '0deg' }],
  },
  promoExpandIconRotated: {
    transform: [{ rotate: '180deg' }],
  },
  promoContent: {
    padding: responsiveSpacing(12),
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,215,0,0.2)',
  },
  promoInput: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.3)',
    borderRadius: responsiveSize(8),
    padding: responsiveSpacing(10),
    fontSize: responsiveFont(14),
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: responsiveSpacing(10),
  },
  promoRedeemButton: {
    backgroundColor: '#FFD700',
    padding: responsiveSpacing(10),
    borderRadius: responsiveSize(8),
    alignItems: 'center',
  },
  promoRedeemButtonDisabled: {
    backgroundColor: '#666',
  },
  promoRedeemButtonText: {
    color: '#1A237E',
    fontSize: responsiveFont(14),
    fontWeight: 'bold',
  },

  // Compact Bundle
  compactBundleContainer: {
    marginBottom: responsiveSpacing(15),
  },
  compactBundleGradient: {
    borderRadius: responsiveSize(15),
    padding: responsiveSpacing(15),
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  compactBundlePurchased: {
    borderColor: '#4CAF50',
    opacity: 0.8,
  },
  compactBundleContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  compactBundleInfo: {
    flex: 1,
  },
  compactBundleTitle: {
    fontSize: responsiveFont(16),
    fontWeight: 'bold',
    color: '#FFD700',
    marginBottom: responsiveSpacing(2),
  },
  compactBundlePrice: {
    fontSize: responsiveFont(18),
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: responsiveSpacing(4),
  },
  compactBundleDescription: {
    fontSize: responsiveFont(12),
    color: '#CCCCCC',
    lineHeight: responsiveFont(16),
  },
  compactBundleUpgradeNote: {
    fontSize: responsiveFont(10),
    color: '#FFD700',
    fontStyle: 'italic',
    marginTop: responsiveSpacing(4),
  },
  compactBundleAction: {
    marginLeft: responsiveSpacing(15),
  },
  compactBundleOwned: {
    alignItems: 'center',
    padding: responsiveSpacing(10),
  },
  compactBundleOwnedText: {
    color: '#4CAF50',
    fontSize: responsiveFont(12),
    fontWeight: 'bold',
    marginTop: responsiveSpacing(4),
  },
  compactBundlePurchase: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: responsiveSpacing(5),
    paddingHorizontal: responsiveSpacing(15),
    paddingVertical: responsiveSpacing(10),
    backgroundColor: '#FF6B35',
    borderRadius: responsiveSize(20),
  },
  compactBundleText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(14),
    fontWeight: 'bold',
  },

  // Purchased Bundle Status Bar (Top of Store)
  purchasedBundleStatusBar: {
    backgroundColor: 'rgba(76,175,80,0.15)',
    borderRadius: responsiveSize(8),
    borderWidth: 1,
    borderColor: '#4CAF50',
    marginBottom: responsiveSpacing(12),
    paddingVertical: responsiveSpacing(8),
    paddingHorizontal: responsiveSpacing(12),
  },
  purchasedBundleStatusContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: responsiveSpacing(6),
  },
  purchasedBundleStatusText: {
    color: '#4CAF50',
    fontSize: responsiveFont(12),
    fontWeight: 'bold',
  },
  subscriptionStatusBar: {
    backgroundColor: 'rgba(138,43,226,0.15)',
    borderColor: '#8A2BE2',
  },
  subscriptionStatusText: {
    color: '#8A2BE2',
  },

  // Coming Soon Section Styles
  comingSoonSection: {
    backgroundColor: 'rgba(255,107,53,0.1)',
    borderRadius: responsiveSize(12),
    marginBottom: responsiveSpacing(15),
    borderWidth: 1,
    borderColor: 'rgba(255,107,53,0.3)',
  },
  comingSoonToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: responsiveSpacing(12),
  },
  comingSoonToggleContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  comingSoonToggleIcon: {
    fontSize: responsiveFont(16),
    marginRight: responsiveSpacing(10),
  },
  comingSoonTitleContainer: {
    flex: 1,
  },
  comingSoonToggleTitle: {
    fontSize: responsiveFont(14),
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: responsiveSpacing(2),
  },
  comingSoonToggleSubtitle: {
    fontSize: responsiveFont(12),
    color: '#FF6B35',
    fontWeight: '600',
  },
  comingSoonToggleRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: responsiveSpacing(8),
  },
  comingSoonAutoUnlockBadge: {
    backgroundColor: 'rgba(76,175,80,0.2)',
    paddingHorizontal: responsiveSpacing(8),
    paddingVertical: responsiveSpacing(4),
    borderRadius: responsiveSize(10),
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  comingSoonAutoUnlockText: {
    color: '#4CAF50',
    fontSize: responsiveFont(10),
    fontWeight: 'bold',
  },
  comingSoonExpandIcon: {
    fontSize: responsiveFont(10),
    color: '#FF6B35',
    transform: [{ rotate: '0deg' }],
  },
  comingSoonExpandIconRotated: {
    transform: [{ rotate: '180deg' }],
  },
  comingSoonContent: {
    padding: responsiveSpacing(12),
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,107,53,0.2)',
  },
  comingSoonPacksGrid: {
    gap: responsiveSpacing(8),
    marginBottom: responsiveSpacing(15),
  },
  comingSoonCallToAction: {
    backgroundColor: 'rgba(255,107,53,0.1)',
    borderRadius: responsiveSize(10),
    padding: responsiveSpacing(15),
    borderWidth: 1,
    borderColor: 'rgba(255,107,53,0.3)',
    alignItems: 'center',
  },
  comingSoonCallToActionTitle: {
    fontSize: responsiveFont(14),
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: responsiveSpacing(12),
  },
  comingSoonActionButtons: {
    flexDirection: 'row',
    gap: responsiveSpacing(10),
    justifyContent: 'center',
    width: '100%',
  },
  comingSoonSubscribeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: responsiveSpacing(6),
    backgroundColor: '#8A2BE2',
    paddingVertical: responsiveSpacing(10),
    paddingHorizontal: responsiveSpacing(15),
    borderRadius: responsiveSize(20),
    shadowColor: '#8A2BE2',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
    flex: 1,
    justifyContent: 'center',
  },
  comingSoonSubscribeText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(12),
    fontWeight: 'bold',
  },
  comingSoonBundleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: responsiveSpacing(6),
    backgroundColor: '#FF6B35',
    paddingVertical: responsiveSpacing(10),
    paddingHorizontal: responsiveSpacing(15),
    borderRadius: responsiveSize(20),
    shadowColor: '#FF6B35',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
    flex: 1,
    justifyContent: 'center',
  },
  comingSoonBundleText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(12),
    fontWeight: 'bold',
  },

  // Admin Panel Styles
  adminPanel: {
    backgroundColor: 'rgba(0,0,0,0.95)',
    borderRadius: responsiveSize(12),
    marginBottom: responsiveSpacing(20),
    borderWidth: 2,
    borderColor: '#FF6B35',
    maxHeight: responsiveSize(500),
  },
  adminHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: responsiveSpacing(12),
    borderBottomWidth: 1,
    borderBottomColor: '#FF6B35',
  },
  adminTitle: {
    color: '#FF6B35',
    fontSize: responsiveFont(14),
    fontWeight: 'bold',
  },
  adminCloseButton: {
    padding: responsiveSpacing(4),
  },
  adminCloseText: {
    color: '#FF6B35',
    fontSize: responsiveFont(16),
    fontWeight: 'bold',
  },
  adminContent: {
    padding: responsiveSpacing(12),
    maxHeight: responsiveSize(400),
  },
  adminSectionTitle: {
    color: '#FFD700',
    fontSize: responsiveFont(12),
    fontWeight: 'bold',
    marginTop: responsiveSpacing(10),
    marginBottom: responsiveSpacing(6),
  },

  // Compact Code Grid
  adminCodesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: responsiveSpacing(6),
    marginBottom: responsiveSpacing(8),
  },
  adminCodeItemCompact: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: responsiveSize(6),
    padding: responsiveSpacing(6),
    width: '48%',
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.2)',
  },
  adminCodePackCompact: {
    color: '#FFFFFF',
    fontSize: responsiveFont(9),
    fontWeight: 'bold',
    marginBottom: responsiveSpacing(3),
    numberOfLines: 1,
  },
  adminCodeDetailsCompact: {
    gap: responsiveSpacing(2),
  },
  adminCodeLineCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  adminCodeTypeCompact: {
    color: '#CCCCCC',
    fontSize: responsiveFont(8),
    width: responsiveSize(25),
  },
  adminCodeValueCompact: {
    color: '#FFD700',
    fontSize: responsiveFont(8),
    fontWeight: 'bold',
    flex: 1,
  },
  adminCodeLimitCompact: {
    color: '#999',
    fontSize: responsiveFont(7),
  },
  adminCodeUnlimitedCompact: {
    color: '#4CAF50',
    fontSize: responsiveFont(8),
  },

  // Quick Stats
  adminStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: responsiveSize(6),
    padding: responsiveSpacing(8),
    marginBottom: responsiveSpacing(8),
  },
  adminStatItem: {
    color: '#00a2e8',
    fontSize: responsiveFont(10),
    fontWeight: 'bold',
  },

  // Compact Usage Items
  adminUsageCompact: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: responsiveSize(4),
    padding: responsiveSpacing(4),
    marginBottom: responsiveSpacing(3),
    borderWidth: 1,
    borderColor: 'rgba(0,162,232,0.2)',
  },
  adminUsagePackCompact: {
    color: '#FFFFFF',
    fontSize: responsiveFont(9),
    fontWeight: 'bold',
    flex: 1,
  },
  adminUsageStatsCompact: {
    color: '#00a2e8',
    fontSize: responsiveFont(8),
  },

  // Compact Unlocked Items
  adminUnlockedCompact: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: responsiveSize(4),
    padding: responsiveSpacing(4),
    marginBottom: responsiveSpacing(3),
    borderWidth: 1,
    borderColor: 'rgba(76,175,80,0.2)',
  },
  adminUnlockedPackCompact: {
    color: '#FFFFFF',
    fontSize: responsiveFont(9),
    fontWeight: 'bold',
    marginBottom: responsiveSpacing(2),
  },
  adminUnlockedDetailsCompact: {
    color: '#4CAF50',
    fontSize: responsiveFont(8),
  },

  // Admin Action Buttons
  adminActionsRow: {
    flexDirection: 'row',
    gap: responsiveSpacing(8),
    marginBottom: responsiveSpacing(8),
  },
  adminClearPromoButton: {
    backgroundColor: 'rgba(255,193,7,0.2)',
    borderWidth: 1,
    borderColor: '#ffc107',
    borderRadius: responsiveSize(6),
    padding: responsiveSpacing(8),
    alignItems: 'center',
    flex: 1,
  },
  adminClearPromoText: {
    color: '#ffc107',
    fontSize: responsiveFont(10),
    fontWeight: 'bold',
  },

  // Compact Reset Button
  adminResetButtonCompact: {
    backgroundColor: 'rgba(231,76,60,0.2)',
    borderWidth: 1,
    borderColor: '#e74c3c',
    borderRadius: responsiveSize(6),
    padding: responsiveSpacing(8),
    alignItems: 'center',
    flex: 1,
  },
  adminResetTextCompact: {
    color: '#e74c3c',
    fontSize: responsiveFont(10),
    fontWeight: 'bold',
  },
});

export default StoreScreen;
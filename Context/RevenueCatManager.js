import { Platform, Alert } from 'react-native';
import Purchases from 'react-native-purchases';
import { achievementTracker } from './AchievementTracker';
import PromoCodeManager from './PromoCode';

// RevenueCat API Keys
const REVENUECAT_API_KEYS = {
  ios: 'appl_piWxkXLHAnCTDgDBmQSHJgcJyGB',
  android: 'goog_zSgzgNKozPBnqyBUEMJJdXJXxIa'
};

// Minimal debug logging - critical errors only
const debugLog = (category, message, data = null) => {
  const criticalCategories = ['PURCHASE_ERROR', 'RESTORE_ERROR'];
  
  if (criticalCategories.includes(category)) {
    const timestamp = new Date().toISOString().split('T')[1].split('.')[0];
    console.log(`[${timestamp}] ${message}`);
    if (data) {
      console.log(`[${timestamp}] Error details:`, JSON.stringify(data, null, 2));
    }
  }
};

// Product IDs
export const PRODUCT_IDS = {
  PACK_HARRYPOTTER: Platform.select({
    ios: 'HarryPotter1',
    android: 'harrypotter1'
  }),
  PACK_MARVELCINAMATICUNIVERSE: Platform.select({
    ios: 'MarvelCinematicUniverse1',
    android: 'marvelcinematicuniverse1'
  }),
  PACK_STARWARS: Platform.select({
    ios: 'StarWars1',
    android: 'starwars1'
  }),
  PACK_DISNEYANIMATEDMOVIES: Platform.select({
    ios: 'DisneyAnimatedMovies1',
    android: 'disneyanimatedmovies1'
  }),
  PACK_THELORDOFTHERINGS: Platform.select({
    ios: 'TheLordOfTheRings1',
    android: 'thelordoftherings1'
  }),
  PACK_PIXAR: Platform.select({
    ios: 'Pixar1',
    android: 'pixar1'
  }),
  PACK_FRIENDS: Platform.select({
    ios: 'Friends1',
    android: 'friends1'
  }),
  PACK_VIDEOGAMES: Platform.select({
    ios: 'VideoGames1',
    android: 'videogames1'
  }),
  PACK_HOWIMETYOURMOTHER: Platform.select({
    ios: 'HowIMetYourMother1',
    android: 'howimetyourmother1'
  }),
  PACK_THEOFFICE: Platform.select({
    ios: 'TheOffice1',
    android: 'theoffice1'
  }),
  PACK_THEMEPARK: Platform.select({
    ios: 'ThemePark1',
    android: 'themepark1'
  }),
  PACK_ANIME: Platform.select({
    ios: 'Anime1',
    android: 'anime1'
  }),
  PACK_AREYOUSMARTERTHANA6THGRADER: Platform.select({
    ios: 'AreYouSmarter1',
    android: 'areyousmarter1'
  }),
  PACK_HHNORLANDO: Platform.select({
    ios: 'HnnOrlando1',
    android: 'hnnorlando1'
  }),
  PACK_TAYLORSWIFT: Platform.select({
    ios: 'TaylorSwift1',
    android: 'taylorswift1'
  }),
  PACK_STUDIOGHIBLI: Platform.select({
    ios: 'StudioGhibli1',
    android: 'studioghibli1'
  }),
  EVERYTHING_BUNDLE: Platform.select({
    ios: 'EverythingBundle1',
    android: 'everythingbundle1'
  }),
  DARES_SPICY: Platform.select({
    ios: 'DarePack3',
    android: 'darepack2'
  }),
  DARES_HOUSEPARTY: Platform.select({
    ios: 'DarePack2',
    android: 'darepack3'
  }),
  DARES_COUPLES: Platform.select({
    ios: 'DarePack1',
    android: 'darepack1'
  }),
  DARES_BAR: Platform.select({
    ios: 'DarePack4',
    android: 'darepack4'
  }),
  SUBSCRIPTION_MONTHLY: Platform.select({
    ios: 'TriviadareBase',
    android: 'trivia_dare_monthly'
  })
};

// Product mapping
export const PACK_TO_PRODUCT_MAP = {
  'harrypotter': PRODUCT_IDS.PACK_HARRYPOTTER,
  'marvelcinamaticuniverse': PRODUCT_IDS.PACK_MARVELCINAMATICUNIVERSE,
  'starwars': PRODUCT_IDS.PACK_STARWARS,
  'disneyanimatedmovies': PRODUCT_IDS.PACK_DISNEYANIMATEDMOVIES,
  'thelordoftherings': PRODUCT_IDS.PACK_THELORDOFTHERINGS,
  'pixar': PRODUCT_IDS.PACK_PIXAR,
  'friends': PRODUCT_IDS.PACK_FRIENDS,
  'videogames': PRODUCT_IDS.PACK_VIDEOGAMES,
  'howimetyourmother': PRODUCT_IDS.PACK_HOWIMETYOURMOTHER,
  'theoffice': PRODUCT_IDS.PACK_THEOFFICE,
  'themepark': PRODUCT_IDS.PACK_THEMEPARK,
  'anime': PRODUCT_IDS.PACK_ANIME,
  'areyousmarterthana6thgrader': PRODUCT_IDS.PACK_AREYOUSMARTERTHANA6THGRADER,
  'hhnorlando': PRODUCT_IDS.PACK_HHNORLANDO,
  'taylorswift': PRODUCT_IDS.PACK_TAYLORSWIFT,
  'studioghibli': PRODUCT_IDS.PACK_STUDIOGHIBLI
};

export const DARES_TO_PRODUCT_MAP = {
  'spicy': PRODUCT_IDS.DARES_SPICY,
  'houseparty': PRODUCT_IDS.DARES_HOUSEPARTY,
  'couples': PRODUCT_IDS.DARES_COUPLES,
  'bar': PRODUCT_IDS.DARES_BAR
};

// Entitlements
export const ENTITLEMENTS = {
  FULL_ACCESS: 'TriviaDareFullAccess',
  ANIME: 'Anime',
  FRIENDS: 'Friends',
  HARRY_POTTER: 'Harry Potter',
  MARVEL: 'Marvel Cinematic Universe',
  STAR_WARS: 'Star Wars',
  DISNEY: 'Disney Animated Movies',
  LORD_OF_RINGS: 'The Lord Of The Rings',
  PIXAR: 'Pixar',
  VIDEO_GAMES: 'Video Games',
  HOW_I_MET: 'How I Met Your Mother',
  THE_OFFICE: 'The Office',
  THEME_PARK: 'Theme Park',
  ARE_YOU_SMARTER: 'Are You Smarter',
  HHN_ORLANDO: 'HHN Orlando',
  TAYLOR_SWIFT: 'Taylor Swift',
  STUDIO_GHIBLI: 'Studio Ghibli',
  DARE_COUPLES: 'Dare Couples',
  DARE_SPICY: 'Dare Spicy',
  DARE_HOUSEPARTY: 'Dare House Party',
  DARE_BAR: 'Dare Bar',
};

// Product to entitlement mapping
export const PRODUCT_TO_ENTITLEMENT_MAP = {
  [PRODUCT_IDS.PACK_ANIME]: ENTITLEMENTS.ANIME,
  [PRODUCT_IDS.PACK_FRIENDS]: ENTITLEMENTS.FRIENDS,
  [PRODUCT_IDS.PACK_HARRYPOTTER]: ENTITLEMENTS.HARRY_POTTER,
  [PRODUCT_IDS.PACK_MARVELCINAMATICUNIVERSE]: ENTITLEMENTS.MARVEL,
  [PRODUCT_IDS.PACK_STARWARS]: ENTITLEMENTS.STAR_WARS,
  [PRODUCT_IDS.PACK_DISNEYANIMATEDMOVIES]: ENTITLEMENTS.DISNEY,
  [PRODUCT_IDS.PACK_THELORDOFTHERINGS]: ENTITLEMENTS.LORD_OF_RINGS,
  [PRODUCT_IDS.PACK_PIXAR]: ENTITLEMENTS.PIXAR,
  [PRODUCT_IDS.PACK_VIDEOGAMES]: ENTITLEMENTS.VIDEO_GAMES,
  [PRODUCT_IDS.PACK_HOWIMETYOURMOTHER]: ENTITLEMENTS.HOW_I_MET,
  [PRODUCT_IDS.PACK_THEOFFICE]: ENTITLEMENTS.THE_OFFICE,
  [PRODUCT_IDS.PACK_THEMEPARK]: ENTITLEMENTS.THEME_PARK,
  [PRODUCT_IDS.PACK_AREYOUSMARTERTHANA6THGRADER]: ENTITLEMENTS.ARE_YOU_SMARTER,
  [PRODUCT_IDS.PACK_HHNORLANDO]: ENTITLEMENTS.HHN_ORLANDO,
  [PRODUCT_IDS.PACK_TAYLORSWIFT]: ENTITLEMENTS.TAYLOR_SWIFT,
  [PRODUCT_IDS.PACK_STUDIOGHIBLI]: ENTITLEMENTS.STUDIO_GHIBLI,
  [PRODUCT_IDS.DARES_COUPLES]: ENTITLEMENTS.DARE_COUPLES,
  [PRODUCT_IDS.DARES_SPICY]: ENTITLEMENTS.DARE_SPICY,
  [PRODUCT_IDS.DARES_HOUSEPARTY]: ENTITLEMENTS.DARE_HOUSEPARTY,
  [PRODUCT_IDS.DARES_BAR]: ENTITLEMENTS.DARE_BAR,
};

// Helper functions
export const getAllProductIds = () => 
  Object.values(PRODUCT_IDS).filter(id => id !== PRODUCT_IDS.SUBSCRIPTION_MONTHLY);

export const getAllSubscriptionIds = () => 
  [PRODUCT_IDS.SUBSCRIPTION_MONTHLY];

class RevenueCatManager {
  constructor() {
    this.isInitialized = false;
    this.customerInfo = null;
    this.onPurchaseComplete = null;
    this.offeringsCache = null;
    
    this.PRODUCT_IDS = PRODUCT_IDS;
    this.PACK_TO_PRODUCT_MAP = PACK_TO_PRODUCT_MAP;
    this.DARES_TO_PRODUCT_MAP = DARES_TO_PRODUCT_MAP;
  }

  // Initialize RevenueCat
  async initialize() {
    if (this.isInitialized) {
      return true;
    }

    try {
      const apiKey = Platform.OS === 'ios' 
        ? REVENUECAT_API_KEYS.ios 
        : REVENUECAT_API_KEYS.android;
        
      if (!apiKey || apiKey.includes('YOUR_') || apiKey.includes('_HERE')) {
        debugLog('PURCHASE_ERROR', 'RevenueCat API key not configured');
        return false;
      }
      
      await Purchases.configure({ apiKey });
      Purchases.addCustomerInfoUpdateListener(this.handleCustomerInfoUpdate.bind(this));
      this.customerInfo = await Purchases.getCustomerInfo();
      
      try {
        this.offeringsCache = await Purchases.getOfferings();
      } catch (offeringsError) {
        // Continue without cached offerings
      }
      
      this.isInitialized = true;
      return true;
    } catch (error) {
      debugLog('PURCHASE_ERROR', 'RevenueCat initialization failed', { error: error.message });
      this.isInitialized = false;
      return false;
    }
  }

  // Handle customer info updates
  handleCustomerInfoUpdate(customerInfo) {
    this.customerInfo = customerInfo;
    
    if (this.onPurchaseComplete && typeof this.onPurchaseComplete === 'function') {
      try {
        this.onPurchaseComplete();
      } catch (error) {
        debugLog('PURCHASE_ERROR', 'Error in purchase completion callback', { error: error.message });
      }
    }
  }

  // Find package by offering
  async findPackageByOffering(offeringName) {
    try {
      const offerings = this.offeringsCache || await Purchases.getOfferings();
      
      const offering = offerings.all[offeringName];
      if (!offering || offering.availablePackages.length === 0) {
        return null;
      }
      
      const pkg = offering.availablePackages[0];
      return { offering, package: pkg };
      
    } catch (error) {
      return null;
    }
  }

  // Helper methods
  getProductIdFromPackId(packId) {
    const triviaProductId = PACK_TO_PRODUCT_MAP[packId];
    if (triviaProductId) {
      return triviaProductId;
    }
    
    const daresProductId = DARES_TO_PRODUCT_MAP[packId];
    if (daresProductId) {
      return daresProductId;
    }
    
    return null;
  }

  getPackNameFromProductId(productId) {
    if (productId === PRODUCT_IDS.SUBSCRIPTION_MONTHLY) {
      return 'Monthly Subscription';
    }
    if (productId === PRODUCT_IDS.EVERYTHING_BUNDLE) {
      return 'Everything Bundle';
    }
    
    for (const [packId, mapProductId] of Object.entries(PACK_TO_PRODUCT_MAP)) {
      if (mapProductId === productId) {
        return packId.charAt(0).toUpperCase() + packId.slice(1);
      }
    }
    
    for (const [packId, mapProductId] of Object.entries(DARES_TO_PRODUCT_MAP)) {
      if (mapProductId === productId) {
        return packId.charAt(0).toUpperCase() + packId.slice(1) + ' Dares';
      }
    }
    
    return productId;
  }

  // Main purchase method
  async purchaseProductWithCallback(productId, onComplete) {
    const packName = this.getPackNameFromProductId(productId);
    
    try {
      if (!this.isInitialized) {
        const initResult = await this.initialize();
        if (!initResult) {
          onComplete({ success: false, error: 'RevenueCat not initialized', cancelled: false });
          return false;
        }
      }

      if (await this.isPurchased(productId)) {
        onComplete({ success: false, error: 'Already purchased', cancelled: false });
        Alert.alert('Already Purchased', 'You have already purchased this content.', [{ text: 'OK' }]);
        return false;
      }

      if (productId !== PRODUCT_IDS.EVERYTHING_BUNDLE) {
        const everythingAccess = await this.hasEverythingAccess();
        if (everythingAccess.hasAccess) {
          const message = everythingAccess.type === 'subscription'
            ? 'You already have an active subscription that includes this content.'
            : 'You already own the Everything Bundle that includes this content.';
          
          onComplete({ success: false, error: 'Already have access', cancelled: false });
          Alert.alert('Already Have Access', message, [{ text: 'OK' }]);
          return false;
        }
      }

      if (Platform.OS === 'android') {
        return await this.purchaseViaOfferingAndroid(productId, onComplete, packName);
      } else {
        return await this.purchaseDirectiOS(productId, onComplete, packName);
      }

    } catch (error) {
      const isUserCancelled = error.code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED;
      
      if (!isUserCancelled) {
        debugLog('PURCHASE_ERROR', `${packName} purchase failed: ${error.message}`, {
          productId,
          error: error.message,
          code: error.code
        });
        this.handlePurchaseError(error);
      }
      
      onComplete({ 
        success: false, 
        error: error.message,
        cancelled: isUserCancelled,
        productId: productId
      });
      
      return false;
    }
  }

  // Android purchase flow
  async purchaseViaOfferingAndroid(productId, onComplete) {
    try {
      if (productId === PRODUCT_IDS.SUBSCRIPTION_MONTHLY) {
        return await this.purchaseSubscriptionViaOffering(productId, onComplete);
      }

      const offeringResult = await this.findPackageByOffering(productId);
      
      if (!offeringResult) {
        throw new Error(`Offering "${productId}" not found. Check RevenueCat Dashboard offerings configuration.`);
      }

      const { package: targetPackage } = offeringResult;
      const { customerInfo } = await Purchases.purchasePackage(targetPackage);
      
      this.customerInfo = customerInfo;
      await this.trackPurchaseAchievements(productId);
      
      onComplete({ success: true, productId: productId });
      
      const successMessage = this.getSuccessMessage(productId);
      Alert.alert('Purchase Successful!', successMessage, [{ text: 'OK' }]);
      
      return true;

    } catch (error) {
      throw error;
    }
  }

  // iOS purchase flow
  async purchaseDirectiOS(productId, onComplete) {
    try {
      if (productId === PRODUCT_IDS.SUBSCRIPTION_MONTHLY) {
        return await this.purchaseSubscriptionViaOffering(productId, onComplete);
      }

      const offeringResult = await this.findPackageByOffering(productId);
      
      if (!offeringResult) {
        throw new Error(`Offering "${productId}" not found. Check RevenueCat Dashboard offerings configuration.`);
      }

      const { package: targetPackage } = offeringResult;
      const { customerInfo } = await Purchases.purchasePackage(targetPackage);
      
      this.customerInfo = customerInfo;
      await this.trackPurchaseAchievements(productId);
      
      onComplete({ success: true, productId: productId });
      
      const successMessage = this.getSuccessMessage(productId);
      Alert.alert('Purchase Successful!', successMessage, [{ text: 'OK' }]);
      
      return true;

    } catch (error) {
      throw error;
    }
  }

  // Subscription purchase
  async purchaseSubscriptionViaOffering(productId, onComplete) {
    try {
      const offerings = this.offeringsCache || await Purchases.getOfferings();
      
      if (!offerings?.current?.availablePackages) {
        throw new Error('No subscription offerings available');
      }

      const monthlyPackage = offerings.current.availablePackages.find(pkg => 
        pkg.packageType === 'MONTHLY' || pkg.storeProduct?.identifier === productId
      );

      if (!monthlyPackage) {
        throw new Error('Monthly subscription package not found');
      }

      const { customerInfo } = await Purchases.purchasePackage(monthlyPackage);
      
      this.customerInfo = customerInfo;
      await this.trackPurchaseAchievements(productId);
      
      onComplete({ success: true, productId: productId });
      Alert.alert('Subscription Activated!', 'You now have full access to all content.', [{ text: 'OK' }]);
      
      return true;

    } catch (error) {
      throw error;
    }
  }

  // Check purchase status - UPDATED WITH PROMO CODE INTEGRATION
  async isPurchased(productId) {
  try {
    // First check promo codes (faster than network call)
    const isPromoUnlocked = await PromoCodeManager.isProductUnlocked(productId);
    if (isPromoUnlocked) {
      return true;
    }

    // NEW: Check if Everything Bundle is unlocked via promo code
    const isEverythingBundlePromoUnlocked = await PromoCodeManager.isProductUnlocked(PRODUCT_IDS.EVERYTHING_BUNDLE);
    if (isEverythingBundlePromoUnlocked) {
      return true;
    }

    if (!this.customerInfo) {
      if (!this.isInitialized) {
        await this.initialize();
      }
      this.customerInfo = await Purchases.getCustomerInfo();
    }

    const hasFullAccess = this.customerInfo.entitlements.active[ENTITLEMENTS.FULL_ACCESS];
    if (hasFullAccess) {
      return true;
    }

    const individualEntitlement = PRODUCT_TO_ENTITLEMENT_MAP[productId];
    if (individualEntitlement) {
      const hasIndividualAccess = this.customerInfo.entitlements.active[individualEntitlement];
      if (hasIndividualAccess) {
        return true;
      }
    }

    const hasActiveSubscription = this.customerInfo.activeSubscriptions.includes(productId);
    const hasNonSubscriptionTransaction = this.customerInfo.nonSubscriptionTransactions.some(t => t.productId === productId);
    
    if (hasActiveSubscription || hasNonSubscriptionTransaction) {
      return true;
    }
    
    return false;
  } catch (error) {
    // If RevenueCat fails, still check promo codes as fallback
    try {
      const isPromoUnlocked = await PromoCodeManager.isProductUnlocked(productId);
      if (isPromoUnlocked) {
        return true;
      }
      
      // Also check Everything Bundle promo as fallback
      const isEverythingBundlePromoUnlocked = await PromoCodeManager.isProductUnlocked(PRODUCT_IDS.EVERYTHING_BUNDLE);
      return isEverythingBundlePromoUnlocked;
    } catch (promoError) {
      return false;
    }
  }
}

  // Check everything access
  async hasEverythingAccess() {
    try {
      // Check promo codes first for Everything Bundle
      const isEverythingBundlePromoUnlocked = await PromoCodeManager.isProductUnlocked(PRODUCT_IDS.EVERYTHING_BUNDLE);
      if (isEverythingBundlePromoUnlocked) {
        return { 
          hasAccess: true, 
          method: 'promo', 
          source: 'Everything Bundle Promo Code',
          type: 'bundle'
        };
      }

      if (!this.customerInfo) {
        if (!this.isInitialized) {
          await this.initialize();
        }
        this.customerInfo = await Purchases.getCustomerInfo();
      }

      const hasFullAccess = this.customerInfo.entitlements.active[ENTITLEMENTS.FULL_ACCESS];
      
      if (!hasFullAccess) {
        return { hasAccess: false, method: null, source: null };
      }

      const hasActiveSubscription = this.customerInfo.activeSubscriptions.includes(PRODUCT_IDS.SUBSCRIPTION_MONTHLY);
      const hasBundlePurchase = this.customerInfo.nonSubscriptionTransactions.some(t => 
        t.productId === PRODUCT_IDS.EVERYTHING_BUNDLE
      );

      if (hasBundlePurchase) {
        return { 
          hasAccess: true, 
          method: 'bundle', 
          source: 'Everything Bundle',
          type: 'bundle'
        };
      } else if (hasActiveSubscription) {
        return { 
          hasAccess: true, 
          method: 'subscription', 
          source: 'Active Monthly Subscription',
          type: 'subscription'
        };
      } else {
        return { 
          hasAccess: true, 
          method: 'unknown', 
          source: 'Unknown (check configuration)',
          type: 'unknown'
        };
      }

    } catch (error) {
      // Fallback to promo code check if RevenueCat fails
      try {
        const isEverythingBundlePromoUnlocked = await PromoCodeManager.isProductUnlocked(PRODUCT_IDS.EVERYTHING_BUNDLE);
        if (isEverythingBundlePromoUnlocked) {
          return { 
            hasAccess: true, 
            method: 'promo', 
            source: 'Everything Bundle Promo Code',
            type: 'bundle'
          };
        }
      } catch (promoError) {
        // Silent fail
      }
      
      return { hasAccess: false, method: null, source: null };
    }
  }

  // Pack availability check - UPDATED WITH PROMO CODE INTEGRATION
  async isPackAvailable(packId) {
    const everythingAccess = await this.hasEverythingAccess();
    
    if (everythingAccess.hasAccess) {
      return {
        isAvailable: true,
        method: everythingAccess.method,
        source: everythingAccess.source
      };
    }

    const productId = this.getProductIdFromPackId(packId);
    
    if (!productId) {
      return {
        isAvailable: false,
        method: null,
        source: null,
        error: 'No product mapping found'
      };
    }

    // Check promo codes first
    const isPromoUnlocked = await PromoCodeManager.isProductUnlocked(productId);
    
    if (isPromoUnlocked) {
      const unlockedProducts = await PromoCodeManager.getUnlockedProducts();
      const productInfo = unlockedProducts.find(p => p.productId === productId);
      
      return {
        isAvailable: true,
        method: 'promo',
        source: `Promo Code: ${productInfo?.codeUsed || 'Unknown'}`,
        codeType: productInfo?.codeType,
        unlockedAt: productInfo?.unlockedAt
      };
    }

    // Check RevenueCat purchases
    const isPurchased = await this.isPurchased(productId);
    
    if (isPurchased) {
      return {
        isAvailable: true,
        method: 'purchase',
        source: 'Individual Purchase'
      };
    }

    return {
      isAvailable: false,
      method: null,
      source: null
    };
  }

  // Get subscription status
  async getSubscriptionStatus() {
    try {
      if (!this.customerInfo) {
        if (!this.isInitialized) {
          await this.initialize();
        }
        this.customerInfo = await Purchases.getCustomerInfo();
      }

      const hasFullAccess = this.customerInfo.entitlements.active[ENTITLEMENTS.FULL_ACCESS];
      const hasActiveSubscription = this.customerInfo.activeSubscriptions.length > 0;
      
      if (!hasFullAccess || !hasActiveSubscription) {
        return {
          hasSubscription: false,
          isActive: false,
          expiryDate: null,
          daysRemaining: 0
        };
      }

      const fullAccessEntitlement = this.customerInfo.entitlements.active[ENTITLEMENTS.FULL_ACCESS];
      const expiryDate = fullAccessEntitlement.expirationDate;
      const now = new Date();
      const isActive = expiryDate ? now < expiryDate : false;
      const daysRemaining = isActive && expiryDate 
        ? Math.ceil((expiryDate - now) / (1000 * 60 * 60 * 24)) 
        : 0;

      const result = {
        hasSubscription: true,
        isActive,
        expiryDate: expiryDate?.toISOString(),
        purchaseDate: fullAccessEntitlement.originalPurchaseDate?.toISOString(),
        daysRemaining,
        autoRenew: fullAccessEntitlement.willRenew !== false,
        lastValidationDate: new Date().toISOString()
      };
      
      return result;
    } catch (error) {
      return {
        hasSubscription: false,
        isActive: false,
        expiryDate: null,
        daysRemaining: 0
      };
    }
  }

  // Restore purchases
  async restorePurchases() {
    try {
      if (!this.isInitialized) {
        const initResult = await this.initialize();
        if (!initResult) {
          Alert.alert('Service Unavailable', 'Cannot restore purchases at this time. Please check your internet connection.', [{ text: 'OK' }]);
          return false;
        }
      }

      const restorePromise = Purchases.restorePurchases();
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Restore timeout after 30 seconds')), 30000)
      );
      
      const { customerInfo } = await Promise.race([restorePromise, timeoutPromise]);

      this.customerInfo = customerInfo;

      const newEntitlements = Object.keys(customerInfo.entitlements.active);
      const newTransactions = customerInfo.nonSubscriptionTransactions.length;
      const activeSubscriptions = customerInfo.activeSubscriptions.length;

      const hasActiveEntitlements = newEntitlements.length > 0;
      const hasTransactions = newTransactions > 0;
      const totalRestoredItems = newEntitlements.length + newTransactions;

      if (hasActiveEntitlements || hasTransactions) {
        if (this.onPurchaseComplete && typeof this.onPurchaseComplete === 'function') {
          try {
            this.onPurchaseComplete();
          } catch (callbackError) {
            debugLog('RESTORE_ERROR', 'Error in purchase completion callback', { error: callbackError.message });
          }
        }

        let successMessage = `Successfully restored ${totalRestoredItems} purchase(s).`;
        
        if (newEntitlements.includes('TriviaDareFullAccess')) {
          successMessage += '\n\n• Full access to all content restored';
        } else if (newEntitlements.length > 0) {
          successMessage += `\n\n• ${newEntitlements.length} premium pack(s) restored`;
        }
        
        if (activeSubscriptions > 0) {
          successMessage += '\n• Active subscription restored';
        }

        Alert.alert('Purchases Restored!', successMessage, [{ text: 'OK' }]);
        return true;

      } else {
        Alert.alert(
          'No Purchases Found', 
          'No previous purchases were found to restore.\n\nMake sure you\'re signed in with the same Apple ID or Google account used for the original purchases.',
          [{ text: 'OK' }]
        );
        return false;
      }

    } catch (error) {
      debugLog('RESTORE_ERROR', 'Restore purchases failed', {
        message: error.message,
        code: error.code
      });

      let errorMessage = 'There was an error restoring your purchases.';
      let errorTitle = 'Restore Error';

      if (error.message.includes('timeout')) {
        errorTitle = 'Request Timeout';
        errorMessage = 'The restore request timed out. Please check your internet connection and try again.';
      } else if (error.code === Purchases.PURCHASES_ERROR_CODE.NETWORK_ERROR) {
        errorTitle = 'Network Error';
        errorMessage = 'Please check your internet connection and try again.';
      } else if (error.code === Purchases.PURCHASES_ERROR_CODE.STORE_PROBLEM) {
        errorTitle = 'Store Error';
        errorMessage = 'There was a problem connecting to the app store. Please try again later.';
      } else if (error.code === Purchases.PURCHASES_ERROR_CODE.CONFIGURATION_ERROR) {
        errorTitle = 'Configuration Error';
        errorMessage = 'There was a configuration error. Please contact support.';
      }

      Alert.alert(errorTitle, errorMessage, [{ text: 'OK' }]);
      return false;
    }
  }

  async isDaresPackAvailable(packId) {
    return await this.isPackAvailable(packId);
  }

  // Track achievements
  async trackPurchaseAchievements(productId) {
    try {
      if (productId === PRODUCT_IDS.SUBSCRIPTION_MONTHLY) {
        await this.trackAllPackAchievements();
        return;
      }

      const triviaPackId = Object.keys(PACK_TO_PRODUCT_MAP).find(
        packId => PACK_TO_PRODUCT_MAP[packId] === productId
      );
      if (triviaPackId) {
        await achievementTracker.trackPackPurchase(triviaPackId);
        return;
      }

      const daresPackId = Object.keys(DARES_TO_PRODUCT_MAP).find(
        packId => DARES_TO_PRODUCT_MAP[packId] === productId
      );
      if (daresPackId) {
        await achievementTracker.trackPackPurchase(daresPackId);
        return;
      }

      if (productId === PRODUCT_IDS.EVERYTHING_BUNDLE) {
        await this.trackAllPackAchievements();
        return;
      }
    } catch (error) {
      // Silently fail achievement tracking
    }
  }

  async trackAllPackAchievements() {
    try {
      for (const packId of Object.keys(PACK_TO_PRODUCT_MAP)) {
        await achievementTracker.trackPackPurchase(packId);
      }
      
      for (const packId of Object.keys(DARES_TO_PRODUCT_MAP)) {
        await achievementTracker.trackPackPurchase(packId);
      }
    } catch (error) {
      // Silently fail achievement tracking
    }
  }

  // Error handling
  handlePurchaseError(error) {
    if (error.code === Purchases.PURCHASES_ERROR_CODE.PURCHASES_NOT_ALLOWED) {
      Alert.alert(
        'Purchase Not Available', 
        Platform.OS === 'android' 
          ? 'In-app purchases are not available on this device.'
          : 'In-app purchases are not available on this device or in this region.',
        [{ text: 'OK' }]
      );
      return;
    }
    
    if (error.code === Purchases.PURCHASES_ERROR_CODE.NETWORK_ERROR) {
      Alert.alert('Network Error', 'Please check your internet connection and try again.', [{ text: 'OK' }]);
      return;
    }
    
    if (error.code === Purchases.PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED) {
      Alert.alert('Already Purchased', 'You already own this item.', [{ text: 'OK' }]);
      return;
    }
    
    if (error.code === Purchases.PURCHASES_ERROR_CODE.PAYMENT_PENDING) {
      Alert.alert('Payment Pending', 'Your payment is being processed.', [{ text: 'OK' }]);
      return;
    }
    
    Alert.alert('Purchase Error', error.message || 'An unexpected error occurred.', [{ text: 'OK' }]);
  }

  getSuccessMessage(productId) {
    if (productId === PRODUCT_IDS.SUBSCRIPTION_MONTHLY) {
      return 'Subscription activated! You now have full access to all content.';
    } else if (productId === PRODUCT_IDS.EVERYTHING_BUNDLE) {
      return 'Everything Bundle purchased! All content has been permanently unlocked.';
    } else {
      return 'Purchase successful! Your premium content has been unlocked.';
    }
  }

  // Legacy methods for compatibility - UPDATED WITH PROMO CODE INTEGRATION
  async purchaseProduct(productId) {
    return new Promise((resolve) => {
      this.purchaseProductWithCallback(productId, (result) => {
        resolve(result.success);
      });
    });
  }

  async isPackPurchased(packId) {
    // Get product ID from pack ID
    const productId = this.getProductIdFromPackId(packId);
    if (!productId) {
      return false;
    }
    
    // Use the updated isPurchased method which checks both RevenueCat and promo codes
    return await this.isPurchased(productId);
  }

  async isDaresPurchased(packId) {
    // Get product ID from dares pack ID
    const productId = DARES_TO_PRODUCT_MAP[packId];
    if (!productId) {
      return false;
    }
    
    // Use the updated isPurchased method which checks both RevenueCat and promo codes
    return await this.isPurchased(productId);
  }

  async getPurchasedPacks() {
    try {
      const availablePacks = [];
      
      const everythingAccess = await this.hasEverythingAccess();
      if (everythingAccess.hasAccess) {
        return Object.keys(PACK_TO_PRODUCT_MAP);
      }
      
      for (const packId of Object.keys(PACK_TO_PRODUCT_MAP)) {
        const productId = PACK_TO_PRODUCT_MAP[packId];
        
        // Check both RevenueCat and promo codes
        const isPurchased = await this.isPurchased(productId);
        if (isPurchased) {
          availablePacks.push(packId);
        }
      }
      
      return availablePacks;
    } catch (error) {
      console.warn('Error getting purchased packs:', error);
      return [];
    }
  }

  async getPurchasedDaresPacks() {
    try {
      const availableDaresPacks = [];
      
      const everythingAccess = await this.hasEverythingAccess();
      if (everythingAccess.hasAccess) {
        return Object.keys(DARES_TO_PRODUCT_MAP);
      }
      
      for (const packId of Object.keys(DARES_TO_PRODUCT_MAP)) {
        const productId = DARES_TO_PRODUCT_MAP[packId];
        
        // Check both RevenueCat and promo codes
        const isPurchased = await this.isPurchased(productId);
        if (isPurchased) {
          availableDaresPacks.push(packId);
        }
      }
      
      return availableDaresPacks;
    } catch (error) {
      console.warn('Error getting purchased dares packs:', error);
      return [];
    }
  }

  cleanup() {
    this.isInitialized = false;
    this.customerInfo = null;
    this.onPurchaseComplete = null;
    this.offeringsCache = null;
  }
}

const revenueCatManager = new RevenueCatManager();
export default revenueCatManager;
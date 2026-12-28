import { Platform, Alert } from 'react-native';
import Purchases from 'react-native-purchases';
import { achievementTracker } from './AchievementTracker';
import PromoCodeManager from './PromoCode';

const REVENUECAT_API_KEYS = {
  ios: 'appl_piWxkXLHAnCTDgDBmQSHJgcJyGB',
  android: 'goog_zSgzgNKozPBnqyBUEMJJdXJXxIa',
};

const debugLog = (category, message, data = null) => {
  const criticalCategories = ['PURCHASE_ERROR', 'RESTORE_ERROR', 'DEV_MOCK'];
  if (criticalCategories.includes(category)) {
    const timestamp = new Date().toISOString().split('T')[1].split('.')[0];
    console.log(`[${timestamp}] [${category}] ${message}`);
    if (data) console.log(`[${timestamp}] Details:`, JSON.stringify(data, null, 2));
  }
};

// Product IDs (Legacy 1.0.6 preserved + v1.1 Generic Consumables)
export const PRODUCT_IDS = {
  // v1.1 Generic $3.99 Consumables (no permanent RC entitlement attached)
  CONSUMABLE_TRIVIA_PACK: 'triviadare_trivia_pack_credit',
  CONSUMABLE_DARE_PACK: 'triviadare_dare_pack_credit',

  // Legacy 1.0.6 Per-Pack SKUs (DO NOT REMOVE — needed for Restore Purchases)
  PACK_HARRYPOTTER: Platform.select({ ios: 'HarryPotter1', android: 'harrypotter1' }),
  PACK_MARVELCINAMATICUNIVERSE: Platform.select({ ios: 'MarvelCinematicUniverse1', android: 'marvelcinematicuniverse1' }),
  PACK_STARWARS: Platform.select({ ios: 'StarWars1', android: 'starwars1' }),
  PACK_DISNEYANIMATEDMOVIES: Platform.select({ ios: 'DisneyAnimatedMovies1', android: 'disneyanimatedmovies1' }),
  PACK_THELORDOFTHERINGS: Platform.select({ ios: 'TheLordOfTheRings1', android: 'thelordoftherings1' }),
  PACK_PIXAR: Platform.select({ ios: 'Pixar1', android: 'pixar1' }),
  PACK_FRIENDS: Platform.select({ ios: 'Friends1', android: 'friends1' }),
  PACK_VIDEOGAMES: Platform.select({ ios: 'VideoGames1', android: 'videogames1' }),
  PACK_HOWIMETYOURMOTHER: Platform.select({ ios: 'HowIMetYourMother1', android: 'howimetyourmother1' }),
  PACK_THEOFFICE: Platform.select({ ios: 'TheOffice1', android: 'theoffice1' }),
  PACK_THEMEPARK: Platform.select({ ios: 'ThemePark1', android: 'themepark1' }),
  PACK_ANIME: Platform.select({ ios: 'Anime1', android: 'anime1' }),
  PACK_AREYOUSMARTERTHANA6THGRADER: Platform.select({ ios: 'AreYouSmarter1', android: 'areyousmarter1' }),
  PACK_HHNORLANDO: Platform.select({ ios: 'HnnOrlando1', android: 'hnnorlando1' }),
  PACK_TAYLORSWIFT: Platform.select({ ios: 'TaylorSwift1', android: 'taylorswift1' }),
  PACK_STUDIOGHIBLI: Platform.select({ ios: 'StudioGhibli1', android: 'studioghibli1' }),
  EVERYTHING_BUNDLE: Platform.select({ ios: 'EverythingBundle1', android: 'everythingbundle1' }),
  DARES_SPICY: Platform.select({ ios: 'DarePack3', android: 'darepack2' }),
  DARES_HOUSEPARTY: Platform.select({ ios: 'DarePack2', android: 'darepack3' }),
  DARES_COUPLES: Platform.select({ ios: 'DarePack1', android: 'darepack1' }),
  DARES_BAR: Platform.select({ ios: 'DarePack4', android: 'darepack4' }),
  SUBSCRIPTION_MONTHLY: Platform.select({ ios: 'TriviadareBase', android: 'trivia_dare_monthly' }),
};

export const PACK_TO_PRODUCT_MAP = {
  harrypotter: PRODUCT_IDS.PACK_HARRYPOTTER,
  marvelcinamaticuniverse: PRODUCT_IDS.PACK_MARVELCINAMATICUNIVERSE,
  starwars: PRODUCT_IDS.PACK_STARWARS,
  disneyanimatedmovies: PRODUCT_IDS.PACK_DISNEYANIMATEDMOVIES,
  thelordoftherings: PRODUCT_IDS.PACK_THELORDOFTHERINGS,
  pixar: PRODUCT_IDS.PACK_PIXAR,
  friends: PRODUCT_IDS.PACK_FRIENDS,
  videogames: PRODUCT_IDS.PACK_VIDEOGAMES,
  howimetyourmother: PRODUCT_IDS.PACK_HOWIMETYOURMOTHER,
  theoffice: PRODUCT_IDS.PACK_THEOFFICE,
  themepark: PRODUCT_IDS.PACK_THEMEPARK,
  anime: PRODUCT_IDS.PACK_ANIME,
  areyousmarterthana6thgrader: PRODUCT_IDS.PACK_AREYOUSMARTERTHANA6THGRADER,
  hhnorlando: PRODUCT_IDS.PACK_HHNORLANDO,
  taylorswift: PRODUCT_IDS.PACK_TAYLORSWIFT,
  studioghibli: PRODUCT_IDS.PACK_STUDIOGHIBLI,
};

export const DARES_TO_PRODUCT_MAP = {
  spicy: PRODUCT_IDS.DARES_SPICY,
  houseparty: PRODUCT_IDS.DARES_HOUSEPARTY,
  couples: PRODUCT_IDS.DARES_COUPLES,
  bar: PRODUCT_IDS.DARES_BAR,
};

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

// Reverse map: Legacy RC Entitlement -> canonical packId (for one-time migration)
export const ENTITLEMENT_TO_PACK_ID_MAP = {
  [ENTITLEMENTS.ANIME]: 'anime',
  [ENTITLEMENTS.FRIENDS]: 'friends',
  [ENTITLEMENTS.HARRY_POTTER]: 'harrypotter',
  [ENTITLEMENTS.MARVEL]: 'marvelcinamaticuniverse',
  [ENTITLEMENTS.STAR_WARS]: 'starwars',
  [ENTITLEMENTS.DISNEY]: 'disneyanimatedmovies',
  [ENTITLEMENTS.LORD_OF_RINGS]: 'thelordoftherings',
  [ENTITLEMENTS.PIXAR]: 'pixar',
  [ENTITLEMENTS.VIDEO_GAMES]: 'videogames',
  [ENTITLEMENTS.HOW_I_MET]: 'howimetyourmother',
  [ENTITLEMENTS.THE_OFFICE]: 'theoffice',
  [ENTITLEMENTS.THEME_PARK]: 'themepark',
  [ENTITLEMENTS.ARE_YOU_SMARTER]: 'areyousmarterthana6thgrader',
  [ENTITLEMENTS.HHN_ORLANDO]: 'hhnorlando',
  [ENTITLEMENTS.TAYLOR_SWIFT]: 'taylorswift',
  [ENTITLEMENTS.STUDIO_GHIBLI]: 'studioghibli',
  [ENTITLEMENTS.DARE_COUPLES]: 'couples',
  [ENTITLEMENTS.DARE_SPICY]: 'spicy',
  [ENTITLEMENTS.DARE_HOUSEPARTY]: 'houseparty',
  [ENTITLEMENTS.DARE_BAR]: 'bar',
};

export const getAllProductIds = () =>
  Object.values(PRODUCT_IDS).filter(
    (id) =>
      id !== PRODUCT_IDS.SUBSCRIPTION_MONTHLY &&
      id !== PRODUCT_IDS.CONSUMABLE_TRIVIA_PACK &&
      id !== PRODUCT_IDS.CONSUMABLE_DARE_PACK
  );

export const getAllSubscriptionIds = () => [PRODUCT_IDS.SUBSCRIPTION_MONTHLY];

class RevenueCatManager {
  constructor() {
    this.isInitialized = false;
    this.customerInfo = null;
    this.onPurchaseComplete = null;
    this.offeringsCache = null;

    // Local dev mock toggle — defaults to true in __DEV__ while sandbox accounts reactivate
    this.devMockPurchases = Boolean(__DEV__);

    this.PRODUCT_IDS = PRODUCT_IDS;
    this.PACK_TO_PRODUCT_MAP = PACK_TO_PRODUCT_MAP;
    this.DARES_TO_PRODUCT_MAP = DARES_TO_PRODUCT_MAP;
  }

  setDevMockPurchases(enabled) {
    if (!__DEV__) return;
    this.devMockPurchases = Boolean(enabled);
  }

  isDevMockEnabled() {
    return Boolean(__DEV__ && this.devMockPurchases);
  }

  async initialize(appUserId = null) {
    if (this.isInitialized) {
      if (appUserId) {
        await this.syncUserId(appUserId);
      }
      return true;
    }

    try {
      const apiKey = Platform.OS === 'ios' ? REVENUECAT_API_KEYS.ios : REVENUECAT_API_KEYS.android;
      if (!apiKey || apiKey.includes('YOUR_') || apiKey.includes('_HERE')) {
        debugLog('PURCHASE_ERROR', 'RevenueCat API key not configured');
        return false;
      }

      await Purchases.configure({ apiKey, appUserID: appUserId || undefined });
      Purchases.addCustomerInfoUpdateListener(this.handleCustomerInfoUpdate.bind(this));
      this.customerInfo = await Purchases.getCustomerInfo();

      try {
        this.offeringsCache = await Purchases.getOfferings();
      } catch {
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

  async syncUserId(uid) {
    if (!this.isInitialized || !uid) return;
    try {
      const { customerInfo } = await Purchases.logIn(uid);
      this.customerInfo = customerInfo;
    } catch (error) {
      debugLog('PURCHASE_ERROR', 'RevenueCat logIn sync failed', { error: error.message });
    }
  }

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

  /**
   * Returns all canonical packIds currently unlocked via legacy RevenueCat entitlements.
   * Used by FirebaseContext for the one-time v1.1 migration.
   */
  async getLegacyEntitlementPackIds() {
    try {
      if (!this.customerInfo) {
        if (!this.isInitialized) await this.initialize();
        if (this.isInitialized) {
          this.customerInfo = await Purchases.getCustomerInfo();
        }
      }
      if (!this.customerInfo?.entitlements?.active) return [];

      const activeKeys = Object.keys(this.customerInfo.entitlements.active);
      const packIds = new Set();

      for (const entitlementKey of activeKeys) {
        const mappedPackId = ENTITLEMENT_TO_PACK_ID_MAP[entitlementKey];
        if (mappedPackId) {
          packIds.add(mappedPackId);
        }
      }

      return Array.from(packIds);
    } catch {
      return [];
    }
  }

  /**
   * Unified v1.1 Access Check:
   * hasFullAccessEntitlement() || hasPromoUnlock(packId) || hasLegacyRCEntitlement(packId) || userUnlockedPacks.includes(packId)
   */
  async hasAccess(packId, userUnlockedPacks = []) {
    if (!packId) return false;

    // 1. Firebase canonical unlockedPacks
    if (Array.isArray(userUnlockedPacks) && userUnlockedPacks.includes(packId)) {
      return true;
    }

    // 2. Full access (Everything Bundle, Monthly Pass, or Everything Promo)
    const everything = await this.hasEverythingAccess();
    if (everything.hasAccess) return true;

    // 3. Legacy product / promo / RC entitlement check
    const legacyProductId = this.getProductIdFromPackId(packId);
    if (legacyProductId) {
      const purchased = await this.isPurchased(legacyProductId);
      if (purchased) return true;
    }

    return false;
  }

  /**
   * v1.1 Generic Consumable Purchase Flow (with __DEV__ mock loop)
   */
  async purchasePackCredit(packId, packType = 'trivia', options = {}) {
    const { uid, grantPackCallback, onComplete = () => {} } = options;
    const consumableProductId =
      packType === 'dares'
        ? PRODUCT_IDS.CONSUMABLE_DARE_PACK
        : PRODUCT_IDS.CONSUMABLE_TRIVIA_PACK;

    // Sign-in gate safety check
    if (!uid) {
      onComplete({ success: false, error: 'Sign-in required', requiresAuth: true });
      return false;
    }

    // __DEV__ Mock Purchase Loop
    if (this.isDevMockEnabled()) {
      debugLog('DEV_MOCK', `Simulating consumable purchase for ${packId} (${consumableProductId})`);
      await new Promise((resolve) => setTimeout(resolve, 600));

      const mockTxId = `mock_tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      try {
        if (typeof grantPackCallback === 'function') {
          const grantRes = await grantPackCallback({
            packId,
            productId: consumableProductId,
            store: 'mock_dev',
            transactionId: mockTxId,
            verifiedVia: 'dev_mock',
          });
          if (!grantRes?.success) {
            throw new Error(grantRes?.error || 'Failed to write mock unlock to Firebase');
          }
        }

        await achievementTracker.trackPackPurchase(packId).catch(() => {});
        onComplete({ success: true, packId, productId: consumableProductId, mock: true });
        Alert.alert('DEV Mock Unlock', `"${packId}" unlocked and saved to Firebase!`, [{ text: 'OK' }]);
        return true;
      } catch (err) {
        onComplete({ success: false, error: err.message, packId });
        Alert.alert('Mock Unlock Error', err.message);
        return false;
      }
    }

    // Live RevenueCat Consumable Purchase
    try {
      if (!this.isInitialized) {
        const ok = await this.initialize(uid);
        if (!ok) {
          onComplete({ success: false, error: 'RevenueCat not initialized' });
          return false;
        }
      }

      const offeringResult = await this.findPackageByOffering(consumableProductId);
      if (!offeringResult) {
        throw new Error(
          `Offering "${consumableProductId}" not found. Configure it in RevenueCat Dashboard.`
        );
      }

      const { customerInfo, transaction } = await Purchases.purchasePackage(offeringResult.package);
      this.customerInfo = customerInfo;

      const transactionId =
        transaction?.transactionIdentifier ||
        customerInfo?.nonSubscriptionTransactions?.slice(-1)?.[0]?.transactionIdentifier ||
        `rc_${Date.now()}`;

      if (typeof grantPackCallback === 'function') {
        const grantRes = await grantPackCallback({
          packId,
          productId: consumableProductId,
          store: Platform.OS === 'ios' ? 'app_store' : 'play_store',
          transactionId,
          verifiedVia: 'revenuecat_rest_api',
        });
        if (!grantRes?.success) {
          throw new Error(grantRes?.error || 'Server verification failed');
        }
      }

      await achievementTracker.trackPackPurchase(packId).catch(() => {});
      onComplete({ success: true, packId, productId: consumableProductId });
      Alert.alert('Purchase Successful!', 'Your premium pack has been permanently unlocked on your account.', [
        { text: 'OK' },
      ]);
      return true;
    } catch (error) {
      const isUserCancelled = error.code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED;
      if (!isUserCancelled) {
        debugLog('PURCHASE_ERROR', `Consumable purchase failed for ${packId}`, {
          error: error.message,
          code: error.code,
        });
        this.handlePurchaseError(error);
      }
      onComplete({
        success: false,
        error: error.message,
        cancelled: isUserCancelled,
        packId,
        productId: consumableProductId,
      });
      return false;
    }
  }

  async findPackageByOffering(offeringName) {
    try {
      const offerings = this.offeringsCache || (await Purchases.getOfferings());
      const offering = offerings.all[offeringName];
      if (!offering || offering.availablePackages.length === 0) return null;
      return { offering, package: offering.availablePackages[0] };
    } catch {
      return null;
    }
  }

  getProductIdFromPackId(packId) {
    return PACK_TO_PRODUCT_MAP[packId] || DARES_TO_PRODUCT_MAP[packId] || null;
  }

  getPackNameFromProductId(productId) {
    if (productId === PRODUCT_IDS.SUBSCRIPTION_MONTHLY) return 'Monthly Subscription';
    if (productId === PRODUCT_IDS.EVERYTHING_BUNDLE) return 'Everything Bundle';
    if (productId === PRODUCT_IDS.CONSUMABLE_TRIVIA_PACK) return '1 Premium Trivia Pack Unlock';
    if (productId === PRODUCT_IDS.CONSUMABLE_DARE_PACK) return '1 Premium Dare Pack Unlock';

    for (const [packId, mapProductId] of Object.entries(PACK_TO_PRODUCT_MAP)) {
      if (mapProductId === productId) return packId.charAt(0).toUpperCase() + packId.slice(1);
    }
    for (const [packId, mapProductId] of Object.entries(DARES_TO_PRODUCT_MAP)) {
      if (mapProductId === productId) return packId.charAt(0).toUpperCase() + packId.slice(1) + ' Dares';
    }
    return productId;
  }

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
          const message =
            everythingAccess.type === 'subscription'
              ? 'You already have an active subscription that includes this content.'
              : 'You already own the Everything Bundle that includes this content.';
          onComplete({ success: false, error: 'Already have access', cancelled: false });
          Alert.alert('Already Have Access', message, [{ text: 'OK' }]);
          return false;
        }
      }

      if (productId === PRODUCT_IDS.SUBSCRIPTION_MONTHLY) {
        return await this.purchaseSubscriptionViaOffering(productId, onComplete);
      }

      const offeringResult = await this.findPackageByOffering(productId);
      if (!offeringResult) {
        throw new Error(`Offering "${productId}" not found. Check RevenueCat Dashboard offerings configuration.`);
      }

      const { customerInfo } = await Purchases.purchasePackage(offeringResult.package);
      this.customerInfo = customerInfo;
      await this.trackPurchaseAchievements(productId);

      onComplete({ success: true, productId });
      Alert.alert('Purchase Successful!', this.getSuccessMessage(productId), [{ text: 'OK' }]);
      return true;
    } catch (error) {
      const isUserCancelled = error.code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED;
      if (!isUserCancelled) {
        debugLog('PURCHASE_ERROR', `${packName} purchase failed: ${error.message}`, {
          productId,
          error: error.message,
          code: error.code,
        });
        this.handlePurchaseError(error);
      }
      onComplete({ success: false, error: error.message, cancelled: isUserCancelled, productId });
      return false;
    }
  }

  async purchaseSubscriptionViaOffering(productId, onComplete) {
    const offerings = this.offeringsCache || (await Purchases.getOfferings());
    if (!offerings?.current?.availablePackages) {
      throw new Error('No subscription offerings available');
    }

    const monthlyPackage = offerings.current.availablePackages.find(
      (pkg) => pkg.packageType === 'MONTHLY' || pkg.storeProduct?.identifier === productId
    );
    if (!monthlyPackage) throw new Error('Monthly subscription package not found');

    const { customerInfo } = await Purchases.purchasePackage(monthlyPackage);
    this.customerInfo = customerInfo;
    await this.trackPurchaseAchievements(productId);

    onComplete({ success: true, productId });
    Alert.alert('Subscription Activated!', 'You now have full access to all content.', [{ text: 'OK' }]);
    return true;
  }

  async isPurchased(productId) {
    try {
      const isPromoUnlocked = await PromoCodeManager.isProductUnlocked(productId);
      if (isPromoUnlocked) return true;

      const isEverythingBundlePromoUnlocked = await PromoCodeManager.isProductUnlocked(
        PRODUCT_IDS.EVERYTHING_BUNDLE
      );
      if (isEverythingBundlePromoUnlocked) return true;

      if (!this.customerInfo) {
        if (!this.isInitialized) await this.initialize();
        if (this.isInitialized) {
          this.customerInfo = await Purchases.getCustomerInfo();
        }
      }
      if (!this.customerInfo) return false;

      if (this.customerInfo.entitlements.active[ENTITLEMENTS.FULL_ACCESS]) return true;

      const individualEntitlement = PRODUCT_TO_ENTITLEMENT_MAP[productId];
      if (individualEntitlement && this.customerInfo.entitlements.active[individualEntitlement]) {
        return true;
      }

      const hasActiveSubscription = this.customerInfo.activeSubscriptions.includes(productId);
      const hasNonSubscriptionTransaction = this.customerInfo.nonSubscriptionTransactions.some(
        (t) => t.productId === productId
      );
      return hasActiveSubscription || hasNonSubscriptionTransaction;
    } catch {
      try {
        if (await PromoCodeManager.isProductUnlocked(productId)) return true;
        return await PromoCodeManager.isProductUnlocked(PRODUCT_IDS.EVERYTHING_BUNDLE);
      } catch {
        return false;
      }
    }
  }

  async hasEverythingAccess() {
    try {
      const isEverythingBundlePromoUnlocked = await PromoCodeManager.isProductUnlocked(
        PRODUCT_IDS.EVERYTHING_BUNDLE
      );
      if (isEverythingBundlePromoUnlocked) {
        return { hasAccess: true, method: 'promo', source: 'Everything Bundle Promo Code', type: 'bundle' };
      }

      if (!this.customerInfo) {
        if (!this.isInitialized) await this.initialize();
        if (this.isInitialized) {
          this.customerInfo = await Purchases.getCustomerInfo();
        }
      }
      if (!this.customerInfo?.entitlements?.active?.[ENTITLEMENTS.FULL_ACCESS]) {
        return { hasAccess: false, method: null, source: null };
      }

      const hasActiveSubscription = this.customerInfo.activeSubscriptions.includes(
        PRODUCT_IDS.SUBSCRIPTION_MONTHLY
      );
      const hasBundlePurchase = this.customerInfo.nonSubscriptionTransactions.some(
        (t) => t.productId === PRODUCT_IDS.EVERYTHING_BUNDLE
      );

      if (hasBundlePurchase) {
        return { hasAccess: true, method: 'bundle', source: 'Everything Bundle', type: 'bundle' };
      }
      if (hasActiveSubscription) {
        return { hasAccess: true, method: 'subscription', source: 'Active Monthly Subscription', type: 'subscription' };
      }
      return { hasAccess: true, method: 'unknown', source: 'Unknown (check configuration)', type: 'unknown' };
    } catch {
      return { hasAccess: false, method: null, source: null };
    }
  }

  async isPackAvailable(packId, userUnlockedPacks = []) {
    const everythingAccess = await this.hasEverythingAccess();
    if (everythingAccess.hasAccess) {
      return { isAvailable: true, method: everythingAccess.method, source: everythingAccess.source };
    }

    if (Array.isArray(userUnlockedPacks) && userUnlockedPacks.includes(packId)) {
      return { isAvailable: true, method: 'firebase_entitlement', source: 'Account Unlock' };
    }

    const productId = this.getProductIdFromPackId(packId);
    if (!productId) {
      return { isAvailable: false, method: null, source: null };
    }

    const isPromoUnlocked = await PromoCodeManager.isProductUnlocked(productId);
    if (isPromoUnlocked) {
      const unlockedProducts = await PromoCodeManager.getUnlockedProducts();
      const productInfo = unlockedProducts.find((p) => p.productId === productId);
      return {
        isAvailable: true,
        method: 'promo',
        source: `Promo Code: ${productInfo?.codeUsed || 'Unknown'}`,
        codeType: productInfo?.codeType,
        unlockedAt: productInfo?.unlockedAt,
      };
    }

    if (await this.isPurchased(productId)) {
      return { isAvailable: true, method: 'purchase', source: 'Individual Purchase' };
    }

    return { isAvailable: false, method: null, source: null };
  }

  async getSubscriptionStatus() {
    try {
      if (!this.customerInfo) {
        if (!this.isInitialized) await this.initialize();
        if (this.isInitialized) this.customerInfo = await Purchases.getCustomerInfo();
      }
      const fullAccessEntitlement = this.customerInfo?.entitlements?.active?.[ENTITLEMENTS.FULL_ACCESS];
      const hasActiveSubscription = (this.customerInfo?.activeSubscriptions?.length || 0) > 0;

      if (!fullAccessEntitlement || !hasActiveSubscription) {
        return { hasSubscription: false, isActive: false, expiryDate: null, daysRemaining: 0 };
      }

      const expiryDate = fullAccessEntitlement.expirationDate
        ? new Date(fullAccessEntitlement.expirationDate)
        : null;
      const now = new Date();
      const isActive = expiryDate ? now < expiryDate : false;
      const daysRemaining = isActive && expiryDate ? Math.ceil((expiryDate - now) / (1000 * 60 * 60 * 24)) : 0;

      return {
        hasSubscription: true,
        isActive,
        expiryDate: expiryDate?.toISOString() || null,
        purchaseDate: fullAccessEntitlement.originalPurchaseDate || null,
        daysRemaining,
        autoRenew: fullAccessEntitlement.willRenew !== false,
        lastValidationDate: new Date().toISOString(),
      };
    } catch {
      return { hasSubscription: false, isActive: false, expiryDate: null, daysRemaining: 0 };
    }
  }

  async restorePurchases() {
    try {
      if (!this.isInitialized) {
        const initResult = await this.initialize();
        if (!initResult) {
          Alert.alert('Service Unavailable', 'Cannot restore purchases at this time.', [{ text: 'OK' }]);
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
      if (newEntitlements.length > 0 || newTransactions > 0) {
        if (this.onPurchaseComplete) this.onPurchaseComplete();
        return true;
      }
      return false;
    } catch (error) {
      debugLog('RESTORE_ERROR', 'Restore purchases failed', { message: error.message, code: error.code });
      return false;
    }
  }

  async isDaresPackAvailable(packId, userUnlockedPacks = []) {
    return await this.isPackAvailable(packId, userUnlockedPacks);
  }

  async trackPurchaseAchievements(productId) {
    try {
      if (productId === PRODUCT_IDS.SUBSCRIPTION_MONTHLY || productId === PRODUCT_IDS.EVERYTHING_BUNDLE) {
        await this.trackAllPackAchievements();
        return;
      }
      const triviaPackId = Object.keys(PACK_TO_PRODUCT_MAP).find((id) => PACK_TO_PRODUCT_MAP[id] === productId);
      if (triviaPackId) {
        await achievementTracker.trackPackPurchase(triviaPackId);
        return;
      }
      const daresPackId = Object.keys(DARES_TO_PRODUCT_MAP).find((id) => DARES_TO_PRODUCT_MAP[id] === productId);
      if (daresPackId) await achievementTracker.trackPackPurchase(daresPackId);
    } catch {
      // Silent fail
    }
  }

  async trackAllPackAchievements() {
    try {
      for (const packId of Object.keys(PACK_TO_PRODUCT_MAP)) await achievementTracker.trackPackPurchase(packId);
      for (const packId of Object.keys(DARES_TO_PRODUCT_MAP)) await achievementTracker.trackPackPurchase(packId);
    } catch {
      // Silent fail
    }
  }

  handlePurchaseError(error) {
    if (error.code === Purchases.PURCHASES_ERROR_CODE.PURCHASES_NOT_ALLOWED) {
      Alert.alert('Purchase Not Available', 'In-app purchases are not available on this device.', [{ text: 'OK' }]);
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
    }
    if (productId === PRODUCT_IDS.EVERYTHING_BUNDLE) {
      return 'Everything Bundle purchased! All content has been permanently unlocked.';
    }
    return 'Purchase successful! Your premium content has been unlocked.';
  }

  async purchaseProduct(productId) {
    return new Promise((resolve) => {
      this.purchaseProductWithCallback(productId, (result) => resolve(result.success));
    });
  }

  async isPackPurchased(packId, userUnlockedPacks = []) {
    return await this.hasAccess(packId, userUnlockedPacks);
  }

  async isDaresPurchased(packId, userUnlockedPacks = []) {
    return await this.hasAccess(packId, userUnlockedPacks);
  }

  async getPurchasedPacks(userUnlockedPacks = []) {
    try {
      const everythingAccess = await this.hasEverythingAccess();
      if (everythingAccess.hasAccess) return Object.keys(PACK_TO_PRODUCT_MAP);

      const available = new Set(Array.isArray(userUnlockedPacks) ? userUnlockedPacks : []);
      for (const packId of Object.keys(PACK_TO_PRODUCT_MAP)) {
        if (!available.has(packId) && (await this.isPurchased(PACK_TO_PRODUCT_MAP[packId]))) {
          available.add(packId);
        }
      }
      return Array.from(available);
    } catch {
      return Array.isArray(userUnlockedPacks) ? userUnlockedPacks : [];
    }
  }

  async getPurchasedDaresPacks(userUnlockedPacks = []) {
    try {
      const everythingAccess = await this.hasEverythingAccess();
      if (everythingAccess.hasAccess) return Object.keys(DARES_TO_PRODUCT_MAP);

      const available = new Set(Array.isArray(userUnlockedPacks) ? userUnlockedPacks : []);
      for (const packId of Object.keys(DARES_TO_PRODUCT_MAP)) {
        if (!available.has(packId) && (await this.isPurchased(DARES_TO_PRODUCT_MAP[packId]))) {
          available.add(packId);
        }
      }
      return Array.from(available);
    } catch {
      return Array.isArray(userUnlockedPacks) ? userUnlockedPacks : [];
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
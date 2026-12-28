import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import revenueCatManager, { PACK_TO_PRODUCT_MAP } from './RevenueCatManager';
import packService, { BUNDLED_CATALOG } from '../Services/PackService';

export const DIFFICULTIES = ['easy'];

const PACK_VISIBILITY_CONFIG = {
  entertainment: { hide: false },
  science: { hide: false },
  history: { hide: false },
  sports: { hide: false },
  art: { hide: false },
  geography: { hide: false },
  music: { hide: false },
  technology: { hide: false },
  harrypotter: { hide: false },
  marvelcinamaticuniverse: { hide: false },
  starwars: { hide: false },
  disneyanimatedmovies: { hide: false },
  thelordoftherings: { hide: false },
  pixar: { hide: false },
  friends: { hide: false },
  videogames: { hide: false },
  howimetyourmother: { hide: false },
  theoffice: { hide: false },
  themepark: { hide: 'coming_soon' },
  anime: { hide: false },
  areyousmarterthana6thgrader: { hide: false },
  hhnorlando: { hide: false },
  taylorswift: { hide: 'coming_soon' },
  studioghibli: { hide: 'coming_soon' },
};

const CACHE_CONFIG = {
  expirationTime: Platform.OS === 'android' ? 1000 * 60 * 120 : 1000 * 60 * 60,
  cachePrefix: 'trivia_cache_',
};

// Synchronous fallback catalog derived from PackService's bundled list
export const TRIVIA_PACKS = {
  Basic: BUNDLED_CATALOG.filter((p) => p.packType === 'trivia' && p.tier === 'Basic'),
  Premium: BUNDLED_CATALOG.filter((p) => p.packType === 'trivia' && p.tier === 'Premium'),
};

/**
 * Async v1.1 helper: returns live Basic + Premium trivia packs merged with OTA manifest.
 */
export const getDynamicTriviaPacks = async () => {
  const allTrivia = await packService.getAvailablePacks({ packType: 'trivia' });
  return {
    Basic: allTrivia.filter((p) => p.tier === 'Basic' || p.isPaid === false),
    Premium: allTrivia.filter((p) => p.tier === 'Premium' || p.isPaid === true),
  };
};

const FEATURED_ROTATION = {
  rotationInterval: 1000 * 60 * 60 * 24 * 3,

  async getFeaturedPacks() {
    try {
      const manualOverrideJson = await AsyncStorage.getItem('trivia_featured_override');
      if (manualOverrideJson) {
        const override = JSON.parse(manualOverrideJson);
        if (override.expiryDate && new Date(override.expiryDate) > new Date()) {
          return override.featuredPacks;
        }
        await AsyncStorage.removeItem('trivia_featured_override');
      }
      return this.calculateTimeFeaturedPacks();
    } catch {
      return ['harrypotter', 'marvelcinamaticuniverse'];
    }
  },

  calculateTimeFeaturedPacks() {
    const premiumPackIds = TRIVIA_PACKS.Premium.filter((p) => p.enabled !== false).map((p) => p.id);
    if (premiumPackIds.length < 2) return premiumPackIds;
    const now = Date.now();
    const cyclePosition = Math.floor(now / this.rotationInterval) % Math.floor(premiumPackIds.length / 2);
    return [premiumPackIds[cyclePosition * 2], premiumPackIds[cyclePosition * 2 + 1]];
  },

  async setFeaturedPacksOverride(packIds, durationDays = 7) {
    try {
      const expiryDate = new Date();
      expiryDate.setDate(expiryDate.getDate() + durationDays);
      await AsyncStorage.setItem(
        'trivia_featured_override',
        JSON.stringify({ featuredPacks: packIds, expiryDate: expiryDate.toISOString() })
      );
      return true;
    } catch {
      return false;
    }
  },

  async clearFeaturedPacksOverride() {
    try {
      await AsyncStorage.removeItem('trivia_featured_override');
      return true;
    } catch {
      return false;
    }
  },
};

const BetaSystem = {
  async setBetaMode(enabled) {
    try {
      await AsyncStorage.setItem('trivia_beta_mode', JSON.stringify({ enabled }));
      return true;
    } catch {
      return false;
    }
  },

  async isBetaMode() {
    try {
      const betaJson = await AsyncStorage.getItem('trivia_beta_mode');
      if (!betaJson) return false;
      return JSON.parse(betaJson).enabled === true;
    } catch {
      return false;
    }
  },

  async getUnlockedPacks(userUnlockedPacks = []) {
    if (await this.isBetaMode()) {
      const dynamic = await getDynamicTriviaPacks();
      return dynamic.Premium.map((p) => p.id);
    }
    try {
      if (!revenueCatManager.isInitialized) await revenueCatManager.initialize();
      return await revenueCatManager.getPurchasedPacks(userUnlockedPacks);
    } catch {
      return Array.isArray(userUnlockedPacks) ? userUnlockedPacks : [];
    }
  },

  async isPackUnlocked(packId, userUnlockedPacks = []) {
    const isBasic = TRIVIA_PACKS.Basic.some((p) => p.id === packId);
    if (isBasic) return true;
    if (await this.isBetaMode()) return true;

    try {
      return await revenueCatManager.hasAccess(packId, userUnlockedPacks);
    } catch {
      return Array.isArray(userUnlockedPacks) && userUnlockedPacks.includes(packId);
    }
  },

  async shouldShowPack(packId, userUnlockedPacks = []) {
    const config = PACK_VISIBILITY_CONFIG[packId];
    if (!config || config.hide === false || config.hide === 'coming_soon') return true;
    if (config.hide === true) return await this.isPackUnlocked(packId, userUnlockedPacks);
    return true;
  },

  async isPackComingSoon(packId) {
    const config = PACK_VISIBILITY_CONFIG[packId];
    if (config?.hide === 'coming_soon') return true;
    const allTrivia = await packService.getAvailablePacks({ packType: 'trivia' });
    const match = allTrivia.find((p) => p.id === packId);
    return Boolean(match && (match.hide === 'coming_soon' || match.enabled === false));
  },
};

const PackCache = {
  async set(key, data) {
    try {
      await AsyncStorage.setItem(
        `${CACHE_CONFIG.cachePrefix}${key}`,
        JSON.stringify({ timestamp: Date.now(), data })
      );
    } catch {
      // Silent fail
    }
  },

  async get(key) {
    try {
      const cached = await AsyncStorage.getItem(`${CACHE_CONFIG.cachePrefix}${key}`);
      if (!cached) return null;
      const { timestamp, data } = JSON.parse(cached);
      if (Date.now() - timestamp > CACHE_CONFIG.expirationTime) {
        await AsyncStorage.removeItem(`${CACHE_CONFIG.cachePrefix}${key}`);
        return null;
      }
      return data;
    } catch {
      return null;
    }
  },

  async clear() {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter((k) => k.startsWith(CACHE_CONFIG.cachePrefix));
      if (cacheKeys.length > 0) await AsyncStorage.multiRemove(cacheKeys);
    } catch {
      // Silent fail
    }
  },
};

export const checkPremiumPackAvailability = async (packId, userUnlockedPacks = []) =>
  await BetaSystem.isPackUnlocked(packId, userUnlockedPacks);

export const shouldShowPack = async (packId, userUnlockedPacks = []) =>
  await BetaSystem.shouldShowPack(packId, userUnlockedPacks);

export const isPackComingSoon = async (packId) => await BetaSystem.isPackComingSoon(packId);

export const getPackStatistics = async (packId) => {
  const stats = {
    total: 0,
    byDifficulty: {},
    usedQuestions: {},
    completionRates: {},
    unusedQuestions: {},
  };

  try {
    const usedQuestionsData = await AsyncStorage.getItem(`${packId}_used`);
    const usedQuestions = usedQuestionsData ? JSON.parse(usedQuestionsData) : {};
    const usedCount = Object.keys(usedQuestions).length;
    stats.usedQuestions.easy = usedCount;

    const result = await packService.loadDeck(packId, 'trivia');
    if (result.success && Array.isArray(result.data)) {
      const totalQuestions = result.data.length;
      stats.byDifficulty.easy = totalQuestions;
      stats.total = totalQuestions;
      stats.unusedQuestions.easy = Math.max(0, totalQuestions - usedCount);
      stats.completionRates.easy = totalQuestions > 0 ? (usedCount / totalQuestions) * 100 : 0;
    }
  } catch {
    // Return empty stats
  }

  return stats;
};

export const checkPackAvailability = async (pack, userUnlockedPacks = []) => {
  try {
    const [deckResult, stats, isUnlocked, shouldShow, isComingSoon] = await Promise.all([
      packService.loadDeck(pack.id, 'trivia'),
      getPackStatistics(pack.id),
      BetaSystem.isPackUnlocked(pack.id, userUnlockedPacks),
      BetaSystem.shouldShowPack(pack.id, userUnlockedPacks),
      BetaSystem.isPackComingSoon(pack.id),
    ]);

    const total = deckResult.success ? deckResult.data.length : 0;

    return {
      isAvailable: deckResult.success,
      availableDifficulties: ['easy'],
      questionCounts: { total, byDifficulty: { easy: total } },
      validationErrors: deckResult.success ? [] : [deckResult.error || 'Pack unavailable'],
      purchased: isUnlocked,
      shouldShow,
      isComingSoon,
      price: isUnlocked ? null : pack.defaultPrice || '$3.99',
      visibilityReason: shouldShow
        ? isComingSoon
          ? 'coming_soon'
          : isUnlocked
            ? 'unlocked'
            : 'configured_visible'
        : 'hidden_by_config',
      stats,
    };
  } catch (error) {
    return {
      isAvailable: false,
      availableDifficulties: [],
      questionCounts: { total: 0, byDifficulty: {} },
      validationErrors: [error.message || 'Unknown error checking availability'],
      stats: { total: 0, byDifficulty: {}, usedQuestions: {} },
      purchased: false,
      shouldShow: !PACK_VISIBILITY_CONFIG[pack.id]?.hide,
      isComingSoon: false,
      price: pack.defaultPrice || '$3.99',
      visibilityReason: 'error_fallback',
    };
  }
};

export const getVisiblePacks = async (packs, userUnlockedPacks = []) => {
  const visiblePacks = [];
  for (const pack of packs) {
    const availability = await checkPackAvailability(pack, userUnlockedPacks);
    if (availability.shouldShow) {
      visiblePacks.push({ ...pack, availability });
    }
  }
  return visiblePacks;
};

/**
 * Loads questions for a pack by name or packId via PackService (OTA cache -> bundled fallback).
 */
export const loadPackQuestions = async (packNameOrId, difficulty = 'easy', userUnlockedPacks = []) => {
  try {
    const allTrivia = await packService.getAvailablePacks({ packType: 'trivia' });
    const pack = allTrivia.find(
      (p) => p.id === packNameOrId || p.name === packNameOrId
    );

    if (!pack) {
      throw new Error(`Pack "${packNameOrId}" not found`);
    }

    const isPremium = pack.tier === 'Premium' || pack.isPaid === true;
    if (isPremium) {
      const isUnlocked = await BetaSystem.isPackUnlocked(pack.id, userUnlockedPacks);
      if (!isUnlocked) {
        return {
          success: false,
          data: [],
          error: 'This premium pack requires purchase or unlock code',
          source: null,
          requiresPurchase: true,
        };
      }
    }

    const result = await packService.loadDeck(pack.id, 'trivia');
    if (!result.success) {
      throw new Error(result.error || 'Failed to load pack questions');
    }

    return {
      success: true,
      data: result.data,
      error: null,
      source: result.source,
    };
  } catch (error) {
    return {
      success: false,
      data: [],
      error: error.message || 'Unknown error loading questions',
      source: null,
    };
  }
};

export const markQuestionAsUsed = async (packId, questionId) => {
  try {
    const storageKey = `${packId}_used`;
    const usedQuestionsData = await AsyncStorage.getItem(storageKey);
    const usedQuestions = usedQuestionsData ? JSON.parse(usedQuestionsData) : {};
    usedQuestions[questionId] = true;
    await AsyncStorage.setItem(storageKey, JSON.stringify(usedQuestions));
    return true;
  } catch {
    return false;
  }
};

export const resetPackProgress = async (packId) => {
  try {
    await AsyncStorage.removeItem(`${packId}_used`);
    return true;
  } catch {
    return false;
  }
};

export const getFeaturedPacks = async () => await FEATURED_ROTATION.getFeaturedPacks();
export const setFeaturedPacksOverride = async (packIds, durationDays = 7) =>
  await FEATURED_ROTATION.setFeaturedPacksOverride(packIds, durationDays);
export const clearFeaturedPacksOverride = async () =>
  await FEATURED_ROTATION.clearFeaturedPacksOverride();

export const setBetaMode = async (enabled) => await BetaSystem.setBetaMode(enabled);
export const isBetaMode = async () => await BetaSystem.isBetaMode();
export const getUnlockedPacks = async (userUnlockedPacks = []) =>
  await BetaSystem.getUnlockedPacks(userUnlockedPacks);
export const isPackPurchased = async (packId, userUnlockedPacks = []) =>
  await BetaSystem.isPackUnlocked(packId, userUnlockedPacks);

export const purchasePack = async (packId) => {
  if (!revenueCatManager.isInitialized) await revenueCatManager.initialize();
  const productId = PACK_TO_PRODUCT_MAP[packId];
  if (!productId) return { success: false, error: 'Invalid pack ID' };
  try {
    const result = await revenueCatManager.purchaseProduct(productId);
    return { success: result, error: result ? null : 'Purchase failed' };
  } catch (error) {
    return { success: false, error: error.message || 'Unknown error during purchase' };
  }
};

export const restorePurchases = async () => {
  if (!revenueCatManager.isInitialized) await revenueCatManager.initialize();
  try {
    const result = await revenueCatManager.restorePurchases();
    return { success: result, error: result ? null : 'No purchases to restore' };
  } catch (error) {
    return { success: false, error: error.message || 'Unknown error restoring purchases' };
  }
};

export const debugPackVisibility = async () => {
  if (!__DEV__) return;
  const allPacks = [...TRIVIA_PACKS.Basic, ...TRIVIA_PACKS.Premium];
  for (const pack of allPacks) {
    await BetaSystem.shouldShowPack(pack.id);
  }
};

export default {
  DIFFICULTIES,
  TRIVIA_PACKS,
  getDynamicTriviaPacks,
  checkPackAvailability,
  checkPremiumPackAvailability,
  shouldShowPack,
  isPackComingSoon,
  getVisiblePacks,
  getPackStatistics,
  loadPackQuestions,
  markQuestionAsUsed,
  resetPackProgress,
  getFeaturedPacks,
  setFeaturedPacksOverride,
  clearFeaturedPacksOverride,
  setBetaMode,
  isBetaMode,
  getUnlockedPacks,
  isPackPurchased,
  purchasePack,
  restorePurchases,
  debugPackVisibility,
};

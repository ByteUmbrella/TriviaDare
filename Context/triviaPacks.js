import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import revenueCatManager, { PACK_TO_PRODUCT_MAP } from './RevenueCatManager';
import PromoCodeManager from './PromoCode';

const getGenericPacks = () => ({
  entertainment: {
    easy: require('../Packs/TriviaDare/GenericPacks/Entertainmenteasy.json'),
  },
  science: {
    easy: require('../Packs/TriviaDare/GenericPacks/Scienceeasy.json'),
  },
  history: {
    easy: require('../Packs/TriviaDare/GenericPacks/Historyeasy.json'),
  },
  sports: {
    easy: require('../Packs/TriviaDare/GenericPacks/Sportseasy.json'),
  },
  art: {
    easy: require('../Packs/TriviaDare/GenericPacks/Arteasy.json'),
  },
  geography: {
    easy: require('../Packs/TriviaDare/GenericPacks/Geographyeasy.json'),
  },
  music: {
    easy: require('../Packs/TriviaDare/GenericPacks/Musiceasy.json'),
  },
  technology: {
    easy: require('../Packs/TriviaDare/GenericPacks/Technologyeasy.json'),
  }
});

const getPremiumPacks = () => ({
  harrypotter: {
    easy: require('../Packs/TriviaDare/PremiumPacks/harrypottereasy.json'),
  },
  friends: {
    easy: require('../Packs/TriviaDare/PremiumPacks/friendseasy.json'),
  },
  starwars: {
    easy: require('../Packs/TriviaDare/PremiumPacks/starwarseasy.json'),
  },
  disneyanimatedmovies: {
    easy: require('../Packs/TriviaDare/PremiumPacks/disneyanimatedmovieseasy.json'),
  },
  thelordoftherings: {
    easy: require('../Packs/TriviaDare/PremiumPacks/thelordoftheringseasy.json'),
  },
  pixar: {
    easy: require('../Packs/TriviaDare/PremiumPacks/pixareasy.json'),
  },
  videogames: {
    easy: require('../Packs/TriviaDare/PremiumPacks/videogameseasy.json'),
  },
  howimetyourmother: {
    easy: require('../Packs/TriviaDare/PremiumPacks/howimetyourmothereasy.json'),
  },
  theoffice: {
    easy: require('../Packs/TriviaDare/PremiumPacks/theofficeeasy.json'),
  },
  themepark: {
    easy: require('../Packs/TriviaDare/PremiumPacks/themeparkeasy.json'),
  },
  marvelcinamaticuniverse: {
    easy: require('../Packs/TriviaDare/PremiumPacks/marvelcinamaticuniverseeasy.json'),
  },
  anime: {
    easy: require('../Packs/TriviaDare/PremiumPacks/anime.json'),
  },
  areyousmarterthana6thgrader: {
    easy: require('../Packs/TriviaDare/PremiumPacks/areyousmarterthana6thgrader.json'),
  },
  hhnorlando: {
    easy: require('../Packs/TriviaDare/PremiumPacks/hhnorlando.json'),
  },
  taylorswift: {
    easy: require('../Packs/TriviaDare/PremiumPacks/taylorswift.json'),
  },
  studioghibli: {
    easy: require('../Packs/TriviaDare/PremiumPacks/studioghibli.json'),
  }
});

const PACK_VISIBILITY_CONFIG = {
  'entertainment': { hide: false },
  'science': { hide: false },
  'history': { hide: false },
  'sports': { hide: false },
  'art': { hide: false },
  'geography': { hide: false },
  'music': { hide: false },
  'technology': { hide: false },
  'harrypotter': { hide: false },
  'marvelcinamaticuniverse': { hide: false },
  'starwars': { hide: false },
  'disneyanimatedmovies': { hide: false },
  'thelordoftherings': { hide: false },
  'pixar': { hide: false },
  'friends': { hide: false },
  'videogames': { hide: false },
  'howimetyourmother': { hide: false },
  'theoffice': { hide: false },
  'themepark': { hide: "coming_soon" },
  'anime': { hide: false },
  'areyousmarterthana6thgrader': { hide: false },
  'hhnorlando': { hide: false },
  'taylorswift': { hide: "coming_soon" },
  'studioghibli': { hide: "coming_soon" },
};

export const DIFFICULTIES = ['easy'];

const CACHE_CONFIG = {
  expirationTime: Platform.OS === 'android' ? 1000 * 60 * 120 : 1000 * 60 * 60,
  cachePrefix: 'trivia_cache_',
  chunkSize: Platform.OS === 'android' ? 50 : 100,
};

const QUESTION_SCHEMA = {
  requiredFields: [
    'Question ID',
    'Question Text',
    'Option A',
    'Option B',
    'Option C',
    'Option D',
    'Correct Answer',
    'Difficulty'
  ],
  correctAnswerOptions: ['Option A', 'Option B', 'Option C', 'Option D'],
  difficultyOptions: ['Easy', 'Medium', 'Hard', 'Impossible']
};

const ErrorTypes = {
  FILE_NOT_FOUND: 'FILE_NOT_FOUND',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  MALFORMED_JSON: 'MALFORMED_JSON',
  CACHE_ERROR: 'CACHE_ERROR',
  UNKNOWN_ERROR: 'UNKNOWN_ERROR'
};

const DEFAULT_PRICES = {
  'harrypotter': '$3.99',
  'marvelcinamaticuniverse': '$3.99',
  'starwars': '$3.99',
  'disneyanimatedmovies': '$3.99',
  'thelordoftherings': '$3.99',
  'pixar': '$3.99',
  'friends': '$3.99',
  'videogames': '$3.99',
  'howimetyourmother': '$3.99',
  'theoffice': '$3.99',
  'themepark': '$3.99',
  'anime': '$3.99',
  'areyousmarterthana6thgrader': '$3.99',
  'hhnorlando': '$3.99',
  'taylorswift': '$3.99',
  'studioghibli': '$3.99',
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
        } else {
          await AsyncStorage.removeItem('trivia_featured_override');
        }
      }
      
      return this.calculateTimeFeaturedPacks();
    } catch (error) {
      return ['harrypotter', 'marvelcinamaticuniverse'];
    }
  },
  
  calculateTimeFeaturedPacks() {
    const premiumPackIds = TRIVIA_PACKS.Premium.map(pack => pack.id);
    const now = new Date().getTime();
    const cyclePosition = Math.floor(now / this.rotationInterval) % Math.floor(premiumPackIds.length / 2);
    
    return [
      premiumPackIds[cyclePosition * 2],
      premiumPackIds[cyclePosition * 2 + 1]
    ];
  },
  
  async setFeaturedPacksOverride(packIds, durationDays = 7) {
    try {
      const expiryDate = new Date();
      expiryDate.setDate(expiryDate.getDate() + durationDays);
      
      const override = {
        featuredPacks: packIds,
        expiryDate: expiryDate.toISOString()
      };
      
      await AsyncStorage.setItem('trivia_featured_override', JSON.stringify(override));
      return true;
    } catch (error) {
      return false;
    }
  },
  
  async clearFeaturedPacksOverride() {
    try {
      await AsyncStorage.removeItem('trivia_featured_override');
      return true;
    } catch (error) {
      return false;
    }
  }
};

const BetaSystem = {
  async setBetaMode(enabled) {
    try {
      await AsyncStorage.setItem('trivia_beta_mode', JSON.stringify({ enabled }));
      return true;
    } catch (error) {
      return false;
    }
  },
  
  async isBetaMode() {
    try {
      const betaJson = await AsyncStorage.getItem('trivia_beta_mode');
      if (!betaJson) return false;
      
      const beta = JSON.parse(betaJson);
      return beta.enabled === true;
    } catch (error) {
      return false;
    }
  },
  
  async getUnlockedPacks() {
    const isBeta = await this.isBetaMode();
    
    if (isBeta) {
      return TRIVIA_PACKS.Premium.map(pack => pack.id);
    }
    
    let unlockedPacks = [];
    
    try {
      if (!revenueCatManager.isInitialized) {
        await revenueCatManager.initialize();
      }
      
      const purchasedPacks = await revenueCatManager.getPurchasedPacks();
      unlockedPacks = [...purchasedPacks];
    } catch (error) {
    }
    
    return unlockedPacks;
  },
  
  async isPackUnlocked(packId) {
    const isBasic = TRIVIA_PACKS.Basic.some(p => p.id === packId);
    if (isBasic) {
      return true;
    }
    
    const isBeta = await this.isBetaMode();
    if (isBeta) {
      return true;
    }
    
    try {
      const productId = PACK_TO_PRODUCT_MAP[packId];
      if (productId) {
        const isPromoUnlocked = await PromoCodeManager.isProductUnlocked(productId);
        if (isPromoUnlocked) {
          console.log(`Pack ${packId} unlocked via individual promo code`);
          return true;
        }
        
        const everythingBundleProductId = revenueCatManager.PRODUCT_IDS.EVERYTHING_BUNDLE;
        const isEverythingBundlePromoUnlocked = await PromoCodeManager.isProductUnlocked(everythingBundleProductId);
        if (isEverythingBundlePromoUnlocked) {
          console.log(`Pack ${packId} unlocked via Everything Bundle promo code`);
          return true;
        }
      }
    } catch (error) {
    }
    
    try {
      if (!revenueCatManager.isInitialized) {
        await revenueCatManager.initialize();
      }
      
      const isPurchased = await revenueCatManager.isPackPurchased(packId);
      if (isPurchased) {
        console.log(`Pack ${packId} unlocked via purchase`);
        return true;
      }
    } catch (error) {
    }
    
    return false;
  },
  
  async shouldShowPack(packId) {
    const config = PACK_VISIBILITY_CONFIG[packId];
    
    if (!config) {
      return true;
    }
    
    if (config.hide === false) {
      return true;
    }
    
    if (config.hide === "coming_soon") {
      return true;
    }
    
    if (config.hide === true) {
      const isUnlocked = await this.isPackUnlocked(packId);
      return isUnlocked;
    }
    
    return true;
  },

  async isPackComingSoon(packId) {
    const config = PACK_VISIBILITY_CONFIG[packId];
    return config && config.hide === "coming_soon";
  }
};

export const TRIVIA_PACKS = {
  Basic: [
    {
      id: 'entertainment',
      name: 'Entertainment',
      image: require('../assets/TriviaPackSelection/entertainment.jpeg'),
      description: 'Questions about movies, TV shows, and more.',
      enabled: true,
      category: 'General',
      tags: ['general', 'entertainment']
    },
    {
      id: 'science',
      name: 'Science',
      image: require('../assets/TriviaPackSelection/science.jpeg'),
      description: 'Explore the wonders of science.',
      enabled: true,
      category: 'General',
      tags: ['general', 'science', 'educational']
    },
    {
      id: 'history',
      name: 'History',
      image: require('../assets/TriviaPackSelection/history.png'),
      description: 'Dive into historical events and figures.',
      enabled: true,
      category: 'General',
      tags: ['general', 'history', 'educational']
    },
    {
      id: 'sports',
      name: 'Sports',
      image: require('../assets/TriviaPackSelection/sports.jpeg'),
      description: 'Challenge your sports knowledge.',
      enabled: true,
      category: 'General',
      tags: ['general', 'sports']
    },
    {
      id: 'art',
      name: 'Art & Literature',
      image: require('../assets/TriviaPackSelection/artliterature.jpeg'),
      description: 'Questions on art, books, and literature.',
      enabled: true,
      category: 'General',
      tags: ['general', 'art', 'literature', 'educational']
    },
    {
      id: 'geography',
      name: 'Geography',
      image: require('../assets/TriviaPackSelection/geography.jpeg'),
      description: 'Test your knowledge of the world.',
      enabled: true,
      category: 'General',
      tags: ['general', 'geography', 'educational']
    },
    {
      id: 'music',
      name: 'Music',
      image: require('../assets/TriviaPackSelection/music.jpeg'),
      description: 'Questions about music and artists.',
      enabled: true,
      category: 'General',
      tags: ['general', 'music']
    },
    {
      id: 'technology',
      name: 'Technology',
      image: require('../assets/TriviaPackSelection/tech.jpeg'),
      description: 'Explore the world of technology.',
      enabled: true,
      category: 'General',
      tags: ['general', 'technology', 'educational']
    }
  ],
  Premium: [
    {
      id: 'harrypotter',
      name: 'Harry Potter Movies',
      image: require('../assets/TriviaPackSelection/hogwarts.jpg'),
      description: 'Questions about the Harry Potter movie series.',
      enabled: true,
      category: 'Movies',
      tags: ['movies', 'fantasy', 'magic', 'harry potter'],
      defaultPrice: '$3.99',
      featured: true,
      isPopular: true
    },
    {
      id: 'marvelcinamaticuniverse',
      name: 'Marvel Cinematic Universe',
      image: require('../assets/TriviaPackSelection/mcu.jpg'),
      description: 'Assemble your knowledge of the MCU!',
      enabled: true,
      category: 'Movies',
      tags: ['movies', 'superheroes', 'marvel', 'action'],
      defaultPrice: '$3.99',
      isPopular: true,
      dateAdded: '2023-12-01'
    },
    {
      id: 'starwars',
      name: 'Star Wars',
      image: require('../assets/TriviaPackSelection/starwars.webp'),
      description: 'Queue the John Williams Score... All Movies!',
      enabled: true,
      category: 'Movies',
      tags: ['movies', 'sci-fi', 'space', 'star wars'],
      defaultPrice: '$3.99',
      isPopular: true
    },
    {
      id: 'disneyanimatedmovies',
      name: 'Disney Animated Movies',
      image: require('../assets/TriviaPackSelection/disneyanimated.jpg'),
      description: 'Test your knowledge of Disney animated classics!',
      enabled: true,
      category: 'Movies',
      tags: ['movies', 'animation', 'disney', 'family'],
      defaultPrice: '$3.99',
      featured: true
    },
    {
      id: 'thelordoftherings',
      name: 'The Lord of the Rings',
      image: require('../assets/TriviaPackSelection/lotr.jpg'),
      description: 'Journey through Middle-earth with these LOTR questions.',
      enabled: true,
      category: 'Movies',
      tags: ['movies', 'fantasy', 'adventure', 'lotr'],
      defaultPrice: '$3.99'
    },
    {
      id: 'pixar',
      name: 'Pixar Movies',
      image: require('../assets/TriviaPackSelection/pixar.jpg'),
      description: 'From Toy Story to beyond - test your Pixar knowledge!',
      enabled: true,
      category: 'Movies',
      tags: ['movies', 'animation', 'pixar', 'family'],
      defaultPrice: '$3.99'
    },
    {
      id: 'friends',
      name: 'Friends Sitcom',
      image: require('../assets/TriviaPackSelection/friends.jpg'),
      description: 'Trivia about the Friends TV show.',
      enabled: true,
      category: 'TV',
      tags: ['tv', 'sitcom', 'comedy', 'friends'],
      defaultPrice: '$3.99',
      isNew: true,
      dateAdded: '2024-02-15'
    },
    {
      id: 'videogames',
      name: 'Video Games',
      image: require('../assets/TriviaPackSelection/videogames.jpg'),
      description: 'Level up your gaming knowledge!',
      enabled: true,
      category: 'Games',
      tags: ['games', 'video games', 'gaming'],
      defaultPrice: '$3.99',
      isNew: true,
      dateAdded: '2024-02-01'
    },
    {
      id: 'howimetyourmother',
      name: 'How I Met Your Mother',
      image: require('../assets/TriviaPackSelection/himym.jpg'),
      description: 'Challenge yourself with HIMYM trivia!',
      enabled: true,
      category: 'TV',
      tags: ['tv', 'sitcom', 'comedy', 'himym'],
      defaultPrice: '$3.99'
    },
    {
      id: 'theoffice',
      name: 'The Office',
      image: require('../assets/TriviaPackSelection/office.jpg'),
      description: 'That\'s what she said! Test your Office knowledge.',
      enabled: true,
      category: 'TV',
      tags: ['tv', 'sitcom', 'comedy', 'office'],
      defaultPrice: '$3.99'
    },
    {
      id: 'themepark',
      name: 'Theme Parks',
      image: require('../assets/TriviaPackSelection/themepark.jpg'),
      description: 'Trivia about the world\'s most famous theme parks',
      enabled: false,
      category: 'Other',
      tags: ['theme parks', 'attractions', 'disney', 'universal'],
      defaultPrice: '$3.99',
      isNew: true,
      dateAdded: '2024-01-10'
    },
    {
      id: 'anime',
      name: 'Anime',
      image: require('../assets/TriviaPackSelection/anime.png'),
      description: 'This Pack contains questions from everyone\'s favorite animes: Dragon Ball, One Piece, Solo Leveling, DanDanDan, Naruto, Avatar, and more!',
      enabled: true,
      category: 'Anime',
      tags: ['anime', 'japanese', 'manga', 'otaku', 'AFO'],
      defaultPrice: '$3.99',
      isNew: true,
      isExclusive: true,
      dateAdded: '2025-06-17'
    },
    {
      id: 'areyousmarterthana6thgrader',
      name: 'Are You Smarter Than A 6th Grader',
      image: require('../assets/TriviaPackSelection/AYSTA6G.png'),
      description: 'Test your knowledge against elementary school curriculum!',
      enabled: true,
      category: 'Educational',
      tags: ['educational', 'school', 'elementary', 'kids', 'learning'],
      defaultPrice: '$3.99',
      isNew: true,
      dateAdded: '2025-07-14'
    },
    {
      id: 'hhnorlando',
      name: 'Halloween Horror Nights Orlando',
      image: require('../assets/TriviaPackSelection/halloweenhorror.jpeg'),
      description: 'Spine-chilling trivia about Universal\'s premier Halloween event!',
      enabled: true,
      category: 'Theme Parks',
      tags: ['halloween', 'horror', 'universal', 'orlando', 'scary', 'theme parks'],
      defaultPrice: '$3.99',
      isNew: true,
      dateAdded: '2025-07-14'
    },
    {
      id: 'taylorswift',
      name: 'Taylor Swift',
      image: require('../assets/TriviaPackSelection/taylorswift.jpg'),
      description: 'Shake it off with trivia about Taylor Swift\'s music, career, and life!',
      enabled: false,
      category: 'Music',
      tags: ['music', 'pop', 'taylor swift', 'swifties', 'artist'],
      defaultPrice: '$3.99',
      isNew: true,
      isPopular: true,
      dateAdded: '2025-07-14'
    },
    {
      id: 'studioghibli',
      name: 'Studio Ghibli',
      image: require('../assets/TriviaPackSelection/studioghibli.jpg'),
      description: 'Journey into the magical world of Studio Ghibli films!',
      enabled: false,
      category: 'Movies',
      tags: ['movies', 'animation', 'ghibli', 'japanese', 'anime', 'miyazaki'],
      defaultPrice: '$3.99',
      isNew: true,
      isExclusive: true,
      dateAdded: '2025-07-14'
    }
  ]
};

const PackCache = {
  async set(key, data) {
    try {
      if (Platform.OS === 'android' && Array.isArray(data) && data.length > CACHE_CONFIG.chunkSize) {
        const chunks = [];
        for (let i = 0; i < data.length; i += CACHE_CONFIG.chunkSize) {
          chunks.push(data.slice(i, i + CACHE_CONFIG.chunkSize));
        }
        
        const chunkInfo = {
          isChunked: true,
          timestamp: Date.now(),
          totalChunks: chunks.length,
          totalItems: data.length
        };
        
        await AsyncStorage.setItem(
          `${CACHE_CONFIG.cachePrefix}${key}_info`,
          JSON.stringify(chunkInfo)
        );
        
        for (let i = 0; i < chunks.length; i++) {
          await AsyncStorage.setItem(
            `${CACHE_CONFIG.cachePrefix}${key}_chunk_${i}`,
            JSON.stringify({
              timestamp: Date.now(),
              data: chunks[i]
            })
          );
        }
      } else {
        const cacheData = {
          timestamp: Date.now(),
          data: data
        };
        await AsyncStorage.setItem(
          `${CACHE_CONFIG.cachePrefix}${key}`,
          JSON.stringify(cacheData)
        );
      }
    } catch (error) {
    }
  },

  async get(key) {
    try {
      const chunkInfoJson = await AsyncStorage.getItem(`${CACHE_CONFIG.cachePrefix}${key}_info`);
      
      if (chunkInfoJson) {
        const chunkInfo = JSON.parse(chunkInfoJson);
        
        if (Date.now() - chunkInfo.timestamp > CACHE_CONFIG.expirationTime) {
          await this.removeChunkedCache(key, chunkInfo.totalChunks);
          return null;
        }
        
        let allData = [];
        for (let i = 0; i < chunkInfo.totalChunks; i++) {
          const chunkJson = await AsyncStorage.getItem(`${CACHE_CONFIG.cachePrefix}${key}_chunk_${i}`);
          if (!chunkJson) continue;
          
          const chunk = JSON.parse(chunkJson);
          allData = [...allData, ...chunk.data];
        }
        
        if (allData.length !== chunkInfo.totalItems) {
          await this.removeChunkedCache(key, chunkInfo.totalChunks);
          return null;
        }
        
        return allData;
      }
      
      const cached = await AsyncStorage.getItem(`${CACHE_CONFIG.cachePrefix}${key}`);
      if (!cached) return null;

      const { timestamp, data } = JSON.parse(cached);
      if (Date.now() - timestamp > CACHE_CONFIG.expirationTime) {
        await AsyncStorage.removeItem(`${CACHE_CONFIG.cachePrefix}${key}`);
        return null;
      }

      return data;
    } catch (error) {
      return null;
    }
  },
  
  async removeChunkedCache(key, totalChunks) {
    try {
      await AsyncStorage.removeItem(`${CACHE_CONFIG.cachePrefix}${key}_info`);
      for (let i = 0; i < totalChunks; i++) {
        await AsyncStorage.removeItem(`${CACHE_CONFIG.cachePrefix}${key}_chunk_${i}`);
      }
    } catch (error) {
    }
  },

  async clear() {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => key.startsWith(CACHE_CONFIG.cachePrefix));
      
      if (Platform.OS === 'android' && cacheKeys.length > 50) {
        const batches = [];
        for (let i = 0; i < cacheKeys.length; i += 50) {
          batches.push(cacheKeys.slice(i, i + 50));
        }
        
        for (const batch of batches) {
          await AsyncStorage.multiRemove(batch);
        }
      } else {
        await AsyncStorage.multiRemove(cacheKeys);
      }
    } catch (error) {
    }
  }
};

const getPackFile = (packId, difficulty = 'easy', isBasic) => {
  try {
    const packGroup = isBasic ? getGenericPacks() : getPremiumPacks();
    const packData = packGroup[packId]?.['easy'];
    
    if (!packData) {
      return {
        success: false,
        data: null,
        error: `Pack file not found for ${packId}`
      };
    }

    if (!packData.Sheet1 || !Array.isArray(packData.Sheet1)) {
      return {
        success: false,
        data: null,
        error: 'Invalid pack format'
      };
    }

    return {
      success: true,
      data: packData.Sheet1,
      error: null
    };
  } catch (error) {
    return {
      success: false,
      data: null,
      error: error.message || 'Unknown error loading pack'
    };
  }
};

export const checkPremiumPackAvailability = async (packId) => {
  return await BetaSystem.isPackUnlocked(packId);
};

export const shouldShowPack = async (packId) => {
  return await BetaSystem.shouldShowPack(packId);
};

export const isPackComingSoon = async (packId) => {
  return await BetaSystem.isPackComingSoon(packId);
};

export const getPackStatistics = async (packId) => {
  try {
    const stats = {
      total: 0,
      byDifficulty: {},
      usedQuestions: {},
      completionRates: {},
      unusedQuestions: {}
    };

    const storageKey = `${packId}_used`;
    const usedQuestionsData = await AsyncStorage.getItem(storageKey);
    const usedQuestions = usedQuestionsData ? JSON.parse(usedQuestionsData) : {};
    stats.usedQuestions['easy'] = Object.keys(usedQuestions).length;

    const pack = [...TRIVIA_PACKS.Basic, ...TRIVIA_PACKS.Premium]
      .find(p => p.id === packId);
    
    if (pack) {
      const isBasic = TRIVIA_PACKS.Basic.some(p => p.id === packId);
      
      const cacheKey = `pack_stats_${packId}`;
      const cachedStats = await PackCache.get(cacheKey);
      
      if (cachedStats && Platform.OS === 'android') {
        Object.assign(stats.byDifficulty, cachedStats.byDifficulty);
        stats.total = cachedStats.total;
        
        const usedCount = stats.usedQuestions['easy'] || 0;
        stats.unusedQuestions['easy'] = stats.byDifficulty['easy'] - usedCount;
        stats.completionRates['easy'] = (usedCount / stats.byDifficulty['easy']) * 100;
        
        return stats;
      }
      
      const result = getPackFile(pack.id, 'easy', isBasic);
      
      if (result.success) {
        const totalQuestions = result.data.length;
        const usedCount = stats.usedQuestions['easy'] || 0;
        
        stats.byDifficulty['easy'] = totalQuestions;
        stats.total = totalQuestions;
        stats.unusedQuestions['easy'] = totalQuestions - usedCount;
        stats.completionRates['easy'] = (usedCount / totalQuestions) * 100;
        
        await PackCache.set(cacheKey, {
          byDifficulty: stats.byDifficulty,
          total: stats.total
        });
      }
    }

    return stats;
  } catch (error) {
    return {
      total: 0,
      byDifficulty: {},
      usedQuestions: {},
      completionRates: {},
      unusedQuestions: {}
    };
  }
};

export const checkPackAvailability = async (pack) => {
  try {
    const cacheKey = `pack_avail_${pack.id}`;
    const cachedAvailability = await PackCache.get(cacheKey);
    
    if (cachedAvailability && Platform.OS === 'android') {
      const stats = await getPackStatistics(pack.id);
      
      const isUnlocked = await BetaSystem.isPackUnlocked(pack.id);
      const shouldShow = await BetaSystem.shouldShowPack(pack.id);
      const isComingSoon = await BetaSystem.isPackComingSoon(pack.id);
      
      return {
        ...cachedAvailability,
        stats,
        purchased: isUnlocked,
        shouldShow,
        isComingSoon,
        price: isUnlocked ? null : pack.defaultPrice || DEFAULT_PRICES[pack.id],
        visibilityReason: shouldShow ? 
          (isComingSoon ? 'coming_soon' : (isUnlocked ? 'unlocked' : 'configured_visible')) : 
          'hidden_by_config'
      };
    }
    
    const isBasic = TRIVIA_PACKS.Basic.some(p => p.id === pack.id);
    const result = getPackFile(pack.id, 'easy', isBasic);
    const stats = await getPackStatistics(pack.id);
    
    const isUnlocked = await BetaSystem.isPackUnlocked(pack.id);
    const shouldShow = await BetaSystem.shouldShowPack(pack.id);
    const isComingSoon = await BetaSystem.isPackComingSoon(pack.id);

    const availability = {
      isAvailable: result.success,
      availableDifficulties: ['easy'],
      questionCounts: {
        total: result.success ? result.data.length : 0,
        byDifficulty: {
          easy: result.success ? result.data.length : 0
        }
      },
      validationErrors: result.success ? [] : [result.error],
      purchased: isUnlocked,
      shouldShow,
      isComingSoon,
      price: isUnlocked ? null : pack.defaultPrice || DEFAULT_PRICES[pack.id],
      visibilityReason: shouldShow ? 
        (isComingSoon ? 'coming_soon' : (isUnlocked ? 'unlocked' : 'configured_visible')) : 
        'hidden_by_config'
    };
    
    const cacheData = {
      isAvailable: availability.isAvailable,
      availableDifficulties: availability.availableDifficulties,
      questionCounts: availability.questionCounts,
      validationErrors: availability.validationErrors
    };
    await PackCache.set(cacheKey, cacheData);
    
    return {
      ...availability,
      stats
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
      price: pack.defaultPrice || DEFAULT_PRICES[pack.id],
      visibilityReason: 'error_fallback'
    };
  }
};

export const getVisiblePacks = async (packs) => {
  const visiblePacks = [];
  
  for (const pack of packs) {
    const availability = await checkPackAvailability(pack);
    if (availability.shouldShow) {
      visiblePacks.push({
        ...pack,
        availability
      });
    }
  }
  
  return visiblePacks;
};

export const loadPackQuestions = async (packName, difficulty = 'easy') => {
  try {
    const pack = [...TRIVIA_PACKS.Basic, ...TRIVIA_PACKS.Premium]
      .find(p => p.name === packName);
    
    if (!pack) {
      throw new Error(`Pack "${packName}" not found`);
    }

    const isPremium = TRIVIA_PACKS.Premium.some(p => p.name === packName);
    
    if (isPremium) {
      if (!revenueCatManager.isInitialized) {
        await revenueCatManager.initialize();
      }
      
      const isBetaMode = await BetaSystem.isBetaMode();
      
      if (!isBetaMode) {
        const isUnlocked = await BetaSystem.isPackUnlocked(pack.id);
        
        if (!isUnlocked) {
          return {
            success: false,
            data: [],
            error: 'This premium pack requires purchase or unlock code',
            source: null,
            requiresPurchase: true
          };
        }
      }
    }

    const cacheKey = `pack_questions_${pack.id}`;
    const cachedQuestions = await PackCache.get(cacheKey);
    
    if (cachedQuestions) {
      return {
        success: true,
        data: cachedQuestions,
        error: null,
        source: 'cache'
      };
    }
    
    const isBasic = TRIVIA_PACKS.Basic.some(p => p.name === packName);
    const result = getPackFile(pack.id, 'easy', isBasic);
    
    if (!result.success) {
      throw new Error(result.error);
    }
    
    await PackCache.set(cacheKey, result.data);

    return {
      success: true,
      data: result.data,
      error: null,
      source: 'file'
    };
  } catch (error) {
    return {
      success: false,
      data: [],
      error: error.message || 'Unknown error loading questions',
      source: null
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
  } catch (error) {
    return false;
  }
};

export const resetPackProgress = async (packId) => {
  try {
    await AsyncStorage.removeItem(`${packId}_used`);
    return true;
  } catch (error) {
    return false;
  }
};

export const getFeaturedPacks = async () => {
  return await FEATURED_ROTATION.getFeaturedPacks();
};

export const setFeaturedPacksOverride = async (packIds, durationDays = 7) => {
  return await FEATURED_ROTATION.setFeaturedPacksOverride(packIds, durationDays);
};

export const clearFeaturedPacksOverride = async () => {
  return await FEATURED_ROTATION.clearFeaturedPacksOverride();
};

export const setBetaMode = async (enabled) => {
  return await BetaSystem.setBetaMode(enabled);
};

export const isBetaMode = async () => {
  return await BetaSystem.isBetaMode();
};

export const getUnlockedPacks = async () => {
  return await BetaSystem.getUnlockedPacks();
};

export const isPackPurchased = async (packId) => {
  return await BetaSystem.isPackUnlocked(packId);
};

export const purchasePack = async (packId) => {
  if (!revenueCatManager.isInitialized) {
    await revenueCatManager.initialize();
  }
  
  const productId = PACK_TO_PRODUCT_MAP[packId];
  if (!productId) {
    return {
      success: false,
      error: 'Invalid pack ID'
    };
  }
  
  try {
    const result = await revenueCatManager.purchaseProduct(productId);
    return {
      success: result,
      error: result ? null : 'Purchase failed'
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'Unknown error during purchase'
    };
  }
};

export const restorePurchases = async () => {
  if (!revenueCatManager.isInitialized) {
    await revenueCatManager.initialize();
  }
  
  try {
    const result = await revenueCatManager.restorePurchases();
    return {
      success: result,
      error: result ? null : 'No purchases to restore'
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'Unknown error restoring purchases'
    };
  }
};

export const debugPackVisibility = async () => {
  if (!__DEV__) return;
  
  const allPacks = [...TRIVIA_PACKS.Basic, ...TRIVIA_PACKS.Premium];
  
  for (const pack of allPacks) {
    const config = PACK_VISIBILITY_CONFIG[pack.id];
    const shouldShow = await BetaSystem.shouldShowPack(pack.id);
    const isUnlocked = await BetaSystem.isPackUnlocked(pack.id);
    const isComingSoon = await BetaSystem.isPackComingSoon(pack.id);
  }
};

export default {
  DIFFICULTIES,
  TRIVIA_PACKS,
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
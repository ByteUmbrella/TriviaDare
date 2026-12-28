import * as FileSystem from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Update this to your Firebase Storage public/download URL for packs/manifest.json
const REMOTE_MANIFEST_URL =
  'https://firebasestorage.googleapis.com/v0/b/triviadare-92612.firebasestorage.app/o/packs%2Fmanifest.json?alt=media';

const PACKS_DIR = `${FileSystem.documentDirectory}packs/`;
const ART_DIR = `${FileSystem.cacheDirectory}pack-art/`;
const LOCAL_MANIFEST_KEY = '@triviadare_ota_manifest_v1';

// Bundled offline fallback loaders (lazy require so startup stays fast)
const BUNDLED_TRIVIA_LOADERS = {
  // Basic
  entertainment: () => require('../Packs/TriviaDare/GenericPacks/Entertainmenteasy.json'),
  science: () => require('../Packs/TriviaDare/GenericPacks/Scienceeasy.json'),
  history: () => require('../Packs/TriviaDare/GenericPacks/Historyeasy.json'),
  sports: () => require('../Packs/TriviaDare/GenericPacks/Sportseasy.json'),
  art: () => require('../Packs/TriviaDare/GenericPacks/Arteasy.json'),
  geography: () => require('../Packs/TriviaDare/GenericPacks/Geographyeasy.json'),
  music: () => require('../Packs/TriviaDare/GenericPacks/Musiceasy.json'),
  technology: () => require('../Packs/TriviaDare/GenericPacks/Technologyeasy.json'),
  // Premium
  harrypotter: () => require('../Packs/TriviaDare/PremiumPacks/harrypottereasy.json'),
  friends: () => require('../Packs/TriviaDare/PremiumPacks/friendseasy.json'),
  starwars: () => require('../Packs/TriviaDare/PremiumPacks/starwarseasy.json'),
  disneyanimatedmovies: () => require('../Packs/TriviaDare/PremiumPacks/disneyanimatedmovieseasy.json'),
  thelordoftherings: () => require('../Packs/TriviaDare/PremiumPacks/thelordoftheringseasy.json'),
  pixar: () => require('../Packs/TriviaDare/PremiumPacks/pixareasy.json'),
  videogames: () => require('../Packs/TriviaDare/PremiumPacks/videogameseasy.json'),
  howimetyourmother: () => require('../Packs/TriviaDare/PremiumPacks/howimetyourmothereasy.json'),
  theoffice: () => require('../Packs/TriviaDare/PremiumPacks/theofficeeasy.json'),
  themepark: () => require('../Packs/TriviaDare/PremiumPacks/themeparkeasy.json'),
  marvelcinamaticuniverse: () => require('../Packs/TriviaDare/PremiumPacks/marvelcinamaticuniverseeasy.json'),
  anime: () => require('../Packs/TriviaDare/PremiumPacks/anime.json'),
  areyousmarterthana6thgrader: () => require('../Packs/TriviaDare/PremiumPacks/areyousmarterthana6thgrader.json'),
  hhnorlando: () => require('../Packs/TriviaDare/PremiumPacks/hhnorlando.json'),
  taylorswift: () => require('../Packs/TriviaDare/PremiumPacks/taylorswift.json'),
  studioghibli: () => require('../Packs/TriviaDare/PremiumPacks/studioghibli.json'),
};

const BUNDLED_DARE_LOADERS = {
  couples: () => require('../Packs/DaresOnly/couples.json'),
  bar: () => require('../Packs/DaresOnly/bar.json'),
  houseparty: () => require('../Packs/DaresOnly/house_party.json'),
  spicy: () => require('../Packs/DaresOnly/spicy.json'),
};


// Unified bundled catalog (Trivia Basic + Trivia Premium + Dares)
export const BUNDLED_CATALOG = [
  // --- Basic Trivia ---
  {
    id: 'entertainment',
    name: 'Entertainment',
    packType: 'trivia',
    tier: 'Basic',
    isPaid: false,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/entertainment.jpeg'),
    description: 'Questions about movies, TV shows, and more.',
    category: 'General',
    tags: ['general', 'entertainment'],
  },
  {
    id: 'science',
    name: 'Science',
    packType: 'trivia',
    tier: 'Basic',
    isPaid: false,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/science.jpeg'),
    description: 'Explore the wonders of science.',
    category: 'General',
    tags: ['general', 'science', 'educational'],
  },
  {
    id: 'history',
    name: 'History',
    packType: 'trivia',
    tier: 'Basic',
    isPaid: false,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/history.png'),
    description: 'Dive into historical events and figures.',
    category: 'General',
    tags: ['general', 'history', 'educational'],
  },
  {
    id: 'sports',
    name: 'Sports',
    packType: 'trivia',
    tier: 'Basic',
    isPaid: false,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/sports.jpeg'),
    description: 'Challenge your sports knowledge.',
    category: 'General',
    tags: ['general', 'sports'],
  },
  {
    id: 'art',
    name: 'Art & Literature',
    packType: 'trivia',
    tier: 'Basic',
    isPaid: false,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/artliterature.jpeg'),
    description: 'Questions on art, books, and literature.',
    category: 'General',
    tags: ['general', 'art', 'literature', 'educational'],
  },
  {
    id: 'geography',
    name: 'Geography',
    packType: 'trivia',
    tier: 'Basic',
    isPaid: false,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/geography.jpeg'),
    description: 'Test your knowledge of the world.',
    category: 'General',
    tags: ['general', 'geography', 'educational'],
  },
  {
    id: 'music',
    name: 'Music',
    packType: 'trivia',
    tier: 'Basic',
    isPaid: false,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/music.jpeg'),
    description: 'Questions about music and artists.',
    category: 'General',
    tags: ['general', 'music'],
  },
  {
    id: 'technology',
    name: 'Technology',
    packType: 'trivia',
    tier: 'Basic',
    isPaid: false,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/tech.jpeg'),
    description: 'Explore the world of technology.',
    category: 'General',
    tags: ['general', 'technology', 'educational'],
  },

  // --- Premium Trivia ---
  {
    id: 'harrypotter',
    name: 'Harry Potter Movies',
    packType: 'trivia',
    tier: 'Premium',
    isPaid: true,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/hogwarts.jpg'),
    description: 'Questions about the Harry Potter movie series.',
    category: 'Movies',
    tags: ['movies', 'fantasy', 'magic', 'harry potter'],
    defaultPrice: '$3.99',
    featured: true,
    isPopular: true,
  },
  {
    id: 'marvelcinamaticuniverse',
    name: 'Marvel Cinematic Universe',
    packType: 'trivia',
    tier: 'Premium',
    isPaid: true,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/mcu.jpg'),
    description: 'Assemble your knowledge of the MCU!',
    category: 'Movies',
    tags: ['movies', 'superheroes', 'marvel', 'action'],
    defaultPrice: '$3.99',
    isPopular: true,
    dateAdded: '2023-12-01',
  },
  {
    id: 'starwars',
    name: 'Star Wars',
    packType: 'trivia',
    tier: 'Premium',
    isPaid: true,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/starwars.webp'),
    description: 'Queue the John Williams Score... All Movies!',
    category: 'Movies',
    tags: ['movies', 'sci-fi', 'space', 'star wars'],
    defaultPrice: '$3.99',
    isPopular: true,
  },
  {
    id: 'disneyanimatedmovies',
    name: 'Disney Animated Movies',
    packType: 'trivia',
    tier: 'Premium',
    isPaid: true,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/disneyanimated.jpg'),
    description: 'Test your knowledge of Disney animated classics!',
    category: 'Movies',
    tags: ['movies', 'animation', 'disney', 'family'],
    defaultPrice: '$3.99',
    featured: true,
  },
  {
    id: 'thelordoftherings',
    name: 'The Lord of the Rings',
    packType: 'trivia',
    tier: 'Premium',
    isPaid: true,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/lotr.jpg'),
    description: 'Journey through Middle-earth with these LOTR questions.',
    category: 'Movies',
    tags: ['movies', 'fantasy', 'adventure', 'lotr'],
    defaultPrice: '$3.99',
  },
  {
    id: 'pixar',
    name: 'Pixar Movies',
    packType: 'trivia',
    tier: 'Premium',
    isPaid: true,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/pixar.jpg'),
    description: 'From Toy Story to beyond - test your Pixar knowledge!',
    category: 'Movies',
    tags: ['movies', 'animation', 'pixar', 'family'],
    defaultPrice: '$3.99',
  },
  {
    id: 'friends',
    name: 'Friends Sitcom',
    packType: 'trivia',
    tier: 'Premium',
    isPaid: true,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/friends.jpg'),
    description: 'Trivia about the Friends TV show.',
    category: 'TV',
    tags: ['tv', 'sitcom', 'comedy', 'friends'],
    defaultPrice: '$3.99',
    isNew: true,
    dateAdded: '2024-02-15',
  },
  {
    id: 'videogames',
    name: 'Video Games',
    packType: 'trivia',
    tier: 'Premium',
    isPaid: true,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/videogames.jpg'),
    description: 'Level up your gaming knowledge!',
    category: 'Games',
    tags: ['games', 'video games', 'gaming'],
    defaultPrice: '$3.99',
    isNew: true,
    dateAdded: '2024-02-01',
  },
  {
    id: 'howimetyourmother',
    name: 'How I Met Your Mother',
    packType: 'trivia',
    tier: 'Premium',
    isPaid: true,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/himym.jpg'),
    description: 'Challenge yourself with HIMYM trivia!',
    category: 'TV',
    tags: ['tv', 'sitcom', 'comedy', 'himym'],
    defaultPrice: '$3.99',
  },
  {
    id: 'theoffice',
    name: 'The Office',
    packType: 'trivia',
    tier: 'Premium',
    isPaid: true,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/office.jpg'),
    description: "That's what she said! Test your Office knowledge.",
    category: 'TV',
    tags: ['tv', 'sitcom', 'comedy', 'office'],
    defaultPrice: '$3.99',
  },
  {
    id: 'themepark',
    name: 'Theme Parks',
    packType: 'trivia',
    tier: 'Premium',
    isPaid: true,
    enabled: false,
    hide: 'coming_soon',
    version: 1,
    image: require('../assets/TriviaPackSelection/themepark.jpg'),
    description: "Trivia about the world's most famous theme parks",
    category: 'Other',
    tags: ['theme parks', 'attractions', 'disney', 'universal'],
    defaultPrice: '$3.99',
  },
  {
    id: 'anime',
    name: 'Anime',
    packType: 'trivia',
    tier: 'Premium',
    isPaid: true,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/anime.png'),
    description:
      "This Pack contains questions from everyone's favorite animes: Dragon Ball, One Piece, Solo Leveling, DanDanDan, Naruto, Avatar, and more!",
    category: 'Anime',
    tags: ['anime', 'japanese', 'manga', 'otaku', 'AFO'],
    defaultPrice: '$3.99',
    isNew: true,
    isExclusive: true,
    dateAdded: '2025-06-17',
  },
  {
    id: 'areyousmarterthana6thgrader',
    name: 'Are You Smarter Than A 6th Grader',
    packType: 'trivia',
    tier: 'Premium',
    isPaid: true,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/AYSTA6G.png'),
    description: 'Test your knowledge against elementary school curriculum!',
    category: 'Educational',
    tags: ['educational', 'school', 'elementary', 'kids', 'learning'],
    defaultPrice: '$3.99',
    isNew: true,
    dateAdded: '2025-07-14',
  },
  {
    id: 'hhnorlando',
    name: 'Halloween Horror Nights Orlando',
    packType: 'trivia',
    tier: 'Premium',
    isPaid: true,
    enabled: true,
    version: 1,
    image: require('../assets/TriviaPackSelection/halloweenhorror.jpeg'),
    description: "Spine-chilling trivia about Universal's premier Halloween event!",
    category: 'Theme Parks',
    tags: ['halloween', 'horror', 'universal', 'orlando', 'scary', 'theme parks'],
    defaultPrice: '$3.99',
    isNew: true,
    dateAdded: '2025-07-14',
  },
  {
    id: 'taylorswift',
    name: 'Taylor Swift',
    packType: 'trivia',
    tier: 'Premium',
    isPaid: true,
    enabled: false,
    hide: 'coming_soon',
    version: 1,
    image: require('../assets/TriviaPackSelection/taylorswift.jpg'),
    description: "Shake it off with trivia about Taylor Swift's music, career, and life!",
    category: 'Music',
    tags: ['music', 'pop', 'taylor swift', 'swifties', 'artist'],
    defaultPrice: '$3.99',
  },
  {
    id: 'studioghibli',
    name: 'Studio Ghibli',
    packType: 'trivia',
    tier: 'Premium',
    isPaid: true,
    enabled: false,
    hide: 'coming_soon',
    version: 1,
    image: require('../assets/TriviaPackSelection/studioghibli.jpg'),
    description: 'Journey into the magical world of Studio Ghibli films!',
    category: 'Movies',
    tags: ['movies', 'animation', 'ghibli', 'japanese', 'anime', 'miyazaki'],
    defaultPrice: '$3.99',
  },

  // --- Premium Dares (moved out of StoreScreen.js) ---
  {
    id: 'couples',
    name: 'Couples',
    packType: 'dares',
    tier: 'Premium',
    isPaid: true,
    enabled: true,
    version: 1,
    image: require('../assets/DaresOnly/couples.jpg'),
    description: 'Strengthen your bond with fun and romantic dares.',
    defaultPrice: '$3.99',
    category: 'Couples',
    tags: ['couples', 'romantic', 'intimate'],
    ageRestricted: true,
    isPremium: true,
  },
  {
    id: 'bar',
    name: 'Bar',
    packType: 'dares',
    tier: 'Premium',
    isPaid: true,
    enabled: true,
    version: 1,
    image: require('../assets/DaresOnly/bar.jpg'),
    description: 'Night out? Spice it up with these bar-themed dares. 18+ only.',
    defaultPrice: '$3.99',
    category: 'Nightlife',
    tags: ['bar', 'nightlife', 'drinks'],
    ageRestricted: true,
    isPremium: true,
  },
  {
    id: 'houseparty',
    name: 'House Party',
    packType: 'dares',
    tier: 'Premium',
    isPaid: true,
    enabled: true,
    version: 1,
    image: require('../assets/DaresOnly/houseparty.jpg'),
    description: 'Wanting to make the house party even more crazy? This pack is for you!',
    defaultPrice: '$3.99',
    category: 'Party',
    tags: ['party', 'fun', 'group'],
    ageRestricted: true,
    isPremium: true,
  },
  {
    id: 'spicy',
    name: 'Spicy',
    packType: 'dares',
    tier: 'Premium',
    isPaid: true,
    enabled: true,
    version: 1,
    image: require('../assets/DaresOnly/spicy.jpg'),
    description: 'Turn up the heat with these daring challenges. 18+ only.',
    defaultPrice: '$3.99',
    category: 'Adult',
    tags: ['spicy', 'adult', 'bold'],
    ageRestricted: true,
    isPremium: true,
  },
];

class PackService {
  constructor() {
    this.manifest = null;
    this.memoryDeckCache = new Map();
    this.isSyncing = false;
  }

  async ensureDirectories() {
    await FileSystem.makeDirectoryAsync(PACKS_DIR, { intermediates: true }).catch(() => {});
    await FileSystem.makeDirectoryAsync(ART_DIR, { intermediates: true }).catch(() => {});
  }

  /**
   * Validates trivia ("Sheet1" array) or dare (string array) JSON payloads.
   */
  validateDeckSchema(data, packType = 'trivia') {
    if (packType === 'dares') {
      return Array.isArray(data) && data.length > 0 && typeof data[0] === 'string';
    }
    return (
      data &&
      Array.isArray(data.Sheet1) &&
      data.Sheet1.length > 0 &&
      typeof data.Sheet1[0]['Question Text'] === 'string'
    );
  }

  /**
   * Loads cached local manifest from AsyncStorage (instant, offline-safe).
   */
  async loadLocalManifest() {
    if (this.manifest) return this.manifest;
    try {
      const raw = await AsyncStorage.getItem(LOCAL_MANIFEST_KEY);
      if (raw) {
        this.manifest = JSON.parse(raw);
        return this.manifest;
      }
    } catch {
      // Fall through to bundled catalog
    }
    return null;
  }

  /**
   * Returns unified pack list merging bundled catalog with any OTA manifest updates.
   * Filter by packType ('trivia' | 'dares') or tier ('Basic' | 'Premium').
   */
  async getAvailablePacks({ packType = null, tier = null } = {}) {
    const localManifest = await this.loadLocalManifest();
    const mergedMap = new Map();

    // 1. Seed with bundled catalog
    for (const pack of BUNDLED_CATALOG) {
      mergedMap.set(pack.id, { ...pack });
    }

    // 2. Overlay OTA manifest entries (supports both updates and brand-new OTA packs)
    if (localManifest?.packs && Array.isArray(localManifest.packs)) {
      for (const remotePack of localManifest.packs) {
        if (remotePack.status && remotePack.status !== 'live') continue;
        const existing = mergedMap.get(remotePack.id) || {};
        const localArtPath = `${ART_DIR}${remotePack.id}.webp`;
        const artInfo = await FileSystem.getInfoAsync(localArtPath).catch(() => ({ exists: false }));

        mergedMap.set(remotePack.id, {
          ...existing,
          ...remotePack,
          name: remotePack.title || remotePack.name || existing.name,
          packType: remotePack.category === 'dare' ? 'dares' : remotePack.packType || existing.packType || 'trivia',
          tier: remotePack.isPaid === false ? 'Basic' : remotePack.tier || existing.tier || 'Premium',
          image: artInfo.exists
            ? { uri: localArtPath }
            : remotePack.coverUrl
              ? { uri: remotePack.coverUrl }
              : existing.image,
        });
      }
    }

    let list = Array.from(mergedMap.values());
    if (packType) list = list.filter((p) => p.packType === packType);
    if (tier) list = list.filter((p) => p.tier === tier);
    return list;
  }

  /**
   * Background OTA sync: fetches remote manifest.json, compares version/sha256,
   * downloads only changed JSON + cover art, validates schema, and swaps atomically.
   */
  async syncManifest() {
    if (this.isSyncing || REMOTE_MANIFEST_URL.includes('<YOUR_PROJECT_ID>')) {
      return { synced: false, updatedIds: [] };
    }

    this.isSyncing = true;
    const updatedIds = [];

    try {
      await this.ensureDirectories();
      const response = await fetch(REMOTE_MANIFEST_URL, { cache: 'no-store' });
      if (!response.ok) return { synced: false, updatedIds: [] };

      const remoteManifest = await response.json();
      if (!remoteManifest || !Array.isArray(remoteManifest.packs)) {
        return { synced: false, updatedIds: [] };
      }

      const localManifest = (await this.loadLocalManifest()) || { packs: [] };
      const localById = new Map(localManifest.packs.map((p) => [p.id, p]));

      for (const remotePack of remoteManifest.packs) {
        if (remotePack.status && remotePack.status !== 'live') continue;
        const localPack = localById.get(remotePack.id);
        const needsUpdate =
          !localPack ||
          localPack.version !== remotePack.version ||
          (remotePack.sha256 && localPack.sha256 !== remotePack.sha256);

        if (!needsUpdate) continue;

        if (remotePack.jsonUrl) {
          const ok = await this.downloadAndSwapDeck(
            remotePack.id,
            remotePack.jsonUrl,
            remotePack.category === 'dare' ? 'dares' : 'trivia'
          );
          if (ok) updatedIds.push(remotePack.id);
        }

        if (remotePack.coverUrl) {
          await this.downloadAndSwapArt(remotePack.id, remotePack.coverUrl);
        }
      }

      this.manifest = remoteManifest;
      await AsyncStorage.setItem(LOCAL_MANIFEST_KEY, JSON.stringify(remoteManifest));
      return { synced: true, updatedIds };
    } catch {
      return { synced: false, updatedIds };
    } finally {
      this.isSyncing = false;
    }
  }

  async downloadAndSwapDeck(packId, url, packType = 'trivia') {
    const tmpPath = `${PACKS_DIR}${packId}.json.tmp`;
    const finalPath = `${PACKS_DIR}${packId}.json`;

    try {
      const downloadRes = await FileSystem.downloadAsync(url, tmpPath);
      if (downloadRes.status !== 200) {
        await FileSystem.deleteAsync(tmpPath, { idempotent: true });
        return false;
      }

      const raw = await FileSystem.readAsStringAsync(tmpPath);
      const parsed = JSON.parse(raw);

      if (!this.validateDeckSchema(parsed, packType)) {
        await FileSystem.deleteAsync(tmpPath, { idempotent: true });
        return false;
      }

      await FileSystem.deleteAsync(finalPath, { idempotent: true });
      await FileSystem.moveAsync({ from: tmpPath, to: finalPath });
      this.memoryDeckCache.delete(packId);
      return true;
    } catch {
      await FileSystem.deleteAsync(tmpPath, { idempotent: true }).catch(() => {});
      return false;
    }
  }

  async downloadAndSwapArt(packId, url) {
    const tmpPath = `${ART_DIR}${packId}.webp.tmp`;
    const finalPath = `${ART_DIR}${packId}.webp`;
    try {
      const res = await FileSystem.downloadAsync(url, tmpPath);
      if (res.status === 200) {
        await FileSystem.deleteAsync(finalPath, { idempotent: true });
        await FileSystem.moveAsync({ from: tmpPath, to: finalPath });
        return true;
      }
      await FileSystem.deleteAsync(tmpPath, { idempotent: true });
      return false;
    } catch {
      await FileSystem.deleteAsync(tmpPath, { idempotent: true }).catch(() => {});
      return false;
    }
  }

  /**
   * Cache-first deck loader:
   * 1. In-memory cache -> 2. OTA disk cache -> 3. Bundled offline JSON fallback.
   */
  async loadDeck(packId, packType = 'trivia') {
    if (this.memoryDeckCache.has(packId)) {
      return { success: true, data: this.memoryDeckCache.get(packId), source: 'memory' };
    }

    // 1. Check OTA cached file on disk
    const diskPath = `${PACKS_DIR}${packId}.json`;
    try {
      const info = await FileSystem.getInfoAsync(diskPath);
      if (info.exists) {
        const raw = await FileSystem.readAsStringAsync(diskPath);
        const parsed = JSON.parse(raw);
        if (this.validateDeckSchema(parsed, packType)) {
          const deck = packType === 'dares' ? parsed : parsed.Sheet1;
          this.memoryDeckCache.set(packId, deck);
          return { success: true, data: deck, source: 'ota_cache' };
        }
      }
    } catch {
      // Fall through to bundled deck
    }

    // 2. Fall back to bundled offline JSON
    try {
      const loader =
        packType === 'dares' ? BUNDLED_DARE_LOADERS[packId] : BUNDLED_TRIVIA_LOADERS[packId];
      if (!loader) {
        return { success: false, data: [], error: `Pack "${packId}" not found`, source: null };
      }
      const bundled = loader();
      const deck = packType === 'dares' ? bundled : bundled?.Sheet1;
      if (!Array.isArray(deck)) {
        return { success: false, data: [], error: `Invalid bundled format for "${packId}"`, source: null };
      }
      this.memoryDeckCache.set(packId, deck);
      return { success: true, data: deck, source: 'bundled' };
    } catch (err) {
      return { success: false, data: [], error: err.message, source: null };
    }
  }

  /**
   * Multiplayer helper: ensures guest clients have the exact pack (and version)
   * pinned by the room host before Round 1 begins.
   */
  async ensurePackLoaded(packId, targetVersion = null, packType = 'trivia') {
    const localManifest = await this.loadLocalManifest();
    const localEntry = localManifest?.packs?.find((p) => p.id === packId);

    if (targetVersion && (!localEntry || localEntry.version < targetVersion)) {
      await this.syncManifest();
    }

    return await this.loadDeck(packId, packType);
  }
}

const packService = new PackService();
export default packService;

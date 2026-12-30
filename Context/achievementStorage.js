import AsyncStorage from '@react-native-async-storage/async-storage';
import { ref, get, set } from 'firebase/database';

export const ACKED_ACHIEVEMENTS_KEY = '@triviadare_acked_achievements_v1';

export const RARITY_META = {
  common: { label: 'COMMON', color: '#9CA3AF', xp: 50 },
  uncommon: { label: 'UNCOMMON', color: '#00F5A0', xp: 100 },
  rare: { label: 'RARE', color: '#00E5FF', xp: 200 },
  epic: { label: 'EPIC', color: '#FF2E93', xp: 350 },
  legendary: { label: 'LEGENDARY', color: '#FFD700', xp: 600 },
};

export const ACHIEVEMENTS_DATA = [
  { id: 'first_game', title: 'Game Show Debut', description: 'Play your first game of TriviaDARE', icon: '🎬', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Milestone', rarity: 'common', progressType: 'boolean', target: 1, statKey: 'gamesPlayed', show: true },
  { id: 'dares_only', title: 'Dare Devil', description: 'Complete a Dares Only game', icon: '😈', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Game Mode', rarity: 'common', progressType: 'boolean', target: 1, statKey: 'daresOnlyGamesCompleted', show: true },
  { id: 'streak_5', title: 'Knowledge Master', description: 'Answer 5 questions correctly in a row', icon: '🧠', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Skill', rarity: 'uncommon', progressType: 'incremental', target: 5, statKey: 'maxCorrectStreak', show: true },
  { id: 'pack_collector', title: 'Pack Collector', description: 'Purchase your first trivia pack', icon: '💰', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Purchase', rarity: 'common', progressType: 'boolean', target: 1, statKey: 'purchasedPacks', show: true },
  { id: 'video_star', title: 'Hidden', description: 'Hidden Achievement', icon: '📹', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Content', rarity: 'uncommon', progressType: 'hidden', show: false },
  { id: 'trivia_master', title: 'Trivia Master', description: 'Complete 10 TriviaDARE games', icon: '👑', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Milestone', rarity: 'rare', progressType: 'incremental', target: 10, statKey: 'gamesPlayed', show: true },
  { id: 'speed_demon', title: 'Speed Demon', description: 'Answer a question in under 3 seconds', icon: '⚡', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Skill', rarity: 'rare', progressType: 'time', target: 3000, statKey: 'fastestAnswerTime', isTimeReverse: true, show: true },
  { id: 'dare_master', title: 'Dare Master', description: 'Complete 25 dares', icon: '🎭', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Challenge', rarity: 'epic', progressType: 'incremental', target: 25, statKey: 'daresCompleted', show: true },
  { id: 'dares_only_debut', title: 'Challenge Accepted', description: 'Complete your first DaresONLY game', icon: '🎯', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Game Mode', rarity: 'common', progressType: 'boolean', target: 1, statKey: 'daresOnlyGamesCompleted', show: true },
  { id: 'trivia_only_debut', title: 'Pure Knowledge', description: 'Complete your first TriviaONLY game', icon: '📚', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Game Mode', rarity: 'common', progressType: 'boolean', target: 1, statKey: 'triviaOnlyGamesCompleted', show: true },
  { id: 'dares_only_master', title: 'Dare Champion', description: 'Complete 10 DaresONLY games', icon: '🏅', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Game Mode', rarity: 'uncommon', progressType: 'incremental', target: 10, statKey: 'daresOnlyGamesCompleted', show: true },
  { id: 'trivia_only_master', title: 'Scholar Supreme', description: 'Complete 10 TriviaONLY games', icon: '🎓', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Game Mode', rarity: 'uncommon', progressType: 'incremental', target: 10, statKey: 'triviaOnlyGamesCompleted', show: true },
  {
    id: 'mixed_master',
    title: 'Triple Threat',
    description: 'Complete 5 games in each mode (TriviaDare, TriviaONLY, DaresONLY)',
    icon: '⚖️',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Game Mode',
    rarity: 'rare',
    progressType: 'complex',
    requirements: [
      { statKey: 'triviaDareGamesCompleted', target: 5, label: 'TriviaDare' },
      { statKey: 'triviaOnlyGamesCompleted', target: 5, label: 'TriviaONLY' },
      { statKey: 'daresOnlyGamesCompleted', target: 5, label: 'DaresONLY' },
    ],
    show: true,
  },
  { id: 'pack_enthusiast', title: 'Pack Enthusiast', description: 'Purchase 3 different trivia packs', icon: '🛒', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Purchase', rarity: 'uncommon', progressType: 'incremental', target: 3, statKey: 'purchasedPacks', show: true },
  { id: 'pack_library', title: 'Library Owner', description: 'Purchase 5 different trivia packs', icon: '📚', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Purchase', rarity: 'rare', progressType: 'incremental', target: 5, statKey: 'purchasedPacks', show: true },
  { id: 'pack_completionist', title: 'Pack Completionist', description: 'Purchase all available trivia packs', icon: '💎', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Purchase', rarity: 'epic', progressType: 'incremental', target: 10, statKey: 'purchasedPacks', show: true },
  { id: 'perfect_game', title: 'Flawless Victory', description: 'Complete a game with no wrong answers', icon: '💎', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Skill', rarity: 'rare', progressType: 'incremental', target: 1, statKey: 'perfectGames', show: true },
  { id: 'streak_10', title: 'Genius Level', description: 'Answer 10 questions correctly in a row', icon: '🔥', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Skill', rarity: 'rare', progressType: 'incremental', target: 10, statKey: 'maxCorrectStreak', show: true },
  { id: 'streak_25', title: 'Unstoppable Mind', description: 'Answer 25 questions correctly in a row', icon: '🌟', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Skill', rarity: 'epic', progressType: 'incremental', target: 25, statKey: 'maxCorrectStreak', show: true },
  { id: 'lightning_round', title: 'Lightning Round', description: 'Answer correctly in under 2 seconds', icon: '⚡', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Skill', rarity: 'epic', progressType: 'time', target: 2000, statKey: 'fastestAnswerTime', isTimeReverse: true, show: true },
  { id: 'games_25', title: 'Devoted Player', description: 'Complete 25 games', icon: '🏆', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Milestone', rarity: 'uncommon', progressType: 'incremental', target: 25, statKey: 'gamesPlayed', show: true },
  { id: 'games_50', title: 'Trivia Veteran', description: 'Complete 50 games', icon: '🎖️', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Milestone', rarity: 'rare', progressType: 'incremental', target: 50, statKey: 'gamesPlayed', show: true },
  { id: 'games_100', title: 'Hall of Famer', description: 'Complete 100 games', icon: '🏛️', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Milestone', rarity: 'legendary', progressType: 'incremental', target: 100, statKey: 'gamesPlayed', show: true },
  { id: 'dare_enthusiast', title: 'Dare Enthusiast', description: 'Complete 10 dares', icon: '🎪', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Challenge', rarity: 'uncommon', progressType: 'incremental', target: 10, statKey: 'daresCompleted', show: true },
  { id: 'dare_legend', title: 'Dare Legend', description: 'Complete 50 dares', icon: '🎭', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Challenge', rarity: 'epic', progressType: 'incremental', target: 50, statKey: 'daresCompleted', show: true },
  { id: 'quick_dare', title: 'Quick on the Draw', description: 'Complete a dare in under 10 seconds', icon: '🏃', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Challenge', rarity: 'rare', progressType: 'time', target: 10000, statKey: 'quickestDareTime', isTimeReverse: true, show: true },
  { id: 'completionist', title: 'The Completionist', description: 'Unlock all other achievements', icon: '🌈', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Milestone', rarity: 'legendary', progressType: 'special', show: true },
  { id: 'session_player', title: 'Session Player', description: 'Play 3 games in one session', icon: '🕐', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Session', rarity: 'common', progressType: 'incremental', target: 3, statKey: 'gamesInCurrentSession', show: true },
  { id: 'marathon_player', title: 'Marathon Player', description: 'Play 5 games in one session', icon: '🏃‍♂️', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Session', rarity: 'uncommon', progressType: 'incremental', target: 5, statKey: 'gamesInCurrentSession', show: true },
  { id: 'pack_explorer', title: 'Pack Explorer', description: 'Use 3 different trivia packs', icon: '🗺️', unlocked: false, unlockedDate: null, acknowledged: false, category: 'Exploration', rarity: 'uncommon', progressType: 'incremental', target: 3, statKey: 'usedPacks', show: true },
];

export const VALID_ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS_DATA.map((a) => a.id));

export const isValidAchievementId = (id) =>
  typeof id === 'string' && id.length > 0 && !/^\d+$/.test(id) && VALID_ACHIEVEMENT_IDS.has(id);

export const isSignedInAccount = (firebaseContext) => {
  const user = firebaseContext?.user;
  if (!user || user.isAnonymous) return false;
  if (typeof firebaseContext?.isAuthenticated === 'boolean') return firebaseContext.isAuthenticated;
  return Boolean(user.email || (Array.isArray(user.providerData) && user.providerData.length > 0));
};

export const loadAckedIds = async () => {
  try {
    const raw = await AsyncStorage.getItem(ACKED_ACHIEVEMENTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch (error) {
    console.warn('Error loading acknowledged achievement IDs:', error);
    return new Set();
  }
};

export const saveAckedId = async (achievementId) => {
  try {
    const current = await loadAckedIds();
    current.add(achievementId);
    await AsyncStorage.setItem(ACKED_ACHIEVEMENTS_KEY, JSON.stringify(Array.from(current)));
  } catch (error) {
    console.warn('Error saving acknowledged achievement ID:', error);
  }
};

export const saveAckedIdsBatch = async (achievementIds) => {
  try {
    const current = await loadAckedIds();
    achievementIds.forEach((id) => current.add(id));
    await AsyncStorage.setItem(ACKED_ACHIEVEMENTS_KEY, JSON.stringify(Array.from(current)));
  } catch (error) {
    console.warn('Error saving batch acknowledged achievement IDs:', error);
  }
};

export const applyAckedSet = (list, ackedSet) => {
  if (!ackedSet || ackedSet.size === 0) return list;
  return list.map((item) => (ackedSet.has(item.id) ? { ...item, acknowledged: true } : item));
};

export const getVisibleAchievements = (achievements) => achievements.filter((a) => a.show !== false);

export const calculateVisibleAchievementStats = (achievements) => {
  const visible = getVisibleAchievements(achievements);
  const unlockedAchievements = visible.filter((a) => a.unlocked).length;
  const totalAchievements = visible.length;
  const completionRate = totalAchievements > 0 ? Math.round((unlockedAchievements / totalAchievements) * 100) : 0;
  const earnedXP = visible.reduce(
    (sum, a) => (a.unlocked ? sum + (RARITY_META[a.rarity]?.xp || 50) : sum),
    0
  );
  return { unlockedAchievements, totalAchievements, completionRate, earnedXP };
};

export const getVisibleCategories = (achievements) => [...new Set(getVisibleAchievements(achievements).map((a) => a.category))];

export const getUnacknowledgedCount = (achievements) =>
  getVisibleAchievements(achievements).filter((a) => a.unlocked && !a.acknowledged).length;

export const getUnacknowledgedAchievements = (achievements) =>
  getVisibleAchievements(achievements).filter((a) => a.unlocked && !a.acknowledged);

export const getUnacknowledgedCountByCategory = (achievements) => {
  const counts = {};
  getUnacknowledgedAchievements(achievements).forEach((a) => {
    counts[a.category] = (counts[a.category] || 0) + 1;
  });
  return counts;
};

export const loadFromFirebase = async (firebaseContext) => {
  if (!isSignedInAccount(firebaseContext)) return null;
  try {
    const database = firebaseContext.database;
    if (!database) return null;
    const snap = await get(ref(database, `users/${firebaseContext.user.uid}/achievements`));
    if (!snap.exists()) return null;

    const raw = snap.val();
    const cleaned = {};
    if (raw && typeof raw === 'object') {
      Object.entries(raw).forEach(([key, val]) => {
        if (isValidAchievementId(key) && val && typeof val === 'object') {
          cleaned[key] = {
            unlockedDate: typeof val.unlockedDate === 'string' ? val.unlockedDate : new Date().toISOString(),
          };
        }
      });
    }
    return cleaned;
  } catch (error) {
    console.error('Error loading from Firebase:', error);
    return null;
  }
};

export const saveToFirebase = async (achievements, firebaseContext) => {
  if (!isSignedInAccount(firebaseContext)) return false;
  try {
    const database = firebaseContext.database;
    if (!database) return false;

    const payload = {};
    const items = Array.isArray(achievements)
      ? achievements
      : achievements && typeof achievements === 'object'
        ? Object.entries(achievements).map(([id, val]) => ({ id, ...(val || {}) }))
        : [];

    items.forEach((a) => {
      if (a && a.unlocked && isValidAchievementId(a.id)) {
        payload[a.id] = {
          unlockedDate: typeof a.unlockedDate === 'string' ? a.unlockedDate : new Date().toISOString(),
        };
      }
    });

    await set(ref(database, `users/${firebaseContext.user.uid}/achievements`), payload);
    return true;
  } catch (error) {
    console.error('Error saving to Firebase:', error);
    return false;
  }
};

export const mergeAchievements = (localAchievements, firebaseData, ackedSet = new Set()) => {
  const base = !firebaseData
    ? localAchievements
    : localAchievements.map((local) => {
        const remote = firebaseData[local.id];
        if (!remote) return local;
        return {
          ...local,
          unlocked: true,
          unlockedDate: remote.unlockedDate || local.unlockedDate,
          acknowledged: Boolean(local.acknowledged || ackedSet.has(local.id)),
        };
      });
  return applyAckedSet(base, ackedSet);
};

export const loadAchievements = async (firebaseContext = null) => {
  if (!isSignedInAccount(firebaseContext)) {
    return [];
  }

  try {
    const ackedSet = await loadAckedIds();
    let localAchievements = ACHIEVEMENTS_DATA;

    const saved = await AsyncStorage.getItem('achievements');
    if (saved) {
      const parsed = JSON.parse(saved);
      const parsedList = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object'
          ? Object.entries(parsed).map(([id, val]) => ({ id, ...(val || {}) }))
          : [];

      const byId = new Map();
      parsedList.forEach((entry) => {
        if (entry && isValidAchievementId(entry.id)) {
          byId.set(entry.id, entry);
        }
      });

      localAchievements = ACHIEVEMENTS_DATA.map((def) => {
        const found = byId.get(def.id);
        const item = found ? { ...def, ...found, id: def.id } : def;
        return ackedSet.has(item.id) ? { ...item, acknowledged: true } : item;
      });
    } else {
      localAchievements = applyAckedSet(ACHIEVEMENTS_DATA, ackedSet);
    }

    const firebaseData = await loadFromFirebase(firebaseContext);
    if (firebaseData) {
      const merged = mergeAchievements(localAchievements, firebaseData, ackedSet);
      await AsyncStorage.setItem('achievements', JSON.stringify(merged));
      return merged;
    }

    await AsyncStorage.setItem('achievements', JSON.stringify(localAchievements));
    return localAchievements;
  } catch (error) {
    console.error('Error loading achievements:', error);
    return ACHIEVEMENTS_DATA;
  }
};

export const saveAchievements = async (achievements, firebaseContext = null) => {
  if (!isSignedInAccount(firebaseContext)) return false;
  try {
    const sanitized = Array.isArray(achievements)
      ? achievements.filter((a) => a && isValidAchievementId(a.id))
      : ACHIEVEMENTS_DATA;
    await AsyncStorage.setItem('achievements', JSON.stringify(sanitized));
    await saveToFirebase(sanitized, firebaseContext);
    return true;
  } catch (error) {
    console.error('Error saving achievements:', error);
    return false;
  }
};

export const unlockAchievementHelper = async (achievementId, firebaseContext = null) => {
  if (!isSignedInAccount(firebaseContext) || !isValidAchievementId(achievementId)) return null;
  try {
    const current = await loadAchievements(firebaseContext);
    const existing = current.find((a) => a.id === achievementId);
    if (!existing || existing.unlocked) return null;

    const ackedSet = await loadAckedIds();
    const updated = current.map((a) =>
      a.id === achievementId
        ? { ...a, unlocked: true, unlockedDate: new Date().toISOString(), acknowledged: ackedSet.has(a.id) }
        : a
    );
    const ok = await saveAchievements(updated, firebaseContext);
    return ok ? updated : null;
  } catch (error) {
    console.error('Error unlocking achievement:', achievementId, error);
    return null;
  }
};

export const acknowledgeAchievement = async (achievementId, firebaseContext = null) => {
  if (!isSignedInAccount(firebaseContext) || !isValidAchievementId(achievementId)) return null;
  try {
    await saveAckedId(achievementId);
    const current = await loadAchievements(firebaseContext);
    const updated = current.map((a) => (a.id === achievementId ? { ...a, acknowledged: true } : a));
    await saveAchievements(updated, firebaseContext);
    return updated;
  } catch (error) {
    console.error('Error acknowledging achievement:', error);
    return null;
  }
};

export const toggleAchievementVisibility = async (achievementId, show, firebaseContext = null) => {
  if (!isSignedInAccount(firebaseContext) || !isValidAchievementId(achievementId)) return null;
  const current = await loadAchievements(firebaseContext);
  const updated = current.map((a) => (a.id === achievementId ? { ...a, show } : a));
  return (await saveAchievements(updated, firebaseContext)) ? updated : null;
};

export const hideAchievementCategory = async (category, firebaseContext = null) => {
  if (!isSignedInAccount(firebaseContext)) return null;
  const current = await loadAchievements(firebaseContext);
  const updated = current.map((a) => (a.category === category ? { ...a, show: false } : a));
  return (await saveAchievements(updated, firebaseContext)) ? updated : null;
};

export const showAchievementCategory = async (category, firebaseContext = null) => {
  if (!isSignedInAccount(firebaseContext)) return null;
  const current = await loadAchievements(firebaseContext);
  const updated = current.map((a) => (a.category === category ? { ...a, show: true } : a));
  return (await saveAchievements(updated, firebaseContext)) ? updated : null;
};

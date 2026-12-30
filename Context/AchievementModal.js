import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
  FlatList,
  Animated,
  Dimensions,
  StyleSheet,
  Platform,
  StatusBar,
  Vibration,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { achievementTracker } from '../Context/AchievementTracker';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const ACKED_ACHIEVEMENTS_KEY = '@triviadare_acked_achievements_v1';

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

const RARITY_META = {
  common: { label: 'COMMON', color: '#9CA3AF', xp: 50 },
  uncommon: { label: 'UNCOMMON', color: ARCADE.mint, xp: 100 },
  rare: { label: 'RARE', color: ARCADE.cyan, xp: 200 },
  epic: { label: 'EPIC', color: ARCADE.magenta, xp: 350 },
  legendary: { label: 'LEGENDARY', color: ARCADE.gold, xp: 600 },
};

const isSignedInAccount = (firebaseContext) => {
  const user = firebaseContext?.user;
  if (!user || user.isAnonymous) return false;
  if (typeof firebaseContext?.isAuthenticated === 'boolean') return firebaseContext.isAuthenticated;
  return Boolean(user.email || (Array.isArray(user.providerData) && user.providerData.length > 0));
};

const loadAckedIds = async () => {
  try {
    const raw = await AsyncStorage.getItem(ACKED_ACHIEVEMENTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch (error) {
    console.warn('Error loading acknowledged achievement IDs:', error);
    return new Set();
  }
};

const saveAckedId = async (achievementId) => {
  try {
    const current = await loadAckedIds();
    current.add(achievementId);
    await AsyncStorage.setItem(ACKED_ACHIEVEMENTS_KEY, JSON.stringify(Array.from(current)));
  } catch (error) {
    console.warn('Error saving acknowledged achievement ID:', error);
  }
};

const saveAckedIdsBatch = async (achievementIds) => {
  try {
    const current = await loadAckedIds();
    achievementIds.forEach((id) => current.add(id));
    await AsyncStorage.setItem(ACKED_ACHIEVEMENTS_KEY, JSON.stringify(Array.from(current)));
  } catch (error) {
    console.warn('Error saving batch acknowledged achievement IDs:', error);
  }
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

const VALID_ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS_DATA.map((a) => a.id));

const isValidAchievementId = (id) =>
  typeof id === 'string' && id.length > 0 && !/^\d+$/.test(id) && VALID_ACHIEVEMENT_IDS.has(id);

const applyAckedSet = (list, ackedSet) => {
  if (!ackedSet || ackedSet.size === 0) return list;
  return list.map((item) => (ackedSet.has(item.id) ? { ...item, acknowledged: true } : item));
};

const getVisibleAchievements = (achievements) => achievements.filter((a) => a.show !== false);

const calculateVisibleAchievementStats = (achievements) => {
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

const getVisibleCategories = (achievements) => [...new Set(getVisibleAchievements(achievements).map((a) => a.category))];

const getStatValue = (gameStats, statKey) => {
  if (!gameStats || !statKey) return 0;
  const value = gameStats[statKey];
  if (value instanceof Set) return value.size;
  if (Array.isArray(value)) return value.length;
  return value || 0;
};

const calculateAchievementProgress = (achievement, gameStats) => {
  if (achievement.unlocked) {
    return { current: achievement.target || 1, target: achievement.target || 1, percentage: 100 };
  }

  switch (achievement.progressType) {
    case 'boolean':
    case 'incremental': {
      const statValue = getStatValue(gameStats, achievement.statKey);
      const current = Math.min(statValue, achievement.target);
      const percentage = achievement.target > 0 ? (current / achievement.target) * 100 : 0;
      return { current, target: achievement.target, percentage };
    }
    case 'time': {
      const statValue = getStatValue(gameStats, achievement.statKey);
      if (!statValue) return { current: 0, target: achievement.target, percentage: 0, timeText: 'Not achieved yet' };
      const percentage = achievement.isTimeReverse
        ? statValue <= achievement.target ? 100 : 0
        : Math.min((statValue / achievement.target) * 100, 100);
      return { current: statValue, target: achievement.target, percentage, timeText: `Best: ${(statValue / 1000).toFixed(1)}s` };
    }
    case 'complex': {
      if (achievement.requirements) {
        const requirements = achievement.requirements.map((req) => {
          const statValue = getStatValue(gameStats, req.statKey);
          return { ...req, current: statValue, completed: statValue >= req.target };
        });
        const completed = requirements.filter((r) => r.completed).length;
        const percentage = requirements.length > 0 ? (completed / requirements.length) * 100 : 0;
        return { current: completed, target: requirements.length, percentage, requirements };
      }
      break;
    }
    default:
      break;
  }
  return { current: 0, target: 1, percentage: 0 };
};

const ProgressBar = ({ progress = 0, color = ARCADE.gold, height = 6 }) => {
  const animatedWidth = useRef(new Animated.Value(0)).current;
  const clamped = Math.max(0, Math.min(100, progress));

  useEffect(() => {
    Animated.timing(animatedWidth, {
      toValue: clamped,
      duration: 500,
      useNativeDriver: false,
    }).start();
  }, [clamped, animatedWidth]);

  return (
    <View style={[styles.progressBarTrack, { height }]}>
      <Animated.View
        style={[
          styles.progressBarFill,
          {
            height,
            backgroundColor: color,
            width: animatedWidth.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }),
          },
        ]}
      />
    </View>
  );
};

const AchievementCard = React.memo(({ achievement, onAcknowledge, gameStats }) => {
  const rarity = RARITY_META[achievement.rarity] || RARITY_META.common;
  const isNew = achievement.unlocked && !achievement.acknowledged;
  const progressData = useMemo(() => calculateAchievementProgress(achievement, gameStats), [achievement, gameStats]);

  return (
    <TouchableOpacity
      onPress={() => isNew && onAcknowledge?.(achievement.id)}
      disabled={!isNew}
      activeOpacity={isNew ? 0.8 : 1}
      style={[
        styles.card,
        achievement.unlocked ? styles.cardUnlocked : styles.cardLocked,
        achievement.unlocked && { borderColor: rarity.color },
        isNew && styles.cardNew,
      ]}
    >
      <View style={styles.cardTopRow}>
        <View style={[styles.iconTile, { borderColor: achievement.unlocked ? rarity.color : 'rgba(196,181,253,0.25)' }]}>
          <Text style={[styles.cardIcon, !achievement.unlocked && styles.cardIconLocked]}>
            {achievement.icon}
          </Text>
        </View>

        <View style={styles.cardBody}>
          <View style={styles.cardTitleLine}>
            <Text style={[styles.cardTitle, !achievement.unlocked && styles.textMuted]} numberOfLines={1}>
              {achievement.title}
            </Text>
            {isNew && (
              <View style={styles.newPill}>
                <Text style={styles.newPillText}>NEW</Text>
              </View>
            )}
          </View>
          <Text style={styles.cardDesc} numberOfLines={2}>
            {achievement.description}
          </Text>
        </View>

        <View style={styles.cardRightMeta}>
          <View style={[styles.rarityChip, { backgroundColor: `${rarity.color}22`, borderColor: rarity.color }]}>
            <Text style={[styles.rarityChipText, { color: rarity.color }]}>{rarity.label}</Text>
          </View>
          <Text style={styles.xpText}>+{rarity.xp} XP</Text>
        </View>
      </View>

      {!achievement.unlocked && achievement.progressType !== 'hidden' && (
        <View style={styles.cardProgressBlock}>
          <View style={styles.cardProgressMeta}>
            <Text style={styles.cardProgressLabel}>
              {achievement.progressType === 'time'
                ? progressData.timeText || 'Not achieved yet'
                : `${progressData.current}/${progressData.target}`}
            </Text>
            <Text style={[styles.cardProgressPct, { color: rarity.color }]}>
              {Math.round(progressData.percentage)}%
            </Text>
          </View>
          <ProgressBar progress={progressData.percentage} color={rarity.color} height={6} />
          {achievement.progressType === 'complex' && progressData.requirements && (
            <View style={styles.reqRow}>
              {progressData.requirements.map((req, idx) => (
                <Text key={idx} style={[styles.reqPill, req.completed && styles.reqPillDone]}>
                  {req.label}: {req.current}/{req.target}
                </Text>
              ))}
            </View>
          )}
        </View>
      )}

      <View style={styles.cardFooter}>
        <View style={styles.categoryTag}>
          <Text style={styles.categoryTagText}>{achievement.category}</Text>
        </View>

        {achievement.unlocked ? (
          <View style={styles.unlockedFooterRight}>
            {isNew && <Text style={styles.ackActionText}>Tap to claim</Text>}
            <Ionicons name="checkmark-circle" size={16} color={ARCADE.mint} />
            <Text style={styles.unlockedDateText}>
              {achievement.unlockedDate ? new Date(achievement.unlockedDate).toLocaleDateString() : 'Unlocked'}
            </Text>
          </View>
        ) : (
          <Text style={styles.lockedFooterText}>
            {progressData.percentage >= 80 ? 'Almost there!' : 'Locked'}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
});

const loadFromFirebase = async (firebaseContext) => {
  if (!isSignedInAccount(firebaseContext)) return null;
  try {
    const { ref, get } = await import('firebase/database');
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

const saveToFirebase = async (achievements, firebaseContext) => {
  if (!isSignedInAccount(firebaseContext)) return false;
  try {
    const { ref, set } = await import('firebase/database');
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

const mergeAchievements = (localAchievements, firebaseData, ackedSet = new Set()) => {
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

export { unlockAchievementHelper as unlockAchievement };

const AchievementModal = ({
  visible,
  onClose,
  achievements = [],
  onAchievementsUpdate,
  firebaseContext = null,
  onRequestSignIn,
}) => {
  const insets = useSafeAreaInsets();
  const signedIn = isSignedInAccount(firebaseContext);

  const [selectedCategory, setSelectedCategory] = useState('Milestone');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [localAchievements, setLocalAchievements] = useState([]);
  const [gameStats, setGameStats] = useState({});
  const scaleAnim = useRef(new Animated.Value(0.95)).current;

  useEffect(() => {
    if (!visible) return;

    if (Platform.OS === 'android') {
      StatusBar.setBackgroundColor(ARCADE.bgDeep, true);
    }

    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 8,
      tension: 110,
      useNativeDriver: true,
    }).start();

    if (!signedIn) {
      setLocalAchievements([]);
      setGameStats({});
      return;
    }

    let active = true;
    (async () => {
      setLoading(true);
      try {
        await achievementTracker.loadStats();
        const [stats, loaded] = await Promise.all([
          achievementTracker.getCurrentStats(),
          loadAchievements(firebaseContext),
        ]);
        if (!active) return;
        setGameStats(stats || {});
        setLocalAchievements(loaded || []);
        onAchievementsUpdate?.(loaded || []);
      } catch (error) {
        console.error('Error loading achievement modal data:', error);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [visible, signedIn, firebaseContext?.user?.uid, scaleAnim, onAchievementsUpdate]);

  const handleClose = useCallback(() => {
    Animated.timing(scaleAnim, { toValue: 0.94, duration: 160, useNativeDriver: true }).start(() => {
      onClose?.();
    });
  }, [onClose, scaleAnim]);

  const currentAchievements = signedIn ? (localAchievements.length > 0 ? localAchievements : achievements) : [];

  const stats = useMemo(() => calculateVisibleAchievementStats(currentAchievements), [currentAchievements]);
  const categories = useMemo(() => getVisibleCategories(currentAchievements), [currentAchievements]);
  const newByCategory = useMemo(() => getUnacknowledgedCountByCategory(currentAchievements), [currentAchievements]);
  const totalNewCount = useMemo(() => getUnacknowledgedCount(currentAchievements), [currentAchievements]);

  useEffect(() => {
    if (categories.length > 0 && !categories.includes(selectedCategory)) {
      setSelectedCategory(categories[0]);
    }
  }, [categories, selectedCategory]);

  const handleAcknowledge = useCallback(
    async (id) => {
      if (!signedIn) return;
      const updated = await acknowledgeAchievement(id, firebaseContext);
      if (updated) {
        setLocalAchievements(updated);
        onAchievementsUpdate?.(updated);
        if (Platform.OS === 'android') Vibration.vibrate(25);
      }
    },
    [signedIn, firebaseContext, onAchievementsUpdate]
  );

  const handleAcknowledgeAll = useCallback(async () => {
    if (!signedIn || totalNewCount === 0) return;
    const idsToAck = getUnacknowledgedAchievements(currentAchievements).map((a) => a.id);
    await saveAckedIdsBatch(idsToAck);
    const updated = currentAchievements.map((a) => (idsToAck.includes(a.id) ? { ...a, acknowledged: true } : a));
    setLocalAchievements(updated);
    await saveAchievements(updated, firebaseContext);
    onAchievementsUpdate?.(updated);
  }, [signedIn, totalNewCount, currentAchievements, firebaseContext, onAchievementsUpdate]);

  const filteredAchievements = useMemo(() => {
    const visible = getVisibleAchievements(currentAchievements).filter((a) => a.category === selectedCategory);
    const byStatus = visible.filter((a) => {
      if (statusFilter === 'unlocked') return a.unlocked;
      if (statusFilter === 'in_progress') return !a.unlocked;
      return true;
    });

    return byStatus.sort((a, b) => {
      const aNew = a.unlocked && !a.acknowledged ? 1 : 0;
      const bNew = b.unlocked && !b.acknowledged ? 1 : 0;
      if (aNew !== bNew) return bNew - aNew;

      const aPct = calculateAchievementProgress(a, gameStats).percentage;
      const bPct = calculateAchievementProgress(b, gameStats).percentage;
      return bPct - aPct;
    });
  }, [currentAchievements, selectedCategory, statusFilter, gameStats]);

  if (!visible) return null;

  return (
    <Modal transparent visible={visible} onRequestClose={handleClose} animationType="fade" statusBarTranslucent>
      <View style={styles.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={handleClose} />

        <Animated.View
          style={[
            styles.sheet,
            {
              transform: [{ scale: scaleAnim }],
              marginTop: Math.max(insets.top, 16),
              marginBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <View style={styles.bulbRail}>
            {Array.from({ length: 14 }).map((_, i) => (
              <View key={i} style={[styles.bulb, { backgroundColor: MARQUEE_COLORS[i % MARQUEE_COLORS.length] }]} />
            ))}
          </View>

          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={styles.title}>HALL OF FAME</Text>
              {signedIn ? (
                <Text style={styles.subtitle}>
                  {stats.unlockedAchievements}/{stats.totalAchievements} Unlocked • {stats.earnedXP} XP
                </Text>
              ) : (
                <Text style={styles.subtitle}>Account required to track & unlock badges</Text>
              )}
            </View>

            {signedIn && totalNewCount > 0 && (
              <TouchableOpacity style={styles.claimAllBtn} onPress={handleAcknowledgeAll} activeOpacity={0.8}>
                <Text style={styles.claimAllText}>CLAIM ({totalNewCount})</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.closeBtn} onPress={handleClose} activeOpacity={0.8}>
              <Ionicons name="close" size={20} color={ARCADE.gold} />
            </TouchableOpacity>
          </View>

          {!signedIn ? (
            <View style={styles.lockedGate}>
              <View style={styles.lockedIconRing}>
                <MaterialCommunityIcons name="lock-account" size={44} color={ARCADE.gold} />
              </View>
              <Text style={styles.lockedTitle}>Sign In to Play for Badges</Text>
              <Text style={styles.lockedBody}>
                Achievements, streaks, and Hall of Fame progress are disabled for guest sessions so your milestones stay tied to a real account.
              </Text>
              {onRequestSignIn && (
                <TouchableOpacity
                  style={styles.signInBtn}
                  onPress={() => {
                    handleClose();
                    onRequestSignIn();
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.signInBtnText}>SIGN IN / CREATE ACCOUNT</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <>
              <View style={styles.overallProgressWrap}>
                <View style={styles.overallProgressLabels}>
                  <Text style={styles.overallLabel}>SEASON COMPLETION</Text>
                  <Text style={styles.overallPct}>{stats.completionRate}%</Text>
                </View>
                <ProgressBar progress={stats.completionRate} color={ARCADE.gold} height={8} />
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoryScroll}
                style={styles.categoryScrollWrap}
              >
                {categories.map((cat) => {
                  const active = cat === selectedCategory;
                  const newCount = newByCategory[cat] || 0;
                  const catItems = getVisibleAchievements(currentAchievements).filter((a) => a.category === cat);
                  const unlockedCount = catItems.filter((a) => a.unlocked).length;

                  return (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => setSelectedCategory(cat)}
                      activeOpacity={0.8}
                      style={[styles.catChip, active && styles.catChipActive]}
                    >
                      <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                        {cat} ({unlockedCount}/{catItems.length})
                      </Text>
                      {newCount > 0 && (
                        <View style={styles.catBadge}>
                          <Text style={styles.catBadgeText}>{newCount}</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.filterRow}>
                {[
                  { key: 'all', label: 'All' },
                  { key: 'in_progress', label: 'In Progress' },
                  { key: 'unlocked', label: 'Unlocked' },
                ].map((f) => {
                  const selected = statusFilter === f.key;
                  return (
                    <TouchableOpacity
                      key={f.key}
                      onPress={() => setStatusFilter(f.key)}
                      style={[styles.filterPill, selected && styles.filterPillActive]}
                    >
                      <Text style={[styles.filterPillText, selected && styles.filterPillTextActive]}>
                        {f.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {loading ? (
                <View style={styles.centerState}>
                  <Text style={styles.stateText}>Syncing Hall of Fame...</Text>
                </View>
              ) : filteredAchievements.length > 0 ? (
                <FlatList
                  data={filteredAchievements}
                  keyExtractor={(item) => item.id}
                  renderItem={({ item }) => (
                    <AchievementCard
                      achievement={item}
                      onAcknowledge={handleAcknowledge}
                      gameStats={gameStats}
                    />
                  )}
                  contentContainerStyle={styles.listContent}
                  showsVerticalScrollIndicator={false}
                />
              ) : (
                <View style={styles.centerState}>
                  <Ionicons name="trophy-outline" size={44} color={ARCADE.textMuted} />
                  <Text style={styles.stateText}>No {selectedCategory} badges match this filter.</Text>
                </View>
              )}
            </>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 4, 28, 0.86)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  sheet: {
    width: SCREEN_WIDTH > 600 ? 580 : '100%',
    height: SCREEN_HEIGHT * 0.84,
    backgroundColor: ARCADE.bgDeep,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: ARCADE.gold,
    overflow: 'hidden',
  },
  bulbRail: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingTop: 8,
    paddingBottom: 4,
    backgroundColor: ARCADE.bgSurface,
  },
  bulb: { width: 6, height: 6, borderRadius: 3 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: ARCADE.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 215, 0, 0.25)',
    gap: 8,
  },
  headerCopy: { flex: 1 },
  title: { color: ARCADE.gold, fontSize: 19, fontWeight: '900', letterSpacing: 1 },
  subtitle: { color: ARCADE.textMuted, fontSize: 12, fontWeight: '700', marginTop: 2 },
  claimAllBtn: {
    backgroundColor: ARCADE.mint,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  claimAllText: { color: ARCADE.bgDeep, fontSize: 11, fontWeight: '900' },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: ARCADE.bgCard,
    borderWidth: 1,
    borderColor: ARCADE.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overallProgressWrap: { paddingHorizontal: 14, paddingTop: 10 },
  overallProgressLabels: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  overallLabel: { color: ARCADE.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  overallPct: { color: ARCADE.gold, fontSize: 12, fontWeight: '900' },
  progressBarTrack: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressBarFill: { borderRadius: 999 },
  categoryScrollWrap: { maxHeight: 46, marginTop: 10 },
  categoryScroll: { paddingHorizontal: 14, gap: 8, alignItems: 'center' },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ARCADE.bgCard,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.25)',
    gap: 6,
  },
  catChipActive: { backgroundColor: ARCADE.gold, borderColor: ARCADE.gold },
  catChipText: { color: ARCADE.textPrimary, fontSize: 12, fontWeight: '800' },
  catChipTextActive: { color: ARCADE.bgDeep },
  catBadge: { backgroundColor: ARCADE.magenta, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1 },
  catBadgeText: { color: ARCADE.textPrimary, fontSize: 10, fontWeight: '900' },
  filterRow: { flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 8, gap: 8 },
  filterPill: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: ARCADE.bgSurface,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: ARCADE.bgElevated,
  },
  filterPillActive: { backgroundColor: ARCADE.bgElevated, borderColor: ARCADE.cyan },
  filterPillText: { color: ARCADE.textMuted, fontSize: 12, fontWeight: '700' },
  filterPillTextActive: { color: ARCADE.cyan, fontWeight: '900' },
  listContent: { paddingHorizontal: 14, paddingBottom: 18, gap: 10 },
  card: {
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1.5,
    borderColor: ARCADE.bgElevated,
    gap: 8,
  },
  cardUnlocked: { backgroundColor: ARCADE.bgCard },
  cardLocked: { opacity: 0.86 },
  cardNew: { borderWidth: 2, borderColor: ARCADE.mint },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconTile: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: ARCADE.bgDeep,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardIcon: { fontSize: 24 },
  cardIconLocked: { opacity: 0.45 },
  cardBody: { flex: 1 },
  cardTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardTitle: { color: ARCADE.textPrimary, fontSize: 15, fontWeight: '900', flexShrink: 1 },
  textMuted: { color: ARCADE.textMuted },
  newPill: { backgroundColor: ARCADE.mint, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  newPillText: { color: ARCADE.bgDeep, fontSize: 9, fontWeight: '900' },
  cardDesc: { color: ARCADE.textMuted, fontSize: 12, marginTop: 2 },
  cardRightMeta: { alignItems: 'flex-end', gap: 3 },
  rarityChip: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  rarityChipText: { fontSize: 9, fontWeight: '900' },
  xpText: { color: ARCADE.gold, fontSize: 11, fontWeight: '800' },
  cardProgressBlock: {
    backgroundColor: ARCADE.bgDeep,
    borderRadius: 10,
    padding: 8,
    gap: 5,
  },
  cardProgressMeta: { flexDirection: 'row', justifyContent: 'space-between' },
  cardProgressLabel: { color: ARCADE.textMuted, fontSize: 11, fontWeight: '700' },
  cardProgressPct: { fontSize: 11, fontWeight: '900' },
  reqRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  reqPill: {
    backgroundColor: ARCADE.bgCard,
    color: ARCADE.textMuted,
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  reqPillDone: { color: ARCADE.mint },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  categoryTag: {
    backgroundColor: 'rgba(255, 215, 0, 0.14)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.45)',
  },
  categoryTagText: { color: ARCADE.gold, fontSize: 11, fontWeight: '800' },
  unlockedFooterRight: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  ackActionText: { color: ARCADE.mint, fontSize: 11, fontWeight: '900' },
  unlockedDateText: { color: ARCADE.textMuted, fontSize: 11, fontWeight: '700' },
  lockedFooterText: { color: ARCADE.textMuted, fontSize: 11, fontWeight: '700' },
  centerState: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28, gap: 10 },
  stateText: { color: ARCADE.textMuted, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  lockedGate: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 28, gap: 12 },
  lockedIconRing: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: ARCADE.bgCard,
    borderWidth: 2,
    borderColor: ARCADE.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedTitle: { color: ARCADE.gold, fontSize: 20, fontWeight: '900', textAlign: 'center' },
  lockedBody: { color: ARCADE.textMuted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  signInBtn: {
    marginTop: 6,
    backgroundColor: ARCADE.gold,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 14,
  },
  signInBtnText: { color: ARCADE.bgDeep, fontSize: 13, fontWeight: '900', letterSpacing: 0.6 },
});

export default AchievementModal;

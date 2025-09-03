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
  TouchableNativeFeedback,
  StatusBar,
  Vibration,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from 'react-native-vector-icons/FontAwesome';
import { LinearGradient } from 'expo-linear-gradient';
import { achievementTracker } from '../Context/AchievementTracker';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export const ACHIEVEMENTS_DATA = [
  {
    id: 'first_game',
    title: 'Game Show Debut',
    description: 'Play your first game of TriviaDARE',
    icon: '🎬',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Milestone',
    rarity: 'common',
    progressType: 'boolean',
    target: 1,
    statKey: 'gamesPlayed',
    show: true
  },
  {
    id: 'dares_only',
    title: 'Dare Devil',
    description: 'Complete a Dares Only game',
    icon: '😈',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Game Mode',
    rarity: 'common',
    progressType: 'boolean',
    target: 1,
    statKey: 'daresOnlyGamesCompleted',
    show: true
  },
  {
    id: 'streak_5',
    title: 'Knowledge Master',
    description: 'Answer 5 questions correctly in a row',
    icon: '🧠',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Skill',
    rarity: 'uncommon',
    progressType: 'incremental',
    target: 5,
    statKey: 'maxCorrectStreak',
    show: true
  },
  {
    id: 'pack_collector',
    title: 'Pack Collector',
    description: 'Purchase your first trivia pack',
    icon: '💰',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Purchase',
    rarity: 'common',
    progressType: 'boolean',
    target: 1,
    statKey: 'purchasedPacks',
    show: true
  },
  {
    id: 'video_star',
    title: 'Hidden',
    description: 'Hidden Achievement',
    icon: '📹',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Content',
    rarity: 'uncommon',
    progressType: 'hidden',
    show: false
  },
  {
    id: 'trivia_master',
    title: 'Trivia Master',
    description: 'Complete 10 TriviaDARE games',
    icon: '👑',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Milestone',
    rarity: 'rare',
    progressType: 'incremental',
    target: 10,
    statKey: 'gamesPlayed',
    show: true
  },
  {
    id: 'speed_demon',
    title: 'Speed Demon',
    description: 'Answer a question in under 3 seconds',
    icon: '⚡',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Skill',
    rarity: 'rare',
    progressType: 'time',
    target: 3000,
    statKey: 'fastestAnswerTime',
    isTimeReverse: true,
    show: true
  },
  {
    id: 'dare_master',
    title: 'Dare Master',
    description: 'Complete 25 dares',
    icon: '🎭',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Challenge',
    rarity: 'epic',
    progressType: 'incremental',
    target: 25,
    statKey: 'daresCompleted',
    show: true
  },
  {
    id: 'dares_only_debut',
    title: 'Challenge Accepted',
    description: 'Complete your first DaresONLY game',
    icon: '🎯',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Game Mode',
    rarity: 'common',
    progressType: 'boolean',
    target: 1,
    statKey: 'daresOnlyGamesCompleted',
    show: true
  },
  {
    id: 'trivia_only_debut',
    title: 'Pure Knowledge',
    description: 'Complete your first TriviaONLY game',
    icon: '📚',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Game Mode',
    rarity: 'common',
    progressType: 'boolean',
    target: 1,
    statKey: 'triviaOnlyGamesCompleted',
    show: true
  },
  {
    id: 'dares_only_master',
    title: 'Dare Champion',
    description: 'Complete 10 DaresONLY games',
    icon: '🏅',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Game Mode',
    rarity: 'uncommon',
    progressType: 'incremental',
    target: 10,
    statKey: 'daresOnlyGamesCompleted',
    show: true
  },
  {
    id: 'trivia_only_master',
    title: 'Scholar Supreme',
    description: 'Complete 10 TriviaONLY games',
    icon: '🎓',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Game Mode',
    rarity: 'uncommon',
    progressType: 'incremental',
    target: 10,
    statKey: 'triviaOnlyGamesCompleted',
    show: true
  },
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
      { statKey: 'daresOnlyGamesCompleted', target: 5, label: 'DaresONLY' }
    ],
    show: true
  },
  {
    id: 'pack_enthusiast',
    title: 'Pack Enthusiast',
    description: 'Purchase 3 different trivia packs',
    icon: '🛒',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Purchase',
    rarity: 'uncommon',
    progressType: 'incremental',
    target: 3,
    statKey: 'purchasedPacks',
    show: true
  },
  {
    id: 'pack_library',
    title: 'Library Owner',
    description: 'Purchase 5 different trivia packs',
    icon: '📚',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Purchase',
    rarity: 'rare',
    progressType: 'incremental',
    target: 5,
    statKey: 'purchasedPacks',
    show: true
  },
  {
    id: 'pack_completionist',
    title: 'Pack Completionist',
    description: 'Purchase all available trivia packs',
    icon: '💎',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Purchase',
    rarity: 'epic',
    progressType: 'incremental',
    target: 10,
    statKey: 'purchasedPacks',
    show: true
  },
  {
    id: 'perfect_game',
    title: 'Flawless Victory',
    description: 'Complete a game with no wrong answers',
    icon: '💎',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Skill',
    rarity: 'rare',
    progressType: 'incremental',
    target: 1,
    statKey: 'perfectGames',
    show: true
  },
  {
    id: 'streak_10',
    title: 'Genius Level',
    description: 'Answer 10 questions correctly in a row',
    icon: '🔥',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Skill',
    rarity: 'rare',
    progressType: 'incremental',
    target: 10,
    statKey: 'maxCorrectStreak',
    show: true
  },
  {
    id: 'streak_25',
    title: 'Unstoppable Mind',
    description: 'Answer 25 questions correctly in a row',
    icon: '🌟',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Skill',
    rarity: 'epic',
    progressType: 'incremental',
    target: 25,
    statKey: 'maxCorrectStreak',
    show: true
  },
  {
    id: 'lightning_round',
    title: 'Lightning Round',
    description: 'Answer correctly in under 2 seconds',
    icon: '⚡',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Skill',
    rarity: 'epic',
    progressType: 'time',
    target: 2000,
    statKey: 'fastestAnswerTime',
    isTimeReverse: true,
    show: true
  },
  {
    id: 'games_25',
    title: 'Devoted Player',
    description: 'Complete 25 games',
    icon: '🏆',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Milestone',
    rarity: 'uncommon',
    progressType: 'incremental',
    target: 25,
    statKey: 'gamesPlayed',
    show: true
  },
  {
    id: 'games_50',
    title: 'Trivia Veteran',
    description: 'Complete 50 games',
    icon: '🎖️',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Milestone',
    rarity: 'rare',
    progressType: 'incremental',
    target: 50,
    statKey: 'gamesPlayed',
    show: true
  },
  {
    id: 'games_100',
    title: 'Hall of Famer',
    description: 'Complete 100 games',
    icon: '🏛️',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Milestone',
    rarity: 'legendary',
    progressType: 'incremental',
    target: 100,
    statKey: 'gamesPlayed',
    show: true
  },
  {
    id: 'dare_enthusiast',
    title: 'Dare Enthusiast',
    description: 'Complete 10 dares',
    icon: '🎪',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Challenge',
    rarity: 'uncommon',
    progressType: 'incremental',
    target: 10,
    statKey: 'daresCompleted',
    show: true
  },
  {
    id: 'dare_legend',
    title: 'Dare Legend',
    description: 'Complete 50 dares',
    icon: '🎭',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Challenge',
    rarity: 'epic',
    progressType: 'incremental',
    target: 50,
    statKey: 'daresCompleted',
    show: true
  },
  {
    id: 'quick_dare',
    title: 'Quick on the Draw',
    description: 'Complete a dare in under 10 seconds',
    icon: '🏃',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Challenge',
    rarity: 'rare',
    progressType: 'time',
    target: 10000,
    statKey: 'quickestDareTime',
    isTimeReverse: true,
    show: true
  },
  {
    id: 'completionist',
    title: 'The Completionist',
    description: 'Unlock all other achievements',
    icon: '🌈',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Milestone',
    rarity: 'legendary',
    progressType: 'special',
    show: true
  },
  {
    id: 'session_player',
    title: 'Session Player',
    description: 'Play 3 games in one session',
    icon: '🕐',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Session',
    rarity: 'common',
    progressType: 'incremental',
    target: 3,
    statKey: 'gamesInCurrentSession',
    show: true
  },
  {
    id: 'marathon_player',
    title: 'Marathon Player',
    description: 'Play 5 games in one session',
    icon: '🏃‍♂️',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Session',
    rarity: 'uncommon',
    progressType: 'incremental',
    target: 5,
    statKey: 'gamesInCurrentSession',
    show: true
  },
  {
    id: 'pack_explorer',
    title: 'Pack Explorer',
    description: 'Use 3 different trivia packs',
    icon: '🗺️',
    unlocked: false,
    unlockedDate: null,
    acknowledged: false,
    category: 'Exploration',
    rarity: 'uncommon',
    progressType: 'incremental',
    target: 3,
    statKey: 'usedPacks',
    show: true
  }
];

// Helper function to get only visible achievements
const getVisibleAchievements = (achievements) => {
  return achievements.filter(achievement => achievement.show !== false);
};

// Updated stats calculation to only count visible achievements
const calculateVisibleAchievementStats = (achievements) => {
  const visibleAchievements = getVisibleAchievements(achievements);
  const unlockedAchievements = visibleAchievements.filter(a => a.unlocked).length;
  const totalAchievements = visibleAchievements.length;
  const completionRate = totalAchievements > 0 ? Math.round((unlockedAchievements / totalAchievements) * 100) : 0;
  
  return { unlockedAchievements, totalAchievements, completionRate };
};

// Updated category filtering to only show categories with visible achievements
const getVisibleCategories = (achievements) => {
  const visibleAchievements = getVisibleAchievements(achievements);
  const categoriesWithAchievements = [...new Set(visibleAchievements.map(a => a.category))];
  return categoriesWithAchievements;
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
      if (!statValue || statValue === null) {
        return { current: 0, target: achievement.target, percentage: 0, timeText: 'Not achieved yet' };
      }
      
      if (achievement.isTimeReverse) {
        const percentage = statValue <= achievement.target ? 100 : 0;
        const timeText = `Best: ${(statValue / 1000).toFixed(1)}s`;
        return { current: statValue, target: achievement.target, percentage, timeText };
      }
      
      const percentage = achievement.target > 0 ? Math.min((statValue / achievement.target) * 100, 100) : 0;
      const timeText = `Time: ${(statValue / 1000).toFixed(1)}s`;
      return { current: statValue, target: achievement.target, percentage, timeText };
    }
    
    case 'complex': {
      if (achievement.requirements) {
        const requirements = achievement.requirements.map(req => {
          const statValue = getStatValue(gameStats, req.statKey);
          return {
            ...req,
            current: statValue,
            completed: statValue >= req.target
          };
        });
        
        const completedRequirements = requirements.filter(req => req.completed).length;
        const percentage = achievement.requirements.length > 0 ? 
          (completedRequirements / achievement.requirements.length) * 100 : 0;
        
        return { 
          current: completedRequirements, 
          target: achievement.requirements.length, 
          percentage,
          requirements
        };
      }
      break;
    }
    
    case 'special': {
      if (achievement.id === 'completionist') {
        return { current: 0, target: 1, percentage: 0 };
      }
      break;
    }
    
    case 'hidden':
    default:
      return { current: 0, target: 1, percentage: 0 };
  }
  
  return { current: 0, target: 1, percentage: 0 };
};

const getStatValue = (gameStats, statKey) => {
  if (!gameStats || !statKey) return 0;
  
  const value = gameStats[statKey];
  
  if (value instanceof Set) {
    return value.size;
  }
  
  if (Array.isArray(value)) {
    return value.length;
  }
  
  return value || 0;
};

const ProgressBadge = ({ progress = 0, color = '#FFD700', size = 50 }) => {
  const badgeSize = size * 0.4;
  
  if (progress === 0 || progress >= 100) return null;
  
  return (
    <View style={{
      position: 'absolute',
      top: -5,
      left: -5,
      width: badgeSize,
      height: badgeSize,
      backgroundColor: color,
      borderRadius: badgeSize / 2,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 2,
      borderColor: '#FFFFFF',
      zIndex: 10,
    }}>
      <Text style={{
        color: '#1A237E',
        fontSize: Math.max(8, badgeSize * 0.25),
        fontWeight: 'bold',
      }}>
        {Math.round(progress)}%
      </Text>
    </View>
  );
};

const ProgressBar = ({ width = 200, height = 8, progress = 0, color = '#FFD700', backgroundColor = 'rgba(255,255,255,0.2)', animated = true }) => {
  const animatedWidth = useRef(new Animated.Value(0)).current;
  
  useEffect(() => {
    if (animated) {
      Animated.timing(animatedWidth, {
        toValue: progress,
        duration: 800,
        useNativeDriver: false,
      }).start();
    } else {
      animatedWidth.setValue(progress);
    }
  }, [progress, animated]);
  
  return (
    <View style={[styles.progressBarContainer, { width, height, backgroundColor }]}>
      <Animated.View
        style={[
          styles.progressBarFill,
          {
            height,
            backgroundColor: color,
            width: animatedWidth.interpolate({
              inputRange: [0, 100],
              outputRange: ['0%', '100%'],
            }),
          },
        ]}
      />
    </View>
  );
};

const AchievementCard = React.memo(({ achievement, index, onAcknowledge, firebaseContext, gameStats }) => {
  const slideInAnim = useRef(new Animated.Value(0)).current;
  
  const rarityColors = {
    common: '#8E8E8E',
    uncommon: '#2E7D32',
    rare: '#1976D2',
    epic: '#7B1FA2',
    legendary: '#FF6F00'
  };

  const rarityColor = rarityColors[achievement.rarity] || rarityColors.common;
  const isNewAchievement = achievement.unlocked && !achievement.acknowledged;
  
  const progressData = useMemo(() => {
    return calculateAchievementProgress(achievement, gameStats);
  }, [achievement, gameStats]);

  useEffect(() => {
    Animated.timing(slideInAnim, {
      toValue: 1,
      duration: 300,
      delay: index * 50,
      useNativeDriver: true,
    }).start();
  }, [index]);

  const handleAcknowledge = async () => {
    if (isNewAchievement && onAcknowledge) {
      await onAcknowledge(achievement.id);
    }
  };

  const renderProgressIndicator = () => {
    if (achievement.progressType === 'hidden' || achievement.unlocked) {
      return null;
    }

    const isNearComplete = progressData.percentage >= 80;
    const progressColor = isNearComplete ? '#4CAF50' : rarityColor;

    switch (achievement.progressType) {
      case 'boolean':
      case 'incremental':
        return (
          <View style={styles.progressSection}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressText}>
                {progressData.current}/{progressData.target}
              </Text>
              <Text style={styles.progressPercentage}>
                {Math.round(progressData.percentage)}%
              </Text>
            </View>
            <ProgressBar
              width={200}
              height={4}
              progress={progressData.percentage}
              color={progressColor}
            />
            {progressData.percentage > 0 && progressData.percentage < 100 && (
              <Text style={styles.progressHint}>
                {achievement.target - progressData.current} more to go!
              </Text>
            )}
          </View>
        );
      
      case 'time':
        if (!progressData.current || progressData.current === 0) {
          return (
            <View style={styles.progressSection}>
              <Text style={styles.progressHint}>Complete a game to track progress</Text>
            </View>
          );
        }
        
        return (
          <View style={styles.progressSection}>
            <Text style={styles.progressText}>{progressData.timeText}</Text>
            {achievement.isTimeReverse && progressData.current > achievement.target && (
              <Text style={styles.progressHint}>
                Need: {(achievement.target / 1000).toFixed(1)}s or faster
              </Text>
            )}
            {achievement.isTimeReverse && progressData.percentage === 100 && (
              <Text style={styles.progressCompleted}>✅ Target achieved!</Text>
            )}
          </View>
        );
      
      case 'complex':
        return (
          <View style={styles.progressSection}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressText}>
                {progressData.current}/{progressData.target} modes complete
              </Text>
              <Text style={styles.progressPercentage}>
                {Math.round(progressData.percentage)}%
              </Text>
            </View>
            <ProgressBar
              width={200}
              height={4}
              progress={progressData.percentage}
              color={progressColor}
            />
            {progressData.requirements && (
              <View style={styles.requirementsList}>
                {progressData.requirements.map((req, idx) => (
                  <Text key={idx} style={[
                    styles.requirementText,
                    req.completed && styles.requirementCompleted
                  ]}>
                    {req.completed ? '✅' : '⭕'} {req.label || req.statKey}: {req.current}/{req.target}
                  </Text>
                ))}
              </View>
            )}
          </View>
        );
      
      default:
        return null;
    }
  };

  const cardStyle = [
    styles.achievementCard,
    achievement.unlocked ? styles.achievementUnlocked : styles.achievementLocked,
    isNewAchievement && styles.newAchievementCard,
    achievement.unlocked && achievement.rarity !== 'common' && {
      borderColor: rarityColor,
      borderWidth: 3,
    },
    {
      opacity: slideInAnim,
      transform: [{
        translateY: slideInAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [20, 0],
        })
      }]
    }
  ];

  return (
    <TouchableOpacity 
      onPress={handleAcknowledge} 
      disabled={!isNewAchievement}
      activeOpacity={isNewAchievement ? 0.7 : 1}
      style={{ flexGrow: 0 }}
    >
      <Animated.View style={cardStyle}>
        {isNewAchievement && (
          <View style={styles.newAchievementIndicator}>
            <Text style={styles.newAchievementText}>NEW!</Text>
          </View>
        )}
        
        <View style={styles.achievementHeader}>
          <View style={styles.iconContainer}>
            <Text style={[
              styles.achievementIcon,
              !achievement.unlocked && styles.lockedIcon
            ]}>
              {achievement.icon}
            </Text>
            {!achievement.unlocked && progressData.percentage > 0 && achievement.progressType !== 'hidden' && (
              <ProgressBadge
                progress={progressData.percentage}
                color={rarityColor}
                size={40}
              />
            )}
          </View>
          
          <View style={styles.achievementInfo}>
            <View style={styles.titleRow}>
              <Text style={[
                styles.achievementTitle,
                !achievement.unlocked && styles.lockedText,
                isNewAchievement && styles.newAchievementTitle
              ]}>
                {achievement.title}
              </Text>
              {achievement.rarity !== 'common' && (
                <View style={[styles.rarityBadge, { backgroundColor: rarityColor }]}>
                  <Text style={styles.rarityText}>
                    {achievement.rarity.toUpperCase()}
                  </Text>
                </View>
              )}
            </View>
            <Text style={[
              styles.achievementDescription,
              !achievement.unlocked && styles.lockedText
            ]}>
              {achievement.description}
            </Text>
          </View>
          
          {achievement.unlocked && (
            <View style={styles.checkmarkBadge}>
              <Icon name="check" size={16} color="#FFFFFF" />
            </View>
          )}
        </View>
        
        {renderProgressIndicator()}
        
        <View style={styles.achievementFooter}>
          <View style={styles.categoryBadge}>
            <Text style={styles.categoryText}>{achievement.category}</Text>
          </View>
          {achievement.unlocked && achievement.unlockedDate ? (
            <Text style={styles.unlockDate}>
              Unlocked: {new Date(achievement.unlockedDate).toLocaleDateString()}
            </Text>
          ) : progressData.percentage > 0 && achievement.progressType !== 'hidden' && (
            <Text style={styles.progressStatusText}>
              {progressData.percentage >= 90 ? 'Almost there!' : 'In progress...'}
            </Text>
          )}
        </View>
        
        {isNewAchievement && (
          <View style={styles.tapHint}>
            <Text style={styles.tapHintText}>Tap to acknowledge</Text>
          </View>
        )}
      </Animated.View>
    </TouchableOpacity>
  );
});

const loadFromFirebase = async (firebaseContext) => {
  if (!firebaseContext || !firebaseContext.user || firebaseContext.user.isAnonymous) {
    return null;
  }

  try {
    const { ref, get } = await import('firebase/database');
    const database = firebaseContext.database;
    
    if (!database) {
      return null;
    }
    
    const achievementsRef = ref(database, `users/${firebaseContext.user.uid}/achievements`);
    const snapshot = await get(achievementsRef);
    
    if (snapshot.exists()) {
      return snapshot.val();
    } else {
      return null;
    }
  } catch (error) {
    console.error('Error loading from Firebase:', error);
    return null;
  }
};

const saveToFirebase = async (achievements, firebaseContext) => {
  if (!firebaseContext || !firebaseContext.user || firebaseContext.user.isAnonymous) {
    return false;
  }

  try {
    const { ref, set } = await import('firebase/database');
    const database = firebaseContext.database;
    
    if (!database) {
      return false;
    }
    
    const achievementsRef = ref(database, `users/${firebaseContext.user.uid}/achievements`);
    
    const firebaseData = {};
    achievements.forEach(achievement => {
      if (achievement.unlocked) {
        firebaseData[achievement.id] = {
          unlockedDate: achievement.unlockedDate || new Date().toISOString()
        };
      }
    });
    
    await set(achievementsRef, firebaseData);
    return true;
  } catch (error) {
    console.error('Error saving to Firebase:', error);
    return false;
  }
};

const mergeAchievements = (localAchievements, firebaseData) => {
  if (!firebaseData) {
    return localAchievements;
  }
  
  const merged = localAchievements.map(localAchievement => {
    const firebaseAchievement = firebaseData[localAchievement.id];
    
    if (!firebaseAchievement) {
      return localAchievement;
    }
    
    return {
      ...localAchievement,
      unlocked: true,
      unlockedDate: firebaseAchievement.unlockedDate || localAchievement.unlockedDate,
      acknowledged: localAchievement.acknowledged
    };
  });
  
  return merged;
};

export const loadAchievements = async (firebaseContext = null) => {
  try {
    let localAchievements = ACHIEVEMENTS_DATA;
    try {
      const savedAchievements = await AsyncStorage.getItem('achievements');
      if (savedAchievements) {
        const parsed = JSON.parse(savedAchievements);
        localAchievements = ACHIEVEMENTS_DATA.map(defaultAchievement => {
          const saved = parsed.find(a => a.id === defaultAchievement.id);
          return saved ? { ...defaultAchievement, ...saved } : defaultAchievement;
        });
      }
    } catch (localError) {
      console.error('Error loading local achievements:', localError);
    }
    
    if (firebaseContext && firebaseContext.user && !firebaseContext.user.isAnonymous) {
      const firebaseData = await loadFromFirebase(firebaseContext);
      
      if (firebaseData) {
        const mergedAchievements = mergeAchievements(localAchievements, firebaseData);
        
        try {
          await AsyncStorage.setItem('achievements', JSON.stringify(mergedAchievements));
        } catch (saveError) {
          console.error('Error saving merged achievements locally:', saveError);
        }
        
        return mergedAchievements;
      }
    }
    
    return localAchievements;
  } catch (error) {
    console.error('Error loading achievements:', error);
    return ACHIEVEMENTS_DATA;
  }
};

export const saveAchievements = async (achievements, firebaseContext = null) => {
  try {
    let localSuccess = false;
    try {
      await AsyncStorage.setItem('achievements', JSON.stringify(achievements));
      localSuccess = true;
    } catch (localError) {
      console.error('Error saving to local storage:', localError);
    }
    
    let firebaseSuccess = false;
    if (firebaseContext && firebaseContext.user && !firebaseContext.user.isAnonymous) {
      firebaseSuccess = await saveToFirebase(achievements, firebaseContext);
    }
    
    return localSuccess;
  } catch (error) {
    console.error('Error saving achievements:', error);
    return false;
  }
};

export const unlockAchievementHelper = async (achievementId, firebaseContext = null) => {
  try {
    const currentAchievements = await loadAchievements(firebaseContext);
    const existingAchievement = currentAchievements.find(a => a.id === achievementId);
    
    if (!existingAchievement) {
      console.error('Achievement not found:', achievementId);
      return null;
    }
    
    if (existingAchievement.unlocked) {
      return null;
    }
    
    const updatedAchievements = currentAchievements.map(achievement => {
      if (achievement.id === achievementId) {
        return {
          ...achievement,
          unlocked: true,
          unlockedDate: new Date().toISOString(),
          acknowledged: false
        };
      }
      return achievement;
    });
    
    const success = await saveAchievements(updatedAchievements, firebaseContext);
    
    if (success) {
      return updatedAchievements;
    } else {
      console.error('Failed to save unlocked achievement:', achievementId);
      return null;
    }
  } catch (error) {
    console.error('Error unlocking achievement:', achievementId, error);
    return null;
  }
};

export const acknowledgeAchievement = async (achievementId, firebaseContext = null) => {
  try {
    const currentAchievements = await loadAchievements(firebaseContext);
    
    const updatedAchievements = currentAchievements.map(achievement => {
      if (achievement.id === achievementId && achievement.unlocked && !achievement.acknowledged) {
        return {
          ...achievement,
          acknowledged: true
        };
      }
      return achievement;
    });
    
    const success = await saveAchievements(updatedAchievements, firebaseContext);
    
    if (success) {
      return updatedAchievements;
    }
    
    return null;
  } catch (error) {
    console.error('Error acknowledging achievement:', error);
    return null;
  }
};

// Updated helper functions to work with visible achievements only
export const getUnacknowledgedCount = (achievements) => {
  const visibleAchievements = getVisibleAchievements(achievements);
  return visibleAchievements.filter(achievement => 
    achievement.unlocked && !achievement.acknowledged
  ).length;
};

export const getUnacknowledgedAchievements = (achievements) => {
  const visibleAchievements = getVisibleAchievements(achievements);
  return visibleAchievements.filter(achievement => 
    achievement.unlocked && !achievement.acknowledged
  );
};

export const getUnacknowledgedCountByCategory = (achievements) => {
  const unacknowledged = getUnacknowledgedAchievements(achievements);
  const countsByCategory = {};
  
  unacknowledged.forEach(achievement => {
    countsByCategory[achievement.category] = (countsByCategory[achievement.category] || 0) + 1;
  });
  
  return countsByCategory;
};

// Function to toggle achievement visibility (for admin/dev use)
export const toggleAchievementVisibility = async (achievementId, show, firebaseContext = null) => {
  try {
    const currentAchievements = await loadAchievements(firebaseContext);
    
    const updatedAchievements = currentAchievements.map(achievement => {
      if (achievement.id === achievementId) {
        return {
          ...achievement,
          show: show
        };
      }
      return achievement;
    });
    
    const success = await saveAchievements(updatedAchievements, firebaseContext);
    
    if (success) {
      return updatedAchievements;
    } else {
      console.error('Failed to save achievement visibility toggle:', achievementId);
      return null;
    }
  } catch (error) {
    console.error('Error toggling achievement visibility:', achievementId, error);
    return null;
  }
};

// Function to hide all achievements in a category
export const hideAchievementCategory = async (category, firebaseContext = null) => {
  try {
    const currentAchievements = await loadAchievements(firebaseContext);
    
    const updatedAchievements = currentAchievements.map(achievement => {
      if (achievement.category === category) {
        return {
          ...achievement,
          show: false
        };
      }
      return achievement;
    });
    
    const success = await saveAchievements(updatedAchievements, firebaseContext);
    return success ? updatedAchievements : null;
  } catch (error) {
    console.error('Error hiding achievement category:', category, error);
    return null;
  }
};

// Function to show all achievements in a category
export const showAchievementCategory = async (category, firebaseContext = null) => {
  try {
    const currentAchievements = await loadAchievements(firebaseContext);
    
    const updatedAchievements = currentAchievements.map(achievement => {
      if (achievement.category === category) {
        return {
          ...achievement,
          show: true
        };
      }
      return achievement;
    });
    
    const success = await saveAchievements(updatedAchievements, firebaseContext);
    return success ? updatedAchievements : null;
  } catch (error) {
    console.error('Error showing achievement category:', category, error);
    return null;
  }
};

export { unlockAchievementHelper as unlockAchievement };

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

const responsiveFont = (phoneSize) => {
  if (isTablet()) {
    return Math.round(phoneSize * 1.3);
  }
  return phoneSize;
};

const responsiveSpacing = (phoneSize) => {
  if (isTablet()) {
    return Math.round(phoneSize * 1.4);
  }
  return phoneSize;
};

const responsiveSize = (phoneSize) => {
  if (isTablet()) {
    return Math.round(phoneSize * 1.25);
  }
  return phoneSize;
};

const AchievementModal = ({ 
  visible, 
  onClose, 
  achievements = [], 
  onAchievementsUpdate,
  firebaseContext = null
}) => {
  const [selectedCategory, setSelectedCategory] = useState('Milestone');
  const [loadingAchievements, setLoadingAchievements] = useState(false);
  const [localAchievements, setLocalAchievements] = useState(achievements);
  const [gameStats, setGameStats] = useState({});
  const [loadingStats, setLoadingStats] = useState(false);
  const modalScale = useRef(new Animated.Value(0)).current;

  // Load stats from AchievementTracker when modal becomes visible
  useEffect(() => {
    const loadGameStats = async () => {
      if (visible) {
        setLoadingStats(true);
        try {
          await achievementTracker.loadStats();
          const currentStats = await achievementTracker.getCurrentStats();
          setGameStats(currentStats);
        } catch (error) {
          console.error('Error loading game stats for achievements:', error);
          setGameStats({});
        } finally {
          setLoadingStats(false);
        }
      }
    };

    loadGameStats();
  }, [visible]);

  useEffect(() => {
    const loadModalAchievements = async () => {
      if (visible) {
        setLoadingAchievements(true);
        try {
          const loadedAchievements = await loadAchievements(firebaseContext);
          
          setLocalAchievements(loadedAchievements);
          
          if (onAchievementsUpdate) {
            onAchievementsUpdate(loadedAchievements);
          }
        } catch (error) {
          console.error('Error loading achievements for modal:', error);
        } finally {
          setLoadingAchievements(false);
        }
      }
    };

    loadModalAchievements();
  }, [visible, firebaseContext?.user?.uid]);

  const handleAchievementAcknowledge = async (achievementId) => {
    try {
      const updatedAchievements = await acknowledgeAchievement(achievementId, firebaseContext);
      
      if (updatedAchievements) {
        setLocalAchievements(updatedAchievements);
        
        if (onAchievementsUpdate) {
          onAchievementsUpdate(updatedAchievements);
        }
      }
    } catch (error) {
      console.error('Error acknowledging achievement:', error);
    }
  };

  const currentAchievements = localAchievements.length > 0 ? localAchievements : achievements;

  // Updated to use visible achievements only
  const achievementStats = useMemo(() => {
    return calculateVisibleAchievementStats(currentAchievements);
  }, [currentAchievements]);

  const { unlockedAchievements, totalAchievements, completionRate } = achievementStats;

  // Updated filtering to only include visible achievements
  const filteredAchievements = useMemo(() => {
    const visibleAchievements = getVisibleAchievements(currentAchievements);
    const filtered = visibleAchievements.filter(a => a.category === selectedCategory);
    
    return filtered.sort((a, b) => {
      const aIsUnacknowledged = a.unlocked && !a.acknowledged;
      const bIsUnacknowledged = b.unlocked && !b.acknowledged;
      
      if (aIsUnacknowledged && !bIsUnacknowledged) return -1;
      if (!aIsUnacknowledged && bIsUnacknowledged) return 1;
      
      if (!a.unlocked && !b.unlocked) {
        const aProgress = calculateAchievementProgress(a, gameStats);
        const bProgress = calculateAchievementProgress(b, gameStats);
        return bProgress.percentage - aProgress.percentage;
      }
      
      const aIsLocked = !a.unlocked;
      const bIsLocked = !b.unlocked;
      
      if (aIsLocked && !bIsLocked) return -1;
      if (!aIsLocked && bIsLocked) return 1;
      
      return 0;
    });
  }, [currentAchievements, selectedCategory, gameStats]);

  // Updated to only show categories with visible achievements
  const achievementCategories = useMemo(() => {
    return getVisibleCategories(currentAchievements);
  }, [currentAchievements]);

  // Updated to only count unacknowledged visible achievements
  const unacknowledgedCountsByCategory = useMemo(() => {
    const visibleAchievements = getVisibleAchievements(currentAchievements);
    return getUnacknowledgedCountByCategory(visibleAchievements);
  }, [currentAchievements]);

  // Auto-select first available category if current category has no visible achievements
  useEffect(() => {
    if (achievementCategories.length > 0 && !achievementCategories.includes(selectedCategory)) {
      setSelectedCategory(achievementCategories[0]);
    }
  }, [achievementCategories, selectedCategory]);

  useEffect(() => {
    if (visible) {
      if (Platform.OS === 'android') {
        StatusBar.setBackgroundColor('rgba(0,0,0,0.8)', true);
      }
      
      Animated.spring(modalScale, {
        toValue: 1,
        tension: 100,
        friction: 8,
        useNativeDriver: true,
      }).start();
    } else {
      modalScale.setValue(0);
      
      if (Platform.OS === 'android') {
        StatusBar.setBackgroundColor('transparent', true);
      }
    }
  }, [visible]);

  const handleClose = useCallback(() => {
    Animated.timing(modalScale, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      onClose();
    });
  }, [onClose]);

  const handleCategorySelect = useCallback((category) => {
    setSelectedCategory(category);
    if (Platform.OS === 'android') {
      Vibration.vibrate(25);
    }
  }, []);

  const CloseButton = () => {
    if (Platform.OS === 'android') {
      return (
        <View style={{
          borderRadius: responsiveSize(20),
          overflow: 'hidden'
        }}>
          <TouchableNativeFeedback
            onPress={handleClose}
            background={TouchableNativeFeedback.Ripple('rgba(255,255,255,0.2)', true)}
          >
            <View style={styles.closeButton}>
              <Icon name="times" size={responsiveSize(24)} color="#FFD700" />
            </View>
          </TouchableNativeFeedback>
        </View>
      );
    }

    return (
      <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
        <Icon name="times" size={responsiveSize(24)} color="#FFD700" />
      </TouchableOpacity>
    );
  };

  const CategoryButton = ({ category }) => {
    const isActive = selectedCategory === category;
    const unacknowledgedCount = unacknowledgedCountsByCategory[category] || 0;
    const hasNewAchievements = unacknowledgedCount > 0;
    
    // Updated to only count visible achievements in this category
    const visibleAchievements = getVisibleAchievements(currentAchievements);
    const categoryAchievements = visibleAchievements.filter(a => a.category === category);
    const unlockedCount = categoryAchievements.filter(a => a.unlocked).length;
    const totalCount = categoryAchievements.length;
    
    if (Platform.OS === 'android') {
      return (
        <View style={{
          borderRadius: responsiveSize(15),
          overflow: 'hidden',
          marginRight: responsiveSpacing(10),
          position: 'relative',
        }}>
          <TouchableNativeFeedback
            onPress={() => handleCategorySelect(category)}
            background={TouchableNativeFeedback.Ripple('rgba(255,255,255,0.2)', false)}
          >
            <View style={[
              styles.categoryButton,
              isActive && styles.categoryButtonActive,
              hasNewAchievements && !isActive && styles.categoryButtonWithNew
            ]}>
              <Text style={[
                styles.categoryButtonText,
                isActive && styles.categoryButtonTextActive,
                hasNewAchievements && !isActive && styles.categoryButtonTextWithNew
              ]}>
                {category} ({unlockedCount}/{totalCount})
              </Text>
            </View>
          </TouchableNativeFeedback>
          {hasNewAchievements && (
            <View style={styles.categoryNotificationBadge}>
              <Text style={styles.categoryNotificationText}>
                {unacknowledgedCount}
              </Text>
            </View>
          )}
        </View>
      );
    }

    return (
      <View style={{ position: 'relative', marginRight: responsiveSpacing(10) }}>
        <TouchableOpacity
          key={category}
          style={[
            styles.categoryButton,
            isActive && styles.categoryButtonActive,
            hasNewAchievements && !isActive && styles.categoryButtonWithNew
          ]}
          onPress={() => handleCategorySelect(category)}
        >
          <Text style={[
            styles.categoryButtonText,
            isActive && styles.categoryButtonTextActive,
            hasNewAchievements && !isActive && styles.categoryButtonTextWithNew
          ]}>
            {category} ({unlockedCount}/{totalCount})
          </Text>
        </TouchableOpacity>
        {hasNewAchievements && (
          <View style={styles.categoryNotificationBadge}>
            <Text style={styles.categoryNotificationText}>
              {unacknowledgedCount}
            </Text>
          </View>
        )}
      </View>
    );
  };

  if (!visible) return null;

  return (
    <Modal
      transparent={true}
      visible={visible}
      onRequestClose={handleClose}
      animationType="fade"
      statusBarTranslucent={true}
    >
      <View style={styles.modalOverlay}>
        <TouchableOpacity 
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
          activeOpacity={1}
          onPress={handleClose}
        />
        
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', pointerEvents: 'box-none' }}>
          <Animated.View style={[
            styles.modalContainer,
            {
              transform: [{ scale: modalScale }]
            }
          ]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleContainer}>
                <Text style={styles.modalTitle}>🏆 HALL OF FAME 🏆</Text>
                <Text style={styles.completionStats}>
                  {unlockedAchievements}/{totalAchievements} Complete ({completionRate}%)
                </Text>
                {firebaseContext && firebaseContext.user && !firebaseContext.user.isAnonymous && (
                  <Text style={styles.syncStatus}>
                    ☁️ Synced to Account
                  </Text>
                )}
                {loadingStats && (
                  <Text style={styles.syncStatus}>
                    📊 Loading progress...
                  </Text>
                )}
              </View>
              <CloseButton />
            </View>

            <View style={styles.progressContainer}>
              <View style={styles.progressBar}>
                <Animated.View 
                  style={[
                    styles.progressFill,
                    { width: `${completionRate}%` }
                  ]} 
                />
              </View>
              {completionRate === 100 && (
                <Text style={styles.perfectText}>🌟 PERFECT! 🌟</Text>
              )}
            </View>

            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              style={styles.categoryFilter}
              contentContainerStyle={{ paddingHorizontal: responsiveSpacing(20) }}
            >
              {achievementCategories.map(category => (
                <CategoryButton key={category} category={category} />
              ))}
            </ScrollView>

            <View style={[styles.achievementsContainer, { 
              height: SCREEN_HEIGHT * 0.85 - 180
            }]}>
              {loadingAchievements || loadingStats ? (
                <View style={styles.loadingState}>
                  <Text style={styles.loadingText}>
                    {loadingAchievements ? 'Loading achievements...' : 'Loading progress...'}
                  </Text>
                </View>
              ) : filteredAchievements.length > 0 ? (
                <FlatList
                  data={filteredAchievements}
                  keyExtractor={(item) => item.id}
                  renderItem={({ item, index }) => (
                    <AchievementCard 
                      achievement={item} 
                      index={index}
                      onAcknowledge={handleAchievementAcknowledge}
                      firebaseContext={firebaseContext}
                      gameStats={gameStats}
                    />
                  )}
                  showsVerticalScrollIndicator={true}
                  bounces={true}
                  contentContainerStyle={styles.achievementsContentContainer}
                  style={styles.achievementsList}
                  nestedScrollEnabled={true}
                  keyboardShouldPersistTaps="handled"
                  removeClippedSubviews={false}
                  scrollEventThrottle={16}
                />
              ) : (
                <View style={styles.emptyState}>
                  <Icon 
                    name="trophy" 
                    size={responsiveSize(50)} 
                    color="#FFD700" 
                    style={{ opacity: 0.5 }}
                  />
                  <Text style={styles.emptyStateText}>
                    No {selectedCategory} achievements unlocked yet!
                  </Text>
                </View>
              )}
            </View>
          </Animated.View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
  },
  modalContainer: {
    backgroundColor: 'rgba(26,35,126,0.98)',
    borderRadius: responsiveSize(20),
    width: isTablet() ? Math.min(600, SCREEN_WIDTH * 0.8) : SCREEN_WIDTH * 0.95,
    height: SCREEN_HEIGHT * 0.85,
    borderWidth: responsiveSize(3),
    borderColor: '#FFD700',
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
      },
      android: {
        elevation: 10,
      }
    })
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: responsiveSpacing(15),
    borderBottomWidth: responsiveSize(2),
    borderBottomColor: '#FFD700',
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderTopLeftRadius: responsiveSize(17),
    borderTopRightRadius: responsiveSize(17),
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.5,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      }
    }),
  },
  modalTitleContainer: {
    flex: 1,
  },
  modalTitle: {
    fontSize: responsiveFont(24),
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  completionStats: {
    color: '#FFFFFF',
    fontSize: responsiveFont(14),
    textAlign: 'center',
    marginTop: responsiveSpacing(5),
    opacity: 0.9,
  },
  syncStatus: {
    color: '#4CAF50',
    fontSize: responsiveFont(12),
    textAlign: 'center',
    marginTop: responsiveSpacing(2),
    opacity: 0.8,
  },
  closeButton: {
    padding: responsiveSpacing(10),
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: responsiveSize(20),
    marginLeft: responsiveSpacing(10),
    minWidth: responsiveSize(44),
    minHeight: responsiveSize(44),
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressContainer: {
    padding: responsiveSpacing(15),
    paddingBottom: responsiveSpacing(8),
  },
  progressBar: {
    height: responsiveSize(8),
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: responsiveSize(4),
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#FFD700',
    borderRadius: responsiveSize(4),
  },
  perfectText: {
    color: '#FFD700',
    fontSize: responsiveFont(16),
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: responsiveSpacing(10),
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  categoryFilter: {
    marginBottom: responsiveSpacing(8),
    maxHeight: responsiveSize(45),
    flexGrow: 0,
  },
  categoryButton: {
    paddingHorizontal: responsiveSpacing(15),
    paddingVertical: responsiveSpacing(8),
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: responsiveSize(15),
    marginRight: responsiveSpacing(10),
    borderWidth: 1,
    borderColor: 'transparent',
    position: 'relative',
  },
  categoryButtonActive: {
    backgroundColor: '#FFD700',
    borderColor: '#FFFFFF',
  },
  categoryButtonWithNew: {
    backgroundColor: 'rgba(255,68,68,0.2)',
    borderColor: '#FF4444',
    borderWidth: responsiveSize(2),
  },
  categoryButtonText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(14),
    fontWeight: '500',
  },
  categoryButtonTextActive: {
    color: '#1A237E',
    fontWeight: 'bold',
  },
  categoryButtonTextWithNew: {
    color: '#FF8888',
    fontWeight: '600',
  },
  categoryNotificationBadge: {
    position: 'absolute',
    top: responsiveSpacing(-5),
    right: responsiveSpacing(-5),
    backgroundColor: '#FF4444',
    borderRadius: responsiveSize(10),
    minWidth: responsiveSize(20),
    height: responsiveSize(20),
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    zIndex: 10,
  },
  categoryNotificationText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(11),
    fontWeight: 'bold',
    textAlign: 'center',
  },
  achievementsContainer: {
    paddingHorizontal: responsiveSpacing(20),
    paddingBottom: responsiveSpacing(10),
  },
  achievementsList: {
    flex: 1,
  },
  achievementsContentContainer: {
    paddingBottom: responsiveSpacing(20),
    paddingTop: responsiveSpacing(5),
  },
  loadingState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: responsiveSpacing(40),
  },
  loadingText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(16),
    textAlign: 'center',
    opacity: 0.7,
  },
  achievementCard: {
    borderRadius: responsiveSize(12),
    padding: responsiveSpacing(12),
    marginBottom: responsiveSpacing(10),
    borderWidth: responsiveSize(2),
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 3,
      },
      android: {
        elevation: 5,
      }
    })
  },
  achievementUnlocked: {
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderColor: '#FFD700',
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOpacity: 0.4,
        shadowRadius: 6,
      },
      android: {
        elevation: 8,
      }
    })
  },
  achievementLocked: {
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderColor: '#666666',
    opacity: 0.7,
  },
  newAchievementCard: {
    borderColor: '#FF4444',
    borderWidth: responsiveSize(3),
    backgroundColor: 'rgba(255,68,68,0.1)',
  },
  newAchievementIndicator: {
    position: 'absolute',
    top: responsiveSpacing(-5),
    right: responsiveSpacing(-5),
    backgroundColor: '#FF4444',
    borderRadius: responsiveSize(12),
    paddingHorizontal: responsiveSpacing(8),
    paddingVertical: responsiveSpacing(2),
    zIndex: 10,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  newAchievementText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(10),
    fontWeight: 'bold',
  },
  newAchievementTitle: {
    color: '#FF4444',
    textShadowColor: 'rgba(255,68,68,0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  tapHint: {
    position: 'absolute',
    bottom: responsiveSpacing(-8),
    right: responsiveSpacing(10),
    backgroundColor: 'rgba(255,68,68,0.9)',
    paddingHorizontal: responsiveSpacing(8),
    paddingVertical: responsiveSpacing(2),
    borderRadius: responsiveSize(8),
  },
  tapHintText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(10),
    fontWeight: '500',
  },
  achievementHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: responsiveSpacing(8),
  },
  iconContainer: {
    position: 'relative',
    marginRight: responsiveSpacing(12),
  },
  achievementIcon: {
    fontSize: responsiveFont(32),
  },
  lockedIcon: {
    opacity: 0.5,
  },
  achievementInfo: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: responsiveSpacing(3),
  },
  achievementTitle: {
    color: '#FFD700',
    fontSize: responsiveFont(16),
    fontWeight: 'bold',
    flex: 1,
  },
  rarityBadge: {
    paddingHorizontal: responsiveSpacing(6),
    paddingVertical: responsiveSpacing(2),
    borderRadius: responsiveSize(8),
    marginLeft: responsiveSpacing(8),
  },
  rarityText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(10),
    fontWeight: 'bold',
  },
  achievementDescription: {
    color: '#FFFFFF',
    fontSize: responsiveFont(13),
    opacity: 0.9,
    lineHeight: responsiveFont(18),
  },
  lockedText: {
    opacity: 0.5,
    color: '#CCCCCC',
  },
  checkmarkBadge: {
    width: responsiveSize(26),
    height: responsiveSize(26),
    backgroundColor: '#4CAF50',
    borderRadius: responsiveSize(13),
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: responsiveSize(2),
    borderColor: '#FFFFFF',
  },
  progressSection: {
    marginBottom: responsiveSpacing(6),
    padding: responsiveSpacing(8),
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: responsiveSize(6),
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: responsiveSpacing(4),
  },
  progressText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(12),
    fontWeight: '600',
  },
  progressPercentage: {
    color: '#FFD700',
    fontSize: responsiveFont(12),
    fontWeight: 'bold',
  },
  progressHint: {
    color: '#CCCCCC',
    fontSize: responsiveFont(11),
    fontStyle: 'italic',
    marginTop: responsiveSpacing(2),
  },
  progressCompleted: {
    color: '#4CAF50',
    fontSize: responsiveFont(11),
    fontWeight: 'bold',
    marginTop: responsiveSpacing(2),
  },
  requirementsList: {
    marginTop: responsiveSpacing(4),
  },
  requirementText: {
    color: '#CCCCCC',
    fontSize: responsiveFont(10),
    marginBottom: responsiveSpacing(1),
  },
  requirementCompleted: {
    color: '#4CAF50',
  },
  progressBarContainer: {
    borderRadius: responsiveSize(4),
    overflow: 'hidden',
  },
  progressBarFill: {
    borderRadius: responsiveSize(4),
  },
  achievementFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryBadge: {
    backgroundColor: 'rgba(255,215,0,0.2)',
    paddingHorizontal: responsiveSpacing(10),
    paddingVertical: responsiveSpacing(4),
    borderRadius: responsiveSize(10),
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  categoryText: {
    color: '#FFD700',
    fontSize: responsiveFont(12),
    fontWeight: '600',
  },
  unlockDate: {
    color: '#FFFFFF',
    fontSize: responsiveFont(12),
    opacity: 0.7,
  },
  progressStatusText: {
    color: '#4CAF50',
    fontSize: responsiveFont(12),
    fontWeight: '500',
  },
  emptyState: {
    padding: responsiveSpacing(40),
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  emptyStateText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(16),
    textAlign: 'center',
    opacity: 0.7,
    lineHeight: responsiveFont(24),
    marginTop: responsiveSpacing(15),
  },
});

export default AchievementModal;
import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ImageBackground,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Platform,
  BackHandler,
  Vibration,
  TouchableNativeFeedback,
  Alert,
  ToastAndroid,
} from 'react-native';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Animatable from 'react-native-animatable';
import { useGame } from '../Context/GameContext';
import { useFirebase } from '../Context/multiplayer/FirebaseContext';
import { Audio } from '../config/AudioPlayer';
import { useSettings } from '../Context/Settings';
import XPLevelingService from '../config/XPLevelingService';
import { achievementTracker } from '../Context/AchievementTracker';
import { useWeeklyChallenge } from '../hooks/useWeeklyChallenge';
import ShareableScorecard, { shareScorecardImage } from '../components/ShareableScorecard';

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
const CROWN_SIZE = Platform.OS === 'android' ? 28 : 32;

const PACK_ID_TO_NAME = {
  entertainment: 'Entertainment',
  science: 'Science',
  history: 'History',
  sports: 'Sports',
  art: 'Art & Literature',
  geography: 'Geography',
  music: 'Music',
  technology: 'Technology',
  harrypotter: 'Harry Potter',
  marvelcinamaticuniverse: 'Marvel Cinematic Universe',
  starwars: 'Star Wars',
  disneyanimatedmovies: 'Disney Animated Movies',
  thelordoftherings: 'The Lord of the Rings',
  pixar: 'Pixar',
  friends: 'Friends',
  videogames: 'Video Games',
  howimetyourmother: 'How I Met Your Mother',
  theoffice: 'The Office',
  themepark: 'Theme Park',
};

const vibrateSafely = (patternOrMs) => {
  if (Platform.OS !== 'android') return;
  try {
    Vibration.vibrate(patternOrMs);
  } catch {
    // Ignore unsupported vibration errors
  }
};

const AuthDebugInfo = ({ firebase }) => {
  if (!__DEV__) return null;
  const myPlayerId = firebase?.playerId || firebase?.user?.uid || 'None';
  return (
    <View style={styles.debugContainer}>
      <Text style={styles.debugTitle}>Auth Debug Info</Text>
      <Text style={styles.debugText}>Player ID: {myPlayerId}</Text>
      <Text style={styles.debugText}>User ID: {firebase.user?.uid || 'None'}</Text>
      <Text style={styles.debugText}>Is Anonymous: {firebase.user?.isAnonymous ? 'Yes' : 'No'}</Text>
      <Text style={styles.debugText}>Is Authenticated: {firebase.isAuthenticated ? 'Yes' : 'No'}</Text>
      <Text style={styles.debugText}>Has Profile: {firebase.userProfile ? 'Yes' : 'No'}</Text>
      <Text style={styles.debugText}>Profile XP: {firebase.userProfile?.profile?.totalXP || 0}</Text>
      <Text style={styles.debugText}>Profile Level: {firebase.userProfile?.profile?.currentLevel || 1}</Text>
    </View>
  );
};

const MarqueeRail = () => (
  <View style={styles.marqueeRail} pointerEvents="none">
    {Array.from({ length: 14 }).map((_, i) => {
      const color = MARQUEE_COLORS[i % MARQUEE_COLORS.length];
      return (
        <View
          key={`bulb-${i}`}
          style={[styles.marqueeBulb, { backgroundColor: color, shadowColor: color }]}
        />
      );
    })}
  </View>
);

const XPProgressBar = ({ currentXP, xpForLevel, xpGained = 0, animated = true }) => {
  const progressAnim = useRef(new Animated.Value(0)).current;
  const gainAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let gainTimer = null;
    progressAnim.stopAnimation();
    gainAnim.stopAnimation();

    if (!animated || !xpForLevel) {
      progressAnim.setValue(0);
      gainAnim.setValue(0);
      return undefined;
    }

    const currentProgress = Math.min(Math.max(currentXP / xpForLevel, 0), 1);
    const targetProgress = Math.min((currentXP + xpGained) / xpForLevel, 1);

    Animated.timing(progressAnim, {
      toValue: currentProgress,
      duration: 500,
      useNativeDriver: false,
    }).start();

    if (xpGained > 0) {
      gainTimer = setTimeout(() => {
        Animated.timing(gainAnim, {
          toValue: Math.max(targetProgress - currentProgress, 0),
          duration: 800,
          useNativeDriver: false,
        }).start();
      }, 600);
    }

    return () => {
      if (gainTimer) clearTimeout(gainTimer);
      progressAnim.stopAnimation();
      gainAnim.stopAnimation();
    };
  }, [animated, currentXP, gainAnim, progressAnim, xpForLevel, xpGained]);

  return (
    <View style={styles.xpProgressContainer}>
      <View style={styles.xpProgressBackground}>
        <Animated.View
          style={[
            styles.xpProgressFill,
            {
              width: progressAnim.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
                extrapolate: 'clamp',
              }),
            },
          ]}
        />
        <Animated.View
          style={[
            styles.xpProgressGain,
            {
              width: gainAnim.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
                extrapolate: 'clamp',
              }),
            },
          ]}
        />
      </View>
    </View>
  );
};

const LevelUpModal = ({ visible, levelInfo, onClose }) => {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    scaleAnim.stopAnimation();
    rotateAnim.stopAnimation();

    if (!visible || !levelInfo?.leveledUp) {
      scaleAnim.setValue(0);
      rotateAnim.setValue(0);
      return undefined;
    }

    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: 1, friction: 4, tension: 95, useNativeDriver: true }),
      Animated.timing(rotateAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
    ]).start();

    const closeTimer = setTimeout(() => onClose?.(), 3000);
    return () => {
      clearTimeout(closeTimer);
      scaleAnim.stopAnimation();
      rotateAnim.stopAnimation();
    };
  }, [levelInfo?.leveledUp, onClose, rotateAnim, scaleAnim, visible]);

  if (!visible || !levelInfo?.leveledUp) return null;

  return (
    <View style={styles.levelUpOverlay}>
      <Animated.View
        style={[
          styles.levelUpModal,
          {
            transform: [
              { scale: scaleAnim },
              {
                rotate: rotateAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', '360deg'],
                }),
              },
            ],
          },
        ]}
      >
        <Text style={styles.levelUpTitle}>LEVEL UP!</Text>
        <Text style={styles.levelUpBadge}>
          {XPLevelingService.getLevelBadge?.(levelInfo.newLevel) || ''}
        </Text>
        <Text style={styles.levelUpLevel}>Level {levelInfo.newLevel}</Text>
        <Text style={styles.levelUpSubtitle}>
          {XPLevelingService.getLevelTitle?.(levelInfo.newLevel) || ''}
        </Text>
      </Animated.View>
    </View>
  );
};

const XPGainDisplay = ({ xpResult, levelData, isMultiplayer, playerCount }) => {
  if (!xpResult || !xpResult.totalXP) return null;

  const xpTypeInfo = isMultiplayer
    ? { title: 'Personal Performance XP', icon: 'trophy', description: 'Based on your individual score' }
    : { title: 'Host Organizer XP', icon: 'people', description: `For organizing this ${playerCount}-player game` };

  const breakdown = xpResult.breakdown || {};

  return (
    <Animatable.View style={styles.xpGainContainer} animation="slideInUp" delay={650} duration={550}>
      <LinearGradient
        colors={isMultiplayer ? [ARCADE.magenta, '#831843'] : [ARCADE.bgElevated, ARCADE.bgSurface]}
        style={styles.xpGainGradient}
      >
        <View style={styles.xpGainHeader}>
          <Ionicons name={xpTypeInfo.icon} size={20} color={ARCADE.gold} />
          <Text style={styles.xpGainTitle}>{xpTypeInfo.title}</Text>
        </View>
        <Text style={styles.xpGainAmount}>+{xpResult.totalXP} XP</Text>
        <Text style={styles.xpGainDescription}>{xpTypeInfo.description}</Text>
        <View style={styles.xpBreakdown}>
          {breakdown.baseXP > 0 && (
            <Text style={styles.xpBreakdownItem}>
              {isMultiplayer ? 'Score' : 'Group Total'}: +{breakdown.baseXP}
            </Text>
          )}
          {breakdown.packBonusXP > 0 && <Text style={styles.xpBreakdownItem}>Pack Bonus: +{breakdown.packBonusXP}</Text>}
          {breakdown.perfectGameBonusXP > 0 && (
            <Text style={styles.xpBreakdownItem}>Perfect Game: +{breakdown.perfectGameBonusXP}</Text>
          )}
          {breakdown.speedBonusXP > 0 && <Text style={styles.xpBreakdownItem}>Speed Bonus: +{breakdown.speedBonusXP}</Text>}
          {breakdown.firstTimePackBonusXP > 0 && (
            <Text style={styles.xpBreakdownItem}>New Pack: +{breakdown.firstTimePackBonusXP}</Text>
          )}
          {!isMultiplayer && <Text style={styles.xpBreakdownItem}>Organizer Bonus Applied</Text>}
        </View>
        {levelData && (
          <View style={styles.levelProgressSection}>
            <View style={styles.levelProgressHeader}>
              <Text style={styles.levelProgressText}>
                {XPLevelingService.getLevelBadge?.(levelData.currentLevel) || ''} Level {levelData.currentLevel}
              </Text>
              <Text style={styles.levelProgressXP}>
                {levelData.xpInCurrentLevel}/{levelData.xpForCurrentLevel} XP
              </Text>
            </View>
            <XPProgressBar
              currentXP={Math.max((levelData.xpInCurrentLevel || 0) - (xpResult.totalXP || 0), 0)}
              xpForLevel={levelData.xpForCurrentLevel || 100}
              xpGained={xpResult.totalXP || 0}
              animated
            />
          </View>
        )}
      </LinearGradient>
    </Animatable.View>
  );
};

const getPackName = (packStatsObj, routeParams) => {
  if (routeParams?.packName) return routeParams.packName;
  if (routeParams?.selectedPack) return routeParams.selectedPack;
  if (typeof packStatsObj === 'string') return packStatsObj;
  if (!packStatsObj) return 'Trivia Pack';
  if (packStatsObj.packName) return packStatsObj.packName;
  if (packStatsObj.name) return packStatsObj.name;
  if (packStatsObj.selectedPack) return packStatsObj.selectedPack;

  const packId = packStatsObj.packId || packStatsObj.selectedPackId || packStatsObj.id;
  if (packId && PACK_ID_TO_NAME[packId]) return PACK_ID_TO_NAME[packId];
  if (typeof packStatsObj.pack === 'string') return packStatsObj.pack;
  if (packStatsObj.pack?.name) return packStatsObj.pack.name;
  if (typeof packStatsObj.packInfo === 'string') return packStatsObj.packInfo;
  if (packStatsObj.packInfo?.name) return packStatsObj.packInfo.name;
  return 'Trivia Pack';
};

const findUserScore = (playerData, firebase, myPlayerId) => {
  if (!firebase?.isAuthenticated || !Array.isArray(playerData) || playerData.length === 0) return null;
  const targetId = myPlayerId || firebase.user?.uid;
  if (targetId) {
    const match = playerData.find(
      (p) =>
        p.id === targetId ||
        p.userId === targetId ||
        p.firebaseId === targetId ||
        p.uid === targetId
    );
    if (match) return match.score || 0;
  }
  const userNickname = firebase.userProfile?.profile?.nickname || firebase.userProfile?.username;
  if (userNickname) {
    const match = playerData.find((p) => {
      const name = p.player || p.name || p.playerName;
      return name && name.toLowerCase() === userNickname.toLowerCase();
    });
    if (match) return match.score || 0;
  }
  return null;
};

const calculateTotalScore = (playerData) => {
  if (!Array.isArray(playerData) || playerData.length === 0) return 0;
  return playerData.reduce((sum, p) => sum + (Number(p?.score) || 0), 0);
};

const getAppStoreLinks = () => ({
  both: 'iOS: https://apps.apple.com/us/app/triviadare/id6741808172 | Android: https://bit.ly/triviadare-android',
});

const FloatingStars = () => {
  const starCount = Platform.OS === 'android' ? 4 : 6;
  const starsRef = useRef(
    Array.from({ length: starCount }, (_, index) => ({
      id: index,
      translateY: new Animated.Value(0),
      translateX: new Animated.Value(0),
      scale: new Animated.Value(0),
      rotate: new Animated.Value(0),
    }))
  );

  useEffect(() => {
    const timers = [];
    const animations = [];

    starsRef.current.forEach((star, index) => {
      const startX = (index % 2 === 0 ? -1 : 1) * (Math.random() * 50 + 25);
      const duration = 2000 + index * 300;
      const anim = Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(star.translateY, { toValue: -100 - index * 15, duration, useNativeDriver: true }),
            Animated.timing(star.translateX, { toValue: startX, duration, useNativeDriver: true }),
            Animated.timing(star.scale, { toValue: 1, duration: 600, useNativeDriver: true }),
            Animated.timing(star.rotate, { toValue: 1, duration, useNativeDriver: true }),
          ]),
          Animated.timing(star.scale, { toValue: 0, duration: 300, useNativeDriver: true }),
        ])
      );
      animations.push(anim);
      timers.push(setTimeout(() => anim.start(), index * 100));
    });

    return () => {
      timers.forEach(clearTimeout);
      animations.forEach((a) => a.stop());
      starsRef.current.forEach((star) => {
        star.translateY.stopAnimation();
        star.translateX.stopAnimation();
        star.scale.stopAnimation();
        star.rotate.stopAnimation();
      });
    };
  }, []);

  return (
    <View style={styles.starsContainer} pointerEvents="none">
      {starsRef.current.map((star) => (
        <Animated.View
          key={star.id}
          style={[
            styles.star,
            {
              transform: [
                { translateY: star.translateY },
                { translateX: star.translateX },
                { scale: star.scale },
                { rotate: star.rotate.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
              ],
            },
          ]}
        >
          <Ionicons name="star" size={Platform.OS === 'android' ? 22 : 26} color={ARCADE.gold} />
        </Animated.View>
      ))}
    </View>
  );
};

const formatNumber = (num) => Number(num || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const getPodiumStyles = (rank) => {
  const baseHeight = Platform.OS === 'android' ? 65 : 75;
  const baseFontSize = Platform.OS === 'android' ? 20 : 24;
  const baseScoreSize = Platform.OS === 'android' ? 16 : 18;
  const basePadding = Platform.OS === 'android' ? 10 : 12;
  switch (rank) {
    case 0: return { minHeight: baseHeight + 30, fontSize: baseFontSize + 6, scoreSize: baseScoreSize + 4, padding: basePadding + 4, marginVertical: 6, scale: 1.0 };
    case 1: return { minHeight: baseHeight + 20, fontSize: baseFontSize + 3, scoreSize: baseScoreSize + 2, padding: basePadding + 2, marginVertical: 4, scale: 0.98 };
    case 2: return { minHeight: baseHeight + 10, fontSize: baseFontSize + 1, scoreSize: baseScoreSize + 1, padding: basePadding + 1, marginVertical: 3, scale: 0.96 };
    default: return { minHeight: baseHeight, fontSize: baseFontSize - 1, scoreSize: baseScoreSize, padding: basePadding, marginVertical: 2, scale: 0.94 };
  }
};

const ResultsScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { hardReset, setPlayers, resetGame } = useGame();
  const { getEffectiveVolume, isAudioEnabled, audioVolume, isGloballyMuted, settingsLoaded } = useSettings();
  const screenId = 'resultsScreen';
  const { trackAction } = useWeeklyChallenge();
  const firebase = useFirebase();
  const myPlayerId = firebase?.playerId || firebase?.user?.uid;

  const {
    playerData = [],
    packStats,
    isMultiplayer = false,
    gameStartTime,
    gameEndTime,
    timeLimit = 30,
    gameMode,
  } = route.params || {};

  const scaleAnim = useRef(new Animated.Value(0)).current;
  const scorecardRef = useRef(null);
  const hasSavedGameRef = useRef(false);
  const resultsMusicRef = useRef(null);
  const isMountedRef = useRef(true);
  const timersRef = useRef([]);

  const [xpResult, setXpResult] = useState(null);
  const [levelInfo, setLevelInfo] = useState(null);
  const [newLevelData, setNewLevelData] = useState(null);
  const [showLevelUpModal, setShowLevelUpModal] = useState(false);
  const [showRematchOption] = useState(true);
  const [resultsMusic, setResultsMusic] = useState(null);
  const [isFocused, setIsFocused] = useState(true);
  const [isSharing, setIsSharing] = useState(false);

  const scheduleTimer = useCallback((fn, ms) => {
    const id = setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      if (isMountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };
  }, []);

  const sortedPlayers = useMemo(
    () => [...(Array.isArray(playerData) ? playerData : [])].sort((a, b) => (Number(b?.score) || 0) - (Number(a?.score) || 0)),
    [playerData]
  );

  const stopResultsMusic = useCallback(async () => {
    const activeSound = resultsMusicRef.current || resultsMusic;
    if (!activeSound) return;
    try {
      const status = await activeSound.getStatusAsync?.().catch(() => ({ isLoaded: false }));
      if (status?.isLoaded) await activeSound.stopAsync?.();
    } catch {
      // Ignore stop errors
    }
  }, [resultsMusic]);

  const handleReturnHome = useCallback(async () => {
    try {
      await stopResultsMusic();
      if (typeof firebase?.forceCleanup === 'function') await firebase.forceCleanup();
      if (firebase?.currentRoom) {
        try {
          await firebase.updateGameState?.({ gameStatus: 'finished', finishedAt: new Date().toISOString() });
          if (!firebase.isHost && typeof firebase.leaveRoom === 'function') await firebase.leaveRoom();
        } catch (error) {
          console.error('Error updating game state in Firebase:', error);
        }
      }

      if (isMultiplayer) {
        await hardReset?.();
        navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
        return;
      }

      const playerNames = (Array.isArray(playerData) ? playerData : [])
        .map((p) => p?.player || p?.name || p?.playerName)
        .filter((n) => typeof n === 'string' && n.trim().length > 0)
        .map((n) => n.trim());

      if (playerNames.length > 0) {
        setPlayers?.(playerNames);
        await resetGame?.({ resetQuestions: true, resetPlayers: false });
      } else {
        await hardReset?.();
      }

      navigation.reset({
        index: 0,
        routes: [{ name: 'Home', params: { playersTransferred: playerNames.length > 0, playerCount: playerNames.length } }],
      });
    } catch (error) {
      console.error('Error returning to home:', error);
      await hardReset?.();
      navigation.navigate('Home');
    }
  }, [firebase, hardReset, isMultiplayer, navigation, playerData, resetGame, setPlayers, stopResultsMusic]);

  const rematchStats = useMemo(() => {
    if (firebase?.currentRoom && firebase?.players) {
      const entries = Object.values(firebase.players);
      const votes = entries.filter((p) => p?.rematchVote !== undefined && p?.rematchVote !== null);
      return { yesVotes: votes.filter((p) => p?.rematchVote === true).length, totalVotes: votes.length, requiredPlayers: entries.length };
    }
    return { yesVotes: 0, totalVotes: 0, requiredPlayers: 1 };
  }, [firebase?.currentRoom, firebase?.players]);

  const handlePlayAgain = useCallback(async () => {
    try {
      await stopResultsMusic();
      if (firebase?.currentRoom) {
        const currentGameState = firebase.gameState;
        const currentRoom = firebase.currentRoom;
        const isUserHost =
          Boolean(firebase.isHost) ||
          (myPlayerId && currentGameState?.hostId === myPlayerId) ||
          Boolean(myPlayerId && firebase.players?.[myPlayerId]?.isHost);

        if (isUserHost) {
          if (typeof firebase.cleanupFinishedGame === 'function' && currentGameState?.hostId === myPlayerId) {
            await firebase.cleanupFinishedGame();
          }
          if (!firebase.currentRoom) throw new Error('Room was cleared during cleanup');

          const updated = await firebase.updateGameState?.({
            gameStatus: 'waiting',
            currentQuestionIndex: 0,
            currentPlayerId: null,
            performingDare: false,
            currentDarePlayerId: null,
            gameData: null,
            finishedAt: null,
            gameFinishing: false,
            answers: null,
            currentDare: null,
            dareVotes: null,
          });
          if (!updated) throw new Error('Failed to update game state');

          await Promise.all(
            Object.keys(firebase.players || {}).map((pid) =>
              firebase.updatePlayerData?.({ score: 0, ready: false, rematchVote: null }, pid).catch(() => false)
            )
          );

          scheduleTimer(() => {
            navigation.reset({
              index: 0,
              routes: [{ name: 'LobbyScreen', params: { isHost: true, roomCode: currentRoom, isRematch: true, fromResults: true } }],
            });
          }, 500);
        } else {
          scheduleTimer(() => {
            navigation.reset({
              index: 0,
              routes: [{ name: 'LobbyScreen', params: { isHost: false, roomCode: currentRoom, isRematch: true, fromResults: true } }],
            });
          }, 1000);
        }
      } else {
        await hardReset?.();
        navigation.navigate('Home');
      }
    } catch (error) {
      console.error('Error in rematch process:', error);
      Alert.alert('Error', 'Failed to start rematch. Returning to home.', [{ text: 'OK', onPress: () => handleReturnHome() }]);
    }
  }, [firebase, handleReturnHome, hardReset, myPlayerId, navigation, scheduleTimer, stopResultsMusic]);

  const handleRematchVote = useCallback(
    async (wantsRematch) => {
      vibrateSafely(50);
      if (!firebase?.currentRoom || !myPlayerId) return;
      try {
        await firebase.updatePlayerData?.({ rematchVote: wantsRematch }, myPlayerId);
      } catch {
        Alert.alert('Error', 'Failed to submit vote. Please try again.');
      }
    },
    [firebase, myPlayerId]
  );

  useEffect(() => {
    if (!firebase?.currentRoom || !firebase?.players) return;
    const staleIds = Object.entries(firebase.players)
      .filter(([, p]) => p?.rematchVote !== undefined && p?.rematchVote !== null)
      .map(([id]) => id);
    if (staleIds.length > 0) {
      Promise.all(staleIds.map((id) => firebase.updatePlayerData?.({ rematchVote: null }, id))).catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!firebase?.currentRoom || !firebase?.players) return;
    if (rematchStats.requiredPlayers > 0 && rematchStats.totalVotes === rematchStats.requiredPlayers) {
      if (rematchStats.yesVotes === rematchStats.requiredPlayers) {
        const timer = setTimeout(() => handlePlayAgain(), 2000);
        return () => clearTimeout(timer);
      }
      if (Platform.OS === 'android') {
        ToastAndroid.show(
          `Vote complete: ${rematchStats.yesVotes} yes, ${rematchStats.totalVotes - rematchStats.yesVotes} no`,
          ToastAndroid.LONG
        );
      }
    }
    return undefined;
  }, [firebase?.currentRoom, firebase?.players, handlePlayAgain, rematchStats]);

  useEffect(() => {
    if (hasSavedGameRef.current) return;
    hasSavedGameRef.current = true;

    const saveGameAndCalculateXP = async () => {
      try {
        await achievementTracker.initializeWithFirebase?.({
          user: firebase.user,
          database: firebase.database,
          isAuthenticated: firebase.isAuthenticated,
          userProfile: firebase.userProfile,
          syncAchievementToFirebase: firebase.syncAchievementToFirebase,
        });

        const modeForAchievements =
          gameMode && ['TriviaDare', 'TriviaONLY', 'DaresONLY', 'SoloBlitz'].includes(gameMode)
            ? gameMode
            : route.params?.gameType || 'TriviaDare';

        const fromWinnerTransition = route.params?.timestamp && Date.now() - route.params.timestamp < 10000;
        if (!fromWinnerTransition) await achievementTracker.trackGameComplete?.(modeForAchievements);

        const achievementStats = (await achievementTracker.getCurrentStats?.()) || {};
        const gameModeForXP = isMultiplayer ? 'multiplayer' : 'single';
        const scoreForXP = isMultiplayer ? findUserScore(playerData, firebase, myPlayerId) : calculateTotalScore(playerData);
        if (isMultiplayer && scoreForXP === null) return;

        const packLabel = getPackName(packStats, route.params);
        const wrongAnswers = Number(achievementStats.currentGameWrongAnswers) || 0;
        const gameResult = {
          score: scoreForXP,
          packName: packLabel,
          questionsCorrect: Math.max(playerData.length - wrongAnswers, 0),
          questionsTotal: playerData.length,
          gameStartTime: gameStartTime || Date.now() - 60000,
          gameEndTime: gameEndTime || Date.now(),
          timeLimit,
          gameMode: gameModeForXP,
          playerCount: playerData.length,
          isChallenge: false,
        };

        const computeFallbackXP = () => {
          const calc = XPLevelingService.calculateXP?.(
            XPLevelingService.createGameResult?.({
              ...gameResult,
              userProfile: firebase.userProfile || { profile: { totalXP: 0, currentLevel: 1 } },
            })
          );
          if (!calc) return;
          setXpResult(calc);
          const currentTotalXP = firebase.userProfile?.profile?.totalXP || 0;
          setNewLevelData(XPLevelingService.calculateLevel?.(currentTotalXP + (calc.totalXP || 0)));
        };

        if (firebase.isAuthenticated && firebase.user && !firebase.user.isAnonymous && typeof firebase.saveGameResult === 'function') {
          try {
            const result = await firebase.saveGameResult(gameResult);
            if (result) {
              setXpResult(result.xpBreakdown);
              setLevelInfo(result.levelInfo);
              setNewLevelData(result.newLevelData);
              if (result.levelInfo?.leveledUp) {
                scheduleTimer(() => {
                  setShowLevelUpModal(true);
                  vibrateSafely(200);
                }, 1500);
              }
            } else {
              computeFallbackXP();
            }
          } catch {
            computeFallbackXP();
          }
        } else {
          computeFallbackXP();
        }

        await trackAction?.('GAME_COMPLETED', { gameMode: gameModeForXP }).catch(() => {});
        await achievementTracker.checkAndUnlockAchievements?.();
      } catch (error) {
        console.error('Error in game completion flow:', error);
      }
    };

    saveGameAndCalculateXP();
  }, [myPlayerId]);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      const onBackPress = () => {
        if (Platform.OS !== 'android') return false;
        handleReturnHome();
        return true;
      };
      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => {
        setIsFocused(false);
        stopResultsMusic();
        subscription?.remove?.();
      };
    }, [handleReturnHome, stopResultsMusic])
  );

  useEffect(() => {
    let mounted = true;
    let backgroundMusic = null;
    let audioCleanupTimer = null;
    let playTimer = null;

    const loadAndPlayMusic = async () => {
      try {
        if (!settingsLoaded || !isAudioEnabled?.(screenId) || isGloballyMuted) return;
        const effectiveVolume = typeof getEffectiveVolume === 'function' ? getEffectiveVolume(screenId) : 0.3;
        if (typeof effectiveVolume !== 'number' || effectiveVolume <= 0 || Number.isNaN(effectiveVolume)) return;

        backgroundMusic = new Audio.Sound();
        await backgroundMusic.loadAsync(require('../assets/Sounds/ResultsScreenBackground.mp3'));
        await backgroundMusic.setIsLoopingAsync(true);
        await backgroundMusic.setVolumeAsync(effectiveVolume);

        if (!mounted) return;
        resultsMusicRef.current = backgroundMusic;
        setResultsMusic(backgroundMusic);

        audioCleanupTimer = setTimeout(async () => {
          if (!backgroundMusic || !mounted) return;
          try {
            await backgroundMusic.stopAsync();
            await backgroundMusic.unloadAsync();
          } catch {
            // Ignore cleanup errors
          }
          resultsMusicRef.current = null;
          setResultsMusic(null);
        }, 5 * 60 * 1000);

        playTimer = setTimeout(async () => {
          try {
            const status = await backgroundMusic.getStatusAsync?.().catch(() => ({ isLoaded: false }));
            if (status?.isLoaded && mounted && isFocused && !isGloballyMuted && settingsLoaded) {
              await backgroundMusic.playAsync();
            }
          } catch {
            // Ignore playback errors
          }
        }, 300);
      } catch {
        // Ignore music load errors
      }
    };

    if (isFocused && settingsLoaded) loadAndPlayMusic();

    return () => {
      mounted = false;
      if (audioCleanupTimer) clearTimeout(audioCleanupTimer);
      if (playTimer) clearTimeout(playTimer);
      if (backgroundMusic) {
        backgroundMusic.stopAsync?.().catch(() => {});
        backgroundMusic.unloadAsync?.().catch(() => {});
      }
      resultsMusicRef.current = null;
    };
  }, [audioVolume, getEffectiveVolume, isAudioEnabled, isFocused, isGloballyMuted, screenId, settingsLoaded]);

  const handleShareResults = useCallback(async () => {
    if (isSharing) return;
    const winner = sortedPlayers[0];
    if (!winner) return;

    setIsSharing(true);
    try {
      const winnerName = winner.player || winner.name || 'Winner';
      const packLabel = getPackName(packStats, route.params);
      const storeLinks = getAppStoreLinks();

      const fallbackMessage = isMultiplayer
        ? `TriviaDare Multiplayer Results\n\n${sortedPlayers
            .map((p, i) => `${i + 1}. ${p.player || p.name}: ${formatNumber(p.score)} pts`)
            .join('\n')}\n\nPack: "${packLabel}"\n${storeLinks.both}`
        : `${winnerName} led a ${sortedPlayers.length}-player TriviaDare match on "${packLabel}"! Total group score: ${formatNumber(calculateTotalScore(playerData))} pts.\n${storeLinks.both}`;

      await shareScorecardImage(scorecardRef, fallbackMessage);
      vibrateSafely(50);
    } catch {
      Alert.alert('Error', 'Could not share results. Please try again.');
    } finally {
      setIsSharing(false);
    }
  }, [isMultiplayer, isSharing, packStats, playerData, route.params, sortedPlayers]);

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: Platform.OS === 'android' ? 4 : 3,
      tension: 40,
      useNativeDriver: true,
    }).start();
    vibrateSafely(100);
    return () => scaleAnim.stopAnimation();
  }, [scaleAnim]);

  const { yesVotes, requiredPlayers } = rematchStats;
  const headerTitle = isMultiplayer
    ? 'MULTIPLAYER FINALE'
    : gameMode === 'SoloBlitz'
      ? '60s SOLO BLITZ'
      : 'FINAL STANDINGS';

  const scorecardPlayers = useMemo(
    () =>
      sortedPlayers.map((p) => ({
        name: p.player || p.name || 'Player',
        score: Number(p.score) || 0,
      })),
    [sortedPlayers]
  );

  const renderShareButton = () => (
    <Animatable.View animation="pulse" iterationCount={3} duration={2200}>
      <TouchableOpacity
        style={[styles.shareButton, isSharing && { opacity: 0.65 }]}
        onPress={handleShareResults}
        disabled={isSharing}
        activeOpacity={0.8}
      >
        <LinearGradient colors={[ARCADE.cyan, '#0284C7']} style={styles.shareGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
          <View style={styles.shareContent}>
            <Ionicons name="share-social" size={22} color={ARCADE.bgDeep} />
            <Text style={styles.shareButtonText}>
              {isSharing ? 'Preparing Scorecard...' : 'Share Scorecard'}
            </Text>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </Animatable.View>
  );

  const renderButton = (onPress, style, text, voteCount = null, isDarkText = true) => {
    if (Platform.OS === 'android') {
      return (
        <View style={[styles.buttonWrapper, style]}>
          <TouchableNativeFeedback onPress={onPress} background={TouchableNativeFeedback.Ripple('#FFFFFF', false)}>
            <View style={[styles.button, style, styles.buttonAndroid]}>
              <Text style={[styles.buttonText, isDarkText && styles.buttonTextDark]}>{text}</Text>
              {voteCount !== null && <Text style={styles.voteCount}>{voteCount}</Text>}
            </View>
          </TouchableNativeFeedback>
        </View>
      );
    }
    return (
      <TouchableOpacity style={[styles.button, style]} onPress={onPress} activeOpacity={0.8}>
        <Text style={[styles.buttonText, isDarkText && styles.buttonTextDark]}>{text}</Text>
        {voteCount !== null && <Text style={styles.voteCount}>{voteCount}</Text>}
      </TouchableOpacity>
    );
  };

  return (
    <ImageBackground
      source={require('../assets/questionscreen.jpg')}
      style={[styles.fullscreen, { paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 54 : 36) }]}
      {...(Platform.OS === 'android' ? { resizeMethod: 'resize', resizeMode: 'cover' } : {})}
    >
      <View style={styles.stageScrim} pointerEvents="none" />

      <ShareableScorecard
        ref={scorecardRef}
        title={headerTitle}
        packName={getPackName(packStats, route.params)}
        players={scorecardPlayers}
        scoreUnit="pts"
      />

      <View style={styles.container}>
        <MarqueeRail />
        <View style={styles.headerPill}>
          <Text style={styles.headerPillText}>{headerTitle}</Text>
        </View>

        {__DEV__ && <AuthDebugInfo firebase={firebase} />}
        <LevelUpModal visible={showLevelUpModal} levelInfo={levelInfo} onClose={() => setShowLevelUpModal(false)} />

        <ScrollView contentContainerStyle={styles.podiumContainer} showsVerticalScrollIndicator={false}>
          {sortedPlayers.map((player, index) => {
            const isWinner = index === 0;
            const isRunnerUp = index === 1;
            const isThird = index === 2;
            const podiumStyles = getPodiumStyles(index);
            const pulseDuration = Platform.OS === 'android' ? 1200 : 1500;

            const tierColors = isWinner
              ? [ARCADE.gold, ARCADE.amber, ARCADE.gold]
              : isRunnerUp
                ? ['#38BDF8', ARCADE.bgElevated, '#0284C7']
                : isThird
                  ? [ARCADE.magenta, ARCADE.bgCard, '#831843']
                  : [ARCADE.bgSurface, ARCADE.bgCard, ARCADE.bgSurface];

            return (
              <Animatable.View
                key={`${player.player || player.name}-${index}`}
                animation={isWinner ? 'bounceIn' : 'fadeInUp'}
                delay={index * 160}
                duration={900}
                style={{ transform: [{ scale: podiumStyles.scale }] }}
              >
                <LinearGradient
                  colors={tierColors}
                  style={[
                    styles.playerContainer,
                    { minHeight: podiumStyles.minHeight, marginVertical: podiumStyles.marginVertical, padding: podiumStyles.padding },
                    isWinner && styles.winnerContainer,
                  ]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  {isWinner && <FloatingStars />}
                  <View style={styles.rankContainer}>
                    <Text style={[styles.rankText, { fontSize: podiumStyles.fontSize }, isWinner && styles.winnerRank]}>
                      #{index + 1}
                    </Text>
                    {isWinner && (
                      <Animatable.View animation="swing" iterationCount="infinite" duration={pulseDuration} style={styles.trophyContainer}>
                        <Ionicons name="trophy" size={CROWN_SIZE} color={ARCADE.bgDeep} />
                      </Animatable.View>
                    )}
                  </View>
                  <View style={styles.playerInfo}>
                    <Text style={[styles.playerName, { fontSize: podiumStyles.fontSize }, isWinner && styles.winnerText]}>
                      {player.player || player.name}
                      {isWinner ? ' (Champ)' : ''}
                    </Text>
                    <Animatable.Text
                      style={[styles.playerScore, { fontSize: podiumStyles.scoreSize }, isWinner && styles.winnerScore]}
                      animation={isWinner ? 'flash' : 'fadeIn'}
                      iterationCount={isWinner ? 'infinite' : 1}
                      duration={pulseDuration}
                    >
                      {formatNumber(player.score)} pts
                    </Animatable.Text>
                  </View>
                  {isWinner && (
                    <Animatable.View style={styles.winnerBadge} animation="pulse" easing="ease-out" iterationCount="infinite" duration={pulseDuration}>
                      <Text style={styles.winnerBadgeText}>CHAMPION!</Text>
                    </Animatable.View>
                  )}
                </LinearGradient>
              </Animatable.View>
            );
          })}

          {firebase.isAuthenticated && xpResult && newLevelData && (
            <XPGainDisplay xpResult={xpResult} levelData={newLevelData} isMultiplayer={isMultiplayer} playerCount={playerData.length} />
          )}
        </ScrollView>

        <Animatable.View
          style={[styles.buttonContainer, { paddingBottom: Math.max(insets.bottom, Platform.OS === 'ios' ? 24 : 18) }]}
          animation="bounceIn"
          delay={550}
        >
          {renderShareButton()}

          {isMultiplayer && showRematchOption && firebase?.currentRoom ? (
            <>
              {renderButton(() => handleRematchVote(true), styles.playAgainButton, 'Vote: Play Again', `${yesVotes}/${requiredPlayers}`, true)}
              {renderButton(handleReturnHome, styles.returnButton, 'Return Home', null, false)}
              {yesVotes > 0 && (
                <View style={styles.votingProgressContainer}>
                  <View style={styles.votingProgressBackground}>
                    <View style={[styles.votingProgressFill, { width: `${(yesVotes / Math.max(requiredPlayers, 1)) * 100}%` }]} />
                  </View>
                  <Text style={styles.votingText}>
                    Rematch Votes: {yesVotes} of {requiredPlayers} want to play again
                  </Text>
                </View>
              )}
            </>
          ) : (
            renderButton(handleReturnHome, styles.returnButton, 'Return Home', null, false)
          )}
        </Animatable.View>
      </View>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  fullscreen: { flex: 1, backgroundColor: ARCADE.bgDeep },
  stageScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(18, 8, 46, 0.84)' },
  container: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 14 },
  marqueeRail: { flexDirection: 'row', justifyContent: 'space-evenly', paddingVertical: 6 },
  marqueeBulb: { width: 7, height: 7, borderRadius: 3.5, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.9, shadowRadius: 4 },
  headerPill: {
    alignSelf: 'center',
    backgroundColor: ARCADE.bgSurface,
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 4,
    marginBottom: 8,
  },
  headerPillText: { color: ARCADE.cyan, fontSize: 11, fontWeight: '900', letterSpacing: 1.1 },
  debugContainer: { position: 'absolute', top: 10, left: 10, right: 10, backgroundColor: ARCADE.bgDeep, padding: 10, borderRadius: 8, zIndex: 1000, borderWidth: 1, borderColor: ARCADE.gold },
  debugTitle: { color: ARCADE.gold, fontSize: 13, fontWeight: '900', marginBottom: 4 },
  debugText: { color: ARCADE.textPrimary, fontSize: 11 },
  podiumContainer: { flexGrow: 1, justifyContent: 'center', paddingVertical: 8 },
  xpGainContainer: { marginHorizontal: 6, marginTop: 14, borderRadius: 18, overflow: 'hidden', borderWidth: 1.5, borderColor: ARCADE.gold },
  xpGainGradient: { padding: 16 },
  xpGainHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  xpGainTitle: { color: ARCADE.textPrimary, fontSize: 15, fontWeight: '800', marginLeft: 6 },
  xpGainAmount: { color: ARCADE.gold, fontSize: 24, fontWeight: '900', textAlign: 'center', marginBottom: 4 },
  xpGainDescription: { color: ARCADE.textMuted, fontSize: 12, textAlign: 'center', marginBottom: 8 },
  xpBreakdown: { alignItems: 'center', marginBottom: 10 },
  xpBreakdownItem: { color: ARCADE.textPrimary, fontSize: 12, marginVertical: 1 },
  levelProgressSection: { marginTop: 6 },
  levelProgressHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  levelProgressText: { color: ARCADE.textPrimary, fontSize: 13, fontWeight: '800' },
  levelProgressXP: { color: ARCADE.cyan, fontSize: 12, fontWeight: '700' },
  xpProgressContainer: { width: '100%' },
  xpProgressBackground: { height: 8, backgroundColor: 'rgba(255, 255, 255, 0.2)', borderRadius: 4, overflow: 'hidden' },
  xpProgressFill: { height: '100%', backgroundColor: ARCADE.mint, position: 'absolute', left: 0, borderRadius: 4 },
  xpProgressGain: { height: '100%', backgroundColor: ARCADE.gold, position: 'absolute', left: 0, borderRadius: 4 },
  levelUpOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(18, 8, 46, 0.88)', justifyContent: 'center', alignItems: 'center', zIndex: 1000 },
  levelUpModal: { backgroundColor: ARCADE.bgSurface, padding: 30, borderRadius: 24, alignItems: 'center', borderWidth: 3, borderColor: ARCADE.gold },
  levelUpTitle: { fontSize: 28, fontWeight: '900', color: ARCADE.gold, marginBottom: 8 },
  levelUpBadge: { fontSize: 48, marginBottom: 8 },
  levelUpLevel: { fontSize: 24, fontWeight: '900', color: ARCADE.textPrimary, marginBottom: 4 },
  levelUpSubtitle: { fontSize: 15, color: ARCADE.cyan, textAlign: 'center', fontWeight: '700' },
  playerContainer: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 6, borderRadius: 20, marginBottom: 10, borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.22)', overflow: 'hidden' },
  winnerContainer: { borderWidth: 2.5, borderColor: ARCADE.gold },
  rankContainer: { width: 60, alignItems: 'center', justifyContent: 'center' },
  rankText: { fontWeight: '900', color: ARCADE.textPrimary },
  winnerRank: { color: ARCADE.bgDeep },
  playerInfo: { flex: 1, marginLeft: 8, marginRight: 8 },
  playerName: { fontWeight: '800', color: ARCADE.textPrimary },
  playerScore: { color: ARCADE.mint, marginTop: 3, fontWeight: '800' },
  winnerText: { color: ARCADE.bgDeep },
  winnerScore: { color: ARCADE.bgDeep },
  winnerBadge: { backgroundColor: ARCADE.bgDeep, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 12, borderWidth: 1, borderColor: ARCADE.gold, transform: [{ rotate: '8deg' }] },
  winnerBadgeText: { color: ARCADE.gold, fontWeight: '900', fontSize: 11 },
  buttonContainer: { paddingHorizontal: 8, paddingTop: 8 },
  buttonWrapper: { borderRadius: 16, marginBottom: 8, overflow: 'hidden' },
  button: { paddingVertical: 13, paddingHorizontal: 16, borderRadius: 16, justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, marginBottom: 8, minHeight: 50 },
  buttonAndroid: { marginBottom: 0 },
  playAgainButton: { backgroundColor: ARCADE.gold, borderColor: ARCADE.amber },
  returnButton: { backgroundColor: ARCADE.bgElevated, borderColor: ARCADE.cyan },
  buttonText: { color: ARCADE.textPrimary, fontSize: 16, fontWeight: '900', textAlign: 'center', letterSpacing: 0.5 },
  buttonTextDark: { color: ARCADE.bgDeep },
  voteCount: { color: ARCADE.bgDeep, fontSize: 12, fontWeight: '800', marginTop: 2 },
  votingProgressContainer: { width: '100%', alignItems: 'center', marginTop: 6 },
  votingProgressBackground: { width: '100%', height: 8, backgroundColor: 'rgba(255, 255, 255, 0.16)', borderRadius: 4, overflow: 'hidden' },
  votingProgressFill: { height: '100%', backgroundColor: ARCADE.mint },
  votingText: { color: ARCADE.textMuted, fontSize: 12, marginTop: 4, fontWeight: '700' },
  starsContainer: { position: 'absolute', top: -30, left: -50, right: -50, bottom: -30, zIndex: 2, pointerEvents: 'none' },
  star: { position: 'absolute', zIndex: 2, top: '50%', left: '50%' },
  trophyContainer: { marginTop: 2 },
  shareButton: { width: '100%', borderRadius: 16, overflow: 'hidden', marginBottom: 10, borderWidth: 1.5, borderColor: ARCADE.gold },
  shareGradient: { width: '100%', paddingVertical: 12, paddingHorizontal: 16 },
  shareContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  shareButtonText: { color: ARCADE.bgDeep, fontSize: 15, fontWeight: '900', marginLeft: 8, letterSpacing: 0.4 },
});

export default ResultsScreen;
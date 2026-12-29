import React, { useState, useEffect, useCallback, memo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ImageBackground,
  ActivityIndicator,
  Platform,
  BackHandler,
  ToastAndroid,
  Vibration,
} from 'react-native';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { useGame } from '../../Context/GameContext';
import { useFirebase } from '../../Context/multiplayer/FirebaseContext';
import { useSettings } from '../../Context/Settings';
import { Audio } from '../../config/AudioPlayer';
import QuestionContainer from '../QuestionContainer';
import ScoreBanner from '../ScoreBanner';
import ScoringInfoModal from '../../Context/ScoringInfoModal';
import DarePopup from '../DarePopup.js';
import CorrectAnswerPopUp from '../CorrectAnswerPopUp.js';
import FinalWagerModal from '../../components/FinalWagerModal';
import { markQuestionAsUsed, getPackStatistics } from '../../Context/triviaPacks';
import { achievementTracker } from '../../Context/AchievementTracker';
import { useWeeklyChallenge } from '../../hooks/useWeeklyChallenge';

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

const GameshowAlert = memo(
  ({
    visible,
    title,
    message,
    onCancel,
    onConfirm,
    cancelText = 'Cancel',
    confirmText = 'OK',
    showCancel = true,
  }) => (
    <Modal transparent visible={visible} animationType="fade">
      <View style={styles.alertOverlay}>
        <View style={styles.alertContainer}>
          <LinearGradient
            colors={[ARCADE.gold, ARCADE.magenta, ARCADE.cyan]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.alertAccentBar}
          />
          <Text style={styles.alertTitle}>{title}</Text>
          <Text style={styles.alertMessage}>{message}</Text>

          <View style={[styles.alertButtonContainer, !showCancel && { justifyContent: 'center' }]}>
            {showCancel && (
              <TouchableOpacity
                style={styles.alertCancelButton}
                onPress={onCancel}
                activeOpacity={0.75}
              >
                <Text style={styles.alertCancelText}>{cancelText}</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.alertConfirmButton, !showCancel && { width: '80%' }]}
              onPress={onConfirm}
              activeOpacity={0.75}
            >
              <Text style={styles.alertConfirmText}>{confirmText}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  )
);

const LightBar = memo(({ count = 12, compact = false }) => (
  <View style={[styles.lightBar, compact && styles.lightBarCompact]}>
    {Array.from({ length: count }).map((_, i) => {
      const color = MARQUEE_COLORS[i % MARQUEE_COLORS.length];
      return (
        <View
          key={`light-${i}`}
          style={[
            styles.light,
            compact && styles.lightCompact,
            { backgroundColor: color, shadowColor: color },
          ]}
        />
      );
    })}
  </View>
));

const trackAchievementSafely = async (methodName, ...args) => {
  try {
    await achievementTracker[methodName]?.(...args);
  } catch {
    // Non-fatal achievement tracking error
  }
};

const StatsTracker = {
  async updatePackStats(packId, questionId) {
    if (!packId || !questionId) return null;
    try {
      await markQuestionAsUsed(packId, questionId);
      return await getPackStatistics(packId);
    } catch {
      if (Platform.OS === 'android') {
        ToastAndroid.show('Error updating stats', ToastAndroid.SHORT);
      }
      return null;
    }
  },
};

const MultiplayerQuestionScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const firebase = useFirebase();
  const myPlayerId = firebase?.playerId || firebase?.user?.uid;

  const {
    numberOfQuestions = 5,
    selectedPack: routeSelectedPack,
    gameMode = 'TriviaONLY',
    packName,
    timeLimit: routeTimeLimit,
  } = route.params || {};

  const {
    timeLimit: contextTimeLimit,
    currentScore,
    setCurrentScore,
    setPerformingDare,
    TIMER_CONFIGS,
    setSpectatorMode,
    calculateDarePoints,
    updateDareStreak,
    getDareStreakInfo,
  } = useGame();

  const { trackAction } = useWeeklyChallenge();
  const { getEffectiveVolume, isAudioEnabled } = useSettings();
  const screenId = 'multiplayerQuestionScreen';

  const getActiveTimeLimit = useCallback(
    () => firebase?.gameState?.gameData?.timeLimit || routeTimeLimit || contextTimeLimit || 30,
    [firebase?.gameState?.gameData?.timeLimit, routeTimeLimit, contextTimeLimit]
  );

  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [questions, setQuestions] = useState([]);

  const [state, setState] = useState({
    selectedOption: null,
  });

  const [uiState, setUiState] = useState({
    isGameStarted: false,
    isDareVisible: false,
    showScores: true,
    showQuestion: false,
    answerSubmitted: false,
    showScoringInfo: false,
    isCorrectAnswerVisible: false,
  });

  const [gameState, setGameState] = useState({
    timeLeft: getActiveTimeLimit(),
    isLoadingQuestions: true,
    packStats: null,
    isMyTurn: false,
    activePlayerName: '',
    isNavigatingToResults: false,
  });

  const [achievementState, setAchievementState] = useState({
    questionStartTime: null,
    currentGameWrongAnswers: 0,
    gameStartTracked: false,
  });

  const [dareState, setDareState] = useState({
    calculatedDarePoints: null,
    dareStreakInfo: null,
    showDynamicPoints: false,
  });

  const [dareVotingState, setDareVotingState] = useState({
    hasVoted: false,
    darePerformerId: null,
  });

  const [wagerModalVisible, setWagerModalVisible] = useState(false);
  const [lastWagerLost, setLastWagerLost] = useState(0);
  const activeWagerRef = useRef(0);
  const wagerPromptedIndexRef = useRef(null);

  const [isTimerPaused, setIsTimerPaused] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  const [alertState, setAlertState] = useState({
    visible: false,
    title: '',
    message: '',
    onConfirm: () => {},
    onCancel: () => {},
    confirmText: 'OK',
    cancelText: 'Cancel',
    showCancel: true,
  });

  const isMountedRef = useRef(true);
  const isTimerPausedRef = useRef(false);
  const intervalRef = useRef(null);
  const timeLeftRef = useRef(getActiveTimeLimit());
  const soundsRef = useRef({});
  const isNavigatingRef = useRef(false);

  const selectedPack = routeSelectedPack;
  const playersData = firebase?.players || {};
  const players = Object.values(playersData).map((p) => p.name);
  const scores = players.map((_, index) => {
    const entries = Object.entries(playersData);
    return entries[index] ? entries[index][1].score || 0 : 0;
  });

  const shouldShowDares = useCallback(() => gameMode !== 'TriviaONLY', [gameMode]);

  const getTimerConfig = useCallback(
    (timerValue = null) => {
      const timeToUse = timerValue || getActiveTimeLimit();
      if (!TIMER_CONFIGS) return { baseScore: 500, label: 'Standard' };
      return (
        TIMER_CONFIGS[timeToUse] ||
        TIMER_CONFIGS[30] ||
        TIMER_CONFIGS[Object.keys(TIMER_CONFIGS)[0]] || { baseScore: 500, label: 'Standard' }
      );
    },
    [getActiveTimeLimit, TIMER_CONFIGS]
  );

  const clearGameInterval = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const stopBackgroundMusic = useCallback(async () => {
    const bg = soundsRef.current.backgroundMusic;
    if (!bg) return;
    try {
      const status = await bg.getStatusAsync().catch(() => ({ isLoaded: false }));
      if (status?.isLoaded && status.isPlaying) {
        await bg.stopAsync().catch(() => {});
      }
    } catch {
      // Ignore stop errors
    }
  }, []);

  const playSound = useCallback(
    async (key, multiplier = 1) => {
      const snd = soundsRef.current[key];
      if (!snd || !isAudioEnabled?.(screenId) || !getEffectiveVolume) return;
      const vol = getEffectiveVolume(screenId);
      if (vol === 0) return;
      try {
        await snd.stopAsync();
        await snd.setPositionAsync(0);
        await snd.setVolumeAsync(vol * multiplier);
        await snd.playAsync();
      } catch {
        // Ignore playback errors
      }
    },
    [getEffectiveVolume, isAudioEnabled]
  );

  const showCustomAlert = useCallback((config) => {
    setAlertState({
      visible: true,
      title: config.title || 'Alert',
      message: config.message || '',
      onConfirm: config.onConfirm || (() => {}),
      onCancel: config.onCancel || (() => {}),
      confirmText: config.confirmText || 'OK',
      cancelText: config.cancelText || 'Cancel',
      showCancel: config.showCancel !== false,
    });
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearGameInterval();
      stopBackgroundMusic();
      Object.values(soundsRef.current).forEach((snd) => {
        if (snd && typeof snd.unloadAsync === 'function') {
          snd.unloadAsync().catch(() => {});
        }
      });
    };
  }, [clearGameInterval, stopBackgroundMusic]);

  useEffect(() => {
    isTimerPausedRef.current = isTimerPaused;
  }, [isTimerPaused]);

  useEffect(() => {
    const activeTimeLimit = getActiveTimeLimit();
    timeLeftRef.current = activeTimeLimit;
    setGameState((prev) => ({ ...prev, timeLeft: activeTimeLimit }));
  }, [getActiveTimeLimit]);

  useEffect(() => {
    const shouldPause = uiState.showScoringInfo || isReportModalOpen;
    setIsTimerPaused(shouldPause);
    isTimerPausedRef.current = shouldPause;
  }, [uiState.showScoringInfo, isReportModalOpen]);

  // Dare vote tallying (host triggers processDareVotes)
  useEffect(() => {
    if (!firebase?.dareVotes) return;
    const hasVoted = Boolean(myPlayerId && myPlayerId in firebase.dareVotes);
    setDareVotingState((prev) => (prev.hasVoted === hasVoted ? prev : { ...prev, hasVoted }));

    if (firebase.isHost && players.length > 0) {
      const totalVotes = Object.keys(firebase.dareVotes).length;
      if (totalVotes >= players.length && firebase.processDareVotes) {
        firebase.processDareVotes();
      }
    }
  }, [firebase?.dareVotes, firebase?.isHost, myPlayerId, firebase?.processDareVotes, players.length]);

  const handleGameEnd = useCallback(async () => {
    if (isNavigatingRef.current || gameState.isNavigatingToResults) return;
    isNavigatingRef.current = true;

    clearGameInterval();
    await stopBackgroundMusic();
    setGameState((prev) => ({ ...prev, isNavigatingToResults: true, timeLeft: 0 }));
    setUiState((prev) => ({
      ...prev,
      answerSubmitted: false,
      isCorrectAnswerVisible: false,
      showQuestion: false,
      isDareVisible: false,
    }));

    try {
      await trackAchievementSafely('trackGameComplete', gameMode || 'TriviaDare');
      try {
        await trackAction('GAME_COMPLETED', { gameMode: gameMode || 'TriviaDare' });
      } catch {
        // Non-fatal
      }
    } catch {
      // Non-fatal
    }

    await new Promise((resolve) => setTimeout(resolve, 700));
    if (isMountedRef.current && global.multiplayerGameFlow?.endGame) {
      global.multiplayerGameFlow.endGame();
    }
  }, [clearGameInterval, gameMode, gameState.isNavigatingToResults, stopBackgroundMusic, trackAction]);

  // Sync Firebase gameState into local view
  useEffect(() => {
    const gs = firebase?.gameState;
    if (!gs) return;

    if (gs.gameData?.questions) {
      const firebaseQuestions = gs.gameData.questions;
      setQuestions(firebaseQuestions);
      const qIndex = gs.currentQuestionIndex || 0;
      const q = firebaseQuestions[qIndex];
      if (q) {
        setCurrentQuestion(q);
        setGameState((prev) => ({ ...prev, isLoadingQuestions: false }));
        if (!gs.performingDare) {
          setUiState((prev) => ({
            ...prev,
            showQuestion: true,
            answerSubmitted: false,
            isCorrectAnswerVisible: false,
          }));
        }
      }
    }

    const isMyTurn = Boolean(myPlayerId && myPlayerId === gs.currentPlayerId);
    const activePlayer = gs.currentPlayerId
      ? playersData[gs.currentPlayerId]?.name || 'Unknown Player'
      : '';

    setGameState((prev) => ({ ...prev, isMyTurn, activePlayerName: activePlayer }));
    setSpectatorMode?.(!isMyTurn);

    if (gs.performingDare !== undefined) {
      setPerformingDare(Boolean(gs.performingDare));
      if (gs.performingDare && gs.currentDarePlayerId) {
        setDareVotingState({ darePerformerId: gs.currentDarePlayerId, hasVoted: false });
        setUiState((prev) => ({ ...prev, showQuestion: false, isDareVisible: true }));
      } else {
        setDareVotingState({ darePerformerId: null, hasVoted: false });
        setUiState((prev) => ({ ...prev, showQuestion: true, isDareVisible: false }));
      }
    }

    if (gs.gameStatus === 'finished' && !isNavigatingRef.current) {
      handleGameEnd();
    }
  }, [firebase?.gameState, myPlayerId, playersData, setPerformingDare, setSpectatorMode, handleGameEnd]);

  // Android back handler
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;
      const onBackPress = () => {
        showCustomAlert({
          title: 'Leave Game',
          message: 'Are you sure you want to leave this multiplayer game?',
          confirmText: 'Leave',
          cancelText: 'Stay',
          onConfirm: async () => {
            clearGameInterval();
            await stopBackgroundMusic();
            if (firebase?.leaveRoom) await firebase.leaveRoom();
            navigation.navigate('Home');
          },
        });
        return true;
      };
      const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => sub?.remove?.();
    }, [clearGameInterval, firebase, navigation, showCustomAlert, stopBackgroundMusic])
  );

  // Load sounds once
  useEffect(() => {
    let active = true;
    const loadSounds = async () => {
      try {
        if (!Audio?.Sound) return;
        const warningSound = new Audio.Sound();
        const wrongAnswerSound = new Audio.Sound();
        const correctAnswerSound = new Audio.Sound();
        const backgroundMusicSound = new Audio.Sound();

        await Promise.all([
          warningSound.loadAsync(require('../../assets/Sounds/warningsound.mp3')),
          wrongAnswerSound.loadAsync(require('../../assets/Sounds/wronganswer.mp3')),
          correctAnswerSound.loadAsync(require('../../assets/Sounds/correctanswer.mp3')),
          backgroundMusicSound.loadAsync(require('../../assets/Sounds/questionbackground.mp3')),
        ]);

        await backgroundMusicSound.setIsLoopingAsync(true);
        const vol = getEffectiveVolume ? getEffectiveVolume(screenId) : 0.6;
        await backgroundMusicSound.setVolumeAsync(vol * 0.5);

        if (!active) {
          await Promise.all([
            warningSound.unloadAsync(),
            wrongAnswerSound.unloadAsync(),
            correctAnswerSound.unloadAsync(),
            backgroundMusicSound.unloadAsync(),
          ]);
          return;
        }

        soundsRef.current = {
          lowTimeSound: warningSound,
          tickSound: wrongAnswerSound,
          correctSound: correctAnswerSound,
          backgroundMusic: backgroundMusicSound,
        };
      } catch {
        // Ignore audio load errors
      }
    };
    loadSounds();
    return () => {
      active = false;
    };
  }, [getEffectiveVolume]);

  // Track game start
  useEffect(() => {
    if (!players.length || achievementState.gameStartTracked || gameState.isLoadingQuestions) return;
    (async () => {
      await trackAchievementSafely(
        'trackGameStart',
        players,
        gameMode || 'TriviaDare',
        packName || selectedPack || 'Unknown Pack'
      );
      try {
        await trackAction('GAME_START', {
          players,
          gameMode: gameMode || 'TriviaDare',
          packName: packName || selectedPack || 'Unknown Pack',
        });
      } catch {
        // Non-fatal
      }
      if (isMountedRef.current) {
        setAchievementState((prev) => ({ ...prev, gameStartTracked: true }));
      }
    })();
  }, [achievementState.gameStartTracked, gameMode, gameState.isLoadingQuestions, packName, players, selectedPack, trackAction]);

  const handleTimesUp = useCallback(async () => {
    if (!gameState.isMyTurn) return;
    clearGameInterval();
    await stopBackgroundMusic();
    await trackAchievementSafely('trackIncorrectAnswer');
    try {
      await trackAction('INCORRECT_ANSWER');
    } catch {
      // Non-fatal
    }

    setAchievementState((prev) => ({
      ...prev,
      currentGameWrongAnswers: prev.currentGameWrongAnswers + 1,
    }));

    if (activeWagerRef.current > 0 && firebase?.updatePlayerData && myPlayerId) {
      const lost = activeWagerRef.current;
      activeWagerRef.current = 0;
      setLastWagerLost(lost);
      const prevScore = Number(playersData[myPlayerId]?.score) || 0;
      await firebase.updatePlayerData({ score: Math.max(0, prevScore - lost) }, myPlayerId);
    }

    if (Platform.OS === 'android') {
      try {
        Vibration.vibrate([0, 100, 100, 100, 100, 100]);
        ToastAndroid.showWithGravity("Time's up!", ToastAndroid.SHORT, ToastAndroid.CENTER);
      } catch {
        // Ignore
      }
    }

    await playSound('tickSound', 0.9);
    setUiState((prev) => ({ ...prev, isGameStarted: false, showQuestion: false, isCorrectAnswerVisible: true }));

    if (currentQuestion && selectedPack) {
      await StatsTracker.updatePackStats(selectedPack, currentQuestion['Question ID']);
    }
  }, [
    clearGameInterval,
    currentQuestion,
    firebase,
    gameState.isMyTurn,
    myPlayerId,
    playersData,
    playSound,
    selectedPack,
    stopBackgroundMusic,
    trackAction,
  ]);

  const startTimer = useCallback(() => {
    if (!gameState.isMyTurn) return;
    clearGameInterval();

    const activeTimeLimit = getActiveTimeLimit();
    timeLeftRef.current = activeTimeLimit;
    setAchievementState((prev) => ({ ...prev, questionStartTime: Date.now() }));
    setGameState((prev) => ({ ...prev, timeLeft: activeTimeLimit }));

    intervalRef.current = setInterval(() => {
      if (isTimerPausedRef.current) return;
      const nextTime = timeLeftRef.current - 1;
      if (nextTime > 0) {
        timeLeftRef.current = nextTime;
        const cfg = getTimerConfig(activeTimeLimit);
        setCurrentScore(cfg.baseScore + Math.floor(nextTime * 2));
        if (nextTime <= 5) {
          playSound('lowTimeSound', 0.85);
        }
        setGameState((prev) => ({ ...prev, timeLeft: nextTime }));
        return;
      }

      clearGameInterval();
      timeLeftRef.current = 0;
      setGameState((prev) => ({ ...prev, timeLeft: 0 }));
      playSound('tickSound', 0.9);
      handleTimesUp();
    }, 1000);

    playSound('backgroundMusic', 0.5);
  }, [clearGameInterval, gameState.isMyTurn, getActiveTimeLimit, getTimerConfig, handleTimesUp, playSound, setCurrentScore]);

  useEffect(() => {
    const qIdx = firebase?.gameState?.currentQuestionIndex ?? 0;
    const activeRound = Math.floor((qIdx + Math.max(players.length, 1)) / Math.max(players.length, 1));
    const isFinalRound = numberOfQuestions >= 2 && activeRound === numberOfQuestions;
    const myScore = Number(playersData[myPlayerId]?.score) || 0;

    if (gameState.isMyTurn && uiState.showQuestion && !uiState.answerSubmitted) {
      if (isFinalRound && Math.floor(myScore * 0.5) > 0 && wagerPromptedIndexRef.current !== qIdx) {
        wagerPromptedIndexRef.current = qIdx;
        activeWagerRef.current = 0;
        setLastWagerLost(0);
        setWagerModalVisible(true);
        return () => clearGameInterval();
      }
      if (!wagerModalVisible) {
        startTimer();
      }
    }
    return () => clearGameInterval();
  }, [
    gameState.isMyTurn,
    uiState.showQuestion,
    uiState.answerSubmitted,
    wagerModalVisible,
    firebase?.gameState?.currentQuestionIndex,
    players.length,
    numberOfQuestions,
    myPlayerId,
    playersData,
    startTimer,
    clearGameInterval,
  ]);

  const handleOptionSelect = useCallback(
    (option) => {
      if (!gameState.isMyTurn) return;
      setState({ selectedOption: option });
      if (Platform.OS === 'android') {
        try {
          Vibration.vibrate(50);
        } catch {
          // Ignore
        }
      }
    },
    [gameState.isMyTurn]
  );

  const handleIncorrectAnswer = useCallback(async () => {
    await trackAchievementSafely('trackIncorrectAnswer');
    try {
      await trackAction('INCORRECT_ANSWER');
    } catch {
      // Non-fatal
    }
    setAchievementState((prev) => ({
      ...prev,
      currentGameWrongAnswers: prev.currentGameWrongAnswers + 1,
    }));

    if (activeWagerRef.current > 0 && firebase?.updatePlayerData && myPlayerId) {
      const lost = activeWagerRef.current;
      activeWagerRef.current = 0;
      setLastWagerLost(lost);
      const prevScore = Number(playersData[myPlayerId]?.score) || 0;
      await firebase.updatePlayerData({ score: Math.max(0, prevScore - lost) }, myPlayerId);
    }

    if (Platform.OS === 'android') {
      try {
        Vibration.vibrate(300);
      } catch {
        // Ignore
      }
    }

    await playSound('tickSound', 0.85);
    await stopBackgroundMusic();

    setTimeout(() => {
      if (!isMountedRef.current) return;
      setUiState((prev) => ({
        ...prev,
        isCorrectAnswerVisible: true,
        answerSubmitted: false,
        showQuestion: false,
      }));
    }, 900);
  }, [firebase, myPlayerId, playersData, playSound, stopBackgroundMusic, trackAction]);

  const handleAnswerConfirmation = useCallback(async () => {
    if (!gameState.isMyTurn || !currentQuestion || !state.selectedOption) return;

    try {
      const correctAnswerKey = currentQuestion['Correct Answer'];
      const correctAnswer = currentQuestion[correctAnswerKey];

      clearGameInterval();
      await stopBackgroundMusic();
      setUiState((prev) => ({ ...prev, answerSubmitted: true }));

      const isCorrect = state.selectedOption === correctAnswer;
      await StatsTracker.updatePackStats(selectedPack, currentQuestion['Question ID']);

      if (isCorrect) {
        const answerTimeMs = Date.now() - (achievementState.questionStartTime || Date.now());
        await trackAchievementSafely('trackCorrectAnswer', answerTimeMs);
        try {
          await trackAction('CORRECT_ANSWER', { answerTime: answerTimeMs });
        } catch {
          // Non-fatal
        }

        await playSound('correctSound', 0.9);

        const cfg = getTimerConfig(getActiveTimeLimit());
        const basePoints = cfg.baseScore;
        const timeBonus = Math.floor(timeLeftRef.current * 2);
        const wagerBonus = activeWagerRef.current || 0;
        const totalPoints = basePoints + timeBonus + wagerBonus;

        activeWagerRef.current = 0;

        if (firebase?.updatePlayerData && myPlayerId) {
          const prevScore = playersData[myPlayerId]?.score || 0;
          await firebase.updatePlayerData({ score: prevScore + totalPoints }, myPlayerId);
        }

        setTimeout(() => {
          if (!isMountedRef.current) return;
          showCustomAlert({
            title: 'Correct!',
            message:
              wagerBonus > 0
                ? `Base Score: ${basePoints}\nTime Bonus: ${timeBonus}\nFinal Wager Won: +${wagerBonus}\nTotal Points: ${totalPoints}`
                : `Base Score: ${basePoints}\nTime Bonus: ${timeBonus}\nTotal Points: ${totalPoints}`,
            confirmText: 'OK',
            showCancel: false,
            onConfirm: () => {
              setUiState((prev) => ({ ...prev, answerSubmitted: false, showQuestion: false }));
              global.multiplayerGameFlow?.handlePlayerAnswer?.({
                isCorrect: true,
                answer: state.selectedOption,
                points: totalPoints,
              });
            },
          });
        }, 700);
      } else {
        await handleIncorrectAnswer();
      }

      setState({ selectedOption: null });
    } catch {
      await stopBackgroundMusic();
      showCustomAlert({
        title: 'Error',
        message: 'There was a problem processing your answer. Please try again.',
        confirmText: 'OK',
        showCancel: false,
      });
    }
  }, [
    achievementState.questionStartTime,
    clearGameInterval,
    currentQuestion,
    firebase,
    gameState.isMyTurn,
    getActiveTimeLimit,
    getTimerConfig,
    handleIncorrectAnswer,
    myPlayerId,
    playersData,
    playSound,
    selectedPack,
    showCustomAlert,
    state.selectedOption,
    stopBackgroundMusic,
    trackAction,
  ]);

  const handleCorrectAnswerContinue = useCallback(() => {
    setUiState((prev) => ({ ...prev, isCorrectAnswerVisible: false }));

    if (shouldShowDares() && gameState.isMyTurn) {
      const idx = players.findIndex(
        (name) => name === playersData[firebase?.gameState?.currentPlayerId]?.name
      );
      const dareCalc = calculateDarePoints?.(idx, scores, numberOfQuestions);
      const streakInfo = getDareStreakInfo?.(idx);
      setDareState({
        calculatedDarePoints: dareCalc,
        dareStreakInfo: streakInfo,
        showDynamicPoints: true,
      });
    } else if (!shouldShowDares()) {
      setTimeout(() => {
        if (!isMountedRef.current) return;
        global.multiplayerGameFlow?.handlePlayerAnswer?.({
          isCorrect: false,
          answer: state.selectedOption,
          points: 0,
        });
      }, 400);
    }
  }, [
    calculateDarePoints,
    firebase?.gameState?.currentPlayerId,
    gameState.isMyTurn,
    getDareStreakInfo,
    numberOfQuestions,
    players,
    playersData,
    scores,
    shouldShowDares,
    state.selectedOption,
  ]);

  const handleShowDareToAll = useCallback(() => {
    global.multiplayerGameFlow?.showDareToAll?.();
    setTimeout(() => {
      if (!isMountedRef.current) return;
      setUiState((prev) => ({ ...prev, isDareVisible: true }));
      setPerformingDare(true);
    }, 450);
  }, [setPerformingDare]);

  const handleDareVote = useCallback(
    (isCompleted) => {
      if (dareVotingState.hasVoted || !firebase?.submitDareVote) return;
      setDareVotingState((prev) => ({ ...prev, hasVoted: true }));
      firebase.submitDareVote(isCompleted).catch(() => {
        if (isMountedRef.current) {
          setDareVotingState((prev) => ({ ...prev, hasVoted: false }));
        }
      });
    },
    [dareVotingState.hasVoted, firebase]
  );

  const handleDareCompletion = useCallback(
    async (dareCompleted) => {
      try {
        const performerIdx = players.findIndex(
          (name) => name === playersData[firebase?.gameState?.currentDarePlayerId]?.name
        );

        if (dareCompleted) {
          await trackAchievementSafely('trackDareCompleted');
          if (performerIdx !== -1) updateDareStreak?.(performerIdx, true);
        } else {
          if (performerIdx !== -1) updateDareStreak?.(performerIdx, false);
          setAchievementState((prev) => ({
            ...prev,
            currentGameWrongAnswers: prev.currentGameWrongAnswers + 1,
          }));
        }

        setUiState((prev) => ({
          ...prev,
          isDareVisible: false,
          answerSubmitted: false,
          showQuestion: false,
        }));
        setPerformingDare(false);
        setDareState({ calculatedDarePoints: null, dareStreakInfo: null, showDynamicPoints: false });
        setDareVotingState({ hasVoted: false, darePerformerId: null });

        global.multiplayerGameFlow?.handleDareCompletion?.(dareCompleted);
      } catch {
        // Non-fatal
      }
    },
    [firebase?.gameState?.currentDarePlayerId, players, playersData, setPerformingDare, updateDareStreak]
  );

  const toggleScores = useCallback(() => {
    setUiState((prev) => ({ ...prev, showScores: !prev.showScores }));
  }, []);

  const currentRound = firebase?.gameState?.currentQuestionIndex
    ? Math.floor((firebase.gameState.currentQuestionIndex + Math.max(players.length, 1)) / Math.max(players.length, 1))
    : 1;
  const stageLabel = packName || selectedPack || 'MULTIPLAYER STAGE';
  const modeCode = shouldShowDares() ? 'DARE' : 'TRIVIA';

  return (
    <ImageBackground
      style={[
        styles.container,
        {
          paddingTop: Platform.OS === 'android' ? Math.max(insets.top, 24) : Math.max(insets.top + 8, 54),
          paddingBottom: Platform.OS === 'android' ? Math.max(insets.bottom, 20) : Math.max(insets.bottom, 12),
        },
      ]}
      source={require('../../assets/questionscreen.jpg')}
      resizeMode="cover"
      {...(Platform.OS === 'android' ? { resizeMethod: 'resize' } : {})}
    >
      <View style={styles.stageScrim} pointerEvents="none" />

      {gameState.isLoadingQuestions ? (
        <View style={styles.loadingContainer}>
          <View style={styles.loadingCard}>
            <LightBar count={10} compact />
            <ActivityIndicator size="large" color={ARCADE.cyan} animating hidesWhenStopped />
            <Text style={styles.loadingText}>Loading questions from host...</Text>
            <Text style={styles.loadingSubtext} numberOfLines={1}>
              {stageLabel}
            </Text>
          </View>
        </View>
      ) : (
        <>
          <View style={styles.stageTopBar}>
            <View style={styles.deckBadge}>
              <Ionicons name="tv" size={12} color={ARCADE.cyan} />
              <Text style={styles.deckBadgeText} numberOfLines={1} ellipsizeMode="tail">
                {stageLabel}
              </Text>
            </View>

            <View style={styles.headerRightCluster}>
              <View style={styles.modeTag}>
                <View
                  style={[
                    styles.modeDot,
                    { backgroundColor: shouldShowDares() ? ARCADE.mint : ARCADE.cyan },
                  ]}
                />
                <Text style={styles.modeTagText}>{modeCode}</Text>
              </View>

              <TouchableOpacity
                style={styles.endGameButton}
                onPress={handleGameEnd}
                activeOpacity={0.8}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="stop-circle-outline" size={14} color={ARCADE.magenta} />
                <Text style={styles.endGameText}>END</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScoreBanner
            players={players}
            scores={scores}
            showScores={uiState.showScores}
            toggleScores={toggleScores}
            currentPlayer={players.findIndex((name) => name === gameState.activePlayerName)}
            timeLeft={gameState.timeLeft}
            maxTime={getActiveTimeLimit()}
            currentScore={currentScore}
            isPaused={isTimerPaused}
            timerConfig={getTimerConfig()}
          />

          <View style={styles.playerNameWithQuestionNumber}>
            <View style={styles.questionNumberWrapper}>
              <Text style={styles.questionNumberText}>
                Q {currentRound}/{numberOfQuestions}
              </Text>
            </View>

            <Text
              style={[
                styles.currentPlayerText,
                Platform.OS === 'android' && styles.currentPlayerTextAndroid,
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {gameState.activePlayerName || 'Waiting...'}
            </Text>

            <View style={[styles.timerWrapper, gameState.timeLeft <= 5 && styles.timerWrapperUrgent]}>
              <Ionicons
                name="timer-outline"
                size={12}
                color={gameState.timeLeft <= 5 ? ARCADE.textPrimary : ARCADE.gold}
              />
              <Text style={[styles.timerText, gameState.timeLeft <= 5 && styles.timerTextUrgent]}>
                {gameState.timeLeft}s
              </Text>
            </View>
          </View>

          <View style={styles.contentContainer}>
            {uiState.showQuestion && currentQuestion ? (
              <QuestionContainer
                key={`question-${firebase?.gameState?.currentQuestionIndex || 0}`}
                questionText={currentQuestion['Question Text']}
                currentQuestion={{
                  ...currentQuestion,
                  id: currentQuestion?.id || `question_${(firebase?.gameState?.currentQuestionIndex || 0) + 1}`,
                  pack: selectedPack?.name || stageLabel,
                  correctAnswer: currentQuestion?.['Correct Answer'] || currentQuestion?.correctAnswer,
                }}
                selectedOption={state.selectedOption}
                onSelectOption={handleOptionSelect}
                onConfirm={handleAnswerConfirmation}
                isAnswerSubmitted={uiState.answerSubmitted}
                currentScore={currentScore}
                onInfoPress={() => {
                  setIsTimerPaused(true);
                  setUiState((prev) => ({ ...prev, showScoringInfo: true }));
                }}
                onTimerPause={setIsTimerPaused}
                onReportModalOpen={() => setIsReportModalOpen(true)}
                onReportModalClose={() => setIsReportModalOpen(false)}
                disabled={!gameState.isMyTurn}
                isMultiplayer
                spectatorMode={!gameState.isMyTurn}
                activePlayerName={gameState.activePlayerName}
                removedAnswerIndices={[]}
                powerUpEffects={{}}
              />
            ) : (
              <View style={styles.waitingContainer}>
                <LightBar count={12} compact />
                <View style={styles.waitingBadge}>
                  <Ionicons name="radio" size={14} color={ARCADE.mint} />
                  <Text style={styles.waitingBadgeText}>LIVE ROOM</Text>
                </View>
                <Text style={[styles.waitingText, Platform.OS === 'android' && styles.waitingTextAndroid]}>
                  {gameState.isMyTurn
                    ? 'Get ready for your question!'
                    : `Waiting for ${gameState.activePlayerName}...`}
                </Text>
                <Text style={styles.waitingSubtext}>
                  Round {currentRound} of {numberOfQuestions}
                </Text>
                <LightBar count={12} compact />
              </View>
            )}
          </View>

          <CorrectAnswerPopUp
            visible={uiState.isCorrectAnswerVisible}
            onContinue={handleCorrectAnswerContinue}
            currentPlayer={gameState.activePlayerName}
            question={currentQuestion}
            gameMode={gameMode}
            wagerLost={lastWagerLost}
            onReportModalOpen={() => setIsReportModalOpen(true)}
            onReportModalClose={() => setIsReportModalOpen(false)}
            isMultiplayer
            isActivePlayer={gameState.isMyTurn}
            userId={myPlayerId}
            activePlayerId={firebase?.gameState?.currentPlayerId}
            onShowDare={handleShowDareToAll}
          />

          <FinalWagerModal
            visible={wagerModalVisible}
            playerName={gameState.activePlayerName}
            currentScore={Number(playersData[myPlayerId]?.score) || 0}
            onConfirmWager={(amount) => {
              activeWagerRef.current = amount;
              setWagerModalVisible(false);
            }}
          />

          {shouldShowDares() && (
            <DarePopup
              visible={uiState.isDareVisible}
              onClose={handleDareCompletion}
              currentPlayer={gameState.activePlayerName}
              timerConfig={getTimerConfig()}
              isAndroid={Platform.OS === 'android'}
              isMultiplayer
              isPerformingDare={Boolean(myPlayerId && firebase?.gameState?.currentDarePlayerId === myPlayerId)}
              onVote={handleDareVote}
              votes={firebase?.dareVotes || {}}
              totalPlayers={players.length}
              calculatedDarePoints={dareState.calculatedDarePoints?.finalDarePoints}
              streakInfo={dareState.dareStreakInfo}
              showDynamicPoints={dareState.showDynamicPoints}
              darePointsBreakdown={dareState.calculatedDarePoints}
            />
          )}

          <ScoringInfoModal
            visible={uiState.showScoringInfo}
            onClose={() => {
              setIsTimerPaused(false);
              setUiState((prev) => ({ ...prev, showScoringInfo: false }));
            }}
            packStats={gameState.packStats}
            timerConfig={getTimerConfig()}
            isAndroid={Platform.OS === 'android'}
          />

          <GameshowAlert
            visible={alertState.visible}
            title={alertState.title}
            message={alertState.message}
            confirmText={alertState.confirmText}
            cancelText={alertState.cancelText}
            showCancel={alertState.showCancel}
            onConfirm={() => {
              const fn = alertState.onConfirm;
              setAlertState((prev) => ({ ...prev, visible: false }));
              fn();
            }}
            onCancel={() => {
              const fn = alertState.onCancel;
              setAlertState((prev) => ({ ...prev, visible: false }));
              fn();
            }}
          />
        </>
      )}
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'space-between', alignItems: 'center', backgroundColor: ARCADE.bgDeep },
  stageScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(18, 8, 46, 0.78)' },
  stageTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 12,
    marginBottom: 6,
    gap: 8,
    zIndex: 4,
  },
  deckBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.5)',
  },
  deckBadgeText: { color: ARCADE.cyan, fontSize: 12, fontWeight: '800', letterSpacing: 0.3, flex: 1 },
  headerRightCluster: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  modeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 11,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 245, 160, 0.5)',
  },
  modeDot: { width: 6, height: 6, borderRadius: 3 },
  modeTagText: { color: ARCADE.mint, fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },
  endGameButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: ARCADE.bgCard,
    borderRadius: 11,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1.5,
    borderColor: ARCADE.magenta,
  },
  endGameText: { color: ARCADE.textPrimary, fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },
  playerNameWithQuestionNumber: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 14,
    marginTop: 8,
    marginBottom: 6,
    gap: 8,
    zIndex: 3,
  },
  questionNumberWrapper: {
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 11,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
    flexShrink: 0,
  },
  questionNumberText: { fontSize: 13, fontWeight: '900', color: ARCADE.cyan, textAlign: 'center', letterSpacing: 0.4 },
  timerWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 11,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    flexShrink: 0,
  },
  timerWrapperUrgent: { backgroundColor: 'rgba(255, 46, 147, 0.28)', borderColor: ARCADE.magenta },
  timerText: { fontSize: 13, fontWeight: '900', color: ARCADE.gold, textAlign: 'center' },
  timerTextUrgent: { color: ARCADE.textPrimary },
  currentPlayerText: {
    fontSize: 26,
    fontWeight: '900',
    color: ARCADE.gold,
    textAlign: 'center',
    flex: 1,
    letterSpacing: 0.4,
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  currentPlayerTextAndroid: { elevation: 3, fontWeight: '700', lineHeight: 34 },
  contentContainer: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'flex-start', paddingHorizontal: 10, zIndex: 3 },
  waitingContainer: {
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: ARCADE.gold,
    padding: 22,
    alignItems: 'center',
    justifyContent: 'center',
    width: '92%',
    overflow: 'hidden',
    marginTop: 24,
    gap: 10,
  },
  waitingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: ARCADE.bgElevated,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(0, 245, 160, 0.5)',
  },
  waitingBadgeText: { color: ARCADE.mint, fontSize: 10.5, fontWeight: '900', letterSpacing: 0.9 },
  waitingText: { fontSize: 21, color: ARCADE.textPrimary, fontWeight: '800', textAlign: 'center', marginTop: 4 },
  waitingTextAndroid: { elevation: 3, fontWeight: '700', lineHeight: 30 },
  waitingSubtext: { fontSize: 13, color: ARCADE.textMuted, fontWeight: '700', letterSpacing: 0.4, marginBottom: 4 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(18, 8, 46, 0.85)', width: '100%', paddingHorizontal: 24 },
  loadingCard: { width: '100%', maxWidth: 320, backgroundColor: ARCADE.bgSurface, borderRadius: 20, borderWidth: 2, borderColor: ARCADE.cyan, padding: 22, alignItems: 'center', gap: 12 },
  loadingText: { fontSize: 17, color: ARCADE.textPrimary, fontWeight: '800', letterSpacing: 0.4 },
  loadingSubtext: { fontSize: 12.5, color: ARCADE.textMuted, fontWeight: '700' },
  lightBar: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', paddingHorizontal: 10, paddingVertical: 6, backgroundColor: ARCADE.bgCard, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255, 215, 0, 0.35)' },
  lightBarCompact: { paddingVertical: 5, paddingHorizontal: 9 },
  light: { width: 7, height: 7, borderRadius: 3.5, opacity: 0.95, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.85, shadowRadius: 4, elevation: 2 },
  lightCompact: { width: 6, height: 6, borderRadius: 3 },
  alertOverlay: { flex: 1, backgroundColor: 'rgba(10, 4, 28, 0.86)', justifyContent: 'center', alignItems: 'center' },
  alertContainer: { width: '86%', maxWidth: 360, backgroundColor: ARCADE.bgSurface, borderRadius: 20, padding: 22, paddingTop: 18, alignItems: 'center', overflow: 'hidden', borderWidth: 2, borderColor: ARCADE.gold },
  alertAccentBar: { position: 'absolute', top: 0, left: 0, right: 0, height: 4 },
  alertTitle: { fontSize: 22, fontWeight: '900', color: ARCADE.gold, marginBottom: 12, textAlign: 'center', letterSpacing: 0.5 },
  alertMessage: { fontSize: 16, color: ARCADE.textMuted, marginBottom: 20, textAlign: 'center', lineHeight: 23, fontWeight: '600' },
  alertButtonContainer: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', gap: 10 },
  alertCancelButton: { paddingVertical: 13, paddingHorizontal: 14, backgroundColor: ARCADE.bgCard, borderRadius: 14, flex: 1, alignItems: 'center', borderWidth: 1.5, borderColor: 'rgba(0, 229, 255, 0.45)', justifyContent: 'center' },
  alertConfirmButton: { paddingVertical: 13, paddingHorizontal: 14, backgroundColor: ARCADE.magenta, borderRadius: 14, flex: 1, alignItems: 'center', borderWidth: 1.5, borderColor: ARCADE.gold, justifyContent: 'center' },
  alertCancelText: { color: ARCADE.cyan, fontSize: 15, fontWeight: '800' },
  alertConfirmText: { color: ARCADE.textPrimary, fontSize: 15, fontWeight: '900' },
});

MultiplayerQuestionScreen.displayName = 'MultiplayerQuestionScreen';
export default MultiplayerQuestionScreen;

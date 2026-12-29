import React, { useState, useEffect, useCallback, memo, useRef, useMemo } from 'react';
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
import { useGame } from '../Context/GameContext';
import { useSettings } from '../Context/Settings';
import { Audio } from '../config/AudioPlayer';
import QuestionContainer from './QuestionContainer';
import ScoreBanner from './ScoreBanner';
import ScoringInfoModal from '../Context/ScoringInfoModal';
import DarePopup from './DarePopup.js';
import CorrectAnswerPopUp from './CorrectAnswerPopUp.js';
import FinalWagerModal from '../components/FinalWagerModal';
import {
  loadPackQuestions,
  markQuestionAsUsed,
  resetPackProgress,
  getPackStatistics,
} from '../Context/triviaPacks';
import { achievementTracker } from '../Context/AchievementTracker';
import { useWeeklyChallenge } from '../hooks/useWeeklyChallenge';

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

const REQUIRED_QUESTION_FIELDS = [
  'Question ID',
  'Question Text',
  'Option A',
  'Option B',
  'Option C',
  'Option D',
  'Correct Answer',
];

const validateQuestion = (question) =>
  Boolean(question && REQUIRED_QUESTION_FIELDS.every((field) => question[field]));

const shuffleArray = (array) => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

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

const createSoundPlayer = (soundObject, getEffectiveVolume, screenId) => {
  return async (volumeMultiplier = 1) => {
    if (!soundObject || !getEffectiveVolume) return;

    const volume = getEffectiveVolume(screenId);
    if (volume === 0) return;

    try {
      await soundObject.stopAsync();
      await soundObject.setPositionAsync(0);
      if (Platform.OS === 'android') {
        await soundObject.setRateAsync(1.0, false);
      }
      await soundObject.setVolumeAsync(volume * volumeMultiplier);
      await soundObject.playAsync();
    } catch {
      // Ignore sound playback errors
    }
  };
};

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

          <View
            style={[
              styles.alertButtonContainer,
              !showCancel && { justifyContent: 'center' },
            ]}
          >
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

const QuestionScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();

  const {
    numberOfQuestions = 3,
    selectedPack,
    gameMode = 'TriviaDare',
    players: routePlayers,
    packName,
    timeLimit: routeTimeLimit,
  } = route.params || {};

  const { getEffectiveVolume, isAudioEnabled, audioVolume, isGloballyMuted } = useSettings();
  const screenId = 'questionScreen';

  const { trackAction } = useWeeklyChallenge();

  const {
    players,
    scores,
    setScores,
    currentPlayerIndex,
    setCurrentPlayerIndex,
    currentQuestionIndex,
    setCurrentQuestionIndex,
    timeLimit: contextTimeLimit,
    currentScore,
    setCurrentScore,
    performingDare,
    setPerformingDare,
    resetTimerAndScore,
    TIMER_CONFIGS,
    questions = [],
    setQuestions,
    setCurrentQuestion,
    calculateDarePoints,
    updateDareStreak,
    getDareStreakInfo,
  } = useGame();

  const getActiveTimeLimit = useCallback(
    () => routeTimeLimit || contextTimeLimit || 30,
    [routeTimeLimit, contextTimeLimit]
  );

  const shouldShowDares = useCallback(() => gameMode !== 'TriviaONLY', [gameMode]);

  const [gameState, setGameState] = useState({
    timeLeft: routeTimeLimit || contextTimeLimit || 30,
    globalQuestionIndex: 1,
    currentQuestion: null,
    isLoadingQuestions: false,
    isReadyForNextQuestion: true,
    isLowTimeWarningPlaying: false,
    packStats: null,
    currentRound: 1,
    isNavigatingToResults: false,
  });

  const [uiState, setUiState] = useState({
    showWinnerButton: false,
    isDareVisible: false,
    showScores: true,
    showQuestion: false,
    answerSubmitted: false,
    showScoringInfo: false,
    isCorrectAnswerVisible: false,
    isTimerPaused: false,
    isReportModalOpen: false,
  });

  const [selectedOption, setSelectedOption] = useState(null);
  const [questionStartTime, setQuestionStartTime] = useState(null);
  const [, setCurrentGameWrongAnswers] = useState(0);
  const [gameStartTracked, setGameStartTracked] = useState(false);

  const [wagerState, setWagerState] = useState({
    modalVisible: false,
    pendingPlayerIndex: null,
    activeWager: 0,
    lastWagerLost: 0,
  });
  const activeWagerRef = useRef(0);

  const [dareState, setDareState] = useState({
    calculatedDarePoints: null,
    dareStreakInfo: null,
    showDynamicPoints: false,
  });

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

  const timerRef = useRef(null);
  const isTimerPausedRef = useRef(false);
  const isLowTimeWarningPlayingRef = useRef(false);
  const timeLeftRef = useRef(routeTimeLimit || contextTimeLimit || 30);
  const globalQuestionIndexRef = useRef(1);
  const hasInitializedRef = useRef(false);
  const soundsRef = useRef({});
  const playersRef = useRef(players);
  const questionsRef = useRef(questions);
  const currentQuestionIndexRef = useRef(currentQuestionIndex);
  const currentPlayerIndexRef = useRef(currentPlayerIndex);
  const scoresRef = useRef(scores);
  const packStatsRef = useRef(gameState.packStats);
  const isNavigatingRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);

  useEffect(() => {
    currentQuestionIndexRef.current = currentQuestionIndex;
  }, [currentQuestionIndex]);

  useEffect(() => {
    currentPlayerIndexRef.current = currentPlayerIndex;
  }, [currentPlayerIndex]);

  useEffect(() => {
    scoresRef.current = scores;
  }, [scores]);

  useEffect(() => {
    packStatsRef.current = gameState.packStats;
  }, [gameState.packStats]);

  useEffect(() => {
    isTimerPausedRef.current = uiState.isTimerPaused;
  }, [uiState.isTimerPaused]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const activeTimeLimit = getActiveTimeLimit();
    timeLeftRef.current = activeTimeLimit;
    setGameState((prev) => ({ ...prev, timeLeft: activeTimeLimit }));
  }, [getActiveTimeLimit]);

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

  const soundPlayers = useMemo(() => {
    if (!soundsRef.current.loaded) return {};

    return {
      playWrongAnswer: createSoundPlayer(soundsRef.current.tickSound, getEffectiveVolume, screenId),
      playCorrectAnswer: createSoundPlayer(
        soundsRef.current.correctSound,
        getEffectiveVolume,
        screenId
      ),
      playLowTimeWarning: createSoundPlayer(
        soundsRef.current.lowTimeSound,
        getEffectiveVolume,
        screenId
      ),
      playBackgroundMusic: async () => {
        if (!soundsRef.current.backgroundMusic || !getEffectiveVolume) return;
        const volume = getEffectiveVolume(screenId);
        if (volume === 0) return;

        try {
          await soundsRef.current.backgroundMusic.stopAsync().catch(() => {});
          await soundsRef.current.backgroundMusic.setPositionAsync(0);
          await soundsRef.current.backgroundMusic.setVolumeAsync(volume * 0.5);
          await soundsRef.current.backgroundMusic.playAsync();
        } catch {
          // Ignore background music start error
        }
      },
      stopBackgroundMusic: async () => {
        const bg = soundsRef.current.backgroundMusic;
        if (!bg) return;
        try {
          const status = await bg.getStatusAsync().catch(() => ({ isLoaded: false }));
          if (status?.isLoaded && status.isPlaying) {
            await bg.stopAsync().catch(() => {});
          }
        } catch {
          // Ignore stop error
        }
      },
    };
  }, [getEffectiveVolume, screenId]);

  const buildTransitionParams = useCallback(
    (finalScores = null, latestStats = null, { endedEarly = false } = {}) => {
      const scoresToUse = finalScores || scoresRef.current || [];
      const activePlayers = playersRef.current || [];
      const resolvedPackName = packName || selectedPack || 'Trivia Pack';
      const mergedStats = {
        ...(packStatsRef.current || {}),
        ...(latestStats || {}),
        packName: resolvedPackName,
        name: resolvedPackName,
        selectedPack: resolvedPackName,
      };

      const playerData = activePlayers.map((player, index) => ({
        name: typeof player === 'string' ? player : player?.name || `Player ${index + 1}`,
        score: Number(scoresToUse[index]) || 0,
      }));

      return {
        playerData,
        packStats: mergedStats,
        packName: resolvedPackName,
        selectedPack: resolvedPackName,
        isMultiplayer: false,
        gameMode,
        trackingData: {
          gameMode,
          packName: resolvedPackName,
          questionsCompleted: Math.max(globalQuestionIndexRef.current - 1, 0),
          totalQuestions: numberOfQuestions,
          endedEarly,
        },
      };
    },
    [gameMode, numberOfQuestions, packName, selectedPack]
  );

  const navigateToResults = useCallback(
    async (finalScores = null, { endedEarly = false } = {}) => {
      if (isNavigatingRef.current || gameState.isNavigatingToResults) return;
      isNavigatingRef.current = true;
      setGameState((prev) => ({ ...prev, isNavigatingToResults: true }));

      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      await soundPlayers.stopBackgroundMusic?.();
      setPerformingDare(false);

      const scoresToUse = finalScores || scoresRef.current;

      try {
        await trackAchievementSafely('trackGameComplete', gameMode);
        if (!endedEarly) {
          await new Promise((resolve) => setTimeout(resolve, 800));
        }
        const finalStats = await getPackStatistics(selectedPack).catch(() => null);
        if (!isMountedRef.current) return;

        navigation.replace(
          'WinnerTransition',
          buildTransitionParams(scoresToUse, finalStats, { endedEarly })
        );
      } catch {
        if (!isMountedRef.current) return;
        navigation.replace(
          'WinnerTransition',
          buildTransitionParams(scoresToUse, null, { endedEarly })
        );
      }
    },
    [
      buildTransitionParams,
      gameMode,
      gameState.isNavigatingToResults,
      navigation,
      selectedPack,
      setPerformingDare,
      soundPlayers,
    ]
  );

  const handleEndGame = useCallback(() => {
    if (isNavigatingRef.current) return;
    setUiState((prev) => ({ ...prev, isTimerPaused: true }));

    showCustomAlert({
      title: 'End Game Early?',
      message:
        'Finish the match now and head to the winner reveal and results screen with current scores?',
      confirmText: 'Finish & See Results',
      cancelText: 'Keep Playing',
      onCancel: () => {
        if (isMountedRef.current) {
          setUiState((prev) => ({ ...prev, isTimerPaused: false }));
        }
      },
      onConfirm: () => {
        navigateToResults(scoresRef.current, { endedEarly: true });
      },
    });
  }, [navigateToResults, showCustomAlert]);

  useEffect(() => {
    if (!players?.length || gameStartTracked || gameState.isLoadingQuestions) return;

    const playersToTrack = (routePlayers || players).map((p) =>
      typeof p === 'string' ? p : p?.name || p
    );
    const packForTracking = packName || selectedPack || 'Unknown Pack';

    (async () => {
      await trackAchievementSafely('trackGameStart', playersToTrack, gameMode, packForTracking);
      try {
        await trackAction('GAME_START', {
          players: playersToTrack,
          gameMode,
          packName: packForTracking,
        });
      } catch {
        // Non-fatal weekly challenge error
      }
      if (isMountedRef.current) {
        setGameStartTracked(true);
      }
    })();
  }, [
    gameMode,
    gameStartTracked,
    gameState.isLoadingQuestions,
    packName,
    players,
    routePlayers,
    selectedPack,
    trackAction,
  ]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;

      const onBackPress = () => {
        handleEndGame();
        return true;
      };

      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => subscription?.remove?.();
    }, [handleEndGame])
  );

  useEffect(() => {
    const shouldPause = uiState.showScoringInfo || uiState.isReportModalOpen;
    setUiState((prev) =>
      prev.isTimerPaused === shouldPause ? prev : { ...prev, isTimerPaused: shouldPause }
    );
  }, [uiState.showScoringInfo, uiState.isReportModalOpen]);

  useEffect(() => {
    if (!uiState.showQuestion && soundPlayers.stopBackgroundMusic) {
      soundPlayers.stopBackgroundMusic();
    }
    return () => {
      soundPlayers.stopBackgroundMusic?.();
    };
  }, [uiState.showQuestion, soundPlayers]);

  const loadSounds = useCallback(async () => {
    if (soundsRef.current.loaded || !Audio?.Sound) return;

    try {
      if (!isAudioEnabled?.(screenId)) return;
      const effectiveVolume = getEffectiveVolume ? getEffectiveVolume(screenId) : 0.6;
      if (effectiveVolume === 0) return;

      if (Platform.OS === 'android' && typeof Audio.setAudioModeAsync === 'function') {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          interruptionModeIOS: 1,
          playsInSilentModeIOS: true,
          shouldDuckAndroid: true,
          interruptionModeAndroid: 1,
          playThroughEarpieceAndroid: false,
        });
      }

      const sounds = {
        lowTimeSound: new Audio.Sound(),
        tickSound: new Audio.Sound(),
        correctSound: new Audio.Sound(),
        backgroundMusic: new Audio.Sound(),
      };

      await Promise.all([
        sounds.lowTimeSound.loadAsync(require('../assets/Sounds/warningsound.mp3')),
        sounds.tickSound.loadAsync(require('../assets/Sounds/wronganswer.mp3')),
        sounds.correctSound.loadAsync(require('../assets/Sounds/correctanswer.mp3')),
        sounds.backgroundMusic.loadAsync(require('../assets/Sounds/questionbackground.mp3')),
      ]);

      await sounds.backgroundMusic.setIsLoopingAsync(true);
      await sounds.backgroundMusic.setVolumeAsync(effectiveVolume * 0.5);

      if (Platform.OS === 'android') {
        await Promise.all([
          sounds.lowTimeSound.setRateAsync(1.0, false),
          sounds.tickSound.setRateAsync(1.0, false),
          sounds.correctSound.setRateAsync(1.0, false),
          sounds.backgroundMusic.setRateAsync(1.0, false),
        ]);
      }

      await Promise.all([
        sounds.lowTimeSound.setVolumeAsync(effectiveVolume),
        sounds.tickSound.setVolumeAsync(effectiveVolume),
        sounds.correctSound.setVolumeAsync(effectiveVolume),
      ]);

      soundsRef.current = { ...sounds, loaded: true };
    } catch {
      if (Platform.OS === 'android') {
        ToastAndroid.show('Error loading sounds', ToastAndroid.SHORT);
      }
    }
  }, [getEffectiveVolume, isAudioEnabled, screenId]);

  useEffect(() => {
    loadSounds();
  }, [loadSounds]);

  useEffect(() => {
    const handleAudioChange = async () => {
      if (!soundsRef.current.loaded || !getEffectiveVolume) return;
      const volume = getEffectiveVolume(screenId);

      try {
        if (soundsRef.current.backgroundMusic) {
          if (volume === 0) {
            await soundsRef.current.backgroundMusic.pauseAsync();
          } else {
            await soundsRef.current.backgroundMusic.setVolumeAsync(volume * 0.5);
            const status = await soundsRef.current.backgroundMusic.getStatusAsync();
            if (status?.isLoaded && !status.isPlaying && uiState.showQuestion) {
              await soundsRef.current.backgroundMusic.playAsync();
            }
          }
        }

        await Promise.all([
          soundsRef.current.lowTimeSound?.setVolumeAsync(volume),
          soundsRef.current.tickSound?.setVolumeAsync(volume),
          soundsRef.current.correctSound?.setVolumeAsync(volume),
        ]);
      } catch {
        // Ignore audio volume update errors
      }
    };

    handleAudioChange();
  }, [audioVolume, getEffectiveVolume, isGloballyMuted, screenId, uiState.showQuestion]);

  const prepareNextQuestion = useCallback(() => {
    const activePlayers = playersRef.current;
    const activeQuestions = questionsRef.current;
    const activeTimeLimit = getActiveTimeLimit();

    const nextPlayerIndex =
      activePlayers.length > 1 ? (currentPlayerIndexRef.current + 1) % activePlayers.length : 0;
    const nextGlobalIndex = globalQuestionIndexRef.current + 1;
    const nextRound = Math.ceil(nextGlobalIndex / Math.max(activePlayers.length, 1));
    const nextQuestionIndex = nextGlobalIndex - 1;

    globalQuestionIndexRef.current = nextGlobalIndex;
    timeLeftRef.current = activeTimeLimit;

    setGameState((prev) => ({
      ...prev,
      globalQuestionIndex: nextGlobalIndex,
      currentRound: nextRound,
      isReadyForNextQuestion: true,
      timeLeft: activeTimeLimit,
      currentQuestion: activeQuestions[nextQuestionIndex] || null,
    }));

    setUiState((prev) => ({
      ...prev,
      showQuestion: false,
      answerSubmitted: false,
      isCorrectAnswerVisible: false,
    }));

    setSelectedOption(null);
    setCurrentPlayerIndex(nextPlayerIndex);
    setCurrentQuestionIndex(nextQuestionIndex);
  }, [getActiveTimeLimit, setCurrentPlayerIndex, setCurrentQuestionIndex]);

  const handleTimesUp = useCallback(async () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    await soundPlayers.stopBackgroundMusic?.();
    await trackAchievementSafely('trackIncorrectAnswer');
    try {
      await trackAction('INCORRECT_ANSWER');
    } catch {
      // Non-fatal
    }

    setCurrentGameWrongAnswers((prev) => prev + 1);

    if (activeWagerRef.current > 0) {
      const lost = activeWagerRef.current;
      activeWagerRef.current = 0;
      const nextScores = [...scoresRef.current];
      const idx = currentPlayerIndexRef.current;
      nextScores[idx] = Math.max(0, (Number(nextScores[idx]) || 0) - lost);
      setScores(nextScores);
      setWagerState((prev) => ({ ...prev, activeWager: 0, lastWagerLost: lost }));
    }

    if (Platform.OS === 'android') {
      try {
        Vibration.vibrate([0, 100, 100, 100, 100, 100]);
        ToastAndroid.showWithGravity("Time's up!", ToastAndroid.SHORT, ToastAndroid.CENTER);
      } catch {
        // Ignore vibration error
      }
    }

    await soundPlayers.playWrongAnswer?.();

    setUiState((prev) => ({
      ...prev,
      showQuestion: false,
      isCorrectAnswerVisible: true,
    }));

    const activeQ = questionsRef.current[currentQuestionIndexRef.current];
    if (activeQ) {
      await StatsTracker.updatePackStats(selectedPack, activeQ['Question ID']);
    }
  }, [selectedPack, setScores, soundPlayers, trackAction]);

  const startTimer = useCallback(
    (playerIndex) => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }

      const activeTimeLimit = getActiveTimeLimit();
      const timerConfig = TIMER_CONFIGS[activeTimeLimit] || TIMER_CONFIGS[30];

      timeLeftRef.current = activeTimeLimit;
      isLowTimeWarningPlayingRef.current = false;

      setGameState((prev) => ({
        ...prev,
        isLowTimeWarningPlaying: false,
        timeLeft: activeTimeLimit,
      }));

      timerRef.current = setInterval(() => {
        if (isTimerPausedRef.current) return;

        const nextTime = timeLeftRef.current - 1;
        if (nextTime > 0) {
          timeLeftRef.current = nextTime;

          if (Platform.OS === 'android' && nextTime <= 5 && !isLowTimeWarningPlayingRef.current) {
            try {
              Vibration.vibrate(50);
            } catch {
              // Ignore vibration error
            }
          }

          if (nextTime <= 5 && !isLowTimeWarningPlayingRef.current) {
            isLowTimeWarningPlayingRef.current = true;
            soundPlayers.playLowTimeWarning?.();
          }

          setCurrentScore(timerConfig.baseScore + Math.floor(nextTime * 2));
          setGameState((prev) => ({
            ...prev,
            timeLeft: nextTime,
            isLowTimeWarningPlaying: isLowTimeWarningPlayingRef.current,
          }));
          return;
        }

        clearInterval(timerRef.current);
        timeLeftRef.current = 0;
        setGameState((prev) => ({ ...prev, timeLeft: 0 }));
        soundPlayers.playWrongAnswer?.();
        handleTimesUp(playerIndex);
      }, 1000);
    },
    [TIMER_CONFIGS, getActiveTimeLimit, handleTimesUp, setCurrentScore, soundPlayers]
  );

  const loadQuestions = useCallback(async () => {
    setGameState((prev) => ({ ...prev, isLoadingQuestions: true }));

    try {
      if (Platform.OS === 'android') {
        ToastAndroid.show('Loading questions...', ToastAndroid.SHORT);
      }

      const result = await loadPackQuestions(selectedPack);
      if (!result.success) {
        throw new Error(result.error || 'Failed to load pack questions');
      }

      const validQuestions = result.data.filter(validateQuestion);
      const totalNeeded = numberOfQuestions * Math.max(playersRef.current.length, 1);

      if (validQuestions.length < totalNeeded) {
        throw new Error('Not enough valid questions available');
      }

      const neededQuestions = shuffleArray(validQuestions).slice(0, totalNeeded);
      setQuestions(neededQuestions);
      setCurrentQuestion(neededQuestions[0]);

      const stats = await getPackStatistics(selectedPack);
      const activeTimeLimit = getActiveTimeLimit();

      globalQuestionIndexRef.current = 1;
      timeLeftRef.current = activeTimeLimit;
      isLowTimeWarningPlayingRef.current = false;

      if (!isMountedRef.current) return;
      setGameState((prev) => ({
        ...prev,
        isLoadingQuestions: false,
        timeLeft: activeTimeLimit,
        globalQuestionIndex: 1,
        currentRound: 1,
        isReadyForNextQuestion: true,
        isLowTimeWarningPlaying: false,
        currentQuestion: neededQuestions[0],
        packStats: stats,
      }));
    } catch (error) {
      if (__DEV__) {
        console.warn('Error loading questions:', error);
      }
      if (!isMountedRef.current) return;
      setGameState((prev) => ({ ...prev, isLoadingQuestions: false }));
      showCustomAlert({
        title: 'Error Loading Questions',
        message: 'There was a problem loading the questions. Would you like to try again?',
        confirmText: 'Try Again',
        cancelText: 'Cancel',
        onConfirm: loadQuestions,
        onCancel: () => navigation.goBack(),
      });
    }
  }, [
    getActiveTimeLimit,
    navigation,
    numberOfQuestions,
    selectedPack,
    setCurrentQuestion,
    setQuestions,
    showCustomAlert,
  ]);

  useEffect(() => {
    if (hasInitializedRef.current || !selectedPack || !numberOfQuestions) return;
    hasInitializedRef.current = true;

    (async () => {
      try {
        setCurrentPlayerIndex(0);
        setCurrentQuestionIndex(0);
        resetTimerAndScore();
        setUiState((prev) => ({
          ...prev,
          showQuestion: false,
          answerSubmitted: false,
          isCorrectAnswerVisible: false,
        }));
        globalQuestionIndexRef.current = 1;
        setGameState((prev) => ({
          ...prev,
          globalQuestionIndex: 1,
          currentRound: 1,
          isLoadingQuestions: true,
        }));

        await loadQuestions();
      } catch {
        if (!isMountedRef.current) return;
        setGameState((prev) => ({ ...prev, isLoadingQuestions: false }));
        showCustomAlert({
          title: 'Error',
          message: 'There was a problem starting the game. Please try again.',
          confirmText: 'OK',
          showCancel: false,
          onConfirm: () => navigation.goBack(),
        });
      }
    })();
  }, [
    loadQuestions,
    navigation,
    numberOfQuestions,
    resetTimerAndScore,
    selectedPack,
    setCurrentPlayerIndex,
    setCurrentQuestionIndex,
    showCustomAlert,
  ]);

  const promptNextPlayer = useCallback(
    async (index) => {
      const activePlayers = playersRef.current;
      const activeQuestions = questionsRef.current;
      if (!activePlayers?.length || index >= activePlayers.length || !activeQuestions.length) {
        return;
      }

      const activeQ = activeQuestions[currentQuestionIndexRef.current];
      if (!activeQ) {
        const stats = await getPackStatistics(selectedPack);
        const unusedQuestions = stats?.unusedQuestions?.easy || 0;
        if (unusedQuestions < numberOfQuestions) {
          showCustomAlert({
            title: 'No More Questions',
            message: 'Would you like to reset the pack and continue?',
            confirmText: 'Reset and Continue',
            cancelText: 'Cancel',
            onCancel: () => navigation.goBack(),
            onConfirm: async () => {
              await resetPackProgress(selectedPack);
              await loadQuestions();
            },
          });
          return;
        }
      }

      setCurrentQuestion(activeQ || null);
      const activeTimeLimit = getActiveTimeLimit();
      const timerConfig = TIMER_CONFIGS[activeTimeLimit] || TIMER_CONFIGS[30];

      timeLeftRef.current = activeTimeLimit;
      setGameState((prev) => ({ ...prev, timeLeft: activeTimeLimit }));
      setSelectedOption(null);
      setCurrentScore(timerConfig.baseScore);

      if (activeQ) {
        await StatsTracker.updatePackStats(selectedPack, activeQ['Question ID']);
      }

      if (timerRef.current) {
        clearInterval(timerRef.current);
      }

      const activeRound = Math.ceil(
        globalQuestionIndexRef.current / Math.max(activePlayers.length, 1)
      );
      const isFinalRound = numberOfQuestions >= 2 && activeRound === numberOfQuestions;
      const currentPlayerScore = Number(scoresRef.current[index]) || 0;
      const canWager = isFinalRound && Math.floor(currentPlayerScore * 0.5) > 0;

      activeWagerRef.current = 0;
      setWagerState((prev) => ({ ...prev, activeWager: 0, lastWagerLost: 0 }));

      if (canWager) {
        setWagerState({
          modalVisible: true,
          pendingPlayerIndex: index,
          activeWager: 0,
          lastWagerLost: 0,
        });
      } else {
        showCustomAlert({
          title: 'Ready to Play?',
          message: `${activePlayers[index]}, are you ready to start your turn?`,
          confirmText: 'Start',
          showCancel: false,
          onConfirm: () => {
            setQuestionStartTime(Date.now());
            startTimer(index);
            setUiState((prev) => ({
              ...prev,
              showQuestion: true,
            }));
            setTimeout(() => {
              soundPlayers.playBackgroundMusic?.();
            }, 100);
          },
        });
      }
    },
    [
      TIMER_CONFIGS,
      getActiveTimeLimit,
      loadQuestions,
      navigation,
      numberOfQuestions,
      selectedPack,
      setCurrentQuestion,
      setCurrentScore,
      showCustomAlert,
      soundPlayers,
      startTimer,
    ]
  );

  const handleConfirmFinalWager = useCallback(
    (amount) => {
      const targetIndex = wagerState.pendingPlayerIndex ?? currentPlayerIndexRef.current;
      activeWagerRef.current = amount;
      setWagerState((prev) => ({
        ...prev,
        modalVisible: false,
        pendingPlayerIndex: null,
        activeWager: amount,
      }));
      setQuestionStartTime(Date.now());
      startTimer(targetIndex);
      setUiState((prev) => ({ ...prev, showQuestion: true }));
      setTimeout(() => {
        soundPlayers.playBackgroundMusic?.();
      }, 100);
    },
    [soundPlayers, startTimer, wagerState.pendingPlayerIndex]
  );

  useEffect(() => {
    if (
      !performingDare &&
      players.length > 0 &&
      questions.length > 0 &&
      gameState.isReadyForNextQuestion
    ) {
      setGameState((prev) => ({ ...prev, isReadyForNextQuestion: false }));
      promptNextPlayer(currentPlayerIndex);
    }
  }, [
    currentPlayerIndex,
    gameState.isReadyForNextQuestion,
    performingDare,
    players.length,
    promptNextPlayer,
    questions.length,
  ]);

  const handleOptionSelect = useCallback((option) => {
    setSelectedOption(option);
    if (Platform.OS === 'android') {
      try {
        Vibration.vibrate(50);
      } catch {
        // Ignore vibration error
      }
    }
  }, []);

  const handleIncorrectAnswer = useCallback(async () => {
    await trackAchievementSafely('trackIncorrectAnswer');
    try {
      await trackAction('INCORRECT_ANSWER');
    } catch {
      // Non-fatal
    }
    setCurrentGameWrongAnswers((prev) => prev + 1);

    if (activeWagerRef.current > 0) {
      const lost = activeWagerRef.current;
      activeWagerRef.current = 0;
      const nextScores = [...scoresRef.current];
      const idx = currentPlayerIndexRef.current;
      nextScores[idx] = Math.max(0, (Number(nextScores[idx]) || 0) - lost);
      setScores(nextScores);
      setWagerState((prev) => ({ ...prev, activeWager: 0, lastWagerLost: lost }));
    }

    if (Platform.OS === 'android') {
      try {
        Vibration.vibrate(300);
      } catch {
        // Ignore vibration error
      }
    }

    await soundPlayers.playWrongAnswer?.(0.85);
    await soundPlayers.stopBackgroundMusic?.();

    setTimeout(() => {
      if (!isMountedRef.current) return;
      setUiState((prev) => ({
        ...prev,
        isCorrectAnswerVisible: true,
        answerSubmitted: false,
        showQuestion: false,
      }));
    }, 800);
  }, [setScores, soundPlayers, trackAction]);

  const handleCorrectAnswerContinue = useCallback(() => {
    setUiState((prev) => ({ ...prev, isCorrectAnswerVisible: false }));

    if (shouldShowDares()) {
      const streakInfo = getDareStreakInfo(currentPlayerIndex);
      const calculated = calculateDarePoints(currentPlayerIndex, scores, numberOfQuestions);
      const activeTimeLimit = getActiveTimeLimit();
      const timerConfig = TIMER_CONFIGS[activeTimeLimit] || TIMER_CONFIGS[30];

      const dareCalc = calculated || {
        finalDarePoints: Math.floor(timerConfig.baseScore * 0.75),
        baseDarePoints: timerConfig.baseScore,
        streakBonus: 0,
        difficultyMultiplier: 0.75,
      };

      setDareState({
        calculatedDarePoints: dareCalc,
        dareStreakInfo: streakInfo,
        showDynamicPoints: true,
      });

      setTimeout(() => {
        if (!isMountedRef.current) return;
        setPerformingDare(true);
        setUiState((prev) => ({ ...prev, isDareVisible: true }));
      }, 300);
    } else {
      setTimeout(() => {
        if (!isMountedRef.current) return;
        const nextGlobalIndex = globalQuestionIndexRef.current + 1;
        const nextRound =
          players.length === 1
            ? nextGlobalIndex
            : Math.ceil(nextGlobalIndex / Math.max(players.length, 1));

        if (nextRound > numberOfQuestions) {
          navigateToResults(scores);
        } else {
          prepareNextQuestion();
        }
      }, 300);
    }
  }, [
    TIMER_CONFIGS,
    calculateDarePoints,
    currentPlayerIndex,
    getActiveTimeLimit,
    getDareStreakInfo,
    navigateToResults,
    numberOfQuestions,
    players.length,
    prepareNextQuestion,
    scores,
    setPerformingDare,
    shouldShowDares,
  ]);

  const handleAnswerConfirmation = useCallback(async () => {
    const activeQ = questionsRef.current[currentQuestionIndexRef.current];
    if (!activeQ || !selectedOption) return;

    try {
      const correctAnswerKey = activeQ['Correct Answer'];
      const correctAnswer = activeQ[correctAnswerKey];

      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      await soundPlayers.stopBackgroundMusic?.();
      setUiState((prev) => ({ ...prev, answerSubmitted: true }));

      const isCorrect = selectedOption === correctAnswer;
      await StatsTracker.updatePackStats(selectedPack, activeQ['Question ID']);

      if (isCorrect) {
        const answerTimeMs = Date.now() - (questionStartTime || Date.now());
        await trackAchievementSafely('trackCorrectAnswer', answerTimeMs);
        try {
          await trackAction('CORRECT_ANSWER', { answerTime: answerTimeMs });
        } catch {
          // Non-fatal
        }

        if (Platform.OS === 'android') {
          try {
            Vibration.vibrate([0, 100, 100, 100]);
          } catch {
            // Ignore vibration error
          }
        }

        await soundPlayers.playCorrectAnswer?.(0.9);

        const activeTimeLimit = getActiveTimeLimit();
        const timerConfig = TIMER_CONFIGS[activeTimeLimit] || TIMER_CONFIGS[30];
        const basePoints = timerConfig.baseScore;
        const timeBonus = Math.floor(timeLeftRef.current * 2);
        const wagerBonus = activeWagerRef.current || 0;
        const totalPoints = basePoints + timeBonus + wagerBonus;

        activeWagerRef.current = 0;
        setWagerState((prev) => ({ ...prev, activeWager: 0 }));

        const nextScores = [...scoresRef.current];
        nextScores[currentPlayerIndex] = (Number(nextScores[currentPlayerIndex]) || 0) + totalPoints;
        setScores(nextScores);

        const nextGlobalIndex = globalQuestionIndexRef.current + 1;
        const nextRound =
          players.length === 1
            ? nextGlobalIndex
            : Math.ceil(nextGlobalIndex / Math.max(players.length, 1));
        const isLastQuestion = nextRound > numberOfQuestions;

        setTimeout(() => {
          if (!isMountedRef.current) return;
          if (Platform.OS === 'android') {
            ToastAndroid.showWithGravity('Correct!', ToastAndroid.SHORT, ToastAndroid.CENTER);
          }

          showCustomAlert({
            title: 'Correct!',
            message:
              wagerBonus > 0
                ? `Base Score: ${basePoints}\nTime Bonus: ${timeBonus}\nFinal Wager Won: +${wagerBonus}\nTotal Points: ${totalPoints}`
                : `Base Score: ${basePoints}\nTime Bonus: ${timeBonus}\nTotal Points: ${totalPoints}`,
            confirmText: 'OK',
            showCancel: false,
            onConfirm: () => {
              setUiState((prev) => ({
                ...prev,
                answerSubmitted: false,
                showQuestion: false,
              }));
              if (isLastQuestion) {
                navigateToResults(nextScores);
              } else {
                prepareNextQuestion();
              }
            },
          });
        }, 700);
      } else {
        await handleIncorrectAnswer();
      }

      setSelectedOption(null);
    } catch {
      await soundPlayers.stopBackgroundMusic?.();
      showCustomAlert({
        title: 'Error',
        message: 'There was a problem processing your answer. Please try again.',
        confirmText: 'OK',
        showCancel: false,
      });
    }
  }, [
    TIMER_CONFIGS,
    currentPlayerIndex,
    getActiveTimeLimit,
    handleIncorrectAnswer,
    navigateToResults,
    numberOfQuestions,
    players.length,
    prepareNextQuestion,
    questionStartTime,
    selectedOption,
    selectedPack,
    setScores,
    showCustomAlert,
    soundPlayers,
    trackAction,
  ]);

  const toggleScores = useCallback(() => {
    setUiState((prev) => ({ ...prev, showScores: !prev.showScores }));
  }, []);

  const handleReportModalOpen = useCallback(() => {
    setUiState((prev) => ({ ...prev, isReportModalOpen: true }));
  }, []);

  const handleReportModalClose = useCallback(() => {
    setUiState((prev) => ({ ...prev, isReportModalOpen: false }));
  }, []);

  const activeTimeLimit = getActiveTimeLimit();
  const activeTimerConfig = TIMER_CONFIGS[activeTimeLimit] || TIMER_CONFIGS[30];
  const activeQuestion = questions[currentQuestionIndex];
  const stageLabel = packName || selectedPack || 'STAGE';
  const modeCode = shouldShowDares() ? 'DARE' : 'TRIVIA';

  return (
    <ImageBackground
      style={[
        styles.container,
        {
          paddingTop: Platform.OS === 'android' ? Math.max(insets.top, 25) : 54,
          paddingBottom: Platform.OS === 'android' ? Math.max(insets.bottom, 20) : 12,
        },
      ]}
      source={require('../assets/questionscreen.jpg')}
      resizeMode="cover"
      {...(Platform.OS === 'android' ? { resizeMethod: 'resize' } : {})}
    >
      <View style={styles.stageScrim} pointerEvents="none" />

      {gameState.isLoadingQuestions ? (
        <View style={styles.loadingContainer}>
          <View style={styles.loadingCard}>
            <LightBar count={10} compact />
            <ActivityIndicator size="large" color={ARCADE.cyan} animating hidesWhenStopped />
            <Text style={styles.loadingText}>Loading questions...</Text>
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
              <Text
                style={styles.deckBadgeText}
                numberOfLines={1}
                ellipsizeMode="tail"
                maxFontSizeMultiplier={1.15}
              >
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
                <Text style={styles.modeTagText} maxFontSizeMultiplier={1.15}>
                  {modeCode}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.endGameButton}
                onPress={handleEndGame}
                activeOpacity={0.8}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="stop-circle-outline" size={14} color={ARCADE.magenta} />
                <Text style={styles.endGameText} maxFontSizeMultiplier={1.15}>
                  END
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScoreBanner
            players={players}
            scores={scores}
            showScores={uiState.showScores}
            toggleScores={toggleScores}
            currentPlayer={currentPlayerIndex}
            timeLeft={gameState.timeLeft}
            maxTime={activeTimeLimit}
            currentScore={currentScore}
            isPaused={uiState.isTimerPaused}
            timerConfig={activeTimerConfig}
          />

          <View style={styles.playerNameWithQuestionNumber}>
            <View style={styles.questionNumberWrapper}>
              <Text style={styles.questionNumberText} maxFontSizeMultiplier={1.15}>
                Q {gameState.currentRound}/{numberOfQuestions}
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
              {players[currentPlayerIndex]}
            </Text>

            <View
              style={[
                styles.timerWrapper,
                gameState.timeLeft <= 5 && styles.timerWrapperUrgent,
              ]}
            >
              <Ionicons
                name="timer-outline"
                size={12}
                color={gameState.timeLeft <= 5 ? ARCADE.textPrimary : ARCADE.gold}
              />
              <Text
                style={[
                  styles.timerText,
                  gameState.timeLeft <= 5 && styles.timerTextUrgent,
                ]}
                maxFontSizeMultiplier={1.15}
              >
                {gameState.timeLeft}s
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.contentContainer,
              Platform.OS === 'android' && { paddingBottom: Math.max(insets.bottom, 20) },
            ]}
          >
            {!uiState.showWinnerButton ? (
              uiState.showQuestion && activeQuestion ? (
                <QuestionContainer
                  key={`question-${currentQuestionIndex}`}
                  questionText={activeQuestion['Question Text']}
                  currentQuestion={{
                    ...activeQuestion,
                    id: activeQuestion?.id || `question_${currentQuestionIndex + 1}`,
                    pack: selectedPack || 'Unknown Pack',
                    correctAnswer: activeQuestion?.['Correct Answer'] || activeQuestion?.correctAnswer,
                  }}
                  selectedOption={selectedOption}
                  onSelectOption={handleOptionSelect}
                  onConfirm={handleAnswerConfirmation}
                  isAnswerSubmitted={uiState.answerSubmitted}
                  currentScore={currentScore}
                  showScoringInfo={uiState.showScoringInfo}
                  onInfoPress={() =>
                    setUiState((prev) => ({
                      ...prev,
                      isTimerPaused: true,
                      showScoringInfo: true,
                    }))
                  }
                  onTimerPause={(paused) =>
                    setUiState((prev) => ({ ...prev, isTimerPaused: paused }))
                  }
                  timerConfig={activeTimerConfig}
                  isAndroid={Platform.OS === 'android'}
                  onReportModalOpen={handleReportModalOpen}
                  onReportModalClose={handleReportModalClose}
                />
              ) : (
                <View style={styles.waitingContainer}>
                  <LightBar count={12} compact />
                  <View style={styles.waitingBadge}>
                    <Ionicons name="radio" size={14} color={ARCADE.mint} />
                    <Text style={styles.waitingBadgeText}>ON DECK</Text>
                  </View>
                  <Text
                    style={[
                      styles.waitingText,
                      Platform.OS === 'android' && styles.waitingTextAndroid,
                    ]}
                  >
                    Waiting for player to start...
                  </Text>
                  <Text style={styles.waitingSubtext}>
                    Round {gameState.currentRound} of {numberOfQuestions}
                  </Text>
                  <LightBar count={12} compact />
                </View>
              )
            ) : (
              <TouchableOpacity
                style={[
                  styles.winnerButton,
                  Platform.OS === 'android' && { marginBottom: Math.max(insets.bottom, 20) },
                ]}
                onPress={() => navigateToResults()}
              >
                <Text style={styles.winnerButtonText}>And the Winner Is...</Text>
              </TouchableOpacity>
            )}
          </View>

          <CorrectAnswerPopUp
            visible={uiState.isCorrectAnswerVisible}
            onContinue={handleCorrectAnswerContinue}
            currentPlayer={players[currentPlayerIndex]}
            question={activeQuestion}
            gameMode={gameMode}
            wagerLost={wagerState.lastWagerLost}
            onReportModalOpen={handleReportModalOpen}
            onReportModalClose={handleReportModalClose}
          />

          <FinalWagerModal
            visible={wagerState.modalVisible}
            playerName={players[wagerState.pendingPlayerIndex ?? currentPlayerIndex]}
            currentScore={Number(scores[wagerState.pendingPlayerIndex ?? currentPlayerIndex]) || 0}
            onConfirmWager={handleConfirmFinalWager}
          />

          {shouldShowDares() && (
            <DarePopup
              visible={uiState.isDareVisible}
              onClose={async (dareCompleted) => {
                let updatedScores;
                if (dareCompleted) {
                  await trackAchievementSafely('trackDareCompleted');
                  const darePoints =
                    dareState.calculatedDarePoints?.finalDarePoints ??
                    Math.floor(activeTimerConfig.baseScore * 0.75);

                  updatedScores = [...scoresRef.current];
                  updatedScores[currentPlayerIndex] =
                    (Number(updatedScores[currentPlayerIndex]) || 0) + darePoints;
                  setScores(updatedScores);
                  updateDareStreak(currentPlayerIndex, true);

                  if (Platform.OS === 'android') {
                    ToastAndroid.showWithGravity(
                      `Dare completed! +${darePoints} points`,
                      ToastAndroid.SHORT,
                      ToastAndroid.CENTER
                    );
                  }
                } else {
                  updateDareStreak(currentPlayerIndex, false);
                  setCurrentGameWrongAnswers((prev) => prev + 1);
                }

                if (activeQuestion) {
                  await StatsTracker.updatePackStats(selectedPack, activeQuestion['Question ID']);
                }

                const nextGlobalIndex = globalQuestionIndexRef.current + 1;
                const nextRound =
                  players.length === 1
                    ? nextGlobalIndex
                    : Math.ceil(nextGlobalIndex / Math.max(players.length, 1));
                const isLastQuestion = nextRound > numberOfQuestions;

                setUiState((prev) => ({
                  ...prev,
                  isDareVisible: false,
                  answerSubmitted: false,
                  showQuestion: false,
                }));
                setPerformingDare(false);
                setDareState({
                  calculatedDarePoints: null,
                  dareStreakInfo: null,
                  showDynamicPoints: false,
                });

                if (isLastQuestion) {
                  const finalScores = updatedScores || scoresRef.current;
                  await navigateToResults(finalScores);
                } else {
                  prepareNextQuestion();
                }
              }}
              currentPlayer={players[currentPlayerIndex]}
              timerConfig={activeTimerConfig}
              isAndroid={Platform.OS === 'android'}
              calculatedDarePoints={dareState.calculatedDarePoints?.finalDarePoints}
              streakInfo={dareState.dareStreakInfo}
              showDynamicPoints={dareState.showDynamicPoints}
              darePointsBreakdown={dareState.calculatedDarePoints}
            />
          )}

          <ScoringInfoModal
            visible={uiState.showScoringInfo}
            onClose={() =>
              setUiState((prev) => ({
                ...prev,
                isTimerPaused: false,
                showScoringInfo: false,
              }))
            }
            packStats={gameState.packStats}
            timerConfig={activeTimerConfig}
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
  container: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: ARCADE.bgDeep,
  },
  stageScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(18, 8, 46, 0.78)',
  },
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
  deckBadgeText: {
    color: ARCADE.cyan,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.3,
    flex: 1,
  },
  headerRightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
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
  modeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  modeTagText: {
    color: ARCADE.mint,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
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
  endGameText: {
    color: ARCADE.textPrimary,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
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
  questionNumberText: {
    fontSize: 13,
    fontWeight: '900',
    color: ARCADE.cyan,
    textAlign: 'center',
    letterSpacing: 0.4,
  },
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
  timerWrapperUrgent: {
    backgroundColor: 'rgba(255, 46, 147, 0.28)',
    borderColor: ARCADE.magenta,
  },
  timerText: {
    fontSize: 13,
    fontWeight: '900',
    color: ARCADE.gold,
    textAlign: 'center',
  },
  timerTextUrgent: {
    color: ARCADE.textPrimary,
  },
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
  currentPlayerTextAndroid: {
    elevation: 3,
    fontWeight: '700',
    lineHeight: 34,
  },
  contentContainer: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 10,
    zIndex: 3,
  },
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
    ...Platform.select({
      ios: {
        shadowColor: ARCADE.gold,
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.35,
        shadowRadius: 12,
      },
      android: {
        elevation: 8,
      },
    }),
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
  waitingBadgeText: {
    color: ARCADE.mint,
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  waitingText: {
    fontSize: 21,
    color: ARCADE.textPrimary,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 4,
    letterSpacing: 0.3,
  },
  waitingTextAndroid: {
    elevation: 3,
    fontWeight: '700',
    lineHeight: 30,
  },
  waitingSubtext: {
    fontSize: 13,
    color: ARCADE.textMuted,
    fontWeight: '700',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(18, 8, 46, 0.85)',
    width: '100%',
    paddingHorizontal: 24,
  },
  loadingCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: ARCADE.cyan,
    padding: 22,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 17,
    color: ARCADE.textPrimary,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  loadingSubtext: {
    fontSize: 12.5,
    color: ARCADE.textMuted,
    fontWeight: '700',
  },
  lightBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: ARCADE.bgCard,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.35)',
  },
  lightBarCompact: {
    paddingVertical: 5,
    paddingHorizontal: 9,
  },
  light: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    opacity: 0.95,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.85,
    shadowRadius: 4,
    elevation: 2,
  },
  lightCompact: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  winnerButton: {
    backgroundColor: ARCADE.bgElevated,
    paddingVertical: 20,
    paddingHorizontal: 36,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: ARCADE.gold,
    marginTop: 48,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: ARCADE.gold,
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.55,
        shadowRadius: 12,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  winnerButtonText: {
    color: ARCADE.gold,
    fontSize: 24,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.6,
  },
  alertOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 4, 28, 0.86)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  alertContainer: {
    width: '86%',
    maxWidth: 360,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 20,
    padding: 22,
    paddingTop: 18,
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: ARCADE.gold,
    ...Platform.select({
      ios: {
        shadowColor: ARCADE.gold,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.35,
        shadowRadius: 14,
      },
      android: {
        elevation: 10,
      },
    }),
  },
  alertAccentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
  },
  alertTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: ARCADE.gold,
    marginBottom: 12,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  alertMessage: {
    fontSize: 16,
    color: ARCADE.textMuted,
    marginBottom: 20,
    textAlign: 'center',
    lineHeight: 23,
    fontWeight: '600',
  },
  alertButtonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    gap: 10,
  },
  alertCancelButton: {
    paddingVertical: 13,
    paddingHorizontal: 14,
    backgroundColor: ARCADE.bgCard,
    borderRadius: 14,
    flex: 1,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.45)',
    justifyContent: 'center',
  },
  alertConfirmButton: {
    paddingVertical: 13,
    paddingHorizontal: 14,
    backgroundColor: ARCADE.magenta,
    borderRadius: 14,
    flex: 1,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    justifyContent: 'center',
  },
  alertCancelText: {
    color: ARCADE.cyan,
    fontSize: 15,
    fontWeight: '800',
  },
  alertConfirmText: {
    color: ARCADE.textPrimary,
    fontSize: 15,
    fontWeight: '900',
  },
});

QuestionScreen.displayName = 'QuestionScreen';
export default QuestionScreen;

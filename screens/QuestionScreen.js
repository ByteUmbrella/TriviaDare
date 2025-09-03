import React, { useState, useEffect, useCallback, memo, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ImageBackground,
  ActivityIndicator,
  SafeAreaView,
  Platform,
  BackHandler,
  ToastAndroid,

} from 'react-native';

import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGame } from '../Context/GameContext';
import { useSettings } from '../Context/Settings';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import QuestionContainer from './QuestionContainer';
import ScoreBanner from './ScoreBanner';
import ScoringInfoModal from '../Context/ScoringInfoModal';
import DarePopup from './DarePopup.js';
import CorrectAnswerPopUp from './CorrectAnswerPopUp.js';
import { 
  loadPackQuestions, 
  markQuestionAsUsed, 
  resetPackProgress,
  getPackStatistics,
  checkPackAvailability,
   
} from '../Context/triviaPacks';

import { achievementTracker } from '../Context/AchievementTracker';
import { loadAchievements } from '../Context/AchievementModal';

import { useWeeklyChallenge } from '../hooks/useWeeklyChallenge';

const debounce = (func, delay) => {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func(...args), delay);
  };
};

const throttle = (func, limit) => {
  let inThrottle;
  return (...args) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
};

const createBatchedUpdater = (setState) => {
  const pendingUpdates = {};
  let timeoutId;
  
  return (updates) => {
    Object.assign(pendingUpdates, updates);
    
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
    
    timeoutId = setTimeout(() => {
      setState(prev => {
        const newState = { ...prev, ...pendingUpdates };
        Object.keys(pendingUpdates).forEach(key => delete pendingUpdates[key]);
        return newState;
      });
    }, 0);
  };
};

const GameshowAlert = memo(({ visible, title, message, onCancel, onConfirm, cancelText = "Cancel", confirmText = "OK", showCancel = true }) => {
  return (
    <Modal
      transparent={true}
      visible={visible}
      animationType="fade"
    >
      <View style={styles.alertOverlay}>
        <View style={styles.alertContainer}>
          <Text style={styles.alertTitle}>{title}</Text>
          <Text style={styles.alertMessage}>{message}</Text>
          
          <View style={[
            styles.alertButtonContainer,
            !showCancel && { justifyContent: 'center' }
          ]}>
            {showCancel && (
              <TouchableOpacity
                style={styles.alertCancelButton}
                onPress={onCancel}
                activeOpacity={0.7}
              >
                <Text style={styles.alertCancelText}>{cancelText}</Text>
              </TouchableOpacity>
            )}
            
            <TouchableOpacity
              style={[
                styles.alertConfirmButton,
                !showCancel && { width: '80%' }
              ]}
              onPress={onConfirm}
              activeOpacity={0.7}
            >
              <Text style={styles.alertConfirmText}>{confirmText}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
});

const DEBUG = __DEV__;
const log = (...args) => {
  if (DEBUG) {
    if (Platform.OS === 'android') {
    } else {
    }
  }
};

const trackAchievementSafely = async (methodName, ...args) => {
  try {
    await achievementTracker[methodName](...args);
  } catch (error) {
  }
};

const StatsTracker = {
  async updatePackStats(packId, questionId, correct) {
    try {
      await markQuestionAsUsed(packId, questionId);
      const stats = await getPackStatistics(packId);
      return stats;
    } catch (error) {
      if (Platform.OS === 'android') {
        ToastAndroid.show('Error updating stats', ToastAndroid.SHORT);
      }
      return null;
    }
  }
};

const validateQuestion = (question) => {
  if (!question) return false;
  
  const requiredFields = [
    'Question ID',
    'Question Text',
    'Option A',
    'Option B',
    'Option C',
    'Option D',
    'Correct Answer'
  ];

  return requiredFields.every(field => question[field]);
};

const MAX_PLAYERS = 8;
const MAX_RETRIES = 3;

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
        await soundObject.setVolumeAsync(volume * volumeMultiplier);
      } else {
        await soundObject.setVolumeAsync(volume * volumeMultiplier);
      }
      
      await soundObject.playAsync();
    } catch (error) {
    }
  };
};

const QuestionScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  
  const insets = useSafeAreaInsets();
  
  const {
    numberOfQuestions,
    selectedPack: routeSelectedPack,
    gameMode,
    players: routePlayers,
    packName,
    timeLimit: routeTimeLimit
  } = route.params || {};

  const { getEffectiveVolume, isAudioEnabled, audioVolume, isGloballyMuted } = useSettings();
  const screenId = 'questionScreen';

  const { trackAction } = useWeeklyChallenge();

  const {
    players,
    setPlayers,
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
    resetGame,
    resetTimerAndScore,
    TIMER_CONFIGS,
    questions = [],
    setQuestions,
    currentQuestion,
    setCurrentQuestion,
    calculateDarePoints,
    updateDareStreak,
    resetDareStreak,
    getDareStreakInfo,
    finalDarePoints
  } = useGame();

  const [gameState, setGameState] = useState({
    timeLeft: routeTimeLimit || contextTimeLimit || 30,
    intervalId: null,
    globalQuestionIndex: 1,
    currentQuestion: null,
    isLoadingQuestions: false,
    isReadyForNextQuestion: true,
    isLowTimeWarningPlaying: false,
    packStats: null,
    currentRound: 1,
    isNavigatingToResults: false
  });

  const [uiState, setUiState] = useState({
    showWinnerButton: false,
    isGameStarted: false,
    isDareVisible: false,
    isPrompting: false,
    showScores: true,
    showQuestion: false,
    answerSubmitted: false,
    showScoringInfo: false,
    isCorrectAnswerVisible: false,
    isTimerPaused: false,
    isReportModalOpen: false
  });

  const [questionState, setQuestionState] = useState({
    selectedOption: null,
    questions: [],
    loadingError: null,
    retryCount: 0
  });

  const [achievementState, setAchievementState] = useState({
    questionStartTime: null,
    currentGameWrongAnswers: 0,
    gameStartTracked: false
  });

  const [dareState, setDareState] = useState({
    calculatedDarePoints: null,
    dareStreakInfo: null,
    showDynamicPoints: false
  });

  const [alertState, setAlertState] = useState({
    visible: false,
    title: '',
    message: '',
    onConfirm: () => {},
    onCancel: () => {},
    confirmText: 'OK',
    cancelText: 'Cancel',
    showCancel: true
  });

  const batchedGameStateUpdate = useMemo(() => createBatchedUpdater(setGameState), []);
  const batchedUiStateUpdate = useMemo(() => createBatchedUpdater(setUiState), []);
  const batchedQuestionStateUpdate = useMemo(() => createBatchedUpdater(setQuestionState), []);
  const batchedAchievementStateUpdate = useMemo(() => createBatchedUpdater(setAchievementState), []);
  const batchedDareStateUpdate = useMemo(() => createBatchedUpdater(setDareState), []);

  const timerRef = useRef(null);
  const isTimerPausedRef = useRef(false);
  const soundsRef = useRef({});
  const playersRef = useRef(players);
  const questionsRef = useRef(questions);

  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);

  useEffect(() => {
    isTimerPausedRef.current = uiState.isTimerPaused;
  }, [uiState.isTimerPaused]);

  const selectedPack = routeSelectedPack;

  const getActiveTimeLimit = useCallback(() => {
    const activeLimit = routeTimeLimit || contextTimeLimit || 30;
    return activeLimit;
  }, [routeTimeLimit, contextTimeLimit]);

  useEffect(() => {
    const activeTimeLimit = getActiveTimeLimit();
    batchedGameStateUpdate({ timeLeft: activeTimeLimit });
  }, [getActiveTimeLimit, batchedGameStateUpdate]);

  const shouldShowDares = useCallback(() => {
    return gameMode !== 'TriviaONLY';
  }, [gameMode]);

  const soundPlayers = useMemo(() => {
    if (!soundsRef.current.loaded) return {};
    
    return {
      playWrongAnswer: createSoundPlayer(soundsRef.current.tickSound, getEffectiveVolume, screenId),
      playCorrectAnswer: createSoundPlayer(soundsRef.current.correctSound, getEffectiveVolume, screenId),
      playLowTimeWarning: createSoundPlayer(soundsRef.current.lowTimeSound, getEffectiveVolume, screenId),
      playBackgroundMusic: async () => {
        if (!soundsRef.current.backgroundMusic || !getEffectiveVolume) return;
        
        const volume = getEffectiveVolume(screenId);
        if (volume === 0) return;
        
        try {
          await soundsRef.current.backgroundMusic.stopAsync().catch(() => {});
          await soundsRef.current.backgroundMusic.setPositionAsync(0);
          await soundsRef.current.backgroundMusic.setVolumeAsync(volume * 0.5);
          await soundsRef.current.backgroundMusic.playAsync();
        } catch (error) {
        }
      },
      stopBackgroundMusic: async () => {
        if (soundsRef.current.backgroundMusic) {
          try {
            const status = await soundsRef.current.backgroundMusic.getStatusAsync().catch(() => ({ isLoaded: false }));
            if (status.isLoaded && status.isPlaying) {
              await soundsRef.current.backgroundMusic.stopAsync().catch((error) => {
                if (error.message && !error.message.includes('Seeking interrupted')) {
                }
              });
            }
          } catch (error) {
            if (error.message && !error.message.includes('Seeking interrupted')) {
            }
          }
        }
      }
    };
  }, [getEffectiveVolume]);

  useEffect(() => {
    const trackGameStart = async () => {
      if (players && players.length > 0 && !achievementState.gameStartTracked && !gameState.isLoadingQuestions) {
        try {
          const playersToTrack = routePlayers || players;
          const packForTracking = packName || selectedPack || 'Unknown Pack';
          const modeForTracking = gameMode || 'TriviaDare';

          await trackAchievementSafely(
            'trackGameStart', 
            playersToTrack.map(player => typeof player === 'string' ? player : player.name || player),
            modeForTracking,
            packForTracking
          );

          try {
            await trackAction('GAME_START', {
              players: playersToTrack.map(player => typeof player === 'string' ? player : player.name || player),
              gameMode: modeForTracking,
              packName: packForTracking
            });
          } catch (weeklyError) {
          }

          batchedAchievementStateUpdate({ gameStartTracked: true });
          
        } catch (error) {
        }
      }
    };
    
    trackGameStart();
  }, [players, routePlayers, gameState.isLoadingQuestions, gameMode, packName, selectedPack, achievementState.gameStartTracked, batchedAchievementStateUpdate, trackAction]);

  useFocusEffect(
    React.useCallback(() => {
      const onBackPress = () => {
        if (Platform.OS === 'android') {
          showCustomAlert({
            title: "Quit Game",
            message: "Are you sure you want to quit this game?",
            confirmText: "Quit",
            cancelText: "Stay",
            onConfirm: () => {
              resetGame();
              navigation.goBack();
            }
          });
          return true;
        }
        return false;
      };

      BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => BackHandler.removeEventListener('hardwareBackPress', onBackPress);
    }, [])
  );

  useEffect(() => {
    const shouldPause = uiState.showScoringInfo || uiState.isReportModalOpen;
    batchedUiStateUpdate({ isTimerPaused: shouldPause });
  }, [uiState.showScoringInfo, uiState.isReportModalOpen, batchedUiStateUpdate]);

  useEffect(() => {
    if (!uiState.showQuestion && soundPlayers.stopBackgroundMusic) {
      soundPlayers.stopBackgroundMusic();
    }
    return () => {
      if (soundPlayers.stopBackgroundMusic) {
        soundPlayers.stopBackgroundMusic();
      }
    };
  }, [uiState.showQuestion, soundPlayers]);

  const loadSounds = useCallback(async () => {
    if (soundsRef.current.loaded) return;
    
    try {
      if (!isAudioEnabled || !isAudioEnabled(screenId)) {
        return;
      }

      const effectiveVolume = getEffectiveVolume ? getEffectiveVolume(screenId) : 0.6;
      if (effectiveVolume === 0) {
        return;
      }

      if (Platform.OS === 'android') {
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
        backgroundMusic: new Audio.Sound()
      };
      
      await Promise.all([
        sounds.lowTimeSound.loadAsync(require('../assets/Sounds/warningsound.mp3')),
        sounds.tickSound.loadAsync(require('../assets/Sounds/wronganswer.mp3')),
        sounds.correctSound.loadAsync(require('../assets/Sounds/correctanswer.mp3')),
        sounds.backgroundMusic.loadAsync(require('../assets/Sounds/questionbackground.mp3'))
      ]);
      
      await sounds.backgroundMusic.setIsLoopingAsync(true);
      await sounds.backgroundMusic.setVolumeAsync(effectiveVolume * 0.5);
      
      if (Platform.OS === 'android') {
        await Promise.all([
          sounds.lowTimeSound.setRateAsync(1.0, false),
          sounds.tickSound.setRateAsync(1.0, false),
          sounds.correctSound.setRateAsync(1.0, false),
          sounds.backgroundMusic.setRateAsync(1.0, false)
        ]);
      }
      
      await Promise.all([
        sounds.lowTimeSound.setVolumeAsync(effectiveVolume),
        sounds.tickSound.setVolumeAsync(effectiveVolume),
        sounds.correctSound.setVolumeAsync(effectiveVolume)
      ]);
      
      soundsRef.current = { ...sounds, loaded: true };
    } catch (error) {
      if (Platform.OS === 'android') {
        ToastAndroid.show('Error loading sounds', ToastAndroid.SHORT);
      }
    }
  }, [isAudioEnabled, getEffectiveVolume]);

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
            if (status.isLoaded && !status.isPlaying && uiState.showQuestion) {
              await soundsRef.current.backgroundMusic.playAsync();
            }
          }
        }

        await Promise.all([
          soundsRef.current.lowTimeSound?.setVolumeAsync(volume),
          soundsRef.current.tickSound?.setVolumeAsync(volume),
          soundsRef.current.correctSound?.setVolumeAsync(volume)
        ]);
      } catch (error) {
      }
    };
    
    handleAudioChange();
  }, [isGloballyMuted, audioVolume, getEffectiveVolume, uiState.showQuestion]);

  useEffect(() => {
    const initializeGame = async () => {
      try {
        setCurrentPlayerIndex(0);
        setCurrentQuestionIndex(0);
        batchedGameStateUpdate({ 
          globalQuestionIndex: 1,
          currentRound: 1,
          isLoadingQuestions: true
        });
        
        batchedUiStateUpdate({
          isGameStarted: false,
          showQuestion: false,
          answerSubmitted: false,
          isCorrectAnswerVisible: false,
        });
        
        resetTimerAndScore();
    
        if (selectedPack && numberOfQuestions) {
          if (Platform.OS === 'android') {
            setTimeout(async () => {
              await loadQuestions();
            }, 100);
          } else {
            await loadQuestions();
          }
        }
      } catch (error) {
        showCustomAlert({
          title: "Error",
          message: "There was a problem starting the game. Please try again.",
          confirmText: "OK",
          showCancel: false,
          onConfirm: () => navigation.goBack()
        });
      } finally {
        batchedGameStateUpdate({ isLoadingQuestions: false });
      }
    };
  
    initializeGame();
  
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!performingDare && 
        players.length > 0 && 
        questions.length > 0 && 
        gameState.isReadyForNextQuestion) {
      
      promptNextPlayer(currentPlayerIndex);
      batchedGameStateUpdate({ isReadyForNextQuestion: false });
    }
  }, [
    players.length, 
    currentPlayerIndex, 
    questions.length,
    performingDare, 
    gameState.isReadyForNextQuestion
  ]);

  const shuffleArray = useCallback((array) => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }, []);

  const loadQuestions = useCallback(async () => {
    batchedGameStateUpdate({ isLoadingQuestions: true });
    
    try {
      if (Platform.OS === 'android') {
        ToastAndroid.show('Loading questions...', ToastAndroid.SHORT);
      }
      
      const result = await loadPackQuestions(selectedPack);
      
      if (!result.success) {
        throw new Error(result.error || 'Failed to load pack questions');
      }
  
      const validQuestions = result.data.filter(validateQuestion);
      
      if (validQuestions.length < numberOfQuestions * players.length) {
        throw new Error('Not enough valid questions available');
      }
  
      const shuffledQuestions = shuffleArray(validQuestions);
      
      let neededQuestions;
      if (Platform.OS === 'android' && shuffledQuestions.length > 100) {
        const chunkSize = 50;
        const chunks = [];
        for (let i = 0; i < numberOfQuestions * players.length; i += chunkSize) {
          chunks.push(shuffledQuestions.slice(i, Math.min(i + chunkSize, numberOfQuestions * players.length)));
        }
        neededQuestions = [].concat(...chunks);
      } else {
        neededQuestions = shuffledQuestions.slice(0, numberOfQuestions * players.length);
      }
  
      setQuestions(neededQuestions);
      setCurrentQuestion(neededQuestions[0]);

      const activeTimeLimit = getActiveTimeLimit();
      batchedGameStateUpdate({
        isLoadingQuestions: false,
        timeLeft: activeTimeLimit,
        globalQuestionIndex: 1,
        currentRound: 1,
        isReadyForNextQuestion: true
      });
  
      const stats = await getPackStatistics(selectedPack);
      batchedGameStateUpdate({ packStats: stats });
  
    } catch (error) {
      showCustomAlert({
        title: "Error Loading Questions",
        message: "There was a problem loading the questions. Would you like to try again?",
        confirmText: "Try Again",
        cancelText: "Cancel",
        onConfirm: loadQuestions,
        onCancel: () => navigation.goBack()
      });
    } finally {
      batchedGameStateUpdate({ isLoadingQuestions: false });
    }
  }, [selectedPack, numberOfQuestions, players.length, getActiveTimeLimit, batchedGameStateUpdate]);

  const promptNextPlayer = useCallback(async (index) => {
    if (!playersRef.current?.length || index >= playersRef.current.length || !questionsRef.current.length) {
      return;
    }

    try {
      const currentQuestion = questionsRef.current[currentQuestionIndex];
      
      if (!currentQuestion) {
        const stats = await getPackStatistics(selectedPack);
        const unusedQuestions = stats.unusedQuestions['easy'] || 0;

        if (unusedQuestions < numberOfQuestions) {
          showCustomAlert({
            title: "No More Questions",
            message: "Would you like to reset the pack and continue?",
            confirmText: "Reset and Continue",
            cancelText: "Cancel",
            onCancel: () => navigation.goBack(),
            onConfirm: async () => {
              await resetPackProgress(selectedPack);
              await loadQuestions();
            }
          });
          return;
        }
      }

      setCurrentQuestion(currentQuestion);
      
      const activeTimeLimit = getActiveTimeLimit();
      batchedGameStateUpdate({ timeLeft: activeTimeLimit });
      
      if (currentQuestion) {
        await StatsTracker.updatePackStats(
          selectedPack,
          currentQuestion['Question ID'],
          false
        );
      }
  
      batchedQuestionStateUpdate({ selectedOption: null });
      
      const timerConfig = TIMER_CONFIGS[activeTimeLimit] || TIMER_CONFIGS[30];
      setCurrentScore(timerConfig.baseScore);
      
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
  
      showCustomAlert({
        title: "Ready to Play?",
        message: `${playersRef.current[index]}, are you ready to start your turn?`,
        confirmText: "Start",
        showCancel: false,
        onConfirm: async () => {
          setTimeout(async () => {
            batchedAchievementStateUpdate({ questionStartTime: Date.now() });
            
            startTimer(index);
            
            batchedUiStateUpdate({
              isGameStarted: true,
              showQuestion: true
            });
            
            setTimeout(() => {
              if (soundPlayers.playBackgroundMusic) {
                soundPlayers.playBackgroundMusic();
              }
            }, 100);
          }, 0);
        }
      });
      
    } catch (error) {
      showCustomAlert({
        title: "Error",
        message: "There was a problem loading the next question.",
        confirmText: "OK",
        showCancel: false,
        onConfirm: () => navigation.goBack()
      });
    }
  }, [currentQuestionIndex, selectedPack, getActiveTimeLimit, TIMER_CONFIGS, gameState.globalQuestionIndex, batchedGameStateUpdate, batchedQuestionStateUpdate, batchedUiStateUpdate, batchedAchievementStateUpdate, soundPlayers]);

  const handleOptionSelect = useMemo(
    () => debounce((option) => {
      batchedQuestionStateUpdate({ selectedOption: option });
      
      if (Platform.OS === 'android') {
        try {
          const Vibration = require('react-native').Vibration;
          Vibration.vibrate(50);
        } catch (e) {
        }
      }
    }, 100),
    [batchedQuestionStateUpdate]
  );

  const calculateQuestionNumber = useCallback((globalIndex, playersCount) => {
    return Math.floor(globalIndex / playersCount) + 1;
  }, []);

  const isGameComplete = useCallback((currentGlobalIndex, questionsPerPlayer, playerCount) => {
    const currentQuestionNumber = calculateQuestionNumber(currentGlobalIndex, playerCount);
    const isComplete = currentQuestionNumber > questionsPerPlayer;
    
    return isComplete;
  }, [calculateQuestionNumber]);

  const handleIncorrectAnswer = useCallback(async () => {
    setTimeout(async () => {
      await trackAchievementSafely('trackIncorrectAnswer');
      
      try {
        await trackAction('INCORRECT_ANSWER');
      } catch (weeklyError) {
      }
      
      batchedAchievementStateUpdate({
        currentGameWrongAnswers: achievementState.currentGameWrongAnswers + 1
      });
      
      if (Platform.OS === 'android') {
        try {
          const Vibration = require('react-native').Vibration;
          Vibration.vibrate(300);
        } catch (e) {
        }
      }
      
      if (soundPlayers.playWrongAnswer) {
        await soundPlayers.playWrongAnswer(0.85);
      }

      setTimeout(() => {
        batchedUiStateUpdate({ 
          isCorrectAnswerVisible: true,
          answerSubmitted: false,
          showQuestion: false
        });
        if (soundPlayers.stopBackgroundMusic) {
          soundPlayers.stopBackgroundMusic();
        }
      }, 1000);
    }, 0);
  }, [achievementState.currentGameWrongAnswers, batchedAchievementStateUpdate, batchedUiStateUpdate, soundPlayers, trackAction]);

const handleCorrectAnswerContinue = useCallback(() => {
  batchedUiStateUpdate({ isCorrectAnswerVisible: false });
  
  if (shouldShowDares()) {
    const darePointsCalculation = calculateDarePoints(
      currentPlayerIndex,
      scores,
      numberOfQuestions
    );
    const streakInfo = getDareStreakInfo(currentPlayerIndex);
    
    if (!darePointsCalculation) {
      const activeTimeLimit = getActiveTimeLimit();
      const timerConfig = TIMER_CONFIGS[activeTimeLimit] || TIMER_CONFIGS[30];
      const fallbackDarePoints = Math.floor(timerConfig.baseScore * 0.75);
      
      const fallbackCalculation = {
        finalDarePoints: fallbackDarePoints,
        baseDarePoints: timerConfig.baseScore,
        streakBonus: 0,
        difficultyMultiplier: 0.75
      };
      
      batchedDareStateUpdate({
        calculatedDarePoints: fallbackCalculation,
        dareStreakInfo: streakInfo,
        showDynamicPoints: true
      });
      
      setTimeout(() => {
        setPerformingDare(true);
        batchedUiStateUpdate({ isDareVisible: true });
      }, 500);
    } else {
      batchedDareStateUpdate({
        calculatedDarePoints: darePointsCalculation,
        dareStreakInfo: streakInfo,
        showDynamicPoints: true
      });
      
      setTimeout(() => {
        setPerformingDare(true);
        batchedUiStateUpdate({ isDareVisible: true });
      }, 500);
    }
  } else {
    setTimeout(() => {
      const nextGlobalIndex = gameState.globalQuestionIndex + 1;
      const nextRound = players.length === 1 
        ? nextGlobalIndex 
        : Math.ceil(nextGlobalIndex / players.length);
      const isLastQuestion = nextRound > numberOfQuestions;
      
      if (isLastQuestion) {
        navigateToResults(scores);
      } else {
        prepareNextQuestion();
      }
    }, 500);
  }
}, [
  shouldShowDares,
  calculateDarePoints,
  currentPlayerIndex,
  scores,
  numberOfQuestions,
  getDareStreakInfo,
  batchedDareStateUpdate,
  batchedUiStateUpdate,
  getActiveTimeLimit,
  TIMER_CONFIGS,
  gameState.globalQuestionIndex,
  players.length,
  navigateToResults,
  prepareNextQuestion
]);

  const handleAnswerConfirmation = useCallback(async () => {
    const currentQuestion = questionsRef.current[currentQuestionIndex];
    if (!currentQuestion) return;

    if (!questionState.selectedOption) {
      return;
    }

    try {
      const correctAnswerKey = currentQuestion['Correct Answer'];
      const correctAnswer = currentQuestion[correctAnswerKey];

      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      
      if (soundPlayers.stopBackgroundMusic) {
        soundPlayers.stopBackgroundMusic();
      }

      batchedUiStateUpdate({ answerSubmitted: true });

      const isCorrect = questionState.selectedOption === correctAnswer;

      await StatsTracker.updatePackStats(
        selectedPack,
        currentQuestion['Question ID'],
        isCorrect
      );

      if (isCorrect) {
        const answerEndTime = Date.now();
        const questionStartTime = achievementState.questionStartTime || answerEndTime;
        const answerTimeMs = answerEndTime - questionStartTime;
        
        await trackAchievementSafely('trackCorrectAnswer', answerTimeMs);

        try {
          await trackAction('CORRECT_ANSWER', { answerTime: answerTimeMs });
        } catch (weeklyError) {
        }

        if (Platform.OS === 'android') {
          try {
            const Vibration = require('react-native').Vibration;
            Vibration.vibrate([0, 100, 100, 100]);
          } catch (e) {
          }
        }
        
        if (soundPlayers.playCorrectAnswer) {
          await soundPlayers.playCorrectAnswer(0.9);
        }

        const activeTimeLimit = getActiveTimeLimit();
        const timerConfig = TIMER_CONFIGS[activeTimeLimit] || TIMER_CONFIGS[30];
        const basePoints = timerConfig.baseScore;
        const timeBonus = Math.floor(gameState.timeLeft * 2);
        const totalPoints = basePoints + timeBonus;

        let updatedScores;

        await new Promise(resolve => {
          setScores(prevScores => {
            const newScores = [...prevScores];
            newScores[currentPlayerIndex] = (Number(newScores[currentPlayerIndex]) || 0) + totalPoints;
            updatedScores = [...newScores];
            resolve();
            return newScores;
          });
        });

        await new Promise(resolve => setTimeout(resolve, 500));

        const nextGlobalIndex = gameState.globalQuestionIndex + 1;
        const nextRound = players.length === 1 
          ? nextGlobalIndex 
          : Math.ceil(nextGlobalIndex / players.length);
        const isLastQuestion = nextRound > numberOfQuestions;

        setTimeout(() => {
          if (Platform.OS === 'android') {
            ToastAndroid.showWithGravity(
              "Correct!",
              ToastAndroid.SHORT,
              ToastAndroid.CENTER
            );
          }
          
          showCustomAlert({
            title: "Correct!",
            message: `Base Score: ${basePoints}\nTime Bonus: ${timeBonus}\nTotal Points: ${totalPoints}`,
            confirmText: "OK",
            showCancel: false,
            onConfirm: async () => {
              setTimeout(() => {
                batchedUiStateUpdate({
                  answerSubmitted: false,
                  showQuestion: false
                });

                if (isLastQuestion) {
                  navigateToResults(updatedScores);
                } else {
                  prepareNextQuestion();
                }
              }, 0);
            }
          });
        }, 1000);
      } else {
        await handleIncorrectAnswer();
      }

      batchedQuestionStateUpdate({ selectedOption: null });
    } catch (error) {
      if (soundPlayers.stopBackgroundMusic) {
        soundPlayers.stopBackgroundMusic();
      }
      showCustomAlert({
        title: "Error",
        message: "There was a problem processing your answer. Please try again.",
        confirmText: "OK",
        showCancel: false
      });
    }
  }, [currentQuestionIndex, questionState.selectedOption, gameState.timeLeft, gameState.globalQuestionIndex, players.length, numberOfQuestions, scores, currentPlayerIndex, selectedPack, achievementState.questionStartTime, getActiveTimeLimit, TIMER_CONFIGS, batchedUiStateUpdate, batchedQuestionStateUpdate, handleIncorrectAnswer, soundPlayers, trackAction]);

  const startTimer = useCallback((playerIndex) => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    
    batchedGameStateUpdate({ isLowTimeWarningPlaying: false });

    const activeTimeLimit = getActiveTimeLimit();

    timerRef.current = setInterval(() => {
      if (!isTimerPausedRef.current) {
        setGameState(prev => {
          const newTime = prev.timeLeft - 1;
          
          if (newTime > 0) {
            if (Platform.OS === 'android' && newTime <= 5 && !prev.isLowTimeWarningPlaying) {
              try {
                const Vibration = require('react-native').Vibration;
                Vibration.vibrate(50);
              } catch (e) {
              }
            }
            
            if (newTime <= 5 && !prev.isLowTimeWarningPlaying && soundPlayers.playLowTimeWarning) {
              soundPlayers.playLowTimeWarning();
              return {
                ...prev,
                timeLeft: newTime,
                isLowTimeWarningPlaying: true
              };
            }
            
            const timerConfig = TIMER_CONFIGS[activeTimeLimit] || TIMER_CONFIGS[30];
            const baseScore = timerConfig.baseScore;
            const timeBonus = Math.floor(newTime * 2);
            setCurrentScore(baseScore + timeBonus);
            
            return {
              ...prev,
              timeLeft: newTime
            };
          }
          
          clearInterval(timerRef.current);
          if (soundPlayers.playWrongAnswer) {
            soundPlayers.playWrongAnswer();
          }
          handleTimesUp(playerIndex);
          
          return {
            ...prev,
            timeLeft: 0
          };
        });
      }
    }, 1000);

    batchedGameStateUpdate({
      intervalId: timerRef.current,
      timeLeft: activeTimeLimit
    });
  }, [getActiveTimeLimit, batchedGameStateUpdate, soundPlayers, TIMER_CONFIGS]);

  const handleTimesUp = useCallback(async (playerIndex) => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    setTimeout(async () => {
      if (soundPlayers.stopBackgroundMusic) {
        soundPlayers.stopBackgroundMusic();
      }
      
      await trackAchievementSafely('trackIncorrectAnswer');
      
      try {
        await trackAction('INCORRECT_ANSWER');
      } catch (weeklyError) {
      }
      
      batchedAchievementStateUpdate({
        currentGameWrongAnswers: achievementState.currentGameWrongAnswers + 1
      });
      
      if (Platform.OS === 'android') {
        try {
          const Vibration = require('react-native').Vibration;
          Vibration.vibrate([0, 100, 100, 100, 100, 100]);
          ToastAndroid.showWithGravity(
            "Time's up!",
            ToastAndroid.SHORT,
            ToastAndroid.CENTER
          );
        } catch (e) {
        }
      }
      
      if (soundPlayers.playWrongAnswer) {
        await soundPlayers.playWrongAnswer();
      }

      batchedUiStateUpdate({
        isGameStarted: false,
        showQuestion: false,
        isCorrectAnswerVisible: true
      });

      if (gameState.currentQuestion) {
        await StatsTracker.updatePackStats(
          selectedPack,
          gameState.currentQuestion['Question ID'],
          false
        );
      }
    }, 0);
  }, [soundPlayers, achievementState.currentGameWrongAnswers, batchedAchievementStateUpdate, batchedUiStateUpdate, gameState.currentQuestion, selectedPack, players, trackAction]);

  const prepareNextQuestion = useCallback(() => {
    setTimeout(() => {
      const nextPlayerIndex = players.length > 1 ? (currentPlayerIndex + 1) % players.length : 0;
      const nextGlobalIndex = gameState.globalQuestionIndex + 1;
      const nextRound = Math.ceil(nextGlobalIndex / players.length);
      const nextQuestionIndex = nextGlobalIndex - 1;
      const activeTimeLimit = getActiveTimeLimit();

      Promise.all([
        new Promise(resolve => {
          batchedGameStateUpdate({
            globalQuestionIndex: nextGlobalIndex,
            currentRound: nextRound,
            isReadyForNextQuestion: true,
            timeLeft: activeTimeLimit,
            currentQuestion: questions[nextQuestionIndex]
          });
          resolve();
        }),
        
        new Promise(resolve => {
          setCurrentPlayerIndex(nextPlayerIndex);
          setCurrentQuestionIndex(nextQuestionIndex);
          resolve();
        }),

        new Promise(resolve => {
          batchedQuestionStateUpdate({ selectedOption: null });
          batchedUiStateUpdate({
            showQuestion: false,
            answerSubmitted: false,
            isCorrectAnswerVisible: false,
          });
          resolve();
        })
      ]);
    }, 0);
  }, [players, questions, currentPlayerIndex, gameState.globalQuestionIndex, currentQuestionIndex, getActiveTimeLimit, batchedGameStateUpdate, batchedQuestionStateUpdate, batchedUiStateUpdate]);

  const navigateToResults = useCallback(async (finalScores = null) => {
    try {
      if (gameState.isNavigatingToResults) {
        return;
      }

      batchedGameStateUpdate({ isNavigatingToResults: true });

      try {
        await trackAchievementSafely(
          'trackGameComplete', 
          gameMode || 'TriviaDare'
        );

        if (achievementState.currentGameWrongAnswers === 0) {
        }

      } catch (achievementError) {
      }

      await new Promise(resolve => setTimeout(resolve, 1000));

      const scoresToUse = finalScores || scores;

      const finalStats = await getPackStatistics(selectedPack);
      const playerData = players.map((player, index) => {
        const score = scoresToUse[index];
        return {
          name: player,
          score: score
        };
      });
      
      navigation.navigate('WinnerTransition', {
        playerData,
        packStats: {
          ...finalStats,
          packName: selectedPack,
          name: selectedPack,
          selectedPack: selectedPack
        },
        packName: selectedPack,
        selectedPack: selectedPack,
        isMultiplayer: false
      });
    } catch (error) {
      navigation.navigate('WinnerTransition', {
        playerData: players.map((player, index) => ({
          name: player,
          score: (finalScores || scores)[index]
        })),
        packStats: {
          packName: selectedPack,
          name: selectedPack,
          selectedPack: selectedPack
        },
        packName: selectedPack,
        selectedPack: selectedPack,
        isMultiplayer: false
      });
    }
  }, [gameState.isNavigatingToResults, scores, selectedPack, players, gameMode, achievementState.currentGameWrongAnswers, batchedGameStateUpdate]);

  const toggleScores = useCallback(() => {
    batchedUiStateUpdate({ showScores: !uiState.showScores });
  }, [uiState.showScores, batchedUiStateUpdate]);

  const handleReportModalOpen = useCallback(() => {
    batchedUiStateUpdate({ isReportModalOpen: true });
  }, [batchedUiStateUpdate]);

  const handleReportModalClose = useCallback(() => {
    batchedUiStateUpdate({ isReportModalOpen: false });
  }, [batchedUiStateUpdate]);

  const showCustomAlert = useCallback((config) => {
    setTimeout(() => {
      setAlertState({
        visible: true,
        title: config.title || 'Alert',
        message: config.message || '',
        onConfirm: config.onConfirm || (() => {}),
        onCancel: config.onCancel || (() => {}),
        confirmText: config.confirmText || 'OK',
        cancelText: config.cancelText || 'Cancel',
        showCancel: config.showCancel !== false
      });
    }, 0);
  }, []);

  const QuestionCounter = memo(({ globalIndex, questionsPerPlayer, playersLength }) => {
    const playerQuestionNumber = Math.floor(globalIndex / playersLength) + 1;
    
    return (
      <View style={styles.questionCounterContainer}>
        <Text style={styles.questionCount}>
          {`Q: ${playerQuestionNumber} of ${questionsPerPlayer}`}
        </Text>
      </View>
    );
  });

  const LightBar = memo(() => (
    <View style={styles.lightBar}>
      {[...Array(20)].map((_, i) => (
        <View key={i} style={styles.light} />
      ))}
    </View>
  ));

  const QuestionNumber = memo(() => {
    return (
      <View style={styles.playerNameWithQuestionNumber}>
        <View style={styles.questionNumberWrapper}>
          <Text style={styles.questionNumberText}>
            Q: {gameState.currentRound}/{numberOfQuestions}
          </Text>
        </View>
        
        <Text style={[
          styles.currentPlayerText,
          Platform.OS === 'android' ? styles.currentPlayerTextAndroid : {}
        ]}>
          {players[currentPlayerIndex]}
        </Text>
        
        <View style={styles.timerWrapper}>
          <Text style={styles.timerText}>
            {gameState.timeLeft}s
          </Text>
        </View>
      </View>
    );
  });

  const trackVideoRecording = useCallback(async () => {
    await trackAchievementSafely('trackVideoRecorded');
  }, []);

  const backgroundSource = (() => {
    try {
      return require('../assets/questionscreen.jpg');
    } catch (error) {
      return null;
    }
  })();

  return (
    <ImageBackground 
      style={[
        styles.container, 
        !backgroundSource && { backgroundColor: '#1a1a2e' },
        { 
          paddingBottom: Platform.OS === 'android' ? Math.max(insets.bottom, 20) : 10
        }
      ]} 
      source={backgroundSource}
      resizeMode="cover"
      {...(Platform.OS === 'android' ? { 
        resizeMethod: 'resize'
      } : {})}
    >
      {gameState.isLoadingQuestions ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator 
            size="large" 
            color="#FFD700"
            {...(Platform.OS === 'android' ? { 
              animating: true,
              hidesWhenStopped: true
            } : {})}
          />
          <Text style={styles.loadingText}>Loading questions...</Text>
        </View>
      ) : (
        <>
          <ScoreBanner
            players={players}
            scores={scores}
            showScores={uiState.showScores}
            toggleScores={toggleScores}
            currentPlayer={currentPlayerIndex}
            timeLeft={gameState.timeLeft}
            maxTime={getActiveTimeLimit()}
            currentScore={currentScore}
            isPaused={uiState.isTimerPaused}
            timerConfig={TIMER_CONFIGS[getActiveTimeLimit()] || TIMER_CONFIGS[30]}
          />
   
          <QuestionNumber />
   
          <View style={[
            styles.contentContainer,
            Platform.OS === 'android' && { 
              paddingBottom: Math.max(insets.bottom, 20)
            }
          ]}>
            {!uiState.showWinnerButton ? (
              uiState.showQuestion && questions[currentQuestionIndex] ? (
                <QuestionContainer
                  key={`question-${currentQuestionIndex}`}
                  questionText={questions[currentQuestionIndex]["Question Text"]}
                  currentQuestion={{
                    ...questions[currentQuestionIndex],
                    id: questions[currentQuestionIndex]?.id || `question_${currentQuestionIndex + 1}`,
                    pack: selectedPack?.name || "Unknown Pack",
                    correctAnswer: questions[currentQuestionIndex]?.["Correct Answer"] || questions[currentQuestionIndex]?.correctAnswer
                  }}
                  selectedOption={questionState.selectedOption}
                  onSelectOption={handleOptionSelect}
                  onConfirm={handleAnswerConfirmation}
                  isAnswerSubmitted={uiState.answerSubmitted}
                  currentScore={currentScore}
                  showScoringInfo={uiState.showScoringInfo}
                  onInfoPress={() => {
                    batchedUiStateUpdate({
                      isTimerPaused: true,
                      showScoringInfo: true
                    });
                  }}
                  onTimerPause={(paused) => batchedUiStateUpdate({ isTimerPaused: paused })}
                  timerConfig={TIMER_CONFIGS[getActiveTimeLimit()] || TIMER_CONFIGS[30]}
                  isAndroid={Platform.OS === 'android'}
                  onReportModalOpen={handleReportModalOpen}
                  onReportModalClose={handleReportModalClose}
                />
              ) : (
                <View style={styles.waitingContainer}>
                  <LightBar />
                  <Text style={[
                    styles.waitingText,
                    Platform.OS === 'android' ? styles.waitingTextAndroid : {}
                  ]}>
                    Waiting for player to start...
                  </Text>
                  <LightBar />
                </View>
              )
            ) : (
              <TouchableOpacity 
                style={[
                  styles.winnerButton,
                  Platform.OS === 'android' && { marginBottom: Math.max(insets.bottom, 20) }
                ]} 
                onPress={navigateToResults}
                hitSlop={Platform.OS === 'android' ? { top: 10, bottom: 10, left: 10, right: 10 } : undefined}
              >
                <Text style={styles.winnerButtonText}>
                  And the Winner Is...
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <CorrectAnswerPopUp
            visible={uiState.isCorrectAnswerVisible}
            onContinue={handleCorrectAnswerContinue}
            currentPlayer={players[currentPlayerIndex]}
            question={questions[currentQuestionIndex]}
            gameMode={gameMode}
            onReportModalOpen={handleReportModalOpen}
            onReportModalClose={handleReportModalClose}
          />
   
          {shouldShowDares() && (
            <DarePopup
              visible={uiState.isDareVisible}
              onClose={async (dareCompleted) => {
                try {
                  let updatedScores;
                  if (dareCompleted) {
                    await trackAchievementSafely('trackDareCompleted');
                    
                    const darePointsCalculation = dareState.calculatedDarePoints;
                    const activeTimeLimit = getActiveTimeLimit();
                    const timerConfig = TIMER_CONFIGS[activeTimeLimit] || TIMER_CONFIGS[30];
                    const darePoints = darePointsCalculation ? darePointsCalculation.finalDarePoints : Math.floor(timerConfig.baseScore * 0.75);
                    
                    await new Promise(resolve => {
                      setScores(prevScores => {
                        const newScores = [...prevScores];
                        newScores[currentPlayerIndex] = (
                          Number(newScores[currentPlayerIndex]) || 0
                        ) + darePoints;
                        updatedScores = [...newScores];
                        resolve();
                        return newScores;
                      });
                    });
                    
                    updateDareStreak(currentPlayerIndex, true);
                    
                    await new Promise(resolve => setTimeout(resolve, 500));
                    
                    if (Platform.OS === 'android') {
                      ToastAndroid.showWithGravity(
                        `Dare completed! +${darePoints} points`,
                        ToastAndroid.SHORT,
                        ToastAndroid.CENTER
                      );
                    }
                  } else {
                    updateDareStreak(currentPlayerIndex, false);
                    
                    batchedAchievementStateUpdate({
                      currentGameWrongAnswers: achievementState.currentGameWrongAnswers + 1
                    });
                  }

                  if (questions[currentQuestionIndex]) {
                    await StatsTracker.updatePackStats(
                      selectedPack,
                      questions[currentQuestionIndex]['Question ID'],
                      dareCompleted
                    );
                  }

                  const nextGlobalIndex = gameState.globalQuestionIndex + 1;
                  const nextRound = players.length === 1 
                    ? nextGlobalIndex 
                    : Math.ceil(nextGlobalIndex / players.length);
                  const isLastQuestion = nextRound > numberOfQuestions;

                  batchedUiStateUpdate({
                    isDareVisible: false,
                    answerSubmitted: false,
                    showQuestion: false
                  });
                  setPerformingDare(false);
                  
                  batchedDareStateUpdate({
                    calculatedDarePoints: null,
                    dareStreakInfo: null,
                    showDynamicPoints: false
                  });

                  if (isLastQuestion) {
                    const finalPlayerData = players.map((player, index) => ({
                      name: player,
                      score: updatedScores ? updatedScores[index] : scores[index]
                    }));
                    
                    navigation.navigate('WinnerTransition', {
                      playerData: finalPlayerData,
                      packStats: {
                        ...gameState.packStats,
                        packName: selectedPack,
                        selectedPack: selectedPack,
                        name: selectedPack
                      },
                      packName: selectedPack,
                      selectedPack: selectedPack,
                      isMultiplayer: false
                    });
                  } else {
                    prepareNextQuestion();
                  }
                } catch (error) {
                }
              }}
              currentPlayer={players[currentPlayerIndex]}
              timerConfig={TIMER_CONFIGS[getActiveTimeLimit()] || TIMER_CONFIGS[30]}
              isAndroid={Platform.OS === 'android'}
              calculatedDarePoints={dareState.calculatedDarePoints?.finalDarePoints}
              streakInfo={dareState.dareStreakInfo}
              showDynamicPoints={dareState.showDynamicPoints}
              darePointsBreakdown={dareState.calculatedDarePoints}
            />
          )}
   
          <ScoringInfoModal
            visible={uiState.showScoringInfo}
            onClose={() => {
              batchedUiStateUpdate({
                isTimerPaused: false,
                showScoringInfo: false
              });
            }}
            packStats={gameState.packStats}
            timerConfig={TIMER_CONFIGS[getActiveTimeLimit()] || TIMER_CONFIGS[30]}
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
              setTimeout(() => {
                setAlertState(prev => ({ ...prev, visible: false }));
                alertState.onConfirm();
              }, 0);
            }}
            onCancel={() => {
              setTimeout(() => {
                setAlertState(prev => ({ ...prev, visible: false }));
                alertState.onCancel();
              }, 0);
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
    paddingTop: Platform.OS === 'android' ? 25 : 60,
  },
  playerNameWithQuestionNumber: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 10,
    marginTop: 10,
    marginBottom: 10,
  },
  questionNumberWrapper: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 12,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  questionNumberText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
  },
  timerWrapper: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 12,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  timerText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
  },
  currentPlayerText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
    flex: 1,
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  currentPlayerTextAndroid: {
    elevation: 3,
    fontWeight: '700',
    lineHeight: 40,
  },
  questionHeaderContainer: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: 3,
    marginBottom: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  contentContainer: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 10,
  },
  waitingContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 15,
    borderWidth: 2,
    borderColor: '#FFD700',
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    width: '90%',
    overflow: 'hidden',
    marginTop: 20,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.4,
        shadowRadius: 5,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  waitingText: {
    fontSize: 24,
    color: '#FFD700',
    fontWeight: 'bold',
    textAlign: 'center',
    marginVertical: 20,
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  waitingTextAndroid: {
    elevation: 3,
    fontWeight: '700',
    lineHeight: 32,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  loadingText: {
    fontSize: 18,
    color: '#FFFFFF',
    marginTop: 10,
    ...Platform.select({
      ios: {
        textShadowColor: '#000',
        textShadowOffset: { width: 1, height: 1 },
        textShadowRadius: 2,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  lightBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '90%',
    marginVertical: 3,
  },
  light: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFD700',
    opacity: 0.7,
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 3,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  questionCounterContainer: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 15,
  },
  questionCount: {
    color: '#FFD700',
    fontWeight: 'bold',
    fontSize: 16,
  },
  winnerButton: {
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    paddingVertical: 20,
    paddingHorizontal: 40,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: '#FFD700',
    marginTop: 50,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.5,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  winnerButtonText: {
    color: '#FFD700',
    fontSize: 26,
    fontWeight: 'bold',
    textAlign: 'center',
    ...Platform.select({
      ios: {
        textShadowColor: '#000',
        textShadowOffset: { width: 2, height: 2 },
        textShadowRadius: 4,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  
  alertOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  alertContainer: {
    width: '85%',
    maxWidth: 350,
    backgroundColor: 'rgba(26, 35, 126, 0.95)',
    borderRadius: 15,
    padding: 20,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFD700',
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.5,
        shadowRadius: 8,
      },
      android: {
        elevation: 10,
      }
    }),
  },
  alertTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFD700',
    marginBottom: 15,
    textAlign: 'center',
    ...Platform.select({
      ios: {
        textShadowColor: 'rgba(0, 0, 0, 0.5)',
        textShadowOffset: { width: 1, height: 1 },
        textShadowRadius: 3,
      },
      android: {
        textShadowColor: 'rgba(0, 0, 0, 0.5)',
        textShadowOffset: { width: 1, height: 1 },
        textShadowRadius: 2,
        elevation: 3,
      }
    }),
  },
  alertMessage: {
    fontSize: 18,
    color: '#FFFFFF',
    marginBottom: 20,
    textAlign: 'center',
    lineHeight: 24,
  },
  alertButtonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 10,
  },
  alertCancelButton: {
    padding: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 25,
    flex: 1,
    marginRight: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CCCCCC',
    minHeight: 50,
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 3,
      },
      android: {
        elevation: 3,
      }
    }),
  },
  alertConfirmButton: {
    padding: 12,
    backgroundColor: '#304FFE',
    borderRadius: 25,
    flex: 1,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FFD700',
    minHeight: 50,
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 3,
      },
      android: {
        elevation: 5,
      }
    }),
  },
  alertCancelText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  alertConfirmText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  }
});

QuestionScreen.displayName = 'QuestionScreen';
export default QuestionScreen;
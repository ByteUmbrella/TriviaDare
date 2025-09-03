import React, { useState, useEffect, useCallback, memo, useRef } from 'react';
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
  Alert
} from 'react-native';

import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { useGame } from '../../Context/GameContext';
import { useFirebase } from '../../Context/multiplayer/FirebaseContext';
import { useSettings } from '../../Context/Settings';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import QuestionContainer from '../QuestionContainer';
import ScoreBanner from '../ScoreBanner';
import ScoringInfoModal from '../../Context/ScoringInfoModal';
import DarePopup from '../DarePopup.js';
import CorrectAnswerPopUp from '../CorrectAnswerPopUp.js';
import { 
  markQuestionAsUsed, 
  getPackStatistics
} from '../../Context/triviaPacks';

import { achievementTracker } from '../../Context/AchievementTracker';

import { useWeeklyChallenge } from '../../hooks/useWeeklyChallenge';

const GameshowAlert = ({ visible, title, message, onCancel, onConfirm, cancelText = "Cancel", confirmText = "OK", showCancel = true }) => {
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

const MultiplayerQuestionScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const firebase = useFirebase();
  
  const {
    numberOfQuestions,
    selectedPack: routeSelectedPack,
    gameMode,
    packName,
    timeLimit: routeTimeLimit
  } = route.params || {};

  const {
    timeLimit: contextTimeLimit,
    currentScore,
    setCurrentScore,
    performingDare,
    setPerformingDare,
    TIMER_CONFIGS,
    setSpectatorMode,
    calculateDarePoints,
    updateDareStreak,
    resetDareStreak,
    getDareStreakInfo
  } = useGame();

  const { trackAction } = useWeeklyChallenge();

  const getActiveTimeLimit = useCallback(() => {
    return firebase?.gameState?.gameData?.timeLimit || routeTimeLimit || contextTimeLimit || 30;
  }, [firebase?.gameState?.gameData?.timeLimit, routeTimeLimit, contextTimeLimit]);

  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [questions, setQuestions] = useState([]);

  const [state, setState] = useState({
    selectedOption: null,
    loadingError: null,
    retryCount: 0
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
  });

  const [gameState, setGameState] = useState({
    timeLeft: getActiveTimeLimit(),
    intervalId: null,
    isLoadingQuestions: true,
    isReadyForNextQuestion: true,
    isLowTimeWarningPlaying: false,
    packStats: null,
    isMyTurn: false,
    activePlayerName: '',
    isNavigatingToResults: false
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

  const [dareVotingState, setDareVotingState] = useState({
    hasVoted: false,
    darePerformerId: null
  });

  const [soundState, setSoundState] = useState({
    tickSound: null,
    lowTimeSound: null,
    correctSound: null,
    backgroundMusic: null  
  });

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    title: '',
    message: '',
    onConfirm: () => {},
    onCancel: () => {},
    confirmText: 'OK',
    cancelText: 'Cancel',
    showCancel: true
  });

  const showCustomAlert = (config) => {
    setAlertConfig({
      title: config.title || 'Alert',
      message: config.message || '',
      onConfirm: config.onConfirm || (() => {}),
      onCancel: config.onCancel || (() => {}),
      confirmText: config.confirmText || 'OK',
      cancelText: config.cancelText || 'Cancel',
      showCancel: config.showCancel !== false
    });
    setAlertVisible(true);
  };

  const screenId = 'multiplayerQuestionScreen';
  const { 
    audioVolume, 
    isGloballyMuted, 
    getEffectiveVolume, 
    isAudioEnabled 
  } = useSettings();

  const [isTimerPaused, setIsTimerPaused] = useState(false);
  const isTimerPausedRef = useRef(false);
  
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  const selectedPack = routeSelectedPack;

  const getTimerConfig = useCallback((timerValue = null) => {
    const timeToUse = timerValue || getActiveTimeLimit();
    
    if (!TIMER_CONFIGS) {
      return { baseScore: 500, label: "Standard" };
    }
    
    const config = TIMER_CONFIGS[timeToUse] || TIMER_CONFIGS[30] || TIMER_CONFIGS[Object.keys(TIMER_CONFIGS)[0]];
    
    if (!config) {
      return { baseScore: 500, label: "Standard" };
    }
    
    return config;
  }, [getActiveTimeLimit, TIMER_CONFIGS]);

  const shouldShowDares = () => {
    return gameMode !== 'TriviaONLY';
  };

  const players = firebase?.players ? Object.values(firebase.players).map(p => p.name) : [];
  const playersData = firebase?.players || {};
  const currentPlayerData = firebase?.user ? playersData[firebase.user.uid] : null;
  const scores = players.map((_, index) => {
    const playerEntries = Object.entries(playersData);
    return playerEntries[index] ? playerEntries[index][1].score || 0 : 0;
  });

  useEffect(() => {
    const activeTimeLimit = getActiveTimeLimit();
    setGameState(prev => ({
      ...prev,
      timeLeft: activeTimeLimit
    }));
  }, [getActiveTimeLimit]);

  useEffect(() => {
    if (firebase?.dareVotes) {
      const hasVoted = firebase.user?.uid in firebase.dareVotes;
      setDareVotingState(prev => ({ ...prev, hasVoted }));
      
      if (firebase.isHost && players.length > 0) {
        const totalVotes = Object.keys(firebase.dareVotes).length;
        
        if (totalVotes >= players.length) {
          if (firebase.processDareVotes) {
            firebase.processDareVotes();
          }
        }
      }
    }
  }, [firebase?.dareVotes, firebase?.isHost, firebase?.user?.uid, players.length]);

  const playWrongAnswerSound = async () => {
    if (!isAudioEnabled(screenId) || !soundState.tickSound) return;
    
    const volume = getEffectiveVolume(screenId);
    if (volume === 0) return;
    
    try {
      await soundState.tickSound.stopAsync();
      await soundState.tickSound.setPositionAsync(0);
      await soundState.tickSound.setVolumeAsync(volume);
      await soundState.tickSound.playAsync();
    } catch (error) {
    }
  };

  const playCorrectAnswerSound = async () => {
    if (!isAudioEnabled(screenId) || !soundState.correctSound) return;
    
    const volume = getEffectiveVolume(screenId);
    if (volume === 0) return;
    
    try {
      await soundState.correctSound.stopAsync();
      await soundState.correctSound.setPositionAsync(0);
      await soundState.correctSound.setVolumeAsync(volume);
      await soundState.correctSound.playAsync();
    } catch (error) {
    }
  };

  const playBackgroundMusic = async () => {
    if (!isAudioEnabled(screenId) || !soundState.backgroundMusic) return;
    
    const volume = getEffectiveVolume(screenId);
    if (volume === 0) return;
    
    try {
      const sound = soundState.backgroundMusic;
      await sound.stopAsync().catch(() => {});
      await sound.setPositionAsync(0);
      await sound.setVolumeAsync(volume * 0.5);
      await sound.playAsync();
    } catch (error) {
    }
  };

  const stopBackgroundMusic = async () => {
    if (soundState.backgroundMusic) {
      try {
        const status = await soundState.backgroundMusic.getStatusAsync().catch(() => ({ isLoaded: false }));
        if (status.isLoaded && status.isPlaying) {
          await soundState.backgroundMusic.stopAsync().catch(() => {});
        }
      } catch (error) {
      }
    }
  };

  useEffect(() => {
    if (!firebase?.gameState) return;

    const gameStateData = firebase.gameState;
    
    if (gameStateData.gameData?.questions) {
      const firebaseQuestions = gameStateData.gameData.questions;
      
      setQuestions(firebaseQuestions);
      
      const questionIndex = gameStateData.currentQuestionIndex || 0;
      const currentQ = firebaseQuestions[questionIndex];
      
      if (currentQ) {
        setCurrentQuestion(currentQ);
        setGameState(prev => ({ ...prev, isLoadingQuestions: false }));
      }
    }

    const isMyTurn = firebase.user?.uid === gameStateData.currentPlayerId;
    const activePlayer = gameStateData.currentPlayerId ? 
      playersData[gameStateData.currentPlayerId]?.name || 'Unknown Player' : '';

    setGameState(prev => ({
      ...prev,
      isMyTurn,
      activePlayerName: activePlayer
    }));

    setSpectatorMode(!isMyTurn);

    if (gameStateData.performingDare !== undefined) {
      setPerformingDare(gameStateData.performingDare);
      
      if (gameStateData.performingDare && gameStateData.currentDarePlayerId) {
        setDareVotingState(prev => ({
          ...prev,
          darePerformerId: gameStateData.currentDarePlayerId,
          hasVoted: false
        }));
      } else if (!gameStateData.performingDare) {
        setDareVotingState(prev => ({
          ...prev,
          darePerformerId: null,
          hasVoted: false
        }));
      }
    }

    if (gameStateData.gameStatus === 'finished' && !gameState.isNavigatingToResults) {
      handleGameEnd();
    }

  }, [firebase?.gameState, firebase?.user?.uid, playersData]);

  useEffect(() => {
    if (firebase?.gameState?.performingDare !== undefined) {
      const isDareActive = firebase.gameState.performingDare;
      
      if (isDareActive && !uiState.isDareVisible) {
        setUiState(prev => ({ ...prev, isDareVisible: true }));
        setPerformingDare(true);
      } else if (!isDareActive && uiState.isDareVisible) {
        setUiState(prev => ({ ...prev, isDareVisible: false }));
        setPerformingDare(false);
      }
    }
  }, [firebase?.gameState?.performingDare, uiState.isDareVisible]);

  useEffect(() => {
    if (uiState.showScoringInfo || isReportModalOpen) {
      setIsTimerPaused(true);
      isTimerPausedRef.current = true;
    } else {
      setIsTimerPaused(false);
      isTimerPausedRef.current = false;
    }
  }, [uiState.showScoringInfo, isReportModalOpen]);

  const handleReportModalOpen = useCallback(() => {
    setIsReportModalOpen(true);
  }, []);

  const handleReportModalClose = useCallback(() => {
    setIsReportModalOpen(false);
  }, []);

  useEffect(() => {
    return () => {
      if (gameState.intervalId) {
        clearInterval(gameState.intervalId);
        setGameState(prev => ({ ...prev, intervalId: null }));
      }
      
      stopBackgroundMusic();
    };
  }, [gameState.intervalId]);

  useFocusEffect(
    React.useCallback(() => {
      return () => {
        if (gameState.intervalId) {
          clearInterval(gameState.intervalId);
          setGameState(prev => ({ 
            ...prev, 
            intervalId: null,
            timeLeft: getActiveTimeLimit()
          }));
        }
        
        stopBackgroundMusic();
        
        setUiState(prev => ({
          ...prev,
          answerSubmitted: false,
          isCorrectAnswerVisible: false,
          showQuestion: false
        }));
      };
    }, [gameState.intervalId, getActiveTimeLimit])
  );

  useEffect(() => {
    const gameStatus = firebase?.gameState?.gameStatus;
    
    if (gameStatus === 'finished') {
      if (gameState.intervalId) {
        clearInterval(gameState.intervalId);
        setGameState(prev => ({ 
          ...prev, 
          intervalId: null,
          timeLeft: 0
        }));
      }
      
      stopBackgroundMusic();
      
      setUiState(prev => ({
        ...prev,
        answerSubmitted: false,
        isCorrectAnswerVisible: false,
        showQuestion: false,
        isDareVisible: false
      }));
    }
  }, [firebase?.gameState?.gameStatus, gameState.intervalId]);

  useFocusEffect(
    React.useCallback(() => {
      const onBackPress = () => {
        if (Platform.OS === 'android') {
          showCustomAlert({
            title: "Leave Game",
            message: "Are you sure you want to leave this multiplayer game?",
            confirmText: "Leave",
            cancelText: "Stay",
            onConfirm: async () => {
              if (gameState.intervalId) {
                clearInterval(gameState.intervalId);
              }
              stopBackgroundMusic();
              
              if (firebase && firebase.leaveRoom) {
                await firebase.leaveRoom();
              }
              navigation.navigate('Home');
            }
          });
          return true;
        }
        return false;
      };

      BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => BackHandler.removeEventListener('hardwareBackPress', onBackPress);
    }, [gameState.intervalId])
  );

  useEffect(() => {
    let isMounted = true;

    const loadSounds = async () => {
      try {
        const warningSound = new Audio.Sound();
        const wrongAnswerSound = new Audio.Sound();
        const correctAnswerSound = new Audio.Sound();
        const backgroundMusicSound = new Audio.Sound();
        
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
        
        await Promise.all([
          warningSound.loadAsync(require('../../assets/Sounds/warningsound.mp3')),
          wrongAnswerSound.loadAsync(require('../../assets/Sounds/wronganswer.mp3')),
          correctAnswerSound.loadAsync(require('../../assets/Sounds/correctanswer.mp3')),
          backgroundMusicSound.loadAsync(require('../../assets/Sounds/questionbackground.mp3'))
        ]);
        
        await backgroundMusicSound.setIsLoopingAsync(true);
        
        const initialVolume = getEffectiveVolume ? getEffectiveVolume(screenId) : 0.6;
        await backgroundMusicSound.setVolumeAsync(initialVolume * 0.5);
        
        if (isMounted) {
          setSoundState({
            lowTimeSound: warningSound,
            tickSound: wrongAnswerSound,
            correctSound: correctAnswerSound,
            backgroundMusic: backgroundMusicSound
          });
        }
      } catch (error) {
      }
    };
  
    loadSounds();
  
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    
    const initializeGame = async () => {
      try {
        if (!isMounted) return;
        
        setUiState(prev => ({
          ...prev,
          isGameStarted: true,
          showQuestion: true,
          answerSubmitted: false,
          isCorrectAnswerVisible: false,
        }));
        
      } catch (error) {
        if (isMounted) {
          showCustomAlert({
            title: "Error",
            message: "There was a problem starting the game. Please try again.",
            confirmText: "OK",
            showCancel: false,
            onConfirm: () => navigation.goBack()
          });
        }
      }
    };
  
    initializeGame();
  
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const trackGameStart = async () => {
      if (players && players.length > 0 && !achievementState.gameStartTracked && !gameState.isLoadingQuestions) {
        try {
          await trackAchievementSafely(
            'trackGameStart', 
            players,
            gameMode || 'TriviaDare',
            packName || selectedPack || 'Unknown Pack'
          );

          try {
            await trackAction('GAME_START', {
              players: players,
              gameMode: gameMode || 'TriviaDare',
              packName: packName || selectedPack || 'Unknown Pack'
            });
          } catch (weeklyError) {
          }

          setAchievementState(prev => ({ ...prev, gameStartTracked: true }));
          
        } catch (error) {
        }
      }
    };
    
    trackGameStart();
  }, [players, gameState.isLoadingQuestions, gameMode, packName, selectedPack, achievementState.gameStartTracked, trackAction]);

  const handleOptionSelect = (option) => {
    if (!gameState.isMyTurn) return;
    
    setState(prev => ({ ...prev, selectedOption: option }));
    
    if (Platform.OS === 'android') {
      try {
        const Vibration = require('react-native').Vibration;
        Vibration.vibrate(50);
      } catch (e) {
      }
    }
  };

  const handleIncorrectAnswer = async () => {
    let isMounted = true;
    
    await trackAchievementSafely('trackIncorrectAnswer');
    
    try {
      await trackAction('INCORRECT_ANSWER');
    } catch (weeklyError) {
    }
    
    setAchievementState(prev => ({
      ...prev,
      currentGameWrongAnswers: prev.currentGameWrongAnswers + 1
    }));
    
    if (Platform.OS === 'android') {
      try {
        const Vibration = require('react-native').Vibration;
        Vibration.vibrate(300);
      } catch (e) {
      }
    }
    
    await playWrongAnswerSound();

    if (isMounted) {
      setTimeout(() => {
        if (isMounted) {
          setUiState(prev => ({ 
            ...prev, 
            isCorrectAnswerVisible: true,
            answerSubmitted: false,
            showQuestion: false
          }));
          stopBackgroundMusic();
        }
      }, 1000);
    }

    return () => {
      isMounted = false;
    };
  };

  const handleCorrectAnswerContinue = () => {
    let isMounted = true;
    
    setUiState(prev => ({ ...prev, isCorrectAnswerVisible: false }));
    
    if (shouldShowDares()) {
      if (gameState.isMyTurn) {
        const currentPlayerIndex = players.findIndex(name => 
          name === playersData[firebase.gameState?.currentPlayerId]?.name
        );
        
        const darePointsCalculation = calculateDarePoints(currentPlayerIndex, scores, numberOfQuestions);
        const streakInfo = getDareStreakInfo(currentPlayerIndex);
        
        setDareState({
          calculatedDarePoints: darePointsCalculation,
          dareStreakInfo: streakInfo,
          showDynamicPoints: true
        });
      }
    } else {
      setTimeout(() => {
        if (isMounted) {
          advanceToNextQuestion();
        }
      }, 500);
    }

    return () => {
      isMounted = false;
    };
  };

  const handleShowDareToAll = useCallback(() => {
    if (global.multiplayerGameFlow?.showDareToAll) {
      global.multiplayerGameFlow.showDareToAll();
    }
    
    setTimeout(() => {
      setUiState(prev => ({ ...prev, isDareVisible: true }));
      setPerformingDare(true);
    }, 500);
  }, []);

  const handleAnswerConfirmation = async () => {
    if (!gameState.isMyTurn) return;
    
    let isMounted = true;
    
    if (!currentQuestion) return;

    if (!state.selectedOption) {
      return;
    }

    try {
      const correctAnswerKey = currentQuestion['Correct Answer'];
      const correctAnswer = currentQuestion[correctAnswerKey];

      if (gameState.intervalId) {
        clearInterval(gameState.intervalId);
        setGameState(prev => ({ ...prev, intervalId: null }));
      }
      
      stopBackgroundMusic();

      if (isMounted) {
        setUiState(prev => ({ ...prev, answerSubmitted: true }));
      }

      const isCorrect = state.selectedOption === correctAnswer;

      if (selectedPack && currentQuestion['Question ID']) {
        await StatsTracker.updatePackStats(
          selectedPack,
          currentQuestion['Question ID'],
          isCorrect
        );
      }

      if (!isMounted) return;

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
        
        await playCorrectAnswerSound();

        const activeTimeLimit = getActiveTimeLimit();
        const timerConfig = getTimerConfig(activeTimeLimit);
        const basePoints = timerConfig.baseScore;
        const timeBonus = Math.floor(gameState.timeLeft * 2);
        const totalPoints = basePoints + timeBonus;

        let updatedScore = null;
        if (firebase.updatePlayerData && firebase.user) {
          const currentScore = playersData[firebase.user.uid]?.score || 0;
          updatedScore = currentScore + totalPoints;
          
          await firebase.updatePlayerData({
            score: updatedScore
          });
          
          await new Promise(resolve => setTimeout(resolve, 500));
        }

        if (!isMounted) return;

        setTimeout(() => {
          if (isMounted) {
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
                if (isMounted) {
                  setUiState(prev => ({
                    ...prev,
                    answerSubmitted: false,
                    showQuestion: false
                  }));

                  await new Promise(resolve => setTimeout(resolve, 300));
                  
                  advanceToNextQuestion();
                }
              }
            });
          }
        }, 1000);
      } else {
        await handleIncorrectAnswer();
      }

      if (isMounted) {
        setState(prev => ({ ...prev, selectedOption: null }));
      }
    } catch (error) {
      if (gameState.intervalId) {
        clearInterval(gameState.intervalId);
        setGameState(prev => ({ ...prev, intervalId: null }));
      }
      
      stopBackgroundMusic();
      if (isMounted) {
        showCustomAlert({
          title: "Error",
          message: "There was a problem processing your answer. Please try again.",
          confirmText: "OK",
          showCancel: false
        });
      }
    }

    return () => {
      isMounted = false;
    };
  };

  const startTimer = async () => {
    if (!gameState.isMyTurn) return;
    
    if (gameState.intervalId) {
      clearInterval(gameState.intervalId);
      setGameState(prev => ({ ...prev, intervalId: null }));
    }
    
    setGameState(prev => ({ ...prev, isLowTimeWarningPlaying: false }));

    setAchievementState(prev => ({
      ...prev,
      questionStartTime: Date.now()
    }));

    const activeTimeLimit = getActiveTimeLimit();

    const interval = setInterval(() => {
      if (!isTimerPausedRef.current) {
        setGameState(prev => {
          const newTime = prev.timeLeft - 1;
          
          if (newTime > 0) {
            const timerConfig = getTimerConfig(activeTimeLimit);
            const baseScore = timerConfig.baseScore;
            const timeBonus = Math.floor(newTime * 2);
            setCurrentScore(baseScore + timeBonus);
            
            return {
              ...prev,
              timeLeft: newTime
            };
          }
          
          clearInterval(interval);
          setGameState(prevState => ({ ...prevState, intervalId: null }));
          
          playWrongAnswerSound();
          handleTimesUp();
          
          return {
            ...prev,
            timeLeft: 0,
            intervalId: null
          };
        });
      }
    }, 1000);

    setGameState(prev => ({
      ...prev,
      intervalId: interval,
      timeLeft: activeTimeLimit
    }));

    setTimeout(() => {
      playBackgroundMusic();
    }, 100);
  };

  const handleTimesUp = async () => {
    if (!gameState.isMyTurn) return;
    
    clearInterval(gameState.intervalId);
    setGameState(prev => ({ ...prev, intervalId: null }));
    stopBackgroundMusic();
    
    await trackAchievementSafely('trackIncorrectAnswer');
    
    try {
      await trackAction('INCORRECT_ANSWER');
    } catch (weeklyError) {
    }
    
    setAchievementState(prev => ({
      ...prev,
      currentGameWrongAnswers: prev.currentGameWrongAnswers + 1
    }));
    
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

    setUiState(prev => ({
      ...prev,
      isGameStarted: false,
      showQuestion: false,
      isCorrectAnswerVisible: true
    }));

    if (currentQuestion && selectedPack) {
      await StatsTracker.updatePackStats(
        selectedPack,
        currentQuestion['Question ID'],
        false
      );
    }
  };

  const advanceToNextQuestion = useCallback(async () => {
    const canAdvanceTurn = firebase.isHost || gameState.isMyTurn;
    
    if (canAdvanceTurn && global.multiplayerGameFlow?.nextQuestion) {
      await new Promise(resolve => setTimeout(resolve, 500));
      
      global.multiplayerGameFlow.nextQuestion();
    }
    
    setState(prev => ({
      ...prev,
      selectedOption: null
    }));
    
    setUiState(prev => ({
      ...prev,
      showQuestion: true,
      answerSubmitted: false,
      isCorrectAnswerVisible: false,
    }));

    setDareState({
      calculatedDarePoints: null,
      dareStreakInfo: null,
      showDynamicPoints: false
    });

  }, [firebase.isHost, firebase.user?.uid, firebase.gameState?.hostId, gameState.isMyTurn]);

  const handleGameEnd = useCallback(async () => {
    if (gameState.isNavigatingToResults) {
      return;
    }
    
    if (gameState.intervalId) {
      clearInterval(gameState.intervalId);
      setGameState(prev => ({ 
        ...prev, 
        intervalId: null,
        timeLeft: 0
      }));
    }
    
    stopBackgroundMusic();
    
    setGameState(prev => ({ ...prev, isNavigatingToResults: true }));

    try {
      await trackAchievementSafely('trackGameComplete', gameMode || 'TriviaDare');

      try {
        await trackAction('GAME_COMPLETED', { 
          gameMode: gameMode || 'TriviaDare'
        });
      } catch (weeklyError) {
      }

      if (achievementState.currentGameWrongAnswers === 0) {
      }
    } catch (error) {
    }

    await new Promise(resolve => setTimeout(resolve, 1000));

    if (global.multiplayerGameFlow?.endGame) {
      global.multiplayerGameFlow.endGame();
    }
  }, [gameState.isNavigatingToResults, gameState.intervalId, gameMode, achievementState.currentGameWrongAnswers, trackAction]);

  const handleDareVote = (isCompleted) => {
    if (dareVotingState.hasVoted) {
      return;
    }
    
    if (firebase?.submitDareVote) {
      firebase.submitDareVote(isCompleted)
        .then(() => {
        })
        .catch(error => {
          setDareVotingState(prev => ({ ...prev, hasVoted: false }));
        });
    }
  };

  const handleDareCompletion = async (dareCompleted) => {
    try {
      if (dareCompleted) {
        await trackAchievementSafely('trackDareCompleted');
        
        const currentPlayerIndex = players.findIndex(name => 
          name === playersData[firebase.gameState?.currentDarePlayerId]?.name
        );
        
        if (currentPlayerIndex !== -1) {
          updateDareStreak(currentPlayerIndex, true);
        }
        
        if (Platform.OS === 'android') {
          const darePoints = dareState.calculatedDarePoints?.finalDarePoints || 250;
          ToastAndroid.showWithGravity(
            `Dare completed! +${darePoints} points`,
            ToastAndroid.SHORT,
            ToastAndroid.CENTER
          );
        }
      } else {
        const currentPlayerIndex = players.findIndex(name => 
          name === playersData[firebase.gameState?.currentDarePlayerId]?.name
        );
        
        if (currentPlayerIndex !== -1) {
          updateDareStreak(currentPlayerIndex, false);
        }
        
        setAchievementState(prev => ({
          ...prev,
          currentGameWrongAnswers: prev.currentGameWrongAnswers + 1
        }));
      }

      setUiState(prev => ({
        ...prev,
        isDareVisible: false,
        answerSubmitted: false,
        showQuestion: false
      }));
      
      setPerformingDare(false);
      
      setDareState({
        calculatedDarePoints: null,
        dareStreakInfo: null,
        showDynamicPoints: false
      });

      setDareVotingState({
        hasVoted: false,
        darePerformerId: null
      });

      if (global.multiplayerGameFlow?.handleDareCompletion) {
        global.multiplayerGameFlow.handleDareCompletion(dareCompleted);
      }
      
    } catch (error) {
    }
  };

  const toggleScores = useCallback(() => {
    setUiState(prev => ({ ...prev, showScores: !prev.showScores }));
  }, []);

  useEffect(() => {
    if (gameState.isMyTurn && uiState.showQuestion && !uiState.answerSubmitted) {
      startTimer();
    }
  }, [gameState.isMyTurn, uiState.showQuestion, uiState.answerSubmitted]);

  const QuestionNumber = memo(() => {
    const currentRound = firebase.gameState?.currentQuestionIndex ? 
      Math.floor((firebase.gameState.currentQuestionIndex + players.length) / players.length) : 1;
    
    return (
      <View style={styles.playerNameWithQuestionNumber}>
        <View style={styles.questionNumberWrapper}>
          <Text style={styles.questionNumberText}>
            Q: {currentRound}/{numberOfQuestions}
          </Text>
        </View>
        
        <Text style={[
          styles.currentPlayerText,
          Platform.OS === 'android' ? styles.currentPlayerTextAndroid : {}
        ]}>
          {gameState.activePlayerName || 'Waiting...'}
        </Text>
        
        <View style={styles.timerWrapper}>
          <Text style={styles.timerText}>
            {gameState.timeLeft}s
          </Text>
        </View>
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

  return (
    <ImageBackground 
      style={styles.container} 
      source={require('../../assets/questionscreen.jpg')}
      {...(Platform.OS === 'android' ? { 
        resizeMethod: 'resize',
        resizeMode: 'cover'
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
          <Text style={styles.loadingText}>Loading questions from host...</Text>
        </View>
      ) : (
        <>
          <ScoreBanner
            players={players}
            scores={scores}
            showScores={uiState.showScores}
            toggleScores={toggleScores}
            currentPlayer={players.findIndex(name => 
              name === gameState.activePlayerName
            )}
            timeLeft={gameState.timeLeft}
            maxTime={getActiveTimeLimit()}
            currentScore={currentScore}
            isPaused={isTimerPaused}
            timerConfig={getTimerConfig()}
          />
 
          <QuestionNumber />
 
          <View style={styles.contentContainer}>
            {uiState.showQuestion && currentQuestion ? (
              <QuestionContainer
                key={`question-${firebase.gameState?.currentQuestionIndex || 0}`}
                questionText={currentQuestion["Question Text"]}
                currentQuestion={{
                  ...currentQuestion,
                  id: currentQuestion?.id || `question_${(firebase.gameState?.currentQuestionIndex || 0) + 1}`,
                  pack: selectedPack?.name || "Unknown Pack",
                  correctAnswer: currentQuestion?.["Correct Answer"] || currentQuestion?.correctAnswer
                }}
                selectedOption={state.selectedOption}
                onSelectOption={handleOptionSelect}
                onConfirm={handleAnswerConfirmation}
                isAnswerSubmitted={uiState.answerSubmitted}
                currentScore={currentScore}
                onInfoPress={() => {
                  setIsTimerPaused(true);
                  setUiState(prev => ({
                    ...prev,
                    showScoringInfo: true
                  }));
                }}
                onTimerPause={setIsTimerPaused}
                onReportModalOpen={handleReportModalOpen}
                onReportModalClose={handleReportModalClose}
                disabled={!gameState.isMyTurn}
                isMultiplayer={true}
                spectatorMode={!gameState.isMyTurn}
                activePlayerName={gameState.activePlayerName}
                removedAnswerIndices={[]} 
                powerUpEffects={{}}
              />
            ) : (
              <View style={styles.waitingContainer}>
                <LightBar />
                <Text style={[
                  styles.waitingText,
                  Platform.OS === 'android' ? styles.waitingTextAndroid : {}
                ]}>
                  {gameState.isMyTurn ? "Get ready for your question!" : `Waiting for ${gameState.activePlayerName}...`}
                </Text>
                <LightBar />
              </View>
            )}
          </View>

          <CorrectAnswerPopUp
            visible={uiState.isCorrectAnswerVisible}
            onContinue={handleCorrectAnswerContinue}
            currentPlayer={gameState.activePlayerName}
            question={currentQuestion}
            gameMode={gameMode}
            onReportModalOpen={handleReportModalOpen}
            onReportModalClose={handleReportModalClose}
            isMultiplayer={true}
            isActivePlayer={gameState.isMyTurn}
            userId={firebase.user?.uid}
            activePlayerId={firebase.gameState?.currentPlayerId}
            onShowDare={handleShowDareToAll}
          />
 
          {shouldShowDares() && (
            <DarePopup
              visible={uiState.isDareVisible}
              onClose={handleDareCompletion}
              currentPlayer={gameState.activePlayerName}
              timerConfig={getTimerConfig()}
              isAndroid={Platform.OS === 'android'}
              isMultiplayer={true}
              isPerformingDare={firebase.gameState?.currentDarePlayerId === firebase.user?.uid}
              onVote={handleDareVote}
              votes={firebase.dareVotes || {}}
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
              setUiState(prev => ({
                ...prev,
                showScoringInfo: false
              }));
            }}
            packStats={gameState.packStats}
            timerConfig={getTimerConfig()}
            isAndroid={Platform.OS === 'android'}
          />

          <GameshowAlert
            visible={alertVisible}
            title={alertConfig.title}
            message={alertConfig.message}
            confirmText={alertConfig.confirmText}
            cancelText={alertConfig.cancelText}
            showCancel={alertConfig.showCancel}
            onConfirm={() => {
              setAlertVisible(false);
              alertConfig.onConfirm();
            }}
            onCancel={() => {
              setAlertVisible(false);
              alertConfig.onCancel();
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
    paddingTop: Platform.OS === 'android' ? 40 : 60,
    paddingBottom: Platform.OS === 'android' ? 20 : 10,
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
    fontSize: 40,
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
    lineHeight: 48,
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
    marginVertical: 5,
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

MultiplayerQuestionScreen.displayName = 'MultiplayerQuestionScreen';
export default MultiplayerQuestionScreen;
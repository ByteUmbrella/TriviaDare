import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { useFirebase } from './multiplayer/FirebaseContext';

export const GameContext = createContext(null);

export const useGame = () => useContext(GameContext);

export const TIMER_CONFIGS = {
  15: { label: 'Quick', baseScore: 200 },
  30: { label: 'Standard', baseScore: 150 },
  45: { label: 'Relaxed', baseScore: 100 },
  60: { label: 'Extended', baseScore: 50 }
};

// Helper function to create unique identifier for dares
const createDareId = (playerIndex, timestamp) => {
  return `dare-${playerIndex}-${timestamp || Date.now()}`;
};

export const GameProvider = ({ children }) => {
  // Firebase context for multiplayer integration
  const firebase = useFirebase();

  // Core game state
  const [players, setPlayers] = useState([]);
  const [scores, setScores] = useState([]);
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [numberOfQuestions, setNumberOfQuestions] = useState(3);
  const [selectedPack, setSelectedPack] = useState(null);
  const [timeLimit, setTimeLimit] = useState(30);
  const [baseScore, setBaseScore] = useState(TIMER_CONFIGS[30].baseScore);
  const [currentScore, setCurrentScore] = useState(0);
  const [performingDare, setPerformingDare] = useState(false);
  const [usedQuestions, setUsedQuestions] = useState({});
  const [gameInProgress, setGameInProgress] = useState(false);
  const [timeLeft, setTimeLeft] = useState(30);
  const [pendingDares, setPendingDares] = useState([]);
  
  // Dynamic dare scoring state
  const [dareStreaks, setDareStreaks] = useState([]);
  
  // Questions state
  const [questions, setQuestions] = useState([]);
  const [currentQuestion, setCurrentQuestion] = useState(null);

  // Multiplayer state
  const [isMultiplayer, setIsMultiplayer] = useState(false);
  const [dareVotes, setDareVotes] = useState({});
  const [spectatorMode, setSpectatorMode] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState(0);
  const [dareProcessingComplete, setDareProcessingComplete] = useState(false);
  const [isProcessingDareVotes, setIsProcessingDareVotes] = useState(false);
  
  // Track processed dares
  const lastProcessedDareRef = useRef(null);
  const turnTransitionInProgressRef = useRef(false);

  // Initialize dare streaks when players change
  useEffect(() => {
    if (players.length > 0 && (dareStreaks.length !== players.length)) {
      const newStreaks = new Array(players.length).fill(0);
      setDareStreaks(newStreaks);
    }
  }, [players.length]);

  // Calculate dynamic dare points based on current game state
  const calculateDarePoints = useCallback((playerIndex, currentScores, totalQuestions = numberOfQuestions) => {
    // Get base dare points (75% of timer config base score)
    const timerConfig = TIMER_CONFIGS[timeLimit];
    const baseDarePoints = timerConfig.baseScore * 0.75;
    
    // Calculate question count multiplier (shorter games = higher value dares)
    const questionCountMultiplier = Math.max(0.8, Math.min(1.5, 5 / totalQuestions));
    
    // Apply question count multiplier to base points
    const adjustedBaseDarePoints = baseDarePoints * questionCountMultiplier;
    
    // Calculate catch-up bonus
    let catchUpBonus = 0;
    if (currentScores.length > 1) {
      const averageScore = currentScores.reduce((a, b) => a + b, 0) / currentScores.length;
      const currentPlayerScore = currentScores[playerIndex] || 0;
      catchUpBonus = Math.max(0, (averageScore - currentPlayerScore) * 0.2);
    }
    
    // Calculate streak multiplier
    const playerStreak = dareStreaks[playerIndex] || 0;
    const streakMultiplier = 1 + (playerStreak * 0.25);
    
    // Calculate final points
    const finalDarePoints = Math.round((adjustedBaseDarePoints + catchUpBonus) * streakMultiplier);
    
    return {
      baseDarePoints,
      questionCountMultiplier,
      adjustedBaseDarePoints,
      catchUpBonus,
      streakMultiplier,
      finalDarePoints,
      streakInfo: {
        currentStreak: playerStreak,
        streakBonus: Math.round((adjustedBaseDarePoints + catchUpBonus) * (streakMultiplier - 1))
      }
    };
  }, [timeLimit, dareStreaks, numberOfQuestions]);

  // Update dare streak for a player
  const updateDareStreak = useCallback((playerIndex, dareCompleted) => {
    setDareStreaks(prevStreaks => {
      const newStreaks = [...prevStreaks];
      
      if (dareCompleted) {
        newStreaks[playerIndex] = (newStreaks[playerIndex] || 0) + 1;
      } else {
        newStreaks[playerIndex] = 0;
      }
      
      return newStreaks;
    });
  }, []);

  // Reset dare streak for a specific player
  const resetDareStreak = useCallback((playerIndex) => {
    setDareStreaks(prevStreaks => {
      const newStreaks = [...prevStreaks];
      newStreaks[playerIndex] = 0;
      return newStreaks;
    });
  }, []);

  // Get dare streak info for a player
  const getDareStreakInfo = useCallback((playerIndex) => {
    const currentStreak = dareStreaks[playerIndex] || 0;
    const nextStreakBonus = (currentStreak + 1) * 0.25;
    
    return {
      currentStreak,
      nextStreakBonus,
      hasStreak: currentStreak > 0
    };
  }, [dareStreaks]);

  // Monitor Firebase state for changes
  useEffect(() => {
    if (!isMultiplayer || !firebase) return;

    // Update players from Firebase
    if (firebase.players) {
      const playerNames = Object.values(firebase.players).map(player => player.name);
      setPlayers(playerNames);
    }
    
    // Update scores from Firebase
    if (firebase.players) {
      const playerScores = Object.values(firebase.players).map(player => player.score || 0);
      setScores(playerScores);
    }
    
    // Update game state from Firebase
    if (firebase.gameState) {
      if (firebase.gameState.currentQuestionIndex !== undefined &&
          firebase.gameState.currentQuestionIndex !== currentQuestionIndex) {
        setCurrentQuestionIndex(firebase.gameState.currentQuestionIndex);
      }
      
      if (firebase.gameState.gameData?.questions && 
          (!questions || questions.length === 0)) {
        setQuestions(firebase.gameState.gameData.questions);
      }
      
      if (firebase.gameState.gameData?.questions?.[firebase.gameState.currentQuestionIndex]) {
        setCurrentQuestion(firebase.gameState.gameData.questions[firebase.gameState.currentQuestionIndex]);
      }
      
      if (firebase.gameState.performingDare !== undefined) {
        setPerformingDare(firebase.gameState.performingDare);
      }
      
      if (firebase.gameState.currentPlayerId) {
        const myPlayerId = firebase.playerId || firebase.user?.uid;
        const isMyTurn = firebase.gameState.currentPlayerId === myPlayerId;
        setSpectatorMode(!isMyTurn);
      }
    }
    
  }, [firebase, isMultiplayer, currentQuestionIndex, questions]);

  // Submit vote for dare completion in multiplayer mode
  const voteDareCompletion = useCallback((completed) => {
    if (!isMultiplayer || !firebase) return false;
    
    try {
      const myPlayerId = firebase.playerId || firebase.user?.uid;
      if (myPlayerId) {
        setDareVotes(prev => ({
          ...prev,
          [myPlayerId]: completed
        }));
      }
      
      if (firebase.updatePlayerData) {
        firebase.updatePlayerData({
          dareVote: {
            value: completed,
            timestamp: new Date().toISOString()
          }
        });
      }
      
      return true;
    } catch (error) {
      console.error('Error submitting dare vote:', error);
      return false;
    }
  }, [isMultiplayer, firebase]);
  
  // Process pending dare votes using Firebase with dynamic scoring
  const processPendingDareVotes = useCallback(() => {
    if (!performingDare || isProcessingDareVotes || dareProcessingComplete || !firebase || !isMultiplayer) {
      return false;
    }
    
    if (!firebase.isHost) {
      return false;
    }
    
    try {
      setIsProcessingDareVotes(true);
      
      const allPlayers = firebase.players || {};
      const votes = {};
      let allVoted = true;
      let playerCount = 0;
      
      // Collect votes
      Object.entries(allPlayers).forEach(([playerId, playerData]) => {
        playerCount++;
        if (playerData.dareVote) {
          votes[playerId] = playerData.dareVote.value;
        } else {
          allVoted = false;
        }
      });
      
      // Process if all players have voted
      if (allVoted && playerCount > 0) {
        const yesVotes = Object.values(votes).filter(v => v === true).length;
        const totalVotes = Object.values(votes).length;
        const majorityCompleted = yesVotes >= Math.ceil(totalVotes / 2);
        
        const timestamp = Date.now();
        const darePlayerId = firebase.gameState?.currentDarePlayerId;
        const processingId = createDareId(darePlayerId || 0, timestamp);
        
        if (lastProcessedDareRef.current === processingId) {
          return true;
        }
        
        lastProcessedDareRef.current = processingId;
        
        // Award points if majority completed
        if (majorityCompleted && darePlayerId) {
          const playerData = firebase.players[darePlayerId];
          
          if (playerData) {
            const currentScores = Object.values(firebase.players).map(p => p.score || 0);
            const playerIndex = Object.keys(firebase.players).indexOf(darePlayerId);
            
            const darePointsCalculation = calculateDarePoints(playerIndex, currentScores, numberOfQuestions);
            const darePoints = darePointsCalculation.finalDarePoints;
            
            const currentScore = playerData.score || 0;
            
            firebase.updatePlayerData({
              id: darePlayerId,
              score: currentScore + darePoints
            });
            
            updateDareStreak(playerIndex, true);
          }
        } else if (darePlayerId) {
          const playerIndex = Object.keys(firebase.players).indexOf(darePlayerId);
          updateDareStreak(playerIndex, false);
        }
        
        // Move to next question
        if (firebase.updateGameState) {
          firebase.updateGameState({
            performingDare: false,
            currentDarePlayerId: null
          });
        }
        
        setDareProcessingComplete(true);
        setIsProcessingDareVotes(false);
        
        return true;
      }
      
      setIsProcessingDareVotes(false);
      return false;
      
    } catch (error) {
      console.error('Error processing dare votes:', error);
      setIsProcessingDareVotes(false);
      return false;
    }
  }, [
    performingDare, 
    isProcessingDareVotes, 
    dareProcessingComplete, 
    firebase, 
    isMultiplayer,
    baseScore,
    calculateDarePoints,
    updateDareStreak
  ]);
  
  // Move to next player's turn in multiplayer
  const nextMultiplayerTurn = useCallback(() => {
    if (!isMultiplayer || !firebase || !firebase.isHost) return;
    
    if (turnTransitionInProgressRef.current) {
      return;
    }
    
    turnTransitionInProgressRef.current = true;
    
    try {
      const nextIndex = currentQuestionIndex + 1;
      
      // Check if game is complete
      if (nextIndex >= numberOfQuestions) {
        if (firebase.updateGameState) {
          firebase.updateGameState({
            gameStatus: 'finished',
            finishedAt: new Date().toISOString()
          });
        }
        turnTransitionInProgressRef.current = false;
        return;
      }
      
      // Move to next question
      if (firebase.updateGameState) {
        firebase.updateGameState({
          currentQuestionIndex: nextIndex
        });
      }
      
      // Reset state for next question
      setDareVotes({});
      setPerformingDare(false);
      setDareProcessingComplete(false);
      setIsProcessingDareVotes(false);
      lastProcessedDareRef.current = null;
      
      setCurrentQuestionIndex(nextIndex);
      
      setTimeout(() => {
        turnTransitionInProgressRef.current = false;
      }, 300);
      
    } catch (error) {
      console.error('Error moving to next turn:', error);
      turnTransitionInProgressRef.current = false;
    }
  }, [
    isMultiplayer, 
    firebase, 
    currentQuestionIndex, 
    numberOfQuestions
  ]);
  
  // Update scores in multiplayer mode
  const updateScoresMultiplayer = useCallback((newScores) => {
    if (!isMultiplayer || !firebase || !firebase.isHost) return;
    
    try {
      setScores(newScores);
      
      if (firebase.players && firebase.updatePlayerData) {
        Object.entries(firebase.players).forEach(([playerId, playerData], index) => {
          if (index < newScores.length) {
            firebase.updatePlayerData({
              id: playerId,
              score: newScores[index]
            });
          }
        });
      }
    } catch (error) {
      console.error('Error updating multiplayer scores:', error);
    }
  }, [isMultiplayer, firebase]);

  // Game utility functions
  const addPendingDare = (dare, player) => {
    setPendingDares(prev => [...prev, { 
      dare, 
      player, 
      completed: null,
      packName: selectedPack 
    }]);
  };

  const updatePendingDareStatus = (index, completed) => {
    setPendingDares(prev => {
      const updated = [...prev];
      if (updated[index]) {
        updated[index].completed = completed;
      }
      return updated;
    });
  };

  const updateTimeConfig = (seconds) => {
    setTimeLimit(seconds);
    setTimeLeft(seconds);
    setBaseScore(TIMER_CONFIGS[seconds].baseScore);
    
    if (isMultiplayer && firebase && firebase.updateGameState) {
      firebase.updateGameState({
        gameSettings: {
          ...firebase.gameState?.gameSettings,
          timeLimit: seconds
        }
      });
    }
  };

  const calculateTimeBonus = (timeLeft) => {
    const adjustedTimeLeft = Platform.OS === 'android' ? 
      Math.min(timeLeft + 1, timeLimit) : timeLeft;
      
    const bonusPercentage = (adjustedTimeLeft / timeLimit);
    return Math.floor(bonusPercentage * 100);
  };

  const calculateFinalScore = (timeLeft) => {
    const timeBonus = calculateTimeBonus(timeLeft);
    return baseScore + timeBonus;
  };

  const resetTimerAndScore = () => {
    setTimeLimit(30);
    setTimeLeft(30);
    setCurrentScore(TIMER_CONFIGS[30].baseScore);
  };

  const hardReset = () => {
    setPlayers([]);
    setScores([]);
    setCurrentPlayerIndex(0);
    setCurrentQuestionIndex(0);
    setNumberOfQuestions(3);
    setSelectedPack(null);
    setTimeLimit(30);
    setTimeLeft(30);
    setCurrentScore(0);
    setPerformingDare(false);
    setGameInProgress(false);
    setUsedQuestions({});
    
    // Reset dare streaks
    setDareStreaks([]);
    
    setPendingDares([]);
    setQuestions([]);
    setCurrentQuestion(null);
    
    // Reset multiplayer state
    setIsMultiplayer(false);
    setSpectatorMode(false);
    setDareVotes({});
    setLastSyncTime(0);
    setDareProcessingComplete(false);
    setIsProcessingDareVotes(false);
    lastProcessedDareRef.current = null;
    turnTransitionInProgressRef.current = false;
  };

  const softReset = () => {
    setCurrentPlayerIndex(0);
    setCurrentQuestionIndex(0);
    setScores(new Array(players.length).fill(0));
    
    // Reset dare streaks but keep players
    if (players.length > 0) {
      setDareStreaks(new Array(players.length).fill(0));
    }
    
    resetTimerAndScore();
    setPerformingDare(false);
    setGameInProgress(false);
    
    setPendingDares([]);
    setCurrentQuestion(questions[0] || null);
    
    if (isMultiplayer) {
      const myPlayerId = firebase?.playerId || firebase?.user?.uid;
      const isMyTurn = myPlayerId === firebase?.gameState?.currentPlayerId;
      setSpectatorMode(!isMyTurn);
      setDareVotes({});
      setDareProcessingComplete(false);
      setIsProcessingDareVotes(false);
      lastProcessedDareRef.current = null;
      turnTransitionInProgressRef.current = false;
    }
  };

  const resetGame = async (options = { resetQuestions: true, resetPlayers: false }) => {
    if (options.resetPlayers) {
      hardReset();
    } else {
      softReset();
    }

    if (options.resetQuestions) {
      try {
        const keys = await AsyncStorage.getAllKeys();
        const usedQuestionKeys = keys.filter(key => key.endsWith('_used'));
        const allUsedQuestions = {};
        
        for (const key of usedQuestionKeys) {
          const usedQuestionsForPack = await AsyncStorage.getItem(key);
          if (usedQuestionsForPack) {
            allUsedQuestions[key] = JSON.parse(usedQuestionsForPack);
          }
        }
        setUsedQuestions(allUsedQuestions);
        setQuestions([]);
        setCurrentQuestion(null);
      } catch (error) {
        console.error('Error resetting questions:', error);
        setUsedQuestions({});
      }
    }
    
    // Reset state in Firebase if in multiplayer mode
    if (isMultiplayer && firebase && firebase.isHost && firebase.updateGameState) {
      try {
        await firebase.updateGameState({
          gameStatus: 'waiting',
          currentQuestionIndex: 0
        });
        
        if (firebase.players && firebase.updatePlayerData) {
          Object.keys(firebase.players).forEach(async playerId => {
            await firebase.updatePlayerData({
              id: playerId,
              score: 0
            });
          });
        }
      } catch (error) {
        console.error('Error resetting Firebase game state:', error);
      }
    }
  };

  const addPlayer = (playerName) => {
    const newPlayer = { name: playerName.trim() };
    setPlayers(prevPlayers => [...prevPlayers, newPlayer]);
  };

  const removePlayer = (index) => {
    setPlayers(prev => prev.filter((_, i) => i !== index));
  };

  // Start multiplayer game session
  const startMultiplayerGame = (isHost = false) => {
    setIsMultiplayer(true);
    setSpectatorMode(!isHost);
    setGameInProgress(true);
      
    if (isHost && firebase && firebase.updateGameState) {
      firebase.updateGameState({
        gameStatus: 'waiting',
        currentQuestionIndex: 0,
        gameSettings: {
          timeLimit: timeLimit,
          rounds: numberOfQuestions
        }
      });
    }
  };

  // Context value
  const value = {
    // Core state
    players,
    setPlayers,
    scores,
    setScores,
    currentPlayerIndex,
    setCurrentPlayerIndex,
    currentQuestionIndex,
    setCurrentQuestionIndex,
    numberOfQuestions,
    setNumberOfQuestions,
    selectedPack,
    setSelectedPack,
    timeLimit,
    setTimeLimit,
    timeLeft,
    setTimeLeft,
    baseScore,
    setBaseScore,
    currentScore,
    setCurrentScore,
    performingDare,
    setPerformingDare,
    usedQuestions,
    setUsedQuestions,
    gameInProgress,
    setGameInProgress,
    questions,
    setQuestions,
    currentQuestion,
    setCurrentQuestion,
    pendingDares,
    setPendingDares,
    
    // Dynamic dare scoring
    dareStreaks,
    setDareStreaks,
    calculateDarePoints,
    updateDareStreak,
    resetDareStreak,
    getDareStreakInfo,
    
    // Multiplayer
    isMultiplayer,
    setIsMultiplayer,
    spectatorMode,
    setSpectatorMode,
    dareVotes,
    dareProcessingComplete,
    setDareProcessingComplete,
    
    // Functions
    addPlayer,
    removePlayer,
    resetGame,
    hardReset,
    softReset,
    resetTimerAndScore,
    calculateFinalScore,
    TIMER_CONFIGS,
    updateTimeConfig,
    addPendingDare,
    updatePendingDareStatus,
    
    // Multiplayer functions
    startMultiplayerGame,
    nextMultiplayerTurn,
    voteDareCompletion,
    processPendingDareVotes,
    updateScoresMultiplayer
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
};

export default GameProvider;

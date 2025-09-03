import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigation } from '@react-navigation/native';
import { useFirebase } from './FirebaseContext';
import { useGame } from '../GameContext';
import { Alert, Platform, ToastAndroid, BackHandler } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

const MultiplayerGameFlow = () => {
  const navigation = useNavigation();
  const firebase = useFirebase();
  const gameContext = useGame();
  
  // Track navigation and state
  const navigationInProgress = useRef(false);
  const dareCompleteProcessedRef = useRef(null);
  const turnTransitionInProgressRef = useRef(false);
  const lastProcessedGameStateRef = useRef(null);
  const lastProcessedCountdownRef = useRef(null);
  const lastSyncedDataRef = useRef(null);
  const gameEndProcessedRef = useRef(false);
  
  // State for app behavior 
  const [isGameActive, setIsGameActive] = useState(false);
  
  // Extract key props from contexts with fallbacks
  const isHost = firebase?.isHost || false;
  const user = firebase?.user;
  const players = firebase?.players || {};
  const gameState = firebase?.gameState;
  const questions = gameContext?.questions || [];
  const currentQuestionIndex = gameContext?.currentQuestionIndex || 0;

  // Reset all refs when game ends or room changes to prevent resource accumulation
  useEffect(() => {
    if (!firebase.currentRoom || gameState?.gameStatus === 'waiting') {
      navigationInProgress.current = false;
      dareCompleteProcessedRef.current = null;
      turnTransitionInProgressRef.current = false;
      lastProcessedGameStateRef.current = null;
      lastProcessedCountdownRef.current = null;
      lastSyncedDataRef.current = null;
      gameEndProcessedRef.current = false;
      setIsGameActive(false);
    }
  }, [firebase.currentRoom, gameState?.gameStatus]);
  
  // Android-specific back button handling during active games
  useFocusEffect(
    React.useCallback(() => {
      if (Platform.OS !== 'android' || !isGameActive) return;
      
      const onBackPress = () => {
        Alert.alert(
          "Leave Game?",
          "Are you sure you want to leave this multiplayer game?",
          [
            { text: "Stay", style: "cancel" },
            { 
              text: "Leave", 
              style: "destructive",
              onPress: () => {
                if (firebase && firebase.leaveRoom) {
                  firebase.leaveRoom();
                }
                navigation.navigate('Home');
              }
            }
          ]
        );
        return true;
      };
      
      BackHandler.addEventListener('hardwareBackPress', onBackPress);
      
      return () => {
        BackHandler.removeEventListener('hardwareBackPress', onBackPress);
      };
    }, [isGameActive, navigation, firebase])
  );
  
  // Sync player data with game context
  const syncPlayersWithGame = useCallback(() => {
    if (!firebase?.players || !gameContext.setPlayers || !gameContext.setScores) return;
    
    try {
      const playerData = Object.entries(firebase.players);
      if (playerData.length === 0) return;
      
      // Generate a signature of the current data
      const playerNames = playerData.map(([_, player]) => player.name);
      const playerScores = playerData.map(([_, player]) => player.score || 0);
      const dataSignature = JSON.stringify({ names: playerNames, scores: playerScores });
      
      // Skip update if data hasn't changed
      if (lastSyncedDataRef.current === dataSignature) {
        return;
      }
      
      gameContext.setPlayers(playerNames);
      gameContext.setScores(playerScores);
      lastSyncedDataRef.current = dataSignature;
    } catch (error) {
      console.error('[GameFlow] Error syncing players:', error.message);
    }
  }, [firebase?.players, gameContext]);
  
  // Immediate player sync
  useEffect(() => {
    syncPlayersWithGame();
  }, [syncPlayersWithGame, firebase?.players]);
  
  // Function to determine the next player in rotation
  const determineNextPlayer = useCallback(() => {
    if (!firebase?.players || !gameState?.currentPlayerId) {
      return null;
    }
    
    const playerIds = Object.keys(firebase.players);
    
    if (playerIds.length <= 1) {
      return playerIds[0];
    }
    
    const currentIndex = playerIds.indexOf(gameState.currentPlayerId);
    
    if (currentIndex === -1) {
      return playerIds[0]; // Fallback to first player
    }
    
    const nextIndex = (currentIndex + 1) % playerIds.length;
    return playerIds[nextIndex];
  }, [firebase?.players, gameState?.currentPlayerId]);
  
  // Handle turn transition
  const handleTurnTransition = useCallback(async (nextPlayerId) => {
    if (!isHost || !firebase?.updateGameState || !nextPlayerId) return;
    
    // Prevent duplicate transitions
    if (turnTransitionInProgressRef.current) return;
    turnTransitionInProgressRef.current = true;
    
    try {
      const updateData = {
        currentPlayerId: nextPlayerId,
        performingDare: false,
        currentDarePlayerId: null,
        dareVotes: {}
      };
      
      await firebase.updateGameState(updateData);
      turnTransitionInProgressRef.current = false;
      
    } catch (error) {
      turnTransitionInProgressRef.current = false;
      console.error('[GameFlow] Turn transition error:', error.message);
    }
  }, [firebase, isHost]);
  
  // Monitor game state changes
  useEffect(() => {
    if (!gameState || !firebase.currentRoom) return;
    
    // Create signature including important state elements
    const gameStateSignature = JSON.stringify({
      status: gameState.gameStatus,
      question: gameState.currentQuestionIndex,
      player: gameState.currentPlayerId,
      dare: gameState.performingDare,
      darePlayer: gameState.currentDarePlayerId,
      pack: gameState.gameData?.packName,
      finishing: gameState.gameFinishing
    });
    
    // Skip processing if we've already processed this state
    if (lastProcessedGameStateRef.current === gameStateSignature) {
      return;
    }
    
    lastProcessedGameStateRef.current = gameStateSignature;
    
    // Sync pack information
    if (gameState.gameData?.packName && gameContext.setSelectedPack) {
      gameContext.setSelectedPack(gameState.gameData.packName);
    }
    
    // Update game active state
    setIsGameActive(gameState.gameStatus === 'playing');
    
    // Process changes in playing state
    if (gameState.gameStatus === 'playing') {
      // Update question index
      if (gameState.currentQuestionIndex !== undefined && 
          gameContext.setCurrentQuestionIndex &&
          gameState.currentQuestionIndex !== gameContext.currentQuestionIndex) {
        
        gameContext.setCurrentQuestionIndex(gameState.currentQuestionIndex);
        
        // Also update current question if available
        if (gameState.gameData?.questions?.[gameState.currentQuestionIndex] && 
            gameContext.setCurrentQuestion) {
          gameContext.setCurrentQuestion(
            gameState.gameData.questions[gameState.currentQuestionIndex]
          );
        }
      }
      
      // Update spectator mode
      if (gameState.currentPlayerId && user && gameContext.setSpectatorMode) {
        const isMyTurn = user.uid === gameState.currentPlayerId;
        gameContext.setSpectatorMode(!isMyTurn);
      }
      
      // Update dare state
      if (gameState.performingDare !== undefined && 
          gameState.performingDare !== gameContext.performingDare && 
          gameContext.setPerformingDare) {
        gameContext.setPerformingDare(gameState.performingDare);
      }
    }
    
    // Handle finished state
    if (gameState.gameStatus === 'finished' && !navigationInProgress.current && !gameEndProcessedRef.current) {
      gameEndProcessedRef.current = true;
      handleGameEnd();
    }
  }, [gameState, firebase.currentRoom, gameContext, user?.uid]);
  
  // Monitor countdown state
  useEffect(() => {
    if (!gameState?.countdown || !firebase.currentRoom) return;
    
    // Create countdown signature 
    const countdownSignature = JSON.stringify({
      value: gameState.countdown.value,
      inProgress: gameState.countdown.inProgress,
      startTimestamp: gameState.countdown.startTimestamp
    });
    
    // Skip if already processed
    if (lastProcessedCountdownRef.current === countdownSignature) {
      return;
    }
    
    lastProcessedCountdownRef.current = countdownSignature;
    
    // Process countdown state
    if (gameState.countdown.inProgress) {
      // If host, ensure we have a first player selected
      if (isHost && !gameState.currentPlayerId && Object.keys(players).length > 0) {
        // Choose the first player who isn't the host
        const nonHostPlayer = Object.entries(players).find(([id, player]) => !player.isHost);
        const firstPlayerId = nonHostPlayer ? nonHostPlayer[0] : Object.keys(players)[0];
        
        // Set the first player
        if (firstPlayerId && firebase.updateGameState) {
          firebase.updateGameState({
            currentPlayerId: firstPlayerId
          }).catch(err => console.error('[GameFlow] Error setting first player:', err.message));
        }
      }
    }
  }, [gameState?.countdown, firebase, isHost, players]);
  
  // Handle game end
  const handleGameEnd = useCallback(() => {
    if (!firebase || !players || navigationInProgress.current) return;
    
    navigationInProgress.current = true;
    
    try {
      // Convert player data to the format expected by WinnerTransition/Results
      const playerData = Object.entries(players).map(([id, player]) => ({
        player: player.name,
        name: player.name,
        score: player.score || 0,
        id
      }));
      
      // Sort by score descending for proper winner ranking
      playerData.sort((a, b) => b.score - a.score);
      
      // Extract pack information from all possible sources
      const packName = gameState?.gameData?.packDisplayName || 
                      gameState?.gameData?.packName || 
                      gameState?.gameData?.packId ||
                      "Entertainment";
      
      const packStats = {
        packName: packName,
        name: packName,
        packId: gameState?.gameData?.packId || packName,
        packDisplayName: packName,
        selectedPack: packName
      };
      
      setIsGameActive(false);
      
      // Android-specific notification
      if (Platform.OS === 'android') {
        ToastAndroid.show('Game complete!', ToastAndroid.SHORT);
      }
      
      // Navigate to results
      setTimeout(() => {
        navigation.navigate('WinnerTransition', {
          playerData,
          packStats,
          packName,
          selectedPack: packName,
          isMultiplayer: true,
          timestamp: Date.now(),
          gameMode: gameState?.gameData?.gameMode || 'TriviaDare',
          trackingData: {
            gameMode: gameState?.gameData?.gameMode || 'TriviaDare',
            packName: packName,
            isMultiplayer: true,
            playersCount: playerData.length,
            questionsCompleted: gameState?.currentQuestionIndex || 0
          }
        });
        
        navigationInProgress.current = false;
        gameEndProcessedRef.current = false;
      }, 150);
      
    } catch (error) {
      console.error('[GameFlow] Game end error:', error.message);
      navigationInProgress.current = false;
      gameEndProcessedRef.current = false;
      navigation.navigate('Home');
    }
  }, [firebase, players, gameState, navigation]);
  
  // Advance to next question
  const advanceToNextQuestion = useCallback(() => {
    if (!firebase?.updateGameState || !gameState) {
      return;
    }
    
    // Allow either HOST or CURRENT PLAYER to update
    const isCurrentPlayer = user?.uid === gameState?.currentPlayerId;
    const canUpdateGameState = isHost || isCurrentPlayer;
    
    if (!canUpdateGameState) {
      return;
    }
    
    // Enhanced bounds checking
    const currentIndex = gameState.currentQuestionIndex || 0;
    const nextIndex = currentIndex + 1;
    const totalQuestions = gameState.gameData?.questions?.length || 0;
    
    // Check if there are more questions
    if (totalQuestions > 0 && nextIndex < totalQuestions && !gameState.gameFinishing) {
      // Determine next player
      const nextPlayerId = determineNextPlayer();
      
      if (!nextPlayerId) {
        console.error('[GameFlow] Could not determine next player');
        return;
      }
      
      const updateData = {
        currentQuestionIndex: nextIndex,
        currentPlayerId: nextPlayerId,
        performingDare: false,
        currentDarePlayerId: null,
        dareVotes: {}
      };
      
      firebase.updateGameState(updateData).catch(err => {
        console.error('[GameFlow] Advancement failed:', err.message);
        setTimeout(() => {
          firebase.updateGameState(updateData).catch(retryErr => {
            console.error('[GameFlow] Retry failed:', retryErr.message);
          });
        }, 200);
      });
    } else {
      // Game ending
      if (gameState.gameStatus === 'finished') {
        return;
      }
      
      // End the game
      const endGameData = {
        gameStatus: 'finished',
        finishedAt: new Date().toISOString(),
        gameFinishing: true,
        currentQuestionIndex: Math.min(currentIndex, totalQuestions - 1),
        finishReason: nextIndex >= totalQuestions ? 'questions_completed' : 'game_ending'
      };
      
      firebase.updateGameState(endGameData).catch(err => {
        console.error('[GameFlow] Game end error:', err.message);
      });
    }
  }, [firebase, isHost, user?.uid, gameState, determineNextPlayer]);
  
  // Handle dare completion
  const handleDareCompletion = useCallback((dareCompleted) => {
    advanceToNextQuestion();
  }, [advanceToNextQuestion]);
  
  // Handle showing dare to all players
  const handleShowDareToAll = useCallback(async () => {
    if (!isHost && !gameState?.currentPlayerId === user?.uid) {
      console.error('[GameFlow] Cannot show dare: Not authorized');
      return;
    }
    
    try {
      // Generate and set the dare
      if (firebase.generateAndSetDare) {
        await firebase.generateAndSetDare();
      }
      
      // Update game state to show dare mode for everyone
      const updateData = {
        performingDare: true,
        currentDarePlayerId: gameState?.currentPlayerId,
        dareVotes: {}
      };
      
      await firebase.updateGameState(updateData);
      
    } catch (error) {
      console.error('[GameFlow] Error showing dare:', error.message);
    }
  }, [firebase, isHost, gameState?.currentPlayerId, user?.uid]);
  
  // Expose methods for other components
  useEffect(() => {
    if (typeof global !== 'undefined') {
      global.multiplayerGameFlow = {
        endGame: handleGameEnd,
        nextTurn: () => {
          const nextPlayerId = determineNextPlayer();
          if (nextPlayerId) {
            handleTurnTransition(nextPlayerId);
          }
        },
        syncPlayers: syncPlayersWithGame,
        nextQuestion: advanceToNextQuestion,
        handleDareCompletion: handleDareCompletion,
        showDareToAll: handleShowDareToAll,
        resetState: () => {
          navigationInProgress.current = false;
          dareCompleteProcessedRef.current = null;
          turnTransitionInProgressRef.current = false;
          lastProcessedGameStateRef.current = null;
          lastProcessedCountdownRef.current = null;
          lastSyncedDataRef.current = null;
          gameEndProcessedRef.current = false;
          setIsGameActive(false);
        }
      };
    }
    
    return () => {
      if (typeof global !== 'undefined' && global.multiplayerGameFlow) {
        delete global.multiplayerGameFlow;
      }
    };
  }, [handleGameEnd, determineNextPlayer, handleTurnTransition, syncPlayersWithGame, 
       advanceToNextQuestion, handleDareCompletion, handleShowDareToAll]);

  // Component cleanup
  useEffect(() => {
    return () => {
      navigationInProgress.current = false;
      turnTransitionInProgressRef.current = false;
      gameEndProcessedRef.current = false;
      dareCompleteProcessedRef.current = null;
      lastProcessedGameStateRef.current = null;
      lastProcessedCountdownRef.current = null;
      lastSyncedDataRef.current = null;
      
      if (typeof global !== 'undefined' && global.multiplayerGameFlow) {
        delete global.multiplayerGameFlow;
      }
    };
  }, []);
  
  // Monitor for disconnected players
  useEffect(() => {
    if (!isHost || !firebase || !players) return;
    
    const disconnectedPlayers = Object.entries(players)
      .filter(([_, player]) => player.isConnected === false)
      .map(([id, player]) => ({id, name: player.name}));
    
    if (disconnectedPlayers.length > 0) {
      // Check if current player is disconnected
      if (gameState?.currentPlayerId) {
        const currentPlayerDisconnected = disconnectedPlayers
          .some(p => p.id === gameState.currentPlayerId);
        
        // If current player is disconnected, move to next player
        if (currentPlayerDisconnected && !turnTransitionInProgressRef.current) {
          const nextPlayerId = determineNextPlayer();
          if (nextPlayerId) {
            handleTurnTransition(nextPlayerId);
          }
        }
      }
    }
  }, [players, isHost, firebase, gameState?.currentPlayerId, determineNextPlayer, handleTurnTransition]);
  
  // Monitor for game completion
  useEffect(() => {
    if (!isHost || !firebase || !gameState || gameState.gameStatus !== 'playing') return;
    
    const currentIndex = gameState.currentQuestionIndex || 0;
    const totalQuestions = gameState.gameData?.questions?.length || 0;
    const isAtLastQuestion = currentIndex >= (totalQuestions - 1);
    
    // If we're at the last question and not already finishing
    if (isAtLastQuestion && !gameState.gameFinishing && !navigationInProgress.current) {
      if (firebase.updateGameState) {
        firebase.updateGameState({
          gameFinishing: true
        }).catch(err => {
          console.error('[GameFlow] Error setting finish flag:', err.message);
        });
      }
    }
    
    // If we've exceeded the bounds, immediately end the game
    if (currentIndex >= totalQuestions && totalQuestions > 0 && gameState.gameStatus === 'playing') {
      firebase.updateGameState({
        gameStatus: 'finished',
        finishedAt: new Date().toISOString(),
        gameFinishing: true,
        currentQuestionIndex: totalQuestions - 1,
        finishReason: 'bounds_exceeded'
      }).catch(err => {
        console.error('[GameFlow] Force end error:', err.message);
      });
    }
  }, [gameState?.currentQuestionIndex, gameState?.gameData?.questions, gameState?.gameStatus, gameState?.gameFinishing, isHost, firebase]);
  
  return null;
};
  
export default React.memo(MultiplayerGameFlow);
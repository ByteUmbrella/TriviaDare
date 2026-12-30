import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Alert, Platform, ToastAndroid, BackHandler } from 'react-native';
import { useFirebase } from './FirebaseContext';
import { useGame } from '../GameContext';

const isLiveTvRoomData = (gameState, firebase) =>
  Boolean(
    firebase?.isLiveTvRoom ||
      gameState?.roomType === 'live_tv' ||
      gameState?.isLiveTvRoom === true ||
      gameState?.hostId === 'mc_laptop_host'
  );

const MultiplayerGameFlow = () => {
  const navigation = useNavigation();
  const firebase = useFirebase();
  const gameContext = useGame();

  const navigationInProgress = useRef(false);
  const dareCompleteProcessedRef = useRef(null);
  const turnTransitionInProgressRef = useRef(false);
  const lastProcessedGameStateRef = useRef(null);
  const lastProcessedCountdownRef = useRef(null);
  const lastSyncedDataRef = useRef(null);
  const gameEndProcessedRef = useRef(false);
  const gameEndTimerRef = useRef(null);

  const [isGameActive, setIsGameActive] = useState(false);

  const user = firebase?.user;
  const myPlayerId = firebase?.playerId || user?.uid;
  const players = firebase?.players || {};
  const gameState = firebase?.gameState;
  const currentQuestionIndex = gameContext?.currentQuestionIndex || 0;

  const isLiveTvRoom = isLiveTvRoomData(gameState, firebase);

  const isHost = Boolean(
    !isLiveTvRoom &&
      (gameState?.hostId && myPlayerId
        ? gameState.hostId === myPlayerId
        : firebase?.isHost)
  );

  const playersRef = useRef(players);
  const gameStateRef = useRef(gameState);
  const firebaseRef = useRef(firebase);
  const myPlayerIdRef = useRef(myPlayerId);
  const isLiveTvRoomRef = useRef(isLiveTvRoom);

  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    firebaseRef.current = firebase;
  }, [firebase]);

  useEffect(() => {
    myPlayerIdRef.current = myPlayerId;
  }, [myPlayerId]);

  useEffect(() => {
    isLiveTvRoomRef.current = isLiveTvRoom;
  }, [isLiveTvRoom]);

  const resetFlowState = useCallback(() => {
    if (gameEndTimerRef.current) {
      clearTimeout(gameEndTimerRef.current);
      gameEndTimerRef.current = null;
    }
    navigationInProgress.current = false;
    dareCompleteProcessedRef.current = null;
    turnTransitionInProgressRef.current = false;
    lastProcessedGameStateRef.current = null;
    lastProcessedCountdownRef.current = null;
    lastSyncedDataRef.current = null;
    gameEndProcessedRef.current = false;
    setIsGameActive(false);
  }, []);

  useEffect(() => {
    if (!firebase?.currentRoom || gameState?.gameStatus === 'waiting') {
      resetFlowState();
    }
  }, [firebase?.currentRoom, gameState?.gameStatus, resetFlowState]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android' || !isGameActive) return undefined;

      const onBackPress = () => {
        Alert.alert(
          'Leave Game?',
          'Are you sure you want to leave this multiplayer game?',
          [
            { text: 'Stay', style: 'cancel' },
            {
              text: 'Leave',
              style: 'destructive',
              onPress: () => {
                firebaseRef.current?.leaveRoom?.().catch(() => {});
                navigation.navigate('Home');
              },
            },
          ]
        );
        return true;
      };

      const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => {
        if (sub && typeof sub.remove === 'function') {
          sub.remove();
        } else if (typeof BackHandler.removeEventListener === 'function') {
          BackHandler.removeEventListener('hardwareBackPress', onBackPress);
        }
      };
    }, [isGameActive, navigation])
  );

  const syncPlayersWithGame = useCallback(() => {
    if (!firebase?.players || !gameContext?.setPlayers || !gameContext?.setScores) return;

    try {
      const playerData = Object.entries(firebase.players);
      if (playerData.length === 0) return;

      const playerNames = playerData.map(([, player]) => player.name);
      const playerScores = playerData.map(([, player]) => player.score || 0);
      const dataSignature = JSON.stringify({ names: playerNames, scores: playerScores });

      if (lastSyncedDataRef.current === dataSignature) {
        return;
      }

      gameContext.setPlayers(playerNames);
      gameContext.setScores(playerScores);
      lastSyncedDataRef.current = dataSignature;
    } catch {
      // Ignore transient sync errors
    }
  }, [firebase?.players, gameContext]);

  useEffect(() => {
    syncPlayersWithGame();
  }, [syncPlayersWithGame]);

  const determineNextPlayer = useCallback(() => {
    const currentPlayers = playersRef.current || {};
    const currentState = gameStateRef.current;
    const playerIds = Object.keys(currentPlayers);
    if (playerIds.length === 0) return null;
    if (playerIds.length === 1) return playerIds[0];

    if (!currentState?.currentPlayerId) {
      return playerIds[Math.floor(Math.random() * playerIds.length)];
    }

    const currentIndex = playerIds.indexOf(currentState.currentPlayerId);
    if (currentIndex === -1) return playerIds[0];

    const nextIndex = (currentIndex + 1) % playerIds.length;
    return playerIds[nextIndex];
  }, []);

  const handleTurnTransition = useCallback(async (nextPlayerId) => {
    if (!isHost || isLiveTvRoomRef.current || !firebaseRef.current?.updateGameState || !nextPlayerId) return;
    if (turnTransitionInProgressRef.current) return;

    turnTransitionInProgressRef.current = true;
    try {
      await firebaseRef.current.updateGameState({
        currentPlayerId: nextPlayerId,
        performingDare: false,
        currentDarePlayerId: null,
        dareVotes: null,
      });
    } finally {
      turnTransitionInProgressRef.current = false;
    }
  }, [isHost]);

  const advanceToNextPlayer = useCallback(() => {
    const currentState = gameStateRef.current;
    const activePlayerId = myPlayerIdRef.current;
    if (!firebaseRef.current?.updateGameState || !currentState || isLiveTvRoomRef.current) return;

    const isCurrentPlayer = Boolean(activePlayerId && activePlayerId === currentState.currentPlayerId);
    if (!isHost && !isCurrentPlayer) return;

    const nextPlayerId = determineNextPlayer();
    if (!nextPlayerId) return;

    firebaseRef.current
      .updateGameState({
        currentPlayerId: nextPlayerId,
        performingDare: false,
        currentDarePlayerId: null,
        dareVotes: null,
      })
      .catch(() => {});
  }, [isHost, determineNextPlayer]);

  const advanceToNextQuestion = useCallback(() => {
    const currentState = gameStateRef.current;
    const activePlayerId = myPlayerIdRef.current;
    if (!firebaseRef.current?.updateGameState || !currentState || isLiveTvRoomRef.current) return;

    const isCurrentPlayer = Boolean(activePlayerId && activePlayerId === currentState.currentPlayerId);
    if (!isHost && !isCurrentPlayer) return;

    const currentIndex = currentState.currentQuestionIndex || 0;
    const nextIndex = currentIndex + 1;
    const totalQuestions = currentState.gameData?.questions?.length || 0;

    if (totalQuestions > 0 && nextIndex < totalQuestions && !currentState.gameFinishing) {
      const nextPlayerId = determineNextPlayer();

      firebaseRef.current
        .updateGameState({
          currentQuestionIndex: nextIndex,
          currentPlayerId: nextPlayerId,
          performingDare: false,
          currentDarePlayerId: null,
          dareVotes: null,
        })
        .catch(() => {});
    } else {
      if (currentState.gameStatus === 'finished') return;

      firebaseRef.current
        .updateGameState({
          gameStatus: 'finished',
          finishedAt: new Date().toISOString(),
          gameFinishing: true,
          currentQuestionIndex: totalQuestions > 0 ? Math.min(currentIndex, totalQuestions - 1) : 0,
          finishReason: nextIndex >= totalQuestions ? 'questions_completed' : 'game_ending',
        })
        .catch(() => {});
    }
  }, [isHost, determineNextPlayer]);

  const handlePlayerAnswer = useCallback(() => {
    const currentState = gameStateRef.current;
    if (!currentState || isLiveTvRoomRef.current) return;

    const playerIds = Object.keys(playersRef.current || {});
    const currentPlayerIndex = playerIds.indexOf(currentState.currentPlayerId);
    const isLastPlayerInRound =
      playerIds.length > 0 && currentPlayerIndex === playerIds.length - 1;

    if (isLastPlayerInRound) {
      advanceToNextQuestion();
    } else {
      advanceToNextPlayer();
    }
  }, [advanceToNextPlayer, advanceToNextQuestion]);

  const handleGameEnd = useCallback(() => {
    if (!firebaseRef.current || navigationInProgress.current) return;

    navigationInProgress.current = true;
    if (gameEndTimerRef.current) {
      clearTimeout(gameEndTimerRef.current);
      gameEndTimerRef.current = null;
    }

    try {
      const latestPlayers = playersRef.current || {};
      const latestState = gameStateRef.current || {};
      const liveTv = isLiveTvRoomRef.current;

      const playerData = Object.entries(latestPlayers).map(([id, player]) => ({
        player: player.name,
        name: player.name,
        score: player.score || 0,
        id,
      }));

      playerData.sort((a, b) => b.score - a.score);

      const packName =
        latestState?.gameData?.packDisplayName ||
        latestState?.gameData?.packName ||
        latestState?.gameData?.packId ||
        'Entertainment';

      const packStats = {
        packName,
        name: packName,
        packId: latestState?.gameData?.packId || packName,
        packDisplayName: packName,
        selectedPack: packName,
      };

      setIsGameActive(false);

      if (Platform.OS === 'android') {
        ToastAndroid.show('Game complete!', ToastAndroid.SHORT);
      }

      gameEndTimerRef.current = setTimeout(() => {
        gameEndTimerRef.current = null;
        try {
          navigation.navigate('WinnerTransition', {
            playerData,
            packStats,
            packName,
            selectedPack: packName,
            isMultiplayer: true,
            isLiveTv: liveTv,
            timestamp: Date.now(),
            gameMode: latestState?.gameData?.gameMode || (liveTv ? 'TriviaDARE' : 'TriviaONLY'),
            trackingData: {
              gameMode: latestState?.gameData?.gameMode || (liveTv ? 'TriviaDARE' : 'TriviaONLY'),
              packName,
              isMultiplayer: true,
              isLiveTv: liveTv,
              playersCount: playerData.length,
              questionsCompleted: latestState?.currentQuestionIndex || 0,
            },
          });
        } finally {
          navigationInProgress.current = false;
          gameEndProcessedRef.current = false;
        }
      }, 150);
    } catch {
      navigationInProgress.current = false;
      gameEndProcessedRef.current = false;
      navigation.navigate('Home');
    }
  }, [navigation]);

  useEffect(() => {
    if (!gameState || !firebase?.currentRoom) return;

    const gameStateSignature = JSON.stringify({
      status: gameState.gameStatus,
      question: gameState.currentQuestionIndex,
      player: gameState.currentPlayerId,
      dare: gameState.performingDare,
      darePlayer: gameState.currentDarePlayerId,
      pack: gameState.gameData?.packName,
      finishing: gameState.gameFinishing,
      roomType: gameState.roomType || null,
    });

    if (lastProcessedGameStateRef.current === gameStateSignature) {
      return;
    }

    lastProcessedGameStateRef.current = gameStateSignature;

    if (gameState.gameData?.packName && gameContext?.setSelectedPack) {
      gameContext.setSelectedPack(gameState.gameData.packName);
    }

    setIsGameActive(gameState.gameStatus === 'playing');

    if (gameState.gameStatus === 'playing') {
      if (
        gameState.currentQuestionIndex !== undefined &&
        gameContext?.setCurrentQuestionIndex &&
        gameState.currentQuestionIndex !== currentQuestionIndex
      ) {
        gameContext.setCurrentQuestionIndex(gameState.currentQuestionIndex);

        if (
          gameState.gameData?.questions?.[gameState.currentQuestionIndex] &&
          gameContext?.setCurrentQuestion
        ) {
          gameContext.setCurrentQuestion(
            gameState.gameData.questions[gameState.currentQuestionIndex]
          );
        }
      }

      if (gameState.currentPlayerId && myPlayerId && gameContext?.setSpectatorMode) {
        gameContext.setSpectatorMode(myPlayerId !== gameState.currentPlayerId);
      }

      if (
        gameState.performingDare !== undefined &&
        gameState.performingDare !== gameContext?.performingDare &&
        gameContext?.setPerformingDare
      ) {
        gameContext.setPerformingDare(gameState.performingDare);
      }
    }

    if (
      gameState.gameStatus === 'finished' &&
      !navigationInProgress.current &&
      !gameEndProcessedRef.current
    ) {
      gameEndProcessedRef.current = true;
      handleGameEnd();
    }
  }, [
    gameState,
    firebase?.currentRoom,
    gameContext,
    currentQuestionIndex,
    myPlayerId,
    handleGameEnd,
  ]);

  useEffect(() => {
    if (!gameState?.countdown || !firebase?.currentRoom || isLiveTvRoom) return;

    const countdownSignature = JSON.stringify({
      value: gameState.countdown.value,
      inProgress: gameState.countdown.inProgress,
      startTimestamp: gameState.countdown.startTimestamp,
    });

    if (lastProcessedCountdownRef.current === countdownSignature) {
      return;
    }

    lastProcessedCountdownRef.current = countdownSignature;

    if (gameState.countdown.inProgress) {
      const playerKeys = Object.keys(players);
      if (isHost && !gameState.currentPlayerId && playerKeys.length > 0) {
        const randomIndex = Math.floor(Math.random() * playerKeys.length);
        const firstPlayerId = playerKeys[randomIndex];

        if (firstPlayerId && firebaseRef.current?.updateGameState) {
          firebaseRef.current
            .updateGameState({ currentPlayerId: firstPlayerId })
            .catch(() => {});
        }
      }
    }
  }, [gameState?.countdown, firebase?.currentRoom, isLiveTvRoom, isHost, players]);

  const handleDareCompletion = useCallback(() => {
    if (isLiveTvRoomRef.current) return;
    advanceToNextQuestion();
  }, [advanceToNextQuestion]);

  const handleShowDareToAll = useCallback(async () => {
    const currentState = gameStateRef.current;
    const activePlayerId = myPlayerIdRef.current;
    const liveTv = isLiveTvRoomRef.current;

    // Remote multiplayer rooms are TriviaONLY (no dares)
    if (!liveTv && currentState?.gameData?.gameMode !== 'TriviaDARE') {
      return;
    }

    const isCurrentPlayer = Boolean(
      activePlayerId && currentState?.currentPlayerId === activePlayerId
    );
    if (!liveTv && !isHost && !isCurrentPlayer) return;

    try {
      if (firebaseRef.current?.generateAndSetDare) {
        await firebaseRef.current.generateAndSetDare();
      }

      await firebaseRef.current?.updateGameState?.({
        performingDare: true,
        currentDarePlayerId: currentState?.currentPlayerId || null,
        dareVotes: null,
      });
    } catch {
      // Ignore dare broadcast error
    }
  }, [isHost]);

  useEffect(() => {
    if (typeof global !== 'undefined') {
      global.multiplayerGameFlow = {
        endGame: handleGameEnd,
        nextTurn: advanceToNextPlayer,
        nextPlayer: advanceToNextPlayer,
        nextQuestion: advanceToNextQuestion,
        handlePlayerAnswer,
        handleDareCompletion,
        showDareToAll: handleShowDareToAll,
        resetState: resetFlowState,
      };
    }

    return () => {
      if (gameEndTimerRef.current) {
        clearTimeout(gameEndTimerRef.current);
        gameEndTimerRef.current = null;
      }
      if (typeof global !== 'undefined' && global.multiplayerGameFlow) {
        delete global.multiplayerGameFlow;
      }
    };
  }, [
    handleGameEnd,
    advanceToNextPlayer,
    advanceToNextQuestion,
    handlePlayerAnswer,
    handleDareCompletion,
    handleShowDareToAll,
    resetFlowState,
  ]);

  useEffect(() => {
    if (!isHost || isLiveTvRoom || !firebaseRef.current || !players) return;

    const disconnectedPlayers = Object.entries(players)
      .filter(([, player]) => player.isConnected === false)
      .map(([id, player]) => ({ id, name: player.name }));

    if (disconnectedPlayers.length > 0 && gameState?.currentPlayerId) {
      const currentPlayerDisconnected = disconnectedPlayers.some(
        (p) => p.id === gameState.currentPlayerId
      );

      if (currentPlayerDisconnected && !turnTransitionInProgressRef.current) {
        const nextPlayerId = determineNextPlayer();
        if (nextPlayerId) {
          handleTurnTransition(nextPlayerId);
        }
      }
    }
  }, [players, isHost, isLiveTvRoom, gameState?.currentPlayerId, determineNextPlayer, handleTurnTransition]);

  useEffect(() => {
    if (!isHost || isLiveTvRoom || !firebaseRef.current || !gameState || gameState.gameStatus !== 'playing') {
      return;
    }

    const currentIndex = gameState.currentQuestionIndex || 0;
    const totalQuestions = gameState.gameData?.questions?.length || 0;
    const isAtLastQuestion = totalQuestions > 0 && currentIndex >= totalQuestions - 1;

    if (isAtLastQuestion && !gameState.gameFinishing && !navigationInProgress.current) {
      firebaseRef.current.updateGameState?.({ gameFinishing: true }).catch(() => {});
    }

    if (currentIndex >= totalQuestions && totalQuestions > 0 && gameState.gameStatus === 'playing') {
      firebaseRef.current
        .updateGameState?.({
          gameStatus: 'finished',
          finishedAt: new Date().toISOString(),
          gameFinishing: true,
          currentQuestionIndex: totalQuestions - 1,
          finishReason: 'bounds_exceeded',
        })
        .catch(() => {});
    }
  }, [
    gameState?.currentQuestionIndex,
    gameState?.gameData?.questions,
    gameState?.gameStatus,
    gameState?.gameFinishing,
    isHost,
    isLiveTvRoom,
  ]);

  return null;
};

export default React.memo(MultiplayerGameFlow);

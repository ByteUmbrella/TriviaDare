import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  TextInput,
  Alert,
  ActivityIndicator,
  Platform,
  ToastAndroid,
  Animated,
  Easing,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AntDesign,
  MaterialCommunityIcons,
  FontAwesome,
  MaterialIcons,
} from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useFirebase } from '../../Context/multiplayer/FirebaseContext';
import { useGame, TIMER_CONFIGS } from '../../Context/GameContext';
import { loadPackQuestions } from '../../Context/triviaPacks';
import { notificationManager } from '../../config/NotificationManager';
import GameshowCountdown from '../UI/GameshowCountdown';

const { width, height } = Dimensions.get('window');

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

const MARQUEE_COLORS = [
  ARCADE.gold,
  ARCADE.cyan,
  ARCADE.magenta,
  ARCADE.mint,
];

const GAME_MODES = {
  TriviaDARE: {
    label: 'TriviaDARE',
    description: 'Trivia + Dares (Local Players)',
    icon: 'emoticon-devil',
    color: ARCADE.magenta,
  },
  TriviaONLY: {
    label: 'TriviaONLY',
    description: 'Pure Trivia (Remote OK)',
    icon: 'head-question',
    color: ARCADE.mint,
  },
};

const MAX_PLAYERS = 4;
const MAX_CHALLENGE_PLAYERS = 2;
const REMINDER_COOLDOWN_SEC = 15;

const PLAYER_COLORS = [
  ARCADE.gold,
  ARCADE.cyan,
  ARCADE.mint,
  ARCADE.magenta,
  ARCADE.amber,
  '#A78BFA',
  '#38BDF8',
  '#FB7185',
];

const LobbyScreen = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const firebase = useFirebase();
  const gameContext = useGame();

  const {
    isHost = false,
    isLiveTv: routeIsLiveTv = false,
    roomCode,
    playerName: routePlayerName,
    selectedPack: routeSelectedPack,
    packName: routePackName,
    isChallenge = false,
    autoJoin = false,
  } = route.params || {};

  const isMountedRef = useRef(true);
  const timersRef = useRef([]);
  const pressTimerRef = useRef(null);
  const countdownIntervalRef = useRef(null);
  const reminderCooldownRef = useRef(null);
  const spinLoopRef = useRef(null);
  const reminderPulseRef = useRef(null);
  const syncPerformedRef = useRef(false);
  const hasNavigatedRef = useRef(false);
  const isLeavingRef = useRef(false);
  const hostHealAttemptedRef = useRef(false);
  const lastHandledReminderIdRef = useRef(null);
  const playerAnimRefs = useRef({});
  const knownPlayerIdsRef = useRef(new Set());

  const spinAnim = useRef(new Animated.Value(0)).current;
  const reminderPulseAnim = useRef(new Animated.Value(1)).current;

  const [triviaDareVisible, setTriviaDareVisible] = useState(false);
  const [isHoldingRoomCode, setIsHoldingRoomCode] = useState(false);

  const [editingPlayer, setEditingPlayer] = useState(null);
  const [editedName, setEditedName] = useState('');
  const [isReady, setIsReady] = useState(false);
  const [allPlayersReady, setAllPlayersReady] = useState(false);
  const [isGameStarting, setIsGameStarting] = useState(false);
  const [selectedPackName, setSelectedPackName] = useState(routePackName || '');
  const [selectedPack, setSelectedPack] = useState(routeSelectedPack || null);
  const [showPlayerLimitWarning, setShowPlayerLimitWarning] = useState(false);
  const [countdown, setCountdown] = useState(null);
  const [removedByHost, setRemovedByHost] = useState(false);

  const [reminderCooldown, setReminderCooldown] = useState(0);
  const [isSendingReminder, setIsSendingReminder] = useState(false);
  const [incomingReminderBanner, setIncomingReminderBanner] = useState(null);

  const players = firebase?.players || {};
  const user = firebase?.user;
  const myPlayerId = firebase?.playerId || user?.uid;
  const gameState = firebase?.gameState || {};

  const isLiveTvRoom = Boolean(
    routeIsLiveTv ||
    firebase?.isLiveTvRoom ||
    gameState?.roomType === 'live_tv' ||
    gameState?.isLiveTvRoom === true ||
    gameState?.hostId === 'mc_laptop_host'
  );

  const currentUserIsHost = Boolean(
    !isLiveTvRoom &&
    gameState?.hostId &&
    myPlayerId &&
    gameState.hostId === myPlayerId &&
    players?.[myPlayerId]?.isHost !== false
  );

  const registerTimer = useCallback((fn, ms) => {
    const id = setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      if (isMountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearCountdownInterval = useCallback(() => {
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
  }, []);

  const clearReminderCooldown = useCallback(() => {
    if (reminderCooldownRef.current) {
      clearInterval(reminderCooldownRef.current);
      reminderCooldownRef.current = null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (pressTimerRef.current) {
        clearTimeout(pressTimerRef.current);
        pressTimerRef.current = null;
      }
      clearCountdownInterval();
      clearReminderCooldown();
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
      spinLoopRef.current?.stop();
      reminderPulseRef.current?.stop();
      spinAnim.stopAnimation();
      reminderPulseAnim.stopAnimation();
      Object.values(playerAnimRefs.current).forEach((anim) => {
        anim.translateX.stopAnimation();
        anim.opacity.stopAnimation();
      });
    };
  }, [clearCountdownInterval, clearReminderCooldown, spinAnim, reminderPulseAnim]);

  useEffect(() => {
    hostHealAttemptedRef.current = false;
  }, [firebase?.currentRoom]);

  // Self-heal host entry ONLY for phone-hosted remote rooms (never MC-hosted TV rooms)
  useEffect(() => {
    const knownName =
      firebase?.userProfile?.profile?.nickname ||
      firebase?.userProfile?.username ||
      routePlayerName;

    if (
      isLiveTvRoom ||
      !gameState?.hostId ||
      !myPlayerId ||
      gameState.hostId !== myPlayerId ||
      !firebase?.currentRoom ||
      isLeavingRef.current ||
      hostHealAttemptedRef.current ||
      players[myPlayerId] ||
      !knownName
    ) {
      return;
    }

    hostHealAttemptedRef.current = true;

    firebase
      .updatePlayerData?.(
        {
          id: myPlayerId,
          authUid: user?.uid || null,
          name: knownName,
          isHost: true,
          isConnected: true,
          platform: Platform.OS,
          score: 0,
        },
        myPlayerId
      )
      .catch(() => {
        hostHealAttemptedRef.current = false;
      });
  }, [isLiveTvRoom, gameState?.hostId, myPlayerId, user?.uid, firebase, players, routePlayerName]);

  // Auto-join effect for challenges
  useEffect(() => {
    if (!autoJoin || !roomCode || !firebase || firebase.currentRoom) return;

    let cancelled = false;
    const timeoutId = setTimeout(async () => {
      if (cancelled || !isMountedRef.current) return;
      try {
        const result = isHost
          ? await firebase.connectToRoom(roomCode)
          : await firebase.joinChallengeRoom(roomCode);

        if (!result?.success) {
          throw new Error(result?.error || 'Failed to join challenge room');
        }
      } catch {
        if (!isMountedRef.current) return;
        Alert.alert(
          'Connection Error',
          'Failed to join the challenge room. Please try again.',
          [{ text: 'OK', onPress: () => navigation.goBack() }]
        );
      }
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [autoJoin, roomCode, firebase, isHost, navigation]);

  // Initialize default game settings (phone host only; MC sets gameData on live_tv rooms)
  useEffect(() => {
    if (!currentUserIsHost || !firebase?.updateGameState || gameState?.gameSettings) {
      return;
    }

    firebase
      .updateGameState({
        gameSettings: {
          gameMode: 'TriviaONLY',
          timeLimit: isChallenge ? 15 : 30,
          rounds: 5,
        },
      })
      .catch(() => {});
  }, [currentUserIsHost, gameState?.gameSettings, isChallenge, firebase]);

  // Room code 5s hold to unlock TriviaDARE (phone host only)
  const handleRoomCodePressIn = () => {
    if (!currentUserIsHost) return;
    if (pressTimerRef.current) clearTimeout(pressTimerRef.current);
    setIsHoldingRoomCode(true);

    pressTimerRef.current = setTimeout(() => {
      pressTimerRef.current = null;
      if (!isMountedRef.current) return;

      setTriviaDareVisible(true);
      setIsHoldingRoomCode(false);

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (Platform.OS === 'android') {
        ToastAndroid.show('TriviaDARE mode unlocked!', ToastAndroid.SHORT);
      } else {
        Alert.alert('Arcade Unlock', 'TriviaDARE mode is now available!', [{ text: 'OK' }]);
      }
    }, 5000);
  };

  const handleRoomCodePressOut = () => {
    if (pressTimerRef.current) {
      clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    setIsHoldingRoomCode(false);
  };

  // Sync pack info from Firebase gameState
  useEffect(() => {
    const gameData = firebase?.gameState?.gameData;
    if (gameData?.packName || gameData?.packId) {
      setSelectedPack(gameData.packId || gameData.packName);
      setSelectedPackName(gameData.packDisplayName || gameData.packName || gameData.packId);
    }
  }, [
    firebase?.gameState?.gameData?.packName,
    firebase?.gameState?.gameData?.packId,
    firebase?.gameState?.gameData?.packDisplayName,
  ]);

  // Sync pack info from route params (phone host only)
  useEffect(() => {
    if (!route.params?.selectedPack) return;
    setSelectedPack(route.params.selectedPack);
    setSelectedPackName(route.params.packName || route.params.selectedPack);

    if (firebase?.updateGameState && currentUserIsHost) {
      firebase
        .updateGameState({
          gameData: {
            ...(firebase.gameState?.gameData || {}),
            packName: route.params.selectedPack,
            packId: route.params.selectedPack,
            packDisplayName: route.params.packName || route.params.selectedPack,
          },
        })
        .catch(() => {});
    }
  }, [route.params?.selectedPack, route.params?.packName, firebase, currentUserIsHost]);

  // Refresh pack on focus
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      const gameData = firebase?.currentRoom ? firebase?.gameState?.gameData : null;
      if (gameData?.packId || gameData?.packName) {
        setSelectedPack(gameData.packId || gameData.packName);
        setSelectedPackName(gameData.packDisplayName || gameData.packName || gameData.packId);
      }
    });
    return unsubscribe;
  }, [navigation, firebase]);

  const playerArray = useMemo(() => {
    return Object.entries(players).map(([id, player], index) => ({
      id,
      name: player.name,
      isHost: Boolean(player.isHost || (!isLiveTvRoom && id === gameState?.hostId)),
      ready: Boolean(player.ready),
      isConnected: player.isConnected !== false,
      platform: player.platform || Platform.OS,
      color: PLAYER_COLORS[index % PLAYER_COLORS.length],
    }));
  }, [players, gameState?.hostId, isLiveTvRoom]);

  const unreadyPlayers = useMemo(() => {
    return playerArray.filter((p) => !p.isHost && p.id !== gameState?.hostId && !p.ready);
  }, [playerArray, gameState?.hostId]);

  const maxPlayersForMode = isChallenge ? MAX_CHALLENGE_PLAYERS : MAX_PLAYERS;
  const isPlayerLimitReached = !isLiveTvRoom && playerArray.length >= maxPlayersForMode;

  const gameSettings = useMemo(() => {
    const settings = gameState?.gameSettings || {};
    const gameData = gameState?.gameData || {};
    const defaultMode = isLiveTvRoom ? 'TriviaDARE' : 'TriviaONLY';
    return {
      timeLimit: settings.timeLimit || gameData.timeLimit || (isChallenge ? 15 : 30),
      rounds: settings.rounds || gameData.rounds || 5,
      gameMode: settings.gameMode || gameData.gameMode || defaultMode,
    };
  }, [gameState?.gameSettings, gameState?.gameData, isChallenge, isLiveTvRoom]);

  const availableGameModes = useMemo(() => {
    if (isLiveTvRoom || triviaDareVisible || gameSettings.gameMode === 'TriviaDARE') {
      return GAME_MODES;
    }
    return { TriviaONLY: GAME_MODES.TriviaONLY };
  }, [isLiveTvRoom, triviaDareVisible, gameSettings.gameMode]);

  const spin = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  useEffect(() => {
    spinLoopRef.current = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 5000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    spinLoopRef.current.start();
    return () => spinLoopRef.current?.stop();
  }, [spinAnim]);

  useEffect(() => {
    let addedNew = false;
    playerArray.forEach((player) => {
      if (!playerAnimRefs.current[player.id]) {
        playerAnimRefs.current[player.id] = {
          translateX: new Animated.Value(knownPlayerIdsRef.current.size > 0 ? -240 : 0),
          opacity: new Animated.Value(knownPlayerIdsRef.current.size > 0 ? 0 : 1),
        };
      }

      if (!knownPlayerIdsRef.current.has(player.id)) {
        knownPlayerIdsRef.current.add(player.id);
        if (knownPlayerIdsRef.current.size > 1) {
          addedNew = true;
          const anim = playerAnimRefs.current[player.id];
          Animated.parallel([
            Animated.spring(anim.translateX, {
              toValue: 0,
              friction: 6,
              tension: 45,
              useNativeDriver: true,
            }),
            Animated.timing(anim.opacity, {
              toValue: 1,
              duration: 280,
              useNativeDriver: true,
            }),
          ]).start();
        }
      }
    });

    if (addedNew && Platform.OS === 'android') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  }, [playerArray]);

  useEffect(() => {
    if (myPlayerId && gameState?.removedPlayers?.[myPlayerId]) {
      setRemovedByHost(true);
      Alert.alert(
        'Removed from Game',
        'The host has removed you from this game.',
        [{ text: 'OK', onPress: () => navigation.navigate('Home') }],
        { cancelable: false }
      );
    }
  }, [gameState?.removedPlayers, myPlayerId, navigation]);

  useEffect(() => {
    const reminder = gameState?.readyReminder;
    if (!reminder?.id || currentUserIsHost || isReady) return;
    if (lastHandledReminderIdRef.current === reminder.id) return;

    const isTargeted =
      !Array.isArray(reminder.targetPlayerIds) ||
      reminder.targetPlayerIds.length === 0 ||
      (myPlayerId && reminder.targetPlayerIds.includes(myPlayerId));

    if (!isTargeted) return;

    lastHandledReminderIdRef.current = reminder.id;
    const hostLabel = reminder.fromHostName || 'The host';
    const activeRoom = firebase?.currentRoom || roomCode || '';

    setIncomingReminderBanner(`${hostLabel} is waiting on you — tap READY UP NOW!`);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});

    notificationManager
      .sendReadyReminderNotification({
        hostName: hostLabel,
        roomCode: activeRoom,
      })
      .catch(() => {});

    reminderPulseRef.current?.stop();
    reminderPulseAnim.setValue(1);
    reminderPulseRef.current = Animated.loop(
      Animated.sequence([
        Animated.timing(reminderPulseAnim, {
          toValue: 1.04,
          duration: 360,
          useNativeDriver: true,
        }),
        Animated.timing(reminderPulseAnim, {
          toValue: 1,
          duration: 360,
          useNativeDriver: true,
        }),
      ]),
      { iterations: 4 }
    );
    reminderPulseRef.current.start();

    registerTimer(() => {
      setIncomingReminderBanner(null);
    }, 8000);
  }, [
    gameState?.readyReminder,
    currentUserIsHost,
    isReady,
    myPlayerId,
    firebase?.currentRoom,
    roomCode,
    reminderPulseAnim,
    registerTimer,
  ]);

  useEffect(() => {
    if (isReady) {
      setIncomingReminderBanner(null);
      reminderPulseRef.current?.stop();
      reminderPulseAnim.setValue(1);
    }
  }, [isReady, reminderPulseAnim]);

  useEffect(() => {
    if (gameContext?.setPlayers && !syncPerformedRef.current && playerArray.length > 0) {
      gameContext.setPlayers(playerArray.map((p) => p.name));
      syncPerformedRef.current = true;
    }
  }, [gameContext, playerArray]);

  const checkAllPlayersReady = useCallback(() => {
    if (playerArray.length > 1) {
      setAllPlayersReady(playerArray.every((p) => p.isHost || p.ready));
    } else {
      setAllPlayersReady(false);
    }

    const myPlayer = playerArray.find((p) => p.id === myPlayerId);
    if (myPlayer) {
      setIsReady(Boolean(myPlayer.ready));
    }
  }, [playerArray, myPlayerId]);

  useEffect(() => {
    checkAllPlayersReady();
  }, [checkAllPlayersReady]);

  useEffect(() => {
    if (isPlayerLimitReached && currentUserIsHost && !showPlayerLimitWarning && !isChallenge) {
      setShowPlayerLimitWarning(true);
      Alert.alert(
        'Player Limit Reached',
        `The maximum of ${MAX_PLAYERS} players has been reached. No more players can join this game.`,
        [{ text: 'OK', onPress: () => setShowPlayerLimitWarning(false) }]
      );
    }
  }, [isPlayerLimitReached, currentUserIsHost, showPlayerLimitWarning, isChallenge]);

  const handleSendReadyReminder = async () => {
    if (!currentUserIsHost || unreadyPlayers.length === 0 || reminderCooldown > 0 || isSendingReminder) {
      return;
    }

    setIsSendingReminder(true);
    try {
      const targetIds = unreadyPlayers.map((p) => p.id);
      let sent = false;

      if (typeof firebase?.sendLobbyReadyReminder === 'function') {
        sent = await firebase.sendLobbyReadyReminder(targetIds);
      } else if (typeof firebase?.updateGameState === 'function') {
        const hostPlayer = playerArray.find((p) => p.id === myPlayerId);
        sent = await firebase.updateGameState({
          readyReminder: {
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            fromHostId: myPlayerId || null,
            fromHostName: hostPlayer?.name || 'The host',
            targetPlayerIds: targetIds,
            sentAt: new Date().toISOString(),
          },
        });
      }

      if (!sent) {
        throw new Error('Reminder could not be sent.');
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (Platform.OS === 'android') {
        ToastAndroid.show(
          `Reminded ${unreadyPlayers.length} player${unreadyPlayers.length > 1 ? 's' : ''} to ready up!`,
          ToastAndroid.SHORT
        );
      }

      setReminderCooldown(REMINDER_COOLDOWN_SEC);
      clearReminderCooldown();
      reminderCooldownRef.current = setInterval(() => {
        setReminderCooldown((prev) => {
          if (prev <= 1) {
            clearReminderCooldown();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (error) {
      Alert.alert('Reminder Failed', error?.message || 'Unable to send ready-up reminder.');
    } finally {
      if (isMountedRef.current) setIsSendingReminder(false);
    }
  };

  const navigateToGame = useCallback(() => {
    if (hasNavigatedRef.current) return;

    if (!currentUserIsHost && gameState?.gameStatus !== 'playing') {
      return;
    }

    hasNavigatedRef.current = true;
    clearCountdownInterval();

    const playerNames = playerArray.map((p) => p.name);
    if (gameContext?.setPlayers) {
      gameContext.setPlayers(playerNames);
    }

    const activePack =
      firebase?.gameState?.gameData?.packId ||
      firebase?.gameState?.gameData?.packName ||
      selectedPack;
    const activePackName =
      firebase?.gameState?.gameData?.packDisplayName ||
      firebase?.gameState?.gameData?.packName ||
      selectedPackName;

    const navParams = {
      selectedPack: activePack,
      packName: activePackName,
      numberOfQuestions: gameSettings.rounds || 5,
      timeLimit: gameSettings.timeLimit || 30,
      gameMode: gameSettings.gameMode || (isLiveTvRoom ? 'TriviaDARE' : 'TriviaONLY'),
      isLiveTv: isLiveTvRoom,
    };

    if (currentUserIsHost && firebase?.updateGameState) {
      firebase
        .updateGameState({
          gameData: {
            ...(firebase.gameState?.gameData || {}),
            packName: activePack,
            packId: activePack,
            packDisplayName: activePackName,
          },
          gameStatus: 'playing',
          performingDare: false,
          currentDarePlayerId: null,
          startedAt: new Date().toISOString(),
          countdown: { inProgress: false },
        })
        .then(() => {
          if (isMountedRef.current) {
            navigation.navigate('MultiplayerQuestionScreen', navParams);
          }
        })
        .catch(() => {
          hasNavigatedRef.current = false;
          if (!isMountedRef.current) return;
          setIsGameStarting(false);
          setCountdown(null);
          Alert.alert('Error', 'Failed to start the game. Please try again.');
        });
    } else {
      navigation.navigate('MultiplayerQuestionScreen', navParams);
    }
  }, [
    clearCountdownInterval,
    playerArray,
    gameContext,
    selectedPack,
    selectedPackName,
    gameSettings,
    isLiveTvRoom,
    currentUserIsHost,
    gameState?.gameStatus,
    firebase,
    navigation,
  ]);

  const startCountdown = useCallback(() => {
    if (countdown !== null) return;

    if (currentUserIsHost && firebase?.updateGameState) {
      firebase
        .updateGameState({
          countdown: {
            value: 5,
            startTimestamp: new Date().toISOString(),
            inProgress: true,
          },
        })
        .catch(() => {
          hasNavigatedRef.current = false;
          if (!isMountedRef.current) return;
          setIsGameStarting(false);
          Alert.alert('Connection Error', 'Unable to start game. Please try again.');
        });
    }

    setCountdown(5);
  }, [countdown, currentUserIsHost, firebase]);

  useEffect(() => {
    clearCountdownInterval();

    const activeCountdown = gameState?.countdown;
    if (!activeCountdown?.inProgress) return;

    const baseValue = Number(activeCountdown.value ?? 5);
    const startMs = activeCountdown.startTimestamp
      ? new Date(activeCountdown.startTimestamp).getTime()
      : Date.now();

    setIsGameStarting(true);

    const tick = () => {
      if (!isMountedRef.current) return;
      const elapsedSec = Math.floor((Date.now() - startMs) / 1000);
      const remaining = Math.max(baseValue - elapsedSec, 0);
      setCountdown(remaining);
      if (remaining <= 0) {
        clearCountdownInterval();
      }
    };

    tick();
    countdownIntervalRef.current = setInterval(tick, 250);

    return clearCountdownInterval;
  }, [
    gameState?.countdown?.inProgress,
    gameState?.countdown?.value,
    gameState?.countdown?.startTimestamp,
    clearCountdownInterval,
  ]);

  useEffect(() => {
    if (
      !currentUserIsHost &&
      gameState?.gameStatus === 'playing' &&
      !hasNavigatedRef.current
    ) {
      setIsGameStarting(true);
      if (Platform.OS === 'android') {
        ToastAndroid.show(
          isLiveTvRoom ? 'Live TV show starting!' : 'Game starting!',
          ToastAndroid.SHORT
        );
      }
      navigateToGame();
    }
  }, [currentUserIsHost, gameState?.gameStatus, isLiveTvRoom, navigateToGame]);

  const handleEditName = (item) => {
    setEditingPlayer(item.id);
    setEditedName(item.name);
  };

  const handleSaveEdit = async () => {
    if (!editedName.trim()) {
      Alert.alert('Invalid Name', 'Please enter a valid name.');
      return;
    }
    try {
      await firebase.updatePlayerData({ name: editedName.trim() }, myPlayerId);
      setEditingPlayer(null);
      setEditedName('');
    } catch {
      Alert.alert('Error', 'Failed to update player name');
    }
  };

  const handleToggleReady = async () => {
    if (!myPlayerId || currentUserIsHost) return;
    try {
      await firebase.updatePlayerData({ ready: !isReady }, myPlayerId);
    } catch {
      Alert.alert('Error', 'Failed to update ready status');
    }
  };

  const updateGameSettings = async (patch) => {
    if (!currentUserIsHost || !firebase?.updateGameState) return;
    await firebase.updateGameState({
      gameSettings: {
        gameMode: gameSettings.gameMode || 'TriviaONLY',
        timeLimit: gameSettings.timeLimit || 30,
        rounds: gameSettings.rounds || 5,
        ...patch,
      },
    });
  };

  const handleGameModeChange = async (newGameMode) => {
    if (!currentUserIsHost) return;
    const applyMode = async () => {
      try {
        await updateGameSettings({ gameMode: newGameMode || 'TriviaONLY' });
        if (Platform.OS === 'android') {
          ToastAndroid.show(
            `Mode changed to ${availableGameModes[newGameMode]?.label || newGameMode}`,
            ToastAndroid.SHORT
          );
        }
      } catch {
        Alert.alert('Error', 'Failed to update game mode');
      }
    };

    if (newGameMode === 'TriviaDARE') {
      Alert.alert(
        'TriviaDARE Mode',
        'This mode includes dares and is designed for players in the same room. All players will vote on dare completion.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Continue', onPress: applyMode },
        ]
      );
    } else {
      await applyMode();
    }
  };

  const handleRoundsChange = async (newRounds) => {
    if (!currentUserIsHost) return;
    const clamped = Math.max(1, Math.min(20, newRounds || 5));
    try {
      await updateGameSettings({ rounds: clamped });
    } catch {
      Alert.alert('Error', 'Failed to update game settings');
    }
  };

  const handleTimerSelect = async (seconds) => {
    if (!currentUserIsHost) return;
    try {
      await updateGameSettings({ timeLimit: seconds || 30 });
    } catch {
      Alert.alert('Error', 'Failed to update game settings');
    }
  };

  const handleRemovePlayer = (targetPlayerId, playerName) => {
    if (!currentUserIsHost || targetPlayerId === myPlayerId || targetPlayerId === gameState?.hostId) return;

    Alert.alert(
      'Remove Player',
      `Are you sure you want to remove ${playerName} from the game?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              const removedPlayers = {
                ...(gameState?.removedPlayers || {}),
                [targetPlayerId]: true,
              };
              await firebase.updateGameState({ removedPlayers });
              await firebase.removePlayerFromRoom(targetPlayerId);
              if (Platform.OS === 'android') {
                ToastAndroid.show(`${playerName} has been removed`, ToastAndroid.SHORT);
              }
            } catch {
              Alert.alert('Error', 'Failed to remove player from the game');
            }
          },
        },
      ]
    );
  };

  const handleSelectPack = () => {
    if (!currentUserIsHost) return;
    navigation.push('TriviaPackSelection', {
      fromMultiplayer: true,
      roomCode: firebase?.currentRoom,
      __fromLobby: true,
      __timestamp: Date.now(),
    });
  };

  const handleStartGame = async () => {
    if (!currentUserIsHost) return;

    if (!selectedPack) {
      navigation.navigate('TriviaPackSelection', { fromMultiplayer: true });
      return;
    }

    if (playerArray.length < 2) {
      Alert.alert(
        'Not Enough Players',
        isChallenge
          ? 'Challenge mode requires 2 players for 1v1 battle.'
          : 'You need at least 2 players to start the game.'
      );
      return;
    }

    if (playerArray.length > maxPlayersForMode) {
      Alert.alert(
        'Too Many Players',
        isChallenge
          ? 'Challenge mode is limited to 2 players only.'
          : `Maximum ${maxPlayersForMode} players allowed.`
      );
      return;
    }

    if (!allPlayersReady) {
      Alert.alert('Players Not Ready', 'All players must be ready before starting the game.');
      return;
    }

    try {
      setIsGameStarting(true);
      const questionResult = await loadPackQuestions(selectedPackName, 'easy');
      if (!questionResult?.success) {
        throw new Error(questionResult?.error || 'Failed to load questions');
      }

      const totalQuestionsNeeded = gameSettings.rounds * playerArray.length;
      const shuffledQuestions = [...questionResult.data]
        .sort(() => Math.random() - 0.5)
        .slice(0, totalQuestionsNeeded);

      const randomIndex = Math.floor(Math.random() * playerArray.length);
      const firstPlayer = playerArray[randomIndex];

      const gameData = {
        gameMode: gameSettings.gameMode || 'TriviaONLY',
        packName: selectedPackName,
        packId: selectedPackName,
        packDisplayName: selectedPackName,
        questions: shuffledQuestions,
        timeLimit: gameSettings.timeLimit || 30,
        rounds: gameSettings.rounds || 5,
        totalQuestions: shuffledQuestions.length,
        createdAt: new Date().toISOString(),
      };

      await firebase.updateGameState({
        gameData,
        currentPlayerId: firstPlayer?.id || null,
        currentQuestionIndex: 0,
        performingDare: false,
        currentDarePlayerId: null,
        dareVotes: null,
        gameStatus: 'waiting',
      });

      startCountdown();
    } catch (error) {
      hasNavigatedRef.current = false;
      if (isMountedRef.current) {
        setIsGameStarting(false);
        Alert.alert('Error', `Failed to prepare game: ${error.message}`);
      }
    }
  };

  const handleLeave = () => {
    Alert.alert('Leave Game', 'Are you sure you want to leave this game?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: async () => {
          if (isLeavingRef.current) return;
          isLeavingRef.current = true;
          try {
            await firebase.leaveRoom();
          } finally {
            navigation.navigate('Home');
          }
        },
      },
    ]);
  };

  const renderPlatformIndicator = (playerPlatform, playerColor) => {
    const iconName =
      playerPlatform === 'ios'
        ? 'apple'
        : playerPlatform === 'android'
        ? 'android'
        : 'mobile';
    return (
      <FontAwesome
        name={iconName}
        size={14}
        color={playerColor || ARCADE.textPrimary}
        style={styles.platformIcon}
      />
    );
  };

  const renderMarqueeRail = () => (
    <View style={styles.marqueeRail} pointerEvents="none">
      {Array.from({ length: 14 }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.marqueeBulb,
            { backgroundColor: MARQUEE_COLORS[idx % MARQUEE_COLORS.length] },
          ]}
        />
      ))}
    </View>
  );

  const renderChallengeHeader = () => {
    if (!isChallenge) return null;
    return (
      <View style={styles.challengeHeader}>
        <LinearGradient
          colors={[ARCADE.magenta, '#9D174D']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.challengeHeaderGradient}
        >
          <MaterialCommunityIcons name="sword-cross" size={18} color={ARCADE.gold} />
          <Text style={styles.challengeHeaderText}>1v1 CHALLENGE BATTLE</Text>
          <MaterialCommunityIcons name="sword-cross" size={18} color={ARCADE.gold} />
        </LinearGradient>
      </View>
    );
  };

  const renderPlayerItem = ({ item }) => {
    const isEditing = editingPlayer === item.id;
    const isCurrentUser = item.id === myPlayerId;
    const anim = playerAnimRefs.current[item.id];

    return (
      <Animated.View
        style={[
          styles.playerItem,
          isCurrentUser && styles.playerItemSelf,
          { borderLeftColor: item.color },
          anim && {
            transform: [{ translateX: anim.translateX }],
            opacity: anim.opacity,
          },
        ]}
      >
        {item.isHost && (
          <View style={[styles.hostBadge, { backgroundColor: item.color }]}>
            <Text style={styles.hostBadgeText}>HOST</Text>
          </View>
        )}

        {isEditing ? (
          <View style={styles.editNameContainer}>
            <TextInput
              style={styles.editNameInput}
              value={editedName}
              onChangeText={setEditedName}
              autoFocus
              maxLength={15}
              placeholderTextColor="#6B7280"
            />
            <TouchableOpacity
              style={[styles.saveNameButton, { backgroundColor: item.color }]}
              onPress={handleSaveEdit}
              activeOpacity={0.75}
            >
              <AntDesign name="check" size={16} color={ARCADE.bgDeep} />
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.playerNameAndPlatform}>
              <Text
                style={[
                  styles.playerName,
                  item.ready && { color: item.color, fontStyle: 'italic' },
                  !item.isConnected && styles.disconnectedPlayer,
                ]}
                numberOfLines={1}
              >
                {item.name}
                {!item.isConnected ? ' (Disconnected)' : ''}
              </Text>
              {renderPlatformIndicator(item.platform, item.color)}
            </View>

            <View style={styles.playerControls}>
              {isCurrentUser && (
                <TouchableOpacity
                  style={styles.editButton}
                  onPress={() => handleEditName(item)}
                  activeOpacity={0.75}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <FontAwesome name="pencil" size={14} color={item.color} />
                </TouchableOpacity>
              )}

              {currentUserIsHost && !item.isHost && (
                <TouchableOpacity
                  style={styles.removeButton}
                  onPress={() => handleRemovePlayer(item.id, item.name)}
                  activeOpacity={0.75}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <AntDesign name="close" size={14} color={ARCADE.magenta} />
                </TouchableOpacity>
              )}

              {item.ready ? (
                <MaterialCommunityIcons
                  name="check-circle"
                  size={20}
                  color={ARCADE.mint}
                  style={styles.readyIcon}
                />
              ) : !item.isHost ? (
                <View style={styles.waitingChip}>
                  <Text style={styles.waitingChipText}>WAITING</Text>
                </View>
              ) : null}
            </View>
          </>
        )}
      </Animated.View>
    );
  };

  const renderNonHostGameSettings = () => {
    const modeCfg = availableGameModes[gameSettings.gameMode] || GAME_MODES.TriviaONLY;
    return (
      <View style={styles.bottomContainer}>
        <View style={styles.nonHostGameInfo}>
          <View style={styles.nonHostHeader}>
            <MaterialCommunityIcons
              name={isLiveTvRoom ? 'television-play' : 'information'}
              size={18}
              color={isLiveTvRoom ? ARCADE.magenta : ARCADE.cyan}
            />
            <Text style={styles.nonHostTitle}>
              {isLiveTvRoom ? 'Live TV Stage Settings' : 'Host Game Settings'}
            </Text>
          </View>

          <View style={styles.nonHostContent}>
            <View style={styles.nonHostRow}>
              <View style={styles.nonHostItem}>
                <MaterialCommunityIcons name={modeCfg.icon} size={16} color={modeCfg.color} />
                <Text style={styles.nonHostLabel}>Mode</Text>
                <Text style={styles.nonHostValue} numberOfLines={1}>
                  {modeCfg.label}
                </Text>
              </View>
              <View style={styles.nonHostItem}>
                <MaterialCommunityIcons name="cards" size={16} color={ARCADE.gold} />
                <Text style={styles.nonHostLabel}>Pack</Text>
                <Text style={styles.nonHostValue} numberOfLines={1}>
                  {selectedPackName || (isLiveTvRoom ? 'MC Selecting...' : 'Host Selecting...')}
                </Text>
              </View>
            </View>

            <View style={styles.nonHostRow}>
              <View style={styles.nonHostItem}>
                <MaterialIcons name="quiz" size={16} color={ARCADE.cyan} />
                <Text style={styles.nonHostLabel}>Rounds</Text>
                <Text style={styles.nonHostValue}>{gameSettings.rounds}</Text>
              </View>
              <View style={styles.nonHostItem}>
                <MaterialCommunityIcons name="timer" size={16} color={ARCADE.amber} />
                <Text style={styles.nonHostLabel}>Timer</Text>
                <Text style={styles.nonHostValue}>
                  {TIMER_CONFIGS[gameSettings.timeLimit]?.label || `${gameSettings.timeLimit}s`}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {incomingReminderBanner && !isReady && (
          <View style={styles.reminderBanner}>
            <MaterialCommunityIcons name="bell-ring" size={16} color={ARCADE.gold} />
            <Text style={styles.reminderBannerText}>{incomingReminderBanner}</Text>
          </View>
        )}

        {isReady ? (
          <View style={styles.nonHostWaitingContainer}>
            <Animated.View style={{ transform: [{ rotate: spin }], marginRight: 8 }}>
              <MaterialCommunityIcons name="autorenew" size={18} color={ARCADE.gold} />
            </Animated.View>
            <Text style={styles.nonHostWaitingText}>
              {isLiveTvRoom
                ? 'Ready! Waiting for Live TV MC to start...'
                : 'Ready! Waiting for host to start...'}
            </Text>
          </View>
        ) : (
          <Animated.View style={{ transform: [{ scale: reminderPulseAnim }] }}>
            <TouchableOpacity
              style={[
                styles.nonHostReadyButton,
                incomingReminderBanner && styles.nonHostReadyButtonUrgent,
              ]}
              onPress={handleToggleReady}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={
                  incomingReminderBanner
                    ? [ARCADE.gold, ARCADE.amber]
                    : [ARCADE.mint, '#059669']
                }
                style={styles.nonHostReadyGradient}
              >
                <Text style={styles.nonHostReadyText}>
                  {incomingReminderBanner ? 'READY UP NOW!' : 'READY UP'}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>
        )}
      </View>
    );
  };

  const renderHostControls = () => {
    const modeCfg = availableGameModes[gameSettings.gameMode] || GAME_MODES.TriviaONLY;
    const isStartDisabled =
      !allPlayersReady || playerArray.length < 2 || !selectedPack || isGameStarting;
    const showReminderBtn = playerArray.length >= 2 && !allPlayersReady && unreadyPlayers.length > 0;

    return (
      <View style={styles.bottomContainer}>
        <TouchableOpacity
          style={styles.compactPackButton}
          onPress={handleSelectPack}
          activeOpacity={0.75}
        >
          <View style={styles.compactPackContent}>
            <MaterialCommunityIcons name="cards" size={18} color={ARCADE.gold} />
            <View style={styles.compactPackInfo}>
              <Text style={styles.compactPackLabel}>PACK</Text>
              <Text style={styles.compactPackValue} numberOfLines={1}>
                {selectedPackName || 'Tap to Select Pack'}
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={18} color={ARCADE.cyan} />
          </View>
        </TouchableOpacity>

        <View style={styles.ultraCompactRow}>
          <TouchableOpacity
            style={styles.ultraCompactModeButton}
            onPress={() => {
              const modes = Object.keys(availableGameModes);
              const nextIndex = (modes.indexOf(gameSettings.gameMode) + 1) % modes.length;
              handleGameModeChange(modes[nextIndex]);
            }}
            activeOpacity={0.75}
          >
            <MaterialCommunityIcons name={modeCfg.icon} size={16} color={modeCfg.color} />
            <Text style={styles.ultraCompactModeText}>{modeCfg.label}</Text>
          </TouchableOpacity>

          <View style={styles.ultraCompactQuestionsContainer}>
            <Text style={styles.ultraCompactLabel}>ROUNDS</Text>
            <View style={styles.ultraCompactControls}>
              <TouchableOpacity
                style={styles.ultraCompactControlButton}
                onPress={() => handleRoundsChange(gameSettings.rounds - 1)}
                hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
                activeOpacity={0.75}
              >
                <AntDesign name="minus" size={12} color={ARCADE.textPrimary} />
              </TouchableOpacity>
              <Text style={styles.ultraCompactValue}>{gameSettings.rounds}</Text>
              <TouchableOpacity
                style={styles.ultraCompactControlButton}
                onPress={() => handleRoundsChange(gameSettings.rounds + 1)}
                hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
                activeOpacity={0.75}
              >
                <AntDesign name="plus" size={12} color={ARCADE.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <View style={styles.ultraCompactTimerSection}>
          <Text style={styles.ultraCompactLabel}>TIMER</Text>
          <View style={styles.ultraCompactTimerControls}>
            {Object.keys(TIMER_CONFIGS).map((seconds) => {
              const secNum = parseInt(seconds, 10);
              const selected = gameSettings.timeLimit === secNum;
              return (
                <TouchableOpacity
                  key={seconds}
                  style={[
                    styles.ultraCompactTimerButton,
                    selected && styles.ultraCompactTimerButtonSelected,
                  ]}
                  onPress={() => handleTimerSelect(secNum)}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.ultraCompactTimerText,
                      selected && styles.ultraCompactTimerTextSelected,
                    ]}
                  >
                    {TIMER_CONFIGS[seconds].label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {showReminderBtn && (
          <TouchableOpacity
            style={[
              styles.reminderButton,
              (reminderCooldown > 0 || isSendingReminder) && styles.reminderButtonDisabled,
            ]}
            onPress={handleSendReadyReminder}
            disabled={reminderCooldown > 0 || isSendingReminder}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons
              name={reminderCooldown > 0 ? 'clock-outline' : 'bell-ring-outline'}
              size={16}
              color={reminderCooldown > 0 ? ARCADE.textMuted : ARCADE.cyan}
            />
            <Text
              style={[
                styles.reminderButtonText,
                reminderCooldown > 0 && { color: ARCADE.textMuted },
              ]}
            >
              {isSendingReminder
                ? 'SENDING REMINDER...'
                : reminderCooldown > 0
                ? `REMINDED • WAIT ${reminderCooldown}s`
                : `NUDGE UNREADY (${unreadyPlayers.length})`}
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.startButton, isStartDisabled && styles.startButtonDisabled]}
          onPress={handleStartGame}
          disabled={isStartDisabled}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={isStartDisabled ? ['#4B3B7A', '#34245C'] : [ARCADE.gold, ARCADE.amber]}
            style={styles.startButtonGradient}
          >
            <Text style={[styles.startButtonText, isStartDisabled && { color: ARCADE.textMuted }]}>
              {!selectedPack
                ? 'SELECT PACK FIRST'
                : isGameStarting
                ? 'STARTING GAME...'
                : isChallenge
                ? 'START BATTLE!'
                : 'START THE SHOW!'}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    );
  };

  if (removedByHost) {
    return (
      <View style={styles.removedContainer}>
        <MaterialCommunityIcons name="account-remove" size={76} color={ARCADE.magenta} />
        <Text style={styles.removedTitle}>You&apos;ve Been Removed</Text>
        <Text style={styles.removedMessage}>The host has removed you from this game.</Text>
        <TouchableOpacity
          style={styles.removedButton}
          onPress={() => navigation.navigate('Home')}
          activeOpacity={0.8}
        >
          <Text style={styles.removedButtonText}>Return to Home</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <LinearGradient
      colors={[ARCADE.bgDeep, ARCADE.bgSurface, '#2A0E5C']}
      style={[styles.container, { paddingTop: Math.max(insets.top, 16) }]}
    >
      {renderMarqueeRail()}

      <View style={styles.header}>
        <TouchableOpacity style={styles.leaveButton} onPress={handleLeave} activeOpacity={0.75}>
          <AntDesign name="arrow-left" size={22} color={ARCADE.gold} />
        </TouchableOpacity>

        <View style={styles.titleContainer}>
          <Text style={styles.title}>{isLiveTvRoom ? 'TV STAGE LOBBY' : 'GAME LOBBY'}</Text>
          <View style={[styles.modePill, isLiveTvRoom && { borderColor: ARCADE.magenta }]}>
            <Text style={[styles.modePillText, isLiveTvRoom && { color: ARCADE.magenta }]}>
              {isChallenge
                ? '1V1 ARENA'
                : isLiveTvRoom
                ? 'LIVE TV • DARES ON'
                : triviaDareVisible
                ? 'VIP • DARES UNLOCKED'
                : 'NEON ARCADE'}
            </Text>
          </View>
        </View>

        {!isChallenge ? (
          <TouchableOpacity
            style={[styles.roomCodeContainer, isHoldingRoomCode && styles.roomCodeHolding]}
            onPressIn={handleRoomCodePressIn}
            onPressOut={handleRoomCodePressOut}
            activeOpacity={0.85}
          >
            <Text style={styles.roomCodeLabel}>ROOM</Text>
            <Text style={styles.roomCodeValue}>{firebase?.currentRoom || roomCode || '----'}</Text>
            {isHoldingRoomCode && (
              <View style={styles.pressIndicator}>
                <MaterialCommunityIcons name="timer-sand" size={12} color={ARCADE.bgDeep} />
              </View>
            )}
          </TouchableOpacity>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      {renderChallengeHeader()}

      <View style={styles.playersContainer}>
        <View style={styles.playersHeader}>
          <LinearGradient
            colors={[ARCADE.gold, ARCADE.amber]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.playerHeaderGradient}
          >
            <Text style={styles.playersTitle}>
              {isChallenge ? 'Battle Fighters' : 'Contestants'}
            </Text>
            {!isChallenge && (
              <View style={styles.playerCountBadge}>
                <Text style={styles.playerCountText}>
                  {isLiveTvRoom
                    ? `${playerArray.length} ON STAGE`
                    : `${playerArray.length}/${maxPlayersForMode}`}
                </Text>
              </View>
            )}
          </LinearGradient>
        </View>

        <FlatList
          data={playerArray}
          keyExtractor={(item) => item.id}
          renderItem={renderPlayerItem}
          style={styles.playerList}
          contentContainerStyle={styles.playerListContent}
          showsVerticalScrollIndicator={false}
          scrollEnabled={playerArray.length > 4}
          maxToRenderPerBatch={8}
          windowSize={8}
          getItemLayout={(_, index) => ({
            length: 68,
            offset: 68 * index,
            index,
          })}
        />
      </View>

      {currentUserIsHost ? renderHostControls() : renderNonHostGameSettings()}

      {isGameStarting &&
        (countdown !== null && countdown >= 0 ? (
          <GameshowCountdown visible countdown={countdown} onComplete={navigateToGame} />
        ) : (
          <View style={styles.loadingOverlay} pointerEvents="auto">
            <View style={styles.loadingContainer}>
              <Animated.View style={{ transform: [{ rotate: spin }] }}>
                <MaterialCommunityIcons name="gamepad-variant" size={50} color={ARCADE.gold} />
              </Animated.View>
              <Text style={styles.loadingTitle}>Get Ready!</Text>
              <ActivityIndicator size="large" color={ARCADE.cyan} style={{ marginVertical: 14 }} />
              <Text style={styles.loadingText}>The show is about to begin...</Text>
            </View>
          </View>
        ))}
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  marqueeRail: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingHorizontal: 14,
    paddingBottom: 6,
  },
  marqueeBulb: { width: 7, height: 7, borderRadius: 4 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  leaveButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ARCADE.bgSurface,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleContainer: { flex: 1, alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '900', color: ARCADE.gold, letterSpacing: 1.2 },
  modePill: {
    marginTop: 3,
    backgroundColor: ARCADE.bgElevated,
    borderWidth: 1,
    borderColor: ARCADE.cyan,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  modePillText: { fontSize: 10, fontWeight: '800', color: ARCADE.cyan, letterSpacing: 0.8 },
  roomCodeContainer: {
    alignItems: 'center',
    backgroundColor: ARCADE.bgSurface,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    minWidth: 78,
  },
  roomCodeHolding: { borderColor: ARCADE.cyan, backgroundColor: ARCADE.bgElevated },
  roomCodeLabel: { fontSize: 9, color: ARCADE.textMuted, fontWeight: '800', letterSpacing: 1 },
  roomCodeValue: { fontSize: 16, color: ARCADE.textPrimary, fontWeight: '900', letterSpacing: 2 },
  pressIndicator: {
    position: 'absolute',
    top: -7,
    right: -7,
    backgroundColor: ARCADE.cyan,
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: { width: 78 },
  challengeHeader: {
    marginHorizontal: 14,
    marginTop: 4,
    marginBottom: 8,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
  },
  challengeHeaderGradient: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    gap: 8,
  },
  challengeHeaderText: { color: ARCADE.textPrimary, fontSize: 13, fontWeight: '900', letterSpacing: 1 },
  playersContainer: { flex: 1, marginHorizontal: 14, marginTop: 6, maxHeight: height * 0.48 },
  playersHeader: { marginBottom: 8 },
  playerHeaderGradient: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 16,
  },
  playersTitle: { fontSize: 16, fontWeight: '900', color: ARCADE.bgDeep },
  playerCountBadge: {
    backgroundColor: ARCADE.bgDeep,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  playerCountText: { color: ARCADE.gold, fontWeight: '800', fontSize: 13 },
  playerList: { flex: 1 },
  playerListContent: { paddingBottom: 8 },
  playerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: ARCADE.bgSurface,
    borderWidth: 1.5,
    borderColor: ARCADE.bgElevated,
    borderLeftWidth: 4,
    height: 60,
  },
  playerItemSelf: { backgroundColor: ARCADE.bgCard, borderColor: 'rgba(0, 229, 255, 0.5)' },
  hostBadge: { position: 'absolute', top: -7, left: 12, paddingHorizontal: 7, paddingVertical: 1, borderRadius: 6 },
  hostBadgeText: { color: ARCADE.bgDeep, fontSize: 9, fontWeight: '900' },
  playerNameAndPlatform: { flex: 1, flexDirection: 'row', alignItems: 'center', marginRight: 8 },
  playerName: { fontSize: 15, fontWeight: '800', color: ARCADE.textPrimary, flex: 1 },
  disconnectedPlayer: { opacity: 0.5, textDecorationLine: 'line-through' },
  platformIcon: { marginLeft: 6 },
  playerControls: { flexDirection: 'row', alignItems: 'center' },
  editButton: { padding: 6, marginRight: 6 },
  removeButton: { padding: 6, marginRight: 6 },
  readyIcon: { marginLeft: 4 },
  waitingChip: {
    backgroundColor: 'rgba(196, 181, 253, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(196, 181, 253, 0.35)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 4,
  },
  waitingChipText: { color: ARCADE.textMuted, fontSize: 9, fontWeight: '800', letterSpacing: 0.6 },
  editNameContainer: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  editNameInput: {
    flex: 1,
    backgroundColor: ARCADE.textPrimary,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 15,
    color: ARCADE.bgDeep,
    fontWeight: '700',
    marginRight: 8,
  },
  saveNameButton: { padding: 8, borderRadius: 10 },
  bottomContainer: {
    marginHorizontal: 14,
    marginTop: 6,
    marginBottom: Platform.OS === 'ios' ? 22 : 14,
    borderRadius: 20,
    backgroundColor: ARCADE.bgSurface,
    borderWidth: 1.5,
    borderColor: ARCADE.bgElevated,
    paddingBottom: 6,
  },
  compactPackButton: {
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 6,
    backgroundColor: ARCADE.bgCard,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
  },
  compactPackContent: { flexDirection: 'row', alignItems: 'center', padding: 10 },
  compactPackInfo: { flex: 1, marginLeft: 10 },
  compactPackLabel: { color: ARCADE.gold, fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  compactPackValue: { color: ARCADE.textPrimary, fontSize: 14, fontWeight: '800', marginTop: 1 },
  ultraCompactRow: { flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 4, gap: 10 },
  ultraCompactModeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ARCADE.bgCard,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
    paddingVertical: 9,
    paddingHorizontal: 8,
    gap: 6,
  },
  ultraCompactModeText: { color: ARCADE.textPrimary, fontSize: 12, fontWeight: '800' },
  ultraCompactQuestionsContainer: { flex: 1, alignItems: 'center' },
  ultraCompactLabel: { color: ARCADE.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 0.8, marginBottom: 4 },
  ultraCompactControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ultraCompactControlButton: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: ARCADE.bgElevated,
    borderWidth: 1,
    borderColor: ARCADE.cyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ultraCompactValue: { color: ARCADE.textPrimary, fontSize: 14, fontWeight: '900', minWidth: 22, textAlign: 'center' },
  ultraCompactTimerSection: { paddingHorizontal: 12, paddingVertical: 6, alignItems: 'center' },
  ultraCompactTimerControls: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  ultraCompactTimerButton: {
    backgroundColor: ARCADE.bgCard,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minWidth: 54,
    borderWidth: 1,
    borderColor: ARCADE.bgElevated,
  },
  ultraCompactTimerButtonSelected: { backgroundColor: ARCADE.gold, borderColor: ARCADE.gold },
  ultraCompactTimerText: { color: ARCADE.textPrimary, fontSize: 11, fontWeight: '800', textAlign: 'center' },
  ultraCompactTimerTextSelected: { color: ARCADE.bgDeep },
  reminderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 12,
    marginTop: 6,
    paddingVertical: 10,
    borderRadius: 13,
    backgroundColor: ARCADE.bgCard,
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
    gap: 7,
  },
  reminderButtonDisabled: {
    borderColor: ARCADE.bgElevated,
    opacity: 0.75,
  },
  reminderButtonText: {
    color: ARCADE.cyan,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  reminderBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 12,
    marginTop: 4,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 215, 0, 0.16)',
    borderWidth: 1,
    borderColor: ARCADE.gold,
    gap: 7,
  },
  reminderBannerText: { color: ARCADE.gold, fontSize: 12, fontWeight: '800', flexShrink: 1 },
  nonHostGameInfo: { padding: 12 },
  nonHostHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  nonHostTitle: { color: ARCADE.gold, fontSize: 15, fontWeight: '800', marginLeft: 8 },
  nonHostContent: { backgroundColor: ARCADE.bgCard, borderRadius: 12, padding: 12 },
  nonHostRow: { flexDirection: 'row', marginBottom: 6, gap: 14 },
  nonHostItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  nonHostLabel: { color: ARCADE.textMuted, fontSize: 11, fontWeight: '700' },
  nonHostValue: { color: ARCADE.textPrimary, fontSize: 12, fontWeight: '800', flex: 1 },
  nonHostWaitingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    backgroundColor: ARCADE.bgCard,
    borderRadius: 12,
    marginHorizontal: 12,
    marginBottom: 8,
  },
  nonHostWaitingText: { color: ARCADE.gold, fontSize: 13, fontWeight: '800', fontStyle: 'italic' },
  nonHostReadyButton: { marginHorizontal: 12, marginTop: 6, marginBottom: 8, borderRadius: 16, overflow: 'hidden' },
  nonHostReadyButtonUrgent: { borderWidth: 2, borderColor: ARCADE.gold },
  nonHostReadyGradient: { paddingVertical: 13, alignItems: 'center' },
  nonHostReadyText: { color: ARCADE.bgDeep, fontSize: 16, fontWeight: '900', letterSpacing: 1 },
  startButton: { marginHorizontal: 12, marginTop: 6, marginBottom: 8, borderRadius: 16, overflow: 'hidden' },
  startButtonDisabled: { opacity: 0.7 },
  startButtonGradient: { paddingVertical: 14, alignItems: 'center' },
  startButtonText: { color: ARCADE.bgDeep, fontSize: 16, fontWeight: '900', letterSpacing: 0.8 },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(18, 8, 46, 0.92)',
    zIndex: 1000,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 36,
    borderRadius: 22,
    width: width * 0.86,
    backgroundColor: ARCADE.bgSurface,
    borderWidth: 2,
    borderColor: ARCADE.gold,
  },
  loadingTitle: { fontSize: 24, fontWeight: '900', color: ARCADE.gold, marginTop: 14 },
  loadingText: { fontSize: 15, color: ARCADE.textMuted, textAlign: 'center', fontStyle: 'italic' },
  removedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: ARCADE.bgDeep,
    padding: 24,
  },
  removedTitle: { fontSize: 24, fontWeight: '900', color: ARCADE.magenta, marginTop: 18, marginBottom: 8 },
  removedMessage: { fontSize: 15, color: ARCADE.textMuted, textAlign: 'center', marginBottom: 28 },
  removedButton: { backgroundColor: ARCADE.gold, paddingHorizontal: 28, paddingVertical: 14, borderRadius: 16 },
  removedButtonText: { color: ARCADE.bgDeep, fontSize: 16, fontWeight: '900' },
});

export default LobbyScreen;

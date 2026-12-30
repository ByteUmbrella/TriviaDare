import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TouchableNativeFeedback,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
  TextInput,
  Modal,
  BackHandler,
  ToastAndroid,
  Keyboard,
  TouchableWithoutFeedback,
  Animated,
  Dimensions,
  Easing,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AntDesign, MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { useFirebase } from '../../Context/multiplayer/FirebaseContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const LAST_ROOM_STORAGE_KEY = '@triviadare_last_room_code_v1';
const LAST_TV_ROOM_STORAGE_KEY = '@triviadare_last_tv_room_code_v1';

const ARCADE = {
  bgDeep: '#12082E',
  bgPlum: '#251259',
  stageGlass: 'rgba(36, 18, 86, 0.90)',
  slotBg: 'rgba(18, 8, 46, 0.88)',
  gold: '#FBBF24',
  magenta: '#F43F8E',
  cyan: '#22D3EE',
  mint: '#34D399',
  coral: '#FB7185',
  textMuted: '#C4B5FD',
};

const MARQUEE_COLORS = [ARCADE.gold, ARCADE.cyan, ARCADE.magenta, ARCADE.mint];

const getDeviceType = () => {
  const aspectRatio = SCREEN_HEIGHT / Math.max(SCREEN_WIDTH, 1);
  if (Platform.OS === 'ios' && (SCREEN_WIDTH >= 768 || aspectRatio < 1.6)) return 'tablet';
  if (Platform.OS !== 'ios' && (SCREEN_WIDTH >= 600 || aspectRatio < 1.6)) return 'tablet';
  return 'phone';
};

const isTablet = () => getDeviceType() === 'tablet';

const getScreenScale = () => {
  if (isTablet()) return 'tablet';
  if (SCREEN_WIDTH <= 320 || SCREEN_HEIGHT <= 568) return 'extraSmall';
  if (SCREEN_WIDTH <= 375 || SCREEN_HEIGHT <= 667) return 'small';
  if (SCREEN_WIDTH <= 414 || SCREEN_HEIGHT <= 736) return 'medium';
  if (SCREEN_WIDTH <= 430 || SCREEN_HEIGHT <= 932) return 'large';
  return 'extraLarge';
};

const responsiveFont = (phoneSize) => {
  const scale = getScreenScale();
  const baseScale = Math.min(SCREEN_WIDTH / 375, SCREEN_HEIGHT / 812);
  switch (scale) {
    case 'tablet': return Math.round(phoneSize * 1.32);
    case 'extraSmall': return Math.round(phoneSize * 0.78);
    case 'small': return Math.round(phoneSize * 0.88);
    case 'medium': return Math.round(phoneSize * 0.96);
    case 'large': return Math.round(phoneSize * 1.04);
    case 'extraLarge': return Math.round(phoneSize * 1.1);
    default: return Math.round(phoneSize * baseScale);
  }
};

const responsiveSpacing = (phoneSize) => {
  const scale = getScreenScale();
  const baseScale = Math.min(SCREEN_WIDTH / 375, SCREEN_HEIGHT / 812);
  switch (scale) {
    case 'tablet': return Math.round(phoneSize * 1.4);
    case 'extraSmall': return Math.round(phoneSize * 0.72);
    case 'small': return Math.round(phoneSize * 0.82);
    case 'medium': return Math.round(phoneSize * 0.92);
    case 'large': return Math.round(phoneSize * 1.06);
    case 'extraLarge': return Math.round(phoneSize * 1.14);
    default: return Math.round(phoneSize * baseScale);
  }
};

const responsiveSize = (phoneSize) => {
  const scale = getScreenScale();
  const baseScale = Math.min(SCREEN_WIDTH / 375, SCREEN_HEIGHT / 812);
  switch (scale) {
    case 'tablet': return Math.round(phoneSize * 1.28);
    case 'extraSmall': return Math.round(phoneSize * 0.78);
    case 'small': return Math.round(phoneSize * 0.86);
    case 'medium': return Math.round(phoneSize * 0.96);
    case 'large': return Math.round(phoneSize * 1.04);
    case 'extraLarge': return Math.round(phoneSize * 1.12);
    default: return Math.round(phoneSize * baseScale);
  }
};

const getModalButtonLayout = () => {
  const scale = getScreenScale();
  if (scale === 'extraSmall') {
    return { direction: 'column', buttonMargin: responsiveSpacing(6), fontSize: responsiveFont(14) };
  }
  return { direction: 'row', buttonMargin: 0, fontSize: responsiveFont(15) };
};

const GAME_NAME_OPTIONS = [
  'Trivia Champions', 'Brain Busters Quiz', 'Golden Challenge', 'Knowledge Showdown',
  'Dare Masters', 'Quiz Wizards', 'The Big Brain Game', 'Mind Blasters',
  'Ultimate Trivia Battle', 'Champions Arena', 'Trivia Titans', 'Dare Devils Quiz',
  'Gameshow Legends', 'Victory Challenge', 'Celebrity Trivia',
];

const getRandomGameName = () =>
  GAME_NAME_OPTIONS[Math.floor(Math.random() * GAME_NAME_OPTIONS.length)];

const SpectacularErrorModal = ({ visible, errorType, errorMessage, onRetry, onCancel }) => {
  const [retryAttempts, setRetryAttempts] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const sparkleRotate = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const curtainLeft = useRef(new Animated.Value(-SCREEN_WIDTH / 2)).current;
  const curtainRight = useRef(new Animated.Value(SCREEN_WIDTH / 2)).current;

  useEffect(() => {
    if (!visible) {
      setRetryAttempts(0);
      return undefined;
    }

    fadeAnim.setValue(0);
    scaleAnim.setValue(0.85);
    curtainLeft.setValue(-SCREEN_WIDTH / 2);
    curtainRight.setValue(SCREEN_WIDTH / 2);

    const entrance = Animated.sequence([
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 240, useNativeDriver: true }),
        Animated.timing(curtainLeft, { toValue: -SCREEN_WIDTH, duration: 550, useNativeDriver: true }),
        Animated.timing(curtainRight, { toValue: SCREEN_WIDTH, duration: 550, useNativeDriver: true }),
      ]),
      Animated.spring(scaleAnim, { toValue: 1, tension: 65, friction: 8, useNativeDriver: true }),
    ]);

    const spinLoop = Animated.loop(
      Animated.timing(sparkleRotate, {
        toValue: 1,
        duration: 8000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.04, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    );

    entrance.start();
    spinLoop.start();
    pulseLoop.start();

    return () => {
      entrance.stop();
      spinLoop.stop();
      pulseLoop.stop();
    };
  }, [visible, fadeAnim, scaleAnim, sparkleRotate, pulseAnim, curtainLeft, curtainRight]);

  const getErrorDetails = () => {
    switch (errorType) {
      case 'authentication':
        return {
          title: 'Connection Timeout',
          subtitle: 'Arcade servers are taking a moment...',
          icon: 'wifi-off',
          color: ARCADE.coral,
          suggestions: ['Check your internet connection', 'Switch between WiFi and cellular', 'Restart the app if it persists'],
        };
      case 'network':
        return {
          title: 'Network Intermission',
          subtitle: 'Signal dropped or room code not found.',
          icon: 'signal-off',
          color: ARCADE.gold,
          suggestions: ['Double-check the 4-letter room code', 'Verify TV vs. remote join mode', 'Ask the host if the lobby is still open'],
        };
      case 'server':
        return {
          title: 'Server Break Time',
          subtitle: 'Backend is catching its breath.',
          icon: 'server-network-off',
          color: ARCADE.cyan,
          suggestions: ['Usually temporary', 'Retry in a few minutes', 'Check server status in the top bar'],
        };
      case 'room_creation':
        return {
          title: 'Room Setup Failed',
          subtitle: 'Could not open your stage room.',
          icon: 'home-circle-outline',
          color: ARCADE.magenta,
          suggestions: ['Try another game name', 'Confirm Firebase connection', 'Retry hosting'],
        };
      default:
        return {
          title: 'Technical Difficulty',
          subtitle: 'Something unexpected happened.',
          icon: 'alert-circle-outline',
          color: ARCADE.coral,
          suggestions: ['Retry the last action', 'Return to menu and re-enter', 'Check connection status'],
        };
    }
  };

  const handleRetry = async () => {
    setIsRetrying(true);
    setRetryAttempts((prev) => prev + 1);
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await onRetry();
    } finally {
      setIsRetrying(false);
    }
  };

  const details = getErrorDetails();
  const sparkleInterpolation = sparkleRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const renderActionButton = (onPress, label, buttonStyle, icon, disabled = false) => {
    const content = (
      <Animated.View
        style={[
          styles.spectacularErrorButton,
          buttonStyle,
          disabled && styles.errorDisabledButton,
          { transform: [{ scale: pulseAnim }] },
        ]}
      >
        {icon && (
          <MaterialCommunityIcons
            name={icon}
            size={responsiveSize(19)}
            color="#FFFFFF"
            style={styles.errorButtonIcon}
          />
        )}
        <Text style={styles.spectacularErrorButtonText}>{label}</Text>
      </Animated.View>
    );

    if (Platform.OS === 'android') {
      return (
        <View style={styles.buttonWrapper}>
          <TouchableNativeFeedback
            onPress={disabled ? undefined : onPress}
            background={disabled ? null : TouchableNativeFeedback.Ripple(ARCADE.gold, false)}
            disabled={disabled}
          >
            {content}
          </TouchableNativeFeedback>
        </View>
      );
    }
    return (
      <TouchableOpacity onPress={disabled ? undefined : onPress} disabled={disabled} activeOpacity={0.8}>
        {content}
      </TouchableOpacity>
    );
  };

  return (
    <Modal animationType="none" transparent visible={visible} onRequestClose={onCancel}>
      <View style={styles.spectacularErrorOverlay}>
        <Animated.View style={[styles.stageCurtainLeft, { transform: [{ translateX: curtainLeft }] }]} />
        <Animated.View style={[styles.stageCurtainRight, { transform: [{ translateX: curtainRight }] }]} />

        <Animated.View
          style={[
            styles.spectacularErrorModal,
            { opacity: fadeAnim, transform: [{ scale: scaleAnim }] },
          ]}
        >
          <Animated.View style={[styles.floatingSparkle1, { transform: [{ rotate: sparkleInterpolation }] }]}>
            <MaterialCommunityIcons name="sparkles" size={18} color={ARCADE.gold} />
          </Animated.View>

          <View style={styles.spectacularErrorHeader}>
            <MaterialCommunityIcons name={details.icon} size={responsiveSize(50)} color={details.color} />
            <Text style={styles.spectacularErrorTitle}>{details.title}</Text>
            <Text style={styles.spectacularErrorSubtitle}>{details.subtitle}</Text>
          </View>

          <View style={styles.errorMessageContainer}>
            <Text style={styles.errorMessage}>{errorMessage}</Text>
          </View>

          <View style={styles.suggestionsContainer}>
            <Text style={styles.suggestionsTitle}>Quick Fixes</Text>
            {details.suggestions.map((tip, i) => (
              <View key={i} style={styles.suggestionItem}>
                <Text style={styles.suggestionBullet}>•</Text>
                <Text style={styles.suggestionText}>{tip}</Text>
              </View>
            ))}
          </View>

          {retryAttempts > 0 && (
            <View style={styles.retryIndicator}>
              <Text style={styles.retryText}>Attempt {retryAttempts}/3</Text>
            </View>
          )}

          <View style={styles.spectacularButtonContainer}>
            {renderActionButton(
              handleRetry,
              isRetrying ? 'Retrying...' : `Try Again${retryAttempts > 0 ? ` (${retryAttempts + 1})` : ''}`,
              styles.retryButton,
              isRetrying ? 'loading' : 'refresh',
              isRetrying
            )}
            {renderActionButton(onCancel, 'Back to Menu', styles.cancelButton, 'arrow-left')}
          </View>

          {isRetrying && (
            <View style={styles.retryLoadingOverlay}>
              <ActivityIndicator size="large" color={ARCADE.gold} />
              <Text style={styles.retryLoadingText}>Reconnecting...</Text>
            </View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
};

const ConnectionScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const firebase = useFirebase();

  const isMountedRef = useRef(true);
  const timersRef = useRef([]);
  const hasShownModalRef = useRef(false);
  const hostPlayerNameInputRef = useRef(null);
  const joinRoomCodeInputRef = useRef(null);
  const tvRoomCodeInputRef = useRef(null);

  const [errorState, setErrorState] = useState(null);
  const [errorType, setErrorType] = useState(null);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [lastAttemptedAction, setLastAttemptedAction] = useState(null);

  const [mode, setMode] = useState(null);
  const [gameName, setGameName] = useState(() => getRandomGameName());
  const [hostPlayerName, setHostPlayerName] = useState('');
  const [joinPlayerName, setJoinPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [quickCode, setQuickCode] = useState('');
  const [lastRoomCode, setLastRoomCode] = useState('');

  const [tvPlayerName, setTvPlayerName] = useState('');
  const [tvRoomCode, setTvRoomCode] = useState('');
  const [lastTvRoomCode, setLastTvRoomCode] = useState('');
  const [tvConnectModalVisible, setTvConnectModalVisible] = useState(false);

  const [isCreatingGame, setIsCreatingGame] = useState(false);
  const [isJoiningGame, setIsJoiningGame] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState('Joining Room...');

  const [showGameInfoModal, setShowGameInfoModal] = useState(false);
  const [gameCreationInfo, setGameCreationInfo] = useState({ name: '', roomCode: '', hostName: '' });
  const [joinGameModalVisible, setJoinGameModalVisible] = useState(false);
  const [hostSetupModalVisible, setHostSetupModalVisible] = useState(false);
  const [serverStatusModalVisible, setServerStatusModalVisible] = useState(false);

  const [isWarmingUp, setIsWarmingUp] = useState(true);
  const [authPreloadComplete, setAuthPreloadComplete] = useState(false);
  const [buttonStates, setButtonStates] = useState({ host: 'ready', join: 'ready', tv: 'ready' });

  const spotlightRotate = useRef(new Animated.Value(0)).current;
  const titlePulse = useRef(new Animated.Value(1)).current;
  const curtainLeft = useRef(new Animated.Value(-SCREEN_WIDTH / 2)).current;
  const curtainRight = useRef(new Animated.Value(SCREEN_WIDTH / 2)).current;

  const defaultDisplayName =
    firebase?.userProfile?.profile?.nickname ||
    firebase?.userProfile?.username ||
    '';

  const friendsCount = Array.isArray(firebase?.friends) ? firebase.friends.length : 0;

  const scheduleTimer = useCallback((fn, ms) => {
    const id = setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      if (isMountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(LAST_ROOM_STORAGE_KEY),
      AsyncStorage.getItem(LAST_TV_ROOM_STORAGE_KEY),
    ])
      .then(([savedRemote, savedTv]) => {
        if (!isMountedRef.current) return;
        if (savedRemote) setLastRoomCode(savedRemote.toUpperCase());
        if (savedTv) setLastTvRoomCode(savedTv.toUpperCase());
      })
      .catch(() => {});
  }, []);

  const persistLastRoom = useCallback((code, isTv = false) => {
    const clean = (code || '').trim().toUpperCase();
    if (clean.length === 4) {
      if (isTv) {
        setLastTvRoomCode(clean);
        AsyncStorage.setItem(LAST_TV_ROOM_STORAGE_KEY, clean).catch(() => {});
      } else {
        setLastRoomCode(clean);
        AsyncStorage.setItem(LAST_ROOM_STORAGE_KEY, clean).catch(() => {});
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;

    const entrance = Animated.sequence([
      Animated.parallel([
        Animated.timing(curtainLeft, {
          toValue: -SCREEN_WIDTH,
          duration: 850,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(curtainRight, {
          toValue: SCREEN_WIDTH,
          duration: 850,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.spring(titlePulse, { toValue: 1.03, tension: 45, friction: 8, useNativeDriver: true }),
    ]);

    const spotlightLoop = Animated.loop(
      Animated.timing(spotlightRotate, {
        toValue: 1,
        duration: 18000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    entrance.start();
    spotlightLoop.start();

    return () => {
      isMountedRef.current = false;
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
      entrance.stop();
      spotlightLoop.stop();
    };
  }, [curtainLeft, curtainRight, titlePulse, spotlightRotate]);

  const handleError = useCallback((error, type = 'unknown', attemptedAction = null) => {
    if (!isMountedRef.current) return;
    if (attemptedAction) setLastAttemptedAction(attemptedAction);

    const msg = error instanceof Error ? error.message : String(error || 'Unknown error occurred');
    let detectedType = type;
    if (msg.toLowerCase().includes('auth')) detectedType = 'authentication';
    else if (
      msg.toLowerCase().includes('network') ||
      msg.toLowerCase().includes('not found') ||
      msg.toLowerCase().includes('live tv stage') ||
      msg.toLowerCase().includes('remote multiplayer')
    ) {
      detectedType = 'network';
    } else if (msg.toLowerCase().includes('server')) {
      detectedType = 'server';
    } else if (msg.toLowerCase().includes('room')) {
      detectedType = 'room_creation';
    }

    setErrorType(detectedType);
    setErrorState(msg);
    setShowErrorModal(true);
    setIsCreatingGame(false);
    setIsJoiningGame(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  }, []);

  useEffect(() => {
    let intervalId = null;
    const warmupTimeout = scheduleTimer(() => {
      if (firebase?.user && !firebase?.isLoading && !firebase?.error) {
        setIsWarmingUp(false);
        setAuthPreloadComplete(true);
        return;
      }

      if (firebase?.signInAnonymouslyIfNeeded && !firebase?.user) {
        firebase.signInAnonymouslyIfNeeded().catch(() => {});
      }

      let attempts = 0;
      intervalId = setInterval(() => {
        attempts += 1;
        if (firebase?.user && !firebase?.isLoading && !firebase?.error) {
          clearInterval(intervalId);
          if (isMountedRef.current) {
            setIsWarmingUp(false);
            setAuthPreloadComplete(true);
          }
        } else if (attempts >= 10) {
          clearInterval(intervalId);
          if (isMountedRef.current) setIsWarmingUp(false);
        }
      }, 250);
    }, 200);

    return () => {
      clearTimeout(warmupTimeout);
      if (intervalId) clearInterval(intervalId);
    };
  }, [firebase, scheduleTimer]);

  useEffect(() => {
    if (firebase?.user && !firebase?.isLoading && !firebase?.error && isWarmingUp) {
      setIsWarmingUp(false);
      setAuthPreloadComplete(true);
    }
  }, [firebase?.user, firebase?.isLoading, firebase?.error, isWarmingUp]);

  useEffect(() => {
    if (firebase?.error) {
      handleError(firebase.error, 'authentication');
    }
  }, [firebase?.error, handleError]);

  const ensureFirebaseReady = useCallback(async () => {
    if (firebase?.user && !firebase?.isLoading && !firebase?.error) return true;
    try {
      if (firebase?.signInAnonymouslyIfNeeded) {
        await firebase.signInAnonymouslyIfNeeded();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [firebase]);

  const handleHostGamePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setButtonStates((prev) => ({ ...prev, host: 'pressed' }));
    setGameName(getRandomGameName());
    setHostPlayerName(defaultDisplayName);

    scheduleTimer(() => {
      setHostSetupModalVisible(true);
      setButtonStates((prev) => ({ ...prev, host: 'ready' }));
    }, 100);

    ensureFirebaseReady();
  };

  const handleJoinGamePress = (prefillCode = '') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setButtonStates((prev) => ({ ...prev, join: 'pressed' }));
    setJoinPlayerName(defaultDisplayName);
    setRoomCode(prefillCode);

    scheduleTimer(() => {
      setJoinGameModalVisible(true);
      setButtonStates((prev) => ({ ...prev, join: 'ready' }));
    }, 100);

    ensureFirebaseReady();
  };

  const handleTVConnection = (prefillCode = '') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setButtonStates((prev) => ({ ...prev, tv: 'pressed' }));
    setTvPlayerName(defaultDisplayName);
    setTvRoomCode(prefillCode || lastTvRoomCode || '');

    scheduleTimer(() => {
      setTvConnectModalVisible(true);
      setButtonStates((prev) => ({ ...prev, tv: 'ready' }));
    }, 100);

    ensureFirebaseReady();
  };

  const executeJoinRoom = async (targetCode, playerNameToUse) => {
    const cleanedRoomCode = targetCode.trim().toUpperCase();
    if (cleanedRoomCode.length !== 4) {
      Alert.alert('Invalid Code', 'Please enter a valid 4-character room code.');
      return;
    }

    const trimmedPlayerName = playerNameToUse.trim();
    if (!trimmedPlayerName) {
      handleJoinGamePress(cleanedRoomCode);
      return;
    }

    setJoinGameModalVisible(false);
    setLoadingLabel('Joining Room...');
    setIsJoiningGame(true);
    Keyboard.dismiss();

    try {
      const ready = await ensureFirebaseReady();
      if (!ready) throw new Error('Unable to connect to game servers');

      await firebase.joinRoom(cleanedRoomCode, trimmedPlayerName);
      persistLastRoom(cleanedRoomCode, false);
      setIsJoiningGame(false);
      setQuickCode('');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      navigation.navigate('LobbyScreen', {
        isHost: false,
        isLiveTv: false,
        roomCode: cleanedRoomCode,
        playerName: trimmedPlayerName,
      });
    } catch (error) {
      setIsJoiningGame(false);
      handleError(error, 'network', 'joinRoom');
    }
  };

  const executeJoinLiveTvRoom = async (targetCode, playerNameToUse) => {
    const cleanedRoomCode = targetCode.trim().toUpperCase();
    if (cleanedRoomCode.length !== 4) {
      Alert.alert('Invalid Code', 'Please enter the 4-character TV room code.');
      return;
    }

    const trimmedPlayerName = playerNameToUse.trim();
    if (!trimmedPlayerName) {
      Alert.alert('Invalid Name', 'Please enter your name.');
      return;
    }

    setTvConnectModalVisible(false);
    setLoadingLabel('Connecting to Live TV Stage...');
    setIsJoiningGame(true);
    Keyboard.dismiss();

    try {
      const ready = await ensureFirebaseReady();
      if (!ready) throw new Error('Unable to connect to game servers');

      if (typeof firebase?.joinLiveTvRoom !== 'function') {
        throw new Error('Live TV room connection is not available.');
      }

      await firebase.joinLiveTvRoom(cleanedRoomCode, trimmedPlayerName);
      persistLastRoom(cleanedRoomCode, true);
      setIsJoiningGame(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      navigation.navigate('LobbyScreen', {
        isHost: false,
        isLiveTv: true,
        roomCode: cleanedRoomCode,
        playerName: trimmedPlayerName,
      });
    } catch (error) {
      setIsJoiningGame(false);
      handleError(error, 'network', 'joinLiveTvRoom');
    }
  };

  const handleQuickJoinSubmit = () => {
    const cleaned = quickCode.trim().toUpperCase();
    if (cleaned.length !== 4) {
      handleJoinGamePress(cleaned);
      return;
    }
    if (defaultDisplayName) {
      executeJoinRoom(cleaned, defaultDisplayName);
    } else {
      handleJoinGamePress(cleaned);
    }
  };

  const handleCreateRoomSubmit = async () => {
    const trimmedGameName = gameName.trim();
    const trimmedHostName = hostPlayerName.trim();
    if (!trimmedGameName || !trimmedHostName) {
      Alert.alert('Invalid Input', 'Please fill in all fields.');
      return;
    }

    setHostSetupModalVisible(false);
    setMode('host');
    setIsCreatingGame(true);

    try {
      const ready = await ensureFirebaseReady();
      if (!ready) throw new Error('Unable to connect to game servers');

      const realRoomCode = await firebase.createRoom(trimmedHostName, {
        timeLimit: 20,
        rounds: 5,
      });

      persistLastRoom(realRoomCode, false);
      setIsCreatingGame(false);
      setMode(null);
      setGameCreationInfo({
        name: trimmedGameName,
        roomCode: realRoomCode,
        hostName: trimmedHostName,
      });
      setShowGameInfoModal(true);
      hasShownModalRef.current = true;

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (Platform.OS === 'android') {
        ToastAndroid.show('Game created successfully!', ToastAndroid.SHORT);
      }
    } catch (error) {
      setMode(null);
      handleError(error, 'room_creation', 'createRoom');
    }
  };

  const handleJoinGameSubmit = () => {
    if (!joinPlayerName.trim()) {
      Alert.alert('Invalid Name', 'Please enter your name.');
      return;
    }
    executeJoinRoom(roomCode, joinPlayerName);
  };

  const handleTvConnectSubmit = () => {
    executeJoinLiveTvRoom(tvRoomCode, tvPlayerName);
  };

  const handleRetry = async () => {
    setShowErrorModal(false);
    setErrorState(null);
    const ready = await ensureFirebaseReady();
    if (!ready) {
      handleError(new Error('Failed to reconnect to game servers'), 'authentication', lastAttemptedAction);
      return;
    }

    if (lastAttemptedAction === 'createRoom') handleCreateRoomSubmit();
    else if (lastAttemptedAction === 'joinRoom') setJoinGameModalVisible(true);
    else if (lastAttemptedAction === 'joinLiveTvRoom') setTvConnectModalVisible(true);
    else if (lastAttemptedAction === 'host') handleHostGamePress();
    else if (lastAttemptedAction === 'join') handleJoinGamePress();
    else if (lastAttemptedAction === 'tv') handleTVConnection();
  };

  const handleErrorCancel = () => {
    setShowErrorModal(false);
    setErrorState(null);
    setLastAttemptedAction(null);
    setMode(null);
  };

  const handleGearPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setServerStatusModalVisible(true);
  };

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;

      const onBackPress = () => {
        if (showErrorModal) { setShowErrorModal(false); return true; }
        if (tvConnectModalVisible) { setTvConnectModalVisible(false); return true; }
        if (joinGameModalVisible) { setJoinGameModalVisible(false); return true; }
        if (hostSetupModalVisible) { setHostSetupModalVisible(false); return true; }
        if (serverStatusModalVisible) { setServerStatusModalVisible(false); return true; }
        if (showGameInfoModal) { setShowGameInfoModal(false); return true; }
        return false;
      };

      const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => {
        if (sub && typeof sub.remove === 'function') {
          sub.remove();
        } else if (typeof BackHandler.removeEventListener === 'function') {
          BackHandler.removeEventListener('hardwareBackPress', onBackPress);
        }
      };
    }, [
      showErrorModal,
      tvConnectModalVisible,
      joinGameModalVisible,
      hostSetupModalVisible,
      serverStatusModalVisible,
      showGameInfoModal,
    ])
  );

  useEffect(() => {
    if (!navigation || typeof navigation.addListener !== 'function') return undefined;
    const unsubscribe = navigation.addListener('focus', () => {
      hasShownModalRef.current = false;
      setShowGameInfoModal(false);
    });
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [navigation]);

  const spotlightInterpolation = spotlightRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const renderArcadeCard = (key, iconNode, title, subtext, accentColor, onPress) => {
    const isPressed = buttonStates[key] === 'pressed';
    const cardBody = (
      <View
        style={[
          styles.spectacularButton,
          { borderColor: accentColor },
          isPressed && { transform: [{ scale: 0.97 }], opacity: 0.88 },
        ]}
      >
        <View style={[styles.cardIconRing, { borderColor: accentColor }]}>
          {iconNode}
        </View>
        <View style={styles.cardTextCol}>
          <Text style={styles.spectacularButtonText}>{title}</Text>
          <Text style={styles.spectacularButtonSubtext}>{subtext}</Text>
        </View>
        <AntDesign name="right" size={16} color={accentColor} />
      </View>
    );

    return (
      <View style={styles.buttonContainer}>
        {Platform.OS === 'android' ? (
          <View style={styles.buttonWrapper}>
            <TouchableNativeFeedback
              onPress={onPress}
              background={TouchableNativeFeedback.Ripple(accentColor, false)}
            >
              {cardBody}
            </TouchableNativeFeedback>
          </View>
        ) : (
          <TouchableOpacity onPress={onPress} activeOpacity={0.85}>
            {cardBody}
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderOptionsMode = () => {
    const isOnline = Boolean(firebase?.isConnected);
    const statusColor = isWarmingUp && !authPreloadComplete
      ? ARCADE.cyan
      : isOnline
        ? ARCADE.mint
        : ARCADE.coral;
    const statusLabel = isWarmingUp && !authPreloadComplete
      ? 'SYNCING SERVERS...'
      : isOnline
        ? 'ARCADE SERVERS LIVE'
        : 'RECONNECTING';

    return (
      <View style={styles.spectacularPlayerSection}>
        <View style={styles.statusStrip}>
          <TouchableOpacity
            style={styles.statusPill}
            onPress={handleGearPress}
            activeOpacity={0.8}
          >
            <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
            <Text style={[styles.statusPillText, { color: statusColor }]}>{statusLabel}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.friendsShortcutPill}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              navigation.navigate('FriendsScreen');
            }}
            activeOpacity={0.8}
          >
            <Ionicons name="people" size={14} color={ARCADE.cyan} />
            <Text style={styles.friendsShortcutText}>
              {friendsCount > 0 ? `Friends (${friendsCount})` : 'Friends'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.cardsStack}>
          {renderArcadeCard(
            'host',
            isWarmingUp && !authPreloadComplete ? (
              <ActivityIndicator size="small" color={ARCADE.gold} />
            ) : (
              <MaterialCommunityIcons name="access-point" size={responsiveSize(26)} color={ARCADE.gold} />
            ),
            'Host a Game',
            'Create a remote room (no dares) & invite friends.',
            ARCADE.gold,
            handleHostGamePress
          )}

          {renderArcadeCard(
            'join',
            isWarmingUp && !authPreloadComplete ? (
              <ActivityIndicator size="small" color={ARCADE.cyan} />
            ) : (
              <MaterialCommunityIcons name="account-multiple-plus" size={responsiveSize(26)} color={ARCADE.cyan} />
            ),
            'Join a Game',
            'Enter a 4-letter code for remote friend rooms.',
            ARCADE.cyan,
            () => handleJoinGamePress('')
          )}

          <View style={styles.quickJoinBox}>
            <View style={styles.quickJoinTopRow}>
              <Text style={styles.quickJoinLabel}>QUICK REMOTE CODE</Text>
              {lastRoomCode.length === 4 && (
                <TouchableOpacity
                  style={styles.lastRoomChip}
                  onPress={() => {
                    setQuickCode(lastRoomCode);
                    if (defaultDisplayName) {
                      executeJoinRoom(lastRoomCode, defaultDisplayName);
                    } else {
                      handleJoinGamePress(lastRoomCode);
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name="history" size={13} color={ARCADE.gold} />
                  <Text style={styles.lastRoomChipText}>Rejoin {lastRoomCode}</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.quickJoinInputRow}>
              <TextInput
                style={styles.quickJoinInput}
                value={quickCode}
                onChangeText={(text) => {
                  if (/^[A-Za-z0-9]*$/.test(text) && text.length <= 4) {
                    setQuickCode(text.toUpperCase());
                  }
                }}
                placeholder="ABCD"
                placeholderTextColor="rgba(196, 181, 253, 0.45)"
                autoCapitalize="characters"
                maxLength={4}
                returnKeyType="go"
                onSubmitEditing={handleQuickJoinSubmit}
              />
              <TouchableOpacity
                style={[
                  styles.quickJoinGoBtn,
                  quickCode.length !== 4 && styles.quickJoinGoBtnMuted,
                ]}
                onPress={handleQuickJoinSubmit}
                activeOpacity={0.85}
              >
                <Text style={styles.quickJoinGoText}>
                  {quickCode.length === 4 ? 'JOIN' : 'ENTER'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {renderArcadeCard(
            'tv',
            <Ionicons name="tv" size={responsiveSize(25)} color={ARCADE.magenta} />,
            'Connect to TV Game',
            lastTvRoomCode
              ? `Join venue stage with dares • Last: ${lastTvRoomCode}`
              : 'Join an in-person Live TV Stage room with dares.',
            ARCADE.magenta,
            () => handleTVConnection(lastTvRoomCode)
          )}
        </View>

        <View style={styles.stageFooter}>
          <View style={styles.marqueeRail}>
            {Array.from({ length: 12 }).map((_, idx) => (
              <View
                key={idx}
                style={[
                  styles.marqueeBulb,
                  { backgroundColor: MARQUEE_COLORS[idx % MARQUEE_COLORS.length] },
                ]}
              />
            ))}
          </View>
          <Text style={styles.stageFooterNote}>
            Remote games: TriviaONLY • Live TV Stage: local-style Trivia + Dares
          </Text>
        </View>
      </View>
    );
  };

  const renderModalButtons = (onCancel, onSubmit, submitLabel, disabled = false) => {
    const layout = getModalButtonLayout();
    return (
      <View style={[styles.modalButtonContainer, { flexDirection: layout.direction }]}>
        <TouchableOpacity
          style={[
            styles.androidModalButton,
            styles.androidCancelButton,
            layout.direction === 'column' && { width: '100%', marginBottom: layout.buttonMargin },
          ]}
          onPress={onCancel}
          activeOpacity={0.75}
        >
          <Text style={[styles.androidCancelButtonText, { fontSize: layout.fontSize }]}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.androidModalButton,
            styles.androidSubmitButton,
            layout.direction === 'column' && { width: '100%' },
            disabled && styles.androidDisabledButton,
          ]}
          onPress={onSubmit}
          disabled={disabled}
          activeOpacity={0.75}
        >
          <Text style={[styles.androidModalButtonText, { fontSize: layout.fontSize }]}>
            {submitLabel}
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <LinearGradient colors={[ARCADE.bgDeep, ARCADE.bgPlum, '#0B041E']} style={styles.container}>
        <Animated.View
          style={[styles.spotlightEffect, { transform: [{ rotate: spotlightInterpolation }] }]}
          pointerEvents="none"
        >
          <LinearGradient
            colors={['rgba(34,211,238,0.06)', 'rgba(244,63,142,0.12)', 'rgba(251,191,36,0.06)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.spotlightGradient}
          />
        </Animated.View>

        <View
          style={[
            styles.spectacularHeader,
            { paddingTop: Math.max(insets.top + 8, Platform.OS === 'ios' ? 56 : 36) },
          ]}
        >
          <TouchableOpacity
            style={styles.spectacularBackButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.8}
          >
            <View style={styles.backButtonGradient}>
              <AntDesign name="arrow-left" size={responsiveSize(21)} color={ARCADE.gold} />
            </View>
          </TouchableOpacity>

          <Animated.View style={[styles.titleContainer, { transform: [{ scale: titlePulse }] }]}>
            <Text style={styles.spectacularTitle}>MULTIPLAYER</Text>
            <View style={styles.titleUnderline} />
          </Animated.View>

          <TouchableOpacity
            style={styles.spectacularGearButton}
            onPress={handleGearPress}
            activeOpacity={0.8}
          >
            <View style={styles.gearButtonGradient}>
              <MaterialCommunityIcons name="cog" size={responsiveSize(21)} color={ARCADE.cyan} />
            </View>
          </TouchableOpacity>
        </View>

        <View style={[styles.contentContainer, { paddingBottom: Math.max(insets.bottom + 10, 16) }]}>
          {mode === null ? (
            renderOptionsMode()
          ) : (
            <View style={[styles.spectacularPlayerSection, { justifyContent: 'center' }]}>
              <ActivityIndicator size="large" color={ARCADE.gold} />
              <Text style={[styles.sectionHeaderText, { color: '#FFFFFF', marginTop: 12 }]}>
                Preparing room...
              </Text>
            </View>
          )}
        </View>

        <Animated.View
          style={[styles.stageCurtainLeft, { transform: [{ translateX: curtainLeft }] }]}
          pointerEvents="none"
        />
        <Animated.View
          style={[styles.stageCurtainRight, { transform: [{ translateX: curtainRight }] }]}
          pointerEvents="none"
        />

        <SpectacularErrorModal
          visible={showErrorModal}
          errorType={errorType}
          errorMessage={errorState || 'Unknown error occurred'}
          onRetry={handleRetry}
          onCancel={handleErrorCancel}
        />

        <Modal
          animationType="fade"
          transparent
          visible={showGameInfoModal}
          onRequestClose={() => setShowGameInfoModal(false)}
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.spectacularModalOverlay}>
              <View style={styles.spectacularGameInfoModal}>
                <Text style={styles.spectacularModalTitle}>Room Ready</Text>
                <View style={styles.spectacularModalContent}>
                  <Text style={styles.gameInfoLabel}>Game Name</Text>
                  <Text style={styles.gameInfoValue}>{gameCreationInfo.name}</Text>
                  <Text style={[styles.gameInfoLabel, { marginTop: 14 }]}>Room Code</Text>
                  <Text style={styles.spectacularRoomCode}>{gameCreationInfo.roomCode}</Text>
                  <Text style={styles.gameInfoInstructions}>
                    Share this code with friends for remote TriviaONLY play.
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.spectacularModalButton}
                  onPress={() => {
                    const targetCode = gameCreationInfo.roomCode || firebase?.currentRoom;
                    const targetHostName = gameCreationInfo.hostName || hostPlayerName.trim();
                    setShowGameInfoModal(false);
                    scheduleTimer(() => {
                      navigation.navigate('LobbyScreen', {
                        isHost: true,
                        isLiveTv: false,
                        roomCode: targetCode,
                        playerName: targetHostName,
                      });
                    }, 120);
                  }}
                >
                  <Text style={styles.spectacularModalButtonText}>Continue to Lobby</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </Modal>

        <Modal
          animationType="fade"
          transparent
          visible={hostSetupModalVisible}
          onRequestClose={() => setHostSetupModalVisible(false)}
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.spectacularModalOverlay}>
              <View style={styles.spectacularGameInfoModal}>
                <Text style={styles.spectacularModalTitle}>Host Game Setup</Text>
                <View style={styles.spectacularModalContent}>
                  <Text style={styles.gameInfoLabel}>Game Name</Text>
                  <TextInput
                    style={styles.spectacularInput}
                    value={gameName}
                    onChangeText={setGameName}
                    placeholder="Game Name"
                    placeholderTextColor="rgba(255,255,255,0.45)"
                    maxLength={20}
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => hostPlayerNameInputRef.current?.focus()}
                  />
                  <Text style={styles.gameInfoLabel}>Your Name</Text>
                  <TextInput
                    ref={hostPlayerNameInputRef}
                    style={styles.spectacularInput}
                    value={hostPlayerName}
                    onChangeText={setHostPlayerName}
                    placeholder="Host Name"
                    placeholderTextColor="rgba(255,255,255,0.45)"
                    maxLength={20}
                    returnKeyType="done"
                    onSubmitEditing={handleCreateRoomSubmit}
                  />
                </View>
                {renderModalButtons(
                  () => setHostSetupModalVisible(false),
                  handleCreateRoomSubmit,
                  'Create Game'
                )}
              </View>
            </View>
          </TouchableWithoutFeedback>
        </Modal>

        <Modal
          animationType="fade"
          transparent
          visible={joinGameModalVisible}
          onRequestClose={() => setJoinGameModalVisible(false)}
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.spectacularModalOverlay}>
              <View style={styles.spectacularGameInfoModal}>
                <Text style={styles.spectacularModalTitle}>Join a Game</Text>
                <View style={styles.spectacularModalContent}>
                  <Text style={styles.gameInfoLabel}>Your Name</Text>
                  <TextInput
                    style={styles.spectacularInput}
                    value={joinPlayerName}
                    onChangeText={setJoinPlayerName}
                    placeholder="Your Name"
                    placeholderTextColor="rgba(255,255,255,0.45)"
                    maxLength={20}
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => joinRoomCodeInputRef.current?.focus()}
                  />
                  <Text style={styles.gameInfoLabel}>Room Code</Text>
                  <TextInput
                    ref={joinRoomCodeInputRef}
                    style={styles.spectacularRoomCodeInput}
                    value={roomCode}
                    onChangeText={(text) => {
                      if (/^[A-Za-z0-9]*$/.test(text) && text.length <= 4) {
                        setRoomCode(text.toUpperCase());
                      }
                    }}
                    placeholder="ABCD"
                    placeholderTextColor="rgba(255,255,255,0.45)"
                    autoCapitalize="characters"
                    maxLength={4}
                    returnKeyType="done"
                    textAlign="center"
                    onSubmitEditing={handleJoinGameSubmit}
                  />
                </View>
                {renderModalButtons(
                  () => setJoinGameModalVisible(false),
                  handleJoinGameSubmit,
                  'Join Game',
                  !joinPlayerName.trim() || roomCode.length !== 4
                )}
              </View>
            </View>
          </TouchableWithoutFeedback>
        </Modal>

        <Modal
          animationType="fade"
          transparent
          visible={tvConnectModalVisible}
          onRequestClose={() => setTvConnectModalVisible(false)}
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.spectacularModalOverlay}>
              <View style={styles.spectacularGameInfoModal}>
                <Text style={styles.spectacularModalTitle}>Connect to TV Game</Text>
                <View style={styles.spectacularModalContent}>
                  <Text style={styles.gameInfoLabel}>Your Name</Text>
                  <TextInput
                    style={styles.spectacularInput}
                    value={tvPlayerName}
                    onChangeText={setTvPlayerName}
                    placeholder="Your Name"
                    placeholderTextColor="rgba(255,255,255,0.45)"
                    maxLength={20}
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => tvRoomCodeInputRef.current?.focus()}
                  />
                  <Text style={styles.gameInfoLabel}>TV Room Code</Text>
                  <TextInput
                    ref={tvRoomCodeInputRef}
                    style={styles.spectacularRoomCodeInput}
                    value={tvRoomCode}
                    onChangeText={(text) => {
                      if (/^[A-Za-z0-9]*$/.test(text) && text.length <= 4) {
                        setTvRoomCode(text.toUpperCase());
                      }
                    }}
                    placeholder="MPV4"
                    placeholderTextColor="rgba(255,255,255,0.45)"
                    autoCapitalize="characters"
                    maxLength={4}
                    returnKeyType="done"
                    textAlign="center"
                    onSubmitEditing={handleTvConnectSubmit}
                  />
                  <Text style={styles.gameInfoInstructions}>
                    In-person stage mode: includes Trivia, Dares &amp; crowd voting.
                  </Text>
                </View>
                {renderModalButtons(
                  () => setTvConnectModalVisible(false),
                  handleTvConnectSubmit,
                  'Connect',
                  !tvPlayerName.trim() || tvRoomCode.length !== 4
                )}
              </View>
            </View>
          </TouchableWithoutFeedback>
        </Modal>

        <Modal
          animationType="fade"
          transparent
          visible={serverStatusModalVisible}
          onRequestClose={() => setServerStatusModalVisible(false)}
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.spectacularModalOverlay}>
              <View style={styles.spectacularGameInfoModal}>
                <Text style={styles.spectacularModalTitle}>Server Status</Text>
                <View style={styles.spectacularModalContent}>
                  <View style={styles.serverStatusIndicator}>
                    <MaterialCommunityIcons
                      name={firebase?.isConnected ? 'check-circle' : 'close-circle'}
                      size={responsiveSize(24)}
                      color={firebase?.isConnected ? ARCADE.mint : ARCADE.coral}
                      style={styles.serverStatusIcon}
                    />
                    <Text
                      style={[
                        styles.serverStatusText,
                        { color: firebase?.isConnected ? ARCADE.mint : ARCADE.coral },
                      ]}
                    >
                      {firebase?.isConnected ? 'Connected' : 'Disconnected'}
                    </Text>
                  </View>
                  <Text style={styles.serverDescription}>
                    Powered by Firebase Realtime Database.
                    {firebase?.error ? `\nError: ${firebase.error}` : ''}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.spectacularModalButton}
                  onPress={() => setServerStatusModalVisible(false)}
                >
                  <Text style={styles.spectacularModalButtonText}>Close</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </Modal>

        {(isCreatingGame || isJoiningGame) && (
          <View style={styles.spectacularLoadingOverlay}>
            <View style={styles.spectacularLoadingContainer}>
              <ActivityIndicator size="large" color={ARCADE.gold} />
              <Text style={styles.spectacularLoadingText}>
                {isCreatingGame ? 'Creating Your Game...' : loadingLabel}
              </Text>
            </View>
          </View>
        )}
      </LinearGradient>
    </TouchableWithoutFeedback>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ARCADE.bgDeep },
  spotlightEffect: {
    position: 'absolute',
    width: SCREEN_WIDTH * 2,
    height: SCREEN_HEIGHT * 2,
    top: -SCREEN_HEIGHT / 2,
    left: -SCREEN_WIDTH / 2,
    zIndex: 1,
  },
  spotlightGradient: { width: '100%', height: '100%' },
  stageCurtainLeft: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: SCREEN_WIDTH / 2,
    height: SCREEN_HEIGHT,
    backgroundColor: '#4C0519',
    zIndex: 10,
    borderRightWidth: 3,
    borderRightColor: ARCADE.gold,
  },
  stageCurtainRight: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: SCREEN_WIDTH / 2,
    height: SCREEN_HEIGHT,
    backgroundColor: '#4C0519',
    zIndex: 10,
    borderLeftWidth: 3,
    borderLeftColor: ARCADE.gold,
  },
  spectacularHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: responsiveSpacing(18),
    paddingBottom: responsiveSpacing(12),
    backgroundColor: 'rgba(18, 8, 46, 0.94)',
    borderBottomWidth: 2,
    borderBottomColor: ARCADE.gold,
    zIndex: 5,
  },
  spectacularBackButton: { borderRadius: 21, overflow: 'hidden' },
  backButtonGradient: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    backgroundColor: ARCADE.bgPlum,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleContainer: { alignItems: 'center' },
  spectacularTitle: {
    fontSize: responsiveFont(20),
    fontWeight: '900',
    color: ARCADE.gold,
    letterSpacing: 1.4,
  },
  titleUnderline: {
    width: responsiveSize(96),
    height: 3,
    backgroundColor: ARCADE.magenta,
    marginTop: 4,
    borderRadius: 2,
  },
  spectacularGearButton: { borderRadius: 21, overflow: 'hidden' },
  gearButtonGradient: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
    backgroundColor: ARCADE.bgPlum,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentContainer: { flex: 1, paddingHorizontal: responsiveSpacing(16), paddingTop: responsiveSpacing(14), zIndex: 3 },
  spectacularPlayerSection: {
    flex: 1,
    justifyContent: 'space-between',
    backgroundColor: ARCADE.stageGlass,
    borderRadius: 22,
    padding: responsiveSpacing(16),
    borderWidth: 1.5,
    borderColor: 'rgba(244, 63, 142, 0.5)',
  },
  statusStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ARCADE.slotBg,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    gap: 7,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusPillText: { fontSize: responsiveFont(11), fontWeight: '900', letterSpacing: 0.7 },
  friendsShortcutPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(34, 211, 238, 0.14)',
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: ARCADE.cyan,
    gap: 6,
  },
  friendsShortcutText: { color: '#FFFFFF', fontSize: responsiveFont(12), fontWeight: '800' },
  cardsStack: { gap: responsiveSpacing(11) },
  buttonContainer: { width: '100%' },
  buttonWrapper: { borderRadius: 16, overflow: 'hidden' },
  spectacularButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ARCADE.slotBg,
    borderRadius: 16,
    paddingVertical: responsiveSpacing(15),
    paddingHorizontal: responsiveSpacing(16),
    borderWidth: 2,
    gap: 14,
  },
  cardIconRing: {
    width: responsiveSize(48),
    height: responsiveSize(48),
    borderRadius: 14,
    backgroundColor: 'rgba(37, 18, 89, 0.9)',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTextCol: { flex: 1 },
  spectacularButtonText: { color: '#FFFFFF', fontSize: responsiveFont(17), fontWeight: '900', marginBottom: 2 },
  spectacularButtonSubtext: { color: ARCADE.textMuted, fontSize: responsiveFont(12), lineHeight: 16 },
  quickJoinBox: {
    backgroundColor: ARCADE.slotBg,
    borderRadius: 16,
    padding: responsiveSpacing(12),
    borderWidth: 1.5,
    borderColor: 'rgba(34, 211, 238, 0.45)',
  },
  quickJoinTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  quickJoinLabel: {
    color: ARCADE.cyan,
    fontSize: responsiveFont(10),
    fontWeight: '900',
    letterSpacing: 1,
  },
  lastRoomChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(251, 191, 36, 0.16)',
    borderWidth: 1,
    borderColor: ARCADE.gold,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    gap: 5,
  },
  lastRoomChipText: { color: ARCADE.gold, fontSize: responsiveFont(11), fontWeight: '800' },
  quickJoinInputRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  quickJoinInput: {
    flex: 1,
    backgroundColor: ARCADE.bgDeep,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 14,
    color: ARCADE.gold,
    fontSize: responsiveFont(18),
    fontWeight: '900',
    letterSpacing: 6,
    textAlign: 'center',
  },
  quickJoinGoBtn: {
    backgroundColor: ARCADE.cyan,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickJoinGoBtnMuted: { opacity: 0.75 },
  quickJoinGoText: { color: ARCADE.bgDeep, fontSize: responsiveFont(14), fontWeight: '900', letterSpacing: 0.8 },
  stageFooter: { alignItems: 'center', paddingTop: 4 },
  marqueeRail: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  marqueeBulb: { width: 6, height: 6, borderRadius: 3 },
  stageFooterNote: {
    color: ARCADE.textMuted,
    fontSize: responsiveFont(11),
    fontWeight: '700',
    textAlign: 'center',
  },
  sectionHeaderText: { fontSize: responsiveFont(16), fontWeight: '700', textAlign: 'center' },
  spectacularErrorOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 4, 28, 0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: responsiveSpacing(20),
  },
  spectacularErrorModal: {
    backgroundColor: ARCADE.bgPlum,
    borderRadius: 24,
    padding: responsiveSpacing(24),
    width: '100%',
    maxWidth: 400,
    borderWidth: 2.5,
    borderColor: ARCADE.gold,
  },
  floatingSparkle1: { position: 'absolute', top: 14, right: 16 },
  spectacularErrorHeader: { alignItems: 'center', marginBottom: 16 },
  spectacularErrorTitle: { fontSize: responsiveFont(22), fontWeight: '900', color: ARCADE.gold, marginTop: 10 },
  spectacularErrorSubtitle: { fontSize: responsiveFont(13), color: 'rgba(255,255,255,0.8)', marginTop: 4 },
  errorMessageContainer: {
    backgroundColor: ARCADE.slotBg,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: ARCADE.coral,
  },
  errorMessage: { color: '#FFFFFF', fontSize: responsiveFont(13) },
  suggestionsContainer: { marginBottom: 16 },
  suggestionsTitle: { color: ARCADE.cyan, fontSize: responsiveFont(14), fontWeight: '800', marginBottom: 8 },
  suggestionItem: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 6 },
  suggestionBullet: { color: ARCADE.gold, marginRight: 8, fontWeight: '900' },
  suggestionText: { color: 'rgba(255,255,255,0.88)', fontSize: responsiveFont(13), flex: 1 },
  retryIndicator: {
    backgroundColor: 'rgba(251, 191, 36, 0.14)',
    borderRadius: 10,
    padding: 8,
    marginBottom: 12,
  },
  retryText: { color: ARCADE.gold, fontSize: responsiveFont(12), textAlign: 'center', fontWeight: '700' },
  spectacularButtonContainer: { width: '100%' },
  spectacularErrorButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1.5,
    marginBottom: 10,
  },
  retryButton: { backgroundColor: '#059669', borderColor: ARCADE.mint },
  cancelButton: { backgroundColor: ARCADE.slotBg, borderColor: 'rgba(255,255,255,0.35)' },
  errorDisabledButton: { opacity: 0.5 },
  errorButtonIcon: { marginRight: 8 },
  spectacularErrorButtonText: { color: '#FFFFFF', fontSize: responsiveFont(15), fontWeight: '800' },
  retryLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(18, 8, 46, 0.94)',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  retryLoadingText: { color: ARCADE.gold, marginTop: 12, fontSize: responsiveFont(15), fontWeight: '700' },
  spectacularModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 4, 28, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: responsiveSpacing(18),
  },
  spectacularGameInfoModal: {
    backgroundColor: ARCADE.bgPlum,
    borderRadius: 24,
    padding: responsiveSpacing(22),
    width: '92%',
    maxWidth: 400,
    alignItems: 'center',
    borderWidth: 2.5,
    borderColor: ARCADE.gold,
  },
  spectacularModalTitle: { color: ARCADE.gold, fontSize: responsiveFont(22), fontWeight: '900', marginBottom: 14 },
  spectacularModalContent: {
    width: '100%',
    backgroundColor: ARCADE.slotBg,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  gameInfoLabel: { color: ARCADE.cyan, fontSize: responsiveFont(13), fontWeight: '800', marginBottom: 6 },
  gameInfoValue: {
    color: '#FFFFFF',
    fontSize: responsiveFont(16),
    fontWeight: '700',
    backgroundColor: ARCADE.bgDeep,
    padding: 10,
    borderRadius: 10,
  },
  spectacularRoomCode: {
    color: ARCADE.gold,
    fontSize: responsiveFont(30),
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 8,
    backgroundColor: ARCADE.bgDeep,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
  },
  gameInfoInstructions: { color: 'rgba(255,255,255,0.8)', textAlign: 'center', marginTop: 12, fontSize: responsiveFont(12) },
  spectacularModalButton: {
    backgroundColor: ARCADE.gold,
    paddingVertical: 13,
    paddingHorizontal: 28,
    borderRadius: 16,
    width: '100%',
    alignItems: 'center',
  },
  spectacularModalButtonText: { color: ARCADE.bgDeep, fontSize: responsiveFont(15), fontWeight: '900' },
  spectacularInput: {
    backgroundColor: ARCADE.bgDeep,
    color: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
    borderRadius: 12,
    fontSize: responsiveFont(15),
    padding: 12,
    marginBottom: 12,
    textAlign: 'center',
  },
  spectacularRoomCodeInput: {
    backgroundColor: ARCADE.bgDeep,
    color: ARCADE.gold,
    borderWidth: 2,
    borderColor: ARCADE.gold,
    borderRadius: 14,
    fontSize: responsiveFont(28),
    padding: 14,
    letterSpacing: 8,
    fontWeight: '900',
  },
  modalButtonContainer: { justifyContent: 'space-between', width: '100%', gap: 10 },
  androidModalButton: {
    flex: 1,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  androidCancelButton: { backgroundColor: ARCADE.bgDeep, borderColor: 'rgba(255,255,255,0.35)' },
  androidSubmitButton: { backgroundColor: ARCADE.mint, borderColor: ARCADE.mint },
  androidDisabledButton: { opacity: 0.45 },
  androidCancelButtonText: { color: '#FFFFFF', fontWeight: '900' },
  androidModalButtonText: { color: ARCADE.bgDeep, fontWeight: '900' },
  serverStatusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ARCADE.bgDeep,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  serverStatusIcon: { marginRight: 10 },
  serverStatusText: { fontSize: responsiveFont(17), fontWeight: '900' },
  serverDescription: { color: 'rgba(255,255,255,0.8)', textAlign: 'center', fontSize: responsiveFont(13), lineHeight: 19 },
  spectacularLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(10, 4, 28, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  spectacularLoadingContainer: {
    backgroundColor: ARCADE.bgPlum,
    padding: 28,
    borderRadius: 22,
    alignItems: 'center',
    borderWidth: 2.5,
    borderColor: ARCADE.gold,
    minWidth: 240,
  },
  spectacularLoadingText: { color: '#FFFFFF', marginTop: 14, fontSize: responsiveFont(15), fontWeight: '800', textAlign: 'center' },
});

export default ConnectionScreen;

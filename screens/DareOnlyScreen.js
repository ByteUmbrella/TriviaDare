import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ImageBackground,
  StyleSheet,
  StatusBar,
  Dimensions,
  Animated,
  Image,
  Modal,
  Platform,
  BackHandler,
  Easing,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGame } from '../Context/GameContext';
import { useCustomDares } from '../Context/CustomDaresContext';
import PlayerModal from '../Context/PlayerModal';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import * as Animatable from 'react-native-animatable';
import { achievementTracker } from '../Context/AchievementTracker';

import spicy from '../Packs/DaresOnly/spicy.json';
import adventureseekers from '../Packs/DaresOnly/adventure_seekers.json';
import bar from '../Packs/DaresOnly/bar.json';
import couples from '../Packs/DaresOnly/couples.json';
import familyfriendly from '../Packs/DaresOnly/family_friendly.json';
import icebreakers from '../Packs/DaresOnly/icebreakers.json';
import musicmania from '../Packs/DaresOnly/music_mania.json';
import girlsnightout from '../Packs/DaresOnly/girls_night_out.json';
import guysnightout from '../Packs/DaresOnly/guys_night_out.json';
import officefun from '../Packs/DaresOnly/office_fun.json';
import outinpublic from '../Packs/DaresOnly/out_in_public.json';
import houseparty from '../Packs/DaresOnly/house_party.json';

const ARCADE = {
  bgDeep: '#12082E',
  bgSurface: '#1B0D42',
  bgCard: '#231154',
  bgElevated: '#2D176B',
  scrim: 'rgba(18, 8, 46, 0.82)',
  gold: '#FFD700',
  cyan: '#00E5FF',
  magenta: '#FF2E93',
  mint: '#00F5A0',
  amber: '#FF9E00',
  textPrimary: '#FFFFFF',
  textMuted: '#C4B5FD',
};

const MARQUEE_BULBS = [ARCADE.gold, ARCADE.cyan, ARCADE.magenta, ARCADE.mint];

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const IS_TABLET =
  Platform.OS === 'ios'
    ? (SCREEN_WIDTH >= 768 && SCREEN_HEIGHT >= 1024) || SCREEN_HEIGHT / SCREEN_WIDTH < 1.6
    : SCREEN_WIDTH >= 600 || SCREEN_HEIGHT / SCREEN_WIDTH < 1.6;

const responsiveSize = (phoneSize) => (IS_TABLET ? Math.round(phoneSize * 1.2) : phoneSize);

const scaleFontSize = (size) => {
  const scaleFactor = Math.min(SCREEN_WIDTH / 375, SCREEN_HEIGHT / 812);
  if (IS_TABLET) {
    return Math.round(size * Math.max(scaleFactor * 1.15, 1.25));
  }
  return Math.round(size * scaleFactor);
};

const CARD_W = IS_TABLET ? responsiveSize(330) : Math.min(SCREEN_WIDTH * 0.76, 304);
const CARD_H = Math.round(CARD_W * 1.44);

const shuffleArray = (items) => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const trackAchievementSafely = async (trackingFunction) => {
  try {
    await trackingFunction();
  } catch (error) {
    if (__DEV__) {
      console.warn('Achievement tracking error:', error);
    }
  }
};

const packData = {
  spicy,
  adventureseekers,
  bar,
  couples,
  familyfriendly,
  icebreakers,
  musicmania,
  officefun,
  outinpublic,
  houseparty,
  girlsnightout,
  guysnightout,
};

const packImages = {
  familyfriendly: require('../assets/DaresOnly/familyfun.jpg'),
  icebreakers: require('../assets/DaresOnly/icebreakers.jpg'),
  couples: require('../assets/DaresOnly/couples.jpg'),
  outinpublic: require('../assets/DaresOnly/public.jpg'),
  musicmania: require('../assets/DaresOnly/music.jpg'),
  officefun: require('../assets/DaresOnly/office.jpg'),
  adventureseekers: require('../assets/DaresOnly/adventure.jpg'),
  bar: require('../assets/DaresOnly/bar.jpg'),
  guysnightout: require('../assets/DaresOnly/guysnightout.jpg'),
  girlsnightout: require('../assets/DaresOnly/girlsnightout.jpg'),
  spicy: require('../assets/DaresOnly/spicy.jpg'),
  houseparty: require('../assets/DaresOnly/houseparty.jpg'),
};

const MarqueeStrip = ({ count = 14 }) => (
  <View style={styles.marqueeStrip} pointerEvents="none">
    {Array.from({ length: count }, (_, i) => {
      const color = MARQUEE_BULBS[i % MARQUEE_BULBS.length];
      return (
        <View
          key={`bulb-${i}`}
          style={[styles.marqueeBulb, { backgroundColor: color, shadowColor: color }]}
        />
      );
    })}
  </View>
);

const ArcadeAlert = ({
  visible,
  title,
  message,
  onCancel,
  onConfirm,
  cancelText = 'Cancel',
  confirmText = 'Confirm',
}) => (
  <Modal
    transparent
    visible={visible}
    animationType="fade"
    statusBarTranslucent={Platform.OS === 'android'}
  >
    <View style={styles.alertOverlay}>
      <Animatable.View animation="fadeIn" duration={220} style={styles.alertContainer}>
        <Text style={styles.alertTitle}>{title}</Text>
        <MarqueeStrip count={9} />
        <Text style={styles.alertMessage}>{message}</Text>

        <View style={styles.alertButtonContainer}>
          <TouchableOpacity
            style={styles.alertCancelButton}
            onPress={onCancel}
            activeOpacity={0.75}
          >
            <Text style={styles.alertCancelText}>{cancelText}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.alertConfirmButton}
            onPress={onConfirm}
            activeOpacity={0.75}
          >
            <Text style={styles.alertConfirmText}>{confirmText}</Text>
          </TouchableOpacity>
        </View>
      </Animatable.View>
    </View>
  </Modal>
);

const DareOnlyScreen = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const { players = [], setPlayers, addPendingDare, pendingDares = [] } = useGame();
  const { getCustomDares } = useCustomDares();

  const rawPackName = route.params?.packName || 'Family Friendly';
  const packKey = rawPackName.toLowerCase().replace(/\s+/g, '');
  const dareCount = Number(route.params?.dareCount) || 5;

  const [dares, setDares] = useState([]);
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [completedDares, setCompletedDares] = useState(() => Array(players.length).fill(0));
  const [currentDareIndex, setCurrentDareIndex] = useState(0);
  const [currentDareCompleted, setCurrentDareCompleted] = useState(null);
  const [playerModalVisible, setPlayerModalVisible] = useState(false);
  const [daresAsked, setDaresAsked] = useState(() => Array(players.length).fill(0));
  const [showResults, setShowResults] = useState(false);
  const [flippedOnce, setFlippedOnce] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isFirstRender, setIsFirstRender] = useState(true);

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    title: '',
    message: '',
    onConfirm: () => {},
    confirmText: 'Yes',
    cancelText: 'No',
  });

  const isMountedRef = useRef(true);
  const timersRef = useRef([]);
  const gameStartTrackedRef = useRef(false);

  const cardPosition = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const cardOpacity = useRef(new Animated.Value(1)).current;
  const cardRotation = useRef(new Animated.Value(0)).current;
  const cardScale = useRef(new Animated.Value(1)).current;
  const cardShadowOpacity = useRef(new Animated.Value(0.5)).current;
  const cardFlipRotation = useRef(new Animated.Value(0)).current;

  const revealAnim = useRef(new Animated.Value(0)).current;
  const confettiFallAnim = useRef(new Animated.Value(0)).current;
  const buttonScaleAnim = useRef(new Animated.Value(1)).current;
  const spotlightAnim = useRef(new Animated.Value(0)).current;
  const cardShineAnim = useRef(new Animated.Value(0)).current;
  const flipPromptPulse = useRef(new Animated.Value(1)).current;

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
      cardPosition.stopAnimation();
      cardOpacity.stopAnimation();
      cardRotation.stopAnimation();
      cardScale.stopAnimation();
      cardShadowOpacity.stopAnimation();
      cardFlipRotation.stopAnimation();
      revealAnim.stopAnimation();
      confettiFallAnim.stopAnimation();
      buttonScaleAnim.stopAnimation();
      spotlightAnim.stopAnimation();
      cardShineAnim.stopAnimation();
      flipPromptPulse.stopAnimation();
    };
  }, [
    buttonScaleAnim,
    cardFlipRotation,
    cardOpacity,
    cardPosition,
    cardRotation,
    cardScale,
    cardShadowOpacity,
    cardShineAnim,
    confettiFallAnim,
    flipPromptPulse,
    revealAnim,
    spotlightAnim,
  ]);

  const isGameOver =
    players.length > 0 && daresAsked.length > 0 && daresAsked.every((count) => count >= dareCount);

  const neonConfetti = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        top: Math.random() * SCREEN_HEIGHT * 0.75,
        left: Math.random() * (SCREEN_WIDTH - 24),
        width: 8 + Math.random() * 8,
        height: 14 + Math.random() * 12,
        rotate: Math.random() * 360,
        color: MARQUEE_BULBS[i % MARQUEE_BULBS.length],
      })),
    []
  );

  const showCustomAlert = useCallback((config) => {
    setAlertConfig({
      title: config.title || 'Alert',
      message: config.message || '',
      onConfirm: config.onConfirm || (() => {}),
      confirmText: config.confirmText || 'OK',
      cancelText: config.cancelText || 'Cancel',
    });
    setAlertVisible(true);
  }, []);

  const startRevealAnimation = useCallback(() => {
    revealAnim.setValue(0);
    Animated.spring(revealAnim, {
      toValue: 1,
      friction: 8,
      tension: 40,
      useNativeDriver: true,
    }).start();
  }, [revealAnim]);

  const handleShowResults = useCallback(async () => {
    await trackAchievementSafely(() => achievementTracker.trackGameComplete('DaresONLY'));
    if (!isMountedRef.current) return;

    Animated.sequence([
      Animated.timing(buttonScaleAnim, {
        toValue: 0.92,
        duration: 90,
        useNativeDriver: true,
      }),
      Animated.parallel([
        Animated.timing(buttonScaleAnim, {
          toValue: 1.08,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(revealAnim, {
          toValue: 2,
          duration: 380,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(buttonScaleAnim, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (!finished || !isMountedRef.current) return;
      const targetRoute = pendingDares.length > 0 ? 'PendingDares' : 'EndGameScreen';
      navigation.navigate(targetRoute, {
        players: players.map((p) => p?.name || p),
        completedDares,
        packName: packKey,
        gameMode: 'DaresONLY',
        fromResults: true,
      });
    });
  }, [
    buttonScaleAnim,
    completedDares,
    navigation,
    packKey,
    pendingDares.length,
    players,
    revealAnim,
  ]);

  useEffect(() => {
    if (players.length > 0 && !isLoading && !gameStartTrackedRef.current) {
      gameStartTrackedRef.current = true;
      trackAchievementSafely(() =>
        achievementTracker.trackGameStart(
          players.map((player) => player?.name || player),
          'DaresONLY',
          packKey
        )
      );
    }
  }, [players, isLoading, packKey]);

  useEffect(() => {
    if (isFirstRender && !isLoading && !showResults) {
      cardPosition.setValue({ x: -SCREEN_WIDTH, y: 80 });
      cardOpacity.setValue(0);
      cardRotation.setValue(-12);
      cardScale.setValue(0.92);

      Animated.parallel([
        Animated.timing(cardPosition, {
          toValue: { x: 0, y: 0 },
          duration: 550,
          useNativeDriver: true,
          easing: Easing.out(Easing.back(1.4)),
        }),
        Animated.timing(cardOpacity, {
          toValue: 1,
          duration: 360,
          useNativeDriver: true,
        }),
        Animated.timing(cardRotation, {
          toValue: 0,
          duration: 550,
          useNativeDriver: true,
          easing: Easing.out(Easing.back(1.2)),
        }),
        Animated.timing(cardScale, {
          toValue: 1,
          duration: 550,
          useNativeDriver: true,
          easing: Easing.out(Easing.back(1.2)),
        }),
        Animated.sequence([
          Animated.delay(250),
          Animated.spring(cardShadowOpacity, {
            toValue: 1,
            friction: 6,
            useNativeDriver: true,
          }),
        ]),
      ]).start(({ finished }) => {
        if (finished && isMountedRef.current) {
          setIsFirstRender(false);
        }
      });
    }
  }, [
    isFirstRender,
    isLoading,
    showResults,
    cardOpacity,
    cardPosition,
    cardRotation,
    cardScale,
    cardShadowOpacity,
  ]);

  useEffect(() => {
    if (isLoading || showResults) return undefined;
    const shineLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(cardShineAnim, { toValue: 1, duration: 2200, useNativeDriver: true }),
        Animated.timing(cardShineAnim, { toValue: 0, duration: 2200, useNativeDriver: true }),
      ])
    );
    shineLoop.start();
    return () => shineLoop.stop();
  }, [isLoading, showResults, cardShineAnim]);

  useEffect(() => {
    if (flippedOnce || isLoading || showResults) {
      flipPromptPulse.setValue(1);
      return undefined;
    }
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(flipPromptPulse, { toValue: 1.06, duration: 750, useNativeDriver: true }),
        Animated.timing(flipPromptPulse, { toValue: 1, duration: 750, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [flippedOnce, isLoading, showResults, flipPromptPulse]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;
      const onBackPress = () => {
        if (isGameOver) {
          handleShowResults();
          return true;
        }
        showCustomAlert({
          title: 'Cash Out',
          message: 'End this VIP dare run and head to the finale screen?',
          confirmText: 'Cash Out',
          cancelText: 'Keep Playing',
          onConfirm: () => navigation.goBack(),
        });
        return true;
      };
      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => subscription?.remove?.();
    }, [isGameOver, handleShowResults, showCustomAlert, navigation])
  );

  useEffect(() => {
    if (!showResults) return undefined;
    const spotlightLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(spotlightAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
        Animated.timing(spotlightAnim, { toValue: 0.35, duration: 2000, useNativeDriver: true }),
      ])
    );
    const confettiAnim = Animated.timing(confettiFallAnim, {
      toValue: 1,
      duration: 2400,
      useNativeDriver: true,
    });

    spotlightLoop.start();
    confettiAnim.start();

    return () => {
      spotlightLoop.stop();
      confettiAnim.stop();
    };
  }, [showResults, spotlightAnim, confettiFallAnim]);

  useEffect(() => {
    let active = true;
    (async () => {
      const totalNeeded = dareCount * Math.max(players.length, 1);
      try {
        const baseDares = Array.isArray(packData[packKey]) ? packData[packKey] : [];
        const custom = await getCustomDares(rawPackName).catch(() => []);
        const customTexts = Array.isArray(custom)
          ? custom.map((item) => (typeof item === 'string' ? item : item?.text)).filter(Boolean)
          : [];
        const combinedPool = [...baseDares, ...customTexts];
        const dealt = shuffleArray(combinedPool).slice(0, totalNeeded);
        if (active && isMountedRef.current) {
          setDares(dealt);
        }
      } catch {
        if (active && isMountedRef.current) {
          showCustomAlert({
            title: 'Deck Load Error',
            message: 'Could not deal this dare deck. Please try again.',
            confirmText: 'Return',
            onConfirm: () => navigation.goBack(),
          });
        }
      } finally {
        if (active && isMountedRef.current) {
          setIsLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [packKey, rawPackName, dareCount, players.length, getCustomDares, navigation, showCustomAlert]);

  useEffect(() => {
    if (isGameOver && !showResults) {
      setShowResults(true);
      startRevealAnimation();
    }
  }, [isGameOver, showResults, startRevealAnimation]);

  useEffect(() => {
    setDaresAsked((prev) => {
      const next = Array(players.length).fill(0);
      for (let i = 0; i < players.length; i += 1) {
        next[i] = Math.min(prev[i] || 0, dareCount);
      }
      return next;
    });
    setCompletedDares((prev) => {
      const next = Array(players.length).fill(0);
      for (let i = 0; i < players.length; i += 1) {
        next[i] = Math.min(prev[i] || 0, dareCount);
      }
      return next;
    });
  }, [dareCount, players.length]);

  const currentDare = dares.length > 0 ? dares[currentDareIndex] : 'No dares available';
  const playerName = players[currentPlayerIndex]?.name || players[currentPlayerIndex] || 'Player';
  const maxCompleted = useMemo(
    () => (completedDares.length ? Math.max(...completedDares) : 0),
    [completedDares]
  );

  const handleDareCompletion = async (completed) => {
    setCurrentDareCompleted(completed);
    if (completed === true) {
      await trackAchievementSafely(() => achievementTracker.trackDareCompleted());
    }
  };

  const handleNextPlayer = () => {
    if (currentDareCompleted === null || players.length === 0) return;
    const nextDareCount = (daresAsked[currentPlayerIndex] || 0) + 1;
    if (nextDareCount > dareCount) return;

    if (currentDareCompleted === true) {
      setCompletedDares((prev) => {
        const updated = [...prev];
        updated[currentPlayerIndex] = Math.min((updated[currentPlayerIndex] || 0) + 1, dareCount);
        return updated;
      });
    } else if (currentDareCompleted === 'needTime') {
      addPendingDare(currentDare, players[currentPlayerIndex]);
    }

    setDaresAsked((prev) => {
      const updated = [...prev];
      updated[currentPlayerIndex] = nextDareCount;
      return updated;
    });

    setCurrentPlayerIndex((prev) => (prev + 1) % players.length);
    if (currentDareIndex < dares.length - 1) {
      setCurrentDareIndex((prev) => prev + 1);
    }

    setCurrentDareCompleted(null);
    setFlippedOnce(false);
    cardFlipRotation.setValue(0);

    Animated.parallel([
      Animated.timing(cardPosition, {
        toValue: { x: -SCREEN_WIDTH - 100, y: 90 },
        duration: 360,
        useNativeDriver: true,
        easing: Easing.out(Easing.cubic),
      }),
      Animated.timing(cardOpacity, { toValue: 0, duration: 260, useNativeDriver: true }),
      Animated.timing(cardRotation, { toValue: -18, duration: 360, useNativeDriver: true }),
      Animated.timing(cardShadowOpacity, { toValue: 0, duration: 180, useNativeDriver: true }),
    ]).start(({ finished }) => {
      if (!finished || !isMountedRef.current) return;
      scheduleTimer(() => {
        cardPosition.setValue({ x: SCREEN_WIDTH, y: 24 });
        cardRotation.setValue(14);
        cardScale.setValue(0.92);
        Animated.parallel([
          Animated.timing(cardPosition, {
            toValue: { x: 0, y: 0 },
            duration: 520,
            useNativeDriver: true,
            easing: Easing.out(Easing.back(1.4)),
          }),
          Animated.timing(cardOpacity, { toValue: 1, duration: 340, useNativeDriver: true }),
          Animated.timing(cardRotation, {
            toValue: 0,
            duration: 520,
            useNativeDriver: true,
            easing: Easing.out(Easing.back(1.2)),
          }),
          Animated.timing(cardScale, {
            toValue: 1,
            duration: 520,
            useNativeDriver: true,
            easing: Easing.out(Easing.back(1.2)),
          }),
          Animated.sequence([
            Animated.delay(220),
            Animated.spring(cardShadowOpacity, { toValue: 1, friction: 6, useNativeDriver: true }),
          ]),
        ]).start();
      }, 60);
    });
  };

  const handleEndGame = () => {
    showCustomAlert({
      title: 'Cash Out Early?',
      message: 'Finish this dare run now and head to the finale screen with current tallies?',
      confirmText: 'Cash Out',
      cancelText: 'Keep Playing',
      onConfirm: async () => {
        await trackAchievementSafely(() => achievementTracker.trackGameComplete('DaresONLY'));
        if (isMountedRef.current) {
          setShowResults(true);
          startRevealAnimation();
        }
      },
    });
  };

  const handleAddPlayer = (newPlayer) => {
    setPlayers((prev) => {
      const updated = [...prev, newPlayer];
      const round = Math.min(...daresAsked, 0);
      setCompletedDares((c) => [...c, 0]);
      setDaresAsked((a) => [...a, round]);
      return updated;
    });
  };

  const handleRemovePlayer = (index) => {
    if (players.length <= 2) {
      showCustomAlert({
        title: 'Minimum Players',
        message: 'At least two players are required for Dares Only.',
        confirmText: 'OK',
        cancelText: 'Close',
        onConfirm: () => {},
      });
      return;
    }
    setPlayers((prev) => {
      const updated = prev.filter((_, i) => i !== index);
      setCompletedDares((c) => c.filter((_, i) => i !== index));
      setDaresAsked((a) => a.filter((_, i) => i !== index));
      if (currentPlayerIndex >= updated.length) setCurrentPlayerIndex(0);
      return updated;
    });
  };

  const flipCard = () => {
    if (flippedOnce) return;
    setFlippedOnce(true);
    Animated.timing(cardFlipRotation, {
      toValue: 1,
      duration: 540,
      useNativeDriver: true,
      easing: Easing.out(Easing.back(1.35)),
    }).start();
  };

  const shinePosition = cardShineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['-150%', '250%'],
  });

  const frontInterpolate = cardFlipRotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  const backInterpolate = cardFlipRotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['180deg', '360deg'],
  });

  const cardAnimatedStyle = {
    transform: [
      { translateX: cardPosition.x },
      { translateY: cardPosition.y },
      {
        rotate: cardRotation.interpolate({
          inputRange: [-20, 0, 20],
          outputRange: ['-20deg', '0deg', '20deg'],
        }),
      },
      { scale: cardScale },
    ],
    opacity: cardOpacity,
  };

  if (isLoading) {
    return (
      <ImageBackground source={require('../assets/questionscreen.jpg')} style={styles.container}>
        <View style={styles.scrim} />
        <StatusBar hidden />
        <View style={styles.loadingContainer}>
          <Animatable.Text animation="pulse" iterationCount="infinite" style={styles.loadingText}>
            Dealing foil deck...
          </Animatable.Text>
        </View>
      </ImageBackground>
    );
  }

  const activeDeckImage = packImages[packKey] || packImages.familyfriendly;
  const isNextReady = currentDareCompleted !== null && !isGameOver;
  const nextLabel = !flippedOnce
    ? 'FLIP CARD'
    : currentDareCompleted === null
      ? 'PICK RESULT'
      : 'NEXT PLAYER';

  return (
    <ImageBackground
      source={require('../assets/questionscreen.jpg')}
      style={styles.container}
      fadeDuration={Platform.OS === 'android' ? 250 : 0}
    >
      <View style={styles.scrim} />
      <StatusBar hidden />

      {showResults && (
        <Animated.View
          style={[
            styles.spotlight,
            {
              opacity: spotlightAnim,
              transform: [
                {
                  scale: spotlightAnim.interpolate({
                    inputRange: [0.35, 1],
                    outputRange: [0.92, 1.1],
                  }),
                },
              ],
            },
          ]}
        />
      )}

      <View
        style={[
          styles.screenBody,
          {
            paddingTop: Math.max(insets.top + 6, 18),
            paddingBottom: Math.max(insets.bottom + 10, 18),
          },
        ]}
      >
        <MarqueeStrip count={14} />

        {showResults ? (
          <View style={styles.resultsContainer}>
            {neonConfetti.map((piece, index) => (
              <Animated.View
                key={`confetti-${index}`}
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  width: piece.width,
                  height: piece.height,
                  borderRadius: 3,
                  backgroundColor: piece.color,
                  top: piece.top,
                  left: piece.left,
                  transform: [
                    { rotate: `${piece.rotate}deg` },
                    {
                      translateY: confettiFallAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-40, 80],
                      }),
                    },
                  ],
                  opacity: confettiFallAnim.interpolate({
                    inputRange: [0, 0.75, 1],
                    outputRange: [0.9, 0.85, 0],
                  }),
                }}
              />
            ))}

            <View style={styles.cardSpreadContainer}>
              {[0, 1, 2].map((index) => (
                <Image
                  key={`card-${index}`}
                  source={activeDeckImage}
                  style={[
                    styles.spreadCard,
                    {
                      transform: [
                        { rotate: `${(index - 1) * 16}deg` },
                        { translateX: (index - 1) * 14 },
                      ],
                      zIndex: 3 - index,
                    },
                  ]}
                />
              ))}
            </View>

            <Animated.View
              style={[
                styles.resultsButtonContainer,
                {
                  transform: [{ scale: buttonScaleAnim }],
                  opacity: revealAnim.interpolate({
                    inputRange: [0, 0.4, 1],
                    outputRange: [0, 0.6, 1],
                  }),
                },
              ]}
            >
              <TouchableOpacity
                style={styles.resultsButton}
                onPress={handleShowResults}
                activeOpacity={0.85}
              >
                <Ionicons name="trophy" size={26} color={ARCADE.bgDeep} />
                <Text style={styles.resultsButtonText}>SHOW RESULTS</Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        ) : (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.scoreboardScroll}
              contentContainerStyle={styles.scoreboardContent}
            >
              {players.map((player, idx) => {
                const name = player?.name || player || `P${idx + 1}`;
                const count = completedDares[idx] || 0;
                const isActive = idx === currentPlayerIndex;
                const isLeader = count > 0 && count === maxCompleted;

                return (
                  <View
                    key={`p-chip-${idx}`}
                    style={[
                      styles.playerChip,
                      isActive && styles.playerChipActive,
                      isLeader && !isActive && styles.playerChipLeader,
                    ]}
                  >
                    <Text
                      style={[
                        styles.playerChipName,
                        isActive && styles.playerChipNameActive,
                      ]}
                      numberOfLines={1}
                    >
                      {name}
                    </Text>
                    <Text
                      style={[
                        styles.playerChipScore,
                        isActive && styles.playerChipScoreActive,
                      ]}
                    >
                      {isLeader ? '👑 ' : ''}
                      {count}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>

            <View style={styles.turnCard}>
              <View style={styles.turnTopRow}>
                <View style={styles.deckTag}>
                  <Ionicons name="layers" size={12} color={ARCADE.cyan} />
                  <Text style={styles.deckTagText} numberOfLines={1}>
                    {rawPackName.toUpperCase()}
                  </Text>
                </View>

                <View style={styles.roundTag}>
                  <Text style={styles.roundTagText}>
                    CARD {Math.min((daresAsked[currentPlayerIndex] || 0) + 1, dareCount)} /{' '}
                    {dareCount}
                  </Text>
                </View>
              </View>

              <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
                {playerName}
              </Text>

              <View style={styles.turnSubRow}>
                <Ionicons name="checkmark-circle" size={14} color={ARCADE.mint} />
                <Text style={styles.turnSubText}>
                  {completedDares[currentPlayerIndex] || 0} Dares Completed
                </Text>
              </View>
            </View>

            <View style={styles.cardStage}>
              <Animated.View
                style={[
                  styles.cardShadow,
                  {
                    opacity: cardShadowOpacity,
                    transform: [
                      {
                        translateX: cardPosition.x.interpolate({
                          inputRange: [-SCREEN_WIDTH, 0, SCREEN_WIDTH],
                          outputRange: [-10, 0, 10],
                          extrapolate: 'clamp',
                        }),
                      },
                      {
                        translateY: cardPosition.y.interpolate({
                          inputRange: [-100, 0, 100],
                          outputRange: [-5, 6, 15],
                          extrapolate: 'clamp',
                        }),
                      },
                    ],
                  },
                ]}
              />

              <Animated.View style={[styles.dareContainer, cardAnimatedStyle]}>
                <TouchableOpacity
                  onPress={flipCard}
                  activeOpacity={0.92}
                  style={styles.cardTouchable}
                >
                  <Animated.View
                    style={[
                      styles.card,
                      {
                        transform: [{ rotateY: frontInterpolate }],
                        backfaceVisibility: 'hidden',
                      },
                    ]}
                  >
                    <Image
                      source={activeDeckImage}
                      style={styles.cardImage}
                      fadeDuration={Platform.OS === 'android' ? 250 : 0}
                    />
                    <Animated.View
                      style={[styles.cardShine, { transform: [{ translateX: shinePosition }] }]}
                    />
                    {!flippedOnce && (
                      <Animated.View
                        style={[
                          styles.cardHint,
                          { transform: [{ scale: flipPromptPulse }] },
                        ]}
                      >
                        <Ionicons name="sync" size={14} color={ARCADE.bgDeep} />
                        <Text style={styles.cardHintText}>TAP TO FLIP</Text>
                      </Animated.View>
                    )}
                  </Animated.View>

                  <Animated.View
                    style={[
                      styles.card,
                      styles.cardBack,
                      {
                        transform: [{ rotateY: backInterpolate }],
                        backfaceVisibility: 'hidden',
                      },
                    ]}
                  >
                    <View style={styles.cardBackHeader}>
                      <Ionicons name="sparkles" size={15} color={ARCADE.cyan} />
                      <Text style={styles.cardPackName} numberOfLines={1}>
                        {rawPackName}
                      </Text>
                      <Ionicons name="sparkles" size={15} color={ARCADE.cyan} />
                    </View>

                    <View style={styles.dareTextContainer}>
                      <Text
                        style={styles.dareText}
                        adjustsFontSizeToFit
                        numberOfLines={8}
                        minimumFontScale={0.55}
                      >
                        {currentDare}
                      </Text>
                    </View>

                    <View style={styles.dareButtonsContainer}>
                      <TouchableOpacity
                        style={[
                          styles.dareButton,
                          styles.dareButtonDoneIdle,
                          currentDareCompleted === true && styles.dareButtonComplete,
                        ]}
                        onPress={() => handleDareCompletion(true)}
                        disabled={isGameOver}
                        activeOpacity={0.8}
                      >
                        <Ionicons
                          name="checkmark-circle"
                          size={24}
                          color={currentDareCompleted === true ? ARCADE.bgDeep : ARCADE.mint}
                        />
                        <Text
                          style={[
                            styles.dareOutcomeLabel,
                            { color: currentDareCompleted === true ? ARCADE.bgDeep : ARCADE.mint },
                          ]}
                        >
                          DONE
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.dareButton,
                          styles.moreTimeButton,
                          currentDareCompleted === 'needTime' && styles.moreTimeButtonActive,
                        ]}
                        onPress={() => handleDareCompletion('needTime')}
                        disabled={isGameOver}
                        activeOpacity={0.8}
                      >
                        <Ionicons
                          name="time"
                          size={24}
                          color={currentDareCompleted === 'needTime' ? ARCADE.bgDeep : ARCADE.amber}
                        />
                        <Text
                          style={[
                            styles.dareOutcomeLabel,
                            {
                              color:
                                currentDareCompleted === 'needTime' ? ARCADE.bgDeep : ARCADE.amber,
                            },
                          ]}
                        >
                          +TIME
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.dareButton,
                          styles.dareButtonSkipIdle,
                          currentDareCompleted === false && styles.dareButtonIncomplete,
                        ]}
                        onPress={() => handleDareCompletion(false)}
                        disabled={isGameOver}
                        activeOpacity={0.8}
                      >
                        <Ionicons
                          name="close-circle"
                          size={24}
                          color={
                            currentDareCompleted === false ? ARCADE.textPrimary : ARCADE.magenta
                          }
                        />
                        <Text
                          style={[
                            styles.dareOutcomeLabel,
                            {
                              color:
                                currentDareCompleted === false
                                  ? ARCADE.textPrimary
                                  : ARCADE.magenta,
                            },
                          ]}
                        >
                          SKIP
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </Animated.View>
                </TouchableOpacity>
              </Animated.View>
            </View>

            <View style={styles.bottomButtons}>
              <TouchableOpacity
                style={styles.endGameButton}
                onPress={handleEndGame}
                activeOpacity={0.8}
              >
                <Ionicons name="flag" size={18} color={ARCADE.magenta} />
                <Text style={styles.buttonText}>CASH OUT</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.nextPlayerButtonBottom,
                  !isNextReady && styles.nextPlayerButtonDisabled,
                ]}
                onPress={handleNextPlayer}
                disabled={!isNextReady}
                activeOpacity={0.85}
              >
                <Text
                  style={[
                    styles.nextButtonText,
                    !isNextReady && styles.nextButtonTextDisabled,
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {nextLabel}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.managePlayersButton}
                onPress={() => setPlayerModalVisible(true)}
                disabled={isGameOver}
                activeOpacity={0.8}
              >
                <Ionicons name="people" size={18} color={ARCADE.cyan} />
                <Text style={styles.buttonText}>PLAYERS</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>

      <ArcadeAlert
        visible={alertVisible}
        title={alertConfig.title}
        message={alertConfig.message}
        confirmText={alertConfig.confirmText}
        cancelText={alertConfig.cancelText}
        onConfirm={() => {
          setAlertVisible(false);
          alertConfig.onConfirm();
        }}
        onCancel={() => setAlertVisible(false)}
      />

      <PlayerModal
        isVisible={playerModalVisible}
        onClose={() => setPlayerModalVisible(false)}
        players={players}
        setPlayers={setPlayers}
        onAddPlayer={handleAddPlayer}
        onRemovePlayer={handleRemovePlayer}
      />
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ARCADE.bgDeep,
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: ARCADE.scrim,
  },
  screenBody: {
    flex: 1,
    paddingHorizontal: 14,
    justifyContent: 'space-between',
  },
  marqueeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.45)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    width: '100%',
  },
  marqueeBulb: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 4,
  },
  scoreboardScroll: {
    flexGrow: 0,
    marginTop: 6,
  },
  scoreboardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 2,
  },
  playerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  playerChipActive: {
    backgroundColor: ARCADE.bgElevated,
    borderColor: ARCADE.gold,
    borderWidth: 2,
  },
  playerChipLeader: {
    borderColor: 'rgba(0, 245, 160, 0.65)',
  },
  playerChipName: {
    color: ARCADE.textPrimary,
    fontSize: 12.5,
    fontWeight: '800',
    maxWidth: 86,
  },
  playerChipNameActive: {
    color: ARCADE.gold,
  },
  playerChipScore: {
    color: ARCADE.cyan,
    fontSize: 13,
    fontWeight: '900',
  },
  playerChipScoreActive: {
    color: ARCADE.mint,
  },
  turnCard: {
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: ARCADE.gold,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginTop: 6,
    alignItems: 'center',
    gap: 3,
  },
  turnTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    gap: 8,
  },
  deckTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: ARCADE.bgCard,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.45)',
    paddingHorizontal: 9,
    paddingVertical: 2,
    flexShrink: 1,
  },
  deckTagText: {
    color: ARCADE.cyan,
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  roundTag: {
    backgroundColor: ARCADE.bgElevated,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.5)',
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  roundTagText: {
    color: ARCADE.gold,
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  title: {
    fontSize: scaleFontSize(28),
    fontWeight: '900',
    color: ARCADE.gold,
    textAlign: 'center',
    letterSpacing: 0.6,
  },
  turnSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  turnSubText: {
    color: ARCADE.mint,
    fontSize: 11.5,
    fontWeight: '800',
  },
  cardStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
  },
  cardShadow: {
    position: 'absolute',
    width: CARD_W,
    height: CARD_H,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 229, 255, 0.16)',
    transform: [{ translateX: 8 }, { translateY: 8 }],
    zIndex: 1,
  },
  dareContainer: {
    width: CARD_W,
    height: CARD_H,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  cardTouchable: {
    width: '100%',
    height: '100%',
  },
  card: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
    borderWidth: 2.5,
    borderColor: ARCADE.gold,
    overflow: 'hidden',
    backgroundColor: ARCADE.bgDeep,
  },
  cardBack: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: ARCADE.bgSurface,
  },
  cardShine: {
    position: 'absolute',
    width: 44,
    height: '200%',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    transform: [{ rotate: '30deg' }],
  },
  cardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  cardHint: {
    position: 'absolute',
    top: 16,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ARCADE.cyan,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: ARCADE.bgDeep,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  cardHintText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: ARCADE.bgDeep,
    letterSpacing: 0.8,
  },
  cardBackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: ARCADE.bgCard,
    borderBottomWidth: 1.5,
    borderBottomColor: 'rgba(255, 215, 0, 0.5)',
  },
  cardPackName: {
    color: ARCADE.gold,
    fontWeight: '900',
    fontSize: 15,
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  dareTextContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  dareText: {
    color: ARCADE.textPrimary,
    textAlign: 'center',
    fontSize: scaleFontSize(24),
    lineHeight: scaleFontSize(32),
    fontWeight: '800',
  },
  dareButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 16,
    gap: 8,
  },
  dareButton: {
    flex: 1,
    height: 64,
    borderRadius: 16,
    backgroundColor: ARCADE.bgCard,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 3,
  },
  dareButtonDoneIdle: {
    borderColor: ARCADE.mint,
  },
  dareButtonSkipIdle: {
    borderColor: ARCADE.magenta,
  },
  moreTimeButton: {
    borderColor: ARCADE.amber,
  },
  moreTimeButtonActive: {
    backgroundColor: ARCADE.amber,
    borderColor: ARCADE.textPrimary,
  },
  dareButtonComplete: {
    backgroundColor: ARCADE.mint,
    borderColor: ARCADE.textPrimary,
  },
  dareButtonIncomplete: {
    backgroundColor: ARCADE.magenta,
    borderColor: ARCADE.textPrimary,
  },
  dareOutcomeLabel: {
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  bottomButtons: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
  },
  endGameButton: {
    flex: 1,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: ARCADE.magenta,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  nextPlayerButtonBottom: {
    flex: 1.35,
    backgroundColor: ARCADE.gold,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: ARCADE.textPrimary,
    paddingVertical: 13,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextPlayerButtonDisabled: {
    backgroundColor: ARCADE.bgSurface,
    borderColor: 'rgba(196, 181, 253, 0.45)',
    borderWidth: 1.5,
  },
  nextButtonText: {
    color: ARCADE.bgDeep,
    fontSize: 13.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  nextButtonTextDisabled: {
    color: ARCADE.textMuted,
  },
  managePlayersButton: {
    flex: 1,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  buttonText: {
    color: ARCADE.textPrimary,
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  resultsContainer: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  resultsButtonContainer: {
    zIndex: 10,
    marginTop: 150,
  },
  resultsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: ARCADE.gold,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: ARCADE.textPrimary,
    paddingHorizontal: 28,
    paddingVertical: 18,
  },
  resultsButtonText: {
    color: ARCADE.bgDeep,
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  cardSpreadContainer: {
    position: 'absolute',
    top: '32%',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
  },
  spreadCard: {
    position: 'absolute',
    width: 118,
    height: 164,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: ARCADE.cyan,
  },
  spotlight: {
    position: 'absolute',
    width: '150%',
    height: '150%',
    backgroundColor: 'rgba(0, 229, 255, 0.09)',
    borderRadius: 600,
    top: '50%',
    left: '50%',
    transform: [{ translateX: -300 }, { translateY: -300 }],
    zIndex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: ARCADE.cyan,
    fontSize: 20,
    fontWeight: '900',
  },
  alertOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 4, 28, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  alertContainer: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: ARCADE.gold,
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  alertTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: ARCADE.gold,
    textAlign: 'center',
  },
  alertMessage: {
    fontSize: 15,
    color: ARCADE.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
  alertButtonContainer: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 6,
  },
  alertCancelButton: {
    flex: 1,
    backgroundColor: ARCADE.bgCard,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.45)',
    paddingVertical: 12,
    alignItems: 'center',
  },
  alertConfirmButton: {
    flex: 1,
    backgroundColor: ARCADE.magenta,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    paddingVertical: 12,
    alignItems: 'center',
  },
  alertCancelText: {
    color: ARCADE.cyan,
    fontSize: 14,
    fontWeight: '800',
  },
  alertConfirmText: {
    color: ARCADE.textPrimary,
    fontSize: 14,
    fontWeight: '900',
  },
});

export default DareOnlyScreen;
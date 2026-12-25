import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View,
  Animated,
  StyleSheet,
  ImageBackground,
  Text,
  Dimensions,
  Platform,
  BackHandler,
  Vibration,
} from 'react-native';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Animatable from 'react-native-animatable';
import { LinearGradient } from 'expo-linear-gradient';
import { Audio } from '../config/AudioPlayer';
import { achievementTracker } from '../Context/AchievementTracker';
import { useSettings } from '../Context/Settings';

const { width, height } = Dimensions.get('window');
const TRANSITION_DURATION = Platform.OS === 'android' ? 4500 : 5000;

const ARCADE_THEME = {
  bgDeep: '#12082E',
  bgSurface: '#1B0D42',
  bgCard: '#231154',
  bgElevated: '#2D176B',
  scrim: 'rgba(18, 8, 46, 0.78)',
  gold: '#FFD700',
  cyan: '#00E5FF',
  magenta: '#FF2E93',
  mint: '#00F5A0',
  amber: '#FF9E00',
  textPrimary: '#FFFFFF',
  textMuted: '#C4B5FD',
};

const MARQUEE_BULBS = [
  ARCADE_THEME.gold,
  ARCADE_THEME.cyan,
  ARCADE_THEME.magenta,
  ARCADE_THEME.mint,
];

const CONFETTI_COLORS = [
  ARCADE_THEME.gold,
  ARCADE_THEME.cyan,
  ARCADE_THEME.magenta,
  ARCADE_THEME.mint,
  ARCADE_THEME.amber,
];

const MarqueeBulbBar = ({ count = 11 }) => (
  <View style={styles.marqueeBar} pointerEvents="none">
    {Array.from({ length: count }, (_, idx) => (
      <View
        key={idx}
        style={[
          styles.marqueeBulb,
          {
            backgroundColor: MARQUEE_BULBS[idx % MARQUEE_BULBS.length],
            shadowColor: MARQUEE_BULBS[idx % MARQUEE_BULBS.length],
          },
        ]}
      />
    ))}
  </View>
);

const Confetti = () => {
  const confettiCount = Platform.OS === 'android' ? 18 : 30;
  const piecesRef = useRef(
    Array.from({ length: confettiCount }, (_, index) => ({
      id: index,
      baseX: Math.random() * width - width / 2,
      translateY: new Animated.Value(-50),
      translateX: new Animated.Value(0),
      rotate: new Animated.Value(0),
      scale: new Animated.Value(0),
      color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
    }))
  );

  useEffect(() => {
    const pieces = piecesRef.current;
    const animations = pieces.map((piece, index) => {
      const duration =
        Platform.OS === 'android'
          ? 2500 + (index % 5) * 300
          : 3000 + (index % 5) * 500;
      const targetX = piece.baseX + (Math.random() * 200 - 100);

      piece.translateY.setValue(-50);
      piece.translateX.setValue(piece.baseX);
      piece.rotate.setValue(0);
      piece.scale.setValue(0);

      return Animated.parallel([
        Animated.timing(piece.translateY, {
          toValue: height * 0.8,
          duration,
          useNativeDriver: true,
        }),
        Animated.timing(piece.translateX, {
          toValue: targetX,
          duration,
          useNativeDriver: true,
        }),
        Animated.timing(piece.rotate, {
          toValue: 360,
          duration,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(piece.scale, {
            toValue: 1 + Math.random() * 0.5,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(piece.scale, {
            toValue: 0,
            duration: Math.max(duration - 500, 100),
            useNativeDriver: true,
          }),
        ]),
      ]);
    });

    animations.forEach((anim) => anim.start());

    return () => {
      animations.forEach((anim) => anim.stop());
      pieces.forEach((piece) => {
        piece.translateY.stopAnimation();
        piece.translateX.stopAnimation();
        piece.rotate.stopAnimation();
        piece.scale.stopAnimation();
      });
    };
  }, []);

  return (
    <View style={styles.confettiContainer} pointerEvents="none">
      {piecesRef.current.map((piece) => (
        <Animated.View
          key={piece.id}
          style={[
            styles.confetti,
            {
              backgroundColor: piece.color,
              transform: [
                { translateX: piece.translateX },
                { translateY: piece.translateY },
                {
                  rotate: piece.rotate.interpolate({
                    inputRange: [0, 360],
                    outputRange: ['0deg', '360deg'],
                  }),
                },
                { scale: piece.scale },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
};

const Spotlight = () => {
  const spotlightScale = useRef(new Animated.Value(0)).current;
  const spotlightOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const delay = Platform.OS === 'android' ? 2500 : 3000;
    let anim = null;

    const timer = setTimeout(() => {
      anim = Animated.parallel([
        Animated.timing(spotlightScale, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(spotlightOpacity, {
          toValue: 0.65,
          duration: 1000,
          useNativeDriver: true,
        }),
      ]);
      anim.start();
    }, delay);

    return () => {
      clearTimeout(timer);
      anim?.stop();
      spotlightScale.stopAnimation();
      spotlightOpacity.stopAnimation();
    };
  }, [spotlightOpacity, spotlightScale]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.spotlightContainer,
        {
          opacity: spotlightOpacity,
          transform: [{ scale: spotlightScale }],
        },
      ]}
    >
      <LinearGradient
        colors={['rgba(0, 229, 255, 0.28)', 'rgba(255, 215, 0, 0.14)', 'rgba(18, 8, 46, 0)']}
        style={styles.spotlight}
        start={{ x: 0.5, y: 0.5 }}
        end={{ x: 1, y: 1 }}
      />
    </Animated.View>
  );
};

const WinnerTransitionScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const {
    playerData = [],
    isMultiplayer = false,
    packStats,
    packName: directPackName,
    selectedPack: directSelectedPack,
    gameMode,
    trackingData,
  } = route.params || {};

  const { getEffectiveVolume, isAudioEnabled, audioVolume, isGloballyMuted, settingsLoaded } =
    useSettings();
  const screenId = 'winnerTransition';

  const firstTextOpacity = useRef(new Animated.Value(0)).current;
  const secondTextOpacity = useRef(new Animated.Value(0)).current;
  const multiplayerIconOpacity = useRef(new Animated.Value(0)).current;
  const shakeAnimation = useRef(new Animated.Value(0)).current;

  const [sound, setSound] = useState(null);
  const soundRef = useRef(null);
  const isMountedRef = useRef(true);
  const hasNavigatedRef = useRef(false);
  const drumrollStartedRef = useRef(false);
  const gameCompleteTracked = useRef(false);
  const shakeTimeoutRef = useRef(null);
  const shakeAnimRef = useRef(null);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;

      const onBackPress = () => true;
      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => {
        subscription?.remove?.();
      };
    }, [])
  );

  const playDrumroll = useCallback(async () => {
    if (drumrollStartedRef.current || !isMountedRef.current) return;
    try {
      if (!settingsLoaded) return;
      if (!isAudioEnabled || !isAudioEnabled(screenId)) return;
      if (isGloballyMuted) return;

      const effectiveVolume =
        typeof getEffectiveVolume === 'function' ? getEffectiveVolume(screenId) : 0.3;

      if (
        typeof effectiveVolume !== 'number' ||
        effectiveVolume <= 0 ||
        Number.isNaN(effectiveVolume)
      ) {
        return;
      }

      drumrollStartedRef.current = true;

      if (Platform.OS === 'android' && typeof Audio.setAudioModeAsync === 'function') {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          interruptionModeIOS: Audio.INTERRUPTION_MODE_IOS_DO_NOT_MIX,
          playsInSilentModeIOS: true,
          shouldDuckAndroid: true,
          interruptionModeAndroid: Audio.INTERRUPTION_MODE_ANDROID_DO_NOT_MIX,
          playThroughEarpieceAndroid: false,
        });
      }

      const created = await Audio.Sound.createAsync(
        require('../assets/Sounds/drumroll.mp3'),
        {
          volume: Platform.OS === 'android' ? effectiveVolume * 0.8 : effectiveVolume,
        }
      );

      const nextSound = created?.sound;
      if (!nextSound) return;

      if (!isMountedRef.current || isGloballyMuted) {
        await nextSound.unloadAsync?.().catch(() => {});
        return;
      }

      soundRef.current = nextSound;
      setSound(nextSound);
      await nextSound.playAsync();

      if (Platform.OS === 'android') {
        try {
          const pattern = [];
          for (let i = 0; i < 20; i += 1) {
            pattern.push(50, 50);
          }
          Vibration.vibrate(pattern);
        } catch {
          // Vibration unavailable
        }
      }
    } catch {
      // Ignore drumroll errors in fallback audio mode
    }
  }, [getEffectiveVolume, isAudioEnabled, isGloballyMuted, screenId, settingsLoaded]);

  useEffect(() => {
    const activeSound = soundRef.current || sound;
    if (!activeSound || typeof getEffectiveVolume !== 'function') return;

    const handleAudioChange = async () => {
      try {
        const volume = getEffectiveVolume(screenId);
        if (isGloballyMuted || volume === 0) {
          await activeSound.pauseAsync();
          if (Platform.OS === 'android') {
            Vibration.cancel();
          }
        } else {
          await activeSound.setVolumeAsync(Platform.OS === 'android' ? volume * 0.8 : volume);
          const status = await activeSound.getStatusAsync();
          if (status?.isLoaded && !status.isPlaying) {
            await activeSound.playAsync();
          }
        }
      } catch {
        // Ignore audio state errors
      }
    };

    handleAudioChange();
  }, [audioVolume, getEffectiveVolume, isGloballyMuted, screenId, sound]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      const current = soundRef.current;
      soundRef.current = null;
      if (current) {
        current.stopAsync?.().catch(() => {});
        current.unloadAsync?.().catch(() => {});
      }
      if (Platform.OS === 'android') {
        Vibration.cancel();
      }
    };
  }, []);

  // Visual reveal & navigation lifecycle (runs once on mount, independent of settingsLoaded)
  useEffect(() => {
    const runShake = () => {
      if (!isMountedRef.current) return;
      shakeAnimRef.current = Animated.sequence([
        Animated.timing(shakeAnimation, { toValue: 10, duration: 100, useNativeDriver: true }),
        Animated.timing(shakeAnimation, { toValue: -10, duration: 100, useNativeDriver: true }),
        Animated.timing(shakeAnimation, { toValue: 10, duration: 100, useNativeDriver: true }),
        Animated.timing(shakeAnimation, { toValue: 0, duration: 100, useNativeDriver: true }),
      ]);
      shakeAnimRef.current.start(({ finished }) => {
        if (finished && isMountedRef.current) {
          shakeTimeoutRef.current = setTimeout(runShake, 2000);
        }
      });
    };

    if (!gameCompleteTracked.current) {
      gameCompleteTracked.current = true;
      const finalGameMode = gameMode || trackingData?.gameMode || 'TriviaDare';
      achievementTracker.trackGameComplete?.(finalGameMode).catch(() => {});
    }

    if (isMultiplayer) {
      Animated.timing(multiplayerIconOpacity, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }).start();
    }

    Animated.timing(firstTextOpacity, {
      toValue: 1,
      duration: 800,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && isMountedRef.current) {
        runShake();
      }
    });

    const drumrollDelay = Platform.OS === 'android' ? 1400 : 1600;
    const secondTextTimer = setTimeout(() => {
      if (!isMountedRef.current) return;
      Animated.timing(secondTextOpacity, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }).start();
      playDrumroll();
    }, drumrollDelay);

    const navigationTimer = setTimeout(() => {
      if (!isMountedRef.current || hasNavigatedRef.current) return;
      hasNavigatedRef.current = true;

      const safePlayers = Array.isArray(playerData) ? playerData : [];
      const verifiedPlayerData = safePlayers.map((player) => ({
        ...player,
        score: Number(player?.score) || 0,
      }));

      const finalPackName =
        directPackName ||
        directSelectedPack ||
        packStats?.packName ||
        packStats?.name ||
        packStats?.selectedPack ||
        trackingData?.packName ||
        'Trivia Pack';

      navigation.replace('ResultsScreen', {
        playerData: verifiedPlayerData,
        packStats: {
          ...packStats,
          packName: finalPackName,
          name: finalPackName,
          selectedPack: finalPackName,
        },
        packName: finalPackName,
        selectedPack: finalPackName,
        isMultiplayer,
        timestamp: Date.now(),
        gameMode: gameMode || trackingData?.gameMode || 'TriviaDare',
        trackingData: {
          ...trackingData,
          gameMode: gameMode || trackingData?.gameMode || 'TriviaDare',
          packName: finalPackName,
        },
      });
    }, TRANSITION_DURATION);

    return () => {
      isMountedRef.current = false;
      clearTimeout(secondTextTimer);
      clearTimeout(navigationTimer);
      if (shakeTimeoutRef.current) {
        clearTimeout(shakeTimeoutRef.current);
      }
      shakeAnimRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (settingsLoaded && !drumrollStartedRef.current) {
      const timer = setTimeout(() => {
        playDrumroll();
      }, Platform.OS === 'android' ? 1400 : 1600);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [playDrumroll, settingsLoaded]);

  const resolvedModeBadge = (gameMode || trackingData?.gameMode || 'TRIVIADARE').toUpperCase();

  return (
    <ImageBackground
      source={require('../assets/questionscreen.jpg')}
      style={styles.container}
      {...(Platform.OS === 'android'
        ? {
            resizeMethod: 'resize',
            resizeMode: 'cover',
          }
        : { resizeMode: 'cover' })}
    >
      <View style={[styles.scrim, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <Confetti />
        <Spotlight />

        <View style={styles.topChrome}>
          <MarqueeBulbBar />

          {isMultiplayer && (
            <Animated.View
              style={[
                styles.multiplayerBanner,
                { opacity: multiplayerIconOpacity },
                Platform.OS === 'android' ? styles.multiplayerBannerAndroid : {},
              ]}
            >
              <Ionicons name="people" size={16} color={ARCADE_THEME.cyan} />
              <Text
                style={[
                  styles.multiplayerText,
                  Platform.OS === 'android' ? styles.multiplayerTextAndroid : {},
                ]}
              >
                MULTIPLAYER SHOWDOWN
              </Text>
              <View style={styles.modePill}>
                <Text style={styles.modePillText}>{resolvedModeBadge}</Text>
              </View>
            </Animated.View>
          )}
        </View>

        <View style={styles.contentContainer}>
          <Animatable.View
            animation="pulse"
            easing="ease-out"
            iterationCount="infinite"
            duration={2000}
            style={styles.pulseContainer}
          >
            <LinearGradient
              colors={[
                'rgba(255, 46, 147, 0.14)',
                'rgba(0, 229, 255, 0.04)',
                'rgba(255, 215, 0, 0.14)',
              ]}
              style={styles.gradientPulse}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
            />
          </Animatable.View>

          <View style={styles.messageContainer}>
            <View
              style={[
                styles.questionNumberWrapper,
                Platform.OS === 'android' ? styles.questionNumberWrapperAndroid : {},
              ]}
            >
              <View style={styles.stageTagRow}>
                <Ionicons name="sparkles" size={14} color={ARCADE_THEME.cyan} />
                <Text style={styles.stageTagText}>FINALE ANNOUNCEMENT</Text>
                <Ionicons name="sparkles" size={14} color={ARCADE_THEME.cyan} />
              </View>

              <Animated.Text
                style={[
                  styles.mainText,
                  {
                    opacity: firstTextOpacity,
                    transform: [{ translateX: shakeAnimation }],
                  },
                  Platform.OS === 'android' ? styles.mainTextAndroid : {},
                ]}
              >
                AND THE WINNER IS!
              </Animated.Text>
              <View style={styles.questionNumberUnderline} />
            </View>

            <View
              style={[
                styles.waitingContainer,
                Platform.OS === 'android' ? styles.waitingContainerAndroid : {},
              ]}
            >
              <Animated.Text
                style={[
                  styles.secondaryText,
                  { opacity: secondTextOpacity },
                  Platform.OS === 'android' ? styles.secondaryTextAndroid : {},
                ]}
              >
                Drumroll please...
              </Animated.Text>

              <Animatable.View
                animation="flash"
                iterationCount="infinite"
                duration={1000}
                style={styles.sparkleContainer}
              >
                <Text style={styles.sparkle}>✨</Text>
                <Text style={styles.sparkle}>✨</Text>
                <Text style={styles.sparkle}>✨</Text>
              </Animatable.View>
            </View>
          </View>
        </View>

        <Animatable.View
          animation="slideInUp"
          duration={1000}
          delay={2500}
          style={[
            styles.trophyContainer,
            { bottom: Math.max(insets.bottom + 14, Platform.OS === 'android' ? 20 : 30) },
          ]}
        >
          <View style={styles.trophyBadge}>
            <Ionicons
              name="trophy"
              size={Platform.OS === 'android' ? 62 : 70}
              color={ARCADE_THEME.gold}
            />
          </View>
        </Animatable.View>
      </View>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ARCADE_THEME.bgDeep },
  scrim: { flex: 1, backgroundColor: ARCADE_THEME.scrim },
  topChrome: { width: '100%', paddingHorizontal: 16, paddingTop: 10, gap: 10, zIndex: 12 },
  marqueeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: ARCADE_THEME.bgCard,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.45)',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  marqueeBulb: { width: 9, height: 9, borderRadius: 5, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.9, shadowRadius: 5, elevation: 3 },
  contentContainer: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, paddingBottom: 68 },
  messageContainer: { width: '100%', alignItems: 'center', gap: 24 },
  questionNumberWrapper: {
    alignItems: 'center',
    backgroundColor: ARCADE_THEME.bgSurface,
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 24,
    borderWidth: 2,
    borderColor: ARCADE_THEME.gold,
    shadowColor: ARCADE_THEME.gold,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
    width: '100%',
  },
  questionNumberWrapperAndroid: { borderWidth: 1.5, shadowColor: undefined, shadowOffset: undefined, shadowOpacity: undefined, shadowRadius: undefined, elevation: 8, paddingVertical: 15 },
  stageTagRow: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: ARCADE_THEME.bgElevated, borderRadius: 12, borderWidth: 1.5, borderColor: 'rgba(0, 229, 255, 0.5)', paddingHorizontal: 12, paddingVertical: 4, marginBottom: 10 },
  stageTagText: { color: ARCADE_THEME.cyan, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  questionNumberUnderline: { height: 2, backgroundColor: ARCADE_THEME.cyan, width: '100%', marginTop: 12, borderRadius: 2, opacity: 0.8 },
  waitingContainer: { backgroundColor: ARCADE_THEME.bgCard, borderRadius: 20, borderWidth: 1.5, borderColor: ARCADE_THEME.magenta, padding: 20, alignItems: 'center', justifyContent: 'center', width: '100%', overflow: 'hidden', shadowColor: ARCADE_THEME.magenta, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 5 },
  waitingContainerAndroid: { borderWidth: 1.5, shadowColor: undefined, shadowOffset: undefined, shadowOpacity: undefined, shadowRadius: undefined, elevation: 8, padding: 16 },
  mainText: { fontSize: 38, fontWeight: '900', color: ARCADE_THEME.gold, textAlign: 'center', letterSpacing: 0.8, textShadowColor: ARCADE_THEME.bgDeep, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 6 },
  mainTextAndroid: { fontSize: 34, fontWeight: '800', textShadowColor: undefined, textShadowOffset: undefined, textShadowRadius: undefined, elevation: 4 },
  secondaryText: { fontSize: 30, color: ARCADE_THEME.textPrimary, fontWeight: '800', textAlign: 'center', textShadowColor: ARCADE_THEME.bgDeep, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 4 },
  secondaryTextAndroid: { fontSize: 26, fontWeight: '700', textShadowColor: undefined, textShadowOffset: undefined, textShadowRadius: undefined, elevation: 3 },
  multiplayerBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: ARCADE_THEME.bgElevated, borderRadius: 16, borderWidth: 1.5, borderColor: ARCADE_THEME.cyan, paddingVertical: 9, paddingHorizontal: 14, width: '100%' },
  multiplayerBannerAndroid: { paddingVertical: 7, elevation: 3 },
  multiplayerText: { color: ARCADE_THEME.textPrimary, fontWeight: '800', fontSize: 13, letterSpacing: 0.8 },
  multiplayerTextAndroid: { fontSize: 12, fontWeight: '700', elevation: 2 },
  modePill: { backgroundColor: ARCADE_THEME.bgCard, borderRadius: 12, borderWidth: 1.5, borderColor: ARCADE_THEME.mint, paddingHorizontal: 8, paddingVertical: 2 },
  modePillText: { color: ARCADE_THEME.mint, fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  confettiContainer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'none' },
  confetti: { position: 'absolute', width: 10, height: 20, borderRadius: 3 },
  sparkleContainer: { flexDirection: 'row', marginTop: 14, justifyContent: 'center' },
  sparkle: { fontSize: Platform.OS === 'android' ? 22 : 24, marginHorizontal: 10 },
  trophyContainer: { position: 'absolute', alignSelf: 'center', zIndex: 10 },
  trophyBadge: { backgroundColor: ARCADE_THEME.bgSurface, borderRadius: 999, borderWidth: 2, borderColor: ARCADE_THEME.gold, padding: 18, shadowColor: ARCADE_THEME.gold, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.6, shadowRadius: 16, elevation: 10 },
  pulseContainer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center' },
  gradientPulse: { width: '200%', height: '200%', position: 'absolute' },
  spotlightContainer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center' },
  spotlight: { width: '120%', height: '120%', borderRadius: 600 },
});

export default WinnerTransitionScreen;
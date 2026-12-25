import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  BackHandler,
  StatusBar,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useGame } from '../Context/GameContext';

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
  violet: '#9D4EDD',
  textPrimary: '#FFFFFF',
  textMuted: '#C4B5FD',
};

const MARQUEE_COLORS = [ARCADE.cyan, ARCADE.magenta, ARCADE.gold, ARCADE.mint, ARCADE.amber];

const MarqueeRail = ({ count = 13 }) => (
  <View style={styles.marqueeRail} pointerEvents="none">
    {Array.from({ length: count }).map((_, i) => {
      const color = MARQUEE_COLORS[i % MARQUEE_COLORS.length];
      return (
        <View
          key={`bulb-${i}`}
          style={[styles.bulb, { backgroundColor: color, shadowColor: color }]}
        />
      );
    })}
  </View>
);

const PendingDaresScreen = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const { pendingDares = [], updatePendingDareStatus, players = [] } = useGame();
  const { packName, completedDares } = route.params || {};

  const [currentDareIndex, setCurrentDareIndex] = useState(0);
  const [updatedCompletedDares, setUpdatedCompletedDares] = useState(() => [
    ...(completedDares || []),
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isNavigatingRef = useRef(false);
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1400,
          useNativeDriver: false,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 1400,
          useNativeDriver: false,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;
      const onBackPress = () => true;
      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => subscription?.remove?.();
    }, [])
  );

  const navigateToEndGame = useCallback(
    (finalCompleted) => {
      if (isNavigatingRef.current) return;
      isNavigatingRef.current = true;
      navigation.replace('EndGameScreen', {
        packName,
        completedDares: finalCompleted,
        players: players.map((p) => (typeof p === 'string' ? p : p?.name || 'Player')),
        gameMode: 'DaresONLY',
        fromResults: true,
      });
    },
    [navigation, packName, players]
  );

  useEffect(() => {
    if (pendingDares.length === 0) {
      navigateToEndGame(updatedCompletedDares);
    }
  }, [pendingDares.length, navigateToEndGame, updatedCompletedDares]);

  const handleDareResponse = useCallback(
    (completed) => {
      if (isSubmitting) return;
      const currentDare = pendingDares[currentDareIndex];
      if (!currentDare || !currentDare.player) return;

      setIsSubmitting(true);
      updatePendingDareStatus(currentDareIndex, completed);

      let nextCompleted = updatedCompletedDares;
      if (completed) {
        const currentPlayerName =
          typeof currentDare.player === 'string'
            ? currentDare.player
            : currentDare.player?.name || 'Unknown';

        const playerIndex = players.findIndex((p) => {
          const pName = typeof p === 'string' ? p : p?.name;
          return pName === currentPlayerName;
        });

        if (playerIndex !== -1) {
          nextCompleted = [...updatedCompletedDares];
          nextCompleted[playerIndex] = (Number(nextCompleted[playerIndex]) || 0) + 1;
          setUpdatedCompletedDares(nextCompleted);
        }
      }

      if (currentDareIndex < pendingDares.length - 1) {
        setCurrentDareIndex((prev) => prev + 1);
        setIsSubmitting(false);
      } else {
        navigateToEndGame(nextCompleted);
      }
    },
    [
      currentDareIndex,
      isSubmitting,
      navigateToEndGame,
      pendingDares,
      players,
      updatePendingDareStatus,
      updatedCompletedDares,
    ]
  );

  const currentDare = pendingDares[currentDareIndex];
  if (!currentDare) return null;

  const playerName =
    typeof currentDare.player === 'string'
      ? currentDare.player
      : currentDare.player?.name || 'Unknown Player';

  const cardBorderColor = pulseAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [ARCADE.cyan, ARCADE.magenta, ARCADE.gold],
  });

  return (
    <LinearGradient
      colors={[ARCADE.bgDeep, ARCADE.bgSurface, '#2A0E5C']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.container,
        {
          paddingTop: Math.max(insets.top + 12, 24),
          paddingBottom: Math.max(insets.bottom + 16, 24),
        },
      ]}
    >
      <StatusBar hidden />

      <View style={styles.header}>
        <MarqueeRail />

        <View style={styles.bannerRow}>
          <View style={styles.pendingPill}>
            <Ionicons name="flame" size={14} color={ARCADE.bgDeep} />
            <Text style={styles.pendingPillText}>PENDING DARES</Text>
          </View>
          <View style={styles.counterPill}>
            <Text style={styles.counterText}>
              {currentDareIndex + 1} / {pendingDares.length}
            </Text>
          </View>
        </View>

        <Text style={styles.playerName} numberOfLines={1} adjustsFontSizeToFit>
          {playerName}
        </Text>
        <Text style={styles.subtitle}>Finish overtime to lock in final scores</Text>
      </View>

      <Animated.View style={[styles.cardFrame, { borderColor: cardBorderColor }]}>
        <LinearGradient
          colors={[ARCADE.bgElevated, ARCADE.bgSurface]}
          style={styles.cardInner}
        >
          <View style={styles.cardAccentBar}>
            <View style={[styles.accentSegment, { backgroundColor: ARCADE.magenta }]} />
            <View style={[styles.accentSegment, { backgroundColor: ARCADE.cyan }]} />
            <View style={[styles.accentSegment, { backgroundColor: ARCADE.gold }]} />
          </View>

          <Text style={styles.dareText}>
            {currentDare.dare || 'No dare specified'}
          </Text>
        </LinearGradient>
      </Animated.View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.button, styles.completeButton]}
          onPress={() => handleDareResponse(true)}
          disabled={isSubmitting}
          activeOpacity={0.82}
        >
          <Ionicons name="checkmark-circle" size={24} color={ARCADE.bgDeep} />
          <Text style={styles.completeText}>DID IT</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.failedButton]}
          onPress={() => handleDareResponse(false)}
          disabled={isSubmitting}
          activeOpacity={0.82}
        >
          <Ionicons name="close-circle" size={24} color={ARCADE.textPrimary} />
          <Text style={styles.failedText}>NOPE</Text>
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    justifyContent: 'space-between',
  },
  header: {
    alignItems: 'center',
    gap: 10,
  },
  marqueeRail: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: ARCADE.bgCard,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.35)',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  bulb: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    elevation: 3,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 5,
  },
  bannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pendingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: ARCADE.amber,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  pendingPillText: {
    color: ARCADE.bgDeep,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  counterPill: {
    backgroundColor: ARCADE.bgCard,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  counterText: {
    color: ARCADE.cyan,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  playerName: {
    color: ARCADE.gold,
    fontSize: 38,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.5,
    textShadowColor: 'rgba(255, 46, 147, 0.45)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  subtitle: {
    color: ARCADE.textMuted,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  cardFrame: {
    borderRadius: 24,
    borderWidth: 2.5,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: ARCADE.cyan,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
  },
  cardInner: {
    minHeight: 250,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 26,
    paddingVertical: 32,
  },
  cardAccentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 5,
    flexDirection: 'row',
  },
  accentSegment: {
    flex: 1,
  },
  dareText: {
    color: ARCADE.textPrimary,
    fontSize: 24,
    lineHeight: 34,
    fontWeight: '800',
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 18,
    borderRadius: 18,
    borderWidth: 2,
  },
  completeButton: {
    backgroundColor: ARCADE.mint,
    borderColor: '#B8FFE6',
  },
  failedButton: {
    backgroundColor: ARCADE.magenta,
    borderColor: '#FF9AC9',
  },
  completeText: {
    color: ARCADE.bgDeep,
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  failedText: {
    color: ARCADE.textPrimary,
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
});

export default PendingDaresScreen;
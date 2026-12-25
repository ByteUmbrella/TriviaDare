import React, { useState, useEffect, memo, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Animated,
  Easing,
  Platform,
} from 'react-native';

const ARCADE = {
  bgDeep: '#12082E',
  bgSurface: '#1B0D42',
  bgCard: '#231154',
  bgElevated: '#2D176B',
  gold: '#FFD700',
  cyan: '#00E5FF',
  magenta: '#FF2E93',
  mint: '#00F5A0',
  textPrimary: '#FFFFFF',
  textMuted: '#C4B5FD',
};

const MARQUEE_BULBS = [ARCADE.gold, ARCADE.cyan, ARCADE.magenta, ARCADE.mint];

const Light = memo(({ delay, color }) => {
  const opacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    let isMounted = true;
    let currentAnim = null;

    const animate = () => {
      if (!isMounted) return;
      const duration = Platform.OS === 'android' ? 500 : 600;
      const delayMs = Platform.OS === 'android' ? delay * 80 : delay * 100;

      currentAnim = Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration,
          delay: delayMs,
          useNativeDriver: true,
          easing: Easing.inOut(Easing.ease),
        }),
        Animated.timing(opacity, {
          toValue: 0.35,
          duration,
          useNativeDriver: true,
          easing: Easing.inOut(Easing.ease),
        }),
      ]);

      currentAnim.start(({ finished }) => {
        if (finished && isMounted) {
          animate();
        }
      });
    };

    animate();

    return () => {
      isMounted = false;
      currentAnim?.stop();
      opacity.stopAnimation();
    };
  }, [delay, opacity]);

  return (
    <Animated.View
      style={[
        styles.light,
        {
          opacity,
          backgroundColor: color,
          shadowColor: color,
        },
        Platform.OS === 'android' ? styles.lightAndroid : null,
      ]}
    />
  );
});

const LightStrip = memo(() => {
  const count = Platform.OS === 'android' ? 15 : 20;
  return (
    <View style={styles.lightStrip}>
      {Array.from({ length: count }, (_, i) => (
        <Light
          key={`bulb-${i}`}
          delay={i % 5}
          color={MARQUEE_BULBS[i % MARQUEE_BULBS.length]}
        />
      ))}
    </View>
  );
});

const TimerBar = memo(({ timeLeft, maxTime, isPaused }) => {
  const safeMax = maxTime > 0 ? maxTime : 30;
  const progress = Math.max(0, Math.min(1, (timeLeft ?? 0) / safeMax));
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let loopAnim = null;

    if (!isPaused && typeof timeLeft === 'number' && timeLeft <= 10 && timeLeft > 0) {
      loopAnim = Animated.loop(
        Animated.sequence([
          Animated.timing(scaleAnim, {
            toValue: Platform.OS === 'android' ? 1.06 : 1.1,
            duration: timeLeft <= 5 ? 280 : 480,
            useNativeDriver: true,
          }),
          Animated.timing(scaleAnim, {
            toValue: 1,
            duration: timeLeft <= 5 ? 280 : 480,
            useNativeDriver: true,
          }),
        ])
      );
      loopAnim.start();
    } else {
      scaleAnim.setValue(1);
    }

    return () => {
      loopAnim?.stop();
      scaleAnim.stopAnimation();
    };
  }, [timeLeft, isPaused, scaleAnim]);

  return (
    <View style={styles.timerContainer} pointerEvents="none">
      <View style={styles.gameShowLights}>
        {Array.from({ length: 10 }, (_, index) => {
          const lightPosition = index / 10;
          const isLightOn = lightPosition <= progress;
          const isUrgent = (timeLeft ?? 0) <= 5;

          return (
            <Animated.View
              key={`light-${index}`}
              style={[
                styles.gameShowLight,
                isLightOn && (isUrgent ? styles.gameShowLightUrgent : styles.gameShowLightOn),
                isLightOn && isUrgent && { transform: [{ scale: scaleAnim }] },
              ]}
            />
          );
        })}
      </View>
    </View>
  );
});

const CompactPlayerScore = memo(({ playerName, score, isCurrentPlayer, isLeader }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const displayScore = Number(score) || 0;

  useEffect(() => {
    let springAnim = null;

    if (isCurrentPlayer) {
      springAnim = Animated.sequence([
        Animated.spring(scaleAnim, {
          toValue: Platform.OS === 'android' ? 1.07 : 1.1,
          useNativeDriver: true,
          friction: 5,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: true,
          friction: 5,
        }),
      ]);
      springAnim.start();
    }

    return () => {
      springAnim?.stop();
      scaleAnim.stopAnimation();
    };
  }, [isCurrentPlayer, scaleAnim]);

  return (
    <Animated.View
      style={[
        styles.compactPlayerContainer,
        isCurrentPlayer && styles.currentPlayerContainer,
        isLeader && !isCurrentPlayer && styles.leaderPlayerContainer,
        { transform: [{ scale: scaleAnim }] },
      ]}
    >
      <Text
        style={[
          styles.compactPlayerName,
          isCurrentPlayer && styles.currentPlayerName,
        ]}
        numberOfLines={1}
      >
        {playerName}
      </Text>
      <Text
        style={[
          styles.compactScore,
          isCurrentPlayer && styles.currentScore,
          isLeader && styles.leaderScore,
        ]}
      >
        {isLeader ? '👑 ' : ''}
        {displayScore}
      </Text>
    </Animated.View>
  );
});

const ScoreBanner = ({
  players = [],
  scores = [],
  currentPlayer = null,
  timeLeft,
  maxTime,
  isPaused = false,
}) => {
  const scrollViewRef = useRef(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const [contentWidth, setContentWidth] = useState(0);
  const [containerWidth, setContainerWidth] = useState(0);
  const scrollAnimationRef = useRef(null);

  const safeScores = useMemo(
    () => players.map((_, index) => Number(scores[index]) || 0),
    [players, scores]
  );

  const maxScore = useMemo(
    () => (safeScores.length ? Math.max(...safeScores) : 0),
    [safeScores]
  );

  const shouldScroll = contentWidth > containerWidth && containerWidth > 0;

  useEffect(() => {
    scrollAnimationRef.current?.stop();
    scrollX.setValue(0);

    if (!shouldScroll) {
      return undefined;
    }

    const maxScroll = contentWidth - containerWidth;

    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(scrollX, {
          toValue: maxScroll,
          duration: maxScroll * 30,
          useNativeDriver: true,
          easing: Easing.linear,
        }),
        Animated.delay(1000),
        Animated.timing(scrollX, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
        Animated.delay(1000),
      ])
    );

    scrollAnimationRef.current = anim;
    anim.start();

    return () => {
      anim.stop();
      scrollX.stopAnimation();
    };
  }, [shouldScroll, contentWidth, containerWidth, scrollX]);

  const handleContentSizeChange = (width) => {
    setContentWidth(width);
  };

  const handleLayout = (event) => {
    setContainerWidth(event.nativeEvent.layout.width);
  };

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.bannerContainer,
          Platform.OS === 'android' ? styles.bannerContainerAndroid : null,
        ]}
      >
        <View style={styles.topDecoration}>
          <LightStrip />
        </View>

        <View style={styles.mainContent} onLayout={handleLayout}>
          {shouldScroll ? (
            <Animated.ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              scrollEnabled={false}
              contentContainerStyle={styles.scrollContainer}
              onContentSizeChange={handleContentSizeChange}
              style={{ transform: [{ translateX: Animated.multiply(scrollX, -1) }] }}
            >
              {players.map((playerName, index) => (
                <CompactPlayerScore
                  key={`player-${index}`}
                  playerName={playerName}
                  score={safeScores[index]}
                  isCurrentPlayer={currentPlayer === index}
                  isLeader={safeScores[index] === maxScore && maxScore > 0}
                />
              ))}
            </Animated.ScrollView>
          ) : (
            <ScrollView
              ref={scrollViewRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.scrollContainer}
              overScrollMode={Platform.OS === 'android' ? 'never' : 'auto'}
              bounces={Platform.OS === 'ios'}
              onContentSizeChange={handleContentSizeChange}
            >
              {players.map((playerName, index) => (
                <CompactPlayerScore
                  key={`player-${index}`}
                  playerName={playerName}
                  score={safeScores[index]}
                  isCurrentPlayer={currentPlayer === index}
                  isLeader={safeScores[index] === maxScore && maxScore > 0}
                />
              ))}
            </ScrollView>
          )}
        </View>

        {timeLeft !== undefined && (
          <TimerBar timeLeft={timeLeft} maxTime={maxTime} isPaused={isPaused} />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    backgroundColor: 'transparent',
  },
  bannerContainer: {
    width: '100%',
    backgroundColor: ARCADE.bgSurface,
    borderBottomWidth: 2,
    borderColor: ARCADE.gold,
    paddingBottom: 10,
  },
  bannerContainerAndroid: {
    borderBottomWidth: 1.5,
    paddingBottom: 9,
    elevation: 6,
  },
  topDecoration: {
    height: 11,
    width: '100%',
    backgroundColor: ARCADE.bgCard,
    borderBottomWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.35)',
    overflow: 'hidden',
  },
  lightStrip: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    height: '100%',
    paddingHorizontal: 6,
  },
  light: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginHorizontal: 1,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 4,
    elevation: 2,
  },
  lightAndroid: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  mainContent: {
    paddingHorizontal: 8,
    paddingVertical: 7,
    overflow: 'hidden',
  },
  scrollContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 8,
  },
  compactPlayerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ARCADE.bgCard,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.35)',
    gap: 8,
  },
  leaderPlayerContainer: {
    borderColor: 'rgba(0, 245, 160, 0.65)',
  },
  currentPlayerContainer: {
    backgroundColor: ARCADE.bgElevated,
    borderColor: ARCADE.gold,
    borderWidth: 2,
    ...Platform.select({
      android: {
        elevation: 4,
      },
      ios: {
        shadowColor: ARCADE.gold,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.55,
        shadowRadius: 6,
      },
    }),
  },
  compactPlayerName: {
    color: ARCADE.textPrimary,
    fontSize: Platform.OS === 'android' ? 12 : 13,
    fontWeight: Platform.OS === 'android' ? '700' : '800',
    maxWidth: 84,
  },
  currentPlayerName: {
    color: ARCADE.gold,
  },
  compactScore: {
    color: ARCADE.cyan,
    fontSize: Platform.OS === 'android' ? 13 : 14,
    fontWeight: '900',
    minWidth: 35,
    textAlign: 'right',
  },
  leaderScore: {
    color: ARCADE.mint,
  },
  currentScore: {
    color: ARCADE.gold,
  },
  timerContainer: {
    width: '100%',
    position: 'absolute',
    bottom: -4,
    alignItems: 'center',
  },
  gameShowLights: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '96%',
    alignSelf: 'center',
  },
  gameShowLight: {
    width: Platform.OS === 'android' ? 14 : 16,
    height: Platform.OS === 'android' ? 14 : 16,
    borderRadius: 999,
    backgroundColor: ARCADE.bgDeep,
    borderWidth: 1.5,
    borderColor: 'rgba(196, 181, 253, 0.45)',
    marginHorizontal: 1,
  },
  gameShowLightOn: {
    backgroundColor: ARCADE.cyan,
    borderColor: ARCADE.gold,
    ...Platform.select({
      ios: {
        shadowColor: ARCADE.cyan,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.95,
        shadowRadius: 6,
      },
      android: {
        elevation: 5,
      },
    }),
  },
  gameShowLightUrgent: {
    backgroundColor: ARCADE.magenta,
    borderColor: ARCADE.gold,
    ...Platform.select({
      ios: {
        shadowColor: ARCADE.magenta,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 1,
        shadowRadius: 7,
      },
      android: {
        elevation: 5,
      },
    }),
  },
});

export default memo(ScoreBanner);
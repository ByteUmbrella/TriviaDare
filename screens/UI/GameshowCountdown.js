// /Users/josephsaenz/Desktop/TriviaDare/screens/UI/GameshowCountdown.js

import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  Animated,
  Dimensions,
  Platform,
  StyleSheet
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

const { width, height } = Dimensions.get('window');

// Responsive sizing
const isTablet = width >= 768;
const baseSize = isTablet ? 1.5 : 1;

const GameshowCountdown = ({ visible, countdown, onComplete }) => {
  // Animation refs
  const numberScale = useRef(new Animated.Value(0)).current;
  const numberRotate = useRef(new Animated.Value(0)).current;
  const ringRotate = useRef(new Animated.Value(0)).current;
  const glowOpacity = useRef(new Animated.Value(0.3)).current;
  const sparkleAnims = useRef([...Array(6)].map(() => ({
    translateY: new Animated.Value(0),
    opacity: new Animated.Value(0.3),
    scale: new Animated.Value(1)
  }))).current;
  const lightningOpacity = useRef(new Animated.Value(0)).current;
  const energyParticles = useRef([...Array(8)].map(() => ({
    translateX: new Animated.Value(0),
    translateY: new Animated.Value(0),
    opacity: new Animated.Value(0),
    scale: new Animated.Value(1)
  }))).current;

  // Start animations when countdown changes
  useEffect(() => {
    if (countdown && countdown > 0) {
      startCountdownAnimation();
      // Add haptic feedback
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      } catch (error) {
        // Haptics not supported
      }
    } else if (countdown === 0) {
      startGoAnimation();
      // Special haptic for GO!
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (error) {
        // Haptics not supported
      }
    }
  }, [countdown]);

  // Start sparkle background animation
  useEffect(() => {
    if (visible) {
      startSparkleAnimation();
    }
  }, [visible]);

  const startSparkleAnimation = () => {
    sparkleAnims.forEach((anim, index) => {
      const animateSparkle = () => {
        Animated.loop(
          Animated.sequence([
            Animated.timing(anim.translateY, {
              toValue: -20,
              duration: 2000 + (index * 200),
              useNativeDriver: true,
            }),
            Animated.timing(anim.translateY, {
              toValue: 0,
              duration: 2000 + (index * 200),
              useNativeDriver: true,
            }),
          ])
        ).start();

        Animated.loop(
          Animated.sequence([
            Animated.timing(anim.opacity, {
              toValue: 1,
              duration: 1500 + (index * 100),
              useNativeDriver: true,
            }),
            Animated.timing(anim.opacity, {
              toValue: 0.3,
              duration: 1500 + (index * 100),
              useNativeDriver: true,
            }),
          ])
        ).start();

        Animated.loop(
          Animated.sequence([
            Animated.timing(anim.scale, {
              toValue: 1.5,
              duration: 1000 + (index * 150),
              useNativeDriver: true,
            }),
            Animated.timing(anim.scale, {
              toValue: 1,
              duration: 1000 + (index * 150),
              useNativeDriver: true,
            }),
          ])
        ).start();
      };

      setTimeout(animateSparkle, index * 300);
    });
  };

  const startCountdownAnimation = () => {
    // Reset animations
    numberScale.setValue(0);
    numberRotate.setValue(0);
    ringRotate.setValue(0);

    // Number entrance animation
    Animated.sequence([
      Animated.timing(numberScale, {
        toValue: 1.3,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.spring(numberScale, {
        toValue: 1,
        friction: 4,
        tension: 100,
        useNativeDriver: true,
      }),
    ]).start();

    // Number rotation
    Animated.timing(numberRotate, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();

    // Ring rotation
    Animated.timing(ringRotate, {
      toValue: 1,
      duration: 1000,
      useNativeDriver: true,
    }).start(() => {
      ringRotate.setValue(0); // Reset for next animation
    });

    // Glow pulsing
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowOpacity, {
          toValue: 0.8,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(glowOpacity, {
          toValue: 0.3,
          duration: 500,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Lightning effect
    setTimeout(() => {
      Animated.sequence([
        Animated.timing(lightningOpacity, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(lightningOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }, 200);

    // Energy particles burst
    setTimeout(() => {
      energyParticles.forEach((particle, index) => {
        const angle = (index / energyParticles.length) * 2 * Math.PI;
        const distance = 50 * baseSize;
        
        particle.opacity.setValue(1);
        particle.scale.setValue(1);
        
        Animated.parallel([
          Animated.timing(particle.translateX, {
            toValue: Math.cos(angle) * distance,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(particle.translateY, {
            toValue: Math.sin(angle) * distance,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(particle.opacity, {
            toValue: 0,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(particle.scale, {
            toValue: 0.2,
            duration: 800,
            useNativeDriver: true,
          }),
        ]).start(() => {
          // Reset particle position
          particle.translateX.setValue(0);
          particle.translateY.setValue(0);
          particle.opacity.setValue(0);
          particle.scale.setValue(1);
        });
      });
    }, 300);
  };

  const startGoAnimation = () => {
    // Dramatic final animation
    Animated.sequence([
      Animated.timing(numberScale, {
        toValue: 1.5,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.spring(numberScale, {
        toValue: 1.2,
        friction: 3,
        tension: 80,
        useNativeDriver: true,
      }),
    ]).start();

    // Flash effect
    Animated.sequence([
      Animated.timing(lightningOpacity, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(lightningOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();

    // Call completion after animation
    setTimeout(() => {
      if (onComplete) onComplete();
    }, 1000);
  };

  // Rotation interpolations
  const numberRotateInterpolate = numberRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['-15deg', '0deg'],
  });

  const ringRotateInterpolate = ringRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  if (!visible) return null;

  return (
    <View style={styles.overlay} pointerEvents="auto">
      <LinearGradient
        colors={['rgba(0, 0, 0, 0.95)', 'rgba(15, 15, 35, 0.95)', 'rgba(26, 35, 126, 0.95)']}
        style={styles.container}
      >
        {/* Background Sparkles */}
        <View style={styles.sparklesContainer}>
          {sparkleAnims.map((anim, index) => (
            <Animated.View
              key={index}
              style={[
                styles.sparkle,
                {
                  left: `${10 + (index * 15)}%`,
                  top: `${20 + (index * 10)}%`,
                  transform: [
                    { translateY: anim.translateY },
                    { scale: anim.scale },
                  ],
                  opacity: anim.opacity,
                },
              ]}
            />
          ))}
        </View>

        {/* Main Countdown Content */}
        <View style={styles.countdownContainer}>
          {/* GET READY Text */}
          <Animated.View style={[styles.getReadyContainer, { opacity: glowOpacity }]}>
            <LinearGradient
              colors={['rgba(0, 0, 0, 0.6)', 'rgba(26, 35, 126, 0.8)']}
              style={styles.getReadyGradient}
            >
              <Text style={styles.getReadyText}>GET READY!</Text>
            </LinearGradient>
          </Animated.View>

          {/* Countdown Number Container */}
          <View style={styles.numberContainer}>
            {/* Rotating Ring */}
            <Animated.View
              style={[
                styles.countdownRing,
                {
                  transform: [{ rotate: ringRotateInterpolate }],
                },
              ]}
            />

            {/* Glow Effect */}
            <Animated.View
              style={[
                styles.numberGlow,
                {
                  opacity: glowOpacity,
                  transform: [{ scale: numberScale }],
                },
              ]}
            />

            {/* Main Number */}
            <Animated.Text
              style={[
                styles.countdownNumber,
                countdown === 0 && styles.countdownGo,
                {
                  transform: [
                    { scale: numberScale },
                    { rotate: numberRotateInterpolate },
                  ],
                },
              ]}
            >
              {countdown === 0 ? 'GO!' : countdown}
            </Animated.Text>

            {/* Energy Particles */}
            {energyParticles.map((particle, index) => (
              <Animated.View
                key={index}
                style={[
                  styles.energyParticle,
                  {
                    transform: [
                      { translateX: particle.translateX },
                      { translateY: particle.translateY },
                      { scale: particle.scale },
                    ],
                    opacity: particle.opacity,
                  },
                ]}
              />
            ))}
          </View>

          {/* Countdown Dots */}
          <View style={styles.dotsContainer}>
            {[...Array(5)].map((_, index) => (
              <View
                key={index}
                style={[
                  styles.countdownDot,
                  (countdown || 0) > index && styles.countdownDotActive,
                  countdown === 0 && styles.countdownDotGo,
                ]}
              />
            ))}
          </View>
        </View>

        {/* Lightning Effect */}
        <Animated.View
          style={[
            styles.lightningEffect,
            { opacity: lightningOpacity },
          ]}
        >
          <LinearGradient
            colors={['transparent', 'rgba(255, 215, 0, 0.3)', 'transparent']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.lightningGradient}
          />
        </Animated.View>
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sparklesContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sparkle: {
    position: 'absolute',
    width: 6 * baseSize,
    height: 6 * baseSize,
    borderRadius: 3 * baseSize,
    backgroundColor: '#FFD700',
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  countdownContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  getReadyContainer: {
    marginBottom: 40 * baseSize,
  },
  getReadyGradient: {
    paddingHorizontal: 24 * baseSize,
    paddingVertical: 12 * baseSize,
    borderRadius: 25 * baseSize,
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  getReadyText: {
    fontSize: 20 * baseSize,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: 3,
    ...Platform.select({
      ios: {
        textShadowColor: '#000000',
        textShadowOffset: { width: 2, height: 2 },
        textShadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  numberContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    width: 180 * baseSize,
    height: 180 * baseSize,
    marginBottom: 30 * baseSize,
  },
  countdownRing: {
    position: 'absolute',
    width: 160 * baseSize,
    height: 160 * baseSize,
    borderRadius: 80 * baseSize,
    borderWidth: 4,
    borderColor: 'rgba(255, 215, 0, 0.3)',
    borderTopColor: '#FFD700',
  },
  numberGlow: {
    position: 'absolute',
    width: 120 * baseSize,
    height: 120 * baseSize,
    borderRadius: 60 * baseSize,
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
  },
  countdownNumber: {
    fontSize: Math.min(80 * baseSize, width * 0.18),
    fontWeight: Platform.OS === 'ios' ? '900' : 'bold',
    color: '#FFD700',
    textAlign: 'center',
    lineHeight: Math.min(90 * baseSize, width * 0.2),
    includeFontPadding: false,
    textAlignVertical: 'center',
    ...Platform.select({
      ios: {
        textShadowColor: 'rgba(0, 0, 0, 0.8)',
        textShadowOffset: { width: 3, height: 3 },
        textShadowRadius: 6,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  countdownGo: {
    color: '#4CAF50',
    fontSize: Math.min(60 * baseSize, width * 0.15),
  },
  energyParticle: {
    position: 'absolute',
    width: 4 * baseSize,
    height: 4 * baseSize,
    borderRadius: 2 * baseSize,
    backgroundColor: '#FFD700',
  },
  dotsContainer: {
    flexDirection: 'row',
    gap: 12 * baseSize,
  },
  countdownDot: {
    width: 12 * baseSize,
    height: 12 * baseSize,
    borderRadius: 6 * baseSize,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 3,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  countdownDotActive: {
    backgroundColor: '#FFD700',
    transform: [{ scale: 1.2 }],
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 6,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  countdownDotGo: {
    backgroundColor: '#4CAF50',
    ...Platform.select({
      ios: {
        shadowColor: '#4CAF50',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 6,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  lightningEffect: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  lightningGradient: {
    flex: 1,
  },
});

export default GameshowCountdown;
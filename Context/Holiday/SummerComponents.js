// Context/Holiday/SummerComponents.js
import React from 'react';
import { View, Text, Animated, Dimensions } from 'react-native';
import { summerStyles } from '../../SeasonStyles/SummerStyle.js';
import { useTheme } from './ThemeContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export const SummerDecorations = () => {
  const { activeThemeKey, themeAnimations } = useTheme();

  if (activeThemeKey !== 'SUMMER' || !themeAnimations) return null;

  const { sunRotate, waveMotion, palmSway, beachBallBounce, seagullFly } = themeAnimations;

  const sunRotation = sunRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  const waveX = waveMotion.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [-10, 0, 10]
  });

  const palmRotation = palmSway.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-10deg', '0deg', '10deg']
  });

  const ballY = beachBallBounce.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -20]
  });

  const seagullX = seagullFly.interpolate({
    inputRange: [0, 1],
    outputRange: [-30, SCREEN_WIDTH + 30]
  });

  return (
    <View style={summerStyles.summerDecorationContainer}>
      {/* Rotating Sun */}
      <Animated.Text 
        style={[
          summerStyles.sunElement,
          summerStyles.floatingSun,
          { transform: [{ rotate: sunRotation }] }
        ]}
      >
        ☀️
      </Animated.Text>

      {/* Moving Waves */}
      <Animated.Text 
        style={[
          summerStyles.waveElement,
          summerStyles.floatingWave1,
          { transform: [{ translateX: waveX }] }
        ]}
      >
        🌊
      </Animated.Text>

      <Animated.Text 
        style={[
          summerStyles.waveElement,
          summerStyles.floatingWave2,
          { transform: [{ translateX: waveX }] }
        ]}
      >
        🌊
      </Animated.Text>

      {/* Swaying Palms */}
      <Animated.Text 
        style={[
          summerStyles.palmElement,
          summerStyles.floatingPalm1,
          { transform: [{ rotate: palmRotation }] }
        ]}
      >
        🌴
      </Animated.Text>

      <Animated.Text 
        style={[
          summerStyles.palmElement,
          summerStyles.floatingPalm2,
          { transform: [{ rotate: palmRotation }] }
        ]}
      >
        🌴
      </Animated.Text>

      {/* Bouncing Beach Ball */}
      <Animated.Text 
        style={[
          summerStyles.beachBallElement,
          summerStyles.beachBall1,
          { transform: [{ translateY: ballY }] }
        ]}
      >
        🏐
      </Animated.Text>

      <Animated.Text 
        style={[
          summerStyles.beachBallElement,
          summerStyles.beachBall2,
          { transform: [{ translateY: ballY }] }
        ]}
      >
        🏐
      </Animated.Text>

      {/* Flying Seagull */}
      <Animated.Text 
        style={[
          summerStyles.seagullElement,
          summerStyles.seagull1,
          { transform: [{ translateX: seagullX }] }
        ]}
      >
        🕊️
      </Animated.Text>

      <Animated.Text 
        style={[
          summerStyles.seagullElement,
          summerStyles.seagull2,
          { transform: [{ translateX: seagullX }] }
        ]}
      >
        🕊️
      </Animated.Text>

      {/* Static Elements */}
      <Text style={[summerStyles.surfboardElement, summerStyles.surfboard1]}>🏄</Text>
      <Text style={[summerStyles.sunglassesElement, summerStyles.sunglasses1]}>🕶️</Text>
    </View>
  );
};
// Context/Holiday/ValentinesComponents.js
import React from 'react';
import { View, Text, Animated, Dimensions } from 'react-native';
import { valentinesStyles } from '../../SeasonStyles/ValentinesStyle.js';
import { useTheme } from './ThemeContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export const ValentinesDecorations = () => {
  const { activeThemeKey, themeAnimations } = useTheme();

  if (activeThemeKey !== 'VALENTINES' || !themeAnimations) return null;

  const { heartFloat, cupidFly, roseGlow, sparkleShine } = themeAnimations;

  const heartY = heartFloat.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -15]
  });

  const cupidX = cupidFly.interpolate({
    inputRange: [0, 1],
    outputRange: [-50, SCREEN_WIDTH + 50]
  });

  const roseColor = roseGlow.interpolate({
    inputRange: [0, 1],
    outputRange: ['#DC143C', '#FF69B4']
  });

  const sparkleOpacity = sparkleShine.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 1]
  });

  return (
    <View style={valentinesStyles.valentinesDecorationContainer}>
      {/* Floating Hearts */}
      <Animated.Text 
        style={[
          valentinesStyles.heartElement,
          valentinesStyles.floatingHeart1,
          { transform: [{ translateY: heartY }] }
        ]}
      >
        💖
      </Animated.Text>

      <Animated.Text 
        style={[
          valentinesStyles.heartElement,
          valentinesStyles.floatingHeart2,
          { transform: [{ translateY: heartY }] }
        ]}
      >
        💕
      </Animated.Text>

      {/* Flying Cupid */}
      <Animated.Text 
        style={[
          valentinesStyles.cupidElement,
          valentinesStyles.cupid1,
          { transform: [{ translateX: cupidX }] }
        ]}
      >
        💘
      </Animated.Text>

      {/* Glowing Roses */}
      <Animated.Text 
        style={[
          valentinesStyles.roseElement,
          valentinesStyles.rose1,
          { color: roseColor }
        ]}
      >
        🌹
      </Animated.Text>

      {/* Shining Sparkles */}
      <Animated.Text 
        style={[
          valentinesStyles.sparkleElement,
          valentinesStyles.sparkle1,
          { opacity: sparkleOpacity }
        ]}
      >
        ✨
      </Animated.Text>

      {/* Kiss Marks */}
      <Text style={[valentinesStyles.kissElement, valentinesStyles.kiss1]}>💋</Text>
      <Text style={[valentinesStyles.butterflyElement, valentinesStyles.butterfly1]}>🦋</Text>
    </View>
  );
};
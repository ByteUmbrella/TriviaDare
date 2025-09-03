// Context/Holiday/HalloweenComponents.js
import React from 'react';
import { View, Text, TouchableOpacity, Animated, Dimensions } from 'react-native';
import { halloweenStyles, HALLOWEEN_COLORS } from '../../SeasonStyles/HalloweenStyle.js';
import { useTheme } from './ThemeContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Halloween Decorations Component
export const HalloweenDecorations = () => {
  const { isHalloweenMode, halloweenAnimations } = useTheme();

  if (!isHalloweenMode || !halloweenAnimations) return null;

  const {
    batFly,
    ghostFloat,
    pumpkinGlow,
    cobwebSway,
    moonPhase,
    witchHat,
    cauldronBubble
  } = halloweenAnimations;

  // Animation interpolations
  const batTranslateX = batFly.interpolate({
    inputRange: [0, 1],
    outputRange: [-50, SCREEN_WIDTH + 50]
  });

  const ghostTranslateY = ghostFloat.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -20]
  });

  const pumpkinGlowColor = pumpkinGlow.interpolate({
    inputRange: [0, 1],
    outputRange: ['#FF7518', '#FFFF00']
  });

  const cobwebRotate = cobwebSway.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-10deg', '0deg', '10deg']
  });

  const moonRotate = moonPhase.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  const witchHatFloat = witchHat.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -15]
  });

  const cauldronScale = cauldronBubble.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.1]
  });

  return (
    <View style={halloweenStyles.halloweenDecorationContainer}>
      {/* Moon */}
      <Animated.Text 
        style={[
          halloweenStyles.moonElement,
          { transform: [{ rotate: moonRotate }] }
        ]}
      >
        🌙
      </Animated.Text>

      {/* Flying Bats */}
      <Animated.Text 
        style={[
          halloweenStyles.batElement,
          halloweenStyles.floatingBat1,
          { transform: [{ translateX: batTranslateX }] }
        ]}
      >
        🦇
      </Animated.Text>

      <Animated.Text 
        style={[
          halloweenStyles.batElement,
          halloweenStyles.floatingBat2,
          { transform: [{ translateX: batTranslateX }] }
        ]}
      >
        🦇
      </Animated.Text>

      {/* Floating Ghosts */}
      <Animated.Text 
        style={[
          halloweenStyles.ghostElement,
          halloweenStyles.floatingGhost1,
          { transform: [{ translateY: ghostTranslateY }] }
        ]}
      >
        👻
      </Animated.Text>

      <Animated.Text 
        style={[
          halloweenStyles.ghostElement,
          halloweenStyles.floatingGhost2,
          { transform: [{ translateY: ghostTranslateY }] }
        ]}
      >
        👻
      </Animated.Text>

      {/* Glowing Pumpkins */}
      <Animated.Text 
        style={[
          halloweenStyles.pumpkinElement,
          halloweenStyles.floatingPumpkin1,
          { color: pumpkinGlowColor }
        ]}
      >
        🎃
      </Animated.Text>

      <Animated.Text 
        style={[
          halloweenStyles.pumpkinElement,
          halloweenStyles.floatingPumpkin2,
          { color: pumpkinGlowColor }
        ]}
      >
        🎃
      </Animated.Text>

      {/* Swaying Cobwebs */}
      <Animated.Text 
        style={[
          halloweenStyles.cobwebElement,
          halloweenStyles.cobweb1,
          { transform: [{ rotate: cobwebRotate }] }
        ]}
      >
        🕸️
      </Animated.Text>

      <Animated.Text 
        style={[
          halloweenStyles.cobwebElement,
          halloweenStyles.cobweb2,
          { transform: [{ rotate: cobwebRotate }] }
        ]}
      >
        🕸️
      </Animated.Text>

      {/* Spiders */}
      <Text style={[halloweenStyles.spiderElement, halloweenStyles.spider1]}>
        🕷️
      </Text>
      <Text style={[halloweenStyles.spiderElement, halloweenStyles.spider2]}>
        🕷️
      </Text>

      {/* Floating Witch Hat */}
      <Animated.Text 
        style={[
          halloweenStyles.witchHatElement,
          halloweenStyles.witchHat1,
          { transform: [{ translateY: witchHatFloat }] }
        ]}
      >
        🧙‍♀️
      </Animated.Text>

      {/* Bubbling Cauldron */}
      <Animated.Text 
        style={[
          halloweenStyles.cauldronElement,
          halloweenStyles.cauldron1,
          { transform: [{ scale: cauldronScale }] }
        ]}
      >
        🧪
      </Animated.Text>
    </View>
  );
};

// Simple Halloween Toggle Button
export const HalloweenToggle = () => {
  const { isHalloweenMode, setIsHalloweenMode } = useTheme();

  return (
    <TouchableOpacity 
      style={{
        padding: 8,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: isHalloweenMode ? '#FF6B00' : '#FFD700',
        minWidth: 36,
        minHeight: 36,
        justifyContent: 'center',
        alignItems: 'center',
      }}
      onPress={() => setIsHalloweenMode(!isHalloweenMode)}
    >
      <Text style={{ fontSize: 16 }}>
        {isHalloweenMode ? '🎃' : '🏆'}
      </Text>
    </TouchableOpacity>
  );
};
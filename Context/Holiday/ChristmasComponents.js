// Context/Holiday/ChristmasComponents.js
import React from 'react';
import { View, Text, Animated, Dimensions } from 'react-native';
import { christmasStyles, CHRISTMAS_COLORS, CHRISTMAS_DECORATIONS } from '../../SeasonStyles/ChristmasStyle.js';
import { useTheme } from './ThemeContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export const ChristmasDecorations = () => {
  const { activeThemeKey, themeAnimations } = useTheme();

  if (activeThemeKey !== 'CHRISTMAS' || !themeAnimations) return null;

  const {
    snowfall,
    bellRing,
    treeGlow,
    starTwinkle,
    candleFlicker,
    wreathSway,
    giftShake
  } = themeAnimations;

  // Animation interpolations
  const snowfallY = snowfall.interpolate({
    inputRange: [0, 1],
    outputRange: [-20, SCREEN_HEIGHT + 20]
  });

  const bellRotation = bellRing.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-15deg', '0deg', '15deg']
  });

  const treeGlowColor = treeGlow.interpolate({
    inputRange: [0, 1],
    outputRange: ['#228B22', '#32CD32']
  });

  const starOpacity = starTwinkle.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 1]
  });

  const candleGlow = candleFlicker.interpolate({
    inputRange: [0, 1],
    outputRange: ['#FFD700', '#FFA500']
  });

  const wreathRotation = wreathSway.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-8deg', '0deg', '8deg']
  });

  const giftTransform = giftShake.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [-3, 0, 3]
  });

  return (
    <View style={christmasStyles.christmasDecorationContainer}>
      {/* Falling Snow */}
      <Animated.Text 
        style={[
          christmasStyles.snowflakeElement,
          christmasStyles.floatingSnow1,
          { transform: [{ translateY: snowfallY }] }
        ]}
      >
        ❄️
      </Animated.Text>

      <Animated.Text 
        style={[
          christmasStyles.snowflakeElement,
          christmasStyles.floatingSnow2,
          { transform: [{ translateY: snowfallY }] }
        ]}
      >
        ❄️
      </Animated.Text>

      <Animated.Text 
        style={[
          christmasStyles.snowflakeElement,
          christmasStyles.floatingSnow3,
          { transform: [{ translateY: snowfallY }] }
        ]}
      >
        ❄️
      </Animated.Text>

      {/* Ringing Bells */}
      <Animated.Text 
        style={[
          christmasStyles.bellElement,
          christmasStyles.bell1,
          { transform: [{ rotate: bellRotation }] }
        ]}
      >
        🔔
      </Animated.Text>

      <Animated.Text 
        style={[
          christmasStyles.bellElement,
          christmasStyles.bell2,
          { transform: [{ rotate: bellRotation }] }
        ]}
      >
        🔔
      </Animated.Text>

      {/* Glowing Christmas Trees */}
      <Animated.Text 
        style={[
          christmasStyles.christmasTreeElement,
          christmasStyles.floatingTree1,
          { color: treeGlowColor }
        ]}
      >
        🎄
      </Animated.Text>

      <Animated.Text 
        style={[
          christmasStyles.christmasTreeElement,
          christmasStyles.floatingTree2,
          { color: treeGlowColor }
        ]}
      >
        🎄
      </Animated.Text>

      {/* Twinkling Stars */}
      <Animated.Text 
        style={[
          christmasStyles.starElement,
          christmasStyles.star1,
          { opacity: starOpacity }
        ]}
      >
        ⭐
      </Animated.Text>

      <Animated.Text 
        style={[
          christmasStyles.starElement,
          christmasStyles.star2,
          { opacity: starOpacity }
        ]}
      >
        ⭐
      </Animated.Text>

      {/* Flickering Candle */}
      <Animated.Text 
        style={[
          christmasStyles.candleElement,
          christmasStyles.candle1,
          { color: candleGlow }
        ]}
      >
        🕯️
      </Animated.Text>

      {/* Swaying Wreath */}
      <Animated.Text 
        style={[
          christmasStyles.wreathElement,
          christmasStyles.wreath1,
          { transform: [{ rotate: wreathRotation }] }
        ]}
      >
        🎄
      </Animated.Text>

      {/* Shaking Gift */}
      <Animated.Text 
        style={[
          christmasStyles.giftElement,
          christmasStyles.gift1,
          { transform: [{ translateX: giftTransform }] }
        ]}
      >
        🎁
      </Animated.Text>
    </View>
  );
};
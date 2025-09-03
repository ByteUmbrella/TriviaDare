// SeasonStyles/ChristmasStyle.js
import { StyleSheet, Dimensions, Platform, Animated, Easing } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Christmas Color Palette
export const CHRISTMAS_COLORS = {
  primary: '#DC143C',        // Christmas Red
  secondary: '#228B22',      // Forest Green  
  accent: '#FFD700',         // Gold
  background: '#0d1f0d',     // Dark Green
  surface: '#1f3d1f',       // Medium Green
  text: '#FFFAF0',          // Ivory
  textSecondary: '#F5F5DC',  // Beige
  snow: '#FFFAFA',          // Snow White
  gold: '#FFD700',          // Gold
  black: '#000000',         // Black
  darkRed: '#8B0000',       // Dark Red
};

// Christmas Animations
export const createChristmasAnimations = () => {
  const snowfall = new Animated.Value(0);
  const bellRing = new Animated.Value(0);
  const treeGlow = new Animated.Value(0);
  const starTwinkle = new Animated.Value(0);
  const candleFlicker = new Animated.Value(0);
  const wreathSway = new Animated.Value(0);
  const giftShake = new Animated.Value(0);

  // Snowfall animation
  const startSnowfallAnimation = () => {
    Animated.loop(
      Animated.timing(snowfall, {
        toValue: 1,
        duration: 4000,
        useNativeDriver: true
      })
    ).start();
  };

  // Bell ringing animation
  const startBellAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(bellRing, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true
        }),
        Animated.timing(bellRing, {
          toValue: -1,
          duration: 800,
          useNativeDriver: true
        }),
        Animated.timing(bellRing, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true
        }),
        Animated.delay(2000)
      ])
    ).start();
  };

  // Tree glow animation
  const startTreeGlow = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(treeGlow, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: false
        }),
        Animated.timing(treeGlow, {
          toValue: 0,
          duration: 2000,
          useNativeDriver: false
        })
      ])
    ).start();
  };

  // Star twinkling
  const startStarAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(starTwinkle, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true
        }),
        Animated.timing(starTwinkle, {
          toValue: 0,
          duration: 1500,
          useNativeDriver: true
        })
      ])
    ).start();
  };

  // Candle flickering
  const startCandleAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(candleFlicker, {
          toValue: 1,
          duration: 600,
          useNativeDriver: false
        }),
        Animated.timing(candleFlicker, {
          toValue: 0.7,
          duration: 400,
          useNativeDriver: false
        })
      ])
    ).start();
  };

  // Wreath swaying
  const startWreathAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(wreathSway, {
          toValue: 1,
          duration: 3000,
          useNativeDriver: true
        }),
        Animated.timing(wreathSway, {
          toValue: -1,
          duration: 3000,
          useNativeDriver: true
        })
      ])
    ).start();
  };

  // Gift shaking
  const startGiftAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(giftShake, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true
        }),
        Animated.timing(giftShake, {
          toValue: -1,
          duration: 200,
          useNativeDriver: true
        }),
        Animated.timing(giftShake, {
          toValue: 0,
          duration: 100,
          useNativeDriver: true
        }),
        Animated.delay(3000)
      ])
    ).start();
  };

  return {
    snowfall,
    bellRing,
    treeGlow,
    starTwinkle,
    candleFlicker,
    wreathSway,
    giftShake,
    startSnowfallAnimation,
    startBellAnimation,
    startTreeGlow,
    startStarAnimation,
    startCandleAnimation,
    startWreathAnimation,
    startGiftAnimation
  };
};

// Christmas-specific styles
export const christmasStyles = StyleSheet.create({
  // Background and containers
  christmasContainer: {
    backgroundColor: CHRISTMAS_COLORS.background,
  },
  
  christmasHeader: {
    backgroundColor: 'rgba(139,0,0,0.95)',
    borderBottomColor: CHRISTMAS_COLORS.primary,
    shadowColor: CHRISTMAS_COLORS.primary,
    shadowOpacity: 0.8,
    shadowRadius: 15,
    elevation: 15,
  },

  christmasPlayerSection: {
    backgroundColor: 'rgba(34, 139, 34, 0.85)',
    borderColor: CHRISTMAS_COLORS.primary,
    borderWidth: 3,
    shadowColor: CHRISTMAS_COLORS.accent,
  },

  // Text styles
  christmasTitle: {
    color: CHRISTMAS_COLORS.primary,
    textShadowColor: 'rgba(220, 20, 60, 0.8)',
    textShadowRadius: 10,
  },

  christmasSectionHeaderBadge: {
    backgroundColor: CHRISTMAS_COLORS.primary,
    borderColor: CHRISTMAS_COLORS.snow,
  },

  christmasSectionHeaderText: {
    color: CHRISTMAS_COLORS.snow,
  },

  christmasPlayerItem: {
    backgroundColor: 'rgba(139, 0, 0, 0.6)',
    borderLeftColor: CHRISTMAS_COLORS.primary,
    borderLeftWidth: 5,
  },

  christmasPlayerItemSelected: {
    backgroundColor: 'rgba(255, 215, 0, 0.4)',
    borderLeftColor: CHRISTMAS_COLORS.snow,
  },

  // Buttons
  christmasStartGameButton: {
    backgroundColor: CHRISTMAS_COLORS.primary,
    borderColor: CHRISTMAS_COLORS.snow,
    shadowColor: CHRISTMAS_COLORS.primary,
  },

  christmasStartGameButtonText: {
    color: CHRISTMAS_COLORS.snow,
  },

  christmasBottomNav: {
    backgroundColor: 'rgba(34, 139, 34, 0.95)',
    borderTopColor: CHRISTMAS_COLORS.primary,
  },

  christmasBottomNavItemActive: {
    backgroundColor: 'rgba(220, 20, 60, 0.2)',
  },

  christmasBottomNavTextActive: {
    color: CHRISTMAS_COLORS.primary,
  },

  christmasInput: {
    borderColor: CHRISTMAS_COLORS.primary,
    backgroundColor: 'rgba(139, 0, 0, 0.3)',
  },

  christmasAddButton: {
    backgroundColor: CHRISTMAS_COLORS.secondary,
  },

  // Christmas decorative elements
  christmasDecorationContainer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: 1,
  },

  snowflakeElement: {
    position: 'absolute',
    fontSize: 16,
    color: CHRISTMAS_COLORS.snow,
    textShadowColor: 'rgba(255,255,255,0.8)',
    textShadowRadius: 4,
  },

  christmasTreeElement: {
    position: 'absolute',
    fontSize: 32,
    color: CHRISTMAS_COLORS.secondary,
  },

  bellElement: {
    position: 'absolute',
    fontSize: 20,
    color: CHRISTMAS_COLORS.gold,
  },

  starElement: {
    position: 'absolute',
    fontSize: 18,
    color: CHRISTMAS_COLORS.gold,
    textShadowColor: 'rgba(255,215,0,0.8)',
    textShadowRadius: 8,
  },

  candleElement: {
    position: 'absolute',
    fontSize: 24,
    color: CHRISTMAS_COLORS.accent,
  },

  wreathElement: {
    position: 'absolute',
    fontSize: 28,
    color: CHRISTMAS_COLORS.secondary,
  },

  giftElement: {
    position: 'absolute',
    fontSize: 22,
    color: CHRISTMAS_COLORS.primary,
  },

  // Floating animations
  floatingSnow1: {
    top: '10%',
    left: '15%',
  },

  floatingSnow2: {
    top: '20%',
    right: '20%',
  },

  floatingSnow3: {
    top: '30%',
    left: '10%',
  },

  floatingTree1: {
    bottom: '25%',
    left: '5%',
  },

  floatingTree2: {
    top: '40%',
    right: '10%',
  },

  bell1: {
    top: '15%',
    left: '80%',
  },

  bell2: {
    top: '60%',
    right: '15%',
  },

  star1: {
    top: '25%',
    left: '50%',
  },

  star2: {
    top: '70%',
    right: '30%',
  },

  candle1: {
    bottom: '30%',
    right: '20%',
  },

  wreath1: {
    top: '50%',
    left: '5%',
  },

  gift1: {
    bottom: '20%',
    right: '5%',
  },

  // Modal styles
  christmasModalContainer: {
    backgroundColor: 'rgba(34, 139, 34, 0.95)',
    borderColor: CHRISTMAS_COLORS.primary,
    shadowColor: CHRISTMAS_COLORS.primary,
  },

  christmasModalTitle: {
    color: CHRISTMAS_COLORS.primary,
    textShadowColor: 'rgba(220, 20, 60, 0.8)',
  },

  christmasGameShowButton: {
    backgroundColor: 'rgba(139, 0, 0, 0.8)',
    borderColor: CHRISTMAS_COLORS.primary,
    shadowColor: CHRISTMAS_COLORS.primary,
  },

  christmasGameShowButtonTitle: {
    color: CHRISTMAS_COLORS.primary,
    textShadowColor: 'rgba(220, 20, 60, 0.8)',
  },

  // Leaderboard
  christmasLeaderboardContainer: {
    backgroundColor: 'rgba(34, 139, 34, 0.6)',
    borderColor: CHRISTMAS_COLORS.primary,
  },

  christmasLeaderboardItem: {
    backgroundColor: 'rgba(139, 0, 0, 0.4)',
  },

  // Empty state
  christmasEmptyContainer: {
    backgroundColor: 'rgba(34, 139, 34, 0.3)',
  },

  christmasEmptyText: {
    color: CHRISTMAS_COLORS.primary,
    textShadowColor: 'rgba(220, 20, 60, 0.8)',
  },
});

// Christmas decoration elements
export const CHRISTMAS_DECORATIONS = [
  { type: 'snowflake', emoji: '❄️', style: 'floatingSnow1' },
  { type: 'snowflake', emoji: '❄️', style: 'floatingSnow2' },
  { type: 'snowflake', emoji: '❄️', style: 'floatingSnow3' },
  { type: 'tree', emoji: '🎄', style: 'floatingTree1' },
  { type: 'tree', emoji: '🎄', style: 'floatingTree2' },
  { type: 'bell', emoji: '🔔', style: 'bell1' },
  { type: 'bell', emoji: '🔔', style: 'bell2' },
  { type: 'star', emoji: '⭐', style: 'star1' },
  { type: 'star', emoji: '⭐', style: 'star2' },
  { type: 'candle', emoji: '🕯️', style: 'candle1' },
  { type: 'wreath', emoji: '🎄', style: 'wreath1' },
  { type: 'gift', emoji: '🎁', style: 'gift1' },
];

// Utility functions
export const getChristmasStyle = (isChristmas, normalStyle, christmasStyleKey) => {
  return isChristmas ? 
    [normalStyle, christmasStyles[christmasStyleKey]] : 
    normalStyle;
};

export const getChristmasColor = (isChristmas, normalColor, christmasColor) => {
  return isChristmas ? christmasColor : normalColor;
};

export const getChristmasGradient = (isChristmas) => {
  return isChristmas ? 
    ['rgba(13,31,13,0.9)', 'rgba(220,20,60,0.8)', 'rgba(34,139,34,0.7)'] : 
    ['rgba(0,0,40,0.7)', 'rgba(26,35,126,0.7)'];
};
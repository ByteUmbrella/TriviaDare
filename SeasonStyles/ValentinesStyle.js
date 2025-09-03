// SeasonStyles/ValentinesStyle.js
import { StyleSheet, Dimensions, Platform, Animated, Easing } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Valentine's Color Palette
export const VALENTINES_COLORS = {
  primary: '#FF1493',        // Deep Pink
  secondary: '#DC143C',      // Crimson
  accent: '#FF69B4',         // Hot Pink
  background: '#2d0a1f',     // Dark Pink
  surface: '#4d1a3d',       // Medium Pink
  text: '#FFF0F5',          // Lavender Blush
  textSecondary: '#FFB6C1',  // Light Pink
  rose: '#FF69B4',          // Rose Pink
  gold: '#FFD700',          // Gold
  black: '#000000',
  darkPink: '#8B008B',      // Dark Magenta
};

// Valentine's Animations
export const createValentinesAnimations = () => {
  const heartFloat = new Animated.Value(0);
  const cupidFly = new Animated.Value(0);
  const roseGlow = new Animated.Value(0);
  const sparkleShine = new Animated.Value(0);
  const loveGlow = new Animated.Value(0);
  const kissFloat = new Animated.Value(0);
  const butterflySway = new Animated.Value(0);

  // Heart floating animation
  const startHeartAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(heartFloat, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true
        }),
        Animated.timing(heartFloat, {
          toValue: 0,
          duration: 2000,
          useNativeDriver: true
        })
      ])
    ).start();
  };

  // Cupid flying animation
  const startCupidAnimation = () => {
    Animated.loop(
      Animated.timing(cupidFly, {
        toValue: 1,
        duration: 8000,
        useNativeDriver: true
      })
    ).start();
  };

  // Rose glowing
  const startRoseGlow = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(roseGlow, {
          toValue: 1,
          duration: 1800,
          useNativeDriver: false
        }),
        Animated.timing(roseGlow, {
          toValue: 0,
          duration: 1800,
          useNativeDriver: false
        })
      ])
    ).start();
  };

  // Sparkle shining
  const startSparkleAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(sparkleShine, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true
        }),
        Animated.timing(sparkleShine, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: true
        })
      ])
    ).start();
  };

  // Love glow animation
  const startLoveGlow = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(loveGlow, {
          toValue: 1,
          duration: 2500,
          useNativeDriver: false
        }),
        Animated.timing(loveGlow, {
          toValue: 0,
          duration: 2500,
          useNativeDriver: false
        })
      ])
    ).start();
  };

  // Kiss floating
  const startKissAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(kissFloat, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true
        }),
        Animated.timing(kissFloat, {
          toValue: 0,
          duration: 1500,
          useNativeDriver: true
        })
      ])
    ).start();
  };

  // Butterfly swaying
  const startButterflyAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(butterflySway, {
          toValue: 1,
          duration: 3500,
          useNativeDriver: true
        }),
        Animated.timing(butterflySway, {
          toValue: -1,
          duration: 3500,
          useNativeDriver: true
        })
      ])
    ).start();
  };

  return {
    heartFloat,
    cupidFly,
    roseGlow,
    sparkleShine,
    loveGlow,
    kissFloat,
    butterflySway,
    startHeartAnimation,
    startCupidAnimation,
    startRoseGlow,
    startSparkleAnimation,
    startLoveGlow,
    startKissAnimation,
    startButterflyAnimation
  };
};

// Valentine's-specific styles
export const valentinesStyles = StyleSheet.create({
  // Background and containers
  valentinesContainer: {
    backgroundColor: VALENTINES_COLORS.background,
  },
  
  valentinesHeader: {
    backgroundColor: 'rgba(139,0,139,0.95)',
    borderBottomColor: VALENTINES_COLORS.primary,
    shadowColor: VALENTINES_COLORS.primary,
    shadowOpacity: 0.8,
    shadowRadius: 15,
    elevation: 15,
  },

  valentinesPlayerSection: {
    backgroundColor: 'rgba(255, 20, 147, 0.85)',
    borderColor: VALENTINES_COLORS.primary,
    borderWidth: 3,
    shadowColor: VALENTINES_COLORS.accent,
  },

  // Text styles
  valentinesTitle: {
    color: VALENTINES_COLORS.primary,
    textShadowColor: 'rgba(255, 20, 147, 0.8)',
    textShadowRadius: 10,
  },

  valentinesSectionHeaderBadge: {
    backgroundColor: VALENTINES_COLORS.primary,
    borderColor: VALENTINES_COLORS.text,
  },

  valentinesSectionHeaderText: {
    color: VALENTINES_COLORS.text,
  },

  valentinesPlayerItem: {
    backgroundColor: 'rgba(139, 0, 139, 0.6)',
    borderLeftColor: VALENTINES_COLORS.primary,
    borderLeftWidth: 5,
  },

  valentinesPlayerItemSelected: {
    backgroundColor: 'rgba(255, 105, 180, 0.4)',
    borderLeftColor: VALENTINES_COLORS.text,
  },

  // Buttons
  valentinesStartGameButton: {
    backgroundColor: VALENTINES_COLORS.primary,
    borderColor: VALENTINES_COLORS.text,
    shadowColor: VALENTINES_COLORS.primary,
  },

  valentinesStartGameButtonText: {
    color: VALENTINES_COLORS.text,
  },

  valentinesBottomNav: {
    backgroundColor: 'rgba(255, 20, 147, 0.95)',
    borderTopColor: VALENTINES_COLORS.primary,
  },

  valentinesBottomNavItemActive: {
    backgroundColor: 'rgba(255, 105, 180, 0.2)',
  },

  valentinesBottomNavTextActive: {
    color: VALENTINES_COLORS.primary,
  },

  valentinesInput: {
    borderColor: VALENTINES_COLORS.primary,
    backgroundColor: 'rgba(139, 0, 139, 0.3)',
  },

  valentinesAddButton: {
    backgroundColor: VALENTINES_COLORS.secondary,
  },

  // Valentine's decorative elements
  valentinesDecorationContainer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: 1,
  },

  heartElement: {
    position: 'absolute',
    fontSize: 24,
    color: VALENTINES_COLORS.primary,
    textShadowColor: 'rgba(255,20,147,0.8)',
    textShadowRadius: 8,
  },

  cupidElement: {
    position: 'absolute',
    fontSize: 20,
    color: VALENTINES_COLORS.accent,
  },

  roseElement: {
    position: 'absolute',
    fontSize: 26,
    color: VALENTINES_COLORS.secondary,
  },

  sparkleElement: {
    position: 'absolute',
    fontSize: 16,
    color: VALENTINES_COLORS.gold,
    textShadowColor: 'rgba(255,215,0,0.8)',
    textShadowRadius: 6,
  },

  kissElement: {
    position: 'absolute',
    fontSize: 18,
    color: VALENTINES_COLORS.rose,
  },

  butterflyElement: {
    position: 'absolute',
    fontSize: 22,
    color: VALENTINES_COLORS.accent,
  },

  // Floating animations
  floatingHeart1: {
    top: '20%',
    left: '10%',
  },

  floatingHeart2: {
    top: '40%',
    right: '15%',
  },

  floatingHeart3: {
    top: '70%',
    left: '20%',
  },

  cupid1: {
    top: '15%',
    right: '10%',
  },

  rose1: {
    bottom: '25%',
    left: '5%',
  },

  rose2: {
    top: '35%',
    right: '25%',
  },

  sparkle1: {
    top: '25%',
    left: '60%',
  },

  sparkle2: {
    top: '65%',
    right: '30%',
  },

  kiss1: {
    top: '50%',
    left: '5%',
  },

  kiss2: {
    bottom: '30%',
    right: '5%',
  },

  butterfly1: {
    top: '30%',
    left: '80%',
  },

  // Modal styles
  valentinesModalContainer: {
    backgroundColor: 'rgba(255, 20, 147, 0.95)',
    borderColor: VALENTINES_COLORS.primary,
    shadowColor: VALENTINES_COLORS.primary,
  },

  valentinesModalTitle: {
    color: VALENTINES_COLORS.primary,
    textShadowColor: 'rgba(255, 20, 147, 0.8)',
  },

  valentinesGameShowButton: {
    backgroundColor: 'rgba(139, 0, 139, 0.8)',
    borderColor: VALENTINES_COLORS.primary,
    shadowColor: VALENTINES_COLORS.primary,
  },

  valentinesGameShowButtonTitle: {
    color: VALENTINES_COLORS.primary,
    textShadowColor: 'rgba(255, 20, 147, 0.8)',
  },

  // Leaderboard
  valentinesLeaderboardContainer: {
    backgroundColor: 'rgba(255, 20, 147, 0.6)',
    borderColor: VALENTINES_COLORS.primary,
  },

  valentinesLeaderboardItem: {
    backgroundColor: 'rgba(139, 0, 139, 0.4)',
  },

  // Empty state
  valentinesEmptyContainer: {
    backgroundColor: 'rgba(255, 20, 147, 0.3)',
  },

  valentinesEmptyText: {
    color: VALENTINES_COLORS.primary,
    textShadowColor: 'rgba(255, 20, 147, 0.8)',
  },
});

// Valentine's decoration elements
export const VALENTINES_DECORATIONS = [
  { type: 'heart', emoji: '💖', style: 'floatingHeart1' },
  { type: 'heart', emoji: '💕', style: 'floatingHeart2' },
  { type: 'heart', emoji: '💗', style: 'floatingHeart3' },
  { type: 'cupid', emoji: '💘', style: 'cupid1' },
  { type: 'rose', emoji: '🌹', style: 'rose1' },
  { type: 'rose', emoji: '🌹', style: 'rose2' },
  { type: 'sparkle', emoji: '✨', style: 'sparkle1' },
  { type: 'sparkle', emoji: '✨', style: 'sparkle2' },
  { type: 'kiss', emoji: '💋', style: 'kiss1' },
  { type: 'kiss', emoji: '💋', style: 'kiss2' },
  { type: 'butterfly', emoji: '🦋', style: 'butterfly1' },
];

// Utility functions
export const getValentinesStyle = (isValentines, normalStyle, valentinesStyleKey) => {
  return isValentines ? 
    [normalStyle, valentinesStyles[valentinesStyleKey]] : 
    normalStyle;
};

export const getValentinesColor = (isValentines, normalColor, valentinesColor) => {
  return isValentines ? valentinesColor : normalColor;
};

export const getValentinesGradient = (isValentines) => {
  return isValentines ? 
    ['rgba(45,10,31,0.9)', 'rgba(255,20,147,0.8)', 'rgba(220,20,60,0.7)'] : 
    ['rgba(0,0,40,0.7)', 'rgba(26,35,126,0.7)'];
};
// SeasonStyles/SummerStyle.js
import { StyleSheet, Dimensions, Platform, Animated, Easing } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Summer Color Palette
export const SUMMER_COLORS = {
  primary: '#FFD700',        // Sun Yellow
  secondary: '#00BFFF',      // Deep Sky Blue
  accent: '#FF6347',         // Tomato Red
  background: '#001133',     // Dark Blue
  surface: '#003366',       // Medium Blue
  text: '#FFFAF0',          // Ivory
  textSecondary: '#F0F8FF',  // Alice Blue
  ocean: '#006994',         // Ocean Blue
  sand: '#F4A460',          // Sandy Brown
  black: '#000000',
  darkBlue: '#000080',      // Navy Blue
};

// Summer Animations
export const createSummerAnimations = () => {
  const sunRotate = new Animated.Value(0);
  const waveMotion = new Animated.Value(0);
  const palmSway = new Animated.Value(0);
  const surfboardRide = new Animated.Value(0);
  const beachBallBounce = new Animated.Value(0);
  const seagullFly = new Animated.Value(0);
  const sunGlow = new Animated.Value(0);

  // Sun rotating animation
  const startSunAnimation = () => {
    Animated.loop(
      Animated.timing(sunRotate, {
        toValue: 1,
        duration: 20000,
        useNativeDriver: true
      })
    ).start();
  };

  // Wave motion animation
  const startWaveAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(waveMotion, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true
        }),
        Animated.timing(waveMotion, {
          toValue: -1,
          duration: 2000,
          useNativeDriver: true
        })
      ])
    ).start();
  };

  // Palm tree swaying
  const startPalmAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(palmSway, {
          toValue: 1,
          duration: 4000,
          useNativeDriver: true
        }),
        Animated.timing(palmSway, {
          toValue: -1,
          duration: 4000,
          useNativeDriver: true
        })
      ])
    ).start();
  };

  // Surfboard riding
  const startSurfboardAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(surfboardRide, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true
        }),
        Animated.timing(surfboardRide, {
          toValue: 0,
          duration: 1500,
          useNativeDriver: true
        })
      ])
    ).start();
  };

  // Beach ball bouncing
  const startBeachBallAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(beachBallBounce, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true
        }),
        Animated.timing(beachBallBounce, {
          toValue: 0,
          duration: 800,
          useNativeDriver: true
        })
      ])
    ).start();
  };

  // Seagull flying
  const startSeagullAnimation = () => {
    Animated.loop(
      Animated.timing(seagullFly, {
        toValue: 1,
        duration: 6000,
        useNativeDriver: true
      })
    ).start();
  };

  // Sun glowing
  const startSunGlow = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(sunGlow, {
          toValue: 1,
          duration: 3000,
          useNativeDriver: false
        }),
        Animated.timing(sunGlow, {
          toValue: 0,
          duration: 3000,
          useNativeDriver: false
        })
      ])
    ).start();
  };

  return {
    sunRotate,
    waveMotion,
    palmSway,
    surfboardRide,
    beachBallBounce,
    seagullFly,
    sunGlow,
    startSunAnimation,
    startWaveAnimation,
    startPalmAnimation,
    startSurfboardAnimation,
    startBeachBallAnimation,
    startSeagullAnimation,
    startSunGlow
  };
};

// Summer-specific styles
export const summerStyles = StyleSheet.create({
  // Background and containers
  summerContainer: {
    backgroundColor: SUMMER_COLORS.background,
  },
  
  summerHeader: {
    backgroundColor: 'rgba(0,128,0,0.95)',
    borderBottomColor: SUMMER_COLORS.primary,
    shadowColor: SUMMER_COLORS.primary,
    shadowOpacity: 0.8,
    shadowRadius: 15,
    elevation: 15,
  },

  summerPlayerSection: {
    backgroundColor: 'rgba(0, 191, 255, 0.85)',
    borderColor: SUMMER_COLORS.primary,
    borderWidth: 3,
    shadowColor: SUMMER_COLORS.accent,
  },

  // Text styles
  summerTitle: {
    color: SUMMER_COLORS.primary,
    textShadowColor: 'rgba(255, 215, 0, 0.8)',
    textShadowRadius: 10,
  },

  summerSectionHeaderBadge: {
    backgroundColor: SUMMER_COLORS.primary,
    borderColor: SUMMER_COLORS.text,
  },

  summerSectionHeaderText: {
    color: SUMMER_COLORS.background,
  },

  summerPlayerItem: {
    backgroundColor: 'rgba(0, 128, 0, 0.6)',
    borderLeftColor: SUMMER_COLORS.primary,
    borderLeftWidth: 5,
  },

  summerPlayerItemSelected: {
    backgroundColor: 'rgba(255, 215, 0, 0.4)',
    borderLeftColor: SUMMER_COLORS.text,
  },

  // Buttons
  summerStartGameButton: {
    backgroundColor: SUMMER_COLORS.primary,
    borderColor: SUMMER_COLORS.background,
    shadowColor: SUMMER_COLORS.primary,
  },

  summerStartGameButtonText: {
    color: SUMMER_COLORS.background,
  },

  summerBottomNav: {
    backgroundColor: 'rgba(0, 191, 255, 0.95)',
    borderTopColor: SUMMER_COLORS.primary,
  },

  summerBottomNavItemActive: {
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
  },

  summerBottomNavTextActive: {
    color: SUMMER_COLORS.primary,
  },

  summerInput: {
    borderColor: SUMMER_COLORS.primary,
    backgroundColor: 'rgba(0, 128, 0, 0.3)',
  },

  summerAddButton: {
    backgroundColor: SUMMER_COLORS.secondary,
  },

  // Summer decorative elements
  summerDecorationContainer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: 1,
  },

  sunElement: {
    position: 'absolute',
    fontSize: 32,
    color: SUMMER_COLORS.primary,
    textShadowColor: 'rgba(255,215,0,0.8)',
    textShadowRadius: 12,
  },

  waveElement: {
    position: 'absolute',
    fontSize: 20,
    color: SUMMER_COLORS.secondary,
  },

  palmElement: {
    position: 'absolute',
    fontSize: 28,
    color: SUMMER_COLORS.ocean,
  },

  surfboardElement: {
    position: 'absolute',
    fontSize: 18,
    color: SUMMER_COLORS.accent,
  },

  beachBallElement: {
    position: 'absolute',
    fontSize: 24,
    color: SUMMER_COLORS.accent,
  },

  seagullElement: {
    position: 'absolute',
    fontSize: 16,
    color: SUMMER_COLORS.text,
  },

  sunglassesElement: {
    position: 'absolute',
    fontSize: 20,
    color: SUMMER_COLORS.black,
  },

  // Floating animations
  floatingSun: {
    top: '5%',
    right: '10%',
  },

  floatingWave1: {
    bottom: '20%',
    left: '5%',
  },

  floatingWave2: {
    bottom: '25%',
    right: '15%',
  },

  floatingPalm1: {
    top: '30%',
    left: '5%',
  },

  floatingPalm2: {
    top: '50%',
    right: '5%',
  },

  surfboard1: {
    top: '40%',
    left: '70%',
  },

  beachBall1: {
    bottom: '40%',
    left: '20%',
  },

  beachBall2: {
    top: '60%',
    right: '30%',
  },

  seagull1: {
    top: '15%',
    left: '30%',
  },

  seagull2: {
    top: '25%',
    right: '40%',
  },

  sunglasses1: {
    top: '70%',
    left: '60%',
  },

  // Modal styles
  summerModalContainer: {
    backgroundColor: 'rgba(0, 191, 255, 0.95)',
    borderColor: SUMMER_COLORS.primary,
    shadowColor: SUMMER_COLORS.primary,
  },

  summerModalTitle: {
    color: SUMMER_COLORS.primary,
    textShadowColor: 'rgba(255, 215, 0, 0.8)',
  },

  summerGameShowButton: {
    backgroundColor: 'rgba(0, 128, 0, 0.8)',
    borderColor: SUMMER_COLORS.primary,
    shadowColor: SUMMER_COLORS.primary,
  },

  summerGameShowButtonTitle: {
    color: SUMMER_COLORS.primary,
    textShadowColor: 'rgba(255, 215, 0, 0.8)',
  },

  // Leaderboard
  summerLeaderboardContainer: {
    backgroundColor: 'rgba(0, 191, 255, 0.6)',
    borderColor: SUMMER_COLORS.primary,
  },

  summerLeaderboardItem: {
    backgroundColor: 'rgba(0, 128, 0, 0.4)',
  },

  // Empty state
  summerEmptyContainer: {
    backgroundColor: 'rgba(0, 191, 255, 0.3)',
  },

  summerEmptyText: {
    color: SUMMER_COLORS.primary,
    textShadowColor: 'rgba(255, 215, 0, 0.8)',
  },
});

// Summer decoration elements
export const SUMMER_DECORATIONS = [
  { type: 'sun', emoji: '☀️', style: 'floatingSun' },
  { type: 'wave', emoji: '🌊', style: 'floatingWave1' },
  { type: 'wave', emoji: '🌊', style: 'floatingWave2' },
  { type: 'palm', emoji: '🌴', style: 'floatingPalm1' },
  { type: 'palm', emoji: '🌴', style: 'floatingPalm2' },
  { type: 'surfboard', emoji: '🏄', style: 'surfboard1' },
  { type: 'beachball', emoji: '🏐', style: 'beachBall1' },
  { type: 'beachball', emoji: '🏐', style: 'beachBall2' },
  { type: 'seagull', emoji: '🕊️', style: 'seagull1' },
  { type: 'seagull', emoji: '🕊️', style: 'seagull2' },
  { type: 'sunglasses', emoji: '🕶️', style: 'sunglasses1' },
];

// Utility functions
export const getSummerStyle = (isSummer, normalStyle, summerStyleKey) => {
  return isSummer ? 
    [normalStyle, summerStyles[summerStyleKey]] : 
    normalStyle;
};

export const getSummerColor = (isSummer, normalColor, summerColor) => {
  return isSummer ? summerColor : normalColor;
};

export const getSummerGradient = (isSummer) => {
  return isSummer ? 
    ['rgba(0,17,51,0.9)', 'rgba(255,215,0,0.8)', 'rgba(0,191,255,0.7)'] : 
    ['rgba(0,0,40,0.7)', 'rgba(26,35,126,0.7)'];
};
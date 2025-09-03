// HalloweenStyle.js
import { StyleSheet, Dimensions, Platform, Animated, Easing } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Halloween Color Palette
export const HALLOWEEN_COLORS = {
  primary: '#FF6B00',      // Halloween Orange
  secondary: '#4B0082',    // Indigo Purple
  accent: '#8B0000',       // Dark Red
  background: '#1a0d00',   // Very Dark Brown
  surface: '#2d1810',      // Dark Brown
  text: '#FFB347',         // Light Orange
  textSecondary: '#D2691E', // Chocolate
  ghost: '#F5F5DC',        // Beige (ghost color)
  pumpkin: '#FF7518',      // Pumpkin Orange
  black: '#000000',
  darkPurple: '#301934',   // Dark Purple
};

// Halloween Animations
export const createHalloweenAnimations = () => {
  const batFly = new Animated.Value(0);
  const ghostFloat = new Animated.Value(0);
  const pumpkinGlow = new Animated.Value(0);
  const cobwebSway = new Animated.Value(0);
  const moonPhase = new Animated.Value(0);
  const witchHat = new Animated.Value(0);
  const cauldronBubble = new Animated.Value(0);

  // Bat flying animation
  const startBatAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(batFly, {
          toValue: 1,
          duration: 3000,
          easing: Easing.bezier(0.25, 0.46, 0.45, 0.94),
          useNativeDriver: true
        }),
        Animated.timing(batFly, {
          toValue: 0,
          duration: 3000,
          easing: Easing.bezier(0.25, 0.46, 0.45, 0.94),
          useNativeDriver: true
        })
      ])
    ).start();
  };

  // Ghost floating animation
  const startGhostAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(ghostFloat, {
          toValue: 1,
          duration: 2500,
          useNativeDriver: true
        }),
        Animated.timing(ghostFloat, {
          toValue: 0,
          duration: 2500,
          useNativeDriver: true
        })
      ])
    ).start();
  };

  // Pumpkin glow animation
  const startPumpkinGlow = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pumpkinGlow, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: false
        }),
        Animated.timing(pumpkinGlow, {
          toValue: 0,
          duration: 1500,
          useNativeDriver: false
        })
      ])
    ).start();
  };

  // Cobweb swaying
  const startCobwebAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(cobwebSway, {
          toValue: 1,
          duration: 4000,
          useNativeDriver: true
        }),
        Animated.timing(cobwebSway, {
          toValue: -1,
          duration: 4000,
          useNativeDriver: true
        }),
        Animated.timing(cobwebSway, {
          toValue: 0,
          duration: 2000,
          useNativeDriver: true
        })
      ])
    ).start();
  };

  // Moon phase animation
  const startMoonAnimation = () => {
    Animated.loop(
      Animated.timing(moonPhase, {
        toValue: 1,
        duration: 8000,
        useNativeDriver: true
      })
    ).start();
  };

  // Witch hat bobbing
  const startWitchHatAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(witchHat, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true
        }),
        Animated.timing(witchHat, {
          toValue: 0,
          duration: 2000,
          useNativeDriver: true
        })
      ])
    ).start();
  };

  // Cauldron bubbling
  const startCauldronAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(cauldronBubble, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true
        }),
        Animated.timing(cauldronBubble, {
          toValue: 0,
          duration: 600,
          useNativeDriver: true
        })
      ])
    ).start();
  };

  return {
    batFly,
    ghostFloat,
    pumpkinGlow,
    cobwebSway,
    moonPhase,
    witchHat,
    cauldronBubble,
    startBatAnimation,
    startGhostAnimation,
    startPumpkinGlow,
    startCobwebAnimation,
    startMoonAnimation,
    startWitchHatAnimation,
    startCauldronAnimation
  };
};

// Halloween-specific styles
export const halloweenStyles = StyleSheet.create({
  // Background and containers
  halloweenContainer: {
    backgroundColor: HALLOWEEN_COLORS.background,
  },
  
  halloweenGradient: {
    colors: ['rgba(26,13,0,0.9)', 'rgba(75,0,130,0.8)', 'rgba(139,0,0,0.7)']
  },

  halloweenHeader: {
    backgroundColor: 'rgba(0,0,0,0.95)',
    borderBottomColor: HALLOWEEN_COLORS.primary,
    shadowColor: HALLOWEEN_COLORS.primary,
    shadowOpacity: 0.8,
    shadowRadius: 15,
    elevation: 15,
  },

  halloweenPlayerSection: {
    backgroundColor: 'rgba(75, 0, 130, 0.85)',
    borderColor: HALLOWEEN_COLORS.primary,
    borderWidth: 3,
    shadowColor: HALLOWEEN_COLORS.accent,
  },

  // Text styles
  halloweenTitle: {
    color: HALLOWEEN_COLORS.primary,
    textShadowColor: 'rgba(255, 107, 0, 0.8)',
    textShadowRadius: 10,
  },

  halloweenSectionHeaderBadge: {
    backgroundColor: HALLOWEEN_COLORS.primary,
    borderColor: HALLOWEEN_COLORS.ghost,
  },

  halloweenSectionHeaderText: {
    color: HALLOWEEN_COLORS.black,
  },

  halloweenPlayerCount: {
    color: HALLOWEEN_COLORS.primary,
  },

  halloweenPlayerItem: {
    backgroundColor: 'rgba(139, 0, 0, 0.6)',
    borderLeftColor: HALLOWEEN_COLORS.primary,
    borderLeftWidth: 5,
  },

  halloweenPlayerItemSelected: {
    backgroundColor: 'rgba(255, 107, 0, 0.4)',
    borderLeftColor: HALLOWEEN_COLORS.ghost,
  },

  // Buttons
  halloweenStartGameButton: {
    backgroundColor: HALLOWEEN_COLORS.primary,
    borderColor: HALLOWEEN_COLORS.black,
    shadowColor: HALLOWEEN_COLORS.primary,
  },

  halloweenStartGameButtonText: {
    color: HALLOWEEN_COLORS.black,
  },

  halloweenBottomNav: {
    backgroundColor: 'rgba(75, 0, 130, 0.95)',
    borderTopColor: HALLOWEEN_COLORS.primary,
  },

  halloweenBottomNavItemActive: {
    backgroundColor: 'rgba(255, 107, 0, 0.2)',
  },

  halloweenBottomNavTextActive: {
    color: HALLOWEEN_COLORS.primary,
  },

  halloweenInput: {
    borderColor: HALLOWEEN_COLORS.primary,
    backgroundColor: 'rgba(139, 0, 0, 0.3)',
  },

  halloweenAddButton: {
    backgroundColor: HALLOWEEN_COLORS.accent,
  },

  // Halloween decorative elements
  halloweenDecorationContainer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: 1,
  },

  batElement: {
    position: 'absolute',
    fontSize: 20,
    color: HALLOWEEN_COLORS.black,
  },

  ghostElement: {
    position: 'absolute',
    fontSize: 24,
    color: HALLOWEEN_COLORS.ghost,
    textShadowColor: 'rgba(255,255,255,0.5)',
    textShadowRadius: 8,
  },

  pumpkinElement: {
    position: 'absolute',
    fontSize: 28,
    color: HALLOWEEN_COLORS.pumpkin,
  },

  spiderElement: {
    position: 'absolute',
    fontSize: 16,
    color: HALLOWEEN_COLORS.black,
  },

  cobwebElement: {
    position: 'absolute',
    fontSize: 30,
    color: 'rgba(200, 200, 200, 0.3)',
  },

  moonElement: {
    position: 'absolute',
    top: 20,
    right: 20,
    fontSize: 32,
    color: '#FFFAF0',
    textShadowColor: 'rgba(255,255,255,0.8)',
    textShadowRadius: 15,
  },

  witchHatElement: {
    position: 'absolute',
    fontSize: 26,
    color: HALLOWEEN_COLORS.darkPurple,
  },

  cauldronElement: {
    position: 'absolute',
    fontSize: 22,
    color: HALLOWEEN_COLORS.black,
  },

  // Floating animations
  floatingBat1: {
    top: '15%',
    left: '10%',
  },

  floatingBat2: {
    top: '25%',
    right: '15%',
  },

  floatingBat3: {
    top: '45%',
    left: '5%',
  },

  floatingGhost1: {
    top: '20%',
    right: '25%',
  },

  floatingGhost2: {
    top: '60%',
    left: '20%',
  },

  floatingPumpkin1: {
    top: '70%',
    right: '10%',
  },

  floatingPumpkin2: {
    top: '35%',
    left: '75%',
  },

  cobweb1: {
    top: 0,
    left: 0,
  },

  cobweb2: {
    top: 0,
    right: 0,
  },

  cobweb3: {
    bottom: 20,
    left: 10,
  },

  spider1: {
    top: '30%',
    right: '5%',
  },

  spider2: {
    top: '80%',
    left: '85%',
  },

  witchHat1: {
    top: '40%',
    right: '30%',
  },

  cauldron1: {
    bottom: '30%',
    left: '10%',
  },

  // Special Halloween effects
  halloweenSparkle: {
    color: HALLOWEEN_COLORS.primary,
  },

  halloweenModalContainer: {
    backgroundColor: 'rgba(75, 0, 130, 0.95)',
    borderColor: HALLOWEEN_COLORS.primary,
    shadowColor: HALLOWEEN_COLORS.primary,
  },

  halloweenModalTitle: {
    color: HALLOWEEN_COLORS.primary,
    textShadowColor: 'rgba(255, 107, 0, 0.8)',
  },

  halloweenGameShowButton: {
    backgroundColor: 'rgba(139, 0, 0, 0.8)',
    borderColor: HALLOWEEN_COLORS.primary,
    shadowColor: HALLOWEEN_COLORS.primary,
  },

  halloweenGameShowButtonTitle: {
    color: HALLOWEEN_COLORS.primary,
    textShadowColor: 'rgba(255, 107, 0, 0.8)',
  },

  // Halloween leaderboard
  halloweenLeaderboardContainer: {
    backgroundColor: 'rgba(75, 0, 130, 0.6)',
    borderColor: HALLOWEEN_COLORS.primary,
  },

  halloweenLeaderboardTitle: {
    color: HALLOWEEN_COLORS.primary,
    textShadowColor: 'rgba(255, 107, 0, 0.8)',
  },

  halloweenLeaderboardItem: {
    backgroundColor: 'rgba(139, 0, 0, 0.4)',
  },

  // Halloween empty state
  halloweenEmptyContainer: {
    backgroundColor: 'rgba(75, 0, 130, 0.3)',
  },

  halloweenEmptyText: {
    color: HALLOWEEN_COLORS.primary,
    textShadowColor: 'rgba(255, 107, 0, 0.8)',
  },

  // Profile reminder for Halloween
  halloweenProfileReminder: {
    color: HALLOWEEN_COLORS.text,
  },
});

// Halloween decoration positions and elements
export const HALLOWEEN_DECORATIONS = [
  { type: 'bat', emoji: '🦇', style: 'floatingBat1' },
  { type: 'bat', emoji: '🦇', style: 'floatingBat2' },
  { type: 'bat', emoji: '🦇', style: 'floatingBat3' },
  { type: 'ghost', emoji: '👻', style: 'floatingGhost1' },
  { type: 'ghost', emoji: '👻', style: 'floatingGhost2' },
  { type: 'pumpkin', emoji: '🎃', style: 'floatingPumpkin1' },
  { type: 'pumpkin', emoji: '🎃', style: 'floatingPumpkin2' },
  { type: 'spider', emoji: '🕷️', style: 'spider1' },
  { type: 'spider', emoji: '🕷️', style: 'spider2' },
  { type: 'cobweb', emoji: '🕸️', style: 'cobweb1' },
  { type: 'cobweb', emoji: '🕸️', style: 'cobweb2' },
  { type: 'cobweb', emoji: '🕸️', style: 'cobweb3' },
  { type: 'witch_hat', emoji: '🧙‍♀️', style: 'witchHat1' },
  { type: 'cauldron', emoji: '🧪', style: 'cauldron1' },
];

// Halloween sound effects (if you want to add audio)
//export const HALLOWEEN_SOUNDS = {
// thunder: require('../assets/Sounds/thunder.mp3'), // You'd need to add these
//  witch_cackle: require('../assets/Sounds/witch_cackle.mp3'),
 // ghost_howl: require('../assets/Sounds/ghost_howl.mp3'),
  //bat_screech: require('../assets/Sounds/bat_screech.mp3'),
//};

// Utility functions
export const getHalloweenStyle = (isHalloween, normalStyle, halloweenStyleKey) => {
  return isHalloween ? 
    [normalStyle, halloweenStyles[halloweenStyleKey]] : 
    normalStyle;
};

export const getHalloweenColor = (isHalloween, normalColor, halloweenColor) => {
  return isHalloween ? halloweenColor : normalColor;
};

export const getHalloweenGradient = (isHalloween) => {
  return isHalloween ? 
    halloweenStyles.halloweenGradient.colors : 
    ['rgba(0,0,40,0.7)', 'rgba(26,35,126,0.7)'];
};
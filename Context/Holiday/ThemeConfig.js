export const THEME_CONFIG = {
  // Set ONE theme to true to make it the default
  HALLOWEEN: false,
  CHRISTMAS: false, 
  VALENTINES: false,
  SUMMER: false,
  
  // Theme priority order (if multiple are true, first one wins)
  PRIORITY_ORDER: ['CHRISTMAS', 'VALENTINES', 'SUMMER', 'HALLOWEEN']
};

// Theme metadata
export const THEME_INFO = {
  HALLOWEEN: {
    name: 'Halloween Theme',
    description: 'Spooky orange and purple theme',
    icon: '🎃',
    colors: {
      primary: '#FF6B00',
      secondary: '#4B0082',
      background: '#1a0d00'
    }
  },
  CHRISTMAS: {
    name: 'Christmas Theme', 
    description: 'Festive red and green theme',
    icon: '🎄',
    colors: {
      primary: '#DC143C',
      secondary: '#228B22',
      background: '#0d1f0d'
    }
  },
  VALENTINES: {
    name: 'Valentine\'s Theme',
    description: 'Romantic pink and red theme', 
    icon: '💝',
    colors: {
      primary: '#FF1493',
      secondary: '#DC143C',
      background: '#2d0a1f'
    }
  },
  SUMMER: {
    name: 'Summer Theme',
    description: 'Bright blue and yellow theme',
    icon: '☀️',
    colors: {
      primary: '#FFD700',
      secondary: '#00BFFF',
      background: '#001133'
    }
  },
  ORIGINAL: {
    name: 'Original Theme',
    description: 'Classic gold and blue theme',
    icon: '🏆',
    colors: {
      primary: '#FFD700',
      secondary: '#1A237E', 
      background: '#000000'
    }
  }
};

// Get the active theme based on config
export const getActiveTheme = () => {
  // Check themes in priority order
  for (const themeKey of THEME_CONFIG.PRIORITY_ORDER) {
    if (THEME_CONFIG[themeKey]) {
      return themeKey;
    }
  }
  return 'ORIGINAL';
};

// Check if any theme is active
export const hasActiveTheme = () => {
  return THEME_CONFIG.PRIORITY_ORDER.some(theme => THEME_CONFIG[theme]);
};
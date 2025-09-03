// Context/Holiday/ThemeContext.js
import React, { createContext, useContext, useState, useEffect } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getActiveTheme, hasActiveTheme, THEME_INFO } from './ThemeConfig';

// Import all theme styles
import { halloweenStyles, HALLOWEEN_COLORS, createHalloweenAnimations } from '../../SeasonStyles/HalloweenStyle.js';
import { christmasStyles, CHRISTMAS_COLORS, createChristmasAnimations } from '../../SeasonStyles/ChristmasStyle.js';
import { valentinesStyles, VALENTINES_COLORS, createValentinesAnimations } from '../../SeasonStyles/ValentinesStyle.js';
import { summerStyles, SUMMER_COLORS, createSummerAnimations } from '../../SeasonStyles/SummerStyle.js';

const ThemeContext = createContext();
const THEME_STORAGE_KEY = '@triviaDare_useOriginalTheme';

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

export const ThemeProvider = ({ children }) => {
  const [useOriginalTheme, setUseOriginalTheme] = useState(false);
  const [themeAnimations, setThemeAnimations] = useState(null);
  const [themeLoaded, setThemeLoaded] = useState(false);

  // Determine current active theme
  const activeThemeKey = useOriginalTheme ? 'ORIGINAL' : getActiveTheme();
  const currentTheme = THEME_INFO[activeThemeKey];
  const hasSeasonalTheme = hasActiveTheme();

  // Load theme preference from storage
  useEffect(() => {
    const loadThemePreference = async () => {
      try {
        const savedOriginalPreference = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (savedOriginalPreference !== null) {
          setUseOriginalTheme(JSON.parse(savedOriginalPreference));
        }
      } catch (error) {
        console.log('Error loading theme preference:', error);
      } finally {
        setThemeLoaded(true);
      }
    };

    loadThemePreference();
  }, []);

  // Save theme preference when it changes
  const toggleOriginalTheme = async (useOriginal) => {
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(useOriginal));
      setUseOriginalTheme(useOriginal);
    } catch (error) {
      console.log('Error saving theme preference:', error);
      setUseOriginalTheme(useOriginal);
    }
  };

  // Initialize theme animations
  useEffect(() => {
    if (useOriginalTheme || activeThemeKey === 'ORIGINAL') {
      setThemeAnimations(null);
      return;
    }

    let animations = null;
    switch (activeThemeKey) {
      case 'HALLOWEEN':
        animations = createHalloweenAnimations();
        break;
      case 'CHRISTMAS':
        animations = createChristmasAnimations();
        break;
      case 'VALENTINES':
        animations = createValentinesAnimations();
        break;
      case 'SUMMER':
        animations = createSummerAnimations();
        break;
      default:
        animations = null;
    }

    if (animations) {
      setThemeAnimations(animations);
      // Start all animations
      Object.keys(animations).forEach(key => {
        if (typeof animations[key] === 'function' && key.startsWith('start')) {
          animations[key]();
        }
      });
    }
  }, [activeThemeKey, useOriginalTheme]);

  // Get theme styles based on active theme
  const getThemeStyles = () => {
    if (useOriginalTheme || activeThemeKey === 'ORIGINAL') return null;
    
    switch (activeThemeKey) {
      case 'HALLOWEEN': return halloweenStyles;
      case 'CHRISTMAS': return christmasStyles;
      case 'VALENTINES': return valentinesStyles;
      case 'SUMMER': return summerStyles;
      default: return null;
    }
  };

  // Get theme colors based on active theme
  const getThemeColors = () => {
    if (useOriginalTheme || activeThemeKey === 'ORIGINAL') {
      return {
        primary: '#FFD700',
        secondary: '#1A237E',
        accent: '#4CAF50',
        background: '#000000',
        text: '#FFFFFF'
      };
    }
    
    switch (activeThemeKey) {
      case 'HALLOWEEN': return HALLOWEEN_COLORS;
      case 'CHRISTMAS': return CHRISTMAS_COLORS;
      case 'VALENTINES': return VALENTINES_COLORS;
      case 'SUMMER': return SUMMER_COLORS;
      default: return {
        primary: '#FFD700',
        secondary: '#1A237E',
        accent: '#4CAF50',
        background: '#000000',
        text: '#FFFFFF'
      };
    }
  };

  // Theme utility functions
  const getStyle = (normalStyle, themeStyleKey) => {
    if (useOriginalTheme || activeThemeKey === 'ORIGINAL') return normalStyle;
    
    const themeStyles = getThemeStyles();
    return themeStyles && themeStyleKey && themeStyles[themeStyleKey] ? 
      [normalStyle, themeStyles[themeStyleKey]] : 
      normalStyle;
  };

  const getColor = (normalColor, themeColor) => {
    if (useOriginalTheme || activeThemeKey === 'ORIGINAL') return normalColor;
    return themeColor || normalColor;
  };

  const getGradient = () => {
    if (useOriginalTheme || activeThemeKey === 'ORIGINAL') {
      return ['rgba(0,0,40,0.7)', 'rgba(26,35,126,0.7)'];
    }
    
    switch (activeThemeKey) {
      case 'HALLOWEEN':
        return ['rgba(26,13,0,0.9)', 'rgba(75,0,130,0.8)', 'rgba(139,0,0,0.7)'];
      case 'CHRISTMAS':
        return ['rgba(13,31,13,0.9)', 'rgba(220,20,60,0.8)', 'rgba(34,139,34,0.7)'];
      case 'VALENTINES':
        return ['rgba(45,10,31,0.9)', 'rgba(255,20,147,0.8)', 'rgba(220,20,60,0.7)'];
      case 'SUMMER':
        return ['rgba(0,17,51,0.9)', 'rgba(255,215,0,0.8)', 'rgba(0,191,255,0.7)'];
      default:
        return ['rgba(0,0,40,0.7)', 'rgba(26,35,126,0.7)'];
    }
  };

  const getText = (normalText, themeText) => {
    if (useOriginalTheme || activeThemeKey === 'ORIGINAL') return normalText;
    return themeText || normalText;
  };

  const getIcon = (normalIcon, themeIcon) => {
    if (useOriginalTheme || activeThemeKey === 'ORIGINAL') return normalIcon;
    return themeIcon || normalIcon;
  };

  // Themed status bar
  const ThemedStatusBar = Platform.OS === 'android' ? ({children, ...props}) => {
    const themeColors = getThemeColors();
    return React.cloneElement(children, {
      ...props,
      backgroundColor: themeColors.background
    });
  } : ({children}) => children;

  const value = {
    // Current theme info
    activeThemeKey,
    currentTheme,
    hasSeasonalTheme,
    useOriginalTheme,
    setUseOriginalTheme: toggleOriginalTheme,
    themeAnimations,
    themeLoaded,
    
    // Legacy properties for compatibility
    isHalloweenMode: activeThemeKey === 'HALLOWEEN',
    
    // Utility functions
    getStyle,
    getColor,
    getGradient,
    getText,
    getIcon,
    
    // Theme constants
    colors: getThemeColors(),
    
    // Themed components
    ThemedStatusBar
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};
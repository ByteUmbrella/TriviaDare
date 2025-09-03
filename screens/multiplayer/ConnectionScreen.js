// Complete Enhanced Gameshow ConnectionScreen.js with spectacular UI
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TouchableNativeFeedback,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
  TextInput,
  Modal,
  BackHandler,
  ToastAndroid,
  Keyboard,
  TouchableWithoutFeedback,
  Animated,
  ImageBackground,
  Dimensions,
  Easing,
} from 'react-native';
import { useFirebase } from '../../Context/multiplayer/FirebaseContext';
import { AntDesign, MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// ENHANCED: Better responsive design with more granular scaling
const getDeviceType = () => {
  const aspectRatio = SCREEN_HEIGHT / SCREEN_WIDTH;
  if (Platform.OS === 'ios' && (SCREEN_WIDTH >= 768 || aspectRatio < 1.6)) {
    return 'tablet';
  } else if (Platform.OS === 'android' && (SCREEN_WIDTH >= 600 || aspectRatio < 1.6)) {
    return 'tablet';
  }
  return 'phone';
};

const isTablet = () => getDeviceType() === 'tablet';

// ENHANCED: Better screen scale detection with more granular scaling
const getScreenScale = () => {
  if (isTablet()) {
    return 'tablet';
  } else if (SCREEN_WIDTH <= 320 || SCREEN_HEIGHT <= 568) {
    // iPhone SE, very small Android phones
    return 'extraSmall';
  } else if (SCREEN_WIDTH <= 375 || SCREEN_HEIGHT <= 667) {
    // iPhone 6/7/8, small Android phones
    return 'small';
  } else if (SCREEN_WIDTH <= 414 || SCREEN_HEIGHT <= 736) {
    // iPhone 6/7/8 Plus, medium Android phones
    return 'medium';
  } else if (SCREEN_WIDTH <= 430 || SCREEN_HEIGHT <= 932) {
    // iPhone 12/13/14/15 Pro Max, large Android phones
    return 'large';
  } else {
    // iPhone 16 Pro Max and larger devices
    return 'extraLarge';
  }
};

// ENHANCED: More granular responsive font scaling
const responsiveFont = (phoneSize) => {
  const scale = getScreenScale();
  const baseScale = Math.min(SCREEN_WIDTH / 375, SCREEN_HEIGHT / 812); // Based on iPhone X dimensions
  
  switch (scale) {
    case 'tablet': 
      return Math.round(phoneSize * 1.4);
    case 'extraSmall': 
      return Math.round(phoneSize * 0.75); // More aggressive scaling for tiny screens
    case 'small': 
      return Math.round(phoneSize * 0.85);
    case 'medium': 
      return Math.round(phoneSize * 0.95);
    case 'large': 
      return Math.round(phoneSize * 1.05);
    case 'extraLarge': 
      return Math.round(phoneSize * 1.15); // Scale up for very large screens
    default: 
      return Math.round(phoneSize * baseScale);
  }
};

// ENHANCED: More granular responsive spacing
const responsiveSpacing = (phoneSize) => {
  const scale = getScreenScale();
  const baseScale = Math.min(SCREEN_WIDTH / 375, SCREEN_HEIGHT / 812);
  
  switch (scale) {
    case 'tablet': 
      return Math.round(phoneSize * 1.5);
    case 'extraSmall': 
      return Math.round(phoneSize * 0.7); // More compact for tiny screens
    case 'small': 
      return Math.round(phoneSize * 0.8);
    case 'medium': 
      return Math.round(phoneSize * 0.9);
    case 'large': 
      return Math.round(phoneSize * 1.1);
    case 'extraLarge': 
      return Math.round(phoneSize * 1.2); // More generous spacing for large screens
    default: 
      return Math.round(phoneSize * baseScale);
  }
};

// ENHANCED: More granular responsive sizing
const responsiveSize = (phoneSize) => {
  const scale = getScreenScale();
  const baseScale = Math.min(SCREEN_WIDTH / 375, SCREEN_HEIGHT / 812);
  
  switch (scale) {
    case 'tablet': 
      return Math.round(phoneSize * 1.3);
    case 'extraSmall': 
      return Math.round(phoneSize * 0.75);
    case 'small': 
      return Math.round(phoneSize * 0.85);
    case 'medium': 
      return Math.round(phoneSize * 0.95);
    case 'large': 
      return Math.round(phoneSize * 1.05);
    case 'extraLarge': 
      return Math.round(phoneSize * 1.15);
    default: 
      return Math.round(phoneSize * baseScale);
  }
};

// ENHANCED: Dynamic button text sizing based on screen size
const getButtonText = (fullText, shortText) => {
  const scale = getScreenScale();
  
  switch (scale) {
    case 'extraSmall':
    case 'small':
      return shortText; // Use shorter text for small screens
    default:
      return fullText; // Use full text for larger screens
  }
};

// ENHANCED: Dynamic modal button layout
const getModalButtonLayout = () => {
  const scale = getScreenScale();
  
  switch (scale) {
    case 'extraSmall':
      return {
        direction: 'column', // Stack vertically on very small screens
        buttonFlex: 1,
        buttonMargin: responsiveSpacing(5),
        fontSize: responsiveFont(14),
      };
    case 'small':
      return {
        direction: 'row',
        buttonFlex: 0.48, // Slightly larger buttons
        buttonMargin: 0,
        fontSize: responsiveFont(15),
      };
    default:
      return {
        direction: 'row',
        buttonFlex: 0.45,
        buttonMargin: 0,
        fontSize: responsiveFont(16),
      };
  }
};

// ENHANCED: Dynamic container sizing based on screen
const getContainerPadding = () => {
  const scale = getScreenScale();
  
  switch (scale) {
    case 'tablet': 
      return { horizontal: 40, vertical: 30 };
    case 'extraSmall': 
      return { horizontal: 10, vertical: 10 }; // Very tight padding for small screens
    case 'small': 
      return { horizontal: 15, vertical: 15 };
    case 'medium': 
      return { horizontal: 20, vertical: 20 };
    case 'large': 
      return { horizontal: 25, vertical: 25 };
    case 'extraLarge': 
      return { horizontal: 30, vertical: 30 }; // More generous for large screens
    default: 
      return { horizontal: 20, vertical: 20 };
  }
};

// ENHANCED: Dynamic button sizing
const getButtonDimensions = () => {
  const scale = getScreenScale();
  
  switch (scale) {
    case 'tablet': 
      return { 
        minHeight: responsiveSize(140), 
        paddingVertical: responsiveSpacing(30),
        paddingHorizontal: responsiveSpacing(35)
      };
    case 'extraSmall': 
      return { 
        minHeight: responsiveSize(90), 
        paddingVertical: responsiveSpacing(15),
        paddingHorizontal: responsiveSpacing(20)
      };
    case 'small': 
      return { 
        minHeight: responsiveSize(100), 
        paddingVertical: responsiveSpacing(18),
        paddingHorizontal: responsiveSpacing(22)
      };
    case 'medium': 
      return { 
        minHeight: responsiveSize(110), 
        paddingVertical: responsiveSpacing(22),
        paddingHorizontal: responsiveSpacing(25)
      };
    case 'large': 
      return { 
        minHeight: responsiveSize(130), 
        paddingVertical: responsiveSpacing(28),
        paddingHorizontal: responsiveSpacing(32)
      };
    case 'extraLarge': 
      return { 
        minHeight: responsiveSize(140), 
        paddingVertical: responsiveSpacing(30),
        paddingHorizontal: responsiveSpacing(35)
      };
    default: 
      return { 
        minHeight: responsiveSize(120), 
        paddingVertical: responsiveSpacing(25),
        paddingHorizontal: responsiveSpacing(30)
      };
  }
};

// Game name options array
const GAME_NAME_OPTIONS = [
  "Trivia Champions", "Brain Busters Quiz", "Golden Challenge", "Knowledge Showdown",
  "Dare Masters", "Quiz Wizards", "The Big Brain Game", "Mind Blasters",
  "Ultimate Trivia Battle", "Champions Arena", "Trivia Titans", "Dare Devils Quiz",
  "Gameshow Legends", "Victory Challenge", "Celebrity Trivia"
];

const getRandomGameName = () => {
  const randomIndex = Math.floor(Math.random() * GAME_NAME_OPTIONS.length);
  return GAME_NAME_OPTIONS[randomIndex];
};

// Enhanced Spectacular Error Modal Component
const SpectacularErrorModal = ({ 
  visible, 
  errorType, 
  errorMessage, 
  onRetry, 
  onCancel, 
  firebase 
}) => {
  const [retryAttempts, setRetryAttempts] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);
  
  // Spectacular animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const sparkleRotate = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const curtainLeft = useRef(new Animated.Value(-SCREEN_WIDTH/2)).current;
  const curtainRight = useRef(new Animated.Value(SCREEN_WIDTH/2)).current;

  useEffect(() => {
    if (visible) {
      // Dramatic entrance sequence
      Animated.sequence([
        // Curtains open
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(curtainLeft, {
            toValue: -SCREEN_WIDTH,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(curtainRight, {
            toValue: SCREEN_WIDTH,
            duration: 800,
            useNativeDriver: true,
          }),
        ]),
        // Modal appears with bounce
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 50,
          friction: 8,
          useNativeDriver: true,
        }),
      ]).start();

      // Continuous animations
      Animated.loop(
        Animated.timing(sparkleRotate, {
          toValue: 1,
          duration: 8000,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      ).start();

      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.1,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    }
  }, [visible]);

  const getErrorDetails = () => {
    switch (errorType) {
      case 'authentication':
        return {
          title: "🎭 Connection Timeout!",
          subtitle: "Our game servers are having a moment...",
          icon: "wifi-off",
          color: "#FF6B6B",
          suggestions: [
            "Check your internet connection",
            "Try switching between WiFi and mobile data",
            "Restart the app if the problem persists"
          ]
        };
      case 'network':
        return {
          title: "📡 Network Intermission",
          subtitle: "Looks like we lost the signal!",
          icon: "signal-off",
          color: "#FFA500",
          suggestions: [
            "Check your network connection",
            "Move closer to your WiFi router",
            "Try again in a few moments"
          ]
        };
      case 'server':
        return {
          title: "🎪 Server Break Time",
          subtitle: "Our servers are taking a quick commercial break!",
          icon: "server-network-off",
          color: "#9C27B0",
          suggestions: [
            "This is usually temporary",
            "Try again in a few minutes",
            "Check our status page for updates"
          ]
        };
      case 'room_creation':
        return {
          title: "🎲 Room Setup Failed",
          subtitle: "Couldn't prepare your game room!",
          icon: "home-circle-outline",
          color: "#FF9800",
          suggestions: [
            "Game servers might be busy",
            "Try a different game name",
            "Check your internet connection"
          ]
        };
      default:
        return {
          title: "🎯 Technical Difficulty",
          subtitle: "Something unexpected happened!",
          icon: "alert-circle-outline",
          color: "#F44336",
          suggestions: [
            "This error is being investigated",
            "Try restarting the app",
            "Contact support if this continues"
          ]
        };
    }
  };

  const handleRetry = async () => {
    setIsRetrying(true);
    setRetryAttempts(prev => prev + 1);
    
    try {
      await new Promise(resolve => setTimeout(resolve, 1000));
      await onRetry();
    } catch (error) {
      console.error('Retry failed:', error);
    } finally {
      setIsRetrying(false);
    }
  };

  const errorDetails = getErrorDetails();
  const sparkleInterpolation = sparkleRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  const renderButton = (onPress, title, style, icon, disabled = false) => {
    const buttonContent = (
      <Animated.View style={[
        styles.spectacularErrorButton, 
        style, 
        disabled && styles.errorDisabledButton,
        { transform: [{ scale: pulseAnim }] }
      ]}>
        {icon && (
          <MaterialCommunityIcons 
            name={icon} 
            size={responsiveSize(20)} 
            color="white" 
            style={styles.errorButtonIcon} 
          />
        )}
        <Text style={styles.spectacularErrorButtonText}>{title}</Text>
        
        {/* Sparkle effects */}
        <Animated.View style={[
          styles.buttonSparkle,
          { transform: [{ rotate: sparkleInterpolation }] }
        ]}>
          <Text style={styles.sparkleText}>✨</Text>
        </Animated.View>
      </Animated.View>
    );

    if (Platform.OS === 'android') {
      return (
        <View style={styles.buttonWrapper}>
          <TouchableNativeFeedback
            onPress={disabled ? undefined : onPress}
            background={disabled ? null : TouchableNativeFeedback.Ripple('#FFD700', false)}
            disabled={disabled}
          >
            {buttonContent}
          </TouchableNativeFeedback>
        </View>
      );
    } else {
      return (
        <TouchableOpacity onPress={disabled ? undefined : onPress} disabled={disabled}>
          {buttonContent}
        </TouchableOpacity>
      );
    }
  };

  return (
    <Modal
      animationType="none"
      transparent={true}
      visible={visible}
      onRequestClose={onCancel}
    >
      <View style={styles.spectacularErrorOverlay}>
        {/* Stage Curtains */}
        <Animated.View style={[
          styles.stageCurtainLeft,
          { transform: [{ translateX: curtainLeft }] }
        ]} />
        <Animated.View style={[
          styles.stageCurtainRight,
          { transform: [{ translateX: curtainRight }] }
        ]} />

        {/* Spotlight Effect */}
        <View style={styles.spotlightContainer}>
          <LinearGradient
            colors={['rgba(255,255,255,0)', 'rgba(255,215,0,0.3)', 'rgba(255,255,255,0)']}
            style={styles.spotlight}
          />
        </View>

        <Animated.View style={[
          styles.spectacularErrorModal,
          { 
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }]
          }
        ]}>
          {/* Floating sparkles */}
          <Animated.View style={[styles.floatingSparkle1, { transform: [{ rotate: sparkleInterpolation }] }]}>
            <Text style={styles.sparkleText}>✨</Text>
          </Animated.View>
          <Animated.View style={[styles.floatingSparkle2, { transform: [{ rotate: sparkleInterpolation }] }]}>
            <Text style={styles.sparkleText}>⭐</Text>
          </Animated.View>
          <Animated.View style={[styles.floatingSparkle3, { transform: [{ rotate: sparkleInterpolation }] }]}>
            <Text style={styles.sparkleText}>🎪</Text>
          </Animated.View>

          <View style={styles.spectacularErrorHeader}>
            <MaterialCommunityIcons 
              name={errorDetails.icon} 
              size={responsiveSize(60)} 
              color={errorDetails.color}
              style={styles.spectacularErrorIcon}
            />
            <Text style={styles.spectacularErrorTitle}>{errorDetails.title}</Text>
            <Text style={styles.spectacularErrorSubtitle}>{errorDetails.subtitle}</Text>
          </View>

          <View style={styles.spectacularErrorContent}>
            <View style={styles.errorMessageContainer}>
              <Text style={styles.errorMessage}>{errorMessage}</Text>
            </View>

            <View style={styles.suggestionsContainer}>
              <Text style={styles.suggestionsTitle}>💡 Quick Fixes:</Text>
              {errorDetails.suggestions.map((suggestion, index) => (
                <View key={index} style={styles.suggestionItem}>
                  <Text style={styles.suggestionBullet}>•</Text>
                  <Text style={styles.suggestionText}>{suggestion}</Text>
                </View>
              ))}
            </View>

            {retryAttempts > 0 && (
              <View style={styles.retryIndicator}>
                <Text style={styles.retryText}>
                  Attempt {retryAttempts}/3 {retryAttempts >= 3 && "- Try advanced options below"}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.spectacularButtonContainer}>
            {renderButton(
              handleRetry,
              isRetrying ? 'Retrying...' : `Try Again${retryAttempts > 0 ? ` (${retryAttempts + 1})` : ''}`,
              styles.retryButton,
              isRetrying ? 'loading' : 'refresh',
              isRetrying
            )}
            
            {renderButton(
              onCancel,
              'Back to Menu',
              styles.cancelButton,
              'arrow-left'
            )}
          </View>

          {isRetrying && (
            <View style={styles.retryLoadingOverlay}>
              <ActivityIndicator size="large" color="#FFD700" />
              <Text style={styles.retryLoadingText}>Reconnecting...</Text>
            </View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
};

const ConnectionScreen = ({ navigation }) => {
  // All state variables
  const [errorState, setErrorState] = useState(null);
  const [errorType, setErrorType] = useState(null);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [lastAttemptedAction, setLastAttemptedAction] = useState(null);
  
  const firebase = useFirebase();
  
  const [mode, setMode] = useState(null);
  const [gameName, setGameName] = useState(getRandomGameName());
  const [hostPlayerName, setHostPlayerName] = useState('');
  const [joinPlayerName, setJoinPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [isCreatingGame, setIsCreatingGame] = useState(false);
  const [isJoiningGame, setIsJoiningGame] = useState(false);
  
  const [showGameInfoModal, setShowGameInfoModal] = useState(false);
  const [gameCreationInfo, setGameCreationInfo] = useState({ name: '', roomCode: '' });
  const hasShownModal = useRef(false);
  
  // UPDATED: Single modal for join game with both fields
  const [joinGameModalVisible, setJoinGameModalVisible] = useState(false);
  const [hostSetupModalVisible, setHostSetupModalVisible] = useState(false);
  const [serverStatusModalVisible, setServerStatusModalVisible] = useState(false);
  
  const hostPlayerNameInputRef = useRef(null);
  const joinRoomCodeInputRef = useRef(null);
  
  const [isWarmingUp, setIsWarmingUp] = useState(true);
  const [authPreloadComplete, setAuthPreloadComplete] = useState(false);
  const [buttonStates, setButtonStates] = useState({
    host: 'ready',
    join: 'ready'
  });

  // Spectacular Animation References
  const spotlightRotate = useRef(new Animated.Value(0)).current;
  const titlePulse = useRef(new Animated.Value(1)).current;
  const stageLight1 = useRef(new Animated.Value(0)).current;
  const stageLight2 = useRef(new Animated.Value(0)).current;
  const curtainLeft = useRef(new Animated.Value(-SCREEN_WIDTH/2)).current;
  const curtainRight = useRef(new Animated.Value(SCREEN_WIDTH/2)).current;
  const sparkleFloat1 = useRef(new Animated.Value(0)).current;
  const sparkleFloat2 = useRef(new Animated.Value(0)).current;
  const sparkleFloat3 = useRef(new Animated.Value(0)).current;
  const containerFloat = useRef(new Animated.Value(0)).current;

  // Initialize spectacular animations
  useEffect(() => {
    // Entrance sequence
    Animated.sequence([
      // Curtains open dramatically
      Animated.parallel([
        Animated.timing(curtainLeft, {
          toValue: -SCREEN_WIDTH,
          duration: 1200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(curtainRight, {
          toValue: SCREEN_WIDTH,
          duration: 1200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      // Title appears with pulse
      Animated.spring(titlePulse, {
        toValue: 1.1,
        tension: 30,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();

    // Continuous animations
    Animated.loop(
      Animated.timing(spotlightRotate, {
        toValue: 1,
        duration: 15000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(stageLight1, {
          toValue: 0.8,
          duration: 3000,
          useNativeDriver: true,
        }),
        Animated.timing(stageLight1, {
          toValue: 0.2,
          duration: 3000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(stageLight2, {
          toValue: 0.6,
          duration: 4000,
          useNativeDriver: true,
        }),
        Animated.timing(stageLight2, {
          toValue: 0.1,
          duration: 4000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Floating sparkles
    Animated.loop(
      Animated.sequence([
        Animated.timing(sparkleFloat1, {
          toValue: -10,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(sparkleFloat1, {
          toValue: 10,
          duration: 2000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(sparkleFloat2, {
          toValue: 15,
          duration: 3000,
          useNativeDriver: true,
        }),
        Animated.timing(sparkleFloat2, {
          toValue: -15,
          duration: 3000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(sparkleFloat3, {
          toValue: -8,
          duration: 2500,
          useNativeDriver: true,
        }),
        Animated.timing(sparkleFloat3, {
          toValue: 8,
          duration: 2500,
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(containerFloat, {
          toValue: -5,
          duration: 4000,
          useNativeDriver: true,
        }),
        Animated.timing(containerFloat, {
          toValue: 5,
          duration: 4000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  // UX Enhancement effects
  useEffect(() => {
    const warmupFirebase = async () => {
      console.log('[UX] Starting Firebase warmup on screen load...');
      
      try {
        if (firebase && firebase.user && !firebase.isLoading) {
          console.log('[UX] Firebase already ready!');
          setIsWarmingUp(false);
          setAuthPreloadComplete(true);
          return;
        }
        
        if (firebase && !firebase.user && firebase.signInAnonymouslyIfNeeded) {
          console.log('[UX] Starting background authentication...');
          firebase.signInAnonymouslyIfNeeded().catch(error => {
            console.log('[UX] Background auth failed, will handle on user action:', error.message);
          });
        }
        
        const checkReadiness = () => {
          if (firebase && firebase.user && !firebase.isLoading && !firebase.error) {
            console.log('[UX] ✅ Firebase warmup complete - user authenticated');
            setIsWarmingUp(false);
            setAuthPreloadComplete(true);
            return true;
          }
          return false;
        };
        
        if (checkReadiness()) return;
        
        let attempts = 0;
        const maxAttempts = 10;
        
        const interval = setInterval(() => {
          attempts++;
          
          if (checkReadiness() || attempts >= maxAttempts) {
            clearInterval(interval);
            if (attempts >= maxAttempts) {
              console.log('[UX] Warmup timeout - will handle on user action');
              setIsWarmingUp(false);
            }
          }
        }, 200);
        
      } catch (error) {
        console.log('[UX] Warmup failed, will handle on user action:', error.message);
        setIsWarmingUp(false);
      }
    };

    setTimeout(warmupFirebase, 200);
  }, [firebase]);

  useEffect(() => {
    if (firebase && firebase.user && !firebase.isLoading && !firebase.error) {
      if (isWarmingUp) {
        console.log('[UX] Firebase became ready during warmup');
        setIsWarmingUp(false);
        setAuthPreloadComplete(true);
      }
    }
  }, [firebase?.user, firebase?.isLoading, firebase?.error]);

  // Enhanced error handling function
  const handleError = (error, type = 'unknown', attemptedAction = null) => {
    console.error(`Error (${type}):`, error);
    
    if (attemptedAction) {
      setLastAttemptedAction(attemptedAction);
    }
    
    let detectedType = type;
    const errorMessage = error?.message || error?.toString() || 'Unknown error occurred';
    
    if (errorMessage.includes('auth') || errorMessage.includes('Authentication')) {
      detectedType = 'authentication';
    } else if (errorMessage.includes('network') || errorMessage.includes('Network')) {
      detectedType = 'network';
    } else if (errorMessage.includes('server') || errorMessage.includes('Server')) {
      detectedType = 'server';
    } else if (errorMessage.includes('room') || errorMessage.includes('Room')) {
      detectedType = 'room_creation';
    }
    
    setErrorType(detectedType);
    setErrorState(errorMessage);
    setShowErrorModal(true);
    
    setIsCreatingGame(false);
    setIsJoiningGame(false);
    
    if (Haptics?.notificationAsync) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  const ensureFirebaseReady = async (action) => {
    if (firebase && firebase.user && !firebase.isLoading && !firebase.error) {
      console.log('[UX] Firebase already ready');
      return true;
    }
    
    console.log(`[UX] Ensuring Firebase ready for ${action}...`);
    
    try {
      if (firebase && firebase.signInAnonymouslyIfNeeded) {
        await firebase.signInAnonymouslyIfNeeded();
        console.log('[UX] Firebase prepared successfully');
        return true;
      }
      return false;
    } catch (error) {
      console.log('[UX] Background prep failed:', error.message);
      return false;
    }
  };

  const handleHostGamePress = async () => {
    console.log('[UX] Host button pressed');
    
    if (Haptics?.impactAsync) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    setButtonStates(prev => ({ ...prev, host: 'pressed' }));
    
    setGameName(getRandomGameName());
    setHostPlayerName('');
    
    setTimeout(() => {
      setHostSetupModalVisible(true);
      setButtonStates(prev => ({ ...prev, host: 'ready' }));
    }, 150);
    
    ensureFirebaseReady('host');
  };

  // UPDATED: Join game shows single modal with both fields
  const handleJoinGamePress = async () => {
    console.log('[UX] Join button pressed');
    
    if (Haptics?.impactAsync) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    setButtonStates(prev => ({ ...prev, join: 'pressed' }));
    
    // Reset join game fields
    setJoinPlayerName('');
    setRoomCode('');
    
    setTimeout(() => {
      setJoinGameModalVisible(true);
      setButtonStates(prev => ({ ...prev, join: 'ready' }));
    }, 150);
    
    ensureFirebaseReady('join');
  };

  const handleCreateRoomSubmit = async () => {
    if (gameName.trim() === '' || hostPlayerName.trim() === '') {
      Alert.alert('Invalid Input', 'Please fill in all fields.');
      return;
    }

    setHostSetupModalVisible(false);
    setMode('host');

    try {
      const isReady = await ensureFirebaseReady('host');
      if (!isReady) {
        throw new Error('Unable to connect to game servers');
      }
      
      const gameSettings = { timeLimit: 20, rounds: 5 };
      const realRoomCode = await firebase.createRoom(hostPlayerName.trim(), gameSettings);
      
      setGameCreationInfo({
        name: gameName,
        roomCode: realRoomCode
      });
      setShowGameInfoModal(true);
      hasShownModal.current = true; // Mark as shown
      
      if (Haptics?.notificationAsync) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      
      if (Platform.OS === 'android') {
        ToastAndroid.show('Game created successfully!', ToastAndroid.SHORT);
      }
      
    } catch (error) {
      setMode(null);
      handleError(error, 'room_creation', 'createRoom');
    }
  };

  // UPDATED: New function for single join modal submission
  const handleJoinGameSubmit = async () => {
    if (joinPlayerName.trim() === '') {
      Alert.alert('Invalid Name', 'Please enter your name.');
      return;
    }

    const cleanedRoomCode = roomCode.trim().toUpperCase();
    if (cleanedRoomCode === '' || cleanedRoomCode.length !== 4) {
      Alert.alert('Invalid Code', 'Please enter a valid 4-character room code.');
      return;
    }

    setJoinGameModalVisible(false);
    setIsJoiningGame(true);
    
    if (Platform.OS === 'android') {
      Keyboard.dismiss();
      ToastAndroid.show(`Joining ${cleanedRoomCode}...`, ToastAndroid.SHORT);
    }

    try {
      const isReady = await ensureFirebaseReady('join');
      if (!isReady) {
        throw new Error('Unable to connect to game servers');
      }
      
      await firebase.joinRoom(cleanedRoomCode, joinPlayerName.trim());
      
      setIsJoiningGame(false);
      
      if (Haptics?.notificationAsync) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      if (Platform.OS === 'android') {
        ToastAndroid.show('Joined successfully!', ToastAndroid.SHORT);
      }
      
      navigation.navigate('LobbyScreen', { isHost: false });
      
    } catch (error) {
      setIsJoiningGame(false);
      handleError(error, 'network', 'joinRoom');
    }
  };

  const handleRetry = async () => {
    try {
      setShowErrorModal(false);
      setErrorState(null);
      
      await new Promise(resolve => setTimeout(resolve, 300));
      
      console.log("Retrying with lastAttemptedAction:", lastAttemptedAction);
      
      if (firebase?.signInAnonymouslyIfNeeded) {
        try {
          await firebase.signInAnonymouslyIfNeeded();
          console.log("Firebase re-authentication successful");
        } catch (authError) {
          console.error("Firebase re-authentication failed:", authError);
          handleError("Failed to reconnect to game servers", 'authentication');
          return;
        }
      }
      
      if (lastAttemptedAction === 'host') {
        setTimeout(() => handleHostGamePress(), 100);
      } else if (lastAttemptedAction === 'join') {
        setTimeout(() => handleJoinGamePress(), 100);
      } else if (lastAttemptedAction === 'createRoom') {
        setTimeout(() => handleCreateRoomSubmit(), 100);
      } else if (lastAttemptedAction === 'joinRoom') {
        setJoinGameModalVisible(true);
      }
    } catch (error) {
      handleError(error, errorType, lastAttemptedAction);
    }
  };

  const handleErrorCancel = () => {
    setShowErrorModal(false);
    setErrorState(null);
    setLastAttemptedAction(null);
    setMode(null);
  };

  // NEW: Gear icon press handler for server status modal
  const handleGearPress = () => {
    console.log('[UX] Server status gear pressed');
    
    if (Haptics?.impactAsync) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    
    setServerStatusModalVisible(true);
    
    if (Platform.OS === 'android') {
      ToastAndroid.show('Server status opened', ToastAndroid.SHORT);
    }
  };

  // Android back button handling
  useFocusEffect(
    React.useCallback(() => {
      if (Platform.OS === 'android') {
        const onBackPress = () => {
          if (showErrorModal) {
            setShowErrorModal(false);
            return true;
          }
          
          if (joinGameModalVisible) {
            setJoinGameModalVisible(false);
            return true;
          }
          
          if (hostSetupModalVisible) {
            setHostSetupModalVisible(false);
            return true;
          }
          
          if (serverStatusModalVisible) {
            setServerStatusModalVisible(false);
            return true;
          }
          
          if (showGameInfoModal) {
            setShowGameInfoModal(false);
            return true;
          }
          
          return false;
        };
        
        const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
        return () => subscription.remove();
      }
    }, [joinGameModalVisible, hostSetupModalVisible, 
        serverStatusModalVisible, showGameInfoModal, showErrorModal])
  );

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      console.log("ConnectionScreen focused");
      
      if (firebase && firebase.currentRoom) {
        console.log("Found existing room, leaving it:", firebase.currentRoom);
        setShowGameInfoModal(false);
        firebase.leaveRoom().catch(error => {
          console.error("Error leaving room:", error);
        });
      }
      
      // Reset the modal shown flag when screen gains focus
      hasShownModal.current = false;
    });

    return unsubscribe;
  }, [navigation, firebase]);

  useEffect(() => {
    return () => {
      console.log("ConnectionScreen unmounting");
      setMode(null);
      setRoomCode('');
      hasShownModal.current = false; // Reset modal flag on unmount
    };
  }, []);

  useEffect(() => {
    if (firebase && firebase.currentRoom && !showGameInfoModal && !hasShownModal.current && mode === 'host') {
      console.log("Room code available:", firebase.currentRoom);
      // Update the room code if it's different (but don't show modal again)
      setGameCreationInfo(prev => ({
        ...prev,
        roomCode: firebase.currentRoom
      }));
      hasShownModal.current = true;
      
      if (Platform.OS === 'android') {
        ToastAndroid.show(`Room Code: ${firebase.currentRoom}`, ToastAndroid.LONG);
      }
    }
  }, [firebase?.currentRoom, gameName, showGameInfoModal, mode]);

  useEffect(() => {
    if (firebase?.error) {
      console.log("Firebase error detected:", firebase.error);
      handleError(firebase.error, 'authentication');
    }
  }, [firebase?.error]);

  const handleHostSetupSubmit = async () => {
    if (gameName.trim() === '') {
      Alert.alert('Invalid Name', 'Please enter a name for your game.');
      return;
    }
    
    if (hostPlayerName.trim() === '') {
      Alert.alert('Invalid Name', 'Please enter your name as the host.');
      return;
    }
    
    if (Platform.OS === 'android') {
      Keyboard.dismiss();
    }
    
    handleCreateRoomSubmit();
  };

  const handleTVConnection = () => {
    Alert.alert(
      'Coming Soon',
      'Connection to TV devices will be available in a future update.',
      [{ text: 'OK' }]
    );
  };

  // Animation interpolations
  const spotlightInterpolation = spotlightRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  const getButtonStyle = (buttonType) => {
    const state = buttonStates[buttonType];
    const baseStyle = styles.spectacularButton;
    
    switch (state) {
      case 'pressed':
        return [baseStyle, { transform: [{ scale: 0.95 }], opacity: 0.8 }];
      case 'working':
        return [baseStyle, { opacity: 0.7 }];
      default:
        return baseStyle;
    }
  };

  const getButtonIcon = (iconName, buttonType) => {
    if (isWarmingUp && !authPreloadComplete) {
      return <ActivityIndicator size={responsiveSize(24)} color="#FFD700" style={styles.buttonIcon} />;
    }
    return <MaterialCommunityIcons name={iconName} size={responsiveSize(30)} color="#FFD700" style={styles.buttonIcon} />;
  };

  const getButtonSubtext = (defaultText, buttonType) => {
    if (isWarmingUp && !authPreloadComplete) {
      return 'Preparing servers...';
    }
    if (!firebase || firebase.error) {
      return 'Tap to connect and continue';
    }
    return defaultText;
  };

  const renderConnectionStatus = () => {
    if (isWarmingUp && !authPreloadComplete) {
      return (
        <Animated.View style={[
          styles.warmupIndicator,
          { transform: [{ translateY: containerFloat }] }
        ]}>
          <ActivityIndicator size="small" color="#FFD700" />
          <Text style={styles.warmupText}>Preparing game servers...</Text>
        </Animated.View>
      );
    }
    
    if (!firebase || firebase.error) {
      return (
        <Animated.View style={[
          styles.connectionIssue,
          { transform: [{ translateY: containerFloat }] }
        ]}>
          <MaterialCommunityIcons name="wifi-strength-1" size={responsiveSize(16)} color="#FFA500" />
          <Text style={styles.connectionIssueText}>Connection issue - buttons will auto-retry</Text>
        </Animated.View>
      );
    }
    
    return null;
  };

  const renderOptionsMode = () => {
    return (
      <Animated.View style={[
        styles.spectacularPlayerSection,
        { transform: [{ translateY: containerFloat }] }
      ]}>
        {renderConnectionStatus()}
        
        {/* Spectacular Host Button */}
        <View style={styles.buttonContainer}>
          {Platform.OS === 'android' ? (
            <View style={styles.buttonWrapper}>
              <TouchableNativeFeedback
                onPress={handleHostGamePress}
                background={TouchableNativeFeedback.Ripple('#FFD700', false)}
              >
                <Animated.View style={getButtonStyle('host')}>
                  {getButtonIcon('access-point', 'host')}
                  <Text style={styles.spectacularButtonText}>🎪 Host a Game</Text>
                  <Text style={styles.spectacularButtonSubtext}>
                    {getButtonSubtext('Create a spectacular game room and invite friends!', 'host')}
                  </Text>
                  
                  {/* Button sparkles */}
                  <Animated.View style={[styles.buttonSparkle1, { transform: [{ translateY: sparkleFloat1 }] }]}>
                    <Text style={styles.sparkleText}>✨</Text>
                  </Animated.View>
                  <Animated.View style={[styles.buttonSparkle2, { transform: [{ translateY: sparkleFloat2 }] }]}>
                    <Text style={styles.sparkleText}>⭐</Text>
                  </Animated.View>
                </Animated.View>
              </TouchableNativeFeedback>
            </View>
          ) : (
            <TouchableOpacity onPress={handleHostGamePress}>
              <Animated.View style={getButtonStyle('host')}>
                {getButtonIcon('access-point', 'host')}
                <Text style={styles.spectacularButtonText}>🎪 Host a Game</Text>
                <Text style={styles.spectacularButtonSubtext}>
                  {getButtonSubtext('Create a spectacular game room and invite friends!', 'host')}
                </Text>
                
                <Animated.View style={[styles.buttonSparkle1, { transform: [{ translateY: sparkleFloat1 }] }]}>
                  <Text style={styles.sparkleText}>✨</Text>
                </Animated.View>
                <Animated.View style={[styles.buttonSparkle2, { transform: [{ translateY: sparkleFloat2 }] }]}>
                  <Text style={styles.sparkleText}>⭐</Text>
                </Animated.View>
              </Animated.View>
            </TouchableOpacity>
          )}
        </View>
        
        {/* Spectacular Join Button */}
        <View style={styles.buttonContainer}>
          {Platform.OS === 'android' ? (
            <View style={styles.buttonWrapper}>
              <TouchableNativeFeedback
                onPress={handleJoinGamePress}
                background={TouchableNativeFeedback.Ripple('#FFD700', false)}
              >
                <Animated.View style={getButtonStyle('join')}>
                  {getButtonIcon('account-multiple-plus', 'join')}
                  <Text style={styles.spectacularButtonText}>🎯 Join a Game</Text>
                  <Text style={styles.spectacularButtonSubtext}>
                    {getButtonSubtext('Enter an existing game with your room code!', 'join')}
                  </Text>
                  
                  <Animated.View style={[styles.buttonSparkle3, { transform: [{ translateY: sparkleFloat3 }] }]}>
                    <Text style={styles.sparkleText}>🎪</Text>
                  </Animated.View>
                  <Animated.View style={[styles.buttonSparkle4, { transform: [{ translateY: sparkleFloat1 }] }]}>
                    <Text style={styles.sparkleText}>✨</Text>
                  </Animated.View>
                </Animated.View>
              </TouchableNativeFeedback>
            </View>
          ) : (
            <TouchableOpacity onPress={handleJoinGamePress}>
              <Animated.View style={getButtonStyle('join')}>
                {getButtonIcon('account-multiple-plus', 'join')}
                <Text style={styles.spectacularButtonText}>🎯 Join a Game</Text>
                <Text style={styles.spectacularButtonSubtext}>
                  {getButtonSubtext('Enter an existing game with your room code!', 'join')}
                </Text>
                
                <Animated.View style={[styles.buttonSparkle3, { transform: [{ translateY: sparkleFloat3 }] }]}>
                  <Text style={styles.sparkleText}>🎪</Text>
                </Animated.View>
                <Animated.View style={[styles.buttonSparkle4, { transform: [{ translateY: sparkleFloat1 }] }]}>
                  <Text style={styles.sparkleText}>✨</Text>
                </Animated.View>
              </Animated.View>
            </TouchableOpacity>
          )}
        </View>

        {/* Spectacular TV Button */}
        <View style={styles.buttonContainer}>
          {Platform.OS === 'android' ? (
            <View style={styles.buttonWrapper}>
              <TouchableNativeFeedback
                onPress={handleTVConnection}
                background={TouchableNativeFeedback.Ripple('#FFD700', false)}
              >
                <Animated.View style={styles.spectacularButton}>
                  <Ionicons name="tv" size={responsiveSize(30)} color="#FFD700" style={styles.buttonIcon} />
                  <Text style={styles.spectacularButtonText}>📺 Connect to TV Game</Text>
                  <Text style={styles.spectacularButtonSubtext}>
                    Join a game on Apple TV or Roku (Coming Soon)
                  </Text>
                  
                  <Animated.View style={[styles.buttonSparkle5, { transform: [{ translateY: sparkleFloat2 }] }]}>
                    <Text style={styles.sparkleText}>🌟</Text>
                  </Animated.View>
                </Animated.View>
              </TouchableNativeFeedback>
            </View>
          ) : (
            <TouchableOpacity onPress={handleTVConnection}>
              <Animated.View style={styles.spectacularButton}>
                <Ionicons name="tv" size={responsiveSize(30)} color="#FFD700" style={styles.buttonIcon} />
                <Text style={styles.spectacularButtonText}>📺 Connect to TV Game</Text>
                <Text style={styles.spectacularButtonSubtext}>
                  Join a game on Apple TV or Roku (Coming Soon)
                </Text>
                
                <Animated.View style={[styles.buttonSparkle5, { transform: [{ translateY: sparkleFloat2 }] }]}>
                  <Text style={styles.sparkleText}>🌟</Text>
                </Animated.View>
              </Animated.View>
            </TouchableOpacity>
          )}
        </View>
      </Animated.View>
    );
  };

  // Modal Rendering Functions

  const renderGameInfoModal = () => (
    <Modal
      animationType="fade"
      transparent={true}
      visible={showGameInfoModal}
      onRequestClose={() => setShowGameInfoModal(false)}
    >
      <TouchableWithoutFeedback onPress={Platform.OS === 'android' ? Keyboard.dismiss : undefined}>
        <View style={styles.spectacularModalOverlay}>
          <Animated.View style={[
            styles.spectacularGameInfoModal,
            { transform: [{ scale: titlePulse }] }
          ]}>
            {/* Floating effects around modal */}
            <Animated.View style={[styles.modalSparkle1, { transform: [{ rotate: spotlightInterpolation }] }]}>
              <Text style={styles.sparkleText}>🎪</Text>
            </Animated.View>
            <Animated.View style={[styles.modalSparkle2, { transform: [{ translateY: sparkleFloat1 }] }]}>
              <Text style={styles.sparkleText}>⭐</Text>
            </Animated.View>
            <Animated.View style={[styles.modalSparkle3, { transform: [{ translateY: sparkleFloat2 }] }]}>
              <Text style={styles.sparkleText}>✨</Text>
            </Animated.View>

            <Text style={styles.spectacularModalTitle}>🎉 Game Created! 🎉</Text>
            
            <View style={styles.spectacularModalContent}>
              <View style={styles.gameInfoItem}>
                <Text style={styles.gameInfoLabel}>🎪 Game Name:</Text>
                <Text style={styles.gameInfoValue}>{gameCreationInfo.name}</Text>
              </View>
              
              <View style={styles.gameInfoItem}>
                <Text style={styles.gameInfoLabel}>🎯 Room Code:</Text>
                <Text style={styles.spectacularRoomCode}>{gameCreationInfo.roomCode}</Text>
              </View>
              
              <Text style={styles.gameInfoInstructions}>
                ✨ Share this magical code with players who want to join your spectacular game! ✨
              </Text>
            </View>
            
            {Platform.OS === 'android' ? (
              <View style={styles.buttonWrapper}>
                <TouchableNativeFeedback
                  onPress={() => {
                    setShowGameInfoModal(false);
                    setTimeout(() => {
                      navigation.navigate('LobbyScreen', { 
                        isHost: true,
                        roomCode: firebase.currentRoom 
                      });
                    }, 150);
                  }}
                  background={TouchableNativeFeedback.Ripple('#FFD700', false)}
                >
                  <View style={styles.spectacularModalButton}>
                    <Text style={styles.spectacularModalButtonText}>🚀 Continue to Lobby</Text>
                  </View>
                </TouchableNativeFeedback>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.spectacularModalButton}
                onPress={() => {
                  setShowGameInfoModal(false);
                  setTimeout(() => {
                    navigation.navigate('LobbyScreen', { 
                      isHost: true,
                      roomCode: firebase.currentRoom 
                    });
                  }, 100);
                }}
              >
                <Text style={styles.spectacularModalButtonText}>🚀 Continue to Lobby</Text>
              </TouchableOpacity>
            )}
          </Animated.View>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );

  // FIXED: Updated renderHostSetupModal function with proper Android button rendering
const renderHostSetupModal = () => {
  const buttonLayout = getModalButtonLayout();
  
  return (
    <Modal
      animationType="fade"
      transparent={true}
      visible={hostSetupModalVisible}
      onRequestClose={() => setHostSetupModalVisible(false)}
    >
      <TouchableWithoutFeedback onPress={Platform.OS === 'android' ? Keyboard.dismiss : undefined}>
        <View style={styles.spectacularModalOverlay}>
          <Animated.View style={[
            styles.spectacularGameInfoModal,
            { transform: [{ scale: titlePulse }] }
          ]}>
            {/* Floating effects around modal */}
            <Animated.View style={[styles.modalSparkle1, { transform: [{ rotate: spotlightInterpolation }] }]}>
              <Text style={styles.sparkleText}>🎪</Text>
            </Animated.View>
            <Animated.View style={[styles.modalSparkle2, { transform: [{ translateY: sparkleFloat1 }] }]}>
              <Text style={styles.sparkleText}>⭐</Text>
            </Animated.View>
            <Animated.View style={[styles.modalSparkle3, { transform: [{ translateY: sparkleFloat2 }] }]}>
              <Text style={styles.sparkleText}>✨</Text>
            </Animated.View>

            <Text style={styles.spectacularModalTitle}>🎭 Host Game Setup 🎭</Text>
            
            <View style={styles.spectacularModalContent}>
              <Text style={styles.gameInfoLabel}>🎪 Game Name:</Text>
              <TextInput
                style={styles.spectacularInput}
                value={gameName}
                onChangeText={setGameName}
                placeholder="Game Name"
                placeholderTextColor="rgba(255, 215, 0, 0.5)"
                maxLength={20}
                returnKeyType={Platform.OS === 'android' ? "next" : "default"}
                blurOnSubmit={false}
                onSubmitEditing={() => {
                  if (Platform.OS === 'android') {
                    hostPlayerNameInputRef.current && hostPlayerNameInputRef.current.focus();
                  }
                }}
              />
              
              <Text style={styles.gameInfoLabel}>👑 Your Name:</Text>
              <TextInput
                ref={hostPlayerNameInputRef}
                style={styles.spectacularInput}
                value={hostPlayerName}
                onChangeText={setHostPlayerName}
                placeholder="Name"
                placeholderTextColor="rgba(255, 215, 0, 0.5)"
                maxLength={20}
                returnKeyType="done"
                onSubmitEditing={Platform.OS === 'android' ? handleHostSetupSubmit : undefined}
              />
            </View>
            
            {/* FIXED: Simplified button layout for Android */}
            <View style={styles.modalButtonContainer}>
              {Platform.OS === 'android' ? (
                <>
                  {/* Cancel Button */}
                  <TouchableOpacity
                    style={[styles.androidModalButton, styles.androidCancelButton]}
                    onPress={() => setHostSetupModalVisible(false)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.androidModalButtonText}>❌ Cancel</Text>
                  </TouchableOpacity>
                  
                  {/* Create Button */}
                  <TouchableOpacity
                    style={[styles.androidModalButton, styles.androidSubmitButton]}
                    onPress={handleHostSetupSubmit}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.androidModalButtonText}>🚀 Create Game</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <TouchableOpacity
                    style={[
                      styles.spectacularModalButton, 
                      styles.spectacularCancelButton,
                      { 
                        flex: buttonLayout.direction === 'row' ? buttonLayout.buttonFlex : undefined,
                        marginBottom: buttonLayout.buttonMargin,
                        width: buttonLayout.direction === 'column' ? '100%' : undefined
                      }
                    ]}
                    onPress={() => setHostSetupModalVisible(false)}
                  >
                    <Text style={[styles.spectacularModalButtonText, { fontSize: buttonLayout.fontSize }]}>
                      {getButtonText('❌ Cancel', '❌ Cancel')}
                    </Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    style={[
                      styles.spectacularModalButton, 
                      styles.spectacularSubmitButton,
                      { 
                        flex: buttonLayout.direction === 'row' ? buttonLayout.buttonFlex : undefined,
                        marginBottom: buttonLayout.buttonMargin,
                        width: buttonLayout.direction === 'column' ? '100%' : undefined
                      }
                    ]}
                    onPress={handleHostSetupSubmit}
                  >
                    <Text style={[styles.spectacularModalButtonText, { fontSize: buttonLayout.fontSize }]}>
                      {getButtonText('🚀 Create Game', '🚀 Create')}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </Animated.View>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

  // FIXED: Updated renderJoinGameModal function with proper Android button rendering
  const renderJoinGameModal = () => {
    const buttonLayout = getModalButtonLayout();
    
    return (
      <Modal
        animationType="fade"
        transparent={true}
        visible={joinGameModalVisible}
        onRequestClose={() => setJoinGameModalVisible(false)}
      >
        <TouchableWithoutFeedback onPress={Platform.OS === 'android' ? Keyboard.dismiss : undefined}>
          <View style={styles.spectacularModalOverlay}>
            <Animated.View style={[
              styles.spectacularGameInfoModal,
              { transform: [{ scale: titlePulse }] }
            ]}>
              {/* Floating effects */}
              <Animated.View style={[styles.modalSparkle1, { transform: [{ rotate: spotlightInterpolation }] }]}>
                <Text style={styles.sparkleText}>🎯</Text>
              </Animated.View>
              <Animated.View style={[styles.modalSparkle2, { transform: [{ translateY: sparkleFloat1 }] }]}>
                <Text style={styles.sparkleText}>⭐</Text>
              </Animated.View>
              <Animated.View style={[styles.modalSparkle3, { transform: [{ translateY: sparkleFloat3 }] }]}>
                <Text style={styles.sparkleText}>🎪</Text>
              </Animated.View>

              <Text style={styles.spectacularModalTitle}>🎯 Join a Game 🎯</Text>
              <Text style={styles.spectacularModalSubtitle}>
                ✨ Enter your name and room code to join! ✨
              </Text>
              
              <View style={styles.spectacularModalContent}>
                <Text style={styles.gameInfoLabel}>👤 Your Name:</Text>
                <TextInput
                  style={styles.spectacularInput}
                  value={joinPlayerName}
                  onChangeText={setJoinPlayerName}
                  placeholder="Name"
                  placeholderTextColor="rgba(255, 215, 0, 0.5)"
                  maxLength={20}
                  returnKeyType={Platform.OS === 'android' ? "next" : "default"}
                  blurOnSubmit={false}
                  onSubmitEditing={() => {
                    if (Platform.OS === 'android') {
                      joinRoomCodeInputRef.current && joinRoomCodeInputRef.current.focus();
                    }
                  }}
                />
                
                <Text style={styles.gameInfoLabel}>🔑 Room Code:</Text>
                
                <TextInput
                  ref={joinRoomCodeInputRef}
                  style={styles.spectacularRoomCodeInput}
                  value={roomCode}
                  onChangeText={text => {
                    if (/^[A-Za-z0-9]*$/.test(text) && text.length <= 4) {
                      setRoomCode(text.toUpperCase());
                    }
                  }}
                  placeholder="ABCD"
                  placeholderTextColor="rgba(255, 215, 0, 0.5)"
                  autoCapitalize="characters"
                  maxLength={4}
                  returnKeyType="done"
                  textAlign="center"
                  onSubmitEditing={Platform.OS === 'android' ? handleJoinGameSubmit : undefined}
                />
              </View>
              
              {/* FIXED: Simplified button layout for Android */}
              <View style={styles.modalButtonContainer}>
                {Platform.OS === 'android' ? (
                  <>
                    {/* Cancel Button */}
                    <TouchableOpacity
                      style={[styles.androidModalButton, styles.androidCancelButton]}
                      onPress={() => setJoinGameModalVisible(false)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.androidModalButtonText}>❌ Cancel</Text>
                    </TouchableOpacity>
                    
                    {/* Join Button */}
                    <TouchableOpacity
                      style={[
                        styles.androidModalButton, 
                        styles.androidSubmitButton,
                        (joinPlayerName.trim() === '' || roomCode.length !== 4) && styles.androidDisabledButton
                      ]}
                      onPress={handleJoinGameSubmit}
                      disabled={joinPlayerName.trim() === '' || roomCode.length !== 4}
                      activeOpacity={0.7}
                    >
                      <Text style={[
                        styles.androidModalButtonText,
                        (joinPlayerName.trim() === '' || roomCode.length !== 4) && styles.androidDisabledButtonText
                      ]}>
                        🎪 Join Game
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <TouchableOpacity
                      style={[
                        styles.spectacularModalButton, 
                        styles.spectacularCancelButton,
                        { 
                          flex: buttonLayout.direction === 'row' ? buttonLayout.buttonFlex : undefined,
                          marginBottom: buttonLayout.buttonMargin,
                          width: buttonLayout.direction === 'column' ? '100%' : undefined
                        }
                      ]}
                      onPress={() => setJoinGameModalVisible(false)}
                    >
                      <Text style={[styles.spectacularModalButtonText, { fontSize: buttonLayout.fontSize }]}>
                        {getButtonText('❌ Cancel', '❌ Cancel')}
                      </Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                      style={[
                        styles.spectacularModalButton, 
                        styles.spectacularSubmitButton,
                        { 
                          flex: buttonLayout.direction === 'row' ? buttonLayout.buttonFlex : undefined,
                          marginBottom: buttonLayout.buttonMargin,
                          width: buttonLayout.direction === 'column' ? '100%' : undefined
                        },
                        (joinPlayerName.trim() === '' || roomCode.length !== 4) && styles.spectacularDisabledButton
                      ]}
                      onPress={handleJoinGameSubmit}
                      disabled={joinPlayerName.trim() === '' || roomCode.length !== 4}
                    >
                      <Text style={[styles.spectacularModalButtonText, { fontSize: buttonLayout.fontSize }]}>
                        {getButtonText('🎪 Join Game', '🎪 Join')}
                      </Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </Animated.View>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    );
  };

  // NEW: Server Status Modal (previously dev mode modal)
  const renderServerStatusModal = () => (
    <Modal
      animationType="fade"
      transparent={true}
      visible={serverStatusModalVisible}
      onRequestClose={() => setServerStatusModalVisible(false)}
    >
      <TouchableWithoutFeedback onPress={Platform.OS === 'android' ? Keyboard.dismiss : undefined}>
        <View style={styles.spectacularModalOverlay}>
          <Animated.View style={[
            styles.spectacularGameInfoModal,
            { transform: [{ scale: titlePulse }] }
          ]}>
            {/* Server status sparkles */}
            <Animated.View style={[styles.modalSparkle1, { transform: [{ rotate: spotlightInterpolation }] }]}>
              <Text style={styles.sparkleText}>🌐</Text>
            </Animated.View>
            <Animated.View style={[styles.modalSparkle2, { transform: [{ translateY: sparkleFloat1 }] }]}>
              <Text style={styles.sparkleText}>⚡</Text>
            </Animated.View>
            <Animated.View style={[styles.modalSparkle3, { transform: [{ translateY: sparkleFloat2 }] }]}>
              <Text style={styles.sparkleText}>🔗</Text>
            </Animated.View>

            <Text style={styles.spectacularModalTitle}>🌐 Multiplayer Server Status 🌐</Text>
            <Text style={styles.spectacularModalSubtitle}>
              📡 Connection status to Google's servers 📡
            </Text>
            
            <View style={styles.spectacularModalContent}>
              <View style={styles.serverStatusContainer}>
                <Text style={styles.serverStatusLabel}>🔗 Connection Status</Text>
                <View style={styles.serverStatusIndicator}>
                  <MaterialCommunityIcons 
                    name={firebase?.isConnected ? "check-circle" : "close-circle"} 
                    size={responsiveSize(24)} 
                    color={firebase?.isConnected ? '#4CAF50' : '#F44336'}
                    style={styles.serverStatusIcon}
                  />
                  <Text style={[
                    styles.serverStatusText, 
                    { 
                      color: firebase?.isConnected ? '#4CAF50' : '#F44336',
                      fontWeight: 'bold'
                    }
                  ]}>
                    {firebase?.isConnected ? 'Connected' : 'Disconnected'}
                  </Text>
                </View>
              </View>
              
              <Text style={styles.serverDescription}>
                🎮 Powered by Google Firebase Realtime Database
                {'\n\n'}🚀 Global multiplayer infrastructure ensures low-latency connections worldwide
                {firebase?.error ? `\n\n❌ Error: ${firebase.error}` : ''}
              </Text>
            </View>
            
            {Platform.OS === 'android' ? (
              <View style={styles.buttonWrapper}>
                <TouchableNativeFeedback
                  onPress={() => setServerStatusModalVisible(false)}
                  background={TouchableNativeFeedback.Ripple('#FFD700', false)}
                >
                  <View style={[styles.spectacularModalButton, { width: '80%', marginTop: responsiveSpacing(10) }]}>
                    <Text style={styles.spectacularModalButtonText}>✨ Close</Text>
                  </View>
                </TouchableNativeFeedback>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.spectacularModalButton, { width: '80%', marginTop: responsiveSpacing(10) }]}
                onPress={() => setServerStatusModalVisible(false)}
              >
                <Text style={styles.spectacularModalButtonText}>✨ Close</Text>
              </TouchableOpacity>
            )}
          </Animated.View>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );

  return (
    <ImageBackground 
      source={require('../../assets/gameshow.jpg')} 
      style={styles.container}
      fadeDuration={0}
    >
      <LinearGradient
        colors={['rgba(0,0,40,0.8)', 'rgba(26,35,126,0.8)']}
        style={styles.gradientOverlay}
      >
        {/* Rotating Spotlight Effect */}
        <Animated.View style={[
          styles.spotlightEffect,
          { transform: [{ rotate: spotlightInterpolation }] }
        ]}>
          <LinearGradient
            colors={['rgba(255,255,255,0.0)', 'rgba(255,215,0,0.15)', 'rgba(255,255,255,0.0)']}
            start={{x: 0, y: 0}}
            end={{x: 1, y: 1}}
            style={styles.spotlightGradient}
          />
        </Animated.View>

        {/* Stage Lights */}
        <Animated.View style={[styles.stageLight1, { opacity: stageLight1 }]} />
        <Animated.View style={[styles.stageLight2, { opacity: stageLight2 }]} />

        {/* Header */}
        <View style={styles.spectacularHeader}>
          <TouchableOpacity style={styles.spectacularBackButton} onPress={() => navigation.goBack()}>
            <LinearGradient
              colors={['rgba(0,0,0,0.8)', 'rgba(26,35,126,0.8)']}
              style={styles.backButtonGradient}
            >
              <AntDesign name="arrowleft" size={responsiveSize(24)} color="#FFD700" />
            </LinearGradient>
          </TouchableOpacity>
          
          <Animated.View style={[
            styles.titleContainer,
            { transform: [{ scale: titlePulse }] }
          ]}>
            <Text style={styles.spectacularTitle}>
              🎭 Multiplayer 🎭
            </Text>
            <View style={styles.titleUnderline} />
          </Animated.View>
          
          {/* NEW: Gear icon for server status */}
          <TouchableOpacity style={styles.spectacularGearButton} onPress={handleGearPress}>
            <LinearGradient
              colors={['rgba(0,0,0,0.8)', 'rgba(26,35,126,0.8)']}
              style={styles.gearButtonGradient}
            >
              <MaterialCommunityIcons name="cog" size={responsiveSize(24)} color="#FFD700" />
            </LinearGradient>
          </TouchableOpacity>

          {/* Floating Sparkles around title */}
          <Animated.View style={[styles.titleSparkle1, { transform: [{ translateY: sparkleFloat1 }] }]}>
            <Text style={styles.sparkleText}>✨</Text>
          </Animated.View>
          <Animated.View style={[styles.titleSparkle2, { transform: [{ translateY: sparkleFloat2 }] }]}>
            <Text style={styles.sparkleText}>⭐</Text>
          </Animated.View>
          <Animated.View style={[styles.titleSparkle3, { transform: [{ translateY: sparkleFloat3 }] }]}>
            <Text style={styles.sparkleText}>🎪</Text>
          </Animated.View>
        </View>
        
        {/* Main Content */}
        <View style={styles.contentContainer}>
          {mode === null ? renderOptionsMode() : (
            <View style={styles.spectacularPlayerSection}>
              <Text style={styles.sectionHeaderText}>Preparing magical experience...</Text>
            </View>
          )}
        </View>

        {/* Stage Curtains for transitions */}
        <Animated.View style={[
          styles.stageCurtainLeft,
          { transform: [{ translateX: curtainLeft }] }
        ]} />
        <Animated.View style={[
          styles.stageCurtainRight,
          { transform: [{ translateX: curtainRight }] }
        ]} />
      </LinearGradient>

      {/* Enhanced Error Modal */}
      <SpectacularErrorModal
        visible={showErrorModal}
        errorType={errorType}
        errorMessage={errorState || "Unknown error occurred"}
        onRetry={handleRetry}
        onCancel={handleErrorCancel}
        firebase={firebase}
      />
      
      {/* All modals with spectacular styling */}
      {renderGameInfoModal()}
      {renderHostSetupModal()}
      {renderJoinGameModal()}
      {renderServerStatusModal()}
      
      {/* Loading states with spectacular effects */}
      {(isCreatingGame || isJoiningGame) && (
        <View style={styles.spectacularLoadingOverlay}>
          <Animated.View style={[
            styles.spectacularLoadingContainer,
            { transform: [{ scale: titlePulse }] }
          ]}>
            <ActivityIndicator size="large" color="#FFD700" />
            <Text style={styles.spectacularLoadingText}>
              {isCreatingGame ? '🎪 Creating Your Spectacular Game...' : '🎯 Joining the Magic...'}
            </Text>
            
            {/* Loading sparkles */}
            <Animated.View style={[styles.loadingSparkle1, { transform: [{ rotate: spotlightInterpolation }] }]}>
              <Text style={styles.sparkleText}>✨</Text>
            </Animated.View>
            <Animated.View style={[styles.loadingSparkle2, { transform: [{ translateY: sparkleFloat1 }] }]}>
              <Text style={styles.sparkleText}>⭐</Text>
            </Animated.View>
          </Animated.View>
        </View>
      )}
    </ImageBackground>
  );
};

// Complete Spectacular Styles with Enhanced Responsive Design
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A237E',
  },
  gradientOverlay: {
    flex: 1,
  },
  
  // Spectacular Animation Effects
  spotlightEffect: {
    position: 'absolute',
    width: SCREEN_WIDTH * 2,
    height: SCREEN_HEIGHT * 2,
    top: -SCREEN_HEIGHT / 2,
    left: -SCREEN_WIDTH / 2,
    zIndex: 1,
  },
  spotlightGradient: {
    width: '100%',
    height: '100%',
  },
  
  // Stage Lighting
  stageLight1: {
    position: 'absolute',
    top: 0,
    left: SCREEN_WIDTH * 0.2,
    width: responsiveSize(100),
    height: responsiveSize(200),
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderRadius: responsiveSize(50),
    transform: [{ rotate: '15deg' }],
    zIndex: 1,
  },
  stageLight2: {
    position: 'absolute',
    top: 0,
    right: SCREEN_WIDTH * 0.2,
    width: responsiveSize(120),
    height: responsiveSize(180),
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: responsiveSize(60),
    transform: [{ rotate: '-20deg' }],
    zIndex: 1,
  },

  // Stage Curtains
  stageCurtainLeft: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: SCREEN_WIDTH / 2,
    height: SCREEN_HEIGHT,
    backgroundColor: '#8B0000',
    zIndex: 10,
    borderRightWidth: responsiveSize(3),
    borderRightColor: '#FFD700',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 2, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 10,
      },
      android: {
        elevation: 15,
      }
    })
  },
  stageCurtainRight: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: SCREEN_WIDTH / 2,
    height: SCREEN_HEIGHT,
    backgroundColor: '#8B0000',
    zIndex: 10,
    borderLeftWidth: responsiveSize(3),
    borderLeftColor: '#FFD700',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: -2, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 10,
      },
      android: {
        elevation: 15,
      }
    })
  },

  // Enhanced responsive header
  spectacularHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: getContainerPadding().horizontal,
    paddingTop: Platform.OS === 'ios' ? responsiveSpacing(70) : responsiveSpacing(50),
    paddingBottom: responsiveSpacing(15),
    backgroundColor: 'rgba(0,0,0,0.9)',
    borderBottomWidth: responsiveSize(3),
    borderBottomColor: '#FFD700',
    zIndex: 5,
    position: 'relative',
  },
  spectacularBackButton: {
    borderRadius: responsiveSize(25),
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.6,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      }
    })
  },
  backButtonGradient: {
    padding: responsiveSpacing(15),
    borderRadius: responsiveSize(25),
    borderWidth: responsiveSize(2),
    borderColor: '#FFD700',
  },
  titleContainer: {
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 15,
      },
      android: {
        elevation: 10,
      }
    })
  },
  // UPDATED: Smaller title font size
  spectacularTitle: {
    fontSize: responsiveFont(20),
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
  },
  titleUnderline: {
    width: responsiveSize(100),
    height: responsiveSize(3),
    backgroundColor: '#FFD700',
    marginTop: responsiveSpacing(5),
    borderRadius: responsiveSize(2),
  },
  // NEW: Gear button styles
  spectacularGearButton: {
    borderRadius: responsiveSize(25),
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.6,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      }
    })
  },
  gearButtonGradient: {
    padding: responsiveSpacing(15),
    borderRadius: responsiveSize(25),
    borderWidth: responsiveSize(2),
    borderColor: '#FFD700',
  },

  // Title Sparkles
  titleSparkle1: {
    position: 'absolute',
    top: responsiveSpacing(60),
    left: responsiveSpacing(30),
    zIndex: 6,
  },
  titleSparkle2: {
    position: 'absolute',
    top: responsiveSpacing(70),
    right: responsiveSpacing(30),
    zIndex: 6,
  },
  titleSparkle3: {
    position: 'absolute',
    top: responsiveSpacing(40),
    left: '50%',
    marginLeft: responsiveSpacing(-10),
    zIndex: 6,
  },

  // Enhanced responsive content container
  contentContainer: {
    flex: 1,
    padding: getContainerPadding().horizontal,
    paddingBottom: 0,
    zIndex: 3,
  },

  // Enhanced responsive player section
  spectacularPlayerSection: {
    backgroundColor: 'rgba(26, 35, 126, 0.95)',
    borderRadius: responsiveSize(20),
    padding: getContainerPadding().horizontal,
    margin: responsiveSpacing(10),
    borderWidth: responsiveSize(3),
    borderColor: '#FFD700',
    position: 'relative',
    overflow: 'visible',
    ...Platform.select({
      android: {
        elevation: 12,
      },
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.6,
        shadowRadius: 15,
      }
    })
  },

  // Enhanced responsive section header
  spectacularSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: responsiveSpacing(20),
    position: 'relative',
  },
  sectionHeaderBadge: {
    backgroundColor: '#FFD700',
    paddingHorizontal: responsiveSpacing(15),
    paddingVertical: responsiveSpacing(8),
    borderRadius: responsiveSize(25),
    borderWidth: responsiveSize(3),
    borderColor: 'white',
    ...Platform.select({
      android: {
        elevation: 8,
      },
      ios: {
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 8,
      }
    })
  },
  sectionHeaderText: {
    color: '#1A237E',
    fontWeight: 'bold',
    fontSize: responsiveFont(18),
    textAlign: 'center',
  },

  // Enhanced responsive connection status indicators
  warmupIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 215, 0, 0.15)',
    borderRadius: responsiveSize(20),
    paddingVertical: responsiveSpacing(6),
    paddingHorizontal: responsiveSpacing(12),
    marginBottom: responsiveSpacing(12),
    borderWidth: responsiveSize(2),
    borderColor: 'rgba(255, 215, 0, 0.4)',
    ...Platform.select({
      android: {
        elevation: 3,
      },
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
      }
    })
  },
  modalButtonContainer: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  width: '100%',
  marginTop: responsiveSpacing(15),
  paddingHorizontal: responsiveSpacing(5),
},

androidModalButton: {
  flex: 0.47,
  paddingVertical: responsiveSpacing(15),
  paddingHorizontal: responsiveSpacing(20),
  borderRadius: responsiveSize(15),
  borderWidth: responsiveSize(2),
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: responsiveSize(50),
  elevation: 5,
},

androidCancelButton: {
  backgroundColor: 'rgba(100, 100, 100, 0.9)',
  borderColor: 'rgba(255, 255, 255, 0.8)',
},

androidSubmitButton: {
  backgroundColor: 'rgba(0, 150, 0, 0.9)',
  borderColor: '#FFD700',
},

androidDisabledButton: {
  backgroundColor: 'rgba(100, 100, 100, 0.5)',
  borderColor: 'rgba(255, 215, 0, 0.3)',
  elevation: 2,
},

androidModalButtonText: {
  color: 'white',
  fontSize: responsiveFont(16),
  fontWeight: 'bold',
  textAlign: 'center',
},

androidDisabledButtonText: {
  color: 'rgba(255, 255, 255, 0.5)',
},
  warmupText: {
    color: '#FFD700',
    fontSize: responsiveFont(14),
    marginLeft: responsiveSpacing(8),
    fontWeight: '600',
  },
  connectionIssue: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 165, 0, 0.15)',
    borderRadius: responsiveSize(20),
    paddingVertical: responsiveSpacing(6),
    paddingHorizontal: responsiveSpacing(12),
    marginBottom: responsiveSpacing(12),
    borderWidth: responsiveSize(2),
    borderColor: 'rgba(255, 165, 0, 0.4)',
  },
  connectionIssueText: {
    color: '#FFA500',
    fontSize: responsiveFont(13),
    marginLeft: responsiveSpacing(8),
    fontWeight: '500',
  },

  // Enhanced responsive buttons with dynamic sizing
  buttonContainer: {
    marginBottom: responsiveSpacing(15),
    position: 'relative',
  },
  buttonWrapper: {
    borderRadius: responsiveSize(20),
    overflow: 'hidden',
  },
  spectacularButton: {
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    borderRadius: responsiveSize(20),
    paddingVertical: getButtonDimensions().paddingVertical,
    paddingHorizontal: getButtonDimensions().paddingHorizontal,
    alignItems: 'center',
    borderWidth: responsiveSize(3),
    borderColor: '#FFD700',
    position: 'relative',
    overflow: 'visible',
    minHeight: getButtonDimensions().minHeight,
    justifyContent: 'center',
    ...Platform.select({
      android: {
        elevation: 8,
      },
      ios: {
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.6,
        shadowRadius: 8,
      }
    })
  },
  buttonIcon: {
    marginBottom: responsiveSpacing(8),
  },
  spectacularButtonText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(18),
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: responsiveSpacing(6),
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  spectacularButtonSubtext: {
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    fontSize: responsiveFont(12),
    lineHeight: responsiveFont(16),
    paddingHorizontal: responsiveSpacing(8),
  },

  // Button Sparkles
  buttonSparkle1: {
    position: 'absolute',
    top: responsiveSpacing(10),
    left: responsiveSpacing(15),
  },
  buttonSparkle2: {
    position: 'absolute',
    top: responsiveSpacing(15),
    right: responsiveSpacing(15),
  },
  buttonSparkle3: {
    position: 'absolute',
    bottom: responsiveSpacing(15),
    left: responsiveSpacing(20),
  },
  buttonSparkle4: {
    position: 'absolute',
    bottom: responsiveSpacing(10),
    right: responsiveSpacing(20),
  },
  buttonSparkle5: {
    position: 'absolute',
    top: responsiveSpacing(50),
    right: responsiveSpacing(10),
  },
  sparkleText: {
    fontSize: responsiveFont(16),
    color: '#FFD700',
  },

  // Spectacular Error Modal Styles
  spectacularErrorOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: responsiveSpacing(20),
  },
  spectacularErrorModal: {
    backgroundColor: '#1A237E',
    borderRadius: responsiveSize(25),
    padding: responsiveSpacing(30),
    width: '100%',
    maxWidth: responsiveSize(400),
    borderWidth: responsiveSize(4),
    borderColor: '#FFD700',
    position: 'relative',
    overflow: 'visible',
    ...Platform.select({
      android: {
        elevation: 20,
      },
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 20,
      }
    })
  },
  spectacularErrorHeader: {
    alignItems: 'center',
    marginBottom: responsiveSpacing(25),
  },
  spectacularErrorIcon: {
    marginBottom: responsiveSpacing(15),
  },
  spectacularErrorTitle: {
    fontSize: responsiveFont(26),
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
    marginBottom: responsiveSpacing(8),
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  spectacularErrorSubtitle: {
    fontSize: responsiveFont(16),
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  spectacularErrorContent: {
    marginBottom: responsiveSpacing(25),
  },
  errorMessageContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    borderRadius: responsiveSize(15),
    padding: responsiveSpacing(20),
    marginBottom: responsiveSpacing(20),
    borderLeftWidth: responsiveSize(5),
    borderLeftColor: '#FF6B6B',
  },
  errorMessage: {
    color: 'white',
    fontSize: responsiveFont(14),
    lineHeight: responsiveFont(20),
  },
  suggestionsContainer: {
    marginBottom: responsiveSpacing(15),
  },
  suggestionsTitle: {
    color: '#FFD700',
    fontSize: responsiveFont(16),
    fontWeight: 'bold',
    marginBottom: responsiveSpacing(12),
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: responsiveSpacing(8),
  },
  suggestionBullet: {
    color: '#FFD700',
    fontSize: responsiveFont(16),
    marginRight: responsiveSpacing(10),
    marginTop: responsiveSpacing(2),
  },
  suggestionText: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: responsiveFont(14),
    flex: 1,
    lineHeight: responsiveFont(18),
  },
  retryIndicator: {
    backgroundColor: 'rgba(255, 215, 0, 0.15)',
    borderRadius: responsiveSize(10),
    padding: responsiveSpacing(12),
    marginBottom: responsiveSpacing(15),
    borderWidth: responsiveSize(1),
    borderColor: 'rgba(255, 215, 0, 0.4)',
  },
  retryText: {
    color: '#FFD700',
    fontSize: responsiveFont(12),
    textAlign: 'center',
    fontWeight: '500',
  },

  // Spectacular Error Buttons
  spectacularButtonContainer: {
    width: '100%',
  },
  spectacularErrorButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: responsiveSpacing(15),
    paddingHorizontal: responsiveSpacing(25),
    borderRadius: responsiveSize(15),
    borderWidth: responsiveSize(2),
    marginBottom: responsiveSpacing(12),
    position: 'relative',
    overflow: 'visible',
    ...Platform.select({
      android: {
        elevation: 5,
      },
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
      }
    })
  },
  retryButton: {
    backgroundColor: 'rgba(0, 150, 0, 0.8)',
    borderColor: '#FFD700',
  },
  cancelButton: {
    backgroundColor: 'rgba(100, 100, 100, 0.8)',
    borderColor: 'rgba(255, 255, 255, 0.6)',
  },
  errorDisabledButton: {
    backgroundColor: 'rgba(100, 100, 100, 0.5)',
    borderColor: 'rgba(255, 215, 0, 0.3)',
    ...Platform.select({
      android: {
        elevation: 0,
      }
    })
  },
  errorButtonIcon: {
    marginRight: responsiveSpacing(8),
  },
  spectacularErrorButtonText: {
    color: 'white',
    fontSize: responsiveFont(16),
    fontWeight: 'bold',
  },
  buttonSparkle: {
    position: 'absolute',
    top: responsiveSpacing(-5),
    right: responsiveSpacing(-5),
  },
  retryLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(26, 35, 126, 0.95)',
    borderRadius: responsiveSize(25),
    justifyContent: 'center',
    alignItems: 'center',
  },
  retryLoadingText: {
    color: 'white',
    marginTop: responsiveSpacing(15),
    fontSize: responsiveFont(16),
    fontWeight: 'bold',
  },

  // Floating Sparkles
  floatingSparkle1: {
    position: 'absolute',
    top: responsiveSpacing(-15),
    left: responsiveSpacing(-10),
    zIndex: 1,
  },
  floatingSparkle2: {
    position: 'absolute',
    top: responsiveSpacing(-20),
    right: responsiveSpacing(-15),
    zIndex: 1,
  },
  floatingSparkle3: {
    position: 'absolute',
    bottom: responsiveSpacing(-10),
    left: responsiveSpacing(20),
    zIndex: 1,
  },

  // Spotlight Container
  spotlightContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  spotlight: {
    width: responsiveSize(300),
    height: responsiveSize(300),
    borderRadius: responsiveSize(150),
  },

  // Spectacular Modal Overlays
  spectacularModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: responsiveSpacing(20),
  },
  spectacularGameInfoModal: {
    backgroundColor: '#1A237E',
    borderRadius: responsiveSize(25),
    padding: responsiveSpacing(30),
    width: '90%',
    maxWidth: responsiveSize(400),
    alignItems: 'center',
    borderWidth: responsiveSize(4),
    borderColor: '#FFD700',
    position: 'relative',
    overflow: 'visible',
    ...Platform.select({
      android: {
        elevation: 15,
      },
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 20,
      }
    })
  },
  spectacularModalTitle: {
    color: '#FFD700',
    fontSize: responsiveFont(28),
    fontWeight: 'bold',
    marginBottom: responsiveSpacing(25),
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
  },
  spectacularModalSubtitle: {
    fontSize: responsiveFont(14),
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    fontStyle: 'italic',
    marginBottom: responsiveSpacing(20),
    lineHeight: responsiveFont(18),
  },
  spectacularModalContent: {
    width: '100%',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: responsiveSize(15),
    padding: responsiveSpacing(20),
    marginBottom: responsiveSpacing(25),
    borderWidth: responsiveSize(2),
    borderColor: 'rgba(255, 215, 0, 0.3)',
  },
  gameInfoItem: {
    marginBottom: responsiveSpacing(20),
  },
  gameInfoLabel: {
    color: '#FFD700',
    fontSize: responsiveFont(16),
    fontWeight: 'bold',
    marginBottom: responsiveSpacing(8),
  },
  gameInfoValue: {
    color: 'white',
    fontSize: responsiveFont(18),
    fontWeight: 'bold',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    padding: responsiveSpacing(12),
    borderRadius: responsiveSize(8),
    borderWidth: responsiveSize(1),
    borderColor: 'rgba(255, 215, 0, 0.5)',
  },
  spectacularRoomCode: {
    color: 'white',
    fontSize: responsiveFont(32),
    fontWeight: 'bold',
    textAlign: 'center',
    letterSpacing: responsiveSpacing(8),
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    padding: responsiveSpacing(15),
    borderRadius: responsiveSize(10),
    borderWidth: responsiveSize(2),
    borderColor: '#FFD700',
    textShadowColor: 'rgba(255, 215, 0, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  gameInfoInstructions: {
    color: '#FFD700',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: responsiveSpacing(15),
    fontSize: responsiveFont(14),
    lineHeight: responsiveFont(20),
  },
  spectacularModalButton: {
    backgroundColor: 'rgba(0, 150, 0, 0.9)',
    paddingVertical: responsiveSpacing(15),
    paddingHorizontal: responsiveSpacing(30),
    borderRadius: responsiveSize(25),
    borderWidth: responsiveSize(3),
    borderColor: '#FFD700',
    ...Platform.select({
      android: {
        elevation: 8,
      },
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.6,
        shadowRadius: 10,
      }
    })
  },

  // Modal Input Styles
  spectacularInput: {
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    color: 'white',
    borderWidth: responsiveSize(2),
    borderColor: '#FFD700',
    borderRadius: responsiveSize(12),
    fontSize: responsiveFont(18),
    padding: responsiveSpacing(15),
    marginBottom: responsiveSpacing(20),
    textAlign: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
      },
      android: {
        elevation: 3,
      }
    })
  },
  
  spectacularRoomCodeInput: {
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    color: 'white',
    borderWidth: responsiveSize(3),
    borderColor: '#FFD700',
    borderRadius: responsiveSize(15),
    fontSize: responsiveFont(32),
    padding: responsiveSpacing(20),
    textAlign: 'center',
    letterSpacing: responsiveSpacing(10),
    fontWeight: 'bold',
    marginBottom: responsiveSpacing(20),
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 10,
      },
      android: {
        elevation: 5,
      }
    })
  },
  
  // FIXED: Responsive Modal Button Row - now supports both row and column layouts
  spectacularModalButtonRow: {
    flexDirection: 'row', // This will be overridden dynamically by getModalButtonLayout()
    justifyContent: 'space-between',
    width: '100%',
    marginTop: responsiveSpacing(15),
  },
  
  // FIXED: Responsive Modal Buttons - flex values overridden dynamically
  spectacularCancelButton: {
    backgroundColor: 'rgba(100, 100, 100, 0.8)',
    borderColor: 'rgba(255, 255, 255, 0.6)',
    flex: 0.45, // This will be overridden dynamically by getModalButtonLayout()
  },
  
  spectacularSubmitButton: {
    backgroundColor: 'rgba(0, 150, 0, 0.9)',
    borderColor: '#FFD700',
    flex: 0.45, // This will be overridden dynamically by getModalButtonLayout()
  },
  
  spectacularDisabledButton: {
    backgroundColor: 'rgba(100, 100, 100, 0.5)',
    borderColor: 'rgba(255, 215, 0, 0.3)',
    ...Platform.select({
      android: {
        elevation: 0,
      }
    })
  },

  // FIXED: Responsive Modal Button Text - prevents text wrapping on small screens
  spectacularModalButtonText: {
    color: 'white',
    fontSize: responsiveFont(18), // This will be overridden dynamically by getModalButtonLayout()
    fontWeight: 'bold',
    textAlign: 'center',
    // CRITICAL FIX: These properties prevent text wrapping and enable auto-scaling
    numberOfLines: 1, // Prevent text from wrapping to multiple lines
    adjustsFontSizeToFit: true, // Auto-scale text to fit within button
    minimumFontScale: 0.7, // Don't scale below 70% of original size
  },
  
  // Server Status Modal Styles
  serverStatusContainer: {
    marginBottom: responsiveSpacing(15),
  },
  
  serverStatusLabel: {
    color: '#FFD700',
    fontSize: responsiveFont(16),
    fontWeight: 'bold',
    marginBottom: responsiveSpacing(10),
    textAlign: 'center',
  },
  
  serverStatusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: responsiveSize(15),
    paddingVertical: responsiveSpacing(15),
    paddingHorizontal: responsiveSpacing(20),
    borderWidth: responsiveSize(2),
    borderColor: 'rgba(255, 215, 0, 0.3)',
    ...Platform.select({
      android: {
        elevation: 3,
      },
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
      }
    })
  },
  
  serverStatusIcon: {
    marginRight: responsiveSpacing(10),
  },
  
  serverStatusText: {
    fontSize: responsiveFont(18),
    fontWeight: 'bold',
  },
  
  serverDescription: {
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    fontSize: responsiveFont(14),
    marginBottom: responsiveSpacing(15),
    paddingHorizontal: responsiveSpacing(10),
    lineHeight: responsiveFont(20),
  },

  // Modal Sparkles
  modalSparkle1: {
    position: 'absolute',
    top: responsiveSpacing(-20),
    left: responsiveSpacing(-15),
    zIndex: 1,
  },
  modalSparkle2: {
    position: 'absolute',
    top: responsiveSpacing(-25),
    right: responsiveSpacing(-20),
    zIndex: 1,
  },
  modalSparkle3: {
    position: 'absolute',
    bottom: responsiveSpacing(-15),
    right: responsiveSpacing(30),
    zIndex: 1,
  },

  // Spectacular Loading Overlay
  spectacularLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000
  },
  spectacularLoadingContainer: {
    backgroundColor: '#1A237E',
    padding: responsiveSpacing(30),
    borderRadius: responsiveSize(20),
    alignItems: 'center',
    borderWidth: responsiveSize(3),
    borderColor: '#FFD700',
    minWidth: responsiveSize(250),
    position: 'relative',
    overflow: 'visible',
    ...Platform.select({
      android: {
        elevation: 15,
      },
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 15,
      }
    })
  },
  spectacularLoadingText: {
    color: 'white',
    marginTop: responsiveSpacing(20),
    fontSize: responsiveFont(16),
    fontWeight: 'bold',
    textAlign: 'center',
  },
  loadingSparkle1: {
    position: 'absolute',
    top: responsiveSpacing(-10),
    left: responsiveSpacing(-10),
  },
  loadingSparkle2: {
    position: 'absolute',
    top: responsiveSpacing(-15),
    right: responsiveSpacing(-15),
  },
});

export default ConnectionScreen;
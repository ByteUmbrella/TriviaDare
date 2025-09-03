import React, { useRef, useEffect, useState } from 'react';
import { 
  View, 
  Text, 
  ImageBackground, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Animated,
  Platform,
  Dimensions,
  BackHandler,
  Vibration,
  TouchableNativeFeedback,
  Alert,
  Share,
  Linking,
  ToastAndroid
} from 'react-native';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { useGame } from '../Context/GameContext';
import { useFirebase } from '../Context/multiplayer/FirebaseContext';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Animatable from 'react-native-animatable';
import { Audio } from 'expo-av';

import { useSettings } from '../Context/Settings';
import XPLevelingService from '../config/XPLevelingService';
import { achievementTracker } from '../Context/AchievementTracker';
import { loadAchievements, getUnacknowledgedAchievements } from '../Context/AchievementModal';
import { useWeeklyChallenge } from '../hooks/useWeeklyChallenge';

const { width } = Dimensions.get('window');
const CROWN_SIZE = Platform.OS === 'android' ? 28 : 32;

// Temporary debug component (remove in production)
const AuthDebugInfo = ({ firebase }) => {
  if (!__DEV__) return null; // Only show in development

  return (
    <View style={styles.debugContainer}>
      <Text style={styles.debugTitle}>🔍 Auth Debug Info:</Text>
      <Text style={styles.debugText}>User ID: {firebase.user?.uid || 'None'}</Text>
      <Text style={styles.debugText}>Is Anonymous: {firebase.user?.isAnonymous ? 'Yes' : 'No'}</Text>
      <Text style={styles.debugText}>Is Authenticated: {firebase.isAuthenticated ? 'Yes' : 'No'}</Text>
      <Text style={styles.debugText}>Has Profile: {firebase.userProfile ? 'Yes' : 'No'}</Text>
      <Text style={styles.debugText}>User Email: {firebase.user?.email || 'None'}</Text>
      <Text style={styles.debugText}>Profile XP: {firebase.userProfile?.profile?.totalXP || 0}</Text>
      <Text style={styles.debugText}>Profile Level: {firebase.userProfile?.profile?.currentLevel || 1}</Text>
    </View>
  );
};

const XPProgressBar = ({ currentXP, xpForLevel, xpGained = 0, animated = true }) => {
  const progressAnim = useRef(new Animated.Value(0)).current;
  const gainAnim = useRef(new Animated.Value(0)).current;
  
  useEffect(() => {
    if (animated) {
      const currentProgress = currentXP / xpForLevel;
      const targetProgress = Math.min((currentXP + xpGained) / xpForLevel, 1);
      
      Animated.timing(progressAnim, {
        toValue: currentProgress,
        duration: 500,
        useNativeDriver: false,
      }).start();
      
      if (xpGained > 0) {
        setTimeout(() => {
          Animated.timing(gainAnim, {
            toValue: targetProgress - currentProgress,
            duration: 800,
            useNativeDriver: false,
          }).start();
        }, 600);
      }
    }
  }, [currentXP, xpForLevel, xpGained, animated]);
  
  return (
    <View style={styles.xpProgressContainer}>
      <View style={styles.xpProgressBackground}>
        <Animated.View 
          style={[
            styles.xpProgressFill,
            {
              width: progressAnim.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
                extrapolate: 'clamp',
              }),
            }
          ]} 
        />
        <Animated.View 
          style={[
            styles.xpProgressGain,
            {
              width: gainAnim.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
                extrapolate: 'clamp',
              }),
            }
          ]} 
        />
      </View>
    </View>
  );
};

const LevelUpModal = ({ visible, levelInfo, onClose }) => {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  
  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 3,
          tension: 100,
          useNativeDriver: true,
        }),
        Animated.timing(rotateAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ]).start();
      
      setTimeout(() => {
        onClose();
      }, 3000);
    } else {
      scaleAnim.setValue(0);
      rotateAnim.setValue(0);
    }
  }, [visible]);
  
  if (!visible || !levelInfo?.leveledUp) return null;
  
  return (
    <View style={styles.levelUpOverlay}>
      <Animated.View 
        style={[
          styles.levelUpModal,
          {
            transform: [
              { scale: scaleAnim },
              {
                rotate: rotateAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', '360deg'],
                }),
              },
            ],
          }
        ]}
      >
        <Text style={styles.levelUpTitle}>LEVEL UP!</Text>
        <Text style={styles.levelUpBadge}>
          {XPLevelingService.getLevelBadge(levelInfo.newLevel)}
        </Text>
        <Text style={styles.levelUpLevel}>Level {levelInfo.newLevel}</Text>
        <Text style={styles.levelUpSubtitle}>
          {XPLevelingService.getLevelTitle(levelInfo.newLevel)}
        </Text>
      </Animated.View>
    </View>
  );
};

const XPGainDisplay = ({ xpResult, levelData, gameResult, isMultiplayer, playerCount }) => {
  if (!xpResult || !xpResult.totalXP) return null;
  
  const getXPTypeMessage = () => {
    if (isMultiplayer) {
      return {
        title: "Personal Performance XP",
        icon: "trophy",
        description: `Based on your individual score`
      };
    } else {
      return {
        title: "Host Organizer XP", 
        icon: "people",
        description: `For organizing this ${playerCount}-player game`
      };
    }
  };

  const xpTypeInfo = getXPTypeMessage();
  
  return (
    <Animatable.View 
      style={styles.xpGainContainer}
      animation="slideInUp"
      delay={800}
      duration={600}
    >
      <LinearGradient
        colors={isMultiplayer ? ['#FF6B6B', '#E53E3E'] : ['#4CAF50', '#2E7D32']}
        style={styles.xpGainGradient}
      >
        <View style={styles.xpGainHeader}>
          <Ionicons name={xpTypeInfo.icon} size={20} color="#FFFFFF" />
          <Text style={styles.xpGainTitle}>{xpTypeInfo.title}</Text>
        </View>
        
        <Text style={styles.xpGainAmount}>
          +{xpResult.totalXP} XP
        </Text>

        <Text style={styles.xpGainDescription}>
          {xpTypeInfo.description}
        </Text>
        
        <View style={styles.xpBreakdown}>
          {xpResult.breakdown.baseXP > 0 && (
            <Text style={styles.xpBreakdownItem}>
              {isMultiplayer ? 'Score' : 'Group Total'}: +{xpResult.breakdown.baseXP}
            </Text>
          )}
          {xpResult.breakdown.packBonusXP > 0 && (
            <Text style={styles.xpBreakdownItem}>
              Pack Bonus: +{xpResult.breakdown.packBonusXP}
            </Text>
          )}
          {xpResult.breakdown.perfectGameBonusXP > 0 && (
            <Text style={styles.xpBreakdownItem}>
              Perfect Game: +{xpResult.breakdown.perfectGameBonusXP} 🎯
            </Text>
          )}
          {xpResult.breakdown.speedBonusXP > 0 && (
            <Text style={styles.xpBreakdownItem}>
              Speed Bonus: +{xpResult.breakdown.speedBonusXP} ⚡
            </Text>
          )}
          {xpResult.breakdown.firstTimePackBonusXP > 0 && (
            <Text style={styles.xpBreakdownItem}>
              New Pack: +{xpResult.breakdown.firstTimePackBonusXP} ✨
            </Text>
          )}
          {!isMultiplayer && (
            <Text style={styles.xpBreakdownItem}>
              🎪 Organizer Bonus Applied
            </Text>
          )}
        </View>
        
        {levelData && (
          <View style={styles.levelProgressSection}>
            <View style={styles.levelProgressHeader}>
              <Text style={styles.levelProgressText}>
                {XPLevelingService.getLevelBadge(levelData.currentLevel)} Level {levelData.currentLevel}
              </Text>
              <Text style={styles.levelProgressXP}>
                {levelData.xpInCurrentLevel}/{levelData.xpForCurrentLevel} XP
              </Text>
            </View>
            <XPProgressBar 
              currentXP={levelData.xpInCurrentLevel - (xpResult?.totalXP || 0)}
              xpForLevel={levelData.xpForCurrentLevel}
              xpGained={xpResult?.totalXP || 0}
              animated={true}
            />
          </View>
        )}
      </LinearGradient>
    </Animatable.View>
  );
};

const getPackName = (packStatsObj, routeParams) => {
  if (routeParams?.packName) return routeParams.packName;
  if (routeParams?.selectedPack) return routeParams.selectedPack;
  
  if (typeof packStatsObj === 'string') return packStatsObj;
  
  if (!packStatsObj) return "Trivia Pack";
  
  if (packStatsObj.packName) return packStatsObj.packName;
  if (packStatsObj.name) return packStatsObj.name;
  if (packStatsObj.selectedPack) return packStatsObj.selectedPack;
  
  const packId = packStatsObj.packId || packStatsObj.selectedPackId || packStatsObj.id;
  if (packId) {
    const packIdToName = {
      'entertainment': 'Entertainment',
      'science': 'Science',
      'history': 'History',
      'sports': 'Sports',
      'art': 'Art & Literature',
      'geography': 'Geography',
      'music': 'Music',
      'technology': 'Technology',
      'harrypotter': 'Harry Potter',
      'marvelcinamaticuniverse': 'Marvel Cinematic Universe',
      'starwars': 'Star Wars',
      'disneyanimatedmovies': 'Disney Animated Movies',
      'thelordoftherings': 'The Lord of the Rings',
      'pixar': 'Pixar',
      'friends': 'Friends',
      'videogames': 'Video Games',
      'howimetyourmother': 'How I Met Your Mother',
      'theoffice': 'The Office',
      'themepark': 'Theme Park'
    };
    
    if (packIdToName[packId]) return packIdToName[packId];
  }
  
  if (packStatsObj.pack) {
    if (typeof packStatsObj.pack === 'string') return packStatsObj.pack;
    if (packStatsObj.pack && packStatsObj.pack.name) return packStatsObj.pack.name;
  }
  
  if (packStatsObj.packInfo) {
    if (typeof packStatsObj.packInfo === 'string') return packStatsObj.packInfo;
    if (packStatsObj.packInfo && packStatsObj.packInfo.name) return packStatsObj.packInfo.name;
  }
  
  return "Trivia Pack";
};

const findUserScore = (playerData, firebase) => {
  if (!firebase.isAuthenticated || !playerData || playerData.length === 0) {
    return null;
  }

  if (firebase.user?.uid) {
    const userPlayer = playerData.find(player => 
      player.userId === firebase.user.uid || 
      player.firebaseId === firebase.user.uid ||
      player.uid === firebase.user.uid
    );
    if (userPlayer) {
      return userPlayer.score || 0;
    }
  }

  const userNickname = firebase.userProfile?.profile?.nickname || firebase.userProfile?.username;
  if (userNickname) {
    const matchingPlayer = playerData.find(player => {
      const playerName = player.player || player.name || player.playerName;
      return playerName && playerName.toLowerCase() === userNickname.toLowerCase();
    });
    if (matchingPlayer) {
      return matchingPlayer.score || 0;
    }
  }

  return null;
};

const calculateTotalScore = (playerData) => {
  if (!playerData || playerData.length === 0) {
    return 0;
  }

  return playerData.reduce((total, player) => {
    return total + (player.score || 0);
  }, 0);
};

const getAppStoreLinks = () => {
  const appStoreLink = "https://apps.apple.com/us/app/triviadare/id6741808172"; 
  const playStoreLink = "https://bit.ly/triviadare-android"; 
  
  return { 
    ios: `📱 iOS: ${appStoreLink}`,
    android: `🤖 Android: ${playStoreLink}`,
    both: `📱 iOS: ${appStoreLink} | 🤖 Android: ${playStoreLink}`
  };
};

const FloatingStars = () => {
  const stars = Array(Platform.OS === 'android' ? 4 : 6).fill(0).map(() => ({
    translateY: useRef(new Animated.Value(0)).current,
    translateX: useRef(new Animated.Value(0)).current,
    scale: useRef(new Animated.Value(0)).current,
    rotate: useRef(new Animated.Value(0)).current,
  }));

  useEffect(() => {
    stars.forEach((star, index) => {
      const startPositionX = (index % 2 === 0 ? -1 : 1) * (Math.random() * 50 + 25);
      const animation = Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(star.translateY, {
              toValue: -100 - (index * 15),
              duration: 2000 + (index * 300),
              useNativeDriver: true,
            }),
            Animated.timing(star.translateX, {
              toValue: startPositionX,
              duration: 2000 + (index * 300),
              useNativeDriver: true,
            }),
            Animated.timing(star.scale, {
              toValue: 1,
              duration: 600,
              useNativeDriver: true,
            }),
            Animated.timing(star.rotate, {
              toValue: 1,
              duration: 2000 + (index * 300),
              useNativeDriver: true,
            }),
          ]),
          Animated.timing(star.scale, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
        ])
      );
      setTimeout(() => animation.start(), index * 100);
    });
    
    return () => {
      stars.forEach(star => {
        star.translateY.stopAnimation();
        star.translateX.stopAnimation();
        star.scale.stopAnimation();
        star.rotate.stopAnimation();
      });
    };
  }, []);

  return (
    <View style={styles.starsContainer}>
      {stars.map((star, index) => (
        <Animated.View
          key={index}
          style={[
            styles.star,
            {
              transform: [
                { translateY: star.translateY },
                { translateX: star.translateX },
                { scale: star.scale },
                {
                  rotate: star.rotate.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '360deg'],
                  }),
                },
              ],
            },
          ]}
        >
          <Ionicons 
            name="star" 
            size={Platform.OS === 'android' ? 22 : 26} 
            color="#FFD700" 
          />
        </Animated.View>
      ))}
    </View>
  );
};

const formatNumber = (num) => {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
};

const getPodiumStyles = (rank, totalPlayers) => {
  const baseHeight = Platform.OS === 'android' ? 65 : 75;
  const baseFontSize = Platform.OS === 'android' ? 20 : 24;
  const baseScoreSize = Platform.OS === 'android' ? 16 : 18;
  const basePadding = Platform.OS === 'android' ? 10 : 12;
  
  switch (rank) {
    case 0:
      return {
        minHeight: baseHeight + 30,
        fontSize: baseFontSize + 6,
        scoreSize: baseScoreSize + 4,
        padding: basePadding + 4,
        marginVertical: 6,
        scale: 1.0,
      };
    case 1:
      return {
        minHeight: baseHeight + 20,
        fontSize: baseFontSize + 3,
        scoreSize: baseScoreSize + 2,
        padding: basePadding + 2,
        marginVertical: 4,
        scale: 0.98,
      };
    case 2:
      return {
        minHeight: baseHeight + 10,
        fontSize: baseFontSize + 1,
        scoreSize: baseScoreSize + 1,
        padding: basePadding + 1,
        marginVertical: 3,
        scale: 0.96,
      };
    default:
      return {
        minHeight: baseHeight,
        fontSize: baseFontSize - 1,
        scoreSize: baseScoreSize,
        padding: basePadding,
        marginVertical: 2,
        scale: 0.94,
      };
  }
};

const ResultsScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { hardReset, setPlayers, resetGame } = useGame();

  const { getEffectiveVolume, isAudioEnabled, audioVolume, isGloballyMuted, settingsLoaded } = useSettings();
  const screenId = 'resultsScreen';
  
  const { trackAction } = useWeeklyChallenge();
  
  const { 
    playerData = [], 
    packStats, 
    isMultiplayer = false,
    packName: directPackName,
    selectedPack: directSelectedPack,
    gameStartTime,
    gameEndTime,
    questionsCorrect,
    questionsTotal,
    timeLimit = 30,
    gameMode,
    trackingData
  } = route.params || {};
  
  const scaleAnim = useRef(new Animated.Value(0)).current;
  
  const firebase = useFirebase();

  const [xpResult, setXpResult] = useState(null);
  const [levelInfo, setLevelInfo] = useState(null);
  const [newLevelData, setNewLevelData] = useState(null);
  const [showLevelUpModal, setShowLevelUpModal] = useState(false);
  const [progressionLoading, setProgressionLoading] = useState(false);

  const [rematchVotes, setRematchVotes] = useState({});
  const [showRematchOption, setShowRematchOption] = useState(true);
  
  const [resultsMusic, setResultsMusic] = useState(null);
  const [musicIsPlaying, setMusicIsPlaying] = useState(false);
  const [isFocused, setIsFocused] = useState(true);

  useEffect(() => {
    const saveGameAndCalculateXP = async () => {
      if (progressionLoading) {
        return;
      }

      setProgressionLoading(true);

      try {
        const sharedFirebaseContext = {
          user: firebase.user,
          database: firebase.database || require('../config/firebaseConfig').database,
          isAuthenticated: firebase.isAuthenticated,
          userProfile: firebase.userProfile,
          syncAchievementToFirebase: firebase.syncAchievementToFirebase
        };
        
        await achievementTracker.initializeWithFirebase(sharedFirebaseContext);
        
        // Determine correct game mode for achievement tracking
        const getGameModeForAchievements = () => {
          if (gameMode && ['TriviaDare', 'TriviaONLY', 'DaresONLY'].includes(gameMode)) {
            return gameMode;
          }
          if (route.params?.gameType) {
            return route.params.gameType;
          }
          return 'TriviaDare';
        };

        // Check if we came from WinnerTransitionScreen (which already tracked completion)
        const fromWinnerTransition = route.params?.timestamp && 
          (Date.now() - route.params.timestamp) < 10000; // Within 10 seconds
        
        // Only track game completion if we didn't come from WinnerTransitionScreen
        if (!fromWinnerTransition) {
          await achievementTracker.trackGameComplete(getGameModeForAchievements());
        }
        
        const achievementStats = await achievementTracker.getCurrentStats();
        
        let scoreForXP = 0;
        let gameModeForXP = 'single';

        if (isMultiplayer) {
          gameModeForXP = 'multiplayer';
          const userScore = findUserScore(playerData, firebase);
          
          if (userScore !== null) {
            scoreForXP = userScore;
          } else {
            setProgressionLoading(false);
            return;
          }
        } else {
          gameModeForXP = 'single';
          scoreForXP = calculateTotalScore(playerData);
        }

        const packName = getPackName(packStats, route.params);
        
        const gameResult = {
          score: scoreForXP,
          packName: packName,
          questionsCorrect: achievementStats.currentGameWrongAnswers === 0 ? playerData.length : playerData.length - achievementStats.currentGameWrongAnswers,
          questionsTotal: playerData.length,
          gameStartTime: gameStartTime || Date.now() - 60000,
          gameEndTime: gameEndTime || Date.now(),
          timeLimit: timeLimit,
          gameMode: gameModeForXP,
          playerCount: playerData.length,
          isChallenge: false
        };

        // FIXED: Always try to save to Firebase if user is authenticated (not anonymous)
        if (firebase.isAuthenticated && firebase.user && !firebase.user.isAnonymous) {
          try {
            console.log('🎯 Saving game result to Firebase...', gameResult);
            const result = await firebase.saveGameResult(gameResult);
            
            if (result) {
              console.log('✅ Firebase save successful:', result);
              setXpResult(result.xpBreakdown);
              setLevelInfo(result.levelInfo);
              setNewLevelData(result.newLevelData);
              
              if (result.levelInfo?.leveledUp) {
                setTimeout(() => {
                  setShowLevelUpModal(true);
                  
                  if (Platform.OS === 'android') {
                    try {
                      Vibration.vibrate(200);
                    } catch (e) {}
                  }
                }, 1500);
              }
            } else {
              console.warn('⚠️ Firebase save returned null, showing mock XP');
              // Fallback to mock XP if save failed
              const mockXPResult = XPLevelingService.calculateXP(
                XPLevelingService.createGameResult({
                  ...gameResult,
                  userProfile: firebase.userProfile || { profile: { totalXP: 0, currentLevel: 1 } }
                })
              );
              
              setXpResult(mockXPResult);
              
              const currentTotalXP = firebase.userProfile?.profile?.totalXP || 0;
              const mockLevelData = XPLevelingService.calculateLevel(currentTotalXP + mockXPResult.totalXP);
              setNewLevelData(mockLevelData);
            }
          } catch (error) {
            console.error('❌ Firebase save failed:', error);
            // Still show mock XP even if save failed
            const mockXPResult = XPLevelingService.calculateXP(
              XPLevelingService.createGameResult({
                ...gameResult,
                userProfile: firebase.userProfile || { profile: { totalXP: 0, currentLevel: 1 } }
              })
            );
            
            setXpResult(mockXPResult);
            
            const currentTotalXP = firebase.userProfile?.profile?.totalXP || 0;
            const mockLevelData = XPLevelingService.calculateLevel(currentTotalXP + mockXPResult.totalXP);
            setNewLevelData(mockLevelData);
          }
        } else {
          console.log('👤 User not authenticated, showing mock XP only');
          // Show mock XP for anonymous users
          const mockXPResult = XPLevelingService.calculateXP(
            XPLevelingService.createGameResult({
              ...gameResult,
              userProfile: firebase.userProfile || { profile: { totalXP: 0, currentLevel: 1 } }
            })
          );
          
          setXpResult(mockXPResult);
          
          const currentTotalXP = firebase.userProfile?.profile?.totalXP || 0;
          const mockLevelData = XPLevelingService.calculateLevel(currentTotalXP + mockXPResult.totalXP);
          setNewLevelData(mockLevelData);
        }
        
        // Track weekly challenge action
        try {
          await trackAction('GAME_COMPLETED', { 
            gameMode: gameModeForXP || (isMultiplayer ? 'multiplayer' : 'single-device')
          });
        } catch (weeklyError) {
          console.error('Weekly challenge tracking failed:', weeklyError);
        }

        await achievementTracker.checkAndUnlockAchievements();

      } catch (error) {
        console.error('Error in game completion flow:', error);
      } finally {
        setProgressionLoading(false);
      }
    };

    saveGameAndCalculateXP();
  }, [isMultiplayer, playerData, gameMode, trackAction]);

  useEffect(() => {
    const syncFirebaseContext = async () => {
      if (firebase.isAuthenticated && firebase.user) {
        const sharedFirebaseContext = {
          user: firebase.user,
          database: firebase.database || require('../config/firebaseConfig').database,
          isAuthenticated: firebase.isAuthenticated,
          userProfile: firebase.userProfile,
          syncAchievementToFirebase: firebase.syncAchievementToFirebase
        };
        
        await achievementTracker.initializeWithFirebase(sharedFirebaseContext);
      }
    };
    
    syncFirebaseContext();
  }, [firebase.user?.uid, firebase.isAuthenticated]);

  useFocusEffect(
    React.useCallback(() => {
      setIsFocused(true);
      
      return () => {
        setIsFocused(false);
        stopResultsMusic();
      };
    }, [])
  );

  useFocusEffect(
    React.useCallback(() => {
      const onBackPress = () => {
        if (Platform.OS === 'android') {
          handleReturnHome();
          return true;
        }
        return false;
      };

      BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => BackHandler.removeEventListener('hardwareBackPress', onBackPress);
    }, [])
  );

  useEffect(() => {
    let isMounted = true;
    let backgroundMusic = null;
    let audioCleanupTimer = null;

    const loadAndPlayMusic = async () => {
      try {
        if (!settingsLoaded) {
          return;
        }

        if (!isAudioEnabled || !isAudioEnabled(screenId)) {
          return;
        }

        let effectiveVolume = 0.3;
        
        if (getEffectiveVolume && typeof getEffectiveVolume === 'function') {
          effectiveVolume = getEffectiveVolume(screenId);
        }
        
        if (typeof effectiveVolume !== 'number' || effectiveVolume <= 0 || isNaN(effectiveVolume)) {
          return;
        }

        if (isGloballyMuted) {
          return;
        }

        backgroundMusic = new Audio.Sound();

        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          interruptionModeIOS: 1,
          playsInSilentModeIOS: true,
          shouldDuckAndroid: true,
          interruptionModeAndroid: 1,
          playThroughEarpieceAndroid: false,
        });
        
        await backgroundMusic.loadAsync(require('../assets/Sounds/ResultsScreenBackground.mp3'));
        await backgroundMusic.setIsLoopingAsync(true);
        await backgroundMusic.setVolumeAsync(effectiveVolume);
        
        if (isMounted) {
          setResultsMusic(backgroundMusic);
          
          audioCleanupTimer = setTimeout(async () => {
            if (backgroundMusic && isMounted) {
              try {
                await backgroundMusic.stopAsync();
                await backgroundMusic.unloadAsync();
                setMusicIsPlaying(false);
                setResultsMusic(null);
              } catch (e) {
                console.error('Auto cleanup error:', e);
              }
            }
          }, 5 * 60 * 1000);
          
          setTimeout(async () => {
            try {
              const status = await backgroundMusic.getStatusAsync().catch(() => ({ isLoaded: false }));
              
              if (status.isLoaded && isMounted && isFocused && 
                  effectiveVolume > 0 && !isGloballyMuted && settingsLoaded) {
                await backgroundMusic.playAsync();
                setMusicIsPlaying(true);
              }
            } catch (playError) {
              console.error('Error playing results music:', playError);
            }
          }, 300);
        }
      } catch (error) {
        console.error('Error loading results music:', error);
      }
    };

    if (isFocused && settingsLoaded) {
      loadAndPlayMusic();
    }

    return () => {
      isMounted = false;
      
      if (audioCleanupTimer) {
        clearTimeout(audioCleanupTimer);
      }
      
      const cleanup = async () => {
        try {
          if (backgroundMusic) {
            const status = await backgroundMusic.getStatusAsync().catch(() => ({ isLoaded: false }));
            
            if (status.isLoaded) {
              await backgroundMusic.stopAsync().catch(e => {});
              await backgroundMusic.unloadAsync().catch(e => {});
            }
            
            backgroundMusic = null;
            
            if (isMounted) {
              setMusicIsPlaying(false);
              setResultsMusic(null);
            }
          }
        } catch (error) {
          console.error('Error cleaning up results music:', error);
        }
      };
      
      cleanup();
    };
  }, [isFocused, isAudioEnabled, getEffectiveVolume, settingsLoaded, isGloballyMuted]);

  useEffect(() => {
    const handleAudioChange = async () => {
      if (resultsMusic && getEffectiveVolume) {
        try {
          const volume = getEffectiveVolume(screenId);
          
          if (volume === 0) {
            await resultsMusic.pauseAsync();
            setMusicIsPlaying(false);
          } else {
            await resultsMusic.setVolumeAsync(volume);
            const status = await resultsMusic.getStatusAsync();
            if (status.isLoaded && !status.isPlaying && isFocused) {
              await resultsMusic.playAsync();
              setMusicIsPlaying(true);
            }
          }
        } catch (error) {
          console.error('Error handling results music volume change:', error);
        }
      }
    };
    
    handleAudioChange();
  }, [isGloballyMuted, audioVolume, getEffectiveVolume, resultsMusic, isFocused]);

  const stopResultsMusic = async () => {
    if (resultsMusic) {
      try {
        const status = await resultsMusic.getStatusAsync().catch(() => ({ isLoaded: false }));
        if (status.isLoaded) {
          await resultsMusic.stopAsync();
          setMusicIsPlaying(false);
        }
      } catch (error) {
        console.error('Error stopping results music:', error);
      }
    }
  };

  const handleShareResults = async () => {
    try {
      const winner = sortedPlayers[0];
      const winnerScore = formatNumber(winner.score);
      const winnerName = winner.player || winner.name;
      
      const packName = getPackName(packStats, route.params);
      
      const storeLinks = getAppStoreLinks();
      
      let shareMessage;
      
      if (isMultiplayer) {
        const playerResults = sortedPlayers
          .map((player, index) => `${index + 1}. ${player.player || player.name}: ${formatNumber(player.score)} pts`)
          .join('\n');
          
        shareMessage = `🏆 TriviaDare Multiplayer Results 🏆\n\n${playerResults}\n\nWe played the "${packName}" pack! Can you beat our scores?\n\nDownload TriviaDare now! #TriviaDare\n${storeLinks.both}`;
      } else {
        let xpText = '';
        if (xpResult && firebase.isAuthenticated) {
          xpText = ` and earned ${xpResult.totalXP} XP`;
          if (levelInfo?.leveledUp) {
            xpText += ` (leveled up to ${levelInfo.newLevel}!)`;
          }
        }
        
        shareMessage = `🎮 I just organized a ${sortedPlayers.length}-player TriviaDare game on the "${packName}" pack${xpText}! Total group score: ${formatNumber(calculateTotalScore(playerData))} points!\n\nDownload TriviaDare and challenge us! #TriviaDare\n${storeLinks.both}`;
      }
      
      const shareOptions = {
        message: shareMessage,
        title: 'Share TriviaDare Results',
      };
      
      const result = await Share.share(shareOptions);
      
      if (Platform.OS === 'android') {
        try {
          Vibration.vibrate(50);
        } catch (e) {}
      }
    } catch (error) {
      console.error('Error sharing results:', error);
      Alert.alert('Error', 'Could not share results. Please try again.');
    }
  };

  useEffect(() => {
    const friction = Platform.OS === 'android' ? 3 : 2;
    const tension = Platform.OS === 'android' ? 30 : 40;
    
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: friction,
      tension: tension,
      useNativeDriver: true
    }).start();
    
    if (Platform.OS === 'android') {
      try {
        Vibration.vibrate(100);
      } catch (e) {}
    }
    
    return () => {
      scaleAnim.stopAnimation();
    };
  }, []);

  const getRematchStats = () => {
    if (firebase && firebase.currentRoom) {
      const players = firebase?.players || {};
      const totalPlayers = Object.keys(players).length;
      
      let yesCount = 0;
      let totalVotes = 0;
      
      Object.entries(players).forEach(([playerId, player]) => {
        if (player.rematchVote !== undefined) {
          totalVotes++;
          if (player.rematchVote === true) {
            yesCount++;
          }
        }
      });
      
      const stats = {
        yesVotes: yesCount,
        totalVotes: totalVotes,
        requiredPlayers: totalPlayers,
        votingProgress: totalPlayers > 0 ? totalVotes / totalPlayers : 0
      };
      
      return stats;
    } else {
      return {
        yesVotes: 0,
        totalVotes: 0,
        requiredPlayers: 1,
        votingProgress: 0
      };
    }
  };
  
  const { yesVotes, totalVotes, requiredPlayers, votingProgress } = getRematchStats();
  
  const handleRematchVote = async (wantsRematch) => {
    if (Platform.OS === 'android') {
      try {
        Vibration.vibrate(50);
      } catch (e) {}
    }
    
    if (firebase && firebase.currentRoom) {
      try {
        await firebase.updatePlayerData({
          rematchVote: wantsRematch
        });
        
        setTimeout(() => {
          const stats = getRematchStats();
          
          if (stats.totalVotes === stats.requiredPlayers) {
            if (stats.yesVotes === stats.requiredPlayers) {
              handlePlayAgain();
            }
          }
        }, 1000);
        
      } catch (error) {
        console.error('Error updating rematch vote in Firebase:', error);
        Alert.alert('Error', 'Failed to submit vote. Please try again.');
      }
    }
  };

  useEffect(() => {
    if (firebase && firebase.currentRoom && firebase.players) {
      const playersWithVotes = Object.entries(firebase.players).filter(([playerId, player]) => 
        player.rematchVote !== undefined && player.rematchVote !== null
      );
      
      if (playersWithVotes.length > 0) {
        const clearVotesPromises = playersWithVotes.map(([playerId, player]) => {
          return firebase.updatePlayerData({
            rematchVote: null
          }, playerId);
        });
        
        Promise.all(clearVotesPromises).catch(error => {
          console.error('Error clearing stale votes:', error);
        });
      }
    }
  }, []);

  useEffect(() => {
    if (firebase && firebase.currentRoom && firebase.players) {
      const stats = getRematchStats();
      
      if (stats.totalVotes === stats.requiredPlayers) {
        if (stats.yesVotes === stats.requiredPlayers) {
          setTimeout(() => {
            handlePlayAgain();
          }, 2000);
        } else {
          if (Platform.OS === 'android') {
            ToastAndroid.show(
              `Vote complete: ${stats.yesVotes} yes, ${stats.totalVotes - stats.yesVotes} no`, 
              ToastAndroid.LONG
            );
          }
        }
      }
    }
  }, [firebase?.players]);
  
  const handlePlayAgain = async () => {
    try {
      await stopResultsMusic();
      
      if (firebase && firebase.currentRoom) {
        const currentUser = firebase.user;
        const currentGameState = firebase.gameState;
        const currentRoom = firebase.currentRoom;
        
        const isUserHost = 
          firebase.isHost || 
          (currentGameState?.hostId === currentUser?.uid) ||
          (firebase.players && firebase.players[currentUser?.uid]?.isHost);
        
        if (isUserHost) {
          try {
            if (!currentRoom) {
              throw new Error('Room no longer exists');
            }
            
            if (firebase.cleanupFinishedGame && currentGameState?.hostId === currentUser?.uid) {
              await firebase.cleanupFinishedGame();
            }
            
            if (!firebase.currentRoom) {
              throw new Error('Room was cleared during cleanup');
            }
            
            const resetData = {
              gameStatus: 'waiting',
              currentQuestionIndex: 0,
              currentPlayerId: null,
              performingDare: false,
              currentDarePlayerId: null,
              gameData: null,
              finishedAt: null,
              gameFinishing: false,
              answers: null,
              currentDare: null,
              dareVotes: null
            };
            
            const updateSuccess = await firebase.updateGameState(resetData);
            if (!updateSuccess) {
              throw new Error('Failed to update game state');
            }
            
            const playerPromises = Object.keys(firebase.players || {}).map(async (playerId) => {
              try {
                return await firebase.updatePlayerData({
                  score: 0,
                  ready: false,
                  rematchVote: null,
                }, playerId);
              } catch (error) {
                console.error(`Error resetting player ${playerId}:`, error);
                return false;
              }
            });
            
            await Promise.all(playerPromises);
            
            setTimeout(() => {
              navigation.reset({
                index: 0,
                routes: [{
                  name: 'LobbyScreen',
                  params: {
                    isHost: true,
                    roomCode: currentRoom,
                    isRematch: true,
                    fromResults: true
                  }
                }]
              });
            }, 500);
            
          } catch (error) {
            console.error('Error resetting game in Firebase:', error);
            
            Alert.alert(
              'Error', 
              'Failed to reset game. Returning to home screen.',
              [
                { 
                  text: 'OK', 
                  onPress: () => handleReturnHome() 
                }
              ]
            );
          }
        } else {
          setTimeout(() => {
            navigation.reset({
              index: 0,
              routes: [{
                name: 'LobbyScreen',
                params: {
                  isHost: false,
                  roomCode: currentRoom,
                  isRematch: true,
                  fromResults: true
                }
              }]
            });
          }, 1000);
        }
      } else {
        await hardReset();
        navigation.navigate('Home');
      }
    } catch (error) {
      console.error('Error in rematch process:', error);
      Alert.alert(
        'Error', 
        'Failed to start rematch. Returning to home.',
        [
          { 
            text: 'OK', 
            onPress: () => handleReturnHome() 
          }
        ]
      );
    }
  };

  const handleReturnHome = async () => {
    try {
      await stopResultsMusic();
      
      if (firebase?.forceCleanup) {
        await firebase.forceCleanup();
      }
      
      if (firebase && firebase.currentRoom) {
        try {
          await firebase.updateGameState({
            gameStatus: 'finished',
            finishedAt: new Date().toISOString()
          });
          
          if (firebase && !firebase.isHost) {
            await firebase.leaveRoom();
          }
        } catch (error) {
          console.error('Error updating game state in Firebase:', error);
        }
      }
      
      if (isMultiplayer) {
        await hardReset();
        
        navigation.reset({
          index: 0,
          routes: [{ name: 'Home' }],
        });
      } else {
        let playerNames = [];
        
        if (playerData && playerData.length > 0) {
          for (const player of playerData) {
            let playerName = null;
            
            if (player.player) playerName = player.player;
            else if (player.name) playerName = player.name;
            else if (player.playerName) playerName = player.playerName;
            
            if (playerName && typeof playerName === 'string' && playerName.trim()) {
              playerNames.push(playerName.trim());
            }
          }
        }
        
        if (playerNames.length > 0) {
          setPlayers(playerNames);
          await resetGame({ resetQuestions: true, resetPlayers: false });
        } else {
          await hardReset();
        }
        
        navigation.reset({
          index: 0,
          routes: [{ 
            name: 'Home',
            params: {
              playersTransferred: playerNames.length > 0,
              playerCount: playerNames.length
            }
          }],
        });
      }
    } catch (error) {
      console.error('Error returning to home:', error);
      await hardReset();
      navigation.navigate('Home');
    }
  };

  const sortedPlayers = [...(playerData || [])].sort((a, b) => b.score - a.score);

  const getButtonStyles = () => {
    const playerCount = sortedPlayers.length;
    const isMultiplePlayerView = playerCount > 2;
    
    const basePadding = isMultiplePlayerView ? 
      (Platform.OS === 'android' ? 8 : 10) : 
      (Platform.OS === 'android' ? 10 : 12);
    
    const fontSize = isMultiplePlayerView ? 
      (Platform.OS === 'android' ? 14 : 16) : 
      (Platform.OS === 'android' ? 16 : 18);
      
    return {
      button: {
        ...styles.button,
        padding: basePadding,
      },
      buttonText: {
        ...styles.buttonText,
        fontSize: fontSize,
      }
    };
  };

  const renderShareButton = () => {
    const playerCount = sortedPlayers.length;
    const isMultiplePlayerView = playerCount > 2;
    
    const shareButtonStyles = {
      padding: isMultiplePlayerView ? 
        (Platform.OS === 'ios' ? 10 : 8) : 
        (Platform.OS === 'ios' ? 12 : 10),
      fontSize: isMultiplePlayerView ? 14 : 16,
    };
    
    return (
      <Animatable.View
        animation="pulse"
        iterationCount={3}
        duration={Platform.OS === 'android' ? 2000 : 2500}
      >
        <TouchableOpacity 
          style={styles.shareButton}
          onPress={handleShareResults}
          activeOpacity={0.7}
        >
          <LinearGradient
            colors={['#0088cc', '#005580']}
            style={[styles.shareGradient, { padding: shareButtonStyles.padding }]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <View style={styles.shareContent}>
              <Ionicons name="share-social" size={isMultiplePlayerView ? 20 : 24} color="#FFFFFF" />
              <Text style={[styles.shareButtonText, { fontSize: shareButtonStyles.fontSize }]}>Share Results</Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </Animatable.View>
    );
  };

  const renderButton = (onPress, style, text, voteCount = null) => {
    const dynamicStyles = getButtonStyles();
    
    if (Platform.OS === 'android') {
      return (
        <View style={[styles.buttonWrapper, style]}>
          <TouchableNativeFeedback
            onPress={onPress}
            background={TouchableNativeFeedback.Ripple('#FFFFFF', false)}
          >
            <View style={[dynamicStyles.button, style, styles.buttonAndroid]}>
              <Text style={[dynamicStyles.buttonText, styles.buttonTextAndroid]}>{text}</Text>
              {voteCount !== null && (
                <Text style={[styles.voteCount, styles.voteCountAndroid]}>{voteCount}</Text>
              )}
            </View>
          </TouchableNativeFeedback>
        </View>
      );
    }
    
    return (
      <TouchableOpacity 
        style={[dynamicStyles.button, style]} 
        onPress={onPress}
        activeOpacity={0.7}
      >
        <Text style={dynamicStyles.buttonText}>{text}</Text>
        {voteCount !== null && (
          <Text style={styles.voteCount}>{voteCount}</Text>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <ImageBackground 
      source={require('../assets/questionscreen.jpg')} 
      style={styles.fullscreen}
      {...(Platform.OS === 'android' ? { 
        resizeMethod: 'resize',
        resizeMode: 'cover'
      } : {})}
    >
      <View style={styles.container}>
        {__DEV__ && <AuthDebugInfo firebase={firebase} />}
        
        <LevelUpModal 
          visible={showLevelUpModal}
          levelInfo={levelInfo}
          onClose={() => setShowLevelUpModal(false)}
        />

        <View style={styles.podiumContainer}>
          {sortedPlayers.map((player, index) => {
            const isWinner = index === 0;
            const isRunnerUp = index === 1;
            const isThird = index === 2;
            const podiumStyles = getPodiumStyles(index, sortedPlayers.length);
            
            const animationDuration = Platform.OS === 'android' ? 800 : 1000;
            const pulseDuration = Platform.OS === 'android' ? 1200 : 1500;
            
            return (
              <Animatable.View
                key={`${player.player || player.name}-${index}`}
                animation={isWinner ? "bounceIn" : "fadeInUp"}
                delay={index * (Platform.OS === 'android' ? 150 : 200)}
                duration={animationDuration}
                style={{ transform: [{ scale: podiumStyles.scale }] }}
              >
                <LinearGradient
                  colors={isWinner 
                    ? ['#ffd700', '#ff8c00', '#ffd700'] 
                    : isRunnerUp 
                      ? ['#E8E8E8', '#C0C0C0', '#E8E8E8']
                      : isThird 
                        ? ['#CD7F32', '#8B4513', '#CD7F32']
                        : ['#282828', '#484848', '#282828']}
                  style={[
                    styles.playerContainer, 
                    {
                      minHeight: podiumStyles.minHeight,
                      marginVertical: podiumStyles.marginVertical,
                      padding: podiumStyles.padding,
                    },
                    isWinner && styles.winnerContainer,
                    Platform.OS === 'android' && styles.playerContainerAndroid,
                    Platform.OS === 'android' && isWinner && styles.winnerContainerAndroid
                  ]}
                  start={{x: 0, y: 0}}
                  end={{x: 1, y: 0}}
                >
                  {isWinner && <FloatingStars />}
                  
                  <View style={styles.rankContainer}>
                  <Text style={[
                        styles.rankText,
                        { fontSize: podiumStyles.fontSize },
                        isWinner && styles.winnerRank,
                        Platform.OS === 'android' && styles.rankTextAndroid,
                        Platform.OS === 'android' && isWinner && styles.winnerRankAndroid
                      ]}>
                        #{index + 1}
                      </Text>
                      {isWinner && (
                        <Animatable.View 
                          animation="swing" 
                          iterationCount="infinite" 
                          duration={pulseDuration}
                          style={styles.trophyContainer}
                        >
                          <Ionicons name="trophy" size={CROWN_SIZE} color="#FFD700" />
                        </Animatable.View>
                      )}
                    </View>

                    <View style={styles.playerInfo}>
                      <Text style={[
                        styles.playerName, 
                        { fontSize: podiumStyles.fontSize },
                        isWinner && styles.winnerText,
                        Platform.OS === 'android' && styles.playerNameAndroid,
                        Platform.OS === 'android' && isWinner && styles.winnerTextAndroid
                      ]}>
                        {player.player || player.name}
                        {isWinner && ' 👑'}
                      </Text>
                      <Animatable.Text 
                        style={[
                          styles.playerScore, 
                          { fontSize: podiumStyles.scoreSize },
                          isWinner && styles.winnerScore,
                          Platform.OS === 'android' && styles.playerScoreAndroid,
                          Platform.OS === 'android' && isWinner && styles.winnerScoreAndroid
                        ]}
                        animation={isWinner ? "flash" : "fadeIn"}
                        iterationCount={isWinner ? "infinite" : 1}
                        duration={pulseDuration}
                      >
                        {formatNumber(player.score)} pts
                      </Animatable.Text>
                    </View>

                    {isWinner && (
                      <Animatable.View 
                        style={[
                          styles.winnerBadge,
                          Platform.OS === 'android' && styles.winnerBadgeAndroid
                        ]}
                        animation="pulse" 
                        easing="ease-out" 
                        iterationCount="infinite"
                        duration={pulseDuration}
                      >
                        <Text style={[
                          styles.winnerBadgeText,
                          Platform.OS === 'android' && styles.winnerBadgeTextAndroid
                        ]}>CHAMPION!</Text>
                      </Animatable.View>
                    )}
                  </LinearGradient>
                </Animatable.View>
              );
            })}

            {firebase.isAuthenticated && xpResult && newLevelData && (
              <XPGainDisplay 
                xpResult={xpResult}
                levelData={newLevelData}
                gameResult={{ packName: getPackName(packStats, route.params) }}
                isMultiplayer={isMultiplayer}
                playerCount={playerData.length}
              />
            )}
          </View>
          
          <Animatable.View 
            style={[
              styles.buttonContainer,
              Platform.OS === 'android' && styles.buttonContainerAndroid
            ]}
            animation="bounceIn"
            delay={Platform.OS === 'android' ? 500 : 700}
          >
            {renderShareButton()}
            
            {isMultiplayer ? (
              <>
                {showRematchOption && firebase && firebase.currentRoom ? (
                  <>
                    {renderButton(
                      () => handleRematchVote(true),
                      styles.playAgainButton,
                      "Vote: Play Again",
                      `${yesVotes}/${requiredPlayers}`
                    )}
                    
                    {renderButton(
                      handleReturnHome,
                      styles.returnButton,
                      "Return Home"
                    )}
                    
                    {yesVotes > 0 && (
                      <View style={styles.votingProgressContainer}>
                        <View style={[
                          styles.votingProgressBackground,
                          Platform.OS === 'android' && styles.votingProgressBackgroundAndroid
                        ]}>
                          <View 
                             style={[
                              styles.votingProgressFill,
                              { width: `${(yesVotes / requiredPlayers) * 100}%` },
                              Platform.OS === 'android' && styles.votingProgressFillAndroid
                            ]} 
                          />
                        </View>
                        <Text style={[
                          styles.votingText,
                          Platform.OS === 'android' && styles.votingTextAndroid
                        ]}>
                          Rematch Votes: {yesVotes} of {requiredPlayers} want to play again
                        </Text>
                        {yesVotes === requiredPlayers && (
                          <Text style={[
                            styles.votingText,
                            { color: '#4CAF50', fontWeight: 'bold' },
                            Platform.OS === 'android' && styles.votingTextAndroid
                          ]}>
                            🎉 Unanimous YES! Returning to lobby...
                          </Text>
                        )}
                      </View>
                    )}
                  </>
                ) : (
                  <>
                    {renderButton(
                      handleReturnHome,
                      styles.returnButton,
                      "Return Home"
                    )}
                  </>
                )}
              </>
            ) : (
              <>
                {renderButton(
                  handleReturnHome,
                  styles.returnButton,
                  "Return Home"
                )}
              </>
            )}
          </Animatable.View>
        </View>
      </ImageBackground>
    );
  };

  const styles = StyleSheet.create({
    fullscreen: {
      flex: 1,
      resizeMode: 'cover',
      paddingTop: Platform.OS === 'ios' ? 60 : 40,
    },
    container: {
      flex: 1,
      justifyContent: 'space-between',
      paddingHorizontal: 15,
    },
    
    // Debug styles (remove in production)
    debugContainer: {
      position: 'absolute',
      top: 10,
      left: 10,
      right: 10,
      backgroundColor: 'rgba(0, 0, 0, 0.8)',
      padding: 10,
      borderRadius: 5,
      zIndex: 1000,
    },
    debugTitle: {
      color: '#FFD700',
      fontSize: 14,
      fontWeight: 'bold',
      marginBottom: 5,
    },
    debugText: {
      color: '#FFFFFF',
      fontSize: 12,
      marginBottom: 2,
    },
    
    podiumContainer: {
      flex: 1,
      justifyContent: 'center',
      paddingVertical: 10,
    },
    
    xpGainContainer: {
      marginHorizontal: 10,
      marginTop: 15,
      borderRadius: 15,
      overflow: 'hidden',
      elevation: 6,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.3,
      shadowRadius: 4,
    },
    xpGainGradient: {
      padding: 15,
    },
    xpGainHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },
    xpGainTitle: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: 'bold',
      marginLeft: 6,
    },
    xpGainAmount: {
      color: '#FFFFFF',
      fontSize: 24,
      fontWeight: 'bold',
      textAlign: 'center',
      marginBottom: 8,
    },
    xpGainDescription: {
      color: '#E8F5E8',
      fontSize: 12,
      textAlign: 'center',
      marginBottom: 10,
      fontStyle: 'italic',
    },
    xpBreakdown: {
      alignItems: 'center',
      marginBottom: 12,
    },
    xpBreakdownItem: {
      color: '#E8F5E8',
      fontSize: 12,
      marginVertical: 1,
    },
    levelProgressSection: {
      marginTop: 8,
    },
    levelProgressHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    levelProgressText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: 'bold',
    },
    levelProgressXP: {
      color: '#E8F5E8',
      fontSize: 12,
    },
    xpProgressContainer: {
      width: '100%',
    },
    xpProgressBackground: {
      height: 8,
      backgroundColor: 'rgba(255, 255, 255, 0.3)',
      borderRadius: 4,
      overflow: 'hidden',
      position: 'relative',
    },
    xpProgressFill: {
      height: '100%',
      backgroundColor: '#81C784',
      position: 'absolute',
      left: 0,
      borderRadius: 4,
    },
    xpProgressGain: {
      height: '100%',
      backgroundColor: '#FFC107',
      position: 'absolute',
      left: 0,
      borderRadius: 4,
    },
    
    levelUpOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.8)',
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 1000,
    },
    levelUpModal: {
      backgroundColor: '#FFD700',
      padding: 30,
      borderRadius: 20,
      alignItems: 'center',
      elevation: 20,
      shadowColor: '#FFD700',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.8,
      shadowRadius: 20,
    },
    levelUpTitle: {
      fontSize: 28,
      fontWeight: 'bold',
      color: '#000',
      marginBottom: 10,
    },
    levelUpBadge: {
      fontSize: 48,
      marginBottom: 10,
    },
    levelUpLevel: {
      fontSize: 24,
      fontWeight: 'bold',
      color: '#000',
      marginBottom: 5,
    },
    levelUpSubtitle: {
      fontSize: 16,
      color: '#333',
      textAlign: 'center',
    },
    
    playerContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      marginHorizontal: 10,
      borderRadius: 25,
      marginBottom: 12,
      elevation: 8,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 5,
      borderWidth: 2,
      borderColor: 'rgba(255,255,255,0.2)',
      overflow: 'hidden',
    },
    playerContainerAndroid: {
      borderWidth: 1.5,
      shadowColor: undefined,
      shadowOffset: undefined,
      shadowOpacity: undefined,
      shadowRadius: undefined,
      elevation: 6,
    },
    winnerContainer: {
      borderWidth: 3,
      borderColor: '#FFD700',
      shadowColor: '#FFD700',
      shadowOpacity: 0.6,
      shadowRadius: 15,
    },
    winnerContainerAndroid: {
      borderWidth: 2,
      shadowColor: undefined,
      shadowOffset: undefined,
      shadowOpacity: undefined,
      shadowRadius: undefined,
      elevation: 10,
    },
    rankContainer: {
      width: 60,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rankText: {
      fontWeight: 'bold',
      color: '#FFFFFF',
      textShadowColor: 'rgba(0, 0, 0, 0.5)',
      textShadowOffset: { width: 2, height: 2 },
      textShadowRadius: 4,
    },
    rankTextAndroid: {
      fontWeight: '700',
      textShadowColor: undefined,
      textShadowOffset: undefined,
      textShadowRadius: undefined,
      elevation: 4,
    },
    winnerRank: {
      color: '#FFD700',
      textShadowColor: '#000',
      textShadowRadius: 10,
    },
    winnerRankAndroid: {
      textShadowColor: undefined,
      textShadowOffset: undefined,
      textShadowRadius: undefined,
      elevation: 6,
    },
    playerInfo: {
      flex: 1,
      marginLeft: 10,
      marginRight: 10,
    },
    playerName: {
      fontWeight: 'bold',
      color: '#FFFFFF',
      textShadowColor: 'rgba(0, 0, 0, 0.75)',
      textShadowOffset: { width: -1, height: 1 },
      textShadowRadius: 10,
    },
    playerNameAndroid: {
      fontWeight: '700',
      textShadowColor: undefined,
      textShadowOffset: undefined,
      textShadowRadius: undefined,
      elevation: 4,
    },
    playerScore: {
      color: '#00FF00',
      marginTop: 4,
      fontWeight: 'bold',
      textShadowColor: 'rgba(0, 0, 0, 0.5)',
      textShadowOffset: { width: 1, height: 1 },
      textShadowRadius: 3,
    },
    playerScoreAndroid: {
      fontWeight: '700',
      marginTop: 3,
      textShadowColor: undefined,
      textShadowOffset: undefined,
      textShadowRadius: undefined,
      elevation: 3,
    },
    winnerText: {
      color: '#FFFFFF',
    },
    winnerTextAndroid: {},
    winnerScore: {
      color: '#00FF00',
    },
    winnerScoreAndroid: {},
    winnerBadge: {
      backgroundColor: '#FFD700',
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 15,
      elevation: 8,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 7,
      transform: [{ rotate: '10deg' }],
    },
    winnerBadgeAndroid: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 12,
      shadowColor: undefined,
      shadowOffset: undefined,
      shadowOpacity: undefined,
      shadowRadius: undefined,
      elevation: 10,
    },
    winnerBadgeText: {
      color: '#000000',
      fontWeight: 'bold',
      fontSize: 12,
    },
    winnerBadgeTextAndroid: {
      fontSize: 11,
      fontWeight: '700',
    },
    buttonContainer: {
      padding: 15,
      paddingBottom: Platform.OS === 'ios' ? 30 : 15,
      paddingTop: 10,
    },
    buttonContainerAndroid: {
      padding: 12,
      paddingTop: 8,
      paddingBottom: 50,
    },
    buttonWrapper: {
      borderRadius: 20,
      marginBottom: 8,
      overflow: 'hidden',
    },
    button: {
      padding: 12,
      borderRadius: 20,
      justifyContent: 'center',
      alignItems: 'center',
      elevation: 6,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.25,
      shadowRadius: 4,
      borderWidth: 2,
      marginBottom: 8,
      minHeight: 50,
    },
    buttonAndroid: {
      padding: 12,
      borderRadius: 0,
      marginBottom: 0,
      borderWidth: 1.5,
      shadowColor: undefined,
      shadowOffset: undefined,
      shadowOpacity: undefined,
      shadowRadius: undefined,
      elevation: 5,
      minHeight: 48,
    },
    playAgainButton: {
      backgroundColor: '#FFD700',
      borderColor: '#FFA500',
    },
    returnButton: {
      backgroundColor: '#4682B4',
      borderColor: '#1E90FF',
    },
    rematchButton: {
      backgroundColor: '#4CAF50',
      borderColor: '#2E7D32',
    },
    buttonText: {
      color: '#000000',
      fontSize: 18,
      fontWeight: 'bold',
      textShadowColor: 'rgba(255, 255, 255, 0.5)',
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 5,
      textAlign: 'center',
    },
    buttonTextAndroid: {
      fontSize: 16,
      fontWeight: '700',
      textShadowColor: undefined,
      textShadowOffset: undefined,
      textShadowRadius: undefined,
      elevation: 3,
    },
    voteCount: {
      color: '#FFFFFF',
      fontSize: 14,
      marginTop: 4,
      textShadowColor: 'rgba(0, 0, 0, 0.5)',
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 2,
    },
    voteCountAndroid: {
      fontSize: 12,
      marginTop: 3,
      textShadowColor: undefined,
      textShadowOffset: undefined,
      textShadowRadius: undefined,
      elevation: 2,
    },
    votingProgressContainer: {
      width: '100%',
      alignItems: 'center',
      marginTop: 8,
    },
    votingProgressBackground: {
      width: '100%',
      height: 8,
      backgroundColor: 'rgba(255, 255, 255, 0.2)',
      borderRadius: 4,
      overflow: 'hidden',
    },
    votingProgressBackgroundAndroid: {
      height: 6,
      borderRadius: 3,
    },
    votingProgressFill: {
      height: '100%',
      backgroundColor: '#FFD700',
    },
    votingProgressFillAndroid: {
      backgroundColor: '#FFC107',
    },
    votingText: {
      color: '#FFFFFF',
      fontSize: 12,
      marginTop: 4,
      fontStyle: 'italic',
    },
    votingTextAndroid: {
      fontSize: 11,
      marginTop: 3,
    },
    starsContainer: {
      position: 'absolute',
      top: -30,
      left: -50,
      right: -50,
      bottom: -30,
      zIndex: 2,
      pointerEvents: 'none',
    },
    star: {
      position: 'absolute',
      zIndex: 2,
      top: '50%',
      left: '50%',
    },
    trophyContainer: {
      marginTop: 3,
    },
    shareButton: {
      width: '100%',
      borderRadius: 20,
      overflow: 'hidden',
      marginBottom: 12,
      elevation: 4,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 3,
    },
    shareGradient: {
      width: '100%',
      padding: Platform.OS === 'ios' ? 12 : 10,
    },
    shareContent: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    shareButtonText: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: 'bold',
      marginLeft: 8,
      textShadowColor: 'rgba(0, 0, 0, 0.3)',
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 2,
    },
  });

export default ResultsScreen;
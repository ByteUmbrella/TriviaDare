import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ImageBackground,
  StyleSheet,
  ScrollView,
  Modal,
  Animated,
  Dimensions,
  Platform,
  KeyboardAvoidingView,
  TouchableWithoutFeedback,
  Alert,
  BackHandler,
  ToastAndroid,
  TouchableNativeFeedback,
  Keyboard,
  ActivityIndicator,
  Easing,
  Pressable,
  Vibration,
  StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGame } from '../Context/GameContext';
import PopUpAlert from '../Context/PopUpAlert';
import AchievementModal, { 
  ACHIEVEMENTS_DATA, 
  loadAchievements, 
  saveAchievements, 
  unlockAchievement,
  getUnacknowledgedCount
} from '../Context/AchievementModal';
import { achievementTracker } from '../Context/AchievementTracker';
import Icon from 'react-native-vector-icons/FontAwesome';
import SettingsContent from '../Context/Settings';
import { useSettings } from '../Context/Settings';
import { Audio } from 'expo-av';
import { Asset } from 'expo-asset';
import triviaPacks from '../Context/triviaPacks';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import StoreScreen from '../Context/StoreScreen';
import { useFirebase } from '../Context/multiplayer/FirebaseContext';
import { signInAnonymously } from 'firebase/auth';
import { auth } from '../config/firebaseConfig';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LeaderboardRewards } from '../config/LeaderboardRewards';

import { useTheme } from '../Context/Holiday/ThemeContext';
import { HalloweenDecorations } from '../Context/Holiday/HalloweenComponents';
import { ChristmasDecorations } from '../Context/Holiday/ChristmasComponents';
import { ValentinesDecorations } from '../Context/Holiday/ValentinesComponents';
import { SummerDecorations } from '../Context/Holiday/SummerComponents';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const getDeviceType = () => {
  const aspectRatio = SCREEN_HEIGHT / SCREEN_WIDTH;
  
  if (Platform.OS === 'ios') {
    if ((SCREEN_WIDTH >= 768 && SCREEN_HEIGHT >= 1024) || aspectRatio < 1.6) {
      return 'tablet';
    }
  } else {
    if (SCREEN_WIDTH >= 600 || aspectRatio < 1.6) {
      return 'tablet';
    }
  }
  
  return 'phone';
};

const isTablet = () => getDeviceType() === 'tablet';

const getScreenScale = () => {
  if (isTablet()) {
    return 'large';
  } else if (SCREEN_HEIGHT < 600 || SCREEN_WIDTH < 350) {
    return 'small';
  } else if (SCREEN_HEIGHT < 700) {
    return 'medium';
  }
  return 'normal';
};

const isAndroidExpoGo = () => {
  return Platform.OS === 'android';
};

const responsiveFontAndroid = (phoneSize) => {
  if (isAndroidExpoGo()) {
    return Math.round(phoneSize * 0.65);
  }
  
  const scale = getScreenScale();
  switch (scale) {
    case 'large': return Math.round(phoneSize * 1.3);
    case 'small': return Math.round(phoneSize * 0.85);
    case 'medium': return Math.round(phoneSize * 0.95);
    default: return phoneSize;
  }
};

const responsiveSpacingAndroid = (phoneSize) => {
  if (isAndroidExpoGo()) {
    return Math.round(phoneSize * 0.6);
  }
  
  const scale = getScreenScale();
  switch (scale) {
    case 'large': return Math.round(phoneSize * 1.4);
    case 'small': return Math.round(phoneSize * 0.8);
    case 'medium': return Math.round(phoneSize * 0.9);
    default: return phoneSize;
  }
};

const responsiveSizeAndroid = (phoneSize) => {
  if (isAndroidExpoGo()) {
    return Math.round(phoneSize * 0.7);
  }
  
  const scale = getScreenScale();
  switch (scale) {
    case 'large': return Math.round(phoneSize * 1.25);
    case 'small': return Math.round(phoneSize * 0.8);
    case 'medium': return Math.round(phoneSize * 0.9);
    default: return phoneSize;
  }
};

const responsiveFont = (phoneSize) => {
  const scale = getScreenScale();
  switch (scale) {
    case 'large': return Math.round(phoneSize * 1.3);
    case 'small': return Math.round(phoneSize * 0.85);
    case 'medium': return Math.round(phoneSize * 0.95);
    default: return phoneSize;
  }
};

const responsiveSpacing = (phoneSize) => {
  const scale = getScreenScale();
  switch (scale) {
    case 'large': return Math.round(phoneSize * 1.4);
    case 'small': return Math.round(phoneSize * 0.8);
    case 'medium': return Math.round(phoneSize * 0.9);
    default: return phoneSize;
  }
};

const responsiveSize = (phoneSize) => {
  const scale = getScreenScale();
  switch (scale) {
    case 'large': return Math.round(phoneSize * 1.25);
    case 'small': return Math.round(phoneSize * 0.8);
    case 'medium': return Math.round(phoneSize * 0.9);
    default: return phoneSize;
  }
};

const getPlatformResponsiveFont = (phoneSize) => {
  return Platform.OS === 'android' ? responsiveFontAndroid(phoneSize) : responsiveFont(phoneSize);
};

const getPlatformResponsiveSpacing = (phoneSize) => {
  return Platform.OS === 'android' ? responsiveSpacingAndroid(phoneSize) : responsiveSpacing(phoneSize);
};

const getPlatformResponsiveSize = (phoneSize) => {
  return Platform.OS === 'android' ? responsiveSizeAndroid(phoneSize) : responsiveSize(phoneSize);
};

const getHeaderIconSize = (baseSize) => {
  if (Platform.OS === 'android') {
    return Math.round(baseSize * 1.2);
  }
  return getPlatformResponsiveSize(baseSize);
};

const responsiveModalFont = (phoneSize) => {
  const scale = getScreenScale();
  switch (scale) {
    case 'large': return Math.round(phoneSize * 1.2);
    case 'small': return Math.round(phoneSize * 0.75);
    case 'medium': return Math.round(phoneSize * 0.9);
    default: return phoneSize;
  }
};

const responsiveModalSpacing = (phoneSize) => {
  const scale = getScreenScale();
  switch (scale) {
    case 'large': return Math.round(phoneSize * 1.3);
    case 'small': return Math.round(phoneSize * 0.65);
    case 'medium': return Math.round(phoneSize * 0.85);
    default: return phoneSize;
  }
};

const responsiveModalSize = (phoneSize) => {
  const scale = getScreenScale();
  switch (scale) {
    case 'large': return Math.round(phoneSize * 1.2);
    case 'small': return Math.round(phoneSize * 0.7);
    case 'medium': return Math.round(phoneSize * 0.85);
    default: return phoneSize;
  }
};

const getEmptyStateHeight = () => {
  const scale = getScreenScale();
  const baseHeight = 120;
  
  switch (scale) {
    case 'large': return Math.round(baseHeight * 1.0);
    case 'small': return Math.min(Math.round(baseHeight * 0.5), SCREEN_HEIGHT * 0.15);
    case 'medium': return Math.min(Math.round(baseHeight * 0.65), SCREEN_HEIGHT * 0.18);
    default: return Math.min(Math.round(baseHeight * 0.75), SCREEN_HEIGHT * 0.2);
  }
};

const MAX_PLAYERS = 6;

class PlayerListErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('PlayerList error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={{ padding: 20, alignItems: 'center' }}>
          <Text style={{ color: '#FFD700', fontSize: 18, textAlign: 'center' }}>
            Something went wrong with the player list. Please restart the app.
          </Text>
        </View>
      );
    }

    return this.props.children;
  }
}

const ImPlayingButton = ({ 
  players, 
  onAddPlayer, 
  userProfile, 
  isAuthenticated, 
  maxPlayers = MAX_PLAYERS,
  getEffectiveVolume 
}) => {
  const [currentPosition, setCurrentPosition] = useState(0);
  const [isPressed, setIsPressed] = useState(false);
  const mountedRef = useRef(true);
  
  const userNickname = userProfile?.profile?.nickname || userProfile?.username;
  const isUserAlreadyPlaying = userNickname && players.includes(userNickname);
  
  const availableSlots = maxPlayers - players.length;
  
  const shouldShow = isAuthenticated && 
                    !isUserAlreadyPlaying && 
                    availableSlots > 0 && 
                    !isPressed;

  useEffect(() => {
    if (!shouldShow) return;

    let newPosition = 0;
    for (let i = 0; i < maxPlayers; i++) {
      if (i >= players.length) {
        newPosition = i;
        break;
      }
    }
    setCurrentPosition(newPosition);
  }, [players.length, shouldShow, maxPlayers]);


  const handlePress = async () => {
    if (!userNickname || isPressed) return;
    
    setIsPressed(true);

    onAddPlayer(userNickname);
    

    if (Platform.OS === 'android') {
      try {
        ToastAndroid.show(`${userNickname} joined the game!`, ToastAndroid.SHORT);
      } catch (error) {
        console.error('Error showing toast:', error);
      }
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (isUserAlreadyPlaying || availableSlots <= 0) {
      setIsPressed(false);
    } else {
      setIsPressed(false);
    }
  }, [players.length, isUserAlreadyPlaying, availableSlots]);

  if (!shouldShow) {
    return null;
  }

  const itemHeight = Platform.OS === 'android' ? 40 : (isTablet() ? getPlatformResponsiveSize(64) : 44);
  const itemSpacing = getPlatformResponsiveSpacing(4);
  const topPosition = currentPosition * (itemHeight + (itemSpacing * 2)) + 15;

  return (
    <View style={styles.imPlayingButtonContainer}>
      <View 
        style={[
          styles.imPlayingButtonSimple,
          {
            top: topPosition
          }
        ]}
      >
        <TouchableOpacity
          onPress={handlePress}
          activeOpacity={0.7}
          style={styles.imPlayingTouchable}
        >
          <View style={styles.imPlayingContent}>
            <Icon name="hand-paper-o" size={getPlatformResponsiveSize(14)} color="#FFFFFF" />
            <Text style={styles.imPlayingText}>I'm Playing!</Text>
            <Text style={styles.imPlayingSubtext}>Slot {currentPosition + 1}</Text>
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const ProfileReminderText = ({ isAuthenticated }) => {
  const { getStyle, getColor } = useTheme();
  
  if (isAuthenticated) {
    return null;
  }

  return (
    <View style={styles.profileReminderContainer}>
      <Text style={[
        styles.profileReminderText,
        { color: getColor('rgba(255, 215, 0, 0.8)', 'rgba(255, 179, 71, 0.8)') }
      ]}>
        💡 Create a profile to track your XP and progress!
      </Text>
    </View>
  );
};

const InfoIcon = ({ onPress }) => {
  const scale = useRef(new Animated.Value(1)).current;
  const { getColor } = useTheme();
  
  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scale, {
        toValue: 0.8,
        duration: Platform.OS === 'android' ? 70 : 100,
        useNativeDriver: true
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: Platform.OS === 'android' ? 70 : 100,
        useNativeDriver: true
      })
    ]).start();
    
    if (Platform.OS === 'android') {
      try {
        ToastAndroid.showWithGravity('Info', ToastAndroid.SHORT, ToastAndroid.BOTTOM);
      } catch (error) {
        console.error('Error showing toast:', error);
      }
    }
    
    onPress();
  };

  if (Platform.OS === 'android') {
    return (
      <Animated.View style={{ transform: [{ scale }] }}>
        <View style={{ borderRadius: getPlatformResponsiveSize(20), overflow: 'hidden' }}>
          <TouchableNativeFeedback
            onPress={handlePress}
            background={TouchableNativeFeedback.Ripple('rgba(255,255,255,0.2)', true)}
          >
            <View style={[styles.infoButton, { padding: getPlatformResponsiveSpacing(12) }]}>
              <Icon name="info-circle" size={getPlatformResponsiveSize(25)} color="white" />
            </View>
          </TouchableNativeFeedback>
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity 
        onPress={handlePress}
        style={styles.infoButton}
      >
        <Icon name="info-circle" size={getPlatformResponsiveSize(25)} color="white" />
      </TouchableOpacity>
    </Animated.View>
  );
};

const chunk = (array, size) => {
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + Math.min(size, array.length - i)));
  }
  return chunks;
};

const AnimatedPlayer = ({ item, onRemove, onSelect, isSelected, style, index, getEffectiveVolume }) => {
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const sparkleAnim = useRef(new Animated.Value(0)).current;
  const { getStyle, getColor } = useTheme();

  const playerSparkles = [
    { x: 10, y: 10 },
    { x: 90, y: 20 },
    { x: 20, y: 80 },
    { x: 85, y: 70 },
  ];

  useEffect(() => {
    if (isSelected) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.05,
            duration: 800,
            useNativeDriver: true
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true
          })
        ])
      ).start();

      Animated.loop(
        Animated.timing(sparkleAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        })
      ).start();
      
    } else {
      pulseAnim.setValue(1);
      sparkleAnim.setValue(0);
    }
  }, [isSelected, pulseAnim, sparkleAnim]);

  const handleRemove = () => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 0.8,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (typeof onRemove === 'function' && typeof item === 'string') {
        onRemove(item);
      }
    });

    if (Platform.OS === 'android') {
      try {
        ToastAndroid.show('Player removed', ToastAndroid.SHORT);
      } catch (error) {
        console.error('Error showing toast:', error);
      }
    }
  };

  const handlePlayerSelect = useCallback(() => {
    if (typeof onSelect === 'function' && typeof item === 'string') {
      onSelect(item);
    }
  }, [onSelect, item]);

  if (typeof item !== 'string') {
    return null;
  }

  const playerNumber = index + 1;
  
  if (Platform.OS === 'android') {
    return (
      <View style={styles.playerItemContainer}>
        <Animated.View 
          style={[
            getStyle(styles.playerItem, 'halloweenPlayerItem'),
            isSelected && getStyle(styles.playerItemSelected, 'halloweenPlayerItemSelected'),
            {
              opacity: fadeAnim,
              transform: [
                { scale: scaleAnim },
                { scale: pulseAnim }
              ],
              overflow: 'hidden',
            }
          ]}
        >
          {isSelected && (
            <>
              <Animated.View
                style={[
                  { position: 'absolute', left: 10, top: 10, opacity: sparkleAnim }
                ]}
              >
                <Text style={{ fontSize: getPlatformResponsiveFont(12), color: getColor('#FFD700', '#FF6B00') }}>✨</Text>
              </Animated.View>
              <Animated.View
                style={[
                  { position: 'absolute', right: 10, top: 10, opacity: sparkleAnim }
                ]}
              >
                <Text style={{ fontSize: getPlatformResponsiveFont(12), color: getColor('#FFD700', '#FF6B00') }}>✨</Text>
              </Animated.View>
            </>
          )}
          
          <TouchableNativeFeedback
            onPress={handlePlayerSelect}
            background={TouchableNativeFeedback.Ripple('rgba(255,255,255,0.2)', false)}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, minHeight: getPlatformResponsiveSize(48) }}>
              <View style={styles.playerNumberBadge}>
                <Text style={styles.playerNumberText}>{playerNumber}</Text>
              </View>
              <Text style={[styles.playerName, style]}>
                {item}
              </Text>
              {isSelected && (
                <TouchableOpacity 
                  onPress={handleRemove}
                  style={[styles.removeButton, { marginLeft: getPlatformResponsiveSpacing(8) }]}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Icon name="times" size={getPlatformResponsiveSize(18)} color="#FFFFFF" />
                </TouchableOpacity>
              )}
            </View>
          </TouchableNativeFeedback>
        </Animated.View>
      </View>
    );
  }
  
  return (
    <TouchableOpacity
      onPress={handlePlayerSelect}
      style={styles.playerItemContainer}
    >
      <Animated.View 
        style={[
          getStyle(styles.playerItem, 'halloweenPlayerItem'),
          isSelected && getStyle(styles.playerItemSelected, 'halloweenPlayerItemSelected'),
          {
            opacity: fadeAnim,
            transform: [
              { scale: scaleAnim },
              { scale: pulseAnim }
            ],
          }
        ]}
      >
        {isSelected && playerSparkles.map((pos, idx) => (
          <Animated.View
            key={idx}
            style={[
              styles.gameShowSparkle,
              {
                left: `${pos.x}%`,
                top: `${pos.y}%`,
                opacity: sparkleAnim,
              },
            ]}
          >
            <Text style={[styles.gameShowSparkleText, { color: getColor('#FFD700', '#FF6B00') }]}>✨</Text>
          </Animated.View>
        ))}
        
        <View style={styles.playerNumberBadge}>
          <Text style={styles.playerNumberText}>{playerNumber}</Text>
        </View>
        <Text style={[styles.playerName, style]}>
          {item}
        </Text>
        {isSelected && (
          <TouchableOpacity 
            onPress={handleRemove}
            style={styles.removeButton}
          >
            <Icon name="times" size={getPlatformResponsiveSize(18)} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </Animated.View>
    </TouchableOpacity>
  );
};

const EnhancedLeaderboardItem = ({ item, index, currentUserId, activeFriendsCount }) => {
  const isCurrentUser = item.userId === currentUserId;
  const isTopThree = item.rank <= 3;
  const rewardsActive = activeFriendsCount >= LeaderboardRewards.MINIMUM_FRIENDS_FOR_REWARDS;
  const { getStyle, getColor } = useTheme();
  
  let potentialXP = 0;
  if (rewardsActive) {
    switch (item.rank) {
      case 1: potentialXP = LeaderboardRewards.XP_REWARDS.FIRST_PLACE; break;
      case 2: potentialXP = LeaderboardRewards.XP_REWARDS.SECOND_PLACE; break;
      case 3: potentialXP = LeaderboardRewards.XP_REWARDS.THIRD_PLACE; break;
      default: potentialXP = LeaderboardRewards.XP_REWARDS.PARTICIPATION; break;
    }
  }

  const getRankDisplay = (rank) => {
    switch (rank) {
      case 1: return { icon: '🥇', color: getColor('#FFD700', '#FF6B00') };
      case 2: return { icon: '🥈', color: '#C0C0C0' };
      case 3: return { icon: '🥉', color: '#CD7F32' };
      default: return { icon: `${rank}`, color: '#FFFFFF' };
    }
  };

  const rankDisplay = getRankDisplay(item.rank);

  return (
    <View style={[
      getStyle(styles.compactLeaderboardItem, 'halloweenLeaderboardItem'),
      isCurrentUser && styles.currentUserItem,
      isTopThree && styles.topThreeItem
    ]}>
      <View style={styles.compactRankContainer}>
        <Text style={[styles.compactRankText, { color: rankDisplay.color }]}>
          {rankDisplay.icon}
        </Text>
      </View>
      
      <View style={styles.compactUserInfoContainer}>
        <Text style={[
          styles.compactUsernameText,
          isCurrentUser && styles.currentUserText
        ]} numberOfLines={1}>
          {item.displayName}
        </Text>
        <View style={styles.compactLevelRow}>
          <Text style={styles.compactLevelText}>
            {item.levelBadge} Lv{item.currentLevel}
          </Text>
          {rewardsActive && potentialXP > 0 && (
            <Text style={styles.compactXpRewardText}>
              +{potentialXP}XP {isTopThree ? '🏆' : '🎮'}
            </Text>
          )}
        </View>
      </View>
      
      <View style={styles.compactStatsContainer}>
        <View style={styles.compactStatColumn}>
          <Text style={[styles.compactStatValue, { color: getColor('#FFD700', '#FF6B00') }]}>{item.weeklyGames || 0}</Text>
          <Text style={styles.compactStatLabel}>Games</Text>
        </View>
        <View style={styles.compactStatColumn}>
          <Text style={[styles.compactStatValue, { color: getColor('#FFD700', '#FF6B00') }]}>{(item.weeklyScore || 0).toLocaleString()}</Text>
          <Text style={styles.compactStatLabel}>Score</Text>
        </View>
      </View>
    </View>
  );
};

const LeaderboardsSection = () => {
  const firebase = useFirebase();
  const { getStyle, getColor, colors } = useTheme();

  const [leaderboardData, setLeaderboardData] = useState([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState(null);
  const [weeklyResetInfo, setWeeklyResetInfo] = useState(null);
  

  const [rewardInfo, setRewardInfo] = useState(null);
  const [lastRewardCheck, setLastRewardCheck] = useState(null);


  const loadLeaderboardData = useCallback(async () => {
    if (!firebase.isAuthenticated) {
      setLeaderboardData([]);
      setLeaderboardLoading(false);
      return;
    }

    try {
      setLeaderboardLoading(true);
      setLeaderboardError(null);
      
      console.log('[HomeScreen] 📊 Loading friends leaderboard...');

      const leaderboard = await firebase.getFriendsLeaderboard({
        includeWeeklyStats: true,
        sortBy: 'weeklyScore',
        limit: 20,
        includeCurrentUser: true
      });

      console.log('[HomeScreen] ✅ Leaderboard loaded:', leaderboard.length, 'entries');
      setLeaderboardData(leaderboard);

      if (leaderboard.length > 0 && firebase.userProfile?.userId) {
        const currentRewardInfo = LeaderboardRewards.checkCurrentUserRewards(
          leaderboard, 
          firebase.userProfile.userId
        );
        setRewardInfo(currentRewardInfo);
        
        console.log('[HomeScreen] 🏆 Current user reward status:', currentRewardInfo);
        
        const weekString = LeaderboardRewards.getCurrentWeekString();
        if (lastRewardCheck !== weekString && currentRewardInfo.eligible && !currentRewardInfo.participationBonus) {
          LeaderboardRewards.showRewardNotification(currentRewardInfo);
          setLastRewardCheck(weekString);
        }
      }
      
    } catch (error) {
      console.error('[HomeScreen] ❌ Error loading leaderboard:', error);
      setLeaderboardError(error.message);
    } finally {
      setLeaderboardLoading(false);
    }
  }, [firebase.isAuthenticated, firebase.getFriendsLeaderboard, firebase.userProfile, lastRewardCheck]);

  const updateWeeklyResetInfo = () => {
    if (firebase.getWeeklyResetInfo) {
      const resetInfo = firebase.getWeeklyResetInfo();
      setWeeklyResetInfo(resetInfo);
    }
  };

  useEffect(() => {
    if (firebase.isAuthenticated && !firebase.friendsLoading) {
      console.log('[HomeScreen] 🚀 Initializing leaderboard...');
      
      loadLeaderboardData();
      updateWeeklyResetInfo();

      if (firebase.checkAndPerformWeeklyReset) {
        firebase.checkAndPerformWeeklyReset()
          .then(async (result) => {
            if (result.success) {
              console.log('[HomeScreen] ✅ Weekly reset check:', result.message || 'Completed');
              
              if (result.message !== 'No reset needed' && leaderboardData.length > 0) {
                console.log('[HomeScreen] 🏆 Attempting to award weekly XP rewards...');
                
                const rewardResult = await LeaderboardRewards.awardWeeklyRewards(
                  leaderboardData,
                  firebase,
                  firebase.userProfile?.userId
                );
                
                if (rewardResult.success) {
                  console.log('[HomeScreen] ✅ Weekly XP rewards awarded!', rewardResult);
                  
                  if (rewardResult.currentUserReward) {
                    LeaderboardRewards.showRewardNotification({
                      eligible: true,
                      ...rewardResult.currentUserReward
                    });
                  }
                } else {
                  console.log('[HomeScreen] ⚠️ XP rewards not awarded:', rewardResult.reason);
                }

                setTimeout(loadLeaderboardData, 1000);
              }
            }
          })
          .catch(error => {
            console.error('[HomeScreen] ❌ Weekly reset error:', error);
          });
      }
    }
  }, [firebase.isAuthenticated, firebase.friendsLoading, loadLeaderboardData]);

  useEffect(() => {
    if (!firebase.isAuthenticated) return;

    const dataInterval = setInterval(() => {
      loadLeaderboardData();
    }, 3600000); 

    const resetInterval = setInterval(() => {
      updateWeeklyResetInfo();
    }, 3600000); 

    return () => {
      clearInterval(dataInterval);
      clearInterval(resetInterval);
    };
  }, [firebase.isAuthenticated, loadLeaderboardData]);

  const handleRetry = () => {
    loadLeaderboardData();
    updateWeeklyResetInfo();
  };


  const renderLeaderboardItem = ({ item, index }) => {

    const activeFriendsCount = leaderboardData.length;

    return (
      <EnhancedLeaderboardItem
        item={item}
        index={index}
        currentUserId={firebase.userProfile?.userId}
        activeFriendsCount={activeFriendsCount}
      />
    );
  };

  const activeFriendsCount = leaderboardData.length;
  const rewardsActive = activeFriendsCount >= LeaderboardRewards.MINIMUM_FRIENDS_FOR_REWARDS;

  return (
    <View style={getStyle(styles.leaderboardsContainer, 'halloweenLeaderboardContainer')}>
      <View style={styles.leaderboardCompactHeader}>
        <Icon name="trophy" size={getPlatformResponsiveSize(20)} color={colors.primary} />
        <Text style={[styles.leaderboardCompactTitle, { color: colors.primary }]}>Friends Leaderboard</Text>
        <Icon name="trophy" size={getPlatformResponsiveSize(20)} color={colors.primary} />
      </View>
      
      <View style={styles.compactStatusContainer}>
        {weeklyResetInfo && (
          <Text style={styles.compactStatusText}>
            Resets Sunday • {weeklyResetInfo.resetText} • {
              rewardsActive 
                ? '🏆 Rewards Active!' 
                : `Need ${LeaderboardRewards.MINIMUM_FRIENDS_FOR_REWARDS - activeFriendsCount} more friends`
            }
          </Text>
        )}
      </View>

      {rewardInfo && rewardInfo.eligible && rewardsActive && (
        <View style={styles.compactRewardPreview}>
          <Text style={styles.compactRewardText}>
            {rewardInfo.participationBonus 
              ? `+${rewardInfo.xpReward} XP for staying active! 🎮`
              : `+${rewardInfo.xpReward} XP for ${rewardInfo.rank}${rewardInfo.rank === 1 ? 'st' : rewardInfo.rank === 2 ? 'nd' : 'rd'} place! 🏆`
            }
          </Text>
        </View>
      )}

      <View style={styles.scrollableLeaderboardContent}>
        {!firebase.isAuthenticated ? (
          <View style={styles.leaderboardPlaceholder}>
            <Icon name="user-plus" size={getPlatformResponsiveSize(40)} color={colors.primary} />
            <Text style={[styles.placeholderTitle, { color: colors.primary }]}>Sign In to Compete!</Text>
            <Text style={styles.placeholderSubtext}>Create an account to see rankings! 🎮</Text>
          </View>
        ) : leaderboardLoading && leaderboardData.length === 0 ? (
          <View style={styles.leaderboardPlaceholder}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.placeholderTitle, { color: colors.primary }]}>Loading Rankings...</Text>
          </View>
        ) : leaderboardError ? (
          <View style={styles.leaderboardPlaceholder}>
            <Icon name="exclamation-triangle" size={getPlatformResponsiveSize(40)} color="#FF6B6B" />
            <Text style={styles.placeholderTitle}>Oops!</Text>
            <Text style={styles.placeholderSubtext}>{leaderboardError}</Text>
            <TouchableOpacity 
              style={[styles.retryButton, { backgroundColor: colors.primary }]}
              onPress={handleRetry}
            >
              <Text style={styles.retryButtonText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : leaderboardData.length === 0 ? (
          <View style={styles.leaderboardPlaceholder}>
            <Icon name="users" size={getPlatformResponsiveSize(40)} color={colors.primary} />
            <Text style={[styles.placeholderTitle, { color: colors.primary }]}>Add Friends!</Text>
            <Text style={styles.placeholderSubtext}>Invite friends to compete! Tap friends button above! 👆</Text>
          </View>
        ) : (
          <FlatList
            data={leaderboardData}
            renderItem={renderLeaderboardItem}
            keyExtractor={item => item.userId}
            style={styles.scrollableLeaderboardList}
            showsVerticalScrollIndicator={true}
            indicatorStyle="white"
            contentContainerStyle={styles.scrollableListContent}
            scrollEnabled={true}
            nestedScrollEnabled={true}
            bounces={Platform.OS === 'ios'}
            overScrollMode={Platform.OS === 'android' ? 'always' : undefined}
            getItemLayout={(data, index) => ({
              length: getPlatformResponsiveSize(55) + getPlatformResponsiveSpacing(4),
              offset: (getPlatformResponsiveSize(55) + getPlatformResponsiveSpacing(4)) * index,
              index,
            })}
            initialNumToRender={6}
            maxToRenderPerBatch={8}
            windowSize={10}
            updateCellsBatchingPeriod={50}
            removeClippedSubviews={Platform.OS === 'android'}
            disableVirtualization={false}
          />
        )}
      </View>
    </View>
  );
};


const HomeScreen = ({ navigation }) => {
  // Get theme functions
  const { 
    isHalloweenMode, 
    getStyle, 
    getColor, 
    getGradient, 
    getText, 
    getIcon,
    colors,
    ThemedStatusBar
  } = useTheme();

  const [newPlayer, setNewPlayer] = useState('');
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [isDaresOnlyWarningVisible, setDaresOnlyWarningVisible] = useState(false);
  
  const [currentMode, setCurrentMode] = useState('single');
  const [isStoreModalVisible, setStoreModalVisible] = useState(false);
  
  const [achievements, setAchievements] = useState(ACHIEVEMENTS_DATA || []);
  const [isAchievementsModalVisible, setAchievementsModalVisible] = useState(false);
  const [achievementTrackerInitialized, setAchievementTrackerInitialized] = useState(false);
  
  const gameContext = useGame();
  const players = gameContext?.players || [];
  const isMounted = useRef(true);
  const setPlayers = gameContext?.setPlayers || (() => {
    console.warn('setPlayers not available');
  });
  
  const [isTriviaModalVisible, setTriviaModalVisible] = useState(false);
  const [isTriviaOnlyModalVisible, setTriviaOnlyModalVisible] = useState(false);
  const [isDareModalVisible, setDareModalVisible] = useState(false);
  const [isSettingsModalVisible, setSettingsModalVisible] = useState(false);
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);
  
  const [isGameModeModalVisible, setGameModeModalVisible] = useState(false);
  
  const [backgroundMusic, setBackgroundMusic] = useState(null);
  const [musicPlayed, setMusicPlayed] = useState(false);
  const { isGloballyMuted, getEffectiveVolume, audioVolume } = useSettings();
  const addButtonScale = useRef(new Animated.Value(1)).current;
  const [isMultiplayerAlertVisible, setMultiplayerAlertVisible] = useState(false);
  const [isPackScreenReady, setPackScreenReady] = useState(false);
  const backgroundMusicRef = useRef(null);
  const [isLoading, setIsLoading] = useState(Platform.OS === 'android');
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleScale = useRef(new Animated.Value(0.8)).current;
  const containerSlideIn = useRef(new Animated.Value(-300)).current;
  const spotlightRotate = useRef(new Animated.Value(0)).current;
  const containerGlow = useRef(new Animated.Value(0)).current;
  const emptyStateY = useRef(new Animated.Value(0)).current;
  const headerSparkleRotation = useRef(new Animated.Value(0)).current;
  const headerSparkleOpacity = useRef(new Animated.Value(0)).current;
  const headerGlowPulse = useRef(new Animated.Value(0)).current;
  const headerLogoFloat = useRef(new Animated.Value(0)).current;
  const headerStageLight1 = useRef(new Animated.Value(0)).current;
  const headerStageLight2 = useRef(new Animated.Value(0)).current;
  const modalSlideUp = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const modalOpacity = useRef(new Animated.Value(0)).current;
  const modalSpotlight = useRef(new Animated.Value(0)).current;
  const modalSparkles = useRef(new Animated.Value(0)).current;
  const curtainLeft = useRef(new Animated.Value(-SCREEN_WIDTH/2)).current;
  const curtainRight = useRef(new Animated.Value(SCREEN_WIDTH/2)).current;
  const unacknowledgedAchievements = getUnacknowledgedCount(achievements || []);
  const firebase = useFirebase();

  const insets = useSafeAreaInsets();

  useEffect(() => {
    const silentFirebaseAuth = async () => {
      try {
        console.log('[HomeScreen] Starting silent Firebase authentication...');
        
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        if (auth.currentUser) {
          console.log('[HomeScreen] ✅ Firebase already authenticated:', auth.currentUser.uid);
          return;
        }
        
        let authAttempts = 0;
        const maxAttempts = 3;
        
        while (authAttempts < maxAttempts) {
          try {
            console.log(`[HomeScreen] Silent auth attempt ${authAttempts + 1}/${maxAttempts}`);
            
            const userCredential = await signInAnonymously(auth);
            console.log('[HomeScreen] ✅ Silent Firebase auth successful:', userCredential.user.uid);
            
            try {
              await AsyncStorage.setItem('silent_firebase_auth', 'true');
              await AsyncStorage.setItem('silent_auth_timestamp', Date.now().toString());
            } catch (storageError) {
              console.log('[HomeScreen] AsyncStorage not available, skipping cache');
            }
            
            break;
            
          } catch (authError) {
            authAttempts++;
            console.log(`[HomeScreen] Silent auth attempt ${authAttempts} failed:`, authError.message);
            
            if (authAttempts >= maxAttempts) {
              console.log('[HomeScreen] ⚠️ Silent auth failed after all attempts - ConnectionScreen will handle fallback');
              break;
            }
            
            const delay = Math.pow(2, authAttempts) * 1000;
            console.log(`[HomeScreen] Retrying silent auth in ${delay}ms...`);
            await new Promise(resolve => setTimeout(resolve, delay));
          }
        }
        
      } catch (error) {
        console.log('[HomeScreen] Silent auth setup error:', error.message);
      }
    };

    silentFirebaseAuth();
  }, []);

  useEffect(() => {
    const initializeAchievementSystem = async () => {
      try {
        console.log('🏆 Initializing Achievement System...');
        
        await achievementTracker.loadStats();
        await achievementTracker.trackNewSession();
        
        console.log('📊 Session tracking initialized');
        
        const loadedAchievements = await loadAchievements();
        setAchievements(loadedAchievements || ACHIEVEMENTS_DATA);
        
        setAchievementTrackerInitialized(true);
        
        console.log('🎯 Achievement system fully initialized');
        
        if (__DEV__) {
          const stats = await achievementTracker.getCurrentStats();
          console.log('📈 Current Achievement Stats:', stats);
        }
        
      } catch (error) {
        console.error('❌ Error initializing achievement system:', error);
        setAchievements(ACHIEVEMENTS_DATA);
        setAchievementTrackerInitialized(true);
      }
    };

    initializeAchievementSystem();
  }, []);

  useEffect(() => {
  if (Platform.OS === 'android') {
    StatusBar.setBarStyle('light-content', true);
    StatusBar.setBackgroundColor(getColor('#000000', '#1a0d00'), true);
    StatusBar.setTranslucent(false);
  }
}, [isHalloweenMode]);

useFocusEffect(
  useCallback(() => {
    if (Platform.OS === 'android') {
      StatusBar.setBarStyle('light-content', true);
      StatusBar.setBackgroundColor(getColor('#000000', '#1a0d00'), true);
      StatusBar.setTranslucent(false);
    }
  }, [isHalloweenMode])
);

  useFocusEffect(
    useCallback(() => {
      const refreshAchievements = async () => {
        try {
          if (achievementTrackerInitialized) {
            const refreshedAchievements = await loadAchievements();
            setAchievements(refreshedAchievements || ACHIEVEMENTS_DATA);
          }
        } catch (error) {
          console.error('Error refreshing achievements:', error);
        }
      };

      refreshAchievements();
    }, [achievementTrackerInitialized])
  );

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        if (isSettingsModalVisible) {
          setSettingsModalVisible(false);
          return true;
        }
        if (isAchievementsModalVisible) {
          setAchievementsModalVisible(false);
          return true;
        }
        if (isStoreModalVisible) {
          setStoreModalVisible(false);
          return true;
        }
        if (isGameModeModalVisible) {
          setGameModeModalVisible(false);
          return true;
        }
        if (isTriviaModalVisible) {
          setTriviaModalVisible(false);
          return true;
        }
        if (isTriviaOnlyModalVisible) {
          setTriviaOnlyModalVisible(false);
          return true;
        }
        if (isDareModalVisible) {
          setDareModalVisible(false);
          return true;
        }
        if (selectedPlayer) {
          setSelectedPlayer(null);
          setNewPlayer('');
          return true;
        }
        
        if (Platform.OS === 'android') {
          Alert.alert(
            'Exit App',
            'Are you sure you want to exit the app?',
            [
              { text: 'Cancel', style: 'cancel' },
              { 
                text: 'Exit', 
                onPress: () => BackHandler.exitApp(),
                style: 'destructive'
              }
            ]
          );
          return true;
        }
        
        return false;
      };

      if (Platform.OS === 'android') {
        BackHandler.addEventListener('hardwareBackPress', onBackPress);
      }

      return () => {
        if (Platform.OS === 'android') {
          BackHandler.removeEventListener('hardwareBackPress', onBackPress);
        }
      };
    }, [isSettingsModalVisible, isAchievementsModalVisible, isStoreModalVisible, isGameModeModalVisible, isTriviaModalVisible, isTriviaOnlyModalVisible, isDareModalVisible, selectedPlayer])
  );

  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener(
      'keyboardDidShow',
      () => {
        setKeyboardVisible(true);
      }
    );
    const keyboardDidHideListener = Keyboard.addListener(
      'keyboardDidHide',
      () => {
        setKeyboardVisible(false);
      }
    );
  
    return () => {
      keyboardDidShowListener.remove();
      keyboardDidHideListener.remove();
    };
  }, []);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  useEffect(() => {
    Animated.loop(
      Animated.timing(spotlightRotate, {
        toValue: 1,
        duration: 20000,
        easing: Easing.linear,
        useNativeDriver: true
      })
    ).start();
    
    Animated.loop(
      Animated.sequence([
        Animated.timing(containerGlow, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: false
        }),
        Animated.timing(containerGlow, {
          toValue: 0,
          duration: 1500,
          useNativeDriver: false
        })
      ])
    ).start();
    
    Animated.loop(
      Animated.sequence([
        Animated.timing(emptyStateY, {
          toValue: -10,
          duration: 1000,
          useNativeDriver: true
        }),
        Animated.timing(emptyStateY, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: true
        })
      ])
    ).start();

    Animated.loop(
      Animated.timing(headerSparkleRotation, {
        toValue: 1,
        duration: 10000,
        useNativeDriver: true,
      })
    ).start();
    
    Animated.loop(
      Animated.sequence([
        Animated.timing(headerSparkleOpacity, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(headerSparkleOpacity, {
          toValue: 0.3,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();
    
    Animated.loop(
      Animated.sequence([
        Animated.timing(headerLogoFloat, {
          toValue: 1,
          duration: 4000,
          useNativeDriver: true,
        }),
        Animated.timing(headerLogoFloat, {
          toValue: 0,
          duration: 4000,
          useNativeDriver: true,
        }),
      ])
    ).start();
    
    Animated.loop(
      Animated.sequence([
        Animated.timing(headerGlowPulse, {
          toValue: 1,
          duration: 3000,
          useNativeDriver: false,
        }),
        Animated.timing(headerGlowPulse, {
          toValue: 0,
          duration: 3000,
          useNativeDriver: false,
        }),
      ])
    ).start();
    
    Animated.loop(
      Animated.sequence([
        Animated.timing(headerStageLight1, {
          toValue: 0.8,
          duration: 3000,
          useNativeDriver: true,
        }),
        Animated.timing(headerStageLight1, {
          toValue: 0.2,
          duration: 3000,
          useNativeDriver: true,
        }),
      ])
    ).start();
    
    Animated.loop(
      Animated.sequence([
        Animated.timing(headerStageLight2, {
          toValue: 0.6,
          duration: 4000,
          useNativeDriver: true,
        }),
        Animated.timing(headerStageLight2, {
          toValue: 0.1,
          duration: 4000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const handleMultiplayerAccess = async () => {
    if (Platform.OS === 'android') {
      Keyboard.dismiss();
    }
    
    await new Promise(resolve => setTimeout(resolve, 100));
    
    navigation.navigate('MultiplayerConnection');
  };

  const handleFriendsListAccess = () => {
    if (Platform.OS === 'android') {
      Keyboard.dismiss();
    }
    
    navigation.navigate('FriendsScreen');
  };

  const handleStoreAccess = () => {
    setStoreModalVisible(true);
    
    if (Platform.OS === 'android') {
      Keyboard.dismiss();
    }
  };

  useEffect(() => {
    const preloadAssets = async () => {
      try {
        if (Platform.OS === 'android') {
          setIsLoading(true);
        }
        
        if (Platform.OS === 'android') {
          const assetChunks = [
            [Asset.loadAsync(require('../assets/gameshow.jpg'))],
            ...chunk(Object.values(triviaPacks.TRIVIA_PACKS).flat().map(pack => 
              Asset.loadAsync(pack.image)
            ), 3)
          ];
          
          for (const chunkPromises of assetChunks) {
            await Promise.all(chunkPromises);
            await new Promise(resolve => setTimeout(resolve, 10));
          }
        } else {
          await Promise.all([
            Asset.loadAsync(require('../assets/gameshow.jpg')),
            ...Object.values(triviaPacks.TRIVIA_PACKS).flat().map(pack => 
              Asset.loadAsync(pack.image)
            )
          ]);
        }

        const screenId = 'homeScreen';
        const effectiveVolume = getEffectiveVolume ? getEffectiveVolume(screenId) : 0.6;
        const { sound: newSound } = await Audio.Sound.createAsync(
          require('../assets/Sounds/background.mp3'),
          { 
            shouldPlay: effectiveVolume > 0,
            isLooping: false,
            volume: effectiveVolume
          }
        );
        
        backgroundMusicRef.current = newSound;
        setBackgroundMusic(newSound);
        setPackScreenReady(true);

        if (effectiveVolume > 0) {
          await newSound.playAsync();
          setMusicPlayed(true);
        }
        
        setIsLoading(false);
      } catch (error) {
        console.error('Error preloading assets:', error);
        setIsLoading(false);
        setPackScreenReady(true);
        
        if (Platform.OS === 'android') {
          ToastAndroid.show('Some assets could not be loaded', ToastAndroid.SHORT);
        }
      }
    };

    preloadAssets();

    return () => {
      const cleanup = async () => {
        if (backgroundMusicRef.current) {
          try {
            await backgroundMusicRef.current.stopAsync();
            await backgroundMusicRef.current.unloadAsync();
          } catch (error) {
            console.error('Error cleaning up music:', error);
          }
        }
      };
      cleanup();
    };
  }, []);

  useEffect(() => {
    const handleAudioChange = async () => {
      if (backgroundMusicRef.current && getEffectiveVolume) {
        try {
          const screenId = 'homeScreen';
          const effectiveVolume = getEffectiveVolume(screenId);
          
          if (effectiveVolume === 0) {
            await backgroundMusicRef.current.pauseAsync();
          } else {
            await backgroundMusicRef.current.setVolumeAsync(effectiveVolume);
            
            const status = await backgroundMusicRef.current.getStatusAsync();
            if (!status.isPlaying) {
              await backgroundMusicRef.current.playAsync();
            }
          }
        } catch (error) {
          console.error('Error handling audio change:', error);
        }
      }
    };

    handleAudioChange();
  }, [isGloballyMuted, audioVolume]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      if (backgroundMusicRef.current && getEffectiveVolume) {
        const screenId = 'homeScreen';
        const effectiveVolume = getEffectiveVolume(screenId);
        
        if (effectiveVolume > 0) {
          backgroundMusicRef.current.setVolumeAsync(effectiveVolume).then(() => {
            return backgroundMusicRef.current.playAsync();
          }).catch(error => {
            console.error('Error playing music on focus:', error);
          });
        }
      }
    });

    return unsubscribe;
  }, [navigation]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('blur', () => {
      if (backgroundMusicRef.current) {
        backgroundMusicRef.current.pauseAsync().catch(error => {
          console.error('Error pausing music on blur:', error);
        });
      }
    });

    return unsubscribe;
  }, [navigation]);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(titleOpacity, {
        toValue: 1,
        duration: Platform.OS === 'android' ? 600 : 800,
        useNativeDriver: true
      }),
      Animated.timing(titleScale, {
        toValue: 1,
        duration: Platform.OS === 'android' ? 600 : 800,
        useNativeDriver: true
      }),
      Animated.timing(containerSlideIn, {
        toValue: 0,
        duration: Platform.OS === 'android' ? 400 : 500,
        useNativeDriver: true
      })
    ]).start();
  }, []);

  const capitalizeFirstLetter = (string) => {
    return string.charAt(0).toUpperCase() + string.slice(1);
  };

  const handleSelectPlayer = (player) => {
    const wasSelected = selectedPlayer === player;
    
    if (wasSelected) {
      setSelectedPlayer(null);
      setNewPlayer('');
    } else {
      setSelectedPlayer(player);
      setNewPlayer(player);
    }
    
    if (Platform.OS === 'android') {
      try {
        if (wasSelected) {
          ToastAndroid.show('Selection cleared', ToastAndroid.SHORT);
        } else {
          ToastAndroid.show(`${player} selected`, ToastAndroid.SHORT);
        }
      } catch (error) {
        console.error('Error showing toast:', error);
      }
    }
  };

  const handleAddOrUpdatePlayer = () => {
    if (!newPlayer || typeof newPlayer !== 'string') {
      return;
    }
    
    const trimmedPlayer = newPlayer.trim().slice(0, 12);
    
    if (trimmedPlayer) {
      const capitalizedPlayer = capitalizeFirstLetter(trimmedPlayer);
      
      if (selectedPlayer) {
        setPlayers(prevPlayers => {
          const updatedPlayers = prevPlayers.map(p => 
            p === selectedPlayer ? capitalizedPlayer : p
          );
          return updatedPlayers;
        });
        setSelectedPlayer(null);
        
        if (Platform.OS === 'android') {
          try {
            ToastAndroid.show(`${capitalizedPlayer} updated`, ToastAndroid.SHORT);
          } catch (error) {
            console.error('Error showing toast:', error);
          }
        }
      } else if (players.length < MAX_PLAYERS) {
        setPlayers(prevPlayers => [...prevPlayers, capitalizedPlayer]);
        
        if (Platform.OS === 'android') {
          try {
            ToastAndroid.show(`${capitalizedPlayer} added`, ToastAndroid.SHORT);
          } catch (error) {
            console.error('Error showing toast:', error);
          }
        }
      }
      
      setNewPlayer('');
      
      if (Platform.OS === 'android') {
        Keyboard.dismiss();
      }
      
      Animated.sequence([
        Animated.timing(addButtonScale, {
          toValue: 0.9,
          duration: Platform.OS === 'android' ? 70 : 100,
          useNativeDriver: true
        }),
        Animated.timing(addButtonScale, {
          toValue: 1,
          duration: Platform.OS === 'android' ? 70 : 100,
          useNativeDriver: true
        })
      ]).start();
    }
  };

  const handleRemovePlayer = (player) => {
    if (selectedPlayer === player) {
      setSelectedPlayer(null);
      setNewPlayer('');
    }
    
    const updatedPlayers = players.filter(p => p !== player);
    setPlayers(updatedPlayers);
  };

  const openGameModeModal = () => {
    setGameModeModalVisible(true);
    
    modalSlideUp.setValue(SCREEN_HEIGHT);
    modalOpacity.setValue(0);
    modalSpotlight.setValue(0);
    modalSparkles.setValue(0);
    curtainLeft.setValue(-SCREEN_WIDTH/2);
    curtainRight.setValue(SCREEN_WIDTH/2);
    
    Animated.sequence([
      Animated.parallel([
        Animated.timing(modalOpacity, {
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
      Animated.spring(modalSlideUp, {
        toValue: 0,
        tension: 50,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.parallel([
        Animated.timing(modalSpotlight, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.loop(
          Animated.sequence([
            Animated.timing(modalSparkles, {
              toValue: 1,
              duration: 1000,
              useNativeDriver: true,
            }),
            Animated.timing(modalSparkles, {
              toValue: 0,
              duration: 1000,
              useNativeDriver: true,
            }),
          ])
        ),
      ]),
    ]).start();
  };

  const closeGameModeModal = () => {
    Animated.parallel([
      Animated.timing(modalSlideUp, {
        toValue: SCREEN_HEIGHT,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(modalOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setGameModeModalVisible(false);
    });
  };

  const handleStartGame = () => {
    if (currentMode === 'multiplayer') {
      navigation.navigate('MultiplayerConnection');
    } else {
      if (players.length >= 1) {
        openGameModeModal();
      } else {
        if (Platform.OS === 'android') {
          ToastAndroid.show('Add at least 1 player to start', ToastAndroid.LONG);
        }
      }
    }
  };

  const handleGameModeSelection = async (gameMode, minPlayers = 1) => {
    if (players.length < minPlayers) {
      if (minPlayers === 2) {
        setDaresOnlyWarningVisible(true);
      } else {
        if (Platform.OS === 'android') {
          ToastAndroid.show(`Add at least ${minPlayers} player${minPlayers > 1 ? 's' : ''} to start`, ToastAndroid.LONG);
        }
      }
      return;
    }

    closeGameModeModal();

    try {
      if (achievementTrackerInitialized) {
        console.log(`🎮 Starting ${gameMode} game with ${players.length} players`);
        
        await achievementTracker.trackGameStart(players, gameMode);
        
        const refreshedAchievements = await loadAchievements();
        setAchievements(refreshedAchievements || ACHIEVEMENTS_DATA);
        
        console.log('🏆 Game start tracked successfully');
      } else {
        console.warn('⚠️ Achievement tracker not initialized yet, skipping tracking');
      }
      
      if (isPackScreenReady) {
        if (gameMode === 'DaresOnly') {
          navigation.navigate('DarePackSelectionScreen', {
            players,
            navigationConfig: {
              animationEnabled: false,
              detachInactiveScreens: false
            }
          });
        } else {
          navigation.navigate('TriviaPackSelection', {
            players,
            gameMode,
            navigationConfig: {
              animationEnabled: false,
              detachInactiveScreens: false
            }
          });
        }
      } else {
        if (Platform.OS === 'android') {
          Alert.alert(
            'Loading Game Content',
            'Please wait while we prepare the game assets. This will just take a moment.',
            [{ text: 'OK' }]
          );
        } else {
          Alert.alert('Loading...', 'Please wait while we prepare the game.');
        }
      }
    } catch (error) {
      console.error('❌ Error tracking game start:', error);
      if (isPackScreenReady) {
        if (gameMode === 'DaresOnly') {
          navigation.navigate('DarePackSelectionScreen', {
            players,
            navigationConfig: {
              animationEnabled: false,
              detachInactiveScreens: false
            }
          });
        } else {
          navigation.navigate('TriviaPackSelection', {
            players,
            gameMode,
            navigationConfig: {
              animationEnabled: false,
              detachInactiveScreens: false
            }
          });
        }
      }
    }
  };
  

  const spotlightInterpolation = spotlightRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  const borderColorInterpolation = containerGlow.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(255, 215, 0, 0.5)', 'rgba(255, 215, 0, 1)']
  });

  const headerSparkleInterpolation = headerSparkleRotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  
  const headerFloatInterpolation = headerLogoFloat.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -5],
  });
  
  const headerGlowColorInterpolation = headerGlowPulse.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(255, 215, 0, 0.3)', 'rgba(255, 215, 0, 0.8)'],
  });

  const sparklePositions = [
    { x: 15, y: 20, delay: 0 },
    { x: 85, y: 25, delay: 0.5 },
    { x: 25, y: 70, delay: 1 },
    { x: 75, y: 65, delay: 1.5 },
    { x: 45, y: 15, delay: 2 },
    { x: 55, y: 80, delay: 2.5 },
  ];

  if (Platform.OS === 'android' && isLoading) {
    return (
      <View style={getStyle(styles.safeArea, 'halloweenContainer')}>
        <SafeAreaView style={{ flex: 1 }} edges={['top']}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.text || '#FFFFFF' }]}>
              Loading game content...
            </Text>
          </View>
        </SafeAreaView>
      </View>
    );
  }

return (
  <>
    <ThemedStatusBar>
      <StatusBar 
        barStyle="light-content"
        translucent={false}
        hidden={false}
      />
    </ThemedStatusBar>
    
    <View style={getStyle(styles.safeArea, 'halloweenContainer')}>
      <View style={styles.backgroundWrapper}>
        <ImageBackground 
          source={require('../assets/gameshow.jpg')} 
          style={styles.container}
          fadeDuration={0}
        >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <LinearGradient
            colors={getGradient()}
            style={styles.fullScreenGradient}
          >
            <HalloweenDecorations />
            
            <Animated.View style={[
              {
                position: 'absolute',
                width: SCREEN_WIDTH * 2,
                height: SCREEN_HEIGHT * 2,
                top: -SCREEN_HEIGHT / 2,
                left: -SCREEN_WIDTH / 2,
                transform: [{ rotate: spotlightInterpolation }],
                zIndex: 1,
              }
            ]}>
              <LinearGradient
                colors={isHalloweenMode ? 
                  ['rgba(255,255,255,0.0)', 'rgba(255,107,0,0.15)', 'rgba(255,255,255,0.0)'] :
                  ['rgba(255,255,255,0.0)', 'rgba(255,215,0,0.15)', 'rgba(255,255,255,0.0)']
                }
                start={{x: 0, y: 0}}
                end={{x: 1, y: 1}}
                style={{
                  width: '100%',
                  height: '100%',
                }}
              />
            </Animated.View>
            
            <View style={[
              styles.header, 
              getStyle(null, 'halloweenHeader'),
              { paddingTop: Platform.OS === 'android' ? insets.top + getPlatformResponsiveSpacing(6) : insets.top + getPlatformResponsiveSpacing(6) }
            ]}>
              <View style={styles.headerContent}>
                <View style={styles.headerLeft}>
                  {Platform.OS === 'android' ? (
                    <View style={{borderRadius: getPlatformResponsiveSize(20), overflow: 'hidden'}}>
                      <TouchableNativeFeedback
                        onPress={handleFriendsListAccess}
                        background={TouchableNativeFeedback.Ripple(`rgba(${isHalloweenMode ? '255,107,0' : '255,215,0'},0.2)`, true)}
                      >
                        <View style={styles.headerLeftButton}>
                          <Icon name="user-plus" size={getHeaderIconSize(18)} color={colors.primary} />
                        </View>
                      </TouchableNativeFeedback>
                    </View>
                  ) : (
                    <TouchableOpacity 
                      style={styles.headerLeftButton} 
                      onPress={handleFriendsListAccess}
                    >
                      <Icon name="user-plus" size={getHeaderIconSize(18)} color={colors.primary} />
                    </TouchableOpacity>
                  )}

                  {Platform.OS === 'android' ? (
                    <View style={{borderRadius: getPlatformResponsiveSize(20), overflow: 'visible'}}>
                      <TouchableNativeFeedback
                        onPress={() => setAchievementsModalVisible(true)}
                        background={TouchableNativeFeedback.Ripple(`rgba(${isHalloweenMode ? '255,107,0' : '255,215,0'},0.2)`, true)}
                      >
                        <View style={[styles.headerLeftButton, { position: 'relative', overflow: 'visible' }]}>
                          <Icon name={getIcon("trophy", "star")} size={getHeaderIconSize(20)} color={colors.primary} />
                          {unacknowledgedAchievements > 0 && (
                            <View style={styles.achievementNotificationBadge}>
                              <Text style={styles.achievementNotificationText}>
                                {unacknowledgedAchievements > 99 ? '99+' : unacknowledgedAchievements}
                              </Text>
                            </View>
                          )}
                        </View>
                      </TouchableNativeFeedback>
                    </View>
                  ) : (
                    <TouchableOpacity 
                      style={[styles.headerLeftButton, { position: 'relative', overflow: 'visible' }]} 
                      onPress={() => setAchievementsModalVisible(true)}
                    >
                      <Icon name={getIcon("trophy", "star")} size={getHeaderIconSize(20)} color={colors.primary} />
                      {unacknowledgedAchievements > 0 && (
                        <View style={styles.achievementNotificationBadge}>
                          <Text style={styles.achievementNotificationText}>
                            {unacknowledgedAchievements > 99 ? '99+' : unacknowledgedAchievements}
                          </Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  )}
                </View>
                
                <View style={styles.headerCenter}>
                  <Animated.Text 
                    style={[
                      styles.titleCompact,
                      getStyle(null, 'halloweenTitle'),
                      {
                        opacity: titleOpacity,
                        transform: [{ scale: titleScale }],
                      }
                    ]}
                  >
                    {getText("TriviaDARE", "TriviaSCARE")}
                  </Animated.Text>
                  
                  <View style={[styles.titleUnderlineCompact, { backgroundColor: colors.primary }]} />
                </View>
                
                <View style={styles.headerRight}>
                  {Platform.OS === 'android' ? (
                    <View style={{borderRadius: getPlatformResponsiveSize(16), overflow: 'hidden'}}>
                      <TouchableNativeFeedback
                        onPress={handleStoreAccess}
                        background={TouchableNativeFeedback.Ripple(`rgba(${isHalloweenMode ? '255,107,0' : '255,215,0'},0.2)`, true)}
                      >
                        <View style={[
                          styles.headerRightButton, 
                          styles.storeButton,
                          { backgroundColor: colors.primary }
                        ]}>
                          <Icon name="shopping-cart" size={Platform.OS === 'android' ? getHeaderIconSize(16) : getHeaderIconSize(18)} color={getColor("#1A237E", "#000000")} />
                        </View>
                      </TouchableNativeFeedback>
                    </View>
                  ) : (
                    <TouchableOpacity 
                      style={[
                        styles.headerRightButton, 
                        styles.storeButton,
                        { backgroundColor: colors.primary }
                      ]} 
                      onPress={handleStoreAccess}
                    >
                      <Icon name="shopping-cart" size={Platform.OS === 'android' ? getHeaderIconSize(16) : getHeaderIconSize(18)} color={getColor("#1A237E", "#000000")} />
                    </TouchableOpacity>
                  )}

                  {Platform.OS === 'android' ? (
                    <View style={{borderRadius: getPlatformResponsiveSize(16), overflow: 'hidden'}}>
                      <TouchableNativeFeedback
                        onPress={() => setSettingsModalVisible(true)}
                        background={TouchableNativeFeedback.Ripple(`rgba(${isHalloweenMode ? '255,107,0' : '255,215,0'},0.2)`, true)}
                      >
                        <View style={styles.headerRightButton}>
                          <Icon name="cog" size={Platform.OS === 'android' ? getHeaderIconSize(18) : getHeaderIconSize(22)} color={colors.primary} />
                        </View>
                      </TouchableNativeFeedback>
                    </View>
                  ) : (
                    <TouchableOpacity 
                      style={styles.headerRightButton} 
                      onPress={() => setSettingsModalVisible(true)}
                    >
                      <Icon name="cog" size={Platform.OS === 'android' ? getHeaderIconSize(18) : getHeaderIconSize(22)} color={colors.primary} />
                    </TouchableOpacity>
                  )}

                  <HalloweenDecorations />
                  <ChristmasDecorations />
                  <ValentinesDecorations />
                  <SummerDecorations />  
                </View>
              </View>
            </View>
            
            <KeyboardAvoidingView 
              behavior={Platform.OS === 'ios' ? 'padding' : null}
              style={styles.keyboardAvoidingView}
              keyboardVerticalOffset={Platform.OS === 'ios' ? 40 : 0}
            >
              <View style={styles.contentContainer}>
                <Animated.View 
                  style={{
                    transform: [{ translateX: containerSlideIn }],
                    flex: 1,
                  }}
                >
                  <View style={getStyle(styles.playerSection, 'halloweenPlayerSection')}>
                    {currentMode === 'single' ? (
                      <>
                        <View style={styles.sectionHeader}>
                          <View style={getStyle(styles.sectionHeaderBadge, 'halloweenSectionHeaderBadge')}>
                            <Text style={getStyle(styles.sectionHeaderText, 'halloweenSectionHeaderText')}>
                              {getText("CONTESTANTS", "GHOULS & GOBLINS")}
                            </Text>
                          </View>
                          <View style={styles.playerCountBadge}>
                            <Text style={[styles.playerCount, { color: colors.primary }]}>
                              {players.length}/{MAX_PLAYERS}
                            </Text>
                          </View>
                        </View>
                        
                        {Platform.OS === 'android' ? (
                          <View style={{ flex: 1 }}>
                            <View style={[styles.inputContainer, { marginBottom: getPlatformResponsiveSpacing(8) }]}>
                              <TextInput
                                style={[
                                  styles.input,
                                  getStyle(null, 'halloweenInput'),
                                  { borderColor: colors.primary },
                                  players.length >= MAX_PLAYERS && !selectedPlayer && styles.inputDisabled
                                ]}
                                placeholder="New Contestant"
                                placeholderTextColor={colors.primary}
                                value={newPlayer || ''}
                                onChangeText={(text) => {
                                  if (typeof text === 'string' && text.length <= 25) {
                                    setNewPlayer(text);
                                  }
                                }}
                                editable={Boolean(players.length < MAX_PLAYERS || Boolean(selectedPlayer))}
                                returnKeyType="done"
                                blurOnSubmit={true}
                                onSubmitEditing={handleAddOrUpdatePlayer}
                                maxLength={25}
                              />
                              <Animated.View style={{ transform: [{ scale: addButtonScale }] }}>
                                <View style={{
                                  borderRadius: getPlatformResponsiveSize(28), 
                                  overflow: 'hidden',
                                  width: getPlatformResponsiveSize(56),
                                  height: getPlatformResponsiveSize(56),
                                  justifyContent: 'center',
                                  alignItems: 'center',
                                }}>
                                  <TouchableNativeFeedback
                                    onPress={handleAddOrUpdatePlayer}
                                    disabled={players.length >= MAX_PLAYERS && !selectedPlayer}
                                    background={TouchableNativeFeedback.Ripple('rgba(255,255,255,0.3)', true)}
                                  >
                                    <View style={[
                                      styles.addButton,
                                      getStyle(null, 'halloweenAddButton'),
                                      selectedPlayer && styles.updateButton,
                                      players.length >= MAX_PLAYERS && !selectedPlayer && styles.addButtonDisabled
                                    ]}>
                                      <Icon name={selectedPlayer ? "check" : "plus"} size={getPlatformResponsiveSize(20)} color="white" />
                                    </View>
                                  </TouchableNativeFeedback>
                                </View>
                              </Animated.View>
                            </View>

                            <View style={styles.playerListContainer}>
                              <ImPlayingButton
                                players={players}
                                onAddPlayer={(playerName) => {
                                  if (players.length < MAX_PLAYERS) {
                                    setPlayers(prevPlayers => [...prevPlayers, playerName]);
                                  }
                                }}
                                userProfile={firebase.userProfile}
                                isAuthenticated={firebase.isAuthenticated}
                                maxPlayers={MAX_PLAYERS}
                                getEffectiveVolume={getEffectiveVolume}
                              />

                              {players.length > 0 ? (
                                <PlayerListErrorBoundary>
                                  <FlatList
                                    data={players}
                                    keyExtractor={(item, index) => `player-${typeof item === 'string' ? item.replace(/[^a-zA-Z0-9]/g, '') : 'unknown'}-${index}`}
                                    renderItem={({ item, index }) => {
                                      if (typeof item !== 'string') {
                                        return null;
                                      }
                                      return (
                                        <AnimatedPlayer
                                          item={item}
                                          onRemove={handleRemovePlayer}
                                          onSelect={handleSelectPlayer}
                                          isSelected={selectedPlayer === item}
                                          style={styles.playerName}
                                          index={index}
                                          getEffectiveVolume={getEffectiveVolume || (() => 0.5)}
                                        />
                                      );
                                    }}
                                    showsVerticalScrollIndicator={false}
                                    style={styles.playerList}
                                    contentContainerStyle={styles.playerListContent}
                                    extraData={selectedPlayer}
                                    removeClippedSubviews={false}
                                    initialNumToRender={10}
                                    onEndReachedThreshold={0.1}
                                  />
                                </PlayerListErrorBoundary>
                              ) : (
                                <View style={styles.emptyStateContainer}>
                                  {!isKeyboardVisible && (
                                    <Animated.View 
                                      style={[
                                        getStyle(styles.emptyContainer, 'halloweenEmptyContainer'),
                                        {
                                          transform: [{ translateY: emptyStateY }]
                                        }
                                      ]}
                                    >
                                      <Icon name={getIcon("trophy", "skull")} size={getPlatformResponsiveSize(50)} color={colors.primary} />
                                      <Text style={[
                                        getStyle(styles.emptyText, 'halloweenEmptyText'),
                                        { color: colors.primary }
                                      ]}>
                                        {getText("Game On!", "Spooky Fun!")}
                                      </Text>
                                      <Text style={styles.emptySubtext}>
                                        {getText("Add your first contestant", "Add your first ghoul")}
                                      </Text>
                                      <Text style={styles.emptySubtext}>
                                        {getText("to start the show!", "to start the haunting!")}
                                      </Text>
                                      <Icon 
                                        name="arrow-up" 
                                        size={getPlatformResponsiveSize(25)} 
                                        color={colors.primary}
                                        style={{ marginTop: getPlatformResponsiveSpacing(15) }} 
                                      />
                                    </Animated.View>
                                  )}
                                </View>
                              )}

                              <ProfileReminderText isAuthenticated={firebase.isAuthenticated} />
                            </View>
                          </View>
                        ) : (
                          <View style={{ flex: 1 }}>
                            <View style={styles.playerListContainer}>
                              <ImPlayingButton
                                players={players}
                                onAddPlayer={(playerName) => {
                                  if (players.length < MAX_PLAYERS) {
                                    setPlayers(prevPlayers => [...prevPlayers, playerName]);
                                  }
                                }}
                                userProfile={firebase.userProfile}
                                isAuthenticated={firebase.isAuthenticated}
                                maxPlayers={MAX_PLAYERS}
                                getEffectiveVolume={getEffectiveVolume}
                              />

                              {players.length > 0 ? (
                                <PlayerListErrorBoundary>
                                  <FlatList
                                    data={players}
                                    keyExtractor={(item, index) => `player-${typeof item === 'string' ? item.replace(/[^a-zA-Z0-9]/g, '') : 'unknown'}-${index}`}
                                    renderItem={({ item, index }) => {
                                      if (typeof item !== 'string') {
                                        return null;
                                      }
                                      return (
                                        <AnimatedPlayer
                                          item={item}
                                          onRemove={handleRemovePlayer}
                                          onSelect={handleSelectPlayer}
                                          isSelected={selectedPlayer === item}
                                          style={styles.playerName}
                                          index={index}
                                          getEffectiveVolume={getEffectiveVolume || (() => 0.5)}
                                        />
                                      );
                                    }}
                                    showsVerticalScrollIndicator={false}
                                    style={styles.playerList}
                                    contentContainerStyle={styles.playerListContent}
                                    extraData={selectedPlayer}
                                    removeClippedSubviews={false}
                                    initialNumToRender={10}
                                    onEndReachedThreshold={0.1}
                                  />
                                </PlayerListErrorBoundary>
                              ) : (
                                <View style={styles.emptyStateContainer}>
                                  <Animated.View 
                                    style={[
                                      getStyle(styles.emptyContainer, 'halloweenEmptyContainer'),
                                      {
                                        transform: [{ translateY: emptyStateY }]
                                      }
                                    ]}
                                  >
                                    <Icon name={getIcon("trophy", "skull")} size={getPlatformResponsiveSize(50)} color={colors.primary} />
                                    <Text style={[
                                      getStyle(styles.emptyText, 'halloweenEmptyText'),
                                      { color: colors.primary }
                                    ]}>
                                      {getText("Game On!", "Spooky Fun!")}
                                    </Text>
                                    <Text style={styles.emptySubtext}>
                                      {getText("Add your first contestant", "Add your first ghoul")}
                                    </Text>
                                    <Text style={styles.emptySubtext}>
                                      {getText("to start the show!", "to start the haunting!")}
                                    </Text>
                                    <Icon 
                                      name="arrow-down" 
                                      size={getPlatformResponsiveSize(25)} 
                                      color={colors.primary}
                                      style={{ marginTop: getPlatformResponsiveSpacing(15) }} 
                                    />
                                  </Animated.View>
                                </View>
                              )}

                              <ProfileReminderText isAuthenticated={firebase.isAuthenticated} />
                            </View>
                            
                            <View style={styles.inputContainer}>
                              <TextInput
                                style={[
                                  styles.input,
                                  getStyle(null, 'halloweenInput'),
                                  { borderColor: colors.primary },
                                  players.length >= MAX_PLAYERS && !selectedPlayer && styles.inputDisabled
                                ]}
                                placeholder="New Contestant"
                                placeholderTextColor={colors.primary}
                                value={newPlayer || ''}
                                onChangeText={(text) => {
                                  if (typeof text === 'string' && text.length <= 25) {
                                    setNewPlayer(text);
                                  }
                                }}
                                editable={Boolean(players.length < MAX_PLAYERS || Boolean(selectedPlayer))}
                                returnKeyType="default"
                                blurOnSubmit={false}
                                maxLength={25}
                              />
                              <Animated.View style={{ transform: [{ scale: addButtonScale }] }}>
                                <TouchableOpacity 
                                  style={[
                                    styles.addButton,
                                    getStyle(null, 'halloweenAddButton'),
                                    selectedPlayer && styles.updateButton,
                                    players.length >= MAX_PLAYERS && !selectedPlayer && styles.addButtonDisabled
                                  ]} 
                                  onPress={handleAddOrUpdatePlayer}
                                  disabled={players.length >= MAX_PLAYERS && !selectedPlayer}
                                >
                                  <Icon name={selectedPlayer ? "check" : "plus"} size={getPlatformResponsiveSize(20)} color="white" />
                                </TouchableOpacity>
                              </Animated.View>
                            </View>
                          </View>
                        )}
                      </>
                    ) : (
                      <View style={{ flex: 1 }}>
                        <LeaderboardsSection />
                      </View>
                    )}
                  </View>
                </Animated.View>
              </View>
            </KeyboardAvoidingView>

            {!(Platform.OS === 'android' && isKeyboardVisible) && (
              <View style={[
                styles.startGameContainer,
                { 
                  paddingBottom: Platform.OS === 'android' 
                    ? getPlatformResponsiveSpacing(20) 
                    : getPlatformResponsiveSpacing(15),
                  backgroundColor: getColor('rgba(0, 0, 51, 0.9)', 'rgba(75, 0, 130, 0.9)')
                }
              ]}>
                {Platform.OS === 'android' ? (
                  <View style={styles.startGameButtonWrapper}>
                    <TouchableNativeFeedback
                      onPress={handleStartGame}
                      disabled={currentMode === 'single' && players.length < 1}
                      background={TouchableNativeFeedback.Ripple('rgba(255,255,255,0.2)', false)}
                    >
                      <View style={[
                        styles.startGameButton,
                        getStyle(null, 'halloweenStartGameButton'),
                        { backgroundColor: colors.primary },
                        currentMode === 'single' && players.length < 1 && styles.startGameButtonDisabled
                      ]}>
                        <Icon 
                          name={currentMode === 'single' ? "star" : "wifi"} 
                          size={Platform.OS === 'ios' ? getPlatformResponsiveSize(24) : getPlatformResponsiveSize(32)}
                          color={getColor("#1A237E", "#000000")}
                          style={{marginRight: getPlatformResponsiveSpacing(8)}} 
                        />
                        <Text style={[
                          styles.startGameButtonText,
                          getStyle(null, 'halloweenStartGameButtonText'),
                          { color: getColor("#1A237E", "#000000") }
                        ]}>
                          {currentMode === 'single' ? 
                            getText('START GAME', 'START SPOOKY GAME') : 
                            getText('Let The Show Begin', 'Begin the Haunting')
                          }
                        </Text>
                        <View style={styles.startGameSparkle1}>
                          <Text style={styles.startGameSparkleText}>
                            {getText('✨', '👻')}
                          </Text>
                        </View>
                        <View style={styles.startGameSparkle2}>
                          <Text style={styles.startGameSparkleText}>
                            {getText('✨', '🎃')}
                          </Text>
                        </View>
                      </View>
                    </TouchableNativeFeedback>
                  </View>
                ) : (
                  <TouchableOpacity 
                    style={[
                      styles.startGameButton,
                      getStyle(null, 'halloweenStartGameButton'),
                      { backgroundColor: colors.primary },
                      currentMode === 'single' && players.length < 1 && styles.startGameButtonDisabled
                    ]} 
                    onPress={handleStartGame}
                    disabled={currentMode === 'single' && players.length < 1}
                  >
                    <Icon 
                      name={currentMode === 'single' ? "play" : "star"} 
                      size={Platform.OS === 'ios' ? getPlatformResponsiveSize(24) : getPlatformResponsiveSize(32)}
                      color={getColor("#1A237E", "#000000")}
                      style={{marginRight: getPlatformResponsiveSpacing(8)}} 
                    />
                    <Text style={[
                      styles.startGameButtonText,
                      getStyle(null, 'halloweenStartGameButtonText'),
                      { color: getColor("#1A237E", "#000000") }
                    ]}>
                      {currentMode === 'single' ? 
                        getText('START GAME', 'START SPOOKY GAME') : 
                        getText('LET THE SHOW BEGIN', 'BEGIN THE HAUNTING')
                      }
                    </Text>
                    <View style={styles.startGameSparkle1}>
                      <Text style={styles.startGameSparkleText}>
                        {getText('✨', '👻')}
                      </Text>
                    </View>
                    <View style={styles.startGameSparkle2}>
                      <Text style={styles.startGameSparkleText}>
                        {getText('✨', '🎃')}
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}
              </View>
            )}

            <View style={[
              styles.bottomNavigation,
              getStyle(null, 'halloweenBottomNav'),
              { 
                paddingBottom: Platform.OS === 'ios' 
                  ? Math.max(insets.bottom, 10) 
                  : Math.max(insets.bottom + 15, 25)
              }
            ]}>
              <TouchableOpacity 
                style={[
                  styles.bottomNavItem,
                  currentMode === 'single' && getStyle(styles.bottomNavItemActive, 'halloweenBottomNavItemActive')
                ]}
                onPress={() => setCurrentMode('single')}
              >
                <Icon 
                  name="mobile" 
                  size={Platform.OS === 'android' ? getPlatformResponsiveSize(32) : getPlatformResponsiveSize(28)}
                  color={currentMode === 'single' ? colors.primary : '#FFFFFF'} 
                />
                <Text style={[
                  styles.bottomNavText,
                  currentMode === 'single' && getStyle(styles.bottomNavTextActive, 'halloweenBottomNavTextActive')
                ]}>
                  Single Device
                </Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[
                  styles.bottomNavItem,
                  currentMode === 'multiplayer' && getStyle(styles.bottomNavItemActive, 'halloweenBottomNavItemActive')
                ]}
                onPress={() => setCurrentMode('multiplayer')}
              >
                <Icon 
                  name="users" 
                  size={Platform.OS === 'android' ? getPlatformResponsiveSize(32) : getPlatformResponsiveSize(28)}
                  color={currentMode === 'multiplayer' ? colors.primary : '#FFFFFF'} 
                />
                <Text style={[
                  styles.bottomNavText,
                  currentMode === 'multiplayer' && getStyle(styles.bottomNavTextActive, 'halloweenBottomNavTextActive')
                ]}>
                  Multiplayer
                </Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </TouchableWithoutFeedback>

        {/* Store Modal with Halloween theming */}
        <Modal
          transparent={true}
          visible={isStoreModalVisible}
          onRequestClose={() => setStoreModalVisible(false)}
          animationType="fade"
        >
          <TouchableOpacity
            style={{
              flex: 1,
              justifyContent: 'center',
              alignItems: 'center',
              backgroundColor: 'rgba(0, 0, 0, 0.7)'
            }}
            activeOpacity={1}
            onPress={() => setStoreModalVisible(false)}
          >
            <TouchableOpacity
              activeOpacity={1}
              onPress={e => e.stopPropagation()}
            >
              <View style={[
                styles.storeModalContainer,
                getStyle(null, 'halloweenModalContainer')
              ]}>
                <View style={styles.storeModalHeader}>
                  <Text style={[
                    styles.storeModalTitle,
                    getStyle(null, 'halloweenModalTitle'),
                    { color: colors.primary }
                  ]}>
                    🛒 Store
                  </Text>
                  
                  <TouchableOpacity
                    onPress={() => setStoreModalVisible(false)}
                    style={styles.storeModalCloseButton}
                  >
                    <Icon name="times" size={getPlatformResponsiveSize(20)} color={colors.primary} />
                  </TouchableOpacity>
                </View>
                
                <View style={{ flex: 1 }}>
                  <StoreScreen navigation={navigation} isModal={true} />
                </View>
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

        {/* Settings Modal with Halloween theming */}
        <Modal
          transparent={true}
          visible={isSettingsModalVisible}
          onRequestClose={() => setSettingsModalVisible(false)}
          animationType="fade"
        >
          <TouchableOpacity 
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setSettingsModalVisible(false)}
          >
            <TouchableOpacity 
              activeOpacity={1} 
              onPress={e => e.stopPropagation()}
            >
              <View style={[
                styles.settingsModalContainer,
                getStyle(null, 'halloweenModalContainer')
              ]}>
                <View style={styles.settingsModalHeader}>
                  <Text style={[
                    styles.settingsModalTitle,
                    getStyle(null, 'halloweenModalTitle'),
                    { color: colors.primary }
                  ]}>
                    Settings
                  </Text>
                  {Platform.OS === 'android' ? (
                    <View style={styles.settingsModalCloseButtonWrapper}>
                      <TouchableNativeFeedback
                        onPress={() => setSettingsModalVisible(false)}
                        background={TouchableNativeFeedback.Ripple('rgba(255,255,255,0.2)', true)}
                      >
                        <View style={styles.settingsModalCloseButton}>
                          <Icon name="times" size={getPlatformResponsiveSize(24)} color={colors.primary} />
                        </View>
                      </TouchableNativeFeedback>
                    </View>
                  ) : (
                    <TouchableOpacity 
                      onPress={() => setSettingsModalVisible(false)}
                      style={styles.settingsModalCloseButton}
                    >
                      <Icon name="times" size={getPlatformResponsiveSize(24)} color={colors.primary} />
                    </TouchableOpacity>
                  )}
                </View>
                <SettingsContent />
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

        {/* Trivia Modal */}
        <Modal
          transparent={true}
          visible={isTriviaModalVisible}
          onRequestClose={() => setTriviaModalVisible(false)}
        >
          <TouchableOpacity 
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setTriviaModalVisible(false)}
          >
            <TouchableOpacity 
              activeOpacity={1} 
              onPress={e => e.stopPropagation()}
            >
              <View style={[
                styles.modalContainer,
                getStyle(null, 'halloweenModalContainer')
              ]}>
                <Text style={[
                  styles.modalTitle,
                  getStyle(null, 'halloweenModalTitle'),
                  { color: colors.primary }
                ]}>
                  {getText("TriviaDare Mode", "TriviaScare Mode")}
                </Text>
                <Text style={styles.modalText}>
                  {getText(
                    "Answer trivia questions correctly, or face fun dares! The perfect mix of brain power and entertainment.",
                    "Answer trivia questions correctly, or face spooky dares! The perfect mix of brain power and Halloween thrills."
                  )}
                </Text>
                {Platform.OS === 'android' ? (
                  <View style={styles.modalButtonWrapper}>
                    <TouchableNativeFeedback
                      onPress={() => setTriviaModalVisible(false)}
                      background={TouchableNativeFeedback.Ripple('rgba(26,35,126,0.2)', false)}
                    >
                      <View style={[styles.modalButton, { backgroundColor: colors.primary }]}>
                        <Text style={[
                          styles.modalButtonText,
                          { color: getColor('#1A237E', '#000000') }
                        ]}>
                          Got it!
                        </Text>
                      </View>
                    </TouchableNativeFeedback>
                  </View>
                ) : (
                  <TouchableOpacity 
                    style={[styles.modalButton, { backgroundColor: colors.primary }]}
                    onPress={() => setTriviaModalVisible(false)}
                  >
                    <Text style={[
                      styles.modalButtonText,
                      { color: getColor('#1A237E', '#000000') }
                    ]}>
                      Got it!
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

        {/* Trivia Only Modal */}
        <Modal
          transparent={true}
          visible={isTriviaOnlyModalVisible}
          onRequestClose={() => setTriviaOnlyModalVisible(false)}
        >
          <TouchableOpacity 
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setTriviaOnlyModalVisible(false)}
          >
            <TouchableOpacity 
              activeOpacity={1} 
              onPress={e => e.stopPropagation()}
            >
              <View style={[
                styles.modalContainer,
                getStyle(null, 'halloweenModalContainer')
              ]}>
                <Text style={[
                  styles.modalTitle,
                  getStyle(null, 'halloweenModalTitle'),
                  { color: colors.primary }
                ]}>
                  {getText("TriviaONLY Mode", "TriviaBOO Mode")}
                </Text>
                <Text style={styles.modalText}>
                  {getText(
                    "Pure trivia experience! Test your knowledge without any dares. Perfect for serious trivia enthusiasts.",
                    "Pure spooky trivia experience! Test your Halloween knowledge without any dares. Perfect for ghoulish trivia enthusiasts."
                  )}
                </Text>
                {Platform.OS === 'android' ? (
                  <View style={styles.modalButtonWrapper}>
                    <TouchableNativeFeedback
                      onPress={() => setTriviaOnlyModalVisible(false)}
                      background={TouchableNativeFeedback.Ripple('rgba(26,35,126,0.2)', false)}
                    >
                      <View style={[styles.modalButton, { backgroundColor: colors.primary }]}>
                        <Text style={[
                          styles.modalButtonText,
                          { color: getColor('#1A237E', '#000000') }
                        ]}>
                          Got it!
                        </Text>
                      </View>
                    </TouchableNativeFeedback>
                  </View>
                ) : (
                  <TouchableOpacity 
                    style={[styles.modalButton, { backgroundColor: colors.primary }]}
                    onPress={() => setTriviaOnlyModalVisible(false)}
                  >
                    <Text style={[
                      styles.modalButtonText,
                      { color: getColor('#1A237E', '#000000') }
                    ]}>
                      Got it!
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

        {/* Dare Modal */}
        <Modal
          transparent={true}
          visible={isDareModalVisible}
          onRequestClose={() => setDareModalVisible(false)}
        >
          <TouchableOpacity 
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setDareModalVisible(false)}
          >
            <TouchableOpacity 
              activeOpacity={1} 
              onPress={e => e.stopPropagation()}
            >
              <View style={[
                styles.modalContainer,
                getStyle(null, 'halloweenModalContainer')
              ]}>
                <Text style={[
                  styles.modalTitle,
                  getStyle(null, 'halloweenModalTitle'),
                  { color: colors.primary }
                ]}>
                  {getText("Dares Only Mode", "Scares Only Mode")}
                </Text>
                <Text style={styles.modalText}>
                  {getText(
                    "Skip trivia and jump straight to performing dares!",
                    "Skip trivia and jump straight to spine-chilling scares!"
                  )}
                </Text>
                {Platform.OS === 'android' ? (
                  <View style={styles.modalButtonWrapper}>
                    <TouchableNativeFeedback
                      onPress={() => setDareModalVisible(false)}
                      background={TouchableNativeFeedback.Ripple('rgba(26,35,126,0.2)', false)}
                    >
                      <View style={[styles.modalButton, { backgroundColor: colors.primary }]}>
                        <Text style={[
                          styles.modalButtonText,
                          { color: getColor('#1A237E', '#000000') }
                        ]}>
                          Got it!
                        </Text>
                      </View>
                    </TouchableNativeFeedback>
                  </View>
                ) : (
                  <TouchableOpacity 
                    style={[styles.modalButton, { backgroundColor: colors.primary }]}
                    onPress={() => setDareModalVisible(false)}
                  >
                    <Text style={[
                      styles.modalButtonText,
                      { color: getColor('#1A237E', '#000000') }
                    ]}>
                      Got it!
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

        {/* Dares Only Warning Modal */}
        <Modal
          transparent={true}
          visible={isDaresOnlyWarningVisible}
          onRequestClose={() => setDaresOnlyWarningVisible(false)}
          animationType="fade"
        >
          <TouchableOpacity 
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setDaresOnlyWarningVisible(false)}
          >
            <TouchableOpacity 
              activeOpacity={1} 
              onPress={e => e.stopPropagation()}
            >
              <View style={styles.daresOnlyWarningContainer}>
                <Icon name="users" size={getPlatformResponsiveSize(38)} color="#FF6B6B" style={{ marginBottom: getPlatformResponsiveSpacing(10) }} />
                <Text style={styles.daresOnlyWarningTitle}>More Players Needed!</Text>
                <Text style={styles.daresOnlyWarningText}>
                  {getText(
                    "Dares Only mode requires at least 2 contestants to play.",
                    "Scares Only mode requires at least 2 ghouls to play."
                  )}
                </Text>
                {Platform.OS === 'android' ? (
                  <View style={styles.daresOnlyWarningButtonWrapper}>
                    <TouchableNativeFeedback
                      onPress={() => setDaresOnlyWarningVisible(false)}
                      background={TouchableNativeFeedback.Ripple('rgba(255,255,255,0.2)', false)}
                    >
                      <View style={styles.daresOnlyWarningButton}>
                        <Text style={styles.daresOnlyWarningButtonText}>
                          {getText("Add More Players", "Add More Ghouls")}
                        </Text>
                      </View>
                    </TouchableNativeFeedback>
                  </View>
                ) : (
                  <TouchableOpacity 
                    style={styles.daresOnlyWarningButton}
                    onPress={() => setDaresOnlyWarningVisible(false)}
                  >
                    <Text style={styles.daresOnlyWarningButtonText}>
                      {getText("Add More Players", "Add More Ghouls")}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

        {/* PopUpAlert Component */}
        <PopUpAlert 
          title={getText("Welcome to TriviaDare!", "Welcome to TriviaScare!")}
          message={getText(
            "Thank you for downloading TriviaDare! This game is crafted with care by a solo developer dedicated to creating a fun and engaging trivia experience. All questions are being carefully verified to ensure accuracy. If you spot any issues, there's an easy way to report them in the game. Enjoy the challenge, and may the best trivia master win!",
            "Welcome to the spooky season of TriviaScare! This haunted game is crafted with care by a solo developer dedicated to creating a frightfully fun trivia experience. All questions have been checked for accuracy by our ghostly editors. If you spot any issues, there's an easy way to report them in the game. Enjoy the spine-chilling challenge, and may the best ghoul win!"
          )}
          buttonText={getText("Let's Play!", "Let's Get Spooky!")}
        />

        {/* Achievement Modal */}
        <AchievementModal
          visible={isAchievementsModalVisible}
          onClose={() => setAchievementsModalVisible(false)}
          achievements={achievements || []}
          onAchievementsUpdate={setAchievements}
        />

        {/* Game Mode Selection Modal with Halloween theming */}
        <Modal
          visible={isGameModeModalVisible}
          transparent={true}
          animationType="none"
          onRequestClose={closeGameModeModal}
        >
          <Animated.View 
            style={[
              styles.gameShowModalOverlay,
              { opacity: modalOpacity }
            ]}
          >
            <Animated.View 
              style={[
                styles.curtainLeft,
                { transform: [{ translateX: curtainLeft }] }
              ]}
            />
            <Animated.View 
              style={[
                styles.curtainRight,
                { transform: [{ translateX: curtainRight }] }
              ]}
            />
            
            <Animated.View 
              style={[
                styles.modalSpotlight,
                { opacity: modalSpotlight }
              ]}
            />
            
            <Animated.View 
              style={[
                styles.gameShowModalContainer,
                getStyle(null, 'halloweenModalContainer'),
                { transform: [{ translateY: modalSlideUp }] }
              ]}
            >
              <View style={styles.gameShowModalHeader}>
                <Animated.View style={[styles.modalSparkle1, { opacity: modalSparkles }]}>
                  <Text style={styles.modalSparkleText}>
                    {getText("✨", "👻")}
                  </Text>
                </Animated.View>
                <Animated.View style={[styles.modalSparkle2, { opacity: modalSparkles }]}>
                  <Text style={styles.modalSparkleText}>
                    {getText("⭐", "🎃")}
                  </Text>
                </Animated.View>
                <Animated.View style={[styles.modalSparkle3, { opacity: modalSparkles }]}>
                  <Text style={styles.modalSparkleText}>
                    {getText("🎪", "🕷️")}
                  </Text>
                </Animated.View>
                
                <Text style={[
                  styles.gameShowModalTitle,
                  getStyle(null, 'halloweenModalTitle'),
                  { color: colors.primary }
                ]}>
                  {getText("🎭 CHOOSE YOUR ADVENTURE! 🎭", "🎃 CHOOSE YOUR NIGHTMARE! 🎃")}
                </Text>
                <Text style={styles.gameShowModalSubtitle}>
                  {getText(
                    "Ladies and Gentlemen, select your game mode!",
                    "Ghouls and Ghosts, select your haunting mode!"
                  )}
                </Text>
                
                <TouchableOpacity 
                  style={styles.modalCloseButton}
                  onPress={closeGameModeModal}
                >
                  <Icon name="times" size={responsiveModalSize(20)} color={colors.primary} />
                </TouchableOpacity>
              </View>
              
              <View style={styles.gameShowButtonsContainer}>
                {Platform.OS === 'android' ? (
                  <TouchableNativeFeedback
                    onPress={() => handleGameModeSelection('TriviaDare')}
                    background={TouchableNativeFeedback.Ripple('rgba(255,215,0,0.3)', false)}
                  >
                    <View style={[
                      styles.gameShowButton,
                      getStyle(null, 'halloweenGameShowButton')
                    ]}>
                      <View style={styles.gameShowButtonIcon}>
                        <Icon name="question-circle" size={responsiveModalSize(36)} color={colors.primary} />
                      </View>
                      <Text style={[
                        styles.gameShowButtonTitle,
                        getStyle(null, 'halloweenGameShowButtonTitle'),
                        { color: colors.primary }
                      ]}>
                        {getText("TriviaDare", "TriviaScare")}
                      </Text>
                      <Text style={styles.gameShowButtonDesc}>
                        {getText(
                          "Answer trivia or face fun dares!",
                          "Answer trivia or face spooky scares!"
                        )}
                      </Text>
                      <TouchableOpacity 
                        style={styles.gameShowInfoButton}
                        onPress={() => setTriviaModalVisible(true)}
                      >
                        <Icon name="info-circle" size={responsiveModalSize(16)} color={colors.primary} />
                      </TouchableOpacity>
                    </View>
                  </TouchableNativeFeedback>
                ) : (
                  <TouchableOpacity 
                    style={[
                      styles.gameShowButton,
                      getStyle(null, 'halloweenGameShowButton')
                    ]}
                    onPress={() => handleGameModeSelection('TriviaDare')}
                  >
                    <View style={styles.gameShowButtonIcon}>
                      <Icon name="question-circle" size={responsiveModalSize(36)} color={colors.primary} />
                    </View>
                    <Text style={[
                      styles.gameShowButtonTitle,
                      getStyle(null, 'halloweenGameShowButtonTitle'),
                      { color: colors.primary }
                    ]}>
                      {getText("TriviaDare", "TriviaScare")}
                    </Text>
                    <Text style={styles.gameShowButtonDesc}>
                      {getText(
                        "Answer trivia or face fun dares!",
                        "Answer trivia or face spooky scares!"
                      )}
                    </Text>
                    <TouchableOpacity 
                      style={styles.gameShowInfoButton}
                      onPress={() => setTriviaModalVisible(true)}
                    >
                      <Icon name="info-circle" size={responsiveModalSize(16)} color={colors.primary} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                )}
                
                {Platform.OS === 'android' ? (
                  <TouchableNativeFeedback
                    onPress={() => handleGameModeSelection('TriviaONLY')}
                    background={TouchableNativeFeedback.Ripple('rgba(255,215,0,0.3)', false)}
                  >
                    <View style={[
                      styles.gameShowButton,
                      getStyle(null, 'halloweenGameShowButton')
                    ]}>
                      <View style={styles.gameShowButtonIcon}>
                        <Icon name="lightbulb-o" size={responsiveModalSize(36)} color={colors.primary} />
                      </View>
                      <Text style={[
                        styles.gameShowButtonTitle,
                        getStyle(null, 'halloweenGameShowButtonTitle'),
                        { color: colors.primary }
                      ]}>
                        {getText("TriviaONLY", "TriviaBOO")}
                      </Text>
                      <Text style={styles.gameShowButtonDesc}>
                        {getText(
                          "Pure trivia without any dares!",
                          "Pure spooky trivia without any scares!"
                        )}
                      </Text>
                      <TouchableOpacity 
                        style={styles.gameShowInfoButton}
                        onPress={() => setTriviaOnlyModalVisible(true)}
                      >
                        <Icon name="info-circle" size={responsiveModalSize(16)} color={colors.primary} />
                      </TouchableOpacity>
                    </View>
                  </TouchableNativeFeedback>
                ) : (
                  <TouchableOpacity 
                    style={[
                      styles.gameShowButton,
                      getStyle(null, 'halloweenGameShowButton')
                    ]}
                    onPress={() => handleGameModeSelection('TriviaONLY')}
                  >
                    <View style={styles.gameShowButtonIcon}>
                      <Icon name="lightbulb-o" size={responsiveModalSize(36)} color={colors.primary} />
                    </View>
                    <Text style={[
                      styles.gameShowButtonTitle,
                      getStyle(null, 'halloweenGameShowButtonTitle'),
                      { color: colors.primary }
                    ]}>
                      {getText("TriviaONLY", "TriviaBOO")}
                    </Text>
                    <Text style={styles.gameShowButtonDesc}>
                      {getText(
                        "Pure trivia without any dares!",
                        "Pure spooky trivia without any scares!"
                      )}
                    </Text>
                    <TouchableOpacity 
                      style={styles.gameShowInfoButton}
                      onPress={() => setTriviaOnlyModalVisible(true)}
                    >
                      <Icon name="info-circle" size={responsiveModalSize(16)} color={colors.primary} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                )}
                
                {Platform.OS === 'android' ? (
                  <TouchableNativeFeedback
                    onPress={() => handleGameModeSelection('DaresOnly', 2)}
                    background={TouchableNativeFeedback.Ripple('rgba(255,215,0,0.3)', false)}
                  >
                    <View style={[
                      styles.gameShowButton,
                      getStyle(null, 'halloweenGameShowButton'),
                      players.length < 2 && styles.gameShowButtonDisabled
                    ]}>
                      <View style={styles.gameShowButtonIcon}>
                        <Icon name="exclamation-circle" size={responsiveModalSize(36)} color={colors.primary} />
                      </View>
                      <Text style={[
                        styles.gameShowButtonTitle,
                        getStyle(null, 'halloweenGameShowButtonTitle'),
                        { color: colors.primary }
                      ]}>
                        {getText("Dares Only", "Scares Only")}
                      </Text>
                      <Text style={styles.gameShowButtonDesc}>
                        {getText(
                          "Skip trivia, go straight to dares!",
                          "Skip trivia, go straight to scares!"
                        )}
                      </Text>
                      {players.length < 2 && (
                        <Text style={styles.gameShowButtonWarning}>
                          {getText("Needs 2+ players", "Needs 2+ ghouls")}
                        </Text>
                      )}
                      <TouchableOpacity 
                        style={styles.gameShowInfoButton}
                        onPress={() => setDareModalVisible(true)}
                      >
                        <Icon name="info-circle" size={responsiveModalSize(16)} color={colors.primary} />
                      </TouchableOpacity>
                    </View>
                  </TouchableNativeFeedback>
                ) : (
                  <TouchableOpacity 
                    style={[
                      styles.gameShowButton,
                      getStyle(null, 'halloweenGameShowButton'),
                      players.length < 2 && styles.gameShowButtonDisabled
                    ]}
                    onPress={() => handleGameModeSelection('DaresOnly', 2)}
                  >
                    <View style={styles.gameShowButtonIcon}>
                      <Icon name="exclamation-circle" size={responsiveModalSize(36)} color={colors.primary} />
                    </View>
                    <Text style={[
                      styles.gameShowButtonTitle,
                      getStyle(null, 'halloweenGameShowButtonTitle'),
                      { color: colors.primary }
                    ]}>
                      {getText("Dares Only", "Scares Only")}
                    </Text>
                    <Text style={styles.gameShowButtonDesc}>
                      {getText(
                        "Skip trivia, go straight to dares!",
                        "Skip trivia, go straight to scares!"
                      )}
                    </Text>
                    {players.length < 2 && (
                      <Text style={styles.gameShowButtonWarning}>
                        {getText("Needs 2+ players", "Needs 2+ ghouls")}
                      </Text>
                    )}
                    <TouchableOpacity 
                      style={styles.gameShowInfoButton}
                      onPress={() => setDareModalVisible(true)}
                    >
                      <Icon name="info-circle" size={responsiveModalSize(16)} color={colors.primary} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                )}
              </View>
            </Animated.View>
          </Animated.View>
        </Modal>
      </ImageBackground>
      </View>
    </View>
  </>
);
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#000000',
    paddingTop: 0,
  },
  backgroundWrapper: {
    flex: 1,
    backgroundColor: '#000033',
  },
  container: {
    flex: 1,
    padding: 0,
    backgroundColor: '#000033', 
  },
  fullScreenGradient: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
  },
  header: {
    paddingHorizontal: getPlatformResponsiveSpacing(15),
    paddingBottom: getPlatformResponsiveSpacing(10),
    backgroundColor: 'rgba(0,0,0,0.9)',
    zIndex: 2,
    borderBottomWidth: getPlatformResponsiveSize(2),
    borderBottomColor: '#FFD700',
    position: 'relative',
    overflow: 'visible',
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: getPlatformResponsiveSpacing(8),
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: getPlatformResponsiveSpacing(12),
    zIndex: 10,
    overflow: 'visible',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: getPlatformResponsiveSpacing(12),
    zIndex: 10,
    overflow: 'visible',
  },
  headerCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: getPlatformResponsiveSpacing(20),
    pointerEvents: 'none',
    zIndex: 1,
  },
  
  title: {
    fontSize: Platform.OS === 'android' ? 28 : getPlatformResponsiveFont(32),
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
    ...Platform.select({
      ios: {
        textShadowColor: 'rgba(0, 0, 0, 0.5)',
        textShadowOffset: { width: 2, height: 2 },
        textShadowRadius: 4,
      },
      android: {
        elevation: 3,
      }
    }),
  },
  titleCompact: {
    fontSize: Platform.OS === 'android' ? 22 : getPlatformResponsiveFont(24),
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
    textShadowColor: 'rgba(255,215,0,0.7)',
    textShadowRadius: 8,
    textShadowOffset: { width: 0, height: 0 },
    ...Platform.select({
      ios: {
        textShadowColor: 'rgba(0, 0, 0, 0.5)',
        textShadowOffset: { width: 1, height: 1 },
        textShadowRadius: 3,
      },
      android: {
        elevation: 2,
      }
    }),
  },
  titleUnderline: {
    width: getPlatformResponsiveSize(80),
    height: getPlatformResponsiveSize(2),
    backgroundColor: '#FFD700',
    marginTop: getPlatformResponsiveSpacing(3),
    opacity: 0.8,
  },
  titleUnderlineCompact: {
    width: getPlatformResponsiveSize(60),
    height: getPlatformResponsiveSize(1.5),
    backgroundColor: '#FFD700',
    marginTop: getPlatformResponsiveSpacing(2),
    opacity: 0.8,
  },
  
  keyboardAvoidingView: {
    flex: 1,
    zIndex: 2,
  },
  contentContainer: {
    flex: 1,
    padding: getPlatformResponsiveSpacing(15),
    paddingTop: getPlatformResponsiveSpacing(8),
    paddingHorizontal: isTablet() ? getPlatformResponsiveSpacing(40) : getPlatformResponsiveSpacing(15),
  },
  
  gameShowSparkle: {
    position: 'absolute',
    width: getPlatformResponsiveSize(15),
    height: getPlatformResponsiveSize(15),
    alignItems: 'center',
    justifyContent: 'center',
  },
  gameShowSparkleText: {
    fontSize: getPlatformResponsiveFont(12),
  },
  
  playerSection: {
    backgroundColor: 'rgba(26, 35, 126, 0.85)',
    borderRadius: getPlatformResponsiveSize(15),
    padding: getPlatformResponsiveSpacing(15),
    margin: Platform.OS === 'android' ? getPlatformResponsiveSpacing(2) : getPlatformResponsiveSpacing(3),
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 8,
    flex: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: getPlatformResponsiveSpacing(15),
    position: 'relative',
  },
  sectionHeaderBadge: {
    backgroundColor: '#FFD700',
    paddingHorizontal: getPlatformResponsiveSpacing(20),
    paddingVertical: getPlatformResponsiveSpacing(8),
    borderRadius: getPlatformResponsiveSize(20),
    borderWidth: getPlatformResponsiveSize(2),
    borderColor: 'white',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 3,
      },
      android: {
        elevation: 5,
      }
    })
  },
  sectionHeaderText: {
    color: '#1A237E',
    fontWeight: 'bold',
    fontSize: Platform.OS === 'android' ? 19 : getPlatformResponsiveFont(18),
  },
  playerCountBadge: {
    position: 'absolute',
    right: 0,
    top: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: getPlatformResponsiveSpacing(10),
    paddingVertical: getPlatformResponsiveSpacing(5),
    borderRadius: getPlatformResponsiveSize(15),
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  playerCount: {
    color: '#FFD700',
    fontSize: Platform.OS === 'android' ? 16 : getPlatformResponsiveFont(20),
    fontWeight: 'bold',
  },
  playerListContainer: {
    flex: 1,
    marginTop: getPlatformResponsiveSpacing(8),
    maxHeight: SCREEN_HEIGHT * (isTablet() ? 0.55 : 0.45),
    position: 'relative',
  },
  playerList: {
    width: '100%',
    marginBottom: getPlatformResponsiveSpacing(10),
    ...(Platform.OS === 'android' ? { 
      maxHeight: SCREEN_HEIGHT * (isTablet() ? 0.5 : 0.4),
    } : {})
  },
  playerListContent: {
    paddingBottom: getPlatformResponsiveSpacing(15),
    paddingRight: Platform.OS === 'android' ? 70 : getPlatformResponsiveSpacing(isTablet() ? 120 : 100),
  },
  playerItemContainer: {
    width: '100%',
    marginVertical: Platform.OS === 'android' ? 2 : getPlatformResponsiveSpacing(3),
  },
  playerItem: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: getPlatformResponsiveSize(10),
    padding: Platform.OS === 'android' ? 6 : getPlatformResponsiveSpacing(10),
    flexDirection: 'row',
    alignItems: 'center',
    borderLeftWidth: getPlatformResponsiveSize(5),
    borderLeftColor: '#FFD700',
    minHeight: Platform.OS === 'android' ? 40 : (isTablet() ? getPlatformResponsiveSize(64) : 44),
  },
  playerItemSelected: {
    backgroundColor: 'rgba(255, 165, 0, 0.3)',
    borderLeftColor: '#FFFFFF',
  },
  playerNumberBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: getPlatformResponsiveSize(15),
    width: getPlatformResponsiveSize(30),
    height: getPlatformResponsiveSize(30),
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: getPlatformResponsiveSpacing(10),
  },
  playerNumberText: {
    color: '#FFFFFF',
    fontSize: Platform.OS === 'android' ? 12 : getPlatformResponsiveFont(16),
    fontWeight: 'bold',
  },
  playerName: {
    color: '#FFFFFF',
    fontSize: Platform.OS === 'android' ? 14 : getPlatformResponsiveFont(22),
    fontWeight: 'bold',
    flex: 1,
    ...Platform.select({
      ios: {
        textShadowColor: 'rgba(0, 0, 0, 0.8)',
        textShadowOffset: { width: 1, height: 1 },
        textShadowRadius: 2,
      },
      android: {
        backgroundColor: 'transparent',
      }
    }),
  },
  removeButton: {
    width: isTablet() ? getPlatformResponsiveSize(44) : (Platform.OS === 'android' ? 40 : 30),
    height: isTablet() ? getPlatformResponsiveSize(44) : (Platform.OS === 'android' ? 40 : 30),
    backgroundColor: 'rgba(233, 30, 99, 0.7)',
    borderRadius: isTablet() ? getPlatformResponsiveSize(22) : (Platform.OS === 'android' ? 20 : 15),
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: getPlatformResponsiveSpacing(10),
    marginBottom: getPlatformResponsiveSpacing(Platform.OS === 'android' ? 15 : 10),
  },
  input: {
    flex: 1,
    height: Platform.OS === 'android' ? 42 : (isTablet() ? getPlatformResponsiveSize(64) : 50),
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: getPlatformResponsiveSize(25),
    borderWidth: getPlatformResponsiveSize(2),
    borderColor: '#FFD700',
    color: '#FFFFFF',
    paddingHorizontal: Platform.OS === 'android' ? 12 : getPlatformResponsiveSpacing(20),
    fontSize: Platform.OS === 'android' ? 13 : getPlatformResponsiveFont(18),
    marginRight: getPlatformResponsiveSpacing(10),
  },
  inputDisabled: {
    opacity: 0.5,
  },
  addButton: {
    width: Platform.OS === 'android' ? 42 : (isTablet() ? getPlatformResponsiveSize(64) : 50),
    height: Platform.OS === 'android' ? 42 : (isTablet() ? getPlatformResponsiveSize(64) : 50),
    backgroundColor: '#4CAF50',
    borderRadius: Platform.OS === 'android' ? 21 : (isTablet() ? getPlatformResponsiveSize(32) : 25),
    justifyContent: 'center',
    alignItems: 'center',
    ...(Platform.OS === 'android' ? {
      elevation: 0,
      borderWidth: 0,
      shadowOpacity: 0,
    } : {
      borderWidth: getPlatformResponsiveSize(2),
      borderColor: 'rgba(255, 255, 255, 0.3)',
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 3,
    })
  },
  updateButton: {
    backgroundColor: '#2196F3',
  },
  addButtonDisabled: {
    backgroundColor: '#767577',
    opacity: 0.5,
  },
  imPlayingButtonContainer: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: Platform.OS === 'android' ? 65 : getPlatformResponsiveSize(isTablet() ? 110 : 90),
    zIndex: 10,
    pointerEvents: 'box-none',
    paddingRight: getPlatformResponsiveSpacing(10),
    paddingTop: getPlatformResponsiveSpacing(50),
  },
  imPlayingButtonSimple: {
    position: 'absolute',
    backgroundColor: 'rgba(76, 175, 80, 0.9)',
    borderRadius: Platform.OS === 'android' ? 8 : getPlatformResponsiveSize(isTablet() ? 15 : 12),
    borderWidth: Platform.OS === 'android' ? 1 : (isTablet() ? 2 : 1.5),
    borderColor: 'rgba(76, 175, 80, 0.8)',
    width: '100%',
    maxWidth: Platform.OS === 'android' ? 60 : getPlatformResponsiveSize(isTablet() ? 100 : 85),
    minHeight: Platform.OS === 'android' ? 32 : getPlatformResponsiveSize(isTablet() ? 55 : 45),
    ...Platform.select({
      ios: {
        shadowColor: '#4CAF50',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.4,
        shadowRadius: 2,
      },
      android: {
        elevation: 3,
      },
    }),
    overflow: 'hidden',
  },
  imPlayingTouchable: {
    paddingVertical: Platform.OS === 'android' ? 4 : getPlatformResponsiveSpacing(isTablet() ? 8 : 6),
    paddingHorizontal: Platform.OS === 'android' ? 6 : getPlatformResponsiveSpacing(isTablet() ? 10 : 8),
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    minHeight: Platform.OS === 'android' ? 32 : getPlatformResponsiveSize(isTablet() ? 55 : 45),
  },
  imPlayingContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  imPlayingText: {
    color: '#FFFFFF',
    fontSize: Platform.OS === 'android' ? 7 : getPlatformResponsiveFont(isTablet() ? 11 : 10),
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: getPlatformResponsiveSpacing(2),
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  imPlayingSubtext: {
    color: '#E8F5E8',
    fontSize: Platform.OS === 'android' ? 6 : getPlatformResponsiveFont(isTablet() ? 9 : 8),
    textAlign: 'center',
    marginTop: getPlatformResponsiveSpacing(1),
    fontStyle: 'italic',
  },
  profileReminderContainer: {
    marginTop: getPlatformResponsiveSpacing(10),
    paddingHorizontal: getPlatformResponsiveSpacing(10),
    alignItems: 'center',
  },
  profileReminderText: {
    color: 'rgba(255, 215, 0, 0.8)',
    fontSize: getPlatformResponsiveFont(13),
    textAlign: 'center',
    fontStyle: 'italic',
    lineHeight: getPlatformResponsiveFont(18),
  },
  leaderboardsContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    borderRadius: getPlatformResponsiveSize(15),
    borderWidth: getPlatformResponsiveSize(2),
    borderColor: 'rgba(255, 215, 0, 0.6)',
    padding: getPlatformResponsiveSpacing(12),
    shadowOpacity: 0,
    elevation: 0,
  },
  leaderboardCompactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: getPlatformResponsiveSpacing(8),
    gap: getPlatformResponsiveSpacing(8),
  },
  leaderboardCompactTitle: {
    fontSize: getPlatformResponsiveFont(18),
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  compactStatusContainer: {
    alignItems: 'center',
    marginBottom: getPlatformResponsiveSpacing(8),
  },
  compactStatusText: {
    fontSize: getPlatformResponsiveFont(9),
    color: '#00FF00',
    textAlign: 'center',
    fontWeight: '500',
  },
  compactRewardPreview: {
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderRadius: getPlatformResponsiveSize(6),
    padding: getPlatformResponsiveSpacing(6),
    marginBottom: getPlatformResponsiveSpacing(8),
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.3)',
  },
  compactRewardText: {
    color: '#FFD700',
    fontSize: getPlatformResponsiveFont(10),
    textAlign: 'center',
    fontWeight: '600',
  },
  scrollableLeaderboardContent: {
    flex: 1,
    minHeight: 0,
  },
  scrollableLeaderboardList: {
    flex: 1,
  },
  scrollableListContent: {
    paddingBottom: 0,
  },
  compactLeaderboardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: getPlatformResponsiveSpacing(10),
    marginVertical: getPlatformResponsiveSpacing(2),
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: getPlatformResponsiveSize(8),
    borderWidth: 0,
    minHeight: getPlatformResponsiveSize(55),
    shadowOpacity: 0,
    elevation: 0,
  },
  compactRankContainer: {
    width: getPlatformResponsiveSize(30),
    alignItems: 'center',
  },
  compactRankText: {
    fontSize: getPlatformResponsiveFont(14),
    fontWeight: 'bold',
  },
  compactUserInfoContainer: {
    flex: 1,
    marginLeft: getPlatformResponsiveSpacing(10),
  },
  compactUsernameText: {
    fontSize: getPlatformResponsiveFont(14),
    fontWeight: '600',
    color: '#FFFFFF',
  },
  compactLevelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: getPlatformResponsiveSpacing(3),
  },
  compactLevelText: {
    fontSize: getPlatformResponsiveFont(10),
    color: '#FFFFFF',
    opacity: 0.7,
  },
  compactXpRewardText: {
    fontSize: getPlatformResponsiveFont(9),
    color: '#00FF00',
    fontWeight: 'bold',
  },
  compactStatsContainer: {
    flexDirection: 'row',
    gap: getPlatformResponsiveSpacing(12),
  },
  compactStatColumn: {
    alignItems: 'center',
    minWidth: getPlatformResponsiveSize(40),
  },
  compactStatValue: {
    fontSize: getPlatformResponsiveFont(12),
    fontWeight: 'bold',
    color: '#FFD700',
  },
  compactStatLabel: {
    fontSize: getPlatformResponsiveFont(8),
    color: '#FFFFFF',
    opacity: 0.6,
    marginTop: getPlatformResponsiveSpacing(1),
  },
  leaderboardContent: {
    flex: 1,
  },
  leaderboardPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: getPlatformResponsiveSpacing(20),
  },
  placeholderTitle: {
    color: '#FFD700',
    fontSize: getPlatformResponsiveFont(20),
    fontWeight: 'bold',
    marginTop: getPlatformResponsiveSpacing(10),
    marginBottom: getPlatformResponsiveSpacing(8),
    textAlign: 'center',
  },
  placeholderSubtext: {
    color: '#CCCCCC',
    fontSize: getPlatformResponsiveFont(14),
    textAlign: 'center',
    lineHeight: getPlatformResponsiveFont(18),
  },
  retryButton: {
    backgroundColor: '#FFD700',
    paddingVertical: getPlatformResponsiveSpacing(8),
    paddingHorizontal: getPlatformResponsiveSpacing(16),
    borderRadius: getPlatformResponsiveSize(8),
    alignItems: 'center',
    marginTop: getPlatformResponsiveSpacing(10),
  },
  retryButtonText: {
    fontSize: getPlatformResponsiveFont(12),
    fontWeight: '600',
    color: '#1a1a2e',
  },
  currentUserItem: {
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    borderWidth: 0,
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  topThreeItem: {
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderWidth: 0,
  },
  currentUserText: {
    color: '#FFD700',
  },
  emptyStateContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    paddingHorizontal: getPlatformResponsiveSpacing(10),
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    height: getEmptyStateHeight(),
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderRadius: getPlatformResponsiveSize(15),
    padding: getPlatformResponsiveSpacing(10),
    width: '90%',
    alignSelf: 'center',
  },
  emptyText: {
    color: '#FFD700',
    fontSize: getPlatformResponsiveFont(20),
    fontWeight: 'bold',
    marginTop: getPlatformResponsiveSpacing(6),
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  emptySubtext: {
    color: '#FFFFFF',
    fontSize: getPlatformResponsiveFont(16),
    marginTop: getPlatformResponsiveSpacing(3),
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  headerLeftButton: {
    padding: getPlatformResponsiveSpacing(8),
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: getPlatformResponsiveSize(20),
    borderWidth: 1,
    borderColor: '#FFD700',
    minWidth: getPlatformResponsiveSize(40),
    minHeight: getPlatformResponsiveSize(40),
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    overflow: 'visible',
  },
  headerRightButton: {
    padding: getPlatformResponsiveSpacing(8),
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: getPlatformResponsiveSize(16),
    borderWidth: 1,
    borderColor: '#FFD700',
    minWidth: getPlatformResponsiveSize(36),
    minHeight: getPlatformResponsiveSize(36),
    justifyContent: 'center',
    alignItems: 'center',
  },
  storeButton: {
    backgroundColor: '#FFD700',
    borderColor: '#FFFFFF',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
    elevation: 8,
  },
  startGameContainer: {
    backgroundColor: 'rgba(0, 0, 51, 0.9)',
    padding: getPlatformResponsiveSpacing(15),
    borderTopWidth: getPlatformResponsiveSize(2),
    borderTopColor: '#FFD700',
    zIndex: 3,
    elevation: 10,
    alignItems: 'center',
  },
  startGameButtonWrapper: {
    borderRadius: getPlatformResponsiveSize(25),
    overflow: 'hidden',
    width: '100%',
    maxWidth: isTablet() ? 400 : 300,
  },
  startGameButton: {
    backgroundColor: '#FFD700',
    borderRadius: getPlatformResponsiveSize(250),
    paddingVertical: Platform.OS === 'android' ? 12 : (Platform.OS === 'ios' ? getPlatformResponsiveSpacing(12) : getPlatformResponsiveSpacing(16)),
    paddingHorizontal: getPlatformResponsiveSpacing(24),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: getPlatformResponsiveSize(3),
    borderColor: '#FFFFFF',
    minHeight: Platform.OS === 'android' ? 55 : (Platform.OS === 'ios' ? getPlatformResponsiveSize(55) : getPlatformResponsiveSize(70)),
    position: 'relative',
    width: '100%',
    ...Platform.select({
      ios: {
        shadowColor: "#FFD700",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 15,
      },
      android: {
        elevation: 12,
      }
    }),
  },
  startGameButtonDisabled: {
    backgroundColor: '#999',
    opacity: 0.6,
  },
  startGameButtonText: {
    color: '#1A237E',
    fontSize: Platform.OS === 'android' ? 14 : (Platform.OS === 'ios' ? getPlatformResponsiveFont(16) : getPlatformResponsiveFont(isTablet() ? 24 : 20)),
    fontWeight: 'bold',
    textAlign: 'center',
    textShadowColor: 'rgba(255,255,255,0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  startGameSparkle1: {
    position: 'absolute',
    top: getPlatformResponsiveSpacing(8),
    left: getPlatformResponsiveSpacing(15),
  },
  startGameSparkle2: {
    position: 'absolute',
    bottom: getPlatformResponsiveSpacing(8),
    right: getPlatformResponsiveSpacing(15),
  },
  startGameSparkleText: {
    fontSize: getPlatformResponsiveFont(16),
  },
  bottomNavigation: {
    flexDirection: 'row',
    backgroundColor: 'rgba(26, 26, 46, 0.95)',
    borderTopWidth: getPlatformResponsiveSize(2),
    borderTopColor: '#FFD700',
    paddingVertical: getPlatformResponsiveSpacing(15),
    paddingHorizontal: getPlatformResponsiveSpacing(20),
    zIndex: 10,
    minHeight: getPlatformResponsiveSize(80),
  },
  bottomNavItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: getPlatformResponsiveSpacing(10),
    paddingHorizontal: getPlatformResponsiveSpacing(8),
    borderRadius: getPlatformResponsiveSize(15),
    minHeight: getPlatformResponsiveSize(60),
    justifyContent: 'center',
  },
  bottomNavItemActive: {
    backgroundColor: 'rgba(255, 215, 0, 0.15)',
  },
  bottomNavText: {
    color: '#FFFFFF',
    fontSize: Platform.OS === 'android' ? getPlatformResponsiveFont(14) : getPlatformResponsiveFont(16),
    fontWeight: 'bold',
    marginTop: getPlatformResponsiveSpacing(6),
    textAlign: 'center',
  },
  bottomNavTextActive: {
    color: '#FFD700',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  loadingText: {
    color: '#FFFFFF',
    fontSize: getPlatformResponsiveFont(18),
    textAlign: 'center',
    marginTop: getPlatformResponsiveSpacing(20),
  },
  infoButton: {
    padding: getPlatformResponsiveSpacing(8),
    minWidth: isTablet() ? getPlatformResponsiveSize(48) : (Platform.OS === 'android' ? 44 : 36),
    minHeight: isTablet() ? getPlatformResponsiveSize(48) : (Platform.OS === 'android' ? 44 : 36),
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.7)'
  },
  storeModalContainer: {
    width: isTablet() ? Math.min(600, SCREEN_WIDTH * 0.85) : SCREEN_WIDTH * 0.95,
    height: isTablet() ? Math.min(700, SCREEN_HEIGHT * 0.8) : SCREEN_HEIGHT * 0.85,
    backgroundColor: '#1A237E',
    borderRadius: getPlatformResponsiveSize(20),
    overflow: 'hidden',
    borderWidth: getPlatformResponsiveSize(4),
    borderColor: '#FFD700',
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
      },
      android: {
        elevation: 10,
      }
    })
  },
  storeModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: getPlatformResponsiveSize(2),
    borderBottomColor: '#FFD700',
    paddingHorizontal: getPlatformResponsiveSpacing(20),
    paddingVertical: getPlatformResponsiveSpacing(15),
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  storeModalTitle: {
    fontSize: getPlatformResponsiveFont(24),
    fontWeight: 'bold',
    color: '#FFD700',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  storeModalCloseButton: {
    padding: getPlatformResponsiveSpacing(8),
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: getPlatformResponsiveSize(16),
    borderWidth: 1,
    borderColor: '#FFD700',
    minWidth: getPlatformResponsiveSize(36),
    minHeight: getPlatformResponsiveSize(36),
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingsModalContainer: {
    width: isTablet() ? Math.min(500, SCREEN_WIDTH * 0.6) : (Platform.OS === 'android' ? 320 : 350),
    backgroundColor: 'white',
    borderRadius: getPlatformResponsiveSize(20),
    padding: 0,
    maxHeight: '100%',
    minHeight: getPlatformResponsiveSize(300),
    borderWidth: getPlatformResponsiveSize(4),
    borderColor: '#FFD700',
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
      },
      android: {
        elevation: 10,
      }
    })
  },
  settingsModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: getPlatformResponsiveSize(2),
    borderBottomColor: '#FFD700',
    paddingHorizontal: getPlatformResponsiveSpacing(15),
    paddingVertical: getPlatformResponsiveSpacing(12),
    backgroundColor: 'rgba(26, 35, 126, 0.9)',
    borderTopLeftRadius: getPlatformResponsiveSize(17),
    borderTopRightRadius: getPlatformResponsiveSize(17),
  },
  settingsModalTitle: {
    fontSize: getPlatformResponsiveFont(24),
    fontWeight: 'bold',
    color: '#FFD700',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  settingsModalCloseButtonWrapper: {
    borderRadius: getPlatformResponsiveSize(20),
    overflow: 'hidden'
  },
  settingsModalCloseButton: {
    padding: getPlatformResponsiveSpacing(8),
    minWidth: getPlatformResponsiveSize(40),
    minHeight: getPlatformResponsiveSize(40),
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: 'rgba(26, 35, 126, 0.95)',
    borderRadius: getPlatformResponsiveSize(20),
    padding: getPlatformResponsiveSpacing(20),
    width: isTablet() ? Math.min(500, SCREEN_WIDTH * 0.6) : SCREEN_WIDTH * 0.85,
    borderWidth: getPlatformResponsiveSize(3),
    borderColor: '#FFD700',
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
      },
      android: {
        elevation: 10,
      }
    })
  },
  modalTitle: {
    fontSize: getPlatformResponsiveFont(24),
    fontWeight: 'bold',
    color: '#FFD700',
    marginBottom: getPlatformResponsiveSpacing(15),
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  modalText: {
    color: '#FFFFFF',
    fontSize: getPlatformResponsiveFont(16),
    marginBottom: getPlatformResponsiveSpacing(20),
    textAlign: 'center',
    lineHeight: getPlatformResponsiveFont(22)
  },
  modalButtonWrapper: {
    borderRadius: getPlatformResponsiveSize(25),
    overflow: 'hidden',
    width: '100%'
  },
  modalButton: {
    backgroundColor: '#FFD700',
    borderRadius: getPlatformResponsiveSize(25),
    padding: getPlatformResponsiveSpacing(12),
    alignItems: 'center',
    borderWidth: getPlatformResponsiveSize(2),
    borderColor: '#FFFFFF'
  },
  modalButtonText: {
    color: '#1A237E',
    fontWeight: 'bold',
    fontSize: getPlatformResponsiveFont(18)
  },
  daresOnlyWarningContainer: {
    backgroundColor: 'rgba(26, 35, 126, 0.95)',
    borderRadius: getPlatformResponsiveSize(20),
    padding: getPlatformResponsiveSpacing(20),
    width: isTablet() ? Math.min(500, SCREEN_WIDTH * 0.6) : SCREEN_WIDTH * 0.85,
    borderWidth: getPlatformResponsiveSize(3),
    borderColor: '#FF6B6B',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: "#FF0000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
      },
      android: {
        elevation: 10,
      }
    })
  },
  daresOnlyWarningTitle: {
    fontSize: getPlatformResponsiveFont(24),
    fontWeight: 'bold',
    color: '#FF6B6B',
    marginBottom: getPlatformResponsiveSpacing(15),
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  daresOnlyWarningText: {
    color: '#FFFFFF',
    fontSize: getPlatformResponsiveFont(16),
    marginBottom: getPlatformResponsiveSpacing(20),
    textAlign: 'center',
    lineHeight: getPlatformResponsiveFont(22)
  },
  daresOnlyWarningButtonWrapper: {
    borderRadius: getPlatformResponsiveSize(25),
    overflow: 'hidden',
    marginTop: getPlatformResponsiveSpacing(15),
    width: '100%',
  },
  daresOnlyWarningButton: {
    backgroundColor: '#FF6B6B',
    borderRadius: getPlatformResponsiveSize(25),
    padding: getPlatformResponsiveSpacing(12),
    alignItems: 'center',
    width: '100%',
    borderWidth: getPlatformResponsiveSize(2),
    borderColor: '#FFFFFF',
    marginTop: getPlatformResponsiveSpacing(10)
  },
  daresOnlyWarningButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: getPlatformResponsiveFont(18)
  },
  achievementNotificationBadge: {
    position: 'absolute',
    top: getPlatformResponsiveSpacing(-6),
    right: getPlatformResponsiveSpacing(-6),
    backgroundColor: '#FF4444',
    borderRadius: getPlatformResponsiveSize(12),
    paddingHorizontal: getPlatformResponsiveSpacing(6),
    paddingVertical: getPlatformResponsiveSpacing(2),
    minWidth: getPlatformResponsiveSize(24),
    minHeight: getPlatformResponsiveSize(20),
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    zIndex: 10,
  },
  achievementNotificationText: {
    color: '#FFFFFF',
    fontSize: getPlatformResponsiveFont(11),
    fontWeight: 'bold',
  },
  gameShowModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  curtainLeft: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    backgroundColor: '#8B0000',
    zIndex: 1,
    borderRightWidth: 5,
    borderRightColor: '#FFD700',
  },
  curtainRight: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    backgroundColor: '#8B0000',
    zIndex: 1,
    borderLeftWidth: 5,
    borderLeftColor: '#FFD700',
  },
  modalSpotlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 50,
  },
  gameShowModalContainer: {
    backgroundColor: 'rgba(26, 35, 126, 0.95)',
    borderRadius: responsiveModalSize(25),
    padding: responsiveModalSpacing(20),
    width: isTablet() ? Math.min(600, SCREEN_WIDTH * 0.9) : SCREEN_WIDTH * 0.92,
    maxHeight: SCREEN_HEIGHT * 0.85,
    borderWidth: responsiveModalSize(4),
    borderColor: '#FFD700',
    zIndex: 2,
    ...Platform.select({
      ios: {
        shadowColor: "#FFD700",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 1,
        shadowRadius: 20,
      },
      android: {
        elevation: 20,
      }
    }),
  },
  gameShowModalHeader: {
    alignItems: 'center',
    marginBottom: responsiveModalSpacing(15),
    position: 'relative',
  },
  modalSparkle1: {
    position: 'absolute',
    top: -10,
    left: 20,
  },
  modalSparkle2: {
    position: 'absolute',
    top: 5,
    right: 30,
  },
  modalSparkle3: {
    position: 'absolute',
    top: -5,
    left: '50%',
    marginLeft: -10,
  },
  modalSparkleText: {
    fontSize: responsiveModalFont(24),
  },
  gameShowModalTitle: {
    fontSize: Platform.OS === 'android' ? 16 : responsiveModalFont(isTablet() ? 28 : 22),
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
    marginBottom: responsiveModalSpacing(8),
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
  },
  gameShowModalSubtitle: {
    fontSize: responsiveModalFont(isTablet() ? 16 : 12),
    color: '#FFFFFF',
    textAlign: 'center',
    fontStyle: 'italic',
    opacity: 0.9,
  },
  modalCloseButton: {
    position: 'absolute',
    top: -5,
    right: 0,
    padding: responsiveModalSpacing(10),
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: responsiveModalSize(20),
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  gameShowButtonsContainer: {
    gap: responsiveModalSpacing(12),
    paddingBottom: responsiveModalSpacing(10),
  },
  gameShowButton: {
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    borderRadius: responsiveModalSize(20),
    padding: responsiveModalSpacing(15),
    alignItems: 'center',
    borderWidth: responsiveModalSize(3),
    borderColor: '#FFD700',
    position: 'relative',
    minHeight: responsiveModalSize(100),
    ...Platform.select({
      ios: {
        shadowColor: "#FFD700",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.6,
        shadowRadius: 10,
      },
      android: {
        elevation: 8,
      }
    }),
  },
  gameShowButtonDisabled: {
    opacity: 0.5,
    borderColor: '#999',
  },
  gameShowButtonIcon: {
    marginBottom: responsiveModalSpacing(8),
    padding: responsiveModalSpacing(6),
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderRadius: responsiveModalSize(25),
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  gameShowButtonTitle: {
    fontSize: responsiveModalFont(isTablet() ? 22 : 18),
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
    marginBottom: responsiveModalSpacing(6),
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  gameShowButtonDesc: {
    fontSize: responsiveModalFont(isTablet() ? 14 : 11),
    color: '#FFFFFF',
    textAlign: 'center',
    opacity: 0.9,
    lineHeight: responsiveModalFont(16),
    paddingHorizontal: responsiveModalSpacing(8),
  },
  gameShowButtonWarning: {
    fontSize: responsiveModalFont(11),
    color: '#FF6B6B',
    textAlign: 'center',
    marginTop: responsiveModalSpacing(4),
    fontWeight: 'bold',
  },
  gameShowInfoButton: {
    position: 'absolute',
    top: responsiveModalSpacing(6),
    right: responsiveModalSpacing(6),
    padding: responsiveModalSpacing(4),
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: responsiveModalSize(12),
    borderWidth: 1,
    borderColor: '#FFD700',
  },
});

export default HomeScreen;
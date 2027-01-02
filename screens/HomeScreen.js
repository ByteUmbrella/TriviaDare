import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ImageBackground,
  StyleSheet,
  Modal,
  Animated,
  Platform,
  KeyboardAvoidingView,
  TouchableWithoutFeedback,
  Alert,
  BackHandler,
  ToastAndroid,
  Keyboard,
  ActivityIndicator,
  Easing,
  StatusBar,
  useWindowDimensions,
  ScrollView,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/FontAwesome';
import * as Haptics from 'expo-haptics';
import { Asset } from 'expo-asset';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import { signInAnonymously } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useGame } from '../Context/GameContext';
import PopUpAlert from '../Context/PopUpAlert';
import AchievementModal, {
  ACHIEVEMENTS_DATA,
  loadAchievements,
  getUnacknowledgedCount,
} from '../Context/AchievementModal';
import { achievementTracker } from '../Context/AchievementTracker';
import SettingsContent, { useSettings } from '../Context/Settings';
import triviaPacks from '../Context/triviaPacks';
import StoreScreen from '../Context/StoreScreen';
import { useFirebase } from '../Context/multiplayer/FirebaseContext';
import { auth } from '../config/firebaseConfig';
import { LeaderboardRewards } from '../config/LeaderboardRewards';
import HomeBanner from '../components/HomeBanner';

import { useTheme } from '../Context/Holiday/ThemeContext';
import { HalloweenDecorations } from '../Context/Holiday/HalloweenComponents';
import { ChristmasDecorations } from '../Context/Holiday/ChristmasComponents';
import { ValentinesDecorations } from '../Context/Holiday/ValentinesComponents';
import { SummerDecorations } from '../Context/Holiday/SummerComponents';

import { Audio as AudioModule } from '../config/AudioPlayer';

const MAX_PLAYERS = 6;
const LAST_PLAYERS_STORAGE_KEY = '@triviadare_last_players_v1';
const MAX_SAVED_PLAYERS = 8;

/* Lifted Neon Late-Night Arcade Palette */
const ARCADE = {
  bgDeep: '#12082E',
  bgPlum: '#251259',
  stageGlass: 'rgba(36, 18, 86, 0.80)',
  slotBg: 'rgba(18, 8, 46, 0.82)',
  gold: '#FBBF24',
  magenta: '#F43F8E',
  cyan: '#22D3EE',
  mint: '#34D399',
  violet: '#C084FC',
  coral: '#FB7185',
};

const PODIUM_NEONS = [
  { color: '#FBBF24', bg: 'rgba(251, 191, 36, 0.18)', text: '#14082E' },
  { color: '#22D3EE', bg: 'rgba(34, 211, 238, 0.18)', text: '#082F49' },
  { color: '#F472B6', bg: 'rgba(244, 114, 182, 0.18)', text: '#3B0724' },
  { color: '#34D399', bg: 'rgba(52, 211, 153, 0.18)', text: '#052E16' },
  { color: '#C084FC', bg: 'rgba(192, 132, 252, 0.18)', text: '#1E1B4B' },
  { color: '#FB923C', bg: 'rgba(251, 146, 60, 0.18)', text: '#431407' },
];

const DARE_TEASERS = [
  'Act out a famous movie scene in 10 seconds—no words!',
  'Speak like a dramatic game-show host until your next turn.',
  'Strike your best victory pose for a 5-second freeze.',
  'Name 5 world capitals in 8 seconds or take the dare!',
  'Hum a theme song until someone in the room guesses it.',
  'Deliver a 10-second Oscar speech thanking everyone on stage.',
];

const PODIUM_TITLES = [
  'First in the Hot Seat',
  'Prime-Time Challenger',
  'Wildcard Contender',
  'Crowd Favorite',
  'Dare Specialist',
  'Anchor Seat • Closer',
];

const triggerHaptic = (type = 'light') => {
  try {
    if (type === 'success') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } else if (type === 'warning') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    } else if (type === 'medium') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  } catch {
    // Ignore on unsupported devices
  }
};

const showToast = (message) => {
  if (Platform.OS === 'android') {
    try {
      ToastAndroid.show(message, ToastAndroid.SHORT);
    } catch (error) {
      console.warn('Toast error:', error);
    }
  }
};

const chunk = (array, size) => {
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
};

const useResponsive = () => {
  const { width, height } = useWindowDimensions();
  const aspectRatio = height / Math.max(width, 1);
  const tablet =
    (Platform.OS === 'ios' && ((width >= 768 && height >= 1024) || aspectRatio < 1.6)) ||
    (Platform.OS !== 'ios' && (width >= 600 || aspectRatio < 1.6));

  const scaleFactor = tablet
    ? 1.25
    : height < 620 || width < 350
      ? 0.86
      : height < 720
        ? 0.94
        : 1;

  const s = useCallback((value) => Math.round(value * scaleFactor), [scaleFactor]);
  const f = useCallback((value) => Math.round(value * scaleFactor), [scaleFactor]);

  return { width, height, tablet, s, f };
};

class PlayerListErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('PlayerList error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={{ padding: 20, alignItems: 'center' }}>
          <Text style={{ color: ARCADE.gold, fontSize: 16, textAlign: 'center' }}>
            Something went wrong with the player list. Please restart the app.
          </Text>
        </View>
      );
    }
    return this.props.children;
  }
}

const StageBulbRow = ({ primaryColor, secondaryColor = ARCADE.magenta, count = 12, s }) => {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 780,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 780,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const evenOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] });
  const oddOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] });
  const bulbs = useMemo(() => Array.from({ length: count }, (_, i) => i), [count]);

  return (
    <View style={[styles.bulbStrip, { paddingHorizontal: s(14), paddingVertical: s(6) }]}>
      {bulbs.map((i) => {
        const isEven = i % 2 === 0;
        const bulbColor = isEven ? primaryColor : secondaryColor;
        return (
          <Animated.View
            key={i}
            style={{
              width: s(6),
              height: s(6),
              borderRadius: s(3),
              backgroundColor: bulbColor,
              opacity: isEven ? evenOpacity : oddOpacity,
              shadowColor: bulbColor,
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 0.9,
              shadowRadius: 4,
            }}
          />
        );
      })}
    </View>
  );
};

const PodiumSlot = ({
  name,
  index,
  totalCount,
  isSelected,
  isReturning,
  onSelect,
  onRemove,
  onMoveUp,
  onMoveDown,
  s,
  f,
}) => {
  const appear = useRef(new Animated.Value(0)).current;
  const neon = PODIUM_NEONS[index % PODIUM_NEONS.length];

  useEffect(() => {
    Animated.timing(appear, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [appear]);

  const handleDelete = () => {
    triggerHaptic('warning');
    Animated.timing(appear, {
      toValue: 0,
      duration: 150,
      useNativeDriver: true,
    }).start(() => {
      onRemove(name);
      showToast('Player removed');
    });
  };

  const subtitle = isSelected
    ? 'Editing name above • Tap check to save'
    : isReturning
      ? `${PODIUM_TITLES[index % PODIUM_TITLES.length]} • Returning`
      : PODIUM_TITLES[index % PODIUM_TITLES.length];

  return (
    <Animated.View style={{ opacity: appear, marginBottom: s(7) }}>
      <TouchableOpacity
        activeOpacity={0.82}
        onPress={() => onSelect(name)}
        style={[
          styles.podiumRow,
          {
            paddingVertical: s(9),
            paddingHorizontal: s(11),
            borderRadius: s(14),
            borderColor: isSelected ? ARCADE.mint : `${neon.color}66`,
            backgroundColor: isSelected ? 'rgba(52, 211, 153, 0.18)' : ARCADE.slotBg,
            shadowColor: neon.color,
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.25,
            shadowRadius: 6,
          },
        ]}
      >
        <View
          style={[
            styles.slotNumberBox,
            {
              width: s(34),
              height: s(34),
              borderRadius: s(10),
              backgroundColor: isSelected ? neon.color : neon.bg,
              borderColor: neon.color,
            },
          ]}
        >
          <Text
            style={{
              fontSize: f(13),
              fontWeight: '900',
              color: isSelected ? neon.text : neon.color,
            }}
          >
            0{index + 1}
          </Text>
        </View>

        <View style={{ flex: 1, marginLeft: s(11) }}>
          <Text numberOfLines={1} style={{ color: '#FFFFFF', fontSize: f(16), fontWeight: '700' }}>
            {name}
          </Text>
          <Text
            numberOfLines={1}
            style={{
              color: isSelected ? ARCADE.mint : 'rgba(255, 255, 255, 0.65)',
              fontSize: f(10),
              fontWeight: '600',
              marginTop: s(1),
            }}
          >
            {subtitle}
          </Text>
        </View>

        {totalCount > 1 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(4), marginRight: s(8) }}>
            <TouchableOpacity
              disabled={index === 0}
              onPress={() => onMoveUp(index)}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              style={[
                styles.reorderBtn,
                { width: s(24), height: s(26), borderRadius: s(7), opacity: index === 0 ? 0.24 : 0.9 },
              ]}
            >
              <Icon name="chevron-up" size={f(10)} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity
              disabled={index === totalCount - 1}
              onPress={() => onMoveDown(index)}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              style={[
                styles.reorderBtn,
                {
                  width: s(24),
                  height: s(26),
                  borderRadius: s(7),
                  opacity: index === totalCount - 1 ? 0.24 : 0.9,
                },
              ]}
            >
              <Icon name="chevron-down" size={f(10)} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity
          onPress={handleDelete}
          hitSlop={{ top: 10, bottom: 10, left: 8, right: 10 }}
          style={[styles.removeBtn, { width: s(28), height: s(28), borderRadius: s(14) }]}
        >
          <Icon name="times" size={f(12)} color="#FFFFFF" />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
};

const LeaderboardItem = ({ item, currentUserId, activeFriendsCount, primaryColor, s, f }) => {
  const isCurrentUser = item.userId === currentUserId;
  const isTopThree = item.rank <= 3;
  const rewardsActive = activeFriendsCount >= LeaderboardRewards.MINIMUM_FRIENDS_FOR_REWARDS;

  let potentialXP = 0;
  if (rewardsActive) {
    switch (item.rank) {
      case 1:
        potentialXP = LeaderboardRewards.XP_REWARDS.FIRST_PLACE;
        break;
      case 2:
        potentialXP = LeaderboardRewards.XP_REWARDS.SECOND_PLACE;
        break;
      case 3:
        potentialXP = LeaderboardRewards.XP_REWARDS.THIRD_PLACE;
        break;
      default:
        potentialXP = LeaderboardRewards.XP_REWARDS.PARTICIPATION;
        break;
    }
  }

  const rankBadge =
    item.rank === 1
      ? { icon: '🥇', color: primaryColor }
      : item.rank === 2
        ? { icon: '🥈', color: '#E2E8F0' }
        : item.rank === 3
          ? { icon: '🥉', color: '#FDBA74' }
          : { icon: `${item.rank}`, color: '#FFFFFF' };

  return (
    <View
      style={[
        styles.leaderboardRow,
        {
          padding: s(10),
          borderRadius: s(12),
          marginBottom: s(6),
          backgroundColor: isCurrentUser
            ? 'rgba(244, 63, 142, 0.24)'
            : isTopThree
              ? 'rgba(251, 191, 36, 0.12)'
              : ARCADE.slotBg,
          borderColor: isCurrentUser ? ARCADE.magenta : 'rgba(255,255,255,0.1)',
          borderWidth: 1,
        },
      ]}
    >
      <View style={{ width: s(28), alignItems: 'center' }}>
        <Text style={{ fontSize: f(14), fontWeight: 'bold', color: rankBadge.color }}>
          {rankBadge.icon}
        </Text>
      </View>

      <View style={{ flex: 1, marginLeft: s(8) }}>
        <Text
          numberOfLines={1}
          style={{
            fontSize: f(14),
            fontWeight: '700',
            color: isCurrentUser ? primaryColor : '#FFFFFF',
          }}
        >
          {item.displayName}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: s(2), gap: s(8) }}>
          <Text style={{ fontSize: f(11), color: 'rgba(255,255,255,0.75)' }}>
            {item.levelBadge} Lv{item.currentLevel}
          </Text>
          {rewardsActive && potentialXP > 0 && (
            <Text style={{ fontSize: f(10), color: ARCADE.mint, fontWeight: '700' }}>
              +{potentialXP} XP
            </Text>
          )}
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: s(12) }}>
        <View style={{ alignItems: 'center', minWidth: s(42) }}>
          <Text style={{ fontSize: f(13), fontWeight: 'bold', color: ARCADE.cyan }}>
            {item.weeklyGames || 0}
          </Text>
          <Text style={{ fontSize: f(9), color: 'rgba(255,255,255,0.6)' }}>Games</Text>
        </View>
        <View style={{ alignItems: 'center', minWidth: s(48) }}>
          <Text style={{ fontSize: f(13), fontWeight: 'bold', color: primaryColor }}>
            {(item.weeklyScore || 0).toLocaleString()}
          </Text>
          <Text style={{ fontSize: f(9), color: 'rgba(255,255,255,0.6)' }}>Score</Text>
        </View>
      </View>
    </View>
  );
};

const LeaderboardsSection = ({ s, f, accentColor }) => {
  const firebase = useFirebase();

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

      const leaderboard = await firebase.getFriendsLeaderboard({
        includeWeeklyStats: true,
        sortBy: 'weeklyScore',
        limit: 20,
        includeCurrentUser: true,
      });

      setLeaderboardData(leaderboard);

      if (leaderboard.length > 0 && firebase.userProfile?.userId) {
        const currentRewardInfo = LeaderboardRewards.checkCurrentUserRewards(
          leaderboard,
          firebase.userProfile.userId
        );
        setRewardInfo(currentRewardInfo);

        const weekString = LeaderboardRewards.getCurrentWeekString();
        if (
          lastRewardCheck !== weekString &&
          currentRewardInfo.eligible &&
          !currentRewardInfo.participationBonus
        ) {
          LeaderboardRewards.showRewardNotification(currentRewardInfo);
          setLastRewardCheck(weekString);
        }
      }
    } catch (error) {
      console.error('[HomeScreen] Error loading leaderboard:', error);
      setLeaderboardError(error.message);
    } finally {
      setLeaderboardLoading(false);
    }
  }, [firebase, lastRewardCheck]);

  const updateWeeklyResetInfo = useCallback(() => {
    if (firebase.getWeeklyResetInfo) {
      setWeeklyResetInfo(firebase.getWeeklyResetInfo());
    }
  }, [firebase]);

  useEffect(() => {
    if (firebase.isAuthenticated && !firebase.friendsLoading) {
      loadLeaderboardData();
      updateWeeklyResetInfo();

      if (firebase.checkAndPerformWeeklyReset) {
        firebase
          .checkAndPerformWeeklyReset()
          .then(async (result) => {
            if (result.success && result.message !== 'No reset needed' && leaderboardData.length > 0) {
              const rewardResult = await LeaderboardRewards.awardWeeklyRewards(
                leaderboardData,
                firebase,
                firebase.userProfile?.userId
              );
              if (rewardResult.success && rewardResult.currentUserReward) {
                LeaderboardRewards.showRewardNotification({
                  eligible: true,
                  ...rewardResult.currentUserReward,
                });
              }
              setTimeout(loadLeaderboardData, 1000);
            }
          })
          .catch((error) => console.error('[HomeScreen] Weekly reset error:', error));
      }
    }
  }, [firebase.isAuthenticated, firebase.friendsLoading, loadLeaderboardData, updateWeeklyResetInfo]);

  const activeFriendsCount = leaderboardData.length;
  const rewardsActive = activeFriendsCount >= LeaderboardRewards.MINIMUM_FRIENDS_FOR_REWARDS;

  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.sectionHeader, { marginBottom: s(10) }]}>
        <View
          style={[
            styles.sectionPill,
            {
              backgroundColor: accentColor,
              paddingHorizontal: s(18),
              paddingVertical: s(6),
              borderRadius: s(20),
            },
          ]}
        >
          <Icon name="trophy" size={f(14)} color={ARCADE.bgDeep} style={{ marginRight: s(6) }} />
          <Text style={[styles.sectionPillText, { fontSize: f(14), color: ARCADE.bgDeep }]}>
            FRIENDS LEADERBOARD
          </Text>
        </View>
      </View>

      {weeklyResetInfo && (
        <Text
          style={{
            fontSize: f(11),
            color: ARCADE.mint,
            textAlign: 'center',
            marginBottom: s(8),
            fontWeight: '600',
          }}
        >
          Resets Sunday • {weeklyResetInfo.resetText} •{' '}
          {rewardsActive
            ? '🏆 Rewards Active!'
            : `Need ${LeaderboardRewards.MINIMUM_FRIENDS_FOR_REWARDS - activeFriendsCount} more friends`}
        </Text>
      )}

      {rewardInfo && rewardInfo.eligible && rewardsActive && (
        <View
          style={{
            backgroundColor: 'rgba(251, 191, 36, 0.14)',
            borderRadius: s(8),
            padding: s(6),
            marginBottom: s(8),
            borderWidth: 1,
            borderColor: 'rgba(251, 191, 36, 0.4)',
          }}
        >
          <Text style={{ color: accentColor, fontSize: f(11), textAlign: 'center', fontWeight: '600' }}>
            {rewardInfo.participationBonus
              ? `+${rewardInfo.xpReward} XP for staying active! 🎮`
              : `+${rewardInfo.xpReward} XP for ${rewardInfo.rank}${
                  rewardInfo.rank === 1 ? 'st' : rewardInfo.rank === 2 ? 'nd' : 'rd'
                } place! 🏆`}
          </Text>
        </View>
      )}

      <View style={{ flex: 1 }}>
        {!firebase.isAuthenticated ? (
          <View style={styles.emptyStage}>
            <Icon name="user-plus" size={f(36)} color={accentColor} />
            <Text style={[styles.emptyTitle, { color: accentColor, fontSize: f(18), marginTop: s(10) }]}>
              Sign In to Compete!
            </Text>
            <Text style={[styles.emptySubtitle, { fontSize: f(14), marginTop: s(4) }]}>
              Create an account to unlock weekly rankings and XP rewards.
            </Text>
          </View>
        ) : leaderboardLoading && leaderboardData.length === 0 ? (
          <View style={styles.emptyStage}>
            <ActivityIndicator size="large" color={accentColor} />
            <Text style={[styles.emptyTitle, { color: accentColor, fontSize: f(16), marginTop: s(10) }]}>
              Loading Rankings...
            </Text>
          </View>
        ) : leaderboardError ? (
          <View style={styles.emptyStage}>
            <Icon name="exclamation-triangle" size={f(36)} color={ARCADE.coral} />
            <Text style={[styles.emptyTitle, { fontSize: f(18), marginTop: s(8), color: '#FFFFFF' }]}>
              Couldn't Load Rankings
            </Text>
            <Text style={[styles.emptySubtitle, { fontSize: f(13), marginTop: s(4) }]}>
              {leaderboardError}
            </Text>
            <TouchableOpacity
              style={[
                styles.primaryActionChip,
                { backgroundColor: accentColor, marginTop: s(12), paddingHorizontal: s(16), paddingVertical: s(8) },
              ]}
              onPress={() => {
                loadLeaderboardData();
                updateWeeklyResetInfo();
              }}
            >
              <Text style={{ color: ARCADE.bgDeep, fontWeight: '700', fontSize: f(13) }}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : leaderboardData.length === 0 ? (
          <View style={styles.emptyStage}>
            <Icon name="users" size={f(36)} color={accentColor} />
            <Text style={[styles.emptyTitle, { color: accentColor, fontSize: f(18), marginTop: s(10) }]}>
              Add Friends to Compete!
            </Text>
            <Text style={[styles.emptySubtitle, { fontSize: f(14), marginTop: s(4) }]}>
              Tap the add-friend icon in the top left to invite your crew.
            </Text>
          </View>
        ) : (
          <FlatList
            data={leaderboardData}
            keyExtractor={(item) => item.userId}
            renderItem={({ item }) => (
              <LeaderboardItem
                item={item}
                currentUserId={firebase.userProfile?.userId}
                activeFriendsCount={activeFriendsCount}
                primaryColor={accentColor}
                s={s}
                f={f}
              />
            )}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </View>
  );
};

const HomeScreen = ({ navigation }) => {
  const { width, height, tablet, s, f } = useResponsive();
  const insets = useSafeAreaInsets();

  const {
    isHalloweenMode,
    currentHoliday,
    getStyle,
    getColor,
    getGradient,
    getText,
    getIcon,
    colors,
    ThemedStatusBar,
  } = useTheme();

  const isSpecialHoliday = Boolean(isHalloweenMode || (currentHoliday && currentHoliday !== 'default'));
  const accentColor = isSpecialHoliday ? colors.primary : ARCADE.gold;
  const secondaryNeon = isSpecialHoliday ? colors.primary : ARCADE.magenta;
  const backdropGradient = isSpecialHoliday
    ? getGradient()
    : ['rgba(18, 8, 46, 0.72)', 'rgba(37, 18, 89, 0.80)', 'rgba(18, 8, 46, 0.92)'];

  const gameContext = useGame();
  const players = gameContext?.players || [];
  const setPlayers = gameContext?.setPlayers || (() => {});

  const { isGloballyMuted, getEffectiveVolume, audioVolume } = useSettings();
  const firebase = useFirebase();

  const [newPlayer, setNewPlayer] = useState('');
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [lastPlayers, setLastPlayers] = useState([]);
  const [currentMode, setCurrentMode] = useState('single');
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);

  const [isStoreModalVisible, setStoreModalVisible] = useState(false);
  const [isAchievementsModalVisible, setAchievementsModalVisible] = useState(false);
  const [isSettingsModalVisible, setSettingsModalVisible] = useState(false);
  const [isGameModeModalVisible, setGameModeModalVisible] = useState(false);
  const [isDaresOnlyWarningVisible, setDaresOnlyWarningVisible] = useState(false);
  const [isHowToPlayVisible, setHowToPlayVisible] = useState(false);
  const [isPackPreviewVisible, setPackPreviewVisible] = useState(false);
  const [modeInfoModal, setModeInfoModal] = useState(null);

  const [achievements, setAchievements] = useState(ACHIEVEMENTS_DATA || []);
  const [achievementTrackerInitialized, setAchievementTrackerInitialized] = useState(false);
  const [teaserIndex, setTeaserIndex] = useState(0);
  const [isPackScreenReady, setPackScreenReady] = useState(false);
  const [isLoading, setIsLoading] = useState(Platform.OS === 'android');

  const inputRef = useRef(null);
  const backgroundMusicRef = useRef(null);
  const storeSecretTapRef = useRef(null);

  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleScale = useRef(new Animated.Value(0.92)).current;
  const spotlightRotate = useRef(new Animated.Value(0)).current;
  const addButtonScale = useRef(new Animated.Value(1)).current;

  const modalSlideUp = useRef(new Animated.Value(height)).current;
  const modalOpacity = useRef(new Animated.Value(0)).current;
  const curtainLeft = useRef(new Animated.Value(-width / 2)).current;
  const curtainRight = useRef(new Animated.Value(width / 2)).current;

  const unacknowledgedAchievements = firebase.isAuthenticated
    ? getUnacknowledgedCount(achievements || [])
    : 0;

  const userNickname = firebase.userProfile?.profile?.nickname || firebase.userProfile?.username;
  const canQuickAddSelf =
    firebase.isAuthenticated &&
    Boolean(userNickname) &&
    !players.includes(userNickname) &&
    players.length < MAX_PLAYERS;

  const availableLastPlayers = useMemo(() => {
    return lastPlayers.filter(
      (saved) =>
        !players.some((active) => active.toLowerCase() === saved.toLowerCase()) &&
        (!userNickname || saved.toLowerCase() !== userNickname.toLowerCase())
    );
  }, [lastPlayers, players, userNickname]);

  const allTriviaPacks = useMemo(() => {
    return Object.values(triviaPacks.TRIVIA_PACKS || {}).flat();
  }, []);

  const featuredPack = useMemo(() => {
    if (!allTriviaPacks.length) {
      return {
        title: 'Party & Pop Culture',
        description: 'A lively mix of crowd-pleasing trivia questions for the whole room.',
        isPremium: false,
      };
    }
    const picked = allTriviaPacks[Math.floor(teaserIndex / 2) % allTriviaPacks.length];
    return {
      title: picked?.title || picked?.name || 'Party & Pop Culture',
      description:
        picked?.description ||
        'Test your trivia knowledge—miss a question and take on a physical dare for redemption!',
      isPremium: Boolean(picked?.isPremium || picked?.premium || picked?.price),
    };
  }, [allTriviaPacks, teaserIndex]);

  useEffect(() => {
    AsyncStorage.getItem(LAST_PLAYERS_STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setLastPlayers(parsed.filter((item) => typeof item === 'string'));
          }
        }
      })
      .catch((err) => console.warn('Failed to load last players:', err));
  }, []);

  const persistLastPlayers = useCallback(async (namesToSave) => {
    try {
      setLastPlayers((prev) => {
        const merged = [];
        [...namesToSave, ...prev].forEach((name) => {
          const clean = (name || '').trim();
          if (clean && !merged.some((m) => m.toLowerCase() === clean.toLowerCase())) {
            merged.push(clean);
          }
        });
        const sliced = merged.slice(0, MAX_SAVED_PLAYERS);
        AsyncStorage.setItem(LAST_PLAYERS_STORAGE_KEY, JSON.stringify(sliced)).catch(() => {});
        return sliced;
      });
    } catch (error) {
      console.warn('Failed to save last players:', error);
    }
  }, []);

  const handleClearHistory = () => {
    triggerHaptic('warning');
    setLastPlayers([]);
    AsyncStorage.removeItem(LAST_PLAYERS_STORAGE_KEY).catch(() => {});
    showToast('Recent players cleared');
  };

  useEffect(() => {
    let active = true;
    const silentFirebaseAuth = async () => {
      try {
        await new Promise((resolve) => setTimeout(resolve, 800));
        if (!active || auth.currentUser) return;

        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            await signInAnonymously(auth);
            await AsyncStorage.setItem('silent_firebase_auth', 'true').catch(() => {});
            await AsyncStorage.setItem('silent_auth_timestamp', Date.now().toString()).catch(() => {});
            break;
          } catch {
            if (attempt === 3) break;
            await new Promise((resolve) => setTimeout(resolve, Math.pow(2, attempt) * 1000));
          }
        }
      } catch (error) {
        console.log('[HomeScreen] Silent auth setup error:', error.message);
      }
    };

    silentFirebaseAuth();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const initAchievements = async () => {
      try {
        if (firebase?.isAuthenticated && firebase?.user?.uid) {
          await achievementTracker.initializeWithFirebase(firebase);
          const loaded = await loadAchievements(firebase);
          if (active) setAchievements(loaded || []);
        } else {
          await achievementTracker.clearFirebaseState();
          if (active) setAchievements([]);
        }
      } catch (error) {
        console.error('Error initializing achievements:', error);
        if (active) setAchievements([]);
      } finally {
        if (active) setAchievementTrackerInitialized(true);
      }
    };
    initAchievements();
    return () => {
      active = false;
    };
  }, [firebase?.user?.uid, firebase?.isAuthenticated]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'android') {
        StatusBar.setBarStyle('light-content', true);
        StatusBar.setBackgroundColor(getColor(ARCADE.bgDeep, '#1a0d00'), true);
        StatusBar.setTranslucent(false);
      }
      if (achievementTrackerInitialized) {
        loadAchievements(firebase)
          .then((loaded) => setAchievements(loaded || []))
          .catch(() => {});
      }
    }, [achievementTrackerInitialized, getColor, firebase])
  );

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;

      const onBackPress = () => {
        if (isHowToPlayVisible) {
          setHowToPlayVisible(false);
          return true;
        }
        if (isPackPreviewVisible) {
          setPackPreviewVisible(false);
          return true;
        }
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
        if (modeInfoModal) {
          setModeInfoModal(null);
          return true;
        }
        if (selectedPlayer) {
          setSelectedPlayer(null);
          setNewPlayer('');
          return true;
        }

        Alert.alert('Exit App', 'Are you sure you want to exit the app?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Exit', onPress: () => BackHandler.exitApp(), style: 'destructive' },
        ]);
        return true;
      };

      const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => sub.remove();
    }, [
      isHowToPlayVisible,
      isPackPreviewVisible,
      isSettingsModalVisible,
      isAchievementsModalVisible,
      isStoreModalVisible,
      isGameModeModalVisible,
      modeInfoModal,
      selectedPlayer,
    ])
  );

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(titleOpacity, { toValue: 1, duration: 450, useNativeDriver: true }),
      Animated.spring(titleScale, { toValue: 1, tension: 75, friction: 9, useNativeDriver: true }),
    ]).start();

    const spotlightLoop = Animated.loop(
      Animated.timing(spotlightRotate, {
        toValue: 1,
        duration: 24000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    spotlightLoop.start();

    return () => spotlightLoop.stop();
  }, [titleOpacity, titleScale, spotlightRotate]);

  useEffect(() => {
    let mounted = true;

    const preloadAssets = async () => {
      try {
        const packImages = Object.values(triviaPacks.TRIVIA_PACKS || {})
          .flat()
          .map((pack) => pack.image)
          .filter(Boolean);

        if (Platform.OS === 'android') {
          await Asset.loadAsync(require('../assets/gameshow.jpg'));
          for (const group of chunk(packImages, 3)) {
            await Promise.all(group.map((img) => Asset.loadAsync(img)));
          }
        } else {
          await Promise.all([
            Asset.loadAsync(require('../assets/gameshow.jpg')),
            ...packImages.map((img) => Asset.loadAsync(img)),
          ]);
        }

        if (AudioModule?.Sound?.createAsync) {
          const effectiveVolume = getEffectiveVolume ? getEffectiveVolume('homeScreen') : 0.6;
          const { sound } = await AudioModule.Sound.createAsync(
            require('../assets/Sounds/background.mp3'),
            {
              shouldPlay: effectiveVolume > 0,
              isLooping: false,
              volume: effectiveVolume,
            }
          );

          if (!mounted) {
            await sound.unloadAsync();
            return;
          }
          backgroundMusicRef.current = sound;
        }

        if (mounted) {
          setPackScreenReady(true);
          setIsLoading(false);
        }
      } catch (error) {
        console.warn('Asset/audio preload notice:', error?.message || error);
        if (mounted) {
          setPackScreenReady(true);
          setIsLoading(false);
        }
      }
    };

    preloadAssets();

    return () => {
      mounted = false;
      if (backgroundMusicRef.current) {
        backgroundMusicRef.current.stopAsync().catch(() => {});
        backgroundMusicRef.current.unloadAsync().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    const syncAudio = async () => {
      if (!backgroundMusicRef.current || !getEffectiveVolume) return;
      try {
        const effectiveVolume = getEffectiveVolume('homeScreen');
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
        console.warn('Audio sync warning:', error);
      }
    };
    syncAudio();
  }, [isGloballyMuted, audioVolume, getEffectiveVolume]);

  useEffect(() => {
    const unsubFocus = navigation.addListener('focus', () => {
      if (!backgroundMusicRef.current || !getEffectiveVolume) return;
      const vol = getEffectiveVolume('homeScreen');
      if (vol > 0) {
        backgroundMusicRef.current
          .setVolumeAsync(vol)
          .then(() => backgroundMusicRef.current.playAsync())
          .catch(() => {});
      }
    });

    const unsubBlur = navigation.addListener('blur', () => {
      backgroundMusicRef.current?.pauseAsync().catch(() => {});
    });

    return () => {
      unsubFocus();
      unsubBlur();
    };
  }, [navigation, getEffectiveVolume]);

  const handleSelectPlayer = useCallback(
    (player) => {
      triggerHaptic('light');
      if (selectedPlayer === player) {
        setSelectedPlayer(null);
        setNewPlayer('');
        showToast('Selection cleared');
      } else {
        setSelectedPlayer(player);
        setNewPlayer(player);
        inputRef.current?.focus();
        showToast(`${player} selected`);
      }
    },
    [selectedPlayer]
  );

  const handleAddOrUpdatePlayer = () => {
    const trimmed = (newPlayer || '').trim().slice(0, 14);
    if (!trimmed) return;

    const formatted = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);

    if (selectedPlayer) {
      triggerHaptic('success');
      setPlayers((prev) => prev.map((p) => (p === selectedPlayer ? formatted : p)));
      setSelectedPlayer(null);
      persistLastPlayers([formatted]);
      showToast(`${formatted} updated`);
    } else if (players.length < MAX_PLAYERS) {
      if (players.some((p) => p.toLowerCase() === formatted.toLowerCase())) {
        triggerHaptic('warning');
        showToast(`${formatted} is already in the game`);
        return;
      }
      triggerHaptic('medium');
      setPlayers((prev) => [...prev, formatted]);
      persistLastPlayers([formatted]);
      showToast(`${formatted} added`);
    }

    setNewPlayer('');
    if (Platform.OS === 'android') {
      Keyboard.dismiss();
    }

    Animated.sequence([
      Animated.timing(addButtonScale, { toValue: 0.88, duration: 75, useNativeDriver: true }),
      Animated.timing(addButtonScale, { toValue: 1, duration: 75, useNativeDriver: true }),
    ]).start();
  };

  const handleQuickAddName = (name) => {
    if (players.length >= MAX_PLAYERS) {
      triggerHaptic('warning');
      showToast('Max 6 contestants reached');
      return;
    }
    if (players.some((p) => p.toLowerCase() === name.toLowerCase())) return;
    triggerHaptic('medium');
    setPlayers((prev) => [...prev, name]);
    persistLastPlayers([name]);
    showToast(`${name} joined!`);
  };

  const handleMovePlayer = useCallback(
    (fromIndex, toIndex) => {
      if (toIndex < 0 || toIndex >= players.length) return;
      triggerHaptic('light');
      setPlayers((prev) => {
        const next = [...prev];
        const [moved] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, moved);
        return next;
      });
    },
    [players.length, setPlayers]
  );

  const handleShufflePlayers = () => {
    if (players.length < 2) return;
    triggerHaptic('medium');
    setPlayers((prev) => {
      const next = [...prev];
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    });
    showToast('Podium order shuffled!');
  };

  const handleRemovePlayer = useCallback(
    (player) => {
      if (selectedPlayer === player) {
        setSelectedPlayer(null);
        setNewPlayer('');
      }
      setPlayers((prev) => prev.filter((p) => p !== player));
    },
    [selectedPlayer, setPlayers]
  );

  const handleClearRoster = () => {
    triggerHaptic('warning');
    setSelectedPlayer(null);
    setNewPlayer('');
    setPlayers([]);
    showToast('Stage cleared');
  };

  const openGameModeModal = () => {
    triggerHaptic('medium');
    setGameModeModalVisible(true);
    modalSlideUp.setValue(height);
    modalOpacity.setValue(0);
    curtainLeft.setValue(-width / 2);
    curtainRight.setValue(width / 2);

    Animated.sequence([
      Animated.parallel([
        Animated.timing(modalOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.timing(curtainLeft, { toValue: -width, duration: 550, useNativeDriver: true }),
        Animated.timing(curtainRight, { toValue: width, duration: 550, useNativeDriver: true }),
      ]),
      Animated.spring(modalSlideUp, { toValue: 0, tension: 65, friction: 9, useNativeDriver: true }),
    ]).start();
  };

  const closeGameModeModal = () => {
    triggerHaptic('light');
    Animated.parallel([
      Animated.timing(modalSlideUp, { toValue: height, duration: 240, useNativeDriver: true }),
      Animated.timing(modalOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(() => setGameModeModalVisible(false));
  };

  const handleStartGame = () => {
    if (currentMode === 'multiplayer') {
      triggerHaptic('medium');
      Keyboard.dismiss();
      navigation.navigate('MultiplayerConnection');
      return;
    }

    if (players.length < 1) {
      triggerHaptic('warning');
      inputRef.current?.focus();
      showToast('Add at least 1 contestant to start');
      return;
    }

    Keyboard.dismiss();
    openGameModeModal();
  };

  const handleGameModeSelection = async (gameMode, minPlayers = 1) => {
    if (players.length < minPlayers) {
      triggerHaptic('warning');
      if (minPlayers === 2) {
        setDaresOnlyWarningVisible(true);
      } else {
        showToast(`Add at least ${minPlayers} player${minPlayers > 1 ? 's' : ''}`);
      }
      return;
    }

    triggerHaptic('success');
    persistLastPlayers(players);
    closeGameModeModal();

    try {
      if (achievementTrackerInitialized && firebase.isAuthenticated) {
        await achievementTracker.trackGameStart(players, gameMode);
        const refreshed = await loadAchievements(firebase);
        setAchievements(refreshed || []);
      }
    } catch (error) {
      console.error('Error tracking game start:', error);
    }

    if (!isPackScreenReady) {
      Alert.alert('Loading Game Content', 'Please wait a moment while game packs finish loading.');
      return;
    }

    const navigationConfig = { animationEnabled: false, detachInactiveScreens: false };
    if (gameMode === 'DaresOnly') {
      navigation.navigate('DarePackSelectionScreen', { players, navigationConfig });
    } else {
      navigation.navigate('TriviaPackSelection', { players, gameMode, navigationConfig });
    }
  };

  const spotlightInterpolation = spotlightRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const modeInfoCopy = useMemo(() => {
    switch (modeInfoModal) {
      case 'triviaDare':
        return {
          title: getText('TriviaDARE Mode', 'TriviaSCARE Mode'),
          body: getText(
            'Answer trivia questions correctly to score points, or miss and take on a physical dare challenge for redemption!',
            'Answer trivia questions correctly, or face spooky scares! The perfect mix of brain power and Halloween thrills.'
          ),
        };
      case 'triviaOnly':
        return {
          title: getText('TriviaONLY Mode', 'TriviaBOO Mode'),
          body: getText(
            'Pure trivia competition with speed bonuses and streak multipliers—no dares required.',
            'Pure spooky trivia experience! Test your knowledge without any scares.'
          ),
        };
      case 'daresOnly':
        return {
          title: getText('Dares Only Mode', 'Scares Only Mode'),
          body: getText(
            'Skip the trivia and jump straight into curated party dare challenges with your group.',
            'Skip trivia and jump straight to spine-chilling scares!'
          ),
        };
      case 'soloBlitz':
        return {
          title: '60-Second Solo Blitz',
          body: 'Race the clock! Answer as many trivia questions as you can in 60 seconds with streak multipliers up to 3x and personal best tracking.',
        };
      default:
        return null;
    }
  }, [modeInfoModal, getText]);

  const stageStatusText =
    players.length === 0
      ? '1+ for Trivia • 2+ unlocks Dares Only'
      : players.length === 1
        ? 'Solo Hot Seat ready • Add 1 more for Dares Only'
        : `${players.length} contestants on stage • All modes ready`;

  if (Platform.OS === 'android' && isLoading) {
    return (
      <View style={getStyle(styles.safeArea, 'halloweenContainer')}>
        <SafeAreaView style={{ flex: 1 }} edges={['top']}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={accentColor} />
            <Text style={[styles.loadingText, { color: colors.text || '#FFFFFF', fontSize: f(17), marginTop: s(16) }]}>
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
        <StatusBar barStyle="light-content" translucent={false} hidden={false} />
      </ThemedStatusBar>

      <View style={getStyle(styles.safeArea, 'halloweenContainer')}>
        <ImageBackground
          source={require('../assets/gameshow.jpg')}
          style={styles.container}
          fadeDuration={0}
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
            <LinearGradient colors={backdropGradient} style={styles.fullScreenGradient}>
              <HalloweenDecorations />
              <ChristmasDecorations />
              <ValentinesDecorations />
              <SummerDecorations />

              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  width: width * 2,
                  height: height * 2,
                  top: -height / 2,
                  left: -width / 2,
                  transform: [{ rotate: spotlightInterpolation }],
                  zIndex: 1,
                }}
              >
                <LinearGradient
                  colors={
                    isHalloweenMode
                      ? ['rgba(255,255,255,0.0)', 'rgba(255,107,0,0.12)', 'rgba(255,255,255,0.0)']
                      : ['rgba(34,211,238,0.08)', 'rgba(244,63,142,0.14)', 'rgba(251,191,36,0.08)']
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ width: '100%', height: '100%' }}
                />
              </Animated.View>

              <View
                style={[
                  styles.header,
                  getStyle(null, 'halloweenHeader'),
                  {
                    paddingTop: insets.top + s(6),
                    paddingBottom: s(8),
                    paddingHorizontal: s(14),
                    borderBottomColor: accentColor,
                  },
                ]}
              >
                <View style={styles.headerRow}>
                  <View style={[styles.headerGroup, { gap: s(9) }]}>
                    <TouchableOpacity
                      style={[
                        styles.iconCircle,
                        { width: s(38), height: s(38), borderRadius: s(19), borderColor: ARCADE.cyan },
                      ]}
                      onPress={() => {
                        triggerHaptic('light');
                        Keyboard.dismiss();
                        navigation.navigate('FriendsScreen');
                      }}
                    >
                      <Icon name="user-plus" size={f(16)} color={ARCADE.cyan} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.iconCircle,
                        { width: s(38), height: s(38), borderRadius: s(19), borderColor: accentColor },
                      ]}
                      onPress={() => {
                        triggerHaptic('light');
                        setAchievementsModalVisible(true);
                      }}
                    >
                      <Icon name={getIcon('trophy', 'star')} size={f(17)} color={accentColor} />
                      {unacknowledgedAchievements > 0 && (
                        <View style={styles.badge}>
                          <Text style={styles.badgeText}>
                            {unacknowledgedAchievements > 99 ? '99+' : unacknowledgedAchievements}
                          </Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  </View>

                  <View style={styles.headerCenter}>
                    <Animated.Text
                      numberOfLines={1}
                      style={[
                        styles.brandTitle,
                        getStyle(null, 'halloweenTitle'),
                        {
                          fontSize: f(25),
                          fontWeight: '900',
                          letterSpacing: 0.6,
                          color: '#FFFFFF',
                          textShadowColor: ARCADE.magenta,
                          opacity: titleOpacity,
                          transform: [{ scale: titleScale }],
                        },
                      ]}
                    >
                      {isHalloweenMode ? (
                        getText('TriviaDARE', 'TriviaSCARE')
                      ) : (
                        <>
                          Trivia<Text style={{ color: accentColor }}>DARE</Text>
                        </>
                      )}
                    </Animated.Text>
                  </View>

                  <View style={[styles.headerGroup, { gap: s(9) }]}>
                    <TouchableOpacity
                      style={[
                        styles.iconCircle,
                        {
                          width: s(38),
                          height: s(38),
                          borderRadius: s(19),
                          backgroundColor: accentColor,
                          borderColor: '#FFFFFF',
                        },
                      ]}
                      onPress={() => {
                        triggerHaptic('light');
                        Keyboard.dismiss();
                        setStoreModalVisible(true);
                      }}
                    >
                      <Icon name="shopping-cart" size={f(16)} color={ARCADE.bgDeep} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.iconCircle,
                        { width: s(38), height: s(38), borderRadius: s(19), borderColor: secondaryNeon },
                      ]}
                      onPress={() => {
                        triggerHaptic('light');
                        setSettingsModalVisible(true);
                      }}
                    >
                      <Icon name="cog" size={f(18)} color={secondaryNeon} />
                    </TouchableOpacity>
                  </View>
                </View>

                <StageBulbRow
                  primaryColor={accentColor}
                  secondaryColor={secondaryNeon}
                  count={tablet ? 18 : 12}
                  s={s}
                />
              </View>

              {!isKeyboardVisible && <HomeBanner />}

              <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={{ flex: 1, zIndex: 2 }}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
              >
                <View
                  style={{
                    flex: 1,
                    paddingHorizontal: tablet ? s(38) : s(16),
                    paddingTop: s(12),
                    paddingBottom: s(8),
                  }}
                >
                  <View
                    style={[
                      getStyle(styles.stagePanel, 'halloweenPlayerSection'),
                      {
                        borderRadius: s(20),
                        padding: s(15),
                        borderColor: 'rgba(244, 63, 142, 0.45)',
                      },
                    ]}
                  >
                    {currentMode === 'single' ? (
                      <>
                        <View style={[styles.sectionHeader, { marginBottom: s(11) }]}>
                          {players.length > 0 ? (
                            <View style={styles.leftActionRow}>
                              <TouchableOpacity
                                onPress={handleClearRoster}
                                style={[
                                  styles.leftStageChip,
                                  { paddingHorizontal: s(8), paddingVertical: s(4), borderRadius: s(12) },
                                ]}
                              >
                                <Text style={{ color: ARCADE.coral, fontSize: f(11), fontWeight: '700' }}>
                                  Clear
                                </Text>
                              </TouchableOpacity>

                              {players.length > 1 && (
                                <TouchableOpacity
                                  onPress={handleShufflePlayers}
                                  style={[
                                    styles.shuffleChip,
                                    { paddingHorizontal: s(7), paddingVertical: s(4), borderRadius: s(12) },
                                  ]}
                                >
                                  <Icon name="random" size={f(11)} color={ARCADE.cyan} />
                                </TouchableOpacity>
                              )}
                            </View>
                          ) : (
                            <TouchableOpacity
                              onPress={() => {
                                triggerHaptic('light');
                                setHowToPlayVisible(true);
                              }}
                              style={[
                                styles.leftStageChip,
                                {
                                  position: 'absolute',
                                  left: 0,
                                  paddingHorizontal: s(9),
                                  paddingVertical: s(4),
                                  borderRadius: s(12),
                                  borderColor: 'rgba(34, 211, 238, 0.55)',
                                  backgroundColor: 'rgba(34, 211, 238, 0.16)',
                                },
                              ]}
                            >
                              <Text style={{ color: ARCADE.cyan, fontSize: f(11), fontWeight: '700' }}>
                                ? Rules
                              </Text>
                            </TouchableOpacity>
                          )}

                          <View
                            style={[
                              getStyle(styles.sectionPill, 'halloweenSectionHeaderBadge'),
                              {
                                backgroundColor: accentColor,
                                paddingHorizontal: s(20),
                                paddingVertical: s(6),
                                borderRadius: s(20),
                              },
                            ]}
                          >
                            <Text
                              style={[
                                getStyle(styles.sectionPillText, 'halloweenSectionHeaderText'),
                                { fontSize: f(14), color: ARCADE.bgDeep },
                              ]}
                            >
                              {getText('CONTESTANTS', 'GHOULS & GOBLINS')}
                            </Text>
                          </View>

                          <View
                            style={[
                              styles.countPill,
                              {
                                borderColor: ARCADE.cyan,
                                paddingHorizontal: s(10),
                                paddingVertical: s(4),
                                borderRadius: s(14),
                              },
                            ]}
                          >
                            <Text style={{ color: ARCADE.cyan, fontWeight: '800', fontSize: f(13) }}>
                              {players.length}/{MAX_PLAYERS}
                            </Text>
                          </View>
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(8), marginBottom: s(9) }}>
                          <TextInput
                            ref={inputRef}
                            style={[
                              styles.nameInput,
                              getStyle(null, 'halloweenInput'),
                              {
                                height: s(45),
                                borderRadius: s(23),
                                borderColor: selectedPlayer ? ARCADE.mint : 'rgba(251, 191, 36, 0.65)',
                                paddingHorizontal: s(16),
                                fontSize: f(15),
                              },
                              players.length >= MAX_PLAYERS && !selectedPlayer && { opacity: 0.5 },
                            ]}
                            placeholder={
                              selectedPlayer
                                ? `Rename ${selectedPlayer}...`
                                : players.length >= MAX_PLAYERS
                                  ? 'All 6 podiums filled'
                                  : 'Add contestant name...'
                            }
                            placeholderTextColor="rgba(255, 255, 255, 0.55)"
                            value={newPlayer}
                            onChangeText={(text) => setNewPlayer(text.slice(0, 14))}
                            editable={players.length < MAX_PLAYERS || Boolean(selectedPlayer)}
                            returnKeyType="done"
                            onSubmitEditing={handleAddOrUpdatePlayer}
                            maxLength={14}
                          />

                          <Animated.View style={{ transform: [{ scale: addButtonScale }] }}>
                            <TouchableOpacity
                              onPress={handleAddOrUpdatePlayer}
                              disabled={
                                !newPlayer.trim() ||
                                (players.length >= MAX_PLAYERS && !selectedPlayer)
                              }
                              style={[
                                styles.addBtn,
                                getStyle(null, 'halloweenAddButton'),
                                {
                                  width: s(45),
                                  height: s(45),
                                  borderRadius: s(23),
                                  backgroundColor: selectedPlayer ? ARCADE.cyan : ARCADE.mint,
                                },
                                (!newPlayer.trim() ||
                                  (players.length >= MAX_PLAYERS && !selectedPlayer)) && {
                                  opacity: 0.45,
                                },
                              ]}
                            >
                              <Icon
                                name={selectedPlayer ? 'check' : 'plus'}
                                size={f(18)}
                                color={ARCADE.bgDeep}
                              />
                            </TouchableOpacity>
                          </Animated.View>
                        </View>

                        {(canQuickAddSelf || (availableLastPlayers.length > 0 && players.length < MAX_PLAYERS)) && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: s(9), gap: s(6) }}>
                            <ScrollView
                              horizontal
                              showsHorizontalScrollIndicator={false}
                              style={{ flex: 1, maxHeight: s(34) }}
                              contentContainerStyle={{ gap: s(7), alignItems: 'center' }}
                            >
                              {canQuickAddSelf && (
                                <TouchableOpacity
                                  activeOpacity={0.8}
                                  onPress={() => handleQuickAddName(userNickname)}
                                  style={[
                                    styles.chip,
                                    {
                                      paddingHorizontal: s(11),
                                      paddingVertical: s(5),
                                      borderRadius: s(14),
                                      backgroundColor: 'rgba(52, 211, 153, 0.22)',
                                      borderColor: ARCADE.mint,
                                    },
                                  ]}
                                >
                                  <Icon name="hand-paper-o" size={f(11)} color={ARCADE.mint} />
                                  <Text style={{ color: '#ECFDF5', fontSize: f(12), fontWeight: '700' }}>
                                    + {userNickname}
                                  </Text>
                                </TouchableOpacity>
                              )}

                              {availableLastPlayers.map((savedName) => (
                                <TouchableOpacity
                                  key={savedName}
                                  activeOpacity={0.8}
                                  onPress={() => handleQuickAddName(savedName)}
                                  style={[
                                    styles.chip,
                                    {
                                      paddingHorizontal: s(11),
                                      paddingVertical: s(5),
                                      borderRadius: s(14),
                                      backgroundColor: 'rgba(244, 63, 142, 0.2)',
                                      borderColor: 'rgba(244, 63, 142, 0.58)',
                                    },
                                  ]}
                                >
                                  <Icon name="history" size={f(11)} color={ARCADE.magenta} />
                                  <Text style={{ color: '#FFFFFF', fontSize: f(12), fontWeight: '600' }}>
                                    + {savedName}
                                  </Text>
                                </TouchableOpacity>
                              ))}
                            </ScrollView>

                            {availableLastPlayers.length > 0 && (
                              <TouchableOpacity
                                onPress={handleClearHistory}
                                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                              >
                                <Icon name="trash-o" size={f(13)} color="rgba(255,255,255,0.5)" />
                              </TouchableOpacity>
                            )}
                          </View>
                        )}

                        <View style={{ flex: 1 }}>
                          {players.length > 0 ? (
                            <PlayerListErrorBoundary>
                              <FlatList
                                data={players}
                                keyExtractor={(item, index) => `player-${item}-${index}`}
                                renderItem={({ item, index }) => (
                                  <PodiumSlot
                                    name={item}
                                    index={index}
                                    totalCount={players.length}
                                    isSelected={selectedPlayer === item}
                                    isReturning={lastPlayers.some(
                                      (lp) => lp.toLowerCase() === item.toLowerCase()
                                    )}
                                    onSelect={handleSelectPlayer}
                                    onRemove={handleRemovePlayer}
                                    onMoveUp={(idx) => handleMovePlayer(idx, idx - 1)}
                                    onMoveDown={(idx) => handleMovePlayer(idx, idx + 1)}
                                    s={s}
                                    f={f}
                                  />
                                )}
                                showsVerticalScrollIndicator={false}
                                contentContainerStyle={{ paddingBottom: s(4) }}
                                extraData={selectedPlayer}
                              />
                            </PlayerListErrorBoundary>
                          ) : (
                            <View style={styles.emptyStage}>
                              <View
                                style={{
                                  width: s(74),
                                  height: s(74),
                                  borderRadius: s(37),
                                  backgroundColor: 'rgba(244, 63, 142, 0.18)',
                                  borderWidth: 1.5,
                                  borderColor: 'rgba(251, 191, 36, 0.55)',
                                  justifyContent: 'center',
                                  alignItems: 'center',
                                }}
                              >
                                <Icon
                                  name={getIcon('trophy', 'skull')}
                                  size={f(36)}
                                  color={accentColor}
                                />
                              </View>
                              <Text
                                style={[
                                  styles.emptyTitle,
                                  { color: accentColor, fontSize: f(20), marginTop: s(12) },
                                ]}
                              >
                                {getText('Step Into the Spotlight!', 'Spooky Fun!')}
                              </Text>
                              <Text
                                style={[
                                  styles.emptySubtitle,
                                  { fontSize: f(14), marginTop: s(4), maxWidth: '82%' },
                                ]}
                              >
                                {getText(
                                  'Add 1 to 6 contestants above or tap a recent player chip to take a podium.',
                                  'Add a ghoul above to start the haunting!'
                                )}
                              </Text>
                            </View>
                          )}
                        </View>

                        {!isKeyboardVisible && (
                          <View style={{ marginTop: s(6), alignItems: 'center' }}>
                            <Text style={{ color: ARCADE.cyan, fontSize: f(11), fontWeight: '700' }}>
                              {stageStatusText}
                            </Text>

                            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: s(4), gap: s(8) }}>
                              <TouchableOpacity
                                activeOpacity={0.75}
                                onPress={() => {
                                  triggerHaptic('light');
                                  if (teaserIndex % 2 === 0) {
                                    setPackPreviewVisible(true);
                                  } else {
                                    setTeaserIndex((prev) => prev + 1);
                                  }
                                }}
                              >
                                <Text
                                  numberOfLines={1}
                                  style={{
                                    color: 'rgba(255,255,255,0.82)',
                                    fontSize: f(11),
                                    fontStyle: 'italic',
                                    maxWidth: width * 0.68,
                                    textDecorationLine: teaserIndex % 2 === 0 ? 'underline' : 'none',
                                  }}
                                >
                                  {teaserIndex % 2 === 0
                                    ? `Pack Spotlight: ${featuredPack.title}`
                                    : `Dare Teaser: "${DARE_TEASERS[teaserIndex % DARE_TEASERS.length]}"`}
                                </Text>
                              </TouchableOpacity>

                              <TouchableOpacity
                                onPress={() => {
                                  triggerHaptic('light');
                                  setTeaserIndex((prev) => prev + 1);
                                }}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              >
                                <Icon name="refresh" size={f(11)} color={ARCADE.magenta} />
                              </TouchableOpacity>
                            </View>
                          </View>
                        )}
                      </>
                    ) : (
                      <LeaderboardsSection s={s} f={f} accentColor={accentColor} />
                    )}
                  </View>
                </View>
              </KeyboardAvoidingView>

              {!(Platform.OS === 'android' && isKeyboardVisible) && (
                <View
                  style={[
                    styles.ctaBar,
                    {
                      paddingHorizontal: s(16),
                      paddingVertical: s(10),
                      borderTopColor: 'rgba(244, 63, 142, 0.45)',
                      backgroundColor: 'rgba(18, 8, 46, 0.94)',
                    },
                  ]}
                >
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={handleStartGame}
                    style={{ width: '100%', maxWidth: tablet ? 420 : 340 }}
                  >
                    <LinearGradient
                      colors={
                        currentMode === 'single' && players.length < 1
                          ? ['rgba(251, 191, 36, 0.3)', 'rgba(244, 63, 142, 0.3)']
                          : isSpecialHoliday
                            ? [colors.primary, colors.primary]
                            : ['#FDE047', '#F59E0B']
                      }
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={[
                        styles.ctaButton,
                        getStyle(null, 'halloweenStartGameButton'),
                        {
                          minHeight: s(52),
                          borderRadius: s(26),
                          borderColor:
                            currentMode === 'single' && players.length < 1
                              ? 'rgba(255, 255, 255, 0.45)'
                              : '#FFFFFF',
                        },
                      ]}
                    >
                      <Icon
                        name={currentMode === 'single' ? 'play' : 'wifi'}
                        size={f(17)}
                        color={
                          currentMode === 'single' && players.length < 1
                            ? '#FFFFFF'
                            : ARCADE.bgDeep
                        }
                        style={{ marginRight: s(10) }}
                      />
                      <Text
                        style={[
                          styles.ctaButtonText,
                          getStyle(null, 'halloweenStartGameButtonText'),
                          {
                            fontSize: f(16),
                            color:
                              currentMode === 'single' && players.length < 1
                                ? '#FFFFFF'
                                : ARCADE.bgDeep,
                          },
                        ]}
                      >
                        {currentMode === 'single'
                          ? players.length < 1
                            ? 'ADD A CONTESTANT'
                            : getText('START GAME', 'START SPOOKY GAME')
                          : getText('MULTIPLAYER ROOM', 'BEGIN THE HAUNTING')}
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              )}

              <View
                style={[
                  styles.bottomNav,
                  getStyle(null, 'halloweenBottomNav'),
                  {
                    borderTopColor: 'rgba(251, 191, 36, 0.38)',
                    paddingTop: s(7),
                    paddingBottom: Math.max(insets.bottom, s(9)),
                    paddingHorizontal: s(16),
                    gap: s(10),
                  },
                ]}
              >
                <TouchableOpacity
                  activeOpacity={0.8}
                  style={[
                    styles.bottomNavTab,
                    { borderRadius: s(14), paddingVertical: s(7) },
                    currentMode === 'single' && {
                      backgroundColor: 'rgba(251, 191, 36, 0.18)',
                      borderColor: 'rgba(251, 191, 36, 0.55)',
                      borderWidth: 1,
                    },
                  ]}
                  onPress={() => {
                    triggerHaptic('light');
                    setCurrentMode('single');
                  }}
                >
                  <Icon
                    name="mobile"
                    size={f(23)}
                    color={currentMode === 'single' ? accentColor : '#FFFFFF'}
                  />
                  <Text
                    style={{
                      color: currentMode === 'single' ? accentColor : '#FFFFFF',
                      fontSize: f(13),
                      fontWeight: '700',
                      marginTop: s(2),
                    }}
                  >
                    Single Device
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  style={[
                    styles.bottomNavTab,
                    { borderRadius: s(14), paddingVertical: s(7) },
                    currentMode === 'multiplayer' && {
                      backgroundColor: 'rgba(34, 211, 238, 0.18)',
                      borderColor: 'rgba(34, 211, 238, 0.55)',
                      borderWidth: 1,
                    },
                  ]}
                  onPress={() => {
                    triggerHaptic('light');
                    setCurrentMode('multiplayer');
                  }}
                >
                  <Icon
                    name="users"
                    size={f(21)}
                    color={currentMode === 'multiplayer' ? ARCADE.cyan : '#FFFFFF'}
                  />
                  <Text
                    style={{
                      color: currentMode === 'multiplayer' ? ARCADE.cyan : '#FFFFFF',
                      fontSize: f(13),
                      fontWeight: '700',
                      marginTop: s(2),
                    }}
                  >
                    Multiplayer
                  </Text>
                </TouchableOpacity>
              </View>
            </LinearGradient>
          </TouchableWithoutFeedback>

          <Modal
            transparent
            visible={isHowToPlayVisible}
            onRequestClose={() => setHowToPlayVisible(false)}
            animationType="fade"
          >
            <TouchableOpacity
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => setHowToPlayVisible(false)}
            >
              <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
                <View
                  style={[
                    styles.infoDialog,
                    getStyle(null, 'halloweenModalContainer'),
                    {
                      width: tablet ? Math.min(500, width * 0.65) : width * 0.88,
                      borderRadius: s(22),
                      padding: s(20),
                      borderColor: accentColor,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.modalHeaderTitle,
                      { color: accentColor, fontSize: f(21), textAlign: 'center', marginBottom: s(14) },
                    ]}
                  >
                    {getText('🎬 How TriviaDARE Works', '🎃 How TriviaSCARE Works')}
                  </Text>

                  <View style={{ gap: s(12), marginBottom: s(18) }}>
                    <View style={styles.ruleStepRow}>
                      <View style={[styles.ruleStepBadge, { backgroundColor: ARCADE.cyan }]}>
                        <Text style={{ color: ARCADE.bgDeep, fontWeight: '900', fontSize: f(13) }}>1</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: f(15) }}>
                          Beat the Clock on Trivia
                        </Text>
                        <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: f(12), marginTop: 2 }}>
                          Answer fast for speed bonuses and streak multipliers.
                        </Text>
                      </View>
                    </View>

                    <View style={styles.ruleStepRow}>
                      <View style={[styles.ruleStepBadge, { backgroundColor: ARCADE.magenta }]}>
                        <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: f(13) }}>2</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: f(15) }}>
                          Miss a Question? Take the Dare!
                        </Text>
                        <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: f(12), marginTop: 2 }}>
                          Wrong answers trigger a physical or social party challenge.
                        </Text>
                      </View>
                    </View>

                    <View style={styles.ruleStepRow}>
                      <View style={[styles.ruleStepBadge, { backgroundColor: ARCADE.mint }]}>
                        <Text style={{ color: ARCADE.bgDeep, fontWeight: '900', fontSize: f(13) }}>3</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: f(15) }}>
                          Crowd Votes for Redemption
                        </Text>
                        <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: f(12), marginTop: 2 }}>
                          Other contestants vote on your dare to award comeback points!
                        </Text>
                      </View>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[styles.dialogPrimaryBtn, { backgroundColor: accentColor, borderRadius: s(22), paddingVertical: s(11) }]}
                    onPress={() => setHowToPlayVisible(false)}
                  >
                    <Text style={{ color: ARCADE.bgDeep, fontWeight: 'bold', fontSize: f(16) }}>
                      Ready for Showtime!
                    </Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            </TouchableOpacity>
          </Modal>

          <Modal
            transparent
            visible={isPackPreviewVisible}
            onRequestClose={() => setPackPreviewVisible(false)}
            animationType="fade"
          >
            <TouchableOpacity
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => setPackPreviewVisible(false)}
            >
              <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
                <View
                  style={[
                    styles.infoDialog,
                    getStyle(null, 'halloweenModalContainer'),
                    {
                      width: tablet ? Math.min(480, width * 0.62) : width * 0.86,
                      borderRadius: s(22),
                      padding: s(20),
                      borderColor: ARCADE.magenta,
                      alignItems: 'center',
                    },
                  ]}
                >
                  <View
                    style={{
                      backgroundColor: 'rgba(244, 63, 142, 0.2)',
                      borderColor: ARCADE.magenta,
                      borderWidth: 1,
                      paddingHorizontal: s(12),
                      paddingVertical: s(4),
                      borderRadius: s(12),
                      marginBottom: s(10),
                    }}
                  >
                    <Text style={{ color: ARCADE.gold, fontSize: f(11), fontWeight: '800' }}>
                      {featuredPack.isPremium ? '⭐ PREMIUM PACK SPOTLIGHT' : '🎁 FREE PACK SPOTLIGHT'}
                    </Text>
                  </View>

                  <Text style={{ color: '#FFFFFF', fontSize: f(21), fontWeight: 'bold', textAlign: 'center', marginBottom: s(8) }}>
                    {featuredPack.title}
                  </Text>

                  <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: f(14), textAlign: 'center', lineHeight: f(20), marginBottom: s(18) }}>
                    {featuredPack.description}
                  </Text>

                  <View style={{ flexDirection: 'row', gap: s(10), width: '100%' }}>
                    <TouchableOpacity
                      style={[
                        styles.dialogPrimaryBtn,
                        {
                          flex: 1,
                          backgroundColor: 'rgba(255,255,255,0.12)',
                          borderColor: 'rgba(255,255,255,0.35)',
                          borderRadius: s(20),
                          paddingVertical: s(10),
                        },
                      ]}
                      onPress={() => setPackPreviewVisible(false)}
                    >
                      <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: f(14) }}>Close</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.dialogPrimaryBtn,
                        {
                          flex: 1.4,
                          backgroundColor: accentColor,
                          borderRadius: s(20),
                          paddingVertical: s(10),
                        },
                      ]}
                      onPress={() => {
                        setPackPreviewVisible(false);
                        if (featuredPack.isPremium) {
                          setStoreModalVisible(true);
                        } else if (players.length > 0) {
                          openGameModeModal();
                        } else {
                          inputRef.current?.focus();
                          showToast('Add a contestant first to play this pack!');
                        }
                      }}
                    >
                      <Text style={{ color: ARCADE.bgDeep, fontWeight: 'bold', fontSize: f(14) }}>
                        {featuredPack.isPremium ? 'View in Store' : 'Play Now'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            </TouchableOpacity>
          </Modal>

          <Modal
            transparent
            visible={isStoreModalVisible}
            onRequestClose={() => setStoreModalVisible(false)}
            animationType="fade"
          >
            <TouchableOpacity
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => setStoreModalVisible(false)}
            >
              <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
                <View
                  style={[
                    styles.storeModalContainer,
                    getStyle(null, 'halloweenModalContainer'),
                    {
                      width: tablet ? Math.min(600, width * 0.85) : width * 0.94,
                      height: tablet ? Math.min(700, height * 0.8) : height * 0.84,
                      borderRadius: s(20),
                      borderColor: accentColor,
                    },
                  ]}
                >
                  <View style={[styles.modalHeaderBar, { borderBottomColor: accentColor, padding: s(14) }]}>
                    <TouchableOpacity
                      onPress={() => storeSecretTapRef.current?.()}
                      activeOpacity={0.8}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Text style={[styles.modalHeaderTitle, { color: accentColor, fontSize: f(21) }]}>
                        🛒 Store
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setStoreModalVisible(false)}
                      style={[styles.modalClosePill, { borderColor: accentColor }]}
                    >
                      <Icon name="times" size={f(16)} color={accentColor} />
                    </TouchableOpacity>
                  </View>
                  <View style={{ flex: 1 }}>
                    <StoreScreen
                      navigation={navigation}
                      isModal={true}
                      onRegisterSecretTap={(fn) => {
                        storeSecretTapRef.current = fn;
                      }}
                    />
                  </View>
                </View>
              </TouchableOpacity>
            </TouchableOpacity>
          </Modal>

          <Modal
            transparent
            visible={isSettingsModalVisible}
            onRequestClose={() => setSettingsModalVisible(false)}
            animationType="fade"
          >
            <TouchableOpacity
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => setSettingsModalVisible(false)}
            >
              <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
                <View
                  style={[
                    styles.settingsModalContainer,
                    getStyle(null, 'halloweenModalContainer'),
                    {
                      width: tablet ? Math.min(500, width * 0.65) : width * 0.9,
                      borderRadius: s(20),
                      borderColor: accentColor,
                    },
                  ]}
                >
                  <View style={[styles.modalHeaderBar, { borderBottomColor: accentColor, padding: s(14) }]}>
                    <Text style={[styles.modalHeaderTitle, { color: accentColor, fontSize: f(21) }]}>
                      Settings
                    </Text>
                    <TouchableOpacity
                      onPress={() => setSettingsModalVisible(false)}
                      style={[styles.modalClosePill, { borderColor: accentColor }]}
                    >
                      <Icon name="times" size={f(16)} color={accentColor} />
                    </TouchableOpacity>
                  </View>
                  <SettingsContent
                    navigation={navigation}
                    onOpenSignIn={() => {
                      setSettingsModalVisible(false);
                      navigation.navigate('FriendsScreen', { openAuth: 'signin' });
                    }}
                  />
                </View>
              </TouchableOpacity>
            </TouchableOpacity>
          </Modal>

          <Modal
            transparent
            visible={Boolean(modeInfoCopy)}
            onRequestClose={() => setModeInfoModal(null)}
            animationType="fade"
          >
            <TouchableOpacity
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => setModeInfoModal(null)}
            >
              <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
                {modeInfoCopy && (
                  <View
                    style={[
                      styles.infoDialog,
                      getStyle(null, 'halloweenModalContainer'),
                      {
                        width: tablet ? Math.min(480, width * 0.6) : width * 0.85,
                        borderRadius: s(20),
                        padding: s(20),
                        borderColor: accentColor,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.modalHeaderTitle,
                        { color: accentColor, fontSize: f(21), textAlign: 'center', marginBottom: s(10) },
                      ]}
                    >
                      {modeInfoCopy.title}
                    </Text>
                    <Text style={{ color: '#FFFFFF', fontSize: f(15), textAlign: 'center', lineHeight: f(21), marginBottom: s(18) }}>
                      {modeInfoCopy.body}
                    </Text>
                    <TouchableOpacity
                      style={[styles.dialogPrimaryBtn, { backgroundColor: accentColor, borderRadius: s(22), paddingVertical: s(11) }]}
                      onPress={() => setModeInfoModal(null)}
                    >
                      <Text style={{ color: ARCADE.bgDeep, fontWeight: 'bold', fontSize: f(16) }}>
                        Got it!
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </TouchableOpacity>
            </TouchableOpacity>
          </Modal>

          <Modal
            transparent
            visible={isDaresOnlyWarningVisible}
            onRequestClose={() => setDaresOnlyWarningVisible(false)}
            animationType="fade"
          >
            <TouchableOpacity
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => setDaresOnlyWarningVisible(false)}
            >
              <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
                <View
                  style={[
                    styles.infoDialog,
                    {
                      width: tablet ? Math.min(480, width * 0.6) : width * 0.85,
                      borderRadius: s(20),
                      padding: s(20),
                      borderColor: ARCADE.magenta,
                      alignItems: 'center',
                    },
                  ]}
                >
                  <Icon name="users" size={f(34)} color={ARCADE.magenta} style={{ marginBottom: s(8) }} />
                  <Text style={{ fontSize: f(21), fontWeight: 'bold', color: ARCADE.magenta, marginBottom: s(8) }}>
                    More Players Needed!
                  </Text>
                  <Text style={{ color: '#FFFFFF', fontSize: f(15), textAlign: 'center', lineHeight: f(21), marginBottom: s(18) }}>
                    {getText(
                      'Dares Only mode requires at least 2 contestants to play.',
                      'Scares Only mode requires at least 2 ghouls to play.'
                    )}
                  </Text>
                  <TouchableOpacity
                    style={[styles.dialogPrimaryBtn, { backgroundColor: ARCADE.magenta, borderRadius: s(22), paddingVertical: s(11), width: '100%' }]}
                    onPress={() => setDaresOnlyWarningVisible(false)}
                  >
                    <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: f(16) }}>
                      {getText('Add More Players', 'Add More Ghouls')}
                    </Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            </TouchableOpacity>
          </Modal>

          <PopUpAlert
            title={getText('Welcome to TriviaDare!', 'Welcome to TriviaScare!')}
            message={getText(
              "Thank you for downloading TriviaDare! This game is crafted with care by a solo developer dedicated to creating a fun and engaging trivia experience. All questions are being carefully verified to ensure accuracy. If you spot any issues, there's an easy way to report them in the game. Enjoy the challenge, and may the best trivia master win!",
              'Welcome to the spooky season of TriviaScare! Enjoy the spine-chilling challenge, and may the best ghoul win!'
            )}
            buttonText={getText("Let's Play!", "Let's Get Spooky!")}
          />

          <AchievementModal
            visible={isAchievementsModalVisible}
            onClose={() => setAchievementsModalVisible(false)}
            achievements={achievements || []}
            onAchievementsUpdate={setAchievements}
            firebaseContext={firebase}
            onRequestSignIn={() => {
              setAchievementsModalVisible(false);
              navigation.navigate('FriendsScreen', { openAuth: 'signin' });
            }}
          />

          <Modal
            visible={isGameModeModalVisible}
            transparent
            animationType="none"
            onRequestClose={closeGameModeModal}
          >
            <Animated.View style={[styles.gameShowModalOverlay, { opacity: modalOpacity }]}>
              <Animated.View
                style={[styles.curtainLeft, { width, height, transform: [{ translateX: curtainLeft }] }]}
              />
              <Animated.View
                style={[styles.curtainRight, { width, height, transform: [{ translateX: curtainRight }] }]}
              />

              <Animated.View
                style={[
                  styles.gameShowModalContainer,
                  getStyle(null, 'halloweenModalContainer'),
                  {
                    width: tablet ? Math.min(580, width * 0.85) : width * 0.92,
                    borderRadius: s(22),
                    padding: s(18),
                    borderColor: accentColor,
                    transform: [{ translateY: modalSlideUp }],
                  },
                ]}
              >
                <View style={{ alignItems: 'center', marginBottom: s(14), position: 'relative' }}>
                  <Text
                    style={[
                      getStyle(null, 'halloweenModalTitle'),
                      {
                        fontSize: f(21),
                        fontWeight: '900',
                        letterSpacing: 0.6,
                        color: '#FFFFFF',
                        textAlign: 'center',
                        paddingHorizontal: s(34),
                      },
                    ]}
                  >
                    {isHalloweenMode ? (
                      getText('CHOOSE YOUR SHOW!', 'CHOOSE YOUR NIGHTMARE!')
                    ) : (
                      <>
                        CHOOSE YOUR <Text style={{ color: accentColor }}>SHOW!</Text>
                      </>
                    )}
                  </Text>
                  <Text style={{ fontSize: f(13), color: 'rgba(255,255,255,0.85)', marginTop: s(4), fontStyle: 'italic' }}>
                    {getText('Select your game mode to begin', 'Select your haunting mode')}
                  </Text>

                  <TouchableOpacity
                    style={[styles.modalClosePill, { position: 'absolute', right: 0, top: -2, borderColor: accentColor }]}
                    onPress={closeGameModeModal}
                  >
                    <Icon name="times" size={f(16)} color={accentColor} />
                  </TouchableOpacity>
                </View>

                <View style={{ gap: s(10) }}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={[
                      styles.modeCard,
                      getStyle(null, 'halloweenGameShowButton'),
                      { borderRadius: s(16), paddingVertical: s(13), paddingHorizontal: s(14), borderColor: accentColor },
                    ]}
                    onPress={() => handleGameModeSelection('TriviaDare')}
                  >
                    <View style={[styles.modeIconCircle, { borderColor: accentColor, backgroundColor: 'rgba(251, 191, 36, 0.16)' }]}>
                      <Icon name="question-circle" size={f(25)} color={accentColor} />
                    </View>
                    <View style={{ flex: 1, marginLeft: s(12), marginRight: s(10) }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(7), flexWrap: 'wrap' }}>
                        <Text style={{ fontSize: f(17), fontWeight: '800', color: accentColor }}>
                          {getText('TriviaDARE', 'TriviaSCARE')}
                        </Text>
                        <View
                          style={{
                            backgroundColor: 'rgba(251, 191, 36, 0.22)',
                            borderColor: accentColor,
                            borderWidth: 1,
                            paddingHorizontal: s(7),
                            paddingVertical: s(2),
                            borderRadius: s(8),
                          }}
                        >
                          <Text style={{ color: accentColor, fontSize: f(9), fontWeight: '900', letterSpacing: 0.4 }}>
                            RECOMMENDED
                          </Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: f(12), color: '#FFFFFF', opacity: 0.9, marginTop: s(3) }}>
                        {getText('Answer trivia or face fun dares!', 'Answer trivia or face spooky scares!')}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setModeInfoModal('triviaDare')}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                      style={styles.modeInfoBtn}
                    >
                      <Icon name="info-circle" size={f(19)} color={accentColor} />
                    </TouchableOpacity>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={[
                      styles.modeCard,
                      getStyle(null, 'halloweenGameShowButton'),
                      { borderRadius: s(16), paddingVertical: s(13), paddingHorizontal: s(14), borderColor: ARCADE.cyan },
                    ]}
                    onPress={() => handleGameModeSelection('TriviaONLY')}
                  >
                    <View style={[styles.modeIconCircle, { borderColor: ARCADE.cyan, backgroundColor: 'rgba(34, 211, 238, 0.16)' }]}>
                      <Icon name="lightbulb-o" size={f(25)} color={ARCADE.cyan} />
                    </View>
                    <View style={{ flex: 1, marginLeft: s(12), marginRight: s(10) }}>
                      <Text style={{ fontSize: f(17), fontWeight: '800', color: ARCADE.cyan }}>
                        {getText('TriviaONLY', 'TriviaBOO')}
                      </Text>
                      <Text style={{ fontSize: f(12), color: '#FFFFFF', opacity: 0.9, marginTop: s(3) }}>
                        {getText('Pure trivia without any dares!', 'Pure spooky trivia without any scares!')}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setModeInfoModal('triviaOnly')}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                      style={styles.modeInfoBtn}
                    >
                      <Icon name="info-circle" size={f(19)} color={ARCADE.cyan} />
                    </TouchableOpacity>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={[
                      styles.modeCard,
                      getStyle(null, 'halloweenGameShowButton'),
                      { borderRadius: s(16), paddingVertical: s(13), paddingHorizontal: s(14), borderColor: ARCADE.mint },
                    ]}
                    onPress={() => handleGameModeSelection('SoloBlitz', 1)}
                  >
                    <View style={[styles.modeIconCircle, { borderColor: ARCADE.mint, backgroundColor: 'rgba(52, 211, 153, 0.16)' }]}>
                      <Icon name="bolt" size={f(25)} color={ARCADE.mint} />
                    </View>
                    <View style={{ flex: 1, marginLeft: s(12), marginRight: s(10) }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(7), flexWrap: 'wrap' }}>
                        <Text style={{ fontSize: f(17), fontWeight: '800', color: ARCADE.mint }}>
                          60s Solo Blitz
                        </Text>
                        <View
                          style={{
                            backgroundColor: 'rgba(52, 211, 153, 0.22)',
                            borderColor: ARCADE.mint,
                            borderWidth: 1,
                            paddingHorizontal: s(7),
                            paddingVertical: s(2),
                            borderRadius: s(8),
                          }}
                        >
                          <Text style={{ color: ARCADE.mint, fontSize: f(9), fontWeight: '900', letterSpacing: 0.4 }}>
                            NEW
                          </Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: f(12), color: '#FFFFFF', opacity: 0.9, marginTop: s(3) }}>
                        Rapid-fire 60s trivia with 3x streak multipliers!
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setModeInfoModal('soloBlitz')}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                      style={styles.modeInfoBtn}
                    >
                      <Icon name="info-circle" size={f(19)} color={ARCADE.mint} />
                    </TouchableOpacity>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={[
                      styles.modeCard,
                      getStyle(null, 'halloweenGameShowButton'),
                      {
                        borderRadius: s(16),
                        paddingVertical: s(13),
                        paddingHorizontal: s(14),
                        borderColor: players.length < 2 ? 'rgba(244, 63, 142, 0.45)' : ARCADE.magenta,
                      },
                    ]}
                    onPress={() => handleGameModeSelection('DaresOnly', 2)}
                  >
                    <View
                      style={[
                        styles.modeIconCircle,
                        {
                          borderColor: players.length < 2 ? 'rgba(244, 63, 142, 0.55)' : ARCADE.magenta,
                          backgroundColor: 'rgba(244, 63, 142, 0.16)',
                        },
                      ]}
                    >
                      <Icon name="fire" size={f(24)} color={ARCADE.magenta} />
                    </View>
                    <View style={{ flex: 1, marginLeft: s(12), marginRight: s(10) }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(7), flexWrap: 'wrap' }}>
                        <Text style={{ fontSize: f(17), fontWeight: '800', color: ARCADE.magenta }}>
                          {getText('Dares Only', 'Scares Only')}
                        </Text>
                        {players.length < 2 && (
                          <View
                            style={{
                              backgroundColor: 'rgba(251, 113, 133, 0.2)',
                              borderColor: ARCADE.coral,
                              borderWidth: 1,
                              paddingHorizontal: s(7),
                              paddingVertical: s(2),
                              borderRadius: s(8),
                            }}
                          >
                            <Text style={{ color: ARCADE.coral, fontSize: f(9), fontWeight: '900', letterSpacing: 0.3 }}>
                              2+ PLAYERS
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text style={{ fontSize: f(12), color: '#FFFFFF', opacity: 0.9, marginTop: s(3) }}>
                        {getText('Skip trivia, go straight to dares!', 'Skip trivia, go straight to scares!')}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setModeInfoModal('daresOnly')}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                      style={styles.modeInfoBtn}
                    >
                      <Icon name="info-circle" size={f(19)} color={ARCADE.magenta} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                </View>
              </Animated.View>
            </Animated.View>
          </Modal>
        </ImageBackground>
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ARCADE.bgDeep,
  },
  container: {
    flex: 1,
    backgroundColor: ARCADE.bgDeep,
  },
  fullScreenGradient: {
    flex: 1,
    justifyContent: 'space-between',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(18, 8, 46, 0.88)',
  },
  loadingText: {
    fontWeight: '600',
    textAlign: 'center',
  },
  header: {
    backgroundColor: 'rgba(18, 8, 46, 0.94)',
    borderBottomWidth: 2,
    zIndex: 5,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  brandTitle: {
    textAlign: 'center',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  bulbStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconCircle: {
    backgroundColor: 'rgba(37, 18, 89, 0.9)',
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: ARCADE.magenta,
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 1,
    minWidth: 20,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  stagePanel: {
    flex: 1,
    backgroundColor: ARCADE.stageGlass,
    borderWidth: 1.5,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  leftActionRow: {
    position: 'absolute',
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  leftStageChip: {
    backgroundColor: 'rgba(251, 113, 133, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(251, 113, 133, 0.5)',
  },
  shuffleChip: {
    backgroundColor: 'rgba(34, 211, 238, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(34, 211, 238, 0.5)',
  },
  sectionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  sectionPillText: {
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  countPill: {
    position: 'absolute',
    right: 0,
    backgroundColor: 'rgba(18, 8, 46, 0.78)',
    borderWidth: 1,
  },
  nameInput: {
    flex: 1,
    backgroundColor: ARCADE.slotBg,
    borderWidth: 1.5,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  addBtn: {
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
  },
  podiumRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  slotNumberBox: {
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reorderBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeBtn: {
    backgroundColor: 'rgba(244, 63, 142, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  leaderboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  emptyStage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  emptyTitle: {
    fontWeight: 'bold',
    textAlign: 'center',
  },
  emptySubtitle: {
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    lineHeight: 19,
  },
  primaryActionChip: {
    borderRadius: 10,
  },
  ctaBar: {
    borderTopWidth: 1.5,
    alignItems: 'center',
    zIndex: 4,
  },
  ctaButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    paddingHorizontal: 20,
    shadowColor: ARCADE.gold,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 8,
  },
  ctaButtonText: {
    fontWeight: '900',
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: 'rgba(18, 8, 46, 0.98)',
    borderTopWidth: 1.5,
    zIndex: 5,
  },
  bottomNavTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 4, 28, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  storeModalContainer: {
    backgroundColor: ARCADE.bgPlum,
    borderWidth: 2.5,
    overflow: 'hidden',
  },
  settingsModalContainer: {
    backgroundColor: ARCADE.bgDeep,
    borderWidth: 2.5,
    overflow: 'hidden',
  },
  modalHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: ARCADE.bgDeep,
    borderBottomWidth: 2,
  },
  modalHeaderTitle: {
    fontWeight: 'bold',
  },
  modalClosePill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoDialog: {
    backgroundColor: 'rgba(37, 18, 89, 0.98)',
    borderWidth: 2.5,
  },
  dialogPrimaryBtn: {
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  ruleStepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: ARCADE.slotBg,
    padding: 10,
    borderRadius: 12,
  },
  ruleStepBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gameShowModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 4, 28, 0.94)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  curtainLeft: {
    position: 'absolute',
    left: 0,
    top: 0,
    backgroundColor: '#7F1D1D',
    borderRightWidth: 4,
    borderRightColor: ARCADE.gold,
    zIndex: 1,
  },
  curtainRight: {
    position: 'absolute',
    right: 0,
    top: 0,
    backgroundColor: '#7F1D1D',
    borderLeftWidth: 4,
    borderLeftColor: ARCADE.gold,
    zIndex: 1,
  },
  gameShowModalContainer: {
    backgroundColor: 'rgba(37, 18, 89, 0.98)',
    borderWidth: 2.5,
    zIndex: 2,
  },
  modeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ARCADE.slotBg,
    borderWidth: 2,
  },
  modeIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modeInfoBtn: {
    paddingLeft: 6,
    paddingRight: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default HomeScreen;

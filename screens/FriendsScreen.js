import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  FlatList,
  Alert,
  ActivityIndicator,
  StyleSheet,
  ImageBackground,
  Platform,
  Dimensions,
  Animated,
  KeyboardAvoidingView,
  TouchableWithoutFeedback,
  Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFirebase } from '../Context/multiplayer/FirebaseContext';
import { XPLevelingService } from '../config/XPLevelingService.js';
import { WeeklyChallengeService } from '../config/WeeklyChallengeService.js';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const ARCADE = {
  bgDeep: '#12082E',
  bgSurface: '#1B0D42',
  bgCard: '#231154',
  bgElevated: '#2D176B',
  gold: '#FFD700',
  cyan: '#00E5FF',
  magenta: '#FF2E93',
  mint: '#00F5A0',
  amber: '#FF9E00',
  textPrimary: '#FFFFFF',
  textMuted: '#C4B5FD',
};

const MARQUEE_COLORS = [ARCADE.gold, ARCADE.cyan, ARCADE.magenta, ARCADE.mint];

const clampPercent = (value, max) => {
  if (!max || max <= 0) return 0;
  return Math.max(0, Math.min(100, (value / max) * 100));
};

const MarqueeRail = () => (
  <View style={styles.marqueeRail} pointerEvents="none">
    {Array.from({ length: 14 }).map((_, idx) => (
      <View
        key={idx}
        style={[
          styles.marqueeBulb,
          { backgroundColor: MARQUEE_COLORS[idx % MARQUEE_COLORS.length] },
        ]}
      />
    ))}
  </View>
);

const SimplifiedXPBar = ({ userProfile }) => {
  const pulseAnim = useRef(new Animated.Value(0.75)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.72, duration: 1100, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  if (!userProfile?.profile) return null;

  const totalXP = userProfile.profile.totalXP || 0;
  const levelData = XPLevelingService.calculateLevel(totalXP);
  const badge = XPLevelingService.getLevelBadge(levelData.currentLevel);
  const pct = clampPercent(levelData.xpInCurrentLevel, levelData.xpForCurrentLevel);

  return (
    <View style={styles.xpCard}>
      <View style={styles.xpTopRow}>
        <View style={styles.xpLevelGroup}>
          <Animated.Text style={[styles.xpBadge, { opacity: pulseAnim }]}>{badge}</Animated.Text>
          <View>
            <Text style={styles.xpLevelTitle}>LEVEL {levelData.currentLevel}</Text>
            <Text style={styles.xpSubLabel}>{totalXP.toLocaleString()} total XP</Text>
          </View>
        </View>
        <Text style={styles.xpFraction}>
          {levelData.xpInCurrentLevel}/{levelData.xpForCurrentLevel} XP
        </Text>
      </View>
      <View style={styles.xpTrack}>
        <View style={[styles.xpFill, { width: `${pct}%` }]} />
      </View>
    </View>
  );
};

const CompactWeeklyChallenge = ({ challengeProgress, challengeClaimable, onClaim, claimingReward }) => {
  const data = challengeProgress?._j && typeof challengeProgress._j === 'object'
    ? challengeProgress._j
    : challengeProgress;

  if (!data?.challenge) return null;

  const { challenge, isCompleted, progressPercent, progressText, xpReward, timeUntilReset } = data;
  const pct = clampPercent(progressPercent || 0, 100);

  return (
    <View style={[styles.challengeCard, isCompleted && styles.challengeCardDone]}>
      <View style={styles.challengeCardRow}>
        <Text style={styles.challengeCardIcon}>{challenge.icon || '🎯'}</Text>
        <View style={styles.challengeCardCopy}>
          <View style={styles.challengeCardTop}>
            <Text style={styles.challengeCardTitle} numberOfLines={1}>
              {challenge.title || 'Weekly Challenge'}
            </Text>
            <Text style={styles.challengeCardReward}>+{xpReward || 0} XP</Text>
          </View>
          <View style={styles.challengeCardMeta}>
            <Text style={styles.challengeCardProgress}>{progressText || 'Tracking...'}</Text>
            <Text style={styles.challengeCardReset}>{timeUntilReset || 'Soon'}</Text>
          </View>
          <View style={styles.challengeTrack}>
            <View
              style={[
                styles.challengeFill,
                { width: `${pct}%`, backgroundColor: isCompleted ? ARCADE.mint : ARCADE.gold },
              ]}
            />
          </View>
        </View>

        {challengeClaimable && (
          <TouchableOpacity
            style={[styles.claimBtn, claimingReward && styles.btnDisabled]}
            onPress={onClaim}
            disabled={claimingReward}
            activeOpacity={0.8}
          >
            {claimingReward ? (
              <ActivityIndicator size="small" color={ARCADE.bgDeep} />
            ) : (
              <Text style={styles.claimBtnText}>CLAIM</Text>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const ChallengeNotification = ({ challenge, onRespond, requestLoading = {} }) => {
  const hoursLeft = Math.max(
    1,
    Math.ceil((new Date(challenge.expiresAt) - new Date()) / (1000 * 60 * 60))
  );

  return (
    <View style={styles.inviteCard}>
      <View style={styles.inviteHeader}>
        <View style={styles.inviteBadge}>
          <MaterialCommunityIcons name="sword-cross" size={14} color={ARCADE.gold} />
          <Text style={styles.inviteBadgeText}>BATTLE INVITE</Text>
        </View>
        <Text style={styles.inviteTimer}>{hoursLeft}h left</Text>
      </View>
      <Text style={styles.inviteCopy}>
        <Text style={styles.inviteUser}>{challenge.fromUsername}</Text> challenged you to a match
      </Text>
      <Text style={styles.inviteMeta}>
        {challenge.gameMode} • {challenge.packName}
      </Text>
      <View style={styles.inviteActions}>
        <TouchableOpacity
          style={styles.declineBtn}
          onPress={() => onRespond(challenge.id, challenge, false)}
          disabled={Boolean(requestLoading[challenge.id])}
        >
          <Text style={styles.declineBtnText}>Decline</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.acceptBtn, requestLoading[challenge.id] && styles.btnDisabled]}
          onPress={() => onRespond(challenge.id, challenge, true)}
          disabled={Boolean(requestLoading[challenge.id])}
        >
          {requestLoading[challenge.id] ? (
            <ActivityIndicator size="small" color={ARCADE.bgDeep} />
          ) : (
            <Text style={styles.acceptBtnText}>ACCEPT</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const FeaturesShowcase = ({ onOpenAuth }) => (
  <ScrollView style={styles.showcaseScroll} contentContainerStyle={styles.showcaseContent} showsVerticalScrollIndicator={false}>
    <View style={styles.showcaseHero}>
      <MaterialCommunityIcons name="crown" size={36} color={ARCADE.gold} />
      <Text style={styles.showcaseTitle}>PLAYER PASS & SOCIAL HUB</Text>
      <Text style={styles.showcaseSubtitle}>
        Sign in to unlock persistent Hall of Fame badges, friend battles, and cross-device XP.
      </Text>
    </View>

    {[
      {
        icon: 'people',
        title: 'Head-to-Head Squads',
        points: [
          'Add friends by username and send instant 1v1 battle invites',
          'Track win/loss records and bond strength after every match',
        ],
      },
      {
        icon: 'trophy',
        title: 'Levels, XP & Badges',
        points: [
          'Earn XP from games, streaks, and weekly challenges',
          'Unlock and claim Hall of Fame achievements tied to your account',
        ],
      },
      {
        icon: 'cloud-done',
        title: 'Cloud-Synced Profile',
        points: [
          'Customize your arcade nickname (once every 30 days)',
          'Keep stats and progress intact across iOS and Android',
        ],
      },
    ].map((group) => (
      <View key={group.title} style={styles.showcaseCard}>
        <View style={styles.showcaseCardHeader}>
          <Ionicons name={group.icon} size={18} color={ARCADE.cyan} />
          <Text style={styles.showcaseCardTitle}>{group.title}</Text>
        </View>
        {group.points.map((pt) => (
          <View key={pt} style={styles.showcaseBulletRow}>
            <View style={styles.bulletDot} />
            <Text style={styles.showcaseBulletText}>{pt}</Text>
          </View>
        ))}
      </View>
    ))}

    <View style={styles.showcaseCtaRow}>
      <TouchableOpacity style={styles.primaryGoldBtn} onPress={() => onOpenAuth('signin')} activeOpacity={0.85}>
        <Text style={styles.primaryGoldBtnText}>SIGN IN</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.secondaryCyanBtn} onPress={() => onOpenAuth('signup')} activeOpacity={0.85}>
        <Text style={styles.secondaryCyanBtnText}>CREATE ACCOUNT</Text>
      </TouchableOpacity>
    </View>
  </ScrollView>
);

const NicknameModal = ({ visible, onClose, userProfile, onNicknameUpdate }) => {
  const firebase = useFirebase();
  const [newNickname, setNewNickname] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) {
      setNewNickname(userProfile?.profile?.nickname || '');
      setError('');
    }
  }, [visible, userProfile]);

  const nicknameInfo = firebase?.getNicknameChangeInfo?.();
  const validation = firebase?.validateNickname?.(newNickname) || { isValid: false, error: '' };
  const canSubmit = Boolean(validation.isValid && nicknameInfo?.canChange !== false && !loading);

  const handleSave = async () => {
    setError('');
    setLoading(true);
    const result = await firebase.updateUserNickname(newNickname);
    setLoading(false);

    if (result?.success) {
      onNicknameUpdate?.();
      onClose?.();
    } else {
      setError(result?.error || 'Could not update nickname.');
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBackdrop}>
        <View style={styles.sheetModal}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>EDIT NICKNAME</Text>
            <TouchableOpacity onPress={onClose} style={styles.iconCloseBtn}>
              <Ionicons name="close" size={18} color={ARCADE.gold} />
            </TouchableOpacity>
          </View>

          <TextInput
            style={[styles.arcadeInput, !validation.isValid && newNickname.length > 0 && styles.inputInvalid]}
            placeholder="Enter arcade nickname"
            placeholderTextColor={ARCADE.textMuted}
            value={newNickname}
            onChangeText={setNewNickname}
            maxLength={15}
            autoCorrect={false}
            autoCapitalize="words"
          />

          <View style={styles.inputMetaRow}>
            <Text style={styles.inputHint}>Letters, numbers, spaces, -, _, .</Text>
            <Text style={styles.inputCount}>{newNickname.length}/15</Text>
          </View>

          {!validation.isValid && newNickname.length > 0 && (
            <Text style={styles.errorBannerText}>{validation.error}</Text>
          )}
          {!!error && <Text style={styles.errorBannerText}>{error}</Text>}
          {nicknameInfo && !nicknameInfo.canChange && (
            <Text style={styles.warnBannerText}>
              Next nickname change available in {nicknameInfo.daysUntilNext} day(s).
            </Text>
          )}

          <TouchableOpacity
            style={[styles.primaryGoldBtn, !canSubmit && styles.btnDisabled]}
            onPress={handleSave}
            disabled={!canSubmit}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryGoldBtnText}>{loading ? 'SAVING...' : 'SAVE NICKNAME'}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const AuthModal = ({ visible, onClose, mode, onSwitchMode }) => {
  const firebase = useFirebase();
  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  const resetForm = useCallback(() => {
    setUsernameOrEmail('');
    setPassword('');
    setShowPassword(false);
    setEmail('');
    setUsername('');
    setFormError('');
    setShowForgotPassword(false);
  }, []);

  useEffect(() => {
    setFormError('');
    setShowForgotPassword(false);
  }, [mode, visible]);

  const handleClose = () => {
    resetForm();
    onClose?.();
  };

  const handleSubmit = async () => {
    setFormError('');

    if (mode === 'signup') {
      if (username.trim().length < 3) {
        setFormError('Username must be at least 3 characters (letters & numbers).');
        return;
      }
      if (!email.includes('@')) {
        setFormError('Enter a valid email address.');
        return;
      }
      if (password.length < 6) {
        setFormError('Password must be at least 6 characters.');
        return;
      }
    } else if (!usernameOrEmail.trim() || !password) {
      setFormError('Enter your username or email address and password.');
      return;
    }

    setLoading(true);
    const result =
      mode === 'signup'
        ? await firebase.signUpWithEmail(email.trim(), password, username.trim())
        : await firebase.signInWithUsernameOrEmail(usernameOrEmail.trim(), password);
    setLoading(false);

    if (result?.success) {
      resetForm();
      onClose?.();
      Alert.alert(
        mode === 'signup' ? 'Account Created' : 'Welcome Back',
        mode === 'signup'
          ? 'Your TriviaDARE profile is ready. You can sign in anytime with your username or email.'
          : 'Signed in successfully.'
      );
    } else {
      setFormError(result?.error || 'Authentication failed.');
    }
  };

  const handleReset = async () => {
    if (!usernameOrEmail.trim()) {
      setFormError('Enter your username or email address first.');
      return;
    }
    setFormError('');
    setLoading(true);
    const result = await firebase.resetPasswordByUsername(usernameOrEmail.trim());
    setLoading(false);

    if (result?.success) {
      Alert.alert('Reset Sent', result.message);
      setShowForgotPassword(false);
    } else {
      setFormError(result?.error || 'Could not send reset email.');
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={handleClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBackdrop}>
        <View style={styles.sheetModal}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>
              {showForgotPassword ? 'RESET PASSWORD' : mode === 'signup' ? 'CREATE ACCOUNT' : 'SIGN IN'}
            </Text>
            <TouchableOpacity onPress={handleClose} style={styles.iconCloseBtn}>
              <Ionicons name="close" size={18} color={ARCADE.gold} />
            </TouchableOpacity>
          </View>

          {!showForgotPassword && (
            <View style={styles.modeSwitchRow}>
              <TouchableOpacity
                style={[styles.modeSwitchTab, mode === 'signin' && styles.modeSwitchTabActive]}
                onPress={() => mode !== 'signin' && onSwitchMode?.()}
              >
                <Text style={[styles.modeSwitchText, mode === 'signin' && styles.modeSwitchTextActive]}>
                  Sign In
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modeSwitchTab, mode === 'signup' && styles.modeSwitchTabActive]}
                onPress={() => mode !== 'signup' && onSwitchMode?.()}
              >
                <Text style={[styles.modeSwitchText, mode === 'signup' && styles.modeSwitchTextActive]}>
                  Sign Up
                </Text>
              </TouchableOpacity>
            </View>
          )}

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {showForgotPassword ? (
              <View style={styles.formStack}>
                <Text style={styles.authCaption}>
                  Enter your username or email and we will send a password reset link.
                </Text>
                <TextInput
                  style={styles.arcadeInput}
                  placeholder="Username or email"
                  placeholderTextColor={ARCADE.textMuted}
                  value={usernameOrEmail}
                  onChangeText={setUsernameOrEmail}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {!!formError && <Text style={styles.errorBannerText}>{formError}</Text>}
                <TouchableOpacity
                  style={[styles.primaryGoldBtn, loading && styles.btnDisabled]}
                  onPress={handleReset}
                  disabled={loading}
                >
                  <Text style={styles.primaryGoldBtnText}>{loading ? 'SENDING...' : 'SEND RESET LINK'}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.linkBtn} onPress={() => setShowForgotPassword(false)}>
                  <Text style={styles.linkBtnText}>Back to Sign In</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.formStack}>
                {mode === 'signup' ? (
                  <>
                    <TextInput
                      style={styles.arcadeInput}
                      placeholder="Username (3-20 letters/numbers)"
                      placeholderTextColor={ARCADE.textMuted}
                      value={username}
                      onChangeText={(t) => setUsername(t.replace(/[^a-zA-Z0-9]/g, '').slice(0, 20))}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <TextInput
                      style={styles.arcadeInput}
                      placeholder="Email address"
                      placeholderTextColor={ARCADE.textMuted}
                      value={email}
                      onChangeText={setEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </>
                ) : (
                  <TextInput
                    style={styles.arcadeInput}
                    placeholder="Username or email"
                    placeholderTextColor={ARCADE.textMuted}
                    value={usernameOrEmail}
                    onChangeText={setUsernameOrEmail}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                )}

                <View style={styles.passwordWrap}>
                  <TextInput
                    style={[styles.arcadeInput, styles.passwordInput]}
                    placeholder={mode === 'signup' ? 'Password (6+ chars)' : 'Password'}
                    placeholderTextColor={ARCADE.textMuted}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                  />
                  <TouchableOpacity
                    style={styles.eyeBtn}
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color={ARCADE.cyan}
                    />
                  </TouchableOpacity>
                </View>

                {mode === 'signin' && (
                  <TouchableOpacity style={styles.forgotLink} onPress={() => setShowForgotPassword(true)}>
                    <Text style={styles.linkBtnText}>Forgot password?</Text>
                  </TouchableOpacity>
                )}

                {!!formError && <Text style={styles.errorBannerText}>{formError}</Text>}

                <TouchableOpacity
                  style={[styles.primaryGoldBtn, loading && styles.btnDisabled]}
                  onPress={handleSubmit}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color={ARCADE.bgDeep} />
                  ) : (
                    <Text style={styles.primaryGoldBtnText}>
                      {mode === 'signup' ? 'CREATE ACCOUNT' : 'SIGN IN'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const FriendsScreen = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const firebase = useFirebase();
  const { friends, friendRequests, friendsLoading } = firebase;

  const [activeTab, setActiveTab] = useState('friends');
  const [friendShowingDelete, setFriendShowingDelete] = useState(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const [titleTapCount, setTitleTapCount] = useState(0);
  const [showHiddenStats, setShowHiddenStats] = useState(false);

  const [isAuthModalVisible, setAuthModalVisible] = useState(false);
  const [authMode, setAuthMode] = useState('signin');
  const [isNicknameModalVisible, setNicknameModalVisible] = useState(false);

  const [challengeProgress, setChallengeProgress] = useState(null);
  const [challengeClaimable, setChallengeClaimable] = useState(false);
  const [claimingReward, setClaimingReward] = useState(false);

  const [challenges, setChallenges] = useState([]);
  const [challengesLoading, setChallengesLoading] = useState(false);

  const [searchResults, setSearchResults] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [requestLoading, setRequestLoading] = useState({});

  const backScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (route?.params?.openAuth) {
      setAuthMode(route.params.openAuth);
      setAuthModalVisible(true);
      navigation.setParams?.({ openAuth: undefined });
    }
  }, [route?.params?.openAuth, navigation]);

  const loadChallenges = useCallback(async () => {
    if (!firebase?.isAuthenticated || !firebase?.getChallenges) {
      setChallenges([]);
      return;
    }
    setChallengesLoading(true);
    try {
      const received = await firebase.getChallenges('received');
      setChallenges((received || []).filter((c) => c.status === 'pending'));
    } catch {
      setChallenges([]);
    } finally {
      setChallengesLoading(false);
    }
  }, [firebase]);

  useEffect(() => {
    if (!firebase?.isAuthenticated) {
      setChallenges([]);
      setChallengeProgress(null);
      setChallengeClaimable(false);
      return;
    }

    loadChallenges();
    const poll = setInterval(loadChallenges, 30000);
    return () => clearInterval(poll);
  }, [firebase?.isAuthenticated, loadChallenges]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!firebase?.isAuthenticated || !firebase?.userProfile) return;
      const progress = await WeeklyChallengeService.getChallengeProgress(firebase.userProfile, friends);
      if (!active) return;
      setChallengeProgress(progress);
      if (progress?.isCompleted) {
        const claimed = await WeeklyChallengeService.hasClaimedThisWeek(firebase);
        if (active) setChallengeClaimable(!claimed);
      } else {
        setChallengeClaimable(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [firebase?.isAuthenticated, firebase?.userProfile, friends, firebase]);

  useEffect(() => {
    if (!firebase?.isAuthenticated || !firebase?.getChallenges) return;
    const interval = setInterval(async () => {
      try {
        const sent = await firebase.getChallenges('sent');
        const accepted = (sent || []).find((c) => c.status === 'accepted' && c.roomCode && !c.notified);
        if (!accepted) return;
        await firebase.updateChallenge?.(accepted.id, { notified: true });
        Alert.alert(
          'Challenge Accepted',
          `${accepted.toUsername} accepted your battle invite.`,
          [
            {
              text: 'Join Room',
              onPress: () =>
                navigation.navigate('LobbyScreen', {
                  roomCode: accepted.roomCode,
                  isHost: true,
                  isChallenge: true,
                  challengeId: accepted.id,
                  autoJoin: true,
                }),
            },
          ]
        );
      } catch {
        // Non-fatal poll error
      }
    }, 10000);
    return () => clearInterval(interval);
  }, [firebase, navigation]);

  const handleTitleTap = () => {
    const next = titleTapCount + 1;
    if (next >= 7) {
      setShowHiddenStats((prev) => !prev);
      setTitleTapCount(0);
    } else {
      setTitleTapCount(next);
    }
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Sign out of your TriviaDARE account?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          const result = await firebase.signOutUser();
          if (!result?.success) {
            Alert.alert('Error', 'Could not sign out.');
          } else {
            setActiveTab('friends');
          }
        },
      },
    ]);
  };

  const handleClaimChallengeReward = async () => {
    if (!challengeProgress?.challenge || !challengeClaimable) return;
    setClaimingReward(true);
    try {
      const result = await WeeklyChallengeService.awardChallengeCompletion(
        firebase,
        challengeProgress.challenge.id
      );
      if (result?.success) {
        Alert.alert('Challenge Complete', result.message);
        setChallengeClaimable(false);
        firebase.refreshUserProfile?.();
      } else {
        Alert.alert('Error', result?.error || 'Could not claim reward.');
      }
    } finally {
      setClaimingReward(false);
    }
  };

  const handleSearchUsers = async () => {
    if (!searchQuery.trim()) return;
    setSearchLoading(true);
    try {
      const results = await firebase.searchUsers(searchQuery.trim());
      setSearchResults(results || []);
    } catch (error) {
      Alert.alert('Search Error', error?.message || 'Unable to search users.');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleSendFriendRequest = async (friendId, friendData) => {
    if (!firebase.isAuthenticated) {
      setAuthMode('signin');
      setAuthModalVisible(true);
      return;
    }
    setRequestLoading((prev) => ({ ...prev, [friendId]: true }));
    try {
      const result = await firebase.sendFriendRequest(friendId, friendData);
      if (result?.success) {
        Alert.alert('Request Sent', `Friend request sent to ${friendData.username}.`);
        setSearchResults((prev) => prev.filter((u) => u.id !== friendId));
      } else {
        Alert.alert('Error', result?.error || 'Could not send request.');
      }
    } finally {
      setRequestLoading((prev) => ({ ...prev, [friendId]: false }));
    }
  };

  const handleFriendRequest = async (requestId, requestData, action) => {
    setRequestLoading((prev) => ({ ...prev, [requestId]: true }));
    try {
      const result = await firebase.respondToFriendRequest(requestId, action === 'accept');
      if (result?.success || (!result?.error && result?.success !== false)) {
        Alert.alert(
          action === 'accept' ? 'Friend Added' : 'Declined',
          action === 'accept' ? `You are now friends with ${requestData.fromUsername}.` : 'Request declined.'
        );
      } else {
        Alert.alert('Error', result?.error || `Could not ${action} request.`);
      }
    } finally {
      setRequestLoading((prev) => ({ ...prev, [requestId]: false }));
    }
  };

  const handleChallengeFriend = (friendId, friendName) => {
    if (!firebase.isAuthenticated) {
      setAuthMode('signin');
      setAuthModalVisible(true);
      return;
    }
    const friend = friends.find((f) => f.id === friendId);
    Alert.alert(
      `Challenge ${friendName}?`,
      `Record: ${friend?.friendWins || 0}-${friend?.playerWins || 0} • Bond: ${friend?.connectionStrength || 50}%`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send Invite',
          onPress: async () => {
            setRequestLoading((prev) => ({ ...prev, [friendId]: true }));
            try {
              const result = await firebase.sendChallenge(friendId, friend, 'trivia', 'Mixed');
              if (result?.success) {
                Alert.alert('Invite Sent', `${friendName} has 24 hours to accept.`);
                loadChallenges();
              } else {
                Alert.alert('Error', result?.error || 'Could not send challenge.');
              }
            } finally {
              setRequestLoading((prev) => ({ ...prev, [friendId]: false }));
            }
          },
        },
      ]
    );
  };

  const handleChallengeResponse = async (challengeId, challengeData, accept) => {
    setRequestLoading((prev) => ({ ...prev, [challengeId]: true }));
    try {
      const result = await firebase.respondToChallenge(challengeId, accept);
      if (result?.success && accept && result.roomCode) {
        navigation.navigate('LobbyScreen', {
          roomCode: result.roomCode,
          isChallenge: true,
          challengeId,
          autoJoin: true,
        });
      } else if (!result?.success) {
        Alert.alert('Error', result?.error || 'Could not respond to challenge.');
      }
      loadChallenges();
    } finally {
      setRequestLoading((prev) => ({ ...prev, [challengeId]: false }));
    }
  };

  const handleRemoveFriend = (friendId, friendName) => {
    Alert.alert('Remove Friend', `Remove ${friendName} from your friends list?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          const res = await firebase.removeFriend(friendId);
          if (!res?.success) Alert.alert('Error', res?.error || 'Could not remove friend.');
        },
      },
    ]);
  };

  const renderProfileCard = () => {
    if (!firebase.isAuthenticated) {
      return (
        <View style={styles.profileCard}>
          <View style={styles.guestRow}>
            <View style={styles.avatarRing}>
              <Ionicons name="person-outline" size={24} color={ARCADE.gold} />
            </View>
            <View style={styles.guestCopy}>
              <Text style={styles.guestTitle}>GUEST SESSION</Text>
              <Text style={styles.guestSubtitle}>Sign in to save XP, friends, and badges.</Text>
            </View>
            <TouchableOpacity
              style={styles.smallGoldBtn}
              onPress={() => {
                setAuthMode('signin');
                setAuthModalVisible(true);
              }}
            >
              <Text style={styles.smallGoldBtnText}>SIGN IN</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    const totalGames = firebase.userProfile?.stats?.totalGamesPlayed || 0;
    const nickname = firebase.userProfile?.profile?.nickname || firebase.userProfile?.username || 'Player';

    return (
      <View style={styles.profileCard}>
        <View style={styles.profileTop}>
          <View style={styles.avatarRing}>
            <Text style={styles.avatarInitial}>
              {(firebase.userProfile?.username || nickname).charAt(0).toUpperCase()}
            </Text>
          </View>

          <View style={styles.profileIdentity}>
            <Text style={styles.profileName} numberOfLines={1}>{nickname}</Text>
            <Text style={styles.profileHandle}>@{firebase.userProfile?.username || 'player'}</Text>
          </View>

          <View style={styles.profileMetrics}>
            <View style={styles.metricBox}>
              <Text style={styles.metricNum}>{totalGames}</Text>
              <Text style={styles.metricLbl}>GAMES</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricNum}>{friends.length}</Text>
              <Text style={styles.metricLbl}>SQUAD</Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.menuBtn}
            onPress={() => setShowProfileMenu(true)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="ellipsis-vertical" size={18} color={ARCADE.gold} />
          </TouchableOpacity>
        </View>

        <SimplifiedXPBar userProfile={firebase.userProfile} />
        <CompactWeeklyChallenge
          challengeProgress={challengeProgress}
          challengeClaimable={challengeClaimable}
          onClaim={handleClaimChallengeReward}
          claimingReward={claimingReward}
        />
      </View>
    );
  };

  const renderBody = () => {
    if (!firebase.isAuthenticated) {
      return (
        <FeaturesShowcase
          onOpenAuth={(nextMode) => {
            setAuthMode(nextMode);
            setAuthModalVisible(true);
          }}
        />
      );
    }

    if (activeTab === 'add') {
      return (
        <View style={styles.flexOne}>
          <View style={styles.searchBar}>
            <TextInput
              style={styles.searchField}
              placeholder="Search username..."
              placeholderTextColor={ARCADE.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={handleSearchUsers}
            />
            <TouchableOpacity
              style={[styles.searchGoBtn, (!searchQuery.trim() || searchLoading) && styles.btnDisabled]}
              onPress={handleSearchUsers}
              disabled={!searchQuery.trim() || searchLoading}
            >
              {searchLoading ? (
                <ActivityIndicator size="small" color={ARCADE.bgDeep} />
              ) : (
                <Ionicons name="search" size={18} color={ARCADE.bgDeep} />
              )}
            </TouchableOpacity>
          </View>
          <FlatList
            data={searchResults}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listPad}
            renderItem={({ item }) => (
              <View style={styles.rowCard}>
                <View style={styles.rowAvatar}>
                  <Text style={styles.rowAvatarText}>{(item.username || 'U').charAt(0).toUpperCase()}</Text>
                </View>
                <View style={styles.rowCopy}>
                  <Text style={styles.rowTitle}>{item.displayName || item.username}</Text>
                  <Text style={styles.rowSub}>@{item.username} • Lv {item.level || 1}</Text>
                </View>
                <TouchableOpacity
                  style={styles.smallGoldBtn}
                  onPress={() => handleSendFriendRequest(item.id, item)}
                  disabled={Boolean(requestLoading[item.id])}
                >
                  <Text style={styles.smallGoldBtnText}>ADD</Text>
                </TouchableOpacity>
              </View>
            )}
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Ionicons name="person-add-outline" size={40} color={ARCADE.textMuted} />
                <Text style={styles.emptyText}>
                  {searchQuery ? 'No matching players found.' : 'Search by username to add friends.'}
                </Text>
              </View>
            }
          />
        </View>
      );
    }

    if (activeTab === 'requests') {
      if (friendsLoading) return <ActivityIndicator size="large" color={ARCADE.gold} style={styles.loaderPad} />;
      return (
        <FlatList
          data={friendRequests}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listPad}
          renderItem={({ item }) => (
            <View style={styles.rowCard}>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>{item.fromUsername}</Text>
                <Text style={styles.rowSub}>Sent {new Date(item.timestamp).toLocaleDateString()}</Text>
              </View>
              <View style={styles.inlinePair}>
                <TouchableOpacity
                  style={styles.declineBtn}
                  onPress={() => handleFriendRequest(item.id, item, 'decline')}
                  disabled={Boolean(requestLoading[item.id])}
                >
                  <Text style={styles.declineBtnText}>Decline</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.acceptBtn}
                  onPress={() => handleFriendRequest(item.id, item, 'accept')}
                  disabled={Boolean(requestLoading[item.id])}
                >
                  <Text style={styles.acceptBtnText}>Accept</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No pending friend requests.</Text>
            </View>
          }
        />
      );
    }

    if (activeTab === 'challenges') {
      if (challengesLoading) return <ActivityIndicator size="large" color={ARCADE.gold} style={styles.loaderPad} />;
      return (
        <FlatList
          data={challenges}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listPad}
          renderItem={({ item }) => (
            <ChallengeNotification challenge={item} onRespond={handleChallengeResponse} requestLoading={requestLoading} />
          )}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No active battle invites right now.</Text>
            </View>
          }
        />
      );
    }

    if (friendsLoading) return <ActivityIndicator size="large" color={ARCADE.gold} style={styles.loaderPad} />;
    return (
      <FlatList
        data={friends}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listPad}
        renderItem={({ item }) => (
          <View style={styles.rowCard}>
            <TouchableOpacity
              style={styles.rowAvatar}
              onLongPress={() => setFriendShowingDelete((prev) => (prev === item.id ? null : item.id))}
            >
              <Text style={styles.rowAvatarText}>{(item.username || 'F').charAt(0).toUpperCase()}</Text>
            </TouchableOpacity>
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>{item.displayName || item.username}</Text>
              <Text style={styles.rowSub}>@{item.username} • Lv {item.level || 1}</Text>
              {showHiddenStats && (
                <Text style={styles.bondText}>
                  Bond {item.connectionStrength || 50}% • {item.playerWins || 0}W-{item.friendWins || 0}L
                </Text>
              )}
            </View>
            {friendShowingDelete === item.id ? (
              <TouchableOpacity
                style={styles.removeBtn}
                onPress={() => {
                  setFriendShowingDelete(null);
                  handleRemoveFriend(item.id, item.displayName || item.username);
                }}
              >
                <Text style={styles.removeBtnText}>Remove</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.smallGoldBtn}
                onPress={() => handleChallengeFriend(item.id, item.displayName || item.username)}
                disabled={Boolean(requestLoading[item.id])}
              >
                <Text style={styles.smallGoldBtnText}>BATTLE</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="people-outline" size={40} color={ARCADE.textMuted} />
            <Text style={styles.emptyText}>Your squad is empty. Tap Add to invite players.</Text>
          </View>
        }
      />
    );
  };

  const inboxCount = (friendRequests?.length || 0) + (challenges?.length || 0);

  return (
    <ImageBackground source={require('../assets/gameshow.jpg')} style={styles.screen} resizeMode="cover">
      <LinearGradient
        colors={['rgba(18, 8, 46, 0.90)', 'rgba(27, 13, 66, 0.94)']}
        style={[styles.screen, { paddingTop: Math.max(insets.top, 12), paddingBottom: Math.max(insets.bottom, 10) }]}
      >
        <MarqueeRail />

        <View style={styles.topBar}>
          <Animated.View style={{ transform: [{ scale: backScale }] }}>
            <TouchableOpacity
              style={styles.circleBtn}
              onPress={() => {
                Animated.sequence([
                  Animated.timing(backScale, { toValue: 0.92, duration: 80, useNativeDriver: true }),
                  Animated.timing(backScale, { toValue: 1, duration: 80, useNativeDriver: true }),
                ]).start(() => navigation.goBack());
              }}
            >
              <Ionicons name="arrow-back" size={20} color={ARCADE.gold} />
            </TouchableOpacity>
          </Animated.View>

          <TouchableOpacity onPress={handleTitleTap} activeOpacity={0.8} style={styles.titleWrap}>
            <Text style={styles.screenTitle}>SQUAD & PROFILE</Text>
          </TouchableOpacity>

          <View style={styles.topActions}>
            {firebase.isAuthenticated && (
              <>
                <TouchableOpacity
                  style={[styles.circleBtn, activeTab === 'add' && styles.circleBtnActive]}
                  onPress={() => setActiveTab((prev) => (prev === 'add' ? 'friends' : 'add'))}
                >
                  <Ionicons name={activeTab === 'add' ? 'close' : 'person-add'} size={18} color={ARCADE.cyan} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.circleBtn, (activeTab === 'requests' || activeTab === 'challenges') && styles.circleBtnActive]}
                  onPress={() => {
                    if (activeTab === 'requests') setActiveTab('challenges');
                    else if (activeTab === 'challenges') setActiveTab('friends');
                    else setActiveTab('requests');
                  }}
                >
                  <Ionicons name="notifications" size={18} color={ARCADE.gold} />
                  {inboxCount > 0 && (
                    <View style={styles.badgeDot}>
                      <Text style={styles.badgeDotText}>{inboxCount > 9 ? '9+' : inboxCount}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>

        <View style={styles.mainFrame}>
          {renderProfileCard()}

          {firebase.isAuthenticated && (
            <View style={styles.tabStrip}>
              {[
                { id: 'friends', label: `Squad (${friends.length})` },
                { id: 'requests', label: `Invites (${friendRequests.length})` },
                { id: 'challenges', label: `Battles (${challenges.length})` },
              ].map((t) => (
                <TouchableOpacity
                  key={t.id}
                  style={[styles.tabPill, activeTab === t.id && styles.tabPillActive]}
                  onPress={() => setActiveTab(t.id)}
                >
                  <Text style={[styles.tabPillText, activeTab === t.id && styles.tabPillTextActive]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <View style={styles.flexOne}>{renderBody()}</View>
        </View>

        <Modal visible={showProfileMenu} transparent animationType="fade" onRequestClose={() => setShowProfileMenu(false)}>
          <TouchableWithoutFeedback onPress={() => setShowProfileMenu(false)}>
            <View style={styles.modalBackdrop}>
              <View style={styles.menuSheet}>
                <Text style={styles.sheetTitle}>PROFILE OPTIONS</Text>
                <TouchableOpacity
                  style={styles.menuOption}
                  onPress={() => {
                    setShowProfileMenu(false);
                    setNicknameModalVisible(true);
                  }}
                >
                  <Ionicons name="create-outline" size={18} color={ARCADE.gold} />
                  <Text style={styles.menuOptionText}>Edit Nickname</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.menuOption, styles.menuOptionDanger]}
                  onPress={() => {
                    setShowProfileMenu(false);
                    handleSignOut();
                  }}
                >
                  <Ionicons name="log-out-outline" size={18} color={ARCADE.magenta} />
                  <Text style={[styles.menuOptionText, { color: ARCADE.magenta }]}>Sign Out</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </Modal>

        <AuthModal
          visible={isAuthModalVisible}
          onClose={() => setAuthModalVisible(false)}
          mode={authMode}
          onSwitchMode={() => setAuthMode((prev) => (prev === 'signin' ? 'signup' : 'signin'))}
        />

        <NicknameModal
          visible={isNicknameModalVisible}
          onClose={() => setNicknameModalVisible(false)}
          userProfile={firebase.userProfile}
          onNicknameUpdate={() => firebase.refreshUserProfile?.()}
        />
      </LinearGradient>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flexOne: { flex: 1 },
  marqueeRail: { flexDirection: 'row', justifyContent: 'space-evenly', paddingBottom: 6 },
  marqueeBulb: { width: 6, height: 6, borderRadius: 3 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingBottom: 10 },
  topActions: { flexDirection: 'row', gap: 8 },
  titleWrap: { flex: 1, alignItems: 'center' },
  screenTitle: { color: ARCADE.gold, fontSize: 19, fontWeight: '900', letterSpacing: 1 },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ARCADE.bgSurface,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleBtnActive: { backgroundColor: ARCADE.bgElevated, borderColor: ARCADE.cyan },
  badgeDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: ARCADE.magenta,
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeDotText: { color: ARCADE.textPrimary, fontSize: 10, fontWeight: '900' },
  mainFrame: {
    flex: 1,
    marginHorizontal: 12,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: ARCADE.gold,
    overflow: 'hidden',
  },
  profileCard: { padding: 12, backgroundColor: ARCADE.bgCard, borderBottomWidth: 1, borderBottomColor: ARCADE.bgElevated, gap: 10 },
  guestRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  guestCopy: { flex: 1 },
  guestTitle: { color: ARCADE.gold, fontSize: 14, fontWeight: '900' },
  guestSubtitle: { color: ARCADE.textMuted, fontSize: 12, marginTop: 2 },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatarRing: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: ARCADE.bgElevated,
    borderWidth: 2,
    borderColor: ARCADE.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { color: ARCADE.gold, fontSize: 18, fontWeight: '900' },
  profileIdentity: { flex: 1 },
  profileName: { color: ARCADE.textPrimary, fontSize: 16, fontWeight: '900' },
  profileHandle: { color: ARCADE.cyan, fontSize: 12, fontWeight: '700' },
  profileMetrics: { flexDirection: 'row', gap: 6 },
  metricBox: { backgroundColor: ARCADE.bgDeep, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, alignItems: 'center' },
  metricNum: { color: ARCADE.gold, fontSize: 13, fontWeight: '900' },
  metricLbl: { color: ARCADE.textMuted, fontSize: 9, fontWeight: '800' },
  menuBtn: { padding: 6 },
  xpCard: { backgroundColor: ARCADE.bgDeep, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: 'rgba(0, 229, 255, 0.25)' },
  xpTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  xpLevelGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  xpBadge: { fontSize: 18 },
  xpLevelTitle: { color: ARCADE.gold, fontSize: 12, fontWeight: '900' },
  xpSubLabel: { color: ARCADE.textMuted, fontSize: 10 },
  xpFraction: { color: ARCADE.cyan, fontSize: 11, fontWeight: '800' },
  xpTrack: { height: 6, borderRadius: 999, backgroundColor: ARCADE.bgElevated, overflow: 'hidden' },
  xpFill: { height: '100%', backgroundColor: ARCADE.mint, borderRadius: 999 },
  challengeCard: { backgroundColor: ARCADE.bgDeep, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: 'rgba(255, 215, 0, 0.35)' },
  challengeCardDone: { borderColor: ARCADE.mint },
  challengeCardRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  challengeCardIcon: { fontSize: 20 },
  challengeCardCopy: { flex: 1, gap: 3 },
  challengeCardTop: { flexDirection: 'row', justifyContent: 'space-between' },
  challengeCardTitle: { color: ARCADE.textPrimary, fontSize: 12, fontWeight: '800', flex: 1 },
  challengeCardReward: { color: ARCADE.gold, fontSize: 11, fontWeight: '900' },
  challengeCardMeta: { flexDirection: 'row', justifyContent: 'space-between' },
  challengeCardProgress: { color: ARCADE.textMuted, fontSize: 10 },
  challengeCardReset: { color: ARCADE.cyan, fontSize: 10 },
  challengeTrack: { height: 4, borderRadius: 999, backgroundColor: ARCADE.bgElevated, overflow: 'hidden' },
  challengeFill: { height: '100%', borderRadius: 999 },
  claimBtn: { backgroundColor: ARCADE.mint, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  claimBtnText: { color: ARCADE.bgDeep, fontSize: 11, fontWeight: '900' },
  tabStrip: { flexDirection: 'row', padding: 8, gap: 6, backgroundColor: ARCADE.bgDeep },
  tabPill: { flex: 1, paddingVertical: 7, borderRadius: 10, backgroundColor: ARCADE.bgCard, alignItems: 'center' },
  tabPillActive: { backgroundColor: ARCADE.gold },
  tabPillText: { color: ARCADE.textMuted, fontSize: 11, fontWeight: '800' },
  tabPillTextActive: { color: ARCADE.bgDeep },
  listPad: { padding: 12, gap: 8 },
  loaderPad: { marginTop: 36 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ARCADE.bgCard,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: ARCADE.bgElevated,
    gap: 10,
  },
  rowAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ARCADE.bgElevated,
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowAvatarText: { color: ARCADE.cyan, fontSize: 15, fontWeight: '900' },
  rowCopy: { flex: 1 },
  rowTitle: { color: ARCADE.textPrimary, fontSize: 14, fontWeight: '800' },
  rowSub: { color: ARCADE.textMuted, fontSize: 11, marginTop: 1 },
  bondText: { color: ARCADE.mint, fontSize: 10, fontWeight: '700', marginTop: 2 },
  inlinePair: { flexDirection: 'row', gap: 6 },
  smallGoldBtn: { backgroundColor: ARCADE.gold, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  smallGoldBtnText: { color: ARCADE.bgDeep, fontSize: 11, fontWeight: '900' },
  removeBtn: { backgroundColor: ARCADE.magenta, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10 },
  removeBtnText: { color: ARCADE.textPrimary, fontSize: 11, fontWeight: '900' },
  inviteCard: { backgroundColor: ARCADE.bgCard, borderRadius: 14, padding: 12, borderWidth: 1.5, borderColor: ARCADE.gold, gap: 6 },
  inviteHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  inviteBadge: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  inviteBadgeText: { color: ARCADE.gold, fontSize: 11, fontWeight: '900' },
  inviteTimer: { color: ARCADE.amber, fontSize: 11, fontWeight: '800' },
  inviteCopy: { color: ARCADE.textPrimary, fontSize: 13 },
  inviteUser: { color: ARCADE.gold, fontWeight: '800' },
  inviteMeta: { color: ARCADE.textMuted, fontSize: 11 },
  inviteActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  declineBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, backgroundColor: ARCADE.bgElevated, alignItems: 'center' },
  declineBtnText: { color: ARCADE.textMuted, fontSize: 12, fontWeight: '800' },
  acceptBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, backgroundColor: ARCADE.mint, alignItems: 'center' },
  acceptBtnText: { color: ARCADE.bgDeep, fontSize: 12, fontWeight: '900' },
  searchBar: { flexDirection: 'row', padding: 12, gap: 8, borderBottomWidth: 1, borderBottomColor: ARCADE.bgElevated },
  searchField: { flex: 1, backgroundColor: ARCADE.bgDeep, borderRadius: 12, borderWidth: 1.5, borderColor: ARCADE.gold, paddingHorizontal: 12, paddingVertical: 10, color: ARCADE.textPrimary },
  searchGoBtn: { width: 46, borderRadius: 12, backgroundColor: ARCADE.gold, alignItems: 'center', justifyContent: 'center' },
  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 44, gap: 8 },
  emptyText: { color: ARCADE.textMuted, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  showcaseScroll: { flex: 1 },
  showcaseContent: { padding: 16, gap: 12 },
  showcaseHero: { alignItems: 'center', gap: 6, paddingVertical: 6 },
  showcaseTitle: { color: ARCADE.gold, fontSize: 18, fontWeight: '900', letterSpacing: 0.6 },
  showcaseSubtitle: { color: ARCADE.textMuted, fontSize: 13, textAlign: 'center', lineHeight: 18 },
  showcaseCard: { backgroundColor: ARCADE.bgCard, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: 'rgba(0, 229, 255, 0.25)', gap: 6 },
  showcaseCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  showcaseCardTitle: { color: ARCADE.textPrimary, fontSize: 14, fontWeight: '800' },
  showcaseBulletRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bulletDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: ARCADE.gold },
  showcaseBulletText: { color: ARCADE.textMuted, fontSize: 12, flex: 1 },
  showcaseCtaRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  primaryGoldBtn: { flex: 1, backgroundColor: ARCADE.gold, paddingVertical: 13, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  primaryGoldBtnText: { color: ARCADE.bgDeep, fontSize: 13, fontWeight: '900', letterSpacing: 0.5 },
  secondaryCyanBtn: { flex: 1, backgroundColor: ARCADE.bgCard, borderWidth: 1.5, borderColor: ARCADE.cyan, paddingVertical: 13, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  secondaryCyanBtnText: { color: ARCADE.cyan, fontSize: 13, fontWeight: '900', letterSpacing: 0.5 },
  btnDisabled: { opacity: 0.5 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(10, 4, 28, 0.85)', justifyContent: 'center', alignItems: 'center', padding: 18 },
  sheetModal: { width: SCREEN_WIDTH > 600 ? 440 : '100%', maxHeight: '82%', backgroundColor: ARCADE.bgSurface, borderRadius: 20, borderWidth: 2, borderColor: ARCADE.gold, padding: 16, gap: 12 },
  menuSheet: { width: SCREEN_WIDTH > 600 ? 360 : '92%', backgroundColor: ARCADE.bgSurface, borderRadius: 18, borderWidth: 2, borderColor: ARCADE.gold, padding: 16, gap: 8 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetTitle: { color: ARCADE.gold, fontSize: 16, fontWeight: '900', letterSpacing: 0.6 },
  iconCloseBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: ARCADE.bgCard, alignItems: 'center', justifyContent: 'center' },
  modeSwitchRow: { flexDirection: 'row', backgroundColor: ARCADE.bgDeep, borderRadius: 12, padding: 3 },
  modeSwitchTab: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  modeSwitchTabActive: { backgroundColor: ARCADE.gold },
  modeSwitchText: { color: ARCADE.textMuted, fontSize: 13, fontWeight: '800' },
  modeSwitchTextActive: { color: ARCADE.bgDeep },
  formStack: { gap: 10, paddingBottom: 8 },
  authCaption: { color: ARCADE.textMuted, fontSize: 13, lineHeight: 18 },
  arcadeInput: { backgroundColor: ARCADE.bgDeep, borderRadius: 12, borderWidth: 1.5, borderColor: 'rgba(0, 229, 255, 0.45)', paddingHorizontal: 14, paddingVertical: 12, color: ARCADE.textPrimary, fontSize: 15 },
  inputInvalid: { borderColor: ARCADE.magenta },
  passwordWrap: { position: 'relative', justifyContent: 'center' },
  passwordInput: { paddingRight: 44 },
  eyeBtn: { position: 'absolute', right: 12 },
  forgotLink: { alignSelf: 'flex-end' },
  linkBtn: { alignItems: 'center', paddingVertical: 4 },
  linkBtnText: { color: ARCADE.cyan, fontSize: 12, fontWeight: '800' },
  inputMetaRow: { flexDirection: 'row', justifyContent: 'space-between' },
  inputHint: { color: ARCADE.textMuted, fontSize: 11 },
  inputCount: { color: ARCADE.gold, fontSize: 11, fontWeight: '800' },
  errorBannerText: { color: ARCADE.magenta, fontSize: 12, fontWeight: '700' },
  warnBannerText: { color: ARCADE.amber, fontSize: 12, fontWeight: '700' },
  menuOption: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 10, borderRadius: 12, backgroundColor: ARCADE.bgCard },
  menuOptionDanger: { borderWidth: 1, borderColor: 'rgba(255, 46, 147, 0.35)' },
  menuOptionText: { color: ARCADE.textPrimary, fontSize: 14, fontWeight: '800' },
});

export default FriendsScreen;

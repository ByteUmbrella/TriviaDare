import React, { useState, useEffect, useRef } from 'react';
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
  TouchableWithoutFeedback,
  Keyboard,
  TouchableNativeFeedback,
  Modal,
  Image,
  Easing,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Icon from 'react-native-vector-icons/FontAwesome';
import { useFirebase } from '../Context/multiplayer/FirebaseContext';
import { XPLevelingService } from '../config/XPLevelingService.js';
import { WeeklyChallengeService } from '../config/WeeklyChallengeService.js';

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

const getPlatformResponsiveFont = (phoneSize) => {
  if (Platform.OS === 'android') {
    return Math.round(phoneSize * 0.85);
  }
  
  const scale = getScreenScale();
  switch (scale) {
    case 'large': return Math.round(phoneSize * 1.3);
    case 'small': return Math.round(phoneSize * 0.85);
    case 'medium': return Math.round(phoneSize * 0.95);
    default: return phoneSize;
  }
};

const getPlatformResponsiveSpacing = (phoneSize) => {
  if (Platform.OS === 'android') {
    return Math.round(phoneSize * 0.8);
  }
  
  const scale = getScreenScale();
  switch (scale) {
    case 'large': return Math.round(phoneSize * 1.4);
    case 'small': return Math.round(phoneSize * 0.8);
    case 'medium': return Math.round(phoneSize * 0.9);
    default: return phoneSize;
  }
};

const getPlatformResponsiveSize = (phoneSize) => {
  if (Platform.OS === 'android') {
    return Math.round(phoneSize * 0.9);
  }
  
  const scale = getScreenScale();
  switch (scale) {
    case 'large': return Math.round(phoneSize * 1.25);
    case 'small': return Math.round(phoneSize * 0.8);
    case 'medium': return Math.round(phoneSize * 0.9);
    default: return phoneSize;
  }
};

const AnimatedNumber = ({ value, style, suffix = '', duration = 1000 }) => {
  const [displayValue, setDisplayValue] = useState(value);
  const animatedValue = useRef(new Animated.Value(value)).current;

  useEffect(() => {
    const listener = animatedValue.addListener(({ value }) => {
      setDisplayValue(Math.floor(value));
    });

    Animated.timing(animatedValue, {
      toValue: value,
      duration: duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

    return () => {
      animatedValue.removeListener(listener);
    };
  }, [value]);

  return <Text style={style}>{displayValue.toLocaleString()}{suffix}</Text>;
};

const SimplifiedXPBar = ({ userProfile }) => {
  const shimmerAnimation = useRef(new Animated.Value(0)).current;
  const glowAnimation = useRef(new Animated.Value(0.3)).current;
  const [currentXP, setCurrentXP] = useState(0);
  const [targetXP, setTargetXP] = useState(0);
  const animatedXP = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnimation, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnimation, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnimation, {
          toValue: 0.8,
          duration: 1500,
          useNativeDriver: true,
        }),
        Animated.timing(glowAnimation, {
          toValue: 0.3,
          duration: 1500,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  useEffect(() => {
    if (userProfile?.profile) {
      const levelData = XPLevelingService.calculateLevel(userProfile.profile.totalXP || 0);
      const newCurrentXP = levelData.xpInCurrentLevel;
      const newTargetXP = levelData.xpForCurrentLevel;
      
      Animated.timing(animatedXP, {
        toValue: newCurrentXP,
        duration: 800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
      
      const listener = animatedXP.addListener(({ value }) => {
        setCurrentXP(Math.floor(value));
      });
      
      setTargetXP(newTargetXP);
      
      return () => {
        animatedXP.removeListener(listener);
      };
    }
  }, [userProfile?.profile?.totalXP]);

  if (!userProfile?.profile) return null;

  const totalXP = userProfile.profile.totalXP || 0;
  const levelData = XPLevelingService.calculateLevel(totalXP);
  const currentLevelBadge = XPLevelingService.getLevelBadge(levelData.currentLevel);
  
  const shimmerTranslateX = shimmerAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [-200, 200],
  });

  return (
    <View style={styles.simplifiedXpContainer}>
      <View style={styles.xpTopRow}>
        <View style={styles.levelBadgeContainer}>
          <Animated.Text style={[styles.levelEmoji, { opacity: glowAnimation }]}>
            {currentLevelBadge}
          </Animated.Text>
          <Text style={styles.levelLabel}>Level {levelData.currentLevel}</Text>
        </View>
        <Text style={styles.xpProgressText}>
          {currentXP}/{targetXP} XP
        </Text>
      </View>
      <View style={styles.xpProgressBar}>
        <Animated.View 
          style={[
            styles.xpProgressFill, 
            { 
              width: animatedXP.interpolate({
                inputRange: [0, targetXP],
                outputRange: ['0%', '100%'],
                extrapolate: 'clamp',
              })
            }
          ]}
        >
          <Animated.View 
            style={[
              styles.xpProgressShimmer,
              {
                transform: [{ translateX: shimmerTranslateX }],
              }
            ]} 
          />
        </Animated.View>
      </View>
      <AnimatedNumber value={totalXP} style={styles.totalXpLabel} suffix=" total XP" />
    </View>
  );
};

const CompactWeeklyChallenge = ({ challengeProgress, challengeClaimable, onClaim, claimingReward }) => {
  const celebrationScale = useRef(new Animated.Value(1)).current;
  const celebrationOpacity = useRef(new Animated.Value(0)).current;
  const [showCelebration, setShowCelebration] = useState(false);

  const triggerCelebration = () => {
    setShowCelebration(true);
    Animated.parallel([
      Animated.sequence([
        Animated.timing(celebrationScale, {
          toValue: 1.5,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(celebrationScale, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.timing(celebrationOpacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(celebrationOpacity, {
          toValue: 0,
          duration: 1000,
          delay: 500,
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => {
      setShowCelebration(false);
    });
  };

  const handleClaimPress = () => {
    triggerCelebration();
    onClaim();
  };

  if (!challengeProgress) return null;

  let actualData = challengeProgress;
  if (challengeProgress._j && typeof challengeProgress._j === 'object') {
    actualData = challengeProgress._j;
  }

  const { challenge, isCompleted, progressPercent, progressText, xpReward, timeUntilReset } = actualData;
  
  if (!challenge) return null;

  return (
    <View style={[styles.weeklyChallenge, isCompleted && styles.weeklyChallengeCompleted]}>
      <View style={styles.challengeContent}>
        <Text style={styles.challengeIcon}>{challenge.icon || '🎯'}</Text>
        <View style={styles.challengeDetails}>
          <Text style={styles.challengeTitle}>{challenge.title || 'Weekly Challenge'}</Text>
          <View style={styles.challengeProgressRow}>
            <Text style={styles.challengeProgressText}>{progressText || 'Loading...'}</Text>
            <Text style={styles.challengeReward}>+{xpReward || 0} XP</Text>
          </View>
          <View style={styles.challengeProgressBar}>
            <View style={[styles.challengeProgressFill, { width: `${Math.round(progressPercent || 0)}%` }]} />
          </View>
        </View>
        {challengeClaimable && (
          <TouchableOpacity
            style={[styles.claimButton, claimingReward && styles.claimButtonDisabled]}
            onPress={handleClaimPress}
            disabled={claimingReward}
          >
            {claimingReward ? (
              <ActivityIndicator size="small" color="#1A237E" />
            ) : (
              <Text style={styles.claimText}>Claim</Text>
            )}
          </TouchableOpacity>
        )}
      </View>
      <Text style={styles.challengeTimeText}>{timeUntilReset || 'Soon'}</Text>
      
      {showCelebration && (
        <Animated.View 
          style={[
            styles.celebrationContainer,
            {
              transform: [{ scale: celebrationScale }],
              opacity: celebrationOpacity,
            }
          ]}
        >
          <Text style={styles.celebrationEmoji}>🎉</Text>
          <Text style={styles.celebrationEmoji2}>✨</Text>
          <Text style={styles.celebrationEmoji3}>🌟</Text>
        </Animated.View>
      )}
    </View>
  );
};

const ChallengeNotification = ({ challenge, onRespond, requestLoading = {} }) => (
  <View style={styles.challengeNotification}>
    <View style={styles.challengeInfo}>
      <View style={styles.challengeHeader}>
        <Text style={styles.challengeNotificationTitle}>⚡ CHALLENGE!</Text>
        <Text style={styles.challengeTime}>
          {Math.ceil((new Date(challenge.expiresAt) - new Date()) / (1000 * 60 * 60))}h left
        </Text>
      </View>
      <Text style={styles.challengeFromUser}>
        <Text style={styles.challengeFromUsername}>{challenge.fromUsername}</Text> wants to battle!
      </Text>
      <Text style={styles.challengeGameDetails}>
        🎮 {challenge.gameMode} • 📦 {challenge.packName}
      </Text>
    </View>
    <View style={styles.challengeActions}>
      <TouchableOpacity
        style={styles.challengeDeclineButton}
        onPress={() => onRespond(challenge.id, challenge, false)}
        disabled={requestLoading[challenge.id]}
      >
        <Text style={styles.challengeDeclineText}>Decline</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.challengeAcceptButton}
        onPress={() => onRespond(challenge.id, challenge, true)}
        disabled={requestLoading[challenge.id]}
      >
        {requestLoading[challenge.id] ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Text style={styles.challengeAcceptText}>ACCEPT!</Text>
        )}
      </TouchableOpacity>
    </View>
  </View>
);

const FeaturesShowcase = () => {
  return (
    <ScrollView style={styles.featuresContainer} showsVerticalScrollIndicator={false}>
      <View style={styles.featureShowcase}>
        <Text style={styles.featuresTitle}>🎮 Unlock the Full Experience!</Text>
        
        <View style={styles.featureCategory}>
          <View style={styles.categoryHeader}>
            <Icon name="users" size={getPlatformResponsiveSize(20)} color="#FFD700" />
            <Text style={styles.categoryTitle}>Social Gaming</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureBullet}>⚡</Text>
            <Text style={styles.featureText}>Challenge friends to epic trivia battles</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureBullet}>🏆</Text>
            <Text style={styles.featureText}>Compete on global leaderboards</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureBullet}>🎯</Text>
            <Text style={styles.featureText}>Track your wins vs losses with friends</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureBullet}>📊</Text>
            <Text style={styles.featureText}>Build connection strength through gameplay</Text>
          </View>
        </View>

        <View style={styles.featureCategory}>
          <View style={styles.categoryHeader}>
            <Icon name="trophy" size={getPlatformResponsiveSize(20)} color="#FFD700" />
            <Text style={styles.categoryTitle}>Level Up System</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureBullet}>⭐</Text>
            <Text style={styles.featureText}>Earn XP for every game and challenge</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureBullet}>🎖️</Text>
            <Text style={styles.featureText}>Unlock exclusive badges and achievements</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureBullet}>📈</Text>
            <Text style={styles.featureText}>Weekly challenges with bonus rewards</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureBullet}>🔥</Text>
            <Text style={styles.featureText}>Maintain winning streaks for extra points</Text>
          </View>
        </View>

        <View style={styles.featureCategory}>
          <View style={styles.categoryHeader}>
            <Icon name="gamepad" size={getPlatformResponsiveSize(20)} color="#FFD700" />
            <Text style={styles.categoryTitle}>Enhanced Gameplay</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureBullet}>⏰</Text>
            <Text style={styles.featureText}>Real-time challenge notifications</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureBullet}>🎲</Text>
            <Text style={styles.featureText}>Access to premium question packs</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureBullet}>💬</Text>
            <Text style={styles.featureText}>Customizable nicknames and profiles</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureBullet}>🌟</Text>
            <Text style={styles.featureText}>Save progress across all devices</Text>
          </View>
        </View>

        <View style={styles.ctaSection}>
          <Text style={styles.ctaTitle}>Ready to Join the Competition?</Text>
          <Text style={styles.ctaSubtitle}>Create your account in seconds and start building your trivia empire!</Text>
          <View style={styles.ctaStats}>
            <View style={styles.ctaStat}>
              <Text style={styles.ctaStatNumber}>1K+</Text>
              <Text style={styles.ctaStatLabel}>Active Players</Text>
            </View>
            <View style={styles.ctaStat}>
              <Text style={styles.ctaStatNumber}>1K+</Text>
              <Text style={styles.ctaStatLabel}>Games Played</Text>
            </View>
            <View style={styles.ctaStat}>
              <Text style={styles.ctaStatNumber}>1K+</Text>
              <Text style={styles.ctaStatLabel}>Challenges Sent</Text>
            </View>
          </View>
        </View>
      </View>
    </ScrollView>
  );
};

const NicknameModal = ({ visible, onClose, userProfile, onNicknameUpdate }) => {
  const firebase = useFirebase();
  const [newNickname, setNewNickname] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (visible && userProfile?.profile?.nickname) {
      setNewNickname(userProfile.profile.nickname);
      setError('');
    }
  }, [visible, userProfile]);

  const handleSave = async () => {
    setError('');
    setLoading(true);

    const result = await firebase.updateUserNickname(newNickname);
    
    if (result.success) {
      onNicknameUpdate();
      onClose();
    } else {
      setError(result.error);
    }
    
    setLoading(false);
  };

  const nicknameInfo = firebase.getNicknameChangeInfo();
  const validation = firebase.validateNickname(newNickname);

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.compactModalContent}>
          <View style={styles.modalHeaderCompact}>
            <Text style={styles.modalTitle}>Edit Nickname</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.nicknameFormContainer}>
            <TextInput
              style={[
                styles.compactInput,
                !validation.isValid && newNickname.length > 0 && styles.inputError
              ]}
              placeholder="Enter nickname"
              placeholderTextColor="#FFD700"
              value={newNickname}
              onChangeText={setNewNickname}
              maxLength={15}
              autoCorrect={false}
              autoCapitalize="words"
            />
            
            <Text style={styles.characterCount}>
              {newNickname.length}/15 characters
            </Text>

            {!validation.isValid && newNickname.length > 0 && (
              <Text style={styles.validationError}>{validation.error}</Text>
            )}

            {error && (
              <Text style={styles.errorText}>{error}</Text>
            )}

            {!nicknameInfo?.canChange && (
              <Text style={styles.cooldownText}>
                Can change again in {nicknameInfo?.daysUntilNext} days
              </Text>
            )}

            <TouchableOpacity
              style={[
                styles.compactSaveButton,
                (!validation.isValid || !nicknameInfo?.canChange || loading) && styles.saveButtonDisabled
              ]}
              onPress={handleSave}
              disabled={!validation.isValid || !nicknameInfo?.canChange || loading}
            >
              <Text style={styles.saveButtonText}>
                {loading ? 'Saving...' : 'Save'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const AuthModal = ({ visible, onClose, mode, onSwitchMode }) => {
  const firebase = useFirebase();
  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  const clearForm = () => {
    setUsernameOrEmail('');
    setPassword('');
    setEmail('');
    setUsername('');
    setShowForgotPassword(false);
  };

  const handleEmailAuth = async () => {
    if (mode === 'signup') {
      if (!email || !password || !username) {
        Alert.alert('Error', 'Please fill in all fields');
        return;
      }
    } else {
      if (!usernameOrEmail || !password) {
        Alert.alert('Error', 'Please fill in all fields');
        return;
      }
    }

    setLoading(true);
    let result;

    if (mode === 'signup') {
      result = await firebase.signUpWithEmail(email, password, username);
    } else {
      result = await firebase.signInWithUsernameOrEmail(usernameOrEmail, password);
    }

    setLoading(false);

    if (result.success) {
      clearForm();
      onClose();
      Alert.alert('Success', mode === 'signup' ? 'Account created successfully!' : 'Signed in successfully!');
    } else {
      Alert.alert('Error', result.error);
    }
  };

  const handleForgotPassword = async () => {
    if (!usernameOrEmail.trim()) {
      Alert.alert('Error', 'Please enter your username or email address');
      return;
    }

    setLoading(true);
    const result = await firebase.resetPasswordByUsername(usernameOrEmail);
    setLoading(false);

    if (result.success) {
      Alert.alert('Success', result.message);
      setShowForgotPassword(false);
    } else {
      Alert.alert('Error', result.error);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.authModalContent}>
          <View style={styles.modalHeaderCompact}>
            <TouchableOpacity onPress={() => {
              clearForm();
              onClose();
            }} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.authFormContainer}>
            {showForgotPassword ? (
              <>
                <View style={styles.authHeaderSection}>
                  <Text style={styles.authIcon}>🔐</Text>
                  <Text style={styles.authTitle}>Forgot Password?</Text>
                  <Text style={styles.authDescription}>
                    Enter your username or email address and we'll send you a password reset link.
                  </Text>
                </View>
                
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Username or Email</Text>
                  <TextInput
                    style={styles.authInput}
                    placeholder="Enter your username or email"
                    value={usernameOrEmail}
                    onChangeText={setUsernameOrEmail}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>

                <TouchableOpacity
                  style={[styles.authPrimaryButton, loading && styles.authButtonDisabled]}
                  onPress={handleForgotPassword}
                  disabled={loading}
                >
                  <Text style={styles.authPrimaryButtonText}>
                    {loading ? 'Sending...' : 'Send Reset Email'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.authSecondaryButton}
                  onPress={() => setShowForgotPassword(false)}
                >
                  <Text style={styles.authSecondaryButtonText}>
                    ← Back to Sign In
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <View style={styles.authHeaderSection}>
                  <Text style={styles.authIcon}>
                    {mode === 'signup' ? '👋' : '🎮'}
                  </Text>
                  <Text style={styles.authTitle}>
                    {mode === 'signup' ? 'Join TriviaDare!' : 'Welcome Back!'}
                  </Text>
                  <Text style={styles.authDescription}>
                    {mode === 'signup' 
                      ? 'Create your account to challenge friends and track your progress'
                      : 'Sign in to continue your trivia adventure with friends'
                    }
                  </Text>
                </View>

                {mode === 'signup' ? (
                  <>
                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>Username</Text>
                      <TextInput
                        style={styles.authInput}
                        placeholder="Choose a username"
                        value={username}
                        onChangeText={setUsername}
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                    </View>
                    
                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>Email</Text>
                      <TextInput
                        style={styles.authInput}
                        placeholder="your@email.com"
                        value={email}
                        onChangeText={setEmail}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                    </View>

                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>Password</Text>
                      <TextInput
                        style={styles.authInput}
                        placeholder="Create a secure password"
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry
                        autoCapitalize="none"
                      />
                    </View>

                    <View style={styles.signupHelp}>
                      <Text style={styles.signupHelpTitle}>Requirements:</Text>
                      <Text style={styles.signupHelpText}>• Username: 3-20 characters, letters and numbers only</Text>
                      <Text style={styles.signupHelpText}>• Password: At least 6 characters</Text>
                      <Text style={styles.signupHelpText}>• Use your username to sign in later</Text>
                    </View>
                  </>
                ) : (
                  <>
                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>Username or Email</Text>
                      <TextInput
                        style={styles.authInput}
                        placeholder="Enter your username or email"
                        value={usernameOrEmail}
                        onChangeText={setUsernameOrEmail}
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                    </View>

                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>Password</Text>
                      <TextInput
                        style={styles.authInput}
                        placeholder="Enter your password"
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry
                        autoCapitalize="none"
                      />
                    </View>

                    <TouchableOpacity
                      style={styles.forgotPasswordButton}
                      onPress={() => setShowForgotPassword(true)}
                    >
                      <Text style={styles.forgotPasswordText}>
                        Forgot your password?
                      </Text>
                    </TouchableOpacity>
                  </>
                )}

                <TouchableOpacity
                  style={[styles.authPrimaryButton, loading && styles.authButtonDisabled]}
                  onPress={handleEmailAuth}
                  disabled={loading}
                >
                  <Text style={styles.authPrimaryButtonText}>
                    {loading ? 'Loading...' : (mode === 'signup' ? 'Create Account' : 'Sign In')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.authSecondaryButton}
                  onPress={() => {
                    clearForm();
                    onSwitchMode();
                  }}
                >
                  <Text style={styles.authSecondaryButtonText}>
                    {mode === 'signup' ? 'Already have an account? Sign In' : 'Need an account? Sign Up'}
                  </Text>
                </TouchableOpacity>

                {loading && (
                  <View style={styles.loadingIndicator}>
                    <Text style={styles.loadingText}>Please wait...</Text>
                  </View>
                )}
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const FriendsScreen = ({ navigation }) => {
  const firebase = useFirebase();
  const [showAddFriends, setShowAddFriends] = useState(false);
  const [showRequests, setShowRequests] = useState(false);
  const [showChallenges, setShowChallenges] = useState(false);
  const [friendShowingDelete, setFriendShowingDelete] = useState(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  
  const [titleTapCount, setTitleTapCount] = useState(0);
  const [showHiddenStats, setShowHiddenStats] = useState(false);
  
  const [isAuthModalVisible, setAuthModalVisible] = useState(false);
  const [authMode, setAuthMode] = useState('signin');
  const [isNicknameModalVisible, setNicknameModalVisible] = useState(false);
  
  const [challengeProgress, setChallengeProgress] = useState(null);
  const [challengeCompleted, setChallengeCompleted] = useState(false);
  const [challengeClaimable, setChallengeClaimable] = useState(false);
  const [claimingReward, setClaimingReward] = useState(false);
  
  const { friends, friendRequests, friendsLoading } = firebase;
  
  const [challenges, setChallenges] = useState([]);
  const [challengesLoading, setChallengesLoading] = useState(false);
  
  const [searchResults, setSearchResults] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [requestLoading, setRequestLoading] = useState({});

  const headerSparkleOpacity = useRef(new Animated.Value(0)).current;
  const backButtonScale = useRef(new Animated.Value(1)).current;

  const handleTitleTap = () => {
    const newCount = titleTapCount + 1;
    setTitleTapCount(newCount);
    
    if (newCount >= 7) {
      setShowHiddenStats(!showHiddenStats);
      setTitleTapCount(0);
    }
    
    setTimeout(() => {
      if (newCount < 7) {
        setTitleTapCount(0);
      }
    }, 2000);
  };

  const handleNicknameUpdate = () => {
    if (firebase.refreshUserProfile) {
      firebase.refreshUserProfile();
    }
  };

  const handleSignOut = async () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            const result = await firebase.signOutUser();
            if (!result.success) {
              Alert.alert('Error', 'Failed to sign out');
            } else {
              Alert.alert('Success', 'Signed out successfully');
            }
          }
        }
      ]
    );
  };

  useEffect(() => {
    const updateChallengeProgress = async () => {
      if (firebase.isAuthenticated && firebase.userProfile) {
        const currentWeek = WeeklyChallengeService.getCurrentWeekNumber();
        const currentChallenge = WeeklyChallengeService.getCurrentChallenge();

        WeeklyChallengeService.debugWeeklyRotation();

        const progress = await WeeklyChallengeService.getChallengeProgress(firebase.userProfile, friends);
        
        setChallengeProgress(progress);
        
        if (progress.isCompleted) {
          const hasClaimedThisWeek = await WeeklyChallengeService.hasClaimedThisWeek(firebase);
          setChallengeClaimable(!hasClaimedThisWeek);
          setChallengeCompleted(hasClaimedThisWeek);
        } else {
          setChallengeClaimable(false);
          setChallengeCompleted(false);
        }
      }
    };

    updateChallengeProgress();
    
    const weekCheckInterval = setInterval(() => {
      updateChallengeProgress();
    }, 60 * 60 * 1000);
    
    return () => {
      clearInterval(weekCheckInterval);
    };
    
  }, [firebase.isAuthenticated, firebase.userProfile, friends]);

  const handleClaimChallengeReward = async () => {
    if (!challengeProgress || !challengeClaimable) return;
    
    setClaimingReward(true);
    
    try {
      const result = await WeeklyChallengeService.awardChallengeCompletion(
        firebase, 
        challengeProgress.challenge.id
      );
      
      if (result.success) {
        Alert.alert(
          '🎉 Challenge Complete!',
          result.message,
          [{ text: 'Awesome!', style: 'default' }]
        );
        
        setChallengeCompleted(true);
        setChallengeClaimable(false);
        
        if (firebase.refreshUserProfile) {
          firebase.refreshUserProfile();
        }
      } else {
        Alert.alert('Error', result.error || 'Failed to claim reward');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to claim challenge reward. Please try again.');
    } finally {
      setClaimingReward(false);
    }
  };

  useEffect(() => {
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
  }, []);

  useEffect(() => {
    if (firebase.isAuthenticated) {
      loadChallenges();
      
      const challengeInterval = setInterval(loadChallenges, 30000);
      
      return () => clearInterval(challengeInterval);
    } else {
      setChallenges([]);
    }
  }, [firebase.isAuthenticated]);

  useEffect(() => {
    if (!firebase.isAuthenticated) return;
    
    let challengeResponseListener;
    
    const setupChallengeResponseListener = () => {
      challengeResponseListener = setInterval(async () => {
        try {
          const sentChallenges = await firebase.getChallenges('sent');
          
          const acceptedChallenges = sentChallenges.filter(c => 
            c.status === 'accepted' && 
            c.roomCode && 
            !c.notified 
          );
          
          if (acceptedChallenges.length > 0) {
            const acceptedChallenge = acceptedChallenges[0];
            
            await firebase.updateChallenge(acceptedChallenge.id, { notified: true });
            
            Alert.alert(
              '🎮 Challenge Accepted!',
              `${acceptedChallenge.toUsername} accepted your challenge!\nJoining the game room...`,
              [{
                text: 'Let\'s Play!',
                onPress: () => {
                  navigation.navigate('LobbyScreen', {
                    roomCode: acceptedChallenge.roomCode,
                    isHost: true,
                    isChallenge: true,
                    challengeId: acceptedChallenge.id,
                    autoJoin: true
                  });
                }
              }]
            );
          }
        } catch (error) {
        }
      }, 10000);
    };

    setupChallengeResponseListener();

    return () => {
      if (challengeResponseListener) {
        clearInterval(challengeResponseListener);
      }
    };
  }, [firebase.isAuthenticated, navigation]);

  const loadChallenges = async () => {
    if (!firebase.isAuthenticated) {
      setChallenges([]);
      return;
    }

    setChallengesLoading(true);
    try {
      const receivedChallenges = await firebase.getChallenges('received');
      const sentChallenges = await firebase.getChallenges('sent');
      
      const pendingReceived = receivedChallenges.filter(c => c.status === 'pending');
      setChallenges(pendingReceived);
    } catch (error) {
    } finally {
      setChallengesLoading(false);
    }
  };

  const handleAddFriendsPress = () => {
    Animated.sequence([
      Animated.timing(backButtonScale, {
        toValue: 0.9,
        duration: 100,
        useNativeDriver: true
      }),
      Animated.timing(backButtonScale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true
      })
    ]).start();

    setShowAddFriends(!showAddFriends);
    setShowRequests(false);
    setShowChallenges(false);
    setFriendShowingDelete(null);
  };

  const handleNotificationsPress = () => {
    Animated.sequence([
      Animated.timing(backButtonScale, {
        toValue: 0.9,
        duration: 100,
        useNativeDriver: true
      }),
      Animated.timing(backButtonScale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true
      })
    ]).start();

    if (friendRequests.length > 0 && challenges.length > 0) {
      Alert.alert(
        '📬 Notifications',
        'What would you like to view?',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: `Friend Requests (${friendRequests.length})`, 
            onPress: () => {
              setShowRequests(true);
              setShowChallenges(false);
              setShowAddFriends(false);
              setFriendShowingDelete(null);
            }
          },
          { 
            text: `Challenges (${challenges.length})`, 
            onPress: () => {
              setShowChallenges(true);
              setShowRequests(false);
              setShowAddFriends(false);
              setFriendShowingDelete(null);
            }
          }
        ]
      );
    } else if (friendRequests.length > 0) {
      setShowRequests(!showRequests);
      setShowChallenges(false);
      setShowAddFriends(false);
      setFriendShowingDelete(null);
    } else if (challenges.length > 0) {
      setShowChallenges(!showChallenges);
      setShowRequests(false);
      setShowAddFriends(false);
      setFriendShowingDelete(null);
    } else {
      Alert.alert('📬 No Notifications', 'You have no pending friend requests or challenges.');
    }
  };

  const handleBackPress = () => {
    Animated.sequence([
      Animated.timing(backButtonScale, {
        toValue: 0.9,
        duration: 100,
        useNativeDriver: true
      }),
      Animated.timing(backButtonScale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true
      })
    ]).start();

    navigation.goBack();
  };

  const searchUsers = async () => {
    if (!searchQuery.trim()) {
      Alert.alert('Search Required', 'Please enter a username to search');
      return;
    }
    
    setSearchLoading(true);
    
    try {
      let results = await firebase.searchUsers(searchQuery.trim());
      
      if (results.length === 0) {
        results = await searchUsersDirectly(searchQuery.trim());
      }
      
      setSearchResults(results);
    } catch (error) {
      Alert.alert('Search Error', `Failed to search for users: ${error.message}`);
    } finally {
      setSearchLoading(false);
    }
  };

  const searchUsersDirectly = async (query) => {
    try {
      const usersRef = firebase.database ? firebase.database.ref('users') : null;
      if (!usersRef) {
        return [];
      }

      const mockResults = [];
      
      const lowerQuery = query.toLowerCase();
      
      if ('playsigns'.includes(lowerQuery) || lowerQuery.includes('play')) {
        mockResults.push({
          id: 'm5DBiHFOWbRkv6cTea877u2SMNC2',
          username: 'Playsigns',
          displayName: 'Playsigns',
          level: 1,
          isPublic: true
        });
      }
      
      if ('testaccount'.includes(lowerQuery) || lowerQuery.includes('test')) {
        mockResults.push({
          id: 'IKDEFBsez9XgNYYvwv1rHxQpmq62',
          username: 'TestAccount',
          displayName: 'TestAccount', 
          level: 1,
          isPublic: true
        });
      }
      
      return mockResults;
      
    } catch (error) {
      return [];
    }
  };

  const sendFriendRequest = async (friendId, friendData) => {
    const currentUser = firebase.user;
    const userId = currentUser?.uid;
    
    if (!firebase.isAuthenticated) {
      Alert.alert('Sign In Required', 'Please sign in to send friend requests', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign In', onPress: () => {
          setAuthMode('signin');
          setAuthModalVisible(true);
        }}
      ]);
      return;
    }

    if (!userId) {
      Alert.alert('Authentication Error', 'User authentication invalid. Please sign in again.');
      return;
    }

    setRequestLoading(prev => ({ ...prev, [friendId]: true }));
    
    try {
      const result = await firebase.sendFriendRequest(friendId, friendData);
      
      if (result.success) {
        Alert.alert('Success', `Friend request sent to ${friendData.username}!`);
        setSearchResults(prev => prev.filter(user => user.id !== friendId));
      } else {
        Alert.alert('Error', result.error);
      }
    } catch (error) {
      Alert.alert('Error', `Failed to send friend request: ${error.message}`);
    } finally {
      setRequestLoading(prev => ({ ...prev, [friendId]: false }));
    }
  };

  const handleFriendRequest = async (requestId, requestData, action) => {
    setRequestLoading(prev => ({ ...prev, [requestId]: true }));
    
    try {
      const result = await firebase.respondToFriendRequest(requestId, action === 'accept');
      
      const isSuccess = result && (result.success === true || (!result.error && result.success !== false));
      
      if (isSuccess) {
        if (action === 'accept') {
          Alert.alert('Friend Added!', `You are now friends with ${requestData.fromUsername}`);
          
          const newFriend = {
            id: requestData.from,
            username: requestData.fromUsername,
            displayName: requestData.fromUsername,
            friendsSince: new Date().toISOString(),
            connectionStrength: 50,
            gamesPlayed: 0,
            playerWins: 0,
            friendWins: 0,
            level: 1
          };
          
          if (firebase.setFriends) {
            firebase.setFriends(prev => {
              const exists = prev.find(f => f.id === requestData.from);
              return exists ? prev : [...prev, newFriend];
            });
          }
        } else {
          Alert.alert('Request Declined', 'Friend request has been declined');
        }
        
        if (firebase.setFriendRequests) {
          firebase.setFriendRequests(prev => prev.filter(req => req.id !== requestId));
        }
        
        setTimeout(() => {
          if (firebase.loadFriendRequests) {
            firebase.loadFriendRequests();
          }
          if (firebase.loadFriends) {
            firebase.loadFriends();
          }
        }, 500);
        
      } else {
        Alert.alert('Error', result?.error || `Failed to ${action} friend request`);
      }
      
    } catch (error) {
      Alert.alert('Error', `Failed to ${action} friend request. Please try again.`);
      
    } finally {
      setRequestLoading(prev => ({ ...prev, [requestId]: false }));
    }
  };

  const challengeFriend = async (friendId, friendName) => {
    if (!firebase.isAuthenticated) {
      Alert.alert('Sign In Required', 'Please sign in to challenge friends', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign In', onPress: () => {
          setAuthMode('signin');
          setAuthModalVisible(true);
        }}
      ]);
      return;
    }

    const friend = friends.find(f => f.id === friendId);
    const winRate = friend && (friend.playerWins + friend.friendWins) > 0 
      ? Math.round((friend.playerWins / (friend.playerWins + friend.friendWins)) * 100) 
      : 0;
    
    Alert.alert(
      `⚡ Challenge ${friendName}?`,
      `🎯 Your record: ${friend?.friendWins || 0}-${friend?.playerWins || 0}\n💪 Connection: ${friend?.connectionStrength || 50}%\n🏆 Winner gets +50 Social XP!\n\n📱 They'll receive a challenge notification!`,
      [
        { text: 'Maybe Later', style: 'cancel' },
        { 
          text: 'Send Challenge!', 
          onPress: async () => {
            setRequestLoading(prev => ({ ...prev, [friendId]: true }));
            
            try {
              const result = await firebase.sendChallenge(friendId, friend, 'trivia', 'Mixed');
              
              if (result.success) {
                Alert.alert(
                  '⚡ Challenge Sent!', 
                  `${friendName} has been challenged!\nThey have 24 hours to accept. 🎮`,
                  [{ text: 'Awesome!', style: 'default' }]
                );
                loadChallenges();
              } else {
                Alert.alert('Challenge Failed', result.error);
              }
            } catch (error) {
              Alert.alert('Error', 'Failed to send challenge. Please try again.');
            } finally {
              setRequestLoading(prev => ({ ...prev, [friendId]: false }));
            }
          }
        }
      ]
    );
  };

  const handleChallengeResponse = async (challengeId, challengeData, accept) => {
    setRequestLoading(prev => ({ ...prev, [challengeId]: true }));
    
    try {
      const result = await firebase.respondToChallenge(challengeId, accept);
      
      if (result.success) {
        if (accept && result.roomCode) {
          Alert.alert(
            '🎮 Challenge Accepted!', 
            `Room created! Joining game...`,
            [{
              text: 'Let\'s Play!', 
              onPress: () => {
                navigation.navigate('LobbyScreen', { 
                  roomCode: result.roomCode,
                  isChallenge: true,
                  challengeId: challengeId,
                  autoJoin: true
                });
              }
            }]
          );
        } else if (accept) {
          Alert.alert('Challenge Accepted!', 'Room creation failed, but challenge was accepted.');
        } else {
          Alert.alert('Challenge Declined', `You declined ${challengeData.fromUsername}'s challenge.`);
        }
        
        loadChallenges();
      } else {
        Alert.alert('Error', result.error);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to respond to challenge. Please try again.');
    } finally {
      setRequestLoading(prev => ({ ...prev, [challengeId]: false }));
    }
  };

  const removeFriend = (friendId, friendName) => {
    Alert.alert(
      'Remove Friend',
      `Remove ${friendName} from your friends list?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Remove', 
          style: 'destructive',
          onPress: async () => {
            try {
              const result = await firebase.removeFriend(friendId);
              if (result.success) {
                Alert.alert('Friend Removed', `${friendName} has been removed from your friends list`);
              } else {
                Alert.alert('Error', result.error);
              }
            } catch (error) {
              Alert.alert('Error', 'Failed to remove friend. Please try again.');
            }
          }
        }
      ]
    );
  };

  const renderProfileSection = () => {
    if (!firebase.isAuthenticated) {
      return (
        <View style={styles.profileSection}>
          <View style={styles.unauthenticatedContainer}>
            <View style={styles.avatarContainer}>
              <Text style={styles.avatarText}>🎮</Text>
            </View>
            <View style={styles.unauthenticatedInfo}>
              <Text style={styles.unauthenticatedTitle}>Join Trivia Dare!</Text>
              <Text style={styles.unauthenticatedSubtitle}>Create your account and start challenging friends</Text>
              <View style={styles.authButtonsContainer}>
                <TouchableOpacity 
                  style={styles.authButton}
                  onPress={() => {
                    setAuthMode('signin');
                    setAuthModalVisible(true);
                  }}
                >
                  <Text style={styles.authButtonText}>Sign In</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.authButton, styles.signupButton]}
                  onPress={() => {
                    setAuthMode('signup');
                    setAuthModalVisible(true);
                  }}
                >
                  <Text style={[styles.authButtonText, styles.signupButtonText]}>Sign Up</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      );
    }

    const totalGames = firebase.userProfile?.stats?.totalGamesPlayed || 0;
    const nickname = firebase.userProfile?.profile?.nickname || firebase.userProfile?.username;

    return (
      <View style={styles.profileSection}>
        <View style={styles.profileHeader}>
          <View style={styles.avatarContainer}>
            <Text style={styles.avatarText}>
              {firebase.userProfile?.username?.charAt(0)?.toUpperCase() || 'F'}
            </Text>
          </View>
          <View style={styles.profileInfo}>
            <View style={styles.nicknameRow}>
              <Text style={styles.displayName}>
                {nickname || 'Social Champion'}
              </Text>
              <TouchableOpacity 
                onPress={() => setShowProfileMenu(!showProfileMenu)}
                style={[styles.inlineDotsButton, showProfileMenu && styles.inlineDotsButtonActive]}
                activeOpacity={0.7}
              >
                <Text style={styles.inlineDotsText}>⋮</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.usernameText}>
              @{firebase.userProfile?.username || 'player'}
            </Text>
          </View>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statIcon}>🎮</Text>
              <Text style={styles.statValue}>{totalGames}</Text>
              <Text style={styles.statLabel}>Games</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statIcon}>👥</Text>
              <Text style={styles.statValue}>{friends.length}</Text>
              <Text style={styles.statLabel}>Friends</Text>
            </View>
          </View>
        </View>

        <SimplifiedXPBar userProfile={firebase.userProfile} />

        <CompactWeeklyChallenge 
          challengeProgress={challengeProgress}
          challengeClaimable={challengeClaimable}
          onClaim={handleClaimChallengeReward}
          claimingReward={claimingReward}
        />

        {showProfileMenu && (
          <View style={styles.profileOptionsMenu}>
            <Text style={styles.profileMenuTitle}>Profile Options</Text>
            
            <TouchableOpacity
              style={styles.profileMenuItem}
              onPress={() => {
                setShowProfileMenu(false);
                setNicknameModalVisible(true);
              }}
            >
              <Icon name="pencil" size={getPlatformResponsiveSize(14)} color="#FFD700" />
              <Text style={styles.profileMenuItemText}>Edit Nickname</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.profileMenuItem, styles.profileMenuItemDanger]}
              onPress={() => {
                setShowProfileMenu(false);
                handleSignOut();
              }}
            >
              <Icon name="sign-out" size={getPlatformResponsiveSize(14)} color="#FF6B6B" />
              <Text style={[styles.profileMenuItemText, styles.profileMenuItemDangerText]}>
                Sign Out
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {challenges.length > 0 && (
          <View style={styles.challengeNotificationBanner}>
            <View style={styles.challengeBannerContent}>
              <Icon name="bolt" size={getPlatformResponsiveSize(20)} color="#FFD700" />
              <Text style={styles.challengeBannerText}>
                {challenges.length} active challenge{challenges.length > 1 ? 's' : ''}!
              </Text>
              <TouchableOpacity
                style={styles.challengeBannerButton}
                onPress={() => {
                  setShowChallenges(true);
                  setShowAddFriends(false);
                  setShowRequests(false);
                }}
              >
                <Text style={styles.challengeBannerButtonText}>View</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    );
  };

  const renderFriendItem = ({ item }) => (
    <View style={styles.friendItem}>
      <View style={styles.friendInfo}>
        <View style={styles.friendAvatarContainer}>
          {Platform.OS === 'android' ? (
            <View style={styles.friendAvatarWrapper}>
              <TouchableNativeFeedback
                onPress={() => {
                  if (friendShowingDelete === item.id) {
                    setFriendShowingDelete(null);
                  } else {
                    challengeFriend(item.id, item.displayName || item.username);
                  }
                }}
                onLongPress={() => {
                  setFriendShowingDelete(friendShowingDelete === item.id ? null : item.id);
                }}
                background={TouchableNativeFeedback.Ripple('rgba(255,215,0,0.3)', true)}
              >
                <View style={styles.friendAvatar}>
                  <Text style={styles.friendAvatarText}>
                    {item.username ? item.username.charAt(0).toUpperCase() : 'F'}
                  </Text>
                </View>
              </TouchableNativeFeedback>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.friendAvatar}
              onPress={() => {
                if (friendShowingDelete === item.id) {
                  setFriendShowingDelete(null);
                } else {
                  challengeFriend(item.id, item.displayName || item.username);
                }
              }}
              onLongPress={() => {
                setFriendShowingDelete(friendShowingDelete === item.id ? null : item.id);
              }}
              activeOpacity={0.7}
              delayLongPress={500}
            >
              <Text style={styles.friendAvatarText}>
                {item.username ? item.username.charAt(0).toUpperCase() : 'F'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.friendDetails}>
          <View style={styles.friendTopRow}>
            <Text style={styles.friendName}>
              {item.displayName || item.username || 'Friend'}
            </Text>
          </View>
          <Text style={styles.friendUsername}>@{item.username} • Level {item.level || 1}</Text>
          
          {showHiddenStats && (
            <View style={styles.connectionContainer}>
              <Text style={styles.connectionLabel}>Bond: </Text>
              <View style={styles.connectionBarContainer}>
                <View style={[styles.connectionBar, { 
                  width: `${item.connectionStrength || 50}%`, 
                  backgroundColor: (item.connectionStrength || 50) > 80 ? '#00FF00' : (item.connectionStrength || 50) > 50 ? '#FFA500' : '#FF6B6B' 
                }]} />
              </View>
              <Text style={styles.connectionPercent}>{item.connectionStrength || 50}%</Text>
            </View>
          )}

          {showHiddenStats && (
            <View style={styles.gameStatsRow}>
              <Text style={styles.gameStatsText}>
                🎮 {item.gamesPlayed || 0} games • {item.playerWins || 0}-{item.friendWins || 0} vs you
              </Text>
              <Text style={styles.lastPlayedText}>
                {item.lastPlayedTogether ? 'Recently' : 'Never played'}
              </Text>
            </View>
          )}
        </View>
      </View>
      <View style={styles.friendActions}>
        {friendShowingDelete === item.id ? (
          <TouchableOpacity 
            style={styles.deleteButton}
            onPress={() => {
              setFriendShowingDelete(null);
              removeFriend(item.id, item.displayName || item.username);
            }}
          >
            <Icon name="trash" size={getPlatformResponsiveSize(16)} color="#FFFFFF" />
            <Text style={styles.deleteButtonText}>Remove</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity 
            style={[styles.challengeButton, requestLoading[item.id] && styles.challengeButtonDisabled]}
            onPress={() => challengeFriend(item.id, item.displayName || item.username)}
            disabled={requestLoading[item.id]}
          >
            {requestLoading[item.id] ? (
              <ActivityIndicator size="small" color="#1A237E" />
            ) : (
              <>
                <Icon name="bolt" size={getPlatformResponsiveSize(14)} color="#1A237E" />
                <Text style={styles.challengeButtonText}>Challenge</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderRequestItem = ({ item }) => (
    <View style={styles.requestItem}>
      <View style={styles.requestInfo}>
        <View style={styles.requestAvatar}>
          <Text style={styles.requestAvatarText}>
            {item.fromUsername ? item.fromUsername.charAt(0).toUpperCase() : 'R'}
          </Text>
        </View>
        <View style={styles.requestDetails}>
          <Text style={styles.requestName}>
            {item.fromUsername || 'Friend Request'}
          </Text>
          <Text style={styles.requestUsername}>
            @{item.fromUsername}
          </Text>
          <Text style={styles.requestTime}>
            {new Date(item.timestamp).toLocaleDateString()}
          </Text>
        </View>
      </View>
      <View style={styles.requestActions}>
        <TouchableOpacity
          style={styles.declineButton}
          onPress={() => handleFriendRequest(item.id, item, 'decline')}
          disabled={requestLoading[item.id]}
        >
          <Text style={styles.declineButtonText}>Decline</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.acceptButton}
          onPress={() => handleFriendRequest(item.id, item, 'accept')}
          disabled={requestLoading[item.id]}
        >
          {requestLoading[item.id] ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.acceptButtonText}>Accept</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderSearchItem = ({ item }) => (
    <View style={styles.searchItem}>
      <View style={styles.searchInfo}>
        <View style={styles.searchAvatar}>
          <Text style={styles.searchAvatarText}>
            {item.username ? item.username.charAt(0).toUpperCase() : 'U'}
          </Text>
        </View>
        <View style={styles.searchDetails}>
          <Text style={styles.searchName}>
            {item.displayName || item.username || 'User'}
          </Text>
          <Text style={styles.searchUsername}>@{item.username}</Text>
          {item.level && (
            <Text style={styles.searchLevel}>Level {item.level}</Text>
          )}
        </View>
      </View>
      <TouchableOpacity
        style={styles.addButton}
        onPress={() => {
          sendFriendRequest(item.id, item);
        }}
        disabled={requestLoading[item.id]}
        activeOpacity={0.7}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        {requestLoading[item.id] ? (
          <ActivityIndicator size="small" color="#1A237E" />
        ) : (
          <Text style={styles.addButtonText}>Add</Text>
        )}
      </TouchableOpacity>
    </View>
  );

  const renderContent = () => {
    if (!firebase.isAuthenticated) {
      return <FeaturesShowcase />;
    }

    if (showAddFriends) {
      return (
        <View style={styles.searchContainer} pointerEvents="auto">
          <View style={styles.searchInputContainer} pointerEvents="auto">
            <TextInput
              style={styles.searchInput}
              placeholder="Search by username..."
              placeholderTextColor="#FFD700"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
              onSubmitEditing={searchUsers}
              returnKeyType="search"
              editable={true}
              selectTextOnFocus={true}
              autoFocus={true}
              pointerEvents="auto"
            />
            <TouchableOpacity
              style={[styles.searchButton, (!searchQuery.trim() || searchLoading) && styles.searchButtonDisabled]}
              onPress={searchUsers}
              disabled={searchLoading || !searchQuery.trim()}
              activeOpacity={0.7}
              pointerEvents="auto"
            >
              {searchLoading ? (
                <ActivityIndicator size="small" color="#1A237E" />
              ) : (
                <Icon name="search" size={getPlatformResponsiveSize(18)} color="#1A237E" />
              )}
            </TouchableOpacity>
          </View>
          
          <FlatList
            data={searchResults}
            renderItem={renderSearchItem}
            keyExtractor={item => item.id}
            style={styles.searchResults}
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={16}
            removeClippedSubviews={false}
            keyboardShouldPersistTaps="always"
            nestedScrollEnabled={false}
            contentContainerStyle={styles.searchResultsContent}
            pointerEvents="auto"
            ListEmptyComponent={
              searchQuery ? (
                <View style={styles.emptyState}>
                  <Icon name="search" size={getPlatformResponsiveSize(60)} color="#FFD700" />
                  <Text style={styles.emptyStateText}>No users found</Text>
                  <Text style={styles.emptyStateSubtext}>Try a different search term</Text>
                </View>
              ) : (
                <View style={styles.emptyState}>
                  <Icon name="user-plus" size={getPlatformResponsiveSize(60)} color="#FFD700" />
                  <Text style={styles.emptyStateText}>Search for friends</Text>
                  <Text style={styles.emptyStateSubtext}>Enter a username to find friends</Text>
                </View>
              )
            }
          />
        </View>
      );
    }

    if (showRequests) {
      if (friendsLoading) {
        return (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#FFD700" />
            <Text style={styles.loadingText}>Loading requests...</Text>
          </View>
        );
      }

      return (
        <FlatList
          data={friendRequests}
          renderItem={renderRequestItem}
          keyExtractor={item => item.id}
          style={styles.contentList}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          removeClippedSubviews={false}
          keyboardShouldPersistTaps="handled"
          pointerEvents="auto"
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Icon name="bell" size={getPlatformResponsiveSize(60)} color="#FFD700" />
              <Text style={styles.emptyStateText}>No pending requests</Text>
              <Text style={styles.emptyStateSubtext}>Friend requests will appear here</Text>
            </View>
          }
        />
      );
    }

    if (showChallenges) {
      if (challengesLoading) {
        return (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#FFD700" />
            <Text style={styles.loadingText}>Loading challenges...</Text>
          </View>
        );
      }

      return (
        <FlatList
          data={challenges}
          renderItem={({ item }) => (
            <ChallengeNotification
              challenge={item}
              onRespond={handleChallengeResponse}
              requestLoading={requestLoading}
            />
          )}
          keyExtractor={item => item.id}
          style={styles.contentList}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          removeClippedSubviews={false}
          keyboardShouldPersistTaps="handled"
          pointerEvents="auto"
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Icon name="bolt" size={getPlatformResponsiveSize(60)} color="#FFD700" />
              <Text style={styles.emptyStateText}>No Active Challenges</Text>
              <Text style={styles.emptyStateSubtext}>Challenge friends to epic battles!</Text>
            </View>
          }
        />
      );
    }

    if (friendsLoading) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FFD700" />
          <Text style={styles.loadingText}>Loading friends...</Text>
        </View>
      );
    }

    return (
      <View style={styles.friendsListContainer}>
        <FlatList
          data={friends}
          renderItem={renderFriendItem}
          keyExtractor={item => item.id}
          style={styles.contentList}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          removeClippedSubviews={false}
          keyboardShouldPersistTaps="handled"
          pointerEvents="auto"
          contentContainerStyle={styles.friendsListContent}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Icon name="users" size={getPlatformResponsiveSize(60)} color="#FFD700" />
              <Text style={styles.emptyStateText}>Build Your Squad!</Text>
              <Text style={styles.emptyStateSubtext}>Add friends to unlock social challenges</Text>
              <Text style={styles.emptyStateSubtext}>and earn bonus XP together! 🎮</Text>
            </View>
          }
        />
      </View>
    );
  };

  return (
    <ImageBackground 
      source={require('../assets/gameshow.jpg')} 
      style={styles.container}
      fadeDuration={0}
    >
      <LinearGradient
        colors={['rgba(0,0,40,0.7)', 'rgba(26,35,126,0.7)']}
        style={styles.gradient}
      >
        <View style={styles.header}>
          <Animated.View style={{ transform: [{ scale: backButtonScale }] }}>
            {Platform.OS === 'android' ? (
              <View style={styles.backButtonWrapper}>
                <TouchableNativeFeedback
                  onPress={handleBackPress}
                  background={TouchableNativeFeedback.Ripple('rgba(255,215,0,0.2)', true)}
                >
                  <View style={styles.backButton}>
                    <Icon name="arrow-left" size={Platform.OS === 'android' ? 30 : getPlatformResponsiveSize(22)} color="#FFD700" />
                  </View>
                </TouchableNativeFeedback>
              </View>
            ) : (
              <TouchableOpacity 
                style={styles.backButton} 
                onPress={handleBackPress}
              >
                <Icon name="arrow-left" size={getPlatformResponsiveSize(22)} color="#FFD700" />
              </TouchableOpacity>
            )}
          </Animated.View>

          <View style={styles.titleContainer}>
            <Animated.View
              style={[
                styles.headerSparkle,
                { left: -15, top: -5, opacity: headerSparkleOpacity }
              ]}
            >
              <Text style={styles.sparkleText}>✨</Text>
            </Animated.View>
            <Animated.View
              style={[
                styles.headerSparkle,
                { right: -15, top: -5, opacity: headerSparkleOpacity }
              ]}
            >
              <Text style={styles.sparkleText}>✨</Text>
            </Animated.View>
            
            <TouchableOpacity 
              style={styles.titleTouchableArea}
              onPress={handleTitleTap}
              activeOpacity={0.7}
            >
              <Text style={styles.title}>
                {showAddFriends ? 'Add Friends' : 
                 showRequests ? 'Friend Requests' : 
                 showChallenges ? 'Challenges' : 
                 'Friends'}
              </Text>
              
              <View style={styles.titleUnderline} />
            </TouchableOpacity>
          </View>

          {firebase.isAuthenticated && (
            <View style={styles.headerButtonsContainer}>
              <Animated.View style={{ transform: [{ scale: backButtonScale }] }}>
                {Platform.OS === 'android' ? (
                  <View style={styles.backButtonWrapper}>
                    <TouchableNativeFeedback
                      onPress={handleNotificationsPress}
                      background={TouchableNativeFeedback.Ripple('rgba(255,215,0,0.2)', true)}
                    >
                      <View style={[styles.headerButton, (showRequests || showChallenges) && styles.addFriendsButtonActive]}>
                        <Icon name="bell" size={Platform.OS === 'android' ? 24 : getPlatformResponsiveSize(16)} color="#FFD700" />
                        {(friendRequests.length + challenges.length) > 0 && (
                          <View style={styles.headerNotificationBadge}>
                            <Text style={styles.headerNotificationText}>
                              {(friendRequests.length + challenges.length) > 9 ? '9+' : (friendRequests.length + challenges.length)}
                            </Text>
                          </View>
                        )}
                      </View>
                    </TouchableNativeFeedback>
                  </View>
                ) : (
                  <TouchableOpacity 
                    style={[styles.headerButton, (showRequests || showChallenges) && styles.addFriendsButtonActive]} 
                    onPress={handleNotificationsPress}
                  >
                    <Icon name="bell" size={getPlatformResponsiveSize(16)} color="#FFD700" />
                    {(friendRequests.length + challenges.length) > 0 && (
                      <View style={styles.headerNotificationBadge}>
                        <Text style={styles.headerNotificationText}>
                          {(friendRequests.length + challenges.length) > 9 ? '9+' : (friendRequests.length + challenges.length)}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                )}
              </Animated.View>

              <Animated.View style={{ transform: [{ scale: backButtonScale }], marginLeft: getPlatformResponsiveSpacing(8) }}>
                {Platform.OS === 'android' ? (
                  <View style={styles.backButtonWrapper}>
                    <TouchableNativeFeedback
                      onPress={handleAddFriendsPress}
                      background={TouchableNativeFeedback.Ripple('rgba(255,215,0,0.2)', true)}
                    >
                      <View style={[styles.headerButton, showAddFriends && styles.addFriendsButtonActive]}>
                        <Icon name={showAddFriends ? "times" : "user-plus"} size={Platform.OS === 'android' ? 24 : getPlatformResponsiveSize(16)} color="#FFD700" />
                      </View>
                    </TouchableNativeFeedback>
                  </View>
                ) : (
                  <TouchableOpacity 
                    style={[styles.headerButton, showAddFriends && styles.addFriendsButtonActive]} 
                    onPress={handleAddFriendsPress}
                  >
                    <Icon name={showAddFriends ? "times" : "user-plus"} size={getPlatformResponsiveSize(16)} color="#FFD700" />
                  </TouchableOpacity>
                )}
              </Animated.View>
            </View>
          )}
          
          {!firebase.isAuthenticated && <View style={styles.headerSpacer} />}
        </View>
        
        <TouchableWithoutFeedback onPress={() => setShowProfileMenu(false)}>
          <View style={styles.mainContent}>
            <View style={styles.contentContainer}>
              {renderProfileSection()}
              <View style={styles.tabContent}>
                {renderContent()}
              </View>
            </View>
          </View>
        </TouchableWithoutFeedback>

        <AuthModal
          visible={isAuthModalVisible}
          onClose={() => setAuthModalVisible(false)}
          mode={authMode}
          onSwitchMode={() => setAuthMode(authMode === 'signin' ? 'signup' : 'signin')}
        />

        <NicknameModal
          visible={isNicknameModalVisible}
          onClose={() => setNicknameModalVisible(false)}
          userProfile={firebase.userProfile}
          onNicknameUpdate={handleNicknameUpdate}
        />
      </LinearGradient>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: Platform.OS === 'ios' ? getPlatformResponsiveSpacing(40) : getPlatformResponsiveSpacing(20),
  },
  gradient: {
    flex: 1,
  },
  
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: getPlatformResponsiveSpacing(15),
    paddingTop: Platform.OS === 'android' ? getPlatformResponsiveSpacing(25) : getPlatformResponsiveSpacing(20),
    paddingBottom: Platform.OS === 'android' ? getPlatformResponsiveSpacing(20) : getPlatformResponsiveSpacing(15),
    backgroundColor: 'rgba(0,0,0,0.9)',
    zIndex: 3,
    borderBottomWidth: getPlatformResponsiveSize(3),
    borderBottomColor: '#FFD700',
    height: Platform.OS === 'android' ? getPlatformResponsiveSpacing(100) : getPlatformResponsiveSpacing(80),
  },
  backButtonWrapper: {
    borderRadius: getPlatformResponsiveSize(20),
    overflow: 'hidden',
  },
  backButton: {
    padding: Platform.OS === 'android' ? getPlatformResponsiveSpacing(14) : getPlatformResponsiveSpacing(8),
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: getPlatformResponsiveSize(20),
    borderWidth: 1,
    borderColor: '#FFD700',
    minWidth: Platform.OS === 'android' ? getPlatformResponsiveSize(55) : getPlatformResponsiveSize(40),
    minHeight: Platform.OS === 'android' ? getPlatformResponsiveSize(55) : getPlatformResponsiveSize(40),
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerButton: {
    padding: Platform.OS === 'android' ? getPlatformResponsiveSpacing(10) : getPlatformResponsiveSpacing(6),
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: getPlatformResponsiveSize(18),
    borderWidth: 1,
    borderColor: '#FFD700',
    minWidth: Platform.OS === 'android' ? getPlatformResponsiveSize(45) : getPlatformResponsiveSize(36),
    minHeight: Platform.OS === 'android' ? getPlatformResponsiveSize(45) : getPlatformResponsiveSize(36),
    justifyContent: 'center',
    alignItems: 'center',
  },
  addFriendsButtonActive: {
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
  },
  titleContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleTouchableArea: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: getPlatformResponsiveSpacing(80),
    paddingVertical: getPlatformResponsiveSpacing(10),
  },
  headerSparkle: {
    position: 'absolute',
  },
  sparkleText: {
    fontSize: getPlatformResponsiveFont(10),
    color: '#FFD700',
  },
  title: {
    fontSize: Platform.OS === 'android' ? 28 : getPlatformResponsiveFont(26),
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
    textShadowColor: 'rgba(255,215,0,0.7)',
    textShadowRadius: 10,
    textShadowOffset: { width: 0, height: 0 }
  },
  titleUnderline: {
    width: getPlatformResponsiveSize(80),
    height: getPlatformResponsiveSize(2),
    backgroundColor: '#FFD700',
    marginTop: Platform.OS === 'android' ? getPlatformResponsiveSpacing(12) : getPlatformResponsiveSpacing(3),
    opacity: 0.8,
  },
  headerNotificationBadge: {
    position: 'absolute',
    top: -getPlatformResponsiveSize(5),
    right: -getPlatformResponsiveSize(5),
    backgroundColor: '#FF3B30',
    borderRadius: getPlatformResponsiveSize(10),
    minWidth: getPlatformResponsiveSize(18),
    height: getPlatformResponsiveSize(18),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: getPlatformResponsiveSize(2),
    borderColor: '#FFFFFF',
  },
  headerNotificationText: {
    color: '#FFFFFF',
    fontSize: getPlatformResponsiveFont(10),
    fontWeight: 'bold',
  },
  headerButtonsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerSpacer: {
    width: getPlatformResponsiveSize(40),
  },
  
  mainContent: {
    flex: 1,
    padding: Platform.OS === 'android' ? getPlatformResponsiveSpacing(20) : getPlatformResponsiveSpacing(15),
    paddingHorizontal: isTablet() ? getPlatformResponsiveSpacing(40) : (Platform.OS === 'android' ? getPlatformResponsiveSpacing(20) : getPlatformResponsiveSpacing(15)),
  },
  contentContainer: {
    backgroundColor: 'rgba(26, 35, 126, 0.85)',
    borderRadius: getPlatformResponsiveSize(15),
    borderWidth: getPlatformResponsiveSize(3),
    borderColor: '#FFD700',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 8,
    flex: 1,
    zIndex: 2,
  },
  
  profileSection: {
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    padding: Platform.OS === 'android' ? getPlatformResponsiveSpacing(16) : getPlatformResponsiveSpacing(12),
    borderBottomWidth: getPlatformResponsiveSize(2),
    borderBottomColor: 'rgba(255, 215, 0, 0.3)',
  },
  
  unauthenticatedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  unauthenticatedInfo: {
    flex: 1,
    marginLeft: getPlatformResponsiveSpacing(15),
  },
  unauthenticatedTitle: {
    fontSize: getPlatformResponsiveFont(18),
    fontWeight: 'bold',
    color: '#FFD700',
    marginBottom: getPlatformResponsiveSpacing(5),
  },
  unauthenticatedSubtitle: {
    fontSize: getPlatformResponsiveFont(12),
    color: '#FFFFFF',
    opacity: 0.8,
    marginBottom: getPlatformResponsiveSpacing(10),
  },
  authButtonsContainer: {
    flexDirection: 'row',
    gap: getPlatformResponsiveSpacing(10),
  },
  authButton: {
    backgroundColor: '#FFD700',
    paddingHorizontal: getPlatformResponsiveSpacing(15),
    paddingVertical: getPlatformResponsiveSpacing(8),
    borderRadius: getPlatformResponsiveSize(6),
    borderWidth: getPlatformResponsiveSize(1),
    borderColor: '#FFFFFF',
  },
  signupButton: {
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    borderColor: '#FFD700',
  },
  authButtonText: {
    color: '#1A237E',
    fontSize: getPlatformResponsiveFont(12),
    fontWeight: '600',
  },
  signupButtonText: {
    color: '#FFD700',
  },

  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: getPlatformResponsiveSpacing(10),
  },
  avatarContainer: {
    width: getPlatformResponsiveSize(50),
    height: getPlatformResponsiveSize(50),
    borderRadius: getPlatformResponsiveSize(25),
    backgroundColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: getPlatformResponsiveSpacing(12),
    borderWidth: getPlatformResponsiveSize(2),
    borderColor: '#FFFFFF',
  },
  avatarText: {
    color: '#1A237E',
    fontSize: getPlatformResponsiveFont(20),
    fontWeight: 'bold',
  },
  profileInfo: {
    flex: 1,
  },
  nicknameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: getPlatformResponsiveSpacing(2),
  },
  displayName: {
    fontSize: getPlatformResponsiveFont(18),
    fontWeight: 'bold',
    color: '#FFD700',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  
  inlineDotsButton: {
    marginLeft: getPlatformResponsiveSpacing(8),
    paddingHorizontal: getPlatformResponsiveSpacing(8),
    paddingVertical: getPlatformResponsiveSpacing(4),
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderRadius: getPlatformResponsiveSize(12),
    borderWidth: getPlatformResponsiveSize(1),
    borderColor: 'rgba(255, 215, 0, 0.3)',
    minWidth: getPlatformResponsiveSize(24),
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineDotsButtonActive: {
    backgroundColor: 'rgba(255, 215, 0, 0.3)',
    borderColor: 'rgba(255, 215, 0, 0.6)',
  },
  inlineDotsText: {
    color: '#FFD700',
    fontSize: getPlatformResponsiveFont(12),
    fontWeight: 'bold',
    lineHeight: getPlatformResponsiveFont(12),
  },
  usernameText: {
    fontSize: getPlatformResponsiveFont(12),
    color: '#FFFFFF',
    opacity: 0.8,
    marginTop: getPlatformResponsiveSpacing(2),
  },
  statsRow: {
    flexDirection: 'row',
    marginTop: getPlatformResponsiveSpacing(8),
    gap: getPlatformResponsiveSpacing(15),
  },
  statItem: {
    alignItems: 'center',
  },
  statIcon: {
    fontSize: getPlatformResponsiveFont(14),
  },
  statValue: {
    fontSize: getPlatformResponsiveFont(14),
    fontWeight: 'bold',
    color: '#FFD700',
  },
  statLabel: {
    fontSize: getPlatformResponsiveFont(9),
    color: '#FFFFFF',
    opacity: 0.7,
  },

  simplifiedXpContainer: {
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderRadius: getPlatformResponsiveSize(8),
    padding: getPlatformResponsiveSpacing(8),
    marginBottom: getPlatformResponsiveSpacing(8),
    borderWidth: getPlatformResponsiveSize(1),
    borderColor: 'rgba(255, 215, 0, 0.3)',
  },
  xpTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: getPlatformResponsiveSpacing(4),
  },
  levelBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  levelEmoji: {
    fontSize: getPlatformResponsiveFont(16),
    marginRight: getPlatformResponsiveSpacing(4),
  },
  levelLabel: {
    fontSize: getPlatformResponsiveFont(14),
    fontWeight: '600',
    color: '#FFD700',
  },
  xpProgressText: {
    fontSize: getPlatformResponsiveFont(11),
    color: '#FFFFFF',
    opacity: 0.8,
  },
  xpProgressBar: {
    height: getPlatformResponsiveSize(4),
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: getPlatformResponsiveSize(2),
    overflow: 'hidden',
  },
  xpProgressFill: {
    height: '100%',
    backgroundColor: '#00FF00',
    position: 'relative',
    overflow: 'hidden',
  },
  xpProgressShimmer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    transform: [{ skewX: '-20deg' }],
  },
  totalXpLabel: {
    fontSize: getPlatformResponsiveFont(9),
    color: '#FFFFFF',
    opacity: 0.6,
    textAlign: 'right',
    marginTop: getPlatformResponsiveSpacing(2),
  },

  profileOptionsMenu: {
    backgroundColor: 'rgba(26, 35, 126, 0.95)',
    borderRadius: getPlatformResponsiveSize(12),
    borderWidth: getPlatformResponsiveSize(2),
    borderColor: '#FFD700',
    padding: getPlatformResponsiveSpacing(15),
    marginTop: getPlatformResponsiveSpacing(10),
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },

  profileMenuOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  profileOptionsMenuPopup: {
    backgroundColor: 'rgba(26, 35, 126, 0.98)',
    borderRadius: getPlatformResponsiveSize(12),
    borderWidth: getPlatformResponsiveSize(3),
    borderColor: '#FFD700',
    padding: getPlatformResponsiveSpacing(20),
    minWidth: getPlatformResponsiveSize(200),
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 20,
  },
  profileMenuTitle: {
    color: '#FFD700',
    fontSize: getPlatformResponsiveFont(14),
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: getPlatformResponsiveSpacing(12),
    paddingBottom: getPlatformResponsiveSpacing(8),
    borderBottomWidth: getPlatformResponsiveSize(1),
    borderBottomColor: 'rgba(255, 215, 0, 0.3)',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  profileMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: getPlatformResponsiveSpacing(12),
    paddingHorizontal: getPlatformResponsiveSpacing(10),
    marginVertical: getPlatformResponsiveSpacing(2),
    borderRadius: getPlatformResponsiveSize(8),
    gap: getPlatformResponsiveSpacing(10),
  },
  profileMenuItemText: {
    color: '#FFFFFF',
    fontSize: getPlatformResponsiveFont(13),
    fontWeight: '500',
    flex: 1,
  },
  profileMenuItemDanger: {
    borderTopWidth: getPlatformResponsiveSize(1),
    borderTopColor: 'rgba(255, 215, 0, 0.2)',
    marginTop: getPlatformResponsiveSpacing(8),
    paddingTop: getPlatformResponsiveSpacing(12),
  },
  profileMenuItemDangerText: {
    color: '#FF6B6B',
  },

  weeklyChallenge: {
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderRadius: getPlatformResponsiveSize(6),
    padding: getPlatformResponsiveSpacing(8),
    borderWidth: getPlatformResponsiveSize(1),
    borderColor: 'rgba(255, 215, 0, 0.3)',
    position: 'relative',
    overflow: 'visible',
  },
  weeklyChallengeCompleted: {
    backgroundColor: 'rgba(0, 255, 0, 0.1)',
    borderColor: 'rgba(0, 255, 0, 0.4)',
  },
  challengeContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  challengeIcon: {
    fontSize: getPlatformResponsiveFont(14),
    marginRight: getPlatformResponsiveSpacing(6),
  },
  challengeDetails: {
    flex: 1,
  },
  challengeTitle: {
    fontSize: getPlatformResponsiveFont(11),
    color: '#FFD700',
    fontWeight: '600',
  },
  challengeProgressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: getPlatformResponsiveSpacing(2),
  },
  challengeProgressText: {
    fontSize: getPlatformResponsiveFont(9),
    color: '#FFFFFF',
    opacity: 0.8,
  },
  challengeReward: {
    fontSize: getPlatformResponsiveFont(10),
    color: '#FFD700',
    fontWeight: 'bold',
  },
  challengeProgressBar: {
    height: getPlatformResponsiveSize(2),
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: getPlatformResponsiveSize(1),
    marginTop: getPlatformResponsiveSpacing(4),
  },
  challengeProgressFill: {
    height: '100%',
    backgroundColor: '#FFD700',
    borderRadius: getPlatformResponsiveSize(1),
  },
  challengeTimeText: {
    fontSize: getPlatformResponsiveFont(8),
    color: '#FFFFFF',
    opacity: 0.6,
    textAlign: 'right',
    marginTop: getPlatformResponsiveSpacing(2),
  },
  claimButton: {
    backgroundColor: '#FFD700',
    paddingHorizontal: getPlatformResponsiveSpacing(6),
    paddingVertical: getPlatformResponsiveSpacing(2),
    borderRadius: getPlatformResponsiveSize(4),
    marginLeft: getPlatformResponsiveSpacing(6),
  },
  claimButtonDisabled: {
    opacity: 0.7,
  },
  claimText: {
    color: '#1A237E',
    fontSize: getPlatformResponsiveFont(9),
    fontWeight: 'bold',
  },
  celebrationContainer: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -getPlatformResponsiveSize(50),
    marginTop: -getPlatformResponsiveSize(25),
    width: getPlatformResponsiveSize(100),
    height: getPlatformResponsiveSize(50),
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  celebrationEmoji: {
    position: 'absolute',
    fontSize: getPlatformResponsiveFont(30),
    top: 0,
    left: '40%',
  },
  celebrationEmoji2: {
    position: 'absolute',
    fontSize: getPlatformResponsiveFont(25),
    top: getPlatformResponsiveSpacing(5),
    right: '35%',
  },
  celebrationEmoji3: {
    position: 'absolute',
    fontSize: getPlatformResponsiveFont(28),
    bottom: getPlatformResponsiveSpacing(5),
    left: '45%',
  },
  
  challengeNotificationBanner: {
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderRadius: getPlatformResponsiveSize(8),
    borderWidth: getPlatformResponsiveSize(1),
    borderColor: 'rgba(255, 215, 0, 0.4)',
    marginTop: getPlatformResponsiveSpacing(8),
  },
  challengeBannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: getPlatformResponsiveSpacing(10),
  },
  challengeBannerText: {
    flex: 1,
    fontSize: getPlatformResponsiveFont(13),
    color: '#FFD700',
    fontWeight: '600',
    marginLeft: getPlatformResponsiveSpacing(8),
  },
  challengeBannerButton: {
    backgroundColor: '#FFD700',
    paddingHorizontal: getPlatformResponsiveSpacing(10),
    paddingVertical: getPlatformResponsiveSpacing(5),
    borderRadius: getPlatformResponsiveSize(6),
    borderWidth: getPlatformResponsiveSize(1),
    borderColor: '#FFFFFF',
  },
  challengeBannerButtonText: {
    color: '#1A237E',
    fontSize: getPlatformResponsiveFont(11),
    fontWeight: 'bold',
  },

  challengeNotification: {
    backgroundColor: 'rgba(255, 215, 0, 0.15)',
    borderRadius: getPlatformResponsiveSize(12),
    borderWidth: getPlatformResponsiveSize(2),
    borderColor: '#FFD700',
    padding: getPlatformResponsiveSpacing(15),
    marginHorizontal: getPlatformResponsiveSpacing(10),
    marginVertical: getPlatformResponsiveSpacing(8),
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  challengeInfo: {
    marginBottom: getPlatformResponsiveSpacing(12),
  },
  challengeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: getPlatformResponsiveSpacing(8),
  },
  challengeNotificationTitle: {
    fontSize: getPlatformResponsiveFont(16),
    fontWeight: 'bold',
    color: '#FFD700',
  },
  challengeTime: {
    fontSize: getPlatformResponsiveFont(12),
    color: '#FF6B35',
    fontWeight: '600',
    backgroundColor: 'rgba(255, 107, 53, 0.2)',
    paddingHorizontal: getPlatformResponsiveSpacing(8),
    paddingVertical: getPlatformResponsiveSpacing(4),
    borderRadius: getPlatformResponsiveSize(10),
  },
  challengeFromUser: {
    fontSize: getPlatformResponsiveFont(14),
    color: '#FFFFFF',
    marginBottom: getPlatformResponsiveSpacing(4),
  },
  challengeFromUsername: {
    fontWeight: 'bold',
    color: '#FFD700',
  },
  challengeGameDetails: {
    fontSize: getPlatformResponsiveFont(12),
    color: '#FFFFFF',
    opacity: 0.8,
  },
  challengeActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: getPlatformResponsiveSpacing(12),
  },
  challengeDeclineButton: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingVertical: getPlatformResponsiveSpacing(12),
    borderRadius: getPlatformResponsiveSize(8),
    alignItems: 'center',
    borderWidth: getPlatformResponsiveSize(1),
    borderColor: 'rgba(255, 255, 255, 0.5)',
  },
  challengeAcceptButton: {
    flex: 1,
    backgroundColor: '#FFD700',
    paddingVertical: getPlatformResponsiveSpacing(12),
    borderRadius: getPlatformResponsiveSize(8),
    alignItems: 'center',
    borderWidth: getPlatformResponsiveSize(2),
    borderColor: '#FFFFFF',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 3,
  },
  challengeDeclineText: {
    color: '#FFFFFF',
    fontSize: getPlatformResponsiveFont(14),
    fontWeight: '600',
  },
  challengeAcceptText: {
    color: '#1A237E',
    fontSize: getPlatformResponsiveFont(14),
    fontWeight: 'bold',
  },
  
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: getPlatformResponsiveSpacing(50),
  },
  loadingText: {
    fontSize: getPlatformResponsiveFont(14),
    color: '#FFD700',
    marginTop: getPlatformResponsiveSpacing(10),
  },
  
  tabContent: {
    flex: 1,
    zIndex: 2,
  },
  contentList: {
    flex: 1,
  },
  
  friendsListContainer: {
    flex: 1,
    position: 'relative',
  },
  friendsListContent: {
    flexGrow: 1,
    paddingBottom: getPlatformResponsiveSpacing(20),
  },
  
  friendItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: Platform.OS === 'android' ? getPlatformResponsiveSpacing(20) : getPlatformResponsiveSpacing(15),
    borderBottomWidth: getPlatformResponsiveSize(1),
    borderBottomColor: 'rgba(255, 215, 0, 0.2)',
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
  },
  friendInfo: {
    flexDirection: 'row',
    flex: 1,
    alignItems: 'flex-start',
  },
  friendAvatarContainer: {
    position: 'relative',
    marginRight: getPlatformResponsiveSpacing(12),
  },
  friendAvatarWrapper: {
    borderRadius: getPlatformResponsiveSize(22.5),
    overflow: 'hidden',
  },
  friendAvatar: {
    width: getPlatformResponsiveSize(45),
    height: getPlatformResponsiveSize(45),
    borderRadius: getPlatformResponsiveSize(22.5),
    backgroundColor: '#34C759',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: getPlatformResponsiveSize(3),
    borderColor: '#FFD700',
  },
  friendAvatarText: {
    color: '#fff',
    fontSize: getPlatformResponsiveFont(18),
    fontWeight: 'bold',
  },
  friendDetails: {
    flex: 1,
  },
  friendTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: getPlatformResponsiveSpacing(2),
  },
  friendName: {
    fontSize: getPlatformResponsiveFont(16),
    fontWeight: '600',
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
    flex: 1,
  },
  friendUsername: {
    fontSize: getPlatformResponsiveFont(12),
    color: '#FFD700',
    marginBottom: getPlatformResponsiveSpacing(8),
    opacity: 0.8,
  },
  connectionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: getPlatformResponsiveSpacing(6),
  },
  connectionLabel: {
    fontSize: getPlatformResponsiveFont(10),
    color: '#FFFFFF',
    opacity: 0.7,
    marginRight: getPlatformResponsiveSpacing(5),
  },
  connectionBarContainer: {
    flex: 1,
    height: getPlatformResponsiveSize(4),
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: getPlatformResponsiveSize(2),
    marginRight: getPlatformResponsiveSpacing(5),
  },
  connectionBar: {
    height: '100%',
    borderRadius: getPlatformResponsiveSize(2),
  },
  connectionPercent: {
    fontSize: getPlatformResponsiveFont(10),
    color: '#FFFFFF',
    opacity: 0.7,
    minWidth: getPlatformResponsiveSize(25),
  },
  gameStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  gameStatsText: {
    fontSize: getPlatformResponsiveFont(10),
    color: '#00FF00',
    flex: 1,
  },
  lastPlayedText: {
    fontSize: getPlatformResponsiveFont(9),
    color: '#FFFFFF',
    opacity: 0.5,
  },
  friendActions: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  challengeButton: {
    backgroundColor: '#FFD700',
    paddingHorizontal: getPlatformResponsiveSpacing(12),
    paddingVertical: getPlatformResponsiveSpacing(8),
    borderRadius: getPlatformResponsiveSize(6),
    borderWidth: getPlatformResponsiveSize(1),
    borderColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: getPlatformResponsiveSpacing(4),
    minWidth: getPlatformResponsiveSize(80),
    justifyContent: 'center',
  },
  challengeButtonDisabled: {
    backgroundColor: 'rgba(255, 215, 0, 0.5)',
    opacity: 0.7,
  },
  challengeButtonText: {
    color: '#1A237E',
    fontSize: getPlatformResponsiveFont(12),
    fontWeight: '600',
  },
  deleteButton: {
    backgroundColor: '#FF3B30',
    paddingHorizontal: getPlatformResponsiveSpacing(12),
    paddingVertical: getPlatformResponsiveSpacing(8),
    borderRadius: getPlatformResponsiveSize(6),
    borderWidth: getPlatformResponsiveSize(1),
    borderColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: getPlatformResponsiveSpacing(4),
  },
  deleteButtonText: {
    color: '#FFFFFF',
    fontSize: getPlatformResponsiveFont(12),
    fontWeight: '600',
  },
  
  requestItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Platform.OS === 'android' ? getPlatformResponsiveSpacing(20) : getPlatformResponsiveSpacing(15),
    borderBottomWidth: getPlatformResponsiveSize(1),
    borderBottomColor: 'rgba(255, 215, 0, 0.2)',
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
  },
  requestInfo: {
    flexDirection: 'row',
    flex: 1,
    alignItems: 'center',
  },
  requestAvatar: {
    width: getPlatformResponsiveSize(45),
    height: getPlatformResponsiveSize(45),
    borderRadius: getPlatformResponsiveSize(22.5),
    backgroundColor: '#FF9500',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: getPlatformResponsiveSpacing(12),
    borderWidth: getPlatformResponsiveSize(2),
    borderColor: '#FFD700',
  },
  requestAvatarText: {
    color: '#fff',
    fontSize: getPlatformResponsiveFont(18),
    fontWeight: 'bold',
  },
  requestDetails: {
    flex: 1,
  },
  requestName: {
    fontSize: getPlatformResponsiveFont(16),
    fontWeight: '600',
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  requestUsername: {
    fontSize: getPlatformResponsiveFont(12),
    color: '#FFD700',
    marginTop: getPlatformResponsiveSpacing(2),
    opacity: 0.8,
  },
  requestTime: {
    fontSize: getPlatformResponsiveFont(12),
    color: '#FFFFFF',
    marginTop: getPlatformResponsiveSpacing(2),
    opacity: 0.6,
  },
  requestActions: {
    flexDirection: 'row',
    gap: getPlatformResponsiveSpacing(8),
  },
  declineButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: getPlatformResponsiveSpacing(12),
    paddingVertical: getPlatformResponsiveSpacing(8),
    borderRadius: getPlatformResponsiveSize(6),
    borderWidth: getPlatformResponsiveSize(1),
    borderColor: '#FFFFFF',
  },
  acceptButton: {
    backgroundColor: '#34C759',
    paddingHorizontal: getPlatformResponsiveSpacing(12),
    paddingVertical: getPlatformResponsiveSpacing(8),
    borderRadius: getPlatformResponsiveSize(6),
    minWidth: getPlatformResponsiveSize(60),
    alignItems: 'center',
    borderWidth: getPlatformResponsiveSize(1),
    borderColor: '#FFFFFF',
  },
  declineButtonText: {
    color: '#FFFFFF',
    fontSize: getPlatformResponsiveFont(12),
    fontWeight: '600',
  },
  acceptButtonText: {
    color: '#fff',
    fontSize: getPlatformResponsiveFont(12),
    fontWeight: '600',
  },
  
  searchContainer: {
    flex: 1,
    zIndex: 2,
    backgroundColor: 'transparent',
  },
  searchInputContainer: {
    flexDirection: 'row',
    padding: Platform.OS === 'android' ? getPlatformResponsiveSpacing(20) : getPlatformResponsiveSpacing(15),
    gap: getPlatformResponsiveSpacing(10),
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    borderBottomWidth: getPlatformResponsiveSize(1),
    borderBottomColor: 'rgba(255, 215, 0, 0.3)',
    zIndex: 3,
  },
  searchInput: {
    flex: 1,
    borderWidth: getPlatformResponsiveSize(2),
    borderColor: '#FFD700',
    borderRadius: getPlatformResponsiveSize(8),
    paddingHorizontal: getPlatformResponsiveSpacing(15),
    paddingVertical: getPlatformResponsiveSpacing(12),
    fontSize: getPlatformResponsiveFont(16),
    color: '#FFFFFF',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    minHeight: getPlatformResponsiveSize(45),
  },
  searchButton: {
    backgroundColor: '#FFD700',
    paddingHorizontal: getPlatformResponsiveSpacing(15),
    paddingVertical: getPlatformResponsiveSpacing(12),
    borderRadius: getPlatformResponsiveSize(8),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: getPlatformResponsiveSize(2),
    borderColor: '#FFFFFF',
    minHeight: getPlatformResponsiveSize(45),
    minWidth: getPlatformResponsiveSize(45),
  },
  searchButtonDisabled: {
    backgroundColor: 'rgba(255, 215, 0, 0.5)',
    opacity: 0.5,
  },
  searchResults: {
    flex: 1,
  },
  searchResultsContent: {
    paddingBottom: getPlatformResponsiveSpacing(20),
  },
  searchItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Platform.OS === 'android' ? getPlatformResponsiveSpacing(20) : getPlatformResponsiveSpacing(15),
    borderBottomWidth: getPlatformResponsiveSize(1),
    borderBottomColor: 'rgba(255, 215, 0, 0.2)',
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    marginHorizontal: getPlatformResponsiveSpacing(10),
    marginVertical: getPlatformResponsiveSpacing(2),
    borderRadius: getPlatformResponsiveSize(8),
  },
  searchInfo: {
    flexDirection: 'row',
    flex: 1,
    alignItems: 'center',
  },
  searchAvatar: {
    width: getPlatformResponsiveSize(45),
    height: getPlatformResponsiveSize(45),
    borderRadius: getPlatformResponsiveSize(22.5),
    backgroundColor: '#8E44AD',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: getPlatformResponsiveSpacing(12),
    borderWidth: getPlatformResponsiveSize(2),
    borderColor: '#FFD700',
  },
  searchAvatarText: {
    color: '#fff',
    fontSize: getPlatformResponsiveFont(18),
    fontWeight: 'bold',
  },
  searchDetails: {
    flex: 1,
  },
  searchName: {
    fontSize: getPlatformResponsiveFont(16),
    fontWeight: '600',
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  searchUsername: {
    fontSize: getPlatformResponsiveFont(12),
    color: '#FFD700',
    marginTop: getPlatformResponsiveSpacing(2),
    opacity: 0.8,
  },
  searchLevel: {
    fontSize: getPlatformResponsiveFont(11),
    color: '#00FF00',
    marginTop: getPlatformResponsiveSpacing(2),
    fontWeight: 'bold',
  },
  addButton: {
    backgroundColor: '#FFD700',
    paddingHorizontal: getPlatformResponsiveSpacing(15),
    paddingVertical: getPlatformResponsiveSpacing(10),
    borderRadius: getPlatformResponsiveSize(8),
    minWidth: getPlatformResponsiveSize(60),
    minHeight: getPlatformResponsiveSize(40),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: getPlatformResponsiveSize(1),
    borderColor: '#FFFFFF',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  addButtonText: {
    color: '#1A237E',
    fontSize: getPlatformResponsiveFont(14),
    fontWeight: '600',
  },
  
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: getPlatformResponsiveSpacing(50),
    paddingHorizontal: getPlatformResponsiveSpacing(20),
  },
  emptyStateText: {
    fontSize: getPlatformResponsiveFont(18),
    fontWeight: '600',
    color: '#FFD700',
    marginBottom: getPlatformResponsiveSpacing(8),
    marginTop: getPlatformResponsiveSpacing(15),
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  emptyStateSubtext: {
    fontSize: getPlatformResponsiveFont(14),
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: getPlatformResponsiveFont(20),
    opacity: 0.8,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: getPlatformResponsiveSpacing(20),
  },
  compactModalContent: {
    backgroundColor: 'rgba(26, 35, 126, 0.95)',
    borderRadius: getPlatformResponsiveSize(15),
    borderWidth: getPlatformResponsiveSize(2),
    borderColor: '#FFD700',
    padding: getPlatformResponsiveSpacing(20),
    maxWidth: isTablet() ? 400 : '90%',
    width: '100%',
    maxHeight: '80%',
  },
  modalHeaderCompact: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: getPlatformResponsiveSpacing(12),
    borderBottomWidth: getPlatformResponsiveSize(1),
    borderBottomColor: 'rgba(255, 215, 0, 0.3)',
    marginBottom: getPlatformResponsiveSpacing(16),
  },
  modalTitle: {
    fontSize: getPlatformResponsiveFont(16),
    fontWeight: '700',
    color: '#FFD700',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  closeButton: {
    padding: getPlatformResponsiveSpacing(6),
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: getPlatformResponsiveSize(15),
    width: getPlatformResponsiveSize(30),
    height: getPlatformResponsiveSize(30),
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonText: {
    fontSize: getPlatformResponsiveFont(16),
    color: '#FFD700',
    fontWeight: 'bold',
  },
  nicknameFormContainer: {
    gap: getPlatformResponsiveSpacing(15),
  },
  compactInput: {
    borderWidth: getPlatformResponsiveSize(2),
    borderColor: '#FFD700',
    borderRadius: getPlatformResponsiveSize(8),
    padding: getPlatformResponsiveSpacing(12),
    fontSize: getPlatformResponsiveFont(16),
    color: '#FFFFFF',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  inputError: {
    borderColor: '#FF3B30',
  },
  characterCount: {
    fontSize: getPlatformResponsiveFont(12),
    color: '#FFFFFF',
    opacity: 0.7,
    textAlign: 'right',
  },
  validationError: {
    fontSize: getPlatformResponsiveFont(12),
    color: '#FF3B30',
  },
  errorText: {
    fontSize: getPlatformResponsiveFont(12),
    color: '#FF3B30',
  },
  cooldownText: {
    fontSize: getPlatformResponsiveFont(12),
    color: '#FFA500',
  },
  compactSaveButton: {
    backgroundColor: '#FFD700',
    paddingVertical: getPlatformResponsiveSpacing(12),
    borderRadius: getPlatformResponsiveSize(8),
    alignItems: 'center',
    borderWidth: getPlatformResponsiveSize(1),
    borderColor: '#FFFFFF',
  },
  saveButtonDisabled: {
    backgroundColor: 'rgba(255, 215, 0, 0.5)',
    opacity: 0.5,
  },
  saveButtonText: {
    color: '#1A237E',
    fontSize: getPlatformResponsiveFont(16),
    fontWeight: 'bold',
  },

  authModalContent: {
    backgroundColor: 'rgba(26, 35, 126, 0.98)',
    borderRadius: getPlatformResponsiveSize(16),
    borderWidth: getPlatformResponsiveSize(3),
    borderColor: '#FFD700',
    margin: getPlatformResponsiveSpacing(20),
    width: '90%',
    maxWidth: isTablet() ? 380 : 340,
    maxHeight: '75%',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  authFormContainer: {
    padding: getPlatformResponsiveSpacing(16),
    paddingTop: getPlatformResponsiveSpacing(8),
  },
  authHeaderSection: {
    alignItems: 'center',
    marginBottom: getPlatformResponsiveSpacing(16),
    paddingHorizontal: getPlatformResponsiveSpacing(4),
  },
  authIcon: {
    fontSize: getPlatformResponsiveFont(28),
    marginBottom: getPlatformResponsiveSpacing(6),
  },
  authTitle: {
    fontSize: getPlatformResponsiveFont(18),
    fontWeight: '700',
    color: '#FFD700',
    marginBottom: getPlatformResponsiveSpacing(6),
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  authDescription: {
    fontSize: getPlatformResponsiveFont(13),
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: getPlatformResponsiveFont(18),
    paddingHorizontal: getPlatformResponsiveSpacing(4),
    opacity: 0.9,
  },
  inputGroup: {
    marginBottom: getPlatformResponsiveSpacing(12),
  },
  inputLabel: {
    fontSize: getPlatformResponsiveFont(13),
    fontWeight: '600',
    color: '#FFD700',
    marginBottom: getPlatformResponsiveSpacing(4),
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  authInput: {
    borderWidth: getPlatformResponsiveSize(2),
    borderColor: '#FFD700',
    borderRadius: getPlatformResponsiveSize(8),
    padding: getPlatformResponsiveSpacing(10),
    fontSize: getPlatformResponsiveFont(15),
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    color: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
    minHeight: getPlatformResponsiveSize(42),
  },
  authPrimaryButton: {
    backgroundColor: '#FFD700',
    paddingVertical: getPlatformResponsiveSpacing(12),
    paddingHorizontal: getPlatformResponsiveSpacing(16),
    borderRadius: getPlatformResponsiveSize(8),
    alignItems: 'center',
    marginTop: getPlatformResponsiveSpacing(6),
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 5,
    borderWidth: getPlatformResponsiveSize(2),
    borderColor: '#FFFFFF',
  },
  authButtonDisabled: {
    backgroundColor: 'rgba(255, 215, 0, 0.5)',
    shadowOpacity: 0,
    elevation: 0,
    opacity: 0.7,
  },
  authPrimaryButtonText: {
    color: '#1A237E',
    fontSize: getPlatformResponsiveFont(15),
    fontWeight: '700',
  },
  authSecondaryButton: {
    alignItems: 'center',
    marginTop: getPlatformResponsiveSpacing(12),
    paddingVertical: getPlatformResponsiveSpacing(6),
  },
  authSecondaryButtonText: {
    color: '#FFD700',
    fontSize: getPlatformResponsiveFont(13),
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  forgotPasswordButton: {
    alignSelf: 'flex-end',
    marginBottom: getPlatformResponsiveSpacing(12),
    marginTop: getPlatformResponsiveSpacing(-4),
  },
  forgotPasswordText: {
    color: '#FFD700',
    fontSize: getPlatformResponsiveFont(12),
    fontWeight: '500',
    textDecorationLine: 'underline',
  },
  signupHelp: {
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderRadius: getPlatformResponsiveSize(6),
    padding: getPlatformResponsiveSpacing(8),
    marginBottom: getPlatformResponsiveSpacing(12),
    borderLeftWidth: getPlatformResponsiveSize(3),
    borderLeftColor: '#FFD700',
  },
  signupHelpTitle: {
    fontSize: getPlatformResponsiveFont(11),
    fontWeight: '700',
    color: '#FFD700',
    marginBottom: getPlatformResponsiveSpacing(4),
  },
  signupHelpText: {
    fontSize: getPlatformResponsiveFont(10),
    color: '#FFFFFF',
    marginBottom: getPlatformResponsiveSpacing(2),
    lineHeight: getPlatformResponsiveFont(12),
    opacity: 0.9,
  },
  loadingIndicator: {
    alignItems: 'center',
    marginTop: getPlatformResponsiveSpacing(12),
  },

  featuresContainer: {
    flex: 1,
    padding: getPlatformResponsiveSpacing(20),
  },
  featureShowcase: {
    paddingBottom: getPlatformResponsiveSpacing(30),
  },
  featuresTitle: {
    fontSize: getPlatformResponsiveFont(22),
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
    marginBottom: getPlatformResponsiveSpacing(25),
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  featureCategory: {
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: getPlatformResponsiveSize(12),
    padding: getPlatformResponsiveSpacing(15),
    marginBottom: getPlatformResponsiveSpacing(15),
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.3)',
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: getPlatformResponsiveSpacing(12),
  },
  categoryTitle: {
    fontSize: getPlatformResponsiveFont(16),
    fontWeight: 'bold',
    color: '#FFD700',
    marginLeft: getPlatformResponsiveSpacing(10),
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: getPlatformResponsiveSpacing(8),
    paddingLeft: getPlatformResponsiveSpacing(5),
  },
  featureBullet: {
    fontSize: getPlatformResponsiveFont(16),
    marginRight: getPlatformResponsiveSpacing(10),
    width: getPlatformResponsiveSize(20),
  },
  featureText: {
    fontSize: getPlatformResponsiveFont(14),
    color: '#FFFFFF',
    opacity: 0.9,
    flex: 1,
    lineHeight: getPlatformResponsiveFont(18),
  },
  ctaSection: {
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderRadius: getPlatformResponsiveSize(15),
    padding: getPlatformResponsiveSpacing(20),
    borderWidth: 2,
    borderColor: '#FFD700',
    alignItems: 'center',
    marginTop: getPlatformResponsiveSpacing(10),
  },
  ctaTitle: {
    fontSize: getPlatformResponsiveFont(18),
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
    marginBottom: getPlatformResponsiveSpacing(8),
  },
  ctaSubtitle: {
    fontSize: getPlatformResponsiveFont(14),
    color: '#FFFFFF',
    textAlign: 'center',
    opacity: 0.9,
    marginBottom: getPlatformResponsiveSpacing(15),
    lineHeight: getPlatformResponsiveFont(18),
  },
  ctaStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
  },
  ctaStat: {
    alignItems: 'center',
  },
  ctaStatNumber: {
    fontSize: getPlatformResponsiveFont(16),
    fontWeight: 'bold',
    color: '#00FF00',
  },
  ctaStatLabel: {
    fontSize: getPlatformResponsiveFont(10),
    color: '#FFFFFF',
    opacity: 0.8,
    marginTop: getPlatformResponsiveSpacing(2),
  },
});

export default FriendsScreen;
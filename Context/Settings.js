import React, { createContext, useState, useContext, useEffect, useRef } from 'react';
import {
  Platform,
  View,
  Text,
  Alert,
  TouchableOpacity,
  Switch,
  StyleSheet,
  Pressable,
  ScrollView,
  Dimensions,
  TextInput,
  Modal,
  Linking,
  KeyboardAvoidingView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import revenueCatManager from './RevenueCatManager';
import { useFirebase } from './multiplayer/FirebaseContext';
import { notificationManager } from '../config/NotificationManager';
import { useTheme } from './Holiday/ThemeContext';
import XPLevelingService from '../config/XPLevelingService';

const { height: screenHeight, width: screenWidth } = Dimensions.get('window');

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

const STORAGE_KEYS = {
  AUDIO_VOLUME: '@triviaDare_audioVolume',
  IS_MUTED: '@triviaDare_isMuted',
  SCREEN_MUTE_STATES: '@triviaDare_screenMuteStates',
  SHOW_INFLATED_NUMBERS: '@triviaDare_showInflatedNumbers',
};

const DEFAULT_AUDIO_SETTINGS = {
  volume: 0.6,
  isMuted: false,
  screenMuteStates: {},
};

const getPackToJson = () => ({
  Entertainment: require('../Packs/TriviaDare/GenericPacks/Entertainmenteasy.json'),
  Science: require('../Packs/TriviaDare/GenericPacks/Scienceeasy.json'),
  History: require('../Packs/TriviaDare/GenericPacks/Historyeasy.json'),
  Sports: require('../Packs/TriviaDare/GenericPacks/Sportseasy.json'),
  Art: require('../Packs/TriviaDare/GenericPacks/Arteasy.json'),
  Geography: require('../Packs/TriviaDare/GenericPacks/Geographyeasy.json'),
  Movies: require('../Packs/TriviaDare/GenericPacks/Movieeasy.json'),
  Music: require('../Packs/TriviaDare/GenericPacks/Musiceasy.json'),
  Technology: require('../Packs/TriviaDare/GenericPacks/Technologyeasy.json'),
  'Harry Potter': require('../Packs/TriviaDare/PremiumPacks/harrypottereasy.json'),
  Friends: require('../Packs/TriviaDare/PremiumPacks/friendseasy.json'),
  'Star Wars': require('../Packs/TriviaDare/PremiumPacks/starwarseasy.json'),
  'Disney Animated Movies': require('../Packs/TriviaDare/PremiumPacks/disneyanimatedmovieseasy.json'),
  'The Lord of the Rings': require('../Packs/TriviaDare/PremiumPacks/thelordoftheringseasy.json'),
  Pixar: require('../Packs/TriviaDare/PremiumPacks/pixareasy.json'),
  'Video Games': require('../Packs/TriviaDare/PremiumPacks/videogameseasy.json'),
  'How I Met Your Mother': require('../Packs/TriviaDare/PremiumPacks/howimetyourmothereasy.json'),
  'The Office': require('../Packs/TriviaDare/PremiumPacks/theofficeeasy.json'),
  'Theme Park': require('../Packs/TriviaDare/PremiumPacks/themeparkeasy.json'),
  'Marvel Cinematic Universe': require('../Packs/TriviaDare/PremiumPacks/marvelcinamaticuniverseeasy.json'),
  Anime: require('../Packs/TriviaDare/PremiumPacks/anime.json'),
  'Are You Smarter Than A 6th Grader': require('../Packs/TriviaDare/PremiumPacks/areyousmarterthana6thgrader.json'),
});

const getDaresOnlyPackToJson = () => ({
  spicy: require('../Packs/DaresOnly/spicy.json'),
  adventureseekers: require('../Packs/DaresOnly/adventure_seekers.json'),
  bar: require('../Packs/DaresOnly/bar.json'),
  couples: require('../Packs/DaresOnly/couples.json'),
  familyfriendly: require('../Packs/DaresOnly/family_friendly.json'),
  icebreakers: require('../Packs/DaresOnly/icebreakers.json'),
  musicmania: require('../Packs/DaresOnly/music_mania.json'),
  officefun: require('../Packs/DaresOnly/office_fun.json'),
  outinpublic: require('../Packs/DaresOnly/out_in_public.json'),
  housepartylegend: require('../Packs/DaresOnly/house_party.json'),
});

const SettingsContext = createContext();

const AudioHelper = {
  loadSettings: async () => {
    try {
      const [volume, isMuted, screenMuteStates, showInflatedNumbers] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.AUDIO_VOLUME),
        AsyncStorage.getItem(STORAGE_KEYS.IS_MUTED),
        AsyncStorage.getItem(STORAGE_KEYS.SCREEN_MUTE_STATES),
        AsyncStorage.getItem(STORAGE_KEYS.SHOW_INFLATED_NUMBERS),
      ]);

      return {
        volume: volume !== null ? parseFloat(volume) : DEFAULT_AUDIO_SETTINGS.volume,
        isMuted: isMuted !== null ? JSON.parse(isMuted) : DEFAULT_AUDIO_SETTINGS.isMuted,
        screenMuteStates: screenMuteStates ? JSON.parse(screenMuteStates) : DEFAULT_AUDIO_SETTINGS.screenMuteStates,
        showInflatedNumbers: showInflatedNumbers !== null ? JSON.parse(showInflatedNumbers) : true,
      };
    } catch {
      return {
        ...DEFAULT_AUDIO_SETTINGS,
        showInflatedNumbers: true,
      };
    }
  },

  saveSettings: async (settings) => {
    try {
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.AUDIO_VOLUME, settings.volume.toString()),
        AsyncStorage.setItem(STORAGE_KEYS.IS_MUTED, JSON.stringify(settings.isMuted)),
        AsyncStorage.setItem(STORAGE_KEYS.SCREEN_MUTE_STATES, JSON.stringify(settings.screenMuteStates)),
        AsyncStorage.setItem(STORAGE_KEYS.SHOW_INFLATED_NUMBERS, JSON.stringify(settings.showInflatedNumbers)),
      ]);
    } catch {
      // Ignore storage write errors
    }
  },

  getEffectiveVolume: (globalVolume, isGlobalMuted, isScreenMuted) => {
    if (isGlobalMuted || isScreenMuted) return 0;
    return globalVolume;
  },
};

const SettingsProvider = ({ children }) => {
  const [audioVolume, setAudioVolume] = useState(DEFAULT_AUDIO_SETTINGS.volume);
  const [isGloballyMuted, setIsGloballyMuted] = useState(DEFAULT_AUDIO_SETTINGS.isMuted);
  const [screenMuteStates, setScreenMuteStates] = useState(DEFAULT_AUDIO_SETTINGS.screenMuteStates);

  const [triviaQuestions, setTriviaQuestions] = useState(0);
  const [triviaDareDares, setTriviaDareDares] = useState(0);
  const [daresOnlyDares, setDaresOnlyDares] = useState(0);
  const [showInflatedNumbers, setShowInflatedNumbers] = useState(true);
  const [resourcesLoaded, setResourcesLoaded] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    const initializeSettings = async () => {
      const savedSettings = await AudioHelper.loadSettings();
      setAudioVolume(savedSettings.volume);
      setIsGloballyMuted(savedSettings.isMuted);
      setScreenMuteStates(savedSettings.screenMuteStates);
      setShowInflatedNumbers(savedSettings.showInflatedNumbers);
      setSettingsLoaded(true);
    };
    initializeSettings();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'android') {
      requestAnimationFrame(() => calculateAllTotals());
    } else {
      calculateAllTotals();
    }
    return () => setResourcesLoaded(false);
  }, []);

  useEffect(() => {
    if (settingsLoaded) {
      AudioHelper.saveSettings({
        volume: audioVolume,
        isMuted: isGloballyMuted,
        screenMuteStates,
        showInflatedNumbers,
      });
    }
  }, [audioVolume, isGloballyMuted, screenMuteStates, showInflatedNumbers, settingsLoaded]);

  const calculateAllTotals = () => {
    try {
      const packToJson = getPackToJson();
      const daresOnlyPackToJson = getDaresOnlyPackToJson();

      const totalQuestions = Object.values(packToJson).reduce(
        (sum, pack) => sum + (pack?.Sheet1?.length || 0),
        0
      );
      setTriviaQuestions(totalQuestions);

      try {
        const triviaDareDaresData = require('../dares/dare.json');
        setTriviaDareDares(Array.isArray(triviaDareDaresData) ? triviaDareDaresData.length : 0);
      } catch {
        setTriviaDareDares(0);
      }

      const daresOnlyTotal = Object.values(daresOnlyPackToJson).reduce(
        (sum, pack) => sum + (Array.isArray(pack) ? pack.length : 0),
        0
      );
      setDaresOnlyDares(daresOnlyTotal);
      setResourcesLoaded(true);
    } catch {
      setTriviaQuestions(0);
      setTriviaDareDares(0);
      setDaresOnlyDares(0);
      setResourcesLoaded(true);
    }
  };

  const setVolume = (volume) => {
    const clampedVolume = Math.max(0, Math.min(1, volume));
    setAudioVolume(clampedVolume);
  };

  const toggleGlobalMute = (value) => {
    setIsGloballyMuted(value);
    if (!value) {
      setScreenMuteStates({});
    }
  };

  const toggleScreenMute = (screenId, value) => {
    setScreenMuteStates((prev) => ({
      ...prev,
      [screenId]: value,
    }));
  };

  const toggleInflatedNumbers = () => {
    setShowInflatedNumbers((prev) => !prev);
  };

  const isAudioEnabled = (screenId) => {
    if (isGloballyMuted) return false;
    if (Object.prototype.hasOwnProperty.call(screenMuteStates, screenId)) {
      return !screenMuteStates[screenId];
    }
    return true;
  };

  const getEffectiveVolume = (screenId) => {
    const isScreenMuted = screenMuteStates[screenId] || false;
    return AudioHelper.getEffectiveVolume(audioVolume, isGloballyMuted, isScreenMuted);
  };

  const getDisplayTriviaQuestions = () => (showInflatedNumbers ? triviaQuestions * 5 : triviaQuestions);
  const getDisplayTriviaDareDares = () => (showInflatedNumbers ? triviaDareDares * 5 : triviaDareDares);
  const getDisplayDaresOnlyDares = () => (showInflatedNumbers ? daresOnlyDares * 5 : daresOnlyDares);

  const value = {
    audioVolume,
    setVolume,
    isGloballyMuted,
    toggleGlobalMute,
    toggleScreenMute,
    isAudioEnabled,
    getEffectiveVolume,
    screenMuteStates,
    triviaQuestions,
    triviaDareDares,
    daresOnlyDares,
    showInflatedNumbers,
    toggleInflatedNumbers,
    getDisplayTriviaQuestions,
    getDisplayTriviaDareDares,
    getDisplayDaresOnlyDares,
    resourcesLoaded,
    settingsLoaded,
  };

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
};

const useSettings = () => {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
};

const StreamlinedProfile = ({ userProfile, onEditNickname, onSignOut }) => {
  if (!userProfile) return null;

  const nickname = userProfile.profile?.nickname || userProfile.username || 'Player';
  const totalXP = userProfile.profile?.totalXP || 0;
  const levelData = XPLevelingService.calculateLevel(totalXP);
  const levelBadge = XPLevelingService.getLevelBadge(levelData.currentLevel);
  const pct =
    levelData.xpForCurrentLevel > 0
      ? Math.min(100, Math.round((levelData.xpInCurrentLevel / levelData.xpForCurrentLevel) * 100))
      : 0;

  return (
    <View style={styles.profileCard}>
      <View style={styles.profileTopRow}>
        <View style={styles.avatarRing}>
          <Text style={styles.avatarInitial}>
            {(userProfile.username || nickname).charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={styles.profileIdentity}>
          <Text style={styles.nicknameValue} numberOfLines={1}>
            {nickname}
          </Text>
          <Text style={styles.usernameSub}>@{userProfile.username || 'player'}</Text>
        </View>
        <TouchableOpacity onPress={onEditNickname} style={styles.smallCyanBtn} activeOpacity={0.8}>
          <Ionicons name="create-outline" size={14} color={ARCADE.cyan} />
          <Text style={styles.smallCyanBtnText}>Edit</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onSignOut} style={styles.smallMagentaBtn} activeOpacity={0.8}>
          <Ionicons name="log-out-outline" size={14} color={ARCADE.magenta} />
        </TouchableOpacity>
      </View>

      <View style={styles.xpRow}>
        <Text style={styles.levelBadgeText}>
          {levelBadge} Level {levelData.currentLevel}
        </Text>
        <Text style={styles.xpFractionText}>
          {levelData.xpInCurrentLevel}/{levelData.xpForCurrentLevel} XP
        </Text>
      </View>
      <View style={styles.xpTrack}>
        <View style={[styles.xpFill, { width: `${pct}%` }]} />
      </View>
    </View>
  );
};

const NicknameModal = ({ visible, onClose, userProfile, onNicknameUpdate }) => {
  const firebase = useFirebase();
  const [newNickname, setNewNickname] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible && userProfile?.profile?.nickname) {
      setNewNickname(userProfile.profile.nickname);
      setError('');
    }
  }, [visible, userProfile]);

  const nicknameInfo = firebase?.getNicknameChangeInfo?.();
  const validation = firebase?.validateNickname?.(newNickname) || { isValid: false, error: '' };
  const canSave = Boolean(validation.isValid && nicknameInfo?.canChange !== false && !loading);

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
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalOverlay}
      >
        <View style={styles.subModalCard}>
          <View style={styles.subModalHeader}>
            <Text style={styles.subModalTitle}>EDIT NICKNAME</Text>
            <TouchableOpacity onPress={onClose} style={styles.subModalClose}>
              <Ionicons name="close" size={18} color={ARCADE.gold} />
            </TouchableOpacity>
          </View>

          <TextInput
            style={[
              styles.arcadeInput,
              !validation.isValid && newNickname.length > 0 && styles.inputError,
            ]}
            placeholder="Enter nickname"
            placeholderTextColor={ARCADE.textMuted}
            value={newNickname}
            onChangeText={setNewNickname}
            maxLength={15}
            autoCorrect={false}
            autoCapitalize="words"
          />

          <Text style={styles.characterCount}>{newNickname.length}/15 characters</Text>

          {!validation.isValid && newNickname.length > 0 && (
            <Text style={styles.validationError}>{validation.error}</Text>
          )}
          {!!error && <Text style={styles.validationError}>{error}</Text>}
          {nicknameInfo && !nicknameInfo.canChange && (
            <Text style={styles.cooldownText}>
              Can change again in {nicknameInfo.daysUntilNext} day(s)
            </Text>
          )}

          <TouchableOpacity
            style={[styles.primaryGoldBtn, !canSave && styles.btnDisabled]}
            onPress={handleSave}
            disabled={!canSave}
          >
            <Text style={styles.primaryGoldBtnText}>{loading ? 'SAVING...' : 'SAVE NICKNAME'}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const DeleteAccountModal = ({ visible, onClose }) => {
  const firebase = useFirebase();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  const clearForm = () => {
    setPassword('');
    setShowPassword(false);
    setConfirmText('');
  };

  const isEmailProvider = firebase.user?.providerData?.[0]?.providerId === 'password';
  const confirmationText = 'DELETE MY ACCOUNT';
  const isConfirmationValid = confirmText.trim().toUpperCase() === confirmationText;

  const handleDeleteAccount = async () => {
    setLoading(true);
    const result = isEmailProvider
      ? await firebase.deleteUserAccount(password)
      : await firebase.deleteUserAccount();
    setLoading(false);

    if (result?.success) {
      clearForm();
      onClose?.();
      Alert.alert(
        'Account Deleted',
        'Your account and saved progress have been permanently removed.',
        [{ text: 'OK' }]
      );
    } else {
      Alert.alert('Error', result?.error || 'Could not delete account.');
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={() => {
        clearForm();
        onClose?.();
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalOverlay}
      >
        <View style={[styles.subModalCard, { borderColor: ARCADE.magenta }]}>
          <View style={styles.subModalHeader}>
            <Text style={[styles.subModalTitle, { color: ARCADE.magenta }]}>DELETE ACCOUNT</Text>
            <TouchableOpacity
              onPress={() => {
                clearForm();
                onClose?.();
              }}
              style={styles.subModalClose}
            >
              <Ionicons name="close" size={18} color={ARCADE.gold} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.dangerBox}>
              <Text style={styles.dangerTitle}>This action cannot be undone</Text>
              <Text style={styles.dangerItem}>• Profile, nickname, XP, and level</Text>
              <Text style={styles.dangerItem}>• Hall of Fame achievements</Text>
              <Text style={styles.dangerItem}>• Friends list and battle history</Text>
              <Text style={styles.dangerNote}>
                Active subscriptions must be canceled separately in your App Store / Google Play settings.
              </Text>
            </View>

            {isEmailProvider && (
              <View style={styles.passwordWrap}>
                <TextInput
                  style={[styles.arcadeInput, { paddingRight: 42 }]}
                  placeholder="Current password"
                  placeholderTextColor={ARCADE.textMuted}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={styles.eyeBtn}
                  onPress={() => setShowPassword((prev) => !prev)}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={18}
                    color={ARCADE.cyan}
                  />
                </TouchableOpacity>
              </View>
            )}

            <Text style={styles.confirmPrompt}>Type "{confirmationText}" to confirm:</Text>
            <TextInput
              style={[
                styles.arcadeInput,
                !isConfirmationValid && confirmText.length > 0 && styles.inputError,
              ]}
              placeholder={confirmationText}
              placeholderTextColor={ARCADE.textMuted}
              value={confirmText}
              onChangeText={setConfirmText}
              autoCapitalize="characters"
              autoCorrect={false}
            />

            <TouchableOpacity
              style={[
                styles.dangerConfirmBtn,
                (!isConfirmationValid || (isEmailProvider && !password) || loading) && styles.btnDisabled,
              ]}
              onPress={handleDeleteAccount}
              disabled={!isConfirmationValid || (isEmailProvider && !password) || loading}
            >
              <Text style={styles.dangerConfirmBtnText}>
                {loading ? 'DELETING...' : 'DELETE MY ACCOUNT FOREVER'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const NotificationSettingsSection = ({ notificationSettings, onSettingChange, systemPermissions }) => {
  const allEnabled = Boolean(
    notificationSettings.friendRequests &&
      notificationSettings.challenges &&
      notificationSettings.challengeReminders
  );

  const toggleAll = () => {
    const next = !allEnabled;
    onSettingChange('friendRequests', next);
    onSettingChange('challenges', next);
    onSettingChange('challengeReminders', next);
  };

  const items = [
    { key: 'friendRequests', label: 'Friend Requests', icon: 'people', color: ARCADE.mint },
    { key: 'challenges', label: 'Challenges', icon: 'flash', color: ARCADE.cyan },
    { key: 'challengeReminders', label: 'Reminders', icon: 'alarm', color: ARCADE.gold },
  ];

  return (
    <View style={styles.notifDrawer}>
      {!systemPermissions.alert && (
        <TouchableOpacity
          style={styles.systemAlertBanner}
          onPress={() => Linking.openSettings?.()}
          activeOpacity={0.8}
        >
          <Ionicons name="warning-outline" size={16} color={ARCADE.amber} />
          <Text style={styles.systemAlertText}>
            System notifications are off. Tap here to open device Settings.
          </Text>
        </TouchableOpacity>
      )}

      <View style={styles.notifTopRow}>
        <Text style={styles.notifStatusText}>
          {systemPermissions.alert ? 'Push Alerts Ready' : 'In-App Preferences'}
        </Text>
        <TouchableOpacity style={styles.muteAllPill} onPress={toggleAll}>
          <Text style={styles.muteAllPillText}>{allEnabled ? 'Mute All' : 'Enable All'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.notifGrid}>
        {items.map((item) => {
          const enabled = Boolean(notificationSettings[item.key]);
          return (
            <TouchableOpacity
              key={item.key}
              style={[
                styles.notifTile,
                enabled && { borderColor: item.color, backgroundColor: ARCADE.bgElevated },
              ]}
              onPress={() => onSettingChange(item.key, !enabled)}
              activeOpacity={0.8}
            >
              <Ionicons
                name={item.icon}
                size={20}
                color={enabled ? item.color : ARCADE.textMuted}
              />
              <Text style={[styles.notifTileLabel, enabled && { color: ARCADE.textPrimary }]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const SettingsContent = ({ navigation, onOpenSignIn }) => {
  const {
    audioVolume,
    setVolume,
    isGloballyMuted,
    toggleGlobalMute,
    getDisplayTriviaQuestions,
    getDisplayTriviaDareDares,
    getDisplayDaresOnlyDares,
    showInflatedNumbers,
    toggleInflatedNumbers,
    resourcesLoaded,
    settingsLoaded,
  } = useSettings();

  const { hasSeasonalTheme, useOriginalTheme, setUseOriginalTheme, currentTheme } = useTheme();
  const firebase = useFirebase();

  const [isTriviaDareMode, setIsTriviaDareMode] = useState(true);
  const [nicknameModalVisible, setNicknameModalVisible] = useState(false);
  const [deleteAccountModalVisible, setDeleteAccountModalVisible] = useState(false);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [notificationSettings, setNotificationSettings] = useState({});
  const [systemPermissions, setSystemPermissions] = useState({ alert: false });
  const [showNotificationDetails, setShowNotificationDetails] = useState(false);

  const sliderWidthRef = useRef(220);
  const secretTimerRef = useRef(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [settings, permissions] = await Promise.all([
          notificationManager.getNotificationSettings(),
          notificationManager.getSystemNotificationSettings(),
        ]);
        if (!active) return;
        setNotificationSettings(settings || {});
        setSystemPermissions(permissions || { alert: false });
      } catch {
        // Non-fatal
      }
    })();

    return () => {
      active = false;
      if (secretTimerRef.current) {
        clearTimeout(secretTimerRef.current);
      }
    };
  }, []);

  const handleNotificationSettingChange = async (key, value) => {
    const newSettings = { ...notificationSettings, [key]: value };
    setNotificationSettings(newSettings);
    await notificationManager.updateNotificationSettings(newSettings);
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          const result = await firebase.signOutUser();
          if (!result?.success) {
            Alert.alert('Error', 'Failed to sign out.');
          }
        },
      },
    ]);
  };

  const handleRestorePurchases = async () => {
    if (restoreLoading) return;
    setRestoreLoading(true);
    try {
      const success = await revenueCatManager.restorePurchases();
      if (success) {
        Alert.alert('Purchases Restored', 'Your unlocked trivia packs have been restored.');
      }
    } catch {
      Alert.alert('Restore Failed', 'Unable to restore purchases right now. Please try again.');
    } finally {
      setRestoreLoading(false);
    }
  };

  if (!resourcesLoaded || !settingsLoaded || firebase.authLoading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingWrap}>
          <Text style={styles.loadingText}>Loading Settings...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {firebase.error?.includes('network') && (
          <View style={styles.networkBanner}>
            <Ionicons name="cloud-offline-outline" size={16} color={ARCADE.amber} />
            <Text style={styles.networkBannerText}>
              Network connection issues detected. Cloud features may be delayed.
            </Text>
          </View>
        )}

        {/* Account Section */}
        {firebase.isAuthenticated ? (
          <StreamlinedProfile
            userProfile={firebase.userProfile}
            onEditNickname={() => setNicknameModalVisible(true)}
            onSignOut={handleSignOut}
          />
        ) : (
          <View style={styles.guestBanner}>
            <MaterialCommunityIcons name="account-star" size={24} color={ARCADE.gold} />
            <View style={styles.guestBannerCopy}>
              <Text style={styles.guestBannerTitle}>Guest Mode Active</Text>
              <Text style={styles.guestBannerSub}>
                Sign in to unlock Hall of Fame achievements, XP, and friends.
              </Text>
            </View>
            {(onOpenSignIn || navigation) && (
              <TouchableOpacity
                style={styles.signInChip}
                onPress={() => {
                  if (onOpenSignIn) onOpenSignIn();
                  else navigation?.navigate?.('FriendsScreen', { openAuth: 'signin' });
                }}
              >
                <Text style={styles.signInChipText}>SIGN IN</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Notifications */}
        <View style={styles.settingCard}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <View style={[styles.iconTile, { borderColor: ARCADE.cyan }]}>
                <Ionicons name="notifications" size={16} color={ARCADE.cyan} />
              </View>
              <Text style={styles.settingLabel}>Notifications</Text>
            </View>
            <TouchableOpacity
              onPress={() => setShowNotificationDetails((prev) => !prev)}
              style={styles.pillToggleBtn}
            >
              <Text style={styles.pillToggleText}>
                {showNotificationDetails ? 'Hide' : 'Configure'}
              </Text>
            </TouchableOpacity>
          </View>

          {showNotificationDetails && (
            <NotificationSettingsSection
              notificationSettings={notificationSettings}
              onSettingChange={handleNotificationSettingChange}
              systemPermissions={systemPermissions}
            />
          )}
        </View>

        {/* Seasonal Theme Toggle */}
        {hasSeasonalTheme && (
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <View style={[styles.iconTile, { borderColor: ARCADE.gold }]}>
                  <Text style={{ fontSize: 15 }}>
                    {useOriginalTheme ? '🏆' : currentTheme.icon}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.settingLabel}>
                    {useOriginalTheme ? 'Original Arcade Theme' : currentTheme.name}
                  </Text>
                  <Text style={styles.settingSubLabel}>
                    {useOriginalTheme ? 'Classic neon palette active' : currentTheme.description}
                  </Text>
                </View>
              </View>
              <Switch
                value={useOriginalTheme}
                onValueChange={(value) => setUseOriginalTheme(value)}
                trackColor={{ false: ARCADE.bgElevated, true: ARCADE.gold }}
                thumbColor={ARCADE.textPrimary}
              />
            </View>
          </View>
        )}

        {/* Audio Controls */}
        <View style={styles.settingCard}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <View style={[styles.iconTile, { borderColor: ARCADE.mint }]}>
                <Ionicons
                  name={isGloballyMuted ? 'volume-mute' : 'volume-high'}
                  size={16}
                  color={isGloballyMuted ? ARCADE.magenta : ARCADE.mint}
                />
              </View>
              <Text style={styles.settingLabel}>Sound & Music</Text>
            </View>
            <Switch
              value={!isGloballyMuted}
              onValueChange={(value) => toggleGlobalMute(!value)}
              trackColor={{ false: ARCADE.bgElevated, true: ARCADE.mint }}
              thumbColor={ARCADE.textPrimary}
            />
          </View>

          {!isGloballyMuted && (
            <View style={styles.volumeSection}>
              <View style={styles.volumeHeaderRow}>
                <Text style={styles.volumeLabel}>Master Volume</Text>
                <Text style={styles.volumePct}>{Math.round(audioVolume * 100)}%</Text>
              </View>
              <View style={styles.volumeControlRow}>
                <TouchableOpacity
                  style={styles.volStepBtn}
                  onPress={() => setVolume(audioVolume - 0.1)}
                >
                  <Ionicons name="remove" size={14} color={ARCADE.textPrimary} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.volumeTrackTouch}
                  activeOpacity={0.85}
                  onLayout={(e) => {
                    sliderWidthRef.current = Math.max(1, e.nativeEvent.layout.width);
                  }}
                  onPress={(event) => {
                    const { locationX } = event.nativeEvent;
                    setVolume(locationX / sliderWidthRef.current);
                  }}
                >
                  <View style={styles.volumeTrack}>
                    <View style={[styles.volumeFill, { width: `${Math.round(audioVolume * 100)}%` }]} />
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.volStepBtn}
                  onPress={() => setVolume(audioVolume + 0.1)}
                >
                  <Ionicons name="add" size={14} color={ARCADE.textPrimary} />
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* Game Content Stats */}
        <View style={styles.settingCard}>
          <View style={styles.statsHeader}>
            <Text style={styles.statsTitle}>DECK LIBRARY</Text>
            <View style={styles.segmentedControl}>
              <TouchableOpacity
                style={[styles.segmentBtn, isTriviaDareMode && styles.segmentBtnActive]}
                onPress={() => setIsTriviaDareMode(true)}
              >
                <Text style={[styles.segmentText, isTriviaDareMode && styles.segmentTextActive]}>
                  TriviaDARE
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.segmentBtn, !isTriviaDareMode && styles.segmentBtnActive]}
                onPress={() => setIsTriviaDareMode(false)}
              >
                <Text style={[styles.segmentText, !isTriviaDareMode && styles.segmentTextActive]}>
                  DaresOnly
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.statsGrid}>
            {isTriviaDareMode ? (
              <>
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>{getDisplayTriviaQuestions().toLocaleString()}</Text>
                  <Text style={styles.statLabel}>Questions</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={[styles.statValue, { color: ARCADE.magenta }]}>
                    {getDisplayTriviaDareDares().toLocaleString()}
                  </Text>
                  <Text style={styles.statLabel}>Dares</Text>
                </View>
              </>
            ) : (
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { color: ARCADE.mint }]}>
                  {getDisplayDaresOnlyDares().toLocaleString()}
                </Text>
                <Text style={styles.statLabel}>Party Dares Available</Text>
              </View>
            )}
          </View>
        </View>

        {/* Restore Purchases */}
        <TouchableOpacity
          style={[styles.restoreButton, restoreLoading && styles.btnDisabled]}
          onPress={handleRestorePurchases}
          activeOpacity={0.8}
          disabled={restoreLoading}
        >
          <Ionicons
            name={restoreLoading ? 'hourglass-outline' : 'refresh'}
            size={16}
            color={ARCADE.cyan}
          />
          <Text style={styles.restoreButtonText}>
            {restoreLoading ? 'Restoring Purchases...' : 'Restore Purchases'}
          </Text>
        </TouchableOpacity>

        {/* Footer */}
        <View style={styles.footer}>
          <Pressable
            onPressIn={() => {
              secretTimerRef.current = setTimeout(() => {
                toggleInflatedNumbers();
              }, 5000);
            }}
            onPressOut={() => {
              if (secretTimerRef.current) {
                clearTimeout(secretTimerRef.current);
                secretTimerRef.current = null;
              }
            }}
          >
            <Text style={styles.footerText}>
              TriviaDARE® v{Constants.expoConfig?.version || Constants.manifest?.version || '1.1'}
            </Text>
          </Pressable>

          {!showInflatedNumbers && (
            <Text style={styles.trueNumbersIndicator}>Showing True Deck Counts</Text>
          )}

          <View style={styles.footerLinksRow}>
            <TouchableOpacity
              onPress={() =>
                Linking.openURL('https://triviadare.com/Privacy-Policy/').catch(() =>
                  Alert.alert('Privacy Policy', 'https://triviadare.com/Privacy-Policy/')
                )
              }
            >
              <Text style={styles.privacyPolicyText}>Privacy Policy</Text>
            </TouchableOpacity>

            {firebase.isAuthenticated && (
              <TouchableOpacity
                onPress={() => setDeleteAccountModalVisible(true)}
                style={styles.deleteLinkBtn}
              >
                <Text style={styles.deleteAccountText}>Delete Account</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </ScrollView>

      <NicknameModal
        visible={nicknameModalVisible}
        onClose={() => setNicknameModalVisible(false)}
        userProfile={firebase.userProfile}
        onNicknameUpdate={() => firebase.refreshUserProfile?.()}
      />

      <DeleteAccountModal
        visible={deleteAccountModalVisible}
        onClose={() => setDeleteAccountModalVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: ARCADE.bgDeep,
    width: '100%',
    maxHeight: screenHeight * 0.78,
  },
  scrollView: { width: '100%' },
  scrollContent: { padding: 14, gap: 10, paddingBottom: 20 },
  loadingWrap: { padding: 32, alignItems: 'center' },
  loadingText: { color: ARCADE.textMuted, fontSize: 14, fontWeight: '700' },
  networkBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 158, 0, 0.16)',
    borderColor: ARCADE.amber,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  networkBannerText: { color: ARCADE.amber, fontSize: 12, fontWeight: '700', flex: 1 },
  guestBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: ARCADE.bgCard,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
  },
  guestBannerCopy: { flex: 1 },
  guestBannerTitle: { color: ARCADE.gold, fontSize: 13, fontWeight: '900' },
  guestBannerSub: { color: ARCADE.textMuted, fontSize: 11, marginTop: 2 },
  signInChip: {
    backgroundColor: ARCADE.gold,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  signInChipText: { color: ARCADE.bgDeep, fontSize: 11, fontWeight: '900' },
  profileCard: {
    backgroundColor: ARCADE.bgCard,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 215, 0, 0.45)',
    gap: 8,
  },
  profileTopRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatarRing: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: ARCADE.bgElevated,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { color: ARCADE.gold, fontSize: 16, fontWeight: '900' },
  profileIdentity: { flex: 1 },
  nicknameValue: { color: ARCADE.textPrimary, fontSize: 15, fontWeight: '900' },
  usernameSub: { color: ARCADE.cyan, fontSize: 11, fontWeight: '700' },
  smallCyanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: ARCADE.bgDeep,
    borderWidth: 1,
    borderColor: ARCADE.cyan,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  smallCyanBtnText: { color: ARCADE.cyan, fontSize: 11, fontWeight: '800' },
  smallMagentaBtn: {
    backgroundColor: ARCADE.bgDeep,
    borderWidth: 1,
    borderColor: ARCADE.magenta,
    borderRadius: 9,
    padding: 6,
  },
  xpRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  levelBadgeText: { color: ARCADE.gold, fontSize: 12, fontWeight: '800' },
  xpFractionText: { color: ARCADE.textMuted, fontSize: 11, fontWeight: '700' },
  xpTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: ARCADE.bgDeep,
    overflow: 'hidden',
  },
  xpFill: { height: '100%', backgroundColor: ARCADE.mint, borderRadius: 999 },
  settingCard: {
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: ARCADE.bgElevated,
    gap: 10,
  },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  settingInfo: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 },
  iconTile: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: ARCADE.bgCard,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingLabel: { color: ARCADE.textPrimary, fontSize: 14, fontWeight: '800' },
  settingSubLabel: { color: ARCADE.textMuted, fontSize: 11, marginTop: 1 },
  pillToggleBtn: {
    backgroundColor: ARCADE.bgCard,
    borderWidth: 1,
    borderColor: ARCADE.cyan,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pillToggleText: { color: ARCADE.cyan, fontSize: 12, fontWeight: '800' },
  notifDrawer: {
    backgroundColor: ARCADE.bgDeep,
    borderRadius: 12,
    padding: 10,
    gap: 10,
  },
  systemAlertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 158, 0, 0.16)',
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: ARCADE.amber,
  },
  systemAlertText: { color: ARCADE.amber, fontSize: 11, fontWeight: '700', flex: 1 },
  notifTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  notifStatusText: { color: ARCADE.textMuted, fontSize: 11, fontWeight: '800' },
  muteAllPill: {
    backgroundColor: ARCADE.bgCard,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: ARCADE.gold,
  },
  muteAllPillText: { color: ARCADE.gold, fontSize: 11, fontWeight: '800' },
  notifGrid: { flexDirection: 'row', gap: 8 },
  notifTile: {
    flex: 1,
    backgroundColor: ARCADE.bgCard,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 5,
    borderWidth: 1.5,
    borderColor: ARCADE.bgElevated,
  },
  notifTileLabel: { color: ARCADE.textMuted, fontSize: 10.5, fontWeight: '800', textAlign: 'center' },
  volumeSection: { gap: 6 },
  volumeHeaderRow: { flexDirection: 'row', justifyContent: 'space-between' },
  volumeLabel: { color: ARCADE.textMuted, fontSize: 12, fontWeight: '700' },
  volumePct: { color: ARCADE.mint, fontSize: 12, fontWeight: '900' },
  volumeControlRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  volStepBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: ARCADE.bgCard,
    borderWidth: 1,
    borderColor: ARCADE.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  volumeTrackTouch: { flex: 1, height: 28, justifyContent: 'center' },
  volumeTrack: {
    height: 6,
    backgroundColor: ARCADE.bgDeep,
    borderRadius: 999,
    overflow: 'hidden',
  },
  volumeFill: { height: '100%', backgroundColor: ARCADE.mint, borderRadius: 999 },
  statsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statsTitle: { color: ARCADE.gold, fontSize: 12, fontWeight: '900', letterSpacing: 0.7 },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: ARCADE.bgDeep,
    borderRadius: 9,
    padding: 2,
  },
  segmentBtn: { paddingVertical: 5, paddingHorizontal: 10, borderRadius: 7 },
  segmentBtnActive: { backgroundColor: ARCADE.gold },
  segmentText: { fontSize: 11, fontWeight: '800', color: ARCADE.textMuted },
  segmentTextActive: { color: ARCADE.bgDeep },
  statsGrid: { flexDirection: 'row', gap: 8 },
  statBox: {
    flex: 1,
    backgroundColor: ARCADE.bgDeep,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statValue: { fontSize: 19, fontWeight: '900', color: ARCADE.cyan },
  statLabel: { fontSize: 11, color: ARCADE.textMuted, fontWeight: '700', marginTop: 2 },
  restoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: ARCADE.bgCard,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
  },
  restoreButtonText: { color: ARCADE.cyan, fontSize: 13, fontWeight: '900' },
  btnDisabled: { opacity: 0.5 },
  footer: { alignItems: 'center', paddingTop: 6, gap: 6 },
  footerText: { fontSize: 12, fontWeight: '800', color: ARCADE.textMuted },
  trueNumbersIndicator: { fontSize: 11, color: ARCADE.mint, fontWeight: '700' },
  footerLinksRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 2 },
  privacyPolicyText: { fontSize: 12, color: ARCADE.cyan, textDecorationLine: 'underline', fontWeight: '700' },
  deleteLinkBtn: { paddingVertical: 2 },
  deleteAccountText: { color: ARCADE.magenta, fontSize: 12, fontWeight: '800' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 4, 28, 0.86)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  subModalCard: {
    width: screenWidth > 600 ? 420 : '100%',
    maxHeight: '82%',
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: ARCADE.gold,
    padding: 16,
    gap: 10,
  },
  subModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  subModalTitle: { color: ARCADE.gold, fontSize: 16, fontWeight: '900', letterSpacing: 0.6 },
  subModalClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: ARCADE.bgCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arcadeInput: {
    backgroundColor: ARCADE.bgDeep,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.45)',
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: ARCADE.textPrimary,
    fontSize: 15,
  },
  inputError: { borderColor: ARCADE.magenta },
  characterCount: { color: ARCADE.textMuted, fontSize: 11, textAlign: 'right' },
  validationError: { color: ARCADE.magenta, fontSize: 12, fontWeight: '700' },
  cooldownText: { color: ARCADE.amber, fontSize: 12, fontWeight: '700' },
  primaryGoldBtn: {
    backgroundColor: ARCADE.gold,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
  },
  primaryGoldBtnText: { color: ARCADE.bgDeep, fontSize: 13, fontWeight: '900' },
  dangerBox: {
    backgroundColor: 'rgba(255, 46, 147, 0.14)',
    borderColor: ARCADE.magenta,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    gap: 4,
  },
  dangerTitle: { color: ARCADE.magenta, fontSize: 14, fontWeight: '900', marginBottom: 4 },
  dangerItem: { color: ARCADE.textPrimary, fontSize: 12 },
  dangerNote: { color: ARCADE.textMuted, fontSize: 11, fontStyle: 'italic', marginTop: 6 },
  passwordWrap: { position: 'relative', justifyContent: 'center', marginBottom: 10 },
  eyeBtn: { position: 'absolute', right: 12 },
  confirmPrompt: { color: ARCADE.textMuted, fontSize: 12, fontWeight: '700', marginBottom: 6 },
  dangerConfirmBtn: {
    backgroundColor: ARCADE.magenta,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  dangerConfirmBtnText: { color: ARCADE.textPrimary, fontSize: 13, fontWeight: '900' },
});

export { SettingsContext, SettingsProvider, useSettings };
export default SettingsContent;

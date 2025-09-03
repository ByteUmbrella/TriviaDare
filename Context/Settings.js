import React, { createContext, useState, useContext, useEffect } from 'react';
import { Platform, View, Text, Alert, TouchableOpacity, Switch, StyleSheet, Pressable, ScrollView, Dimensions, TextInput, Modal, Animated, Image } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import revenueCatManager from './RevenueCatManager';
import { useFirebase } from './multiplayer/FirebaseContext';
import { notificationManager } from '../config/NotificationManager';
import { useTheme } from './Holiday/ThemeContext';

import XPLevelingService from '../config/XPLevelingService';

const { height: screenHeight } = Dimensions.get('window');

const STORAGE_KEYS = {
  AUDIO_VOLUME: '@triviaDare_audioVolume',
  IS_MUTED: '@triviaDare_isMuted',
  SCREEN_MUTE_STATES: '@triviaDare_screenMuteStates',
  SHOW_INFLATED_NUMBERS: '@triviaDare_showInflatedNumbers'
};

const DEFAULT_AUDIO_SETTINGS = {
  volume: 0.6,
  isMuted: false,
  screenMuteStates: {}
};

const getPackToJson = () => ({
  'Entertainment': require('../Packs/TriviaDare/GenericPacks/Entertainmenteasy.json'),
  'Science': require('../Packs/TriviaDare/GenericPacks/Scienceeasy.json'),
  'History': require('../Packs/TriviaDare/GenericPacks/Historyeasy.json'),
  'Sports': require('../Packs/TriviaDare/GenericPacks/Sportseasy.json'),
  'Art': require('../Packs/TriviaDare/GenericPacks/Arteasy.json'),
  'Geography': require('../Packs/TriviaDare/GenericPacks/Geographyeasy.json'),
  'Movies': require('../Packs/TriviaDare/GenericPacks/Movieeasy.json'),
  'Music': require('../Packs/TriviaDare/GenericPacks/Musiceasy.json'),
  'Technology': require('../Packs/TriviaDare/GenericPacks/Technologyeasy.json'),
  'Harry Potter': require('../Packs/TriviaDare/PremiumPacks/harrypottereasy.json'),
  'Friends': require('../Packs/TriviaDare/PremiumPacks/friendseasy.json'),
  'Star Wars': require('../Packs/TriviaDare/PremiumPacks/starwarseasy.json'),
  'Disney Animated Movies': require('../Packs/TriviaDare/PremiumPacks/disneyanimatedmovieseasy.json'),
  'The Lord of the Rings': require('../Packs/TriviaDare/PremiumPacks/thelordoftheringseasy.json'),
  'Pixar': require('../Packs/TriviaDare/PremiumPacks/pixareasy.json'),
  'Video Games': require('../Packs/TriviaDare/PremiumPacks/videogameseasy.json'),
  'How I Met Your Mother': require('../Packs/TriviaDare/PremiumPacks/howimetyourmothereasy.json'),
  'The Office': require('../Packs/TriviaDare/PremiumPacks/theofficeeasy.json'),
  'Theme Park': require('../Packs/TriviaDare/PremiumPacks/themeparkeasy.json'),
  'Marvel Cinematic Universe': require('../Packs/TriviaDare/PremiumPacks/marvelcinamaticuniverseeasy.json'),
  'Anime': require('../Packs/TriviaDare/PremiumPacks/anime.json'),
  'Are You Smarter Than A 6th Grader': require('../Packs/TriviaDare/PremiumPacks/areyousmarterthana6thgrader.json'),
  'Are You Smarter Than A 6th Grader': require('../Packs/TriviaDare/PremiumPacks/areyousmarterthana6thgrader.json')
});

const getDaresOnlyPackToJson = () => ({
  'spicy': require('../Packs/DaresOnly/spicy.json'),
  'adventureseekers': require('../Packs/DaresOnly/adventure_seekers.json'),
  'bar': require('../Packs/DaresOnly/bar.json'),
  'couples': require('../Packs/DaresOnly/couples.json'),
  'familyfriendly': require('../Packs/DaresOnly/family_friendly.json'),
  'icebreakers': require('../Packs/DaresOnly/icebreakers.json'),
  'musicmania': require('../Packs/DaresOnly/music_mania.json'),
  'officefun': require('../Packs/DaresOnly/office_fun.json'),
  'outinpublic': require('../Packs/DaresOnly/out_in_public.json'),
  'housepartylegend': require('../Packs/DaresOnly/house_party.json'),
});

const SettingsContext = createContext();

const AudioHelper = {
  loadSettings: async () => {
    try {
      const [volume, isMuted, screenMuteStates, showInflatedNumbers] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.AUDIO_VOLUME),
        AsyncStorage.getItem(STORAGE_KEYS.IS_MUTED),
        AsyncStorage.getItem(STORAGE_KEYS.SCREEN_MUTE_STATES),
        AsyncStorage.getItem(STORAGE_KEYS.SHOW_INFLATED_NUMBERS)
      ]);

      return {
        volume: volume ? parseFloat(volume) : DEFAULT_AUDIO_SETTINGS.volume,
        isMuted: isMuted ? JSON.parse(isMuted) : DEFAULT_AUDIO_SETTINGS.isMuted,
        screenMuteStates: screenMuteStates ? JSON.parse(screenMuteStates) : DEFAULT_AUDIO_SETTINGS.screenMuteStates,
        showInflatedNumbers: showInflatedNumbers ? JSON.parse(showInflatedNumbers) : true
      };
    } catch (error) {
      return {
        ...DEFAULT_AUDIO_SETTINGS,
        showInflatedNumbers: true
      };
    }
  },

  saveSettings: async (settings) => {
    try {
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.AUDIO_VOLUME, settings.volume.toString()),
        AsyncStorage.setItem(STORAGE_KEYS.IS_MUTED, JSON.stringify(settings.isMuted)),
        AsyncStorage.setItem(STORAGE_KEYS.SCREEN_MUTE_STATES, JSON.stringify(settings.screenMuteStates)),
        AsyncStorage.setItem(STORAGE_KEYS.SHOW_INFLATED_NUMBERS, JSON.stringify(settings.showInflatedNumbers))
      ]);
    } catch (error) {
    }
  },

  getEffectiveVolume: (globalVolume, isGlobalMuted, isScreenMuted) => {
    if (isGlobalMuted || isScreenMuted) return 0;
    return globalVolume;
  }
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
      requestAnimationFrame(() => {
        calculateAllTotals();
      });
    } else {
      calculateAllTotals();
    }

    return () => {
      setResourcesLoaded(false);
    };
  }, []);

  useEffect(() => {
    if (settingsLoaded) {
      AudioHelper.saveSettings({
        volume: audioVolume,
        isMuted: isGloballyMuted,
        screenMuteStates,
        showInflatedNumbers
      });
    }
  }, [audioVolume, isGloballyMuted, screenMuteStates, showInflatedNumbers, settingsLoaded]);

  const calculateAllTotals = () => {
    try {
      const packToJson = getPackToJson();
      const daresOnlyPackToJson = getDaresOnlyPackToJson();
      
      const totalQuestions = Object.values(packToJson).reduce((sum, pack) => {
        return sum + ((pack?.Sheet1?.length) || 0);
      }, 0);
      setTriviaQuestions(totalQuestions);
    
      try {
        const triviaDareDaresData = require('../dares/dare.json');
        const triviaDareTotal = Array.isArray(triviaDareDaresData) ? triviaDareDaresData.length : 0;
        setTriviaDareDares(triviaDareTotal);
      } catch (error) {
        setTriviaDareDares(0);
      }
    
      const daresOnlyTotal = Object.values(daresOnlyPackToJson).reduce((sum, pack) => {
        return sum + (Array.isArray(pack) ? pack.length : 0);
      }, 0);
      setDaresOnlyDares(daresOnlyTotal);
      
      setResourcesLoaded(true);
    } catch (error) {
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
    setScreenMuteStates(prev => ({
      ...prev,
      [screenId]: value
    }));
  };

  const toggleInflatedNumbers = () => {
    setShowInflatedNumbers(prev => !prev);
  };

  const isAudioEnabled = (screenId) => {
    if (isGloballyMuted) return false;
    if (screenMuteStates.hasOwnProperty(screenId)) {
      return !screenMuteStates[screenId];
    }
    return true;
  };

  const getEffectiveVolume = (screenId) => {
    const isScreenMuted = screenMuteStates[screenId] || false;
    return AudioHelper.getEffectiveVolume(audioVolume, isGloballyMuted, isScreenMuted);
  };

  const getDisplayTriviaQuestions = () => {
    return showInflatedNumbers ? triviaQuestions * 5 : triviaQuestions;
  };

  const getDisplayTriviaDareDares = () => {
    return showInflatedNumbers ? triviaDareDares * 5 : triviaDareDares;
  };

  const getDisplayDaresOnlyDares = () => {
    return showInflatedNumbers ? daresOnlyDares * 5 : daresOnlyDares;
  };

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
    settingsLoaded
  };

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
};

const useSettings = () => {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new error('useSettings must be used within a SettingsProvider');
  }
  return context;
};

const CompactXPProgressBar = ({ currentXP, xpForLevel }) => {
  const progress = currentXP / xpForLevel;
  
  return (
    <View style={styles.compactXpContainer}>
      <View style={styles.compactXpBackground}>
        <View 
          style={[
            styles.compactXpFill,
            { width: `${Math.round(progress * 100)}%` }
          ]} 
        />
      </View>
      <Text style={styles.compactXpText}>
        {currentXP}/{xpForLevel} XP
      </Text>
    </View>
  );
};

const CompactLevelDisplay = ({ userProfile }) => {
  if (!userProfile || !userProfile.profile) return null;

  const totalXP = userProfile.profile.totalXP || 0;
  const levelData = XPLevelingService.calculateLevel(totalXP);
  const levelBadge = XPLevelingService.getLevelBadge(levelData.currentLevel);
  
  return (
    <View style={styles.compactLevelContainer}>
      <View style={styles.levelRow}>
        <Text style={styles.levelBadgeSmall}>{levelBadge}</Text>
        <Text style={styles.levelTextSmall}>Level {levelData.currentLevel}</Text>
      </View>
      <CompactXPProgressBar 
        currentXP={levelData.xpInCurrentLevel}
        xpForLevel={levelData.xpForCurrentLevel}
      />
    </View>
  );
};

const StreamlinedProfile = ({ userProfile, onEditNickname }) => {
  if (!userProfile) return null;

  const nickname = userProfile.profile?.nickname || userProfile.username;
  const username = userProfile.username;

  return (
    <View style={styles.streamlinedProfileContainer}>
      <View style={styles.nicknameRow}>
        <Text style={styles.nicknameLabel}>Nickname: </Text>
        <Text style={styles.nicknameValue}>{nickname}</Text>
        <TouchableOpacity 
          onPress={onEditNickname}
          style={styles.editButton}
        >
          <Text style={styles.editButtonText}>✏️</Text>
        </TouchableOpacity>
      </View>
      <CompactLevelDisplay userProfile={userProfile} />
    </View>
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
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Edit Nickname</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.compactFormContainer}>
            <TextInput
              style={[
                styles.compactInput,
                !validation.isValid && newNickname.length > 0 && styles.inputError
              ]}
              placeholder="Enter nickname"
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

const DeleteAccountModal = ({ visible, onClose }) => {
  const firebase = useFirebase();
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  const clearForm = () => {
    setPassword('');
    setConfirmText('');
  };

  const isEmailProvider = firebase.user?.providerData?.[0]?.providerId === 'password';
  const confirmationText = 'DELETE MY ACCOUNT';
  const isConfirmationValid = confirmText === confirmationText;

  const handleDeleteAccount = async () => {
    setLoading(true);
    
    let result;
    if (isEmailProvider) {
      result = await firebase.deleteUserAccount(password);
    } else {
      result = await firebase.deleteUserAccount();
    }

    setLoading(false);

    if (result.success) {
      clearForm();
      onClose();
      Alert.alert(
        'Account Deleted', 
        'Your account has been permanently deleted. All your data has been removed.',
        [{ text: 'OK' }]
      );
    } else {
      Alert.alert('Error', result.error);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.deleteModalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.deleteModalTitle}>Delete Account</Text>
            <TouchableOpacity onPress={() => {
              clearForm();
              onClose();
            }} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.compactFormContainer}>
            <View style={styles.deleteWarning}>
              <Text style={styles.deleteWarningIcon}>⚠️</Text>
              <Text style={styles.deleteWarningTitle}>This action cannot be undone!</Text>
              <Text style={styles.deleteWarningText}>
                Deleting your account will permanently remove:
              </Text>
              <Text style={styles.deleteWarningItem}>• Your profile and nickname</Text>
              <Text style={styles.deleteWarningItem}>• All game statistics and XP</Text>
              <Text style={styles.deleteWarningItem}>• Friends and connections</Text>
              <Text style={styles.deleteWarningItem}>• All saved progress</Text>
              
              <Text style={[styles.deleteWarningText, styles.subscriptionWarning]}>
                Note: If you have active subscriptions, cancel them in your App Store settings to avoid continued billing.
              </Text>
            </View>

            {isEmailProvider && (
              <>
                <Text style={styles.deletePasswordLabel}>
                  Enter your password to confirm:
                </Text>
                <TextInput
                  style={styles.compactInput}
                  placeholder="Current Password"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoCapitalize="none"
                />
              </>
            )}

            <Text style={styles.deleteConfirmLabel}>
              Type "{confirmationText}" to confirm deletion:
            </Text>
            <TextInput
              style={[
                styles.compactInput,
                !isConfirmationValid && confirmText.length > 0 && styles.inputError
              ]}
              placeholder={confirmationText}
              value={confirmText}
              onChangeText={setConfirmText}
              autoCapitalize="characters"
              autoCorrect={false}
            />

            <TouchableOpacity
              style={[
                styles.deleteButton,
                (!isConfirmationValid || (isEmailProvider && !password) || loading) && styles.deleteButtonDisabled
              ]}
              onPress={handleDeleteAccount}
              disabled={!isConfirmationValid || (isEmailProvider && !password) || loading}
            >
              <Text style={styles.deleteButtonText}>
                {loading ? 'Deleting Account...' : 'Delete My Account Forever'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelDeleteButton}
              onPress={() => {
                clearForm();
                onClose();
              }}
            >
              <Text style={styles.cancelDeleteText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const NotificationSettingsSection = ({ notificationSettings, onSettingChange, systemPermissions }) => {
  const allNotificationsEnabled = notificationSettings.friendRequests && 
                                  notificationSettings.challenges && 
                                  notificationSettings.challengeReminders;

  const toggleAllNotifications = () => {
    const newValue = !allNotificationsEnabled;
    onSettingChange('friendRequests', newValue);
    onSettingChange('challenges', newValue);
    onSettingChange('challengeReminders', newValue);
  };

  const NotificationIcon = ({ enabled, icon, label, onPress, testColor = '#00a2e8' }) => (
    <TouchableOpacity style={styles.notificationIconContainer} onPress={onPress}>
      <View style={[
        styles.notificationIconBackground,
        enabled ? { backgroundColor: testColor + '20' } : { backgroundColor: '#f5f5f5' }
      ]}>
        <Text style={[
          styles.notificationIcon,
          { color: enabled ? testColor : '#999' }
        ]}>
          {icon}
        </Text>
      </View>
      <Text style={[
        styles.notificationIconLabel,
        { color: enabled ? '#333' : '#999' }
      ]}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.notificationSettingsContainer}>
      {!systemPermissions.alert && (
        <View style={styles.systemNotificationWarning}>
          <Text style={styles.warningIcon}>⚠️</Text>
          <Text style={styles.warningText}>
            Enable system notifications in Settings {'>'} TriviaDare {'>'} Notifications for these to work
          </Text>
        </View>
      )}

      <View style={styles.notificationHeader}>
        <View style={styles.notificationEnabledHeader}>
          <Text style={styles.notificationEnabledIcon}>
            {systemPermissions.alert ? '✅' : '⚙️'}
          </Text>
          <Text style={styles.notificationEnabledText}>
            {systemPermissions.alert ? 'Notifications Enabled' : 'Notification Preferences'}
          </Text>
        </View>
        <TouchableOpacity 
          style={[
            styles.muteAllButton,
            allNotificationsEnabled ? styles.muteAllButtonActive : styles.muteAllButtonInactive
          ]}
          onPress={toggleAllNotifications}
        >
          <Text style={[
            styles.muteAllButtonText,
            allNotificationsEnabled ? styles.muteAllButtonTextActive : styles.muteAllButtonTextInactive
          ]}>
            {allNotificationsEnabled ? '🔔 Mute All' : '🔕 Unmute All'}
          </Text>
        </TouchableOpacity>
      </View>
      
      <Text style={styles.notificationInstructions}>
        Tap icons to choose which notifications you want to receive:
      </Text>

      <View style={styles.notificationIconsGrid}>
        <NotificationIcon
          enabled={notificationSettings.friendRequests}
          icon="👥"
          label="Friend Requests"
          testColor="#28a745"
          onPress={() => onSettingChange('friendRequests', !notificationSettings.friendRequests)}
        />
        
        <NotificationIcon
          enabled={notificationSettings.challenges}
          icon="🎯"
          label="Challenges"
          testColor="#007bff"
          onPress={() => onSettingChange('challenges', !notificationSettings.challenges)}
        />
        
        <NotificationIcon
          enabled={notificationSettings.challengeReminders}
          icon="⏰"
          label="Reminders"
          testColor="#ffc107"
          onPress={() => onSettingChange('challengeReminders', !notificationSettings.challengeReminders)}
        />
      </View>
      
      {__DEV__ && (
        <View style={styles.testNotificationContainer}>
          <Text style={styles.testNotificationLabel}>Test Notifications:</Text>
          <View style={styles.testButtonRow}>
            <TouchableOpacity
              style={styles.testNotificationButton}
              onPress={async () => {
                await notificationManager.sendFriendRequestNotification({
                  requestId: 'test_' + Date.now(),
                  fromUserId: 'test_user',
                  fromUsername: 'Test User',
                });
              }}
            >
              <Text style={styles.testNotificationButtonText}>👥 Friend</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.testNotificationButton}
              onPress={async () => {
                await notificationManager.sendChallengeNotification({
                  challengeId: 'test_' + Date.now(),
                  fromUserId: 'test_user',
                  fromUsername: 'Test User',
                  packId: 'test_pack',
                  packName: 'Test Quiz Pack',
                });
              }}
            >
              <Text style={styles.testNotificationButtonText}>🎯 Challenge</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

const SettingsContent = ({ navigation }) => {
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
    settingsLoaded
  } = useSettings();

  // Add theme context usage
  const { hasSeasonalTheme, useOriginalTheme, setUseOriginalTheme, currentTheme } = useTheme();

  const firebase = useFirebase();

  const [isTriviaDareMode, setIsTriviaDareMode] = useState(true);
  const [nicknameModalVisible, setNicknameModalVisible] = useState(false);
  const [deleteAccountModalVisible, setDeleteAccountModalVisible] = useState(false);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [notificationSettings, setNotificationSettings] = useState({});
  const [systemPermissions, setSystemPermissions] = useState({ alert: false });
  const [showNotificationDetails, setShowNotificationDetails] = useState(false);

  useEffect(() => {
    loadNotificationSettings();
  }, []);

  const loadNotificationSettings = async () => {
    try {
      const settings = await notificationManager.getNotificationSettings();
      const permissions = await notificationManager.getSystemNotificationSettings();
      setNotificationSettings(settings);
      setSystemPermissions(permissions);
    } catch (error) {
      console.error('Error loading notification settings:', error);
    }
  };

  const handleNotificationSettingChange = async (key, value) => {
    const newSettings = { ...notificationSettings, [key]: value };
    setNotificationSettings(newSettings);
    await notificationManager.updateNotificationSettings(newSettings);
  };

  const handleNicknameUpdate = () => {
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

  const handleRestorePurchases = async () => {
    setRestoreLoading(true);
    
    try {
      Alert.alert(
        'Restoring Purchases',
        'Please wait while we restore your purchases...\n\nThis may take a few moments.',
        [],
        { cancelable: false }
      );

      const success = await revenueCatManager.restorePurchases();
      
    } catch (error) {
      Alert.alert(
        'Unexpected Error',
        'An unexpected error occurred during restoration. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setRestoreLoading(false);
    }
  };

  const renderConnectionStatus = () => {
    if (firebase.error && firebase.error.includes('network')) {
      return (
        <View style={styles.connectionWarning}>
          <Text style={styles.connectionWarningText}>
            ⚠️ Network connection issues detected. Some features may not work properly.
          </Text>
        </View>
      );
    }
    return null;
  };

  if (!resourcesLoaded || !settingsLoaded || firebase.authLoading) {
    return (
      <View style={styles.container}>
        <View style={styles.content}>
          <Text style={styles.loadingText}>Loading...</Text>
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
        <View style={styles.content}>
          {renderConnectionStatus()}

          {!firebase.isAuthenticated && (
            <View style={styles.motivationalHeader}>
              <Text style={styles.motivationalText}>Make a profile to keep score and add friends!</Text>
            </View>
          )}

          <View style={styles.divider} />

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingIcon}>🔔</Text>
              <Text style={styles.settingLabel}>Notifications</Text>
            </View>
            <TouchableOpacity 
              onPress={() => setShowNotificationDetails(!showNotificationDetails)}
              style={styles.compactButton}
            >
              <Text style={styles.compactButtonText}>
                {showNotificationDetails ? 'Hide' : 'Settings'}
              </Text>
            </TouchableOpacity>
          </View>

          {showNotificationDetails && (
            <View style={styles.compactNotificationDetails}>
              <NotificationSettingsSection
                notificationSettings={notificationSettings}
                onSettingChange={handleNotificationSettingChange}
                systemPermissions={systemPermissions}
              />
            </View>
          )}
          
          <View style={styles.divider} />

          {/* CONDITIONAL THEME TOGGLE - Only shows if a seasonal theme is enabled */}
          {hasSeasonalTheme && (
            <>
              <View style={styles.settingRow}>
                <View style={styles.settingInfo}>
                  <Text style={styles.settingIcon}>{useOriginalTheme ? '🏆' : currentTheme.icon}</Text>
                  <View style={styles.settingLabelContainer}>
                    <Text style={styles.settingLabel}>
                      {useOriginalTheme ? 'Original Theme' : currentTheme.name}
                    </Text>
                    <Text style={styles.settingSubLabel}>
                      {useOriginalTheme ? 'Classic gold theme active' : currentTheme.description}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={useOriginalTheme}
                  onValueChange={(value) => setUseOriginalTheme(value)}
                  trackColor={{ false: currentTheme.colors.primary, true: '#FFD700' }}
                  thumbColor={'#fff'}
                  ios_backgroundColor={currentTheme.colors.primary}
                />
              </View>

              <View style={styles.divider} />
            </>
          )}

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingIcon}>🔊</Text>
              <Text style={styles.settingLabel}>Sound Effects</Text>
            </View>
            <Switch
              value={!isGloballyMuted}
              onValueChange={(value) => toggleGlobalMute(!value)}
              trackColor={{ false: '#ccc', true: '#00a2e8' }}
              thumbColor={'#fff'}
              ios_backgroundColor="#ccc"
            />
          </View>
          
          {!isGloballyMuted && (
            <View style={styles.compactVolumeContainer}>
              <Text style={styles.volumeLabel}>
                Volume: {Math.round(audioVolume * 100)}%
              </Text>
              <View style={styles.volumeSliderContainer}>
                <TouchableOpacity
                  style={styles.volumeSlider}
                  onPress={(event) => {
                    const { locationX } = event.nativeEvent;
                    const sliderWidth = 200;
                    const newVolume = Math.max(0, Math.min(1, locationX / sliderWidth));
                    setVolume(newVolume);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={styles.volumeTrack}>
                    <View 
                      style={[
                        styles.volumeFill, 
                        { width: `${audioVolume * 100}%` }
                      ]} 
                    />
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          )}
          
          <View style={styles.divider} />

          <View style={styles.compactStatsSection}>
            <View style={styles.compactStatsHeader}>
              <Text style={styles.compactStatsTitle}>📊 Game Content</Text>
              <View style={styles.compactSegmentedControl}>
                <TouchableOpacity
                  style={[
                    styles.compactSegmentButton,
                    isTriviaDareMode && styles.segmentButtonActive
                  ]}
                  onPress={() => setIsTriviaDareMode(true)}
                >
                  <Text style={[
                    styles.compactSegmentText,
                    isTriviaDareMode && styles.segmentTextActive
                  ]}>
                    TriviaDare
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.compactSegmentButton,
                    !isTriviaDareMode && styles.segmentButtonActive
                  ]}
                  onPress={() => setIsTriviaDareMode(false)}
                >
                  <Text style={[
                    styles.compactSegmentText,
                    !isTriviaDareMode && styles.segmentTextActive
                  ]}>
                    DaresOnly
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
            
            <View style={styles.compactStatsGrid}>
              {isTriviaDareMode ? (
                <>
                  <View style={styles.compactStatItem}>
                    <Text style={styles.compactStatValue}>{getDisplayTriviaQuestions()}</Text>
                    <Text style={styles.compactStatLabel}>Questions</Text>
                  </View>
                  <View style={styles.compactStatItem}>
                    <Text style={styles.compactStatValue}>{getDisplayTriviaDareDares()}</Text>
                    <Text style={styles.compactStatLabel}>Dares</Text>
                  </View>
                </>
              ) : (
                <View style={styles.compactStatItemFull}>
                  <Text style={styles.compactStatValue}>{getDisplayDaresOnlyDares()}</Text>
                  <Text style={styles.compactStatLabel}>Dares Available</Text>
                </View>
              )}
            </View>
          </View>

          <View style={styles.divider} />

          <TouchableOpacity
            style={[
              styles.restoreButton,
              restoreLoading && styles.restoreButtonLoading
            ]}
            onPress={handleRestorePurchases}
            activeOpacity={0.7}
            disabled={restoreLoading}
          >
            <Text style={styles.restoreIcon}>
              {restoreLoading ? '⏳' : '🔄'}
            </Text>
            <Text style={[
              styles.restoreButtonText,
              restoreLoading && styles.restoreButtonTextLoading
            ]}>
              {restoreLoading ? 'Restoring...' : 'Restore Purchases'}
            </Text>
          </TouchableOpacity>

          <View style={styles.footer}>
            <View style={styles.footerContent}>
              <Pressable
                onLongPress={() => {
                  const timer = setTimeout(() => {
                    toggleInflatedNumbers();
                  }, 5000);
                  return () => clearTimeout(timer);
                }}
                delayLongPress={1000}
                style={styles.titlePressable}
              >
                <Text style={styles.footerText}>
                  TriviaDare® {Constants.expoConfig?.version || Constants.manifest?.version || '1.0.1'}
                </Text>
              </Pressable>
              <TouchableOpacity
                style={styles.privacyPolicyButton}
                onPress={() => {
                  Alert.alert(
                    'Privacy Policy',
                    'View our privacy policy at triviadare.com',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      { 
                        text: 'Open Link', 
                        onPress: () => {
                          Alert.alert('Link', 'https://triviadare.com/Privacy-Policy/');
                        }
                      }
                    ]
                  );
                }}
              >
                <Text style={styles.privacyPolicyText}>Privacy Policy</Text>
              </TouchableOpacity>
              {!showInflatedNumbers && (
                <Text style={styles.trueNumbersIndicator}>Showing True Numbers</Text>
              )}
            </View>
            
            {firebase.isAuthenticated && (
              <TouchableOpacity
                style={styles.deleteAccountButton}
                onPress={() => {
                  Alert.alert(
                    'Delete Account',
                    'Are you sure you want to permanently delete your account? This action cannot be undone.',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Delete',
                        style: 'destructive',
                        onPress: () => setDeleteAccountModalVisible(true)
                      }
                    ]
                  );
                }}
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
        onNicknameUpdate={handleNicknameUpdate}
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
    backgroundColor: 'white',
    borderRadius: 20,
    overflow: 'hidden',
    width: '100%',
    maxHeight: screenHeight * 0.85,
    alignSelf: 'center',
  },
  content: {
    padding: 16,
  },
  
  profileSection: {
    marginBottom: 6,
  },
  compactProfileInfo: {
    marginTop: 8,
    paddingLeft: 28,
  },
  signUpPrompt: {
    marginTop: 8,
    paddingLeft: 28,
  },
  signUpText: {
    fontSize: 13,
    color: '#666',
    marginBottom: 6,
    lineHeight: 16,
  },
  signUpSubText: {
    fontSize: 11,
    color: '#888',
    marginBottom: 8,
    lineHeight: 14,
  },
  compactSignUpButton: {
    backgroundColor: '#00a2e8',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  compactButton: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  compactButtonText: {
    color: '#333',
    fontSize: 13,
    fontWeight: '500',
  },

  connectionWarning: {
    backgroundColor: '#fff3cd',
    borderColor: '#ffeaa7',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  connectionWarningText: {
    color: '#856404',
    fontSize: 12,
    textAlign: 'center',
    fontWeight: '500',
  },

  streamlinedProfileContainer: {
    backgroundColor: '#f8f9fa',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  nicknameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  nicknameLabel: {
    fontSize: 14,
    color: '#666',
  },
  nicknameValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  editButton: {
    padding: 4,
    borderRadius: 6,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  editButtonText: {
    fontSize: 14,
  },

  compactLevelContainer: {
  },
  levelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  levelBadgeSmall: {
    fontSize: 16,
    marginRight: 6,
  },
  levelTextSmall: {
    fontSize: 12,
    fontWeight: '600',
    color: '#00a2e8',
  },

  compactXpContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  compactXpBackground: {
    flex: 1,
    height: 6,
    backgroundColor: '#E0E0E0',
    borderRadius: 3,
    overflow: 'hidden',
  },
  compactXpFill: {
    height: '100%',
    backgroundColor: '#00a2e8',
    borderRadius: 3,
  },
  compactXpText: {
    fontSize: 11,
    color: '#666',
    minWidth: 60,
  },

  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingIcon: {
    fontSize: 18,
    marginRight: 10,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: '#333',
    flex: 1,
  },
  // Theme toggle styles
  settingLabelContainer: {
    flex: 1,
  },
  settingSubLabel: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
    fontStyle: 'italic',
  },

  compactNotificationDetails: {
    marginTop: 8,
    paddingLeft: 28,
  },
  notificationSettingsContainer: {
    backgroundColor: '#f8f9fa',
    borderRadius: 10,
    padding: 12,
  },
  systemNotificationWarning: {
    backgroundColor: '#fff3cd',
    borderColor: '#ffeaa7',
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  warningIcon: {
    fontSize: 14,
    marginRight: 6,
    marginTop: 1,
  },
  warningText: {
    fontSize: 11,
    color: '#856404',
    flex: 1,
    lineHeight: 14,
  },
  notificationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  notificationEnabledHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  notificationEnabledIcon: {
    fontSize: 16,
    marginRight: 6,
  },
  notificationEnabledText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#28a745',
  },
  muteAllButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  muteAllButtonActive: {
    backgroundColor: '#fff3cd',
    borderColor: '#ffc107',
  },
  muteAllButtonInactive: {
    backgroundColor: '#d1ecf1',
    borderColor: '#bee5eb',
  },
  muteAllButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },
  muteAllButtonTextActive: {
    color: '#856404',
  },
  muteAllButtonTextInactive: {
    color: '#0c5460',
  },
  notificationInstructions: {
    fontSize: 12,
    color: '#666',
    marginBottom: 16,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  notificationIconsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  notificationIconContainer: {
    alignItems: 'center',
    flex: 1,
    paddingHorizontal: 8,
  },
  notificationIconBackground: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  notificationIcon: {
    fontSize: 24,
  },
  notificationIconLabel: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 14,
  },
  notificationControls: {
    gap: 8,
  },
  notificationControlRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  notificationControlLabel: {
    fontSize: 14,
    color: '#333',
    flex: 1,
  },
  notificationDisabledContainer: {
    backgroundColor: '#fff3cd',
    borderColor: '#ffeaa7',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
  },
  notificationDisabledTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#856404',
    marginBottom: 6,
  },
  notificationDisabledText: {
    fontSize: 12,
    color: '#856404',
    textAlign: 'center',
    marginBottom: 10,
    lineHeight: 16,
  },
  systemSettingsButton: {
    backgroundColor: '#00a2e8',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  systemSettingsButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
  },
  testNotificationContainer: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  testNotificationLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 8,
    fontWeight: '500',
  },
  testButtonRow: {
    flexDirection: 'row',
    gap: 8,
  },
  testNotificationButton: {
    backgroundColor: '#00a2e8',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    flex: 1,
  },
  testNotificationButtonText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '500',
    textAlign: 'center',
  },

  compactVolumeContainer: {
    marginTop: 8,
    paddingLeft: 28,
  },
  volumeLabel: {
    fontSize: 13,
    color: '#666',
    marginBottom: 6,
    fontWeight: '500',
  },
  volumeSliderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  volumeSlider: {
    flex: 1,
    height: 30,
    justifyContent: 'center',
  },
  volumeTrack: {
    height: 4,
    backgroundColor: '#E0E0E0',
    borderRadius: 2,
  },
  volumeFill: {
    height: '100%',
    backgroundColor: '#00a2e8',
    borderRadius: 2,
  },

  compactStatsSection: {
    marginVertical: 6,
  },
  compactStatsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  compactStatsTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
  },
  compactSegmentedControl: {
    flexDirection: 'row',
    backgroundColor: '#E8D5FF',
    borderRadius: 6,
    padding: 2,
  },
  compactSegmentButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 4,
  },
  segmentButtonActive: {
    backgroundColor: '#7C4DFF',
  },
  compactSegmentText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#7C4DFF',
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  compactStatsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#f8f9fa',
    borderRadius: 10,
    padding: 12,
  },
  compactStatItem: {
    alignItems: 'center',
    flex: 1,
  },
  compactStatItemFull: {
    alignItems: 'center',
    flex: 1,
  },
  compactStatValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#00a2e8',
    marginBottom: 2,
  },
  compactStatLabel: {
    fontSize: 11,
    color: '#666',
    textAlign: 'center',
    fontWeight: '500',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  compactModalContent: {
    backgroundColor: 'white',
    borderRadius: 12,
    margin: 20,
    width: '85%',
    maxWidth: 350,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  closeButton: {
    padding: 4,
  },
  closeButtonText: {
    fontSize: 16,
    color: '#666',
  },
  compactFormContainer: {
    padding: 16,
  },
  compactInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 6,
    padding: 10,
    fontSize: 15,
    marginBottom: 10,
    backgroundColor: '#f9f9f9',
  },
  inputError: {
    borderColor: '#ff4444',
    borderWidth: 2,
  },
  characterCount: {
    fontSize: 11,
    color: '#999',
    textAlign: 'right',
    marginBottom: 8,
  },
  validationError: {
    fontSize: 11,
    color: '#ff4444',
    marginBottom: 8,
  },
  errorText: {
    fontSize: 11,
    color: '#ff4444',
    marginBottom: 8,
    fontWeight: '500',
  },
  cooldownText: {
    fontSize: 11,
    color: '#ff6600',
    fontWeight: '500',
    marginBottom: 8,
  },
  compactSaveButton: {
    backgroundColor: '#00a2e8',
    padding: 12,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 4,
  },
  saveButtonDisabled: {
    backgroundColor: '#ccc',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },

  deleteModalContent: {
    backgroundColor: 'white',
    borderRadius: 12,
    margin: 20,
    width: '90%',
    maxWidth: 400,
  },
  deleteModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#dc3545',
  },
  deleteWarning: {
    backgroundColor: '#fff3cd',
    borderColor: '#ffeaa7',
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
  },
  deleteWarningIcon: {
    fontSize: 24,
    textAlign: 'center',
    marginBottom: 8,
  },
  deleteWarningTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#856404',
    textAlign: 'center',
    marginBottom: 8,
  },
  deleteWarningText: {
    fontSize: 14,
    color: '#856404',
    marginBottom: 8,
    fontWeight: '500',
  },
  deleteWarningItem: {
    fontSize: 13,
    color: '#856404',
    marginBottom: 4,
    marginLeft: 8,
  },
  subscriptionWarning: {
    marginTop: 8,
    fontStyle: 'italic',
    fontSize: 13,
  },
  deletePasswordLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  deleteConfirmLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    marginTop: 8,
  },
  deleteButton: {
    backgroundColor: '#dc3545',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 16,
  },
  deleteButtonDisabled: {
    backgroundColor: '#ccc',
  },
  deleteButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  cancelDeleteButton: {
    alignItems: 'center',
    marginTop: 12,
    padding: 8,
  },
  cancelDeleteText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '500',
  },

  restoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8f9fa',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  restoreButtonLoading: {
    backgroundColor: '#f0f0f0',
    borderColor: '#ccc',
  },
  restoreIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  restoreButtonText: {
    color: '#666',
    fontSize: 13,
    fontWeight: '500',
  },
  restoreButtonTextLoading: {
    color: '#999',
  },

  divider: {
    height: 1,
    backgroundColor: '#E5E5E5',
    marginVertical: 12,
  },

  footer: {
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E5E5',
  },
  footerTop: {
    alignItems: 'center',
    marginBottom: 8,
  },
  footerText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  version: {
    fontSize: 11,
    color: '#999',
    marginTop: 3,
  },
  trueNumbersIndicator: {
    fontSize: 10,
    color: '#e74c3c',
    marginTop: 2,
    fontWeight: '500',
  },
  deleteAccountButton: {
    marginTop: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#dc3545',
  },
  deleteAccountText: {
    color: '#dc3545',
    fontSize: 12,
    fontWeight: '600',
  },
  loadingText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },

  motivationalHeader: {
    backgroundColor: '#e8f4fd',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#00a2e8',
    marginBottom: 16,
  },
  motivationalText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#00a2e8',
    textAlign: 'center',
  },

  comingSoonText: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
  },

  privacyPolicyButton: {
    alignSelf: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 8,
    marginBottom: 8,
  },
  privacyPolicyText: {
    fontSize: 12,
    color: '#666',
    textDecorationLine: 'underline',
  },
});

export { SettingsContext, SettingsProvider, useSettings };
export default SettingsContent;
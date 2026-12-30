import React, { createContext, useState, useEffect, useContext, useRef } from 'react';
import { Alert, Platform } from 'react-native';
import { 
  signInAnonymously, 
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  deleteUser,
  reauthenticateWithCredential,
  EmailAuthProvider
} from 'firebase/auth';
import { 
  ref, 
  set, 
  onValue, 
  remove, 
  update, 
  onDisconnect, 
  serverTimestamp,
  get,
  push,
  increment
} from 'firebase/database';
import { auth, database } from '../../config/firebaseConfig';
import AsyncStorage from '@react-native-async-storage/async-storage';
import XPLevelingService from '../../config/XPLevelingService';
import { achievementTracker } from '../AchievementTracker';
import { notificationManager } from '../../config/NotificationManager';
import revenueCatManager from '../RevenueCatManager';

const FirebaseContext = createContext();

const DEVICE_PLAYER_ID_KEY = '@triviadare_device_player_id_v1';
const TAG = '[TD_MP_DIAG]';

const diagLog = (event, payload = {}) => {
  if (!__DEV__) return;
  try {
    console.log(TAG, event, JSON.stringify({ ts: Date.now(), ...payload }));
  } catch {
    console.log(TAG, event, payload);
  }
};

const createRandomPlayerId = () =>
  `plr_${Platform.OS}_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 8)}`;

const isLiveTvRoomData = (roomData) =>
  Boolean(roomData && (roomData.roomType === 'live_tv' || roomData.isLiveTvRoom === true));

// Normalize array-shaped or object-shaped achievement records into a valid RTDB map
const normalizeAchievementsMap = (rawAchievements) => {
  const map = {};
  if (!rawAchievements) return map;

  if (Array.isArray(rawAchievements)) {
    rawAchievements.forEach((item) => {
      if (item && item.unlocked && typeof item.id === 'string' && !/^\d+$/.test(item.id)) {
        map[item.id] = {
          unlockedDate: typeof item.unlockedDate === 'string' ? item.unlockedDate : new Date().toISOString(),
        };
      }
    });
    return map;
  }

  if (typeof rawAchievements === 'object') {
    Object.entries(rawAchievements).forEach(([key, val]) => {
      if (!key || /^\d+$/.test(key) || !val || typeof val !== 'object') return;
      if (val.unlocked === false) return;
      map[key] = {
        unlockedDate: typeof val.unlockedDate === 'string' ? val.unlockedDate : new Date().toISOString(),
      };
    });
  }

  return map;
};

export const FirebaseProvider = ({ children }) => {
  // Core Firebase State
  const [user, setUser] = useState(null);
  const [playerId, setPlayerId] = useState(() => createRandomPlayerId());
  const [isLoading, setIsLoading] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const [currentRoom, setCurrentRoom] = useState(null);
  const [players, setPlayers] = useState({});
  const [gameState, setGameState] = useState(null);
  const [error, setError] = useState(null);
  const [globalDare, setGlobalDare] = useState(null);
  const [dareVotes, setDareVotes] = useState({});

  const playerIdRef = useRef(playerId);
  const currentRoomRef = useRef(null);
  const leavingRoomRef = useRef(false);

  // User Authentication State
  const [userProfile, setUserProfile] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [emailAuthInProgress, setEmailAuthInProgress] = useState(false);

  // Friends State
  const [friends, setFriends] = useState([]);
  const [friendRequests, setFriendRequests] = useState([]);
  const [friendsLoading, setFriendsLoading] = useState(true);

  // v1.1 Entitlements State
  const [unlockedPacks, setUnlockedPacks] = useState([]);
  const [legacyMigratedAt, setLegacyMigratedAt] = useState(null);

  useEffect(() => {
    currentRoomRef.current = currentRoom;
  }, [currentRoom]);

  // Ensure each physical device / simulator has a persistent unique playerId
  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(DEVICE_PLAYER_ID_KEY)
      .then((storedId) => {
        if (!mounted) return;
        if (storedId && storedId.startsWith('plr_')) {
          playerIdRef.current = storedId;
          setPlayerId(storedId);
        } else {
          const freshId = createRandomPlayerId();
          playerIdRef.current = freshId;
          setPlayerId(freshId);
          AsyncStorage.setItem(DEVICE_PLAYER_ID_KEY, freshId).catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const getActivePlayerId = async () => {
    if (playerIdRef.current) return playerIdRef.current;
    try {
      const stored = await AsyncStorage.getItem(DEVICE_PLAYER_ID_KEY);
      if (stored) {
        playerIdRef.current = stored;
        setPlayerId(stored);
        return stored;
      }
    } catch {}
    const fresh = createRandomPlayerId();
    playerIdRef.current = fresh;
    setPlayerId(fresh);
    AsyncStorage.setItem(DEVICE_PLAYER_ID_KEY, fresh).catch(() => {});
    return fresh;
  };

  // v1.1 Subscribe to canonical unlockedPacks & run one-time legacy RC migration
  useEffect(() => {
    if (!user || user.isAnonymous) {
      setUnlockedPacks([]);
      setLegacyMigratedAt(null);
      return;
    }

    const uid = user.uid;
    const unlockedRef = ref(database, `users/${uid}/unlockedPacks`);
    const migratedRef = ref(database, `users/${uid}/legacyMigratedAt`);

    const unsubUnlocked = onValue(unlockedRef, (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val();
        const list = Array.isArray(val)
          ? val.filter(Boolean)
          : Object.keys(val).filter((k) => val[k] === true);
        setUnlockedPacks(list);
      } else {
        setUnlockedPacks([]);
      }
    });

    const unsubMigrated = onValue(migratedRef, (snapshot) => {
      setLegacyMigratedAt(snapshot.exists() ? snapshot.val() : null);
    });

    const runLegacyMigration = async () => {
      try {
        await revenueCatManager.initialize(uid);
        const snap = await get(migratedRef);
        if (snap.exists() && snap.val()) return;

        const legacyPackIds = await revenueCatManager.getLegacyEntitlementPackIds();
        const userUpdates = {
          legacyMigratedAt: new Date().toISOString(),
        };
        legacyPackIds.forEach((packId) => {
          userUpdates[`unlockedPacks/${packId}`] = true;
        });
        await update(ref(database, `users/${uid}`), userUpdates);
      } catch {
        // Non-blocking — will retry on next launch
      }
    };
    runLegacyMigration();

    return () => {
      unsubUnlocked();
      unsubMigrated();
    };
  }, [user]);

  // v1.1 Grant an unlocked pack (direct write in __DEV__ mock mode; Cloud Function in production)
  const grantUnlockedPack = async ({ packId, productId, store, transactionId, verifiedVia }) => {
    if (!user || user.isAnonymous) {
      return { success: false, error: 'You must be signed in to unlock packs.' };
    }

    try {
      if (__DEV__ && verifiedVia === 'dev_mock') {
        const userUpdates = {
          [`unlockedPacks/${packId}`]: true,
          [`purchases/${transactionId}`]: {
            packId,
            productId,
            store,
            purchasedAt: new Date().toISOString(),
            verifiedVia,
          },
        };
        await update(ref(database, `users/${user.uid}`), userUpdates);
        return { success: true };
      }

      const idToken = await user.getIdToken();
      const FUNCTION_URL =
        'https://us-central1-triviadare-92612.cloudfunctions.net/verifyAndGrantPackPurchase';
      const res = await fetch(FUNCTION_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ packId, productId, store, transactionId }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, error: data.error || 'Verification failed' };
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  // Utility Functions
  const getCurrentWeekStart = () => {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const daysSinceSunday = dayOfWeek === 0 ? 0 : dayOfWeek;
    
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - daysSinceSunday);
    weekStart.setHours(0, 0, 0, 0);
    
    return weekStart;
  };

  const getWeekKey = (date = null) => {
    const now = date ? new Date(date) : new Date();
    const dayOfWeek = now.getDay();
    const daysSinceSunday = dayOfWeek === 0 ? 0 : dayOfWeek;
    
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - daysSinceSunday);
    weekStart.setHours(0, 0, 0, 0);
    
    return weekStart.toISOString().split('T')[0];
  };

  // Weekly Stats Management
  const updateWeeklyStats = async (userId, newScore) => {
    if (!userId || typeof newScore !== 'number' || newScore < 0) {
      return;
    }

    try {
      const currentWeekKey = getWeekKey();
      const weeklyStatsRef = ref(database, `users/${userId}/weeklyStats`);
      const snapshot = await get(weeklyStatsRef);
      
      let weeklyData = snapshot.exists() ? snapshot.val() : {};
      let currentWeek = weeklyData.currentWeek || {
        totalScore: 0,
        gamesPlayed: 0,
        weekStart: currentWeekKey
      };

      if (currentWeek.weekStart !== currentWeekKey) {
        const bestWeek = weeklyData.bestWeekEver || { totalScore: 0, gamesPlayed: 0, weekAchieved: '' };
        
        if (currentWeek.totalScore > bestWeek.totalScore) {
          weeklyData.bestWeekEver = {
            totalScore: currentWeek.totalScore,
            gamesPlayed: currentWeek.gamesPlayed,
            weekAchieved: currentWeek.weekStart
          };
        }

        currentWeek = {
          totalScore: 0,
          gamesPlayed: 0,
          weekStart: currentWeekKey
        };
      }

      currentWeek.totalScore += newScore;
      currentWeek.gamesPlayed += 1;

      const updates = {
        currentWeek: currentWeek
      };

      if (weeklyData.bestWeekEver) {
        updates.bestWeekEver = weeklyData.bestWeekEver;
      }

      await update(weeklyStatsRef, updates);

    } catch (error) {
      // Silent fail
    }
  };

  // Achievement Management
  const syncAchievementToFirebase = async (achievementId) => {
    const activeUser = auth.currentUser || user;
    if (!activeUser || activeUser.isAnonymous) return;
    if (!achievementId || typeof achievementId !== 'string' || /^\d+$/.test(achievementId)) return;
    
    try {
      const achievementRef = ref(database, `users/${activeUser.uid}/achievements/${achievementId}`);
      await set(achievementRef, {
        unlockedDate: new Date().toISOString()
      });
    } catch (error) {
      // Silent fail
    }
  };

  const syncAchievementsOnLogin = async (authUserOverride = null) => {
    const activeUser = authUserOverride || auth.currentUser || user;
    if (!activeUser || activeUser.isAnonymous) return;

    try {
      const { loadAchievements } = require('../AchievementModal');
      
      const localRaw = await loadAchievements({
        user: activeUser,
        database,
        isAuthenticated: true,
      });
      const localMap = normalizeAchievementsMap(localRaw);
      
      const firebaseRef = ref(database, `users/${activeUser.uid}/achievements`);
      const firebaseSnapshot = await get(firebaseRef);
      const firebaseRaw = firebaseSnapshot.exists() ? firebaseSnapshot.val() : {};
      const firebaseMap = normalizeAchievementsMap(firebaseRaw);
      
      const achievementUpdates = {};
      
      Object.keys(localMap).forEach(achievementId => {
        if (!firebaseMap[achievementId]) {
          achievementUpdates[achievementId] = {
            unlockedDate: localMap[achievementId].unlockedDate || new Date().toISOString()
          };
        }
      });
      
      if (Object.keys(achievementUpdates).length > 0) {
        await update(firebaseRef, achievementUpdates);
      }
      
      await achievementTracker.initializeWithFirebase({
        user: activeUser,
        database,
        isAuthenticated: true,
      });
      
    } catch (error) {
      // Silent fail
    }
  };

  const checkUnsyncedAchievements = async (authUserOverride = null) => {
    const activeUser = authUserOverride || auth.currentUser || user;
    if (!activeUser || activeUser.isAnonymous) return;
    
    try {
      const localAchievementsStr = await AsyncStorage.getItem('achievements');
      if (!localAchievementsStr) return;
      
      const localParsed = JSON.parse(localAchievementsStr);
      const localMap = normalizeAchievementsMap(localParsed);
      const firebaseRef = ref(database, `users/${activeUser.uid}/achievements`);
      const firebaseSnapshot = await get(firebaseRef);
      const firebaseRaw = firebaseSnapshot.exists() ? firebaseSnapshot.val() : {};
      const firebaseMap = normalizeAchievementsMap(firebaseRaw);
      
      const unsyncedAchievements = Object.keys(localMap).filter(
        id => !firebaseMap[id]
      );
      
      for (const achievementId of unsyncedAchievements) {
        await syncAchievementToFirebase(achievementId);
      }
    } catch (error) {
      // Silent fail
    }
  };

  const initializeUserAchievements = async (authUserOverride = null) => {
    const activeUser = authUserOverride || auth.currentUser || user;
    if (!activeUser || activeUser.isAnonymous) return;

    try {
      await syncAchievementsOnLogin(activeUser);
      await checkUnsyncedAchievements(activeUser);
    } catch (error) {
      // Silent fail
    }
  };

  const cleanupAchievementsOnSignOut = async () => {
    try {
      const { achievementTracker } = require('../AchievementTracker');
      await achievementTracker.clearFirebaseState();
    } catch (error) {
      // Silent fail
    }
  };

  const getAchievementTracker = () => {
    const { achievementTracker } = require('../AchievementTracker');
    return achievementTracker;
  };

  // User Profile Management
  const generateUniqueUsername = async (baseUsername, providedEmail = null) => {
    try {
      let cleanUsername = baseUsername
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .substring(0, 12);

      if (cleanUsername.length < 3) {
        if (providedEmail) {
          cleanUsername = providedEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 12);
        }
        if (cleanUsername.length < 3) {
          cleanUsername = 'user';
        }
      }

      let finalUsername = cleanUsername;
      let counter = 1;
      
      while (true) {
        const isAvailable = await checkUsernameAvailability(finalUsername);
        if (isAvailable) break;
        finalUsername = `${cleanUsername}${counter}`;
        counter++;
        if (counter > 999) {
          finalUsername = `${cleanUsername}${Date.now().toString().slice(-3)}`;
          break;
        }
      }

      return finalUsername;
    } catch (error) {
      return `user${Date.now().toString().slice(-6)}`;
    }
  };

  // Notification Management
  const registerDeviceToken = async (token) => {
    if (!user || user.isAnonymous) return { success: false, error: 'User not authenticated' };
    
    try {
      const tokenRef = ref(database, `users/${user.uid}/deviceToken`);
      await set(tokenRef, {
        token,
        platform: Platform.OS,
        updatedAt: new Date().toISOString()
      });
      
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const updateNotificationPreferences = async (preferences) => {
    if (!user || user.isAnonymous) return { success: false, error: 'User not authenticated' };
    
    try {
      const prefsRef = ref(database, `users/${user.uid}/notificationPreferences`);
      await set(prefsRef, {
        ...preferences,
        updatedAt: new Date().toISOString()
      });
      
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  // Authentication Methods
  const backupAuthInfo = async (email, userId, provider) => {
    try {
      await AsyncStorage.multiSet([
        ['triviaDare_auth_email', email],
        ['triviaDare_auth_userId', userId],
        ['triviaDare_auth_provider', provider],
        ['triviaDare_auth_timestamp', Date.now().toString()]
      ]);
    } catch (storageError) {
      // Silent fail
    }
  };

  const reauthenticateUser = async (password = null) => {
    if (!user) {
      throw new Error('No user signed in');
    }

    try {
      const providerData = user.providerData[0];
      
      if (!providerData) {
        throw new Error('Unable to determine sign-in provider');
      }

      let credential;
      switch (providerData.providerId) {
        case 'password':
          if (!password) {
            throw new Error('Password required for re-authentication');
          }
          credential = EmailAuthProvider.credential(user.email, password);
          break;

        default:
          throw new Error(`Re-authentication not supported for provider: ${providerData.providerId}`);
      }

      await reauthenticateWithCredential(user, credential);
      return { success: true };

    } catch (error) {
      let errorMessage = 'Re-authentication failed. Please try again.';
      
      if (error.code === 'auth/wrong-password') {
        errorMessage = 'Incorrect password.';
      } else if (error.code === 'auth/too-many-requests') {
        errorMessage = 'Too many attempts. Please try again later.';
      } else if (error.message.includes('Password required')) {
        errorMessage = error.message;
      }
      
      return { success: false, error: errorMessage };
    }
  };

  const deleteUserAccount = async (password = null) => {
    if (!user || user.isAnonymous) {
      return { success: false, error: 'No authenticated user to delete' };
    }

    try {
      const reauth = await reauthenticateUser(password);
      if (!reauth.success) {
        return reauth;
      }

      await cleanupAchievementsOnSignOut();

      const userRef = ref(database, `users/${user.uid}`);
      await remove(userRef);

      await deleteUser(user);

      setUser(null);
      setUserProfile(null);
      setIsAuthenticated(false);
      setUnlockedPacks([]);
      setLegacyMigratedAt(null);
      currentRoomRef.current = null;
      setCurrentRoom(null);
      setGameState(null);
      setPlayers({});
      setFriends([]);
      setFriendRequests([]);

      await AsyncStorage.multiRemove([
        'triviaDare_auth_email',
        'triviaDare_auth_userId',
        'triviaDare_auth_provider',
        'triviaDare_auth_timestamp'
      ]);

      return { success: true };

    } catch (error) {
      let errorMessage = 'Failed to delete account. Please try again.';
      
      if (error.code === 'auth/requires-recent-login') {
        errorMessage = 'Please sign in again and try deleting your account immediately.';
      } else if (error.code === 'auth/network-request-failed') {
        errorMessage = 'Network error. Please check your connection and try again.';
      }
      
      return { success: false, error: errorMessage };
    }
  };

  const isValidEmail = (input) => {
    const emailRegex = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
    return emailRegex.test(input);
  };

  const resolveEmailFromUsername = async (usernameInput) => {
    const target = (usernameInput || '').trim().toLowerCase();
    if (!target) return null;

    try {
      const searchSnap = await get(ref(database, 'userSearch'));
      if (!searchSnap.exists()) return null;

      const entries = searchSnap.val() || {};
      const matchEntry = Object.entries(entries).find(
        ([, data]) => data?.username && data.username.toLowerCase() === target
      );

      if (!matchEntry) return null;

      const [matchedUid, matchedData] = matchEntry;
      if (matchedData?.searchableEmail && isValidEmail(matchedData.searchableEmail)) {
        return matchedData.searchableEmail.trim().toLowerCase();
      }

      const emailSnap = await get(ref(database, `userSearch/${matchedUid}/searchableEmail`));
      if (emailSnap.exists() && isValidEmail(emailSnap.val())) {
        return emailSnap.val().trim().toLowerCase();
      }

      return null;
    } catch {
      return null;
    }
  };

  const loadUserProfile = async (userId, authUserOverride = null) => {
    try {
      const userRef = ref(database, `users/${userId}`);
      const snapshot = await get(userRef);
      
      if (snapshot.exists()) {
        const userData = snapshot.val();
        const nowIso = new Date().toISOString();
        const profileUpdates = {};
        
        if (!userData.profile?.nickname) {
          const defaultNickname = userData.username || 'User';
          profileUpdates['profile/nickname'] = defaultNickname;
          profileUpdates['profile/nicknameSetAt'] = nowIso;
          profileUpdates['profile/nicknameChangeCount'] = 0;
          profileUpdates['profile/lastNicknameChange'] = null;
          profileUpdates['profile/defaultNickname'] = defaultNickname;

          userData.profile = {
            ...userData.profile,
            nickname: defaultNickname,
            nicknameSetAt: nowIso,
            nicknameChangeCount: 0,
            lastNicknameChange: null,
            defaultNickname: defaultNickname
          };
        }

        if (userData.profile && (userData.profile.weeklyXP === undefined || userData.profile.weeklyStartLevel === undefined)) {
          profileUpdates['profile/weeklyXP'] = userData.profile.weeklyXP || 0;
          profileUpdates['profile/weeklyStartLevel'] = userData.profile.weeklyStartLevel || userData.profile.currentLevel || 1;
          profileUpdates['profile/lastWeeklyReset'] = userData.profile.lastWeeklyReset || nowIso;

          userData.profile = {
            ...userData.profile,
            weeklyXP: userData.profile.weeklyXP || 0,
            weeklyStartLevel: userData.profile.weeklyStartLevel || userData.profile.currentLevel || 1,
            lastWeeklyReset: userData.profile.lastWeeklyReset || nowIso
          };
        }

        if (Object.keys(profileUpdates).length > 0) {
          await update(userRef, profileUpdates);
        }
        
        setUserProfile(userData);
        setIsAuthenticated(true);
        
        await updateUserSearchIndex(userData, authUserOverride || auth.currentUser || user);
      } else {
        const activeUser = authUserOverride || auth.currentUser || user;
        if (activeUser && !activeUser.isAnonymous) {
          const fallbackUsername =
            (activeUser.email ? activeUser.email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '').slice(0, 20) : '') ||
            'PlayerUser';
          setUserProfile({
            username: fallbackUsername,
            email: activeUser.email || '',
            profile: {
              nickname: fallbackUsername,
              totalXP: 0,
              currentLevel: 1,
            },
            stats: {
              totalGamesPlayed: 0,
            },
          });
          setIsAuthenticated(true);
        }
      }
    } catch (error) {
      const activeUser = authUserOverride || auth.currentUser || user;
      if (activeUser && !activeUser.isAnonymous) {
        setIsAuthenticated(true);
      }
    }
  };

  const checkUsernameAvailability = async (username) => {
    try {
      const userSearchRef = ref(database, 'userSearch');
      const snapshot = await get(userSearchRef);
      
      if (snapshot.exists()) {
        const users = snapshot.val();
        const existingUser = Object.values(users).find(
          (u) => u.username && u.username.toLowerCase() === username.toLowerCase()
        );
        return !existingUser;
      }

      return true;
    } catch (error) {
      return true;
    }
  };

  const signUpWithEmailAtomic = async (email, password, username) => {
    try {
      setEmailAuthInProgress(true);
      
      const normalizedEmail = (email || '').trim().toLowerCase();
      if (!normalizedEmail || !password || !username) {
        throw new Error('Please fill in all fields');
      }
      
      if (username.length < 3 || username.length > 20) {
        throw new Error('Username must be between 3-20 characters');
      }
      
      if (username.toLowerCase() === 'player') {
        throw new Error('Username "Player" is not allowed');
      }
      
      const isAvailable = await checkUsernameAvailability(username);
      if (!isAvailable) {
        throw new Error('Username already taken');
      }

      let authUser = null;
      let profileCreated = false;
      let searchIndexCreated = false;

      try {
        const userCredential = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
        authUser = userCredential.user;

        const profileSuccess = await createUserProfileAtomic(authUser.uid, { 
          username, 
          email: normalizedEmail, 
          provider: 'email',
          displayName: username 
        });
        
        if (!profileSuccess) {
          throw new Error('Failed to create user profile in database');
        }
        profileCreated = true;

        const searchIndexSuccess = await createUserSearchIndex(authUser.uid, {
          username,
          email: normalizedEmail,
          displayName: username,
          level: 1
        });
        
        if (!searchIndexSuccess) {
          throw new Error('Failed to create user search index');
        }
        searchIndexCreated = true;

        await Promise.allSettled([
          initializeUserAchievements(authUser),
          backupAuthInfo(normalizedEmail, authUser.uid, 'email')
        ]);

        return { success: true };

      } catch (profileError) {
        if (authUser) {
          try {
            await deleteUser(authUser);
          } catch (deleteError) {
            try {
              const cleanupRef = ref(database, `system/failedAccountCleanup/${authUser.uid}`);
              await set(cleanupRef, {
                userId: authUser.uid,
                email: normalizedEmail,
                username: username,
                error: deleteError.message,
                timestamp: new Date().toISOString(),
                profileCreated: profileCreated,
                searchIndexCreated: searchIndexCreated
              });
            } catch (logError) {
              // Silent fail
            }
            
            throw new Error('Account creation failed and cleanup failed. Please contact support.');
          }
        }
        
        throw profileError;
      }

    } catch (error) {
      let errorMessage = error.message;
      if (error.code === 'auth/network-request-failed') {
        errorMessage = 'Network connection failed. Please check your internet connection and try again.';
      } else if (error.code === 'auth/email-already-in-use') {
        errorMessage = 'An account with this email already exists.';
      } else if (error.code === 'auth/weak-password') {
        errorMessage = 'Password should be at least 6 characters.';
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = 'Please enter a valid email address.';
      }
      
      return { success: false, error: errorMessage };
    } finally {
      setEmailAuthInProgress(false);
    }
  };

  const createUserProfileAtomic = async (userId, userData) => {
    const TIMEOUT_MS = 10000;

    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Database write timeout after 10 seconds')), TIMEOUT_MS);
    });

    const createProfilePromise = async () => {
      const userRef = ref(database, `users/${userId}`);
      
      const now = new Date().toISOString();
      const defaultNickname = userData.username || 'User';
      
      const profileData = {
        username: userData.username,
        email: userData.email,
        createdAt: now,
        
        profile: {
          nickname: defaultNickname,
          defaultNickname: defaultNickname,
          nicknameSetAt: now,
          nicknameChangeCount: 0,
          lastNicknameChange: null,
          totalXP: 0,
          currentLevel: 1,
          xpToNextLevel: 100,
          joinedDate: now,
          provider: userData.provider || 'email',
          displayName: userData.displayName || userData.username,
          lastActive: now,
          weeklyXP: 0,
          weeklyStartLevel: 1,
          lastWeeklyReset: now
        },
        
        stats: {
          totalGamesPlayed: 0,
          totalScore: 0,
          averageScore: 0,
          perfectGames: 0,
          challengesSent: 0,
          challengesWon: 0
        }
      };
      
      await set(userRef, profileData);
      
      setUserProfile(profileData);
      setIsAuthenticated(true);
      
      return true;
    };

    try {
      await Promise.race([createProfilePromise(), timeoutPromise]);
      return true;
    } catch (error) {
      return false;
    }
  };

  const createUserSearchIndex = async (userId, userData) => {
    const TIMEOUT_MS = 5000;

    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Search index timeout')), TIMEOUT_MS);
    });

    const createIndexPromise = async () => {
      const searchRef = ref(database, `userSearch/${userId}`);
      const searchData = {
        username: userData.username,
        searchableEmail: userData.email.toLowerCase(),
        displayName: userData.displayName || userData.username,
        level: userData.level || 1,
        lastActive: new Date().toISOString(),
        isPublic: true
      };
      
      await set(searchRef, searchData);
      return true;
    };

    try {
      await Promise.race([createIndexPromise(), timeoutPromise]);
      return true;
    } catch (error) {
      return false;
    }
  };

  const signUpWithEmail = signUpWithEmailAtomic;

  const signInWithUsernameOrEmail = async (usernameOrEmail, password) => {
    try {
      setEmailAuthInProgress(true);
      
      const rawInput = (usernameOrEmail || '').trim();
      if (!rawInput || !password) {
        throw new Error('Please enter your username or email and password.');
      }

      let email = rawInput.toLowerCase();

      if (!isValidEmail(email)) {
        if (!auth.currentUser) {
          try {
            await signInAnonymously(auth);
          } catch {
            // Continue and attempt lookup anyway
          }
        }

        const resolvedEmail = await resolveEmailFromUsername(rawInput);
        if (!resolvedEmail) {
          throw new Error('Username not found. Try signing in with your email address.');
        }
        email = resolvedEmail;
      }
      
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const authedUser = userCredential.user;
      setUser(authedUser);
      setIsConnected(true);
      setIsAuthenticated(true);
      setError(null);

      await loadUserProfile(authedUser.uid, authedUser);
      await initializeUserAchievements(authedUser);
      await backupAuthInfo(email, authedUser.uid, 'email');
      
      return { success: true };
    } catch (error) {
      let errorMessage = error.message;
      if (error.code === 'auth/network-request-failed') {
        errorMessage = 'Network connection failed. Please check your internet connection and try again.';
      } else if (error.code === 'auth/user-not-found') {
        errorMessage = 'Account not found. Please check your username/email or create an account.';
      } else if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
        errorMessage = 'Incorrect username/email or password. Please try again.';
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = 'Invalid email format.';
      } else if (error.code === 'auth/user-disabled') {
        errorMessage = 'This account has been disabled.';
      }
      
      return { success: false, error: errorMessage };
    } finally {
      setEmailAuthInProgress(false);
    }
  };

  const signOutUser = async (staySignedOut = false) => {
    try {
      await cleanupAchievementsOnSignOut();

      await signOut(auth);
      setUserProfile(null);
      setIsAuthenticated(false);
      setUnlockedPacks([]);
      setLegacyMigratedAt(null);
      setFriends([]);
      setFriendRequests([]);
      
      await AsyncStorage.multiRemove([
        'triviaDare_auth_email',
        'triviaDare_auth_userId',
        'triviaDare_auth_provider',
        'triviaDare_auth_timestamp'
      ]);
      
      if (!staySignedOut) {
        setTimeout(async () => {
          try {
            await signInAnonymously(auth);
          } catch (error) {
            // Silent fail
          }
        }, 500);
      }
      
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const resetPasswordByUsername = async (usernameOrEmail) => {
    try {
      const rawInput = (usernameOrEmail || '').trim();
      if (!rawInput) {
        throw new Error('Please enter your username or email address.');
      }

      let email = rawInput.toLowerCase();
      if (!isValidEmail(email)) {
        if (!auth.currentUser) {
          try {
            await signInAnonymously(auth);
          } catch {
            // Continue and attempt lookup anyway
          }
        }
        const resolvedEmail = await resolveEmailFromUsername(rawInput);
        if (!resolvedEmail) {
          throw new Error('Username not found. Please enter the email address associated with your account.');
        }
        email = resolvedEmail;
      }
      
      await sendPasswordResetEmail(auth, email);
      return { 
        success: true, 
        message: `Password reset email sent to ${email}. Please check your inbox.` 
      };
    } catch (error) {
      let errorMessage = error.message;
      if (error.code === 'auth/network-request-failed') {
        errorMessage = 'Network connection failed. Please check your internet connection and try again.';
      } else if (error.code === 'auth/user-not-found') {
        errorMessage = 'No account found with this username or email address.';
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = 'Invalid email format.';
      }
      
      return { success: false, error: errorMessage };
    }
  };

  // XP Management
  const awardXP = async (xpAmount, reason = 'Weekly Challenge') => {
    if (!user?.uid) {
      return { success: false, error: 'User not authenticated' };
    }

    try {
      const userRef = ref(database, `users/${user.uid}/profile`);
      const userSnapshot = await get(userRef);
      
      if (!userSnapshot.exists()) {
        return { success: false, error: 'User profile not found' };
      }

      const currentProfile = userSnapshot.val();
      const currentTotalXP = currentProfile.totalXP || 0;
      const currentWeeklyXP = currentProfile.weeklyXP || 0;
      const newTotalXP = currentTotalXP + xpAmount;
      const newWeeklyXP = currentWeeklyXP + xpAmount;

      const levelData = XPLevelingService.calculateLevel(newTotalXP);

      const updates = {
        totalXP: newTotalXP,
        weeklyXP: newWeeklyXP,
        currentLevel: levelData.currentLevel,
        lastXPUpdate: Date.now(),
      };

      await update(userRef, updates);

      const transactionRef = push(ref(database, `users/${user.uid}/xpTransactions`));
      await set(transactionRef, {
        amount: xpAmount,
        reason,
        timestamp: Date.now(),
        totalXPAfter: newTotalXP,
        weeklyXPAfter: newWeeklyXP,
      });

      return { 
        success: true, 
        newTotalXP,
        newWeeklyXP,
        newLevel: levelData.currentLevel,
        leveledUp: levelData.currentLevel > (currentProfile.currentLevel || 1)
      };

    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const markWeeklyChallengeCompleted = async (challengeId, weekNumber, xpAwarded) => {
    if (!user?.uid) {
      return { success: false, error: 'User not authenticated' };
    }

    try {
      const completionRef = ref(
        database, 
        `users/${user.uid}/weeklyChallenges/${weekNumber}/${challengeId}`
      );
      
      await set(completionRef, {
        challengeId,
        weekNumber,
        completedAt: Date.now(),
        xpAwarded,
      });

      const statsRef = ref(database, `users/${user.uid}/challengeStats`);
      const statsSnapshot = await get(statsRef);
      const currentStats = statsSnapshot.exists() ? statsSnapshot.val() : {};

      const newStats = {
        totalCompleted: (currentStats.totalCompleted || 0) + 1,
        totalXPFromChallenges: (currentStats.totalXPFromChallenges || 0) + xpAwarded,
        lastCompletedWeek: weekNumber,
        lastCompletedChallenge: challengeId,
      };

      const previousWeek = weekNumber - 1;
      const previousCompletionRef = ref(
        database, 
        `users/${user.uid}/weeklyChallenges/${previousWeek}`
      );
      const previousSnapshot = await get(previousCompletionRef);
      
      if (previousSnapshot.exists()) {
        newStats.currentStreak = (currentStats.currentStreak || 0) + 1;
      } else {
        newStats.currentStreak = 1;
      }
      
      newStats.longestStreak = Math.max(
        newStats.currentStreak,
        currentStats.longestStreak || 0
      );

      await update(statsRef, newStats);

      return { success: true };

    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const getWeeklyChallengeCompletion = async (challengeId, weekNumber) => {
    if (!user?.uid) {
      return null;
    }

    try {
      const completionRef = ref(
        database, 
        `users/${user.uid}/weeklyChallenges/${weekNumber}/${challengeId}`
      );
      
      const snapshot = await get(completionRef);
      return snapshot.exists() ? snapshot.val() : null;

    } catch (error) {
      return null;
    }
  };

  const getWeeklyChallengeStats = async () => {
    if (!user?.uid) {
      return {
        totalCompleted: 0,
        currentStreak: 0,
        longestStreak: 0,
        totalXPFromChallenges: 0,
      };
    }

    try {
      const statsRef = ref(database, `users/${user.uid}/challengeStats`);
      const snapshot = await get(statsRef);
      
      if (snapshot.exists()) {
        return snapshot.val();
      }

      return {
        totalCompleted: 0,
        currentStreak: 0,
        longestStreak: 0,
        totalXPFromChallenges: 0,
      };

    } catch (error) {
      return {
        totalCompleted: 0,
        currentStreak: 0,
        longestStreak: 0,
        totalXPFromChallenges: 0,
      };
    }
  };

  const resetWeeklyXP = async () => {
    if (!user?.uid) {
      return { success: false, error: 'User not authenticated' };
    }

    try {
      const userRef = ref(database, `users/${user.uid}/profile`);
      const userSnapshot = await get(userRef);
      
      if (!userSnapshot.exists()) {
        return { success: false, error: 'User profile not found' };
      }

      const currentProfile = userSnapshot.val();
      
      const updates = {
        weeklyXP: 0,
        weeklyStartLevel: currentProfile.currentLevel || 1,
        lastWeeklyReset: Date.now(),
      };

      await update(userRef, updates);

      return { success: true };

    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const refreshUserProfile = async () => {
    if (!user?.uid) {
      return;
    }

    try {
      const userRef = ref(database, `users/${user.uid}`);
      const snapshot = await get(userRef);
      
      if (snapshot.exists()) {
        const userData = snapshot.val();
        setUserProfile(userData);
      }
    } catch (error) {
      // Silent fail
    }
  };

  const initializeWeeklyChallengeData = async (authUserOverride = null) => {
    const activeUser = authUserOverride || auth.currentUser || user;
    if (!activeUser?.uid || activeUser.isAnonymous) {
      return;
    }

    try {
      const userRef = ref(database, `users/${activeUser.uid}/profile`);
      const snapshot = await get(userRef);
      
      if (snapshot.exists()) {
        const profile = snapshot.val();
        
        const updates = {};
        
        if (profile.weeklyXP === undefined) {
          updates.weeklyXP = 0;
        }
        
        if (profile.weeklyStartLevel === undefined) {
          updates.weeklyStartLevel = profile.currentLevel || 1;
        }
        
        if (Object.keys(updates).length > 0) {
          await update(userRef, updates);
        }
      }
    } catch (error) {
      // Silent fail
    }
  };

  const incrementChallengesSent = async () => {
    if (!user?.uid) return;
    
    try {
      const statsRef = ref(database, `users/${user.uid}/stats/challengesSent`);
      await set(statsRef, increment(1));
    } catch (error) {
      // Silent fail
    }
  };

  const incrementChallengesWon = async () => {
    if (!user?.uid) return;
    
    try {
      const statsRef = ref(database, `users/${user.uid}/stats/challengesWon`);
      await set(statsRef, increment(1));
    } catch (error) {
      // Silent fail
    }
  };

  const incrementPerfectGames = async () => {
    return;
  };

  const incrementTotalGamesPlayed = async () => {
    if (!user?.uid) return;
    
    try {
      const statsRef = ref(database, `users/${user.uid}/stats/totalGamesPlayed`);
      await set(statsRef, increment(1));
    } catch (error) {
      // Silent fail
    }
  };

  const syncAchievementTrackerToFirebase = async () => {
    if (!user?.uid) {
      return { success: false, error: 'User not authenticated' };
    }

    try {
      await achievementTracker.loadStats();
      const achievementStats = await achievementTracker.getCurrentStats();
      
      const syncRef = ref(database, `users/${user.uid}/achievementTrackerSync`);
      const syncData = {
        lastSyncedAt: Date.now(),
        perfectGames: achievementStats.perfectGames,
        gamesPlayed: achievementStats.gamesPlayed,
        maxCorrectStreak: achievementStats.maxCorrectStreak,
        daresCompleted: achievementStats.daresCompleted,
      };
      
      await set(syncRef, syncData);
      
      return { success: true, syncData };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const getAchievementTrackerStats = async () => {
    try {
      await achievementTracker.loadStats();
      const stats = await achievementTracker.getCurrentStats();
      return { success: true, stats };
    } catch (error) {
      return { success: false, error: error.message, stats: null };
    }
  };

  const initializeAchievementTracker = async () => {
    try {
      await achievementTracker.loadStats();
      await achievementTracker.trackNewSession();
      
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  // Nickname Management
  const validateNickname = (nickname) => {
    if (!nickname || typeof nickname !== 'string') {
      return { isValid: false, error: 'Nickname is required' };
    }

    const trimmed = nickname.trim();
    if (trimmed.length < 3) {
      return { isValid: false, error: 'Nickname must be at least 3 characters' };
    }
    if (trimmed.length > 15) {
      return { isValid: false, error: 'Nickname must be 15 characters or less' };
    }

    const validPattern = /^[a-zA-Z0-9\s\-_\.]+$/;
    if (!validPattern.test(trimmed)) {
      return { isValid: false, error: 'Nickname can only contain letters, numbers, spaces, and basic symbols' };
    }

    const offensiveWords = ['admin', 'moderator', 'bot', 'system', 'null', 'undefined'];
    const lowerNickname = trimmed.toLowerCase();
    for (const word of offensiveWords) {
      if (lowerNickname.includes(word)) {
        return { isValid: false, error: 'This nickname is not allowed' };
      }
    }

    return { isValid: true };
  };

  const updateUserNickname = async (newNickname) => {
    if (!user || user.isAnonymous || !userProfile) {
      return { success: false, error: 'User not authenticated' };
    }

    const validation = validateNickname(newNickname);
    if (!validation.isValid) {
      return { success: false, error: validation.error };
    }

    const lastChange = userProfile.profile?.lastNicknameChange;
    if (lastChange) {
      const daysSinceLastChange = (Date.now() - new Date(lastChange).getTime()) / (1000 * 60 * 60 * 24);
      if (daysSinceLastChange < 30) {
        const daysRemaining = Math.ceil(30 - daysSinceLastChange);
        return { 
          success: false, 
          error: `You can change your nickname again in ${daysRemaining} days` 
        };
      }
    }

    try {
      const nowIso = new Date().toISOString();
      const nextCount = (userProfile.profile?.nicknameChangeCount || 0) + 1;
      const profileUpdates = {
        'profile/nickname': newNickname.trim(),
        'profile/nicknameSetAt': nowIso,
        'profile/lastNicknameChange': nowIso,
        'profile/nicknameChangeCount': nextCount
      };

      await update(ref(database, `users/${user.uid}`), profileUpdates);

      const updatedProfile = {
        ...userProfile,
        profile: {
          ...userProfile.profile,
          nickname: newNickname.trim(),
          nicknameSetAt: nowIso,
          lastNicknameChange: nowIso,
          nicknameChangeCount: nextCount
        }
      };

      setUserProfile(updatedProfile);
      await updateUserSearchIndex(updatedProfile);

      return { success: true };
    } catch (error) {
      return { success: false, error: 'Failed to update nickname' };
    }
  };

  const getNicknameChangeInfo = () => {
    if (!userProfile?.profile) return null;

    const lastChange = userProfile.profile.lastNicknameChange;
    const changeCount = userProfile.profile.nicknameChangeCount || 0;
    
    let canChange = true;
    let daysUntilNext = 0;
    
    if (lastChange) {
      const daysSinceLastChange = (Date.now() - new Date(lastChange).getTime()) / (1000 * 60 * 60 * 24);
      if (daysSinceLastChange < 30) {
        canChange = false;
        daysUntilNext = Math.ceil(30 - daysSinceLastChange);
      }
    }

    return {
      currentNickname: userProfile.profile.nickname,
      changeCount,
      lastChange,
      canChange,
      daysUntilNext
    };
  };

  const resetNicknameToDefault = async () => {
    if (!user || user.isAnonymous || !userProfile) {
      return { success: false, error: 'User not authenticated' };
    }

    const defaultNickname = userProfile.profile?.defaultNickname || userProfile.username;
    return await updateUserNickname(defaultNickname);
  };

  const updateUserSearchIndex = async (userData = null, authUserOverride = null) => {
    const activeUser = authUserOverride || auth.currentUser || user;
    if (!activeUser || activeUser.isAnonymous) return;

    const profileData = userData || userProfile;
    if (!profileData) return;

    try {
      const searchRef = ref(database, `userSearch/${activeUser.uid}`);
      const emailValue = (profileData.email || activeUser.email || '').toLowerCase();
      const searchData = {
        username: profileData.username,
        searchableEmail: emailValue,
        displayName: profileData.profile?.nickname || profileData.username,
        level: profileData.profile?.currentLevel || 1,
        lastActive: new Date().toISOString(),
        isPublic: true
      };
      
      await set(searchRef, searchData);
    } catch (error) {
      // Silent fail
    }
  };

  // Friends Management
  const getFriends = async (userId = null) => {
    const targetUserId = userId || user?.uid;
    if (!targetUserId) return [];

    try {
      const userRef = ref(database, `users/${targetUserId}/friends`);
      const snapshot = await get(userRef);
      
      if (!snapshot.exists()) return [];
      
      const friendsData = snapshot.val();
      
      const friendPromises = Object.entries(friendsData).map(async ([friendId, friendInfo]) => {
        try {
          const friendUserRef = ref(database, `users/${friendId}`);
          const friendSnapshot = await get(friendUserRef);
          
          if (friendSnapshot.exists()) {
            const userData = friendSnapshot.val();
            const totalXP = userData.profile?.totalXP || 0;
            const levelData = XPLevelingService.calculateLevel(totalXP);
            
            return {
              id: friendId,
              ...friendInfo,
              level: levelData.currentLevel,
              displayName: userData.profile?.nickname || userData.username || friendInfo.displayName
            };
          }
          
          return {
            id: friendId,
            ...friendInfo
          };
        } catch (error) {
          return {
            id: friendId,
            ...friendInfo
          };
        }
      });
      
      const friendsList = await Promise.all(friendPromises);
      
      return friendsList.sort((a, b) => 
        new Date(b.lastInteraction || b.friendsSince) - new Date(a.lastInteraction || a.friendsSince)
      );
    } catch (error) {
      return [];
    }
  };

  const searchUsers = async (query) => {
    if (!query || query.length < 2) return [];

    try {
      const searchRef = ref(database, 'userSearch');
      const snapshot = await get(searchRef);
      
      if (!snapshot.exists()) return [];

      const users = snapshot.val();
      const searchLower = query.toLowerCase();

      return Object.entries(users)
        .filter(([userId, userData]) => {
          if (userId === user?.uid) return false;
          return (
            userData.username?.toLowerCase().includes(searchLower) ||
            userData.displayName?.toLowerCase().includes(searchLower) ||
            userData.searchableEmail?.toLowerCase().includes(searchLower)
          );
        })
        .map(([userId, userData]) => ({
          id: userId,
          ...userData
        }))
        .slice(0, 20);
    } catch (error) {
      return [];
    }
  };

  const sendFriendRequest = async (toUserId, toUserData) => {
    if (!user || user.isAnonymous || !userProfile) {
      return { success: false, error: 'User not authenticated' };
    }

    try {
      const friendsRef = ref(database, `users/${user.uid}/friends/${toUserId}`);
      const friendsSnapshot = await get(friendsRef);
      if (friendsSnapshot.exists()) {
        return { success: false, error: 'Already friends with this user' };
      }

      const requestsRef = ref(database, 'friendRequests');
      const requestsSnapshot = await get(requestsRef);
      
      if (requestsSnapshot.exists()) {
        const requests = requestsSnapshot.val();
        const existingRequest = Object.values(requests).find(req => 
          (req.from === user.uid && req.to === toUserId && req.status === 'pending') ||
          (req.from === toUserId && req.to === user.uid && req.status === 'pending')
        );
        
        if (existingRequest) {
          return { success: false, error: 'Friend request already pending' };
        }
      }

      const requestId = `${user.uid}_${toUserId}_${Date.now()}`;
      const requestRef = ref(database, `friendRequests/${requestId}`);
      
      const requestData = {
        from: user.uid,
        to: toUserId,
        status: 'pending',
        timestamp: new Date().toISOString(),
        fromUsername: userProfile.username,
        toUsername: toUserData.username,
        respondedAt: null
      };

      await set(requestRef, requestData);
      
      return { success: true };
    } catch (error) {
      return { success: false, error: 'Failed to send friend request' };
    }
  };

  const getFriendRequests = async (type = 'received') => {
    if (!user || user.isAnonymous) return [];

    try {
      const requestsRef = ref(database, 'friendRequests');
      const snapshot = await get(requestsRef);
      
      if (!snapshot.exists()) return [];
      
      const requests = snapshot.val();
      const filteredRequests = Object.entries(requests)
        .filter(([id, request]) => {
          if (request.status !== 'pending') return false;
          return type === 'received' ? request.to === user.uid : request.from === user.uid;
        })
        .map(([id, request]) => ({ id, ...request }))
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      
      return filteredRequests;
    } catch (error) {
      return [];
    }
  };

  const respondToFriendRequest = async (requestId, accept) => {
    if (!user || user.isAnonymous || !userProfile) {
      return { success: false, error: 'User not authenticated' };
    }

    try {
      const requestRef = ref(database, `friendRequests/${requestId}`);
      const snapshot = await get(requestRef);
      
      if (!snapshot.exists()) {
        return { success: false, error: 'Friend request not found' };
      }

      const requestData = snapshot.val();
      
      if (requestData.to !== user.uid) {
        return { success: false, error: 'Not authorized to respond to this request' };
      }

      if (requestData.status !== 'pending') {
        return { success: false, error: 'Friend request already processed' };
      }

      const requestUpdates = {
        status: accept ? 'accepted' : 'declined',
        respondedAt: new Date().toISOString()
      };
      
      await update(requestRef, requestUpdates);

      if (!accept) {
        return { success: true };
      }

      const fromUserId = requestData.from;
      const now = new Date().toISOString();
      
      const [fromUserSnapshot, toUserSnapshot] = await Promise.all([
        get(ref(database, `users/${fromUserId}`)),
        get(ref(database, `users/${user.uid}`))
      ]);
      
      if (!fromUserSnapshot.exists() || !toUserSnapshot.exists()) {
        throw new Error('User data not found');
      }

      const fromUserData = fromUserSnapshot.val();
      const toUserData = toUserSnapshot.val();
      
      const fromUserTotalXP = fromUserData.profile?.totalXP || 0;
      const fromUserLevel = XPLevelingService.calculateLevel(fromUserTotalXP).currentLevel;
      
      const toUserTotalXP = toUserData.profile?.totalXP || 0;
      const toUserLevel = XPLevelingService.calculateLevel(toUserTotalXP).currentLevel;
      
      const toUserFriendship = {
        friendsSince: now,
        connectionStrength: 50,
        gamesPlayed: 0,
        playerWins: 0,
        friendWins: 0,
        lastPlayedTogether: null,
        lastInteraction: now,
        displayName: fromUserData.profile?.nickname || fromUserData.username,
        username: fromUserData.username,
        level: fromUserLevel
      };
      
      const fromUserFriendship = {
        friendsSince: now,
        connectionStrength: 50,
        gamesPlayed: 0,
        playerWins: 0,
        friendWins: 0,
        lastPlayedTogether: null,
        lastInteraction: now,
        displayName: toUserData.profile?.nickname || toUserData.username,
        username: toUserData.username,
        level: toUserLevel
      };

      await Promise.all([
        set(ref(database, `users/${user.uid}/friends/${fromUserId}`), toUserFriendship),
        set(ref(database, `users/${fromUserId}/friends/${user.uid}`), fromUserFriendship)
      ]);

      return { success: true };

    } catch (error) {
      return { success: false, error: `Failed to respond: ${error.message}` };
    }
  };

  const removeFriend = async (friendId) => {
    if (!user || user.isAnonymous) {
      return { success: false, error: 'User not authenticated' };
    }

    try {
      await Promise.all([
        remove(ref(database, `users/${user.uid}/friends/${friendId}`)),
        remove(ref(database, `users/${friendId}/friends/${user.uid}`)),
      ]);
      
      return { success: true };
    } catch (error) {
      return { success: false, error: 'Failed to remove friend' };
    }
  };

  const updateConnectionStrength = async (friendId, gameResult) => {
    if (!user || user.isAnonymous) return;

    try {
      const friendRef = ref(database, `users/${user.uid}/friends/${friendId}`);
      const snapshot = await get(friendRef);
      
      if (!snapshot.exists()) return;
      
      const friendData = snapshot.val();
      const currentStrength = friendData.connectionStrength || 50;
      const gamesPlayed = friendData.gamesPlayed || 0;
      
      let newStrength = Math.min(100, currentStrength + 2);
      
      if (Math.abs(gameResult.playerScore - gameResult.friendScore) <= 2) {
        newStrength = Math.min(100, newStrength + 3);
      }

      const updates = {
        connectionStrength: newStrength,
        gamesPlayed: gamesPlayed + 1,
        lastPlayedTogether: new Date().toISOString(),
        lastInteraction: new Date().toISOString()
      };

      if (gameResult.playerScore > gameResult.friendScore) {
        updates.playerWins = (friendData.playerWins || 0) + 1;
      } else if (gameResult.friendScore > gameResult.playerScore) {
        updates.friendWins = (friendData.friendWins || 0) + 1;
      }

      await update(friendRef, updates);
      
      const reverseFriendRef = ref(database, `users/${friendId}/friends/${user.uid}`);
      const reverseUpdates = {
        connectionStrength: newStrength,
        gamesPlayed: gamesPlayed + 1,
        lastPlayedTogether: new Date().toISOString(),
        lastInteraction: new Date().toISOString(),
        playerWins: updates.friendWins,
        friendWins: updates.playerWins
      };
      
      await update(reverseFriendRef, reverseUpdates);
      
    } catch (error) {
      // Silent fail
    }
  };

  // Friends Listeners
  useEffect(() => {
    if (!user || user.isAnonymous) {
      setFriends([]);
      setFriendRequests([]);
      setFriendsLoading(false);
      return;
    }

    let unsubscribeFriends;
    let unsubscribeRequests;

    const setupFriendsListeners = async () => {
      try {
        const friendsRef = ref(database, `users/${user.uid}/friends`);
        unsubscribeFriends = onValue(friendsRef, async (snapshot) => {
          if (snapshot.exists()) {
            const friendsData = snapshot.val();
            
            const friendPromises = Object.entries(friendsData).map(async ([friendId, friendInfo]) => {
              try {
                const friendUserRef = ref(database, `users/${friendId}`);
                const friendSnapshot = await get(friendUserRef);
                
                if (friendSnapshot.exists()) {
                  const userData = friendSnapshot.val();
                  const totalXP = userData.profile?.totalXP || 0;
                  const levelData = XPLevelingService.calculateLevel(totalXP);
                  
                  return {
                    id: friendId,
                    ...friendInfo,
                    level: levelData.currentLevel,
                    displayName: userData.profile?.nickname || userData.username || friendInfo.displayName
                  };
                }
                
                return {
                  id: friendId,
                  ...friendInfo
                };
              } catch (error) {
                return {
                  id: friendId,
                  ...friendInfo
                };
              }
            });
            
            const friendsList = await Promise.all(friendPromises);
            setFriends(friendsList);
          } else {
            setFriends([]);
          }
        });

        const requestsRef = ref(database, 'friendRequests');
        unsubscribeRequests = onValue(requestsRef, (snapshot) => {
          if (snapshot.exists()) {
            const requests = snapshot.val();
            const userRequests = Object.entries(requests)
              .filter(([id, req]) => req.to === user.uid && req.status === 'pending')
              .map(([id, req]) => ({ id, ...req }));
            setFriendRequests(userRequests);
          } else {
            setFriendRequests([]);
          }
        });

        setFriendsLoading(false);
      } catch (error) {
        setFriendsLoading(false);
      }
    };

    setupFriendsListeners();

    return () => {
      if (unsubscribeFriends) unsubscribeFriends();
      if (unsubscribeRequests) unsubscribeRequests();
    };
  }, [user]);

  // Challenge Management
  const sendChallenge = async (friendId, friendData, gameMode = 'trivia', packName = 'Mixed') => {
    if (!user || user.isAnonymous || !userProfile) {
      return { success: false, error: 'User not authenticated' };
    }

    try {
      const friendsRef = ref(database, `users/${user.uid}/friends/${friendId}`);
      const friendsSnapshot = await get(friendsRef);
      if (!friendsSnapshot.exists()) {
        return { success: false, error: 'Can only challenge friends' };
      }

      const challengesRef = ref(database, 'challenges');
      const challengesSnapshot = await get(challengesRef);
      
      if (challengesSnapshot.exists()) {
        const challenges = challengesSnapshot.val();
        const existingChallenge = Object.values(challenges).find(challenge => 
          ((challenge.from === user.uid && challenge.to === friendId) ||
           (challenge.from === friendId && challenge.to === user.uid)) &&
          challenge.status === 'pending'
        );
        
        if (existingChallenge) {
          return { success: false, error: 'Challenge already pending with this friend' };
        }
      }

      const challengeId = `${user.uid}_${friendId}_${Date.now()}`;
      const challengeRef = ref(database, `challenges/${challengeId}`);
      
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 24);
      
      const challengeData = {
        id: challengeId,
        from: user.uid,
        to: friendId,
        fromUsername: userProfile.username,
        toUsername: friendData.username || friendData.displayName,
        gameMode,
        packName,
        status: 'pending',
        createdAt: new Date().toISOString(),
        expiresAt: expiresAt.toISOString(),
        roomCode: null
      };

      await set(challengeRef, challengeData);
      await incrementChallengesSent();
      
      return { success: true, challengeId };
    } catch (error) {
      return { success: false, error: 'Failed to send challenge' };
    }
  };

  const respondToChallenge = async (challengeId, accept) => {
    if (!user || user.isAnonymous || !userProfile) {
      return { success: false, error: 'User not authenticated' };
    }

    try {
      const challengeRef = ref(database, `challenges/${challengeId}`);
      const snapshot = await get(challengeRef);
      
      if (!snapshot.exists()) {
        return { success: false, error: 'Challenge not found' };
      }

      const challengeData = snapshot.val();
      
      if (challengeData.to !== user.uid) {
        return { success: false, error: 'Not authorized to respond to this challenge' };
      }

      if (challengeData.status !== 'pending') {
        return { success: false, error: 'Challenge is no longer pending' };
      }

      if (new Date() > new Date(challengeData.expiresAt)) {
        await update(challengeRef, { status: 'expired' });
        return { success: false, error: 'Challenge has expired' };
      }

      const challengeUpdates = {
        status: accept ? 'accepted' : 'declined',
        respondedAt: new Date().toISOString()
      };

      if (accept) {
        try {
          const roomCode = Math.random().toString(36).substring(2, 6).toUpperCase();
          
          const roomRef = ref(database, `rooms/${roomCode}`);
          
          const gameSettings = {
            gameMode: challengeData.gameMode || 'trivia',
            packName: challengeData.packName || 'Mixed',
            timeLimit: 15,
            rounds: 5,
            maxPlayers: 2,
            isPrivate: true,
            challengeMode: true,
            challengeId: challengeId
          };
          
          const roomData = {
            roomCode,
            hostId: challengeData.from,
            createdAt: serverTimestamp(),
            gameStatus: 'waiting',
            gameSettings,
            isChallenge: true,
            challengeId: challengeId
          };
          
          const challengerRef = ref(database, `rooms/${roomCode}/players/${challengeData.from}`);
          const accepterRef = ref(database, `rooms/${roomCode}/players/${challengeData.to}`);
          
          const [challengerSnapshot, accepterSnapshot] = await Promise.all([
            get(ref(database, `users/${challengeData.from}`)),
            get(ref(database, `users/${challengeData.to}`))
          ]);
          
          const challengerData = challengerSnapshot.val();
          const accepterData = accepterSnapshot.val();
          
          const challengerPlayerData = {
            id: challengeData.from,
            name: challengerData?.profile?.nickname || challengerData?.username || 'Challenger',
            isHost: true,
            joinedAt: serverTimestamp(),
            isConnected: true,
            platform: Platform.OS,
            score: 0,
            isChallenger: true
          };
          
          const accepterPlayerData = {
            id: challengeData.to,
            name: accepterData?.profile?.nickname || accepterData?.username || 'Accepter',
            isHost: false,
            joinedAt: serverTimestamp(),
            isConnected: true,
            platform: Platform.OS,
            score: 0,
            isAccepter: true
          };
          
          await Promise.all([
            set(roomRef, roomData),
            set(challengerRef, challengerPlayerData),
            set(accepterRef, accepterPlayerData)
          ]);
          
          challengeUpdates.roomCode = roomCode;
          
        } catch (roomError) {
          challengeUpdates.status = 'accepted';
          challengeUpdates.roomError = roomError.message;
        }
      }

      await update(challengeRef, challengeUpdates);

      return { 
        success: true, 
        roomCode: challengeUpdates.roomCode,
        accepted: accept
      };
    } catch (error) {
      return { success: false, error: 'Failed to respond to challenge' };
    }
  };

  const updateChallenge = async (challengeId, updates) => {
    if (!user || user.isAnonymous) {
      return { success: false, error: 'User not authenticated' };
    }

    try {
      const challengeRef = ref(database, `challenges/${challengeId}`);
      const snapshot = await get(challengeRef);
      
      if (!snapshot.exists()) {
        return { success: false, error: 'Challenge not found' };
      }

      const challengeData = snapshot.val();
      
      if (challengeData.from !== user.uid && challengeData.to !== user.uid) {
        return { success: false, error: 'Not authorized to update this challenge' };
      }

      await update(challengeRef, updates);
      
      return { success: true };
    } catch (error) {
      return { success: false, error: 'Failed to update challenge' };
    }
  };

  const getChallenges = async (type = 'received') => {
    if (!user || user.isAnonymous) return [];

    try {
      const challengesRef = ref(database, 'challenges');
      const snapshot = await get(challengesRef);
      
      if (!snapshot.exists()) return [];
      
      const challenges = snapshot.val();
      const now = new Date();
      
      const filteredChallenges = Object.entries(challenges)
        .filter(([id, challenge]) => {
          const isCorrectType = type === 'received' 
            ? challenge.to === user.uid 
            : challenge.from === user.uid;
          
          if (!isCorrectType) return false;
          
          if (challenge.status === 'pending' && new Date(challenge.expiresAt) < now) {
            update(ref(database, `challenges/${id}`), { status: 'expired' }).catch(() => {});
            return false;
          }
          
          return true;
        })
        .map(([id, challenge]) => ({ id, ...challenge }))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      
      return filteredChallenges;
    } catch (error) {
      return [];
    }
  };

  const joinChallengeRoom = async (roomCode) => {
    if (!user || user.isAnonymous || !userProfile) {
      return { success: false, error: 'User not authenticated' };
    }

    try {
      const roomRef = ref(database, `rooms/${roomCode}`);
      const roomSnapshot = await get(roomRef);
      
      if (!roomSnapshot.exists()) {
        return { success: false, error: 'Room not found' };
      }
      
      const roomData = roomSnapshot.val();
      
      if (!roomData.isChallenge) {
        return { success: false, error: 'Not a challenge room' };
      }
      
      if (roomData.gameStatus && roomData.gameStatus !== 'waiting') {
        return { success: false, error: 'Game already started' };
      }
      
      currentRoomRef.current = roomCode;
      setCurrentRoom(roomCode);
      
      return { success: true, roomCode };
      
    } catch (error) {
      return { success: false, error: 'Failed to join challenge room' };
    }
  };

  const connectToRoom = async (roomCode) => {
    if (!user || user.isAnonymous) {
      return { success: false, error: 'User not authenticated' };
    }

    try {
      const roomRef = ref(database, `rooms/${roomCode}`);
      const roomSnapshot = await get(roomRef);
      
      if (!roomSnapshot.exists()) {
        return { success: false, error: 'Room not found' };
      }
      
      const playerRef = ref(database, `rooms/${roomCode}/players/${user.uid}`);
      const playerSnapshot = await get(playerRef);
      
      if (!playerSnapshot.exists()) {
        return { success: false, error: 'You are not a member of this room' };
      }
      
      await update(playerRef, { 
        isConnected: true,
        lastConnected: serverTimestamp()
      });
      
      const onDisconnectRef = onDisconnect(playerRef);
      await onDisconnectRef.update({ isConnected: false });
      
      currentRoomRef.current = roomCode;
      setCurrentRoom(roomCode);
      
      return { success: true, roomCode };
      
    } catch (error) {
      return { success: false, error: 'Failed to connect to room' };
    }
  };

  const cleanupExpiredChallenges = async () => {
    try {
      const challengesRef = ref(database, 'challenges');
      const snapshot = await get(challengesRef);
      
      if (!snapshot.exists()) return;
      
      const challenges = snapshot.val();
      const now = new Date();
      const expiredUpdates = [];
      
      Object.entries(challenges).forEach(([id, challenge]) => {
        if (challenge.status === 'pending' && new Date(challenge.expiresAt) < now) {
          expiredUpdates.push(
            update(ref(database, `challenges/${id}`), { status: 'expired' }).catch(() => {})
          );
        }
      });
      
      if (expiredUpdates.length > 0) {
        await Promise.allSettled(expiredUpdates);
      }
    } catch (error) {
      // Silent fail
    }
  };

  const updateConnectionStrengthAfterChallenge = async (opponentId, gameResult) => {
    if (!user || user.isAnonymous) return;

    try {
      const baseIncrease = 5;
      const bonusForCloseGame = Math.abs(gameResult.playerScore - gameResult.opponentScore) <= 1 ? 3 : 0;
      const bonusForWin = gameResult.playerScore > gameResult.opponentScore ? 2 : 0;
      
      const totalIncrease = baseIncrease + bonusForCloseGame + bonusForWin;
      
      await updateConnectionStrength(opponentId, {
        playerScore: gameResult.playerScore,
        friendScore: gameResult.opponentScore,
        bonusXP: totalIncrease * 10
      });
      
      if (gameResult.playerScore > gameResult.opponentScore) {
        await incrementChallengesWon();
      }
      
    } catch (error) {
      // Silent fail
    }
  };

  // Leaderboard Management
  const getFriendsLeaderboard = async (options = {}) => {
    const {
      includeWeeklyStats = true,
      sortBy = 'totalScore',
      limit = 50,
      includeCurrentUser = true
    } = options;

    if (!user || user.isAnonymous || !userProfile) {
      return [];
    }

    try {
      const friendsList = await getFriends();
      
      if (friendsList.length === 0 && !includeCurrentUser) {
        return [];
      }

      const friendIds = friendsList.map(f => f.id);
      const userIds = includeCurrentUser 
        ? [user.uid, ...friendIds]
        : friendIds;

      const userDataPromises = userIds.map(async (userId) => {
        try {
          const userRef = ref(database, `users/${userId}`);
          const snapshot = await get(userRef);
          
          if (!snapshot.exists()) {
            return null;
          }

          const userData = snapshot.val();
          const profile = userData.profile || {};
          const stats = userData.stats || {};

          const totalXP = profile.totalXP || 0;
          const levelData = XPLevelingService.calculateLevel(totalXP);

          const userLeaderboardData = {
            userId,
            username: userData.username,
            displayName: profile.nickname || userData.username,
            totalScore: stats.totalScore || 0,
            totalGamesPlayed: stats.totalGamesPlayed || 0,
            averageScore: stats.averageScore || 0,
            totalXP,
            currentLevel: levelData.currentLevel,
            levelBadge: XPLevelingService.getLevelBadge(levelData.currentLevel),
            levelTitle: XPLevelingService.getLevelTitle(levelData.currentLevel),
            isCurrentUser: userId === user.uid,
            lastActive: profile.lastActive || userData.createdAt || new Date().toISOString(),
            friendsSince: null
          };

          if (userId !== user.uid && friendsList.length > 0) {
            const friendInfo = friendsList.find(f => f.id === userId);
            if (friendInfo) {
              userLeaderboardData.friendsSince = friendInfo.friendsSince;
              userLeaderboardData.connectionStrength = friendInfo.connectionStrength || 50;
              userLeaderboardData.gamesPlayedTogether = friendInfo.gamesPlayed || 0;
            }
          }

          if (includeWeeklyStats) {
            const weeklyStats = await calculateWeeklyStats(userId, stats);
            userLeaderboardData.weeklyGames = weeklyStats.gamesPlayed;
            userLeaderboardData.weeklyScore = weeklyStats.totalScore;
            userLeaderboardData.weeklyXP = weeklyStats.totalXP;
          }

          return userLeaderboardData;
        } catch (error) {
          return null;
        }
      });

      const results = await Promise.all(userDataPromises);
      const validResults = results.filter(result => result !== null);

      const sortedResults = sortLeaderboardData(validResults, sortBy);

      const rankedResults = sortedResults.slice(0, limit).map((userData, index) => ({
        ...userData,
        rank: index + 1
      }));

      return rankedResults;
    } catch (error) {
      return [];
    }
  };

  const calculateWeeklyStats = async (userId, stats = null) => {
    try {
      const weeklyStatsRef = ref(database, `users/${userId}/weeklyStats/currentWeek`);
      const weeklySnapshot = await get(weeklyStatsRef);
      
      if (weeklySnapshot.exists()) {
        const currentWeek = weeklySnapshot.val();
        const currentWeekKey = getWeekKey();
        
        let storedWeekStart = currentWeek.weekStart;
        if (storedWeekStart) {
          if (!storedWeekStart.includes('T')) {
            storedWeekStart = new Date(storedWeekStart + 'T00:00:00.000Z').toISOString().split('T')[0];
          } else {
            storedWeekStart = new Date(storedWeekStart).toISOString().split('T')[0];
          }
        }
        
        const currentWeekDateOnly = new Date(currentWeekKey).toISOString().split('T')[0];
        
        if (storedWeekStart === currentWeekDateOnly) {
          return {
            gamesPlayed: currentWeek.gamesPlayed || 0,
            totalScore: currentWeek.totalScore || 0,
            totalXP: 0,
            weekStart: currentWeek.weekStart,
            averageScore: currentWeek.gamesPlayed > 0 ? Math.round(currentWeek.totalScore / currentWeek.gamesPlayed) : 0
          };
        }
      }

      let userStats = stats;
      if (!userStats) {
        const userRef = ref(database, `users/${userId}/stats`);
        const snapshot = await get(userRef);
        userStats = snapshot.exists() ? snapshot.val() : {};
      }

      const now = new Date();
      const dayOfWeek = now.getDay();
      const daysSinceSunday = dayOfWeek === 0 ? 7 : dayOfWeek;
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - daysSinceSunday);
      weekStart.setHours(0, 0, 0, 0);

      const recentGames = userStats.recentGames || {};
      
      const weeklyGames = Object.values(recentGames).filter(game => {
        const gameDate = new Date(game.date);
        return gameDate >= weekStart;
      });

      const totalScore = weeklyGames.reduce((sum, game) => sum + (game.score || 0), 0);
      const totalXP = weeklyGames.reduce((sum, game) => sum + (game.xpGained || 0), 0);

      return {
        gamesPlayed: weeklyGames.length,
        totalScore,
        totalXP,
        weekStart: weekStart.toISOString(),
        averageScore: weeklyGames.length > 0 ? Math.round(totalScore / weeklyGames.length) : 0
      };
    } catch (error) {
      return {
        gamesPlayed: 0,
        totalScore: 0,
        totalXP: 0,
        averageScore: 0,
        weekStart: getWeekKey()
      };
    }
  };

  const sortLeaderboardData = (data, sortBy) => {
    return data.sort((a, b) => {
      switch (sortBy) {
        case 'weeklyScore':
          if (b.weeklyScore !== a.weeklyScore) return b.weeklyScore - a.weeklyScore;
          if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
          return b.totalGamesPlayed - a.totalGamesPlayed;
        
        case 'totalXP':
          if (b.totalXP !== a.totalXP) return b.totalXP - a.totalXP;
          if (b.currentLevel !== a.currentLevel) return b.currentLevel - a.currentLevel;
          return b.totalScore - a.totalScore;
        
        case 'averageScore':
          const aAvg = a.totalGamesPlayed > 0 ? a.averageScore : 0;
          const bAvg = b.totalGamesPlayed > 0 ? b.averageScore : 0;
          if (bAvg !== aAvg) return bAvg - aAvg;
          return b.totalGamesPlayed - a.totalGamesPlayed;
        
        case 'totalScore':
        default:
          if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
          if (b.totalGamesPlayed !== a.totalGamesPlayed) return b.totalGamesPlayed - a.totalGamesPlayed;
          return a.username.localeCompare(b.username);
      }
    });
  };

  const getWeeklyResetInfo = () => {
    const now = new Date();
    
    const dayOfWeek = now.getDay();
    const daysUntilSunday = dayOfWeek === 0 ? 7 : 7 - dayOfWeek;
    const nextSunday = new Date(now);
    nextSunday.setDate(now.getDate() + daysUntilSunday);
    nextSunday.setHours(23, 59, 59, 999);
    
    const timeDiff = nextSunday.getTime() - now.getTime();
    const daysLeft = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
    const hoursLeft = Math.floor((timeDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutesLeft = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
    
    let resetText = '';
    if (daysLeft > 0) {
      resetText = `${daysLeft}d ${hoursLeft}h`;
    } else if (hoursLeft > 0) {
      resetText = `${hoursLeft}h ${minutesLeft}m`;
    } else {
      resetText = minutesLeft > 0 ? `${minutesLeft}m` : 'Soon';
    }
    
    return {
      nextReset: nextSunday,
      daysLeft,
      hoursLeft,
      minutesLeft,
      resetText,
      totalMilliseconds: timeDiff
    };
  };

  const checkAndPerformWeeklyReset = async () => {
    if (!user || user.isAnonymous || !userProfile) {
      return { success: false, error: 'User not authenticated' };
    }

    try {
      const lastResetKey = 'weeklyLeaderboardReset';
      const lastResetRef = ref(database, `system/${lastResetKey}`);
      const lastResetSnapshot = await get(lastResetRef);
      
      const now = new Date();
      const currentWeekStart = new Date(now);
      const dayOfWeek = now.getDay();
      const daysSinceSunday = dayOfWeek === 0 ? 0 : dayOfWeek;
      currentWeekStart.setDate(now.getDate() - daysSinceSunday);
      currentWeekStart.setHours(0, 0, 0, 0);
      
      let needsReset = false;
      
      if (!lastResetSnapshot.exists()) {
        needsReset = true;
      } else {
        const lastResetDate = new Date(lastResetSnapshot.val());
        if (lastResetDate < currentWeekStart) {
          needsReset = true;
        }
      }
      
      if (!needsReset) {
        return { success: true, message: 'No reset needed' };
      }
      
      await set(lastResetRef, now.toISOString());
      
      return { 
        success: true, 
        message: 'Weekly reset completed',
        resetTime: now.toISOString()
      };
      
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const getUserLeaderboardPosition = async () => {
    if (!user || user.isAnonymous || !userProfile) {
      return null;
    }

    try {
      const leaderboard = await getFriendsLeaderboard({ 
        includeCurrentUser: true,
        limit: 100 
      });
      
      const userPosition = leaderboard.find(entry => entry.isCurrentUser);
      if (!userPosition) {
        return null;
      }

      const userIndex = leaderboard.findIndex(entry => entry.isCurrentUser);
      const nearbyStart = Math.max(0, userIndex - 2);
      const nearbyEnd = Math.min(leaderboard.length, userIndex + 3);
      const nearbyUsers = leaderboard.slice(nearbyStart, nearbyEnd);

      return {
        position: userPosition,
        rank: userPosition.rank,
        totalUsers: leaderboard.length,
        nearbyUsers,
        isTopTen: userPosition.rank <= 10,
        isTopThree: userPosition.rank <= 3
      };
      
    } catch (error) {
      return null;
    }
  };

  // Game Result Management
  const saveGameResult = async (gameResult) => {
    const formattedResult = XPLevelingService.createGameResult({
      ...gameResult,
      userProfile: userProfile || { profile: { totalXP: 0, currentLevel: 1 } }
    });
    
    const xpResult = XPLevelingService.calculateXP(formattedResult);
    
    if (!user || user.isAnonymous || !userProfile) {
      return {
        xpGained: xpResult.totalXP,
        xpBreakdown: xpResult,
        levelInfo: { leveledUp: false },
        newLevelData: XPLevelingService.calculateLevel((userProfile?.profile?.totalXP || 0) + xpResult.totalXP),
        newStats: null
      };
    }

    try {
      const userRef = ref(database, `users/${user.uid}`);
      const currentUserSnapshot = await get(userRef);
      
      if (!currentUserSnapshot.exists()) {
        throw new Error('User profile not found');
      }
      
      const currentUserData = currentUserSnapshot.val();
      const currentTotalXP = currentUserData.profile?.totalXP || 0;
      const currentWeeklyXP = currentUserData.profile?.weeklyXP || 0;
      const newTotalXP = currentTotalXP + xpResult.totalXP;
      const newWeeklyXP = currentWeeklyXP + xpResult.totalXP;
      
      const levelInfo = XPLevelingService.checkLevelUp(currentTotalXP, newTotalXP);
      const newLevelData = XPLevelingService.calculateLevel(newTotalXP);

      const updates = {};

      updates['profile/totalXP'] = newTotalXP;
      updates['profile/weeklyXP'] = newWeeklyXP;
      updates['profile/currentLevel'] = newLevelData.currentLevel;
      updates['profile/xpToNextLevel'] = newLevelData.xpToNextLevel;
      updates['profile/lastActive'] = new Date().toISOString();

      const currentStats = currentUserData.stats || {};
      updates['stats/totalGamesPlayed'] = (currentStats.totalGamesPlayed || 0) + 1;
      updates['stats/totalScore'] = (currentStats.totalScore || 0) + formattedResult.score;
      updates['stats/averageScore'] = Math.round(((currentStats.totalScore || 0) + formattedResult.score) / ((currentStats.totalGamesPlayed || 0) + 1));

      try {
        await achievementTracker.loadStats();
        const achievementStats = await achievementTracker.getCurrentStats();
        updates['stats/perfectGames'] = achievementStats.perfectGames;
      } catch (achievementError) {
        if (formattedResult.questionsCorrect === formattedResult.questionsTotal && formattedResult.questionsTotal > 0) {
          updates['stats/perfectGames'] = (currentStats.perfectGames || 0) + 1;
        }
      }

      if (!currentStats.bestGame || formattedResult.score > currentStats.bestGame.score) {
        updates['stats/bestGame/score'] = formattedResult.score;
        updates['stats/bestGame/pack'] = formattedResult.packName;
        updates['stats/bestGame/date'] = formattedResult.date;
        updates['stats/bestGame/xpGained'] = xpResult.totalXP;
      }

      const packName = formattedResult.packName;
      const currentPackStats = currentStats.packStats?.[packName] || {
        gamesPlayed: 0,
        bestScore: 0,
        totalXP: 0,
        averageScore: 0
      };

      updates[`stats/packStats/${packName}/gamesPlayed`] = currentPackStats.gamesPlayed + 1;
      updates[`stats/packStats/${packName}/bestScore`] = Math.max(currentPackStats.bestScore, formattedResult.score);
      updates[`stats/packStats/${packName}/totalXP`] = currentPackStats.totalXP + xpResult.totalXP;
      updates[`stats/packStats/${packName}/averageScore`] = Math.round(((currentPackStats.averageScore * currentPackStats.gamesPlayed) + formattedResult.score) / (currentPackStats.gamesPlayed + 1));

      const newGameEntry = {
        pack: formattedResult.packName,
        score: formattedResult.score,
        xpGained: xpResult.totalXP,
        date: formattedResult.date,
        questionsCorrect: formattedResult.questionsCorrect,
        questionsTotal: formattedResult.questionsTotal,
        isChallenge: formattedResult.isChallenge || false
      };

      const gameKey = Date.now().toString();
      updates[`stats/recentGames/${gameKey}`] = newGameEntry;

      const recentGames = currentStats.recentGames || {};
      const gameKeys = Object.keys(recentGames).sort((a, b) => parseInt(b) - parseInt(a));
      
      if (gameKeys.length >= 10) {
        for (let i = 9; i < gameKeys.length; i++) {
          updates[`stats/recentGames/${gameKeys[i]}`] = null;
        }
      }

      await update(userRef, updates);

      try {
        await updateWeeklyStats(user.uid, formattedResult.score);
      } catch (weeklyError) {
        // Silent fail
      }

      const updatedProfile = {
        ...userProfile,
        profile: {
          ...userProfile.profile,
          totalXP: newTotalXP,
          weeklyXP: newWeeklyXP,
          currentLevel: newLevelData.currentLevel,
          xpToNextLevel: newLevelData.xpToNextLevel,
          lastActive: new Date().toISOString()
        },
        stats: {
          ...currentStats,
          totalGamesPlayed: (currentStats.totalGamesPlayed || 0) + 1,
          totalScore: (currentStats.totalScore || 0) + formattedResult.score,
          averageScore: Math.round(((currentStats.totalScore || 0) + formattedResult.score) / ((currentStats.totalGamesPlayed || 0) + 1))
        }
      };

      setUserProfile(updatedProfile);
      
      try {
        await updateUserSearchIndex(updatedProfile);
      } catch (searchIndexError) {
        // Silent fail
      }

      try {
        if (typeof syncAchievementTrackerToFirebase === 'function') {
          await syncAchievementTrackerToFirebase();
        }
      } catch (syncError) {
        // Silent fail
      }

      return {
        xpGained: xpResult.totalXP,
        xpBreakdown: xpResult,
        levelInfo,
        newLevelData,
        newStats: updatedProfile.stats
      };

    } catch (error) {
      return null;
    }
  };

  const getUserProgression = async (userId = null) => {
    const targetUserId = userId || user?.uid;
    
    if (!targetUserId) {
      return null;
    }

    try {
      const userRef = ref(database, `users/${targetUserId}`);
      const snapshot = await get(userRef);
      
      if (!snapshot.exists()) {
        return null;
      }

      const userData = snapshot.val();
      const profile = userData.profile || {};
      const stats = userData.stats || {};
      
      const totalXP = profile.totalXP || 0;
      const levelData = XPLevelingService.calculateLevel(totalXP);
      
      return {
        username: userData.username,
        profile: {
          ...profile,
          ...levelData
        },
        stats,
        levelBadge: XPLevelingService.getLevelBadge(levelData.currentLevel),
        levelTitle: XPLevelingService.getLevelTitle(levelData.currentLevel)
      };
    } catch (error) {
      return null;
    }
  };

  const getPackStats = async (packName) => {
    if (!user || user.isAnonymous || !userProfile) {
      return null;
    }

    try {
      const userRef = ref(database, `users/${user.uid}/stats/packStats/${packName}`);
      const snapshot = await get(userRef);
      
      if (snapshot.exists()) {
        return snapshot.val();
      }
      
      return {
        gamesPlayed: 0,
        bestScore: 0,
        totalXP: 0,
        averageScore: 0
      };
    } catch (error) {
      return null;
    }
  };

  const getLeaderboard = async (type = 'friends', limit = 10) => {
    if (!user || user.isAnonymous || !userProfile) {
      return [];
    }

    try {
      if (type === 'friends') {
        const friendsList = await getFriends();
        
        if (friendsList.length === 0) {
          return [];
        }

        const friendPromises = friendsList.map(async (friend) => {
          const friendRef = ref(database, `users/${friend.id}`);
          const snapshot = await get(friendRef);
          if (snapshot.exists()) {
            const friendData = snapshot.val();
            const totalXP = friendData.profile?.totalXP || 0;
            const levelData = XPLevelingService.calculateLevel(totalXP);
            
            return {
              userId: friend.id,
              username: friendData.username,
              totalXP: totalXP,
              currentLevel: levelData.currentLevel,
              totalGamesPlayed: friendData.stats?.totalGamesPlayed || 0,
              averageScore: friendData.stats?.averageScore || 0,
              levelBadge: XPLevelingService.getLevelBadge(levelData.currentLevel)
            };
          }
          return null;
        });

        const friendsData = (await Promise.all(friendPromises))
          .filter(friend => friend !== null)
          .sort((a, b) => b.totalXP - a.totalXP)
          .slice(0, limit);

        return friendsData;
      } else {
        return [];
      }
    } catch (error) {
      return [];
    }
  };

  // Firebase Authentication Effect
  useEffect(() => {
    let mounted = true;
    let hasAuthResolved = false;

    const initializeFirebase = async () => {
      try {
        const checkManualBackup = async () => {
          try {
            const [backedUpEmail, backedUpUserId, backedUpProvider, backedUpTimestamp] = await Promise.all([
              AsyncStorage.getItem('triviaDare_auth_email'),
              AsyncStorage.getItem('triviaDare_auth_userId'),
              AsyncStorage.getItem('triviaDare_auth_provider'),
              AsyncStorage.getItem('triviaDare_auth_timestamp')
            ]);

            if (backedUpEmail && backedUpUserId && backedUpTimestamp) {
              const backupAge = Date.now() - parseInt(backedUpTimestamp);
              if (backupAge < 24 * 60 * 60 * 1000) {
                if (auth.currentUser && auth.currentUser.uid === backedUpUserId && !auth.currentUser.isAnonymous) {
                  await loadUserProfile(backedUpUserId, auth.currentUser);
                  
                  setUser(auth.currentUser);
                  setIsConnected(true);
                  setIsLoading(false);
                  setAuthLoading(false);
                  setError(null);
                  
                  return true;
                } else if (auth.currentUser && auth.currentUser.uid !== backedUpUserId) {
                  await AsyncStorage.multiRemove([
                    'triviaDare_auth_email',
                    'triviaDare_auth_userId',
                    'triviaDare_auth_provider',
                    'triviaDare_auth_timestamp'
                  ]);
                  return false;
                } else {
                  return false;
                }
              } else {
                await AsyncStorage.multiRemove([
                  'triviaDare_auth_email',
                  'triviaDare_auth_userId',
                  'triviaDare_auth_provider',
                  'triviaDare_auth_timestamp'
                ]);
              }
            }
          } catch (error) {
            // Silent fail
          }
          return false;
        };

        const unsubscribe = onAuthStateChanged(auth, async (authUser) => {
          if (!mounted) return;
          
          hasAuthResolved = true;
          diagLog('onAuthStateChanged', {
            uid: authUser?.uid || null,
            devicePlayerId: playerIdRef.current,
            isAnonymous: authUser?.isAnonymous ?? null,
            platform: Platform.OS,
          });
          
          if (authUser) {
            setUser(authUser);
            setIsConnected(true);
            setIsLoading(false);
            setAuthLoading(false);
            setError(null);

            if (!authUser.isAnonymous && (authUser.email || authUser.providerData.length > 0)) {
              await loadUserProfile(authUser.uid, authUser);
              await initializeWeeklyChallengeData(authUser);
              await initializeUserAchievements(authUser);
            } else {
              setUserProfile(null);
              setIsAuthenticated(false);
              setFriends([]);
              setFriendRequests([]);
            }
          } else {
            const backupRestored = await checkManualBackup();
            
            if (!backupRestored) {
              setIsLoading(false);
              setAuthLoading(false);
              setUserProfile(null);
              setIsAuthenticated(false);
              setFriends([]);
              setFriendRequests([]);
            } else {
              setIsLoading(false);
              setAuthLoading(false);
              setIsConnected(true);
            }
          }
        }, (error) => {
          if (mounted) {
            setError(error.message);
            setIsLoading(false);
            setAuthLoading(false);
            hasAuthResolved = true;
          }
        });

        setTimeout(async () => {
          if (mounted && !hasAuthResolved) {
            const backupRestored = await checkManualBackup();
            
            if (!backupRestored && !user && !emailAuthInProgress && !isAuthenticated) {
              signInAnonymouslyWithRetry();
            }
          }
        }, 3000);

        setTimeout(async () => {
          if (mounted && hasAuthResolved && !user && !emailAuthInProgress && !isAuthenticated) {
            const backupRestored = await checkManualBackup();
            
            if (!backupRestored) {
              signInAnonymouslyWithRetry();
            }
          }
        }, 5000);

        return () => unsubscribe();
      } catch (err) {
        if (mounted) {
          setError(err.message || 'Failed to initialize Firebase');
          setIsLoading(false);
          setAuthLoading(false);
          hasAuthResolved = true;
        }
      }
    };

    const signInAnonymouslyWithRetry = async (attempt = 1) => {
      if (emailAuthInProgress || isAuthenticated || (auth.currentUser && !auth.currentUser.isAnonymous)) {
        return;
      }
      
      const maxAttempts = 3;
      
      try {
        const userCredential = await signInAnonymously(auth);
        return userCredential.user;
      } catch (error) {
        if (!mounted || emailAuthInProgress) return;
        
        if (attempt < maxAttempts) {
          const delay = 500 + (attempt - 1) * 250;
          
          setTimeout(() => {
            if (mounted && !emailAuthInProgress) {
              signInAnonymouslyWithRetry(attempt + 1);
            }
          }, delay);
        } else {
          const errorMessage = `Anonymous authentication failed after ${maxAttempts} attempts`;
          
          setError(errorMessage);
          setIsLoading(false);
          setAuthLoading(false);
          setIsConnected(false);
        }
      }
    };

    initializeFirebase();

    return () => {
      mounted = false;
    };
  }, [emailAuthInProgress]);

  // Room Management
  const signInAnonymouslyIfNeeded = async () => {
    if (user && isConnected) {
      return user.uid;
    }

    if (isLoading) {
      return new Promise((resolve, reject) => {
        const checkInterval = 100;
        const maxWait = 5000;
        let elapsed = 0;

        const checkStatus = () => {
          if (user && isConnected) {
            resolve(user.uid);
            return;
          }

          if (error) {
            reject(new Error(error));
            return;
          }

          elapsed += checkInterval;
          if (elapsed >= maxWait) {
            reject(new Error('Authentication timeout'));
            return;
          }

          setTimeout(checkStatus, checkInterval);
        };

        checkStatus();
      });
    }

    try {
      const userCredential = await signInAnonymously(auth);
      
      setUser(userCredential.user);
      setIsConnected(true);
      setIsLoading(false);
      setError(null);
      
      return userCredential.user.uid;
    } catch (error) {
      setError(error.message);
      throw error;
    }
  };

  const isReady = () => {
    const ready = !!(user && isConnected && !isLoading);
    return ready;
  };

  const createRoom = async (playerName, gameSettings) => {
    try {
      const authUid = await signInAnonymouslyIfNeeded();
      if (!authUid) {
        throw new Error('Authentication failed');
      }

      const myPlayerId = await getActivePlayerId();
      const roomCode = Math.random().toString(36).substring(2, 6).toUpperCase();
      
      const roomRef = ref(database, `rooms/${roomCode}`);
      const playerRef = ref(database, `rooms/${roomCode}/players/${myPlayerId}`);
      
      const roomData = {
        roomCode,
        roomType: 'remote_multiplayer',
        isLiveTvRoom: false,
        hostId: myPlayerId,
        hostAuthUid: authUid,
        createdAt: serverTimestamp(),
        gameStatus: 'waiting',
        gameSettings,
      };
      
      const displayName = userProfile?.profile?.nickname || userProfile?.username || playerName.trim();
      
      const playerData = {
        id: myPlayerId,
        authUid,
        name: displayName,
        isHost: true,
        joinedAt: serverTimestamp(),
        isConnected: true,
        platform: Platform.OS,
        score: 0,
      };

      diagLog('createRoom:writeStart', { roomCode, myPlayerId, authUid, displayName, platform: Platform.OS });
      
      await Promise.all([
        set(roomRef, roomData),
        set(playerRef, playerData)
      ]);
      
      const onDisconnectRef = onDisconnect(playerRef);
      await onDisconnectRef.update({ isConnected: false });

      currentRoomRef.current = roomCode;
      setCurrentRoom(roomCode);
      return roomCode;
    } catch (error) {
      setError(`Failed to create room: ${error.message}`);
      throw error;
    }
  };

  // Remote Multiplayer "Join a Game": strictly blocks Live TV rooms
  const joinRoom = async (roomCode, playerName) => {
    if (!roomCode || !playerName) {
      const errorMsg = 'Room code and player name are required';
      setError(errorMsg);
      return Promise.reject(new Error(errorMsg));
    }
    
    try {
      const authUid = await signInAnonymouslyIfNeeded();
      if (!authUid) {
        throw new Error('Authentication failed');
      }

      const myPlayerId = await getActivePlayerId();
      const cleanCode = roomCode.toUpperCase().trim();
      const roomRef = ref(database, `rooms/${cleanCode}`);
      const snapshot = await get(roomRef);
      const roomData = snapshot.val();

      diagLog('joinRoom:roomSnapshot', {
        cleanCode,
        myPlayerId,
        authUid,
        roomType: roomData?.roomType || null,
        roomHostId: roomData?.hostId || null,
        existingPlayerKeys: Object.keys(roomData?.players || {}),
        platform: Platform.OS,
      });
      
      if (!roomData) {
        throw new Error('Room not found');
      }

      if (isLiveTvRoomData(roomData)) {
        throw new Error('This is a Live TV Stage room. Please join using "Connect to TV Game" instead.');
      }
      
      if (roomData.gameStatus && roomData.gameStatus !== 'waiting') {
        throw new Error('Game already started');
      }
      
      const playerRef = ref(database, `rooms/${cleanCode}/players/${myPlayerId}`);
      const displayName = userProfile?.profile?.nickname || userProfile?.username || playerName.trim();
      const isHostSlot = roomData.hostId === myPlayerId;
      
      const playerData = {
        id: myPlayerId,
        authUid,
        name: displayName,
        isHost: isHostSlot,
        joinedAt: serverTimestamp(),
        isConnected: true,
        platform: Platform.OS,
        score: 0,
      };
      
      await set(playerRef, playerData);
      
      const onDisconnectRef = onDisconnect(playerRef);
      await onDisconnectRef.update({ isConnected: false });

      currentRoomRef.current = cleanCode;
      setCurrentRoom(cleanCode);
      return cleanCode;
    } catch (error) {
      setError(`Failed to join room: ${error.message}`);
      throw error;
    }
  };

  // In-person "Connect to TV Game": joins rooms hosted by the Laptop MC / Live TV Stage
  const joinLiveTvRoom = async (roomCode, playerName) => {
    if (!roomCode || !playerName) {
      const errorMsg = 'Room code and player name are required';
      setError(errorMsg);
      return Promise.reject(new Error(errorMsg));
    }

    try {
      const authUid = await signInAnonymouslyIfNeeded();
      if (!authUid) {
        throw new Error('Authentication failed');
      }

      const myPlayerId = await getActivePlayerId();
      const cleanCode = roomCode.toUpperCase().trim();
      const roomRef = ref(database, `rooms/${cleanCode}`);
      const snapshot = await get(roomRef);
      const roomData = snapshot.val();

      if (!roomData) {
        throw new Error('Live TV room not found');
      }

      if (!isLiveTvRoomData(roomData)) {
        throw new Error('This code is for a remote multiplayer room. Use "Join a Game" instead.');
      }

      if (roomData.gameStatus && roomData.gameStatus !== 'waiting') {
        throw new Error('Game already started');
      }

      const playerRef = ref(database, `rooms/${cleanCode}/players/${myPlayerId}`);
      const displayName = userProfile?.profile?.nickname || userProfile?.username || playerName.trim();

      await set(playerRef, {
        id: myPlayerId,
        authUid,
        name: displayName,
        isHost: false,
        ready: false,
        joinedAt: serverTimestamp(),
        isConnected: true,
        platform: Platform.OS,
        score: 0,
      });

      const onDisconnectRef = onDisconnect(playerRef);
      await onDisconnectRef.update({ isConnected: false });

      currentRoomRef.current = cleanCode;
      setCurrentRoom(cleanCode);
      return cleanCode;
    } catch (error) {
      setError(`Failed to connect to TV room: ${error.message}`);
      throw error;
    }
  };

  const leaveRoom = async () => {
    const activeRoom = currentRoomRef.current || currentRoom;
    const myPlayerId = playerIdRef.current || playerId;
    if (!activeRoom || !myPlayerId || leavingRoomRef.current) {
      return;
    }

    leavingRoomRef.current = true;
    
    try {
      const roomRef = ref(database, `rooms/${activeRoom}`);
      const roomSnapshot = await get(roomRef);
      const roomData = roomSnapshot.val();

      const playerRef = ref(database, `rooms/${activeRoom}/players/${myPlayerId}`);
      await remove(playerRef);
      
      if (!roomData) {
        currentRoomRef.current = null;
        setCurrentRoom(null);
        return;
      }

      // Laptop MC owns live_tv rooms; phone players leaving should never promote themselves or wipe the room
      if (!isLiveTvRoomData(roomData) && roomData.hostId === myPlayerId) {
        const playersRef = ref(database, `rooms/${activeRoom}/players`);
        const playersSnapshot = await get(playersRef);
        const remainingPlayers = playersSnapshot.val();
        
        if (remainingPlayers && Object.keys(remainingPlayers).length > 0) {
          const newHostId = Object.keys(remainingPlayers)[0];
          await Promise.all([
            update(ref(database, `rooms/${activeRoom}`), { 
              hostId: newHostId,
              gameData: null,
              currentDare: null,
              dareVotes: null,
              readyReminder: null,
              answers: null,
              gameStatus: 'waiting',
              currentQuestionIndex: 0,
              currentPlayerId: null,
              performingDare: false,
              currentDarePlayerId: null,
              gameFinishing: false
            }),
            update(ref(database, `rooms/${activeRoom}/players/${newHostId}`), { 
              isHost: true,
              score: 0,
              rematchVote: null
            })
          ]);
        } else {
          await remove(roomRef);
        }
      }
      
      currentRoomRef.current = null;
      setCurrentRoom(null);
      setGameState(null);
      setPlayers({});
      setGlobalDare(null);
      setDareVotes({});
      
    } catch (error) {
      setError(`Failed to leave room: ${error.message}`);
    } finally {
      leavingRoomRef.current = false;
    }
  };

  const cleanupFinishedGame = async () => {
    const activeRoom = currentRoomRef.current || currentRoom;
    const myPlayerId = playerIdRef.current || playerId;
    if (!activeRoom) {
      return;
    }

    if (isLiveTvRoomData(gameState)) {
      return;
    }
    
    const isUserHost = 
      (gameState?.hostId === myPlayerId) ||
      Boolean(players && players[myPlayerId]?.isHost);
    
    if (!isUserHost) {
      return;
    }
    
    try {
      const cleanupData = {
        answers: null,
        currentDare: null,
        dareVotes: null,
        readyReminder: null,
        gameData: null,
        finishedAt: null,
        startedAt: null
      };
      
      const roomRef = ref(database, `rooms/${activeRoom}`);
      await update(roomRef, cleanupData);
      
      const playerUpdates = {};
      Object.keys(players || {}).forEach(pid => {
        playerUpdates[`players/${pid}/score`] = 0;
        playerUpdates[`players/${pid}/rematchVote`] = null;
      });
      
      if (Object.keys(playerUpdates).length > 0) {
        await update(roomRef, playerUpdates);
      }
      
    } catch (error) {
      // Silent fail
    }
  };

  const forceCleanup = async () => {
    try {
      currentRoomRef.current = null;
      setCurrentRoom(null);
      setGameState(null);
      setPlayers({});
      setGlobalDare(null);
      setDareVotes({});
      setError(null);
      
      if (global.multiplayerGameFlow?.resetState) {
        global.multiplayerGameFlow.resetState();
      }
      
      if (__DEV__ && global.gc) {
        global.gc();
      }
      
    } catch (error) {
      // Silent fail
    }
  };

  const removePlayerFromRoom = async (targetPlayerId) => {
    const activeRoom = currentRoomRef.current || currentRoom;
    const myPlayerId = playerIdRef.current || playerId;
    if (!activeRoom || !gameState || gameState.hostId !== myPlayerId) {
      return false;
    }
    
    try {
      const playerRef = ref(database, `rooms/${activeRoom}/players/${targetPlayerId}`);
      await remove(playerRef);
      return true;
    } catch (error) {
      setError(`Failed to remove player: ${error.message}`);
      return false;
    }
  };

  const startGame = async (gameMode, packName, questions, timeLimit, rounds = 5, packVersion = 1) => {
    const activeRoom = currentRoomRef.current || currentRoom;
    if (!activeRoom || !user) {
      throw new Error('No active room or user not authenticated');
    }

    if (!gameMode || !packName || !Array.isArray(questions) || questions.length === 0) {
      throw new Error('Invalid game parameters: missing gameMode, packName, or questions');
    }

    try {
      if (!user.isAnonymous) {
        try {
          const idToken = await user.getIdToken();
          const authRes = await fetch(
            'https://us-central1-triviadare-92612.cloudfunctions.net/authorizeRoomPack',
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify({
                roomCode: activeRoom,
                packId: packName,
                packVersion,
              }),
            }
          );
          const authData = await authRes.json();
          if (!authRes.ok || !authData.success) {
            if (!__DEV__) {
              throw new Error(authData.error || 'Host is not authorized to start this pack');
            }
          }
        } catch (authErr) {
          if (!__DEV__) throw authErr;
        }
      }

      const playersCount = Object.keys(players || {}).length || 2;
      const totalQuestionsNeeded = rounds * playersCount;
      const gameQuestions = questions.slice(0, totalQuestionsNeeded);

      const gameData = {
        gameMode,
        packName,
        packId: packName,
        packVersion,
        packDisplayName: packName,
        questions: gameQuestions,
        timeLimit,
        rounds,
        totalQuestions: gameQuestions.length,
        createdAt: new Date().toISOString(),
      };

      const roomRef = ref(database, `rooms/${activeRoom}`);

      const updateData = {
        gameStatus: 'playing',
        packId: packName,
        packVersion,
        currentQuestionIndex: 0,
        gameData,
        startedAt: serverTimestamp(),
      };

      await update(roomRef, updateData);

      return true;
    } catch (error) {
      setError(`Failed to start game: ${error.message}`);
      throw error;
    }
  };

  // Room Listeners
  useEffect(() => {
    if (!currentRoom || !user?.uid) {
      setGameState(null);
      setPlayers({});
      setGlobalDare(null);
      setDareVotes({});
      return;
    }

    const subscribedRoom = currentRoom;
    let isActive = true;
    
    try {
      const roomRef = ref(database, `rooms/${subscribedRoom}`);
      const playersRef = ref(database, `rooms/${subscribedRoom}/players`);
      const dareRef = ref(database, `rooms/${subscribedRoom}/currentDare`);
      const dareVotesRef = ref(database, `rooms/${subscribedRoom}/dareVotes`);
      
      const roomUnsubscribe = onValue(roomRef, (snapshot) => {
        if (!isActive || currentRoomRef.current !== subscribedRoom) return;
        
        const data = snapshot.val();
        if (data) {
          setGameState(data);
        } else {
          currentRoomRef.current = null;
          setCurrentRoom(null);
          setGameState(null);
          setPlayers({});
          if (Platform.OS === 'ios') {
            Alert.alert('Room Closed', 'The game room has been closed by the host.');
          }
        }
      });
      
      const playersUnsubscribe = onValue(playersRef, (snapshot) => {
        if (!isActive || currentRoomRef.current !== subscribedRoom) return;
        
        const data = snapshot.val() || {};
        diagLog('listener:players', {
          subscribedRoom,
          myPlayerId: playerIdRef.current,
          keys: Object.keys(data),
          summary: Object.entries(data).map(([id, p]) => ({ id, name: p?.name, isHost: p?.isHost })),
        });
        setPlayers(data);
      });
      
      const dareUnsubscribe = onValue(dareRef, (snapshot) => {
        if (!isActive || currentRoomRef.current !== subscribedRoom) return;
        setGlobalDare(snapshot.val());
      });
      
      const votesUnsubscribe = onValue(dareVotesRef, (snapshot) => {
        if (!isActive || currentRoomRef.current !== subscribedRoom) return;
        setDareVotes(snapshot.val() || {});
      });
      
      return () => {
        isActive = false;
        try {
          roomUnsubscribe();
          playersUnsubscribe();
          dareUnsubscribe();
          votesUnsubscribe();
        } catch (error) {
          // Silent fail
        }
      };
    } catch (error) {
      setError(`Failed to connect to room: ${error.message}`);
    }
  }, [currentRoom, user?.uid]);

  const updateGameState = async (updates) => {
    const activeRoom = currentRoomRef.current || currentRoom;
    if (!activeRoom || !user) {
      return false;
    }
    
    try {
      const gameStateRef = ref(database, `rooms/${activeRoom}`);
      await update(gameStateRef, updates);
      return true;
    } catch (error) {
      setError(`Failed to update game: ${error.message}`);
      return false;
    }
  };

  const updatePlayerData = async (updates, targetPlayerId = null) => {
    const activeRoom = currentRoomRef.current || currentRoom;
    const myPlayerId = playerIdRef.current || playerId;
    if (!activeRoom || !myPlayerId) {
      return false;
    }
    
    try {
      const targetId = targetPlayerId || myPlayerId;
      const playerRef = ref(database, `rooms/${activeRoom}/players/${targetId}`);
      await update(playerRef, updates);
      return true;
    } catch (error) {
      setError(`Failed to update player data: ${error.message}`);
      return false;
    }
  };

  const sendLobbyReadyReminder = async (targetPlayerIds = []) => {
    const activeRoom = currentRoomRef.current || currentRoom;
    const myPlayerId = playerIdRef.current || playerId;
    if (!activeRoom || !myPlayerId) {
      return false;
    }

    try {
      const hostPlayer = players?.[myPlayerId];
      const hostName =
        hostPlayer?.name ||
        userProfile?.profile?.nickname ||
        userProfile?.username ||
        'The host';

      const normalizedTargets = Array.isArray(targetPlayerIds)
        ? targetPlayerIds.filter(Boolean)
        : [];

      await update(ref(database, `rooms/${activeRoom}`), {
        readyReminder: {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          fromHostId: myPlayerId,
          fromHostName: hostName,
          targetPlayerIds: normalizedTargets,
          sentAt: new Date().toISOString(),
        },
      });
      return true;
    } catch (error) {
      setError(`Failed to send ready reminder: ${error.message}`);
      return false;
    }
  };

  const submitAnswer = async (answer, isCorrect) => {
    const activeRoom = currentRoomRef.current || currentRoom;
    const myPlayerId = playerIdRef.current || playerId;
    if (!activeRoom || !myPlayerId || !gameState) {
      return false;
    }
    
    try {
      const playerRef = ref(database, `rooms/${activeRoom}/players/${myPlayerId}`);
      const answerRef = ref(database, `rooms/${activeRoom}/answers/${gameState.currentQuestionIndex}/${myPlayerId}`);
      
      const answerData = {
        playerId: myPlayerId,
        answer,
        isCorrect,
        timestamp: serverTimestamp()
      };
      
      const operations = [set(answerRef, answerData)];
      
      if (isCorrect) {
        const currentPlayerData = players[myPlayerId] || {};
        const currentScore = currentPlayerData.score || 0;
        const delta = isLiveTvRoomData(gameState) ? 250 : 1;
        operations.push(update(playerRef, { score: currentScore + delta }));
      }
      
      await Promise.all(operations);
      return true;
    } catch (error) {
      setError(`Failed to submit answer: ${error.message}`);
      return false;
    }
  };

  const generateAndSetDare = async () => {
    const activeRoom = currentRoomRef.current || currentRoom;
    if (!activeRoom) {
      return null;
    }
    
    try {
      const daresData = require('../../dares/dare.json');
      
      const randomIndex = Math.floor(Math.random() * daresData.length);
      const selectedDare = daresData[randomIndex];
      
      const dareRef = ref(database, `rooms/${activeRoom}/currentDare`);
      const dareData = {
        text: selectedDare,
        timestamp: serverTimestamp(),
        pointValue: 250
      };
      
      await set(dareRef, dareData);
      
      return selectedDare;
    } catch (error) {
      setError(`Failed to generate dare: ${error.message}`);
      return null;
    }
  };

  const submitDareVote = async (isCompleted) => {
    const activeRoom = currentRoomRef.current || currentRoom;
    const myPlayerId = playerIdRef.current || playerId;
    if (!activeRoom || !myPlayerId) {
      return false;
    }
    
    try {
      const voteRef = ref(database, `rooms/${activeRoom}/dareVotes/${myPlayerId}`);
      await set(voteRef, isCompleted);
      
      return true;
    } catch (error) {
      setError(`Failed to submit vote: ${error.message}`);
      return false;
    }
  };

  const processDareVotes = async () => {
    const activeRoom = currentRoomRef.current || currentRoom;
    const myPlayerId = playerIdRef.current || playerId;
    if (!activeRoom || !gameState) {
      return false;
    }
    if (!isLiveTvRoomData(gameState) && gameState.hostId !== myPlayerId) {
      return false;
    }
    
    try {
      const [votesSnapshot, playersSnapshot] = await Promise.all([
        get(ref(database, `rooms/${activeRoom}/dareVotes`)),
        get(ref(database, `rooms/${activeRoom}/players`))
      ]);
      
      const votes = votesSnapshot.val() || {};
      const roomPlayers = playersSnapshot.val() || {};
      
      const playerIds = Object.keys(roomPlayers);
      const votedIds = Object.keys(votes);
      
      if (votedIds.length >= playerIds.length) {
        const positiveVotes = Object.values(votes).filter(v => v === true).length;
        const majority = positiveVotes >= Math.ceil(playerIds.length / 2);
        
        const darePlayerId = gameState.currentDarePlayerId;
        
        const operations = [];
        
        if (majority && darePlayerId) {
          const playerData = roomPlayers[darePlayerId];
          
          if (playerData) {
            const currentScore = playerData.score || 0;
            const darePoints = 250;
            
            operations.push(
              update(ref(database, `rooms/${activeRoom}/players/${darePlayerId}`), {
                score: currentScore + darePoints
              })
            );
          }
        }
        
        operations.push(
          update(ref(database, `rooms/${activeRoom}`), {
            currentDare: null,
            dareVotes: null,
            performingDare: false,
            currentDarePlayerId: null
          })
        );
        
        await Promise.all(operations);
        
        return true;
      }
      
      return false;
    } catch (error) {
      setError(`Failed to process votes: ${error.message}`);
      return false;
    }
  };

  const getLeaderboardPlayers = () => {
    if (!players) return [];
    
    return Object.values(players)
      .sort((a, b) => (b.score || 0) - (a.score || 0));
  };

  const clearError = () => {
    setError(null);
  };

  const activePlayerId = playerIdRef.current || playerId;

  // Context Value
  const value = {
    user,
    playerId: activePlayerId,
    isLoading,
    isConnected,
    currentRoom,
    players,
    gameState,
    error,
    clearError,

    userProfile,
    isAuthenticated,
    authLoading,
    emailAuthInProgress,

    // v1.1 Entitlements
    unlockedPacks,
    legacyMigratedAt,
    grantUnlockedPack,

    signUpWithEmail,
    signInWithUsernameOrEmail,
    signOutUser,
    resetPasswordByUsername,
    deleteUserAccount,
    reauthenticateUser,

    loadUserProfile,
    checkUsernameAvailability,

    updateUserNickname,
    validateNickname,
    getNicknameChangeInfo,
    resetNicknameToDefault,

    registerDeviceToken,
    updateNotificationPreferences,

    awardXP,
    markWeeklyChallengeCompleted,
    getWeeklyChallengeCompletion,
    getWeeklyChallengeStats,
    resetWeeklyXP,
    refreshUserProfile,
    initializeWeeklyChallengeData,
    incrementChallengesSent,
    incrementChallengesWon,
    incrementPerfectGames,
    incrementTotalGamesPlayed,

    initializeUserAchievements,
    cleanupAchievementsOnSignOut,
    getAchievementTracker,
    syncAchievementTrackerToFirebase,
    getAchievementTrackerStats,
    initializeAchievementTracker,
    syncAchievementToFirebase,
    syncAchievementsOnLogin,
    checkUnsyncedAchievements,

    friends,
    friendRequests,
    friendsLoading,
    getFriends,
    searchUsers,
    sendFriendRequest,
    getFriendRequests,
    respondToFriendRequest,
    removeFriend,
    updateConnectionStrength,
    updateUserSearchIndex,

    sendChallenge,
    respondToChallenge,
    updateChallenge,
    getChallenges,
    joinChallengeRoom,
    connectToRoom,
    cleanupExpiredChallenges,
    updateConnectionStrengthAfterChallenge,

    getFriendsLeaderboard,
    calculateWeeklyStats,
    getWeeklyResetInfo,
    checkAndPerformWeeklyReset,
    getUserLeaderboardPosition,

    saveGameResult,
    getUserProgression,
    getPackStats,
    getLeaderboard,

    createRoom,
    joinRoom,
    joinLiveTvRoom,
    leaveRoom,
    removePlayerFromRoom,
    signInAnonymouslyIfNeeded,
    isReady,
    isHost: gameState?.hostId === activePlayerId,
    isLiveTvRoom: isLiveTvRoomData(gameState),
    
    startGame,
    updateGameState,
    updatePlayerData,
    sendLobbyReadyReminder,
    submitAnswer,
    getLeaderboard: getLeaderboardPlayers,
    
    globalDare,
    dareVotes,
    generateAndSetDare,
    submitDareVote,
    processDareVotes,

    cleanupFinishedGame,
    forceCleanup
  };

  return (
    <FirebaseContext.Provider value={value}>
      {children}
    </FirebaseContext.Provider>
  );
};
export const useFirebase = () => useContext(FirebaseContext);
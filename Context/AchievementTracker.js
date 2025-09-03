import AsyncStorage from '@react-native-async-storage/async-storage';
import { ref, get, set } from 'firebase/database';
import { unlockAchievementHelper, loadAchievements, getUnacknowledgedAchievements } from './AchievementModal';

class AchievementTracker {
  constructor() {
    this.gameStats = {
      gamesPlayed: 0,
      currentCorrectStreak: 0,
      maxCorrectStreak: 0,
      uniquePlayers: new Set(),
      gamesInCurrentSession: 0,
      usedPacks: new Set(),
      daresCompleted: 0,
      fastestAnswerTime: null,
      triviaOnlyGamesCompleted: 0,
      daresOnlyGamesCompleted: 0,
      triviaDareGamesCompleted: 0,
      perfectGames: 0,
      currentGameWrongAnswers: 0,
      purchasedPacks: new Set(),
      quickestDareTime: null,
      lightningAnswerAchieved: false,
    };
    
    this.lastCheckTime = 0;
    this.checkCooldown = 3000;
    this.recentlyUnlocked = new Set();
    this.isChecking = false;
    
    this.isFirebaseEnabled = false;
    this.firebaseContext = null;
    this.lastFirebaseSync = 0;
    this.syncCooldown = 10000;
  }

  async initializeWithFirebase(firebaseContext = null) {
    try {
      if (firebaseContext && firebaseContext.user && !firebaseContext.user.isAnonymous) {
        this.firebaseContext = {
          user: firebaseContext.user,
          database: firebaseContext.database,
          isAuthenticated: firebaseContext.isAuthenticated,
          userProfile: firebaseContext.userProfile,
          syncAchievementToFirebase: firebaseContext.syncAchievementToFirebase
        };
        this.isFirebaseEnabled = true;
        
        await this.loadStats();
        await this.syncWithFirebase();
      } else {
        this.isFirebaseEnabled = false;
        this.firebaseContext = null;
        await this.loadStats();
      }
    } catch (error) {
      console.error('[AchievementTracker] Error initializing with Firebase:', error);
      this.isFirebaseEnabled = false;
      this.firebaseContext = null;
      await this.loadStats();
    }
  }

  async syncNewAchievementToFirebase(achievementId) {
    if (!this.isFirebaseEnabled || !this.firebaseContext) return;
    
    try {
      if (this.firebaseContext.syncAchievementToFirebase) {
        await this.firebaseContext.syncAchievementToFirebase(achievementId);
      } else if (this.firebaseContext.database && this.firebaseContext.user) {
        const achievementRef = ref(
          this.firebaseContext.database, 
          `users/${this.firebaseContext.user.uid}/achievements/${achievementId}`
        );
        await set(achievementRef, {
          unlockedDate: new Date().toISOString()
        });
      }
    } catch (error) {
      console.error('[AchievementTracker] Failed to sync achievement to Firebase:', error);
    }
  }

  async loadStatsFromFirebase() {
    if (!this.isFirebaseEnabled || !this.firebaseContext) {
      return null;
    }

    try {
      const database = this.firebaseContext.database;
      if (!database) {
        return null;
      }
      
      const statsRef = ref(database, `users/${this.firebaseContext.user.uid}/achievementStats`);
      const snapshot = await get(statsRef);
      
      if (snapshot.exists()) {
        const firebaseStats = snapshot.val();
        
        const parsedStats = {
          ...firebaseStats,
          purchasedPacks: firebaseStats.purchasedPacks ? JSON.parse(firebaseStats.purchasedPacks) : [],
          usedPacks: firebaseStats.usedPacks ? JSON.parse(firebaseStats.usedPacks) : [],
          uniquePlayers: firebaseStats.uniquePlayers ? JSON.parse(firebaseStats.uniquePlayers) : []
        };
        
        return parsedStats;
      } else {
        return null;
      }
    } catch (error) {
      console.error('[AchievementTracker] Error loading stats from Firebase:', error);
      return null;
    }
  }

  async saveStatsToFirebase() {
    if (!this.isFirebaseEnabled || !this.firebaseContext) {
      return false;
    }

    try {
      const database = this.firebaseContext.database;
      if (!database) {
        return false;
      }
      
      const statsRef = ref(database, `users/${this.firebaseContext.user.uid}/achievementStats`);
      
      const firebaseStats = {
        ...this.gameStats,
        purchasedPacks: JSON.stringify(Array.from(this.gameStats.purchasedPacks || [])),
        usedPacks: JSON.stringify(Array.from(this.gameStats.usedPacks || [])),
        uniquePlayers: JSON.stringify(Array.from(this.gameStats.uniquePlayers || [])),
        lastSyncedAt: new Date().toISOString()
      };
      
      await set(statsRef, firebaseStats);
      return true;
    } catch (error) {
      console.error('[AchievementTracker] Error saving stats to Firebase:', error);
      return false;
    }
  }

  mergeStats(localStats, firebaseStats) {
    if (!firebaseStats) return localStats;
    if (!localStats) return firebaseStats;
    
    const merged = {
      gamesPlayed: Math.max(localStats.gamesPlayed || 0, firebaseStats.gamesPlayed || 0),
      currentCorrectStreak: Math.max(localStats.currentCorrectStreak || 0, firebaseStats.currentCorrectStreak || 0),
      maxCorrectStreak: Math.max(localStats.maxCorrectStreak || 0, firebaseStats.maxCorrectStreak || 0),
      perfectGames: Math.max(localStats.perfectGames || 0, firebaseStats.perfectGames || 0),
      daresCompleted: Math.max(localStats.daresCompleted || 0, firebaseStats.daresCompleted || 0),
      triviaOnlyGamesCompleted: Math.max(localStats.triviaOnlyGamesCompleted || 0, firebaseStats.triviaOnlyGamesCompleted || 0),
      daresOnlyGamesCompleted: Math.max(localStats.daresOnlyGamesCompleted || 0, firebaseStats.daresOnlyGamesCompleted || 0),
      triviaDareGamesCompleted: Math.max(localStats.triviaDareGamesCompleted || 0, firebaseStats.triviaDareGamesCompleted || 0),
      gamesInCurrentSession: localStats.gamesInCurrentSession || 0,
      lightningAnswerAchieved: localStats.lightningAnswerAchieved || firebaseStats.lightningAnswerAchieved || false,
      currentGameWrongAnswers: localStats.currentGameWrongAnswers || 0,
      
      fastestAnswerTime: (() => {
        const local = localStats.fastestAnswerTime;
        const firebase = firebaseStats.fastestAnswerTime;
        if (!local) return firebase;
        if (!firebase) return local;
        return Math.min(local, firebase);
      })(),
      
      quickestDareTime: (() => {
        const local = localStats.quickestDareTime;
        const firebase = firebaseStats.quickestDareTime;
        if (!local) return firebase;
        if (!firebase) return local;
        return Math.min(local, firebase);
      })(),
      
      purchasedPacks: new Set([
        ...(Array.from(localStats.purchasedPacks || [])),
        ...(firebaseStats.purchasedPacks || [])
      ]),
      
      usedPacks: new Set([
        ...(Array.from(localStats.usedPacks || [])),
        ...(firebaseStats.usedPacks || [])
      ]),
      
      uniquePlayers: new Set([
        ...(Array.from(localStats.uniquePlayers || [])),
        ...(firebaseStats.uniquePlayers || [])
      ])
    };
    
    return merged;
  }

  async syncWithFirebase() {
    if (!this.isFirebaseEnabled || !this.firebaseContext) {
      return false;
    }

    const now = Date.now();
    if (now - this.lastFirebaseSync < this.syncCooldown) {
      return false;
    }

    try {
      const firebaseStats = await this.loadStatsFromFirebase();
      
      if (firebaseStats) {
        const mergedStats = this.mergeStats(this.gameStats, firebaseStats);
        this.gameStats = mergedStats;
        await this.saveStatsLocally();
      }
      
      const success = await this.saveStatsToFirebase();
      
      if (success) {
        this.lastFirebaseSync = now;
      }
      
      return success;
    } catch (error) {
      console.error('[AchievementTracker] Error syncing with Firebase:', error);
      return false;
    }
  }

  async loadStats() {
    try {
      const savedStats = await AsyncStorage.getItem('gameStats');
      if (savedStats) {
        const parsed = JSON.parse(savedStats);
        this.gameStats = {
          ...this.gameStats,
          ...parsed,
          uniquePlayers: new Set(parsed.uniquePlayers || []),
          purchasedPacks: new Set(parsed.purchasedPacks || []),
          usedPacks: new Set(parsed.usedPacks || [])
        };
      }
    } catch (error) {
      console.error('[AchievementTracker] Error loading local stats:', error);
    }
  }

  async saveStatsLocally() {
    try {
      const statsToSave = {
        ...this.gameStats,
        uniquePlayers: Array.from(this.gameStats.uniquePlayers),
        purchasedPacks: Array.from(this.gameStats.purchasedPacks),
        usedPacks: Array.from(this.gameStats.usedPacks)
      };
      await AsyncStorage.setItem('gameStats', JSON.stringify(statsToSave));
    } catch (error) {
      console.error('[AchievementTracker] Error saving local stats:', error);
    }
  }

  async saveStats() {
    try {
      await this.saveStatsLocally();
      
      if (this.isFirebaseEnabled && this.firebaseContext) {
        const now = Date.now();
        if (now - this.lastFirebaseSync >= this.syncCooldown) {
          this.saveStatsToFirebase()
            .then(success => {
              if (success) {
                this.lastFirebaseSync = now;
              }
            })
            .catch(error => {
              console.error('[AchievementTracker] Background Firebase sync failed:', error);
            });
        }
      }
    } catch (error) {
      console.error('[AchievementTracker] Error saving stats:', error);
    }
  }

  async unlockAchievement(achievementId) {
    try {
      let result;
      
      if (this.isFirebaseEnabled && this.firebaseContext) {
        result = await unlockAchievementHelper(achievementId, this.firebaseContext);
      } else {
        result = await unlockAchievementHelper(achievementId);
      }
      
      if (result) {
        await this.syncNewAchievementToFirebase(achievementId);
      }
      
      return result;
    } catch (error) {
      console.error('[AchievementTracker] Error unlocking achievement:', achievementId, error);
      return null;
    }
  }

  async checkAndUnlockAchievements() {
    const now = Date.now();
    
    if (now - this.lastCheckTime < this.checkCooldown) {
      return;
    }
    
    if (this.isChecking) {
      return;
    }
    
    this.isChecking = true;
    this.lastCheckTime = now;
    
    try {
      const achievementsToUnlock = [];

      if (this.gameStats.gamesPlayed >= 1 && !this.recentlyUnlocked.has('first_game')) {
        achievementsToUnlock.push('first_game');
      }

      if (this.gameStats.gamesPlayed >= 10 && !this.recentlyUnlocked.has('trivia_master')) {
        achievementsToUnlock.push('trivia_master');
      }
      if (this.gameStats.gamesPlayed >= 25 && !this.recentlyUnlocked.has('games_25')) {
        achievementsToUnlock.push('games_25');
      }
      if (this.gameStats.gamesPlayed >= 50 && !this.recentlyUnlocked.has('games_50')) {
        achievementsToUnlock.push('games_50');
      }
      if (this.gameStats.gamesPlayed >= 100 && !this.recentlyUnlocked.has('games_100')) {
        achievementsToUnlock.push('games_100');
      }

      if (this.gameStats.daresOnlyGamesCompleted >= 1) {
        if (!this.recentlyUnlocked.has('dares_only')) {
          achievementsToUnlock.push('dares_only');
        }
        if (!this.recentlyUnlocked.has('dares_only_debut')) {
          achievementsToUnlock.push('dares_only_debut');
        }
      }
      if (this.gameStats.daresOnlyGamesCompleted >= 10 && !this.recentlyUnlocked.has('dares_only_master')) {
        achievementsToUnlock.push('dares_only_master');
      }
      
      if (this.gameStats.triviaOnlyGamesCompleted >= 1 && !this.recentlyUnlocked.has('trivia_only_debut')) {
        achievementsToUnlock.push('trivia_only_debut');
      }
      if (this.gameStats.triviaOnlyGamesCompleted >= 10 && !this.recentlyUnlocked.has('trivia_only_master')) {
        achievementsToUnlock.push('trivia_only_master');
      }

      if (this.gameStats.triviaDareGamesCompleted >= 5 && 
          this.gameStats.triviaOnlyGamesCompleted >= 5 && 
          this.gameStats.daresOnlyGamesCompleted >= 5 &&
          !this.recentlyUnlocked.has('mixed_master')) {
        achievementsToUnlock.push('mixed_master');
      }

      if (this.gameStats.maxCorrectStreak >= 5 && !this.recentlyUnlocked.has('streak_5')) {
        achievementsToUnlock.push('streak_5');
      }
      if (this.gameStats.maxCorrectStreak >= 10 && !this.recentlyUnlocked.has('streak_10')) {
        achievementsToUnlock.push('streak_10');
      }
      if (this.gameStats.maxCorrectStreak >= 25 && !this.recentlyUnlocked.has('streak_25')) {
        achievementsToUnlock.push('streak_25');
      }

      if (this.gameStats.perfectGames >= 1 && !this.recentlyUnlocked.has('perfect_game')) {
        achievementsToUnlock.push('perfect_game');
      }

      if (this.gameStats.fastestAnswerTime && this.gameStats.fastestAnswerTime < 3000 && !this.recentlyUnlocked.has('speed_demon')) {
        achievementsToUnlock.push('speed_demon');
      }
      if (this.gameStats.lightningAnswerAchieved && !this.recentlyUnlocked.has('lightning_round')) {
        achievementsToUnlock.push('lightning_round');
      }

      if (this.gameStats.daresCompleted >= 10 && !this.recentlyUnlocked.has('dare_enthusiast')) {
        achievementsToUnlock.push('dare_enthusiast');
      }
      if (this.gameStats.daresCompleted >= 25 && !this.recentlyUnlocked.has('dare_master')) {
        achievementsToUnlock.push('dare_master');
      }
      if (this.gameStats.daresCompleted >= 50 && !this.recentlyUnlocked.has('dare_legend')) {
        achievementsToUnlock.push('dare_legend');
      }

      if (this.gameStats.quickestDareTime && this.gameStats.quickestDareTime < 10000 && !this.recentlyUnlocked.has('quick_dare')) {
        achievementsToUnlock.push('quick_dare');
      }

      if (this.gameStats.gamesInCurrentSession >= 3 && !this.recentlyUnlocked.has('session_player')) {
        achievementsToUnlock.push('session_player');
      }
      if (this.gameStats.gamesInCurrentSession >= 5 && !this.recentlyUnlocked.has('marathon_player')) {
        achievementsToUnlock.push('marathon_player');
      }

      if (this.gameStats.usedPacks.size >= 3 && !this.recentlyUnlocked.has('pack_explorer')) {
        achievementsToUnlock.push('pack_explorer');
      }

      if (this.gameStats.purchasedPacks.size >= 1 && !this.recentlyUnlocked.has('pack_collector')) {
        achievementsToUnlock.push('pack_collector');
      }
      if (this.gameStats.purchasedPacks.size >= 3 && !this.recentlyUnlocked.has('pack_enthusiast')) {
        achievementsToUnlock.push('pack_enthusiast');
      }
      if (this.gameStats.purchasedPacks.size >= 5 && !this.recentlyUnlocked.has('pack_library')) {
        achievementsToUnlock.push('pack_library');
      }

      const TOTAL_PACKS_AVAILABLE = 10;
      if (this.gameStats.purchasedPacks.size >= TOTAL_PACKS_AVAILABLE && !this.recentlyUnlocked.has('pack_completionist')) {
        achievementsToUnlock.push('pack_completionist');
      }

      if (achievementsToUnlock.length > 0) {
        for (let i = 0; i < achievementsToUnlock.length; i++) {
          const achievementId = achievementsToUnlock[i];
          
          try {
            const result = await this.unlockAchievement(achievementId);
            
            if (result) {
              this.recentlyUnlocked.add(achievementId);
              
              setTimeout(() => {
                this.recentlyUnlocked.delete(achievementId);
              }, 60000);
            }
            
            if (i < achievementsToUnlock.length - 1) {
              await new Promise(resolve => setTimeout(resolve, 200));
            }
            
          } catch (error) {
            console.error(`[AchievementTracker] Error unlocking achievement ${achievementId}:`, error);
          }
        }
      }

      await this.checkCompletionistAchievement();
      
    } catch (error) {
      console.error('[AchievementTracker] Error in checkAndUnlockAchievements:', error);
    } finally {
      this.isChecking = false;
    }
  }

  async checkCompletionistAchievement() {
    if (this.recentlyUnlocked.has('completionist')) {
      return;
    }
    
    try {
      let achievements;
      
      if (this.isFirebaseEnabled && this.firebaseContext) {
        achievements = await loadAchievements(this.firebaseContext);
      } else {
        achievements = await loadAchievements();
      }
      
      const nonCompletionistAchievements = achievements.filter(a => a.id !== 'completionist');
      const unlockedNonCompletionist = nonCompletionistAchievements.filter(a => a.unlocked);
      
      if (unlockedNonCompletionist.length === nonCompletionistAchievements.length) {
        const result = await this.unlockAchievement('completionist');
        if (result) {
          this.recentlyUnlocked.add('completionist');
          
          setTimeout(() => {
            this.recentlyUnlocked.delete('completionist');
          }, 120000);
        }
      }
    } catch (error) {
      console.error('[AchievementTracker] Error checking completionist achievement:', error);
    }
  }

  async clearFirebaseState() {
    this.isFirebaseEnabled = false;
    this.firebaseContext = null;
    this.lastFirebaseSync = 0;
  }
  
  async trackGameStart(players, gameMode = 'TriviaDare', packName = null) {
    await this.loadStats();
    
    players.forEach(player => this.gameStats.uniquePlayers.add(player));
    
    if (packName) {
      this.gameStats.usedPacks.add(packName);
    }
    
    this.gameStats.currentGameWrongAnswers = 0;
    
    await this.saveStats();
    await this.checkGameStartAchievements();
  }

  async checkGameStartAchievements() {
    const achievementsToCheck = [];
    
    if (this.gameStats.usedPacks.size >= 3 && !this.recentlyUnlocked.has('pack_explorer')) {
      achievementsToCheck.push('pack_explorer');
    }
    
    if (achievementsToCheck.length > 0) {
      for (const achievementId of achievementsToCheck) {
        const result = await this.unlockAchievement(achievementId);
        if (result) {
          this.recentlyUnlocked.add(achievementId);
          setTimeout(() => this.recentlyUnlocked.delete(achievementId), 60000);
        }
      }
    }
  }

  async trackGameComplete(gameMode = 'TriviaDare') {
    await this.loadStats();
    
    this.gameStats.gamesPlayed++;
    this.gameStats.gamesInCurrentSession++;
    
    switch(gameMode) {
      case 'DaresONLY':
        this.gameStats.daresOnlyGamesCompleted++;
        break;
      case 'TriviaONLY':
        this.gameStats.triviaOnlyGamesCompleted++;
        break;
      case 'TriviaDare':
      default:
        this.gameStats.triviaDareGamesCompleted++;
        break;
    }
    
    if (this.gameStats.currentGameWrongAnswers === 0) {
      this.gameStats.perfectGames++;
    }
    
    await this.saveStats();
    await this.checkGameCompletionAchievements();
  }

  async checkGameCompletionAchievements() {
    const achievementsToCheck = [];
    
    if (this.gameStats.gamesPlayed >= 1 && !this.recentlyUnlocked.has('first_game')) {
      achievementsToCheck.push('first_game');
    }
    if (this.gameStats.gamesPlayed >= 10 && !this.recentlyUnlocked.has('trivia_master')) {
      achievementsToCheck.push('trivia_master');
    }
    if (this.gameStats.gamesPlayed >= 25 && !this.recentlyUnlocked.has('games_25')) {
      achievementsToCheck.push('games_25');
    }
    if (this.gameStats.gamesPlayed >= 50 && !this.recentlyUnlocked.has('games_50')) {
      achievementsToCheck.push('games_50');
    }
    if (this.gameStats.gamesPlayed >= 100 && !this.recentlyUnlocked.has('games_100')) {
      achievementsToCheck.push('games_100');
    }
    
    if (this.gameStats.perfectGames >= 1 && !this.recentlyUnlocked.has('perfect_game')) {
      achievementsToCheck.push('perfect_game');
    }
    
    if (this.gameStats.gamesInCurrentSession >= 3 && !this.recentlyUnlocked.has('session_player')) {
      achievementsToCheck.push('session_player');
    }
    if (this.gameStats.gamesInCurrentSession >= 5 && !this.recentlyUnlocked.has('marathon_player')) {
      achievementsToCheck.push('marathon_player');
    }
    
    if (this.gameStats.daresOnlyGamesCompleted >= 1) {
      if (!this.recentlyUnlocked.has('dares_only')) achievementsToCheck.push('dares_only');
      if (!this.recentlyUnlocked.has('dares_only_debut')) achievementsToCheck.push('dares_only_debut');
    }
    if (this.gameStats.triviaOnlyGamesCompleted >= 1 && !this.recentlyUnlocked.has('trivia_only_debut')) {
      achievementsToCheck.push('trivia_only_debut');
    }
    
    if (achievementsToCheck.length > 0) {
      for (const achievementId of achievementsToCheck) {
        const result = await this.unlockAchievement(achievementId);
        if (result) {
          this.recentlyUnlocked.add(achievementId);
          setTimeout(() => this.recentlyUnlocked.delete(achievementId), 60000);
        }
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
  }

  async trackCorrectAnswer(answerTime) {
    await this.loadStats();
    
    this.gameStats.currentCorrectStreak++;
    this.gameStats.maxCorrectStreak = Math.max(
      this.gameStats.maxCorrectStreak, 
      this.gameStats.currentCorrectStreak
    );

    if (!this.gameStats.fastestAnswerTime || answerTime < this.gameStats.fastestAnswerTime) {
      this.gameStats.fastestAnswerTime = answerTime;
    }

    if (answerTime < 2000) {
      this.gameStats.lightningAnswerAchieved = true;
    }
    
    await this.saveStats();
    await this.checkAnswerAchievements(answerTime);
  }

  async checkAnswerAchievements(answerTime) {
    const achievementsToCheck = [];
    
    if (this.gameStats.maxCorrectStreak >= 5 && !this.recentlyUnlocked.has('streak_5')) {
      achievementsToCheck.push('streak_5');
    }
    if (this.gameStats.maxCorrectStreak >= 10 && !this.recentlyUnlocked.has('streak_10')) {
      achievementsToCheck.push('streak_10');
    }
    if (this.gameStats.maxCorrectStreak >= 25 && !this.recentlyUnlocked.has('streak_25')) {
      achievementsToCheck.push('streak_25');
    }
    
    if (answerTime < 3000 && !this.recentlyUnlocked.has('speed_demon')) {
      achievementsToCheck.push('speed_demon');
    }
    if (answerTime < 2000 && !this.recentlyUnlocked.has('lightning_round')) {
      achievementsToCheck.push('lightning_round');
    }
    
    if (achievementsToCheck.length > 0) {
      for (const achievementId of achievementsToCheck) {
        const result = await this.unlockAchievement(achievementId);
        if (result) {
          this.recentlyUnlocked.add(achievementId);
          setTimeout(() => this.recentlyUnlocked.delete(achievementId), 60000);
        }
      }
    }
  }

  async trackIncorrectAnswer() {
    await this.loadStats();
    
    this.gameStats.currentCorrectStreak = 0;
    this.gameStats.currentGameWrongAnswers++;
    
    await this.saveStats();
  }

  async trackDareCompleted(completionTime = null) {
    await this.loadStats();
    
    this.gameStats.daresCompleted++;
    
    if (completionTime) {
      if (!this.gameStats.quickestDareTime || completionTime < this.gameStats.quickestDareTime) {
        this.gameStats.quickestDareTime = completionTime;
      }
    }
    
    await this.saveStats();
    await this.checkDareAchievements(completionTime);
  }

  async checkDareAchievements(completionTime) {
    const achievementsToCheck = [];
    
    if (this.gameStats.daresCompleted >= 10 && !this.recentlyUnlocked.has('dare_enthusiast')) {
      achievementsToCheck.push('dare_enthusiast');
    }
    if (this.gameStats.daresCompleted >= 25 && !this.recentlyUnlocked.has('dare_master')) {
      achievementsToCheck.push('dare_master');
    }
    if (this.gameStats.daresCompleted >= 50 && !this.recentlyUnlocked.has('dare_legend')) {
      achievementsToCheck.push('dare_legend');
    }
    
    if (completionTime && completionTime < 10000 && !this.recentlyUnlocked.has('quick_dare')) {
      achievementsToCheck.push('quick_dare');
    }
    
    if (achievementsToCheck.length > 0) {
      for (const achievementId of achievementsToCheck) {
        const result = await this.unlockAchievement(achievementId);
        if (result) {
          this.recentlyUnlocked.add(achievementId);
          setTimeout(() => this.recentlyUnlocked.delete(achievementId), 60000);
        }
      }
    }
  }

  async trackNewSession() {
    await this.loadStats();
    this.gameStats.gamesInCurrentSession = 0;
    await this.saveStats();
  }

  async trackPackPurchase(packId) {
    await this.loadStats();
    this.gameStats.purchasedPacks.add(packId);
    await this.saveStats();
    await this.checkPackAchievements();
  }

  async checkPackAchievements() {
    const achievementsToCheck = [];
    
    if (this.gameStats.purchasedPacks.size >= 1 && !this.recentlyUnlocked.has('pack_collector')) {
      achievementsToCheck.push('pack_collector');
    }
    if (this.gameStats.purchasedPacks.size >= 3 && !this.recentlyUnlocked.has('pack_enthusiast')) {
      achievementsToCheck.push('pack_enthusiast');
    }
    if (this.gameStats.purchasedPacks.size >= 5 && !this.recentlyUnlocked.has('pack_library')) {
      achievementsToCheck.push('pack_library');
    }
    
    const TOTAL_PACKS_AVAILABLE = 10;
    if (this.gameStats.purchasedPacks.size >= TOTAL_PACKS_AVAILABLE && !this.recentlyUnlocked.has('pack_completionist')) {
      achievementsToCheck.push('pack_completionist');
    }
    
    if (achievementsToCheck.length > 0) {
      for (const achievementId of achievementsToCheck) {
        const result = await this.unlockAchievement(achievementId);
        if (result) {
          this.recentlyUnlocked.add(achievementId);
          setTimeout(() => this.recentlyUnlocked.delete(achievementId), 60000);
        }
      }
    }
  }

  async getCurrentStats() {
    await this.loadStats();
    return {
      ...this.gameStats,
      uniquePlayers: Array.from(this.gameStats.uniquePlayers),
      purchasedPacks: Array.from(this.gameStats.purchasedPacks),
      usedPacks: Array.from(this.gameStats.usedPacks)
    };
  }

  async forceFullAchievementCheck() {
    this.lastCheckTime = 0;
    this.recentlyUnlocked.clear();
    this.isChecking = false;
    await this.checkAndUnlockAchievements();
  }

  clearAchievementCooldowns() {
    this.lastCheckTime = 0;
    this.recentlyUnlocked.clear();
    this.isChecking = false;
  }

  async resetAllStats() {
    this.gameStats = {
      gamesPlayed: 0,
      currentCorrectStreak: 0,
      maxCorrectStreak: 0,
      uniquePlayers: new Set(),
      daresCompleted: 0,
      fastestAnswerTime: null,
      triviaOnlyGamesCompleted: 0,
      daresOnlyGamesCompleted: 0,
      triviaDareGamesCompleted: 0,
      perfectGames: 0,
      currentGameWrongAnswers: 0,
      purchasedPacks: new Set(),
      quickestDareTime: null,
      lightningAnswerAchieved: false,
      gamesInCurrentSession: 0,
      usedPacks: new Set(),
    };
    
    this.lastCheckTime = 0;
    this.recentlyUnlocked.clear();
    this.isChecking = false;
    
    await this.saveStats();
  }
}

export const achievementTracker = new AchievementTracker();
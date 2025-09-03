import { achievementTracker } from '../Context/AchievementTracker';

export class WeeklyChallengeService {
  
  static CHALLENGE_TYPES = {
    ADD_FRIENDS: {
      id: 'add_friends',
      title: 'Social Butterfly',
      description: 'Add new friends',
      icon: '👫',
      target: 3,
      xpReward: 150,
      getProgress: (userProfile, friends, achievementStats) => {
        const now = new Date();
        const currentDay = now.getDay();
        const daysFromSunday = currentDay === 0 ? 0 : currentDay;
        
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - daysFromSunday);
        weekStart.setHours(0, 0, 0, 0);
        
        const friendsAddedThisWeek = friends.filter(friend => {
          const friendsSince = new Date(friend.friendsSince);
          return friendsSince >= weekStart;
        }).length;
        
        return Math.min(friendsAddedThisWeek, 3);
      },
      getProgressText: (current, target) => `${current}/${target} friends added this week`,
      completedText: '🎉 You\'re a social butterfly this week!',
      progressMessage: (remaining) => `${remaining} more friends to add this week!`,
    },
    PLAY_GAMES: {
      id: 'play_games',
      title: 'Game Master',
      description: 'Play trivia games',
      icon: '🎮',
      target: 10,
      xpReward: 200,
      getProgress: (userProfile, friends, achievementStats) => {
        const now = new Date();
        const currentDay = now.getDay();
        const daysFromSunday = currentDay === 0 ? 0 : currentDay;
        
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - daysFromSunday);
        weekStart.setHours(0, 0, 0, 0);
        
        // Convert recentGames object to array
        const recentGamesData = userProfile?.stats?.recentGames || {};
        const recentGames = Object.values(recentGamesData);
        
        const gamesThisWeek = recentGames.filter(game => {
          if (!game || !game.date) return false;
          const gameDate = new Date(game.date);
          return gameDate >= weekStart;
        }).length;
        
        return Math.min(gamesThisWeek, 10);
      },
      getProgressText: (current, target) => `${current}/${target} games played this week`,
      completedText: '🎉 Game Master achieved!',
      progressMessage: (remaining) => `${remaining} more games to master!`,
    },
    WIN_CHALLENGES: {
      id: 'win_challenges',
      title: 'Challenge Champion',
      description: 'Win friend challenges',
      icon: '🏆',
      target: 5,
      xpReward: 250,
      getProgress: (userProfile, friends, achievementStats) => Math.min(userProfile?.stats?.challengesWon || 0, 5),
      getProgressText: (current, target) => `${current}/${target} challenges won`,
      completedText: '🎉 Challenge Champion crowned!',
      progressMessage: (remaining) => `${remaining} more wins needed!`,
    },
    SEND_CHALLENGES: {
      id: 'send_challenges',
      title: 'Dare Devil',
      description: 'Send challenges to friends',
      icon: '⚡',
      target: 7,
      xpReward: 180,
      getProgress: (userProfile, friends, achievementStats) => Math.min(userProfile?.stats?.challengesSent || 0, 7),
      getProgressText: (current, target) => `${current}/${target} challenges sent`,
      completedText: '🎉 Dare Devil unleashed!',
      progressMessage: (remaining) => `${remaining} more dares to send!`,
    },
    EARN_XP: {
      id: 'earn_xp',
      title: 'XP Hunter',
      description: 'Earn Social XP',
      icon: '⭐',
      target: 500,
      xpReward: 100,
      getProgress: (userProfile, friends, achievementStats) => Math.min(userProfile?.profile?.weeklyXP || 0, 500),
      getProgressText: (current, target) => `${current}/${target} XP earned this week`,
      completedText: '🎉 XP Hunter supreme!',
      progressMessage: (remaining) => `${remaining} more XP to hunt!`,
    },
    LEVEL_UP: {
      id: 'level_up',
      title: 'Level Climber',
      description: 'Gain a new level',
      icon: '📈',
      target: 1,
      xpReward: 300,
      getProgress: (userProfile, friends, achievementStats) => {
        const startLevel = userProfile?.profile?.weeklyStartLevel || userProfile?.profile?.currentLevel || 1;
        const currentLevel = userProfile?.profile?.currentLevel || 1;
        return Math.min(Math.max(0, currentLevel - startLevel), 1);
      },
      getProgressText: (current, target) => current >= target ? 'Level gained this week!' : 'Gain 1 level this week',
      completedText: '🎉 New heights reached!',
      progressMessage: () => 'Keep earning XP to level up!',
    },
    PERFECT_GAMES: {
      id: 'perfect_games',
      title: 'Perfectionist',
      description: 'Get perfect scores',
      icon: '💯',
      target: 3,
      xpReward: 275,
      getProgress: (userProfile, friends, achievementStats) => {
        const now = new Date();
        const currentDay = now.getDay();
        const daysFromSunday = currentDay === 0 ? 0 : currentDay;
        
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - daysFromSunday);
        weekStart.setHours(0, 0, 0, 0);
        
        // Convert recentGames object to array
        const recentGamesData = userProfile?.stats?.recentGames || {};
        const recentGames = Object.values(recentGamesData);
        
        const perfectGamesThisWeek = recentGames.filter(game => {
          if (!game || !game.date || !game.questionsCorrect || !game.questionsTotal) return false;
          const gameDate = new Date(game.date);
          const isPerfect = game.questionsCorrect === game.questionsTotal && game.questionsTotal > 0;
          return gameDate >= weekStart && isPerfect;
        }).length;
        
        return Math.min(perfectGamesThisWeek, 3);
      },
      getProgressText: (current, target) => `${current}/${target} perfect games this week`,
      completedText: '🎉 Perfection achieved!',
      progressMessage: (remaining) => `${remaining} more perfect games needed!`,
    },
  };

  static WEEKLY_ROTATION = [
    'ADD_FRIENDS',
    'PLAY_GAMES',
    'WIN_CHALLENGES',
    'SEND_CHALLENGES',
    'EARN_XP',
    'LEVEL_UP',
    'PERFECT_GAMES',
  ];

  static getCurrentWeekNumber() {
    try {
      const now = new Date();
      
      // Calculate current Sunday-based week start
      const dayOfWeek = now.getDay();
      const daysFromSunday = dayOfWeek === 0 ? 0 : dayOfWeek;
      const currentWeekStart = new Date(now);
      currentWeekStart.setDate(now.getDate() - daysFromSunday);
      currentWeekStart.setHours(0, 0, 0, 0);
      
      // Use a consistent epoch Sunday (first Sunday of 2024)
      const epochSunday = new Date(2024, 0, 7); // Jan 7, 2024 was first Sunday
      epochSunday.setHours(0, 0, 0, 0);
      
      const diff = currentWeekStart.getTime() - epochSunday.getTime();
      const oneWeek = 1000 * 60 * 60 * 24 * 7;
      const weekNumber = Math.floor(diff / oneWeek);
      
      return Math.max(0, weekNumber);
    } catch (error) {
      console.error('[WeeklyChallengeService] Error calculating week number:', error);
      return 0;
    }
  }

  static getCurrentChallenge() {
    try {
      const weekNumber = this.getCurrentWeekNumber();
      const challengeIndex = weekNumber % this.WEEKLY_ROTATION.length;
      const challengeKey = this.WEEKLY_ROTATION[challengeIndex];
      
      const challenge = this.CHALLENGE_TYPES[challengeKey];
      
      if (!challenge) {
        console.error('[WeeklyChallengeService] Challenge not found for key:', challengeKey);
        return this.CHALLENGE_TYPES.PLAY_GAMES;
      }
      
      return challenge;
      
    } catch (error) {
      console.error('[WeeklyChallengeService] Error getting current challenge:', error);
      
      return {
        id: 'fallback',
        title: 'Weekly Challenge',
        description: 'Complete your challenge',
        icon: '🎯',
        target: 1,
        xpReward: 100,
        getProgress: () => 0,
        getProgressText: () => 'Loading...',
        completedText: 'Challenge complete!',
        progressMessage: () => 'Keep going!',
      };
    }
  }

  static getNextChallenge() {
    try {
      const weekNumber = this.getCurrentWeekNumber() + 1;
      const challengeIndex = weekNumber % this.WEEKLY_ROTATION.length;
      const challengeKey = this.WEEKLY_ROTATION[challengeIndex];
      const challenge = this.CHALLENGE_TYPES[challengeKey];
      
      if (!challenge) {
        return this.CHALLENGE_TYPES.PLAY_GAMES;
      }
      
      return challenge;
    } catch (error) {
      console.error('[WeeklyChallengeService] Error getting next challenge:', error);
      return this.CHALLENGE_TYPES.PLAY_GAMES;
    }
  }

  static getDaysUntilReset() {
    const now = new Date();
    const currentDay = now.getDay();
    const daysUntilSunday = currentDay === 0 ? 7 : 7 - currentDay;
    return daysUntilSunday;
  }

  static getTimeUntilReset() {
    const now = new Date();
    const nextSunday = new Date(now);
    nextSunday.setDate(now.getDate() + this.getDaysUntilReset());
    nextSunday.setHours(0, 0, 0, 0);
    
    const diff = nextSunday.getTime() - now.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    
    if (days > 0) {
      return `${days}d ${hours}h`;
    }
    return `${hours}h`;
  }

  static debugWeeklyRotation() {
    try {
      const currentWeek = this.getCurrentWeekNumber();
      const rotationHistory = [];
      
      for (let i = -5; i <= 2; i++) {
        const weekNum = currentWeek + i;
        const challengeIndex = weekNum % this.WEEKLY_ROTATION.length;
        const challengeKey = this.WEEKLY_ROTATION[challengeIndex];
        const challenge = this.CHALLENGE_TYPES[challengeKey];
        
        rotationHistory.push({
          week: weekNum,
          index: challengeIndex,
          challengeKey,
          challengeId: challenge.id,
          title: challenge.title,
          isCurrent: i === 0,
          isLastWeek: i === -1,
          isNextWeek: i === 1
        });
      }
      
      console.log('Weekly Challenge Rotation:');
      rotationHistory.forEach(week => {
        let marker = '';
        if (week.isCurrent) marker = '>>> CURRENT WEEK <<<';
        else if (week.isLastWeek) marker = '(Last Week)';
        else if (week.isNextWeek) marker = '(Next Week)';
        
        console.log(`Week ${week.week}: ${week.title} (${week.challengeId}) ${marker}`);
      });
      
      return rotationHistory;
    } catch (error) {
      console.error('[WeeklyChallengeService] Error in debugWeeklyRotation:', error);
      return [];
    }
  }

  static async isCurrentChallengeCompleted(userProfile, friends = []) {
    try {
      const challenge = this.getCurrentChallenge();
      
      await achievementTracker.loadStats();
      const achievementStats = await achievementTracker.getCurrentStats();
      
      const progress = challenge.getProgress(userProfile, friends, achievementStats);
      const isCompleted = progress >= challenge.target;
      
      return isCompleted;
    } catch (error) {
      console.error('[WeeklyChallengeService] Error checking completion:', error);
      return false;
    }
  }

  static async getChallengeProgress(userProfile, friends = []) {
    try {
      const challenge = this.getCurrentChallenge();
      
      await achievementTracker.loadStats();
      const achievementStats = await achievementTracker.getCurrentStats();
      
      const current = challenge.getProgress(userProfile, friends, achievementStats);
      const isCompleted = current >= challenge.target;
      const remaining = Math.max(0, challenge.target - current);

      const progressData = {
        challenge,
        current,
        target: challenge.target,
        isCompleted,
        remaining,
        progressPercent: Math.min((current / challenge.target) * 100, 100),
        progressText: challenge.getProgressText(current, challenge.target),
        statusText: isCompleted 
          ? challenge.completedText 
          : challenge.progressMessage(remaining),
        xpReward: challenge.xpReward,
        timeUntilReset: this.getTimeUntilReset(),
        daysUntilReset: this.getDaysUntilReset(),
      };
      
      return progressData;
    } catch (error) {
      console.error('[WeeklyChallengeService] Error getting challenge progress:', error);
      
      const challenge = this.getCurrentChallenge();
      return {
        challenge,
        current: 0,
        target: challenge.target,
        isCompleted: false,
        remaining: challenge.target,
        progressPercent: 0,
        progressText: challenge.getProgressText(0, challenge.target),
        statusText: challenge.progressMessage(challenge.target),
        xpReward: challenge.xpReward,
        timeUntilReset: this.getTimeUntilReset(),
        daysUntilReset: this.getDaysUntilReset(),
      };
    }
  }

  static async awardChallengeCompletion(firebase, challengeId) {
    try {
      const challenge = Object.values(this.CHALLENGE_TYPES).find(c => c.id === challengeId);
      if (!challenge) {
        console.error('[WeeklyChallengeService] Challenge not found:', challengeId);
        return { success: false, error: 'Challenge not found' };
      }

      const xpResult = await firebase.awardXP(challenge.xpReward, `Weekly Challenge: ${challenge.title}`);
      
      if (xpResult.success) {
        const weekNumber = this.getCurrentWeekNumber();
        await firebase.markWeeklyChallengeCompleted(challengeId, weekNumber, challenge.xpReward);
        
        return {
          success: true,
          xpAwarded: challenge.xpReward,
          challengeTitle: challenge.title,
          message: `🎉 Weekly Challenge Complete!\n+${challenge.xpReward} XP earned!`
        };
      }
      
      console.error('[WeeklyChallengeService] Failed to award XP:', xpResult);
      return xpResult;
    } catch (error) {
      console.error('[WeeklyChallengeService] Error awarding challenge completion:', error);
      return { success: false, error: error.message };
    }
  }

  static async hasClaimedThisWeek(firebase) {
    try {
      const weekNumber = this.getCurrentWeekNumber();
      const challenge = this.getCurrentChallenge();
      
      const completionRecord = await firebase.getWeeklyChallengeCompletion(challenge.id, weekNumber);
      const hasClaimed = !!completionRecord;
      
      return hasClaimed;
    } catch (error) {
      console.error('[WeeklyChallengeService] Error checking weekly claim:', error);
      return false;
    }
  }

  static async getChallengeStats(firebase) {
    try {
      const stats = await firebase.getWeeklyChallengeStats();
      
      const challengeStats = {
        totalCompleted: stats?.totalCompleted || 0,
        currentStreak: stats?.currentStreak || 0,
        longestStreak: stats?.longestStreak || 0,
        totalXPFromChallenges: stats?.totalXPFromChallenges || 0,
      };
      
      return challengeStats;
    } catch (error) {
      console.error('[WeeklyChallengeService] Error getting challenge stats:', error);
      return {
        totalCompleted: 0,
        currentStreak: 0,
        longestStreak: 0,
        totalXPFromChallenges: 0,
      };
    }
  }

  static async getAchievementTrackerDebugInfo() {
    try {
      await achievementTracker.loadStats();
      const stats = await achievementTracker.getCurrentStats();
      
      return {
        perfectGames: stats.perfectGames || 0,
        gamesPlayed: stats.gamesPlayed || 0,
        currentGameWrongAnswers: stats.currentGameWrongAnswers || 0,
        maxCorrectStreak: stats.maxCorrectStreak || 0,
        daresCompleted: stats.daresCompleted || 0,
        statsLoaded: true
      };
    } catch (error) {
      console.error('[WeeklyChallengeService] Error getting debug info:', error);
      return {
        perfectGames: 0,
        gamesPlayed: 0,
        currentGameWrongAnswers: 0,
        maxCorrectStreak: 0,
        daresCompleted: 0,
        statsLoaded: false,
        error: error.message
      };
    }
  }

  static async refreshAchievementTrackerStats() {
    try {
      await achievementTracker.loadStats();
      const stats = await achievementTracker.getCurrentStats();
      
      return { success: true, stats };
    } catch (error) {
      console.error('[WeeklyChallengeService] Error refreshing AchievementTracker stats:', error);
      return { success: false, error: error.message };
    }
  }

  static async validateChallengeProgress(userProfile, friends = []) {
    try {
      const challenge = this.getCurrentChallenge();
      
      await achievementTracker.loadStats();
      const achievementStats = await achievementTracker.getCurrentStats();
      
      const achievementProgress = challenge.getProgress(userProfile, friends, achievementStats);
      
      let firebaseProgress = null;
      if (challenge.id === 'perfect_games') {
        firebaseProgress = userProfile?.stats?.perfectGames || 0;
      }
      
      const validation = {
        challengeId: challenge.id,
        challengeTitle: challenge.title,
        achievementTrackerProgress: achievementProgress,
        firebaseProgress,
        target: challenge.target,
        isCompleted: achievementProgress >= challenge.target,
        achievementStats: {
          perfectGames: achievementStats.perfectGames,
          gamesPlayed: achievementStats.gamesPlayed,
          currentGameWrongAnswers: achievementStats.currentGameWrongAnswers
        },
        firebaseStats: {
          perfectGames: userProfile?.stats?.perfectGames || 0,
          totalGamesPlayed: userProfile?.stats?.totalGamesPlayed || 0
        },
        discrepancy: firebaseProgress !== null ? Math.abs(achievementProgress - firebaseProgress) : 0
      };
      
      return validation;
    } catch (error) {
      console.error('[WeeklyChallengeService] Error validating challenge progress:', error);
      return {
        error: error.message,
        challengeId: 'unknown',
        validationFailed: true
      };
    }
  }
}
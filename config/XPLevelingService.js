// Services/XPLevelingService.js - Core XP and Leveling Logic
import { Platform } from 'react-native';

export class XPLevelingService {
  
  // XP calculation constants
  static BASE_XP_DIVISOR = 10; // Score ÷ 10 = base XP
  static PERFECT_GAME_BONUS = 50; // Bonus for getting all questions correct
  static SPEED_BONUS_MULTIPLIER = 1.2; // 20% bonus for fast completion
  static FIRST_TIME_PACK_BONUS = 25; // Bonus for playing a pack for the first time
  
  // Social XP bonuses for weekly challenges
  static SOCIAL_XP_BONUSES = {
    FRIEND_ADDED: 25,
    CHALLENGE_SENT: 15,
    CHALLENGE_WON: 40,
    CHALLENGE_COMPLETED: 30,
    PERFECT_GAME: 35,
    LEVEL_UP_BONUS: 50,
    WEEKLY_CHALLENGE_COMPLETION: 100, // Base bonus, varies by challenge
  };
  
  // Pack-specific XP multipliers
  static PACK_MULTIPLIERS = {
    // Premium packs give more XP
    'Harry Potter': 1.2,
    'Friends': 1.2,
    'Star Wars': 1.2,
    'Disney Animated Movies': 1.2,
    'The Lord of the Rings': 1.2,
    'Pixar': 1.2,
    'Video Games': 1.2,
    'How I Met Your Mother': 1.2,
    'The Office': 1.2,
    'Theme Park': 1.2,
    'Marvel Cinematic Universe': 1.2,
    'Anime': 1.2,
    
    // Generic packs standard multiplier
    'Entertainment': 1.0,
    'Science': 1.0,
    'History': 1.0,
    'Sports': 1.0,
    'Art': 1.0,
    'Geography': 1.0,
    'Movies': 1.0,
    'Music': 1.0,
    'Technology': 1.0,
  };

  /**
   * Calculate XP from game results
   * @param {Object} gameResult - Game result data
   * @param {number} gameResult.score - Final game score
   * @param {string} gameResult.packName - Name of the trivia pack
   * @param {number} gameResult.questionsCorrect - Number of correct answers
   * @param {number} gameResult.questionsTotal - Total number of questions
   * @param {number} gameResult.gameTimeMS - Time taken to complete game (milliseconds)
   * @param {number} gameResult.timeLimit - Time limit per question (seconds)
   * @param {boolean} gameResult.isFirstTimePack - Whether this is first time playing this pack
   * @param {boolean} gameResult.isChallenge - Whether this was a challenge game
   * @returns {Object} XP breakdown
   */
  static calculateXP(gameResult) {
    const {
      score,
      packName,
      questionsCorrect = 0,
      questionsTotal = 1,
      gameTimeMS = 0,
      timeLimit = 30,
      isFirstTimePack = false,
      isChallenge = false
    } = gameResult;

    // Base XP from score
    const baseXP = Math.floor(score / this.BASE_XP_DIVISOR);
    
    // Pack multiplier
    const packMultiplier = this.PACK_MULTIPLIERS[packName] || 1.0;
    const packBonusXP = Math.floor(baseXP * (packMultiplier - 1.0));
    
    // Perfect game bonus
    const isPerfectGame = questionsCorrect === questionsTotal && questionsTotal > 0;
    const perfectGameBonusXP = isPerfectGame ? this.PERFECT_GAME_BONUS : 0;
    
    // Speed bonus (if completed in less than 80% of total time allowed)
    const maxTimeAllowed = questionsTotal * timeLimit * 1000; // Convert to milliseconds
    const timeUsedRatio = gameTimeMS / maxTimeAllowed;
    const isFastCompletion = timeUsedRatio < 0.8 && gameTimeMS > 0;
    const speedBonusXP = isFastCompletion ? Math.floor(baseXP * (this.SPEED_BONUS_MULTIPLIER - 1.0)) : 0;
    
    // First-time pack bonus
    const firstTimePackBonusXP = isFirstTimePack ? this.FIRST_TIME_PACK_BONUS : 0;
    
    // Challenge bonus XP
    const challengeBonusXP = isChallenge ? Math.floor(baseXP * 0.5) : 0; // 50% bonus for challenge games
    
    // Calculate total XP
    const totalXP = baseXP + packBonusXP + perfectGameBonusXP + speedBonusXP + firstTimePackBonusXP + challengeBonusXP;
    
    return {
      totalXP,
      breakdown: {
        baseXP,
        packBonusXP,
        perfectGameBonusXP,
        speedBonusXP,
        firstTimePackBonusXP,
        challengeBonusXP
      },
      multipliers: {
        packMultiplier,
        isPerfectGame,
        isFastCompletion,
        isFirstTimePack,
        isChallenge
      }
    };
  }

  /**
   * Calculate Social XP for weekly challenge actions
   * @param {string} actionType - Type of social action
   * @param {Object} context - Additional context for XP calculation
   * @returns {number} XP amount
   */
  static calculateSocialXP(actionType, context = {}) {
    const baseXP = this.SOCIAL_XP_BONUSES[actionType] || 0;
    
    switch (actionType) {
      case 'WEEKLY_CHALLENGE_COMPLETION':
        // Variable XP based on challenge difficulty
        return context.xpReward || this.SOCIAL_XP_BONUSES.WEEKLY_CHALLENGE_COMPLETION;
      
      case 'CHALLENGE_WON':
        // Bonus XP for close games
        const scoreDifference = Math.abs((context.playerScore || 0) - (context.opponentScore || 0));
        const closeGameBonus = scoreDifference <= 1 ? 20 : 0;
        return baseXP + closeGameBonus;
      
      case 'LEVEL_UP_BONUS':
        // Extra XP for significant level milestones
        const level = context.newLevel || 1;
        if (level % 10 === 0) return baseXP * 2; // Double XP for every 10 levels
        if (level % 5 === 0) return Math.floor(baseXP * 1.5); // 50% bonus for every 5 levels
        return baseXP;
      
      case 'PERFECT_GAME':
        // Bonus for consecutive perfect games
        const consecutivePerfect = context.consecutivePerfectGames || 1;
        return baseXP + Math.min(consecutivePerfect * 10, 50); // Max 50 bonus XP
      
      default:
        return baseXP;
    }
  }

  /**
   * Calculate level from total XP
   * Progressive requirements: Level 1: 100 XP, Level 2: 250 XP, Level 3: 450 XP, etc.
   * Pattern: Each level requires +50 more XP than the previous gap
   * @param {number} totalXP - Total XP accumulated
   * @returns {Object} Level information
   */
  static calculateLevel(totalXP) {
    if (totalXP < 0) totalXP = 0;
    
    let currentLevel = 1;
    let xpUsed = 0;
    let xpForCurrentLevel = 100; // Level 1 requirement
    let baseIncrement = 150; // Base increment for level 2 (100 + 150 = 250)
    
    // Calculate current level
    while (xpUsed + xpForCurrentLevel <= totalXP) {
      xpUsed += xpForCurrentLevel;
      currentLevel++;
      
      // Each level requires 50 more XP than the previous increment
      baseIncrement += 50;
      xpForCurrentLevel = baseIncrement;
    }
    
    // Calculate XP needed for next level
    const xpInCurrentLevel = totalXP - xpUsed;
    const xpToNextLevel = xpForCurrentLevel - xpInCurrentLevel;
    const progressToNextLevel = xpInCurrentLevel / xpForCurrentLevel;
    
    return {
      currentLevel,
      xpInCurrentLevel,
      xpForCurrentLevel,
      xpToNextLevel,
      progressToNextLevel,
      totalXP
    };
  }

  /**
   * Get XP requirement for a specific level
   * @param {number} level - Target level
   * @returns {number} Total XP required to reach that level
   */
  static getXPRequirementForLevel(level) {
    if (level <= 1) return 0;
    
    let totalXP = 0;
    let xpForLevel = 100; // Level 1 requirement
    let baseIncrement = 150; // Starting increment
    
    for (let i = 1; i < level; i++) {
      totalXP += xpForLevel;
      baseIncrement += 50;
      xpForLevel = baseIncrement;
    }
    
    return totalXP;
  }

  /**
   * Check if user leveled up
   * @param {number} oldTotalXP - XP before the game
   * @param {number} newTotalXP - XP after the game
   * @returns {Object} Level up information
   */
  static checkLevelUp(oldTotalXP, newTotalXP) {
    const oldLevel = this.calculateLevel(oldTotalXP);
    const newLevel = this.calculateLevel(newTotalXP);
    
    const leveledUp = newLevel.currentLevel > oldLevel.currentLevel;
    const levelsGained = newLevel.currentLevel - oldLevel.currentLevel;
    
    return {
      leveledUp,
      levelsGained,
      oldLevel: oldLevel.currentLevel,
      newLevel: newLevel.currentLevel,
      oldLevelData: oldLevel,
      newLevelData: newLevel
    };
  }

  /**
   * Create a game result object for XP calculation
   * @param {Object} gameData - Raw game data
   * @returns {Object} Formatted game result
   */
  static createGameResult(gameData) {
    const {
      score = 0,
      packName = 'Unknown Pack',
      questionsCorrect = 0,
      questionsTotal = 1,
      gameStartTime = Date.now(),
      gameEndTime = Date.now(),
      timeLimit = 30,
      userProfile = null,
      isChallenge = false
    } = gameData;

    // Check if this is the first time playing this pack
    const isFirstTimePack = userProfile?.stats?.packStats?.[packName] ? false : true;
    
    // Calculate game time
    const gameTimeMS = gameEndTime - gameStartTime;
    
    return {
      score,
      packName,
      questionsCorrect,
      questionsTotal,
      gameTimeMS,
      timeLimit,
      isFirstTimePack,
      isChallenge,
      date: new Date(gameEndTime).toISOString()
    };
  }

  /**
   * Format XP gain for display
   * @param {Object} xpResult - Result from calculateXP
   * @returns {string} Formatted XP string
   */
  static formatXPGain(xpResult) {
    if (!xpResult || !xpResult.totalXP) return '+0 XP';
    
    const { totalXP, breakdown } = xpResult;
    
    if (Platform.OS === 'android') {
      return `+${totalXP} XP`;
    }
    
    // iOS can handle more detailed breakdown
    let details = [];
    if (breakdown.baseXP > 0) details.push(`${breakdown.baseXP} base`);
    if (breakdown.packBonusXP > 0) details.push(`${breakdown.packBonusXP} pack`);
    if (breakdown.perfectGameBonusXP > 0) details.push(`${breakdown.perfectGameBonusXP} perfect`);
    if (breakdown.speedBonusXP > 0) details.push(`${breakdown.speedBonusXP} speed`);
    if (breakdown.firstTimePackBonusXP > 0) details.push(`${breakdown.firstTimePackBonusXP} new pack`);
    if (breakdown.challengeBonusXP > 0) details.push(`${breakdown.challengeBonusXP} challenge`);
    
    return details.length > 1 ? `+${totalXP} XP (${details.join(', ')})` : `+${totalXP} XP`;
  }

  /**
   * Format Social XP gain for display
   * @param {number} xpAmount - XP amount
   * @param {string} reason - Reason for XP gain
   * @returns {string} Formatted XP string
   */
  static formatSocialXPGain(xpAmount, reason) {
    if (!xpAmount || xpAmount <= 0) return '+0 Social XP';
    
    const reasonMap = {
      'FRIEND_ADDED': 'New Friend',
      'CHALLENGE_SENT': 'Challenge Sent',
      'CHALLENGE_WON': 'Challenge Won',
      'PERFECT_GAME': 'Perfect Game',
      'LEVEL_UP_BONUS': 'Level Up',
      'WEEKLY_CHALLENGE_COMPLETION': 'Weekly Challenge'
    };
    
    const displayReason = reasonMap[reason] || reason;
    return `+${xpAmount} Social XP (${displayReason})`;
  }

  /**
   * Get level badge/icon for display
   * @param {number} level - User level
   * @returns {string} Emoji badge for the level
   */
  static getLevelBadge(level) {
    if (level >= 50) return '🏆'; // Legend
    if (level >= 40) return '👑'; // Master
    if (level >= 30) return '💎'; // Diamond
    if (level >= 25) return '🥇'; // Gold
    if (level >= 20) return '🥈'; // Silver
    if (level >= 15) return '🥉'; // Bronze
    if (level >= 10) return '⭐'; // Star
    if (level >= 5) return '🔥'; // Fire
    return '🌟'; // Beginner
  }

  /**
   * Get level title for display
   * @param {number} level - User level
   * @returns {string} Level title
   */
  static getLevelTitle(level) {
    if (level >= 50) return 'Trivia Legend';
    if (level >= 40) return 'Trivia Master';
    if (level >= 30) return 'Diamond Player';
    if (level >= 25) return 'Gold Champion';
    if (level >= 20) return 'Silver Expert';
    if (level >= 15) return 'Bronze Scholar';
    if (level >= 10) return 'Rising Star';
    if (level >= 5) return 'Quiz Enthusiast';
    return 'Trivia Rookie';
  }

  /**
   * Get weekly XP progress for challenges
   * @param {Object} userProfile - User profile data
   * @returns {Object} Weekly XP information
   */
  static getWeeklyXPProgress(userProfile) {
    if (!userProfile?.profile) return { current: 0, target: 500, percentage: 0 };
    
    const current = userProfile.profile.weeklyXP || 0;
    const target = 500; // Standard weekly XP target for challenges
    const percentage = Math.min((current / target) * 100, 100);
    
    return {
      current,
      target,
      percentage,
      remaining: Math.max(0, target - current),
      isComplete: current >= target
    };
  }

  /**
   * Calculate XP needed for next milestone
   * @param {number} currentXP - Current total XP
   * @returns {Object} Milestone information
   */
  static getNextXPMilestone(currentXP) {
    const levelData = this.calculateLevel(currentXP);
    const currentLevel = levelData.currentLevel;
    
    // Find next significant milestone
    let nextMilestone = currentLevel + 1;
    let milestoneType = 'Level';
    
    // Check for special milestones
    if (currentLevel < 5) {
      nextMilestone = 5;
      milestoneType = 'Fire Badge';
    } else if (currentLevel < 10) {
      nextMilestone = 10;
      milestoneType = 'Star Badge';
    } else if (currentLevel < 15) {
      nextMilestone = 15;
      milestoneType = 'Bronze Scholar';
    } else if (currentLevel < 20) {
      nextMilestone = 20;
      milestoneType = 'Silver Expert';
    } else if (currentLevel < 25) {
      nextMilestone = 25;
      milestoneType = 'Gold Champion';
    } else if (currentLevel < 30) {
      nextMilestone = 30;
      milestoneType = 'Diamond Player';
    } else if (currentLevel < 40) {
      nextMilestone = 40;
      milestoneType = 'Trivia Master';
    } else if (currentLevel < 50) {
      nextMilestone = 50;
      milestoneType = 'Trivia Legend';
    }
    
    const xpRequired = this.getXPRequirementForLevel(nextMilestone);
    const xpNeeded = xpRequired - currentXP;
    
    return {
      nextMilestone,
      milestoneType,
      currentLevel,
      currentXP,
      xpRequired,
      xpNeeded,
      progress: (currentXP / xpRequired) * 100,
      badge: this.getLevelBadge(nextMilestone),
      title: this.getLevelTitle(nextMilestone)
    };
  }
}

export default XPLevelingService;
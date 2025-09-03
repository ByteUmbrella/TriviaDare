// LeaderboardRewards.js - FIXED VERSION with proper friend counting

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Platform, ToastAndroid } from 'react-native';

export class LeaderboardRewards {
  static XP_REWARDS = {
    FIRST_PLACE: 100,
    SECOND_PLACE: 60,
    THIRD_PLACE: 40,
    PARTICIPATION: 10, // Bonus for being active when rewards are given
  };

  static MINIMUM_FRIENDS_FOR_REWARDS = 5;

  /**
   * Calculate and award weekly leaderboard XP rewards
   * @param {Array} leaderboardData - Current leaderboard data from Firebase
   * @param {Object} firebase - Firebase context
   * @param {string} currentUserId - Current user's ID
   * @returns {Object} Reward results
   */
  static async awardWeeklyRewards(leaderboardData, firebase, currentUserId) {
    try {
      console.log('[LeaderboardRewards] 🏆 Starting weekly reward calculation...');
      
      // FIXED: Count all friends with accounts as eligible
      // Only filter out entries with no data at all
      const eligibleFriends = leaderboardData.filter(entry => 
        entry.userId && entry.displayName // Has basic account data
      );
      
      if (eligibleFriends.length < this.MINIMUM_FRIENDS_FOR_REWARDS) {
        console.log('[LeaderboardRewards] ⚠️ Not enough friends for rewards:', eligibleFriends.length);
        return {
          success: false,
          reason: 'insufficient_players',
          message: `Need ${this.MINIMUM_FRIENDS_FOR_REWARDS} friends for rewards (found ${eligibleFriends.length})`
        };
      }

      const rewards = [];
      const currentUser = leaderboardData.find(entry => entry.userId === currentUserId);
      
      if (!currentUser) {
        console.log('[LeaderboardRewards] ⚠️ Current user not found in leaderboard');
        return { success: false, reason: 'user_not_found' };
      }

      // Calculate rewards for top 3
      const topThree = leaderboardData
        .filter(entry => entry.rank <= 3)
        .sort((a, b) => a.rank - b.rank);

      for (const entry of topThree) {
        let xpReward = 0;
        let badge = '';
        
        switch (entry.rank) {
          case 1:
            xpReward = this.XP_REWARDS.FIRST_PLACE;
            badge = '🥇 Weekly Champion';
            break;
          case 2:
            xpReward = this.XP_REWARDS.SECOND_PLACE;
            badge = '🥈 Runner-up';
            break;
          case 3:
            xpReward = this.XP_REWARDS.THIRD_PLACE;
            badge = '🥉 Top Performer';
            break;
        }

        // Award XP through Firebase
        if (firebase.awardXP) {
          await firebase.awardXP(entry.userId, xpReward, 'weekly_leaderboard', {
            rank: entry.rank,
            weeklyScore: entry.weeklyScore,
            weeklyGames: entry.weeklyGames,
            badge: badge
          });
        }

        rewards.push({
          userId: entry.userId,
          displayName: entry.displayName,
          rank: entry.rank,
          xpAwarded: xpReward,
          badge: badge,
          isCurrentUser: entry.userId === currentUserId
        });
      }

      // Award participation bonus to all other eligible players
      const participationRewards = [];
      for (const entry of eligibleFriends) {
        if (entry.rank > 3) { // Not already rewarded
          if (firebase.awardXP) {
            await firebase.awardXP(entry.userId, this.XP_REWARDS.PARTICIPATION, 'weekly_participation');
          }
          
          participationRewards.push({
            userId: entry.userId,
            displayName: entry.displayName,
            xpAwarded: this.XP_REWARDS.PARTICIPATION,
            badge: '🎮 Active Player'
          });
        }
      }

      // Store reward history
      await this.storeRewardHistory({
        week: this.getCurrentWeekString(),
        topThreeRewards: rewards,
        participationRewards: participationRewards,
        totalEligibleFriends: eligibleFriends.length,
        timestamp: Date.now()
      });

      console.log('[LeaderboardRewards] ✅ Weekly rewards awarded successfully');
      
      return {
        success: true,
        topThreeRewards: rewards,
        participationRewards: participationRewards,
        totalEligibleFriends: eligibleFriends.length,
        currentUserReward: rewards.find(r => r.isCurrentUser)
      };

    } catch (error) {
      console.error('[LeaderboardRewards] ❌ Error awarding weekly rewards:', error);
      return {
        success: false,
        reason: 'error',
        error: error.message
      };
    }
  }

  /**
   * Check if current user earned rewards this week
   * @param {Array} leaderboardData 
   * @param {string} currentUserId 
   * @returns {Object} Current user's potential reward info
   */
  static checkCurrentUserRewards(leaderboardData, currentUserId) {
    // FIXED: Count all friends with accounts as eligible
    const eligibleFriends = leaderboardData.filter(entry => 
      entry.userId && entry.displayName // Has basic account data
    );

    if (eligibleFriends.length < this.MINIMUM_FRIENDS_FOR_REWARDS) {
      return {
        eligible: false,
        reason: 'insufficient_players',
        needed: this.MINIMUM_FRIENDS_FOR_REWARDS - eligibleFriends.length
      };
    }

    const currentUser = leaderboardData.find(entry => entry.userId === currentUserId);
    
    if (!currentUser) {
      return { eligible: false, reason: 'not_found' };
    }

    if (currentUser.rank <= 3) {
      let xpReward = 0;
      let badge = '';
      
      switch (currentUser.rank) {
        case 1:
          xpReward = this.XP_REWARDS.FIRST_PLACE;
          badge = '🥇 Weekly Champion';
          break;
        case 2:
          xpReward = this.XP_REWARDS.SECOND_PLACE;
          badge = '🥈 Runner-up';
          break;
        case 3:
          xpReward = this.XP_REWARDS.THIRD_PLACE;
          badge = '🥉 Top Performer';
          break;
      }

      return {
        eligible: true,
        rank: currentUser.rank,
        xpReward: xpReward,
        badge: badge,
        weeklyScore: currentUser.weeklyScore,
        weeklyGames: currentUser.weeklyGames
      };
    }

    return {
      eligible: true,
      rank: currentUser.rank,
      xpReward: this.XP_REWARDS.PARTICIPATION,
      badge: '🎮 Active Player',
      participationBonus: true
    };
  }

  /**
   * Show reward notification to user
   * @param {Object} rewardInfo 
   */
  static showRewardNotification(rewardInfo) {
    if (!rewardInfo.eligible) return;

    const message = rewardInfo.participationBonus 
      ? `You earned ${rewardInfo.xpReward} XP for staying active this week! 🎮`
      : `🎉 ${rewardInfo.badge}! You earned ${rewardInfo.xpReward} XP for ranking #${rewardInfo.rank} this week!`;

    if (Platform.OS === 'android') {
      try {
        ToastAndroid.showWithGravity(message, ToastAndroid.LONG, ToastAndroid.CENTER);
      } catch (error) {
        console.error('Error showing toast:', error);
      }
    } else {
      Alert.alert('Weekly Rewards! 🏆', message, [{ text: 'Awesome!', style: 'default' }]);
    }
  }

  /**
   * Get formatted text for next reward threshold
   * @param {Array} leaderboardData 
   * @returns {string}
   */
  static getRewardThresholdText(leaderboardData) {
    // FIXED: Count all friends with accounts as eligible
    const eligibleFriends = leaderboardData.filter(entry => 
      entry.userId && entry.displayName // Has basic account data
    );

    const needed = this.MINIMUM_FRIENDS_FOR_REWARDS - eligibleFriends.length;
    
    if (needed <= 0) {
      return `🏆 Rewards Active!`;
    }
    
    return `Need ${needed} more friend${needed === 1 ? '' : 's'} for rewards`;
  }

  /**
   * Store reward history for tracking
   * @param {Object} rewardData 
   */
  static async storeRewardHistory(rewardData) {
    try {
      const historyKey = 'leaderboard_reward_history';
      const existingHistory = await AsyncStorage.getItem(historyKey);
      const history = existingHistory ? JSON.parse(existingHistory) : [];
      
      history.unshift(rewardData); // Add to beginning
      
      // Keep only last 10 weeks
      if (history.length > 10) {
        history.splice(10);
      }
      
      await AsyncStorage.setItem(historyKey, JSON.stringify(history));
    } catch (error) {
      console.error('Error storing reward history:', error);
    }
  }

  /**
   * Get current week string for tracking
   * @returns {string}
   */
  static getCurrentWeekString() {
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay()); // Sunday
    return startOfWeek.toISOString().split('T')[0];
  }

  /**
   * Get reward history
   * @returns {Array}
   */
  static async getRewardHistory() {
    try {
      const historyKey = 'leaderboard_reward_history';
      const existingHistory = await AsyncStorage.getItem(historyKey);
      return existingHistory ? JSON.parse(existingHistory) : [];
    } catch (error) {
      console.error('Error getting reward history:', error);
      return [];
    }
  }
}

// Enhanced leaderboard item component with XP rewards display
export const EnhancedLeaderboardItem = ({ item, index, currentUserId, activeFriendsCount }) => {
  const isCurrentUser = item.userId === currentUserId;
  const isTopThree = item.rank <= 3;
  const rewardsActive = activeFriendsCount >= LeaderboardRewards.MINIMUM_FRIENDS_FOR_REWARDS;
  
  // Calculate potential XP reward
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
      case 1: return { icon: '🥇', color: '#FFD700' };
      case 2: return { icon: '🥈', color: '#C0C0C0' };
      case 3: return { icon: '🥉', color: '#CD7F32' };
      default: return { icon: `${rank}`, color: '#FFFFFF' };
    }
  };

  const rankDisplay = getRankDisplay(item.rank);

  return (
    <View style={[
      styles.leaderboardItem,
      isCurrentUser && styles.currentUserItem,
      isTopThree && styles.topThreeItem
    ]}>
      {/* Rank */}
      <View style={styles.rankContainer}>
        <Text style={[styles.rankText, { color: rankDisplay.color }]}>
          {rankDisplay.icon}
        </Text>
      </View>
      
      <View style={styles.userInfoContainer}>
        <Text style={[
          styles.usernameText,
          isCurrentUser && styles.currentUserText
        ]} numberOfLines={1}>
          {item.displayName}
        </Text>
        <Text style={styles.levelText}>
          {item.levelBadge} Level {item.currentLevel}
        </Text>
        
        {/* XP Reward Indicator */}
        {rewardsActive && potentialXP > 0 && (
          <Text style={styles.xpRewardText}>
            +{potentialXP} XP {isTopThree ? '🏆' : '🎮'}
          </Text>
        )}
      </View>
      
      <View style={styles.statsContainer}>
        <View style={styles.statColumn}>
          <Text style={styles.statValue}>{item.weeklyGames || 0}</Text>
          <Text style={styles.statLabel}>Games</Text>
        </View>
        <View style={styles.statColumn}>
          <Text style={styles.statValue}>{(item.weeklyScore || 0).toLocaleString()}</Text>
          <Text style={styles.statLabel}>Score</Text>
        </View>
      </View>
    </View>
  );
};

// Additional styles for XP rewards
export const rewardStyles = {
  xpRewardText: {
    fontSize: 10,
    color: '#00FF00',
    fontWeight: 'bold',
    marginTop: 2,
  },
  rewardThresholdText: {
    fontSize: 11,
    color: '#FFD700',
    textAlign: 'center',
    fontWeight: '500',
    marginTop: 4,
    fontStyle: 'italic',
  },
  rewardActiveText: {
    fontSize: 11,
    color: '#00FF00',
    textAlign: 'center',
    fontWeight: 'bold',
    marginTop: 4,
  }
};
import { useEffect, useState, useCallback } from 'react';
import { WeeklyChallengeService } from '../config/WeeklyChallengeService';
import { useFirebase } from '../Context/multiplayer/FirebaseContext';
import { achievementTracker } from '../Context/AchievementTracker';

export const useWeeklyChallenge = () => {
  const firebase = useFirebase();
  const [challengeProgress, setChallengeProgress] = useState(null);
  const [isCompleted, setIsCompleted] = useState(false);
  const [isClaimable, setIsClaimable] = useState(false);
  const [hasAutoAwarded, setHasAutoAwarded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const updateProgress = useCallback(async (friends = []) => {
    if (!firebase.isAuthenticated || !firebase.userProfile) {
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      
      await achievementTracker.loadStats();
      const achievementStats = await achievementTracker.getCurrentStats();
      
      const progress = await WeeklyChallengeService.getChallengeProgress(firebase.userProfile, friends);
      
      if (progress && progress.challenge && progress.challenge.icon && progress.challenge.title) {
        setChallengeProgress(progress);
        setIsCompleted(progress.isCompleted);

        if (progress.isCompleted) {
          const hasClaimedThisWeek = await WeeklyChallengeService.hasClaimedThisWeek(firebase);
          setIsClaimable(!hasClaimedThisWeek);
        } else {
          setIsClaimable(false);
        }
      } else {
        setError('Invalid challenge data received');
        
        const fallbackProgress = {
          challenge: {
            id: 'fallback',
            title: 'Weekly Challenge',
            description: 'Complete your challenge',
            icon: '🎯',
            target: 1,
            xpReward: 100
          },
          current: 0,
          target: 1,
          isCompleted: false,
          remaining: 1,
          progressPercent: 0,
          progressText: 'Loading challenge...',
          statusText: 'Challenge loading...',
          xpReward: 100,
          timeUntilReset: '7d',
          daysUntilReset: 7,
        };
        
        setChallengeProgress(fallbackProgress);
        setIsCompleted(false);
        setIsClaimable(false);
      }
    } catch (error) {
      console.error('[useWeeklyChallenge] Error updating progress:', error);
      setError(error.message);
      
      setChallengeProgress(null);
      setIsCompleted(false);
      setIsClaimable(false);
    } finally {
      setIsLoading(false);
    }
  }, [firebase.isAuthenticated, firebase.userProfile]);

  const checkAutoAward = useCallback(async () => {
    if (!challengeProgress || !isCompleted || !isClaimable || hasAutoAwarded) return;

    const challenge = challengeProgress.challenge;
    const autoAwardChallenges = ['earn_xp', 'level_up', 'play_games', 'perfect_games'];
    
    if (autoAwardChallenges.includes(challenge.id)) {
      try {
        const result = await WeeklyChallengeService.awardChallengeCompletion(firebase, challenge.id);
        if (result.success) {
          setIsClaimable(false);
          setHasAutoAwarded(true);
          
          if (firebase.showNotification) {
            firebase.showNotification(result.message);
          }
        }
      } catch (error) {
        console.error('[useWeeklyChallenge] Auto-award error:', error);
      }
    }
  }, [challengeProgress, isCompleted, isClaimable, hasAutoAwarded, firebase]);

  const trackAction = useCallback(async (actionType, data = {}) => {
    if (!firebase.isAuthenticated) return;

    try {
      switch (actionType) {
        case 'FRIEND_ADDED':
          break;
          
        case 'GAME_COMPLETED':
          await achievementTracker.trackGameComplete(data.gameMode || 'TriviaDare');
          break;
          
        case 'CHALLENGE_SENT':
          await firebase.incrementChallengesSent();
          break;
          
        case 'CHALLENGE_WON':
          await firebase.incrementChallengesWon();
          break;
          
        case 'XP_EARNED':
          break;
          
        case 'LEVEL_UP':
          break;

        case 'CORRECT_ANSWER':
          await achievementTracker.trackCorrectAnswer(data.answerTime || 5000);
          break;

        case 'INCORRECT_ANSWER':
          await achievementTracker.trackIncorrectAnswer();
          break;

        case 'GAME_START':
          await achievementTracker.trackGameStart(
            data.players || ['Player'], 
            data.gameMode || 'TriviaDare', 
            data.packName
          );
          break;

        case 'DARE_COMPLETED':
          await achievementTracker.trackDareCompleted(data.completionTime);
          break;

        case 'PACK_PURCHASED':
          await achievementTracker.trackPackPurchase(data.packId);
          break;

        default:
          console.warn('[useWeeklyChallenge] Unknown action type:', actionType);
          break;
      }

      if (['CHALLENGE_SENT', 'CHALLENGE_WON', 'XP_EARNED', 'LEVEL_UP', 'FRIEND_ADDED'].includes(actionType)) {
        await firebase.refreshUserProfile();
      }
      
      setTimeout(() => {
        updateProgress();
      }, 500);
      
    } catch (error) {
      console.error('[useWeeklyChallenge] Error tracking action:', error);
      setError(`Failed to track ${actionType}: ${error.message}`);
    }
  }, [firebase, updateProgress]);

  const claimReward = useCallback(async () => {
    if (!challengeProgress || !isClaimable) {
      return { success: false, error: 'Challenge not completed or already claimed' };
    }

    try {
      const result = await WeeklyChallengeService.awardChallengeCompletion(
        firebase,
        challengeProgress.challenge.id
      );

      if (result.success) {
        setIsClaimable(false);
        setHasAutoAwarded(true);
        await firebase.refreshUserProfile();
        
        setTimeout(() => {
          updateProgress();
        }, 1000);
      }

      return result;
    } catch (error) {
      console.error('[useWeeklyChallenge] Error claiming reward:', error);
      setError(`Failed to claim reward: ${error.message}`);
      return { success: false, error: error.message };
    }
  }, [challengeProgress, isClaimable, firebase, updateProgress]);

  const validateProgress = useCallback(async (friends = []) => {
    try {
      const validation = await WeeklyChallengeService.validateChallengeProgress(firebase.userProfile, friends);
      return validation;
    } catch (error) {
      console.error('[useWeeklyChallenge] Error validating progress:', error);
      return { error: error.message, validationFailed: true };
    }
  }, [firebase.userProfile]);

  const getDebugInfo = useCallback(async () => {
    try {
      const achievementDebug = await WeeklyChallengeService.getAchievementTrackerDebugInfo();
      const currentChallenge = WeeklyChallengeService.getCurrentChallenge();
      
      return {
        currentChallenge: {
          id: currentChallenge?.id || 'unknown',
          title: currentChallenge?.title || 'Unknown Challenge',
          target: currentChallenge?.target || 0,
          icon: currentChallenge?.icon || '🎯'
        },
        achievementTracker: achievementDebug,
        hookState: {
          isCompleted,
          isClaimable,
          hasAutoAwarded,
          isLoading,
          error,
          challengeProgress: challengeProgress ? {
            current: challengeProgress.current,
            target: challengeProgress.target,
            isCompleted: challengeProgress.isCompleted,
            progressPercent: challengeProgress.progressPercent
          } : null
        },
        firebase: {
          isAuthenticated: firebase.isAuthenticated,
          hasUserProfile: !!firebase.userProfile
        }
      };
    } catch (error) {
      console.error('[useWeeklyChallenge] Error getting debug info:', error);
      return { error: error.message };
    }
  }, [firebase, isCompleted, isClaimable, hasAutoAwarded, isLoading, error, challengeProgress]);

  useEffect(() => {
    setHasAutoAwarded(false);
  }, [challengeProgress?.challenge?.id]);

  useEffect(() => {
    checkAutoAward();
  }, [checkAutoAward]);

  useEffect(() => {
    const initializeTracking = async () => {
      if (firebase.isAuthenticated) {
        try {
          await achievementTracker.loadStats();
          await achievementTracker.trackNewSession();
          updateProgress();
        } catch (error) {
          console.error('[useWeeklyChallenge] Error initializing AchievementTracker:', error);
          setError(`Initialization failed: ${error.message}`);
          setIsLoading(false);
        }
      } else {
        setIsLoading(false);
      }
    };

    initializeTracking();
  }, [firebase.isAuthenticated, updateProgress]);

  useEffect(() => {
    if (firebase.isAuthenticated && firebase.userProfile) {
      updateProgress();
    }
  }, [firebase.userProfile, updateProgress]);

  useEffect(() => {
    if (!firebase.isAuthenticated) return;

    const interval = setInterval(() => {
      updateProgress();
    }, 30000);

    return () => clearInterval(interval);
  }, [firebase.isAuthenticated, updateProgress]);

  return {
    challengeProgress,
    isCompleted,
    isClaimable,
    isLoading,
    error,
    
    updateProgress,
    trackAction,
    claimReward,
    
    validateProgress,
    getDebugInfo,
    
    getCurrentChallenge: WeeklyChallengeService.getCurrentChallenge,
    getNextChallenge: WeeklyChallengeService.getNextChallenge,
    getDaysUntilReset: WeeklyChallengeService.getDaysUntilReset,
    getTimeUntilReset: WeeklyChallengeService.getTimeUntilReset,
    
    refreshAchievementStats: WeeklyChallengeService.refreshAchievementTrackerStats,
    getChallengeStats: () => WeeklyChallengeService.getChallengeStats(firebase),
  };
};
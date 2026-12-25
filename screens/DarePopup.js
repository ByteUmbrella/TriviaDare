import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Platform,
  BackHandler,
  Vibration,
  Animated,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import daresData from '../dares/dare.json';
import { achievementTracker } from '../Context/AchievementTracker';

const { width, height } = Dimensions.get('window');

const getDeviceType = () => {
  const aspectRatio = height / width;
  if (Platform.OS === 'ios') {
    if ((width >= 768 && height >= 1024) || aspectRatio < 1.6) {
      return 'tablet';
    }
  } else if (width >= 600 || aspectRatio < 1.6) {
    return 'tablet';
  }
  return 'phone';
};

const isTablet = () => getDeviceType() === 'tablet';
const isSmallScreen = () => height < 700;

const responsiveFont = (phoneSize) => {
  if (isTablet()) return Math.round(phoneSize * 1.3);
  if (isSmallScreen()) return Math.round(phoneSize * 0.9);
  return phoneSize;
};

const responsiveSpacing = (phoneSize) => {
  if (isTablet()) return Math.round(phoneSize * 1.4);
  if (isSmallScreen()) return Math.round(phoneSize * 0.8);
  return phoneSize;
};

const responsiveSize = (phoneSize) => {
  if (isTablet()) return Math.round(phoneSize * 1.25);
  if (isSmallScreen()) return Math.round(phoneSize * 0.9);
  return phoneSize;
};

const vibrateSafely = (durationMs) => {
  if (Platform.OS !== 'android') return;
  try {
    Vibration.vibrate(durationMs);
  } catch {
    // Ignore vibration errors on unsupported devices
  }
};

const DarePopup = ({
  visible,
  onClose,
  currentPlayer,
  timerConfig,
  isMultiplayer = false,
  isPerformingDare = false,
  onVote = null,
  votes = {},
  totalPlayers = 1,
  calculatedDarePoints = null,
  streakInfo = null,
  showDynamicPoints = false,
  darePointsBreakdown = null,
}) => {
  const [randomDare, setRandomDare] = useState(null);
  const [usedDares, setUsedDares] = useState(() => new Set());
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const resultFadeAnim = useRef(new Animated.Value(0)).current;

  const [showPointsBreakdown, setShowPointsBreakdown] = useState(false);
  const [hasVoted, setHasVoted] = useState(false);
  const [voteResult, setVoteResult] = useState(null);
  const [isClosing, setIsClosing] = useState(false);
  const dareProcessedRef = useRef(false);
  const closeTimerRef = useRef(null);
  const isMountedRef = useRef(true);
  const [dareStartTime, setDareStartTime] = useState(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      fadeAnim.stopAnimation();
      resultFadeAnim.stopAnimation();
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, [fadeAnim, resultFadeAnim]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;

      const onBackPress = () => Boolean(visible);
      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => {
        subscription?.remove?.();
      };
    }, [visible])
  );

  const pickNextDare = useCallback(() => {
    const list = Array.isArray(daresData) ? daresData : [];
    if (list.length === 0) return 'Complete a fun party dare!';

    setUsedDares((prev) => {
      const baseSet = prev.size >= list.length ? new Set() : new Set(prev);
      const availableIndices = [];
      for (let i = 0; i < list.length; i += 1) {
        if (!baseSet.has(i)) availableIndices.push(i);
      }
      const chosenIndex =
        availableIndices.length > 0
          ? availableIndices[Math.floor(Math.random() * availableIndices.length)]
          : Math.floor(Math.random() * list.length);
      baseSet.add(chosenIndex);
      setRandomDare(list[chosenIndex]);
      return baseSet;
    });
  }, []);

  useEffect(() => {
    fadeAnim.stopAnimation();
    if (visible) {
      pickNextDare();
      setDareStartTime(Date.now());

      if (isMultiplayer) {
        setHasVoted(false);
        setVoteResult(null);
        setIsClosing(false);
        dareProcessedRef.current = false;
        resultFadeAnim.setValue(0);
      }

      setShowPointsBreakdown(false);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: Platform.OS === 'android' ? 200 : 300,
        useNativeDriver: true,
      }).start();
    } else {
      fadeAnim.setValue(0);
      setDareStartTime(null);
    }
  }, [fadeAnim, isMultiplayer, pickNextDare, resultFadeAnim, visible]);

  useEffect(() => {
    if (!isMultiplayer || !visible) return undefined;

    const voteEntries = Object.values(votes || {});
    const votesReceived = voteEntries.length;

    if (votesReceived >= totalPlayers && !isClosing && !dareProcessedRef.current) {
      setIsClosing(true);
      dareProcessedRef.current = true;

      const yesVotes = voteEntries.filter((v) => v === true).length;
      const majorityCompleted = yesVotes >= Math.ceil(votesReceived / 2);

      setVoteResult(majorityCompleted ? 'awarded' : 'denied');
      Animated.timing(resultFadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }).start();

      if (majorityCompleted && dareStartTime) {
        const completionTimeMs = Date.now() - dareStartTime;
        achievementTracker.trackDareCompleted?.(completionTimeMs).catch(() => {});
      }

      closeTimerRef.current = setTimeout(() => {
        if (isMountedRef.current && typeof onClose === 'function') {
          onClose(majorityCompleted);
        }
      }, 2000);
    }

    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, [dareStartTime, isClosing, isMultiplayer, onClose, resultFadeAnim, totalPlayers, visible, votes]);

  const handleDareCompleted = useCallback(
    async (dareCompleted) => {
      if (isMultiplayer && hasVoted) return;

      vibrateSafely(dareCompleted ? 100 : 200);

      if (!isMultiplayer && dareCompleted && dareStartTime) {
        try {
          const completionTimeMs = Date.now() - dareStartTime;
          await achievementTracker.trackDareCompleted?.(completionTimeMs);
        } catch {
          // Non-fatal tracking error
        }
      }

      if (isMultiplayer && typeof onVote === 'function') {
        onVote(dareCompleted);
        setHasVoted(true);
      } else {
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: Platform.OS === 'android' ? 150 : 200,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished && isMountedRef.current && typeof onClose === 'function') {
            onClose(dareCompleted);
          }
        });
      }
    },
    [dareStartTime, fadeAnim, hasVoted, isMultiplayer, onClose, onVote]
  );

  if (!randomDare) return null;

  const darePoints =
    showDynamicPoints && typeof calculatedDarePoints === 'number'
      ? calculatedDarePoints
      : timerConfig?.baseScore
        ? Math.floor(timerConfig.baseScore * 0.5)
        : 50;

  const voteEntries = Object.values(votes || {});
  const voteYesCount = isMultiplayer ? voteEntries.filter((v) => v === true).length : 0;
  const voteNoCount = isMultiplayer ? voteEntries.filter((v) => v === false).length : 0;
  const votesReceived = voteYesCount + voteNoCount;
  const votingProgress = totalPlayers > 0 ? votesReceived / totalPlayers : 0;

  const renderPointsBreakdown = () => {
    if (!showDynamicPoints || !darePointsBreakdown || typeof darePointsBreakdown !== 'object') {
      return null;
    }

    const baseDarePoints = Number(darePointsBreakdown.baseDarePoints) || 0;
    const questionCountMultiplier = Number(darePointsBreakdown.questionCountMultiplier) || 1;
    const adjustedBaseDarePoints =
      Number(darePointsBreakdown.adjustedBaseDarePoints) || baseDarePoints;
    const catchUpBonus = Number(darePointsBreakdown.catchUpBonus) || 0;
    const streakBonus = Number(darePointsBreakdown.streakBonus) || 0;
    const breakdownStreak =
      darePointsBreakdown.streakInfo && typeof darePointsBreakdown.streakInfo === 'object'
        ? darePointsBreakdown.streakInfo
        : streakInfo && typeof streakInfo === 'object'
          ? streakInfo
          : null;
    const currentStreak = Number(breakdownStreak?.currentStreak) || 0;

    return (
      <View style={styles.pointsBreakdownContainer}>
        <View style={styles.pointsBreakdownRow}>
          <Text style={styles.pointsBreakdownLabel}>Base Points:</Text>
          <Text style={styles.pointsBreakdownValue}>+{Math.round(baseDarePoints)}</Text>
        </View>

        {questionCountMultiplier !== 1 && (
          <View style={styles.pointsBreakdownRow}>
            <Text style={styles.pointsBreakdownLabel}>
              Game Length Bonus ({questionCountMultiplier.toFixed(1)}x):
            </Text>
            <Text
              style={[
                styles.pointsBreakdownValue,
                questionCountMultiplier > 1 ? styles.bonusText : styles.reductionText,
              ]}
            >
              {questionCountMultiplier > 1 ? '+' : ''}
              {Math.round(adjustedBaseDarePoints - baseDarePoints)}
            </Text>
          </View>
        )}

        {catchUpBonus > 0 && (
          <View style={styles.pointsBreakdownRow}>
            <Text style={styles.pointsBreakdownLabel}>Catch-up Bonus:</Text>
            <Text style={[styles.pointsBreakdownValue, styles.bonusText]}>
              +{Math.round(catchUpBonus)}
            </Text>
          </View>
        )}

        {currentStreak > 0 && (
          <View style={styles.pointsBreakdownRow}>
            <Text style={styles.pointsBreakdownLabel}>Streak Bonus ({currentStreak}x):</Text>
            <Text style={[styles.pointsBreakdownValue, styles.streakText]}>
              +{Math.round(streakBonus)}
            </Text>
          </View>
        )}

        <Text style={styles.streakInfoText}>
          {currentStreak > 0
            ? `Current streak: ${currentStreak} dares`
            : 'Complete this dare to start a streak!'}
        </Text>
      </View>
    );
  };

  const renderSinglePlayerButtons = () => (
    <View style={styles.votingButtons}>
      <TouchableOpacity
        style={[styles.button, styles.completedButton]}
        onPress={() => handleDareCompleted(true)}
        activeOpacity={0.8}
      >
        <Text style={[styles.buttonText, styles.buttonTextCompleted]}>Completed</Text>
        <Text style={[styles.pointsText, styles.buttonTextCompleted]}>+{darePoints} pts</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, styles.notCompletedButton]}
        onPress={() => handleDareCompleted(false)}
        activeOpacity={0.8}
      >
        <Text style={[styles.buttonText, styles.buttonTextNotCompleted]}>Not Completed</Text>
        <Text style={[styles.pointsText, styles.buttonTextNotCompleted]}>+0 pts</Text>
      </TouchableOpacity>
    </View>
  );

  const renderMultiplayerContent = () => {
    if (hasVoted) {
      return (
        <View style={styles.votingStatusContainer}>
          <Text style={styles.votingStatusText}>Waiting for other players to vote...</Text>
          <View style={styles.votingProgressContainer}>
            <Animated.View style={[styles.votingProgress, { width: `${votingProgress * 100}%` }]} />
          </View>
          <Text style={styles.votingCountText}>
            {votesReceived} of {totalPlayers} votes received
          </Text>
          <View style={styles.voteCountsContainer}>
            <View style={styles.voteCountItem}>
              <Ionicons name="thumbs-up" size={responsiveSize(20)} color="#4CAF50" />
              <Text style={styles.voteCountText}>{voteYesCount}</Text>
            </View>
            <View style={styles.voteCountItem}>
              <Ionicons name="thumbs-down" size={responsiveSize(20)} color="#f44336" />
              <Text style={styles.voteCountText}>{voteNoCount}</Text>
            </View>
          </View>
          {votingProgress < 1 && !isClosing && (
            <ActivityIndicator size="small" color="#FFD700" style={styles.loadingIndicator} />
          )}
        </View>
      );
    }

    return (
      <>
        <Text style={styles.votingInstructionText}>
          {isPerformingDare
            ? 'Complete the dare then press the button below:'
            : `Did ${currentPlayer} complete the dare successfully?`}
        </Text>

        <View style={styles.votingButtons}>
          <TouchableOpacity
            style={[styles.button, styles.completedButton]}
            onPress={() => handleDareCompleted(true)}
            disabled={isClosing}
            activeOpacity={0.8}
          >
            <Text style={[styles.buttonText, styles.buttonTextCompleted]}>Completed</Text>
            <Text style={[styles.pointsText, styles.buttonTextCompleted]}>+{darePoints} pts</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.notCompletedButton]}
            onPress={() => handleDareCompleted(false)}
            disabled={isClosing}
            activeOpacity={0.8}
          >
            <Text style={[styles.buttonText, styles.buttonTextNotCompleted]}>Not Completed</Text>
            <Text style={[styles.pointsText, styles.buttonTextNotCompleted]}>+0 pts</Text>
          </TouchableOpacity>
        </View>
      </>
    );
  };

  return (
    <Modal visible={Boolean(visible)} transparent animationType="none" onRequestClose={() => {}}>
      <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
        <LinearGradient
          colors={['#1a0f3d', '#2d1b4e']}
          style={[styles.popupGradient, Platform.OS === 'android' && styles.popupGradientAndroid]}
        >
          <View style={styles.lightBar}>
            {Array.from({ length: Platform.OS === 'android' ? 8 : 10 }).map((_, i) => (
              <View
                key={`top-${i}`}
                style={[styles.light, Platform.OS === 'android' && styles.lightAndroid]}
              />
            ))}
          </View>

          <View style={styles.content}>
            <Text style={[styles.playerName, Platform.OS === 'android' && styles.playerNameAndroid]}>
              {currentPlayer}
            </Text>

            <View style={[styles.dareCounter, Platform.OS === 'android' && styles.dareCounterAndroid]}>
              <Text
                style={[
                  styles.dareCounterText,
                  Platform.OS === 'android' && styles.dareCounterTextAndroid,
                ]}
              >
                DARE CHALLENGE
              </Text>
            </View>

            <View
              style={[styles.dareContainer, Platform.OS === 'android' && styles.dareContainerAndroid]}
            >
              <Text style={[styles.dareText, Platform.OS === 'android' && styles.dareTextAndroid]}>
                {randomDare}
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.pointsContainer, showPointsBreakdown && styles.pointsContainerExpanded]}
              onPress={() => setShowPointsBreakdown((prev) => !prev)}
              activeOpacity={0.7}
            >
              <View style={styles.pointsHeader}>
                <Text style={styles.pointsTitle}>Dare Worth:</Text>
                <Text style={styles.totalPoints}>{darePoints} pts</Text>
                <Text style={styles.expandText}>
                  {showPointsBreakdown ? 'Tap to hide breakdown' : 'Tap to show breakdown'}
                </Text>
              </View>

              {showPointsBreakdown && renderPointsBreakdown()}
            </TouchableOpacity>

            {isMultiplayer && voteResult && (
              <Animated.View style={[styles.voteResultContainer, { opacity: resultFadeAnim }]}>
                <View
                  style={[
                    styles.resultBadge,
                    voteResult === 'awarded' ? styles.awardedBadge : styles.deniedBadge,
                  ]}
                >
                  <Ionicons
                    name={voteResult === 'awarded' ? 'checkmark-circle' : 'close-circle'}
                    size={responsiveSize(40)}
                    color={voteResult === 'awarded' ? '#4CAF50' : '#f44336'}
                  />
                  <Text style={styles.resultText}>
                    {voteResult === 'awarded'
                      ? `Points Awarded: +${darePoints}`
                      : 'No Points Awarded'}
                  </Text>
                </View>
              </Animated.View>
            )}

            {isMultiplayer ? renderMultiplayerContent() : renderSinglePlayerButtons()}
          </View>

          <View style={styles.lightBar}>
            {Array.from({ length: Platform.OS === 'android' ? 8 : 10 }).map((_, i) => (
              <View
                key={`bottom-${i}`}
                style={[styles.light, Platform.OS === 'android' && styles.lightAndroid]}
              />
            ))}
          </View>
        </LinearGradient>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
  },
  popupGradient: {
    width: isTablet() ? Math.min(width * 0.8, 600) : '90%',
    maxWidth: isTablet() ? 600 : 400,
    borderRadius: responsiveSize(15),
    overflow: 'hidden',
    borderWidth: responsiveSize(2),
    borderColor: '#FFD700',
    padding: 0,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
      },
    }),
  },
  popupGradientAndroid: {
    elevation: 8,
    borderWidth: responsiveSize(1.5),
    width: isTablet() ? Math.min(width * 0.75, 550) : width * 0.85,
    maxWidth: isTablet() ? 550 : 380,
  },
  lightBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    width: '100%',
    paddingVertical: responsiveSpacing(10),
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  light: {
    width: responsiveSize(8),
    height: responsiveSize(8),
    borderRadius: responsiveSize(4),
    backgroundColor: '#FFD700',
    opacity: 0.8,
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 3,
      },
    }),
  },
  lightAndroid: {
    width: responsiveSize(7),
    height: responsiveSize(7),
    borderRadius: responsiveSize(3.5),
    opacity: 0.7,
    elevation: 2,
  },
  content: {
    padding: responsiveSpacing(20),
    alignItems: 'center',
  },
  playerName: {
    fontSize: responsiveFont(32),
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
    marginBottom: responsiveSpacing(10),
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  playerNameAndroid: {
    fontSize: responsiveFont(28),
    fontWeight: '700',
    elevation: 3,
    marginBottom: responsiveSpacing(8),
  },
  dareCounter: {
    backgroundColor: '#000000',
    paddingHorizontal: responsiveSpacing(20),
    paddingVertical: responsiveSpacing(5),
    borderRadius: responsiveSize(15),
    marginBottom: responsiveSpacing(10),
    borderWidth: 1,
    borderColor: '#FFD700',
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.3,
        shadowRadius: 3,
      },
    }),
  },
  dareCounterAndroid: {
    elevation: 4,
    paddingHorizontal: responsiveSpacing(18),
    marginBottom: responsiveSpacing(16),
  },
  dareCounterText: {
    fontSize: responsiveFont(18),
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  dareCounterTextAndroid: {
    fontSize: responsiveFont(16),
    fontWeight: '700',
  },
  dareContainer: {
    width: '100%',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    borderRadius: responsiveSize(15),
    padding: responsiveSpacing(20),
    marginBottom: responsiveSpacing(15),
    borderWidth: 2,
    borderColor: '#FFD700',
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
      },
    }),
  },
  dareContainerAndroid: {
    elevation: 5,
    padding: responsiveSpacing(16),
    marginBottom: responsiveSpacing(16),
  },
  dareText: {
    fontSize: responsiveFont(18),
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: responsiveFont(24),
    fontWeight: '500',
  },
  dareTextAndroid: {
    fontSize: responsiveFont(16),
    lineHeight: responsiveFont(22),
  },
  pointsContainer: {
    width: '100%',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    borderRadius: responsiveSize(12),
    padding: responsiveSpacing(12),
    marginBottom: responsiveSpacing(15),
    borderWidth: 1,
    borderColor: '#FFD700',
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  pointsContainerExpanded: {
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
  },
  pointsHeader: {
    alignItems: 'center',
  },
  pointsTitle: {
    fontSize: responsiveFont(16),
    fontWeight: 'bold',
    color: '#FFD700',
    marginBottom: responsiveSpacing(5),
  },
  totalPoints: {
    fontSize: responsiveFont(22),
    color: '#FFD700',
    fontWeight: 'bold',
    marginBottom: responsiveSpacing(5),
  },
  expandText: {
    fontSize: responsiveFont(12),
    color: '#AAA',
    fontStyle: 'italic',
  },
  pointsBreakdownContainer: {
    marginTop: responsiveSpacing(10),
    paddingTop: responsiveSpacing(10),
    borderTopWidth: 1,
    borderTopColor: '#FFD700',
  },
  pointsBreakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: responsiveSpacing(2),
  },
  pointsBreakdownLabel: {
    fontSize: responsiveFont(14),
    color: '#FFFFFF',
    flex: 1,
  },
  pointsBreakdownValue: {
    fontSize: responsiveFont(14),
    color: '#FFFFFF',
    fontWeight: 'bold',
    minWidth: responsiveSize(40),
    textAlign: 'right',
  },
  bonusText: {
    color: '#4CAF50',
  },
  reductionText: {
    color: '#FF5722',
  },
  streakText: {
    color: '#FF9800',
  },
  streakInfoText: {
    fontSize: responsiveFont(12),
    color: '#CCCCCC',
    textAlign: 'center',
    marginTop: responsiveSpacing(8),
    fontStyle: 'italic',
  },
  votingButtons: {
    flexDirection: 'row',
    gap: responsiveSpacing(10),
    width: '100%',
  },
  button: {
    flex: 1,
    paddingVertical: responsiveSpacing(15),
    paddingHorizontal: responsiveSpacing(15),
    borderRadius: responsiveSize(25),
    borderWidth: 2,
    borderColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: responsiveSize(70),
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 3,
      },
      android: {
        elevation: 5,
      },
    }),
  },
  completedButton: {
    backgroundColor: '#4CAF50',
  },
  notCompletedButton: {
    backgroundColor: '#f44336',
  },
  buttonText: {
    fontSize: responsiveFont(15),
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: responsiveSpacing(2),
  },
  buttonTextCompleted: {
    color: '#FFFFFF',
  },
  buttonTextNotCompleted: {
    color: '#FFFFFF',
  },
  pointsText: {
    fontSize: responsiveFont(12),
    fontWeight: 'bold',
    textAlign: 'center',
  },
  votingInstructionText: {
    fontSize: responsiveFont(16),
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: responsiveSpacing(15),
    fontStyle: 'italic',
  },
  votingStatusContainer: {
    width: '100%',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: responsiveSize(10),
    padding: responsiveSpacing(15),
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  votingStatusText: {
    fontSize: responsiveFont(16),
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: responsiveSpacing(10),
  },
  votingProgressContainer: {
    width: '100%',
    height: responsiveSize(10),
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: responsiveSize(5),
    marginBottom: responsiveSpacing(10),
    overflow: 'hidden',
  },
  votingProgress: {
    height: '100%',
    backgroundColor: '#FFD700',
  },
  votingCountText: {
    fontSize: responsiveFont(14),
    color: '#FFFFFF',
    marginBottom: responsiveSpacing(10),
  },
  voteCountsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '60%',
    marginTop: responsiveSpacing(5),
  },
  voteCountItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    paddingHorizontal: responsiveSpacing(15),
    paddingVertical: responsiveSpacing(5),
    borderRadius: responsiveSize(15),
  },
  voteCountText: {
    color: '#FFFFFF',
    fontSize: responsiveFont(16),
    fontWeight: 'bold',
    marginLeft: responsiveSpacing(5),
  },
  loadingIndicator: {
    marginTop: responsiveSpacing(10),
  },
  voteResultContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    zIndex: 10,
    borderRadius: responsiveSize(10),
  },
  resultBadge: {
    padding: responsiveSpacing(20),
    borderRadius: responsiveSize(15),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: responsiveSize(2),
  },
  awardedBadge: {
    backgroundColor: 'rgba(76, 175, 80, 0.2)',
    borderColor: '#4CAF50',
  },
  deniedBadge: {
    backgroundColor: 'rgba(244, 67, 54, 0.2)',
    borderColor: '#f44336',
  },
  resultText: {
    fontSize: responsiveFont(22),
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: responsiveSpacing(10),
    textAlign: 'center',
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
});

export default DarePopup;
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Platform,
  BackHandler,
  Vibration,
  TouchableNativeFeedback,
  Animated,
  Dimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import ReportQuestionModal from '../Context/ReportQuestionModal';

const { width, height } = Dimensions.get('window');

const isTabletDevice = () => {
  const aspectRatio = height / width;
  if (Platform.OS === 'ios') {
    return (width >= 768 && height >= 1024) || aspectRatio < 1.6;
  }
  return width >= 600 || aspectRatio < 1.6;
};

const IS_TABLET = isTabletDevice();

const responsiveFont = (phoneSize) => (IS_TABLET ? Math.round(phoneSize * 1.3) : phoneSize);
const responsiveSpacing = (phoneSize) =>
  IS_TABLET ? Math.round(phoneSize * 1.4) : phoneSize;
const responsiveSize = (phoneSize) => (IS_TABLET ? Math.round(phoneSize * 1.25) : phoneSize);

const INCORRECT_MESSAGES = [
  'WRONG ANSWER!',
  'NOT QUITE!',
  'MISSED IT!',
  'INCORRECT!',
  'OOPS!',
  'SWING AND A MISS!',
  "You BOSCH'D Up",
  'NICE TRY!',
  'NOT TODAY!',
  'CLOSE, BUT NO CIGAR!',
  'KEEP TRYING!',
  'UNLUCKY!',
  'WHOOPS!',
  'NOT CORRECT!',
  'ALMOST HAD IT!',
];

const vibrateSafely = (durationMs) => {
  if (Platform.OS !== 'android') return;
  try {
    Vibration.vibrate(durationMs);
  } catch {
    // Ignore vibration errors on unsupported devices
  }
};

const CorrectAnswerPopUp = ({
  visible,
  onContinue,
  currentPlayer,
  question,
  gameMode,
  onReportModalOpen,
  onReportModalClose,
  isMultiplayer = false,
  isActivePlayer = true,
  onShowDare = null,
  wagerLost = 0,
}) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [isReportModalVisible, setIsReportModalVisible] = useState(false);
  const [randomMessage] = useState(
    () => INCORRECT_MESSAGES[Math.floor(Math.random() * INCORRECT_MESSAGES.length)]
  );
  const [darePrompted, setDarePrompted] = useState(false);
  const darePromptedRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      fadeAnim.stopAnimation();
    };
  }, [fadeAnim]);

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

  useEffect(() => {
    fadeAnim.stopAnimation();
    if (visible) {
      setDarePrompted(false);
      darePromptedRef.current = false;
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: Platform.OS === 'android' ? 150 : 200,
        useNativeDriver: true,
      }).start();
    } else {
      fadeAnim.setValue(0);
    }
  }, [fadeAnim, visible]);

  const handleReportQuestion = useCallback(() => {
    setIsReportModalVisible(true);
    if (typeof onReportModalOpen === 'function') {
      onReportModalOpen();
    }
  }, [onReportModalOpen]);

  const closeReportModal = useCallback(() => {
    setIsReportModalVisible(false);
    if (typeof onReportModalClose === 'function') {
      onReportModalClose();
    }
  }, [onReportModalClose]);

  const handleShowDare = useCallback(() => {
    if (darePromptedRef.current) return;
    darePromptedRef.current = true;
    setDarePrompted(true);
    vibrateSafely(100);
    if (typeof onShowDare === 'function') {
      onShowDare();
    }
  }, [onShowDare]);

  const handleContinue = useCallback(() => {
    vibrateSafely(100);
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: Platform.OS === 'android' ? 100 : 150,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && isMountedRef.current && typeof onContinue === 'function') {
        onContinue();
      }
    });
  }, [fadeAnim, onContinue]);

  const handleModalRequestClose = useCallback(() => {
    if (Platform.OS !== 'android' && typeof onContinue === 'function') {
      onContinue();
    }
  }, [onContinue]);

  if (!question) return null;

  const correctAnswerKey = question['Correct Answer'];
  const correctAnswer = question[correctAnswerKey];
  const explanationText =
    question?.explanation || question?.Explanation || question?.['Did You Know'] || null;
  const shouldShowDares = gameMode !== 'TriviaONLY';

  const getButtonConfig = () => {
    if (!isMultiplayer) {
      return {
        showButton: true,
        buttonText: shouldShowDares ? 'See Your Dare' : 'Continue',
        showDarePrompt: false,
        buttonDisabled: false,
      };
    }

    if (isActivePlayer && shouldShowDares) {
      return {
        showButton: true,
        buttonText: darePrompted ? 'Dare Shown!' : 'Show My Dare',
        showDarePrompt: true,
        buttonDisabled: darePrompted,
      };
    }

    if (isActivePlayer && !shouldShowDares) {
      return {
        showButton: true,
        buttonText: 'Continue',
        showDarePrompt: false,
        buttonDisabled: false,
      };
    }

    return {
      showButton: false,
      buttonText: '',
      showDarePrompt: false,
      buttonDisabled: false,
    };
  };

  const buttonConfig = getButtonConfig();

  const renderActionButton = () => {
    if (!buttonConfig.showButton) return null;

    const handlePress = buttonConfig.showDarePrompt ? handleShowDare : handleContinue;

    if (Platform.OS === 'android') {
      return (
        <View style={[styles.buttonWrapper, styles.continueButtonWrapper]}>
          <TouchableNativeFeedback
            background={TouchableNativeFeedback.Ripple('#FFFFFF', false)}
            onPress={handlePress}
            disabled={buttonConfig.buttonDisabled}
          >
            <View
              style={[
                styles.button,
                styles.continueButton,
                styles.buttonAndroid,
                buttonConfig.buttonDisabled && styles.buttonDisabled,
              ]}
            >
              <Text style={[styles.buttonText, styles.buttonTextAndroid]}>
                {buttonConfig.buttonText}
              </Text>
            </View>
          </TouchableNativeFeedback>
        </View>
      );
    }

    return (
      <TouchableOpacity
        style={[
          styles.button,
          styles.continueButton,
          buttonConfig.buttonDisabled && styles.buttonDisabled,
        ]}
        onPress={handlePress}
        disabled={buttonConfig.buttonDisabled}
      >
        <Text style={styles.buttonText}>{buttonConfig.buttonText}</Text>
      </TouchableOpacity>
    );
  };

  const reportPayload = {
    id: question?.id || `question_${question?.['Question Text']?.length || 0}`,
    pack: question?.pack || 'Unknown Pack',
    questionText: question?.['Question Text'] || 'Unknown Question',
    correctAnswer,
  };

  return (
    <Modal
      visible={Boolean(visible)}
      transparent
      animationType="none"
      onRequestClose={handleModalRequestClose}
    >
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

            <View
              style={[
                styles.headerContainer,
                Platform.OS === 'android' && styles.headerContainerAndroid,
              ]}
            >
              <Text style={[styles.headerText, Platform.OS === 'android' && styles.headerTextAndroid]}>
                {randomMessage}
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.reportButtonAbsolute,
                Platform.OS === 'android' && {
                  padding: responsiveSpacing(8),
                  top: responsiveSpacing(15),
                  right: responsiveSpacing(15),
                },
              ]}
              onPress={handleReportQuestion}
              hitSlop={
                Platform.OS === 'android'
                  ? { top: 10, bottom: 10, left: 10, right: 10 }
                  : undefined
              }
            >
              <Ionicons name="flag-outline" size={responsiveSize(20)} color="#FFD700" />
            </TouchableOpacity>

            <View
              style={[
                styles.answerContainer,
                Platform.OS === 'android' && styles.answerContainerAndroid,
              ]}
            >
              <View style={styles.answerHeader}>
                <Text
                  style={[
                    styles.answerLabel,
                    Platform.OS === 'android' && styles.answerLabelAndroid,
                  ]}
                >
                  The correct answer was:
                </Text>
              </View>

              <View style={styles.correctAnswerBox}>
                <View style={styles.answerLetterContainer}>
                  <Text style={styles.answerLetter}>{correctAnswerKey?.slice(-1) || '?'}</Text>
                </View>
                <Text
                  style={[
                    styles.correctAnswerText,
                    Platform.OS === 'android' && styles.correctAnswerTextAndroid,
                  ]}
                >
                  {correctAnswer}
                </Text>
              </View>
            </View>

            {wagerLost > 0 && (
              <View style={styles.wagerLostBanner}>
                <Ionicons name="flame" size={16} color="#FF2E93" />
                <Text style={styles.wagerLostText}>
                  HIGH-STAKES WAGER LOST: -{wagerLost} PTS
                </Text>
              </View>
            )}

            {Boolean(explanationText) && (
              <View style={styles.didYouKnowBox}>
                <Text style={styles.didYouKnowLabel}>💡 DID YOU KNOW?</Text>
                <Text style={styles.didYouKnowText}>{explanationText}</Text>
              </View>
            )}

            {isMultiplayer && !isActivePlayer && (
              <View style={styles.spectatorContainer}>
                <Text
                  style={[
                    styles.spectatorText,
                    Platform.OS === 'android' && styles.spectatorTextAndroid,
                  ]}
                >
                  {shouldShowDares
                    ? `Waiting for ${currentPlayer} to show their dare...`
                    : 'Waiting for the next question...'}
                </Text>
              </View>
            )}

            {(!isMultiplayer || isActivePlayer) && (
              <View style={styles.encouragementContainer}>
                <Text
                  style={[
                    styles.encouragementText,
                    Platform.OS === 'android' && styles.encouragementTextAndroid,
                  ]}
                >
                  {shouldShowDares
                    ? 'Better luck next time! Now complete your dare!'
                    : "Better luck next time! Let's continue playing!"}
                </Text>
              </View>
            )}

            {renderActionButton()}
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

      <ReportQuestionModal
        visible={isReportModalVisible}
        question={reportPayload}
        onClose={closeReportModal}
      />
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
    width: IS_TABLET ? Math.min(width * 0.8, 600) : '90%',
    maxWidth: IS_TABLET ? 600 : 400,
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
    width: IS_TABLET ? Math.min(width * 0.75, 550) : width * 0.85,
    maxWidth: IS_TABLET ? 550 : 380,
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
    marginBottom: responsiveSpacing(15),
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  playerNameAndroid: {
    fontSize: responsiveFont(28),
    fontWeight: '700',
    elevation: 3,
    marginBottom: responsiveSpacing(12),
  },
  headerContainer: {
    backgroundColor: '#000000',
    paddingHorizontal: responsiveSpacing(20),
    paddingVertical: responsiveSpacing(8),
    borderRadius: responsiveSize(15),
    marginBottom: responsiveSpacing(20),
    borderWidth: 1,
    borderColor: '#FFD700',
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.3,
        shadowRadius: 3,
      },
    }),
  },
  headerContainerAndroid: {
    elevation: 4,
    paddingHorizontal: responsiveSpacing(18),
    marginBottom: responsiveSpacing(16),
  },
  headerText: {
    fontSize: responsiveFont(18),
    color: '#FFFFFF',
    fontWeight: 'bold',
    textAlign: 'center',
  },
  headerTextAndroid: {
    fontSize: responsiveFont(16),
    fontWeight: '700',
  },
  reportButtonAbsolute: {
    position: 'absolute',
    top: responsiveSpacing(20),
    right: responsiveSpacing(20),
    padding: responsiveSpacing(5),
    zIndex: 10,
  },
  answerContainer: {
    width: '100%',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: responsiveSize(10),
    padding: responsiveSpacing(20),
    marginBottom: responsiveSpacing(20),
    borderWidth: 1,
    borderColor: '#FFD700',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
      },
    }),
  },
  answerContainerAndroid: {
    elevation: 5,
    padding: responsiveSpacing(16),
    marginBottom: responsiveSpacing(16),
  },
  answerHeader: {
    marginBottom: responsiveSpacing(15),
  },
  answerLabel: {
    fontSize: responsiveFont(16),
    color: '#FFFFFF',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  answerLabelAndroid: {
    fontSize: responsiveFont(14),
  },
  correctAnswerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(76, 175, 80, 0.2)',
    borderRadius: responsiveSize(10),
    padding: responsiveSpacing(15),
    borderWidth: 2,
    borderColor: '#4CAF50',
  },
  answerLetterContainer: {
    width: responsiveSize(40),
    height: responsiveSize(40),
    borderRadius: responsiveSize(20),
    backgroundColor: '#4CAF50',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: responsiveSpacing(15),
  },
  answerLetter: {
    fontSize: responsiveFont(20),
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  correctAnswerText: {
    fontSize: responsiveFont(18),
    color: '#FFFFFF',
    flex: 1,
    fontWeight: 'bold',
  },
  correctAnswerTextAndroid: {
    fontSize: responsiveFont(16),
  },
  wagerLostBanner: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 46, 147, 0.16)',
    borderWidth: 1.5,
    borderColor: '#FF2E93',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: responsiveSpacing(14),
  },
  wagerLostText: {
    color: '#FF2E93',
    fontSize: responsiveFont(13),
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  didYouKnowBox: {
    width: '100%',
    backgroundColor: 'rgba(0, 229, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.45)',
    borderRadius: 10,
    padding: responsiveSpacing(12),
    marginBottom: responsiveSpacing(16),
  },
  didYouKnowLabel: {
    color: '#00E5FF',
    fontSize: responsiveFont(11),
    fontWeight: '900',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  didYouKnowText: {
    color: '#E2E8F0',
    fontSize: responsiveFont(13.5),
    lineHeight: responsiveFont(19),
  },
  encouragementContainer: {
    marginBottom: responsiveSpacing(20),
  },
  encouragementText: {
    fontSize: responsiveFont(16),
    color: '#FFFFFF',
    textAlign: 'center',
    fontStyle: 'italic',
    lineHeight: responsiveFont(22),
  },
  encouragementTextAndroid: {
    fontSize: responsiveFont(14),
    lineHeight: responsiveFont(20),
  },
  spectatorContainer: {
    marginBottom: responsiveSpacing(20),
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderRadius: responsiveSize(10),
    padding: responsiveSpacing(15),
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  spectatorText: {
    fontSize: responsiveFont(16),
    color: '#FFD700',
    textAlign: 'center',
    fontWeight: 'bold',
    lineHeight: responsiveFont(22),
  },
  spectatorTextAndroid: {
    fontSize: responsiveFont(14),
    lineHeight: responsiveFont(20),
  },
  buttonWrapper: {
    width: '100%',
    borderRadius: responsiveSize(25),
    marginVertical: responsiveSpacing(8),
    overflow: 'hidden',
  },
  continueButtonWrapper: {
    backgroundColor: '#FFD700',
  },
  button: {
    width: '100%',
    paddingVertical: responsiveSpacing(15),
    paddingHorizontal: responsiveSpacing(20),
    borderRadius: responsiveSize(25),
    marginVertical: responsiveSpacing(8),
    borderWidth: 1,
    borderColor: '#000',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 3,
      },
    }),
  },
  buttonAndroid: {
    elevation: 5,
    marginVertical: 0,
    borderRadius: 0,
    paddingVertical: responsiveSpacing(16),
  },
  continueButton: {
    backgroundColor: '#FFD700',
  },
  buttonDisabled: {
    opacity: 0.6,
    backgroundColor: '#999999',
  },
  buttonText: {
    color: '#000',
    fontSize: responsiveFont(18),
    fontWeight: 'bold',
    textAlign: 'center',
    textShadowColor: 'rgba(255, 255, 255, 0.3)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  buttonTextAndroid: {
    fontSize: responsiveFont(16),
    fontWeight: '700',
    elevation: 2,
  },
});

export default CorrectAnswerPopUp;

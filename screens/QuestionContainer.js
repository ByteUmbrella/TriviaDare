import React, { memo, useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Platform,
  TouchableNativeFeedback,
  PixelRatio,
  Animated,
  ScrollView,
  Vibration,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ReportQuestionModal from '../Context/ReportQuestionModal';

const { width, height } = Dimensions.get('window');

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

const MARQUEE_COLORS = [ARCADE.gold, ARCADE.cyan, ARCADE.magenta, ARCADE.mint];

const DEVICE_INFO = (() => {
  const aspectRatio = height / width;
  const pixelRatio = PixelRatio.get();
  const screenScale = PixelRatio.getFontScale();

  const brand = Platform.constants?.Brand?.toLowerCase() || '';
  const manufacturer = Platform.constants?.Manufacturer?.toLowerCase() || '';
  const model = Platform.constants?.Model?.toLowerCase() || '';

  const isSamsung =
    Platform.OS === 'android' &&
    (brand.includes('samsung') || manufacturer.includes('samsung'));

  const isGooglePixel =
    Platform.OS === 'android' &&
    (brand.includes('google') || manufacturer.includes('google') || model.includes('pixel'));

  const isOtherAndroid = Platform.OS === 'android' && !isSamsung && !isGooglePixel;

  let deviceType = 'phone';
  let androidVariant = 'standard';

  if (Platform.OS === 'ios') {
    if ((width >= 768 && height >= 1024) || aspectRatio < 1.6) {
      deviceType = 'tablet';
    }
  } else if (width >= 600 || aspectRatio < 1.6 || (width >= 540 && pixelRatio <= 2)) {
    deviceType = 'tablet';
  }

  if (Platform.OS === 'android') {
    if (isSamsung) androidVariant = 'samsung';
    else if (isGooglePixel) androidVariant = 'pixel';
    else androidVariant = 'other';
  }

  return {
    width,
    height,
    aspectRatio,
    pixelRatio,
    screenScale,
    deviceType,
    isSamsung,
    isGooglePixel,
    isOtherAndroid,
    androidVariant,
    isTablet: deviceType === 'tablet',
  };
})();

const getUniversalFont = (baseSize, options = {}) => {
  let scaledSize = baseSize;

  if (Platform.OS === 'ios') {
    if (DEVICE_INFO.isTablet) {
      scaledSize = baseSize * 1.25;
    }

    if (options.respectAccessibility !== false) {
      scaledSize *= Math.min(DEVICE_INFO.screenScale, options.maxScale || 1.4);
    }
  } else {
    scaledSize = baseSize * 1.4;
  }

  const finalSize = Math.max(
    Math.min(scaledSize, baseSize * (options.maxScale || 2.0)),
    baseSize * (options.minScale || 0.7)
  );

  return Math.round(finalSize);
};

const getUniversalLayout = () => {
  if (Platform.OS === 'ios') {
    const statusBarHeight = 50;
    const scoreBannerHeight = 80;
    const playerNameHeight = 60;
    const confirmButtonHeight = 95;
    const lightBarsHeight = 20;
    const safeMargin = 20;

    const totalReservedHeight =
      statusBarHeight +
      scoreBannerHeight +
      playerNameHeight +
      confirmButtonHeight +
      lightBarsHeight +
      safeMargin;

    const availableHeight = Math.max(height - totalReservedHeight, 250);
    const availableWidth = DEVICE_INFO.isTablet ? Math.min(width * 0.9, 800) : width * 0.95;

    const pointsSectionHeight = 60;
    const lightBarsHeight2 = 20;
    const marginSpacing = 30;

    const contentHeight = availableHeight - pointsSectionHeight - lightBarsHeight2 - marginSpacing;
    const questionHeightRatio = 0.42;
    const questionHeight = Math.max(contentHeight * questionHeightRatio, 140);
    const optionsAreaHeight = contentHeight - questionHeight;
    const optionHeight = Math.max((optionsAreaHeight - 12) / 4, 38);

    return {
      width: availableWidth,
      height: availableHeight,
      questionHeight,
      optionHeight,
      contentHeight,
      optionsAreaHeight,
      containerToButtonGap: 4,
    };
  }

  const statusBarHeight = 25;
  const navigationBarHeight = height > 800 ? 24 : 48;
  const scoreBannerHeight = 50;
  const playerNameHeight = 35;
  const confirmButtonHeight = 65;
  const systemUIMargin = 35;
  const containerToButtonGap = 6;
  const buttonContainerPadding = 15;

  const totalReservedHeight =
    statusBarHeight +
    scoreBannerHeight +
    playerNameHeight +
    confirmButtonHeight +
    buttonContainerPadding +
    containerToButtonGap +
    systemUIMargin +
    navigationBarHeight;

  const availableHeight = Math.max(height - totalReservedHeight, 280);
  const availableWidth = Math.min(width * 0.95, 400);

  const pointsSectionHeight = 45;
  const contentPadding = 15;
  const optionSpacing = 3;

  const contentHeight = availableHeight - pointsSectionHeight - contentPadding;
  const questionHeight = Math.max(contentHeight * 0.4, 115);
  const optionsAreaHeight = contentHeight - questionHeight;
  const availableOptionHeight = optionsAreaHeight - 12;
  const optionHeight = Math.max((availableOptionHeight - optionSpacing * 3) / 4, 32);

  return {
    width: availableWidth,
    height: availableHeight,
    questionHeight,
    optionHeight,
    contentHeight,
    optionsAreaHeight,
    containerToButtonGap,
  };
};

const MarqueeText = memo(({ text, style }) => {
  const scrollX = useRef(new Animated.Value(0)).current;
  const [textWidth, setTextWidth] = useState(0);
  const [containerWidth, setContainerWidth] = useState(0);
  const animationRef = useRef(null);

  const shouldScroll = textWidth > containerWidth && containerWidth > 0;

  useEffect(() => {
    animationRef.current?.stop();
    scrollX.setValue(0);

    if (shouldScroll) {
      const maxScroll = textWidth - containerWidth;

      animationRef.current = Animated.loop(
        Animated.sequence([
          Animated.delay(1000),
          Animated.timing(scrollX, {
            toValue: -maxScroll,
            duration: maxScroll * 30,
            useNativeDriver: true,
          }),
          Animated.delay(1000),
          Animated.timing(scrollX, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      );

      animationRef.current.start();
    }

    return () => {
      animationRef.current?.stop();
      scrollX.stopAnimation();
    };
  }, [shouldScroll, textWidth, containerWidth, text, scrollX]);

  return (
    <View
      style={{
        flex: 1,
        overflow: 'hidden',
        justifyContent: 'center',
        alignItems: 'flex-start',
      }}
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
    >
      <Animated.Text
        style={[style, { transform: [{ translateX: scrollX }] }]}
        onLayout={(e) => setTextWidth(e.nativeEvent.layout.width)}
      >
        {text}
      </Animated.Text>
    </View>
  );
});

const Light = memo(({ index = 0 }) => {
  const color = MARQUEE_COLORS[index % MARQUEE_COLORS.length];
  return (
    <View
      style={[
        styles.light,
        {
          backgroundColor: color,
          shadowColor: color,
        },
      ]}
    />
  );
});

const LightBar = memo(() => {
  const lightsCount = Platform.OS === 'android' ? 12 : 18;

  return (
    <View style={styles.lightBar}>
      {Array.from({ length: lightsCount }, (_, i) => (
        <Light key={`bulb-${i}`} index={i} />
      ))}
    </View>
  );
});

const PowerUpEffectOverlay = memo(({ effect, visible }) => {
  if (!visible || !effect) return null;

  return (
    <View style={styles.powerUpOverlay} pointerEvents="none">
      <View style={styles.powerUpCard}>
        <Text style={styles.powerUpOverlayIcon}>⚡</Text>
        <Text style={styles.powerUpOverlayText}>50/50 Active!</Text>
        <Text style={styles.powerUpOverlaySubtext}>Two wrong answers removed</Text>
      </View>
    </View>
  );
});

const QuestionContainer = memo(
  ({
    questionText,
    currentQuestion,
    selectedOption,
    onSelectOption,
    onConfirm,
    isAnswerSubmitted,
    currentScore,
    showScoringInfo,
    onInfoPress,
    onTimerPause,
    disabled = false,
    isMultiplayer = false,
    spectatorMode = false,
    activePlayerName = null,
    onReportModalOpen,
    onReportModalClose,
    removedAnswerIndices = [],
    powerUpEffects = {},
    timerConfig,
  }) => {
    const insets = useSafeAreaInsets();
    const [isReportModalVisible, setIsReportModalVisible] = useState(false);
    const [layout, setLayout] = useState(() => getUniversalLayout());
    const [showPowerUpEffect, setShowPowerUpEffect] = useState(false);
    const [localSelectedOption, setLocalSelectedOption] = useState(selectedOption);

    const isFiftyFiftyActive = removedAnswerIndices.length > 0;

    useEffect(() => {
      const updateLayout = () => {
        setLayout(getUniversalLayout());
      };

      const subscription = Dimensions.addEventListener('change', updateLayout);
      return () => subscription?.remove?.();
    }, []);

    useEffect(() => {
      if (!isFiftyFiftyActive) return undefined;
      setShowPowerUpEffect(true);
      const timer = setTimeout(() => {
        setShowPowerUpEffect(false);
      }, 1500);
      return () => clearTimeout(timer);
    }, [isFiftyFiftyActive]);

    useEffect(() => {
      setLocalSelectedOption(selectedOption);
    }, [selectedOption]);

    useEffect(() => {
      if (isAnswerSubmitted) {
        setLocalSelectedOption(null);
      }
    }, [isAnswerSubmitted]);

    useEffect(() => {
      if (currentQuestion) {
        setLocalSelectedOption(null);
      }
    }, [currentQuestion?.id]);

    useEffect(() => {
      return () => {
        if (isReportModalVisible && onTimerPause) {
          onTimerPause(false);
        }
      };
    }, [isReportModalVisible, onTimerPause]);

    const handleOptionPress = (option) => {
      if (disabled || spectatorMode) return;

      setLocalSelectedOption(option);

      if (Platform.OS === 'android') {
        try {
          Vibration.vibrate(30);
        } catch {
          // Ignore vibration errors
        }
      }

      onSelectOption?.(option);
    };

    const calculateOptimalFontSizes = () => {
      if (Platform.OS === 'ios') {
        return {
          questionFontSize: 22,
          optionFontSize: 16,
          letterFontSize: 14,
          pointsFontSize: 14,
          confirmFontSize: 18,
        };
      }

      let questionFontSize = 22;
      if (questionText) {
        const textLength = questionText.length;
        if (textLength > 200) questionFontSize = 18;
        else if (textLength > 150) questionFontSize = 19;
        else if (textLength > 100) questionFontSize = 20;
        else if (textLength > 80) questionFontSize = 21;
      }

      return {
        questionFontSize,
        optionFontSize: 14,
        letterFontSize: 10,
        pointsFontSize: 14,
        confirmFontSize: 16,
      };
    };

    const fontSizes = calculateOptimalFontSizes();

    const handleInfoPress = () => {
      if (onTimerPause) onTimerPause(true);
      if (onInfoPress) onInfoPress();
    };

    const handleReportQuestion = () => {
      setIsReportModalVisible(true);
      if (onTimerPause) onTimerPause(true);
      if (onReportModalOpen) onReportModalOpen();
    };

    const isOptionRemoved = (index) => removedAnswerIndices.includes(index);

    const renderPointsSection = () => {
      if (spectatorMode && isMultiplayer) {
        return (
          <View style={styles.spectatorBanner}>
            <View style={styles.spectatorBannerContent}>
              <Ionicons name="eye" size={18} color={ARCADE.textPrimary} />
              <Text
                style={[styles.spectatorBannerText, { fontSize: fontSizes.pointsFontSize }]}
              >
                Watching {activePlayerName}&apos;s Turn
              </Text>
            </View>
          </View>
        );
      }

      const hasActiveEffects = Object.keys(powerUpEffects).length > 0;

      return (
        <View style={styles.pointsContainer}>
          <View style={styles.scoreSection}>
            <Text style={[styles.pointsText, { fontSize: fontSizes.pointsFontSize }]}>
              Points:{' '}
              <Text style={[styles.pointsValue, { fontSize: fontSizes.pointsFontSize }]}>
                {currentScore}
              </Text>
            </Text>

            {hasActiveEffects && (
              <View style={styles.activeEffectsContainer}>
                {powerUpEffects.point_booster && (
                  <View style={styles.effectIndicator}>
                    <Text
                      style={[styles.effectIcon, { fontSize: fontSizes.pointsFontSize * 0.8 }]}
                    >
                      💎
                    </Text>
                    <Text
                      style={[styles.effectText, { fontSize: fontSizes.pointsFontSize * 0.7 }]}
                    >
                      2x
                    </Text>
                  </View>
                )}
                {isFiftyFiftyActive && (
                  <View style={styles.effectIndicator}>
                    <Text
                      style={[styles.effectIcon, { fontSize: fontSizes.pointsFontSize * 0.8 }]}
                    >
                      ⚡
                    </Text>
                    <Text
                      style={[styles.effectText, { fontSize: fontSizes.pointsFontSize * 0.7 }]}
                    >
                      50/50
                    </Text>
                  </View>
                )}
              </View>
            )}
          </View>

          <View style={styles.buttonsRow}>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={handleReportQuestion}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              disabled={disabled}
            >
              <Ionicons name="flag-outline" size={16} color={ARCADE.magenta} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconButton}
              onPress={handleInfoPress}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              disabled={disabled || showScoringInfo}
            >
              <Ionicons name="information-circle" size={18} color={ARCADE.cyan} />
            </TouchableOpacity>
          </View>
        </View>
      );
    };

    if (isAnswerSubmitted) {
      return (
        <View style={[styles.container, { height: layout.height }]}>
          <LightBar />
          <View style={styles.waitingContainer}>
            <View style={styles.statusBadge}>
              <Ionicons name="sparkles" size={13} color={ARCADE.cyan} />
              <Text style={styles.statusBadgeText}>SCORING LOCKED</Text>
            </View>
            <Text style={[styles.waitingText, { fontSize: getUniversalFont(20) }]}>
              Let&apos;s Check To See If You&apos;re Correct!
            </Text>
            <View style={styles.sparkleContainer}>
              {[0, 1, 2].map((i) => (
                <Text key={i} style={[styles.sparkle, { fontSize: getUniversalFont(20) }]}>
                  ✨
                </Text>
              ))}
            </View>
          </View>
          <LightBar />

          <ReportQuestionModal
            visible={isReportModalVisible}
            question={{
              id: currentQuestion?.id || `question_${Math.random().toString(36).substring(2, 7)}`,
              pack: currentQuestion?.pack || 'Unknown Pack',
              questionText,
              correctAnswer: currentQuestion?.['Correct Answer'] || currentQuestion?.correctAnswer,
            }}
            onClose={() => {
              setIsReportModalVisible(false);
              if (onTimerPause) onTimerPause(false);
              if (onReportModalClose) onReportModalClose();
            }}
          />
        </View>
      );
    }

    const renderOptionButton = (optionKey, index) => {
      const isSelected = currentQuestion && localSelectedOption === currentQuestion[optionKey];
      const isRemoved = isOptionRemoved(index);

      if (isRemoved) {
        return (
          <View
            key={optionKey}
            style={[styles.optionButton, styles.removedOption, { height: layout.optionHeight }]}
          >
            <View style={styles.optionContent}>
              <View style={[styles.optionLetterContainer, styles.removedOptionLetter]}>
                <Text
                  style={[
                    styles.optionLetter,
                    styles.removedOptionLetterText,
                    { fontSize: fontSizes.letterFontSize },
                  ]}
                >
                  {String.fromCharCode(65 + index)}
                </Text>
              </View>
              <View style={styles.removedOptionTextContainer}>
                <Text
                  style={[
                    styles.removedOptionText,
                    { fontSize: fontSizes.optionFontSize * 0.8 },
                  ]}
                >
                  Eliminated by 50/50
                </Text>
                <View style={styles.strikethrough} />
              </View>
            </View>
            <View style={styles.removedOptionLightBar} />
          </View>
        );
      }

      const optionText = currentQuestion?.[optionKey] || '';

      const optionContent = (
        <View style={styles.optionContent}>
          <View
            style={[
              styles.optionLetterContainer,
              isSelected && styles.selectedOptionLetterContainer,
            ]}
          >
            <Text
              style={[
                styles.optionLetter,
                isSelected && styles.selectedOptionLetterText,
                { fontSize: fontSizes.letterFontSize },
              ]}
            >
              {String.fromCharCode(65 + index)}
            </Text>
          </View>
          <View style={styles.optionTextWrapper}>
            <MarqueeText
              text={optionText}
              style={[
                styles.optionText,
                {
                  fontSize: fontSizes.optionFontSize,
                  lineHeight: fontSizes.optionFontSize * 1.2,
                  ...(Platform.OS === 'android' && {
                    includeFontPadding: false,
                    textAlignVertical: 'center',
                  }),
                },
                isSelected && styles.selectedOptionText,
              ]}
            />
          </View>
        </View>
      );

      if (Platform.OS === 'android') {
        return (
          <View
            key={optionKey}
            style={[
              styles.optionButton,
              { height: layout.optionHeight },
              isSelected && styles.selectedOption,
              (disabled || spectatorMode) && styles.disabledButton,
            ]}
          >
            <TouchableNativeFeedback
              onPress={() => currentQuestion && handleOptionPress(currentQuestion[optionKey])}
              background={TouchableNativeFeedback.Ripple(ARCADE.cyan, false)}
              useForeground
              disabled={disabled || spectatorMode}
            >
              <View style={styles.touchableContent}>
                {optionContent}
                <View
                  style={[
                    styles.optionLightBar,
                    isSelected && styles.selectedOptionLightBar,
                  ]}
                />
              </View>
            </TouchableNativeFeedback>
          </View>
        );
      }

      return (
        <TouchableOpacity
          key={optionKey}
          style={[
            styles.optionButton,
            { height: layout.optionHeight },
            isSelected && styles.selectedOption,
            (disabled || spectatorMode) && styles.disabledButton,
          ]}
          onPress={() => currentQuestion && handleOptionPress(currentQuestion[optionKey])}
          activeOpacity={0.82}
          disabled={disabled || spectatorMode}
        >
          {optionContent}
          <View
            style={[
              styles.optionLightBar,
              isSelected && styles.selectedOptionLightBar,
            ]}
          />
        </TouchableOpacity>
      );
    };

    const renderConfirmButton = () => {
      const isDisabled = !selectedOption || disabled || spectatorMode;

      if (Platform.OS === 'android') {
        return (
          <View style={[styles.confirmButton, isDisabled && styles.confirmButtonDisabled]}>
            <TouchableNativeFeedback
              onPress={onConfirm}
              disabled={isDisabled}
              background={TouchableNativeFeedback.Ripple(ARCADE.cyan, false)}
              useForeground
            >
              <View style={styles.confirmButtonContent}>
                <Text
                  style={[
                    styles.confirmButtonText,
                    isDisabled && styles.confirmButtonTextDisabled,
                    { fontSize: fontSizes.confirmFontSize },
                  ]}
                >
                  FINAL ANSWER
                </Text>
              </View>
            </TouchableNativeFeedback>
            <View style={styles.confirmButtonLightBar} />
          </View>
        );
      }

      return (
        <TouchableOpacity
          style={[styles.confirmButton, isDisabled && styles.confirmButtonDisabled]}
          onPress={onConfirm}
          disabled={isDisabled}
          activeOpacity={0.82}
        >
          <Text
            style={[
              styles.confirmButtonText,
              isDisabled && styles.confirmButtonTextDisabled,
              { fontSize: fontSizes.confirmFontSize },
            ]}
          >
            FINAL ANSWER
          </Text>
          <View style={styles.confirmButtonLightBar} />
        </TouchableOpacity>
      );
    };

    return (
      <View style={styles.outerContainer}>
        <View
          style={[
            styles.container,
            {
              height: layout.height,
              ...(Platform.OS === 'android' && {
                marginBottom: layout.containerToButtonGap,
              }),
            },
          ]}
        >
          <LightBar />

          <PowerUpEffectOverlay
            effect="fifty_fifty"
            visible={showPowerUpEffect && isFiftyFiftyActive}
          />

          <View style={styles.contentContainer}>
            {renderPointsSection()}

            <View style={[styles.questionContainer, { height: layout.questionHeight }]}>
              <ScrollView
                showsVerticalScrollIndicator={false}
                bounces={false}
                contentContainerStyle={styles.questionScrollContent}
              >
                <Text
                  style={[
                    styles.questionText,
                    {
                      fontSize: fontSizes.questionFontSize,
                      lineHeight: fontSizes.questionFontSize * 1.22,
                      ...(Platform.OS === 'android' && {
                        includeFontPadding: false,
                        textAlignVertical: 'center',
                      }),
                    },
                  ]}
                >
                  {questionText}
                </Text>
              </ScrollView>
            </View>

            <View style={[styles.optionsContainer, { height: layout.optionsAreaHeight }]}>
              {['Option A', 'Option B', 'Option C', 'Option D'].map((optionKey, index) =>
                renderOptionButton(optionKey, index)
              )}
            </View>
          </View>

          <LightBar />
        </View>

        <View
          style={[
            styles.confirmButtonContainer,
            Platform.OS === 'android' && {
              paddingBottom: Math.max(insets.bottom + 80, 110),
              marginBottom: 0,
            },
          ]}
        >
          {!(spectatorMode && isMultiplayer) && renderConfirmButton()}

          {spectatorMode && isMultiplayer && <View style={styles.futureEnhancementSpace} />}
        </View>

        <ReportQuestionModal
          visible={isReportModalVisible}
          question={{
            id: currentQuestion?.id || `question_${Math.random().toString(36).substring(2, 7)}`,
            pack: currentQuestion?.pack || 'Unknown Pack',
            questionText,
            correctAnswer: currentQuestion?.['Correct Answer'] || currentQuestion?.correctAnswer,
          }}
          onClose={() => {
            setIsReportModalVisible(false);
            if (onTimerPause) onTimerPause(false);
            if (onReportModalClose) onReportModalClose();
          }}
        />
      </View>
    );
  }
);

const styles = StyleSheet.create({
  outerContainer: {
    width: Math.min(width * 0.95, 400),
    flex: 1,
    justifyContent: 'space-between',
  },
  container: {
    backgroundColor: 'rgba(18, 8, 46, 0.92)',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: ARCADE.gold,
    marginVertical: Platform.OS === 'android' ? 0 : 3,
    ...Platform.select({
      ios: {
        shadowColor: ARCADE.gold,
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.35,
        shadowRadius: 12,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  contentContainer: {
    flex: 1,
    padding: Platform.OS === 'android' ? 10 : 12,
    justifyContent: 'space-between',
    minHeight: 0,
  },
  lightBar: {
    height: Platform.OS === 'android' ? 11 : 12,
    backgroundColor: ARCADE.bgCard,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.25)',
  },
  light: {
    width: Platform.OS === 'android' ? 5.5 : 6.5,
    height: Platform.OS === 'android' ? 5.5 : 6.5,
    borderRadius: 999,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 4,
    elevation: 2,
  },
  questionContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.45)',
    paddingHorizontal: Platform.OS === 'android' ? 10 : 12,
    overflow: 'hidden',
    marginTop: Platform.OS === 'android' ? 2 : 4,
  },
  questionScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 8,
  },
  questionText: {
    fontWeight: '800',
    color: ARCADE.textPrimary,
    textAlign: 'center',
    ...Platform.select({
      ios: {
        textShadowColor: ARCADE.bgDeep,
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 3,
      },
      android: {
        ...(DEVICE_INFO.androidVariant === 'samsung' && {
          fontWeight: '700',
          letterSpacing: 0.2,
          includeFontPadding: false,
        }),
        ...(DEVICE_INFO.androidVariant === 'pixel' && {
          fontWeight: '700',
          letterSpacing: 0,
          includeFontPadding: false,
        }),
        ...(DEVICE_INFO.androidVariant === 'other' && {
          fontWeight: '750',
          letterSpacing: 0.1,
          includeFontPadding: false,
        }),
      },
    }),
  },
  optionsContainer: {
    justifyContent: Platform.OS === 'android' ? 'flex-start' : 'space-between',
    paddingVertical: 4,
    gap: Platform.OS === 'android' ? 4 : 5,
  },
  optionButton: {
    backgroundColor: ARCADE.bgCard,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.4)',
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: ARCADE.bgDeep,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.35,
        shadowRadius: 4,
        flex: 1,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: Platform.OS === 'android' ? 8 : 10,
    paddingVertical: Platform.OS === 'android' ? 4 : 5,
    height: '100%',
  },
  optionLetterContainer: {
    width: Platform.OS === 'android' ? 23 : 26,
    height: Platform.OS === 'android' ? 23 : 26,
    borderRadius: 9,
    backgroundColor: ARCADE.bgElevated,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Platform.OS === 'android' ? 8 : 10,
  },
  selectedOptionLetterContainer: {
    backgroundColor: ARCADE.bgDeep,
    borderColor: ARCADE.bgDeep,
  },
  optionLetter: {
    fontWeight: '900',
    color: ARCADE.gold,
    textAlign: 'center',
    ...(Platform.OS === 'android' && {
      includeFontPadding: false,
    }),
  },
  selectedOptionLetterText: {
    color: ARCADE.gold,
  },
  optionTextWrapper: {
    flex: 1,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  optionText: {
    color: ARCADE.textPrimary,
    fontWeight: '700',
    ...(Platform.OS === 'android' && {
      includeFontPadding: false,
      textAlignVertical: 'center',
    }),
  },
  touchableContent: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
  },
  selectedOption: {
    backgroundColor: ARCADE.gold,
    borderColor: ARCADE.textPrimary,
  },
  selectedOptionText: {
    color: ARCADE.bgDeep,
    fontWeight: '900',
  },
  disabledButton: {
    opacity: 0.6,
  },
  removedOption: {
    backgroundColor: ARCADE.bgSurface,
    borderColor: 'rgba(196, 181, 253, 0.25)',
    opacity: 0.55,
  },
  removedOptionLetter: {
    backgroundColor: ARCADE.bgDeep,
    borderColor: 'rgba(196, 181, 253, 0.35)',
  },
  removedOptionLetterText: {
    color: ARCADE.textMuted,
  },
  removedOptionTextContainer: {
    flex: 1,
    position: 'relative',
    justifyContent: 'center',
  },
  removedOptionText: {
    color: ARCADE.textMuted,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  strikethrough: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: ARCADE.magenta,
    top: '50%',
    marginTop: -1,
  },
  removedOptionLightBar: {
    height: 2,
    backgroundColor: ARCADE.magenta,
    opacity: 0.45,
  },
  powerUpOverlay: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(18, 8, 46, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    borderRadius: 18,
    paddingHorizontal: 20,
  },
  powerUpCard: {
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: ARCADE.cyan,
    paddingVertical: 18,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  powerUpOverlayIcon: {
    fontSize: 40,
    marginBottom: 8,
  },
  powerUpOverlayText: {
    fontSize: 22,
    fontWeight: '900',
    color: ARCADE.gold,
    textAlign: 'center',
    marginBottom: 4,
  },
  powerUpOverlaySubtext: {
    fontSize: 14,
    color: ARCADE.textMuted,
    fontWeight: '700',
    textAlign: 'center',
  },
  optionLightBar: {
    height: 2.5,
    backgroundColor: ARCADE.cyan,
    opacity: 0.65,
  },
  selectedOptionLightBar: {
    backgroundColor: ARCADE.magenta,
    opacity: 1,
    height: 3.5,
  },
  confirmButtonContainer: {
    paddingHorizontal: 15,
    paddingVertical: Platform.OS === 'android' ? 4 : 8,
    paddingBottom: Platform.OS === 'android' ? 120 : 20,
    backgroundColor: 'transparent',
    alignItems: 'center',
    minHeight: 60,
    position: 'relative',
  },
  confirmButton: {
    backgroundColor: ARCADE.gold,
    paddingVertical: Platform.OS === 'android' ? 5 : 13,
    paddingHorizontal: Platform.OS === 'android' ? 22 : 30,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: ARCADE.textPrimary,
    width: '84%',
    alignItems: 'center',
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: ARCADE.gold,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 10,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  confirmButtonContent: {
    alignItems: 'center',
    width: '100%',
    paddingVertical: 12,
  },
  confirmButtonText: {
    color: ARCADE.bgDeep,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  confirmButtonDisabled: {
    backgroundColor: ARCADE.bgElevated,
    borderColor: 'rgba(196, 181, 253, 0.35)',
    opacity: 0.7,
  },
  confirmButtonTextDisabled: {
    color: ARCADE.textMuted,
  },
  confirmButtonLightBar: {
    height: 3,
    backgroundColor: ARCADE.magenta,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  futureEnhancementSpace: {
    height: Platform.OS === 'android' ? 40 : 50,
    width: '100%',
  },
  pointsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Platform.OS === 'android' ? 6 : 8,
    paddingHorizontal: Platform.OS === 'android' ? 10 : 12,
    borderRadius: 14,
    backgroundColor: ARCADE.bgCard,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 215, 0, 0.55)',
    marginBottom: Platform.OS === 'android' ? 2 : 4,
  },
  scoreSection: {
    flex: 1,
  },
  pointsText: {
    color: ARCADE.textMuted,
    fontWeight: '700',
  },
  pointsValue: {
    color: ARCADE.gold,
    fontWeight: '900',
  },
  activeEffectsContainer: {
    flexDirection: 'row',
    marginTop: 4,
    gap: 6,
  },
  effectIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ARCADE.bgElevated,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: ARCADE.mint,
  },
  effectIcon: {
    marginRight: 3,
  },
  effectText: {
    color: ARCADE.mint,
    fontWeight: '900',
  },
  buttonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconButton: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: ARCADE.bgSurface,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.35)',
  },
  waitingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Platform.OS === 'android' ? 16 : 22,
    gap: 10,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: ARCADE.bgElevated,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.45)',
  },
  statusBadgeText: {
    color: ARCADE.cyan,
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  waitingText: {
    color: ARCADE.gold,
    fontWeight: '900',
    textAlign: 'center',
  },
  sparkleContainer: {
    flexDirection: 'row',
    marginTop: 6,
  },
  sparkle: {
    marginHorizontal: 10,
  },
  spectatorBanner: {
    backgroundColor: ARCADE.bgElevated,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: ARCADE.magenta,
    marginBottom: Platform.OS === 'android' ? 4 : 6,
  },
  spectatorBannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Platform.OS === 'android' ? 6 : 8,
    paddingHorizontal: 12,
  },
  spectatorBannerText: {
    color: ARCADE.textPrimary,
    fontWeight: '800',
    marginLeft: 8,
    textAlign: 'center',
  },
});

QuestionContainer.displayName = 'QuestionContainer';
export default QuestionContainer;
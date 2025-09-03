import React, { memo, useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  StyleSheet, 
  Dimensions, 
  Platform,
  TouchableNativeFeedback,
  PixelRatio
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ReportQuestionModal from '../Context/ReportQuestionModal';

const { width, height } = Dimensions.get('window');

const DEVICE_INFO = (() => {
  const aspectRatio = height / width;
  const pixelRatio = PixelRatio.get();
  const screenScale = PixelRatio.getFontScale();

  const brand = Platform.constants?.Brand?.toLowerCase() || '';
  const manufacturer = Platform.constants?.Manufacturer?.toLowerCase() || '';
  const model = Platform.constants?.Model?.toLowerCase() || '';

  const isSamsung = Platform.OS === 'android' && (
    brand.includes('samsung') || manufacturer.includes('samsung')
  );

  const isGooglePixel = Platform.OS === 'android' && (
    brand.includes('google') || manufacturer.includes('google') || model.includes('pixel')
  );

  const isOtherAndroid = Platform.OS === 'android' && !isSamsung && !isGooglePixel;

  let deviceType = 'phone';
  let androidVariant = 'standard';

  if (Platform.OS === 'ios') {
    if ((width >= 768 && height >= 1024) || aspectRatio < 1.6) {
      deviceType = 'tablet';
    }
  } else {
    if (width >= 600 || aspectRatio < 1.6 || (width >= 540 && pixelRatio <= 2)) {
      deviceType = 'tablet';
    }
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
    isTablet: deviceType === 'tablet'
  };
})();

const getCachedFont = (key, calculationFn) => {
  return calculationFn();
};

const getCachedLayout = (key, calculationFn) => {
  return calculationFn();
};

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

const getScaledSpacing = (baseSpacing) => {
  if (Platform.OS !== 'ios') return baseSpacing;

  let scaled = baseSpacing;

  if (DEVICE_INFO.isTablet) {
    scaled *= 1.3;
  }

  if (DEVICE_INFO.isSamsung) {
    scaled *= 1.05;
  }

  return Math.round(scaled);
};

const getDynamicFontSize = (text, baseSize, container, options = {}) => {
  if (Platform.OS !== 'ios') return getUniversalFont(baseSize);

  if (!text || !container.width) return getScaledFont(baseSize);

  const {
    maxLines = 3,
    padding = 20,
    minSize = 12,
    maxSize = null
  } = options;

  const textLength = text.length;
  const availableWidth = container.width - padding;
  const availableHeight = container.height - padding;

  const avgCharWidth = getScaledFont(baseSize) * 0.5;
  const estimatedWidth = textLength * avgCharWidth;
  const estimatedLines = Math.ceil(estimatedWidth / availableWidth);

  let scaleFactor = 1;

  if (textLength > 200) scaleFactor = 0.75;
  else if (textLength > 150) scaleFactor = 0.8;
  else if (textLength > 100) scaleFactor = 0.85;
  else if (textLength > 60) scaleFactor = 0.9;
  else if (textLength > 30) scaleFactor = 0.95;

  if (estimatedLines > maxLines) {
    scaleFactor *= Math.max(0.7, maxLines / estimatedLines);
  }

  const lineHeight = getScaledFont(baseSize) * 1.4;
  const requiredHeight = estimatedLines * lineHeight;
  if (requiredHeight > availableHeight) {
    scaleFactor *= Math.max(0.7, availableHeight / requiredHeight);
  }

  const finalSize = getScaledFont(baseSize * scaleFactor);
  const boundedSize = Math.max(
    Math.min(finalSize, maxSize || getScaledFont(baseSize * 1.2)),
    minSize
  );

  return boundedSize;
};

const getScaledFont = (baseSize, options = {}) => {
  if (Platform.OS !== 'ios') return getUniversalFont(baseSize, options);

  const {
    maxScale = 1.4,
    minScale = 0.8,
    respectAccessibility = true,
    forceSize = false
  } = options;

  let scaledSize = baseSize;

  if (DEVICE_INFO.isTablet) {
    scaledSize = baseSize * 1.25;
  }

  const densityScale = {
    'mdpi': 0.9,
    'hdpi': 0.95,
    'xhdpi': 1.0,
    'xxhdpi': 1.05,
    'xxxhdpi': 1.1
  }[DEVICE_INFO.densityCategory] || 1.0;

  scaledSize *= densityScale;

  if (DEVICE_INFO.isSamsung) {
    scaledSize *= 0.95;
  }

  if (respectAccessibility && !forceSize) {
    scaledSize *= Math.min(DEVICE_INFO.screenScale, maxScale);
  }

  const finalSize = Math.max(
    Math.min(scaledSize, baseSize * maxScale),
    baseSize * minScale
  );

  return Math.round(finalSize);
};

const getSmartFontSize = (text, baseSize, containerWidth, containerHeight, options = {}) => {
  if (!text || !containerWidth || !containerHeight) return getUniversalFont(baseSize);

  const {
    maxLines = 6,
    padding = 20,
    minSize = 10,
    lineHeightMultiplier = 1.3
  } = options;

  const textLength = text.length;
  const availableWidth = containerWidth - padding;
  const availableHeight = containerHeight - padding;

  let fontSize = getUniversalFont(baseSize);
  let attempts = 0;
  const maxAttempts = 20;

  let charWidthMultiplier = 0.5;
  if (Platform.OS === 'android') {
    switch (DEVICE_INFO.androidVariant) {
      case 'samsung':
        charWidthMultiplier = 0.52;
        break;
      case 'pixel':
        charWidthMultiplier = 0.48;
        break;
      case 'other':
        charWidthMultiplier = 0.50;
        break;
    }
  }

  while (attempts < maxAttempts) {
    const lineHeight = fontSize * lineHeightMultiplier;
    const avgCharWidth = fontSize * charWidthMultiplier;
    const charsPerLine = Math.floor(availableWidth / avgCharWidth);
    const estimatedLines = Math.ceil(textLength / charsPerLine);
    const requiredHeight = estimatedLines * lineHeight;

    if (estimatedLines <= maxLines && requiredHeight <= availableHeight) {
      break;
    }

    let reductionRate = 0.9;
    if (Platform.OS === 'android') {
      switch (DEVICE_INFO.androidVariant) {
        case 'samsung':
          reductionRate = 0.88;
          break;
        case 'pixel':
          reductionRate = 0.90;
          break;
        case 'other':
          reductionRate = 0.89;
          break;
      }
    }

    fontSize = Math.max(fontSize * reductionRate, minSize);

    if (fontSize <= minSize) {
      break;
    }

    attempts++;
  }

  return Math.max(fontSize, minSize);
};

const getUniversalLayout = () => {
  if (Platform.OS === 'ios') {
    const statusBarHeight = 50;
    const scoreBannerHeight = 80;
    const playerNameHeight = 60;
    const confirmButtonHeight = 95;
    const lightBarsHeight = 20;
    const safeMargin = 20;

    const totalReservedHeight = statusBarHeight + scoreBannerHeight + playerNameHeight +
                               confirmButtonHeight + lightBarsHeight + safeMargin;

    const availableHeight = Math.max(height - totalReservedHeight, 250);
    const availableWidth = DEVICE_INFO.isTablet ?
      Math.min(width * 0.9, 800) :
      width * 0.95;

    const pointsSectionHeight = 60;
    const lightBarsHeight2 = 20;
    const marginSpacing = 30;

    const contentHeight = availableHeight - pointsSectionHeight - lightBarsHeight2 - marginSpacing;
    const questionHeightRatio = 0.35;
    const questionHeight = Math.max(contentHeight * questionHeightRatio, 120);
    const optionsAreaHeight = contentHeight - questionHeight;
    const optionHeight = Math.max((optionsAreaHeight - 8) / 4, 45);

    return {
      width: availableWidth,
      height: availableHeight,
      questionHeight,
      optionHeight,
      contentHeight,
      optionsAreaHeight,
      containerToButtonGap: 4
    };
  }

  const statusBarHeight = 25;

  let navigationBarHeight = 48;

  if (height > 800) {
    navigationBarHeight = 24;
  }

  const scoreBannerHeight = 50;
  const playerNameHeight = 35;
  const confirmButtonHeight = 65;
  const lightBarsHeight = 16;

  const systemUIMargin = 35;
  const containerToButtonGap = 6;
  const buttonContainerPadding = 15;

  const totalReservedHeight = statusBarHeight + scoreBannerHeight + playerNameHeight +
                             confirmButtonHeight + buttonContainerPadding +
                             containerToButtonGap + systemUIMargin + navigationBarHeight;

  const availableHeight = Math.max(height - totalReservedHeight, 280);
  const availableWidth = Math.min(width * 0.95, 400);

  const pointsSectionHeight = 45;
  const contentPadding = 15;
  const optionSpacing = 3;

  const contentHeight = availableHeight - pointsSectionHeight - contentPadding;
  
  const questionHeight = Math.max(contentHeight * 0.20, 70);
  const optionsAreaHeight = contentHeight - questionHeight;
  const availableOptionHeight = optionsAreaHeight - 6;
  
  const optionHeight = Math.max((availableOptionHeight - (optionSpacing * 3)) / 4, 30);

  return {
    width: availableWidth,
    height: availableHeight,
    questionHeight,
    optionHeight,
    contentHeight,
    optionsAreaHeight,
    containerToButtonGap
  };
};

const Light = memo(() => {
  return (
    <View style={styles.light} />
  );
});

const LightBar = memo(() => {
  const lightsCount = Platform.OS === 'android' ? 12 : 20;

  return (
    <View style={styles.lightBar}>
      {[...Array(lightsCount)].map((_, i) => (
        <Light key={i} />
      ))}
    </View>
  );
});

const PowerUpEffectOverlay = memo(({ effect, visible }) => {
  if (!visible || !effect) return null;

  return (
    <View
      style={styles.powerUpOverlay}
      pointerEvents="none"
    >
      <Text style={styles.powerUpOverlayIcon}>⚡</Text>
      <Text style={styles.powerUpOverlayText}>50/50 Active!</Text>
      <Text style={styles.powerUpOverlaySubtext}>"Two wrong answers removed</Text>
    </View>
  );
});

const QuestionContainer = memo(({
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
    timerConfig
  }) => {
    const [isReportModalVisible, setIsReportModalVisible] = useState(false);
    const [layout, setLayout] = useState(getUniversalLayout());
    const [showPowerUpEffect, setShowPowerUpEffect] = useState(false);

    const [localSelectedOption, setLocalSelectedOption] = useState(selectedOption);

    const isFiftyFiftyActive = removedAnswerIndices.length > 0;

    useEffect(() => {
      const updateLayout = () => {
        setLayout(getUniversalLayout());
      };

      const subscription = Dimensions.addEventListener('change', updateLayout);
      return () => subscription?.remove();
    }, []);

    useEffect(() => {
      if (isFiftyFiftyActive) {
        setShowPowerUpEffect(true);
        const timer = setTimeout(() => {
          setShowPowerUpEffect(false);
        }, 1500);
        return () => clearTimeout(timer);
      }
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

    const handleOptionPress = (option) => {
      if (disabled || spectatorMode) return;

      setLocalSelectedOption(option);

      if (Platform.OS === 'android') {
        try {
          const Vibration = require('react-native').Vibration;
          Vibration.vibrate(30);
        } catch (e) {
        }
      }

      onSelectOption(option);
    };

    const calculateOptimalFontSizes = () => {
      if (Platform.OS === 'ios') {
        const baseQuestionSize = 22;
        const questionFontSize = getDynamicFontSize(
          questionText,
          baseQuestionSize,
          {
            width: layout.width,
            height: layout.questionHeight
          },
          {
            maxLines: 8,
            padding: getScaledSpacing(20),
            minSize: 16,
            maxSize: 32
          }
        );

        const baseOptionSize = 16;
        const optionFontSize = getScaledFont(baseOptionSize, {
          maxScale: 1.2,
          minScale: 0.85
        });

        return {
          questionFontSize,
          optionFontSize,
          letterFontSize: Math.max(optionFontSize * 0.9, 14),
          pointsFontSize: getScaledFont(14),
          confirmFontSize: getScaledFont(18)
        };
      } else {
        let questionFontSize = 22;
        
        if (questionText) {
          const textLength = questionText.length;
          if (textLength > 200) questionFontSize = 18;
          else if (textLength > 150) questionFontSize = 19;
          else if (textLength > 100) questionFontSize = 20;
          else if (textLength > 80) questionFontSize = 21;
          
          const availableLines = Math.floor(layout.questionHeight / (questionFontSize * 1.2));
          const estimatedLines = Math.ceil(textLength / 50);
          
          if (estimatedLines > availableLines) {
            questionFontSize = Math.max(questionFontSize * 0.9, 16);
          }
        }
        
        const optionFontSize = 14;
        const letterFontSize = 10;

        return {
          questionFontSize,
          optionFontSize,
          letterFontSize,
          pointsFontSize: 14,
          confirmFontSize: 16
        };
      }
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

    useEffect(() => {
      return () => {
        if (isReportModalVisible && onTimerPause) {
          onTimerPause(false);
        }
      };
    }, [isReportModalVisible, onTimerPause]);

    const isOptionRemoved = (index) => {
      return removedAnswerIndices.includes(index);
    };

    const renderPointsSection = () => {
      if (spectatorMode && isMultiplayer) {
        return (
          <View style={styles.spectatorBanner}>
            <View style={styles.spectatorBannerContent}>
              <Ionicons name="eye" size={18} color="#FFFFFF" />
              <Text style={[styles.spectatorBannerText, { fontSize: fontSizes.pointsFontSize }]}>
                Watching {activePlayerName}'s Turn
              </Text>
            </View>
          </View>
        );
      }

      const hasActiveEffects = Object.keys(powerUpEffects).length > 0;

      return (
        <View style={styles.pointsContainer}>
          <View style={styles.scoreSection}>
            <Text style={[
              styles.pointsText,
              { fontSize: fontSizes.pointsFontSize }
            ]}>
              Points: <Text style={[
                styles.pointsValue,
                { fontSize: fontSizes.pointsFontSize }
              ]}>{currentScore}</Text>
            </Text>

            {hasActiveEffects && (
              <View style={styles.activeEffectsContainer}>
                {powerUpEffects.point_booster && (
                  <View style={styles.effectIndicator}>
                    <Text style={[styles.effectIcon, { fontSize: fontSizes.pointsFontSize * 0.8 }]}>💎</Text>
                    <Text style={[styles.effectText, { fontSize: fontSizes.pointsFontSize * 0.7 }]}>2x</Text>
                  </View>
                )}
                {isFiftyFiftyActive && (
                  <View style={styles.effectIndicator}>
                    <Text style={[styles.effectIcon, { fontSize: fontSizes.pointsFontSize * 0.8 }]}>⚡</Text>
                    <Text style={[styles.effectText, { fontSize: fontSizes.pointsFontSize * 0.7 }]}>50/50</Text>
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
              <Ionicons name="flag-outline" size={16} color="#FFD700" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconButton}
              onPress={handleInfoPress}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              disabled={disabled}
            >
              <Ionicons name="information-circle" size={18} color="#FFD700" />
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
            <Text style={[
              styles.waitingText,
              { fontSize: getUniversalFont(20) }
            ]}>Let's Check To See If You're Correct!</Text>
            <View style={styles.sparkleContainer}>
              {[...Array(3)].map((_, i) => (
                <Text key={i} style={[styles.sparkle, { fontSize: getUniversalFont(20) }]}>✨</Text>
              ))}
            </View>
          </View>
          <LightBar />

          <ReportQuestionModal
            visible={isReportModalVisible}
            question={{
              id: currentQuestion?.id || `question_${Math.random().toString(36).substring(2, 7)}`,
              pack: currentQuestion?.pack || "Unknown Pack",
              questionText: questionText,
              correctAnswer: currentQuestion?.['Correct Answer'] || currentQuestion?.correctAnswer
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
            style={[
              styles.optionButton,
              styles.removedOption,
              { height: layout.optionHeight }
            ]}
          >
            <View style={styles.optionContent}>
              <View style={[styles.optionLetterContainer, styles.removedOptionLetter]}>
                <Text style={[
                  styles.optionLetter,
                  styles.removedOptionLetterText,
                  { fontSize: fontSizes.letterFontSize }
                ]}>
                  {String.fromCharCode(65 + index)}
                </Text>
              </View>
              <View style={styles.removedOptionTextContainer}>
                <Text style={[
                  styles.removedOptionText,
                  { fontSize: fontSizes.optionFontSize * 0.8 }
                ]}>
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
        <View style={[styles.optionContent, { height: layout.optionHeight - 4 }]}>
          <View style={styles.optionLetterContainer}>
            <Text style={[
              styles.optionLetter,
              { fontSize: fontSizes.letterFontSize }
            ]}>
              {String.fromCharCode(65 + index)}
            </Text>
          </View>
          <View style={styles.optionTextWrapper}>
            <Text
              style={[
                styles.optionText,
                {
                  fontSize: fontSizes.optionFontSize,
                  lineHeight: fontSizes.optionFontSize * 1.2,
                  ...(Platform.OS === 'android' && {
                    includeFontPadding: false,
                    textAlignVertical: 'center',
                  })
                },
                isSelected && styles.selectedOptionText
              ]}
              numberOfLines={2}
              ellipsizeMode="tail"
              adjustsFontSizeToFit={Platform.OS === 'ios'}
              minimumFontScale={0.8}
            >
              {optionText}
            </Text>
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
              background={TouchableNativeFeedback.Ripple(isSelected ? '#212121' : '#FFD700', false)}
              useForeground={true}
              disabled={disabled || spectatorMode}
            >
              <View style={styles.touchableContent}>
                {optionContent}
                <View style={[
                  styles.optionLightBar,
                  isSelected && styles.selectedOptionLightBar
                ]} />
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
            (disabled || spectatorMode) && styles.disabledButton
          ]}
          onPress={() => currentQuestion && handleOptionPress(currentQuestion[optionKey])}
          activeOpacity={0.8}
          disabled={disabled || spectatorMode}
        >
          {optionContent}
          <View style={[
            styles.optionLightBar,
            isSelected && styles.selectedOptionLightBar
          ]} />
        </TouchableOpacity>
      );
    };

    const renderConfirmButton = () => {
      const isDisabled = !selectedOption || disabled || spectatorMode;

      if (Platform.OS === 'android') {
        return (
          <View
            style={[
              styles.confirmButton,
              isDisabled && styles.confirmButtonDisabled
            ]}
          >
            <TouchableNativeFeedback
              onPress={onConfirm}
              disabled={isDisabled}
              background={TouchableNativeFeedback.Ripple('#212121', false)}
              useForeground={true}
            >
              <View style={styles.confirmButtonContent}>
                <Text style={[styles.confirmButtonText, { fontSize: fontSizes.confirmFontSize }]}>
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
          style={[
            styles.confirmButton,
            isDisabled && styles.confirmButtonDisabled
          ]}
          onPress={onConfirm}
          disabled={isDisabled}
          activeOpacity={0.8}
        >
          <Text style={[styles.confirmButtonText, { fontSize: fontSizes.confirmFontSize }]}>
            FINAL ANSWER
          </Text>
          <View style={styles.confirmButtonLightBar} />
        </TouchableOpacity>
      );
    };

    return (
      <View style={styles.outerContainer}>
        <View style={[
          styles.container,
          {
            height: layout.height,
            ...(Platform.OS === 'android' && {
              marginBottom: layout.containerToButtonGap
            })
          }
        ]}>
          <LightBar />

          <PowerUpEffectOverlay
            effect="fifty_fifty"
            visible={showPowerUpEffect && isFiftyFiftyActive}
          />

          <View style={styles.contentContainer}>
            {renderPointsSection()}

            <View style={[styles.questionContainer, { height: layout.questionHeight }]}>
              <Text style={[
                styles.questionText,
                {
                  fontSize: fontSizes.questionFontSize,
                  lineHeight: fontSizes.questionFontSize * 1.2,
                  ...(Platform.OS === 'android' && {
                    includeFontPadding: false,
                    textAlignVertical: 'center',
                  })
                }
              ]}
              numberOfLines={Platform.OS === 'android' ? 8 : 8}
              ellipsizeMode="tail"
              adjustsFontSizeToFit={Platform.OS === 'ios'}
              minimumFontScale={0.6}
              >
                {questionText}
              </Text>
            </View>

            <View style={[styles.optionsContainer, { height: layout.optionsAreaHeight }]}>
              {['Option A', 'Option B', 'Option C', 'Option D'].map((optionKey, index) =>
                renderOptionButton(optionKey, index)
              )}
            </View>
          </View>

          <LightBar />
        </View>

        <View style={[
          styles.confirmButtonContainer,
          Platform.OS === 'android' && {
            paddingBottom: 85,
            marginBottom: 15
          }
        ]}>
          {!(spectatorMode && isMultiplayer) && renderConfirmButton()}

          {(spectatorMode && isMultiplayer) && (
            <View style={styles.futureEnhancementSpace} />
          )}
        </View>

        <ReportQuestionModal
          visible={isReportModalVisible}
          question={{
            id: currentQuestion?.id || `question_${Math.random().toString(36).substring(2, 7)}`,
            pack: currentQuestion?.pack || "Unknown Pack",
            questionText: questionText,
            correctAnswer: currentQuestion?.['Correct Answer'] || currentQuestion?.correctAnswer
          }}
          onClose={() => {
            setIsReportModalVisible(false);
            if (onTimerPause) onTimerPause(false);
            if (onReportModalClose) onReportModalClose();
          }}
        />
      </View>
    );
  });

const styles = StyleSheet.create({
  outerContainer: {
    width: Math.min(width * 0.95, 400),
    flex: 1,
    justifyContent: 'space-between',
  },

  container: {
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    borderRadius: 15,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#FFD700',
    marginVertical: Platform.OS === 'android' ? 0 : 3,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
      },
      android: {
        elevation: 8,
      }
    }),
  },

  contentContainer: {
    flex: 1,
    padding: Platform.OS === 'android' ? 10 : 12,
    justifyContent: 'space-between',
    minHeight: 0,
  },

  lightBar: {
    height: Platform.OS === 'android' ? 6 : 8,
    backgroundColor: '#FFD700',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 5,
  },

  light: {
    width: Platform.OS === 'android' ? 5 : 6,
    height: Platform.OS === 'android' ? 5 : 6,
    borderRadius: Platform.OS === 'android' ? 2.5 : 3,
    backgroundColor: '#FFFFFF',
    marginVertical: 1,
  },

  questionContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Platform.OS === 'android' ? 8 : 10,
    paddingVertical: Platform.OS === 'android' ? 4 : 5,
  },

  questionText: {
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    ...Platform.select({
      ios: {
        textShadowColor: '#000',
        textShadowOffset: { width: 1, height: 1 },
        textShadowRadius: 2,
      },
      android: {
        ...(DEVICE_INFO.androidVariant === 'samsung' && {
          fontWeight: '700',
          letterSpacing: 0.2,
          includeFontPadding: false,
        }),
        ...(DEVICE_INFO.androidVariant === 'pixel' && {
          fontWeight: 'bold',
          letterSpacing: 0,
          includeFontPadding: false,
        }),
        ...(DEVICE_INFO.androidVariant === 'other' && {
          fontWeight: '750',
          letterSpacing: 0.1,
          includeFontPadding: false,
        })
      }
    }),
  },

  optionsContainer: {
    justifyContent: Platform.OS === 'android' ? 'flex-start' : 'space-between',
    paddingVertical: 2,
    paddingBottom: Platform.OS === 'android' ? 1 : 4,
    gap: Platform.OS === 'android' ? 1 : 0,
  },

  optionButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 8,
    overflow: 'hidden',
    marginVertical: Platform.OS === 'android' ? 0 : 1,
    height: Platform.OS === 'android' ? 22 : 40,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        flex: 1,
      },
      android: {
        elevation: 3,
      }
    }),
  },

  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Platform.OS === 'android' ? 0.5 : 3,
    paddingHorizontal: Platform.OS === 'android' ? 4 : 5,
    height: Platform.OS === 'android' ? 20 : 35,
  },

  optionLetterContainer: {
    width: Platform.OS === 'android' ? 25: 24,
    height: Platform.OS === 'android' ? 25 : 24,
    borderRadius: Platform.OS === 'android' ? 8 : 12,
    backgroundColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Platform.OS === 'android' ? 5 : 12,
  },

  optionLetter: {
    fontWeight: 'bold',
    color: '#000',
    textAlign: 'center',
    ...(Platform.OS === 'android' && {
      includeFontPadding: false,
    }),
  },

  optionTextWrapper: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 2,
    overflow: 'hidden',
  },

  optionText: {
    color: '#000',
    flexWrap: 'wrap',
    ...(Platform.OS === 'android' && {
      includeFontPadding: false,
      textAlignVertical: 'center',
      ...(DEVICE_INFO.androidVariant === 'samsung' && {
        fontWeight: '600',
        letterSpacing: 0.1,
      }),
      ...(DEVICE_INFO.androidVariant === 'pixel' && {
        fontWeight: '600',
        letterSpacing: 0,
      }),
      ...(DEVICE_INFO.androidVariant === 'other' && {
        fontWeight: '650',
        letterSpacing: 0.05,
      })
    }),
  },

  touchableContent: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
  },

  selectedOption: {
    backgroundColor: '#FFD700',
  },

  selectedOptionText: {
    color: '#000',
    fontWeight: 'bold',
  },

  disabledButton: {
    opacity: 0.7,
    backgroundColor: 'rgba(200, 200, 200, 0.9)',
  },

  removedOption: {
    backgroundColor: 'rgba(100, 100, 100, 0.6)',
    opacity: 0.5,
  },
  removedOptionLetter: {
    backgroundColor: '#666',
  },
  removedOptionLetterText: {
    color: '#999',
  },
  removedOptionTextContainer: {
    flex: 1,
    position: 'relative',
    justifyContent: 'center',
  },
  removedOptionText: {
    color: '#999',
    fontStyle: 'italic',
    textAlign: 'center',
  },
  strikethrough: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: '#FF0000',
    top: '50%',
    marginTop: -1,
  },
  removedOptionLightBar: {
    height: 2,
    backgroundColor: '#666',
    opacity: 0.5,
  },

  powerUpOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    borderRadius: 15,
  },
  powerUpOverlayIcon: {
    fontSize: 48,
    marginBottom: 10,
  },
  powerUpOverlayText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFD700',
    textAlign: 'center',
    marginBottom: 5,
    ...Platform.select({
      ios: {
        textShadowColor: '#000',
        textShadowOffset: { width: 2, height: 2 },
        textShadowRadius: 4,
      }
    }),
  },
  powerUpOverlaySubtext: {
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
    ...Platform.select({
      ios: {
        textShadowColor: '#000',
        textShadowOffset: { width: 1, height: 1 },
        textShadowRadius: 2,
      }
    }),
  },

  optionLightBar: {
    height: 2,
    backgroundColor: '#FFD700',
    opacity: 0.7,
  },
  selectedOptionLightBar: {
    opacity: 1,
    height: 3,
  },

  confirmButtonContainer: {
    paddingHorizontal: 15,
    paddingVertical: Platform.OS === 'android' ? 1 : 8,
    paddingBottom: Platform.OS === 'android' ? 120 : 20,
    backgroundColor: 'transparent',
    alignItems: 'center',
    minHeight: Platform.OS === 'android' ? 60 : 60,
    position: 'relative',
  },

  confirmButton: {
    backgroundColor: '#FFD700',
    paddingVertical: Platform.OS === 'android' ? 5 : 12,
    paddingHorizontal: Platform.OS === 'android' ? 22 : 30,
    borderRadius: 25,
    width: '80%',
    alignItems: 'center',
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
      },
      android: {
        elevation: 5,
      }
    }),
  },

  confirmButtonContent: {
    alignItems: 'center',
    width: '100%',
    paddingVertical: Platform.OS === 'android' ? 12 : 12,
  },

  confirmButtonText: {
    color: '#000',
    fontWeight: 'bold',
  },

  confirmButtonDisabled: {
    backgroundColor: '#555',
    opacity: 0.5,
  },

  confirmButtonLightBar: {
    height: 2,
    backgroundColor: '#000',
    opacity: 0.2,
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
    borderRadius: 15,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderWidth: 1,
    borderColor: '#FFD700',
    marginBottom: Platform.OS === 'android' ? 6 : 8,
  },

  scoreSection: {
    flex: 1,
  },

  pointsText: {
    color: '#FFFFFF',
    ...Platform.select({
      ios: {
        textShadowColor: '#000',
        textShadowOffset: { width: 1, height: 1 },
        textShadowRadius: 2,
      }
    }),
  },

  pointsValue: {
    color: '#FFD700',
    fontWeight: 'bold',
    ...Platform.select({
      ios: {
        textShadowColor: '#000',
        textShadowOffset: { width: 1, height: 1 },
        textShadowRadius: 2,
      }
    }),
  },

  activeEffectsContainer: {
    flexDirection: 'row',
    marginTop: 4,
  },

  effectIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginRight: 4,
    borderWidth: 1,
    borderColor: '#FFD700',
  },

  effectIcon: {
    marginRight: 2,
  },

  effectText: {
    color: '#FFD700',
    fontWeight: 'bold',
  },

  buttonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  iconButton: {
    padding: 5,
    marginHorizontal: 5,
  },

  waitingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Platform.OS === 'android' ? 15 : 20,
  },

  waitingText: {
    color: '#FFD700',
    fontWeight: 'bold',
    textAlign: 'center',
    ...Platform.select({
      ios: {
        textShadowColor: '#000',
        textShadowOffset: { width: 1, height: 1 },
        textShadowRadius: 2,
      }
    }),
  },

  sparkleContainer: {
    flexDirection: 'row',
    marginTop: 15,
  },

  sparkle: {
    marginHorizontal: 10,
  },

  spectatorBanner: {
    backgroundColor: 'rgba(255, 107, 107, 0.9)',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#FF6B6B',
    marginBottom: Platform.OS === 'android' ? 6 : 8,
    ...Platform.select({
      ios: {
        shadowColor: '#FF6B6B',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      }
    }),
  },

  spectatorBannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Platform.OS === 'android' ? 6 : 8,
    paddingHorizontal: Platform.OS === 'android' ? 10 : 12,
  },

  spectatorBannerText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    marginLeft: 8,
    textAlign: 'center',
    ...Platform.select({
      ios: {
        textShadowColor: '#000',
        textShadowOffset: { width: 1, height: 1 },
        textShadowRadius: 2,
      }
    }),
  }
});

QuestionContainer.displayName = 'QuestionContainer';
export default QuestionContainer;
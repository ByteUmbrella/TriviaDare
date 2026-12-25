import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ImageBackground,
  SafeAreaView,
  Platform,
  Animated,
  Alert,
  BackHandler,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import * as Animatable from 'react-native-animatable';
import { useFocusEffect } from '@react-navigation/native';
import { Audio } from '../config/AudioPlayer';
import { useSettings } from '../Context/Settings';

const ARCADE = {
  bgDeep: '#0F0626',
  bgSurface: '#1A0B3B',
  bgCard: '#241152',
  bgElevated: '#2E1766',
  gold: '#FFD700',
  cyan: '#00E5FF',
  magenta: '#FF2E93',
  mint: '#00F5A0',
  amber: '#FF9E00',
  textPrimary: '#FFFFFF',
  textMuted: '#D6CCFF',
};

const MARQUEE_COLORS = [ARCADE.gold, ARCADE.cyan, ARCADE.magenta, ARCADE.mint];
const MARQUEE_BULB_COUNT = 16;

const PACK_DESCRIPTIONS = {
  Entertainment: 'Movies, TV shows, celebrities, and pop culture',
  Science: 'Biology, chemistry, physics, and discoveries',
  History: 'World events, civilizations, and historical figures',
  Sports: 'Athletes, teams, records, and sporting events',
  'Art & Literature': 'Books, paintings, artists, and literary works',
  Geography: 'Countries, capitals, landmarks, and world facts',
  Music: 'Artists, songs, albums, and musical history',
  Technology: 'Innovation, gadgets, computing, and digital world',
  'Harry Potter Movies': 'The magical world of Harry Potter films',
  'Marvel Cinematic Universe': 'Superheroes, villains, and MCU adventures',
  'Star Wars': 'A galaxy far, far away...',
  'Disney Animated Movies': 'Classic and modern Disney animation',
  'The Lord of the Rings': 'Middle-earth adventures and lore',
  'Pixar Movies': 'Animated storytelling at its finest',
  'Friends Sitcom': 'Could this BE any more fun?',
  'Video Games': 'Gaming culture, characters, and adventures',
  'How I Met Your Mother': 'Legendary sitcom moments',
  'The Office': "That's what she said! Office humor",
  'Theme Parks': 'Rides, attractions, and magical experiences',
};

const TIMER_OPTIONS = [
  {
    name: 'Lightning',
    time: '15s',
    tag: 'HIGH PACE',
    value: 'Quick',
    seconds: 15,
    icon: 'flash',
    accent: ARCADE.magenta,
    gradient: ['#FF2E93', '#C81D77'],
  },
  {
    name: 'Standard',
    time: '30s',
    tag: 'CLASSIC',
    value: 'Standard',
    seconds: 30,
    icon: 'time',
    accent: ARCADE.cyan,
    gradient: ['#00B4D8', '#0077B6'],
  },
  {
    name: 'Chill',
    time: '45s',
    tag: 'NO RUSH',
    value: 'Relaxed',
    seconds: 45,
    icon: 'leaf',
    accent: ARCADE.mint,
    gradient: ['#00C896', '#008F6B'],
  },
];

const PLAYER_ACCENTS = [
  { border: ARCADE.gold, badgeBg: ARCADE.gold, badgeText: ARCADE.bgDeep },
  { border: ARCADE.cyan, badgeBg: ARCADE.cyan, badgeText: ARCADE.bgDeep },
  { border: ARCADE.magenta, badgeBg: ARCADE.magenta, badgeText: ARCADE.textPrimary },
  { border: ARCADE.mint, badgeBg: ARCADE.mint, badgeText: ARCADE.bgDeep },
  { border: ARCADE.amber, badgeBg: ARCADE.amber, badgeText: ARCADE.bgDeep },
  { border: '#A78BFA', badgeBg: '#A78BFA', badgeText: ARCADE.bgDeep },
];

const getTimerSeconds = (timerSetting) => {
  const match = TIMER_OPTIONS.find((opt) => opt.value === timerSetting);
  return match ? match.seconds : 30;
};

const MarqueeStrip = () => (
  <View style={styles.marqueeStrip}>
    {Array.from({ length: MARQUEE_BULB_COUNT }).map((_, index) => {
      const color = MARQUEE_COLORS[index % MARQUEE_COLORS.length];
      return (
        <View
          key={`bulb-${index}`}
          style={[
            styles.marqueeBulb,
            {
              backgroundColor: color,
              shadowColor: color,
            },
          ]}
        />
      );
    })}
  </View>
);

const GameConfirmationScreen = ({ navigation, route }) => {
  const {
    selectedPack = 'Trivia Pack',
    players = [],
    gameMode = 'TriviaDare',
    backgroundMusic = null,
  } = route.params || {};

  const { getEffectiveVolume, isAudioEnabled, audioVolume, isGloballyMuted } = useSettings();
  const screenId = 'gameConfirmation';

  const initialPlayers = useMemo(
    () => (Array.isArray(players) ? players.filter((p) => p && p.trim() !== '') : []),
    [players]
  );

  const [orderedPlayers, setOrderedPlayers] = useState(initialPlayers);
  const [questionsPerPlayer, setQuestionsPerPlayer] = useState(3);
  const [timerSetting, setTimerSetting] = useState('Standard');
  const [selectedPlayerIndex, setSelectedPlayerIndex] = useState(null);

  useEffect(() => {
    setOrderedPlayers(initialPlayers);
  }, [initialPlayers]);

  const backgroundMusicRef = useRef(null);
  const selectTimerRef = useRef(null);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(28)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const stopConfirmationMusic = useCallback(async () => {
    const currentSound = backgroundMusicRef.current;
    backgroundMusicRef.current = null;
    if (!currentSound) return;

    try {
      const status = await currentSound.getStatusAsync().catch(() => ({ isLoaded: false }));
      if (status?.isLoaded) {
        await currentSound.stopAsync();
      }
      await currentSound.unloadAsync();
    } catch (error) {
      if (__DEV__) {
        console.warn('Error stopping confirmation music:', error);
      }
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const handleBackgroundMusic = async () => {
      try {
        if (backgroundMusic) {
          try {
            await backgroundMusic.stopAsync();
            await backgroundMusic.unloadAsync();
          } catch {
            // Inherited sound may already be stopped/unloaded
          }
        }

        if (!Audio?.Sound) {
          return;
        }

        if (!isAudioEnabled || !isAudioEnabled(screenId)) {
          return;
        }

        const effectiveVolume = getEffectiveVolume ? getEffectiveVolume(screenId) : 0.6;
        if (effectiveVolume === 0) {
          return;
        }

        const sound = new Audio.Sound();
        await sound.loadAsync(require('../assets/Sounds/TriviaPackSelectionScreenBackground.mp3'));
        await sound.setVolumeAsync(effectiveVolume);
        await sound.setIsLoopingAsync(true);

        if (isMounted) {
          backgroundMusicRef.current = sound;
          await sound.playAsync();
        } else {
          await sound.unloadAsync();
        }
      } catch (error) {
        if (__DEV__) {
          console.warn('Error handling background music:', error);
        }
      }
    };

    handleBackgroundMusic();

    return () => {
      isMounted = false;
      stopConfirmationMusic();
    };
  }, [backgroundMusic, getEffectiveVolume, isAudioEnabled, screenId, stopConfirmationMusic]);

  useEffect(() => {
    const handleAudioChange = async () => {
      const sound = backgroundMusicRef.current;
      if (!sound || !getEffectiveVolume) return;

      try {
        const volume = getEffectiveVolume(screenId);
        if (volume === 0) {
          await sound.pauseAsync();
        } else {
          await sound.setVolumeAsync(volume);
          const status = await sound.getStatusAsync();
          if (status?.isLoaded && !status.isPlaying) {
            await sound.playAsync();
          }
        }
      } catch (error) {
        if (__DEV__) {
          console.warn('Error handling confirmation music volume change:', error);
        }
      }
    };

    handleAudioChange();
  }, [isGloballyMuted, audioVolume, getEffectiveVolume, screenId]);

  useEffect(() => {
    const entrance = Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 450,
        useNativeDriver: true,
      }),
    ]);

    const buttonPulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.025,
          duration: 1600,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1600,
          useNativeDriver: true,
        }),
      ])
    );

    entrance.start();
    buttonPulse.start();

    return () => {
      buttonPulse.stop();
      if (selectTimerRef.current) {
        clearTimeout(selectTimerRef.current);
      }
    };
  }, [fadeAnim, pulseAnim, slideAnim]);

  const handleBackPress = useCallback(async () => {
    await stopConfirmationMusic();
    navigation.reset({
      index: 0,
      routes: [
        {
          name: 'TriviaPackSelection',
          params: { restartMusic: true },
        },
      ],
    });
  }, [navigation, stopConfirmationMusic]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;

      const onBackPress = () => {
        handleBackPress();
        return true;
      };

      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => subscription.remove();
    }, [handleBackPress])
  );

  const isTriviaOnly =
    gameMode === 'TriviaONLY' || gameMode === 'triviaOnly' || gameMode === 'trivia';

  const totalRounds = orderedPlayers.length * questionsPerPlayer;
  const activeTimeLimit = getTimerSeconds(timerSetting);

  const handleShufflePlayers = () => {
    if (orderedPlayers.length < 2) return;
    const shuffled = [...orderedPlayers];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    setOrderedPlayers(shuffled);
    setSelectedPlayerIndex(0);
    if (selectTimerRef.current) {
      clearTimeout(selectTimerRef.current);
    }
    selectTimerRef.current = setTimeout(() => setSelectedPlayerIndex(null), 500);
  };

  const handleStartGame = async () => {
    const validPlayers = orderedPlayers.filter((player) => player && player.trim() !== '');
    if (validPlayers.length === 0) {
      Alert.alert('No Players', 'Please add players before starting the game.');
      return;
    }

    const gameParams = {
      selectedPack,
      gameMode,
      numberOfQuestions: questionsPerPlayer,
      timeLimit: activeTimeLimit,
      currentQuestionIndex: 0,
      players: validPlayers,
      trackingData: {
        gameMode,
        packName: selectedPack,
        players: validPlayers,
      },
    };

    await stopConfirmationMusic();
    navigation.navigate('QuestionScreen', gameParams);
  };

  const handlePlayerPress = (index) => {
    setSelectedPlayerIndex(index);
    if (selectTimerRef.current) {
      clearTimeout(selectTimerRef.current);
    }
    selectTimerRef.current = setTimeout(() => setSelectedPlayerIndex(null), 400);
  };

  const playerCount = orderedPlayers.length;
  const useTwoColumns = playerCount >= 4;

  const renderPlayerCard = (player, index) => {
    const isSelected = selectedPlayerIndex === index;
    const isFirstUp = index === 0;
    const accent = PLAYER_ACCENTS[index % PLAYER_ACCENTS.length];
    const isLastFullRow = !useTwoColumns && index === playerCount - 1;

    return (
      <Animatable.View
        key={`${player}-${index}`}
        animation="fadeInUp"
        delay={index * 60}
        duration={450}
        style={[
          styles.playerCard,
          useTwoColumns ? styles.playerCardHalf : styles.playerCardFull,
          isLastFullRow && styles.playerCardClearance,
          {
            borderColor: isFirstUp ? ARCADE.gold : accent.border,
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => handlePlayerPress(index)}
          activeOpacity={0.85}
          style={styles.playerCardTouchable}
        >
          <Animatable.View
            animation={isSelected ? 'pulse' : undefined}
            duration={200}
            style={styles.playerCardInner}
          >
            <View style={[styles.playerSeedBadge, { backgroundColor: accent.badgeBg }]}>
              <Text style={[styles.playerSeedText, { color: accent.badgeText }]}>
                P{index + 1}
              </Text>
            </View>

            <Text style={styles.playerName} numberOfLines={1} adjustsFontSizeToFit>
              {player}
            </Text>

            {isFirstUp ? (
              <View style={styles.firstUpPill}>
                <Text style={styles.firstUpText}>1ST UP</Text>
              </View>
            ) : (
              <Text style={styles.orderIndexText}>#{index + 1}</Text>
            )}
          </Animatable.View>
        </TouchableOpacity>
      </Animatable.View>
    );
  };

  const renderTimerOption = (option) => {
    const isSelected = timerSetting === option.value;

    return (
      <TouchableOpacity
        key={option.value}
        style={[
          styles.timerOptionHorizontal,
          isSelected
            ? { borderColor: option.accent, borderWidth: 2 }
            : styles.timerOptionUnselected,
        ]}
        onPress={() => setTimerSetting(option.value)}
        activeOpacity={0.85}
      >
        <LinearGradient
          colors={
            isSelected
              ? option.gradient
              : [ARCADE.bgCard, ARCADE.bgSurface]
          }
          style={styles.timerOptionGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.timerTopRow}>
            <Ionicons
              name={option.icon}
              size={18}
              color={isSelected ? ARCADE.textPrimary : option.accent}
            />
            {isSelected && (
              <Ionicons name="checkmark-circle" size={16} color={ARCADE.textPrimary} />
            )}
          </View>

          <Text style={styles.timerNameHorizontal}>{option.name}</Text>
          <Text
            style={[
              styles.timerTimeHorizontal,
              !isSelected && { color: option.accent },
            ]}
          >
            {option.time}
          </Text>
          <View
            style={[
              styles.timerTagPill,
              isSelected ? styles.timerTagPillSelected : styles.timerTagPillIdle,
            ]}
          >
            <Text style={styles.timerTagText}>{option.tag}</Text>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ImageBackground
        source={require('../assets/questionscreen.jpg')}
        style={styles.background}
        resizeMode="cover"
      >
        <View style={styles.overlay} />

        <Animated.View
          style={[
            styles.container,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBackPress}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Ionicons name="arrow-back" size={24} color={ARCADE.gold} />
            </TouchableOpacity>

            <View
              style={[
                styles.modePill,
                isTriviaOnly ? styles.modePillTrivia : styles.modePillDare,
              ]}
            >
              <Ionicons
                name={isTriviaOnly ? 'bulb' : 'flame'}
                size={14}
                color={isTriviaOnly ? ARCADE.cyan : ARCADE.gold}
              />
              <Text
                style={[
                  styles.modePillText,
                  { color: isTriviaOnly ? ARCADE.cyan : ARCADE.gold },
                ]}
              >
                {isTriviaOnly ? 'TRIVIA ONLY' : 'TRIVIA + DARES'}
              </Text>
            </View>

            <View style={styles.headerSpacer} />
          </View>

          <MarqueeStrip />

          <Animatable.View animation="fadeInDown" delay={100} style={styles.packCard}>
            <Text style={styles.packEyebrow}>SELECTED STAGE DECK</Text>
            <Text style={styles.packTitle} numberOfLines={1} adjustsFontSizeToFit>
              {selectedPack}
            </Text>
            <Text style={styles.packSubtitle} numberOfLines={2}>
              {PACK_DESCRIPTIONS[selectedPack] || 'Questions and fun challenges await!'}
            </Text>
          </Animatable.View>

          <Animatable.View animation="fadeInLeft" delay={180} style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardTitleGroup}>
                <Ionicons name="help-circle" size={18} color={ARCADE.gold} />
                <Text style={styles.sectionTitle}>QUESTIONS PER PLAYER</Text>
              </View>

              {totalRounds > 0 && (
                <View style={styles.roundMathPill}>
                  <Text style={styles.roundMathText}>{totalRounds} TOTAL ROUNDS</Text>
                </View>
              )}
            </View>

            <View style={styles.sliderRow}>
              <Slider
                style={styles.slider}
                minimumValue={3}
                maximumValue={10}
                step={1}
                value={questionsPerPlayer}
                onValueChange={setQuestionsPerPlayer}
                minimumTrackTintColor={ARCADE.gold}
                maximumTrackTintColor="rgba(214, 204, 255, 0.28)"
                thumbTintColor={ARCADE.gold}
              />
              <View style={styles.sliderValueBadge}>
                <Text style={styles.sliderValueText}>{questionsPerPlayer}</Text>
              </View>
            </View>
          </Animatable.View>

          <Animatable.View animation="fadeInRight" delay={240} style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardTitleGroup}>
                <Ionicons name="timer" size={18} color={ARCADE.cyan} />
                <Text style={styles.sectionTitle}>SHOT CLOCK PACE</Text>
              </View>
            </View>

            <View style={styles.timerOptionsHorizontal}>
              {TIMER_OPTIONS.map(renderTimerOption)}
            </View>
          </Animatable.View>

          <Animatable.View animation="fadeInUp" delay={300} style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardTitleGroup}>
                <Ionicons name="people" size={18} color={ARCADE.magenta} />
                <Text style={styles.sectionTitle}>
                  CONTESTANTS ({orderedPlayers.length})
                </Text>
              </View>

              {orderedPlayers.length > 1 && (
                <TouchableOpacity
                  style={styles.shuffleButton}
                  onPress={handleShufflePlayers}
                  activeOpacity={0.8}
                >
                  <Ionicons name="shuffle" size={14} color={ARCADE.bgDeep} />
                  <Text style={styles.shuffleButtonText}>SHUFFLE</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.playersGrid}>
              {orderedPlayers.map(renderPlayerCard)}
            </View>
          </Animatable.View>

          <Animatable.View animation="fadeInUp" delay={360} style={styles.startButtonContainer}>
            <Animated.View
              style={[
                styles.startButtonWrapper,
                {
                  transform: [{ scale: pulseAnim }],
                },
              ]}
            >
              <TouchableOpacity
                style={styles.startButton}
                onPress={handleStartGame}
                activeOpacity={0.9}
              >
                <LinearGradient
                  colors={[ARCADE.mint, '#00C880']}
                  style={styles.startButtonGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <View style={styles.startButtonContent}>
                    <Ionicons name="play" size={22} color={ARCADE.bgDeep} />
                    <Text style={styles.startButtonText}>
                      START SHOW • {totalRounds} ROUNDS
                    </Text>
                    <Ionicons name="arrow-forward" size={20} color={ARCADE.bgDeep} />
                  </View>
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>
          </Animatable.View>
        </Animated.View>
      </ImageBackground>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ARCADE.bgDeep,
  },
  background: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 6, 38, 0.86)',
  },
  container: {
    flex: 1,
    paddingHorizontal: 18,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 6 : 42,
    paddingBottom: 6,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: ARCADE.bgSurface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
  },
  headerSpacer: {
    width: 44,
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
    backgroundColor: ARCADE.bgSurface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 6,
    elevation: 5,
  },
  modePillDare: {
    borderColor: ARCADE.gold,
  },
  modePillTrivia: {
    borderColor: ARCADE.cyan,
  },
  modePillText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  marqueeStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.3)',
  },
  marqueeBulb: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 4,
    elevation: 3,
  },
  packCard: {
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: ARCADE.gold,
    shadowColor: ARCADE.gold,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  packEyebrow: {
    fontSize: 10.5,
    fontWeight: '900',
    color: ARCADE.cyan,
    letterSpacing: 1.4,
    marginBottom: 4,
  },
  packTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: ARCADE.gold,
    textAlign: 'center',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  packSubtitle: {
    fontSize: 13.5,
    color: ARCADE.textMuted,
    textAlign: 'center',
    lineHeight: 18,
    fontWeight: '600',
  },
  card: {
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.35)',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cardTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    color: ARCADE.textPrimary,
    letterSpacing: 0.8,
  },
  roundMathPill: {
    backgroundColor: 'rgba(255, 215, 0, 0.16)',
    borderWidth: 1,
    borderColor: ARCADE.gold,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  roundMathText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: ARCADE.gold,
    letterSpacing: 0.6,
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ARCADE.bgCard,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.3)',
  },
  slider: {
    flex: 1,
    height: 32,
  },
  sliderValueBadge: {
    backgroundColor: ARCADE.gold,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 5,
    marginLeft: 12,
    minWidth: 42,
    alignItems: 'center',
  },
  sliderValueText: {
    fontSize: 17,
    fontWeight: '900',
    color: ARCADE.bgDeep,
  },
  timerOptionsHorizontal: {
    flexDirection: 'row',
    gap: 8,
  },
  timerOptionHorizontal: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  timerOptionUnselected: {
    borderWidth: 1.5,
    borderColor: 'rgba(214, 204, 255, 0.25)',
  },
  timerOptionGradient: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    minHeight: 88,
    justifyContent: 'space-between',
  },
  timerTopRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timerNameHorizontal: {
    fontSize: 13.5,
    fontWeight: '900',
    color: ARCADE.textPrimary,
    marginTop: 4,
    textAlign: 'center',
  },
  timerTimeHorizontal: {
    fontSize: 15,
    fontWeight: '900',
    color: ARCADE.textPrimary,
    textAlign: 'center',
  },
  timerTagPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 3,
  },
  timerTagPillSelected: {
    backgroundColor: 'rgba(15, 6, 38, 0.35)',
  },
  timerTagPillIdle: {
    backgroundColor: ARCADE.bgElevated,
  },
  timerTagText: {
    fontSize: 9,
    fontWeight: '900',
    color: ARCADE.textPrimary,
    letterSpacing: 0.6,
  },
  shuffleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: ARCADE.cyan,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  shuffleButtonText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: ARCADE.bgDeep,
    letterSpacing: 0.6,
  },
  playersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  playerCard: {
    backgroundColor: ARCADE.bgCard,
    borderRadius: 13,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  playerCardFull: {
    width: '100%',
    height: 46,
  },
  playerCardHalf: {
    width: '48.5%',
    height: 46,
  },
  playerCardClearance: {
    paddingRight: 54,
  },
  playerCardTouchable: {
    flex: 1,
  },
  playerCardInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 9,
  },
  playerSeedBadge: {
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
    minWidth: 30,
    alignItems: 'center',
  },
  playerSeedText: {
    fontSize: 11,
    fontWeight: '900',
  },
  playerName: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '800',
    color: ARCADE.textPrimary,
  },
  firstUpPill: {
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    borderWidth: 1,
    borderColor: ARCADE.gold,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  firstUpText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: ARCADE.gold,
    letterSpacing: 0.5,
  },
  orderIndexText: {
    fontSize: 12,
    fontWeight: '800',
    color: ARCADE.textMuted,
  },
  startButtonContainer: {
    paddingBottom: Platform.OS === 'ios' ? 12 : 34,
    paddingTop: 4,
  },
  startButtonWrapper: {
    borderRadius: 18,
    shadowColor: ARCADE.mint,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  startButton: {
    borderRadius: 18,
    overflow: 'hidden',
  },
  startButtonGradient: {
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  startButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  startButtonText: {
    fontSize: 17.5,
    fontWeight: '900',
    color: ARCADE.bgDeep,
    marginHorizontal: 10,
    letterSpacing: 0.9,
  },
});

export default GameConfirmationScreen;
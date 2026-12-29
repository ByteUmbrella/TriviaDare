import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ImageBackground,
  ActivityIndicator,
  Platform,
  Vibration,
  ScrollView,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useSettings } from '../Context/Settings';
import { Audio } from '../config/AudioPlayer';
import { loadPackQuestions, getPackStatistics } from '../Context/triviaPacks';
import { achievementTracker } from '../Context/AchievementTracker';

const BLITZ_DURATION_SEC = 60;
const BASE_POINTS = 100;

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

const REQUIRED_FIELDS = [
  'Question Text',
  'Option A',
  'Option B',
  'Option C',
  'Option D',
  'Correct Answer',
];

const shuffleArray = (arr) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const getMultiplier = (streak) => {
  if (streak >= 8) return 3;
  if (streak >= 5) return 2;
  if (streak >= 3) return 1.5;
  return 1;
};

const SoloBlitzScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { getEffectiveVolume, isAudioEnabled } = useSettings();
  const screenId = 'soloBlitzScreen';

  const {
    selectedPack,
    packName,
    players = ['Solo Player'],
  } = route.params || {};

  const playerName =
    typeof players[0] === 'string' ? players[0] : players[0]?.name || 'Solo Player';
  const stageLabel = packName || selectedPack || 'SOLO BLITZ';
  const bestScoreKey = `@triviadare_blitz_best_${selectedPack || 'default'}`;

  const [questions, setQuestions] = useState([]);
  const [qIndex, setQIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isStarted, setIsStarted] = useState(false);

  const [timeLeft, setTimeLeft] = useState(BLITZ_DURATION_SEC);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [personalBest, setPersonalBest] = useState(0);

  const [feedback, setFeedback] = useState(null); // { optionKey, isCorrect }
  const isLockedRef = useRef(false);
  const isMountedRef = useRef(true);
  const isFinishingRef = useRef(false);
  const timerRef = useRef(null);
  const scoreRef = useRef(0);
  const answeredRef = useRef(0);
  const soundsRef = useRef({});

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  useEffect(() => {
    answeredRef.current = answeredCount;
  }, [answeredCount]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (timerRef.current) clearInterval(timerRef.current);
      Object.values(soundsRef.current).forEach((s) => s?.unloadAsync?.().catch(() => {}));
    };
  }, []);

  // Load questions, personal best, and sounds
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [packRes, savedBest] = await Promise.all([
          loadPackQuestions(selectedPack),
          AsyncStorage.getItem(bestScoreKey).catch(() => null),
        ]);

        if (!active) return;

        if (savedBest) {
          const parsed = parseInt(savedBest, 10);
          if (!Number.isNaN(parsed)) setPersonalBest(parsed);
        }

        const valid = (packRes?.data || []).filter((q) =>
          REQUIRED_FIELDS.every((f) => q && q[f])
        );
        setQuestions(shuffleArray(valid));
      } catch {
        setQuestions([]);
      } finally {
        if (active) setIsLoading(false);
      }

      // Load SFX
      try {
        if (!Audio?.Sound) return;
        const correct = new Audio.Sound();
        const wrong = new Audio.Sound();
        const warning = new Audio.Sound();
        await Promise.all([
          correct.loadAsync(require('../assets/Sounds/correctanswer.mp3')),
          wrong.loadAsync(require('../assets/Sounds/wronganswer.mp3')),
          warning.loadAsync(require('../assets/Sounds/warningsound.mp3')),
        ]);
        if (active) {
          soundsRef.current = { correct, wrong, warning };
        }
      } catch {
        // Ignore audio load errors
      }
    })();

    return () => {
      active = false;
    };
  }, [bestScoreKey, selectedPack]);

  const playSfx = useCallback(
    async (key, mult = 0.85) => {
      const snd = soundsRef.current[key];
      if (!snd || !isAudioEnabled?.(screenId) || !getEffectiveVolume) return;
      const vol = getEffectiveVolume(screenId);
      if (vol === 0) return;
      try {
        await snd.stopAsync();
        await snd.setPositionAsync(0);
        await snd.setVolumeAsync(vol * mult);
        await snd.playAsync();
      } catch {
        // Ignore
      }
    },
    [getEffectiveVolume, isAudioEnabled]
  );

  const finishBlitz = useCallback(async () => {
    if (isFinishingRef.current) return;
    isFinishingRef.current = true;
    if (timerRef.current) clearInterval(timerRef.current);

    const finalScore = scoreRef.current;
    if (finalScore > personalBest) {
      AsyncStorage.setItem(bestScoreKey, String(finalScore)).catch(() => {});
    }

    try {
      await achievementTracker.trackGameComplete?.('SoloBlitz');
    } catch {
      // Non-fatal
    }

    const stats = await getPackStatistics(selectedPack).catch(() => null);
    if (!isMountedRef.current) return;

    navigation.replace('WinnerTransition', {
      playerData: [{ name: playerName, score: finalScore }],
      packStats: {
        ...(stats || {}),
        packName: stageLabel,
        name: stageLabel,
        selectedPack: stageLabel,
      },
      packName: stageLabel,
      selectedPack: stageLabel,
      isMultiplayer: false,
      gameMode: 'SoloBlitz',
      trackingData: {
        gameMode: 'SoloBlitz',
        packName: stageLabel,
        questionsCompleted: answeredRef.current,
        totalQuestions: answeredRef.current,
      },
    });
  }, [bestScoreKey, navigation, personalBest, playerName, selectedPack, stageLabel]);

  // 60-second countdown
  useEffect(() => {
    if (!isStarted) return undefined;

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        const next = prev - 1;
        if (next === 10 || (next <= 5 && next > 0)) {
          playSfx('warning', 0.7);
        }
        if (next <= 0) {
          clearInterval(timerRef.current);
          finishBlitz();
          return 0;
        }
        return next;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [finishBlitz, isStarted, playSfx]);

  const handleOptionPress = (optionKey) => {
    if (!isStarted || isLockedRef.current || isFinishingRef.current) return;
    const currentQ = questions[qIndex];
    if (!currentQ) return;

    isLockedRef.current = true;
    const isCorrect = optionKey === currentQ['Correct Answer'];

    setFeedback({ optionKey, isCorrect });
    setAnsweredCount((c) => c + 1);

    if (isCorrect) {
      const nextStreak = streak + 1;
      const mult = getMultiplier(nextStreak);
      const earned = Math.round(BASE_POINTS * mult);

      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setCorrectCount((c) => c + 1);
      setScore((s) => s + earned);
      playSfx('correct', 0.85);
      if (Platform.OS === 'android') {
        try {
          Vibration.vibrate(35);
        } catch {}
      }
    } else {
      setStreak(0);
      playSfx('wrong', 0.8);
      if (Platform.OS === 'android') {
        try {
          Vibration.vibrate(120);
        } catch {}
      }
    }

    setTimeout(() => {
      if (!isMountedRef.current || isFinishingRef.current) return;
      setFeedback(null);
      setQIndex((prev) => {
        const next = prev + 1;
        if (next >= questions.length) {
          setQuestions((qs) => shuffleArray(qs));
          return 0;
        }
        return next;
      });
      isLockedRef.current = false;
    }, 320);
  };

  const currentQ = questions[qIndex];
  const multiplier = getMultiplier(streak);
  const timerPct = Math.max(0, (timeLeft / BLITZ_DURATION_SEC) * 100);

  return (
    <ImageBackground
      source={require('../assets/questionscreen.jpg')}
      style={[
        styles.container,
        {
          paddingTop: Platform.OS === 'android' ? Math.max(insets.top, 24) : Math.max(insets.top + 6, 50),
          paddingBottom: Math.max(insets.bottom, 16),
        },
      ]}
      resizeMode="cover"
    >
      <View style={styles.scrim} pointerEvents="none" />

      {isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={ARCADE.cyan} />
          <Text style={styles.loadingText}>Loading Blitz Deck...</Text>
        </View>
      ) : !isStarted ? (
        <View style={styles.centerBox}>
          <View style={styles.readyCard}>
            <LinearGradient
              colors={[ARCADE.mint, ARCADE.cyan, ARCADE.gold]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.accentBar}
            />
            <View style={styles.blitzBadge}>
              <Ionicons name="flash" size={14} color={ARCADE.bgDeep} />
              <Text style={styles.blitzBadgeText}>60-SECOND SOLO BLITZ</Text>
            </View>

            <Text style={styles.readyTitle}>{stageLabel}</Text>
            <Text style={styles.readySub}>
              Answer as many questions as you can in 60 seconds. Tap fast—streaks multiply your score up to 3x!
            </Text>

            {personalBest > 0 && (
              <View style={styles.bestPill}>
                <Ionicons name="trophy" size={14} color={ARCADE.gold} />
                <Text style={styles.bestPillText}>
                  Personal Best: {personalBest.toLocaleString()} pts
                </Text>
              </View>
            )}

            <TouchableOpacity
              style={styles.startBtn}
              onPress={() => setIsStarted(true)}
              activeOpacity={0.85}
            >
              <Ionicons name="play" size={18} color={ARCADE.bgDeep} />
              <Text style={styles.startBtnText}>START 60s BLITZ</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.backLink}
              onPress={() => navigation.goBack()}
            >
              <Text style={styles.backLinkText}>Back to Packs</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={styles.stageWrap}>
          {/* Top Bar */}
          <View style={styles.topBar}>
            <View style={styles.deckChip}>
              <Ionicons name="flash" size={13} color={ARCADE.mint} />
              <Text style={styles.deckChipText} numberOfLines={1}>
                {stageLabel}
              </Text>
            </View>

            <TouchableOpacity style={styles.endBtn} onPress={finishBlitz}>
              <Ionicons name="stop-circle-outline" size={14} color={ARCADE.magenta} />
              <Text style={styles.endBtnText}>END</Text>
            </TouchableOpacity>
          </View>

          {/* HUD: Score / Timer / Streak */}
          <View style={styles.hudRow}>
            <View style={styles.hudCard}>
              <Text style={styles.hudLabel}>SCORE</Text>
              <Text style={styles.hudScore}>{score.toLocaleString()}</Text>
            </View>

            <View style={[styles.hudTimerCard, timeLeft <= 10 && styles.hudTimerUrgent]}>
              <Text style={styles.hudLabel}>TIME</Text>
              <Text style={[styles.hudTimer, timeLeft <= 10 && { color: ARCADE.magenta }]}>
                {timeLeft}s
              </Text>
            </View>

            <View style={styles.hudCard}>
              <Text style={styles.hudLabel}>STREAK</Text>
              <Text style={styles.hudStreak}>
                {streak}🔥 {multiplier > 1 ? `${multiplier}x` : ''}
              </Text>
            </View>
          </View>

          {/* Progress Bar */}
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${timerPct}%`,
                  backgroundColor: timeLeft <= 10 ? ARCADE.magenta : ARCADE.mint,
                },
              ]}
            />
          </View>

          {/* Question Card */}
          {currentQ && (
            <View style={styles.questionCard}>
              <View style={styles.qMetaRow}>
                <Text style={styles.qCounter}>#{answeredCount + 1}</Text>
                <Text style={styles.qAccuracy}>
                  {correctCount}/{answeredCount} correct
                </Text>
              </View>

              <ScrollView
                style={styles.qScroll}
                contentContainerStyle={styles.qScrollContent}
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.questionText}>{currentQ['Question Text']}</Text>
              </ScrollView>

              <View style={styles.optionsWrap}>
                {['Option A', 'Option B', 'Option C', 'Option D'].map((key, idx) => {
                  const isPicked = feedback?.optionKey === key;
                  const isRightAnswer = feedback && key === currentQ['Correct Answer'];
                  const letter = String.fromCharCode(65 + idx);

                  return (
                    <TouchableOpacity
                      key={key}
                      activeOpacity={0.8}
                      onPress={() => handleOptionPress(key)}
                      style={[
                        styles.optionBtn,
                        isPicked && feedback.isCorrect && styles.optionCorrect,
                        isPicked && !feedback.isCorrect && styles.optionWrong,
                        !isPicked && isRightAnswer && styles.optionCorrectOutline,
                      ]}
                    >
                      <View style={styles.optionLetterBox}>
                        <Text style={styles.optionLetter}>{letter}</Text>
                      </View>
                      <Text style={styles.optionText} numberOfLines={2}>
                        {currentQ[key]}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      )}
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ARCADE.bgDeep },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(18, 8, 46, 0.82)' },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, zIndex: 2 },
  loadingText: { color: ARCADE.textPrimary, fontSize: 16, fontWeight: '800', marginTop: 12 },
  readyCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: ARCADE.mint,
    padding: 22,
    alignItems: 'center',
    overflow: 'hidden',
    gap: 12,
  },
  accentBar: { position: 'absolute', top: 0, left: 0, right: 0, height: 4 },
  blitzBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ARCADE.mint,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    marginTop: 4,
  },
  blitzBadgeText: { color: ARCADE.bgDeep, fontSize: 11, fontWeight: '900', letterSpacing: 0.7 },
  readyTitle: { color: ARCADE.gold, fontSize: 24, fontWeight: '900', textAlign: 'center' },
  readySub: { color: ARCADE.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  bestPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ARCADE.bgCard,
    borderWidth: 1,
    borderColor: ARCADE.gold,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  bestPillText: { color: ARCADE.gold, fontSize: 13, fontWeight: '800' },
  startBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: ARCADE.gold,
    paddingVertical: 14,
    borderRadius: 16,
    marginTop: 6,
  },
  startBtnText: { color: ARCADE.bgDeep, fontSize: 15, fontWeight: '900', letterSpacing: 0.6 },
  backLink: { paddingVertical: 6 },
  backLinkText: { color: ARCADE.cyan, fontSize: 13, fontWeight: '700' },

  stageWrap: { flex: 1, paddingHorizontal: 14, gap: 10, zIndex: 2 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  deckChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 245, 160, 0.5)',
  },
  deckChipText: { color: ARCADE.mint, fontSize: 12, fontWeight: '800', flex: 1 },
  endBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: ARCADE.bgCard,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1.5,
    borderColor: ARCADE.magenta,
  },
  endBtnText: { color: ARCADE.textPrimary, fontSize: 11, fontWeight: '900' },

  hudRow: { flexDirection: 'row', gap: 8 },
  hudCard: {
    flex: 1,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: ARCADE.bgElevated,
  },
  hudTimerCard: {
    flex: 1,
    backgroundColor: ARCADE.bgCard,
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: ARCADE.gold,
  },
  hudTimerUrgent: { borderColor: ARCADE.magenta, backgroundColor: 'rgba(255, 46, 147, 0.2)' },
  hudLabel: { color: ARCADE.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  hudScore: { color: ARCADE.gold, fontSize: 20, fontWeight: '900', marginTop: 2 },
  hudTimer: { color: ARCADE.gold, fontSize: 22, fontWeight: '900', marginTop: 2 },
  hudStreak: { color: ARCADE.cyan, fontSize: 18, fontWeight: '900', marginTop: 2 },

  progressTrack: {
    height: 7,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 999 },

  questionCard: {
    flex: 1,
    backgroundColor: 'rgba(18, 8, 46, 0.92)',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: ARCADE.cyan,
    padding: 14,
    justifyContent: 'space-between',
    gap: 10,
  },
  qMetaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  qCounter: { color: ARCADE.cyan, fontSize: 12, fontWeight: '900' },
  qAccuracy: { color: ARCADE.textMuted, fontSize: 12, fontWeight: '700' },
  qScroll: { maxHeight: '36%' },
  qScrollContent: { flexGrow: 1, justifyContent: 'center', paddingVertical: 6 },
  questionText: {
    color: ARCADE.textPrimary,
    fontSize: 21,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 27,
  },
  optionsWrap: { gap: 9 },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ARCADE.bgCard,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.4)',
    paddingVertical: 12,
    paddingHorizontal: 12,
    gap: 10,
  },
  optionCorrect: { backgroundColor: 'rgba(0, 245, 160, 0.25)', borderColor: ARCADE.mint },
  optionCorrectOutline: { borderColor: ARCADE.mint, borderWidth: 2 },
  optionWrong: { backgroundColor: 'rgba(255, 46, 147, 0.28)', borderColor: ARCADE.magenta },
  optionLetterBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: ARCADE.bgElevated,
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionLetter: { color: ARCADE.gold, fontSize: 13, fontWeight: '900' },
  optionText: { color: ARCADE.textPrimary, fontSize: 15, fontWeight: '700', flex: 1 },
});

export default SoloBlitzScreen;

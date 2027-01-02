import React, { useContext, useEffect, useState, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  ScrollView,
  Dimensions,
  Platform,
  BackHandler,
  StatusBar,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import * as Animatable from 'react-native-animatable';
import { Ionicons } from '@expo/vector-icons';
import { GameContext } from '../Context/GameContext';
import accoladesData from '../assets/accolades.json';
import { achievementTracker } from '../Context/AchievementTracker';
import { useFirebase } from '../Context/multiplayer/FirebaseContext';
import ShareableScorecard, { shareScorecardImage } from '../components/ShareableScorecard';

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
  silver: '#D8DEE9',
  bronze: '#E09F67',
  textPrimary: '#FFFFFF',
  textMuted: '#C4B5FD',
};

const MARQUEE_BULBS = [ARCADE.gold, ARCADE.cyan, ARCADE.magenta, ARCADE.mint];

const MATURE_18_PLUS_PACKS = new Set(['spicy', 'bar', 'houseparty', 'couples']);

const PACK_ACCOLADES = {
  spicy: [
    'Temperature Rising — turned the room into a sauna.',
    'Zero Filter, Full Heat — didn’t flinch once.',
    'After-Hours Headliner — made the boldest call of the night.',
    'Velvet Sin MVP — owned every scandalous turn.',
    'Slow-Burn Threat — dangerous with a grin.',
    'Red-Light Closer — finished hotter than they started.',
  ],
  bar: [
    'Last-Call Legend — still standing when the tab hits.',
    'Top-Shelf Closer — ordered chaos and drank it straight.',
    'Bartender’s Favorite — tip-jar energy all night.',
    'Stool-War Veteran — survived every round at the rail.',
    'Double-Shot Disruptor — zero chaser needed.',
    'Neon Tab Boss — ran the booth like a syndicate.',
  ],
  houseparty: [
    'Kitchen-Island Mayor — every side quest starts here.',
    'Aux-Cord Dictator — controlled the vibe and the dares.',
    'Couch-Fort Tactician — turned living-room prompts into lore.',
    'Cup-Stack Champion — undefeated in hallway rounds.',
    'Doorbell Instigator — brought the loudest crew energy.',
    'Sunrise Survivor — still talking at 3 AM.',
  ],
  couples: [
    'Chemistry Cheat Code — dangerously smooth execution.',
    'Eye-Contact Menace — made the whole room look away.',
    'Heart-Rate Spike — high voltage, zero hesitation.',
    'Pillow-Talk Instigator — already plotting round two.',
    'Velvet Spark — effortless tension and payoff.',
    'Double-Date Ringleader — raised the bar for everyone.',
  ],
  girlsnightout: [
    'Main-Character Lock — camera never left them.',
    'Group-Chat Icon — screenshots already queued.',
    'Bottle-Service Energy — unbothered, loud, iconic.',
    'Dance-Floor Defector — turned every dare into a set.',
  ],
  guysnightout: [
    'Booth Commander — peak locker-room confidence.',
    'Bad-Idea Architect — best story, worst planning.',
    'Pitcher-Round Ace — zero hesitation at the table.',
    'Post-Game Legend — still debating the rulings.',
  ],
  musicmania: [
    'Encore Gremlin — refused to leave the mic.',
    'Hook Thief — stole the chorus on every prompt.',
    'Tempo Saboteur — rhythm optional, volume mandatory.',
    'Headliner Reflex — instant stage presence.',
  ],
  adventureseekers: [
    'Cliff-Edge Closer — leaped before checking the drop.',
    'Terrain Breaker — treated every dare like a summit.',
    'Compass-Free — pure momentum, no map.',
    'Adrenaline Junkie — bored by safe options.',
  ],
  outinpublic: [
    'Sidewalk Menace — zero shame in broad daylight.',
    'Crowd Magnet — recruited strangers on accident.',
    'Patio Ringleader — made the whole block watch.',
    'Undercover Daredevil — pulled it off in plain sight.',
  ],
  familyfriendly: [
    'Table Captain — kept the laughs rolling for all ages.',
    'Clean-Sweep Ace — big energy, zero regrets.',
    'Crowd Pleaser — best reaction at the dinner table.',
    'Good-Sport Champ — nailed every prompt.',
  ],
  icebreakers: [
    'Social Glue — turned strangers into a crew fast.',
    'Plot Starter — best answers of the opening round.',
    'Quick Wit — zero awkward pauses.',
    'Room Reader — knew exactly how to land it.',
  ],
  officefun: [
    'Watercooler MVP — out-performed the quarterly review.',
    'Reply-All Menace — boldest move on the clock.',
    'Calendar Hijacker — made compliance entertaining.',
    'Coffee-Break Closer — fastest turnaround all round.',
  ],
};

const ADULT_18_PLUS_POOL = [
  'Naughty-List Valedictorian — took every dare all the way.',
  'Consent & Chaos Pro — boldest move without crossing the line.',
  'Forbidden-Menu Regular — skipped the appetizers.',
  'Late-Night Temptation — wrecked everyone’s poker face.',
  'After-Hours Ace — built for the 18+ velvet rope.',
  'Sin-Bin Heavyweight — couldn’t play it safe if paid.',
  'Midnight Tease — maximum suspense, zero mercy.',
  'Taboo Tactician — turned whispers into applause.',
];

const STANDARD_POOL = [
  'Main-Stage Headliner — owned every spotlight.',
  'High-Roller Energy — zero hesitation, pure chaos.',
  'VIP Pit Boss — ran the room like a pro.',
  'Neon Crowd Favorite — loudest reaction of the night.',
  'Fearless Closer — turned tough dares into applause.',
  'Ace of Spades — kept the momentum rolling.',
  'Wildcard Disruptor — nobody saw that coming.',
  'Flashbulb Magnet — camera-ready on every prompt.',
  'Golden Ticket — delivered when the stakes rose.',
  'Plot-Twist Specialist — rewrote the round script.',
  'Double-Down Icon — committed to the bit.',
  'Encore Candidate — already owed another round.',
];

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const scaleFontSize = (size) => {
  const scaleFactor = Math.min(SCREEN_WIDTH / 375, SCREEN_HEIGHT / 812);
  return Math.round(size * scaleFactor);
};

const shuffleArray = (arr) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const getPlayerName = (player, index) => {
  if (typeof player === 'string' && player.trim()) return player.trim();
  if (player && typeof player === 'object') {
    const candidate = player.name || player.username || player.displayName;
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  }
  return `Player ${index + 1}`;
};

const assignUniqueAccolades = (rankedPlayers, packName) => {
  const normalizedKey = String(packName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const isMaturePack = MATURE_18_PLUS_PACKS.has(normalizedKey);

  const rawPackEntry =
    accoladesData &&
    (accoladesData[packName] ||
      accoladesData[normalizedKey] ||
      Object.entries(accoladesData).find(
        ([k]) => k.toLowerCase().replace(/[^a-z0-9]/g, '') === normalizedKey
      )?.[1]);

  const packRanges = Array.isArray(rawPackEntry) ? rawPackEntry : [];
  const customPackPool = PACK_ACCOLADES[normalizedKey] || [];
  const tierPool = isMaturePack ? ADULT_18_PLUS_POOL : STANDARD_POOL;
  const secondaryPool = isMaturePack ? STANDARD_POOL : ADULT_18_PLUS_POOL;

  const used = new Set();
  const shuffledCustom = shuffleArray(customPackPool);
  const shuffledTier = shuffleArray(tierPool);
  const shuffledSecondary = shuffleArray(secondaryPool);
  let customCursor = 0;
  let tierCursor = 0;
  let secondaryCursor = 0;

  const takeFromPool = (pool, getCursor, setCursor) => {
    while (getCursor() < pool.length) {
      const candidate = pool[getCursor()];
      setCursor(getCursor() + 1);
      const text = typeof candidate === 'string' ? candidate.trim() : '';
      if (text && !used.has(text.toLowerCase())) {
        used.add(text.toLowerCase());
        return text;
      }
    }
    return null;
  };

  return rankedPlayers.map((entry, idx) => {
    const matchingRange = packRanges.find(
      (r) =>
        typeof r?.min === 'number' &&
        typeof r?.max === 'number' &&
        entry.totalCompleted >= r.min &&
        entry.totalCompleted <= r.max
    );

    let chosen = null;
    if (matchingRange?.accolades?.length) {
      for (const candidate of shuffleArray(matchingRange.accolades)) {
        const text = typeof candidate === 'string' ? candidate.trim() : '';
        if (text && !used.has(text.toLowerCase())) {
          used.add(text.toLowerCase());
          chosen = text;
          break;
        }
      }
    }

    if (!chosen) {
      chosen =
        takeFromPool(
          shuffledCustom,
          () => customCursor,
          (v) => {
            customCursor = v;
          }
        ) ||
        takeFromPool(
          shuffledTier,
          () => tierCursor,
          (v) => {
            tierCursor = v;
          }
        ) ||
        takeFromPool(
          shuffledSecondary,
          () => secondaryCursor,
          (v) => {
            secondaryCursor = v;
          }
        ) ||
        `Table Original #${idx + 1} — one-of-a-kind finish.`;
    }

    return { ...entry, accolade: chosen, isMaturePack };
  });
};

const MarqueeRail = ({ count = 14 }) => (
  <View style={styles.marqueeRail} pointerEvents="none">
    {Array.from({ length: count }, (_, i) => {
      const color = MARQUEE_BULBS[i % MARQUEE_BULBS.length];
      return (
        <View
          key={`bulb-${i}`}
          style={[styles.marqueeBulb, { backgroundColor: color, shadowColor: color }]}
        />
      );
    })}
  </View>
);

const WinnerCrownBadge = ({ isMature }) => (
  <View style={[styles.winnerBadge, isMature && styles.winnerBadgeMature]}>
    <Ionicons name={isMature ? 'flame' : 'trophy'} size={16} color={ARCADE.bgDeep} />
    <Text style={styles.winnerBadgeText}>{isMature ? 'AFTER-HOURS #1' : 'CHAMPION'}</Text>
  </View>
);

const FloatingNeonConfetti = () => {
  const pieces = useMemo(
    () =>
      Array.from({ length: 16 }, (_, index) => ({
        color: MARQUEE_BULBS[index % MARQUEE_BULBS.length],
        startX: (index % 2 === 0 ? -1 : 1) * (35 + ((index * 19) % 110)),
        delay: index * 140,
        duration: 2400 + (index % 4) * 350,
      })),
    []
  );

  const animRefs = useRef(
    pieces.map(() => ({
      translateY: new Animated.Value(0),
      translateX: new Animated.Value(0),
      scale: new Animated.Value(0),
      rotate: new Animated.Value(0),
    }))
  ).current;

  useEffect(() => {
    const loops = animRefs.map((anim, index) => {
      const piece = pieces[index];
      return Animated.loop(
        Animated.sequence([
          Animated.delay(piece.delay),
          Animated.parallel([
            Animated.timing(anim.translateY, {
              toValue: -180 - (index % 5) * 22,
              duration: piece.duration,
              useNativeDriver: true,
            }),
            Animated.timing(anim.translateX, {
              toValue: piece.startX,
              duration: piece.duration,
              useNativeDriver: true,
            }),
            Animated.timing(anim.scale, {
              toValue: 1,
              duration: 550,
              useNativeDriver: true,
            }),
            Animated.timing(anim.rotate, {
              toValue: 1,
              duration: piece.duration,
              useNativeDriver: true,
            }),
          ]),
          Animated.timing(anim.scale, {
            toValue: 0,
            duration: 350,
            useNativeDriver: true,
          }),
        ])
      );
    });

    loops.forEach((loop) => loop.start());
    return () => {
      loops.forEach((loop) => loop.stop());
      animRefs.forEach((anim) => {
        anim.translateY.stopAnimation();
        anim.translateX.stopAnimation();
        anim.scale.stopAnimation();
        anim.rotate.stopAnimation();
      });
    };
  }, [animRefs, pieces]);

  return (
    <View style={styles.confettiContainer} pointerEvents="none">
      {pieces.map((piece, index) => {
        const anim = animRefs[index];
        return (
          <Animated.View
            key={`confetti-${index}`}
            style={[
              styles.confetti,
              {
                backgroundColor: piece.color,
                transform: [
                  { translateY: anim.translateY },
                  { translateX: anim.translateX },
                  { scale: anim.scale },
                  {
                    rotate: anim.rotate.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0deg', '360deg'],
                    }),
                  },
                ],
              },
            ]}
          />
        );
      })}
    </View>
  );
};

const EndGameScreen = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const gameContext = useContext(GameContext) || {};
  const { players: contextPlayers = [], resetGame = () => {} } = gameContext;
  const { packName, completedDares = [], players: routePlayers } = route?.params || {};
  const firebase = useFirebase();

  const effectivePlayers = useMemo(() => {
    if (Array.isArray(routePlayers) && routePlayers.length > 0) return routePlayers;
    if (Array.isArray(contextPlayers) && contextPlayers.length > 0) return contextPlayers;
    return [];
  }, [routePlayers, contextPlayers]);

  const normalizedPackKey = String(packName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const isMaturePack = MATURE_18_PLUS_PACKS.has(normalizedPackKey);

  const [accolades, setAccolades] = useState([]);
  const [cardAnims, setCardAnims] = useState([]);
  const [isSharing, setIsSharing] = useState(false);
  const spotlightAnim = useRef(new Animated.Value(0.4)).current;
  const scorecardRef = useRef(null);
  const achievementsSyncedRef = useRef(false);

  const handleReset = useCallback(() => {
    resetGame();
    navigation.navigate('DarePackSelectionScreen');
  }, [navigation, resetGame]);

  useEffect(() => {
    if (achievementsSyncedRef.current || !effectivePlayers.length || !packName) return;
    achievementsSyncedRef.current = true;

    let active = true;
    (async () => {
      try {
        if (firebase?.user) {
          const sharedFirebaseContext = {
            user: firebase.user,
            database: firebase.database || require('../config/firebaseConfig').database,
            isAuthenticated: firebase.isAuthenticated,
            userProfile: firebase.userProfile,
            syncAchievementToFirebase: firebase.syncAchievementToFirebase,
          };
          await achievementTracker.initializeWithFirebase(sharedFirebaseContext);
        } else {
          await achievementTracker.initializeWithFirebase(null);
        }
        if (active) {
          await achievementTracker.forceFullAchievementCheck();
        }
      } catch (error) {
        if (__DEV__) {
          console.warn('Error syncing achievements:', error);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [firebase, packName, effectivePlayers.length]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;
      const onBackPress = () => {
        handleReset();
        return true;
      };
      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => subscription?.remove?.();
    }, [handleReset])
  );

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(spotlightAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
        Animated.timing(spotlightAnim, { toValue: 0.35, duration: 2000, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => {
      loop.stop();
      spotlightAnim.stopAnimation();
    };
  }, [spotlightAnim]);

  useEffect(() => {
    if (!effectivePlayers.length) {
      setAccolades([]);
      setCardAnims([]);
      return;
    }

    const ranked = effectivePlayers
      .map((player, index) => {
        const playerName = getPlayerName(player, index);
        const rawScore = Array.isArray(completedDares) ? completedDares[index] : 0;
        const totalCompleted = Number.isFinite(Number(rawScore)) ? Number(rawScore) : 0;
        return { player: playerName, totalCompleted };
      })
      .sort((a, b) => b.totalCompleted - a.totalCompleted);

    const uniqueRanked = assignUniqueAccolades(ranked, packName);
    const nextAnims = uniqueRanked.map(() => new Animated.Value(0));
    setAccolades(uniqueRanked);
    setCardAnims(nextAnims);

    const animations = nextAnims.map((anim, index) =>
      Animated.timing(anim, {
        toValue: 1,
        duration: 420,
        delay: index * 180,
        useNativeDriver: true,
      })
    );
    Animated.stagger(120, animations).start();

    return () => {
      nextAnims.forEach((anim) => anim.stopAnimation());
    };
  }, [completedDares, effectivePlayers, packName]);

  const scorecardPlayers = useMemo(
    () =>
      accolades.map((entry) => ({
        name: entry.player,
        score: entry.totalCompleted,
        accolade: entry.accolade,
      })),
    [accolades]
  );

  const handleShareScorecard = useCallback(async () => {
    if (isSharing) return;
    const winner = accolades[0];
    if (!winner) return;

    setIsSharing(true);
    try {
      const fallbackMessage = `TriviaDARE — ${packName || 'DaresOnly'} Finale\n\n${accolades
        .map((p, i) => `${i + 1}. ${p.player}: ${p.totalCompleted} dares (${p.accolade})`)
        .join('\n')}\n\niOS: https://apps.apple.com/us/app/triviadare/id6741808172 | Android: https://bit.ly/triviadare-android`;

      await shareScorecardImage(scorecardRef, fallbackMessage);
    } catch {
      Alert.alert('Error', 'Could not share scorecard. Please try again.');
    } finally {
      setIsSharing(false);
    }
  }, [accolades, isSharing, packName]);

  const getAnimatedCardStyle = (index) => {
    const anim = cardAnims[index];
    if (!anim) return null;
    return {
      opacity: anim,
      transform: [
        {
          translateY: anim.interpolate({
            inputRange: [0, 1],
            outputRange: [26, 0],
          }),
        },
      ],
    };
  };

  const leader = accolades[0];
  const runnersUp = accolades.slice(1, 3);
  const others = accolades.slice(3);

  return (
    <LinearGradient
      colors={isMaturePack ? ['#1A0422', '#2E0A3D', ARCADE.bgDeep] : [ARCADE.bgDeep, ARCADE.bgSurface, '#260C57']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}
    >
      <StatusBar barStyle="light-content" backgroundColor={ARCADE.bgDeep} hidden={false} />

      <ShareableScorecard
        ref={scorecardRef}
        title={isMaturePack ? '18+ AFTER HOURS • FINALE' : 'DARES ONLY • FINALE'}
        packName={packName || 'DaresOnly'}
        players={scorecardPlayers}
        scoreUnit="dares"
        isMature={isMaturePack}
      />

      <Animated.View
        pointerEvents="none"
        style={[
          styles.spotlight,
          isMaturePack && { backgroundColor: ARCADE.magenta },
          {
            opacity: spotlightAnim.interpolate({
              inputRange: [0.35, 1],
              outputRange: [0.12, 0.3],
            }),
          },
        ]}
      />

      <View
        style={[
          styles.contentContainer,
          {
            paddingTop: Math.max(insets.top + 10, 24),
            paddingBottom: Math.max(insets.bottom + 14, 20),
          },
        ]}
      >
        <MarqueeRail />

        <Animatable.View animation="fadeIn" duration={600} style={styles.headerBlock}>
          <View style={styles.modePillRow}>
            <View style={[styles.modePill, isMaturePack && styles.modePillMature]}>
              <Ionicons
                name={isMaturePack ? 'flame' : 'sparkles'}
                size={12}
                color={isMaturePack ? ARCADE.magenta : ARCADE.cyan}
              />
              <Text style={[styles.modePillText, isMaturePack && { color: '#FF9AC9' }]}>
                {isMaturePack ? '18+ AFTER HOURS • FINALE' : 'DARES ONLY • FINALE'}
              </Text>
            </View>
            {packName ? (
              <View style={styles.packPill}>
                <Text style={styles.packPillText} numberOfLines={1}>
                  {String(packName).toUpperCase()}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.title}>FINAL SCORES</Text>
        </Animatable.View>

        <ScrollView
          contentContainerStyle={styles.accoladesContainer}
          showsVerticalScrollIndicator={false}
        >
          {leader && (
            <Animated.View
              style={[
                styles.card,
                styles.topPlayer,
                isMaturePack && styles.topPlayerMature,
                getAnimatedCardStyle(0),
              ]}
            >
              <FloatingNeonConfetti />
              <WinnerCrownBadge isMature={isMaturePack} />
              <Text style={styles.topPlayerName} numberOfLines={1} adjustsFontSizeToFit>
                {leader.player}
              </Text>
              <View style={[styles.scorePill, styles.topScorePill]}>
                <Ionicons name="checkmark-circle" size={18} color={ARCADE.bgDeep} />
                <Text style={styles.topScoreText}>{leader.totalCompleted} DARES DONE</Text>
              </View>
              <Text style={styles.topAccolade}>{leader.accolade}</Text>
            </Animated.View>
          )}

          {runnersUp.length > 0 && (
            <View style={styles.podium}>
              {runnersUp.map((entry, idx) => {
                const rankIndex = idx + 1;
                const isSecond = idx === 0;
                return (
                  <Animated.View
                    key={`${entry.player}-${rankIndex}`}
                    style={[
                      styles.card,
                      styles.podiumPlayer,
                      isSecond ? styles.secondPlace : styles.thirdPlace,
                      getAnimatedCardStyle(rankIndex),
                    ]}
                  >
                    <View style={styles.placeTag}>
                      <Ionicons
                        name={isSecond ? 'medal' : 'ribbon'}
                        size={14}
                        color={isSecond ? ARCADE.silver : ARCADE.bronze}
                      />
                      <Text
                        style={[
                          styles.placeTagText,
                          { color: isSecond ? ARCADE.silver : ARCADE.bronze },
                        ]}
                      >
                        {isSecond ? '2ND PLACE' : '3RD PLACE'}
                      </Text>
                    </View>
                    <Text style={styles.playerName} numberOfLines={1} adjustsFontSizeToFit>
                      {entry.player}
                    </Text>
                    <View style={styles.scorePill}>
                      <Text style={styles.counter}>{entry.totalCompleted} DARES</Text>
                    </View>
                    <Text style={styles.accolade}>{entry.accolade}</Text>
                  </Animated.View>
                );
              })}
            </View>
          )}

          {others.length > 0 && (
            <>
              <View style={styles.horizontalLine} />
              <View style={styles.remainingPlayers}>
                {others.map((entry, idx) => {
                  const rankIndex = idx + 3;
                  return (
                    <Animated.View
                      key={`${entry.player}-${rankIndex}`}
                      style={[
                        styles.card,
                        styles.remainingPlayerCard,
                        getAnimatedCardStyle(rankIndex),
                      ]}
                    >
                      <Text style={styles.rankLabel}>#{rankIndex + 1}</Text>
                      <Text style={styles.playerName} numberOfLines={1}>
                        {entry.player}
                      </Text>
                      <Text style={styles.counterMuted}>{entry.totalCompleted} dares</Text>
                      <Text style={styles.accolade}>{entry.accolade}</Text>
                    </Animated.View>
                  );
                })}
              </View>
            </>
          )}
        </ScrollView>

        <View style={styles.footerActionsWrap}>
          {leader && (
            <TouchableOpacity
              style={[styles.shareButton, isSharing && { opacity: 0.65 }]}
              onPress={handleShareScorecard}
              disabled={isSharing}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={isMaturePack ? [ARCADE.magenta, '#A21CAF'] : [ARCADE.cyan, '#0284C7']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.shareGradient}
              >
                <Ionicons
                  name="share-social"
                  size={20}
                  color={isMaturePack ? '#FFFFFF' : ARCADE.bgDeep}
                />
                <Text
                  style={[
                    styles.shareButtonText,
                    isMaturePack && { color: '#FFFFFF' },
                  ]}
                >
                  {isSharing ? 'Preparing Scorecard...' : 'Share Scorecard'}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          )}

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.button, styles.playAgainButton]}
              onPress={handleReset}
              activeOpacity={0.82}
            >
              <Ionicons name="refresh" size={20} color={ARCADE.bgDeep} />
              <Text style={styles.playAgainText}>Play Again</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, styles.homeButton]}
              onPress={() => {
                resetGame();
                navigation.navigate('Home');
              }}
              activeOpacity={0.82}
            >
              <Ionicons name="home" size={20} color={ARCADE.cyan} />
              <Text style={styles.homeText}>Back to Home</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ARCADE.bgDeep,
  },
  spotlight: {
    position: 'absolute',
    width: SCREEN_WIDTH * 1.4,
    height: SCREEN_WIDTH * 1.4,
    borderRadius: SCREEN_WIDTH * 0.7,
    backgroundColor: ARCADE.cyan,
    top: -SCREEN_WIDTH * 0.55,
    alignSelf: 'center',
  },
  contentContainer: {
    flex: 1,
    paddingHorizontal: 18,
    justifyContent: 'space-between',
  },
  marqueeRail: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: ARCADE.bgCard,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.35)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 10,
  },
  marqueeBulb: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 5,
    elevation: 2,
  },
  headerBlock: {
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  modePillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: ARCADE.bgCard,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: ARCADE.cyan,
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  modePillMature: {
    borderColor: ARCADE.magenta,
    backgroundColor: 'rgba(255, 46, 147, 0.16)',
  },
  modePillText: {
    color: ARCADE.cyan,
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  packPill: {
    backgroundColor: 'rgba(255, 215, 0, 0.14)',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: ARCADE.gold,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  packPillText: {
    color: ARCADE.gold,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  title: {
    fontSize: scaleFontSize(34),
    fontWeight: '900',
    color: ARCADE.gold,
    textAlign: 'center',
    letterSpacing: 1,
    textShadowColor: 'rgba(255, 46, 147, 0.45)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  accoladesContainer: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 24,
    gap: 12,
  },
  card: {
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'rgba(0, 229, 255, 0.4)',
    padding: 16,
    alignItems: 'center',
    overflow: 'hidden',
  },
  topPlayer: {
    width: '100%',
    backgroundColor: ARCADE.bgElevated,
    borderColor: ARCADE.gold,
    borderWidth: 2.5,
    paddingTop: 22,
    paddingBottom: 20,
    gap: 10,
  },
  topPlayerMature: {
    borderColor: ARCADE.magenta,
    backgroundColor: '#361052',
  },
  winnerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ARCADE.gold,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  winnerBadgeMature: {
    backgroundColor: ARCADE.magenta,
  },
  winnerBadgeText: {
    color: ARCADE.bgDeep,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  topPlayerName: {
    fontSize: scaleFontSize(30),
    fontWeight: '900',
    color: ARCADE.textPrimary,
    textAlign: 'center',
  },
  scorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ARCADE.bgCard,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(0, 245, 160, 0.5)',
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  topScorePill: {
    backgroundColor: ARCADE.mint,
    borderColor: '#C5FFEB',
  },
  topScoreText: {
    color: ARCADE.bgDeep,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  topAccolade: {
    fontSize: scaleFontSize(15),
    color: ARCADE.textMuted,
    textAlign: 'center',
    fontWeight: '600',
    lineHeight: 21,
  },
  podium: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    gap: 10,
  },
  podiumPlayer: {
    flex: 1,
    gap: 8,
  },
  secondPlace: {
    borderColor: ARCADE.cyan,
  },
  thirdPlace: {
    borderColor: ARCADE.magenta,
  },
  placeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  placeTagText: {
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  playerName: {
    fontSize: scaleFontSize(18),
    fontWeight: '900',
    color: ARCADE.textPrimary,
    textAlign: 'center',
  },
  counter: {
    color: ARCADE.mint,
    fontSize: 12.5,
    fontWeight: '900',
  },
  accolade: {
    fontSize: 12.5,
    color: ARCADE.textMuted,
    textAlign: 'center',
    lineHeight: 17,
  },
  horizontalLine: {
    width: '100%',
    height: 1.5,
    backgroundColor: 'rgba(255, 215, 0, 0.35)',
    marginVertical: 2,
  },
  remainingPlayers: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    width: '100%',
    gap: 10,
  },
  remainingPlayerCard: {
    width: '48%',
    backgroundColor: ARCADE.bgCard,
    gap: 5,
  },
  rankLabel: {
    color: ARCADE.gold,
    fontSize: 11.5,
    fontWeight: '900',
  },
  counterMuted: {
    color: ARCADE.cyan,
    fontSize: 12,
    fontWeight: '800',
  },
  footerActionsWrap: {
    width: '100%',
    paddingTop: 6,
    gap: 10,
  },
  shareButton: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
  },
  shareGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  shareButtonText: {
    color: ARCADE.bgDeep,
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 16,
    borderWidth: 2,
  },
  playAgainButton: {
    backgroundColor: ARCADE.gold,
    borderColor: '#FFF3B0',
  },
  homeButton: {
    backgroundColor: ARCADE.bgCard,
    borderColor: ARCADE.cyan,
  },
  playAgainText: {
    color: ARCADE.bgDeep,
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  homeText: {
    color: ARCADE.cyan,
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  confettiContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  confetti: {
    position: 'absolute',
    width: 9,
    height: 12,
    borderRadius: 2,
  },
});

export default EndGameScreen;
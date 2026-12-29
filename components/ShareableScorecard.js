import React, { forwardRef } from 'react';
import { View, Text, StyleSheet, Share } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';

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

const formatScore = (val) =>
  Number(val || 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export const shareScorecardImage = async (viewRef, fallbackMessage = '') => {
  try {
    if (viewRef?.current) {
      const uri = await captureRef(viewRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
      });

      const canShareFile = await Sharing.isAvailableAsync();
      if (canShareFile && uri) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: 'Share TriviaDARE Scorecard',
          UTI: 'public.png',
        });
        return true;
      }
    }
  } catch (err) {
    if (__DEV__) {
      console.warn('Scorecard capture fallback to text:', err?.message || err);
    }
  }

  if (fallbackMessage) {
    await Share.share({
      message: fallbackMessage,
      title: 'Share TriviaDARE Results',
    });
    return true;
  }

  return false;
};

const ShareableScorecard = forwardRef(
  (
    {
      title = 'FINAL STANDINGS',
      packName = 'TriviaDARE',
      players = [],
      scoreUnit = 'pts',
      isMature = false,
    },
    ref
  ) => {
    const topPlayers = (Array.isArray(players) ? players : []).slice(0, 6);
    const winner = topPlayers[0];
    const runnersUp = topPlayers.slice(1);

    return (
      <View style={styles.offscreenWrap} pointerEvents="none">
        <View ref={ref} collapsable={false} style={styles.captureFrame}>
          <LinearGradient
            colors={
              isMature
                ? ['#1A0422', '#2E0A3D', ARCADE.bgDeep]
                : [ARCADE.bgDeep, ARCADE.bgSurface, '#260C57']
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.card}
          >
            {/* Top Marquee Rail */}
            <View style={styles.marqueeRail}>
              {Array.from({ length: 14 }).map((_, i) => (
                <View
                  key={`top-${i}`}
                  style={[
                    styles.bulb,
                    { backgroundColor: MARQUEE_COLORS[i % MARQUEE_COLORS.length] },
                  ]}
                />
              ))}
            </View>

            {/* Brand & Mode Header */}
            <View style={styles.header}>
              <Text style={styles.brandTitle}>
                Trivia<Text style={{ color: ARCADE.gold }}>DARE</Text>
              </Text>
              <View style={styles.pillRow}>
                <View style={[styles.pill, isMature && styles.pillMature]}>
                  <Text style={[styles.pillText, isMature && { color: '#FF9AC9' }]}>
                    {title}
                  </Text>
                </View>
                {Boolean(packName) && (
                  <View style={styles.packPill}>
                    <Text style={styles.packPillText} numberOfLines={1}>
                      {String(packName).toUpperCase()}
                    </Text>
                  </View>
                )}
              </View>
            </View>

            {/* Champion Spotlight */}
            {winner && (
              <LinearGradient
                colors={
                  isMature
                    ? [ARCADE.magenta, '#831843']
                    : [ARCADE.gold, ARCADE.amber]
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.winnerBox}
              >
                <View style={styles.winnerBadge}>
                  <Ionicons
                    name={isMature ? 'flame' : 'trophy'}
                    size={14}
                    color={ARCADE.gold}
                  />
                  <Text style={styles.winnerBadgeText}>
                    {isMature ? 'AFTER-HOURS #1' : 'CHAMPION'}
                  </Text>
                </View>

                <Text
                  style={[styles.winnerName, isMature && { color: '#FFFFFF' }]}
                  numberOfLines={1}
                >
                  {winner.name}
                </Text>

                <Text
                  style={[styles.winnerScore, isMature && { color: ARCADE.gold }]}
                >
                  {formatScore(winner.score)} {scoreUnit}
                </Text>

                {Boolean(winner.accolade) && (
                  <Text
                    style={[
                      styles.winnerAccolade,
                      isMature && { color: 'rgba(255,255,255,0.92)' },
                    ]}
                    numberOfLines={2}
                  >
                    {winner.accolade}
                  </Text>
                )}
              </LinearGradient>
            )}

            {/* Runners-Up List */}
            {runnersUp.length > 0 && (
              <View style={styles.rosterList}>
                {runnersUp.map((p, idx) => (
                  <View key={`${p.name}-${idx}`} style={styles.rosterRow}>
                    <View style={styles.rankBadge}>
                      <Text style={styles.rankText}>#{idx + 2}</Text>
                    </View>
                    <View style={styles.rosterInfo}>
                      <Text style={styles.rosterName} numberOfLines={1}>
                        {p.name}
                      </Text>
                      {Boolean(p.accolade) && (
                        <Text style={styles.rosterAccolade} numberOfLines={1}>
                          {p.accolade}
                        </Text>
                      )}
                    </View>
                    <Text style={styles.rosterScore}>
                      {formatScore(p.score)} {scoreUnit}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* Footer */}
            <View style={styles.footer}>
              <Text style={styles.footerTag}>PLAY TRIVIADARE • iOS &amp; ANDROID</Text>
            </View>

            {/* Bottom Marquee Rail */}
            <View style={styles.marqueeRail}>
              {Array.from({ length: 14 }).map((_, i) => (
                <View
                  key={`bot-${i}`}
                  style={[
                    styles.bulb,
                    { backgroundColor: MARQUEE_COLORS[(i + 2) % MARQUEE_COLORS.length] },
                  ]}
                />
              ))}
            </View>
          </LinearGradient>
        </View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  offscreenWrap: {
    position: 'absolute',
    left: -9999,
    top: 0,
    opacity: 1,
  },
  captureFrame: {
    width: 380,
    backgroundColor: ARCADE.bgDeep,
  },
  card: {
    padding: 18,
    borderWidth: 3,
    borderColor: ARCADE.gold,
    borderRadius: 24,
    gap: 14,
  },
  marqueeRail: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: ARCADE.bgCard,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.35)',
  },
  bulb: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  header: {
    alignItems: 'center',
    gap: 8,
  },
  brandTitle: {
    fontSize: 30,
    fontWeight: '900',
    color: ARCADE.textPrimary,
    letterSpacing: 1,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  pill: {
    backgroundColor: ARCADE.bgCard,
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  pillMature: {
    borderColor: ARCADE.magenta,
    backgroundColor: 'rgba(255, 46, 147, 0.18)',
  },
  pillText: {
    color: ARCADE.cyan,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  packPill: {
    backgroundColor: 'rgba(255, 215, 0, 0.14)',
    borderWidth: 1.5,
    borderColor: ARCADE.gold,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    maxWidth: 200,
  },
  packPillText: {
    color: ARCADE.gold,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  winnerBox: {
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 4,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  winnerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: ARCADE.bgDeep,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 4,
  },
  winnerBadgeText: {
    color: ARCADE.gold,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  winnerName: {
    fontSize: 28,
    fontWeight: '900',
    color: ARCADE.bgDeep,
    textAlign: 'center',
  },
  winnerScore: {
    fontSize: 20,
    fontWeight: '900',
    color: ARCADE.bgSurface,
  },
  winnerAccolade: {
    fontSize: 12.5,
    fontWeight: '700',
    color: ARCADE.bgDeep,
    textAlign: 'center',
    marginTop: 4,
  },
  rosterList: {
    gap: 8,
  },
  rosterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ARCADE.bgCard,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.3)',
    gap: 10,
  },
  rankBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: ARCADE.bgElevated,
    borderWidth: 1,
    borderColor: ARCADE.cyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: {
    color: ARCADE.cyan,
    fontSize: 13,
    fontWeight: '900',
  },
  rosterInfo: {
    flex: 1,
  },
  rosterName: {
    color: ARCADE.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  rosterAccolade: {
    color: ARCADE.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  rosterScore: {
    color: ARCADE.mint,
    fontSize: 15,
    fontWeight: '900',
  },
  footer: {
    alignItems: 'center',
    paddingTop: 4,
  },
  footerTag: {
    color: ARCADE.textMuted,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
});

export default ShareableScorecard;

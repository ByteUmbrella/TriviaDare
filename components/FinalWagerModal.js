import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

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

const FinalWagerModal = ({
  visible,
  playerName = 'Player',
  currentScore = 0,
  onConfirmWager,
}) => {
  const maxWager = Math.floor((Number(currentScore) || 0) * 0.5);
  const [wager, setWager] = useState(0);

  useEffect(() => {
    if (visible) {
      // Default to 25% so it feels exciting right away
      setWager(Math.floor(maxWager * 0.5));
    }
  }, [visible, maxWager]);

  const setPercentage = (pct) => {
    setWager(Math.floor((Number(currentScore) || 0) * pct));
  };

  const adjustWager = (delta) => {
    setWager((prev) => Math.max(0, Math.min(maxWager, prev + delta)));
  };

  if (!visible) return null;

  const isZero = wager === 0;
  const isQuarter = wager === Math.floor(currentScore * 0.25) && maxWager > 0;
  const isMax = wager === maxWager && maxWager > 0;

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.card}>
          <LinearGradient
            colors={[ARCADE.gold, ARCADE.magenta, ARCADE.cyan]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.accentBar}
          />

          <View style={styles.badge}>
            <Ionicons name="flame" size={14} color={ARCADE.gold} />
            <Text style={styles.badgeText}>FINAL ROUND • HIGH STAKES</Text>
          </View>

          <Text style={styles.playerName} numberOfLines={1}>
            {playerName}
          </Text>
          <Text style={styles.subtitle}>
            Current Score: <Text style={styles.scoreHighlight}>{currentScore} pts</Text>
          </Text>

          <View style={styles.wagerDisplay}>
            <Text style={styles.wagerLabel}>YOUR WAGER</Text>
            <View style={styles.stepperRow}>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => adjustWager(-10)}
                activeOpacity={0.75}
              >
                <Ionicons name="remove" size={20} color={ARCADE.cyan} />
              </TouchableOpacity>

              <Text style={styles.wagerAmount}>{wager}</Text>

              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => adjustWager(10)}
                activeOpacity={0.75}
              >
                <Ionicons name="add" size={20} color={ARCADE.cyan} />
              </TouchableOpacity>
            </View>
            <Text style={styles.maxHint}>Max wager: {maxWager} pts (50%)</Text>
          </View>

          <View style={styles.presetRow}>
            <TouchableOpacity
              style={[styles.presetBtn, isZero && styles.presetBtnActive]}
              onPress={() => setPercentage(0)}
            >
              <Text style={[styles.presetText, isZero && styles.presetTextActive]}>
                0% SAFE
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.presetBtn, isQuarter && styles.presetBtnActive]}
              onPress={() => setPercentage(0.25)}
            >
              <Text style={[styles.presetText, isQuarter && styles.presetTextActive]}>
                25%
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.presetBtn, isMax && styles.presetBtnMax]}
              onPress={() => setPercentage(0.5)}
            >
              <Text style={[styles.presetText, isMax && styles.presetTextMax]}>
                50% MAX
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.stakesRow}>
            <View style={styles.stakeBox}>
              <Text style={styles.stakeWinLabel}>IF CORRECT</Text>
              <Text style={styles.stakeWinVal}>+{wager} bonus</Text>
            </View>
            <View style={styles.stakeBox}>
              <Text style={styles.stakeLoseLabel}>IF WRONG</Text>
              <Text style={styles.stakeLoseVal}>-{wager} pts</Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.lockInBtn}
            onPress={() => onConfirmWager?.(wager)}
            activeOpacity={0.85}
          >
            <Ionicons name="lock-closed" size={16} color={ARCADE.bgDeep} />
            <Text style={styles.lockInText}>
              {wager > 0 ? `LOCK IN ${wager} PTS & PLAY` : 'PLAY SAFE (NO WAGER)'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 4, 28, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: ARCADE.bgSurface,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: ARCADE.gold,
    padding: 20,
    alignItems: 'center',
    overflow: 'hidden',
    gap: 12,
    ...Platform.select({
      ios: {
        shadowColor: ARCADE.gold,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.4,
        shadowRadius: 14,
      },
      android: { elevation: 10 },
    }),
  },
  accentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ARCADE.bgElevated,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: ARCADE.magenta,
    marginTop: 4,
  },
  badgeText: {
    color: ARCADE.gold,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  playerName: {
    color: ARCADE.textPrimary,
    fontSize: 24,
    fontWeight: '900',
    textAlign: 'center',
  },
  subtitle: {
    color: ARCADE.textMuted,
    fontSize: 14,
    fontWeight: '700',
    marginTop: -6,
  },
  scoreHighlight: {
    color: ARCADE.cyan,
    fontWeight: '900',
  },
  wagerDisplay: {
    width: '100%',
    backgroundColor: ARCADE.bgCard,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 215, 0, 0.45)',
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 6,
  },
  wagerLabel: {
    color: ARCADE.textMuted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 8,
  },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: ARCADE.bgElevated,
    borderWidth: 1.5,
    borderColor: ARCADE.cyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wagerAmount: {
    color: ARCADE.gold,
    fontSize: 38,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  maxHint: {
    color: ARCADE.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  presetRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
  },
  presetBtn: {
    flex: 1,
    backgroundColor: ARCADE.bgCard,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.35)',
  },
  presetBtnActive: {
    backgroundColor: ARCADE.bgElevated,
    borderColor: ARCADE.cyan,
  },
  presetBtnMax: {
    backgroundColor: 'rgba(255, 46, 147, 0.22)',
    borderColor: ARCADE.magenta,
  },
  presetText: {
    color: ARCADE.textMuted,
    fontSize: 12,
    fontWeight: '800',
  },
  presetTextActive: {
    color: ARCADE.cyan,
  },
  presetTextMax: {
    color: ARCADE.magenta,
  },
  stakesRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
  },
  stakeBox: {
    flex: 1,
    backgroundColor: ARCADE.bgDeep,
    borderRadius: 12,
    paddingVertical: 9,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: ARCADE.bgElevated,
  },
  stakeWinLabel: {
    color: ARCADE.textMuted,
    fontSize: 10,
    fontWeight: '800',
  },
  stakeWinVal: {
    color: ARCADE.mint,
    fontSize: 14,
    fontWeight: '900',
    marginTop: 2,
  },
  stakeLoseLabel: {
    color: ARCADE.textMuted,
    fontSize: 10,
    fontWeight: '800',
  },
  stakeLoseVal: {
    color: ARCADE.magenta,
    fontSize: 14,
    fontWeight: '900',
    marginTop: 2,
  },
  lockInBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: ARCADE.gold,
    borderRadius: 16,
    paddingVertical: 14,
    marginTop: 4,
  },
  lockInText: {
    color: ARCADE.bgDeep,
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
});

export default FinalWagerModal;

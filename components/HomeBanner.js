import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { ref, onValue } from 'firebase/database';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { database } from '../config/firebaseConfig';

const DISMISSED_KEY = '@triviadare_dismissed_banner_id';

const STYLES_MAP = {
  gold: { border: '#FFD700', bg: 'rgba(255, 215, 0, 0.14)', accent: '#FFD700', icon: 'sparkles' },
  cyan: { border: '#00E5FF', bg: 'rgba(0, 229, 255, 0.14)', accent: '#00E5FF', icon: 'megaphone' },
  magenta: { border: '#FF2E93', bg: 'rgba(255, 46, 147, 0.16)', accent: '#FF2E93', icon: 'flame' },
};

const HomeBanner = () => {
  const [banner, setBanner] = useState(null);
  const [dismissedId, setDismissedId] = useState(null);

  useEffect(() => {
    AsyncStorage.getItem(DISMISSED_KEY)
      .then((id) => {
        if (id) setDismissedId(id);
      })
      .catch(() => {});

    const bannerRef = ref(database, 'system/config/banner');
    const unsub = onValue(
      bannerRef,
      (snap) => {
        setBanner(snap.exists() ? snap.val() : null);
      },
      () => {}
    );

    return () => unsub();
  }, []);

  if (!banner?.enabled || (!banner.title && !banner.body) || banner.id === dismissedId) {
    return null;
  }

  const theme = STYLES_MAP[banner.style] || STYLES_MAP.gold;

  const handleDismiss = () => {
    setDismissedId(banner.id);
    if (banner.id) {
      AsyncStorage.setItem(DISMISSED_KEY, banner.id).catch(() => {});
    }
  };

  return (
    <View style={[styles.wrap, { borderColor: theme.border, backgroundColor: theme.bg }]}>
      <Ionicons name={theme.icon} size={18} color={theme.accent} style={styles.icon} />
      <View style={styles.copy}>
        {Boolean(banner.title) && (
          <Text style={[styles.title, { color: theme.accent }]} numberOfLines={1}>
            {banner.title}
          </Text>
        )}
        {Boolean(banner.body) && (
          <Text style={styles.body} numberOfLines={2}>
            {banner.body}
          </Text>
        )}
      </View>
      <TouchableOpacity
        onPress={handleDismiss}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        style={styles.closeBtn}
      >
        <Ionicons name="close" size={16} color="#C4B5FD" />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginHorizontal: 16,
    marginTop: 8,
    gap: 10,
    zIndex: 4,
  },
  icon: { flexShrink: 0 },
  copy: { flex: 1 },
  title: { fontSize: 13, fontWeight: '900', letterSpacing: 0.3 },
  body: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '600', marginTop: 1, lineHeight: 15 },
  closeBtn: { padding: 4 },
});

export default HomeBanner;

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const PROMO_STORAGE_KEY = '@trivia_dare_promo_codes';
const PACK_VISIBILITY_KEY = '@trivia_dare_pack_visibility';
const REDEEM_PROMO_URL =
  'https://us-central1-triviadare-92612.cloudfunctions.net/redeemPromoCode';

const PRODUCT_IDS = {
  PACK_HARRYPOTTER: Platform.select({ ios: 'HarryPotter1', android: 'harrypotter1' }),
  PACK_MARVELCINAMATICUNIVERSE: Platform.select({
    ios: 'MarvelCinematicUniverse1',
    android: 'marvelcinamaticuniverse1',
  }),
  PACK_STARWARS: Platform.select({ ios: 'StarWars1', android: 'starwars1' }),
  PACK_DISNEYANIMATEDMOVIES: Platform.select({
    ios: 'DisneyAnimatedMovies1',
    android: 'disneyanimatedmovies1',
  }),
  PACK_THELORDOFTHERINGS: Platform.select({
    ios: 'TheLordOfTheRings1',
    android: 'thelordoftherings1',
  }),
  PACK_PIXAR: Platform.select({ ios: 'Pixar1', android: 'pixar1' }),
  PACK_FRIENDS: Platform.select({ ios: 'Friends1', android: 'friends1' }),
  PACK_VIDEOGAMES: Platform.select({ ios: 'VideoGames1', android: 'videogames1' }),
  PACK_HOWIMETYOURMOTHER: Platform.select({
    ios: 'HowIMetYourMother1',
    android: 'howimetyourmother1',
  }),
  PACK_THEOFFICE: Platform.select({ ios: 'TheOffice1', android: 'theoffice1' }),
  PACK_THEMEPARK: Platform.select({ ios: 'ThemePark1', android: 'themepark1' }),
  PACK_ANIME: Platform.select({ ios: 'Anime1', android: 'anime1' }),
  PACK_AREYOUSMARTERTHANA6THGRADER: Platform.select({
    ios: 'AreYouSmarter1',
    android: 'areyousmarter1',
  }),
  PACK_HHNORLANDO: Platform.select({ ios: 'HnnOrlando1', android: 'hnnorlando1' }),
  PACK_TAYLORSWIFT: Platform.select({ ios: 'TaylorSwift1', android: 'taylorswift1' }),
  PACK_STUDIOGHIBLI: Platform.select({ ios: 'StudioGhibli1', android: 'studioghibli1' }),
  EVERYTHING_BUNDLE: Platform.select({ ios: 'EverythingBundle1', android: 'everythingbundle1' }),
  DARES_SPICY: Platform.select({ ios: 'DarePack3', android: 'darepack2' }),
  DARES_HOUSEPARTY: Platform.select({ ios: 'DarePack2', android: 'darepack3' }),
  DARES_COUPLES: Platform.select({ ios: 'DarePack1', android: 'darepack1' }),
  DARES_BAR: Platform.select({ ios: 'DarePack4', android: 'darepack4' }),
};

// Kept for the PIN-gated (5639) lookup modal; server redemption uses RTDB promoCodes via Cloud Functions.
const PROMO_CODES = {
  [PRODUCT_IDS.PACK_HARRYPOTTER]: {
    standardCode: 'VOLD20', standardMaxUses: 20, alwaysCode: 'HPOTTER',
    packName: 'Harry Potter Pack', packType: 'trivia',
  },
  [PRODUCT_IDS.PACK_MARVELCINAMATICUNIVERSE]: {
    standardCode: 'CAPT10', standardMaxUses: 10, alwaysCode: 'AVENGERSASSEMBLE',
    packName: 'Marvel Cinematic Universe Pack', packType: 'trivia',
  },
  [PRODUCT_IDS.PACK_STARWARS]: {
    standardCode: 'JEDI25', standardMaxUses: 25, alwaysCode: 'FORCE',
    packName: 'Star Wars Pack', packType: 'trivia',
  },
  [PRODUCT_IDS.PACK_DISNEYANIMATEDMOVIES]: {
    standardCode: 'DISNEY30', standardMaxUses: 30, alwaysCode: 'MAGIC',
    packName: 'Disney Animated Movies Pack', packType: 'trivia',
  },
  [PRODUCT_IDS.PACK_THELORDOFTHERINGS]: {
    standardCode: 'LOTR15', standardMaxUses: 15, alwaysCode: 'GANDALF',
    packName: 'The Lord of the Rings Pack', packType: 'trivia',
  },
  [PRODUCT_IDS.PACK_PIXAR]: {
    standardCode: 'PIXAR40', standardMaxUses: 40, alwaysCode: 'TOYSTORY',
    packName: 'Pixar Pack', packType: 'trivia',
  },
  [PRODUCT_IDS.PACK_FRIENDS]: {
    standardCode: 'FRIENDS35', standardMaxUses: 35, alwaysCode: 'CENTRAL',
    packName: 'Friends Pack', packType: 'trivia',
  },
  [PRODUCT_IDS.PACK_VIDEOGAMES]: {
    standardCode: 'GAMER20', standardMaxUses: 20, alwaysCode: 'PLAYER1',
    packName: 'Video Games Pack', packType: 'trivia',
  },
  [PRODUCT_IDS.PACK_HOWIMETYOURMOTHER]: {
    standardCode: 'HIMYM25', standardMaxUses: 25, alwaysCode: 'LEGENDARY',
    packName: 'How I Met Your Mother Pack', packType: 'trivia',
  },
  [PRODUCT_IDS.PACK_THEOFFICE]: {
    standardCode: 'DUNDER10', standardMaxUses: 10, alwaysCode: 'SCRANTON',
    packName: 'The Office Pack', packType: 'trivia',
  },
  [PRODUCT_IDS.PACK_THEMEPARK]: {
    standardCode: 'PERK20', standardMaxUses: 10, alwaysCode: 'RIDES',
    packName: 'Theme Park Pack', packType: 'trivia',
  },
  [PRODUCT_IDS.PACK_ANIME]: {
    standardCode: 'JUPITER', standardMaxUses: 50, alwaysCode: 'OTAKU',
    packName: 'Anime Pack', packType: 'trivia',
  },
  [PRODUCT_IDS.PACK_AREYOUSMARTERTHANA6THGRADER]: {
    standardCode: 'SMART10', standardMaxUses: 15, alwaysCode: 'GENIUS',
    packName: 'Are You Smarter Than A 6th Grader Pack', packType: 'trivia',
  },
  [PRODUCT_IDS.PACK_HHNORLANDO]: {
    standardCode: 'SCARY20', standardMaxUses: 25, alwaysCode: 'HORROR',
    packName: 'Halloween Horror Nights Orlando Pack', packType: 'trivia',
  },
  [PRODUCT_IDS.PACK_TAYLORSWIFT]: {
    standardCode: 'SWIFT30', standardMaxUses: 50, alwaysCode: 'SWIFTIE',
    packName: 'Taylor Swift Pack', packType: 'trivia',
  },
  [PRODUCT_IDS.PACK_STUDIOGHIBLI]: {
    standardCode: 'GHIBLI15', standardMaxUses: 20, alwaysCode: 'TOTORO',
    packName: 'Studio Ghibli Pack', packType: 'trivia',
  },
  [PRODUCT_IDS.DARES_SPICY]: {
    standardCode: 'SPICY20', standardMaxUses: 20, alwaysCode: 'HOT',
    packName: 'Spicy Dares Pack', packType: 'dares',
  },
  [PRODUCT_IDS.DARES_HOUSEPARTY]: {
    standardCode: 'PARTY25', standardMaxUses: 25, alwaysCode: 'LEGEND',
    packName: 'House Party Dares Pack', packType: 'dares',
  },
  [PRODUCT_IDS.DARES_COUPLES]: {
    standardCode: 'LOVE15', standardMaxUses: 15, alwaysCode: 'ROMANCE',
    packName: 'Couples Dares Pack', packType: 'dares',
  },
  [PRODUCT_IDS.DARES_BAR]: {
    standardCode: 'BAR30', standardMaxUses: 30, alwaysCode: 'DRINKS',
    packName: 'Bar Dares Pack', packType: 'dares',
  },
  [PRODUCT_IDS.EVERYTHING_BUNDLE]: {
    standardCode: 'BUNDLE100', standardMaxUses: 10, alwaysCode: 'EVERYTHING',
    packName: 'Everything Bundle', packType: 'bundle',
  },
};

class PromoCodeManager {
  async getPromoData() {
    try {
      const data = await AsyncStorage.getItem(PROMO_STORAGE_KEY);
      return data ? JSON.parse(data) : {};
    } catch (error) {
      console.error('Error getting promo data:', error);
      return {};
    }
  }

  async savePromoData(data) {
    try {
      await AsyncStorage.setItem(PROMO_STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (error) {
      console.error('Error saving promo data:', error);
      return false;
    }
  }

  async getPackVisibility() {
    try {
      const data = await AsyncStorage.getItem(PACK_VISIBILITY_KEY);
      return data ? JSON.parse(data) : {};
    } catch (error) {
      console.error('Error getting pack visibility:', error);
      return {};
    }
  }

  async savePackVisibility(data) {
    try {
      await AsyncStorage.setItem(PACK_VISIBILITY_KEY, JSON.stringify(data));
      return true;
    } catch (error) {
      console.error('Error saving pack visibility:', error);
      return false;
    }
  }

  validatePromoCode(inputCode) {
    if (!inputCode || typeof inputCode !== 'string') {
      return { isValid: false, error: 'Please enter a promo code' };
    }
    const trimmedCode = inputCode.trim();
    if (trimmedCode.length < 3) return { isValid: false, error: 'Promo code too short' };
    if (trimmedCode.length > 20) return { isValid: false, error: 'Promo code too long' };
    if (!/^[A-Z0-9_-]+$/i.test(trimmedCode)) {
      return { isValid: false, error: 'Invalid characters in promo code' };
    }
    return { isValid: true, code: trimmedCode.toUpperCase() };
  }

  async redeemPromoCode(inputCode, authUser) {
    const validation = this.validatePromoCode(inputCode);
    if (!validation.isValid) {
      return { success: false, error: validation.error };
    }

    if (!authUser || authUser.isAnonymous || typeof authUser.getIdToken !== 'function') {
      return {
        success: false,
        error: 'Sign in to your account to redeem promo codes.',
      };
    }

    try {
      const idToken = await authUser.getIdToken();
      const res = await fetch(REDEEM_PROMO_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ code: validation.code }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        return { success: false, error: data.error || 'Invalid or expired promo code.' };
      }

      const promoData = await this.getPromoData();
      promoData[data.productId || data.packId] = {
        unlockedAt: Date.now(),
        codeUsed: data.code || validation.code,
        codeType: data.codeType || 'standard',
        packName: data.packName || data.packId,
        packType: data.packType || 'trivia',
      };
      await this.savePromoData(promoData);
      await this.setPackVisibility(data.productId || data.packId, true);

      return data;
    } catch (err) {
      return { success: false, error: err?.message || 'Network error redeeming code.' };
    }
  }

  getPromoCodesForLookup(isUnlockedByPin) {
    if (!isUnlockedByPin) return [];
    return Object.entries(PROMO_CODES).map(([productId, cfg]) => ({
      productId,
      packName: cfg.packName,
      packType: cfg.packType,
      standardCode: cfg.standardCode,
      standardMaxUses: cfg.standardMaxUses,
      alwaysCode: cfg.alwaysCode,
    }));
  }

  async fetchLivePromoCodesForLookup(isUnlockedByPin, dbInstance, getFn, refFn) {
    if (!isUnlockedByPin) return [];
    try {
      if (dbInstance && getFn && refFn) {
        const snap = await getFn(refFn(dbInstance, 'promoCodes'));
        if (snap.exists()) {
          const val = snap.val() || {};
          return Object.entries(val).map(([code, cfg]) => ({
            productId: code,
            packName: `${cfg.packName || cfg.packId} (${code})`,
            packType: cfg.packType || 'trivia',
            standardCode:
              cfg.codeType === 'standard'
                ? `${code} (${cfg.usedCount || 0}/${cfg.maxUses || 0})`
                : '-',
            standardMaxUses: cfg.maxUses || 0,
            alwaysCode:
              cfg.codeType === 'always'
                ? code
                : cfg.active === false
                  ? 'DISABLED'
                  : '-',
          }));
        }
      }
    } catch {
      // Non-admin accounts fall back to bundled lookup list
    }
    return this.getPromoCodesForLookup(true);
  }

  async setPackVisibility(productId, isVisible) {
    try {
      const visibilityData = await this.getPackVisibility();
      visibilityData[productId] = isVisible;
      return await this.savePackVisibility(visibilityData);
    } catch (error) {
      console.error('Error setting pack visibility:', error);
      return false;
    }
  }

  async resetPromoData() {
    try {
      await AsyncStorage.multiRemove([PROMO_STORAGE_KEY, PACK_VISIBILITY_KEY]);
      return true;
    } catch (error) {
      console.error('Error resetting promo data:', error);
      return false;
    }
  }

  async getPromoUnlockStatus() {
    const promoData = await this.getPromoData();
    const visibilityData = await this.getPackVisibility();
    const unlockedProducts = Object.entries(promoData)
      .filter(([, v]) => v && v.unlockedAt)
      .map(([productId, v]) => ({ productId, ...v }));
    return { unlockedProducts, visibilityData };
  }
}

export default new PromoCodeManager();
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync as expoSetAudioModeAsync } from 'expo-audio';

const STORAGE_KEYS = {
  AUDIO_VOLUME: '@triviaDare_audioVolume',
  IS_MUTED: '@triviaDare_isMuted',
  SCREEN_MUTE_STATES: '@triviaDare_screenMuteStates',
};

const DEFAULT_MASTER_VOLUME = 0.6;

const INTERRUPTION_MODE_IOS = {
  MIX_WITH_OTHERS: 0,
  DO_NOT_MIX: 1,
  DUCK_OTHERS: 2,
};

const INTERRUPTION_MODE_ANDROID = {
  DO_NOT_MIX: 1,
  DUCK_OTHERS: 2,
};

const mapIosInterruptionMode = (mode) => {
  if (mode === INTERRUPTION_MODE_IOS.DO_NOT_MIX) return 'doNotMix';
  if (mode === INTERRUPTION_MODE_IOS.DUCK_OTHERS) return 'duckOthers';
  return 'mixWithOthers';
};

const mapAndroidInterruptionMode = (mode) => {
  if (mode === INTERRUPTION_MODE_ANDROID.DO_NOT_MIX) return 'doNotMix';
  return 'duckOthers';
};

const clampVolume = (value, fallback = 1.0) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
};

const toMillis = (seconds, fallback = 0) => {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return fallback;
  return Math.max(0, Math.round(seconds * 1000));
};

const safeSeekSeconds = async (player, seconds) => {
  if (!player || typeof player.seekTo !== 'function') return;
  try {
    await player.seekTo(Math.max(0, seconds));
  } catch {
    // Ignore seek races during replay/stop/teardown
  }
};

// Shared persisted audio preferences synced with Settings.js
let cachedPrefs = {
  loaded: false,
  masterVolume: DEFAULT_MASTER_VOLUME,
  isMuted: false,
  screenMuteStates: {},
};

const activeSounds = new Set();

const loadPersistedAudioPrefs = async (forceRefresh = false) => {
  if (cachedPrefs.loaded && !forceRefresh) return cachedPrefs;
  try {
    const entries = await AsyncStorage.multiGet([
      STORAGE_KEYS.AUDIO_VOLUME,
      STORAGE_KEYS.IS_MUTED,
      STORAGE_KEYS.SCREEN_MUTE_STATES,
    ]);
    const map = Object.fromEntries(entries);

    const parsedVolume =
      map[STORAGE_KEYS.AUDIO_VOLUME] !== null
        ? parseFloat(map[STORAGE_KEYS.AUDIO_VOLUME])
        : DEFAULT_MASTER_VOLUME;

    let parsedScreenMutes = {};
    if (map[STORAGE_KEYS.SCREEN_MUTE_STATES]) {
      try {
        const obj = JSON.parse(map[STORAGE_KEYS.SCREEN_MUTE_STATES]);
        if (obj && typeof obj === 'object') {
          parsedScreenMutes = obj;
        }
      } catch {
        parsedScreenMutes = {};
      }
    }

    cachedPrefs = {
      loaded: true,
      masterVolume: clampVolume(parsedVolume, DEFAULT_MASTER_VOLUME),
      isMuted:
        map[STORAGE_KEYS.IS_MUTED] === 'true' ||
        map[STORAGE_KEYS.IS_MUTED] === '1',
      screenMuteStates: parsedScreenMutes,
    };
  } catch {
    cachedPrefs = {
      ...cachedPrefs,
      loaded: true,
    };
  }
  return cachedPrefs;
};

const applyPrefsToAllActiveSounds = () => {
  activeSounds.forEach((soundInstance) => {
    soundInstance._syncEffectiveVolume();
  });
};

export class Sound {
  constructor() {
    this._player = null;
    this._subscription = null;
    this._loaded = false;
    this._isPlaying = false;
    this._isLooping = false;
    this._volume = 1.0; // Per-sound relative volume (0..1)
    this._screenKey = null;
    this._ignoreGlobalMute = false;
    this._positionMillis = 0;
    this._durationMillis = 0;
    this._onPlaybackStatusUpdate = null;
    this._loadGeneration = 0;
  }

  _computeEffectiveVolume() {
    if (this._ignoreGlobalMute) {
      return clampVolume(this._volume, 1.0);
    }
    if (cachedPrefs.isMuted) {
      return 0;
    }
    if (this._screenKey && cachedPrefs.screenMuteStates?.[this._screenKey]) {
      return 0;
    }
    return clampVolume(this._volume * cachedPrefs.masterVolume, 0);
  }

  _syncEffectiveVolume() {
    if (this._player) {
      try {
        this._player.volume = this._computeEffectiveVolume();
      } catch {
        // Ignore if native player is already released
      }
    }
  }

  _buildStatus(extra = {}) {
    const player = this._player;
    const positionMillis =
      player && typeof player.currentTime === 'number'
        ? toMillis(player.currentTime, this._positionMillis)
        : this._positionMillis;
    const durationMillis =
      player && typeof player.duration === 'number'
        ? toMillis(player.duration, this._durationMillis)
        : this._durationMillis;

    return {
      isLoaded: this._loaded,
      isPlaying: player ? Boolean(player.playing) : this._isPlaying,
      isLooping: this._isLooping,
      volume: this._volume,
      effectiveVolume: this._computeEffectiveVolume(),
      positionMillis,
      durationMillis,
      didJustFinish: false,
      ...extra,
    };
  }

  _emitStatus(extra = {}) {
    if (typeof this._onPlaybackStatusUpdate === 'function') {
      this._onPlaybackStatusUpdate(this._buildStatus(extra));
    }
  }

  setOnPlaybackStatusUpdate(cb) {
    this._onPlaybackStatusUpdate = cb;
  }

  setScreenContext(screenKey) {
    this._screenKey = screenKey || null;
    this._syncEffectiveVolume();
  }

  async loadAsync(source, initialStatus = {}, _downloadFirst = true) {
    const generation = ++this._loadGeneration;

    if (this._player) {
      await this.unloadAsync();
    }

    await loadPersistedAudioPrefs();

    // Abort if a newer loadAsync or unloadAsync occurred while awaiting storage
    if (generation !== this._loadGeneration) {
      return this._buildStatus();
    }

    const player = createAudioPlayer(source);
    this._player = player;
    this._loaded = true;
    this._isLooping = Boolean(initialStatus?.isLooping);
    this._volume = clampVolume(initialStatus?.volume, 1.0);
    if (initialStatus?.screenKey !== undefined) {
      this._screenKey = initialStatus.screenKey || null;
    }
    this._ignoreGlobalMute = Boolean(initialStatus?.ignoreGlobalMute);

    player.loop = this._isLooping;
    player.volume = this._computeEffectiveVolume();
    activeSounds.add(this);

    if (typeof player.addListener === 'function') {
      this._subscription = player.addListener('playbackStatusUpdate', (nativeStatus) => {
        this._isPlaying = Boolean(nativeStatus?.playing);
        if (typeof nativeStatus?.currentTime === 'number') {
          this._positionMillis = toMillis(nativeStatus.currentTime, this._positionMillis);
        }
        if (typeof nativeStatus?.duration === 'number') {
          this._durationMillis = toMillis(nativeStatus.duration, this._durationMillis);
        }
        this._emitStatus({
          isLoaded: nativeStatus?.isLoaded ?? this._loaded,
          isPlaying: this._isPlaying,
          didJustFinish: Boolean(nativeStatus?.didJustFinish),
        });
      });
    }

    if (initialStatus?.shouldPlay) {
      player.play();
      this._isPlaying = true;
    }

    const status = this._buildStatus();
    this._emitStatus(status);
    return status;
  }

  async playAsync() {
    if (!this._player) return this._buildStatus();
    await loadPersistedAudioPrefs();
    this._syncEffectiveVolume();
    this._player.play();
    this._isPlaying = true;
    const status = this._buildStatus({ isPlaying: true });
    this._emitStatus(status);
    return status;
  }

  async replayAsync() {
    if (!this._player) return this._buildStatus();
    await loadPersistedAudioPrefs();
    this._syncEffectiveVolume();
    await safeSeekSeconds(this._player, 0);
    this._positionMillis = 0;
    this._player.play();
    this._isPlaying = true;
    const status = this._buildStatus({ isPlaying: true, positionMillis: 0 });
    this._emitStatus(status);
    return status;
  }

  async pauseAsync() {
    if (!this._player) return this._buildStatus();
    this._player.pause();
    this._isPlaying = false;
    const status = this._buildStatus({ isPlaying: false });
    this._emitStatus(status);
    return status;
  }

  async stopAsync() {
    if (!this._player) return this._buildStatus();
    this._player.pause();
    await safeSeekSeconds(this._player, 0);
    this._isPlaying = false;
    this._positionMillis = 0;
    const status = this._buildStatus({ isPlaying: false, positionMillis: 0 });
    this._emitStatus(status);
    return status;
  }

  async setPositionAsync(positionMillis) {
    if (!this._player || typeof positionMillis !== 'number' || !Number.isFinite(positionMillis)) {
      return this._buildStatus();
    }
    const clamped = Math.max(0, positionMillis);
    await safeSeekSeconds(this._player, clamped / 1000);
    this._positionMillis = clamped;
    return this._buildStatus({ positionMillis: clamped });
  }

  async unloadAsync() {
    this._loadGeneration += 1;
    activeSounds.delete(this);

    try {
      if (this._subscription && typeof this._subscription.remove === 'function') {
        this._subscription.remove();
      }
      if (this._player) {
        this._player.pause();
        if (typeof this._player.remove === 'function') {
          this._player.remove();
        } else if (typeof this._player.release === 'function') {
          this._player.release();
        }
      }
    } catch {
      // Ignore cleanup errors on already-released players
    } finally {
      this._subscription = null;
      this._player = null;
      this._loaded = false;
      this._isPlaying = false;
      this._positionMillis = 0;
      this._durationMillis = 0;
      this._onPlaybackStatusUpdate = null;
    }

    return {
      isLoaded: false,
      isPlaying: false,
      didJustFinish: false,
    };
  }

  async setVolumeAsync(volume) {
    if (typeof volume === 'number' && Number.isFinite(volume)) {
      this._volume = clampVolume(volume, this._volume);
      this._syncEffectiveVolume();
    }
    return this._buildStatus();
  }

  async setIsLoopingAsync(isLooping) {
    this._isLooping = Boolean(isLooping);
    if (this._player) {
      this._player.loop = this._isLooping;
    }
    return this._buildStatus();
  }

  async getStatusAsync() {
    return this._buildStatus();
  }

  static async createAsync(
    source,
    initialStatus = {},
    onPlaybackStatusUpdate = null,
    downloadFirst = true
  ) {
    const sound = new Sound();
    if (typeof onPlaybackStatusUpdate === 'function') {
      sound.setOnPlaybackStatusUpdate(onPlaybackStatusUpdate);
    }
    const status = await sound.loadAsync(source, initialStatus, downloadFirst);
    return { sound, status };
  }
}

export const Audio = {
  Sound,
  INTERRUPTION_MODE_IOS_MIX_WITH_OTHERS: INTERRUPTION_MODE_IOS.MIX_WITH_OTHERS,
  INTERRUPTION_MODE_IOS_DO_NOT_MIX: INTERRUPTION_MODE_IOS.DO_NOT_MIX,
  INTERRUPTION_MODE_IOS_DUCK_OTHERS: INTERRUPTION_MODE_IOS.DUCK_OTHERS,
  INTERRUPTION_MODE_ANDROID_DO_NOT_MIX: INTERRUPTION_MODE_ANDROID.DO_NOT_MIX,
  INTERRUPTION_MODE_ANDROID_DUCK_OTHERS: INTERRUPTION_MODE_ANDROID.DUCK_OTHERS,

  async syncSettingsFromStorage() {
    await loadPersistedAudioPrefs(true);
    applyPrefsToAllActiveSounds();
    return { ...cachedPrefs };
  },

  setMasterVolume(volume) {
    cachedPrefs = {
      ...cachedPrefs,
      loaded: true,
      masterVolume: clampVolume(volume, DEFAULT_MASTER_VOLUME),
    };
    applyPrefsToAllActiveSounds();
  },

  setGlobalMute(isMuted) {
    cachedPrefs = {
      ...cachedPrefs,
      loaded: true,
      isMuted: Boolean(isMuted),
    };
    applyPrefsToAllActiveSounds();
  },

  setScreenMuteStates(screenMuteStates) {
    cachedPrefs = {
      ...cachedPrefs,
      loaded: true,
      screenMuteStates:
        screenMuteStates && typeof screenMuteStates === 'object' ? { ...screenMuteStates } : {},
    };
    applyPrefsToAllActiveSounds();
  },

  async setAudioModeAsync(config = {}) {
    try {
      await expoSetAudioModeAsync({
        playsInSilentMode: config.playsInSilentModeIOS ?? true,
        shouldPlayInBackground: config.staysActiveInBackground ?? false,
        allowsRecording: config.allowsRecordingIOS ?? false,
        interruptionMode: mapIosInterruptionMode(config.interruptionModeIOS),
        interruptionModeAndroid: mapAndroidInterruptionMode(config.interruptionModeAndroid),
      });
      return true;
    } catch {
      return false;
    }
  },
};

export default Audio;

import { createAudioPlayer, setAudioModeAsync as expoSetAudioModeAsync } from 'expo-audio';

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

export class Sound {
  constructor() {
    this._player = null;
    this._subscription = null;
    this._loaded = false;
    this._isPlaying = false;
    this._isLooping = false;
    this._volume = 1.0;
    this._positionMillis = 0;
    this._durationMillis = 0;
    this._onPlaybackStatusUpdate = null;
  }

  _buildStatus(extra = {}) {
    const player = this._player;
    const positionMillis =
      player && typeof player.currentTime === 'number'
        ? Math.round(player.currentTime * 1000)
        : this._positionMillis;
    const durationMillis =
      player && typeof player.duration === 'number'
        ? Math.round(player.duration * 1000)
        : this._durationMillis;

    return {
      isLoaded: this._loaded,
      isPlaying: player ? Boolean(player.playing) : this._isPlaying,
      isLooping: this._isLooping,
      volume: this._volume,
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

  async loadAsync(source, initialStatus = {}, _downloadFirst = true) {
    if (this._player) {
      await this.unloadAsync();
    }

    const player = createAudioPlayer(source);
    this._player = player;
    this._loaded = true;
    this._isLooping = Boolean(initialStatus?.isLooping);
    this._volume = typeof initialStatus?.volume === 'number'
      ? Math.max(0, Math.min(1, initialStatus.volume))
      : 1.0;

    player.loop = this._isLooping;
    player.volume = this._volume;

    if (typeof player.addListener === 'function') {
      this._subscription = player.addListener('playbackStatusUpdate', (nativeStatus) => {
        this._isPlaying = Boolean(nativeStatus?.playing);
        if (typeof nativeStatus?.currentTime === 'number') {
          this._positionMillis = Math.round(nativeStatus.currentTime * 1000);
        }
        if (typeof nativeStatus?.duration === 'number') {
          this._durationMillis = Math.round(nativeStatus.duration * 1000);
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
    this._player.play();
    this._isPlaying = true;
    const status = this._buildStatus({ isPlaying: true });
    this._emitStatus(status);
    return status;
  }

  async replayAsync() {
    if (!this._player) return this._buildStatus();
    if (typeof this._player.seekTo === 'function') {
      await this._player.seekTo(0);
    }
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
    if (typeof this._player.seekTo === 'function') {
      await this._player.seekTo(0);
    }
    this._isPlaying = false;
    this._positionMillis = 0;
    const status = this._buildStatus({ isPlaying: false, positionMillis: 0 });
    this._emitStatus(status);
    return status;
  }

  async setPositionAsync(positionMillis) {
    if (!this._player || typeof positionMillis !== 'number') return this._buildStatus();
    const clamped = Math.max(0, positionMillis);
    if (typeof this._player.seekTo === 'function') {
      await this._player.seekTo(clamped / 1000);
    }
    this._positionMillis = clamped;
    return this._buildStatus({ positionMillis: clamped });
  }

  async unloadAsync() {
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
    if (typeof volume === 'number') {
      this._volume = Math.max(0, Math.min(1, volume));
      if (this._player) {
        this._player.volume = this._volume;
      }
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

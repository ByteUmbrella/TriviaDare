const INTERRUPTION_MODE_IOS = {
  MIX_WITH_OTHERS: 0,
  DO_NOT_MIX: 1,
  DUCK_OTHERS: 2,
};

const INTERRUPTION_MODE_ANDROID = {
  DO_NOT_MIX: 1,
  DUCK_OTHERS: 2,
};

export class Sound {
  constructor() {
    this._loaded = false;
    this._isPlaying = false;
    this._isLooping = false;
    this._volume = 1.0;
    this._positionMillis = 0;
    this._durationMillis = 0;
    this._onPlaybackStatusUpdate = null;
  }

  _emitStatus(extra = {}) {
    if (typeof this._onPlaybackStatusUpdate === 'function') {
      this._onPlaybackStatusUpdate({
        isLoaded: this._loaded,
        isPlaying: this._isPlaying,
        isLooping: this._isLooping,
        volume: this._volume,
        positionMillis: this._positionMillis,
        durationMillis: this._durationMillis,
        didJustFinish: false,
        ...extra,
      });
    }
  }

  setOnPlaybackStatusUpdate(cb) {
    this._onPlaybackStatusUpdate = cb;
  }

  async loadAsync(_source, initialStatus = {}, _downloadFirst = true) {
    this._loaded = true;
    this._isLooping = Boolean(initialStatus?.isLooping);
    this._volume = typeof initialStatus?.volume === 'number' ? initialStatus.volume : 1.0;
    this._isPlaying = Boolean(initialStatus?.shouldPlay);
    const status = {
      isLoaded: true,
      isPlaying: this._isPlaying,
      isLooping: this._isLooping,
      volume: this._volume,
      positionMillis: 0,
      durationMillis: 0,
      didJustFinish: false,
    };
    this._emitStatus(status);
    return status;
  }

  async playAsync() {
    this._loaded = true;
    this._isPlaying = true;
    const status = await this.getStatusAsync();
    this._emitStatus(status);
    return status;
  }

  async pauseAsync() {
    this._isPlaying = false;
    const status = await this.getStatusAsync();
    this._emitStatus(status);
    return status;
  }

  async stopAsync() {
    this._isPlaying = false;
    this._positionMillis = 0;
    const status = await this.getStatusAsync();
    this._emitStatus(status);
    return status;
  }

  async unloadAsync() {
    this._loaded = false;
    this._isPlaying = false;
    this._positionMillis = 0;
    this._onPlaybackStatusUpdate = null;
    return {
      isLoaded: false,
      isPlaying: false,
      didJustFinish: false,
    };
  }

  async setVolumeAsync(volume) {
    if (typeof volume === 'number') {
      this._volume = Math.max(0, Math.min(1, volume));
    }
    return this.getStatusAsync();
  }

  async setIsLoopingAsync(isLooping) {
    this._isLooping = Boolean(isLooping);
    return this.getStatusAsync();
  }

  async getStatusAsync() {
    return {
      isLoaded: this._loaded,
      isPlaying: this._isPlaying,
      isLooping: this._isLooping,
      volume: this._volume,
      positionMillis: this._positionMillis,
      durationMillis: this._durationMillis,
      didJustFinish: false,
    };
  }

  static async createAsync(source, initialStatus = {}, onPlaybackStatusUpdate = null, downloadFirst = true) {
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

  async setAudioModeAsync(_config = {}) {
    return true;
  },
};

export default Audio;

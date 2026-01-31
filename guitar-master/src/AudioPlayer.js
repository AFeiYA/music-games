import { Howl } from 'howler';

export class AudioPlayer {
  constructor() {
    this.sound = null;
    this.isLoaded = false;
    this.isPlaying = false;
    this.duration = 0;
    this.onLoadCallback = null;
    this.onEndCallback = null;
  }

  load(url) {
    return new Promise((resolve, reject) => {
      console.log('[AudioPlayer] Loading audio:', url);
      
      if (this.sound) {
        this.sound.unload();
      }

      this.isLoaded = false;
      this.isPlaying = false;

      this.sound = new Howl({
        src: [url],
        html5: true,
        format: ['mp3', 'wav', 'ogg'],
        onload: () => {
          console.log('[AudioPlayer] Audio loaded successfully');
          this.isLoaded = true;
          this.duration = this.sound.duration();
          console.log('[AudioPlayer] Duration:', this.duration);
          if (this.onLoadCallback) {
            this.onLoadCallback();
          }
          resolve();
        },
        onloaderror: (id, error) => {
          console.error('[AudioPlayer] Load error:', error);
          reject(error);
        },
        onend: () => {
          console.log('[AudioPlayer] Audio ended');
          this.isPlaying = false;
          if (this.onEndCallback) {
            this.onEndCallback();
          }
        },
        onplayerror: (id, error) => {
          console.error('[AudioPlayer] Play error:', error);
        }
      });
    });
  }

  loadFromFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      this.load(url).then(resolve).catch(reject);
    });
  }

  play() {
    if (this.sound && this.isLoaded) {
      console.log('[AudioPlayer] Playing audio');
      this.sound.play();
      this.isPlaying = true;
    } else {
      console.warn('[AudioPlayer] Cannot play - not loaded');
    }
  }

  pause() {
    if (this.sound) {
      this.sound.pause();
      this.isPlaying = false;
    }
  }

  stop() {
    if (this.sound) {
      this.sound.stop();
      this.isPlaying = false;
    }
  }

  seek(time) {
    if (this.sound) {
      this.sound.seek(time);
    }
  }

  getCurrentTime() {
    if (this.sound && this.isLoaded) {
      return this.sound.seek() || 0;
    }
    return 0;
  }

  getDuration() {
    return this.duration;
  }

  setVolume(volume) {
    if (this.sound) {
      this.sound.volume(volume);
    }
  }

  onLoad(callback) {
    this.onLoadCallback = callback;
  }

  onEnd(callback) {
    this.onEndCallback = callback;
  }
}

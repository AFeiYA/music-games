/**
 * AudioPlayer.js - 音频播放器
 * 使用 Howler.js 播放音乐
 */

import { Howl } from 'howler';

export class AudioPlayer {
    constructor() {
        this.sound = null;
        this.isLoaded = false;
        this.isPlaying = false;
    }
    
    async load(audioPath) {
        return new Promise((resolve, reject) => {
            this.sound = new Howl({
                src: [audioPath],
                html5: true,  // 使用 HTML5 Audio 以支持大文件
                preload: true,
                onload: () => {
                    this.isLoaded = true;
                    console.log('🔊 Audio loaded:', audioPath);
                    resolve();
                },
                onloaderror: (id, error) => {
                    console.error('Audio load error:', error);
                    reject(error);
                },
                onend: () => {
                    this.isPlaying = false;
                }
            });
        });
    }
    
    play() {
        if (this.sound && this.isLoaded) {
            this.sound.play();
            this.isPlaying = true;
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
    
    getCurrentTime() {
        if (this.sound && this.isPlaying) {
            return this.sound.seek();
        }
        return 0;
    }
    
    getDuration() {
        if (this.sound) {
            return this.sound.duration();
        }
        return 0;
    }
    
    setVolume(volume) {
        if (this.sound) {
            this.sound.volume(volume);
        }
    }
}

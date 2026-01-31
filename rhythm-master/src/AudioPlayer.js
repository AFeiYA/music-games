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
        this.volume = 0.7;
    }
    
    async load(audioPath) {
        return new Promise((resolve, reject) => {
            if (this.sound) {
                this.sound.unload();
            }
            
            console.log('🎵 Loading audio:', audioPath);
            
            this.sound = new Howl({
                src: [audioPath],
                format: ['mp3', 'wav', 'ogg'],
                html5: true,
                volume: this.volume,
                preload: true,
                onload: () => {
                    this.isLoaded = true;
                    console.log('✅ Audio loaded successfully');
                    resolve();
                },
                onloaderror: (id, error) => {
                    console.error('❌ Audio load error:', error);
                    this.isLoaded = false;
                    resolve(); // 不阻塞游戏
                },
                onplay: () => {
                    console.log('▶️ Audio playing');
                    this.isPlaying = true;
                },
                onend: () => {
                    console.log('⏹️ Audio ended');
                    this.isPlaying = false;
                }
            });
        });
    }
    
    play() {
        if (this.sound && this.isLoaded) {
            console.log('▶️ Calling play()...');
            this.sound.play();
            this.isPlaying = true;
        } else {
            console.warn('⚠️ Cannot play - sound not loaded');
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
        this.volume = volume;
        if (this.sound) {
            this.sound.volume(volume);
        }
    }
}

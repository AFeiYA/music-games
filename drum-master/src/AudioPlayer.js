/**
 * AudioPlayer.js - 音频播放器
 * 使用 Howler.js 播放背景音乐
 */

import { Howl } from 'howler';

export class AudioPlayer {
    constructor() {
        this.sound = null;
        this.isLoaded = false;
        this.isPlaying = false;
        this.volume = 0.6;
    }
    
    /**
     * 加载音频
     */
    load(url) {
        return new Promise((resolve, reject) => {
            if (this.sound) {
                this.sound.unload();
            }
            
            console.log('🎵 Loading audio from:', url);
            
            this.sound = new Howl({
                src: [url],
                format: ['mp3', 'wav', 'ogg', 'webm'],  // 支持多种格式
                html5: true,  // 使用 HTML5 Audio 以支持 Blob URL
                volume: this.volume,
                onload: () => {
                    this.isLoaded = true;
                    console.log('✅ Audio loaded successfully');
                    resolve();
                },
                onloaderror: (id, err) => {
                    console.error('❌ Failed to load audio:', err);
                    // 不 reject，允许游戏继续但没有音乐
                    this.isLoaded = false;
                    resolve();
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
    
    /**
     * 播放
     */
    play() {
        if (this.sound && this.isLoaded) {
            console.log('▶️ Calling play()...');
            this.sound.play();
            this.isPlaying = true;
        } else {
            console.warn('⚠️ Cannot play - sound not loaded', { sound: !!this.sound, isLoaded: this.isLoaded });
        }
    }
    
    /**
     * 暂停
     */
    pause() {
        if (this.sound) {
            this.sound.pause();
            this.isPlaying = false;
        }
    }
    
    /**
     * 停止
     */
    stop() {
        if (this.sound) {
            this.sound.stop();
            this.isPlaying = false;
        }
    }
    
    /**
     * 跳转到指定时间
     */
    seek(time) {
        if (this.sound) {
            this.sound.seek(time);
        }
    }
    
    /**
     * 获取当前播放时间
     */
    getCurrentTime() {
        if (this.sound && this.isPlaying) {
            return this.sound.seek() || 0;
        }
        return 0;
    }
    
    /**
     * 获取总时长
     */
    getDuration() {
        if (this.sound) {
            return this.sound.duration() || 0;
        }
        return 0;
    }
    
    /**
     * 设置音量
     */
    setVolume(vol) {
        this.volume = Math.max(0, Math.min(1, vol));
        if (this.sound) {
            this.sound.volume(this.volume);
        }
    }
}

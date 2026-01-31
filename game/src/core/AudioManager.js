/**
 * AudioManager.js - 音频管理器
 * 处理音频加载、播放和实时分析
 */

import { Howl, Howler } from 'howler';

export class AudioManager {
    constructor() {
        this.currentTrack = null;
        this.isPlaying = false;
        this.volume = 0.8;

        // 音频分析
        this.analyser = null;
        this.dataArray = null;
        this.audioContext = null;

        // 初始化 Web Audio API 用于分析
        this.initAnalyser();
    }

    initAnalyser() {
        try {
            this.audioContext = Howler.ctx;
            if (this.audioContext) {
                this.analyser = this.audioContext.createAnalyser();
                this.analyser.fftSize = 256;
                this.analyser.smoothingTimeConstant = 0.8;

                const bufferLength = this.analyser.frequencyBinCount;
                this.dataArray = new Uint8Array(bufferLength);

                // 连接到 Howler 的主节点
                Howler.masterGain.connect(this.analyser);
                this.analyser.connect(this.audioContext.destination);
            }
        } catch (e) {
            console.warn('Audio analyser not available:', e);
        }
    }

    async loadTrack(url) {
        return new Promise((resolve, reject) => {
            this.currentTrack = new Howl({
                src: [url],
                html5: false, // 使用 Web Audio API 以获得精确时间
                volume: this.volume,
                onload: () => {
                    console.log('🎵 Track loaded:', url);
                    resolve(this.currentTrack);
                },
                onloaderror: (id, error) => {
                    console.error('Failed to load track:', error);
                    reject(error);
                },
                onend: () => {
                    this.isPlaying = false;
                    this.onTrackEnd?.();
                }
            });
        });
    }

    play() {
        if (this.currentTrack) {
            this.currentTrack.play();
            this.isPlaying = true;
        }
    }

    pause() {
        if (this.currentTrack) {
            this.currentTrack.pause();
            this.isPlaying = false;
        }
    }

    stop() {
        if (this.currentTrack) {
            this.currentTrack.stop();
            this.isPlaying = false;
        }
    }

    seek(time) {
        if (this.currentTrack) {
            this.currentTrack.seek(time);
        }
    }

    getCurrentTime() {
        if (this.currentTrack && this.isPlaying) {
            return this.currentTrack.seek() || 0;
        }
        return 0;
    }

    getDuration() {
        if (this.currentTrack) {
            return this.currentTrack.duration();
        }
        return 0;
    }

    setVolume(volume) {
        this.volume = Math.max(0, Math.min(1, volume));
        if (this.currentTrack) {
            this.currentTrack.volume(this.volume);
        }
    }

    // 获取频谱数据
    getFrequencyData() {
        if (this.analyser && this.dataArray) {
            this.analyser.getByteFrequencyData(this.dataArray);
            return this.dataArray;
        }
        return null;
    }

    // 获取归一化的低频能量 (Bass)
    getBassEnergy() {
        const data = this.getFrequencyData();
        if (!data) return 0;

        // 低频范围 (前 1/8 的频段)
        const bassRange = Math.floor(data.length / 8);
        let sum = 0;
        for (let i = 0; i < bassRange; i++) {
            sum += data[i];
        }
        return sum / (bassRange * 255);
    }

    // 获取归一化的中频能量 (Mids)
    getMidEnergy() {
        const data = this.getFrequencyData();
        if (!data) return 0;

        const start = Math.floor(data.length / 8);
        const end = Math.floor(data.length / 2);
        let sum = 0;
        for (let i = start; i < end; i++) {
            sum += data[i];
        }
        return sum / ((end - start) * 255);
    }

    // 获取归一化的高频能量 (Highs)
    getHighEnergy() {
        const data = this.getFrequencyData();
        if (!data) return 0;

        const start = Math.floor(data.length / 2);
        let sum = 0;
        for (let i = start; i < data.length; i++) {
            sum += data[i];
        }
        return sum / ((data.length - start) * 255);
    }

    // 获取总体能量
    getOverallEnergy() {
        const data = this.getFrequencyData();
        if (!data) return 0;

        let sum = 0;
        for (let i = 0; i < data.length; i++) {
            sum += data[i];
        }
        return sum / (data.length * 255);
    }

    onTrackEnd() {
        // 回调：音轨播放结束
    }
}

/**
 * DrumSounds.js - 鼓声管理器
 * 使用 Howler.js 加载和播放鼓音效
 */

import { Howl } from 'howler';

export class DrumSounds {
    constructor() {
        this.sounds = {};
        this.loaded = false;
        this.volume = 0.7;
        
        // 鼓音效配置 (使用合成音效作为默认)
        this.drumConfig = {
            kick: { freq: 60, decay: 0.3, type: 'sine' },
            snare: { freq: 200, decay: 0.15, type: 'noise' },
            hihat: { freq: 8000, decay: 0.08, type: 'hihat' },
            hitom: { freq: 300, decay: 0.2, type: 'sine' },
            floortom: { freq: 120, decay: 0.25, type: 'sine' },
            crash: { freq: 5000, decay: 0.5, type: 'crash' }
        };
        
        // 创建 AudioContext 用于合成音效
        this.audioContext = null;
    }
    
    /**
     * 初始化音频上下文
     */
    init() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        this.loaded = true;
    }
    
    /**
     * 加载外部音效文件
     */
    async loadSoundFiles(soundPaths) {
        const loadPromises = [];
        
        for (const drumId in soundPaths) {
            const promise = new Promise((resolve, reject) => {
                this.sounds[drumId] = new Howl({
                    src: [soundPaths[drumId]],
                    volume: this.volume,
                    onload: resolve,
                    onloaderror: (id, err) => {
                        console.warn(`Failed to load ${drumId} sound:`, err);
                        resolve(); // 继续加载其他
                    }
                });
            });
            loadPromises.push(promise);
        }
        
        await Promise.all(loadPromises);
        this.loaded = true;
    }
    
    /**
     * 播放鼓声
     */
    play(drumId, velocity = 1) {
        // 如果有加载的音效文件，使用它
        if (this.sounds[drumId]) {
            const sound = this.sounds[drumId];
            sound.volume(this.volume * velocity);
            sound.play();
            return;
        }
        
        // 否则使用合成音效
        this.playSynthDrum(drumId, velocity);
    }
    
    /**
     * 播放合成鼓声
     */
    playSynthDrum(drumId, velocity = 1) {
        if (!this.audioContext) {
            this.init();
        }
        
        // 确保 AudioContext 处于运行状态
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
        
        const config = this.drumConfig[drumId];
        if (!config) return;
        
        const ctx = this.audioContext;
        const now = ctx.currentTime;
        const vol = this.volume * velocity;
        
        switch (config.type) {
            case 'sine':
                this.playToneDrum(config.freq, config.decay, vol);
                break;
            case 'noise':
                this.playSnare(vol);
                break;
            case 'hihat':
                this.playHiHat(vol);
                break;
            case 'crash':
                this.playCrash(vol);
                break;
        }
    }
    
    /**
     * 播放音调类鼓声 (Kick, Toms)
     */
    playToneDrum(freq, decay, volume) {
        const ctx = this.audioContext;
        const now = ctx.currentTime;
        
        // 创建振荡器
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * 1.5, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.5, now + decay);
        
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + decay);
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        
        osc.start(now);
        osc.stop(now + decay + 0.1);
    }
    
    /**
     * 播放军鼓
     */
    playSnare(volume) {
        const ctx = this.audioContext;
        const now = ctx.currentTime;
        
        // 噪声部分
        const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.15, ctx.sampleRate);
        const noiseData = noiseBuffer.getChannelData(0);
        for (let i = 0; i < noiseData.length; i++) {
            noiseData[i] = Math.random() * 2 - 1;
        }
        
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer;
        
        const noiseFilter = ctx.createBiquadFilter();
        noiseFilter.type = 'highpass';
        noiseFilter.frequency.value = 1000;
        
        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(volume * 0.8, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        
        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(ctx.destination);
        
        noise.start(now);
        
        // 音调部分
        const osc = ctx.createOscillator();
        const oscGain = ctx.createGain();
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.1);
        
        oscGain.gain.setValueAtTime(volume * 0.5, now);
        oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        
        osc.connect(oscGain);
        oscGain.connect(ctx.destination);
        
        osc.start(now);
        osc.stop(now + 0.2);
    }
    
    /**
     * 播放踩镲
     */
    playHiHat(volume) {
        const ctx = this.audioContext;
        const now = ctx.currentTime;
        
        // 高频噪声
        const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.08, ctx.sampleRate);
        const noiseData = noiseBuffer.getChannelData(0);
        for (let i = 0; i < noiseData.length; i++) {
            noiseData[i] = Math.random() * 2 - 1;
        }
        
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer;
        
        const filter = ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 7000;
        
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(volume * 0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        
        noise.start(now);
    }
    
    /**
     * 播放镲片
     */
    playCrash(volume) {
        const ctx = this.audioContext;
        const now = ctx.currentTime;
        
        // 长噪声
        const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
        const noiseData = noiseBuffer.getChannelData(0);
        for (let i = 0; i < noiseData.length; i++) {
            noiseData[i] = Math.random() * 2 - 1;
        }
        
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer;
        
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 5000;
        filter.Q.value = 1;
        
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(volume * 0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
        
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        
        noise.start(now);
    }
    
    /**
     * 设置音量
     */
    setVolume(vol) {
        this.volume = Math.max(0, Math.min(1, vol));
        
        for (const drumId in this.sounds) {
            this.sounds[drumId].volume(this.volume);
        }
    }
}

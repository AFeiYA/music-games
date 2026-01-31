/**
 * DrumAnalyzer.js - 音频分析器
 * 使用 Web Audio API 分析音频，自动生成鼓点
 */

export class DrumAnalyzer {
    constructor() {
        this.audioContext = null;
    }
    
    /**
     * 分析音频文件，生成鼓谱
     */
    async analyze(audioUrl, options = {}, onProgress = null) {
        const difficulty = options.difficulty || 0.6;
        
        try {
            // 创建 AudioContext
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            
            onProgress && onProgress(0.1);
            
            // 加载音频数据
            const response = await fetch(audioUrl);
            const arrayBuffer = await response.arrayBuffer();
            
            onProgress && onProgress(0.2);
            
            // 解码音频
            const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
            
            onProgress && onProgress(0.3);
            
            const sampleRate = audioBuffer.sampleRate;
            const duration = audioBuffer.duration;
            const channelData = audioBuffer.getChannelData(0);
            
            // 检测 BPM
            const bpm = this.detectBpm(channelData, sampleRate);
            
            onProgress && onProgress(0.5);
            
            // 检测各频段的 onset
            const drumHits = await this.detectDrumHits(audioBuffer, difficulty, onProgress);
            
            onProgress && onProgress(0.9);
            
            // 生成关卡数据
            const levelData = {
                version: '1.0',
                metadata: {
                    title: options.title || 'Unknown',
                    artist: options.artist || 'Unknown',
                    bpm: bpm,
                    duration: duration,
                    difficulty: difficulty
                },
                drumNotes: drumHits
            };
            
            onProgress && onProgress(1);
            
            this.audioContext.close();
            
            return levelData;
            
        } catch (error) {
            console.error('Audio analysis failed:', error);
            throw error;
        }
    }
    
    /**
     * 检测 BPM
     */
    detectBpm(channelData, sampleRate) {
        // 降采样提高性能
        const downsampleFactor = 4;
        const downsampledLength = Math.floor(channelData.length / downsampleFactor);
        const downsampled = new Float32Array(downsampledLength);
        
        for (let i = 0; i < downsampledLength; i++) {
            downsampled[i] = Math.abs(channelData[i * downsampleFactor]);
        }
        
        const effectiveSampleRate = sampleRate / downsampleFactor;
        
        // 计算能量变化
        const hopSize = Math.floor(effectiveSampleRate * 0.01);
        const onsets = [];
        
        let prevEnergy = 0;
        for (let i = 0; i < downsampled.length - hopSize; i += hopSize) {
            let energy = 0;
            for (let j = 0; j < hopSize; j++) {
                energy += downsampled[i + j] * downsampled[i + j];
            }
            energy = Math.sqrt(energy / hopSize);
            
            if (energy > prevEnergy * 1.5 && energy > 0.01) {
                onsets.push(i / effectiveSampleRate);
            }
            prevEnergy = energy * 0.8 + prevEnergy * 0.2;
        }
        
        if (onsets.length < 4) return 120;
        
        // 计算间隔
        const intervals = [];
        for (let i = 1; i < Math.min(onsets.length, 100); i++) {
            const interval = onsets[i] - onsets[i - 1];
            if (interval > 0.25 && interval < 2) {
                intervals.push(interval);
            }
        }
        
        if (intervals.length < 2) return 120;
        
        intervals.sort((a, b) => a - b);
        const medianInterval = intervals[Math.floor(intervals.length / 2)];
        
        let bpm = 60 / medianInterval;
        while (bpm < 60) bpm *= 2;
        while (bpm > 200) bpm /= 2;
        
        return Math.round(bpm);
    }
    
    /**
     * 检测鼓点
     */
    async detectDrumHits(audioBuffer, difficulty, onProgress) {
        const sampleRate = audioBuffer.sampleRate;
        const channelData = audioBuffer.getChannelData(0);
        const duration = audioBuffer.duration;
        
        // FFT 分析参数
        const fftSize = 2048;
        const hopSize = 512;
        
        // 频段定义
        const bands = {
            kick: { low: 40, high: 150, drum: 'kick' },
            snare: { low: 150, high: 500, drum: 'snare' },
            hihat: { low: 5000, high: 12000, drum: 'hihat' },
            mid: { low: 200, high: 800, drum: 'hitom' }
        };
        
        // 离线分析
        const offlineCtx = new OfflineAudioContext(1, channelData.length, sampleRate);
        const source = offlineCtx.createBufferSource();
        source.buffer = audioBuffer;
        
        // 创建分析器节点
        const analyser = offlineCtx.createAnalyser();
        analyser.fftSize = fftSize;
        
        source.connect(analyser);
        analyser.connect(offlineCtx.destination);
        source.start();
        
        // 由于 OfflineAudioContext 不支持实时分析，改用时域分析
        const drumHits = [];
        
        // 按频段分析
        for (const bandName in bands) {
            const band = bands[bandName];
            const hits = this.detectBandOnsets(channelData, sampleRate, band.low, band.high, difficulty);
            
            for (const time of hits) {
                drumHits.push({
                    time: time,
                    drum: band.drum,
                    velocity: 0.8 + Math.random() * 0.2
                });
            }
        }
        
        // 添加 Floor Tom 和 Crash (基于节奏模式)
        const bpm = this.detectBpm(channelData, sampleRate);
        const beatInterval = 60 / bpm;
        
        // 每4拍添加 Floor Tom
        for (let t = beatInterval * 4; t < duration - 2; t += beatInterval * 4) {
            if (Math.random() < difficulty * 0.5) {
                drumHits.push({
                    time: t,
                    drum: 'floortom',
                    velocity: 0.7 + Math.random() * 0.3
                });
            }
        }
        
        // 每8拍添加 Crash
        for (let t = beatInterval * 8; t < duration - 2; t += beatInterval * 8) {
            if (Math.random() < difficulty * 0.4) {
                drumHits.push({
                    time: t,
                    drum: 'crash',
                    velocity: 0.8 + Math.random() * 0.2
                });
            }
        }
        
        // 按时间排序
        drumHits.sort((a, b) => a.time - b.time);
        
        // 去除过近的音符 (同一鼓最小间隔 100ms)
        const filtered = [];
        const lastHitTime = {};
        
        for (const hit of drumHits) {
            const lastTime = lastHitTime[hit.drum] || 0;
            if (hit.time - lastTime >= 0.1) {
                filtered.push(hit);
                lastHitTime[hit.drum] = hit.time;
            }
        }
        
        return filtered;
    }
    
    /**
     * 检测特定频段的 onset
     */
    detectBandOnsets(channelData, sampleRate, lowFreq, highFreq, difficulty) {
        // 使用简单的带通滤波和能量检测
        const onsets = [];
        
        // 降采样
        const windowSize = Math.floor(sampleRate * 0.02); // 20ms 窗口
        const hopSize = Math.floor(sampleRate * 0.01);    // 10ms 跳跃
        
        // 计算频率比
        const nyquist = sampleRate / 2;
        const lowRatio = lowFreq / nyquist;
        const highRatio = highFreq / nyquist;
        
        // 能量检测
        let prevEnergy = 0;
        const energyHistory = [];
        const historySize = 20;
        
        // 根据难度调整检测阈值
        const threshold = 1.2 + (1 - difficulty) * 0.5; // 难度越高，阈值越低
        const minEnergy = 0.005 * (1 - difficulty * 0.5);
        
        for (let i = 0; i < channelData.length - windowSize; i += hopSize) {
            // 计算窗口能量 (简化版，实际应该用 FFT)
            let energy = 0;
            for (let j = 0; j < windowSize; j++) {
                const sample = channelData[i + j];
                energy += sample * sample;
            }
            energy = Math.sqrt(energy / windowSize);
            
            // 频段加权 (简化)
            if (highFreq > 3000) {
                // 高频：增强高频成分
                energy *= 2;
            } else if (lowFreq < 200) {
                // 低频：增强低频成分
                energy *= 1.5;
            }
            
            // 计算平均能量
            energyHistory.push(energy);
            if (energyHistory.length > historySize) {
                energyHistory.shift();
            }
            
            const avgEnergy = energyHistory.reduce((a, b) => a + b, 0) / energyHistory.length;
            
            // 检测突变
            if (energy > avgEnergy * threshold && energy > minEnergy && energy > prevEnergy * 1.3) {
                const time = i / sampleRate;
                
                // 避免开头和结尾
                if (time > 1 && time < (channelData.length / sampleRate) - 1) {
                    onsets.push(time);
                }
            }
            
            prevEnergy = energy;
        }
        
        return onsets;
    }
}

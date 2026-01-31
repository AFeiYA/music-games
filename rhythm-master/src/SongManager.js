/**
 * SongManager.js - 歌曲管理器
 * 管理预设歌曲和自定义歌曲列表
 */

export class SongManager {
    constructor() {
        // 预设歌曲列表
        this.defaultSongs = [
            {
                id: 'jingle_bells',
                title: 'Jingle Bells',
                artist: 'Nol (Piano Cover)',
                bpm: 83,
                duration: 48,
                difficulty: 0.4,
                noteCount: 72,
                icon: '🎄',
                levelPath: '/levels/jingle_bells_level.json',
                audioPath: '/audio/Nol__Vive_le_vent__Jingle_Bells__piano_.mp3',
                isCustom: false
            }
        ];
        
        // 从 localStorage 加载自定义歌曲
        this.customSongs = this.loadCustomSongs();
    }
    
    /**
     * 获取所有歌曲列表
     */
    async getSongList() {
        return [...this.defaultSongs, ...this.customSongs];
    }
    
    /**
     * 加载自定义歌曲
     */
    loadCustomSongs() {
        try {
            const saved = localStorage.getItem('rhythm_master_custom_songs');
            if (saved) {
                const songs = JSON.parse(saved);
                // 自定义歌曲需要重新创建 Blob URL (之前的会失效)
                // 这里只保留元数据，实际音频需要重新上传
                return songs.filter(s => s.levelData).map(s => ({
                    ...s,
                    audioUrl: null,  // 音频 URL 会失效
                    needReupload: true
                }));
            }
        } catch (e) {
            console.error('加载自定义歌曲失败:', e);
        }
        return [];
    }
    
    /**
     * 保存自定义歌曲
     */
    saveCustomSongs() {
        try {
            // 保存时不保存 audioUrl (Blob URL 会失效)
            const toSave = this.customSongs.map(s => ({
                ...s,
                audioUrl: null
            }));
            localStorage.setItem('rhythm_master_custom_songs', JSON.stringify(toSave));
        } catch (e) {
            console.error('保存自定义歌曲失败:', e);
        }
    }
    
    /**
     * 添加自定义歌曲
     */
    addCustomSong(song) {
        this.customSongs.push(song);
        this.saveCustomSongs();
    }
    
    /**
     * 删除自定义歌曲
     */
    removeCustomSong(songId) {
        this.customSongs = this.customSongs.filter(s => s.id !== songId);
        this.saveCustomSongs();
    }
    
    /**
     * 简化版音频分析 (客户端)
     * 使用 Web Audio API 进行基础节拍检测
     */
    async analyzeAudioSimple(audioUrl, metadata, onProgress) {
        return new Promise((resolve, reject) => {
            const audio = new Audio();
            audio.crossOrigin = 'anonymous';
            
            audio.addEventListener('loadedmetadata', async () => {
                try {
                    const duration = audio.duration;
                    onProgress && onProgress(0.1);
                    
                    // 估计 BPM (简化方法)
                    const estimatedBpm = await this.estimateBpm(audioUrl, onProgress);
                    onProgress && onProgress(0.8);
                    
                    // 生成音符数据
                    const levelData = this.generateLevelFromBpm(
                        estimatedBpm,
                        duration,
                        metadata.difficulty
                    );
                    
                    levelData.metadata = {
                        title: metadata.title,
                        artist: metadata.artist,
                        bpm: estimatedBpm,
                        duration: duration,
                        difficulty: metadata.difficulty
                    };
                    
                    onProgress && onProgress(1);
                    resolve(levelData);
                    
                } catch (err) {
                    reject(err);
                }
            });
            
            audio.addEventListener('error', () => {
                reject(new Error('音频加载失败'));
            });
            
            audio.src = audioUrl;
        });
    }
    
    /**
     * 估计 BPM
     */
    async estimateBpm(audioUrl, onProgress) {
        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            
            // 获取音频数据
            const response = await fetch(audioUrl);
            const arrayBuffer = await response.arrayBuffer();
            
            onProgress && onProgress(0.3);
            
            const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
            
            onProgress && onProgress(0.5);
            
            // 获取通道数据
            const channelData = audioBuffer.getChannelData(0);
            const sampleRate = audioBuffer.sampleRate;
            
            // 简化的节拍检测
            const bpm = this.detectBpmSimple(channelData, sampleRate);
            
            onProgress && onProgress(0.7);
            
            audioContext.close();
            
            return bpm;
            
        } catch (error) {
            console.warn('BPM 检测失败，使用默认值:', error);
            return 120; // 默认 BPM
        }
    }
    
    /**
     * 简化的 BPM 检测
     */
    detectBpmSimple(channelData, sampleRate) {
        // 降采样以提高性能
        const downsampleFactor = 4;
        const downsampledLength = Math.floor(channelData.length / downsampleFactor);
        const downsampled = new Float32Array(downsampledLength);
        
        for (let i = 0; i < downsampledLength; i++) {
            downsampled[i] = Math.abs(channelData[i * downsampleFactor]);
        }
        
        const effectiveSampleRate = sampleRate / downsampleFactor;
        
        // 计算能量变化 (onset detection)
        const hopSize = Math.floor(effectiveSampleRate * 0.01); // 10ms
        const onsets = [];
        
        let prevEnergy = 0;
        for (let i = 0; i < downsampled.length - hopSize; i += hopSize) {
            let energy = 0;
            for (let j = 0; j < hopSize; j++) {
                energy += downsampled[i + j] * downsampled[i + j];
            }
            energy = Math.sqrt(energy / hopSize);
            
            // 检测能量突变
            if (energy > prevEnergy * 1.5 && energy > 0.01) {
                onsets.push(i / effectiveSampleRate);
            }
            prevEnergy = energy * 0.8 + prevEnergy * 0.2;
        }
        
        // 计算平均间隔
        if (onsets.length < 4) {
            return 120;
        }
        
        const intervals = [];
        for (let i = 1; i < Math.min(onsets.length, 100); i++) {
            const interval = onsets[i] - onsets[i - 1];
            if (interval > 0.25 && interval < 2) {
                intervals.push(interval);
            }
        }
        
        if (intervals.length < 2) {
            return 120;
        }
        
        // 取中位数
        intervals.sort((a, b) => a - b);
        const medianInterval = intervals[Math.floor(intervals.length / 2)];
        
        let bpm = 60 / medianInterval;
        
        // 标准化 BPM 范围 (60-200)
        while (bpm < 60) bpm *= 2;
        while (bpm > 200) bpm /= 2;
        
        return Math.round(bpm);
    }
    
    /**
     * 根据 BPM 生成关卡数据
     */
    generateLevelFromBpm(bpm, duration, difficulty) {
        const beatInterval = 60 / bpm;
        const collectibles = [];
        
        // 难度系数影响音符密度
        const densityMultiplier = 0.3 + difficulty * 0.7;
        const notesPerBeat = 1 + Math.floor(difficulty * 2); // 1-3 notes per beat
        
        // 生成音符
        let time = 2; // 从2秒开始
        let noteId = 0;
        
        while (time < duration - 2) {
            // 每拍生成音符
            for (let i = 0; i < notesPerBeat; i++) {
                if (Math.random() < densityMultiplier) {
                    const lane = Math.floor(Math.random() * 4);
                    
                    collectibles.push({
                        id: noteId++,
                        time: time + (beatInterval * i / notesPerBeat),
                        lane: lane,
                        type: Math.random() < 0.1 ? 'hold' : 'tap',
                        duration: Math.random() < 0.1 ? beatInterval * 2 : 0
                    });
                }
            }
            
            time += beatInterval;
        }
        
        return {
            version: '1.0',
            metadata: {
                bpm: bpm,
                duration: duration,
                difficulty: difficulty
            },
            collectibles: collectibles
        };
    }
}

/**
 * SongManager.js - 歌曲管理器
 */

import { DrumAnalyzer } from './DrumAnalyzer.js';

export class SongManager {
    constructor() {
        this.analyzer = new DrumAnalyzer();
        
        // 预设歌曲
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
                audioPath: '/audio/Nol__Vive_le_vent__Jingle_Bells__piano_.mp3',
                levelPath: '/levels/jingle_bells_level.json',
                isPreset: true
            },
            {
                id: 'demo_beat',
                title: 'Demo Beat',
                artist: 'Drum Master',
                bpm: 120,
                duration: 30,
                difficulty: 0.5,
                noteCount: 48,
                icon: '🥁',
                isDemo: true
            }
        ];
        
        // 从 localStorage 加载自定义歌曲
        this.customSongs = this.loadCustomSongs();
    }
    
    /**
     * 获取所有歌曲
     */
    async getSongList() {
        return [...this.defaultSongs, ...this.customSongs];
    }
    
    /**
     * 加载自定义歌曲
     */
    loadCustomSongs() {
        try {
            const saved = localStorage.getItem('drum_master_custom_songs');
            if (saved) {
                return JSON.parse(saved).map(s => ({
                    ...s,
                    audioUrl: null,
                    needReupload: true
                }));
            }
        } catch (e) {
            console.error('Load custom songs failed:', e);
        }
        return [];
    }
    
    /**
     * 保存自定义歌曲
     */
    saveCustomSongs() {
        try {
            const toSave = this.customSongs.map(s => ({
                ...s,
                audioUrl: null
            }));
            localStorage.setItem('drum_master_custom_songs', JSON.stringify(toSave));
        } catch (e) {
            console.error('Save custom songs failed:', e);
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
     * 加载预设关卡并转换为鼓点格式
     */
    async loadPresetLevel(levelPath) {
        const response = await fetch(levelPath);
        const levelData = await response.json();
        
        // 将 collectibles 转换为 drumNotes
        const drumNotes = [];
        const drums = ['kick', 'snare', 'hihat', 'hitom', 'floortom', 'crash'];
        
        if (levelData.collectibles) {
            for (const col of levelData.collectibles) {
                // 根据 lane 和类型分配鼓
                let drum;
                if (col.type === 'energy') {
                    drum = 'crash';
                } else {
                    // lane: -1, 0, 1 -> 映射到不同的鼓
                    const laneIndex = col.lane + 1; // 0, 1, 2
                    const drumMapping = ['hihat', 'snare', 'hitom'];
                    drum = drumMapping[laneIndex] || 'snare';
                }
                
                drumNotes.push({
                    time: col.time,
                    drum: drum,
                    velocity: 0.8
                });
            }
        }
        
        // 添加 kick 在每个强拍
        const bpm = levelData.metadata?.bpm || 120;
        const beatInterval = 60 / bpm;
        const duration = levelData.metadata?.duration || 60;
        
        for (let t = beatInterval; t < duration - 1; t += beatInterval * 2) {
            drumNotes.push({
                time: t,
                drum: 'kick',
                velocity: 0.9
            });
        }
        
        // 按时间排序
        drumNotes.sort((a, b) => a.time - b.time);
        
        return {
            version: '1.0',
            metadata: levelData.metadata,
            drumNotes: drumNotes
        };
    }
    
    /**
     * 分析音频生成鼓谱
     */
    async analyzeAudio(audioUrl, metadata, onProgress) {
        return this.analyzer.analyze(audioUrl, metadata, onProgress);
    }
    
    /**
     * 生成 Demo 关卡
     */
    generateDemoLevel() {
        const bpm = 120;
        const beatInterval = 60 / bpm;
        const duration = 30;
        const drumNotes = [];
        
        let noteId = 0;
        const drums = ['kick', 'snare', 'hihat', 'hitom', 'floortom', 'crash'];
        
        // 生成基本节奏模式
        for (let t = 1; t < duration - 1; t += beatInterval) {
            // Kick on 1 and 3
            if (Math.floor(t / beatInterval) % 4 === 0 || Math.floor(t / beatInterval) % 4 === 2) {
                drumNotes.push({ time: t, drum: 'kick', velocity: 0.9 });
            }
            
            // Snare on 2 and 4
            if (Math.floor(t / beatInterval) % 4 === 1 || Math.floor(t / beatInterval) % 4 === 3) {
                drumNotes.push({ time: t, drum: 'snare', velocity: 0.85 });
            }
            
            // Hi-hat on every beat
            drumNotes.push({ time: t, drum: 'hihat', velocity: 0.6 });
            
            // Crash every 8 beats
            if (Math.floor(t / beatInterval) % 8 === 0 && t > 1) {
                drumNotes.push({ time: t, drum: 'crash', velocity: 0.8 });
            }
            
            // Random toms
            if (Math.random() < 0.15) {
                const tom = Math.random() < 0.5 ? 'hitom' : 'floortom';
                drumNotes.push({ time: t + beatInterval * 0.5, drum: tom, velocity: 0.7 });
            }
        }
        
        return {
            version: '1.0',
            metadata: {
                title: 'Demo Beat',
                artist: 'Drum Master',
                bpm: bpm,
                duration: duration,
                difficulty: 0.5
            },
            drumNotes: drumNotes.sort((a, b) => a.time - b.time)
        };
    }
}

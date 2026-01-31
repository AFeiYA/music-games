/**
 * Game.js - 游戏主类
 * 管理游戏循环、输入处理和状态管理
 */

import { DrumKit } from './DrumKit.js';
import { DrumSounds } from './DrumSounds.js';
import { NoteTrack } from './NoteTrack.js';
import { AudioPlayer } from './AudioPlayer.js';

export class Game {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        
        this.isRunning = false;
        this.isPlaying = false;
        this.musicTime = 0;
        this.lastTime = 0;
        this.gameStartTime = 0;
        this.useInternalTimer = false;  // Demo 模式使用内部计时器
        
        // 关卡数据
        this.levelData = null;
        
        // 初始化模块
        this.drumKit = new DrumKit(canvas);
        this.drumSounds = new DrumSounds();
        this.noteTrack = new NoteTrack(this.drumKit);
        this.audioPlayer = new AudioPlayer();
        
        // 按键映射
        this.keyMap = {
            'Space': 'kick',
            'KeyD': 'snare',
            'KeyF': 'hihat',
            'KeyJ': 'hitom',
            'KeyK': 'floortom',
            'KeyL': 'crash'
        };
        
        // 设置回调
        this.noteTrack.onScoreUpdate = (score, combo, judgment) => {
            this.updateUI(score, combo, judgment);
        };
        
        // 初始化
        this.init();
    }
    
    init() {
        // 初始化鼓声
        this.drumSounds.init();
        
        // 设置输入监听
        this.setupInputListeners();
        
        // 开始渲染循环
        this.isRunning = true;
        this.lastTime = performance.now();
        this.animate();
    }
    
    /**
     * 设置输入监听
     */
    setupInputListeners() {
        // 键盘输入
        document.addEventListener('keydown', (e) => {
            if (!this.isPlaying) return;
            
            const drumId = this.keyMap[e.code];
            if (drumId) {
                e.preventDefault();
                this.hitDrum(drumId);
                
                // 更新按键提示
                const keyEl = document.getElementById(`key-${drumId}`);
                if (keyEl) keyEl.classList.add('active');
            }
        });
        
        document.addEventListener('keyup', (e) => {
            const drumId = this.keyMap[e.code];
            if (drumId) {
                const keyEl = document.getElementById(`key-${drumId}`);
                if (keyEl) keyEl.classList.remove('active');
            }
        });
        
        // 鼠标/触摸输入
        this.canvas.addEventListener('mousedown', (e) => {
            if (!this.isPlaying) return;
            
            const drumId = this.drumKit.getDrumAtPosition(e.clientX, e.clientY);
            if (drumId) {
                this.hitDrum(drumId);
            }
        });
        
        this.canvas.addEventListener('touchstart', (e) => {
            if (!this.isPlaying) return;
            e.preventDefault();
            
            for (const touch of e.touches) {
                const drumId = this.drumKit.getDrumAtPosition(touch.clientX, touch.clientY);
                if (drumId) {
                    this.hitDrum(drumId);
                }
            }
        });
    }
    
    /**
     * 击打鼓
     */
    hitDrum(drumId) {
        // 播放鼓声
        this.drumSounds.play(drumId);
        
        // 触发击打动画
        this.drumKit.hitDrum(drumId);
        
        // 判定
        if (this.isPlaying) {
            this.noteTrack.handleInput(drumId, this.musicTime);
        }
    }
    
    /**
     * 加载关卡数据
     */
    async loadLevelData(levelData, audioUrl) {
        try {
            this.levelData = levelData;
            
            console.log('📄 Level loaded:', levelData.metadata?.title);
            
            // 加载音符
            this.noteTrack.loadNotes(levelData.drumNotes || []);
            
            // 加载音频
            if (audioUrl) {
                await this.audioPlayer.load(audioUrl);
                console.log('🔊 Audio loaded and ready');
            }
            
            return true;
            
        } catch (error) {
            console.error('Failed to load level:', error);
            throw error;
        }
    }
    
    /**
     * 开始游戏
     */
    startGame() {
        if (!this.levelData) {
            console.error('No level loaded!');
            return;
        }
        
        this.isPlaying = true;
        this.musicTime = 0;
        this.gameStartTime = performance.now();
        this.noteTrack.reset();
        
        // 如果有音频就播放，否则使用内部计时器
        if (this.audioPlayer.isLoaded) {
            this.useInternalTimer = false;
            this.audioPlayer.play();
        } else {
            this.useInternalTimer = true;
            console.log('⏱️ Using internal timer (no audio)');
        }
        
        console.log('🚀 Game Started!');
    }
    
    /**
     * 停止游戏
     */
    stopGame() {
        this.isPlaying = false;
        this.audioPlayer.stop();
        this.musicTime = 0;
        console.log('⏹️ Game Stopped');
    }
    
    /**
     * 游戏循环
     */
    animate() {
        if (!this.isRunning) return;
        
        requestAnimationFrame(() => this.animate());
        
        const currentTime = performance.now();
        const deltaTime = (currentTime - this.lastTime) / 1000;
        this.lastTime = currentTime;
        
        // 更新逻辑
        if (this.isPlaying) {
            // 使用音频时间或内部计时器
            if (this.useInternalTimer) {
                this.musicTime = (currentTime - this.gameStartTime) / 1000;
            } else {
                this.musicTime = this.audioPlayer.getCurrentTime();
            }
            this.noteTrack.update(this.musicTime);
            
            // 检查游戏结束
            if (this.levelData && this.musicTime >= this.levelData.metadata.duration) {
                this.endGame();
            }
        }
        
        this.drumKit.update(deltaTime);
        
        // 渲染
        this.render();
    }
    
    /**
     * 渲染
     */
    render() {
        // 渲染鼓组
        this.drumKit.render();
        
        // 渲染音符
        if (this.isPlaying) {
            this.noteTrack.render(this.ctx, this.canvas);
        }
    }
    
    /**
     * 游戏结束
     */
    endGame() {
        this.isPlaying = false;
        this.audioPlayer.stop();
        
        const stats = this.noteTrack.getStats();
        console.log('🏁 Game Over!', stats);
        
        // 显示结果
        setTimeout(() => {
            const accuracy = this.calculateAccuracy(stats);
            
            alert(`🥁 游戏结束!\n\n` +
                `分数: ${stats.score}\n` +
                `最大连击: ${stats.maxCombo}\n` +
                `准确率: ${accuracy}%\n\n` +
                `Perfect: ${stats.perfect}\n` +
                `Great: ${stats.great}\n` +
                `Good: ${stats.good}\n` +
                `Miss: ${stats.miss}`);
            
            // 返回选歌界面
            document.getElementById('game-canvas').classList.remove('active');
            document.getElementById('score-display').classList.remove('active');
            document.getElementById('key-hints').classList.remove('active');
            document.getElementById('back-btn').classList.remove('active');
            document.getElementById('song-select').classList.remove('hidden');
            
            document.getElementById('score-display').textContent = '0';
            document.getElementById('combo-display').textContent = '';
        }, 500);
    }
    
    /**
     * 计算准确率
     */
    calculateAccuracy(stats) {
        const total = stats.perfect + stats.great + stats.good + stats.miss;
        if (total === 0) return 100;
        
        const weighted = stats.perfect * 100 + stats.great * 80 + stats.good * 50;
        return Math.round(weighted / total);
    }
    
    /**
     * 更新 UI
     */
    updateUI(score, combo, judgment) {
        document.getElementById('score-display').textContent = score;
        
        const comboEl = document.getElementById('combo-display');
        if (combo > 1) {
            comboEl.textContent = `${combo} COMBO`;
        } else {
            comboEl.textContent = '';
        }
        
        if (judgment) {
            const judgmentEl = document.getElementById('judgment-display');
            const colors = {
                'PERFECT': '#ffd700',
                'GREAT': '#00ff88',
                'GOOD': '#64c8ff',
                'MISS': '#ff6464'
            };
            judgmentEl.textContent = judgment;
            judgmentEl.style.color = colors[judgment] || '#fff';
            judgmentEl.style.opacity = '1';
            
            setTimeout(() => {
                judgmentEl.style.opacity = '0';
            }, 120);
        }
    }
}

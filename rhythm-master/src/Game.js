/**
 * Game.js - 游戏主类
 * 3D 节奏游戏 - 固定透视摄像机
 */

import * as THREE from 'three';
import { NoteTrack } from './NoteTrack.js';
import { AudioPlayer } from './AudioPlayer.js';

export class Game {
    constructor(canvas) {
        this.canvas = canvas;
        this.isRunning = false;
        this.isPlaying = false;
        this.musicTime = 0;
        this.lastTime = 0;
        
        // 关卡数据
        this.levelData = null;
        
        // 初始化
        this.init();
    }
    
    init() {
        // 创建渲染器
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setClearColor(0x0a0a1a);
        
        // 创建场景
        this.scene = new THREE.Scene();
        
        // 创建固定透视摄像机
        this.camera = new THREE.PerspectiveCamera(
            60,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        // 固定视角 - 轻微俯视
        this.camera.position.set(0, 8, 18);
        this.camera.lookAt(0, 0, 0);
        
        // 简单灯光
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
        this.scene.add(ambientLight);
        
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(0, 10, 10);
        this.scene.add(directionalLight);
        
        // 创建音符轨道
        this.noteTrack = new NoteTrack(this.scene);
        
        // 创建音频播放器
        this.audioPlayer = new AudioPlayer();
        
        // 设置回调
        this.noteTrack.onScoreUpdate = (score, combo, judgment) => {
            this.updateUI(score, combo, judgment);
        };
        
        // 窗口调整
        window.addEventListener('resize', () => this.onResize());
        
        // 开始渲染循环
        this.isRunning = true;
        this.lastTime = performance.now();
        this.animate();
    }
    
    async loadLevel(levelPath, audioPath) {
        try {
            // 加载关卡数据
            const response = await fetch(levelPath);
            this.levelData = await response.json();
            
            console.log('📄 Level loaded:', this.levelData.metadata?.title);
            
            // 转换收集物为音符数据
            const notes = this.convertToNotes(this.levelData);
            this.noteTrack.loadNotes(notes);
            
            console.log(`🎵 Loaded ${notes.length} notes`);
            
            // 加载音频
            await this.audioPlayer.load(audioPath);
            console.log('🔊 Audio loaded');
            
            return true;
        } catch (error) {
            console.error('Failed to load level:', error);
            return false;
        }
    }
    
    /**
     * 直接加载关卡数据 (用于自定义歌曲)
     */
    loadLevelData(levelData, audioUrl) {
        try {
            this.levelData = levelData;
            
            console.log('📄 Level data loaded:', this.levelData.metadata?.title);
            
            // 转换收集物为音符数据
            const notes = this.convertToNotes(this.levelData);
            this.noteTrack.loadNotes(notes);
            
            console.log(`🎵 Loaded ${notes.length} notes`);
            
            // 加载音频
            this.audioPlayer.load(audioUrl);
            console.log('🔊 Audio loaded');
            
            return true;
        } catch (error) {
            console.error('Failed to load level data:', error);
            return false;
        }
    }
    
    convertToNotes(levelData) {
        const notes = [];
        
        // 使用 collectibles 作为音符数据
        if (levelData.collectibles && levelData.collectibles.length > 0) {
            for (const col of levelData.collectibles) {
                // 将 lane -1,0,1 映射到 0,1,2,3
                let lane = col.lane + 1;
                // 扩展到4轨道
                if (col.type === 'energy') lane = 3;
                if (lane < 0) lane = 0;
                if (lane > 3) lane = 3;
                
                notes.push({
                    time: col.time,
                    lane: lane,
                    points: col.points || 100
                });
            }
        }
        
        // 也可以使用 obstacles 作为音符
        if (levelData.obstacles && levelData.obstacles.length > 0) {
            for (const obs of levelData.obstacles) {
                let lane = obs.lane + 1;
                if (lane < 0) lane = 0;
                if (lane > 3) lane = 3;
                
                notes.push({
                    time: obs.time,
                    lane: lane,
                    points: 50
                });
            }
        }
        
        // 按时间排序
        notes.sort((a, b) => a.time - b.time);
        
        return notes;
    }
    
    startGame() {
        if (!this.levelData) {
            console.error('No level loaded!');
            return;
        }
        
        this.isPlaying = true;
        this.musicTime = 0;
        this.noteTrack.reset();
        this.audioPlayer.play();
        
        console.log('🚀 Game Started!');
    }
    
    /**
     * 停止游戏
     */
    stopGame() {
        this.isPlaying = false;
        this.audioPlayer.stop();
        this.musicTime = 0;
        this.noteTrack.reset();
        console.log('⏹️ Game Stopped');
    }
    
    animate() {
        if (!this.isRunning) return;
        
        requestAnimationFrame(() => this.animate());
        
        const currentTime = performance.now();
        const deltaTime = (currentTime - this.lastTime) / 1000;
        this.lastTime = currentTime;
        
        if (this.isPlaying) {
            // 同步音乐时间
            this.musicTime = this.audioPlayer.getCurrentTime();
            
            // 更新音符轨道
            this.noteTrack.update(deltaTime, this.musicTime);
            
            // 检查游戏结束
            if (this.levelData && this.musicTime >= this.levelData.metadata.duration) {
                this.endGame();
            }
        }
        
        // 渲染
        this.renderer.render(this.scene, this.camera);
    }
    
    endGame() {
        this.isPlaying = false;
        this.audioPlayer.stop();
        
        const stats = this.noteTrack.getStats();
        console.log('🏁 Game Over!', stats);
        
        // 显示结果
        setTimeout(() => {
            alert(`游戏结束!\n\n分数: ${stats.score}\n最大连击: ${stats.maxCombo}\n\nPerfect: ${stats.perfect}\nGreat: ${stats.great}\nGood: ${stats.good}\nMiss: ${stats.miss}`);
            
            // 触发返回选歌界面的逻辑
            // 隐藏游戏元素
            document.getElementById('game-canvas').classList.remove('active');
            document.getElementById('score-display').classList.remove('active');
            document.getElementById('key-hints').classList.remove('active');
            document.getElementById('back-btn').classList.remove('active');
            
            // 显示选歌界面
            document.getElementById('song-select').classList.remove('hidden');
            
            // 重置分数显示
            document.getElementById('score-display').textContent = '0';
            document.getElementById('combo-display').textContent = '';
        }, 500);
    }
    
    updateUI(score, combo, judgment) {
        // 更新分数
        document.getElementById('score-display').textContent = score;
        
        // 更新连击
        const comboEl = document.getElementById('combo-display');
        if (combo > 1) {
            comboEl.textContent = `${combo} COMBO`;
        } else {
            comboEl.textContent = '';
        }
        
        // 显示判定
        if (judgment) {
            const judgmentEl = document.getElementById('judgment-display');
            const colors = {
                'PERFECT': '#ffff00',
                'GREAT': '#00ff00',
                'GOOD': '#00aaff',
                'MISS': '#ff0000'
            };
            judgmentEl.textContent = judgment;
            judgmentEl.style.color = colors[judgment] || '#fff';
            judgmentEl.style.opacity = '1';
            
            setTimeout(() => {
                judgmentEl.style.opacity = '0';
            }, 150);
        }
    }
    
    onResize() {
        const width = window.innerWidth;
        const height = window.innerHeight;
        
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height);
    }
}

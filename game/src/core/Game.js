/**
 * Game.js - 游戏主类
 * 管理游戏生命周期、场景和主循环
 */

import * as THREE from 'three';
import { AudioManager } from './AudioManager.js';
import { TimeSync } from './TimeSync.js';
import { InputManager } from './InputManager.js';
import { SceneManager } from '../rendering/SceneManager.js';
import { ParticleSystem } from '../rendering/ParticleSystem.js';
import { CameraController } from '../rendering/CameraController.js';
import { PostProcessing } from '../rendering/PostProcessing.js';
import { Player } from '../entities/Player.js';
import { Track } from '../entities/Track.js';
import { ObstacleManager } from '../entities/Obstacle.js';
import { CollectibleManager } from '../entities/Collectible.js';
import { CollisionSystem } from '../gameplay/CollisionSystem.js';
import { ScoreSystem } from '../gameplay/ScoreSystem.js';

export class Game {
    constructor(canvas) {
        this.canvas = canvas;
        this.isRunning = false;
        this.isPaused = false;
        this.isGameStarted = false;

        // 性能追踪
        this.lastTime = 0;
        this.deltaTime = 0;
        this.fps = 60;
        this.frameCount = 0;
        this.fpsUpdateTime = 0;

        // 游戏状态
        this.gameState = 'menu'; // 'menu', 'playing', 'paused', 'results'

        // 关卡数据
        this.levelData = null;
        this.musicTime = 0;

        // 初始化系统
        this.init();
    }

    async init() {
        console.log('🎮 Initializing Game...');

        // 创建渲染器
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: false
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setClearColor(0x0a0a1a);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        // 创建场景
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.Fog(0x0a0a1a, 50, 200);

        // 创建摄像机
        this.camera = new THREE.PerspectiveCamera(
            75,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        this.camera.position.set(0, 5, 10);
        this.camera.lookAt(0, 0, -10);

        // 初始化核心系统
        this.inputManager = new InputManager();
        this.audioManager = new AudioManager();
        this.timeSync = new TimeSync(this.audioManager);

        // 初始化渲染系统
        this.sceneManager = new SceneManager(this.scene);
        this.particleSystem = new ParticleSystem(this.scene);
        this.cameraController = new CameraController(this.camera);

        // 初始化后处理
        this.postProcessing = new PostProcessing(this.renderer, this.scene, this.camera);

        // 创建游戏对象
        this.player = new Player(this.scene);
        this.track = new Track(this.scene);

        // 初始化实体管理器
        this.obstacleManager = new ObstacleManager(this.scene);
        this.collectibleManager = new CollectibleManager(this.scene);

        // 初始化游戏系统
        this.collisionSystem = new CollisionSystem(this);
        this.scoreSystem = new ScoreSystem(this);

        // 设置灯光
        this.setupLights();

        // 窗口大小调整
        window.addEventListener('resize', () => this.onResize());

        // 更新加载进度
        this.updateLoadingProgress(50, 'Loading level data...');

        // 加载演示关卡
        await this.loadLevel('/scene-data/demo-level.json');

        // 更新加载进度
        this.updateLoadingProgress(100, 'Ready!');

        // 延迟显示菜单
        setTimeout(() => {
            this.hideLoadingScreen();
            this.showStartMenu();
        }, 500);
    }

    setupLights() {
        // 环境光
        const ambientLight = new THREE.AmbientLight(0x404060, 0.5);
        this.scene.add(ambientLight);

        // 主方向光 (模拟月光)
        const directionalLight = new THREE.DirectionalLight(0x8080ff, 0.8);
        directionalLight.position.set(10, 20, 10);
        directionalLight.castShadow = true;
        directionalLight.shadow.mapSize.width = 2048;
        directionalLight.shadow.mapSize.height = 2048;
        directionalLight.shadow.camera.near = 0.5;
        directionalLight.shadow.camera.far = 100;
        this.scene.add(directionalLight);

        // 点光源 (玩家周围的氛围光)
        this.playerLight = new THREE.PointLight(0x00ffff, 1, 20);
        this.playerLight.position.set(0, 3, 0);
        this.scene.add(this.playerLight);

        // 添加霓虹色彩的光源
        const neonLight1 = new THREE.PointLight(0xff00ff, 0.5, 50);
        neonLight1.position.set(-20, 10, -30);
        this.scene.add(neonLight1);

        const neonLight2 = new THREE.PointLight(0x00ffff, 0.5, 50);
        neonLight2.position.set(20, 10, -50);
        this.scene.add(neonLight2);

        // 设置场景管理器的灯光引用
        this.sceneManager.setLights({
            ambient: ambientLight,
            directional: directionalLight,
            player: this.playerLight,
            neon: [neonLight1, neonLight2]
        });
    }

    async loadLevel(levelPath) {
        try {
            const response = await fetch(levelPath);
            this.levelData = await response.json();

            console.log('📄 Level loaded:', this.levelData.metadata.title);

            // 设置时间同步
            this.timeSync.setBPM(this.levelData.metadata.bpm);

            // 加载障碍物和收集物
            if (this.levelData.obstacles) {
                this.obstacleManager.loadFromLevelData(this.levelData.obstacles);
            }
            if (this.levelData.collectibles) {
                this.collectibleManager.loadFromLevelData(this.levelData.collectibles);
            }

            // 设置分数系统的统计
            this.scoreSystem.setLevelStats(
                this.levelData.collectibles?.length || 0,
                this.levelData.obstacles?.length || 0
            );

            // 设置颜色调色板
            if (this.levelData.visualData?.colorPalette) {
                this.sceneManager.setColorPalette(this.levelData.visualData.colorPalette);
            }

            return true;
        } catch (error) {
            console.warn('Failed to load level:', error);
            return false;
        }
    }

    showStartMenu() {
        this.gameState = 'menu';
        const startMenu = document.getElementById('start-menu');
        if (startMenu) {
            startMenu.classList.remove('hidden');
        }

        // 开始渲染循环（菜单背景）
        this.isRunning = true;
        this.lastTime = performance.now();
        this.menuLoop();
    }

    menuLoop() {
        if (!this.isRunning || this.gameState !== 'menu') return;

        requestAnimationFrame(() => this.menuLoop());

        const currentTime = performance.now();
        this.deltaTime = (currentTime - this.lastTime) / 1000;
        this.lastTime = currentTime;
        this.deltaTime = Math.min(this.deltaTime, 0.1);

        // 只更新视觉效果
        this.particleSystem.update(this.deltaTime);
        this.sceneManager.update(this.deltaTime, 0);

        // 渲染
        this.postProcessing.update(this.deltaTime);
        this.postProcessing.render();
    }

    startGame() {
        console.log('🚀 Game Started!');

        // 隐藏菜单
        const startMenu = document.getElementById('start-menu');
        if (startMenu) {
            startMenu.classList.add('hidden');
        }

        // 重置游戏状态
        this.scoreSystem.reset();
        this.timeSync.reset();
        this.musicTime = 0;

        // 重新加载实体
        if (this.levelData) {
            if (this.levelData.obstacles) {
                this.obstacleManager.loadFromLevelData(this.levelData.obstacles);
            }
            if (this.levelData.collectibles) {
                this.collectibleManager.loadFromLevelData(this.levelData.collectibles);
            }
        }

        this.gameState = 'playing';
        this.isGameStarted = true;
        this.isPaused = false;
        this.isRunning = true;
        this.lastTime = performance.now();

        this.gameLoop();
    }

    updateLoadingProgress(percent, text) {
        const loadingBar = document.getElementById('loading-bar');
        const loadingText = document.getElementById('loading-text');
        if (loadingBar) loadingBar.style.width = `${percent}%`;
        if (loadingText) loadingText.textContent = text;
    }

    hideLoadingScreen() {
        const loadingScreen = document.getElementById('loading-screen');
        if (loadingScreen) {
            loadingScreen.classList.add('hidden');
        }
    }

    pause() {
        if (this.gameState !== 'playing') return;

        this.isPaused = true;
        this.gameState = 'paused';
        this.audioManager.pause();

        const pauseMenu = document.getElementById('pause-menu');
        if (pauseMenu) {
            pauseMenu.classList.remove('hidden');
        }
    }

    resume() {
        if (this.gameState !== 'paused') return;

        this.isPaused = false;
        this.gameState = 'playing';
        this.audioManager.play();

        const pauseMenu = document.getElementById('pause-menu');
        if (pauseMenu) {
            pauseMenu.classList.add('hidden');
        }
    }

    gameLoop() {
        if (!this.isRunning || this.gameState === 'menu') return;

        requestAnimationFrame(() => this.gameLoop());

        // 计算 delta time
        const currentTime = performance.now();
        this.deltaTime = (currentTime - this.lastTime) / 1000;
        this.lastTime = currentTime;

        // 限制 delta time 防止跳帧
        this.deltaTime = Math.min(this.deltaTime, 0.1);

        // 更新 FPS
        this.frameCount++;
        if (currentTime - this.fpsUpdateTime >= 1000) {
            this.fps = this.frameCount;
            this.frameCount = 0;
            this.fpsUpdateTime = currentTime;
            this.updateFPSDisplay();
        }

        // 检查暂停输入
        if (this.inputManager.isActionJustPressed('pause')) {
            if (this.gameState === 'playing') {
                this.pause();
            } else if (this.gameState === 'paused') {
                this.resume();
            }
        }

        if (!this.isPaused && this.gameState === 'playing') {
            this.update(this.deltaTime);
        }

        this.render();

        // 清理输入状态
        this.inputManager.update();
    }

    update(dt) {
        // 更新音乐时间
        this.musicTime += dt;

        // 检测节拍
        if (this.timeSync.isNewBeat()) {
            this.onBeat();
        }

        // 获取音频数据
        const bassEnergy = this.audioManager.getBassEnergy();
        const midEnergy = this.audioManager.getMidEnergy();
        const highEnergy = this.audioManager.getHighEnergy();

        // 更新玩家
        this.player.update(dt, this.inputManager);

        // 更新轨道
        this.track.update(dt, this.musicTime);

        // 更新障碍物和收集物
        this.obstacleManager.update(dt, this.musicTime);
        this.collectibleManager.update(dt, this.musicTime);

        // 碰撞检测
        this.collisionSystem.update(dt, this.musicTime);

        // 更新摄像机
        this.cameraController.update(dt, this.player.position, this.inputManager);

        // 更新玩家周围的光源
        this.playerLight.position.copy(this.player.position);
        this.playerLight.position.y += 2;

        // 更新场景效果
        this.sceneManager.update(dt, this.musicTime);
        this.sceneManager.updateWithAudioData(bassEnergy, midEnergy, highEnergy);

        // 更新粒子系统
        this.particleSystem.update(dt, {
            bass: bassEnergy,
            mid: midEnergy,
            high: highEnergy,
            overall: (bassEnergy + midEnergy + highEnergy) / 3
        });

        // 更新后处理
        this.postProcessing.update(dt);
        this.postProcessing.updateWithAudio({
            bass: bassEnergy,
            mid: midEnergy,
            high: highEnergy
        });

        // 创建玩家轨迹粒子
        if (this.frameCount % 3 === 0) {
            this.particleSystem.createTrailParticles(this.player.position);
        }

        // 更新时间同步
        this.timeSync.update(dt);

        // 检查关卡结束
        if (this.levelData && this.musicTime >= this.levelData.metadata.duration) {
            this.endGame();
        }
    }

    /**
     * 节拍触发事件
     */
    onBeat() {
        const beatProgress = this.timeSync.getBeatProgress();
        const intensity = 1 - beatProgress;

        // 触发视觉效果
        this.sceneManager.triggerBeatPulse(intensity);
        this.postProcessing.triggerBeat(intensity);
        this.cameraController.triggerBeat(intensity * 0.5);

        // 粒子效果
        if (Math.random() > 0.7) {
            this.particleSystem.triggerBeatEffect(intensity);
        }
    }

    /**
     * 障碍物碰撞回调
     */
    onObstacleHit(obstacle, type) {
        console.log('💥 Obstacle hit:', type);

        // 记录到分数系统
        this.scoreSystem.onObstacleHit();

        // 视觉反馈
        this.cameraController.triggerHit();
        this.particleSystem.createHitEffect(this.player.position);

        // 显示判定
        this.showJudgment('MISS', 0xff0000);
    }

    /**
     * 完美躲避回调
     */
    onPerfectDodge(obstacle) {
        console.log('✨ Perfect dodge!');

        // 记录到分数系统
        this.scoreSystem.onPerfectDodge();

        // 视觉反馈
        this.particleSystem.createBeatBurst(this.player.position, 0x00ff00);

        // 显示判定
        this.showJudgment('PERFECT!', 0x00ff00);
    }

    /**
     * 收集物收集回调
     */
    onCollectibleCollect(collectible, points) {
        console.log('⭐ Collected:', points, 'points');

        // 记录到分数系统
        this.scoreSystem.onCollectibleCollected(points);

        // 视觉反馈
        const color = collectible.type === 'energy' ? 0xffff00 : 0x00ffff;
        this.particleSystem.createCollectEffect(collectible.container.position, color);

        // 显示判定
        this.showJudgment(`+${points}`, color);
    }

    /**
     * 显示判定文字
     */
    showJudgment(text, color) {
        const judgmentDisplay = document.getElementById('judgment-display');
        if (judgmentDisplay) {
            judgmentDisplay.textContent = text;
            judgmentDisplay.style.color = '#' + color.toString(16).padStart(6, '0');
            judgmentDisplay.style.opacity = '1';
            judgmentDisplay.style.transform = 'translateX(-50%) scale(1.2)';

            setTimeout(() => {
                judgmentDisplay.style.opacity = '0';
                judgmentDisplay.style.transform = 'translateX(-50%) scale(1)';
            }, 300);
        }
    }

    /**
     * 游戏结束
     */
    endGame() {
        this.gameState = 'results';
        this.isGameStarted = false;

        // 获取结果
        const results = this.scoreSystem.getResults();

        console.log('🏁 Game Over!', results);

        // 显示结果界面
        this.showResults(results);
    }

    /**
     * 显示结果界面
     */
    showResults(results) {
        const resultsScreen = document.getElementById('results-screen');
        if (resultsScreen) {
            resultsScreen.classList.remove('hidden');

            // 更新结果数据
            const scoreEl = document.getElementById('final-score');
            const gradeEl = document.getElementById('final-grade');
            const comboEl = document.getElementById('max-combo');
            const accuracyEl = document.getElementById('accuracy');

            if (scoreEl) scoreEl.textContent = results.score.toLocaleString();
            if (gradeEl) gradeEl.textContent = results.grade;
            if (comboEl) comboEl.textContent = results.maxCombo;
            if (accuracyEl) accuracyEl.textContent = results.accuracy + '%';
        }
    }

    /**
     * 重新开始游戏
     */
    restart() {
        // 隐藏结果界面
        const resultsScreen = document.getElementById('results-screen');
        if (resultsScreen) {
            resultsScreen.classList.add('hidden');
        }

        // 直接开始游戏
        this.startGame();
    }

    /**
     * 返回菜单
     */
    returnToMenu() {
        // 隐藏结果界面
        const resultsScreen = document.getElementById('results-screen');
        if (resultsScreen) {
            resultsScreen.classList.add('hidden');
        }

        const pauseMenu = document.getElementById('pause-menu');
        if (pauseMenu) {
            pauseMenu.classList.add('hidden');
        }

        // 重置并显示菜单
        this.scoreSystem.reset();
        this.showStartMenu();
    }

    updateFPSDisplay() {
        const fpsDisplay = document.getElementById('fps-display');
        if (fpsDisplay) {
            fpsDisplay.textContent = `FPS: ${this.fps}`;
        }
    }

    render() {
        // 使用后处理渲染
        this.postProcessing.render();
    }

    onResize() {
        const width = window.innerWidth;
        const height = window.innerHeight;

        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();

        this.renderer.setSize(width, height);
        this.postProcessing.onResize(width, height);
    }
}

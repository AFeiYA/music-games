/**
 * Music2Animation - 关卡加载器
 * 加载和解析音频分析工具生成的关卡数据
 */

import { Obstacle } from '../entities/Obstacle.js';
import { Collectible } from '../entities/Collectible.js';

export class LevelLoader {
    constructor(game) {
        this.game = game;
        this.currentLevel = null;
        this.levelCache = new Map();
    }

    /**
     * 从 URL 加载关卡
     * @param {string} url - 关卡 JSON URL
     * @returns {Promise<Object>} 关卡数据
     */
    async loadFromUrl(url) {
        // 检查缓存
        if (this.levelCache.has(url)) {
            console.log('📦 Using cached level:', url);
            return this.levelCache.get(url);
        }

        console.log('📂 Loading level:', url);
        
        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            
            const levelData = await response.json();
            
            // 验证数据格式
            this.validateLevelData(levelData);
            
            // 缓存
            this.levelCache.set(url, levelData);
            
            console.log('✅ Level loaded:', levelData.metadata?.title || 'Unknown');
            
            return levelData;
        } catch (error) {
            console.error('❌ Failed to load level:', error);
            throw error;
        }
    }

    /**
     * 验证关卡数据格式
     * @param {Object} data - 关卡数据
     */
    validateLevelData(data) {
        const required = ['metadata', 'obstacles', 'collectibles'];
        for (const field of required) {
            if (!(field in data)) {
                throw new Error(`Missing required field: ${field}`);
            }
        }

        if (!data.metadata.duration || data.metadata.duration <= 0) {
            throw new Error('Invalid duration');
        }
    }

    /**
     * 应用关卡到游戏
     * @param {Object} levelData - 关卡数据
     */
    applyLevel(levelData) {
        console.log('🎮 Applying level:', levelData.metadata.title);
        
        this.currentLevel = levelData;
        
        // 设置音频
        if (levelData.metadata.audioFile && this.game.audioManager) {
            this.game.audioManager.loadTrack(levelData.metadata.audioFile);
        }

        // 设置 BPM
        if (levelData.metadata.bpm && this.game.timeSync) {
            this.game.timeSync.setBPM(levelData.metadata.bpm);
        }

        // 加载障碍物
        this.loadObstacles(levelData.obstacles);

        // 加载收集物
        this.loadCollectibles(levelData.collectibles);

        // 设置轨道
        if (levelData.track && this.game.track) {
            this.applyTrackData(levelData.track);
        }

        // 设置视觉数据
        if (levelData.visualData && this.game.sceneManager) {
            this.applyVisualData(levelData.visualData);
        }

        // 设置事件
        if (levelData.events) {
            this.scheduleEvents(levelData.events);
        }

        console.log('✅ Level applied successfully');
    }

    /**
     * 加载障碍物
     * @param {Array} obstacles - 障碍物数据数组
     */
    loadObstacles(obstacles) {
        if (!obstacles || !this.game.track) return;

        console.log(`   Loading ${obstacles.length} obstacles...`);

        for (const obs of obstacles) {
            const obstacle = new Obstacle(this.game.scene, {
                type: obs.type,
                lane: obs.lane,
                height: obs.height || 1,
                time: obs.time
            });
            
            this.game.track.addObstacle(obstacle, obs.time);
        }
    }

    /**
     * 加载收集物
     * @param {Array} collectibles - 收集物数据数组
     */
    loadCollectibles(collectibles) {
        if (!collectibles || !this.game.track) return;

        console.log(`   Loading ${collectibles.length} collectibles...`);

        for (const col of collectibles) {
            const collectible = new Collectible(this.game.scene, {
                type: col.type,
                lane: col.lane,
                points: col.points || 100,
                time: col.time
            });
            
            this.game.track.addCollectible(collectible, col.time);
        }
    }

    /**
     * 应用轨道数据
     * @param {Object} trackData - 轨道配置
     */
    applyTrackData(trackData) {
        if (!trackData.segments) return;

        console.log(`   Applying ${trackData.segments.length} track segments...`);

        for (const segment of trackData.segments) {
            this.game.track.addSegment({
                startTime: segment.start_time,
                endTime: segment.end_time,
                height: segment.height,
                curve: segment.curve,
                width: segment.width,
                theme: segment.theme
            });
        }
    }

    /**
     * 应用视觉数据
     * @param {Object} visualData - 视觉配置
     */
    applyVisualData(visualData) {
        // 设置颜色主题
        if (visualData.colorPalette && this.game.sceneManager) {
            this.game.sceneManager.setColorPalette(visualData.colorPalette);
        }

        // 存储能量曲线供实时使用
        if (visualData.energyCurve) {
            this.game.energyCurve = visualData.energyCurve;
        }

        if (visualData.bassCurve) {
            this.game.bassCurve = visualData.bassCurve;
        }
    }

    /**
     * 调度事件
     * @param {Array} events - 事件数组
     */
    scheduleEvents(events) {
        if (!events || !this.game.timeSync) return;

        console.log(`   Scheduling ${events.length} events...`);

        for (const event of events) {
            this.game.timeSync.scheduleEvent(event.time, () => {
                this.triggerEvent(event);
            });
        }
    }

    /**
     * 触发事件
     * @param {Object} event - 事件数据
     */
    triggerEvent(event) {
        switch (event.type) {
            case 'themeChange':
                if (this.game.sceneManager) {
                    this.game.sceneManager.setTheme(event.value);
                }
                break;
                
            case 'speedBoost':
                if (this.game.track && event.value) {
                    const originalSpeed = this.game.track.speed;
                    this.game.track.speed *= event.value.multiplier || 1.3;
                    
                    if (event.duration) {
                        setTimeout(() => {
                            this.game.track.speed = originalSpeed;
                        }, event.duration * 1000);
                    }
                }
                break;
                
            case 'cameraShake':
                if (this.game.cameraController) {
                    this.game.cameraController.shake(
                        event.value?.intensity || 0.5,
                        event.duration || 0.5
                    );
                }
                break;
                
            case 'particleBurst':
                if (this.game.particleSystem) {
                    this.game.particleSystem.burst(event.value);
                }
                break;
                
            default:
                console.log('Unknown event type:', event.type);
        }
    }

    /**
     * 获取当前关卡元数据
     * @returns {Object|null}
     */
    getMetadata() {
        return this.currentLevel?.metadata || null;
    }

    /**
     * 获取关卡进度
     * @param {number} currentTime - 当前时间
     * @returns {number} 0-1 进度
     */
    getProgress(currentTime) {
        if (!this.currentLevel?.metadata?.duration) return 0;
        return Math.min(1, currentTime / this.currentLevel.metadata.duration);
    }

    /**
     * 清除当前关卡
     */
    clear() {
        this.currentLevel = null;
        
        if (this.game.track) {
            this.game.track.clearObjects();
        }
    }
}

export default LevelLoader;

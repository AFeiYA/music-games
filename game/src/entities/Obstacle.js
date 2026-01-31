/**
 * Obstacle.js - 障碍物实体
 * 处理障碍物的创建、渲染和碰撞
 */

import * as THREE from 'three';

export class Obstacle {
    constructor(scene, data, laneWidth = 3) {
        this.scene = scene;
        this.data = data;
        this.laneWidth = laneWidth;

        // 障碍物属性
        this.time = data.time;
        this.type = data.type; // 'jump', 'slide', 'block'
        this.lane = data.lane; // -1, 0, 1
        this.height = data.height || 1;

        // 状态
        this.isActive = true;
        this.isHit = false;
        this.mesh = null;

        // 创建网格
        this.createMesh();
    }

    createMesh() {
        let geometry, material;

        switch (this.type) {
            case 'jump':
                // 跳跃障碍 - 低矮的横条
                geometry = new THREE.BoxGeometry(2.5, 0.8, 0.5);
                material = new THREE.MeshStandardMaterial({
                    color: 0xff0066,
                    emissive: 0xff0066,
                    emissiveIntensity: 0.5,
                    metalness: 0.8,
                    roughness: 0.2,
                    transparent: true,
                    opacity: 0.9
                });
                break;

            case 'slide':
                // 滑行障碍 - 高处的横条
                geometry = new THREE.BoxGeometry(2.5, 0.5, 0.5);
                material = new THREE.MeshStandardMaterial({
                    color: 0x00ff88,
                    emissive: 0x00ff88,
                    emissiveIntensity: 0.5,
                    metalness: 0.8,
                    roughness: 0.2,
                    transparent: true,
                    opacity: 0.9
                });
                break;

            case 'block':
                // 阻挡障碍 - 完整方块，需要换道躲避
                geometry = new THREE.BoxGeometry(2.5, this.height * 2, 0.8);
                material = new THREE.MeshStandardMaterial({
                    color: 0xff3300,
                    emissive: 0xff3300,
                    emissiveIntensity: 0.5,
                    metalness: 0.8,
                    roughness: 0.2,
                    transparent: true,
                    opacity: 0.9
                });
                break;

            default:
                geometry = new THREE.BoxGeometry(2, 1, 0.5);
                material = new THREE.MeshStandardMaterial({
                    color: 0xff0000,
                    emissive: 0xff0000,
                    emissiveIntensity: 0.3
                });
        }

        this.mesh = new THREE.Mesh(geometry, material);
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;

        // 添加边缘发光
        const edges = new THREE.EdgesGeometry(geometry);
        const edgeMaterial = new THREE.LineBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.8
        });
        const edgeLine = new THREE.LineSegments(edges, edgeMaterial);
        this.mesh.add(edgeLine);

        // 设置位置
        this.mesh.position.x = this.lane * this.laneWidth;

        // Y 位置根据类型调整
        if (this.type === 'slide') {
            this.mesh.position.y = 1.8; // 头顶高度
        } else if (this.type === 'block') {
            this.mesh.position.y = this.height;
        } else {
            this.mesh.position.y = 0.5; // 地面高度
        }

        // Z 位置暂时设为0，由 update 函数控制
        this.mesh.position.z = 0;

        this.scene.add(this.mesh);
    }

    update(dt, currentZ) {
        if (!this.isActive || !this.mesh) return;

        // Z 位置根据当前播放位置更新
        this.mesh.position.z = currentZ;

        // 旋转动画
        this.mesh.rotation.y += dt * 0.5;

        // 发光脉冲效果
        const pulse = Math.sin(Date.now() * 0.005) * 0.2 + 0.8;
        if (this.mesh.material.emissiveIntensity !== undefined) {
            this.mesh.material.emissiveIntensity = 0.3 + pulse * 0.3;
        }
    }

    /**
     * 获取碰撞盒
     */
    getBoundingBox() {
        if (!this.mesh) return null;

        const box = new THREE.Box3().setFromObject(this.mesh);
        return box;
    }

    /**
     * 检查是否与玩家碰撞
     * @param {THREE.Box3} playerBox - 玩家碰撞盒
     * @param {boolean} isSliding - 玩家是否在滑行
     * @param {boolean} isJumping - 玩家是否在跳跃
     */
    checkCollision(playerBox, isSliding, isJumping, playerY) {
        if (!this.isActive || this.isHit) return { hit: false };

        const obstacleBox = this.getBoundingBox();
        if (!obstacleBox) return { hit: false };

        // 根据障碍类型判断是否碰撞
        if (this.type === 'jump') {
            // 跳跃障碍：玩家跳跃可以躲避
            if (isJumping && playerY > 1.0) {
                return { hit: false, dodged: true };
            }
            if (playerBox.intersectsBox(obstacleBox)) {
                return { hit: true, type: 'jump' };
            }
        } else if (this.type === 'slide') {
            // 滑行障碍：玩家滑行可以躲避
            if (isSliding) {
                return { hit: false, dodged: true };
            }
            if (playerBox.intersectsBox(obstacleBox)) {
                return { hit: true, type: 'slide' };
            }
        } else if (this.type === 'block') {
            // 阻挡障碍：必须换道躲避
            if (playerBox.intersectsBox(obstacleBox)) {
                return { hit: true, type: 'block' };
            }
        }

        return { hit: false };
    }

    /**
     * 触发被击中效果
     */
    onHit() {
        this.isHit = true;
        if (this.mesh) {
            // 变红并淡出
            this.mesh.material.color.setHex(0xff0000);
            this.mesh.material.emissive.setHex(0xff0000);
        }
    }

    /**
     * 移除障碍物
     */
    dispose() {
        if (this.mesh) {
            this.scene.remove(this.mesh);
            if (this.mesh.geometry) this.mesh.geometry.dispose();
            if (this.mesh.material) this.mesh.material.dispose();
            this.mesh = null;
        }
        this.isActive = false;
    }
}

/**
 * ObstacleManager - 障碍物管理器
 * 管理所有障碍物的生成和更新
 */
export class ObstacleManager {
    constructor(scene, laneWidth = 3) {
        this.scene = scene;
        this.laneWidth = laneWidth;
        this.obstacles = [];
        this.forwardSpeed = 30;
        this.spawnDistance = 100; // 生成距离
        this.despawnDistance = 10; // 移除距离
    }

    /**
     * 从关卡数据加载障碍物
     */
    loadFromLevelData(obstacleData) {
        this.clear();

        obstacleData.forEach(data => {
            const obstacle = new Obstacle(this.scene, data, this.laneWidth);
            this.obstacles.push(obstacle);
        });

        console.log(`📦 Loaded ${this.obstacles.length} obstacles`);
    }

    /**
     * 更新所有障碍物
     */
    update(dt, musicTime) {
        this.obstacles.forEach(obstacle => {
            if (!obstacle.isActive) return;

            // 计算障碍物的Z位置（相对于音乐时间）
            const timeOffset = obstacle.time - musicTime;
            const zPosition = -timeOffset * this.forwardSpeed;

            obstacle.update(dt, zPosition);

            // 检查是否应该移除（已经过去）
            if (timeOffset < -2) {
                obstacle.dispose();
            }
        });

        // 清理已移除的障碍物
        this.obstacles = this.obstacles.filter(o => o.isActive);
    }

    /**
     * 获取当前需要检测碰撞的障碍物
     */
    getActiveObstacles(musicTime) {
        return this.obstacles.filter(obstacle => {
            if (!obstacle.isActive || obstacle.isHit) return false;
            const timeOffset = obstacle.time - musicTime;
            return timeOffset >= -0.5 && timeOffset <= 0.5;
        });
    }

    /**
     * 清除所有障碍物
     */
    clear() {
        this.obstacles.forEach(obstacle => obstacle.dispose());
        this.obstacles = [];
    }
}

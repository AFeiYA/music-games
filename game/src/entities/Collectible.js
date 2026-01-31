/**
 * Collectible.js - 收集物实体
 * 处理可收集物品的创建、渲染和收集判定
 */

import * as THREE from 'three';

export class Collectible {
    constructor(scene, data, laneWidth = 3) {
        this.scene = scene;
        this.data = data;
        this.laneWidth = laneWidth;

        // 收集物属性
        this.time = data.time;
        this.type = data.type; // 'note', 'energy', 'bonus'
        this.lane = data.lane; // -1, 0, 1
        this.points = data.points || 100;

        // 状态
        this.isActive = true;
        this.isCollected = false;
        this.mesh = null;

        // 动画参数
        this.rotationSpeed = 2;
        this.bobSpeed = 3;
        this.bobAmount = 0.2;
        this.baseY = 1.5;

        // 创建网格
        this.createMesh();
    }

    createMesh() {
        let geometry, material, color;

        switch (this.type) {
            case 'note':
                // 音符收集物 - 八面体
                geometry = new THREE.OctahedronGeometry(0.4, 0);
                color = 0x00ffff;
                break;

            case 'energy':
                // 能量收集物 - 球体
                geometry = new THREE.IcosahedronGeometry(0.5, 1);
                color = 0xffff00;
                this.points = 200;
                break;

            case 'bonus':
                // 奖励收集物 - 星形
                geometry = new THREE.OctahedronGeometry(0.6, 0);
                color = 0xff00ff;
                this.points = 500;
                break;

            default:
                geometry = new THREE.OctahedronGeometry(0.4, 0);
                color = 0x00ffff;
        }

        material = new THREE.MeshStandardMaterial({
            color: color,
            emissive: color,
            emissiveIntensity: 0.6,
            metalness: 0.9,
            roughness: 0.1,
            transparent: true,
            opacity: 0.9
        });

        this.mesh = new THREE.Mesh(geometry, material);
        this.mesh.castShadow = true;

        // 创建外发光效果
        const glowGeometry = geometry.clone();
        glowGeometry.scale(1.3, 1.3, 1.3);
        const glowMaterial = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0.3,
            side: THREE.BackSide
        });
        this.glowMesh = new THREE.Mesh(glowGeometry, glowMaterial);
        this.mesh.add(this.glowMesh);

        // 创建容器
        this.container = new THREE.Group();
        this.container.add(this.mesh);

        // 设置位置
        this.container.position.x = this.lane * this.laneWidth;
        this.container.position.y = this.baseY;
        this.container.position.z = 0;

        this.scene.add(this.container);
    }

    update(dt, currentZ) {
        if (!this.isActive || !this.mesh) return;

        // Z 位置根据当前播放位置更新
        this.container.position.z = currentZ;

        // 旋转动画
        this.mesh.rotation.x += dt * this.rotationSpeed;
        this.mesh.rotation.y += dt * this.rotationSpeed * 1.5;

        // 上下浮动动画
        const bobOffset = Math.sin(Date.now() * 0.001 * this.bobSpeed) * this.bobAmount;
        this.mesh.position.y = bobOffset;

        // 发光脉冲效果
        const pulse = Math.sin(Date.now() * 0.004) * 0.3 + 0.7;
        if (this.glowMesh) {
            this.glowMesh.material.opacity = 0.2 + pulse * 0.2;
        }
        if (this.mesh.material.emissiveIntensity !== undefined) {
            this.mesh.material.emissiveIntensity = 0.4 + pulse * 0.4;
        }
    }

    /**
     * 获取碰撞球（使用球体碰撞更自然）
     */
    getBoundingSphere() {
        if (!this.mesh) return null;

        const center = new THREE.Vector3();
        this.container.getWorldPosition(center);
        return new THREE.Sphere(center, 1.0);
    }

    /**
     * 检查是否与玩家碰撞
     */
    checkCollision(playerBox) {
        if (!this.isActive || this.isCollected) return false;

        const sphere = this.getBoundingSphere();
        if (!sphere) return false;

        return playerBox.intersectsSphere(sphere);
    }

    /**
     * 触发收集效果
     */
    onCollect() {
        this.isCollected = true;

        // 收集动画
        if (this.mesh) {
            // 放大并淡出
            const startScale = this.mesh.scale.x;
            const startOpacity = this.mesh.material.opacity;

            const animate = () => {
                if (!this.mesh) return;

                this.mesh.scale.multiplyScalar(1.1);
                this.mesh.material.opacity *= 0.85;
                if (this.glowMesh) {
                    this.glowMesh.material.opacity *= 0.85;
                }

                if (this.mesh.material.opacity > 0.01) {
                    requestAnimationFrame(animate);
                } else {
                    this.dispose();
                }
            };

            animate();
        }

        return this.points;
    }

    /**
     * 移除收集物
     */
    dispose() {
        if (this.container) {
            this.scene.remove(this.container);
        }
        if (this.mesh) {
            if (this.mesh.geometry) this.mesh.geometry.dispose();
            if (this.mesh.material) this.mesh.material.dispose();
            this.mesh = null;
        }
        if (this.glowMesh) {
            if (this.glowMesh.geometry) this.glowMesh.geometry.dispose();
            if (this.glowMesh.material) this.glowMesh.material.dispose();
            this.glowMesh = null;
        }
        this.isActive = false;
    }
}

/**
 * CollectibleManager - 收集物管理器
 * 管理所有收集物的生成和更新
 */
export class CollectibleManager {
    constructor(scene, laneWidth = 3) {
        this.scene = scene;
        this.laneWidth = laneWidth;
        this.collectibles = [];
        this.forwardSpeed = 30;
    }

    /**
     * 从关卡数据加载收集物
     */
    loadFromLevelData(collectibleData) {
        this.clear();

        collectibleData.forEach(data => {
            const collectible = new Collectible(this.scene, data, this.laneWidth);
            this.collectibles.push(collectible);
        });

        console.log(`⭐ Loaded ${this.collectibles.length} collectibles`);
    }

    /**
     * 更新所有收集物
     */
    update(dt, musicTime) {
        this.collectibles.forEach(collectible => {
            if (!collectible.isActive) return;

            // 计算收集物的Z位置（相对于音乐时间）
            const timeOffset = collectible.time - musicTime;
            const zPosition = -timeOffset * this.forwardSpeed;

            collectible.update(dt, zPosition);

            // 检查是否应该移除（已经过去且未收集）
            if (timeOffset < -1 && !collectible.isCollected) {
                collectible.dispose();
            }
        });

        // 清理已移除的收集物
        this.collectibles = this.collectibles.filter(c => c.isActive);
    }

    /**
     * 获取当前需要检测碰撞的收集物
     */
    getActiveCollectibles(musicTime) {
        return this.collectibles.filter(collectible => {
            if (!collectible.isActive || collectible.isCollected) return false;
            const timeOffset = collectible.time - musicTime;
            return timeOffset >= -0.5 && timeOffset <= 0.5;
        });
    }

    /**
     * 清除所有收集物
     */
    clear() {
        this.collectibles.forEach(collectible => collectible.dispose());
        this.collectibles = [];
    }
}

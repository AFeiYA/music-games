/**
 * ParticleSystem.js - 粒子特效系统
 * 创建和管理各种粒子效果
 */

import * as THREE from 'three';

export class ParticleSystem {
    constructor(scene) {
        this.scene = scene;
        this.particleGroups = [];

        // 预创建粒子池
        this.createParticlePool();
    }

    createParticlePool() {
        // 背景粒子 - 始终存在的氛围粒子
        this.createAmbientParticles();
    }

    /**
     * 创建环境氛围粒子
     */
    createAmbientParticles() {
        const particleCount = 500;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);
        const colors = new Float32Array(particleCount * 3);
        const sizes = new Float32Array(particleCount);

        for (let i = 0; i < particleCount; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 100;
            positions[i * 3 + 1] = Math.random() * 30;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 200 - 50;

            // 随机颜色（青色到粉色）
            const colorChoice = Math.random();
            if (colorChoice < 0.5) {
                colors[i * 3] = 0;
                colors[i * 3 + 1] = 1;
                colors[i * 3 + 2] = 1;
            } else {
                colors[i * 3] = 1;
                colors[i * 3 + 1] = 0;
                colors[i * 3 + 2] = 1;
            }

            sizes[i] = Math.random() * 2 + 0.5;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

        const material = new THREE.PointsMaterial({
            size: 1,
            vertexColors: true,
            transparent: true,
            opacity: 0.6,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        this.ambientParticles = new THREE.Points(geometry, material);
        this.scene.add(this.ambientParticles);
    }

    /**
     * 创建节拍爆发粒子
     */
    createBeatBurst(position, color = 0x00ffff, intensity = 1) {
        const particleCount = Math.floor(30 * intensity);
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);
        const velocities = new Float32Array(particleCount * 3);

        for (let i = 0; i < particleCount; i++) {
            positions[i * 3] = position.x;
            positions[i * 3 + 1] = position.y;
            positions[i * 3 + 2] = position.z;

            // 随机方向速度
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.random() * Math.PI;
            const speed = 5 + Math.random() * 10;

            velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
            velocities[i * 3 + 1] = Math.cos(phi) * speed;
            velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const material = new THREE.PointsMaterial({
            size: 0.3,
            color: color,
            transparent: true,
            opacity: 1,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const particles = new THREE.Points(geometry, material);
        this.scene.add(particles);

        // 添加到管理列表
        this.particleGroups.push({
            particles,
            velocities,
            life: 1.0,
            decay: 2.0
        });
    }

    /**
     * 创建收集物收集效果
     */
    createCollectEffect(position, color = 0x00ffff) {
        // 螺旋上升粒子
        const particleCount = 20;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);

        for (let i = 0; i < particleCount; i++) {
            const angle = (i / particleCount) * Math.PI * 4;
            const radius = 0.5;
            const height = (i / particleCount) * 2;

            positions[i * 3] = position.x + Math.cos(angle) * radius;
            positions[i * 3 + 1] = position.y + height;
            positions[i * 3 + 2] = position.z + Math.sin(angle) * radius;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const material = new THREE.PointsMaterial({
            size: 0.2,
            color: color,
            transparent: true,
            opacity: 1,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const particles = new THREE.Points(geometry, material);
        this.scene.add(particles);

        this.particleGroups.push({
            particles,
            life: 1.0,
            decay: 3.0,
            type: 'spiral',
            basePosition: position.clone()
        });
    }

    /**
     * 创建碰撞效果
     */
    createHitEffect(position) {
        this.createBeatBurst(position, 0xff0000, 2);
    }

    /**
     * 创建轨迹粒子
     */
    createTrailParticles(position, color = 0x00ffff) {
        const particleCount = 5;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);

        for (let i = 0; i < particleCount; i++) {
            positions[i * 3] = position.x + (Math.random() - 0.5) * 0.5;
            positions[i * 3 + 1] = position.y + (Math.random() - 0.5) * 0.5;
            positions[i * 3 + 2] = position.z + Math.random() * 2;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const material = new THREE.PointsMaterial({
            size: 0.15,
            color: color,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const particles = new THREE.Points(geometry, material);
        this.scene.add(particles);

        this.particleGroups.push({
            particles,
            life: 0.5,
            decay: 2.0
        });
    }

    /**
     * 更新所有粒子
     */
    update(dt, audioData = null) {
        // 更新环境粒子
        this.updateAmbientParticles(dt, audioData);

        // 更新临时粒子组
        this.particleGroups = this.particleGroups.filter(group => {
            group.life -= dt * group.decay;

            if (group.life <= 0) {
                this.scene.remove(group.particles);
                group.particles.geometry.dispose();
                group.particles.material.dispose();
                return false;
            }

            // 更新透明度
            group.particles.material.opacity = group.life;

            // 更新位置（如果有速度）
            if (group.velocities) {
                const positions = group.particles.geometry.attributes.position.array;
                for (let i = 0; i < positions.length / 3; i++) {
                    positions[i * 3] += group.velocities[i * 3] * dt;
                    positions[i * 3 + 1] += group.velocities[i * 3 + 1] * dt;
                    positions[i * 3 + 2] += group.velocities[i * 3 + 2] * dt;

                    // 重力
                    group.velocities[i * 3 + 1] -= 10 * dt;
                }
                group.particles.geometry.attributes.position.needsUpdate = true;
            }

            // 螺旋类型特殊处理
            if (group.type === 'spiral') {
                group.particles.rotation.y += dt * 5;
                group.particles.position.y += dt * 3;
            }

            return true;
        });
    }

    /**
     * 更新环境粒子
     */
    updateAmbientParticles(dt, audioData) {
        if (!this.ambientParticles) return;

        const positions = this.ambientParticles.geometry.attributes.position.array;

        // 音乐响应
        let energyBoost = 1;
        if (audioData) {
            energyBoost = 1 + audioData.bass * 2;
        }

        for (let i = 0; i < positions.length / 3; i++) {
            // 缓慢飘动
            positions[i * 3] += Math.sin(Date.now() * 0.001 + i) * 0.01;
            positions[i * 3 + 1] += Math.cos(Date.now() * 0.0015 + i) * 0.01 * energyBoost;

            // 向前移动（跟随相机）
            positions[i * 3 + 2] += dt * 5;

            // 重置超出范围的粒子
            if (positions[i * 3 + 2] > 50) {
                positions[i * 3 + 2] = -150;
                positions[i * 3] = (Math.random() - 0.5) * 100;
                positions[i * 3 + 1] = Math.random() * 30;
            }
        }

        this.ambientParticles.geometry.attributes.position.needsUpdate = true;

        // 音乐驱动的透明度变化
        if (audioData) {
            this.ambientParticles.material.opacity = 0.4 + audioData.overall * 0.4;
        }
    }

    /**
     * 触发节拍效果
     */
    triggerBeatEffect(intensity = 1) {
        // 在玩家附近创建粒子爆发
        const position = new THREE.Vector3(
            (Math.random() - 0.5) * 10,
            2 + Math.random() * 3,
            -10 - Math.random() * 20
        );

        const colors = [0x00ffff, 0xff00ff, 0xffff00, 0x00ff00];
        const color = colors[Math.floor(Math.random() * colors.length)];

        this.createBeatBurst(position, color, intensity);
    }

    /**
     * 清理所有粒子
     */
    dispose() {
        if (this.ambientParticles) {
            this.scene.remove(this.ambientParticles);
            this.ambientParticles.geometry.dispose();
            this.ambientParticles.material.dispose();
        }

        this.particleGroups.forEach(group => {
            this.scene.remove(group.particles);
            group.particles.geometry.dispose();
            group.particles.material.dispose();
        });

        this.particleGroups = [];
    }
}

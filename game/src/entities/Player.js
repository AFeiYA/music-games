/**
 * Player.js - 玩家实体
 * 处理玩家移动、跳跃、动画
 */

import * as THREE from 'three';

export class Player {
    constructor(scene) {
        this.scene = scene;

        // 物理状态
        this.position = new THREE.Vector3(0, 0, 0);
        this.velocity = new THREE.Vector3(0, 0, 0);
        this.targetLane = 0; // -1, 0, 1 (左中右)
        this.currentLane = 0;

        // 移动参数
        this.moveSpeed = 15;
        this.laneWidth = 3;
        this.forwardSpeed = 30; // 前进速度

        // 跳跃参数
        this.isGrounded = true;
        this.isJumping = false;
        this.jumpForce = 12;
        this.gravity = 30;

        // 滑行参数
        this.isSliding = false;
        this.slideTimer = 0;
        this.slideDuration = 0.5;

        // 创建玩家模型
        this.createMesh();
    }

    createMesh() {
        // 玩家主体 - 发光的几何体
        const bodyGeometry = new THREE.CapsuleGeometry(0.4, 1.2, 8, 16);
        const bodyMaterial = new THREE.MeshStandardMaterial({
            color: 0x00ffff,
            emissive: 0x00ffff,
            emissiveIntensity: 0.5,
            metalness: 0.8,
            roughness: 0.2
        });

        this.mesh = new THREE.Mesh(bodyGeometry, bodyMaterial);
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;
        this.mesh.position.y = 1;

        // 创建外发光效果 (简单版)
        const glowGeometry = new THREE.CapsuleGeometry(0.5, 1.3, 8, 16);
        const glowMaterial = new THREE.MeshBasicMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 0.3,
            side: THREE.BackSide
        });
        this.glowMesh = new THREE.Mesh(glowGeometry, glowMaterial);
        this.mesh.add(this.glowMesh);

        // 玩家容器
        this.container = new THREE.Group();
        this.container.add(this.mesh);

        // 添加轨迹粒子效果（简化版）
        this.createTrail();

        this.scene.add(this.container);
    }

    createTrail() {
        // 简单的拖尾效果
        const trailGeometry = new THREE.BoxGeometry(0.2, 0.2, 2);
        const trailMaterial = new THREE.MeshBasicMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 0.5
        });

        this.trail = new THREE.Mesh(trailGeometry, trailMaterial);
        this.trail.position.z = 1.5;
        this.trail.position.y = 0.5;
        this.container.add(this.trail);
    }

    update(dt, inputManager) {
        // 处理横向移动
        this.handleHorizontalMovement(dt, inputManager);

        // 处理跳跃
        this.handleJump(dt, inputManager);

        // 处理滑行
        this.handleSlide(dt, inputManager);

        // 应用重力
        this.applyGravity(dt);

        // 更新位置
        this.updatePosition(dt);

        // 更新视觉效果
        this.updateVisuals(dt);
    }

    handleHorizontalMovement(dt, inputManager) {
        const horizontalInput = inputManager.getHorizontalAxis();

        if (horizontalInput !== 0) {
            this.targetLane = Math.max(-1, Math.min(1, this.targetLane + horizontalInput));
        }

        // 平滑移动到目标轨道
        const targetX = this.targetLane * this.laneWidth;
        this.currentLane = THREE.MathUtils.lerp(this.currentLane, this.targetLane, dt * 10);
        this.position.x = this.currentLane * this.laneWidth;
    }

    handleJump(dt, inputManager) {
        if (inputManager.isActionJustPressed('jump') && this.isGrounded && !this.isSliding) {
            this.velocity.y = this.jumpForce;
            this.isJumping = true;
            this.isGrounded = false;
        }
    }

    handleSlide(dt, inputManager) {
        if (inputManager.isActionJustPressed('slide') && this.isGrounded && !this.isSliding) {
            this.isSliding = true;
            this.slideTimer = this.slideDuration;
        }

        if (this.isSliding) {
            this.slideTimer -= dt;
            if (this.slideTimer <= 0) {
                this.isSliding = false;
            }
        }
    }

    applyGravity(dt) {
        if (!this.isGrounded) {
            this.velocity.y -= this.gravity * dt;
        }

        // 地面检测
        if (this.position.y + this.velocity.y * dt <= 0) {
            this.position.y = 0;
            this.velocity.y = 0;
            this.isGrounded = true;
            this.isJumping = false;
        }
    }

    updatePosition(dt) {
        // 应用速度
        this.position.y += this.velocity.y * dt;

        // 前进（实际上我们让世界向后移动，玩家保持在原点附近）
        // this.position.z -= this.forwardSpeed * dt;

        // 更新容器位置
        this.container.position.copy(this.position);
    }

    updateVisuals(dt) {
        // 跳跃时的旋转动画
        if (this.isJumping) {
            this.mesh.rotation.x += dt * 5;
        } else {
            this.mesh.rotation.x = THREE.MathUtils.lerp(this.mesh.rotation.x, 0, dt * 10);
        }

        // 滑行时的缩放
        if (this.isSliding) {
            this.mesh.scale.y = THREE.MathUtils.lerp(this.mesh.scale.y, 0.5, dt * 10);
            this.mesh.position.y = 0.5;
        } else {
            this.mesh.scale.y = THREE.MathUtils.lerp(this.mesh.scale.y, 1, dt * 10);
            this.mesh.position.y = 1;
        }

        // 左右移动时的倾斜
        const tiltAngle = -this.velocity.x * 0.05;
        this.container.rotation.z = THREE.MathUtils.lerp(this.container.rotation.z, tiltAngle, dt * 5);

        // 呼吸发光效果
        const glowIntensity = 0.3 + Math.sin(Date.now() * 0.005) * 0.1;
        this.glowMesh.material.opacity = glowIntensity;
    }

    // 获取碰撞盒
    getBoundingBox() {
        const halfWidth = 0.4;
        const height = this.isSliding ? 0.5 : 1.5;

        return new THREE.Box3(
            new THREE.Vector3(
                this.position.x - halfWidth,
                this.position.y,
                this.position.z - halfWidth
            ),
            new THREE.Vector3(
                this.position.x + halfWidth,
                this.position.y + height,
                this.position.z + halfWidth
            )
        );
    }
}

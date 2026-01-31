/**
 * CameraController.js - 摄像机控制器
 * 处理摄像机跟随、震动和特效
 */

import * as THREE from 'three';

export class CameraController {
    constructor(camera) {
        this.camera = camera;

        // 跟随参数
        this.followSpeed = 5;
        this.lookAheadDistance = 20;

        // 基础位置偏移
        this.baseOffset = new THREE.Vector3(0, 5, 12);
        this.currentOffset = this.baseOffset.clone();

        // 震动效果
        this.shakeIntensity = 0;
        this.shakeDecay = 5;
        this.shakeOffset = new THREE.Vector3();

        // 倾斜效果
        this.tiltAmount = 0;
        this.tiltSpeed = 5;

        // 音乐响应
        this.beatZoom = 0;
        this.beatZoomDecay = 3;

        // 目标
        this.target = new THREE.Vector3();
    }

    /**
     * 更新摄像机
     */
    update(dt, playerPosition, inputManager = null) {
        // 计算目标位置
        const targetPosition = new THREE.Vector3(
            playerPosition.x * 0.3 + this.shakeOffset.x,
            playerPosition.y + this.baseOffset.y + this.beatZoom * 0.5 + this.shakeOffset.y,
            playerPosition.z + this.baseOffset.z + this.shakeOffset.z
        );

        // 平滑跟随
        this.camera.position.lerp(targetPosition, dt * this.followSpeed);

        // 计算看向目标
        const lookTarget = new THREE.Vector3(
            playerPosition.x * 0.5,
            playerPosition.y + 1,
            playerPosition.z - this.lookAheadDistance
        );
        this.camera.lookAt(lookTarget);

        // 更新震动
        this.updateShake(dt);

        // 更新节拍缩放
        this.beatZoom = Math.max(0, this.beatZoom - dt * this.beatZoomDecay);

        // 倾斜效果（根据玩家水平移动）
        if (inputManager) {
            const horizontalInput = inputManager.getHorizontalAxis();
            this.tiltAmount = THREE.MathUtils.lerp(
                this.tiltAmount,
                horizontalInput * 0.1,
                dt * this.tiltSpeed
            );
            this.camera.rotation.z = this.tiltAmount;
        }
    }

    /**
     * 更新震动效果
     */
    updateShake(dt) {
        if (this.shakeIntensity > 0.01) {
            this.shakeOffset.x = (Math.random() - 0.5) * this.shakeIntensity;
            this.shakeOffset.y = (Math.random() - 0.5) * this.shakeIntensity;
            this.shakeOffset.z = (Math.random() - 0.5) * this.shakeIntensity * 0.5;

            this.shakeIntensity -= dt * this.shakeDecay;
        } else {
            this.shakeOffset.set(0, 0, 0);
            this.shakeIntensity = 0;
        }
    }

    /**
     * 触发震动
     */
    shake(intensity = 0.5, duration = 0.2) {
        this.shakeIntensity = intensity;
        this.shakeDecay = intensity / duration;
    }

    /**
     * 触发节拍效果
     */
    triggerBeat(intensity = 1) {
        this.beatZoom = intensity * 0.5;
    }

    /**
     * 触发碰撞效果
     */
    triggerHit() {
        this.shake(1.0, 0.3);
    }

    /**
     * 设置跟随速度
     */
    setFollowSpeed(speed) {
        this.followSpeed = speed;
    }

    /**
     * 设置基础偏移
     */
    setBaseOffset(x, y, z) {
        this.baseOffset.set(x, y, z);
    }

    /**
     * 重置摄像机
     */
    reset() {
        this.shakeIntensity = 0;
        this.shakeOffset.set(0, 0, 0);
        this.beatZoom = 0;
        this.tiltAmount = 0;
    }
}

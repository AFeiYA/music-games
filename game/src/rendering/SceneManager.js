/**
 * SceneManager.js - 场景管理器
 * 管理场景效果和音乐驱动的视觉反馈
 */

import * as THREE from 'three';

export class SceneManager {
    constructor(scene) {
        this.scene = scene;

        // 场景效果参数
        this.pulseIntensity = 0;
        this.colorCycleTime = 0;

        // 节拍效果
        this.beatPulse = 0;
        this.lastBeatTime = 0;
        this.beatCount = 0;

        // 颜色调色板
        this.colorPalette = [
            new THREE.Color(0x00ffff), // 青色
            new THREE.Color(0xff00ff), // 粉色
            new THREE.Color(0xffff00), // 黄色
            new THREE.Color(0x00ff00)  // 绿色
        ];
        this.currentColorIndex = 0;
        this.targetColor = this.colorPalette[0];

        // 场景灯光引用（由 Game 设置）
        this.lights = {
            ambient: null,
            directional: null,
            player: null,
            neon: []
        };

        // 背景渐变
        this.backgroundColors = [
            new THREE.Color(0x0a0a1a),
            new THREE.Color(0x1a0a2a),
            new THREE.Color(0x0a1a2a)
        ];
        this.currentBgIndex = 0;

        // 音频数据缓存
        this.audioData = {
            bass: 0,
            mid: 0,
            high: 0,
            overall: 0
        };
    }

    /**
     * 设置灯光引用
     */
    setLights(lights) {
        this.lights = { ...this.lights, ...lights };
    }

    update(dt, musicTime) {
        // 更新颜色循环
        this.colorCycleTime += dt * 0.1;

        // 节拍脉冲衰减
        this.beatPulse = Math.max(0, this.beatPulse - dt * 3);

        // 更新场景氛围效果
        this.updateAmbience(dt);

        // 更新灯光效果
        this.updateLights(dt);
    }

    updateAmbience(dt) {
        // 雾的动态变化
        if (this.scene.fog) {
            const baseFogNear = 50;
            const baseFogFar = 200;

            // 基于音频的雾效果
            const fogPulse = this.beatPulse * 10;
            this.scene.fog.near = baseFogNear - fogPulse - this.audioData.bass * 20;
            this.scene.fog.far = baseFogFar - fogPulse * 2 - this.audioData.bass * 30;
        }

        // 背景颜色缓慢变化
        // 这里可以根据音乐段落切换背景色
    }

    updateLights(dt) {
        // 玩家光源脉冲效果
        if (this.lights.player) {
            const basePIntensity = 1;
            const pulseIntensity = basePIntensity + this.beatPulse * 2 + this.audioData.bass * 1.5;
            this.lights.player.intensity = pulseIntensity;

            // 颜色随节拍变化
            if (this.beatPulse > 0.5) {
                this.lights.player.color.lerp(this.targetColor, dt * 5);
            }
        }

        // 霓虹灯光脉冲
        this.lights.neon.forEach((light, index) => {
            if (light) {
                const phase = this.colorCycleTime * 2 + index * Math.PI / 2;
                const pulse = Math.sin(phase) * 0.3 + 0.7;
                light.intensity = 0.5 * pulse + this.audioData.mid * 0.5;
            }
        });
    }

    /**
     * 触发节拍脉冲效果
     */
    triggerBeatPulse(intensity = 1) {
        this.beatPulse = intensity;
        this.beatCount++;

        // 每4拍切换颜色
        if (this.beatCount % 4 === 0) {
            this.currentColorIndex = (this.currentColorIndex + 1) % this.colorPalette.length;
            this.targetColor = this.colorPalette[this.currentColorIndex];
        }
    }

    /**
     * 根据音频能量更新场景
     */
    updateWithAudioData(bassEnergy, midEnergy, highEnergy) {
        this.audioData.bass = bassEnergy;
        this.audioData.mid = midEnergy;
        this.audioData.high = highEnergy;
        this.audioData.overall = (bassEnergy + midEnergy + highEnergy) / 3;

        // 根据低频更新雾的密度
        if (this.scene.fog) {
            const baseFogNear = 50;
            const baseFogFar = 200;
            this.scene.fog.near = baseFogNear - bassEnergy * 20;
            this.scene.fog.far = baseFogFar - bassEnergy * 50;
        }
    }

    /**
     * 获取当前节拍脉冲值
     */
    getBeatPulse() {
        return this.beatPulse;
    }

    /**
     * 获取音频数据
     */
    getAudioData() {
        return this.audioData;
    }

    /**
     * 计算基于时间的颜色
     */
    getCycleColor() {
        const hue = (this.colorCycleTime % 1);
        return new THREE.Color().setHSL(hue, 1, 0.5);
    }

    /**
     * 设置颜色调色板
     */
    setColorPalette(colors) {
        this.colorPalette = colors.map(c =>
            typeof c === 'string' ? new THREE.Color(c) : c
        );
    }

    /**
     * 触发场景闪光效果
     */
    triggerFlash(color = 0xffffff, intensity = 1) {
        // 可以通过临时增加环境光来实现闪光
        if (this.lights.ambient) {
            const originalIntensity = this.lights.ambient.intensity;
            this.lights.ambient.intensity = originalIntensity + intensity;

            // 渐退
            const fadeOut = () => {
                this.lights.ambient.intensity = THREE.MathUtils.lerp(
                    this.lights.ambient.intensity,
                    originalIntensity,
                    0.1
                );
                if (this.lights.ambient.intensity > originalIntensity + 0.01) {
                    requestAnimationFrame(fadeOut);
                } else {
                    this.lights.ambient.intensity = originalIntensity;
                }
            };
            fadeOut();
        }
    }
}

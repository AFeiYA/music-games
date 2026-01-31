/**
 * PostProcessing.js - 后处理效果
 * 添加 Bloom、色差等视觉效果
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// 自定义色差着色器
const ChromaticAberrationShader = {
    uniforms: {
        tDiffuse: { value: null },
        amount: { value: 0.003 },
        angle: { value: 0.0 }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float amount;
        uniform float angle;
        varying vec2 vUv;
        
        void main() {
            vec2 offset = amount * vec2(cos(angle), sin(angle));
            vec4 cr = texture2D(tDiffuse, vUv + offset);
            vec4 cg = texture2D(tDiffuse, vUv);
            vec4 cb = texture2D(tDiffuse, vUv - offset);
            gl_FragColor = vec4(cr.r, cg.g, cb.b, cg.a);
        }
    `
};

// 脉动着色器
const PulseShader = {
    uniforms: {
        tDiffuse: { value: null },
        time: { value: 0.0 },
        intensity: { value: 0.0 }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float time;
        uniform float intensity;
        varying vec2 vUv;
        
        void main() {
            vec2 center = vec2(0.5, 0.5);
            float dist = distance(vUv, center);
            
            // 边缘变暗效果
            float vignette = smoothstep(0.7, 0.3, dist);
            
            // 脉动波纹
            float wave = sin(dist * 20.0 - time * 5.0) * 0.5 + 0.5;
            wave *= intensity * 0.1;
            
            vec2 distortedUv = vUv + (vUv - center) * wave;
            vec4 color = texture2D(tDiffuse, distortedUv);
            
            // 应用暗角
            color.rgb *= 0.7 + vignette * 0.3;
            
            // 脉动时增加亮度
            color.rgb += intensity * 0.1;
            
            gl_FragColor = color;
        }
    `
};

export class PostProcessing {
    constructor(renderer, scene, camera) {
        this.renderer = renderer;
        this.scene = scene;
        this.camera = camera;

        // 效果参数
        this.bloomStrength = 1.5;
        this.bloomRadius = 0.4;
        this.bloomThreshold = 0.3;
        this.chromaticAberrationAmount = 0.003;

        // 音乐响应参数
        this.beatPulse = 0;
        this.time = 0;

        // 初始化后处理
        this.init();
    }

    init() {
        const width = window.innerWidth;
        const height = window.innerHeight;

        // 创建效果合成器
        this.composer = new EffectComposer(this.renderer);

        // 渲染通道
        const renderPass = new RenderPass(this.scene, this.camera);
        this.composer.addPass(renderPass);

        // Bloom 通道
        this.bloomPass = new UnrealBloomPass(
            new THREE.Vector2(width, height),
            this.bloomStrength,
            this.bloomRadius,
            this.bloomThreshold
        );
        this.composer.addPass(this.bloomPass);

        // 色差通道
        this.chromaticAberrationPass = new ShaderPass(ChromaticAberrationShader);
        this.chromaticAberrationPass.uniforms.amount.value = this.chromaticAberrationAmount;
        this.composer.addPass(this.chromaticAberrationPass);

        // 脉动通道
        this.pulsePass = new ShaderPass(PulseShader);
        this.pulsePass.uniforms.intensity.value = 0;
        this.composer.addPass(this.pulsePass);
    }

    /**
     * 更新后处理效果
     */
    update(dt) {
        this.time += dt;

        // 脉冲衰减
        this.beatPulse = Math.max(0, this.beatPulse - dt * 3);

        // 更新着色器参数
        this.pulsePass.uniforms.time.value = this.time;
        this.pulsePass.uniforms.intensity.value = this.beatPulse;

        // 根据脉冲调整 bloom
        this.bloomPass.strength = this.bloomStrength + this.beatPulse * 0.5;

        // 根据脉冲调整色差
        this.chromaticAberrationPass.uniforms.amount.value =
            this.chromaticAberrationAmount + this.beatPulse * 0.005;
    }

    /**
     * 触发节拍效果
     */
    triggerBeat(intensity = 1) {
        this.beatPulse = intensity;
    }

    /**
     * 根据音频数据更新效果
     */
    updateWithAudio(audioData) {
        if (!audioData) return;

        // 低频影响 bloom
        this.bloomPass.strength = this.bloomStrength + audioData.bass * 1.5;

        // 高频影响色差
        this.chromaticAberrationPass.uniforms.amount.value =
            this.chromaticAberrationAmount + audioData.high * 0.01;
    }

    /**
     * 渲染
     */
    render() {
        this.composer.render();
    }

    /**
     * 调整大小
     */
    onResize(width, height) {
        this.composer.setSize(width, height);
        this.bloomPass.resolution.set(width, height);
    }

    /**
     * 设置 Bloom 参数
     */
    setBloom(strength, radius, threshold) {
        this.bloomStrength = strength;
        this.bloomRadius = radius;
        this.bloomThreshold = threshold;

        this.bloomPass.strength = strength;
        this.bloomPass.radius = radius;
        this.bloomPass.threshold = threshold;
    }

    /**
     * 设置色差强度
     */
    setChromaticAberration(amount) {
        this.chromaticAberrationAmount = amount;
        this.chromaticAberrationPass.uniforms.amount.value = amount;
    }

    /**
     * 启用/禁用后处理
     */
    setEnabled(enabled) {
        this.enabled = enabled;
    }

    /**
     * 清理资源
     */
    dispose() {
        this.composer.dispose();
    }
}

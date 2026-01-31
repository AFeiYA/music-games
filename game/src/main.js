/**
 * main.js - 游戏入口文件
 * 初始化并启动游戏
 */

import { Game } from './core/Game.js';

// 等待 DOM 加载完成
document.addEventListener('DOMContentLoaded', () => {
    console.log('🎮 Music2Animation - 3D Music Rhythm Game');
    console.log('📦 Initializing...');

    // 获取 Canvas
    const canvas = document.getElementById('game-canvas');

    if (!canvas) {
        console.error('Canvas element not found!');
        return;
    }

    // 创建并启动游戏
    const game = new Game(canvas);

    // 将游戏实例暴露到全局（用于调试）
    window.game = game;

    console.log('✅ Game instance created');
});

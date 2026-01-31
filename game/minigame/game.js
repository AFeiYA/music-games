/**
 * game.js - 微信小游戏入口文件
 * 这个文件在构建时会被打包器生成
 * 此为模板文件，展示入口结构
 */

// 引入适配器 (必须在 Three.js 之前)
import { initMiniGameAdapter, isMiniGame } from './src/platform/WechatAdapter.js';

// 初始化小游戏适配
if (isMiniGame) {
    initMiniGameAdapter();
}

// 动态导入主游戏逻辑
import('./src/main.js').then(() => {
    console.log('🎮 Music2Animation loaded');
}).catch(err => {
    console.error('Failed to load game:', err);
});

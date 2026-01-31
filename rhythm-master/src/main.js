/**
 * main.js - 入口文件
 */

import { Game } from './Game.js';

// 等待 DOM 加载完成
document.addEventListener('DOMContentLoaded', async () => {
    const canvas = document.getElementById('game-canvas');
    const loadingEl = document.getElementById('loading');
    const startMenu = document.getElementById('start-menu');
    const startBtn = document.getElementById('start-btn');
    
    // 创建游戏实例
    const game = new Game(canvas);
    window.game = game;  // 暴露给全局，供 NoteTrack 获取时间
    
    // 加载关卡和音频
    loadingEl.textContent = '加载关卡数据...';
    
    const levelLoaded = await game.loadLevel(
        '/levels/jingle_bells_level.json',
        '/audio/Nol__Vive_le_vent__Jingle_Bells__piano_.mp3'
    );
    
    if (levelLoaded) {
        loadingEl.classList.add('hidden');
        startMenu.classList.remove('hidden');
    } else {
        loadingEl.textContent = '加载失败，请刷新页面重试';
    }
    
    // 开始按钮
    startBtn.addEventListener('click', () => {
        game.startGame();
    });
    
    // 空格键开始
    document.addEventListener('keydown', (e) => {
        if (e.code === 'Space' && !game.isPlaying) {
            e.preventDefault();
            game.startGame();
        }
    });
});

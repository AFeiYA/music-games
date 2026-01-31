/**
 * main.js - 入口文件 (带选歌界面)
 */

import { Game } from './Game.js';
import { SongManager } from './SongManager.js';

// 全局变量
let game = null;
let songManager = null;
let selectedSong = null;
let pendingAudioFile = null;

// DOM 元素
const songSelectEl = document.getElementById('song-select');
const gameCanvasEl = document.getElementById('game-canvas');
const loadingEl = document.getElementById('loading');
const songGridEl = document.getElementById('song-grid');
const startBtn = document.getElementById('start-game-btn');
const backBtn = document.getElementById('back-btn');
const uploadBox = document.getElementById('upload-box');
const fileInput = document.getElementById('file-input');
const uploadProgress = document.getElementById('upload-progress');
const progressFill = document.getElementById('progress-fill');
const progressText = document.getElementById('progress-text');
const scoreDisplay = document.getElementById('score-display');
const keyHints = document.getElementById('key-hints');

// 倒计时元素
const countdownOverlay = document.getElementById('countdown-overlay');
const countdownText = document.getElementById('countdown-text');
const tutorialHint = document.getElementById('tutorial-hint');

// 弹窗元素
const songModal = document.getElementById('song-modal');
const inputTitle = document.getElementById('input-title');
const inputArtist = document.getElementById('input-artist');
const inputDifficulty = document.getElementById('input-difficulty');
const modalCancel = document.getElementById('modal-cancel');
const modalConfirm = document.getElementById('modal-confirm');

// 初始化
document.addEventListener('DOMContentLoaded', async () => {
    // 初始化歌曲管理器
    songManager = new SongManager();
    
    // 加载歌曲列表
    await loadSongList();
    
    // 隐藏加载
    loadingEl.classList.add('hidden');
    
    // 设置事件监听
    setupEventListeners();
});

/**
 * 加载歌曲列表
 */
async function loadSongList() {
    const songs = await songManager.getSongList();
    renderSongList(songs);
}

/**
 * 渲染歌曲列表
 */
function renderSongList(songs) {
    songGridEl.innerHTML = '';
    
    songs.forEach((song, index) => {
        const card = document.createElement('div');
        card.className = 'song-card';
        card.dataset.index = index;
        
        const difficultyClass = getDifficultyClass(song.difficulty);
        const difficultyText = getDifficultyText(song.difficulty);
        
        card.innerHTML = `
            <div class="difficulty-badge ${difficultyClass}">${difficultyText}</div>
            <div class="song-info">
                <div class="song-cover">${song.icon || '🎵'}</div>
                <div class="song-details">
                    <div class="song-title">${song.title}</div>
                    <div class="song-artist">${song.artist}</div>
                    <div class="song-meta">
                        <span class="song-bpm">♫ ${song.bpm} BPM</span>
                        <span class="song-duration">⏱ ${formatDuration(song.duration)}</span>
                        <span class="song-notes">🎹 ${song.noteCount} 音符</span>
                    </div>
                </div>
            </div>
        `;
        
        card.addEventListener('click', () => selectSong(song, card));
        songGridEl.appendChild(card);
    });
}

/**
 * 选择歌曲
 */
function selectSong(song, cardEl) {
    // 移除其他选中状态
    document.querySelectorAll('.song-card').forEach(c => c.classList.remove('selected'));
    
    // 选中当前卡片
    cardEl.classList.add('selected');
    selectedSong = song;
    
    // 启用开始按钮
    startBtn.disabled = false;
    startBtn.textContent = `开始: ${song.title}`;
}

/**
 * 设置事件监听
 */
function setupEventListeners() {
    // 开始游戏
    startBtn.addEventListener('click', startGame);
    
    // 返回选歌
    backBtn.addEventListener('click', backToSongSelect);
    
    // 上传区域点击
    uploadBox.addEventListener('click', () => fileInput.click());
    
    // 文件选择
    fileInput.addEventListener('change', handleFileSelect);
    
    // 拖拽上传
    uploadBox.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadBox.classList.add('dragover');
    });
    
    uploadBox.addEventListener('dragleave', () => {
        uploadBox.classList.remove('dragover');
    });
    
    uploadBox.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadBox.classList.remove('dragover');
        
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleAudioFile(files[0]);
        }
    });
    
    // 弹窗按钮
    modalCancel.addEventListener('click', () => {
        songModal.classList.add('hidden');
        pendingAudioFile = null;
    });
    
    modalConfirm.addEventListener('click', confirmUpload);
    
    // 空格键快速开始
    document.addEventListener('keydown', (e) => {
        if (e.code === 'Space') {
            if (!songSelectEl.classList.contains('hidden') && selectedSong) {
                e.preventDefault();
                startGame();
            }
        }
        
        // ESC 返回
        if (e.code === 'Escape') {
            if (songSelectEl.classList.contains('hidden')) {
                backToSongSelect();
            }
        }
    });
}

/**
 * 处理文件选择
 */
function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file) {
        handleAudioFile(file);
    }
}

/**
 * 处理音频文件
 */
function handleAudioFile(file) {
    // 验证文件类型
    if (!file.type.startsWith('audio/')) {
        alert('请选择音频文件！');
        return;
    }
    
    // 保存文件引用
    pendingAudioFile = file;
    
    // 从文件名提取信息
    const fileName = file.name.replace(/\.[^/.]+$/, '');
    inputTitle.value = fileName;
    inputArtist.value = '';
    
    // 显示弹窗
    songModal.classList.remove('hidden');
}

/**
 * 确认上传
 */
async function confirmUpload() {
    if (!pendingAudioFile) return;
    
    const title = inputTitle.value.trim() || 'Unknown';
    const artist = inputArtist.value.trim() || 'Unknown';
    const difficulty = parseFloat(inputDifficulty.value);
    
    // 隐藏弹窗
    songModal.classList.add('hidden');
    
    // 显示进度
    uploadProgress.classList.add('active');
    progressFill.style.width = '0%';
    progressText.textContent = '读取音频文件...';
    
    try {
        // 创建 URL
        const audioUrl = URL.createObjectURL(pendingAudioFile);
        
        // 分析音频 (简化版 - 基于节拍估计)
        progressFill.style.width = '30%';
        progressText.textContent = '分析音频节奏...';
        
        const levelData = await songManager.analyzeAudioSimple(
            audioUrl,
            { title, artist, difficulty },
            (progress) => {
                progressFill.style.width = `${30 + progress * 60}%`;
            }
        );
        
        progressFill.style.width = '100%';
        progressText.textContent = '分析完成!';
        
        // 添加到歌曲列表
        const song = {
            id: `custom_${Date.now()}`,
            title: title,
            artist: artist,
            bpm: levelData.metadata.bpm,
            duration: levelData.metadata.duration,
            difficulty: difficulty,
            noteCount: levelData.collectibles.length,
            icon: '🎤',
            audioUrl: audioUrl,
            levelData: levelData,
            isCustom: true
        };
        
        songManager.addCustomSong(song);
        
        // 刷新列表
        await loadSongList();
        
        // 自动选中新歌曲
        setTimeout(() => {
            const cards = document.querySelectorAll('.song-card');
            const lastCard = cards[cards.length - 1];
            if (lastCard) {
                selectSong(song, lastCard);
            }
        }, 100);
        
    } catch (error) {
        console.error('分析失败:', error);
        progressText.textContent = '分析失败: ' + error.message;
    } finally {
        pendingAudioFile = null;
        
        // 延迟隐藏进度条
        setTimeout(() => {
            uploadProgress.classList.remove('active');
        }, 2000);
    }
}

/**
 * 开始游戏
 */
async function startGame() {
    if (!selectedSong) return;
    
    // 显示加载
    loadingEl.classList.remove('hidden');
    document.querySelector('.loading-text').textContent = '加载游戏...';
    
    try {
        // 隐藏选歌界面
        songSelectEl.classList.add('hidden');
        
        // 显示游戏元素
        gameCanvasEl.classList.add('active');
        scoreDisplay.classList.add('active');
        keyHints.classList.add('active');
        backBtn.classList.add('active');
        
        // 初始化游戏
        if (!game) {
            game = new Game(gameCanvasEl);
            window.game = game;
        }
        
        // 加载歌曲
        if (selectedSong.isCustom) {
            // 自定义歌曲 - 使用已分析的数据
            game.loadLevelData(selectedSong.levelData, selectedSong.audioUrl);
        } else {
            // 预设歌曲 - 从文件加载
            await game.loadLevel(selectedSong.levelPath, selectedSong.audioPath);
        }
        
        // 隐藏加载
        loadingEl.classList.add('hidden');
        
        // 显示教程提示
        tutorialHint.classList.add('active');
        
        // 2秒后开始倒计时
        setTimeout(() => {
            tutorialHint.classList.remove('active');
            startCountdown();
        }, 2000);
        
    } catch (error) {
        console.error('启动失败:', error);
        loadingEl.classList.add('hidden');
        alert('加载失败: ' + error.message);
        backToSongSelect();
    }
}

/**
 * 倒计时后开始游戏
 */
function startCountdown() {
    countdownOverlay.classList.add('active');
    let count = 3;
    
    const countInterval = setInterval(() => {
        if (count > 0) {
            countdownText.textContent = count;
            countdownText.style.animation = 'none';
            countdownText.offsetHeight; // Force reflow
            countdownText.style.animation = 'countdownPulse 0.5s ease-out';
            count--;
        } else {
            countdownText.textContent = '🎵 GO!';
            setTimeout(() => {
                countdownOverlay.classList.remove('active');
                game.startGame();
            }, 500);
            clearInterval(countInterval);
        }
    }, 800);
}

/**
 * 返回选歌界面
 */
function backToSongSelect() {
    // 停止游戏
    if (game && game.isPlaying) {
        game.stopGame();
    }
    
    // 隐藏游戏元素
    gameCanvasEl.classList.remove('active');
    scoreDisplay.classList.remove('active');
    keyHints.classList.remove('active');
    backBtn.classList.remove('active');
    countdownOverlay.classList.remove('active');
    tutorialHint.classList.remove('active');
    
    // 显示选歌界面
    songSelectEl.classList.remove('hidden');
    
    // 重置分数显示
    document.getElementById('score-display').textContent = '0';
    document.getElementById('combo-display').textContent = '';
}

/**
 * 获取难度样式类
 */
function getDifficultyClass(difficulty) {
    if (difficulty <= 0.4) return 'difficulty-easy';
    if (difficulty <= 0.6) return 'difficulty-normal';
    if (difficulty <= 0.8) return 'difficulty-hard';
    return 'difficulty-expert';
}

/**
 * 获取难度文本
 */
function getDifficultyText(difficulty) {
    if (difficulty <= 0.4) return 'EASY';
    if (difficulty <= 0.6) return 'NORMAL';
    if (difficulty <= 0.8) return 'HARD';
    return 'EXPERT';
}

/**
 * 格式化时长
 */
function formatDuration(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * main.js - 入口文件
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

// 弹窗
const songModal = document.getElementById('song-modal');
const inputTitle = document.getElementById('input-title');
const inputArtist = document.getElementById('input-artist');
const inputDifficulty = document.getElementById('input-difficulty');
const modalCancel = document.getElementById('modal-cancel');
const modalConfirm = document.getElementById('modal-confirm');

// 初始化
document.addEventListener('DOMContentLoaded', async () => {
    songManager = new SongManager();
    
    await loadSongList();
    
    loadingEl.classList.add('hidden');
    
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
                <div class="song-cover">${song.icon || '🥁'}</div>
                <div class="song-details">
                    <div class="song-title">${song.title}</div>
                    <div class="song-artist">${song.artist}</div>
                    <div class="song-meta">
                        <span class="song-bpm">♫ ${song.bpm} BPM</span>
                        <span class="song-duration">⏱ ${formatDuration(song.duration)}</span>
                        <span class="song-notes">🥁 ${song.noteCount || '?'} 鼓点</span>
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
    document.querySelectorAll('.song-card').forEach(c => c.classList.remove('selected'));
    cardEl.classList.add('selected');
    selectedSong = song;
    
    startBtn.disabled = false;
    startBtn.textContent = `开始: ${song.title}`;
}

/**
 * 设置事件监听
 */
function setupEventListeners() {
    startBtn.addEventListener('click', startGame);
    backBtn.addEventListener('click', backToSongSelect);
    
    uploadBox.addEventListener('click', () => fileInput.click());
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
        
        if (e.dataTransfer.files.length > 0) {
            handleAudioFile(e.dataTransfer.files[0]);
        }
    });
    
    // 弹窗
    modalCancel.addEventListener('click', () => {
        songModal.classList.add('hidden');
        pendingAudioFile = null;
    });
    
    modalConfirm.addEventListener('click', confirmUpload);
    
    // 快捷键
    document.addEventListener('keydown', (e) => {
        if (e.code === 'Space' && !songSelectEl.classList.contains('hidden') && selectedSong) {
            e.preventDefault();
            startGame();
        }
        
        if (e.code === 'Escape' && songSelectEl.classList.contains('hidden')) {
            backToSongSelect();
        }
    });
}

/**
 * 处理文件选择
 */
function handleFileSelect(e) {
    if (e.target.files[0]) {
        handleAudioFile(e.target.files[0]);
    }
}

/**
 * 处理音频文件
 */
function handleAudioFile(file) {
    if (!file.type.startsWith('audio/')) {
        alert('请选择音频文件！');
        return;
    }
    
    pendingAudioFile = file;
    
    const fileName = file.name.replace(/\.[^/.]+$/, '');
    inputTitle.value = fileName;
    inputArtist.value = '';
    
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
    
    songModal.classList.add('hidden');
    
    uploadProgress.classList.add('active');
    progressFill.style.width = '0%';
    progressText.textContent = '读取音频文件...';
    
    try {
        const audioUrl = URL.createObjectURL(pendingAudioFile);
        
        progressFill.style.width = '20%';
        progressText.textContent = '分析节奏和鼓点...';
        
        const levelData = await songManager.analyzeAudio(
            audioUrl,
            { title, artist, difficulty },
            (progress) => {
                progressFill.style.width = `${20 + progress * 70}%`;
            }
        );
        
        progressFill.style.width = '100%';
        progressText.textContent = `分析完成! 检测到 ${levelData.drumNotes.length} 个鼓点`;
        
        const song = {
            id: `custom_${Date.now()}`,
            title: title,
            artist: artist,
            bpm: levelData.metadata.bpm,
            duration: levelData.metadata.duration,
            difficulty: difficulty,
            noteCount: levelData.drumNotes.length,
            icon: '🎤',
            audioUrl: audioUrl,
            levelData: levelData,
            isCustom: true
        };
        
        songManager.addCustomSong(song);
        
        await loadSongList();
        
        setTimeout(() => {
            const cards = document.querySelectorAll('.song-card');
            const lastCard = cards[cards.length - 1];
            if (lastCard) selectSong(song, lastCard);
        }, 100);
        
    } catch (error) {
        console.error('分析失败:', error);
        progressText.textContent = '分析失败: ' + error.message;
    } finally {
        pendingAudioFile = null;
        setTimeout(() => uploadProgress.classList.remove('active'), 2000);
    }
}

/**
 * 开始游戏
 */
async function startGame() {
    if (!selectedSong) return;
    
    loadingEl.classList.remove('hidden');
    document.querySelector('.loading-text').textContent = '加载游戏...';
    
    try {
        songSelectEl.classList.add('hidden');
        
        gameCanvasEl.classList.add('active');
        scoreDisplay.classList.add('active');
        keyHints.classList.add('active');
        backBtn.classList.add('active');
        
        if (!game) {
            game = new Game(gameCanvasEl);
            window.game = game;
        }
        
        // 加载歌曲
        if (selectedSong.isDemo) {
            // Demo 模式 - 生成示例鼓谱，使用内部计时器
            const demoLevel = songManager.generateDemoLevel();
            game.levelData = demoLevel;
            game.noteTrack.loadNotes(demoLevel.drumNotes);
            game.useInternalTimer = true;
            console.log('🥁 Demo mode - follow the drum prompts!');
        } else if (selectedSong.isPreset) {
            // 预设歌曲 - 从文件加载
            console.log('🎵 Loading preset song:', selectedSong.title);
            const levelData = await songManager.loadPresetLevel(selectedSong.levelPath);
            await game.loadLevelData(levelData, selectedSong.audioPath);
            game.useInternalTimer = false;
        } else if (selectedSong.isCustom) {
            await game.loadLevelData(selectedSong.levelData, selectedSong.audioUrl);
            game.useInternalTimer = false;
        }
        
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
            countdownText.textContent = '🥁 GO!';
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
    if (game && game.isPlaying) {
        game.stopGame();
    }
    
    gameCanvasEl.classList.remove('active');
    scoreDisplay.classList.remove('active');
    keyHints.classList.remove('active');
    backBtn.classList.remove('active');
    countdownOverlay.classList.remove('active');
    tutorialHint.classList.remove('active');
    
    songSelectEl.classList.remove('hidden');
    
    document.getElementById('score-display').textContent = '0';
    document.getElementById('combo-display').textContent = '';
}

// 工具函数
function getDifficultyClass(difficulty) {
    if (difficulty <= 0.4) return 'difficulty-easy';
    if (difficulty <= 0.6) return 'difficulty-normal';
    if (difficulty <= 0.8) return 'difficulty-hard';
    return 'difficulty-expert';
}

function getDifficultyText(difficulty) {
    if (difficulty <= 0.4) return 'EASY';
    if (difficulty <= 0.6) return 'NORMAL';
    if (difficulty <= 0.8) return 'HARD';
    return 'EXPERT';
}

function formatDuration(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

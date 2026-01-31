import { Game } from './Game.js';
import { SongManager } from './SongManager.js';
import { GuitarAnalyzer } from './GuitarAnalyzer.js';

// DOM Elements
const songSelectScreen = document.getElementById('song-select');
const gameScreen = document.getElementById('game-screen');
const resultScreen = document.getElementById('result-screen');
const songList = document.getElementById('song-list');
const startBtn = document.getElementById('start-btn');
const uploadBtn = document.getElementById('upload-btn');
const fileInput = document.getElementById('file-input');
const backBtn = document.getElementById('back-btn');
const retryBtn = document.getElementById('retry-btn');
const backToMenuBtn = document.getElementById('back-to-menu-btn');

// HUD Elements
const scoreDisplay = document.getElementById('score-display');
const comboDisplay = document.getElementById('combo-display');
const multiplierDisplay = document.getElementById('multiplier-display');
const songTitleDisplay = document.getElementById('song-title');
const songProgressDisplay = document.getElementById('song-progress');
const feedbackDisplay = document.getElementById('feedback');

// Result Elements
const finalScore = document.getElementById('final-score');
const maxComboResult = document.getElementById('max-combo');
const perfectCountResult = document.getElementById('perfect-count');
const greatCountResult = document.getElementById('great-count');
const goodCountResult = document.getElementById('good-count');
const missCountResult = document.getElementById('miss-count');

// Countdown and tutorial elements
const countdownOverlay = document.getElementById('countdown-overlay');
const countdownText = document.getElementById('countdown-text');
const tutorialHint = document.getElementById('tutorial-hint');

// Key hint elements
const keyHints = document.querySelectorAll('.key-hint');

// Initialize
const songManager = new SongManager();
const analyzer = new GuitarAnalyzer();
let game = null;
let selectedSong = null;
let currentSongData = null;

// Render song list
function renderSongList() {
  songList.innerHTML = '';
  
  const songs = songManager.getAllSongs();
  songs.forEach(song => {
    const item = document.createElement('div');
    item.className = 'song-item';
    item.dataset.songId = song.id;
    
    item.innerHTML = `
      <div class="song-info">
        <h3>${song.name}</h3>
        <p>${song.artist}</p>
      </div>
      <span class="song-duration">${song.duration}</span>
    `;
    
    item.addEventListener('click', () => selectSong(song));
    songList.appendChild(item);
  });
}

function selectSong(song) {
  selectedSong = song;
  
  // Update UI
  document.querySelectorAll('.song-item').forEach(item => {
    item.classList.remove('selected');
    if (item.dataset.songId === song.id) {
      item.classList.add('selected');
    }
  });
  
  startBtn.disabled = false;
}

// Start game
async function startGame() {
  if (!selectedSong) return;
  
  // Show loading state
  startBtn.textContent = 'Loading...';
  startBtn.disabled = true;
  
  try {
    // Prepare song data
    if (selectedSong.isDemo) {
      currentSongData = {
        ...selectedSong,
        demoNotes: songManager.generateDemoNotes(60)
      };
    } else if (selectedSong.isPreset && selectedSong.levelUrl) {
      const levelData = await songManager.loadPresetLevel(selectedSong.levelUrl);
      currentSongData = {
        ...selectedSong,
        notes: levelData.notes
      };
    } else if (selectedSong.isCustom) {
      currentSongData = {
        ...selectedSong
      };
    } else {
      currentSongData = selectedSong;
    }
    
    // Initialize game
    const canvas = document.getElementById('game-canvas');
    game = new Game(canvas);
    
    // Setup callbacks
    game.onScoreUpdate = (score) => {
      scoreDisplay.textContent = score.toLocaleString();
    };
    
    game.onComboUpdate = (combo, multiplier) => {
      comboDisplay.textContent = `连击: ${combo}`;
      multiplierDisplay.textContent = `x${multiplier}`;
    };
    
    game.onFeedback = (type) => {
      showFeedback(type);
    };
    
    game.onTimeUpdate = (current, duration) => {
      songProgressDisplay.textContent = `${formatTime(current)} / ${formatTime(duration)}`;
    };
    
    game.onSongEnd = (results) => {
      showResults(results);
    };
    
    // Load song
    await game.loadSong(currentSongData);
    
    // Show game screen
    songSelectScreen.style.display = 'none';
    gameScreen.style.display = 'block';
    songTitleDisplay.textContent = selectedSong.name;
    
    // Show tutorial hint
    tutorialHint.style.display = 'block';
    
    // Start countdown after showing tutorial
    setTimeout(() => {
      tutorialHint.style.display = 'none';
      startCountdown();
    }, 2000);
    
  } catch (error) {
    console.error('Failed to start game:', error);
    alert('加载歌曲失败，请重试。');
  }
  
  startBtn.textContent = '🎵 开始游戏';
  startBtn.disabled = false;
}

// Countdown before game starts
function startCountdown() {
  countdownOverlay.style.display = 'flex';
  let count = 3;
  
  const countInterval = setInterval(() => {
    if (count > 0) {
      countdownText.textContent = count;
      countdownText.style.animation = 'none';
      countdownText.offsetHeight; // Force reflow
      countdownText.style.animation = 'pulse 0.5s ease-out';
      count--;
    } else {
      countdownText.textContent = '🎸 GO!';
      setTimeout(() => {
        countdownOverlay.style.display = 'none';
        game.start();
      }, 500);
      clearInterval(countInterval);
    }
  }, 800);
}

// Show feedback animation
function showFeedback(type) {
  feedbackDisplay.className = '';
  feedbackDisplay.offsetHeight; // Force reflow
  
  const texts = {
    perfect: '完美!',
    great: '很好!',
    good: '好',
    miss: '失误'
  };
  
  feedbackDisplay.textContent = texts[type] || '';
  feedbackDisplay.classList.add(type);
  feedbackDisplay.style.opacity = '1';
  
  setTimeout(() => {
    feedbackDisplay.style.opacity = '0';
  }, 300);
}

// Show results screen
function showResults(results) {
  finalScore.textContent = results.score.toLocaleString();
  maxComboResult.textContent = results.maxCombo;
  perfectCountResult.textContent = results.perfect;
  greatCountResult.textContent = results.great;
  goodCountResult.textContent = results.good;
  missCountResult.textContent = results.miss;
  
  resultScreen.style.display = 'flex';
}

// Format time as m:ss
function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// Handle file upload
async function handleFileUpload(file) {
  if (!file) return;
  
  uploadBtn.textContent = '分析中...';
  uploadBtn.disabled = true;
  
  try {
    // Analyze audio
    const result = await analyzer.analyzeFromFile(file);
    
    // Get duration
    const duration = await getAudioDuration(file);
    
    // Add custom song
    const song = songManager.addCustomSong({
      name: file.name.replace(/\.[^/.]+$/, ''),
      duration: formatTime(duration),
      audioFile: file,
      notes: result.notes,
      bpm: result.bpm
    });
    
    // Refresh list and select new song
    renderSongList();
    selectSong(song);
    
  } catch (error) {
    console.error('Failed to analyze audio:', error);
    alert('音频分析失败，请尝试其他文件。');
  }
  
  uploadBtn.textContent = '📁 上传音乐';
  uploadBtn.disabled = false;
}

function getAudioDuration(file) {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.src = URL.createObjectURL(file);
    audio.addEventListener('loadedmetadata', () => {
      resolve(audio.duration);
    });
    audio.addEventListener('error', () => {
      resolve(60); // Default duration
    });
  });
}

// Go back to song selection
function backToSongSelect() {
  if (game) {
    game.stop();
    game = null;
  }
  
  gameScreen.style.display = 'none';
  resultScreen.style.display = 'none';
  songSelectScreen.style.display = 'flex';
  
  // Reset displays
  scoreDisplay.textContent = '0';
  comboDisplay.textContent = '连击: 0';
  multiplierDisplay.textContent = 'x1';
  
  // Hide overlays
  countdownOverlay.style.display = 'none';
  tutorialHint.style.display = 'none';
}

// Handle key visual feedback
document.addEventListener('keydown', (e) => {
  const keyMap = { 'KeyA': 0, 'KeyS': 1, 'KeyD': 2, 'KeyF': 3, 'KeyG': 4 };
  const lane = keyMap[e.code];
  if (lane !== undefined) {
    keyHints[lane].classList.add('active');
  }
});

document.addEventListener('keyup', (e) => {
  const keyMap = { 'KeyA': 0, 'KeyS': 1, 'KeyD': 2, 'KeyF': 3, 'KeyG': 4 };
  const lane = keyMap[e.code];
  if (lane !== undefined) {
    keyHints[lane].classList.remove('active');
  }
});

// Event listeners
startBtn.addEventListener('click', startGame);
uploadBtn.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', (e) => handleFileUpload(e.target.files[0]));
backBtn.addEventListener('click', backToSongSelect);
retryBtn.addEventListener('click', () => {
  resultScreen.style.display = 'none';
  startGame();
});
backToMenuBtn.addEventListener('click', backToSongSelect);

// Initialize
renderSongList();
console.log('[GuitarMaster] Initialized');

import { GuitarTrack } from './GuitarTrack.js';
import { GuitarSounds } from './GuitarSounds.js';
import { AudioPlayer } from './AudioPlayer.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.track = new GuitarTrack(canvas);
    this.sounds = new GuitarSounds();
    this.audioPlayer = new AudioPlayer();
    
    // Game state
    this.isRunning = false;
    this.isPaused = false;
    this.gameStartTime = 0;
    this.useInternalTimer = false;
    
    // Score
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.multiplier = 1;
    
    // Hit counts
    this.perfectCount = 0;
    this.greatCount = 0;
    this.goodCount = 0;
    this.missCount = 0;
    
    // Key mappings (A S D F G)
    this.keyToLane = {
      'KeyA': 0,
      'KeyS': 1,
      'KeyD': 2,
      'KeyF': 3,
      'KeyG': 4
    };
    
    // Callbacks
    this.onScoreUpdate = null;
    this.onComboUpdate = null;
    this.onFeedback = null;
    this.onSongEnd = null;
    this.onTimeUpdate = null;
    
    // Bind event handlers
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.gameLoop = this.gameLoop.bind(this);
    
    // Listen for resize
    window.addEventListener('resize', () => this.track.resize());
  }

  async loadSong(songData) {
    console.log('[Game] Loading song:', songData);
    
    // Reset state
    this.resetGame();
    
    if (songData.isDemo) {
      // Demo mode - no audio
      this.useInternalTimer = true;
      const demoData = songData.demoNotes;
      this.track.setNotes(demoData.notes);
      return true;
    }
    
    // Load notes
    if (songData.notes) {
      this.track.setNotes(songData.notes);
    }
    
    // Load audio
    if (songData.audioUrl) {
      try {
        await this.audioPlayer.load(songData.audioUrl);
        this.useInternalTimer = false;
      } catch (error) {
        console.error('[Game] Failed to load audio:', error);
        this.useInternalTimer = true;
      }
    } else if (songData.audioFile) {
      try {
        await this.audioPlayer.loadFromFile(songData.audioFile);
        this.useInternalTimer = false;
      } catch (error) {
        console.error('[Game] Failed to load audio file:', error);
        this.useInternalTimer = true;
      }
    } else {
      this.useInternalTimer = true;
    }
    
    // Setup audio end callback
    this.audioPlayer.onEnd(() => {
      this.endGame();
    });
    
    return true;
  }

  resetGame() {
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.multiplier = 1;
    this.perfectCount = 0;
    this.greatCount = 0;
    this.goodCount = 0;
    this.missCount = 0;
  }

  start() {
    if (this.isRunning) return;
    
    console.log('[Game] Starting game');
    this.isRunning = true;
    this.isPaused = false;
    this.sounds.init();
    
    // Add event listeners
    document.addEventListener('keydown', this.handleKeyDown);
    document.addEventListener('keyup', this.handleKeyUp);
    
    // Start audio or internal timer
    if (this.useInternalTimer) {
      this.gameStartTime = performance.now();
    } else {
      this.audioPlayer.play();
    }
    
    // Start game loop
    this.lastFrameTime = performance.now();
    requestAnimationFrame(this.gameLoop);
  }

  pause() {
    this.isPaused = true;
    this.audioPlayer.pause();
  }

  resume() {
    this.isPaused = false;
    this.audioPlayer.play();
    requestAnimationFrame(this.gameLoop);
  }

  stop() {
    this.isRunning = false;
    this.audioPlayer.stop();
    document.removeEventListener('keydown', this.handleKeyDown);
    document.removeEventListener('keyup', this.handleKeyUp);
  }

  getCurrentTime() {
    if (this.useInternalTimer) {
      return (performance.now() - this.gameStartTime) / 1000;
    }
    return this.audioPlayer.getCurrentTime();
  }

  getDuration() {
    if (this.useInternalTimer) {
      return 60; // 1 minute demo
    }
    return this.audioPlayer.getDuration();
  }

  gameLoop(timestamp) {
    if (!this.isRunning || this.isPaused) return;
    
    const currentTime = this.getCurrentTime();
    
    // Update track
    const missedNotes = this.track.update(currentTime);
    
    // Handle missed notes
    for (const note of missedNotes) {
      this.handleMiss();
    }
    
    // Render
    this.track.render(currentTime);
    
    // Update time display
    if (this.onTimeUpdate) {
      this.onTimeUpdate(currentTime, this.getDuration());
    }
    
    // Check for game end (internal timer mode)
    if (this.useInternalTimer && currentTime >= 60) {
      this.endGame();
      return;
    }
    
    requestAnimationFrame(this.gameLoop);
  }

  handleKeyDown(event) {
    if (event.repeat) return;
    
    const lane = this.keyToLane[event.code];
    if (lane === undefined) return;
    
    event.preventDefault();
    
    // Visual feedback
    this.track.pressLane(lane);
    
    // Check for hit
    const currentTime = this.getCurrentTime();
    const result = this.track.checkHit(lane, currentTime);
    
    if (result) {
      this.handleHit(result.type, lane);
    } else {
      // No note to hit, just play strum sound
      this.sounds.playStrum(lane, false);
    }
  }

  handleKeyUp(event) {
    const lane = this.keyToLane[event.code];
    if (lane === undefined) return;
    
    this.track.releaseLane(lane);
  }

  handleHit(type, lane) {
    // Update combo
    this.combo++;
    if (this.combo > this.maxCombo) {
      this.maxCombo = this.combo;
    }
    
    // Update multiplier
    this.updateMultiplier();
    
    // Calculate points
    let points = 0;
    switch (type) {
      case 'perfect':
        points = 100 * this.multiplier;
        this.perfectCount++;
        this.sounds.playPerfect(lane);
        break;
      case 'great':
        points = 75 * this.multiplier;
        this.greatCount++;
        this.sounds.playStrum(lane, true);
        break;
      case 'good':
        points = 50 * this.multiplier;
        this.goodCount++;
        this.sounds.playStrum(lane, true);
        break;
    }
    
    this.score += points;
    
    // Callbacks
    if (this.onScoreUpdate) this.onScoreUpdate(this.score);
    if (this.onComboUpdate) this.onComboUpdate(this.combo, this.multiplier);
    if (this.onFeedback) this.onFeedback(type);
  }

  handleMiss() {
    this.combo = 0;
    this.multiplier = 1;
    this.missCount++;
    this.sounds.playMiss();
    
    if (this.onComboUpdate) this.onComboUpdate(0, 1);
    if (this.onFeedback) this.onFeedback('miss');
  }

  updateMultiplier() {
    if (this.combo >= 30) {
      this.multiplier = 4;
    } else if (this.combo >= 20) {
      this.multiplier = 3;
    } else if (this.combo >= 10) {
      this.multiplier = 2;
    } else {
      this.multiplier = 1;
    }
  }

  endGame() {
    console.log('[Game] Game ended');
    this.isRunning = false;
    this.audioPlayer.stop();
    
    document.removeEventListener('keydown', this.handleKeyDown);
    document.removeEventListener('keyup', this.handleKeyUp);
    
    if (this.onSongEnd) {
      this.onSongEnd({
        score: this.score,
        maxCombo: this.maxCombo,
        perfect: this.perfectCount,
        great: this.greatCount,
        good: this.goodCount,
        miss: this.missCount
      });
    }
  }

  getResults() {
    return {
      score: this.score,
      maxCombo: this.maxCombo,
      perfect: this.perfectCount,
      great: this.greatCount,
      good: this.goodCount,
      miss: this.missCount
    };
  }
}

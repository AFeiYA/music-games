// Guitar sound effects using Web Audio API
export class GuitarSounds {
  constructor() {
    this.audioContext = null;
    this.masterGain = null;
    this.initialized = false;
    
    // Guitar string frequencies (approximations for game feel)
    this.stringFrequencies = {
      0: 82.41,   // E2 (green)
      1: 110.00,  // A2 (red)
      2: 146.83,  // D3 (yellow)
      3: 196.00,  // G3 (blue)
      4: 246.94   // B3 (orange)
    };
  }

  init() {
    if (this.initialized) return;
    
    try {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      this.masterGain = this.audioContext.createGain();
      this.masterGain.gain.value = 0.4;
      this.masterGain.connect(this.audioContext.destination);
      this.initialized = true;
      console.log('[GuitarSounds] Initialized');
    } catch (e) {
      console.error('[GuitarSounds] Failed to initialize:', e);
    }
  }

  resume() {
    if (this.audioContext && this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }
  }

  // Play guitar strum sound for a lane
  playStrum(lane, isHit = true) {
    if (!this.initialized) this.init();
    if (!this.audioContext) return;

    this.resume();

    const now = this.audioContext.currentTime;
    const baseFreq = this.stringFrequencies[lane] || 196;

    // Create oscillators for guitar-like sound
    const oscillator1 = this.audioContext.createOscillator();
    const oscillator2 = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();
    const filter = this.audioContext.createBiquadFilter();

    // Guitar-like waveform
    oscillator1.type = 'sawtooth';
    oscillator2.type = 'triangle';
    
    oscillator1.frequency.setValueAtTime(baseFreq, now);
    oscillator2.frequency.setValueAtTime(baseFreq * 2, now); // Octave up

    // Low-pass filter for warmer sound
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isHit ? 2000 : 800, now);
    filter.Q.value = 2;

    // Envelope
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(isHit ? 0.3 : 0.1, now + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + (isHit ? 0.5 : 0.2));

    // Connect nodes
    oscillator1.connect(filter);
    oscillator2.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.masterGain);

    // Play
    oscillator1.start(now);
    oscillator2.start(now);
    oscillator1.stop(now + 0.6);
    oscillator2.stop(now + 0.6);
  }

  // Play chord (multiple lanes at once)
  playChord(lanes) {
    lanes.forEach(lane => {
      this.playStrum(lane, true);
    });
  }

  // Play miss sound
  playMiss() {
    if (!this.initialized) this.init();
    if (!this.audioContext) return;

    this.resume();

    const now = this.audioContext.currentTime;
    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(100, now);
    oscillator.frequency.exponentialRampToValueAtTime(50, now + 0.15);

    gainNode.gain.setValueAtTime(0.15, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

    oscillator.connect(gainNode);
    gainNode.connect(this.masterGain);

    oscillator.start(now);
    oscillator.stop(now + 0.2);
  }

  // Play perfect hit effect
  playPerfect(lane) {
    this.playStrum(lane, true);
    
    // Add sparkle effect
    if (!this.audioContext) return;
    
    const now = this.audioContext.currentTime;
    const osc = this.audioContext.createOscillator();
    const gain = this.audioContext.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1200, now);
    osc.frequency.exponentialRampToValueAtTime(2400, now + 0.1);
    
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
    
    osc.connect(gain);
    gain.connect(this.masterGain);
    
    osc.start(now);
    osc.stop(now + 0.2);
  }

  setVolume(volume) {
    if (this.masterGain) {
      this.masterGain.gain.value = volume * 0.4;
    }
  }
}

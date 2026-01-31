// Guitar Track - 5 lane falling notes visualization
export class GuitarTrack {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.notes = [];
    this.activeNotes = new Set();
    
    // 5 lanes configuration
    this.laneCount = 5;
    this.laneColors = [
      '#27ae60', // Green - A
      '#e74c3c', // Red - S
      '#f1c40f', // Yellow - D
      '#3498db', // Blue - F
      '#e67e22'  // Orange - G
    ];
    
    this.laneKeys = ['A', 'S', 'D', 'F', 'G'];
    
    // Timing windows (in seconds)
    this.perfectWindow = 0.05;
    this.greatWindow = 0.10;
    this.goodWindow = 0.15;
    this.missWindow = 0.20;
    
    // Visual settings
    this.noteSpeed = 600; // pixels per second (faster = notes fall quicker)
    this.strikeLineY = 0; // Will be set based on canvas height
    this.noteHeight = 30;
    this.noteRadius = 10;
    this.lookAheadTime = 2; // seconds to show notes before they reach strike line
    
    // Track pressed lanes
    this.pressedLanes = new Set();
    
    this.resize();
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    
    // Calculate lane dimensions
    this.laneWidth = Math.min(100, this.canvas.width / 7);
    this.trackWidth = this.laneWidth * this.laneCount;
    this.trackX = (this.canvas.width - this.trackWidth) / 2;
    this.strikeLineY = this.canvas.height - 150;
  }

  setNotes(notesData) {
    this.notes = notesData.map(note => ({
      time: note.time,
      lane: note.lane,
      duration: note.duration || 0,
      hit: false,
      missed: false,
      y: -100
    }));
    this.activeNotes.clear();
    console.log('[GuitarTrack] Loaded', this.notes.length, 'notes');
  }

  pressLane(lane) {
    this.pressedLanes.add(lane);
  }

  releaseLane(lane) {
    this.pressedLanes.delete(lane);
  }

  // Check for hit on a specific lane at current time
  checkHit(lane, currentTime) {
    let bestHit = null;
    let bestDiff = Infinity;
    let result = null;

    for (const note of this.notes) {
      if (note.hit || note.missed || note.lane !== lane) continue;

      const diff = Math.abs(currentTime - note.time);
      
      if (diff < bestDiff && diff <= this.missWindow) {
        bestDiff = diff;
        bestHit = note;
      }
    }

    if (bestHit) {
      bestHit.hit = true;
      
      if (bestDiff <= this.perfectWindow) {
        result = { type: 'perfect', note: bestHit };
      } else if (bestDiff <= this.greatWindow) {
        result = { type: 'great', note: bestHit };
      } else if (bestDiff <= this.goodWindow) {
        result = { type: 'good', note: bestHit };
      } else {
        result = { type: 'good', note: bestHit };
      }
    }

    return result;
  }

  // Update note positions and check for misses
  update(currentTime) {
    const missedNotes = [];

    for (const note of this.notes) {
      if (note.hit || note.missed) continue;

      // Calculate Y position based on time difference
      const timeDiff = note.time - currentTime;
      note.y = this.strikeLineY - (timeDiff * this.noteSpeed);

      // Check for miss (note passed the strike line)
      if (currentTime > note.time + this.missWindow) {
        note.missed = true;
        missedNotes.push(note);
      }
    }

    return missedNotes;
  }

  render(currentTime) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Debug: show current time and note count
    ctx.fillStyle = '#fff';
    ctx.font = '14px Arial';
    ctx.fillText(`Time: ${currentTime.toFixed(2)}s | Notes: ${this.notes.length}`, 10, 20);

    // Draw track background
    this.drawTrackBackground();
    
    // Draw lane dividers
    this.drawLaneDividers();
    
    // Draw strike line
    this.drawStrikeLine();
    
    // Draw notes
    this.drawNotes(currentTime);
    
    // Draw lane press effects
    this.drawLanePressEffects();
  }

  drawTrackBackground() {
    const ctx = this.ctx;
    const gradient = ctx.createLinearGradient(0, 0, 0, this.canvas.height);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0.3)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0.8)');
    
    ctx.fillStyle = gradient;
    ctx.fillRect(this.trackX, 0, this.trackWidth, this.canvas.height);
  }

  drawLaneDividers() {
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 2;

    for (let i = 0; i <= this.laneCount; i++) {
      const x = this.trackX + i * this.laneWidth;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.canvas.height);
      ctx.stroke();
    }
  }

  drawStrikeLine() {
    const ctx = this.ctx;
    
    // Glow effect
    ctx.shadowBlur = 20;
    ctx.shadowColor = '#fff';
    
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(this.trackX, this.strikeLineY);
    ctx.lineTo(this.trackX + this.trackWidth, this.strikeLineY);
    ctx.stroke();
    
    ctx.shadowBlur = 0;

    // Draw strike buttons
    for (let i = 0; i < this.laneCount; i++) {
      const x = this.trackX + i * this.laneWidth + this.laneWidth / 2;
      const isPressed = this.pressedLanes.has(i);
      
      ctx.beginPath();
      ctx.arc(x, this.strikeLineY, 25, 0, Math.PI * 2);
      
      if (isPressed) {
        ctx.fillStyle = this.laneColors[i];
        ctx.shadowBlur = 30;
        ctx.shadowColor = this.laneColors[i];
      } else {
        ctx.fillStyle = 'rgba(50, 50, 50, 0.8)';
        ctx.shadowBlur = 0;
      }
      ctx.fill();
      
      ctx.strokeStyle = this.laneColors[i];
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
  }

  drawNotes(currentTime) {
    const ctx = this.ctx;
    
    for (const note of this.notes) {
      if (note.hit || note.missed) continue;
      
      // Only draw notes that are visible
      if (note.y < -50 || note.y > this.canvas.height + 50) continue;

      const x = this.trackX + note.lane * this.laneWidth + this.laneWidth / 2;
      const color = this.laneColors[note.lane];

      // Draw note glow
      ctx.shadowBlur = 15;
      ctx.shadowColor = color;

      // Draw note body
      ctx.beginPath();
      ctx.arc(x, note.y, 20, 0, Math.PI * 2);
      
      const gradient = ctx.createRadialGradient(x, note.y, 0, x, note.y, 20);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, this.darkenColor(color, 0.3));
      ctx.fillStyle = gradient;
      ctx.fill();

      // Note border
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.shadowBlur = 0;

      // Draw sustained note tail if duration > 0
      if (note.duration > 0) {
        const tailLength = note.duration * this.noteSpeed;
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.5;
        ctx.fillRect(x - 8, note.y - tailLength, 16, tailLength);
        ctx.globalAlpha = 1;
      }
    }
  }

  drawLanePressEffects() {
    const ctx = this.ctx;
    
    for (const lane of this.pressedLanes) {
      const x = this.trackX + lane * this.laneWidth + this.laneWidth / 2;
      const color = this.laneColors[lane];
      
      // Draw press effect beam
      ctx.globalAlpha = 0.3;
      const gradient = ctx.createLinearGradient(0, this.strikeLineY - 100, 0, this.strikeLineY);
      gradient.addColorStop(0, 'transparent');
      gradient.addColorStop(1, color);
      
      ctx.fillStyle = gradient;
      ctx.fillRect(x - this.laneWidth / 3, this.strikeLineY - 100, this.laneWidth * 2/3, 100);
      ctx.globalAlpha = 1;
    }
  }

  darkenColor(hex, factor) {
    const num = parseInt(hex.slice(1), 16);
    const r = Math.floor((num >> 16) * (1 - factor));
    const g = Math.floor(((num >> 8) & 0x00FF) * (1 - factor));
    const b = Math.floor((num & 0x0000FF) * (1 - factor));
    return `rgb(${r}, ${g}, ${b})`;
  }

  // Get statistics
  getStats() {
    let hit = 0, missed = 0, remaining = 0;
    for (const note of this.notes) {
      if (note.hit) hit++;
      else if (note.missed) missed++;
      else remaining++;
    }
    return { hit, missed, remaining, total: this.notes.length };
  }
}

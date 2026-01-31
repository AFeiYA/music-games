// Analyze audio to generate guitar notes
export class GuitarAnalyzer {
  constructor() {
    this.audioContext = null;
  }

  async analyzeAudio(audioBuffer) {
    console.log('[GuitarAnalyzer] Starting analysis...');
    
    // Create offline context for analysis
    this.audioContext = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(
      audioBuffer.numberOfChannels,
      audioBuffer.length,
      audioBuffer.sampleRate
    );

    const sampleRate = audioBuffer.sampleRate;
    const channelData = audioBuffer.getChannelData(0);
    
    // Detect tempo
    const bpm = this.detectBPM(channelData, sampleRate);
    console.log('[GuitarAnalyzer] Detected BPM:', bpm);
    
    // Generate notes based on rhythm and energy
    const notes = this.generateNotes(channelData, sampleRate, bpm, audioBuffer.duration);
    
    console.log('[GuitarAnalyzer] Generated', notes.length, 'notes');
    return { notes, bpm };
  }

  detectBPM(channelData, sampleRate) {
    // Simple energy-based BPM detection
    const windowSize = Math.floor(sampleRate * 0.02); // 20ms windows
    const energies = [];
    
    for (let i = 0; i < channelData.length; i += windowSize) {
      let energy = 0;
      for (let j = 0; j < windowSize && i + j < channelData.length; j++) {
        energy += channelData[i + j] * channelData[i + j];
      }
      energies.push(Math.sqrt(energy / windowSize));
    }
    
    // Find peaks
    const peaks = [];
    const threshold = this.getThreshold(energies);
    
    for (let i = 1; i < energies.length - 1; i++) {
      if (energies[i] > threshold && 
          energies[i] > energies[i-1] && 
          energies[i] > energies[i+1]) {
        peaks.push(i * windowSize / sampleRate);
      }
    }
    
    // Calculate average interval between peaks
    if (peaks.length < 2) return 120;
    
    let totalInterval = 0;
    let count = 0;
    for (let i = 1; i < Math.min(peaks.length, 50); i++) {
      const interval = peaks[i] - peaks[i-1];
      if (interval > 0.2 && interval < 2) {
        totalInterval += interval;
        count++;
      }
    }
    
    if (count === 0) return 120;
    
    const avgInterval = totalInterval / count;
    let bpm = 60 / avgInterval;
    
    // Normalize to reasonable range
    while (bpm > 180) bpm /= 2;
    while (bpm < 60) bpm *= 2;
    
    return Math.round(bpm);
  }

  getThreshold(energies) {
    const sorted = [...energies].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length * 0.7)];
  }

  generateNotes(channelData, sampleRate, bpm, duration) {
    const notes = [];
    const beatInterval = 60 / bpm;
    const windowSize = Math.floor(sampleRate * 0.05); // 50ms analysis window
    
    // Frequency bands for 5 lanes
    const bands = [
      { min: 0, max: 150 },      // Bass - Lane 0 (Green)
      { min: 150, max: 400 },    // Low-mid - Lane 1 (Red)
      { min: 400, max: 1000 },   // Mid - Lane 2 (Yellow)
      { min: 1000, max: 2500 },  // High-mid - Lane 3 (Blue)
      { min: 2500, max: 8000 }   // High - Lane 4 (Orange)
    ];

    // Generate notes on beat subdivisions
    const noteTimes = [];
    for (let t = beatInterval; t < duration - 0.5; t += beatInterval / 2) {
      noteTimes.push(t);
    }

    // Analyze energy at each potential note time
    for (const time of noteTimes) {
      const sampleIndex = Math.floor(time * sampleRate);
      if (sampleIndex + windowSize >= channelData.length) continue;

      // Get energy for this window
      const energyPerBand = this.getFrequencyBandEnergies(
        channelData, 
        sampleIndex, 
        windowSize, 
        sampleRate, 
        bands
      );

      // Decide which lanes get notes based on energy
      const threshold = 0.02;
      const maxEnergy = Math.max(...energyPerBand);
      
      if (maxEnergy > threshold) {
        // Find lanes with significant energy
        const activeLanes = [];
        for (let i = 0; i < 5; i++) {
          if (energyPerBand[i] > threshold * 0.5) {
            activeLanes.push(i);
          }
        }

        // Limit to 1-3 simultaneous notes for playability
        const selectedLanes = this.selectLanes(activeLanes, time);
        
        for (const lane of selectedLanes) {
          notes.push({
            time: Math.round(time * 1000) / 1000,
            lane: lane,
            duration: 0
          });
        }
      }
    }

    // Post-process: ensure reasonable note density
    return this.filterNotes(notes, bpm);
  }

  getFrequencyBandEnergies(channelData, startIndex, windowSize, sampleRate, bands) {
    // Simple RMS energy per band using time-domain approximation
    const energies = [0, 0, 0, 0, 0];
    
    // Apply simple bandpass approximation
    for (let i = 0; i < windowSize; i++) {
      const sample = channelData[startIndex + i];
      const energy = sample * sample;
      
      // Distribute energy based on position in window (crude frequency approximation)
      const freq = Math.abs(sample) * 4000;
      
      for (let b = 0; b < bands.length; b++) {
        if (freq >= bands[b].min && freq < bands[b].max) {
          energies[b] += energy;
        }
      }
    }
    
    return energies.map(e => Math.sqrt(e / windowSize));
  }

  selectLanes(activeLanes, time) {
    if (activeLanes.length === 0) return [];
    if (activeLanes.length <= 2) return activeLanes;
    
    // Use time as seed for pseudo-random selection
    const seed = Math.floor(time * 1000);
    const shuffled = activeLanes
      .map((lane, i) => ({ lane, sort: (seed * (i + 1)) % 100 }))
      .sort((a, b) => a.sort - b.sort);
    
    // Return 1-2 lanes
    const count = 1 + (seed % 2);
    return shuffled.slice(0, count).map(x => x.lane);
  }

  filterNotes(notes, bpm) {
    const minInterval = 60 / bpm / 4; // Minimum 1/4 beat between same-lane notes
    const filtered = [];
    const lastNoteTime = {};

    for (const note of notes) {
      const lastTime = lastNoteTime[note.lane] || -Infinity;
      
      if (note.time - lastTime >= minInterval) {
        filtered.push(note);
        lastNoteTime[note.lane] = note.time;
      }
    }

    return filtered;
  }

  // Analyze from audio element or URL
  async analyzeFromURL(url) {
    const response = await fetch(url);
    const arrayBuffer = await response.arrayBuffer();
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
    return this.analyzeAudio(audioBuffer);
  }

  // Analyze from File object
  async analyzeFromFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const audioContext = new (window.AudioContext || window.webkitAudioContext)();
          const audioBuffer = await audioContext.decodeAudioData(e.target.result);
          const result = await this.analyzeAudio(audioBuffer);
          resolve(result);
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  }
}

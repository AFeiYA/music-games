// Manage song list and custom uploads
export class SongManager {
  constructor() {
    this.songs = [];
    this.customSongs = [];
    this.loadPresetSongs();
    this.loadCustomSongs();
  }

  loadPresetSongs() {
    // Preset songs included with the game
    this.songs = [
      {
        id: 'jingle_bells',
        name: 'Jingle Bells',
        artist: 'Traditional (Piano)',
        duration: '0:48',
        audioUrl: '/audio/Nol__Vive_le_vent__Jingle_Bells__piano_.mp3',
        levelUrl: '/levels/jingle_bells_level.json',
        isPreset: true
      },
      {
        id: 'demo',
        name: 'Demo Mode',
        artist: 'Auto-generated',
        duration: '1:00',
        audioUrl: null,
        isDemo: true
      }
    ];
  }

  loadCustomSongs() {
    // Load custom songs from localStorage
    try {
      const saved = localStorage.getItem('guitar-master-custom-songs');
      if (saved) {
        this.customSongs = JSON.parse(saved);
      }
    } catch (e) {
      console.warn('Failed to load custom songs:', e);
    }
  }

  saveCustomSongs() {
    try {
      localStorage.setItem('guitar-master-custom-songs', JSON.stringify(this.customSongs));
    } catch (e) {
      console.warn('Failed to save custom songs:', e);
    }
  }

  getAllSongs() {
    return [...this.songs, ...this.customSongs];
  }

  addCustomSong(songData) {
    const song = {
      id: 'custom_' + Date.now(),
      name: songData.name || 'Custom Song',
      artist: 'Custom',
      duration: songData.duration || '0:00',
      audioFile: songData.audioFile,
      notes: songData.notes,
      bpm: songData.bpm,
      isCustom: true
    };
    this.customSongs.push(song);
    this.saveCustomSongs();
    return song;
  }

  getSongById(id) {
    return this.getAllSongs().find(s => s.id === id);
  }

  // Load preset level and convert to guitar format
  async loadPresetLevel(levelUrl) {
    try {
      const response = await fetch(levelUrl);
      const levelData = await response.json();
      
      // Convert rhythm-master collectibles to guitar notes
      const notes = levelData.collectibles.map(c => ({
        time: c.time,
        lane: c.lane % 5, // Map to 5 lanes
        duration: 0
      }));
      
      return {
        notes,
        bpm: levelData.metadata?.bpm || 120,
        duration: levelData.metadata?.duration || 60
      };
    } catch (error) {
      console.error('Failed to load preset level:', error);
      return null;
    }
  }

  // Generate demo notes
  generateDemoNotes(duration = 60) {
    const notes = [];
    const bpm = 120;
    const beatInterval = 60 / bpm;
    
    for (let t = 2; t < duration; t += beatInterval / 2) {
      // Generate 1-2 notes per beat
      const noteCount = 1 + Math.floor(Math.random() * 2);
      const usedLanes = new Set();
      
      for (let n = 0; n < noteCount; n++) {
        let lane;
        do {
          lane = Math.floor(Math.random() * 5);
        } while (usedLanes.has(lane));
        usedLanes.add(lane);
        
        notes.push({
          time: Math.round(t * 1000) / 1000,
          lane: lane,
          duration: 0
        });
      }
    }
    
    return { notes, bpm, duration };
  }
}

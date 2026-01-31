"""
analyzer.py - 音频分析模块
从 audio-analyzer 复用核心逻辑
"""

import librosa
import numpy as np
from scipy import signal


class AudioAnalyzer:
    def __init__(self, audio_path):
        self.audio_path = audio_path
        self.y = None
        self.sr = None
        
    def analyze(self):
        """执行完整音频分析"""
        print(f"Loading audio: {self.audio_path}")
        
        # 加载音频
        self.y, self.sr = librosa.load(self.audio_path, sr=22050)
        duration = librosa.get_duration(y=self.y, sr=self.sr)
        
        print(f"Duration: {duration:.2f}s, Sample rate: {self.sr}")
        
        # 节拍检测
        tempo, beat_frames = librosa.beat.beat_track(y=self.y, sr=self.sr)
        beat_times = librosa.frames_to_time(beat_frames, sr=self.sr)
        
        # 处理 tempo (可能是数组)
        if hasattr(tempo, '__len__'):
            tempo = float(tempo[0]) if len(tempo) > 0 else 120.0
        else:
            tempo = float(tempo)
        
        print(f"BPM: {tempo:.1f}, Beats: {len(beat_times)}")
        
        # Onset 检测
        onset_env = librosa.onset.onset_strength(y=self.y, sr=self.sr)
        onset_frames = librosa.onset.onset_detect(
            onset_envelope=onset_env,
            sr=self.sr,
            backtrack=False
        )
        onset_times = librosa.frames_to_time(onset_frames, sr=self.sr)
        
        # 计算 onset 强度
        onset_strengths = onset_env[onset_frames] if len(onset_frames) > 0 else []
        if len(onset_strengths) > 0:
            onset_strengths = onset_strengths / np.max(onset_strengths)
        
        # 频谱分析
        S = np.abs(librosa.stft(self.y))
        
        # 分频段能量
        freqs = librosa.fft_frequencies(sr=self.sr)
        bass_mask = freqs < 250
        mid_mask = (freqs >= 250) & (freqs < 2000)
        high_mask = freqs >= 2000
        
        bass_energy = np.mean(S[bass_mask, :], axis=0)
        mid_energy = np.mean(S[mid_mask, :], axis=0)
        high_energy = np.mean(S[high_mask, :], axis=0)
        
        # 归一化
        def normalize(arr):
            if np.max(arr) > 0:
                return arr / np.max(arr)
            return arr
        
        bass_curve = normalize(bass_energy).tolist()
        mid_curve = normalize(mid_energy).tolist()
        high_curve = normalize(high_energy).tolist()
        
        # 总能量曲线
        total_energy = librosa.feature.rms(y=self.y)[0]
        energy_curve = normalize(total_energy).tolist()
        
        # 构建结果
        beats = []
        for i, time in enumerate(beat_times):
            is_downbeat = i % 4 == 0
            beats.append({
                'time': float(time),
                'strength': 1.0 if is_downbeat else 0.7,
                'is_downbeat': is_downbeat
            })
        
        onsets = []
        for i, time in enumerate(onset_times):
            strength = float(onset_strengths[i]) if i < len(onset_strengths) else 0.5
            # 根据频率分配频段
            frame = onset_frames[i] if i < len(onset_frames) else 0
            if frame < len(bass_energy) and bass_energy[frame] > mid_energy[frame]:
                band = 'bass'
            elif frame < len(high_energy) and high_energy[frame] > mid_energy[frame]:
                band = 'high'
            else:
                band = 'mid'
            
            onsets.append({
                'time': float(time),
                'strength': strength,
                'frequency_band': band
            })
        
        return {
            'duration': float(duration),
            'sample_rate': self.sr,
            'bpm': round(tempo, 1),
            'beats': beats,
            'onsets': onsets,
            'energy_curve': energy_curve,
            'bass_curve': bass_curve,
            'mid_curve': mid_curve,
            'high_curve': high_curve
        }

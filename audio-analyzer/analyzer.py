"""
Music2Animation - 音频分析器
提取音乐特征用于程序化场景生成

功能：
- 节拍检测 (BPM, 节拍点)
- 能量分析 (RMS, 动态范围)
- 频谱分析 (低/中/高频能量)
- 音乐结构识别 (段落划分)
- Onset 检测 (音符起始点)
"""

import numpy as np
import librosa
import librosa.display
import json
from dataclasses import dataclass, asdict
from typing import List, Dict, Any, Optional, Tuple
import warnings

warnings.filterwarnings('ignore')


@dataclass
class BeatInfo:
    """节拍信息"""
    time: float  # 时间点 (秒)
    strength: float  # 强度 (0-1)
    is_downbeat: bool  # 是否是强拍


@dataclass
class OnsetInfo:
    """Onset 信息 (音符起始点)"""
    time: float
    strength: float
    frequency_band: str  # 'low', 'mid', 'high'


@dataclass
class SegmentInfo:
    """音乐段落信息"""
    start_time: float
    end_time: float
    label: str  # 'intro', 'verse', 'chorus', 'bridge', 'outro'
    energy_level: float  # 平均能量 (0-1)


@dataclass
class AudioFeatures:
    """音频特征数据"""
    # 基础信息
    duration: float
    sample_rate: int
    bpm: float
    
    # 节拍
    beats: List[BeatInfo]
    downbeats: List[float]
    
    # Onset
    onsets: List[OnsetInfo]
    
    # 能量曲线 (每 0.1 秒一个采样点)
    energy_curve: List[float]
    bass_curve: List[float]
    mid_curve: List[float]
    high_curve: List[float]
    
    # 段落
    segments: List[SegmentInfo]
    
    # 统计信息
    energy_mean: float
    energy_std: float
    dynamic_range: float


class AudioAnalyzer:
    """音频分析器"""
    
    def __init__(self, audio_path: str, sr: int = 22050):
        """
        初始化分析器
        
        Args:
            audio_path: 音频文件路径
            sr: 采样率
        """
        self.audio_path = audio_path
        self.sr = sr
        
        # 加载音频
        print(f"🎵 Loading audio: {audio_path}")
        self.y, self.sr = librosa.load(audio_path, sr=sr)
        self.duration = librosa.get_duration(y=self.y, sr=self.sr)
        print(f"   Duration: {self.duration:.2f}s, Sample rate: {self.sr}Hz")
        
        # 计算基础特征
        self._compute_stft()
        self._compute_mel()
    
    def _compute_stft(self):
        """计算短时傅里叶变换"""
        self.stft = librosa.stft(self.y)
        self.stft_mag = np.abs(self.stft)
    
    def _compute_mel(self):
        """计算梅尔频谱"""
        self.mel_spec = librosa.feature.melspectrogram(y=self.y, sr=self.sr)
        self.mel_db = librosa.power_to_db(self.mel_spec, ref=np.max)
    
    def detect_tempo_and_beats(self) -> Tuple[float, List[BeatInfo], List[float]]:
        """
        检测 BPM 和节拍点
        
        Returns:
            (bpm, beats, downbeats)
        """
        print("🥁 Detecting tempo and beats...")
        
        # 计算 onset strength
        onset_env = librosa.onset.onset_strength(y=self.y, sr=self.sr)
        
        # 检测 BPM
        tempo, beat_frames = librosa.beat.beat_track(
            y=self.y, sr=self.sr, onset_envelope=onset_env
        )
        
        # 转换为时间
        beat_times = librosa.frames_to_time(beat_frames, sr=self.sr)
        
        # 计算每个节拍的强度
        beat_strengths = onset_env[beat_frames] if len(beat_frames) > 0 else []
        if len(beat_strengths) > 0:
            beat_strengths = beat_strengths / np.max(beat_strengths)
        
        # 检测强拍 (downbeats)
        try:
            _, downbeat_frames = librosa.beat.beat_track(
                y=self.y, sr=self.sr, units='frames'
            )
            # 假设每4拍一个强拍
            downbeat_indices = list(range(0, len(beat_times), 4))
            downbeat_times = [beat_times[i] for i in downbeat_indices if i < len(beat_times)]
        except:
            downbeat_times = beat_times[::4].tolist() if len(beat_times) >= 4 else []
        
        # 创建 BeatInfo 列表
        beats = []
        for i, (time, strength) in enumerate(zip(beat_times, beat_strengths)):
            is_downbeat = i % 4 == 0
            beats.append(BeatInfo(
                time=float(time),
                strength=float(strength),
                is_downbeat=is_downbeat
            ))
        
        bpm = float(tempo) if isinstance(tempo, (int, float, np.floating)) else float(tempo[0])
        print(f"   BPM: {bpm:.1f}, Beats: {len(beats)}, Downbeats: {len(downbeat_times)}")
        
        return bpm, beats, downbeat_times
    
    def detect_onsets(self) -> List[OnsetInfo]:
        """
        检测 Onset 点 (音符起始)
        按频段分类：低频、中频、高频
        
        Returns:
            onset 列表
        """
        print("🎹 Detecting onsets...")
        
        onsets = []
        
        # 频段定义 (Hz)
        bands = {
            'low': (20, 250),
            'mid': (250, 2000),
            'high': (2000, 8000)
        }
        
        for band_name, (low_freq, high_freq) in bands.items():
            # 带通滤波
            y_band = librosa.effects.preemphasis(self.y)
            
            # 计算该频段的 onset
            onset_env = librosa.onset.onset_strength(
                y=y_band, sr=self.sr,
                fmin=low_freq, fmax=high_freq
            )
            
            # 检测 onset 帧
            onset_frames = librosa.onset.onset_detect(
                onset_envelope=onset_env, sr=self.sr,
                backtrack=True
            )
            
            # 转换为时间并计算强度
            onset_times = librosa.frames_to_time(onset_frames, sr=self.sr)
            onset_strengths = onset_env[onset_frames] if len(onset_frames) > 0 else []
            
            if len(onset_strengths) > 0:
                onset_strengths = onset_strengths / np.max(onset_strengths)
            
            for time, strength in zip(onset_times, onset_strengths):
                onsets.append(OnsetInfo(
                    time=float(time),
                    strength=float(strength),
                    frequency_band=band_name
                ))
        
        # 按时间排序
        onsets.sort(key=lambda x: x.time)
        print(f"   Total onsets: {len(onsets)}")
        
        return onsets
    
    def compute_energy_curves(self, hop_length: float = 0.1) -> Dict[str, List[float]]:
        """
        计算能量曲线
        
        Args:
            hop_length: 采样间隔 (秒)
        
        Returns:
            包含各频段能量曲线的字典
        """
        print("📊 Computing energy curves...")
        
        # 计算帧数
        frame_length = int(hop_length * self.sr)
        hop_samples = int(hop_length * self.sr)
        
        # RMS 能量
        rms = librosa.feature.rms(y=self.y, frame_length=frame_length, hop_length=hop_samples)[0]
        
        # 归一化
        rms_norm = rms / np.max(rms) if np.max(rms) > 0 else rms
        
        # 频段能量
        # 低频 (bass): 20-250 Hz
        # 中频 (mids): 250-2000 Hz  
        # 高频 (highs): 2000-8000 Hz
        
        spec = np.abs(librosa.stft(self.y, n_fft=2048, hop_length=hop_samples))
        freqs = librosa.fft_frequencies(sr=self.sr, n_fft=2048)
        
        def get_band_energy(low_freq, high_freq):
            mask = (freqs >= low_freq) & (freqs < high_freq)
            band_energy = np.sum(spec[mask, :], axis=0)
            if np.max(band_energy) > 0:
                band_energy = band_energy / np.max(band_energy)
            return band_energy
        
        bass = get_band_energy(20, 250)
        mids = get_band_energy(250, 2000)
        highs = get_band_energy(2000, 8000)
        
        # 确保长度一致
        min_len = min(len(rms_norm), len(bass), len(mids), len(highs))
        
        result = {
            'energy': rms_norm[:min_len].tolist(),
            'bass': bass[:min_len].tolist(),
            'mid': mids[:min_len].tolist(),
            'high': highs[:min_len].tolist()
        }
        
        print(f"   Energy samples: {min_len} (interval: {hop_length}s)")
        
        return result
    
    def detect_segments(self) -> List[SegmentInfo]:
        """
        检测音乐段落结构
        
        Returns:
            段落列表
        """
        print("📐 Detecting music structure...")
        
        # 使用结构分析
        try:
            # 计算自相似矩阵
            chroma = librosa.feature.chroma_cqt(y=self.y, sr=self.sr)
            
            # 使用 librosa 的结构分析
            bounds_frames = librosa.segment.agglomerative(chroma, k=None)
            bounds_times = librosa.frames_to_time(bounds_frames, sr=self.sr)
            
            # 如果检测到的段落太少或太多，使用固定分割
            if len(bounds_times) < 3 or len(bounds_times) > 20:
                raise ValueError("Fallback to fixed segments")
            
        except:
            # 使用基于能量的简单分割
            rms = librosa.feature.rms(y=self.y)[0]
            
            # 平滑能量曲线
            from scipy.ndimage import uniform_filter1d
            rms_smooth = uniform_filter1d(rms, size=50)
            
            # 找到能量变化点
            diff = np.abs(np.diff(rms_smooth))
            threshold = np.mean(diff) + np.std(diff)
            change_points = np.where(diff > threshold)[0]
            
            # 转换为时间
            bounds_times = librosa.frames_to_time(change_points, sr=self.sr)
            
            # 限制段落数量
            if len(bounds_times) > 10:
                indices = np.linspace(0, len(bounds_times)-1, 8).astype(int)
                bounds_times = bounds_times[indices]
        
        # 添加开始和结束时间
        bounds_times = np.concatenate([[0], bounds_times, [self.duration]])
        bounds_times = np.unique(bounds_times)
        
        # 创建段落
        segments = []
        labels = ['intro', 'verse', 'chorus', 'verse', 'chorus', 'bridge', 'chorus', 'outro']
        
        # 计算每个段落的能量
        rms = librosa.feature.rms(y=self.y)[0]
        rms_times = librosa.frames_to_time(np.arange(len(rms)), sr=self.sr)
        
        for i in range(len(bounds_times) - 1):
            start = bounds_times[i]
            end = bounds_times[i + 1]
            
            # 计算该段落的平均能量
            mask = (rms_times >= start) & (rms_times < end)
            segment_energy = np.mean(rms[mask]) if np.any(mask) else 0.5
            segment_energy = float(segment_energy / np.max(rms)) if np.max(rms) > 0 else 0.5
            
            # 分配标签
            label = labels[i % len(labels)]
            
            segments.append(SegmentInfo(
                start_time=float(start),
                end_time=float(end),
                label=label,
                energy_level=segment_energy
            ))
        
        print(f"   Segments detected: {len(segments)}")
        
        return segments
    
    def analyze(self) -> AudioFeatures:
        """
        执行完整的音频分析
        
        Returns:
            AudioFeatures 对象
        """
        print("\n" + "="*50)
        print("🎵 Starting Audio Analysis")
        print("="*50 + "\n")
        
        # 节拍检测
        bpm, beats, downbeats = self.detect_tempo_and_beats()
        
        # Onset 检测
        onsets = self.detect_onsets()
        
        # 能量曲线
        energy_curves = self.compute_energy_curves()
        
        # 段落检测
        segments = self.detect_segments()
        
        # 统计信息
        energy_array = np.array(energy_curves['energy'])
        energy_mean = float(np.mean(energy_array))
        energy_std = float(np.std(energy_array))
        dynamic_range = float(np.max(energy_array) - np.min(energy_array))
        
        print("\n" + "="*50)
        print("✅ Analysis Complete")
        print("="*50 + "\n")
        
        return AudioFeatures(
            duration=self.duration,
            sample_rate=self.sr,
            bpm=bpm,
            beats=beats,
            downbeats=downbeats,
            onsets=onsets,
            energy_curve=energy_curves['energy'],
            bass_curve=energy_curves['bass'],
            mid_curve=energy_curves['mid'],
            high_curve=energy_curves['high'],
            segments=segments,
            energy_mean=energy_mean,
            energy_std=energy_std,
            dynamic_range=dynamic_range
        )
    
    def to_dict(self, features: AudioFeatures) -> Dict[str, Any]:
        """
        将特征转换为可 JSON 序列化的字典
        """
        return {
            'duration': features.duration,
            'sample_rate': features.sample_rate,
            'bpm': features.bpm,
            'beats': [asdict(b) for b in features.beats],
            'downbeats': features.downbeats,
            'onsets': [asdict(o) for o in features.onsets],
            'energy_curve': features.energy_curve,
            'bass_curve': features.bass_curve,
            'mid_curve': features.mid_curve,
            'high_curve': features.high_curve,
            'segments': [asdict(s) for s in features.segments],
            'statistics': {
                'energy_mean': features.energy_mean,
                'energy_std': features.energy_std,
                'dynamic_range': features.dynamic_range
            }
        }
    
    def save_json(self, features: AudioFeatures, output_path: str):
        """
        保存分析结果到 JSON 文件
        """
        data = self.to_dict(features)
        with open(output_path, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
        print(f"💾 Saved to: {output_path}")


def main():
    """命令行入口"""
    import argparse
    
    parser = argparse.ArgumentParser(description='Music2Animation Audio Analyzer')
    parser.add_argument('audio_file', help='Input audio file path')
    parser.add_argument('-o', '--output', help='Output JSON path', default=None)
    parser.add_argument('--sr', type=int, default=22050, help='Sample rate')
    
    args = parser.parse_args()
    
    # 默认输出路径
    if args.output is None:
        import os
        base_name = os.path.splitext(os.path.basename(args.audio_file))[0]
        args.output = f"output/{base_name}_analysis.json"
    
    # 创建输出目录
    import os
    os.makedirs(os.path.dirname(args.output) or '.', exist_ok=True)
    
    # 分析
    analyzer = AudioAnalyzer(args.audio_file, sr=args.sr)
    features = analyzer.analyze()
    analyzer.save_json(features, args.output)
    
    # 打印摘要
    print("\n📊 Summary:")
    print(f"   BPM: {features.bpm:.1f}")
    print(f"   Duration: {features.duration:.2f}s")
    print(f"   Beats: {len(features.beats)}")
    print(f"   Onsets: {len(features.onsets)}")
    print(f"   Segments: {len(features.segments)}")


if __name__ == '__main__':
    main()

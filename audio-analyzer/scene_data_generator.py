"""
Music2Animation - 场景数据生成器
将音频分析结果转换为游戏可用的关卡数据

功能：
- 根据节拍生成障碍物
- 根据能量生成收集物
- 根据段落划分场景主题
- 生成轨道形状数据
"""

import json
import random
from dataclasses import dataclass, asdict
from typing import List, Dict, Any, Optional
from pathlib import Path


@dataclass
class Obstacle:
    """障碍物数据"""
    time: float
    type: str  # 'jump', 'slide', 'block'
    lane: int  # -1, 0, 1 (左, 中, 右)
    height: float


@dataclass
class Collectible:
    """收集物数据"""
    time: float
    type: str  # 'note', 'energy', 'bonus'
    lane: int
    points: int


@dataclass
class TrackSegment:
    """轨道段落"""
    start_time: float
    end_time: float
    height: float  # 轨道高度变化
    curve: float   # 弯曲角度
    width: float   # 轨道宽度
    theme: str     # 主题


@dataclass
class GameEvent:
    """游戏事件"""
    time: float
    type: str
    value: Any = None
    duration: float = 0


class SceneDataGenerator:
    """场景数据生成器"""
    
    # 主题配置
    THEMES = {
        'intro': 'cyber',
        'verse': 'city',
        'chorus': 'space',
        'bridge': 'neon',
        'outro': 'cyber'
    }
    
    # 颜色调色板
    COLOR_PALETTES = {
        'cyber': ['#00ffff', '#ff00ff', '#ffff00'],
        'city': ['#ff6b35', '#004e89', '#1a1a2e'],
        'space': ['#7b2cbf', '#3a0ca3', '#4361ee'],
        'neon': ['#ff006e', '#8338ec', '#3a86ff']
    }
    
    def __init__(self, analysis_data: Dict[str, Any]):
        """
        初始化生成器
        
        Args:
            analysis_data: 音频分析结果
        """
        self.data = analysis_data
        self.duration = analysis_data['duration']
        self.bpm = analysis_data['bpm']
        self.beats = analysis_data['beats']
        self.onsets = analysis_data['onsets']
        self.segments = analysis_data['segments']
        self.energy_curve = analysis_data['energy_curve']
        self.bass_curve = analysis_data['bass_curve']
        self.mid_curve = analysis_data['mid_curve']
        self.high_curve = analysis_data['high_curve']
        
        # 计算每个能量采样点的时间间隔
        self.energy_interval = self.duration / len(self.energy_curve) if self.energy_curve else 0.1
    
    def get_energy_at_time(self, time: float) -> float:
        """获取指定时间点的能量"""
        if not self.energy_curve:
            return 0.5
        index = int(time / self.energy_interval)
        index = max(0, min(index, len(self.energy_curve) - 1))
        return self.energy_curve[index]
    
    def get_bass_at_time(self, time: float) -> float:
        """获取指定时间点的低频能量"""
        if not self.bass_curve:
            return 0.5
        index = int(time / self.energy_interval)
        index = max(0, min(index, len(self.bass_curve) - 1))
        return self.bass_curve[index]
    
    def get_segment_at_time(self, time: float) -> Optional[Dict]:
        """获取指定时间点的段落信息"""
        for seg in self.segments:
            if seg['start_time'] <= time < seg['end_time']:
                return seg
        return None
    
    def generate_obstacles(self, difficulty: float = 0.5) -> List[Obstacle]:
        """
        根据 onset 和节拍生成障碍物
        
        Args:
            difficulty: 难度系数 (0-1)
        
        Returns:
            障碍物列表
        """
        print("🏗️  Generating obstacles...")
        
        obstacles = []
        min_gap = 0.5 / (1 + difficulty)  # 最小间隔
        last_time = -min_gap
        
        # 根据 onset 生成障碍物
        for onset in self.onsets:
            time = onset['time']
            
            # 检查间隔
            if time - last_time < min_gap:
                continue
            
            # 根据频段决定障碍类型
            band = onset['frequency_band']
            strength = onset['strength']
            
            # 只使用强度足够的 onset
            if strength < 0.3:
                continue
            
            # 根据难度过滤
            if random.random() > (0.3 + difficulty * 0.5):
                continue
            
            # 确定障碍类型
            if band == 'high':
                obs_type = 'jump'  # 高频 -> 跳跃障碍
                height = 1.0 + strength * 0.5
            elif band == 'low':
                obs_type = 'slide'  # 低频 -> 滑行障碍
                height = 0
            else:
                obs_type = 'block'  # 中频 -> 阻挡障碍
                height = 1.0 + strength
            
            # 随机车道
            lane = random.choice([-1, 0, 0, 0, 1])  # 中间概率更高
            
            # 根据能量调整
            energy = self.get_energy_at_time(time)
            if energy > 0.7:
                # 高能量段落，更多中间障碍
                lane = 0
            
            obstacles.append(Obstacle(
                time=round(time, 3),
                type=obs_type,
                lane=lane,
                height=round(height, 2)
            ))
            
            last_time = time
        
        print(f"   Generated {len(obstacles)} obstacles")
        return obstacles
    
    def generate_collectibles(self, density: float = 0.5) -> List[Collectible]:
        """
        根据节拍和能量生成收集物
        
        Args:
            density: 密度系数 (0-1)
        
        Returns:
            收集物列表
        """
        print("⭐ Generating collectibles...")
        
        collectibles = []
        min_gap = 0.3
        last_time = -min_gap
        
        # 在节拍点放置收集物
        for beat in self.beats:
            time = beat['time']
            
            if time - last_time < min_gap:
                continue
            
            # 根据密度随机跳过
            if random.random() > density:
                continue
            
            # 强拍放置高分收集物
            if beat['is_downbeat']:
                coll_type = 'bonus'
                points = 500
            elif beat['strength'] > 0.7:
                coll_type = 'energy'
                points = 200
            else:
                coll_type = 'note'
                points = 100
            
            # 随机车道
            lane = random.choice([-1, 0, 1])
            
            collectibles.append(Collectible(
                time=round(time, 3),
                type=coll_type,
                lane=lane,
                points=points
            ))
            
            last_time = time
        
        print(f"   Generated {len(collectibles)} collectibles")
        return collectibles
    
    def generate_track_segments(self) -> List[TrackSegment]:
        """
        根据音乐段落生成轨道形状
        
        Returns:
            轨道段落列表
        """
        print("🛤️  Generating track segments...")
        
        track_segments = []
        
        for seg in self.segments:
            start = seg['start_time']
            end = seg['end_time']
            label = seg['label']
            energy = seg['energy_level']
            
            # 根据能量确定轨道高度变化
            height = (energy - 0.5) * 10  # -5 到 5
            
            # 根据段落类型确定弯曲程度
            if label in ['chorus', 'bridge']:
                curve = random.uniform(-20, 20)  # 副歌/桥段更多弯曲
            else:
                curve = random.uniform(-10, 10)
            
            # 根据能量确定轨道宽度
            width = 6 + energy * 4  # 6 到 10
            
            # 确定主题
            theme = self.THEMES.get(label, 'cyber')
            
            track_segments.append(TrackSegment(
                start_time=round(start, 3),
                end_time=round(end, 3),
                height=round(height, 2),
                curve=round(curve, 2),
                width=round(width, 2),
                theme=theme
            ))
        
        print(f"   Generated {len(track_segments)} track segments")
        return track_segments
    
    def generate_events(self) -> List[GameEvent]:
        """
        根据能量变化生成游戏事件
        
        Returns:
            事件列表
        """
        print("🎭 Generating events...")
        
        events = []
        
        # 主题切换事件
        for seg in self.segments:
            theme = self.THEMES.get(seg['label'], 'cyber')
            events.append(GameEvent(
                time=round(seg['start_time'], 3),
                type='themeChange',
                value=theme
            ))
        
        # 能量高峰时加速
        if self.energy_curve:
            window_size = 20
            for i in range(0, len(self.energy_curve) - window_size, window_size):
                window_energy = sum(self.energy_curve[i:i+window_size]) / window_size
                time = i * self.energy_interval
                
                if window_energy > 0.75:
                    events.append(GameEvent(
                        time=round(time, 3),
                        type='speedBoost',
                        value={'multiplier': 1.3},
                        duration=round(window_size * self.energy_interval, 3)
                    ))
        
        print(f"   Generated {len(events)} events")
        return events
    
    def generate_level_data(
        self,
        title: str = "Generated Level",
        artist: str = "Unknown Artist",
        audio_file: str = "music.mp3",
        difficulty: float = 0.5
    ) -> Dict[str, Any]:
        """
        生成完整的关卡数据
        
        Args:
            title: 曲目标题
            artist: 艺术家
            audio_file: 音频文件名
            difficulty: 难度 (0-1)
        
        Returns:
            关卡数据字典
        """
        print("\n" + "="*50)
        print("🎮 Generating Level Data")
        print(f"   Difficulty: {difficulty:.1%}")
        print("="*50 + "\n")
        
        # 生成各部分数据
        obstacles = self.generate_obstacles(difficulty)
        collectibles = self.generate_collectibles(density=0.6)
        track_segments = self.generate_track_segments()
        events = self.generate_events()
        
        # 确定主色调
        first_theme = track_segments[0].theme if track_segments else 'cyber'
        color_palette = self.COLOR_PALETTES.get(first_theme, self.COLOR_PALETTES['cyber'])
        
        # 构建完整数据
        level_data = {
            'version': '1.0',
            'metadata': {
                'title': title,
                'artist': artist,
                'duration': round(self.duration, 3),
                'bpm': round(self.bpm, 1),
                'audioFile': audio_file
            },
            'timing': {
                'offset': 0.0,
                'bpmChanges': []
            },
            'track': {
                'segments': [asdict(s) for s in track_segments]
            },
            'obstacles': [asdict(o) for o in obstacles],
            'collectibles': [asdict(c) for c in collectibles],
            'events': [
                {
                    'time': e.time,
                    'type': e.type,
                    'value': e.value,
                    'duration': e.duration
                } for e in events if e.duration > 0
            ] + [
                {
                    'time': e.time,
                    'type': e.type,
                    'value': e.value
                } for e in events if e.duration == 0
            ],
            'visualData': {
                'colorPalette': color_palette,
                'energyCurve': [round(e, 3) for e in self.energy_curve[::10]],  # 降采样
                'bassCurve': [round(e, 3) for e in self.bass_curve[::10]]
            }
        }
        
        print("\n" + "="*50)
        print("✅ Level Generation Complete")
        print("="*50)
        print(f"   Obstacles: {len(obstacles)}")
        print(f"   Collectibles: {len(collectibles)}")
        print(f"   Track Segments: {len(track_segments)}")
        print(f"   Events: {len(events)}")
        
        return level_data
    
    def save_level(self, level_data: Dict[str, Any], output_path: str):
        """保存关卡数据到 JSON 文件"""
        with open(output_path, 'w', encoding='utf-8') as f:
            json.dump(level_data, f, indent=2, ensure_ascii=False)
        print(f"\n💾 Saved level to: {output_path}")


def main():
    """命令行入口"""
    import argparse
    
    parser = argparse.ArgumentParser(description='Music2Animation Scene Data Generator')
    parser.add_argument('analysis_file', help='Input analysis JSON file')
    parser.add_argument('-o', '--output', help='Output level JSON path', default=None)
    parser.add_argument('-t', '--title', help='Level title', default='Generated Level')
    parser.add_argument('-a', '--artist', help='Artist name', default='Unknown Artist')
    parser.add_argument('--audio', help='Audio file name', default='music.mp3')
    parser.add_argument('-d', '--difficulty', type=float, default=0.5, help='Difficulty (0-1)')
    
    args = parser.parse_args()
    
    # 加载分析数据
    print(f"📂 Loading analysis data: {args.analysis_file}")
    with open(args.analysis_file, 'r', encoding='utf-8') as f:
        analysis_data = json.load(f)
    
    # 默认输出路径
    if args.output is None:
        import os
        base_name = Path(args.analysis_file).stem.replace('_analysis', '')
        args.output = f"output/{base_name}_level.json"
    
    # 创建输出目录
    Path(args.output).parent.mkdir(parents=True, exist_ok=True)
    
    # 生成关卡
    generator = SceneDataGenerator(analysis_data)
    level_data = generator.generate_level_data(
        title=args.title,
        artist=args.artist,
        audio_file=args.audio,
        difficulty=args.difficulty
    )
    
    # 保存
    generator.save_level(level_data, args.output)


if __name__ == '__main__':
    main()

"""
scene_generator.py - 关卡数据生成器
从音频分析结果生成游戏关卡
"""

import random


class SceneDataGenerator:
    def __init__(self, analysis_data):
        self.data = analysis_data
        
    def generate(self, difficulty=0.6, title="Unknown", artist="Unknown"):
        """
        生成关卡数据
        
        Args:
            difficulty: 难度 0-1，影响音符密度
            title: 歌曲名称
            artist: 艺术家
        """
        duration = self.data['duration']
        bpm = self.data['bpm']
        onsets = self.data['onsets']
        beats = self.data['beats']
        
        # 根据难度过滤音符
        min_strength = 1.0 - difficulty  # 难度越高，保留越多弱音符
        
        # 生成音符 (从 onsets)
        collectibles = []
        last_time = -0.3  # 最小间隔
        
        for onset in onsets:
            # 过滤太弱的音符
            if onset['strength'] < min_strength:
                continue
            
            # 保证最小间隔
            if onset['time'] - last_time < 0.15:
                continue
            
            # 根据频段分配轨道
            band = onset.get('frequency_band', 'mid')
            if band == 'bass':
                lane = random.choice([-1, 0])  # 左侧轨道
            elif band == 'high':
                lane = random.choice([0, 1])   # 右侧轨道
            else:
                lane = random.choice([-1, 0, 1])
            
            collectibles.append({
                'time': round(onset['time'], 3),
                'type': 'note',
                'lane': lane,
                'points': 100
            })
            
            last_time = onset['time']
        
        # 生成障碍物 (从 beats，用于增加挑战)
        obstacles = []
        for i, beat in enumerate(beats):
            # 只在强拍生成障碍物
            if not beat.get('is_downbeat', False):
                continue
            
            # 随机跳过一些
            if random.random() > difficulty * 0.5:
                continue
            
            obstacles.append({
                'time': round(beat['time'], 3),
                'type': random.choice(['jump', 'slide']),
                'lane': random.choice([-1, 0, 1]),
                'height': 1.0
            })
        
        # 构建关卡数据
        level_data = {
            'version': '1.0',
            'metadata': {
                'title': title,
                'artist': artist,
                'duration': round(duration, 3),
                'bpm': bpm,
                'difficulty': difficulty,
                'audioFile': ''  # 由调用方设置
            },
            'timing': {
                'offset': 0.0,
                'bpmChanges': []
            },
            'collectibles': collectibles,
            'obstacles': obstacles,
            'events': [],
            'visualData': {
                'colorPalette': ['#00ffff', '#ff00ff', '#ffff00', '#00ff00'],
                'energyCurve': self.data.get('energy_curve', [])[:500],  # 限制大小
                'bassCurve': self.data.get('bass_curve', [])[:500]
            }
        }
        
        return level_data

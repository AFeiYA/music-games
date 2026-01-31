# Music2Animation 音频分析工具

Python 工具，用于分析音频文件并生成游戏关卡数据。

## 安装

```bash
cd audio-analyzer
pip install -r requirements.txt
```

**注意**: 如果在 Windows 上安装 librosa 有问题，可以尝试：
```bash
pip install numpy scipy soundfile
pip install librosa
```

## 使用方法

### 一键处理（推荐）

```bash
# 基本用法 - 自动生成关卡
python process_audio.py music.mp3

# 指定输出路径
python process_audio.py music.mp3 -o ../game/assets/levels/my_level.json

# 完整参数
python process_audio.py music.mp3 \
    -t "Song Title" \
    -a "Artist Name" \
    -d 0.7 \
    --save-analysis
```

### 分步处理

1. **分析音频**
```bash
python analyzer.py music.mp3 -o analysis.json
```

2. **生成关卡**
```bash
python scene_data_generator.py analysis.json -o level.json -d 0.6
```

## 参数说明

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `-o, --output` | 输出文件路径 | `output/{name}_level.json` |
| `-t, --title` | 曲目标题 | 文件名 |
| `-a, --artist` | 艺术家名称 | Unknown Artist |
| `-d, --difficulty` | 难度 (0-1) | 0.5 |
| `--save-analysis` | 保存中间分析数据 | false |

## 输出格式

### 关卡 JSON 结构

```json
{
  "version": "1.0",
  "metadata": {
    "title": "Song Title",
    "artist": "Artist Name",
    "duration": 180.5,
    "bpm": 128.0,
    "audioFile": "music.mp3"
  },
  "timing": {
    "offset": 0.0,
    "bpmChanges": []
  },
  "track": {
    "segments": [
      {
        "start_time": 0,
        "end_time": 30,
        "height": 0,
        "curve": 10,
        "width": 8,
        "theme": "cyber"
      }
    ]
  },
  "obstacles": [
    {"time": 1.5, "type": "jump", "lane": 0, "height": 1.5}
  ],
  "collectibles": [
    {"time": 2.0, "type": "note", "lane": 1, "points": 100}
  ],
  "events": [
    {"time": 0, "type": "themeChange", "value": "cyber"}
  ],
  "visualData": {
    "colorPalette": ["#00ffff", "#ff00ff", "#ffff00"],
    "energyCurve": [0.1, 0.3, 0.5, ...],
    "bassCurve": [0.2, 0.4, 0.6, ...]
  }
}
```

## 支持的音频格式

- MP3
- WAV
- OGG
- FLAC
- M4A (需要安装 ffmpeg)

## 难度说明

- `0.0 - 0.3`: 简单模式，障碍物稀疏
- `0.3 - 0.6`: 中等难度，适合大多数玩家
- `0.6 - 0.8`: 困难模式，需要快速反应
- `0.8 - 1.0`: 极限模式，高密度障碍物

## 将关卡导入游戏

1. 将生成的 JSON 文件复制到 `game/assets/levels/` 目录
2. 将对应的音频文件复制到 `game/assets/audio/` 目录
3. 在游戏代码中加载该关卡

```javascript
// game/src/levels/LevelLoader.js
const levelData = await fetch('assets/levels/my_level.json').then(r => r.json());
game.loadLevel(levelData);
```

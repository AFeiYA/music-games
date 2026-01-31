"""
Music2Animation - 一键分析和生成
将音频文件一步转换为游戏关卡数据

使用方法:
    python process_audio.py music.mp3 -o level.json
"""

import os
import sys
import argparse
from pathlib import Path

# 导入分析器和生成器
from analyzer import AudioAnalyzer
from scene_data_generator import SceneDataGenerator


def process_audio(
    audio_path: str,
    output_path: str = None,
    title: str = None,
    artist: str = None,
    difficulty: float = 0.5,
    save_analysis: bool = False
):
    """
    一键处理音频文件
    
    Args:
        audio_path: 音频文件路径
        output_path: 输出关卡 JSON 路径
        title: 曲目标题（默认使用文件名）
        artist: 艺术家名称
        difficulty: 难度 (0-1)
        save_analysis: 是否保存中间分析数据
    """
    audio_path = Path(audio_path)
    
    # 检查文件存在
    if not audio_path.exists():
        print(f"❌ Audio file not found: {audio_path}")
        sys.exit(1)
    
    # 默认值
    if title is None:
        title = audio_path.stem.replace('_', ' ').replace('-', ' ').title()
    
    if artist is None:
        artist = "Unknown Artist"
    
    if output_path is None:
        output_path = f"output/{audio_path.stem}_level.json"
    
    output_path = Path(output_path)
    
    print("="*60)
    print("🎵 Music2Animation - Audio to Game Level Converter")
    print("="*60)
    print(f"\n📁 Input: {audio_path}")
    print(f"📁 Output: {output_path}")
    print(f"🎮 Title: {title}")
    print(f"🎤 Artist: {artist}")
    print(f"💪 Difficulty: {difficulty:.0%}")
    print()
    
    # 步骤 1: 音频分析
    print("\n" + "="*60)
    print("📊 Step 1: Analyzing Audio")
    print("="*60)
    
    analyzer = AudioAnalyzer(str(audio_path))
    analysis_data = analyzer.analyze()
    
    # 可选保存分析数据
    if save_analysis:
        analysis_path = output_path.with_suffix('.analysis.json')
        analyzer.save_to_json(analysis_data, str(analysis_path))
    
    # 步骤 2: 生成关卡
    print("\n" + "="*60)
    print("🏗️  Step 2: Generating Level Data")
    print("="*60)
    
    generator = SceneDataGenerator(analysis_data)
    level_data = generator.generate_level_data(
        title=title,
        artist=artist,
        audio_file=audio_path.name,
        difficulty=difficulty
    )
    
    # 保存关卡
    output_path.parent.mkdir(parents=True, exist_ok=True)
    generator.save_level(level_data, str(output_path))
    
    # 完成报告
    print("\n" + "="*60)
    print("🎉 Processing Complete!")
    print("="*60)
    print(f"""
📊 Analysis Summary:
   - Duration: {analysis_data['duration']:.1f} seconds
   - BPM: {analysis_data['bpm']:.1f}
   - Beats: {len(analysis_data['beats'])}
   - Segments: {len(analysis_data['segments'])}

🎮 Level Summary:
   - Obstacles: {len(level_data['obstacles'])}
   - Collectibles: {len(level_data['collectibles'])}
   - Track Segments: {len(level_data['track']['segments'])}
   - Events: {len(level_data['events'])}

📁 Output saved to: {output_path}
""")
    
    return level_data


def main():
    """命令行入口"""
    parser = argparse.ArgumentParser(
        description='Music2Animation - Convert audio to game level',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python process_audio.py music.mp3
  python process_audio.py music.mp3 -o my_level.json
  python process_audio.py music.mp3 -t "My Song" -a "My Artist" -d 0.8
  python process_audio.py music.mp3 --save-analysis
        """
    )
    
    parser.add_argument('audio_file', help='Input audio file (mp3, wav, ogg, flac)')
    parser.add_argument('-o', '--output', help='Output level JSON path')
    parser.add_argument('-t', '--title', help='Level title')
    parser.add_argument('-a', '--artist', help='Artist name')
    parser.add_argument('-d', '--difficulty', type=float, default=0.5,
                        help='Difficulty level (0.0-1.0, default: 0.5)')
    parser.add_argument('--save-analysis', action='store_true',
                        help='Also save intermediate analysis JSON')
    
    args = parser.parse_args()
    
    process_audio(
        audio_path=args.audio_file,
        output_path=args.output,
        title=args.title,
        artist=args.artist,
        difficulty=args.difficulty,
        save_analysis=args.save_analysis
    )


if __name__ == '__main__':
    main()

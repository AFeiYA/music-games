"""
app.py - 云端音频分析服务 API
Flask 应用，部署在微信云托管容器中
"""

import os
import json
import tempfile
import traceback
from flask import Flask, request, jsonify
from analyzer import AudioAnalyzer
from scene_generator import SceneDataGenerator

app = Flask(__name__)

# 微信云托管环境变量
CLOUD_ENV = os.environ.get('TCB_ENV', 'production')


@app.route('/health', methods=['GET'])
def health_check():
    """健康检查接口"""
    return jsonify({'status': 'ok', 'env': CLOUD_ENV})


@app.route('/analyze', methods=['POST'])
def analyze_audio():
    """
    分析音频并生成关卡数据
    
    请求体:
    {
        "taskId": "任务ID",
        "audioUrl": "音频文件URL",
        "title": "歌曲名称",
        "artist": "艺术家",
        "difficulty": 0.6  // 难度 0-1
    }
    
    返回:
    {
        "success": true,
        "taskId": "任务ID",
        "levelData": {...}  // 关卡JSON
    }
    """
    try:
        data = request.get_json()
        
        task_id = data.get('taskId')
        audio_url = data.get('audioUrl')
        title = data.get('title', 'Unknown')
        artist = data.get('artist', 'Unknown')
        difficulty = float(data.get('difficulty', 0.6))
        
        if not audio_url:
            return jsonify({'success': False, 'error': 'Missing audioUrl'}), 400
        
        print(f"📥 Processing task {task_id}: {title}")
        
        # 下载音频到临时文件
        import requests
        audio_response = requests.get(audio_url, timeout=60)
        if audio_response.status_code != 200:
            return jsonify({'success': False, 'error': 'Failed to download audio'}), 400
        
        with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as tmp_file:
            tmp_file.write(audio_response.content)
            tmp_path = tmp_file.name
        
        try:
            # Step 1: 分析音频
            print(f"🎵 Analyzing audio...")
            analyzer = AudioAnalyzer(tmp_path)
            analysis_data = analyzer.analyze()
            
            # Step 2: 生成关卡
            print(f"🎮 Generating level data...")
            generator = SceneDataGenerator(analysis_data)
            level_data = generator.generate(
                difficulty=difficulty,
                title=title,
                artist=artist
            )
            
            # 设置音频文件名
            level_data['metadata']['audioFile'] = f"{task_id}.mp3"
            
            print(f"✅ Task {task_id} completed: {len(level_data.get('collectibles', []))} notes")
            
            return jsonify({
                'success': True,
                'taskId': task_id,
                'levelData': level_data
            })
            
        finally:
            # 清理临时文件
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)
                
    except Exception as e:
        print(f"❌ Error: {str(e)}")
        traceback.print_exc()
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/analyze-sync', methods=['POST'])
def analyze_audio_sync():
    """
    同步分析 - 用于小文件快速处理
    直接接收上传的音频文件
    """
    try:
        if 'audio' not in request.files:
            return jsonify({'success': False, 'error': 'No audio file'}), 400
        
        audio_file = request.files['audio']
        title = request.form.get('title', 'Unknown')
        artist = request.form.get('artist', 'Unknown')
        difficulty = float(request.form.get('difficulty', 0.6))
        
        # 保存到临时文件
        with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as tmp_file:
            audio_file.save(tmp_file)
            tmp_path = tmp_file.name
        
        try:
            # 分析音频
            analyzer = AudioAnalyzer(tmp_path)
            analysis_data = analyzer.analyze()
            
            # 生成关卡
            generator = SceneDataGenerator(analysis_data)
            level_data = generator.generate(
                difficulty=difficulty,
                title=title,
                artist=artist
            )
            
            return jsonify({
                'success': True,
                'levelData': level_data
            })
            
        finally:
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)
                
    except Exception as e:
        traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)}), 500


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 80))
    app.run(host='0.0.0.0', port=port, debug=True)

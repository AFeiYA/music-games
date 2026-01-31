/**
 * 小程序页面示例 - 上传音乐并生成关卡
 */

import { analyzeAudio, getLevelList } from '../../utils/audioService';

Page({
    data: {
        isAnalyzing: false,
        progress: 0,
        progressText: '',
        levels: [],
        currentLevel: null
    },
    
    onLoad() {
        // 初始化云开发
        wx.cloud.init({
            env: 'your-env-id',  // 替换为你的云环境ID
            traceUser: true
        });
        
        // 加载已有关卡
        this.loadLevels();
    },
    
    /**
     * 选择音乐文件
     */
    async chooseMusic() {
        try {
            const res = await wx.chooseMessageFile({
                count: 1,
                type: 'file',
                extension: ['mp3', 'wav', 'aac', 'm4a']
            });
            
            if (res.tempFiles && res.tempFiles.length > 0) {
                const file = res.tempFiles[0];
                
                // 获取歌曲信息 (简单处理，从文件名提取)
                const fileName = file.name.replace(/\.[^/.]+$/, '');
                
                // 开始分析
                this.analyzeMusic(file.path, {
                    title: fileName,
                    artist: 'Unknown',
                    difficulty: 0.6
                });
            }
        } catch (error) {
            console.error('Choose file error:', error);
            wx.showToast({ title: '选择文件失败', icon: 'none' });
        }
    },
    
    /**
     * 分析音乐
     */
    async analyzeMusic(filePath, options) {
        this.setData({
            isAnalyzing: true,
            progress: 0,
            progressText: '准备上传...'
        });
        
        try {
            const level = await analyzeAudio(filePath, {
                ...options,
                onProgress: ({ stage, progress }) => {
                    const texts = {
                        'uploading': '上传中...',
                        'pending': '等待处理...',
                        'processing': '分析音乐...',
                        'completed': '完成!'
                    };
                    this.setData({
                        progress: progress,
                        progressText: texts[stage] || stage
                    });
                }
            });
            
            wx.showToast({ title: '分析完成!', icon: 'success' });
            
            // 刷新列表
            this.loadLevels();
            
            // 直接进入游戏
            this.playLevel(level);
            
        } catch (error) {
            console.error('Analyze error:', error);
            wx.showToast({ title: error.message || '分析失败', icon: 'none' });
        } finally {
            this.setData({ isAnalyzing: false });
        }
    },
    
    /**
     * 加载关卡列表
     */
    async loadLevels() {
        try {
            const levels = await getLevelList();
            this.setData({ levels });
        } catch (error) {
            console.error('Load levels error:', error);
        }
    },
    
    /**
     * 开始游戏
     */
    playLevel(level) {
        // 保存到全局或缓存
        getApp().globalData.currentLevel = level;
        
        // 跳转到游戏页面
        wx.navigateTo({
            url: '/pages/game/game'
        });
    },
    
    /**
     * 点击关卡列表项
     */
    onLevelTap(e) {
        const { taskId } = e.currentTarget.dataset;
        const level = this.data.levels.find(l => l.taskId === taskId);
        if (level) {
            this.playLevel(level);
        }
    }
});

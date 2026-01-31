/**
 * getLevel 云函数
 * 获取已完成的关卡数据
 */

const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
    const { OPENID } = cloud.getWXContext();
    const { taskId } = event;
    
    if (!taskId) {
        return { success: false, error: 'Missing taskId' };
    }
    
    try {
        const result = await db.collection('audio_tasks')
            .where({
                taskId: taskId,
                userId: OPENID,
                status: 'completed'
            })
            .field({
                taskId: true,
                title: true,
                artist: true,
                levelData: true,
                fileID: true
            })
            .get();
        
        if (result.data.length === 0) {
            return { success: false, error: 'Level not found or not ready' };
        }
        
        const task = result.data[0];
        
        // 获取音频文件临时URL
        let audioUrl = '';
        if (task.fileID) {
            const urlResult = await cloud.getTempFileURL({
                fileList: [task.fileID]
            });
            if (urlResult.fileList && urlResult.fileList.length > 0) {
                audioUrl = urlResult.fileList[0].tempFileURL;
            }
        }
        
        return {
            success: true,
            level: {
                taskId: task.taskId,
                title: task.title,
                artist: task.artist,
                audioUrl: audioUrl,
                levelData: task.levelData
            }
        };
        
    } catch (error) {
        console.error('Error:', error);
        return { success: false, error: error.message };
    }
};

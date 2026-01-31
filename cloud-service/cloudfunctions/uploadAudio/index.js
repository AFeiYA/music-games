/**
 * uploadAudio 云函数
 * 处理音频上传并创建分析任务
 */

const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
    const { OPENID } = cloud.getWXContext();
    const { fileID, title, artist, difficulty } = event;
    
    if (!fileID) {
        return { success: false, error: 'Missing fileID' };
    }
    
    try {
        // 生成任务ID
        const taskId = `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        
        // 获取文件临时URL
        const urlResult = await cloud.getTempFileURL({
            fileList: [fileID]
        });
        
        if (!urlResult.fileList || urlResult.fileList.length === 0) {
            return { success: false, error: 'Failed to get file URL' };
        }
        
        const audioUrl = urlResult.fileList[0].tempFileURL;
        
        // 创建任务记录
        await db.collection('audio_tasks').add({
            data: {
                taskId: taskId,
                userId: OPENID,
                fileID: fileID,
                title: title || 'Unknown',
                artist: artist || 'Unknown',
                difficulty: difficulty || 0.6,
                status: 'pending',  // pending -> processing -> completed -> failed
                levelData: null,
                error: null,
                createdAt: db.serverDate(),
                updatedAt: db.serverDate()
            }
        });
        
        // 调用云托管容器进行分析
        // 异步调用，不等待结果
        callAnalyzeService(taskId, audioUrl, title, artist, difficulty);
        
        return {
            success: true,
            taskId: taskId,
            message: 'Task created, analyzing...'
        };
        
    } catch (error) {
        console.error('Error:', error);
        return { success: false, error: error.message };
    }
};

/**
 * 调用云托管分析服务
 */
async function callAnalyzeService(taskId, audioUrl, title, artist, difficulty) {
    try {
        // 更新状态为处理中
        await db.collection('audio_tasks').where({ taskId }).update({
            data: {
                status: 'processing',
                updatedAt: db.serverDate()
            }
        });
        
        // 调用云托管容器
        const result = await cloud.callContainer({
            path: '/analyze',
            method: 'POST',
            header: {
                'Content-Type': 'application/json'
            },
            data: {
                taskId: taskId,
                audioUrl: audioUrl,
                title: title,
                artist: artist,
                difficulty: difficulty
            }
        });
        
        if (result.data.success) {
            // 分析成功，保存关卡数据
            await db.collection('audio_tasks').where({ taskId }).update({
                data: {
                    status: 'completed',
                    levelData: result.data.levelData,
                    updatedAt: db.serverDate()
                }
            });
        } else {
            throw new Error(result.data.error || 'Analysis failed');
        }
        
    } catch (error) {
        console.error('Analyze error:', error);
        
        // 更新状态为失败
        await db.collection('audio_tasks').where({ taskId }).update({
            data: {
                status: 'failed',
                error: error.message,
                updatedAt: db.serverDate()
            }
        });
    }
}

/**
 * getTaskStatus 云函数
 * 查询任务处理状态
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
                userId: OPENID
            })
            .field({
                taskId: true,
                title: true,
                artist: true,
                status: true,
                error: true,
                createdAt: true,
                updatedAt: true
            })
            .get();
        
        if (result.data.length === 0) {
            return { success: false, error: 'Task not found' };
        }
        
        const task = result.data[0];
        
        return {
            success: true,
            task: {
                taskId: task.taskId,
                title: task.title,
                artist: task.artist,
                status: task.status,
                error: task.error,
                createdAt: task.createdAt,
                updatedAt: task.updatedAt
            }
        };
        
    } catch (error) {
        console.error('Error:', error);
        return { success: false, error: error.message };
    }
};

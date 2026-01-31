/**
 * audioService.js - 小程序端音频分析服务封装
 * 提供上传音频、查询状态、获取关卡的接口
 */

/**
 * 上传音频并创建分析任务
 * @param {string} filePath - 本地音频文件路径
 * @param {object} options - 选项 { title, artist, difficulty }
 * @returns {Promise<{taskId: string}>}
 */
export async function uploadAudio(filePath, options = {}) {
    const { title = 'Unknown', artist = 'Unknown', difficulty = 0.6 } = options;
    
    // 1. 上传文件到云存储
    const cloudPath = `audio/${Date.now()}_${Math.random().toString(36).substr(2, 9)}.mp3`;
    
    const uploadResult = await wx.cloud.uploadFile({
        cloudPath: cloudPath,
        filePath: filePath
    });
    
    if (!uploadResult.fileID) {
        throw new Error('Upload failed');
    }
    
    // 2. 调用云函数创建任务
    const result = await wx.cloud.callFunction({
        name: 'uploadAudio',
        data: {
            fileID: uploadResult.fileID,
            title: title,
            artist: artist,
            difficulty: difficulty
        }
    });
    
    if (!result.result.success) {
        throw new Error(result.result.error || 'Create task failed');
    }
    
    return {
        taskId: result.result.taskId,
        fileID: uploadResult.fileID
    };
}

/**
 * 查询任务状态
 * @param {string} taskId - 任务ID
 * @returns {Promise<{status: string, error?: string}>}
 */
export async function getTaskStatus(taskId) {
    const result = await wx.cloud.callFunction({
        name: 'getTaskStatus',
        data: { taskId }
    });
    
    if (!result.result.success) {
        throw new Error(result.result.error || 'Query failed');
    }
    
    return result.result.task;
}

/**
 * 轮询等待任务完成
 * @param {string} taskId - 任务ID
 * @param {object} options - { timeout: 60000, interval: 2000, onProgress }
 * @returns {Promise<{status: string}>}
 */
export async function waitForCompletion(taskId, options = {}) {
    const { timeout = 60000, interval = 2000, onProgress } = options;
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
        const task = await getTaskStatus(taskId);
        
        if (onProgress) {
            onProgress(task);
        }
        
        if (task.status === 'completed') {
            return task;
        }
        
        if (task.status === 'failed') {
            throw new Error(task.error || 'Analysis failed');
        }
        
        // 等待后再查询
        await new Promise(resolve => setTimeout(resolve, interval));
    }
    
    throw new Error('Timeout');
}

/**
 * 获取关卡数据
 * @param {string} taskId - 任务ID
 * @returns {Promise<{levelData: object, audioUrl: string}>}
 */
export async function getLevel(taskId) {
    const result = await wx.cloud.callFunction({
        name: 'getLevel',
        data: { taskId }
    });
    
    if (!result.result.success) {
        throw new Error(result.result.error || 'Get level failed');
    }
    
    return result.result.level;
}

/**
 * 一键上传并分析音频
 * @param {string} filePath - 本地音频文件路径
 * @param {object} options - { title, artist, difficulty, onProgress }
 * @returns {Promise<{levelData: object, audioUrl: string}>}
 */
export async function analyzeAudio(filePath, options = {}) {
    const { onProgress, ...uploadOptions } = options;
    
    // 1. 上传并创建任务
    if (onProgress) onProgress({ stage: 'uploading', progress: 0 });
    
    const { taskId } = await uploadAudio(filePath, uploadOptions);
    
    if (onProgress) onProgress({ stage: 'analyzing', progress: 30, taskId });
    
    // 2. 等待分析完成
    await waitForCompletion(taskId, {
        onProgress: (task) => {
            if (onProgress) {
                const progress = task.status === 'processing' ? 60 : 30;
                onProgress({ stage: task.status, progress, taskId });
            }
        }
    });
    
    if (onProgress) onProgress({ stage: 'completed', progress: 100, taskId });
    
    // 3. 获取关卡数据
    return await getLevel(taskId);
}

/**
 * 获取用户的所有关卡列表
 * @returns {Promise<Array>}
 */
export async function getLevelList() {
    const result = await wx.cloud.callFunction({
        name: 'getLevelList',
        data: {}
    });
    
    if (!result.result.success) {
        throw new Error(result.result.error || 'Get list failed');
    }
    
    return result.result.levels;
}

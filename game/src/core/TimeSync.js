/**
 * TimeSync.js - 时间同步系统
 * 确保游戏逻辑与音乐精确同步
 */

export class TimeSync {
    constructor(audioManager) {
        this.audioManager = audioManager;
        this.offset = 0; // 音频偏移校准（毫秒）
        this.inputLatency = 50; // 输入延迟补偿（毫秒）

        // 节拍追踪
        this.bpm = 120;
        this.beatInterval = 60 / this.bpm; // 每拍的秒数
        this.lastBeatTime = 0;
        this.beatCount = 0;

        // 时间状态
        this.gameTime = 0;
        this.isCalibrated = false;
    }

    /**
     * 设置 BPM
     */
    setBPM(bpm) {
        this.bpm = bpm;
        this.beatInterval = 60 / bpm;
    }

    /**
     * 设置音频偏移
     */
    setOffset(offsetMs) {
        this.offset = offsetMs / 1000;
    }

    /**
     * 设置输入延迟
     */
    setInputLatency(latencyMs) {
        this.inputLatency = latencyMs / 1000;
    }

    /**
     * 获取当前音乐时间（秒）
     */
    getCurrentTime() {
        if (this.audioManager.isPlaying) {
            return this.audioManager.getCurrentTime() + this.offset;
        }
        return this.gameTime;
    }

    /**
     * 获取当前节拍数（从0开始）
     */
    getCurrentBeat() {
        const time = this.getCurrentTime();
        return Math.floor(time / this.beatInterval);
    }

    /**
     * 获取当前在节拍内的进度 (0-1)
     */
    getBeatProgress() {
        const time = this.getCurrentTime();
        return (time % this.beatInterval) / this.beatInterval;
    }

    /**
     * 检查是否是新的节拍
     */
    isNewBeat() {
        const currentBeat = this.getCurrentBeat();
        if (currentBeat > this.beatCount) {
            this.beatCount = currentBeat;
            return true;
        }
        return false;
    }

    /**
     * 获取最近的节拍时间
     */
    getNearestBeatTime() {
        const time = this.getCurrentTime();
        const currentBeat = Math.round(time / this.beatInterval);
        return currentBeat * this.beatInterval;
    }

    /**
     * 计算与最近节拍的时间差（用于判定）
     */
    getTimeDifferenceFromBeat() {
        const time = this.getCurrentTime();
        const nearestBeatTime = this.getNearestBeatTime();
        return Math.abs(time - nearestBeatTime);
    }

    /**
     * 判定输入时机
     * @param {number} targetTime - 目标时间
     * @returns {string} 判定结果
     */
    judgeInput(targetTime) {
        const currentTime = this.getCurrentTime() - this.inputLatency;
        const diff = Math.abs(currentTime - targetTime) * 1000; // 转换为毫秒

        if (diff <= 30) return 'PERFECT';
        if (diff <= 60) return 'GREAT';
        if (diff <= 100) return 'GOOD';
        if (diff <= 150) return 'BAD';
        return 'MISS';
    }

    /**
     * 获取判定分数
     */
    getJudgeScore(judgment) {
        switch (judgment) {
            case 'PERFECT': return 100;
            case 'GREAT': return 80;
            case 'GOOD': return 50;
            case 'BAD': return 20;
            default: return 0;
        }
    }

    /**
     * 更新内部游戏时间（用于离线模式）
     */
    update(deltaTime) {
        if (!this.audioManager.isPlaying) {
            this.gameTime += deltaTime;
        }
    }

    /**
     * 重置时间
     */
    reset() {
        this.gameTime = 0;
        this.beatCount = 0;
        this.lastBeatTime = 0;
    }
}

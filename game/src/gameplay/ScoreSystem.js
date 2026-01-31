/**
 * ScoreSystem.js - 评分系统
 * 处理分数计算、连击和评级
 */

export class ScoreSystem {
    constructor(game) {
        this.game = game;

        // 分数状态
        this.score = 0;
        this.combo = 0;
        this.maxCombo = 0;
        this.multiplier = 1;

        // 统计数据
        this.stats = {
            perfectDodges: 0,
            collectiblesCollected: 0,
            obstaclesHit: 0,
            totalCollectibles: 0,
            totalObstacles: 0
        };

        // 判定计数
        this.judgments = {
            perfect: 0,
            great: 0,
            good: 0,
            bad: 0,
            miss: 0
        };

        // 连击阈值（用于增加倍率）
        this.comboThresholds = [10, 25, 50, 100];
    }

    /**
     * 添加分数
     */
    addScore(points, source = 'default') {
        const multipliedPoints = Math.floor(points * this.multiplier);
        this.score += multipliedPoints;

        // 更新UI
        this.updateDisplay();

        return multipliedPoints;
    }

    /**
     * 增加连击
     */
    addCombo() {
        this.combo++;
        if (this.combo > this.maxCombo) {
            this.maxCombo = this.combo;
        }

        // 更新倍率
        this.updateMultiplier();

        // 更新UI
        this.updateDisplay();
    }

    /**
     * 重置连击
     */
    resetCombo() {
        this.combo = 0;
        this.multiplier = 1;

        // 更新UI
        this.updateDisplay();
    }

    /**
     * 更新分数倍率
     */
    updateMultiplier() {
        if (this.combo >= 100) {
            this.multiplier = 4;
        } else if (this.combo >= 50) {
            this.multiplier = 3;
        } else if (this.combo >= 25) {
            this.multiplier = 2;
        } else if (this.combo >= 10) {
            this.multiplier = 1.5;
        } else {
            this.multiplier = 1;
        }
    }

    /**
     * 记录收集物收集
     */
    onCollectibleCollected(points) {
        this.stats.collectiblesCollected++;
        this.addScore(points, 'collectible');
        this.addCombo();
    }

    /**
     * 记录完美躲避
     */
    onPerfectDodge() {
        this.stats.perfectDodges++;
        this.addScore(50, 'dodge'); // 躲避奖励分
        this.addCombo();
    }

    /**
     * 记录障碍物碰撞
     */
    onObstacleHit() {
        this.stats.obstaclesHit++;
        this.resetCombo();
    }

    /**
     * 记录判定
     */
    recordJudgment(judgment) {
        if (this.judgments.hasOwnProperty(judgment.toLowerCase())) {
            this.judgments[judgment.toLowerCase()]++;
        }
    }

    /**
     * 更新UI显示
     */
    updateDisplay() {
        const scoreDisplay = document.getElementById('score-display');
        const comboDisplay = document.getElementById('combo-display');
        const multiplierDisplay = document.getElementById('multiplier-display');

        if (scoreDisplay) {
            scoreDisplay.textContent = this.score.toLocaleString();
        }

        if (comboDisplay) {
            if (this.combo > 1) {
                comboDisplay.textContent = `${this.combo} COMBO`;
                comboDisplay.style.opacity = '1';
            } else {
                comboDisplay.style.opacity = '0';
            }
        }

        if (multiplierDisplay && this.multiplier > 1) {
            multiplierDisplay.textContent = `x${this.multiplier}`;
        }
    }

    /**
     * 计算最终评级
     */
    calculateGrade() {
        const total = this.stats.totalCollectibles + this.stats.totalObstacles;
        if (total === 0) return 'S';

        const collected = this.stats.collectiblesCollected + this.stats.perfectDodges;
        const percentage = collected / total;

        if (percentage >= 0.95) return 'S';
        if (percentage >= 0.90) return 'A';
        if (percentage >= 0.80) return 'B';
        if (percentage >= 0.70) return 'C';
        if (percentage >= 0.60) return 'D';
        return 'F';
    }

    /**
     * 获取结算数据
     */
    getResults() {
        return {
            score: this.score,
            maxCombo: this.maxCombo,
            grade: this.calculateGrade(),
            stats: { ...this.stats },
            judgments: { ...this.judgments },
            accuracy: this.calculateAccuracy()
        };
    }

    /**
     * 计算准确率
     */
    calculateAccuracy() {
        const total = this.stats.totalCollectibles + this.stats.totalObstacles;
        if (total === 0) return 100;

        const success = this.stats.collectiblesCollected + this.stats.perfectDodges;
        return Math.round((success / total) * 100);
    }

    /**
     * 重置分数系统
     */
    reset() {
        this.score = 0;
        this.combo = 0;
        this.maxCombo = 0;
        this.multiplier = 1;

        this.stats = {
            perfectDodges: 0,
            collectiblesCollected: 0,
            obstaclesHit: 0,
            totalCollectibles: 0,
            totalObstacles: 0
        };

        this.judgments = {
            perfect: 0,
            great: 0,
            good: 0,
            bad: 0,
            miss: 0
        };

        this.updateDisplay();
    }

    /**
     * 设置关卡统计数据
     */
    setLevelStats(totalCollectibles, totalObstacles) {
        this.stats.totalCollectibles = totalCollectibles;
        this.stats.totalObstacles = totalObstacles;
    }
}

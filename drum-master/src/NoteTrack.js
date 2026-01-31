/**
 * NoteTrack.js - 音符轨道系统
 * 管理音符的生成、移动和判定
 */

export class NoteTrack {
    constructor(drumKit) {
        this.drumKit = drumKit;
        
        // 音符数据
        this.notes = [];
        this.activeNotes = [];
        
        // 时间设置
        this.approachTime = 1.5;  // 音符提前显示时间 (秒)
        
        // 判定窗口 (毫秒)
        this.windows = {
            perfect: 50,
            great: 100,
            good: 150,
            miss: 250
        };
        
        // 统计数据
        this.stats = {
            score: 0,
            combo: 0,
            maxCombo: 0,
            perfect: 0,
            great: 0,
            good: 0,
            miss: 0
        };
        
        // 当前音符索引
        this.currentIndex = 0;
        
        // 回调
        this.onScoreUpdate = null;
    }
    
    /**
     * 加载音符数据
     */
    loadNotes(drumNotes) {
        this.notes = drumNotes.map((note, index) => ({
            id: index,
            time: note.time,
            drum: note.drum,
            velocity: note.velocity || 1,
            hit: false,
            missed: false,
            spawnTime: note.time - this.approachTime
        }));
        
        // 按时间排序
        this.notes.sort((a, b) => a.time - b.time);
        
        console.log(`📝 Loaded ${this.notes.length} drum notes`);
    }
    
    /**
     * 重置状态
     */
    reset() {
        this.activeNotes = [];
        this.currentIndex = 0;
        this.stats = {
            score: 0,
            combo: 0,
            maxCombo: 0,
            perfect: 0,
            great: 0,
            good: 0,
            miss: 0
        };
        
        for (const note of this.notes) {
            note.hit = false;
            note.missed = false;
        }
    }
    
    /**
     * 更新音符状态
     */
    update(currentTime) {
        // 生成新音符
        while (this.currentIndex < this.notes.length) {
            const note = this.notes[this.currentIndex];
            
            if (currentTime >= note.spawnTime) {
                this.activeNotes.push(note);
                this.currentIndex++;
            } else {
                break;
            }
        }
        
        // 更新活动音符
        for (let i = this.activeNotes.length - 1; i >= 0; i--) {
            const note = this.activeNotes[i];
            
            // 计算音符进度 (0 = 刚出现, 1 = 到达判定线)
            const progress = (currentTime - note.spawnTime) / this.approachTime;
            note.progress = progress;
            
            // 更新鼓的高亮
            if (progress >= 0.7 && progress <= 1.3 && !note.hit && !note.missed) {
                const intensity = 1 - Math.abs(progress - 1);
                this.drumKit.setHighlight(note.drum, intensity);
            }
            
            // 检查 Miss
            if (!note.hit && !note.missed) {
                const timeDiff = (currentTime - note.time) * 1000; // 转换为毫秒
                
                if (timeDiff > this.windows.miss) {
                    note.missed = true;
                    this.registerMiss();
                    this.activeNotes.splice(i, 1);
                }
            }
            
            // 移除已处理的音符
            if (note.hit || (note.missed && note.progress > 1.5)) {
                this.activeNotes.splice(i, 1);
            }
        }
    }
    
    /**
     * 处理按键输入
     */
    handleInput(drumId, currentTime) {
        // 找到最近的未击中音符
        let closestNote = null;
        let closestDiff = Infinity;
        
        for (const note of this.activeNotes) {
            if (note.drum === drumId && !note.hit && !note.missed) {
                const timeDiff = Math.abs(currentTime - note.time) * 1000;
                
                if (timeDiff < closestDiff && timeDiff <= this.windows.miss) {
                    closestNote = note;
                    closestDiff = timeDiff;
                }
            }
        }
        
        if (closestNote) {
            closestNote.hit = true;
            this.judgeHit(closestDiff);
            return true;
        }
        
        return false;
    }
    
    /**
     * 判定击中
     */
    judgeHit(timeDiff) {
        let judgment = '';
        let points = 0;
        
        if (timeDiff <= this.windows.perfect) {
            judgment = 'PERFECT';
            points = 300;
            this.stats.perfect++;
        } else if (timeDiff <= this.windows.great) {
            judgment = 'GREAT';
            points = 200;
            this.stats.great++;
        } else if (timeDiff <= this.windows.good) {
            judgment = 'GOOD';
            points = 100;
            this.stats.good++;
        } else {
            judgment = 'MISS';
            points = 0;
            this.stats.miss++;
        }
        
        // 更新连击
        if (judgment !== 'MISS') {
            this.stats.combo++;
            if (this.stats.combo > this.stats.maxCombo) {
                this.stats.maxCombo = this.stats.combo;
            }
            
            // 连击加成
            const comboBonus = Math.floor(this.stats.combo / 10);
            points += points * comboBonus * 0.1;
        } else {
            this.stats.combo = 0;
        }
        
        this.stats.score += Math.floor(points);
        
        // 回调
        if (this.onScoreUpdate) {
            this.onScoreUpdate(this.stats.score, this.stats.combo, judgment);
        }
    }
    
    /**
     * 记录 Miss
     */
    registerMiss() {
        this.stats.miss++;
        this.stats.combo = 0;
        
        if (this.onScoreUpdate) {
            this.onScoreUpdate(this.stats.score, this.stats.combo, 'MISS');
        }
    }
    
    /**
     * 获取统计数据
     */
    getStats() {
        return { ...this.stats };
    }
    
    /**
     * 渲染音符 (可选 - 在 DrumKit 上叠加显示)
     */
    render(ctx, canvas) {
        // 绘制接近的音符 (从中心向鼓扩散的圆环)
        for (const note of this.activeNotes) {
            if (note.hit || note.missed) continue;
            
            const drum = this.drumKit.drums[note.drum];
            if (!drum) continue;
            
            const progress = note.progress;
            
            // 只显示 0.5 到 1.2 之间的音符
            if (progress < 0.5 || progress > 1.2) continue;
            
            const x = canvas.width * drum.x;
            const y = canvas.height * drum.y;
            const drumRadius = Math.min(canvas.width, canvas.height) * drum.radius;
            
            // 音符从外向内收缩
            const noteRadius = drumRadius * (2.5 - progress * 1.5);
            
            // 透明度
            const alpha = progress < 1 ? 0.8 : 0.8 - (progress - 1) * 4;
            
            // 绘制圆环
            ctx.strokeStyle = drum.color.replace(')', `, ${alpha})`).replace('rgb', 'rgba');
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(x, y, noteRadius, 0, Math.PI * 2);
            ctx.stroke();
            
            // 接近时绘制发光效果
            if (progress > 0.8 && progress < 1.2) {
                const glowAlpha = (1 - Math.abs(progress - 1)) * 0.5;
                ctx.strokeStyle = drum.color.replace(')', `, ${glowAlpha})`).replace('rgb', 'rgba');
                ctx.lineWidth = 8;
                ctx.beginPath();
                ctx.arc(x, y, noteRadius, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
    }
}

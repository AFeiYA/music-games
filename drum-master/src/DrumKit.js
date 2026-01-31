/**
 * DrumKit.js - 鼓组渲染器
 * 使用 Canvas 绘制俯视视角的鼓组
 */

export class DrumKit {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        
        // 鼓的定义
        this.drums = {
            kick: {
                name: 'Kick',
                key: 'Space',
                color: '#ff6464',
                glowColor: 'rgba(255, 100, 100, 0.8)',
                x: 0.5,      // 相对位置 (0-1)
                y: 0.75,
                radius: 0.12,
                isActive: false,
                hitTime: 0
            },
            snare: {
                name: 'Snare',
                key: 'D',
                color: '#64c8ff',
                glowColor: 'rgba(100, 200, 255, 0.8)',
                x: 0.35,
                y: 0.55,
                radius: 0.08,
                isActive: false,
                hitTime: 0
            },
            hihat: {
                name: 'Hi-Hat',
                key: 'F',
                color: '#ffd700',
                glowColor: 'rgba(255, 215, 0, 0.8)',
                x: 0.2,
                y: 0.4,
                radius: 0.07,
                isActive: false,
                hitTime: 0
            },
            hitom: {
                name: 'Hi-Tom',
                key: 'J',
                color: '#00ff88',
                glowColor: 'rgba(0, 255, 136, 0.8)',
                x: 0.45,
                y: 0.35,
                radius: 0.065,
                isActive: false,
                hitTime: 0
            },
            floortom: {
                name: 'Floor Tom',
                key: 'K',
                color: '#c864ff',
                glowColor: 'rgba(200, 100, 255, 0.8)',
                x: 0.7,
                y: 0.55,
                radius: 0.085,
                isActive: false,
                hitTime: 0
            },
            crash: {
                name: 'Crash',
                key: 'L',
                color: '#ffa500',
                glowColor: 'rgba(255, 165, 0, 0.8)',
                x: 0.8,
                y: 0.35,
                radius: 0.075,
                isActive: false,
                hitTime: 0
            }
        };
        
        // 高亮状态 (音符提示)
        this.highlights = {};
        
        // 调整大小
        this.resize();
        window.addEventListener('resize', () => this.resize());
    }
    
    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        this.centerX = this.canvas.width / 2;
        this.centerY = this.canvas.height / 2;
        this.scale = Math.min(this.canvas.width, this.canvas.height);
    }
    
    /**
     * 设置鼓的高亮状态 (音符提示)
     */
    setHighlight(drumId, intensity) {
        this.highlights[drumId] = intensity;
    }
    
    /**
     * 触发鼓的击打动画
     */
    hitDrum(drumId) {
        const drum = this.drums[drumId];
        if (drum) {
            drum.isActive = true;
            drum.hitTime = performance.now();
        }
    }
    
    /**
     * 更新状态
     */
    update(deltaTime) {
        const now = performance.now();
        
        // 更新击打动画状态
        for (const drumId in this.drums) {
            const drum = this.drums[drumId];
            if (drum.isActive && now - drum.hitTime > 150) {
                drum.isActive = false;
            }
        }
        
        // 衰减高亮
        for (const drumId in this.highlights) {
            this.highlights[drumId] *= 0.95;
            if (this.highlights[drumId] < 0.01) {
                delete this.highlights[drumId];
            }
        }
    }
    
    /**
     * 渲染鼓组
     */
    render() {
        const ctx = this.ctx;
        
        // 清空画布
        ctx.fillStyle = 'rgba(26, 10, 46, 0.3)';
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // 绘制背景装饰
        this.drawBackground();
        
        // 绘制每个鼓
        for (const drumId in this.drums) {
            this.drawDrum(drumId);
        }
    }
    
    /**
     * 绘制背景装饰
     */
    drawBackground() {
        const ctx = this.ctx;
        
        // 绘制中心光晕
        const gradient = ctx.createRadialGradient(
            this.centerX, this.centerY, 0,
            this.centerX, this.centerY, this.scale * 0.5
        );
        gradient.addColorStop(0, 'rgba(255, 215, 0, 0.05)');
        gradient.addColorStop(0.5, 'rgba(255, 107, 107, 0.02)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // 绘制鼓架轮廓 (简化)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.centerX, this.centerY + this.scale * 0.1, this.scale * 0.35, 0, Math.PI * 2);
        ctx.stroke();
    }
    
    /**
     * 绘制单个鼓
     */
    drawDrum(drumId) {
        const ctx = this.ctx;
        const drum = this.drums[drumId];
        
        const x = this.canvas.width * drum.x;
        const y = this.canvas.height * drum.y;
        const radius = this.scale * drum.radius;
        
        const highlight = this.highlights[drumId] || 0;
        const isHit = drum.isActive;
        
        // 计算动画效果
        const hitScale = isHit ? 1.15 : 1;
        const highlightScale = 1 + highlight * 0.2;
        const finalRadius = radius * hitScale * highlightScale;
        
        // 绘制外发光 (高亮时)
        if (highlight > 0.1 || isHit) {
            const glowRadius = finalRadius * (1.5 + highlight * 0.5);
            const glowGradient = ctx.createRadialGradient(x, y, finalRadius * 0.5, x, y, glowRadius);
            glowGradient.addColorStop(0, drum.glowColor);
            glowGradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
            
            ctx.fillStyle = glowGradient;
            ctx.beginPath();
            ctx.arc(x, y, glowRadius, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // 绘制鼓面阴影
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.arc(x + 3, y + 3, finalRadius, 0, Math.PI * 2);
        ctx.fill();
        
        // 绘制鼓边框
        ctx.strokeStyle = drum.color;
        ctx.lineWidth = isHit ? 4 : 3;
        ctx.beginPath();
        ctx.arc(x, y, finalRadius, 0, Math.PI * 2);
        ctx.stroke();
        
        // 绘制鼓面
        const faceGradient = ctx.createRadialGradient(
            x - finalRadius * 0.3, y - finalRadius * 0.3, 0,
            x, y, finalRadius
        );
        
        const baseAlpha = 0.15 + highlight * 0.4 + (isHit ? 0.3 : 0);
        faceGradient.addColorStop(0, `rgba(255, 255, 255, ${baseAlpha + 0.1})`);
        faceGradient.addColorStop(0.7, `rgba(${this.hexToRgb(drum.color)}, ${baseAlpha})`);
        faceGradient.addColorStop(1, `rgba(0, 0, 0, ${baseAlpha * 0.5})`);
        
        ctx.fillStyle = faceGradient;
        ctx.beginPath();
        ctx.arc(x, y, finalRadius - 2, 0, Math.PI * 2);
        ctx.fill();
        
        // 绘制鼓面纹理 (同心圆)
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.1 + highlight * 0.2})`;
        ctx.lineWidth = 1;
        for (let i = 0.3; i < 1; i += 0.25) {
            ctx.beginPath();
            ctx.arc(x, y, finalRadius * i, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        // 绘制鼓名
        ctx.fillStyle = `rgba(255, 255, 255, ${0.6 + highlight * 0.4})`;
        ctx.font = `bold ${Math.max(12, finalRadius * 0.25)}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(drum.name, x, y);
        
        // 绘制按键提示
        ctx.fillStyle = drum.color;
        ctx.font = `bold ${Math.max(10, finalRadius * 0.2)}px Arial`;
        ctx.fillText(`[${drum.key}]`, x, y + finalRadius * 0.4);
    }
    
    /**
     * 十六进制颜色转 RGB
     */
    hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        if (result) {
            return `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}`;
        }
        return '255, 255, 255';
    }
    
    /**
     * 检测点击位置对应的鼓
     */
    getDrumAtPosition(clientX, clientY) {
        for (const drumId in this.drums) {
            const drum = this.drums[drumId];
            const x = this.canvas.width * drum.x;
            const y = this.canvas.height * drum.y;
            const radius = this.scale * drum.radius * 1.2; // 稍微放大点击区域
            
            const dx = clientX - x;
            const dy = clientY - y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance <= radius) {
                return drumId;
            }
        }
        return null;
    }
}

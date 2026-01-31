/**
 * NoteTrack.js - 4轨道音符系统
 * 3D 下落式音符，固定视角
 */

import * as THREE from 'three';

class Note {
    constructor(data) {
        this.time = data.time;
        this.lane = data.lane;
        this.points = data.points || 100;
        this.isActive = true;
        this.isHit = false;
        this.isMissed = false;
        this.mesh = null;
    }
}

export class NoteTrack {
    constructor(scene) {
        this.scene = scene;
        this.notes = [];
        
        // 轨道配置
        this.laneCount = 4;
        this.laneWidth = 2.5;
        this.laneSpacing = 2.8;
        
        // 计算轨道位置 (居中)
        const totalWidth = (this.laneCount - 1) * this.laneSpacing;
        this.lanePositions = [];
        for (let i = 0; i < this.laneCount; i++) {
            this.lanePositions.push(-totalWidth / 2 + i * this.laneSpacing);
        }
        
        // 音符运动参数
        this.spawnZ = -50;      // 音符生成位置 (远处)
        this.hitZ = 5;          // 判定线位置 (近处)
        this.despawnZ = 10;     // 音符消失位置
        this.visibleTime = 2.0; // 音符提前显示时间
        
        // 判定窗口 (秒)
        this.perfectWindow = 0.05;
        this.greatWindow = 0.10;
        this.goodWindow = 0.15;
        this.missWindow = 0.25;
        
        // 轨道颜色
        this.laneColors = [
            0x00ff00,  // 绿
            0xff0000,  // 红
            0xffff00,  // 黄
            0x0088ff   // 蓝
        ];
        
        // 统计
        this.stats = {
            score: 0,
            combo: 0,
            maxCombo: 0,
            perfect: 0,
            great: 0,
            good: 0,
            miss: 0
        };
        
        // 回调
        this.onScoreUpdate = null;
        
        // 创建视觉元素
        this.createTrackVisuals();
        
        // 设置输入
        this.pressedLanes = new Set();
        this.setupInput();
    }
    
    createTrackVisuals() {
        this.trackGroup = new THREE.Group();
        this.scene.add(this.trackGroup);
        
        const totalWidth = (this.laneCount - 1) * this.laneSpacing + this.laneWidth;
        const trackLength = Math.abs(this.spawnZ - this.hitZ) + 10;
        
        // 轨道背景
        const bgGeometry = new THREE.PlaneGeometry(totalWidth + 2, trackLength);
        const bgMaterial = new THREE.MeshBasicMaterial({
            color: 0x111122,
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide
        });
        const bg = new THREE.Mesh(bgGeometry, bgMaterial);
        bg.rotation.x = -Math.PI / 2;
        bg.position.set(0, -0.1, (this.spawnZ + this.hitZ) / 2);
        this.trackGroup.add(bg);
        
        // 轨道分隔线
        for (let i = 0; i <= this.laneCount; i++) {
            const x = -totalWidth / 2 + i * this.laneSpacing - this.laneSpacing / 2;
            const lineGeometry = new THREE.PlaneGeometry(0.1, trackLength);
            const lineMaterial = new THREE.MeshBasicMaterial({
                color: 0x333355,
                transparent: true,
                opacity: 0.8,
                side: THREE.DoubleSide
            });
            const line = new THREE.Mesh(lineGeometry, lineMaterial);
            line.rotation.x = -Math.PI / 2;
            line.position.set(x, 0, (this.spawnZ + this.hitZ) / 2);
            this.trackGroup.add(line);
        }
        
        // 判定线
        const hitLineGeometry = new THREE.PlaneGeometry(totalWidth + 2, 0.3);
        const hitLineMaterial = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 1,
            side: THREE.DoubleSide
        });
        const hitLine = new THREE.Mesh(hitLineGeometry, hitLineMaterial);
        hitLine.rotation.x = -Math.PI / 2;
        hitLine.position.set(0, 0.05, this.hitZ);
        this.trackGroup.add(hitLine);
        
        // 判定区按钮
        this.hitButtons = [];
        for (let i = 0; i < this.laneCount; i++) {
            const x = this.lanePositions[i];
            const color = this.laneColors[i];
            
            const buttonGeometry = new THREE.PlaneGeometry(this.laneWidth * 0.9, 2);
            const buttonMaterial = new THREE.MeshBasicMaterial({
                color: color,
                transparent: true,
                opacity: 0.3,
                side: THREE.DoubleSide
            });
            const button = new THREE.Mesh(buttonGeometry, buttonMaterial);
            button.rotation.x = -Math.PI / 2;
            button.position.set(x, 0.02, this.hitZ + 1);
            this.trackGroup.add(button);
            this.hitButtons.push(button);
        }
        
        // 音符容器
        this.notesGroup = new THREE.Group();
        this.scene.add(this.notesGroup);
    }
    
    setupInput() {
        // 键盘映射
        this.keyBindings = {
            'KeyD': 0, 'KeyF': 0,
            'KeyG': 1, 'KeyH': 1,
            'KeyJ': 2, 'KeyK': 2,
            'KeyL': 3, 'Semicolon': 3
        };
        
        document.addEventListener('keydown', (e) => {
            const lane = this.keyBindings[e.code];
            if (lane !== undefined && !this.pressedLanes.has(lane)) {
                this.pressedLanes.add(lane);
                this.onLanePress(lane);
                this.highlightButton(lane, true);
                this.highlightKeyHint(lane, true);
            }
        });
        
        document.addEventListener('keyup', (e) => {
            const lane = this.keyBindings[e.code];
            if (lane !== undefined) {
                this.pressedLanes.delete(lane);
                this.highlightButton(lane, false);
                this.highlightKeyHint(lane, false);
            }
        });
        
        // 触摸支持
        document.addEventListener('touchstart', (e) => {
            for (const touch of e.changedTouches) {
                const lane = Math.floor(touch.clientX / window.innerWidth * 4);
                this.onLanePress(lane);
                this.highlightButton(lane, true);
                this.highlightKeyHint(lane, true);
            }
        });
        
        document.addEventListener('touchend', (e) => {
            for (const touch of e.changedTouches) {
                const lane = Math.floor(touch.clientX / window.innerWidth * 4);
                this.highlightButton(lane, false);
                this.highlightKeyHint(lane, false);
            }
        });
    }
    
    highlightButton(lane, active) {
        if (this.hitButtons[lane]) {
            this.hitButtons[lane].material.opacity = active ? 0.8 : 0.3;
        }
    }
    
    highlightKeyHint(lane, active) {
        const el = document.getElementById(`key-${lane}`);
        if (el) {
            el.classList.toggle('active', active);
        }
    }
    
    loadNotes(noteData) {
        this.notes = [];
        for (const data of noteData) {
            this.notes.push(new Note(data));
        }
    }
    
    reset() {
        // 清除所有音符网格
        while (this.notesGroup.children.length > 0) {
            const mesh = this.notesGroup.children[0];
            this.notesGroup.remove(mesh);
            mesh.geometry.dispose();
            mesh.material.dispose();
        }
        
        // 重置音符状态
        for (const note of this.notes) {
            note.isActive = true;
            note.isHit = false;
            note.isMissed = false;
            note.mesh = null;
        }
        
        // 重置统计
        this.stats = {
            score: 0,
            combo: 0,
            maxCombo: 0,
            perfect: 0,
            great: 0,
            good: 0,
            miss: 0
        };
    }
    
    update(dt, currentTime) {
        for (const note of this.notes) {
            if (!note.isActive) continue;
            
            const timeUntilHit = note.time - currentTime;
            
            // 创建音符网格
            if (timeUntilHit <= this.visibleTime && timeUntilHit > -this.missWindow && !note.mesh) {
                this.createNoteMesh(note);
            }
            
            // 更新音符位置
            if (note.mesh) {
                // 线性插值位置
                const progress = 1 - (timeUntilHit / this.visibleTime);
                note.mesh.position.z = this.spawnZ + (this.hitZ - this.spawnZ) * progress;
                
                // 超出判定区后移除
                if (note.mesh.position.z > this.despawnZ) {
                    this.removeNoteMesh(note);
                }
            }
            
            // 检查 Miss
            if (timeUntilHit < -this.missWindow && !note.isHit && !note.isMissed) {
                this.missNote(note);
            }
        }
    }
    
    createNoteMesh(note) {
        const color = this.laneColors[note.lane];
        const x = this.lanePositions[note.lane];
        
        // 3D 音符条
        const geometry = new THREE.BoxGeometry(this.laneWidth * 0.8, 0.5, 1);
        const material = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0.9
        });
        
        note.mesh = new THREE.Mesh(geometry, material);
        note.mesh.position.set(x, 0.3, this.spawnZ);
        
        this.notesGroup.add(note.mesh);
    }
    
    removeNoteMesh(note) {
        if (note.mesh) {
            this.notesGroup.remove(note.mesh);
            note.mesh.geometry.dispose();
            note.mesh.material.dispose();
            note.mesh = null;
        }
    }
    
    onLanePress(lane) {
        const currentTime = this.getCurrentTime();
        
        // 找最近的可击中音符
        for (const note of this.notes) {
            if (!note.isActive || note.isHit || note.isMissed) continue;
            if (note.lane !== lane) continue;
            
            const timeDiff = Math.abs(note.time - currentTime);
            
            if (timeDiff <= this.perfectWindow) {
                this.hitNote(note, 'PERFECT', 1.0);
                return;
            } else if (timeDiff <= this.greatWindow) {
                this.hitNote(note, 'GREAT', 0.8);
                return;
            } else if (timeDiff <= this.goodWindow) {
                this.hitNote(note, 'GOOD', 0.5);
                return;
            }
        }
    }
    
    hitNote(note, judgment, multiplier) {
        note.isHit = true;
        note.isActive = false;
        
        // 更新统计
        this.stats[judgment.toLowerCase()]++;
        this.stats.combo++;
        this.stats.maxCombo = Math.max(this.stats.maxCombo, this.stats.combo);
        
        // 计算分数
        const comboBonus = 1 + this.stats.combo * 0.01;
        const score = Math.floor(note.points * multiplier * comboBonus);
        this.stats.score += score;
        
        // 显示击中效果
        this.showHitEffect(note);
        
        // 移除音符
        this.removeNoteMesh(note);
        
        // 回调
        if (this.onScoreUpdate) {
            this.onScoreUpdate(this.stats.score, this.stats.combo, judgment);
        }
    }
    
    missNote(note) {
        note.isMissed = true;
        note.isActive = false;
        
        this.stats.miss++;
        this.stats.combo = 0;
        
        // 淡出音符
        if (note.mesh) {
            const fadeOut = () => {
                if (note.mesh && note.mesh.material.opacity > 0) {
                    note.mesh.material.opacity -= 0.1;
                    requestAnimationFrame(fadeOut);
                } else {
                    this.removeNoteMesh(note);
                }
            };
            fadeOut();
        }
        
        // 回调
        if (this.onScoreUpdate) {
            this.onScoreUpdate(this.stats.score, this.stats.combo, 'MISS');
        }
    }
    
    showHitEffect(note) {
        const color = this.laneColors[note.lane];
        const x = this.lanePositions[note.lane];
        
        // 创建闪光
        const geometry = new THREE.PlaneGeometry(this.laneWidth, 3);
        const material = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0.8,
            side: THREE.DoubleSide
        });
        const flash = new THREE.Mesh(geometry, material);
        flash.rotation.x = -Math.PI / 2;
        flash.position.set(x, 0.1, this.hitZ);
        this.scene.add(flash);
        
        // 淡出
        const fadeOut = () => {
            if (flash.material.opacity > 0) {
                flash.material.opacity -= 0.1;
                flash.scale.z += 0.2;
                requestAnimationFrame(fadeOut);
            } else {
                this.scene.remove(flash);
                flash.geometry.dispose();
                flash.material.dispose();
            }
        };
        fadeOut();
    }
    
    getCurrentTime() {
        // 从 Game 获取当前音乐时间
        return window.game?.musicTime || 0;
    }
    
    getStats() {
        return { ...this.stats };
    }
}

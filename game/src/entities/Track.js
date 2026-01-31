/**
 * Track.js - 轨道实体
 * 创建和管理游戏轨道
 */

import * as THREE from 'three';

export class Track {
    constructor(scene) {
        this.scene = scene;

        // 轨道参数
        this.segmentLength = 20;
        this.segmentCount = 20;
        this.laneCount = 3;
        this.laneWidth = 3;
        this.trackWidth = this.laneCount * this.laneWidth;

        // 轨道段落
        this.segments = [];
        this.currentSegmentIndex = 0;

        // 创建轨道
        this.createTrack();
        this.createEnvironment();
    }

    createTrack() {
        // 轨道材质 - 霓虹网格风格
        const trackMaterial = new THREE.MeshStandardMaterial({
            color: 0x1a1a2e,
            emissive: 0x0a0a1a,
            metalness: 0.9,
            roughness: 0.3
        });

        // 创建多个轨道段落
        for (let i = 0; i < this.segmentCount; i++) {
            const segment = this.createSegment(i);
            this.segments.push(segment);
            this.scene.add(segment);
        }

        // 创建轨道边缘发光线
        this.createTrackEdges();

        // 创建网格地面
        this.createGrid();
    }

    createSegment(index) {
        const group = new THREE.Group();

        // 轨道主体
        const geometry = new THREE.BoxGeometry(this.trackWidth, 0.5, this.segmentLength);
        const material = new THREE.MeshStandardMaterial({
            color: 0x16213e,
            emissive: 0x0a0a1a,
            metalness: 0.8,
            roughness: 0.4
        });

        const mesh = new THREE.Mesh(geometry, material);
        mesh.receiveShadow = true;
        mesh.position.y = -0.25;
        group.add(mesh);

        // 轨道分隔线
        const lineGeometry = new THREE.BoxGeometry(0.1, 0.1, this.segmentLength);
        const lineMaterial = new THREE.MeshBasicMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 0.5
        });

        for (let lane = 0; lane <= this.laneCount; lane++) {
            const x = (lane - this.laneCount / 2) * this.laneWidth;
            const line = new THREE.Mesh(lineGeometry, lineMaterial);
            line.position.set(x, 0.01, 0);
            group.add(line);
        }

        // 设置位置
        group.position.z = -index * this.segmentLength;
        group.userData.index = index;

        return group;
    }

    createTrackEdges() {
        const edgeGeometry = new THREE.BoxGeometry(0.2, 1, this.segmentLength * this.segmentCount);

        // 左边缘 - 粉色发光
        const leftEdgeMaterial = new THREE.MeshBasicMaterial({
            color: 0xff00ff,
            transparent: true,
            opacity: 0.8
        });
        const leftEdge = new THREE.Mesh(edgeGeometry, leftEdgeMaterial);
        leftEdge.position.set(-this.trackWidth / 2 - 0.1, 0.5, -this.segmentLength * this.segmentCount / 2);
        this.scene.add(leftEdge);

        // 右边缘 - 青色发光
        const rightEdgeMaterial = new THREE.MeshBasicMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 0.8
        });
        const rightEdge = new THREE.Mesh(edgeGeometry, rightEdgeMaterial);
        rightEdge.position.set(this.trackWidth / 2 + 0.1, 0.5, -this.segmentLength * this.segmentCount / 2);
        this.scene.add(rightEdge);
    }

    createGrid() {
        // 创建网格辅助线
        const gridHelper = new THREE.GridHelper(200, 50, 0x00ffff, 0x1a1a2e);
        gridHelper.position.y = -0.5;
        gridHelper.position.z = -100;
        gridHelper.material.transparent = true;
        gridHelper.material.opacity = 0.3;
        this.scene.add(gridHelper);
    }

    createEnvironment() {
        // 创建背景建筑轮廓
        this.createBuildings();

        // 创建星空背景
        this.createStarfield();
    }

    createBuildings() {
        const buildingMaterial = new THREE.MeshBasicMaterial({
            color: 0x1a1a2e,
            transparent: true,
            opacity: 0.8
        });

        const edgeMaterial = new THREE.LineBasicMaterial({
            color: 0xff00ff,
            transparent: true,
            opacity: 0.5
        });

        // 左侧建筑
        for (let i = 0; i < 15; i++) {
            const width = 5 + Math.random() * 10;
            const height = 10 + Math.random() * 30;
            const depth = 5 + Math.random() * 10;

            const geometry = new THREE.BoxGeometry(width, height, depth);
            const building = new THREE.Mesh(geometry, buildingMaterial);

            // 添加边缘线
            const edges = new THREE.EdgesGeometry(geometry);
            const line = new THREE.LineSegments(edges, edgeMaterial);
            building.add(line);

            building.position.set(
                -20 - Math.random() * 30,
                height / 2,
                -i * 25 - Math.random() * 10
            );

            this.scene.add(building);
        }

        // 右侧建筑
        for (let i = 0; i < 15; i++) {
            const width = 5 + Math.random() * 10;
            const height = 10 + Math.random() * 30;
            const depth = 5 + Math.random() * 10;

            const geometry = new THREE.BoxGeometry(width, height, depth);
            const building = new THREE.Mesh(geometry, buildingMaterial);

            const edges = new THREE.EdgesGeometry(geometry);
            const edgeMaterialCyan = new THREE.LineBasicMaterial({
                color: 0x00ffff,
                transparent: true,
                opacity: 0.5
            });
            const line = new THREE.LineSegments(edges, edgeMaterialCyan);
            building.add(line);

            building.position.set(
                20 + Math.random() * 30,
                height / 2,
                -i * 25 - Math.random() * 10
            );

            this.scene.add(building);
        }
    }

    createStarfield() {
        const starGeometry = new THREE.BufferGeometry();
        const starCount = 1000;
        const positions = new Float32Array(starCount * 3);

        for (let i = 0; i < starCount; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 400;
            positions[i * 3 + 1] = Math.random() * 100 + 20;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 400 - 100;
        }

        starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const starMaterial = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 0.5,
            transparent: true,
            opacity: 0.8
        });

        const stars = new THREE.Points(starGeometry, starMaterial);
        this.scene.add(stars);
    }

    update(dt, musicTime) {
        // 可以在这里添加轨道动态效果
        // 例如：根据音乐节拍脉动

        // 轨道无尽循环（未来实现）
    }

    // 获取指定Z位置的轨道高度
    getHeightAtZ(z) {
        // 目前返回0（平面轨道）
        // 未来可以实现起伏轨道
        return 0;
    }
}

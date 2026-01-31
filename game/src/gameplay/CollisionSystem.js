/**
 * CollisionSystem.js - 碰撞检测系统
 * 处理玩家与障碍物、收集物的碰撞
 */

import * as THREE from 'three';

export class CollisionSystem {
    constructor(game) {
        this.game = game;

        // 碰撞状态
        this.lastCollisionTime = 0;
        this.collisionCooldown = 0.5; // 碰撞冷却时间

        // 碰撞回调
        this.onObstacleHit = null;
        this.onCollectibleCollect = null;
        this.onPerfectDodge = null;
    }

    /**
     * 每帧更新碰撞检测
     */
    update(dt, musicTime) {
        const player = this.game.player;
        if (!player) return;

        // 获取玩家碰撞盒
        const playerBox = player.getBoundingBox();
        if (!playerBox) return;

        // 检测障碍物碰撞
        this.checkObstacleCollisions(playerBox, player, musicTime);

        // 检测收集物碰撞
        this.checkCollectibleCollisions(playerBox, musicTime);
    }

    /**
     * 检测障碍物碰撞
     */
    checkObstacleCollisions(playerBox, player, musicTime) {
        if (!this.game.obstacleManager) return;

        const obstacles = this.game.obstacleManager.getActiveObstacles(musicTime);

        obstacles.forEach(obstacle => {
            const result = obstacle.checkCollision(
                playerBox,
                player.isSliding,
                player.isJumping,
                player.position.y
            );

            if (result.hit) {
                // 检查碰撞冷却
                const currentTime = performance.now() / 1000;
                if (currentTime - this.lastCollisionTime < this.collisionCooldown) {
                    return;
                }
                this.lastCollisionTime = currentTime;

                // 触发碰撞效果
                obstacle.onHit();

                if (this.onObstacleHit) {
                    this.onObstacleHit(obstacle, result.type);
                }

                // 通知游戏系统
                this.game.onObstacleHit(obstacle, result.type);

            } else if (result.dodged) {
                // 完美躲避
                if (this.onPerfectDodge) {
                    this.onPerfectDodge(obstacle);
                }

                // 标记为已处理
                obstacle.isHit = true;

                // 通知游戏系统（给予奖励分数）
                this.game.onPerfectDodge(obstacle);
            }
        });
    }

    /**
     * 检测收集物碰撞
     */
    checkCollectibleCollisions(playerBox, musicTime) {
        if (!this.game.collectibleManager) return;

        const collectibles = this.game.collectibleManager.getActiveCollectibles(musicTime);

        collectibles.forEach(collectible => {
            if (collectible.checkCollision(playerBox)) {
                // 触发收集效果
                const points = collectible.onCollect();

                if (this.onCollectibleCollect) {
                    this.onCollectibleCollect(collectible, points);
                }

                // 通知游戏系统
                this.game.onCollectibleCollect(collectible, points);
            }
        });
    }

    /**
     * 设置回调函数
     */
    setCallbacks(callbacks) {
        if (callbacks.onObstacleHit) this.onObstacleHit = callbacks.onObstacleHit;
        if (callbacks.onCollectibleCollect) this.onCollectibleCollect = callbacks.onCollectibleCollect;
        if (callbacks.onPerfectDodge) this.onPerfectDodge = callbacks.onPerfectDodge;
    }
}

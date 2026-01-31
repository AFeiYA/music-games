/**
 * WechatAdapter.js - 微信小游戏适配层
 * 用于让 Three.js 在微信小游戏环境中运行
 */

// 检测是否在微信小游戏环境中
export const isWechatMiniGame = typeof wx !== 'undefined' && typeof GameGlobal !== 'undefined';
export const isDouyinMiniGame = typeof tt !== 'undefined' && typeof GameGlobal !== 'undefined';
export const isMiniGame = isWechatMiniGame || isDouyinMiniGame;

/**
 * 获取平台 API
 */
export function getPlatformAPI() {
    if (isWechatMiniGame) return wx;
    if (isDouyinMiniGame) return tt;
    return null;
}

/**
 * 小游戏环境初始化
 * 需要在 Three.js 导入之前调用
 */
export function initMiniGameAdapter() {
    if (!isMiniGame) {
        console.log('Not in mini-game environment, skipping adapter');
        return;
    }

    const api = getPlatformAPI();
    const systemInfo = api.getSystemInfoSync();

    console.log('🎮 Mini-game environment detected:', isWechatMiniGame ? 'WeChat' : 'Douyin');
    console.log('📱 System:', systemInfo.platform, systemInfo.model);
    console.log('📐 Screen:', systemInfo.windowWidth, 'x', systemInfo.windowHeight);

    // 创建 Canvas 适配
    if (typeof canvas !== 'undefined') {
        // 小游戏全局 canvas
        GameGlobal.canvas = canvas;
    }

    // 模拟 document 对象 (如果不存在)
    if (typeof document === 'undefined') {
        GameGlobal.document = {
            createElement: (tag) => {
                if (tag === 'canvas') {
                    return api.createCanvas();
                }
                if (tag === 'img' || tag === 'image') {
                    return api.createImage();
                }
                console.warn('Unsupported element:', tag);
                return {};
            },
            getElementById: (id) => {
                if (id === 'game-canvas') {
                    return GameGlobal.canvas || canvas;
                }
                return null;
            },
            body: {
                appendChild: () => {},
                removeChild: () => {}
            },
            addEventListener: () => {},
            removeEventListener: () => {}
        };
    }

    // 模拟 window 对象
    if (typeof window === 'undefined') {
        GameGlobal.window = {
            innerWidth: systemInfo.windowWidth,
            innerHeight: systemInfo.windowHeight,
            devicePixelRatio: systemInfo.pixelRatio,
            addEventListener: (event, callback) => {
                if (event === 'resize') {
                    api.onWindowResize(callback);
                }
            },
            removeEventListener: () => {},
            requestAnimationFrame: (callback) => {
                return api.requestAnimationFrame 
                    ? api.requestAnimationFrame(callback)
                    : requestAnimationFrame(callback);
            },
            cancelAnimationFrame: (id) => {
                return api.cancelAnimationFrame
                    ? api.cancelAnimationFrame(id)
                    : cancelAnimationFrame(id);
            }
        };
    }

    // 设置全局引用
    if (typeof window !== 'undefined') {
        window.devicePixelRatio = systemInfo.pixelRatio;
    }

    console.log('✅ Mini-game adapter initialized');
}

/**
 * 小游戏音频管理器
 */
export class MiniGameAudioManager {
    constructor() {
        this._api = getPlatformAPI();
        this._audioContext = null;
        this._currentTime = 0;
        this._startTime = 0;
        this._isPlaying = false;
        this._isPaused = false;
        this._onEndCallback = null;
    }

    /**
     * 加载并播放音频
     */
    async load(url) {
        if (!this._api) {
            console.warn('Not in mini-game environment');
            return false;
        }

        return new Promise((resolve, reject) => {
            this._audioContext = this._api.createInnerAudioContext();
            this._audioContext.src = url;
            
            this._audioContext.onCanplay(() => {
                console.log('🎵 Audio loaded:', url);
                resolve(true);
            });

            this._audioContext.onError((err) => {
                console.error('❌ Audio load error:', err);
                reject(err);
            });

            this._audioContext.onEnded(() => {
                this._isPlaying = false;
                if (this._onEndCallback) {
                    this._onEndCallback();
                }
            });

            this._audioContext.onTimeUpdate(() => {
                this._currentTime = this._audioContext.currentTime;
            });
        });
    }

    play() {
        if (!this._audioContext) return;
        
        this._audioContext.play();
        this._isPlaying = true;
        this._isPaused = false;
        this._startTime = Date.now() - (this._currentTime * 1000);
    }

    pause() {
        if (!this._audioContext) return;
        
        this._audioContext.pause();
        this._isPlaying = false;
        this._isPaused = true;
    }

    stop() {
        if (!this._audioContext) return;
        
        this._audioContext.stop();
        this._isPlaying = false;
        this._isPaused = false;
        this._currentTime = 0;
    }

    seek(time) {
        if (!this._audioContext) return;
        
        this._audioContext.seek(time);
        this._currentTime = time;
        this._startTime = Date.now() - (time * 1000);
    }

    getCurrentTime() {
        if (!this._audioContext) return 0;
        return this._audioContext.currentTime || 0;
    }

    getDuration() {
        if (!this._audioContext) return 0;
        return this._audioContext.duration || 0;
    }

    isPlaying() {
        return this._isPlaying;
    }

    setVolume(volume) {
        if (!this._audioContext) return;
        this._audioContext.volume = Math.max(0, Math.min(1, volume));
    }

    onEnd(callback) {
        this._onEndCallback = callback;
    }

    destroy() {
        if (this._audioContext) {
            this._audioContext.destroy();
            this._audioContext = null;
        }
    }
}

/**
 * 小游戏触摸输入管理器
 */
export class MiniGameInputManager {
    constructor() {
        this._api = getPlatformAPI();
        this._touches = [];
        this._touchStart = null;
        this._swipeThreshold = 50;
        this._callbacks = {
            tap: [],
            swipeLeft: [],
            swipeRight: [],
            swipeUp: [],
            swipeDown: []
        };

        if (this._api) {
            this._bindEvents();
        }
    }

    _bindEvents() {
        this._api.onTouchStart((res) => {
            this._touchStart = {
                x: res.touches[0].clientX,
                y: res.touches[0].clientY,
                time: Date.now()
            };
            this._touches = res.touches;
        });

        this._api.onTouchMove((res) => {
            this._touches = res.touches;
        });

        this._api.onTouchEnd((res) => {
            if (!this._touchStart) return;

            const touch = res.changedTouches[0];
            const deltaX = touch.clientX - this._touchStart.x;
            const deltaY = touch.clientY - this._touchStart.y;
            const deltaTime = Date.now() - this._touchStart.time;

            // 检测手势
            if (Math.abs(deltaX) > this._swipeThreshold || Math.abs(deltaY) > this._swipeThreshold) {
                // 滑动手势
                if (Math.abs(deltaX) > Math.abs(deltaY)) {
                    // 水平滑动
                    if (deltaX > 0) {
                        this._emit('swipeRight');
                    } else {
                        this._emit('swipeLeft');
                    }
                } else {
                    // 垂直滑动
                    if (deltaY > 0) {
                        this._emit('swipeDown'); // 小游戏坐标 Y 向下为正
                    } else {
                        this._emit('swipeUp');
                    }
                }
            } else if (deltaTime < 200) {
                // 点击
                this._emit('tap', { x: touch.clientX, y: touch.clientY });
            }

            this._touchStart = null;
        });
    }

    _emit(event, data) {
        const callbacks = this._callbacks[event];
        if (callbacks) {
            callbacks.forEach(cb => cb(data));
        }
    }

    on(event, callback) {
        if (this._callbacks[event]) {
            this._callbacks[event].push(callback);
        }
    }

    off(event, callback) {
        const callbacks = this._callbacks[event];
        if (callbacks) {
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        }
    }
}

/**
 * 震动反馈
 */
export function vibrate(type = 'short') {
    const api = getPlatformAPI();
    if (!api) return;

    if (type === 'short' || type === 'light') {
        api.vibrateShort({ type: 'light' });
    } else if (type === 'medium') {
        api.vibrateShort({ type: 'medium' });
    } else if (type === 'heavy' || type === 'long') {
        api.vibrateLong();
    }
}

/**
 * 分享功能
 */
export function share(title, imageUrl, query = '') {
    const api = getPlatformAPI();
    if (!api) return;

    api.shareAppMessage({
        title: title,
        imageUrl: imageUrl,
        query: query
    });
}

/**
 * 显示 Toast
 */
export function showToast(title, icon = 'none') {
    const api = getPlatformAPI();
    if (!api) return;

    api.showToast({
        title: title,
        icon: icon,
        duration: 2000
    });
}

/**
 * 获取系统信息
 */
export function getSystemInfo() {
    const api = getPlatformAPI();
    if (!api) return null;

    return api.getSystemInfoSync();
}

// 导出默认对象
export default {
    isWechatMiniGame,
    isDouyinMiniGame,
    isMiniGame,
    getPlatformAPI,
    initMiniGameAdapter,
    MiniGameAudioManager,
    MiniGameInputManager,
    vibrate,
    share,
    showToast,
    getSystemInfo
};

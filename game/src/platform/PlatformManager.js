/**
 * PlatformManager.js - 平台统一管理器
 * 自动检测平台并提供统一的 API 接口
 */

import { 
    isMiniGame, 
    isWechatMiniGame, 
    isDouyinMiniGame,
    initMiniGameAdapter,
    MiniGameAudioManager,
    MiniGameInputManager,
    vibrate as miniGameVibrate,
    share as miniGameShare,
    getSystemInfo as miniGameSystemInfo
} from './WechatAdapter.js';

// 平台类型枚举
export const PlatformType = {
    WEB: 'web',
    WECHAT_MINI_GAME: 'wechat',
    DOUYIN_MINI_GAME: 'douyin',
    ANDROID: 'android',
    IOS: 'ios'
};

/**
 * 平台管理器 - 单例
 */
class PlatformManagerClass {
    constructor() {
        this._platform = this._detectPlatform();
        this._audioManager = null;
        this._inputManager = null;
        this._initialized = false;
    }

    /**
     * 检测当前平台
     */
    _detectPlatform() {
        if (isWechatMiniGame) return PlatformType.WECHAT_MINI_GAME;
        if (isDouyinMiniGame) return PlatformType.DOUYIN_MINI_GAME;
        
        // 检测 Capacitor/Cordova (手机 APP)
        if (typeof window !== 'undefined') {
            if (window.Capacitor) {
                const platform = window.Capacitor.getPlatform();
                if (platform === 'android') return PlatformType.ANDROID;
                if (platform === 'ios') return PlatformType.IOS;
            }
            if (window.cordova) {
                if (/android/i.test(navigator.userAgent)) return PlatformType.ANDROID;
                if (/iphone|ipad|ipod/i.test(navigator.userAgent)) return PlatformType.IOS;
            }
        }

        return PlatformType.WEB;
    }

    /**
     * 初始化平台适配
     */
    init() {
        if (this._initialized) return;

        console.log('📱 Platform:', this._platform);

        if (isMiniGame) {
            // 小游戏环境初始化
            initMiniGameAdapter();
        }

        this._initialized = true;
    }

    /**
     * 获取当前平台
     */
    get platform() {
        return this._platform;
    }

    /**
     * 是否是小游戏平台
     */
    get isMiniGame() {
        return this._platform === PlatformType.WECHAT_MINI_GAME ||
               this._platform === PlatformType.DOUYIN_MINI_GAME;
    }

    /**
     * 是否是移动端
     */
    get isMobile() {
        return this._platform !== PlatformType.WEB ||
               (typeof window !== 'undefined' && 
                (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
                 'ontouchstart' in window ||
                 navigator.maxTouchPoints > 0));
    }

    /**
     * 是否是 Web 平台
     */
    get isWeb() {
        return this._platform === PlatformType.WEB;
    }

    /**
     * 获取屏幕尺寸
     */
    getScreenSize() {
        if (isMiniGame) {
            const info = miniGameSystemInfo();
            return {
                width: info.windowWidth,
                height: info.windowHeight,
                pixelRatio: info.pixelRatio
            };
        }

        return {
            width: window.innerWidth,
            height: window.innerHeight,
            pixelRatio: window.devicePixelRatio || 1
        };
    }

    /**
     * 震动反馈
     */
    vibrate(type = 'light') {
        if (isMiniGame) {
            miniGameVibrate(type);
        } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
            // Web Vibration API
            const duration = type === 'long' || type === 'heavy' ? 100 : 
                            type === 'medium' ? 50 : 15;
            navigator.vibrate(duration);
        }
    }

    /**
     * 分享
     */
    share(title, imageUrl, query = '') {
        if (isMiniGame) {
            miniGameShare(title, imageUrl, query);
        } else if (typeof navigator !== 'undefined' && navigator.share) {
            // Web Share API
            navigator.share({
                title: title,
                text: title,
                url: window.location.href
            }).catch(() => {});
        }
    }

    /**
     * 获取存储
     */
    getStorage(key) {
        if (isMiniGame) {
            try {
                return wx.getStorageSync(key);
            } catch (e) {
                return null;
            }
        }
        try {
            const value = localStorage.getItem(key);
            return value ? JSON.parse(value) : null;
        } catch (e) {
            return null;
        }
    }

    /**
     * 设置存储
     */
    setStorage(key, value) {
        if (isMiniGame) {
            try {
                wx.setStorageSync(key, value);
                return true;
            } catch (e) {
                return false;
            }
        }
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (e) {
            return false;
        }
    }

    /**
     * 获取性能等级 (用于自适应画质)
     */
    getPerformanceLevel() {
        if (isMiniGame) {
            const info = miniGameSystemInfo();
            const benchmarkLevel = info.benchmarkLevel || 0;
            
            if (benchmarkLevel >= 30) return 'high';
            if (benchmarkLevel >= 20) return 'medium';
            return 'low';
        }

        // Web 端根据设备像素比和屏幕大小估计
        const pixelRatio = window.devicePixelRatio || 1;
        const screenWidth = window.screen.width;
        
        if (pixelRatio >= 2 && screenWidth >= 1920) return 'high';
        if (pixelRatio >= 1.5 && screenWidth >= 1280) return 'medium';
        return 'low';
    }
}

// 单例导出
export const PlatformManager = new PlatformManagerClass();
export default PlatformManager;

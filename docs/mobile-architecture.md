# 📱 Music2Animation - 移动端架构设计

## 技术选型建议

### 为什么选择 Cocos Creator 3.x？

| 对比项 | Cocos Creator 3.x | Three.js + 适配层 | Unity 小游戏 |
|--------|------------------|-------------------|-------------|
| **小游戏原生支持** | ✅ 一键导出 | ❌ 需要 three-platformize 适配 | ⚠️ 需要 Instant Game 插件 |
| **3D 渲染能力** | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ |
| **首包大小** | ~1MB | ~2MB | >4MB |
| **iOS/Android 导出** | ✅ 原生支持 | ❌ 需要 Cordova/Capacitor | ✅ 原生支持 |
| **开发语言** | TypeScript | JavaScript/TypeScript | C# |
| **学习成本** | 中 | 低 (Web 开发者) | 低 (有 Unity 经验) |
| **中文文档** | ⭐⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐⭐⭐ |
| **社区支持** | 国内活跃 | 国外为主 | 全球活跃 |

**结论**: 对于以 **微信/抖音小游戏 + 手游** 为目标平台的项目，**Cocos Creator 3.x** 是最优选择。

---

## 核心架构设计

### 系统架构图

```
┌─────────────────────────────────────────────────────────────────┐
│                        Game Application                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │
│  │ GameManager  │  │ AudioManager │  │ InputManager │           │
│  │   (单例)     │  │   (平台适配)  │  │   (触控)     │           │
│  └──────────────┘  └──────────────┘  └──────────────┘           │
│          │                │                 │                    │
│          ▼                ▼                 ▼                    │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                    Event System                          │    │
│  │    (音频事件、输入事件、游戏状态事件)                      │    │
│  └─────────────────────────────────────────────────────────┘    │
│                              │                                   │
│          ┌───────────────────┼───────────────────┐              │
│          ▼                   ▼                   ▼              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │ LevelSystem  │  │ GameplayCore │  │ EffectSystem │          │
│  │  关卡加载     │  │  玩法逻辑     │  │  视觉特效    │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
│                                                                  │
├─────────────────────────────────────────────────────────────────┤
│                      Platform Adapter Layer                      │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐        │
│  │  微信SDK  │  │  抖音SDK  │  │ Android  │  │   iOS    │        │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘        │
└─────────────────────────────────────────────────────────────────┘
```

### 核心管理器设计

#### 1. GameManager (游戏管理器)

```typescript
// assets/scripts/core/GameManager.ts
import { _decorator, Component, director } from 'cc';
const { ccclass, property } = _decorator;

export enum GameState {
    LOADING,
    MENU,
    PLAYING,
    PAUSED,
    RESULT
}

@ccclass('GameManager')
export class GameManager extends Component {
    private static _instance: GameManager = null;
    
    public static get instance(): GameManager {
        return this._instance;
    }
    
    private _state: GameState = GameState.LOADING;
    private _score: number = 0;
    private _combo: number = 0;
    
    onLoad() {
        if (GameManager._instance) {
            this.destroy();
            return;
        }
        GameManager._instance = this;
        director.addPersistRootNode(this.node);
    }
    
    public startGame(levelId: string): void {
        this._state = GameState.PLAYING;
        this._score = 0;
        this._combo = 0;
        // 加载关卡...
    }
    
    public pauseGame(): void {
        this._state = GameState.PAUSED;
        director.pause();
    }
    
    public resumeGame(): void {
        this._state = GameState.PLAYING;
        director.resume();
    }
}
```

#### 2. AudioManager (音频管理器 - 平台适配)

```typescript
// assets/scripts/core/AudioManager.ts
import { _decorator, Component, AudioSource, sys } from 'cc';
import { PlatformAdapter } from '../platform/PlatformAdapter';
const { ccclass, property } = _decorator;

@ccclass('AudioManager')
export class AudioManager extends Component {
    private static _instance: AudioManager = null;
    
    @property(AudioSource)
    private bgmSource: AudioSource = null;
    
    private _startTime: number = 0;
    private _pauseTime: number = 0;
    
    public static get instance(): AudioManager {
        return this._instance;
    }
    
    onLoad() {
        AudioManager._instance = this;
    }
    
    public async playMusic(url: string): Promise<void> {
        // 平台适配：微信/抖音使用原生音频 API
        if (PlatformAdapter.isMiniGame) {
            await PlatformAdapter.playAudio(url);
        } else {
            // 原生平台使用 Cocos AudioSource
            this.bgmSource.play();
        }
        this._startTime = Date.now();
    }
    
    public getCurrentTime(): number {
        if (PlatformAdapter.isMiniGame) {
            return PlatformAdapter.getAudioCurrentTime();
        }
        return this.bgmSource.currentTime;
    }
    
    public pause(): void {
        this._pauseTime = this.getCurrentTime();
        if (PlatformAdapter.isMiniGame) {
            PlatformAdapter.pauseAudio();
        } else {
            this.bgmSource.pause();
        }
    }
}
```

#### 3. InputManager (触控输入管理器)

```typescript
// assets/scripts/core/InputManager.ts
import { _decorator, Component, EventTouch, Node, Vec2, input, Input } from 'cc';
const { ccclass, property } = _decorator;

export enum GestureType {
    TAP,
    SWIPE_LEFT,
    SWIPE_RIGHT,
    SWIPE_UP,
    SWIPE_DOWN,
    LONG_PRESS
}

export interface GestureEvent {
    type: GestureType;
    position: Vec2;
    velocity?: Vec2;
}

@ccclass('InputManager')
export class InputManager extends Component {
    private static _instance: InputManager = null;
    
    private _touchStartPos: Vec2 = new Vec2();
    private _touchStartTime: number = 0;
    private _callbacks: ((event: GestureEvent) => void)[] = [];
    
    private readonly SWIPE_THRESHOLD = 50;  // 滑动阈值 (像素)
    private readonly TAP_TIME_LIMIT = 150;  // 点击时间上限 (毫秒)
    private readonly LONG_PRESS_TIME = 500; // 长按时间 (毫秒)
    
    public static get instance(): InputManager {
        return this._instance;
    }
    
    onLoad() {
        InputManager._instance = this;
        this._registerEvents();
    }
    
    private _registerEvents(): void {
        input.on(Input.EventType.TOUCH_START, this._onTouchStart, this);
        input.on(Input.EventType.TOUCH_END, this._onTouchEnd, this);
        input.on(Input.EventType.TOUCH_CANCEL, this._onTouchEnd, this);
    }
    
    private _onTouchStart(event: EventTouch): void {
        this._touchStartPos = event.getLocation();
        this._touchStartTime = Date.now();
    }
    
    private _onTouchEnd(event: EventTouch): void {
        const endPos = event.getLocation();
        const deltaTime = Date.now() - this._touchStartTime;
        const deltaX = endPos.x - this._touchStartPos.x;
        const deltaY = endPos.y - this._touchStartPos.y;
        
        let gestureType: GestureType;
        
        if (Math.abs(deltaX) > this.SWIPE_THRESHOLD || 
            Math.abs(deltaY) > this.SWIPE_THRESHOLD) {
            // 滑动手势
            if (Math.abs(deltaX) > Math.abs(deltaY)) {
                gestureType = deltaX > 0 ? GestureType.SWIPE_RIGHT : GestureType.SWIPE_LEFT;
            } else {
                gestureType = deltaY > 0 ? GestureType.SWIPE_UP : GestureType.SWIPE_DOWN;
            }
        } else if (deltaTime < this.TAP_TIME_LIMIT) {
            gestureType = GestureType.TAP;
        } else if (deltaTime >= this.LONG_PRESS_TIME) {
            gestureType = GestureType.LONG_PRESS;
        } else {
            return; // 无效手势
        }
        
        this._emitGesture({
            type: gestureType,
            position: endPos
        });
    }
    
    private _emitGesture(event: GestureEvent): void {
        this._callbacks.forEach(cb => cb(event));
    }
    
    public onGesture(callback: (event: GestureEvent) => void): void {
        this._callbacks.push(callback);
    }
    
    public offGesture(callback: (event: GestureEvent) => void): void {
        const index = this._callbacks.indexOf(callback);
        if (index >= 0) {
            this._callbacks.splice(index, 1);
        }
    }
}
```

---

## 平台适配层设计

### 平台适配接口

```typescript
// assets/scripts/platform/PlatformAdapter.ts
import { sys } from 'cc';

export class PlatformAdapter {
    private static _platform: IPlatform = null;
    
    public static init(): void {
        if (sys.platform === sys.Platform.WECHAT_GAME) {
            this._platform = new WechatPlatform();
        } else if (sys.platform === sys.Platform.BYTEDANCE_MINI_GAME) {
            this._platform = new DouyinPlatform();
        } else {
            this._platform = new NativePlatform();
        }
    }
    
    public static get isMiniGame(): boolean {
        return sys.platform === sys.Platform.WECHAT_GAME ||
               sys.platform === sys.Platform.BYTEDANCE_MINI_GAME;
    }
    
    public static playAudio(url: string): Promise<void> {
        return this._platform.playAudio(url);
    }
    
    public static getAudioCurrentTime(): number {
        return this._platform.getAudioCurrentTime();
    }
    
    public static pauseAudio(): void {
        this._platform.pauseAudio();
    }
    
    public static vibrate(type: 'light' | 'medium' | 'heavy'): void {
        this._platform.vibrate(type);
    }
    
    public static share(title: string, imageUrl: string): void {
        this._platform.share(title, imageUrl);
    }
}

interface IPlatform {
    playAudio(url: string): Promise<void>;
    getAudioCurrentTime(): number;
    pauseAudio(): void;
    vibrate(type: 'light' | 'medium' | 'heavy'): void;
    share(title: string, imageUrl: string): void;
}
```

### 微信小游戏适配

```typescript
// assets/scripts/platform/WechatPlatform.ts
declare const wx: any;

export class WechatPlatform implements IPlatform {
    private _audioContext: any = null;
    
    async playAudio(url: string): Promise<void> {
        this._audioContext = wx.createInnerAudioContext();
        this._audioContext.src = url;
        
        return new Promise((resolve, reject) => {
            this._audioContext.onCanplay(() => {
                this._audioContext.play();
                resolve();
            });
            this._audioContext.onError((err: any) => {
                reject(err);
            });
        });
    }
    
    getAudioCurrentTime(): number {
        return this._audioContext?.currentTime || 0;
    }
    
    pauseAudio(): void {
        this._audioContext?.pause();
    }
    
    vibrate(type: 'light' | 'medium' | 'heavy'): void {
        if (type === 'heavy') {
            wx.vibrateLong();
        } else {
            wx.vibrateShort({ type });
        }
    }
    
    share(title: string, imageUrl: string): void {
        wx.shareAppMessage({
            title,
            imageUrl
        });
    }
}
```

### 抖音小游戏适配

```typescript
// assets/scripts/platform/DouyinPlatform.ts
declare const tt: any;

export class DouyinPlatform implements IPlatform {
    private _audioContext: any = null;
    
    async playAudio(url: string): Promise<void> {
        this._audioContext = tt.createInnerAudioContext();
        this._audioContext.src = url;
        
        return new Promise((resolve, reject) => {
            this._audioContext.onCanplay(() => {
                this._audioContext.play();
                resolve();
            });
            this._audioContext.onError((err: any) => {
                reject(err);
            });
        });
    }
    
    getAudioCurrentTime(): number {
        return this._audioContext?.currentTime || 0;
    }
    
    pauseAudio(): void {
        this._audioContext?.pause();
    }
    
    vibrate(type: 'light' | 'medium' | 'heavy'): void {
        if (type === 'heavy') {
            tt.vibrateLong();
        } else {
            tt.vibrateShort();
        }
    }
    
    share(title: string, imageUrl: string): void {
        tt.shareAppMessage({
            title,
            imageUrl,
            channel: 'video' // 抖音特有：分享到视频
        });
    }
}
```

---

## 性能优化策略

### 1. 渲染优化

```typescript
// 动态 LOD 系统
@ccclass('DynamicLOD')
export class DynamicLOD extends Component {
    @property
    private lowPolyThreshold: number = 50; // 距离阈值
    
    @property(Node)
    private highPolyModel: Node = null;
    
    @property(Node)
    private lowPolyModel: Node = null;
    
    update(dt: number) {
        const distance = this._getDistanceToCamera();
        const useLowPoly = distance > this.lowPolyThreshold;
        
        this.highPolyModel.active = !useLowPoly;
        this.lowPolyModel.active = useLowPoly;
    }
}
```

### 2. 对象池

```typescript
// assets/scripts/utils/ObjectPool.ts
import { _decorator, Node, Prefab, instantiate } from 'cc';

export class ObjectPool<T extends Node> {
    private _pool: T[] = [];
    private _prefab: Prefab;
    
    constructor(prefab: Prefab, initialSize: number = 10) {
        this._prefab = prefab;
        this._warmUp(initialSize);
    }
    
    private _warmUp(count: number): void {
        for (let i = 0; i < count; i++) {
            const obj = instantiate(this._prefab) as T;
            obj.active = false;
            this._pool.push(obj);
        }
    }
    
    public get(): T {
        let obj = this._pool.find(o => !o.active);
        if (!obj) {
            obj = instantiate(this._prefab) as T;
            this._pool.push(obj);
        }
        obj.active = true;
        return obj;
    }
    
    public release(obj: T): void {
        obj.active = false;
    }
    
    public releaseAll(): void {
        this._pool.forEach(obj => obj.active = false);
    }
}
```

### 3. 帧率自适应

```typescript
// assets/scripts/core/PerformanceManager.ts
import { _decorator, Component, game, sys } from 'cc';
const { ccclass } = _decorator;

@ccclass('PerformanceManager')
export class PerformanceManager extends Component {
    private _frameCount: number = 0;
    private _lastTime: number = 0;
    private _fps: number = 60;
    
    private readonly LOW_FPS_THRESHOLD = 25;
    private readonly SAMPLE_INTERVAL = 1000; // 1秒采样
    
    update(dt: number) {
        this._frameCount++;
        const now = Date.now();
        
        if (now - this._lastTime >= this.SAMPLE_INTERVAL) {
            this._fps = this._frameCount;
            this._frameCount = 0;
            this._lastTime = now;
            
            this._adjustQuality();
        }
    }
    
    private _adjustQuality(): void {
        if (this._fps < this.LOW_FPS_THRESHOLD) {
            // 降低画质
            this._reduceParticles();
            this._disablePostProcessing();
        }
    }
    
    private _reduceParticles(): void {
        // 减少粒子数量
    }
    
    private _disablePostProcessing(): void {
        // 关闭后处理效果
    }
}
```

---

## 分包加载策略

### Asset Bundle 配置

```
assets/
├── resources/          # 主包 (< 4MB)
│   ├── ui/            # 基础 UI
│   └── common/        # 通用资源
│
├── bundles/
│   ├── gameplay/      # 游戏核心 (按需加载)
│   │   ├── player/
│   │   ├── obstacles/
│   │   └── effects/
│   │
│   ├── level-1/       # 关卡包 1
│   │   ├── level.json
│   │   ├── music.mp3
│   │   └── theme/
│   │
│   └── level-2/       # 关卡包 2
│       └── ...
```

### 加载代码

```typescript
// assets/scripts/core/BundleLoader.ts
import { assetManager, AssetManager } from 'cc';

export class BundleLoader {
    private static _loadedBundles: Map<string, AssetManager.Bundle> = new Map();
    
    public static async loadBundle(bundleName: string): Promise<AssetManager.Bundle> {
        if (this._loadedBundles.has(bundleName)) {
            return this._loadedBundles.get(bundleName);
        }
        
        return new Promise((resolve, reject) => {
            assetManager.loadBundle(bundleName, (err, bundle) => {
                if (err) {
                    reject(err);
                    return;
                }
                this._loadedBundles.set(bundleName, bundle);
                resolve(bundle);
            });
        });
    }
    
    public static async loadLevel(levelId: string): Promise<any> {
        const bundleName = `level-${levelId}`;
        const bundle = await this.loadBundle(bundleName);
        
        return new Promise((resolve, reject) => {
            bundle.load('level', (err, asset) => {
                if (err) reject(err);
                else resolve(asset);
            });
        });
    }
}
```

---

## 迁移计划

### 从 Three.js 迁移到 Cocos Creator

| 现有模块 | 迁移方案 | 工作量 |
|---------|---------|--------|
| **Game.js** | → GameManager.ts 组件 | 2天 |
| **AudioManager.js** | → AudioManager.ts + 平台适配 | 2天 |
| **InputManager.js** | → InputManager.ts (手势检测) | 1天 |
| **Player.js** | → PlayerController.ts 组件 | 1天 |
| **Track.js** | → TrackSegment.ts 预制体 | 2天 |
| **Obstacle.js** | → Obstacle.ts 组件 | 1天 |
| **Collectible.js** | → Collectible.ts 组件 | 1天 |
| **SceneManager.js** | → Cocos 场景 + 预制体 | 3天 |
| **ParticleSystem.js** | → Cocos Particle 组件 | 2天 |
| **PostProcessing.js** | → Cocos 后处理管线 | 2天 |
| **CollisionSystem.js** | → Cocos 碰撞组件 | 1天 |
| **ScoreSystem.js** | → ScoreManager.ts | 1天 |

**总计**: 约 **2-3 周**

### 可复用资产

1. ✅ **场景数据 JSON 格式** - 完全复用
2. ✅ **Python 音频分析工具** - 完全复用
3. ✅ **游戏设计文档** - 完全复用
4. ⚠️ **着色器代码** - 需要转换为 Cocos Effect
5. ❌ **Three.js 特定代码** - 需要重写

---

## 总结

### 推荐技术栈

```
┌─────────────────────────────────────────────────────────────┐
│                    最终技术选型                              │
├─────────────────────────────────────────────────────────────┤
│  游戏引擎: Cocos Creator 3.8+                               │
│  开发语言: TypeScript                                       │
│  音频分析: Python + librosa (离线预处理)                     │
│  构建目标:                                                  │
│    - 微信小游戏                                             │
│    - 抖音小游戏                                             │
│    - Android APK                                            │
│    - iOS IPA                                                │
└─────────────────────────────────────────────────────────────┘
```

### 优势总结

1. **跨平台统一**: 一套代码，多平台发布
2. **小游戏友好**: 原生支持，无需适配层
3. **性能优秀**: 针对移动端优化的渲染管线
4. **生态成熟**: 丰富的插件和社区资源
5. **中文支持**: 完善的中文文档和社区

---

*文档版本: 1.0*  
*创建日期: 2025-01-23*

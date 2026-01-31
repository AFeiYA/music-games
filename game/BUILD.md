# Music2Animation 构建指南

## 🌐 Web 版本 (开发调试)

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 构建生产版本
npm run build
```

## 📱 微信小游戏

### 前置要求
1. 安装 [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
2. 注册小游戏 AppID (或使用测试号)

### 构建步骤

```bash
# 1. 构建小游戏版本
npm run build:minigame

# 2. 用微信开发者工具打开 minigame 目录
# 文件 -> 打开项目 -> 选择 game/minigame 目录

# 3. 在开发者工具中预览/上传
```

### 目录结构
```
minigame/
├── game.js           # 入口文件
├── game.json         # 小游戏配置
├── project.config.json # 项目配置
└── dist/             # 构建输出
    ├── game.js       # 打包后的游戏代码
    └── assets/       # 资源文件
```

## 🤖 Android APK

### 前置要求
1. 安装 [Android Studio](https://developer.android.com/studio)
2. 配置 Android SDK
3. 安装 JDK 17+

### 构建步骤

```bash
# 1. 首次设置 (只需执行一次)
npm install
npx cap add android

# 2. 构建并同步
npm run build:android

# 3. 打开 Android Studio
npm run cap:open:android

# 4. 在 Android Studio 中:
#    - Build -> Build Bundle(s) / APK(s) -> Build APK(s)
#    - 或 Build -> Generate Signed Bundle / APK
```

### APK 位置
`android/app/build/outputs/apk/debug/app-debug.apk`

## 🍎 iOS IPA

### 前置要求
1. macOS 系统
2. 安装 [Xcode](https://apps.apple.com/app/xcode/id497799835)
3. Apple 开发者账号

### 构建步骤

```bash
# 1. 首次设置 (只需执行一次)
npm install
npx cap add ios

# 2. 构建并同步
npm run build:ios

# 3. 打开 Xcode
npm run cap:open:ios

# 4. 在 Xcode 中:
#    - 选择目标设备
#    - Product -> Archive -> Distribute App
```

## 🎵 抖音小游戏

### 前置要求
1. 安装 [抖音开发者工具](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/developer-instrument/developer-instrument-update-and-download)
2. 注册小游戏 AppID

### 构建步骤
```bash
# 1. 构建 (使用相同的小游戏构建)
npm run build:minigame

# 2. 用抖音开发者工具打开 minigame 目录
# 3. 修改 project.config.json 中的 appid 为抖音 AppID
```

---

## 📦 包体优化

### 小游戏包体限制
- 微信: 首包 4MB, 总包 20MB
- 抖音: 首包 4MB, 总包 30MB

### 优化建议
1. **压缩音频**: 使用 MP3 格式，128kbps
2. **压缩纹理**: 使用 WebP 或 ASTC 格式
3. **代码分包**: 将关卡数据放入子包
4. **CDN 托管**: 音乐文件放 CDN，运行时下载

---

## 🔧 常见问题

### Q: 小游戏白屏
A: 检查控制台错误，可能是:
- Three.js 没有正确适配
- Canvas 获取失败
- 资源路径错误

### Q: Android 构建失败
A: 检查:
- JDK 版本 (需要 17+)
- Gradle 版本
- Android SDK 版本

### Q: iOS 模拟器运行正常但真机失败
A: 可能是:
- 证书问题
- 权限配置
- WebGL 兼容性

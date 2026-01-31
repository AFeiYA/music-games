# 云端音频分析服务

## 架构概述

```
小程序 → 云函数(API) → 云托管(Python Worker) → 云存储(音频+关卡)
              ↓
         云数据库(任务状态)
```

## 目录结构

```
cloud-service/
├── cloudfunctions/          # 微信云函数
│   ├── uploadAudio/         # 上传音频并创建任务
│   ├── getTaskStatus/       # 查询任务状态
│   └── getLevel/            # 获取关卡数据
├── container/               # 云托管容器 (Python)
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── app.py              # Flask API
│   ├── analyzer.py         # 音频分析 (复用)
│   └── scene_generator.py  # 关卡生成 (复用)
└── miniprogram/            # 小程序端代码
    └── utils/
        └── audioService.js # 音频服务封装
```

## 工作流程

1. **用户上传音频** → 小程序调用 `uploadAudio` 云函数
2. **创建分析任务** → 云函数将音频存入云存储，在数据库创建任务记录
3. **触发分析** → 云函数调用云托管容器的 API
4. **异步分析** → Python Worker 下载音频、分析、生成关卡、上传结果
5. **更新状态** → Worker 更新数据库任务状态为"完成"
6. **获取结果** → 小程序轮询状态，完成后下载关卡数据

## 部署步骤

### 1. 云托管容器部署
```bash
cd container
# 在微信云托管控制台创建服务，上传代码
```

### 2. 云函数部署
```bash
# 使用微信开发者工具上传 cloudfunctions 目录
```

### 3. 数据库集合
创建集合 `audio_tasks`，索引：`taskId`, `userId`, `status`

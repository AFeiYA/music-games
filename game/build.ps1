# Music2Animation 构建脚本 (PowerShell)
# 用法: .\build.ps1 [target]
# 可选 target: web, minigame, android, ios, all

param(
    [string]$Target = "web"
)

$ErrorActionPreference = "Stop"

function Write-Header {
    param([string]$Message)
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host " $Message" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host ""
}

function Build-Web {
    Write-Header "Building Web Version"
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "Web build failed" }
    Write-Host "✅ Web build complete: dist/" -ForegroundColor Green
}

function Build-MiniGame {
    Write-Header "Building Mini-Game Version"
    npm run build:minigame
    if ($LASTEXITCODE -ne 0) { throw "Mini-game build failed" }
    
    # 复制必要文件到 minigame 目录
    Copy-Item "minigame\game.json" "minigame\dist\" -Force -ErrorAction SilentlyContinue
    Copy-Item "minigame\project.config.json" "minigame\dist\" -Force -ErrorAction SilentlyContinue
    
    Write-Host "✅ Mini-game build complete: minigame/dist/" -ForegroundColor Green
    Write-Host "📌 Open minigame/dist in WeChat DevTools" -ForegroundColor Yellow
}

function Build-Android {
    Write-Header "Building Android APK"
    
    # 检查是否已添加 Android 平台
    if (-not (Test-Path "android")) {
        Write-Host "Adding Android platform..." -ForegroundColor Yellow
        npx cap add android
    }
    
    npm run build:android
    if ($LASTEXITCODE -ne 0) { throw "Android build failed" }
    
    Write-Host "✅ Android sync complete" -ForegroundColor Green
    Write-Host "📌 Run 'npm run cap:open:android' to open in Android Studio" -ForegroundColor Yellow
}

function Build-iOS {
    Write-Header "Building iOS"
    
    if ($env:OS -match "Windows") {
        Write-Host "⚠️ iOS build requires macOS" -ForegroundColor Yellow
        return
    }
    
    # 检查是否已添加 iOS 平台
    if (-not (Test-Path "ios")) {
        Write-Host "Adding iOS platform..." -ForegroundColor Yellow
        npx cap add ios
    }
    
    npm run build:ios
    if ($LASTEXITCODE -ne 0) { throw "iOS build failed" }
    
    Write-Host "✅ iOS sync complete" -ForegroundColor Green
    Write-Host "📌 Run 'npm run cap:open:ios' to open in Xcode" -ForegroundColor Yellow
}

# 确保在 game 目录
$scriptPath = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $scriptPath

Write-Host "🎮 Music2Animation Build Script" -ForegroundColor Magenta
Write-Host "Target: $Target" -ForegroundColor Gray

# 检查 node_modules
if (-not (Test-Path "node_modules")) {
    Write-Host "Installing dependencies..." -ForegroundColor Yellow
    npm install
}

switch ($Target.ToLower()) {
    "web" { Build-Web }
    "minigame" { Build-MiniGame }
    "android" { Build-Android }
    "ios" { Build-iOS }
    "all" {
        Build-Web
        Build-MiniGame
        Build-Android
        Build-iOS
    }
    default {
        Write-Host "Unknown target: $Target" -ForegroundColor Red
        Write-Host "Available targets: web, minigame, android, ios, all" -ForegroundColor Yellow
    }
}

Write-Host ""
Write-Host "🎉 Build process completed!" -ForegroundColor Green

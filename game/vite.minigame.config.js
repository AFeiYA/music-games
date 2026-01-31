/**
 * vite.minigame.config.js - 微信小游戏构建配置
 */
import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
    build: {
        outDir: 'minigame/dist',
        assetsDir: 'assets',
        rollupOptions: {
            input: {
                main: path.resolve(__dirname, 'src/main.js')
            },
            output: {
                format: 'es',
                entryFileNames: 'game.js',
                chunkFileNames: 'chunks/[name]-[hash].js',
                assetFileNames: 'assets/[name]-[hash][extname]'
            },
            external: [
                // 小游戏环境中这些是全局变量
            ]
        },
        target: 'es2020',
        minify: 'terser',
        terserOptions: {
            compress: {
                drop_console: false, // 保留 console 用于调试
                drop_debugger: true
            }
        },
        // 减小包体
        chunkSizeWarningLimit: 1000,
        sourcemap: false
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, 'src')
        }
    },
    define: {
        // 编译时常量
        '__MINI_GAME__': JSON.stringify(true),
        '__PLATFORM__': JSON.stringify('minigame')
    }
});

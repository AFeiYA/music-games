/**
 * InputManager.js - 输入管理器
 * 处理键盘、鼠标和触摸输入
 */

export class InputManager {
    constructor() {
        // 按键状态
        this.keys = {};
        this.keysPressed = {}; // 本帧刚按下
        this.keysReleased = {}; // 本帧刚释放

        // 触控状态
        this.touches = {
            left: false,
            right: false,
            jump: false,
            slide: false
        };
        this.touchesPressed = {};
        this.touchesReleased = {};

        // 滑动检测
        this.touchStartX = 0;
        this.touchStartY = 0;
        this.swipeThreshold = 50;

        // 绑定事件
        this.bindEvents();
        this.bindTouchEvents();

        // 按键映射
        this.keyBindings = {
            moveLeft: ['KeyA', 'ArrowLeft'],
            moveRight: ['KeyD', 'ArrowRight'],
            jump: ['Space', 'KeyW', 'ArrowUp'],
            slide: ['KeyS', 'ArrowDown'],
            dash: ['ShiftLeft', 'ShiftRight'],
            pause: ['Escape', 'KeyP']
        };

        // 检测是否为移动设备
        this.isMobile = this.detectMobile();
        if (this.isMobile) {
            this.showTouchControls();
        }
    }

    detectMobile() {
        return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) 
            || ('ontouchstart' in window)
            || (navigator.maxTouchPoints > 0);
    }

    showTouchControls() {
        const touchControls = document.getElementById('touch-controls');
        if (touchControls) {
            touchControls.classList.remove('hidden');
        }
    }

    bindEvents() {
        window.addEventListener('keydown', (e) => this.onKeyDown(e));
        window.addEventListener('keyup', (e) => this.onKeyUp(e));
        window.addEventListener('blur', () => this.onBlur());
    }

    bindTouchEvents() {
        // 屏幕触控事件
        window.addEventListener('touchstart', (e) => this.onTouchStart(e), { passive: false });
        window.addEventListener('touchmove', (e) => this.onTouchMove(e), { passive: false });
        window.addEventListener('touchend', (e) => this.onTouchEnd(e), { passive: false });

        // 虚拟按钮事件绑定（在DOM加载后）
        document.addEventListener('DOMContentLoaded', () => {
            this.bindVirtualButtons();
        });

        // 如果DOM已加载，直接绑定
        if (document.readyState !== 'loading') {
            this.bindVirtualButtons();
        }
    }

    bindVirtualButtons() {
        // 左移按钮
        const btnLeft = document.getElementById('btn-left');
        if (btnLeft) {
            btnLeft.addEventListener('touchstart', (e) => {
                e.preventDefault();
                this.touches.left = true;
                this.touchesPressed.left = true;
            });
            btnLeft.addEventListener('touchend', (e) => {
                e.preventDefault();
                this.touches.left = false;
                this.touchesReleased.left = true;
            });
        }

        // 右移按钮
        const btnRight = document.getElementById('btn-right');
        if (btnRight) {
            btnRight.addEventListener('touchstart', (e) => {
                e.preventDefault();
                this.touches.right = true;
                this.touchesPressed.right = true;
            });
            btnRight.addEventListener('touchend', (e) => {
                e.preventDefault();
                this.touches.right = false;
                this.touchesReleased.right = true;
            });
        }

        // 跳跃按钮
        const btnJump = document.getElementById('btn-jump');
        if (btnJump) {
            btnJump.addEventListener('touchstart', (e) => {
                e.preventDefault();
                this.touches.jump = true;
                this.touchesPressed.jump = true;
            });
            btnJump.addEventListener('touchend', (e) => {
                e.preventDefault();
                this.touches.jump = false;
                this.touchesReleased.jump = true;
            });
        }

        // 滑行按钮
        const btnSlide = document.getElementById('btn-slide');
        if (btnSlide) {
            btnSlide.addEventListener('touchstart', (e) => {
                e.preventDefault();
                this.touches.slide = true;
                this.touchesPressed.slide = true;
            });
            btnSlide.addEventListener('touchend', (e) => {
                e.preventDefault();
                this.touches.slide = false;
                this.touchesReleased.slide = true;
            });
        }
    }

    onTouchStart(event) {
        if (event.touches.length > 0) {
            const touch = event.touches[0];
            this.touchStartX = touch.clientX;
            this.touchStartY = touch.clientY;
        }
    }

    onTouchMove(event) {
        // 可以用于实时滑动检测
    }

    onTouchEnd(event) {
        if (event.changedTouches.length > 0) {
            const touch = event.changedTouches[0];
            const deltaX = touch.clientX - this.touchStartX;
            const deltaY = touch.clientY - this.touchStartY;

            // 滑动检测（备用手势控制）
            if (Math.abs(deltaX) > this.swipeThreshold && Math.abs(deltaX) > Math.abs(deltaY)) {
                if (deltaX > 0) {
                    // 右滑
                    this.touchesPressed.right = true;
                    setTimeout(() => { this.touchesReleased.right = true; }, 100);
                } else {
                    // 左滑
                    this.touchesPressed.left = true;
                    setTimeout(() => { this.touchesReleased.left = true; }, 100);
                }
            } else if (Math.abs(deltaY) > this.swipeThreshold && Math.abs(deltaY) > Math.abs(deltaX)) {
                if (deltaY < 0) {
                    // 上滑 = 跳跃
                    this.touchesPressed.jump = true;
                    setTimeout(() => { this.touchesReleased.jump = true; }, 100);
                } else {
                    // 下滑 = 滑行
                    this.touchesPressed.slide = true;
                    setTimeout(() => { this.touchesReleased.slide = true; }, 100);
                }
            }
        }
    }

    onKeyDown(event) {
        const code = event.code;

        // 防止按住连续触发
        if (!this.keys[code]) {
            this.keysPressed[code] = true;
        }

        this.keys[code] = true;

        // 阻止默认行为（空格滚动页面等）
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
            event.preventDefault();
        }
    }

    onKeyUp(event) {
        const code = event.code;
        this.keys[code] = false;
        this.keysReleased[code] = true;
    }

    onBlur() {
        // 窗口失去焦点时清空所有按键状态
        this.keys = {};
        this.keysPressed = {};
        this.keysReleased = {};
        this.touches = { left: false, right: false, jump: false, slide: false };
        this.touchesPressed = {};
        this.touchesReleased = {};
    }

    /**
     * 每帧结束时调用，清理 pressed/released 状态
     */
    update() {
        this.keysPressed = {};
        this.keysReleased = {};
        this.touchesPressed = {};
        this.touchesReleased = {};
    }

    /**
     * 检查某个按键是否被按住
     */
    isKeyHeld(keyCode) {
        return !!this.keys[keyCode];
    }

    /**
     * 检查某个按键是否在本帧刚被按下
     */
    isKeyJustPressed(keyCode) {
        return !!this.keysPressed[keyCode];
    }

    /**
     * 检查某个按键是否在本帧刚被释放
     */
    isKeyJustReleased(keyCode) {
        return !!this.keysReleased[keyCode];
    }

    /**
     * 检查动作是否被执行（支持多键位 + 触控）
     */
    isActionHeld(actionName) {
        // 键盘检测
        const bindings = this.keyBindings[actionName];
        if (bindings && bindings.some(key => this.isKeyHeld(key))) {
            return true;
        }

        // 触控检测
        switch (actionName) {
            case 'moveLeft': return this.touches.left;
            case 'moveRight': return this.touches.right;
            case 'jump': return this.touches.jump;
            case 'slide': return this.touches.slide;
        }

        return false;
    }

    /**
     * 检查动作是否在本帧刚触发
     */
    isActionJustPressed(actionName) {
        // 键盘检测
        const bindings = this.keyBindings[actionName];
        if (bindings && bindings.some(key => this.isKeyJustPressed(key))) {
            return true;
        }

        // 触控检测
        switch (actionName) {
            case 'moveLeft': return !!this.touchesPressed.left;
            case 'moveRight': return !!this.touchesPressed.right;
            case 'jump': return !!this.touchesPressed.jump;
            case 'slide': return !!this.touchesPressed.slide;
        }

        return false;
    }

    /**
     * 检查动作是否在本帧刚结束
     */
    isActionJustReleased(actionName) {
        // 键盘检测
        const bindings = this.keyBindings[actionName];
        if (bindings && bindings.some(key => this.isKeyJustReleased(key))) {
            return true;
        }

        // 触控检测
        switch (actionName) {
            case 'moveLeft': return !!this.touchesReleased.left;
            case 'moveRight': return !!this.touchesReleased.right;
            case 'jump': return !!this.touchesReleased.jump;
            case 'slide': return !!this.touchesReleased.slide;
        }

        return false;
    }

    /**
     * 获取水平移动输入 (-1, 0, 1)
     */
    getHorizontalAxis() {
        let value = 0;
        if (this.isActionHeld('moveLeft')) value -= 1;
        if (this.isActionHeld('moveRight')) value += 1;
        return value;
    }

    /**
     * 获取垂直移动输入 (-1, 0, 1)
     */
    getVerticalAxis() {
        let value = 0;
        if (this.isActionHeld('slide')) value -= 1;
        if (this.isActionHeld('jump')) value += 1;
        return value;
    }
}

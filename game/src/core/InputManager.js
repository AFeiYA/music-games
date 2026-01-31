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

        // 绑定事件
        this.bindEvents();

        // 按键映射
        this.keyBindings = {
            moveLeft: ['KeyA', 'ArrowLeft'],
            moveRight: ['KeyD', 'ArrowRight'],
            jump: ['Space', 'KeyW', 'ArrowUp'],
            slide: ['KeyS', 'ArrowDown'],
            dash: ['ShiftLeft', 'ShiftRight'],
            pause: ['Escape', 'KeyP']
        };
    }

    bindEvents() {
        window.addEventListener('keydown', (e) => this.onKeyDown(e));
        window.addEventListener('keyup', (e) => this.onKeyUp(e));
        window.addEventListener('blur', () => this.onBlur());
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
    }

    /**
     * 每帧结束时调用，清理 pressed/released 状态
     */
    update() {
        this.keysPressed = {};
        this.keysReleased = {};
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
     * 检查动作是否被执行（支持多键位）
     */
    isActionHeld(actionName) {
        const bindings = this.keyBindings[actionName];
        if (!bindings) return false;

        return bindings.some(key => this.isKeyHeld(key));
    }

    /**
     * 检查动作是否在本帧刚触发
     */
    isActionJustPressed(actionName) {
        const bindings = this.keyBindings[actionName];
        if (!bindings) return false;

        return bindings.some(key => this.isKeyJustPressed(key));
    }

    /**
     * 检查动作是否在本帧刚结束
     */
    isActionJustReleased(actionName) {
        const bindings = this.keyBindings[actionName];
        if (!bindings) return false;

        return bindings.some(key => this.isKeyJustReleased(key));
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

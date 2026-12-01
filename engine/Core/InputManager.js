import { Vector2 } from "../Util/index.js";

export default class InputManager {
    constructor(targetElement) {
        this.element = targetElement;

        this.keysDowns = [];
        this.keysPressed = [];
        this.keysReleased = [];

        this.mouseButtonsDown = [];
        this.mouseButtonsPressed = [];
        this.mouseButtonReleased = [];

        this.mousePosition = Vector2(0, 0);
        this.mouseDelta = Vector2(0, 0);
        this.wheelDelta = 0;

        this.contexts = ["gameplay"];

        /** AIGEN
         * prompt: add virtual cursor tracking (default enabled with horizontal wrapping and optional virtualLock center-lock)
         */
        this.useVirtualCursor = true;
        this.wrapVirtualCursor = true;
        this.virtualLock = false;
        this.virtualCursor = Vector2(
            (this.element?.clientWidth || window.innerWidth) / 2,
            (this.element?.clientHeight || window.innerHeight) / 2
        );

        // USER
        this.attachListeners();
    }

    getActiveContext() {
        return this.contexts[this.contexts.length - 1];
    }

    setContext(context) {
        this.contexts = [context];
    }

    pushContext(context) {
        this.contexts.push(context);
    }

    popContext() {
        if (this.contexts.length > 1) {
            this.contexts.pop();
        }
    }

    isActiveContext(context) {
        if (context == "any" || context == this.getActiveContext()) {
            return true;
        }

        return false;
    }

    attachListeners() {
        window.addEventListener("keydown", (event) => {
            let key = event.key.toLowerCase();
            if (!this.keysDowns.includes(key)) {
                this.keysPressed.push(key);
                this.keysDowns.push(key);
            }
        });

        window.addEventListener("keyup", (event) => {
            let key = event.key.toLowerCase();
            let found = this.keysDowns.indexOf(key);
            if (found !== -1) {
                this.keysDowns.splice(found, 1);
                this.keysReleased.push(key);
            }
        });

        /** AIMOD
         * prompt: update virtual cursor on mousemove when pointer locked (with virtualLock center-lock, horizontal wrap & vertical clamp)
         */
        this.element.addEventListener("mousemove", (event) => {
            if (this.isPointerLocked()) {
                const w = this.element.clientWidth || window.innerWidth;
                const h = this.element.clientHeight || window.innerHeight;

                if (this.virtualLock) {
                    this.virtualCursor.set(w / 2, h / 2);
                } else {
                    let vx = this.virtualCursor.x + event.movementX;
                    let vy = this.virtualCursor.y + event.movementY;

                    if (this.wrapVirtualCursor && w > 0) {
                        vx = ((vx % w) + w) % w;
                    } else {
                        vx = Math.max(0, Math.min(w, vx));
                    }
                    vy = Math.max(0, Math.min(h, vy));

                    this.virtualCursor.set(vx, vy);
                }
            } else {
                this.mousePosition.x = event.offsetX;
                this.mousePosition.y = event.offsetY;
                this.virtualCursor.set(event.offsetX, event.offsetY);
            }

            this.mouseDelta.x += event.movementX;
            this.mouseDelta.y += event.movementY;
        })

        /** AIMOD
         * prompt: auto-engage browser pointer lock on canvas click when useVirtualCursor is enabled
         */
        this.element.addEventListener("mousedown", (event) => {
            if (this.useVirtualCursor && !this.isPointerLocked()) {
                this.lockPointer();
            }
            if (!this.mouseButtonsDown.includes(event.button)) {
                this.mouseButtonsPressed.push(event.button);
                this.mouseButtonsDown.push(event.button);
            }
        })

        window.addEventListener("mouseup", (event) => {
            let found = this.mouseButtonsDown.indexOf(event.button);
            if (found !== -1) {
                this.mouseButtonsDown.splice(found, 1);
                this.mouseButtonReleased.push(event.button);
            }
        })

        this.element.addEventListener("wheel", (event) => {
            this.wheelDelta += event.deltaY;
        })

        this.element.addEventListener("contextmenu", (e) => e.preventDefault());

        window.addEventListener("blur", () => {
            this.keysDowns = [];
            this.mouseButtonsDown = [];
        })
    }

    update() {
        this.mouseDelta.set(0, 0);
        this.keysPressed.length = 0;
        this.keysReleased.length = 0;
        this.mouseButtonsPressed.length = 0;
        this.mouseButtonReleased.length = 0;
        this.wheelDelta = 0;
    }

    isKeyDown(key, context = "gameplay") {
        if (!this.isActiveContext(context)) {
            return false;
        }
        return this.keysDowns.includes(key.toLowerCase());
    }

    isKeyPressed(key, context = "gameplay") {
        if (!this.isActiveContext(context)) {
            return false;
        }
        return this.keysPressed.includes(key.toLowerCase());
    }

    isKeyReleased(key, context = "gameplay") {
        if (!this.isActiveContext(context)) {
            return false;
        }
        return this.keysReleased.includes(key.toLowerCase());
    }

    isMouseDown(button, context = "gameplay") {if (!this.isActiveContext(context)) {
            return false;
        }
        return this.mouseButtonsDown.includes(button);
    }

    isMousePressed(button, context = "gameplay") {
        if (!this.isActiveContext(context)) {
            return false;
        }
        return this.mouseButtonsPressed.includes(button);
    }

    isMouseReleased(button, context = "gameplay") {
        if (!this.isActiveContext(context)) {
            return false;
        }
        return this.mouseButtonReleased.includes(button);
    }

    /** AIMOD
     * prompt: return virtualCursor when useVirtualCursor && isPointerLocked(), and add virtual cursor helpers
     */
    setUseVirtualCursor(enabled) {
        this.useVirtualCursor = Boolean(enabled);
        return this;
    }

    setWrapVirtualCursor(enabled) {
        this.wrapVirtualCursor = Boolean(enabled);
        return this;
    }

    setVirtualLock(enabled) {
        this.virtualLock = Boolean(enabled);
        if (this.virtualLock) {
            const w = this.element?.clientWidth || window.innerWidth;
            const h = this.element?.clientHeight || window.innerHeight;
            this.virtualCursor.set(w / 2, h / 2);
        }
        return this;
    }

    setCursorPosition(x, y) {
        const w = this.element?.clientWidth || window.innerWidth;
        const h = this.element?.clientHeight || window.innerHeight;
        this.virtualCursor.set(
            Math.max(0, Math.min(w, x)),
            Math.max(0, Math.min(h, y))
        );
        return this;
    }

    getMousePosition() {
        if (this.useVirtualCursor && this.isPointerLocked()) {
            return this.virtualCursor;
        }
        return this.mousePosition;
    }

    getMouseDelta(context = "gameplay") {
        if (!this.isActiveContext(context)) {
            return Vector2(0, 0);
        }
        return this.mouseDelta;
    }

    getWheelDelta(context = "gameplay") {
        if (!this.isActiveContext(context)) {
            return 0;
        }
        return this.wheelDelta;
    }

    /** AIMOD
     * prompt: suppress uncaught promise rejections on rapid pointer lock/unlock
     */
    lockPointer() {
        Promise.resolve(this.element.requestPointerLock?.()).catch(() => {});
    }

    // USER
    unlockPointer() {
        document.exitPointerLock();
    }

    isPointerLocked() {
        return document.pointerLockElement == this.element;
    }

    /** AIMOD
     * prompt: compute NDC from getMousePosition() so virtual cursor works with raycasts
     */
    getMouseNDC() {
        const pos = this.getMousePosition();
        return Vector2(((2 * pos.x) / this.element.clientWidth) - 1, -((2 * pos.y) / this.element.clientHeight) + 1);
    }
}
import UIElement from "../GameObjects/UI/UIElement.js";

export default class UIManager {
    constructor(parentContainer = document.body) {
        this.parentContainer = parentContainer;
        this.container = document.createElement("div");
        this.container.classList.add("ui-container");
        this.elements = new Map();

        this.parentContainer.appendChild(this.container);

        /** AIGEN
         * prompt: create default virtual cursor UIElement stored inside UIManager
         */
        this.virtualCursor = this.createDefaultVirtualCursor();
    }

    /** AIGEN
     * prompt: add virtual cursor lifecycle helpers (createDefaultVirtualCursor, getVirtualCursor, setVirtualCursor, updateVirtualCursor)
     */
    createDefaultVirtualCursor() {
        const cursor = new UIElement("virtual-cursor", {
            tag: "div",
            interactive: false,
            visible: false,
            style: {
                width: "12px",
                height: "12px",
                borderRadius: "50%",
                border: "2px solid #ffffff",
                boxShadow: "0 0 2px rgba(0, 0, 0, 0.85)",
                transform: "translate(-50%, -50%)",
                pointerEvents: "none",
                zIndex: "9999"
            }
        });
        cursor.mount(this.container);
        return cursor;
    }

    getVirtualCursor() {
        return this.virtualCursor;
    }

    setVirtualCursor(el) {
        if (!(el instanceof UIElement)) {
            console.error("ERROR: Virtual cursor must be a UIElement instance!");
            return this;
        }

        if (this.virtualCursor) {
            this.virtualCursor.destroy();
        }

        el.setInteractive(false);
        el.setStyle("pointerEvents", "none");
        el.mount(this.container);
        this.virtualCursor = el;
        return this;
    }

    updateVirtualCursor(inputManager) {
        if (!this.virtualCursor) {
            return;
        }

        if (inputManager?.useVirtualCursor && inputManager.isPointerLocked()) {
            const pos = inputManager.getMousePosition();
            this.virtualCursor.show().setPosition(pos.x, pos.y);
        } else {
            this.virtualCursor.hide();
        }
    }

    // USER

    addElement(el) {
        if (!(el instanceof UIElement)) {
            console.error("ERROR: UI element must be a UIElement instance!");
            return this;
        }

        if (this.elements.has(el.name)) {
            this.removeElement(el.name);
        }

        this.elements.set(el.name, el);
        el.mount(this.container);
        return this;
    }

    removeElement(nameOrEl) {
        const el = this.resolve(nameOrEl);
        if (!el) {
            return this;
        }

        el.destroy();
        this.elements.delete(el.name);
        return this;
    }

    getElement(name) {
        return this.elements.get(name) || null;
    }

    show(nameOrEl) {
        const el = this.resolve(nameOrEl);
        if (el) {
            el.show();
        }
        return this;
    }

    hide(nameOrEl) {
        const el = this.resolve(nameOrEl);
        if (el) {
            el.hide();
        }
        return this;
    }

    clear() {
        for (const el of this.elements.values()) {
            el.destroy();
        }
        this.elements.clear();
        return this;
    }

    mountSceneUI(scene) {
        if (!scene || !scene.uiElements) {
            return this;
        }

        for (const el of scene.uiElements) {
            this.addElement(el);
        }
        return this;
    }

    unmountSceneUI(scene) {
        if (!scene || !scene.uiElements) {
            return this;
        }

        for (const el of scene.uiElements) {
            this.removeElement(el);
        }
        return this;
    }

    resolve(nameOrEl) {
        if (nameOrEl instanceof UIElement) {
            return nameOrEl;
        }
        return this.elements.get(nameOrEl) || null;
    }
}

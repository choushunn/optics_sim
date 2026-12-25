/**
 * 深模块：WindowManager — 通用非模态 iOS 浮动窗口管理器
 * 供所有光学实验共享：统一处理拖拽、置顶、折叠、放大、视口防溢出与顶部 Toast
 */

export class WindowManager {
    constructor({ toastBoxEl, toastTextEl } = {}) {
        this._topZ = 24;
        this._toastBox = toastBoxEl || null;
        this._toastText = toastTextEl || null;
        this._toastTimer = null;
        this._windows = new Set();
        this._cleanups = [];
        this._boundResize = () => {
            this._windows.forEach(win => this.clampToViewport(win));
        };
        window.addEventListener('resize', this._boundResize);
    }

    /**
     * 扫描并绑定容器内全部 .ios-window 与 [data-drag-handle]
     */
    bindRoot(rootEl) {
        if (!rootEl) return;
        const DOCKED_IDS = new Set(['win-planes', 'win-controls']);

        rootEl.querySelectorAll('.ios-window').forEach(win => {
            this._windows.add(win);
            if (!DOCKED_IDS.has(win.id)) {
                const onFocus = () => this.bringToFront(win);
                win.addEventListener('pointerdown', onFocus);
                this._cleanups.push(() => win.removeEventListener('pointerdown', onFocus));
            }
        });

        // 每次切换实验时，同步当前停靠面板的 body 布局状态（保持用户的展开/隐藏偏好）
        const syncDockedState = (id, bodyClass) => {
            const win = document.getElementById(id);
            if (!win) return;
            const hidden = document.body.classList.contains(bodyClass);
            win.classList.toggle('is-hidden', hidden);
            if (id === 'win-planes') {
                win.classList.toggle('is-expanded', document.body.classList.contains('studio-bottom-expanded'));
            }
        };
        syncDockedState('win-planes', 'studio-bottom-hidden');
        syncDockedState('win-controls', 'studio-right-hidden');

        rootEl.querySelectorAll('[data-drag-handle]').forEach(handle => {
            const winId = handle.getAttribute('data-drag-handle');
            if (DOCKED_IDS.has(winId)) return; // 底部观测坞与右侧检视坞为固定停靠面板
            const win = document.getElementById(winId);
            if (!win) return;

            let dragging = false;
            let offsetX = 0;
            let offsetY = 0;

            const onDown = e => {
                if (e.button !== 0) return;
                dragging = true;
                this.bringToFront(win);
                const rect = win.getBoundingClientRect();
                win.style.left = `${rect.left}px`;
                win.style.top = `${rect.top}px`;
                win.style.right = 'auto';
                win.style.bottom = 'auto';
                win.dataset.customPos = '1';
                win.classList.add('is-dragging');
                offsetX = e.clientX - rect.left;
                offsetY = e.clientY - rect.top;
                handle.setPointerCapture(e.pointerId);
            };

            const onMove = e => {
                if (!dragging) return;
                const rect = win.getBoundingClientRect();
                const margin = 12;
                const maxLeft = Math.max(margin, window.innerWidth - rect.width - margin);
                const maxTop = Math.max(60, window.innerHeight - rect.height - margin);
                win.style.left = `${Math.min(maxLeft, Math.max(margin, e.clientX - offsetX))}px`;
                win.style.top  = `${Math.min(maxTop, Math.max(60, e.clientY - offsetY))}px`;
            };

            const stopDrag = () => {
                if (!dragging) return;
                dragging = false;
                win.classList.remove('is-dragging');
            };

            handle.addEventListener('pointerdown', onDown);
            handle.addEventListener('pointermove', onMove);
            handle.addEventListener('pointerup', stopDrag);
            handle.addEventListener('pointercancel', stopDrag);

            this._cleanups.push(() => {
                handle.removeEventListener('pointerdown', onDown);
                handle.removeEventListener('pointermove', onMove);
                handle.removeEventListener('pointerup', stopDrag);
                handle.removeEventListener('pointercancel', stopDrag);
            });
        });
    }

    bringToFront(winEl) {
        if (!winEl) return;
        this._topZ += 1;
        winEl.style.zIndex = String(this._topZ);
    }

    toggle(winId, forceShow) {
        const win = document.getElementById(winId);
        const btn = document.getElementById('toggle-' + winId);
        if (!win) return;
        const shouldShow = typeof forceShow === 'boolean' ? forceShow : win.classList.contains('is-hidden');
        win.classList.toggle('is-hidden', !shouldShow);
        if (winId === 'win-planes') {
            document.body.classList.toggle('studio-bottom-hidden', !shouldShow);
        } else if (winId === 'win-controls') {
            document.body.classList.toggle('studio-right-hidden', !shouldShow);
        }
        if (shouldShow) {
            win.classList.remove('is-collapsed');
            if (winId !== 'win-planes' && winId !== 'win-controls') {
                this.bringToFront(win);
            }
        }
        if (btn) btn.classList.toggle('is-active', shouldShow);
    }

    collapse(winId) {
        if (winId === 'win-planes' || winId === 'win-controls') {
            this.toggle(winId, false);
            return;
        }
        const win = document.getElementById(winId);
        if (!win) return;
        win.classList.toggle('is-collapsed');
        this.bringToFront(win);
    }

    expand(winId, forceExpand) {
        const win = document.getElementById(winId);
        if (!win) return;
        if (win.classList.contains('is-hidden')) {
            this.toggle(winId, true);
        }
        win.classList.remove('is-collapsed');
        const shouldExpand = typeof forceExpand === 'boolean' ? forceExpand : !win.classList.contains('is-expanded');
        win.classList.toggle('is-expanded', shouldExpand);
        if (winId === 'win-planes') {
            document.body.classList.toggle('studio-bottom-expanded', shouldExpand);
            return;
        }
        this.bringToFront(win);
        requestAnimationFrame(() => this.clampToViewport(win));
    }

    clampToViewport(win) {
        if (!win || !win.dataset.customPos) return;
        const rect = win.getBoundingClientRect();
        const margin = 12;
        const maxLeft = Math.max(margin, window.innerWidth - rect.width - margin);
        const maxTop = Math.max(60, window.innerHeight - rect.height - margin);
        const curLeft = parseFloat(win.style.left) || rect.left;
        const curTop = parseFloat(win.style.top) || rect.top;
        win.style.left = `${Math.min(maxLeft, Math.max(margin, curLeft))}px`;
        win.style.top  = `${Math.min(maxTop, Math.max(60, curTop))}px`;
    }

    showToast(msg) {
        if (!this._toastBox || !this._toastText) return;
        this._toastText.textContent = msg;
        this._toastBox.classList.remove('opacity-0', '-translate-y-2');
        this._toastBox.classList.add('opacity-100', 'translate-y-0');
        clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => {
            this._toastBox.classList.remove('opacity-100', 'translate-y-0');
            this._toastBox.classList.add('opacity-0', '-translate-y-2');
        }, 2200);
    }

    clearBindings() {
        this._cleanups.forEach(fn => fn());
        this._cleanups = [];
        this._windows.clear();
    }

    destroy() {
        this.clearBindings();
        window.removeEventListener('resize', this._boundResize);
    }
}

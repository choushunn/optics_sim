/**
 * 深模块：LabShell — 平台级全局共用实验室设置栏与窗口工具坞
 * 抽离全部光学实验共用的环境/照明（暗室调光 + 亮室多色温/安全灯）/3D 可视化开关、窗口控制与快捷键
 */
import { LAB_LIGHT_PRESETS } from '../engine/lab-stage.js';
import { LIGHT_MODE_ICONS, ENV_MODE_ICONS, syncSliderFill } from './controls.js';

export class LabShell {
    constructor({ rootEl, stage, windowManager, prefs, onPrefsChange, onLightChange, onReset, onResetCamera }) {
        this.rootEl = rootEl;
        this.stage = stage;
        this.windowManager = windowManager;
        this.prefs = prefs;
        this.onPrefsChange = onPrefsChange;
        this.onLightChange = onLightChange;
        this.onReset = onReset;
        this.onResetCamera = onResetCamera;

        this._lightMenuOpen = false;
        this._boundClick = e => this._onClick(e);
        this._boundInput = e => this._onInput(e);
        this._boundDocClick = e => this._onDocClick(e);
        this._boundKeyDown = e => this._onKeyDown(e);
    }

    mount() {
        if (!this.rootEl) return;
        const lampButtons = Object.values(LAB_LIGHT_PRESETS).map(p => `
            <button data-lamp="${p.id}" class="lamp-btn ios-tile flex items-center gap-2 !py-1.5 !px-2.5 text-[11px] font-medium">
                <span class="w-2.5 h-2.5 rounded-full shrink-0 border border-white/25" style="background:${p.css}; box-shadow:0 0 8px ${p.css};"></span>
                <span class="truncate">${p.label}</span>
            </button>
        `).join('');

        this.rootEl.innerHTML = `
            <!-- 顶部居中：跨实验共用实验室设置胶囊（环境 · 照明调光/色温 · 3D 可视化层） -->
            <div id="global-lab-dock" class="ios-pill px-1.5 h-10 flex items-center gap-0.5" role="toolbar" aria-label="通用实验室设置">
                <button id="btn-global-env" class="ios-bar-btn text-[#64d2ff] hover:text-white" title="切换 ISO Class 6 洁净间与开放式空间">
                    <span id="global-env-icon" class="inline-flex items-center"></span>
                    <span id="global-env-text">洁净间</span>
                </button>
                <div class="inline-flex items-center">
                    <button id="btn-global-light" class="ios-bar-btn !pr-1.5 text-amber-300 hover:text-amber-200" title="一键切换暗室与亮室">
                        <span id="global-light-icon" class="inline-flex items-center"></span>
                        <span id="global-light-text">暗室</span>
                        <span id="global-light-dot" class="w-1.5 h-1.5 rounded-full shrink-0" style="background:#94a3b8;"></span>
                    </button>
                    <button id="btn-global-light-tune" class="ios-bar-btn !px-1.5 text-white/65 hover:text-white" title="调节暗室亮度与亮室灯光颜色" aria-expanded="false">
                        <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m6 9 6 6 6-6"/></svg>
                    </button>
                </div>
                <span class="ios-bar-sep"></span>
                <button data-pref="showRays" class="ios-chip-btn is-active" title="显示 / 隐藏 3D 光线或电场矢量波">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3 12h18M15 6l6 6-6 6"/></svg>
                    <span>光线</span>
                </button>
                <button data-pref="animate" class="ios-chip-btn is-active" title="开关光子 / 电磁波行波动画">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><polygon points="6 4 20 12 6 20 6 4"/></svg>
                    <span>动画</span>
                </button>
                <button data-pref="showBeamGlow" class="ios-chip-btn is-active" title="开关丁达尔空气激光束">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3 12h18" stroke-width="3" opacity="0.5"/><path d="M3 12h18"/></svg>
                    <span>光束</span>
                </button>
                <button data-pref="showLabels" class="ios-chip-btn is-active" title="显示 / 隐藏 3D 器件标注">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="4" y="6" width="16" height="12" rx="3"/><path d="M8 12h8"/></svg>
                    <span>标注</span>
                </button>
            </div>

            <!-- 实验室照明弹出微调面板（暗室无级调光 + 亮室常用光学实验室灯光） -->
            <div id="lighting-popover" class="ios-popover is-hidden" role="dialog" aria-label="实验室照明调节">
                <div class="flex flex-col gap-3">
                    <div class="ios-segmented">
                        <button data-light-mode="dark" class="light-seg-btn ios-seg-btn is-active">暗室模式</button>
                        <button data-light-mode="bright" class="light-seg-btn ios-seg-btn">亮室模式</button>
                    </div>

                    <div id="panel-dark-dimmer" class="ios-group ios-group-pad flex flex-col gap-2">
                        <div class="flex justify-between text-[11.5px]">
                            <span class="text-white/80">暗室环境光强度</span>
                            <span id="val-dark-intensity" class="font-mono-num text-[#64d2ff] font-medium">35%</span>
                        </div>
                        <input id="slider-dark-intensity" type="range" min="0" max="100" step="1" value="35" style="--slider-accent: #64d2ff;" class="ios-slider" />
                        <div class="flex justify-between text-[10px] text-white/40">
                            <span>极暗激光对准</span>
                            <span>柔光读数</span>
                        </div>
                    </div>

                    <div id="panel-bright-lamps" class="hidden flex-col gap-2">
                        <div class="ios-section-label !pb-0">常用光学实验室灯光</div>
                        <div class="grid grid-cols-2 gap-1.5">${lampButtons}</div>
                    </div>
                </div>
            </div>

            <!-- 右上角：平台统一浮动窗口与重置胶囊 -->
            <nav id="global-action-dock" class="fixed top-4 right-4 z-30 flex items-center pointer-events-none" aria-label="窗口与实验操作">
                <div class="ios-pill px-1.5 h-10 flex items-center gap-0.5 pointer-events-auto">
                    <button id="toggle-win-planes" data-toggle-win="win-planes" class="ios-bar-btn is-active" title="观测窗 (快捷键 1)">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M9 5v14M15 5v14"/></svg>
                        <span>观测</span>
                    </button>
                    <button id="toggle-win-controls" data-toggle-win="win-controls" class="ios-bar-btn is-active" title="控制台 (快捷键 2)">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.2" fill="currentColor"/><circle cx="15" cy="17" r="2.2" fill="currentColor"/></svg>
                        <span>控制</span>
                    </button>
                    <span class="ios-bar-sep"></span>
                    <button id="toggle-win-bom" data-toggle-win="win-bom" class="ios-bar-btn" title="标准光机件清单"><span>BOM</span></button>
                    <button id="toggle-win-theory" data-toggle-win="win-theory" class="ios-bar-btn" title="物理原理"><span>原理</span></button>
                    <button id="btn-global-reset" class="ios-bar-btn text-[#0a84ff] hover:text-white" title="重置当前实验参数"><span>重置</span></button>
                </div>
            </nav>
        `;

        this.rootEl.addEventListener('click', this._boundClick);
        this.rootEl.addEventListener('input', this._boundInput);
        document.addEventListener('pointerdown', this._boundDocClick);
        window.addEventListener('keydown', this._boundKeyDown);
        this.sync();
    }

    setLightMenuOpen(open) {
        this._lightMenuOpen = Boolean(open);
        const pop = this.rootEl && this.rootEl.querySelector('#lighting-popover');
        const btn = this.rootEl && this.rootEl.querySelector('#btn-global-light-tune');
        if (pop) pop.classList.toggle('is-hidden', !this._lightMenuOpen);
        if (btn) {
            btn.setAttribute('aria-expanded', String(this._lightMenuOpen));
            btn.classList.toggle('is-active', this._lightMenuOpen);
        }
    }

    sync() {
        if (!this.rootEl) return;
        const isLab = this.stage.envMode === 'lab';
        const envIcon = this.rootEl.querySelector('#global-env-icon');
        const envText = this.rootEl.querySelector('#global-env-text');
        if (envIcon) envIcon.innerHTML = isLab ? ENV_MODE_ICONS.lab : ENV_MODE_ICONS.open;
        if (envText) envText.textContent = isLab ? '洁净间' : '开放式';

        const isDark = this.stage.lightMode === 'dark';
        const preset = LAB_LIGHT_PRESETS[this.stage.brightPreset] || LAB_LIGHT_PRESETS.clean6500;
        const darkPct = Math.round(this.stage.darkIntensity * 100);

        const lightIcon = this.rootEl.querySelector('#global-light-icon');
        const lightText = this.rootEl.querySelector('#global-light-text');
        const lightDot = this.rootEl.querySelector('#global-light-dot');
        if (lightIcon) lightIcon.innerHTML = isDark ? LIGHT_MODE_ICONS.dark : LIGHT_MODE_ICONS.bright;
        if (lightText) lightText.textContent = isDark ? `暗室 ${darkPct}%` : preset.shortLabel;
        if (lightDot) {
            const dotColor = isDark ? '#64d2ff' : preset.css;
            lightDot.style.background = dotColor;
            lightDot.style.boxShadow = `0 0 6px ${dotColor}`;
        }

        // 同步弹出面板内的模式与控件
        this.rootEl.querySelectorAll('.light-seg-btn').forEach(btn => {
            btn.classList.toggle('is-active', btn.dataset.lightMode === this.stage.lightMode);
        });
        const darkPanel = this.rootEl.querySelector('#panel-dark-dimmer');
        const brightPanel = this.rootEl.querySelector('#panel-bright-lamps');
        if (darkPanel) {
            darkPanel.classList.toggle('hidden', !isDark);
            darkPanel.classList.toggle('flex', isDark);
        }
        if (brightPanel) {
            brightPanel.classList.toggle('hidden', isDark);
            brightPanel.classList.toggle('flex', !isDark);
        }

        const slider = this.rootEl.querySelector('#slider-dark-intensity');
        const valDark = this.rootEl.querySelector('#val-dark-intensity');
        if (slider) {
            slider.value = String(darkPct);
            syncSliderFill(slider);
        }
        if (valDark) valDark.textContent = `${darkPct}%`;

        this.rootEl.querySelectorAll('.lamp-btn').forEach(btn => {
            btn.classList.toggle('is-active', btn.dataset.lamp === this.stage.brightPreset);
        });

        this.rootEl.querySelectorAll('[data-pref]').forEach(btn => {
            const key = btn.dataset.pref;
            btn.classList.toggle('is-active', Boolean(this.prefs[key]));
        });
    }

    syncWindowButtons() {
        ['win-planes', 'win-controls', 'win-bom', 'win-theory'].forEach(winId => {
            const win = document.getElementById(winId);
            const btn = document.getElementById('toggle-' + winId);
            if (btn) btn.classList.toggle('is-active', Boolean(win && !win.classList.contains('is-hidden')));
        });
    }

    _onClick(e) {
        const toggleWin = e.target.closest('[data-toggle-win]');
        if (toggleWin) {
            this.windowManager.toggle(toggleWin.dataset.toggleWin);
            return;
        }

        if (e.target.closest('#btn-global-env')) {
            const nextEnv = this.stage.envMode === 'lab' ? 'open' : 'lab';
            this.stage.setEnvironmentMode(nextEnv);
            this.sync();
            this.windowManager.showToast(nextEnv === 'lab' ? 'ISO Class 6 洁净间 (6.4×5.2×3.2m)' : '开放式实验空间');
            return;
        }

        if (e.target.closest('#btn-global-light')) {
            const nextLight = this.stage.lightMode === 'dark' ? 'bright' : 'dark';
            this.stage.setLightMode(nextLight);
            this.sync();
            if (this.onLightChange) this.onLightChange(nextLight);
            return;
        }

        if (e.target.closest('#btn-global-light-tune')) {
            this.setLightMenuOpen(!this._lightMenuOpen);
            return;
        }

        const segLight = e.target.closest('[data-light-mode]');
        if (segLight) {
            const mode = segLight.dataset.lightMode;
            this.stage.setLightMode(mode);
            this.sync();
            if (this.onLightChange) this.onLightChange(mode);
            return;
        }

        const lampBtn = e.target.closest('[data-lamp]');
        if (lampBtn) {
            const key = lampBtn.dataset.lamp;
            this.stage.lightMode = 'bright';
            this.stage.setBrightPreset(key);
            this.sync();
            if (this.onLightChange) this.onLightChange('bright');
            const preset = LAB_LIGHT_PRESETS[key];
            if (preset) this.windowManager.showToast(`亮室照明：${preset.label}`);
            return;
        }

        const prefBtn = e.target.closest('[data-pref]');
        if (prefBtn) {
            const key = prefBtn.dataset.pref;
            this.prefs[key] = !this.prefs[key];
            this.sync();
            if (this.onPrefsChange) this.onPrefsChange(this.prefs, key);
            return;
        }

        if (e.target.closest('#btn-global-reset')) {
            this.setLightMenuOpen(false);
            if (this.onReset) this.onReset();
        }
    }

    _onInput(e) {
        if (e.target.id === 'slider-dark-intensity') {
            const pct = parseInt(e.target.value, 10);
            syncSliderFill(e.target);
            this.stage.lightMode = 'dark';
            this.stage.setDarkIntensity(pct / 100);
            this.sync();
            if (this.onLightChange) this.onLightChange('dark');
        }
    }

    _onDocClick(e) {
        if (!this._lightMenuOpen) return;
        if (e.target.closest('#lighting-popover') || e.target.closest('#btn-global-light-tune') || e.target.closest('#btn-global-light')) {
            return;
        }
        this.setLightMenuOpen(false);
    }

    _onKeyDown(e) {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;
        if (e.key === 'Escape') {
            this.setLightMenuOpen(false);
            this.windowManager.toggle('win-theory', false);
            this.windowManager.toggle('win-bom', false);
        } else if (e.key === '1') {
            this.windowManager.toggle('win-planes');
        } else if (e.key === '2') {
            this.windowManager.toggle('win-controls');
        } else if (e.key === 'r' || e.key === 'R') {
            if (this.onResetCamera) this.onResetCamera();
        }
    }

    destroy() {
        if (this.rootEl) {
            this.rootEl.removeEventListener('click', this._boundClick);
            this.rootEl.removeEventListener('input', this._boundInput);
            this.rootEl.innerHTML = '';
        }
        document.removeEventListener('pointerdown', this._boundDocClick);
        window.removeEventListener('keydown', this._boundKeyDown);
    }
}

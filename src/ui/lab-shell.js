/**
 * 深模块：LabShell — 专业光学仿真工作台全局外壳（对标 OpticSim 3D 四区停靠工作台）
 * 统一托管：
 * 1. 顶部全局工作台栏（品牌 + 实验室环境/照明 + 3D 视口层 + 面板停靠开关 + BOM/原理/重置）
 * 2. 左侧可折叠实验与课题导航目录（实时搜索 + 分组切换 + 快捷照明/视角）
 * 3. 底部系统状态栏（WebGL 状态 + 当前实验 + 1:1 SI 规格 + 快捷键提示）
 */
import { LAB_LIGHT_PRESETS } from '../engine/lab-stage.js';
import { LIGHT_MODE_ICONS, ENV_MODE_ICONS, syncSliderFill } from './controls.js';

const EXP_GROUPS = Object.freeze([
    { title: '自由搭建沙盒', ids: ['sandbox'] },
    { title: '干涉与精密测量', ids: ['michelson', 'fabry-perot', 'holography'] },
    { title: '衍射、色散与偏振', ids: ['4f-spatial-filtering', 'diffraction', 'grating', 'polarization', 'brewster'] },
    { title: '计算光学成像', ids: ['fpm'] }
]);

export class LabShell {
    constructor({
        rootEl, stage, windowManager, prefs, experiments = [],
        onSelectExperiment, onPrefsChange, onLightChange, onReset, onResetCamera
    }) {
        this.rootEl = rootEl;
        this.stage = stage;
        this.windowManager = windowManager;
        this.prefs = prefs;
        this.experiments = experiments;
        this.activeExpId = null;

        this.onSelectExperiment = onSelectExperiment;
        this.onPrefsChange = onPrefsChange;
        this.onLightChange = onLightChange;
        this.onReset = onReset;
        this.onResetCamera = onResetCamera;

        this._lightMenuOpen = false;
        this._immersive = false;
        this._searchQuery = '';
        this._leftMode = 'nav'; // 'nav' | 'custom'
        this._hasCustomLeft = false;
        this._boundClick = e => this._onClick(e);
        this._boundInput = e => this._onInput(e);
        this._boundDocClick = e => this._onDocClick(e);
        this._boundKeyDown = e => this._onKeyDown(e);
        this._boundFsChange = () => this._onFullscreenChange();
    }

    setActiveExperiment(exp) {
        if (!exp) return;
        this.activeExpId = exp.id;
        this.syncSidebar();
        const statusExp = this.rootEl && this.rootEl.querySelector('#status-active-exp');
        if (statusExp) statusExp.textContent = exp.name;
    }

    _buildSidebarGroupsHTML() {
        const q = this._searchQuery.trim().toLowerCase();
        const expMap = new Map(this.experiments.map(e => [e.id, e]));
        const usedIds = new Set();

        const renderGroup = (title, list) => {
            const filtered = list.filter(exp => {
                if (!q) return true;
                return (
                    exp.name.toLowerCase().includes(q) ||
                    exp.shortName.toLowerCase().includes(q) ||
                    (exp.summary && exp.summary.toLowerCase().includes(q)) ||
                    exp.id.toLowerCase().includes(q)
                );
            });
            if (filtered.length === 0) return '';
            const items = filtered.map(exp => `
                <button data-nav-exp="${exp.id}" class="studio-nav-item ${exp.id === this.activeExpId ? 'is-active' : ''}" title="${exp.summary || exp.name}">
                    <span class="studio-nav-dot"></span>
                    <span class="min-w-0 flex-1 text-left text-[12.5px] font-medium truncate">${exp.shortName}</span>
                </button>
            `).join('');
            return `
                <div class="studio-nav-group">
                    <div class="studio-nav-heading">${title}</div>
                    <div class="flex flex-col gap-1">${items}</div>
                </div>
            `;
        };

        let html = '';
        for (const grp of EXP_GROUPS) {
            const list = grp.ids.map(id => expMap.get(id)).filter(Boolean);
            list.forEach(e => usedIds.add(e.id));
            html += renderGroup(grp.title, list);
        }
        const extras = this.experiments.filter(e => !usedIds.has(e.id));
        if (extras.length) html += renderGroup('其他实验', extras);

        return html || `<div class="px-3 py-6 text-center text-[11px] text-white/40">无匹配实验</div>`;
    }

    mount() {
        if (!this.rootEl) return;
        const lampDots = Object.values(LAB_LIGHT_PRESETS).map(p => `
            <button data-lamp="${p.id}" class="lamp-btn studio-lamp-dot" title="亮室：${p.label}" aria-label="${p.label}">
                <span class="w-3 h-3 rounded-full block border border-white/30" style="background:${p.css}; box-shadow:0 0 7px ${p.css};"></span>
            </button>
        `).join('');

        const lampButtons = Object.values(LAB_LIGHT_PRESETS).map(p => `
            <button data-lamp="${p.id}" class="lamp-btn ios-tile flex items-center gap-2 !py-1.5 !px-2.5 text-[11px] font-medium">
                <span class="w-2.5 h-2.5 rounded-full shrink-0 border border-white/25" style="background:${p.css}; box-shadow:0 0 8px ${p.css};"></span>
                <span class="truncate">${p.label}</span>
            </button>
        `).join('');

        this.rootEl.innerHTML = `
            <!-- 顶部三段式悬浮 iOS 磨砂玻璃胶囊（非贯通长条，中间透出全屏 3D 场景） -->
            <div id="studio-topbar" role="toolbar" aria-label="光学仿真实验室主工具栏">
                <div class="studio-topbar-left ios-pill h-10 px-2 flex items-center gap-1.5 pointer-events-auto">
                    <button id="toggle-left-dock" class="ios-bar-btn is-active !px-2" title="折叠 / 展开左侧面板 (快捷键 3)">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>
                    </button>
                    <div class="flex items-center gap-2 pr-1.5">
                        <div class="w-6 h-6 rounded-[7px] bg-gradient-to-b from-[#0a84ff]/35 to-[#0a84ff]/10 border border-[#64d2ff]/30 flex items-center justify-center shrink-0">
                            <svg class="w-3.5 h-3.5 text-[#64d2ff]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="12" cy="12" r="3"/><path d="M2 12h7M15 12h7M12 2v7M12 15v7"/>
                            </svg>
                        </div>
                        <span class="text-[13px] font-semibold tracking-tight text-white whitespace-nowrap">OpticsLab</span>
                        <span class="w-1.5 h-1.5 rounded-full bg-[#30d158] shrink-0" title="WebGL 实时渲染就绪"></span>
                    </div>
                </div>

                <!-- 居中悬浮胶囊：直观分段切换 环境(洁净间/开放式) · 照明(暗室/亮室 + 零隐藏直选档位/灯色) · 3D 可视化层 -->
                <div id="global-lab-dock" class="studio-topbar-center ios-pill h-10 px-1.5 flex items-center gap-1 pointer-events-auto">
                    <!-- 环境直接双段切换 -->
                    <div class="studio-inline-seg" role="group" aria-label="实验室环境">
                        <button data-env-mode="lab" class="env-seg-btn is-active" title="ISO Class 6 光学洁净间">洁净间</button>
                        <button data-env-mode="open" class="env-seg-btn" title="开放式无墙实验空间">开放式</button>
                    </div>
                    <span class="ios-bar-sep"></span>
                    <!-- 暗室 / 亮室直接双段切换 -->
                    <div class="studio-inline-seg" role="group" aria-label="暗室与亮室">
                        <button data-light-mode="dark" class="light-seg-btn is-active" title="暗室激光对准模式">暗室</button>
                        <button data-light-mode="bright" class="light-seg-btn" title="亮室实验室照明模式">亮室</button>
                    </div>
                    <!-- 暗室快捷档位 + 点击精细无级调光 -->
                    <div id="inline-dark-presets" class="inline-flex items-center gap-0.5">
                        <button data-dark-pct="0" class="dark-pct-btn is-active" title="纯暗室 0% 消光">0%</button>
                        <button data-dark-pct="35" class="dark-pct-btn" title="微光 35% 装调">35%</button>
                        <button data-dark-pct="75" class="dark-pct-btn" title="柔光 75% 读数">75%</button>
                        <button id="btn-global-light-tune" class="ios-bar-btn !px-1.5 !h-7 text-white/60 hover:text-white" title="打开无级调光与色温详情" aria-expanded="false">
                            <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>
                        </button>
                    </div>
                    <!-- 亮室 4 色标准灯光直选色点（零弹窗一键切换） -->
                    <div id="inline-bright-dots" class="hidden items-center gap-1 pl-0.5">
                        ${lampDots}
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

                <!-- 右侧悬浮胶囊：面板显隐 + BOM / 原理 / 全屏 / 重置 -->
                <nav id="global-action-dock" class="studio-topbar-right ios-pill h-10 px-1.5 flex items-center gap-0.5 pointer-events-auto" aria-label="工作台面板与操作">
                    <button id="toggle-win-planes" data-toggle-win="win-planes" class="ios-bar-btn is-active" title="底部观测分析面板 (快捷键 1)">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 14h18"/></svg>
                        <span>观测</span>
                    </button>
                    <button id="toggle-win-controls" data-toggle-win="win-controls" class="ios-bar-btn is-active" title="右侧控制检视面板 (快捷键 2)">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/></svg>
                        <span>控制</span>
                    </button>
                    <span class="ios-bar-sep"></span>
                    <button id="toggle-win-bom" data-toggle-win="win-bom" class="ios-bar-btn" title="标准光机件清单"><span>BOM</span></button>
                    <button id="toggle-win-theory" data-toggle-win="win-theory" class="ios-bar-btn" title="物理原理"><span>原理</span></button>
                    <button id="btn-global-fullscreen" class="ios-bar-btn text-[#64d2ff] hover:text-white" title="沉浸全屏查看 3D 实验台 (快捷键 F)">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>
                        <span>全屏</span>
                    </button>
                    <button id="btn-global-reset" class="ios-bar-btn text-[#0a84ff] hover:text-white" title="重置当前实验参数"><span>重置</span></button>
                </nav>
            </div>

            <!-- 沉浸全屏模式下的极简退出胶囊（仅全屏时显现） -->
            <button id="btn-exit-immersive" class="ios-pill studio-exit-fs-pill" title="退出全屏查看 (F / Esc)">
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/></svg>
                <span>退出全屏</span>
            </button>

            <!-- 实验室照明弹出微调面板 -->
            <div id="lighting-popover" class="ios-popover is-hidden" role="dialog" aria-label="实验室照明调节">
                <div class="flex flex-col gap-3">
                    <div class="ios-segmented">
                        <button data-light-mode="dark" class="light-seg-btn ios-seg-btn is-active">暗室模式</button>
                        <button data-light-mode="bright" class="light-seg-btn ios-seg-btn">亮室模式</button>
                    </div>
                    <div id="panel-dark-dimmer" class="ios-group ios-group-pad flex flex-col gap-2">
                        <div class="flex justify-between text-[11.5px]">
                            <span class="text-white/80">暗室环境光强度</span>
                            <span id="val-dark-intensity" class="font-mono-num text-[#64d2ff] font-medium">0%</span>
                        </div>
                        <input id="slider-dark-intensity" type="range" min="0" max="100" step="1" value="0" style="--slider-accent: #64d2ff;" class="ios-slider" />
                        <div class="flex justify-between text-[10px] text-white/40">
                            <span>纯暗室消光</span>
                            <span>柔光读数</span>
                        </div>
                    </div>
                    <div id="panel-bright-lamps" class="hidden flex-col gap-2">
                        <div class="ios-section-label !pb-0">常用光学实验室灯光</div>
                        <div class="grid grid-cols-2 gap-1.5">${lampButtons}</div>
                    </div>
                </div>
            </div>

            <!-- 左侧停靠实验导航目录 (244px, 可一键折叠；沙盒模式下自动提供「器件与大纲 / 实验目录」切换) -->
            <aside id="studio-left-dock" aria-label="光学实验目录">
                <div id="studio-left-mode-bar" class="hidden px-2.5 pt-2.5">
                    <div class="ios-segmented">
                        <button data-left-mode="custom" id="btn-left-mode-custom" class="left-mode-btn ios-seg-btn is-active">器件与大纲</button>
                        <button data-left-mode="nav" id="btn-left-mode-nav" class="left-mode-btn ios-seg-btn">实验目录</button>
                    </div>
                </div>
                <div id="studio-left-custom" class="hidden flex-1 min-h-0 flex-col overflow-hidden"></div>
                <div id="studio-left-nav-wrap" class="flex-1 min-h-0 flex flex-col overflow-hidden">
                    <div class="studio-dock-search">
                        <svg class="w-3.5 h-3.5 text-white/40 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
                        <input id="studio-exp-search" type="text" placeholder="搜索实验课题..." autocomplete="off" />
                    </div>
                    <div id="studio-nav-list" class="studio-dock-scroll">
                        ${this._buildSidebarGroupsHTML()}
                    </div>
                </div>
                <div class="studio-dock-footer">
                    <button id="btn-quick-dark" class="studio-quick-btn" title="纯暗室 0% 激光对准">暗室 0%</button>
                    <button id="btn-quick-yellow" class="studio-quick-btn" title="580nm 安全黄光灯">黄光灯</button>
                    <button id="btn-quick-cam" class="studio-quick-btn" title="复位 3D 相机视角 (R)">复位视角</button>
                </div>
            </aside>
        `;

        // 窄屏默认折叠左侧目录，确保 3D 视口宽敞
        if (window.innerWidth < 1180) {
            document.body.classList.add('studio-left-hidden');
        }

        this.rootEl.addEventListener('click', this._boundClick);
        this.rootEl.addEventListener('input', this._boundInput);
        document.addEventListener('pointerdown', this._boundDocClick);
        window.addEventListener('keydown', this._boundKeyDown);
        document.addEventListener('fullscreenchange', this._boundFsChange);
        this.sync();
    }

    setImmersive(active, syncBrowserFs = true) {
        this._immersive = Boolean(active);
        document.body.classList.toggle('studio-immersive', this._immersive);
        if (this._immersive) this.setLightMenuOpen(false);

        const fsBtn = this.rootEl && this.rootEl.querySelector('#btn-global-fullscreen');
        if (fsBtn) fsBtn.classList.toggle('is-active', this._immersive);

        if (syncBrowserFs) {
            if (this._immersive && !document.fullscreenElement && document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen().catch(() => {});
            } else if (!this._immersive && document.fullscreenElement && document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            }
        }
    }

    _onFullscreenChange() {
        // 用户按浏览器原生 Esc 退出全屏时，同步恢复四区工作台
        if (!document.fullscreenElement && this._immersive) {
            this.setImmersive(false, false);
        }
    }

    syncSidebar() {
        const list = this.rootEl && this.rootEl.querySelector('#studio-nav-list');
        if (list) list.innerHTML = this._buildSidebarGroupsHTML();
        const toggleLeft = this.rootEl && this.rootEl.querySelector('#toggle-left-dock');
        if (toggleLeft) {
            toggleLeft.classList.toggle('is-active', !document.body.classList.contains('studio-left-hidden'));
        }
    }

    setLeftCustomPanel(config) {
        const modeBar = this.rootEl && this.rootEl.querySelector('#studio-left-mode-bar');
        const customEl = this.rootEl && this.rootEl.querySelector('#studio-left-custom');
        const labelBtn = this.rootEl && this.rootEl.querySelector('#btn-left-mode-custom');
        if (!modeBar || !customEl) return null;

        if (!config) {
            this._hasCustomLeft = false;
            this._leftMode = 'nav';
            customEl.innerHTML = '';
            modeBar.classList.add('hidden');
            this._syncLeftMode();
            return null;
        }

        this._hasCustomLeft = true;
        this._leftMode = 'custom';
        if (labelBtn && config.label) labelBtn.textContent = config.label;
        modeBar.classList.remove('hidden');
        this._syncLeftMode();
        // 自动展开左侧停靠栏便于操作器件库与场景树
        if (window.innerWidth >= 980) this.toggleLeftDock(true);
        return customEl;
    }

    _syncLeftMode() {
        const customEl = this.rootEl && this.rootEl.querySelector('#studio-left-custom');
        const navWrap = this.rootEl && this.rootEl.querySelector('#studio-left-nav-wrap');
        const showCustom = this._hasCustomLeft && this._leftMode === 'custom';
        if (customEl) {
            customEl.classList.toggle('hidden', !showCustom);
            customEl.classList.toggle('flex', showCustom);
        }
        if (navWrap) {
            navWrap.classList.toggle('hidden', showCustom);
            navWrap.classList.toggle('flex', !showCustom);
        }
        if (this.rootEl) {
            this.rootEl.querySelectorAll('.left-mode-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.leftMode === this._leftMode);
            });
        }
    }

    toggleLeftDock(forceShow) {
        const isHidden = document.body.classList.contains('studio-left-hidden');
        const nextShow = typeof forceShow === 'boolean' ? forceShow : isHidden;
        document.body.classList.toggle('studio-left-hidden', !nextShow);
        this.syncSidebar();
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
        const isDark = this.stage.lightMode === 'dark';
        const darkPct = Math.round(this.stage.darkIntensity * 100);

        // 同步环境双段切换
        this.rootEl.querySelectorAll('.env-seg-btn').forEach(btn => {
            btn.classList.toggle('is-active', btn.dataset.envMode === this.stage.envMode);
        });

        // 同步暗室/亮室双段切换及行内直选控件
        this.rootEl.querySelectorAll('.light-seg-btn').forEach(btn => {
            btn.classList.toggle('is-active', btn.dataset.lightMode === this.stage.lightMode);
        });
        const inlineDark = this.rootEl.querySelector('#inline-dark-presets');
        const inlineBright = this.rootEl.querySelector('#inline-bright-dots');
        if (inlineDark) {
            inlineDark.classList.toggle('hidden', !isDark);
            inlineDark.classList.toggle('inline-flex', isDark);
        }
        if (inlineBright) {
            inlineBright.classList.toggle('hidden', isDark);
            inlineBright.classList.toggle('inline-flex', !isDark);
        }
        this.rootEl.querySelectorAll('.dark-pct-btn').forEach(btn => {
            btn.classList.toggle('is-active', isDark && Math.abs(Number(btn.dataset.darkPct) - darkPct) <= 2);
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
            btn.classList.toggle('is-active', !isDark && btn.dataset.lamp === this.stage.brightPreset);
        });

        this.rootEl.querySelectorAll('[data-pref]').forEach(btn => {
            const key = btn.dataset.pref;
            btn.classList.toggle('is-active', Boolean(this.prefs[key]));
        });

        this.syncSidebar();
    }

    syncWindowButtons() {
        ['win-planes', 'win-controls', 'win-bom', 'win-theory'].forEach(winId => {
            const win = document.getElementById(winId);
            const btn = document.getElementById('toggle-' + winId);
            if (btn) btn.classList.toggle('is-active', Boolean(win && !win.classList.contains('is-hidden')));
        });
    }

    _onClick(e) {
        if (e.target.closest('#toggle-left-dock')) {
            this.toggleLeftDock();
            return;
        }

        const leftModeBtn = e.target.closest('[data-left-mode]');
        if (leftModeBtn) {
            this._leftMode = leftModeBtn.dataset.leftMode;
            this._syncLeftMode();
            return;
        }

        const navExp = e.target.closest('[data-nav-exp]');
        if (navExp) {
            const id = navExp.dataset.navExp;
            if (id && id !== this.activeExpId && this.onSelectExperiment) {
                this.onSelectExperiment(id);
            }
            return;
        }

        if (e.target.closest('#btn-quick-dark')) {
            this.stage.darkIntensity = 0.0;
            this.stage.setLightMode('dark');
            this.sync();
            if (this.onLightChange) this.onLightChange('dark');
            this.windowManager.showToast('已切换：纯暗室 0%');
            return;
        }

        if (e.target.closest('#btn-quick-yellow')) {
            this.stage.lightMode = 'bright';
            this.stage.setBrightPreset('amber580');
            this.sync();
            if (this.onLightChange) this.onLightChange('bright');
            this.windowManager.showToast('已切换：580nm 安全黄光灯');
            return;
        }

        if (e.target.closest('#btn-quick-cam')) {
            if (this.onResetCamera) this.onResetCamera();
            return;
        }

        const toggleWin = e.target.closest('[data-toggle-win]');
        if (toggleWin) {
            this.windowManager.toggle(toggleWin.dataset.toggleWin);
            return;
        }

        const envSeg = e.target.closest('[data-env-mode]');
        if (envSeg) {
            const nextEnv = envSeg.dataset.envMode;
            if (nextEnv !== this.stage.envMode) {
                this.stage.setEnvironmentMode(nextEnv);
                this.sync();
                this.windowManager.showToast(nextEnv === 'lab' ? 'ISO Class 6 洁净间 (6.4×5.2×3.2m)' : '开放式实验空间');
            }
            return;
        }

        const darkPctBtn = e.target.closest('[data-dark-pct]');
        if (darkPctBtn) {
            const pct = Number(darkPctBtn.dataset.darkPct);
            this.stage.lightMode = 'dark';
            this.stage.setDarkIntensity(pct / 100);
            this.sync();
            if (this.onLightChange) this.onLightChange('dark');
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

        if (e.target.closest('#btn-global-fullscreen')) {
            this.setImmersive(!this._immersive);
            return;
        }

        if (e.target.closest('#btn-exit-immersive')) {
            this.setImmersive(false);
            return;
        }

        if (e.target.closest('#btn-global-reset')) {
            this.setLightMenuOpen(false);
            if (this.onReset) this.onReset();
        }
    }

    _onInput(e) {
        if (e.target.id === 'studio-exp-search') {
            this._searchQuery = e.target.value || '';
            this.syncSidebar();
            return;
        }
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
            if (this._immersive) {
                this.setImmersive(false);
                return;
            }
            this.setLightMenuOpen(false);
            this.windowManager.toggle('win-theory', false);
            this.windowManager.toggle('win-bom', false);
        } else if (e.key === 'f' || e.key === 'F') {
            this.setImmersive(!this._immersive);
        } else if (e.key === '1') {
            this.windowManager.toggle('win-planes');
        } else if (e.key === '2') {
            this.windowManager.toggle('win-controls');
        } else if (e.key === '3') {
            this.toggleLeftDock();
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
        document.removeEventListener('fullscreenchange', this._boundFsChange);
    }
}

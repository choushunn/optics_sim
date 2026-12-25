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
        const lampButtons = Object.values(LAB_LIGHT_PRESETS).map(p => `
            <button data-lamp="${p.id}" class="lamp-btn ios-tile flex items-center gap-2 !py-1.5 !px-2.5 text-[11px] font-medium">
                <span class="w-2.5 h-2.5 rounded-full shrink-0 border border-white/25" style="background:${p.css}; box-shadow:0 0 8px ${p.css};"></span>
                <span class="truncate">${p.label}</span>
            </button>
        `).join('');

        this.rootEl.innerHTML = `
            <!-- 顶部工作台工具栏 (48px 固定停靠) -->
            <div id="studio-topbar" role="toolbar" aria-label="光学仿真实验室主工具栏">
                <div class="studio-topbar-left">
                    <button id="toggle-left-dock" class="ios-bar-btn is-active !px-2" title="折叠 / 展开左侧实验目录 (快捷键 3)">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>
                    </button>
                    <div class="flex items-center gap-2 pl-1">
                        <div class="w-6 h-6 rounded-[7px] bg-gradient-to-b from-[#0a84ff]/35 to-[#0a84ff]/10 border border-[#64d2ff]/30 flex items-center justify-center shrink-0">
                            <svg class="w-3.5 h-3.5 text-[#64d2ff]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="12" cy="12" r="3"/><path d="M2 12h7M15 12h7M12 2v7M12 15v7"/>
                            </svg>
                        </div>
                        <span class="text-[13px] font-semibold tracking-tight text-white whitespace-nowrap">OpticsLab 3D</span>
                        <span class="hidden xl:inline text-[10.5px] text-white/40 font-mono-num">SI 1:1 光学仿真平台</span>
                    </div>
                </div>

                <!-- 居中：环境 · 照明调光/色温 · 3D 可视化层 -->
                <div id="global-lab-dock" class="studio-topbar-center flex items-center gap-0.5">
                    <button id="btn-global-env" class="ios-bar-btn text-[#64d2ff] hover:text-white" title="切换 ISO Class 6 洁净间与开放式空间">
                        <span id="global-env-icon" class="inline-flex items-center"></span>
                        <span id="global-env-text">洁净间</span>
                    </button>
                    <div class="inline-flex items-center">
                        <button id="btn-global-light" class="ios-bar-btn !pr-1.5 text-amber-300 hover:text-amber-200" title="一键切换暗室与亮室">
                            <span id="global-light-icon" class="inline-flex items-center"></span>
                            <span id="global-light-text">暗室 0%</span>
                            <span id="global-light-dot" class="w-1.5 h-1.5 rounded-full shrink-0" style="background:#64d2ff;"></span>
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

                <!-- 右侧：停靠面板显隐 + BOM / 原理 / 重置 -->
                <nav id="global-action-dock" class="studio-topbar-right flex items-center gap-0.5" aria-label="工作台面板与操作">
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

            <!-- 底部工作台状态栏 (26px) -->
            <footer id="studio-statusbar" aria-label="系统运行状态">
                <div class="flex items-center gap-3 min-w-0">
                    <span class="flex items-center gap-1.5 text-[#30d158] shrink-0">
                        <span class="w-1.5 h-1.5 rounded-full bg-[#30d158]"></span>WebGL 实时渲染
                    </span>
                    <span class="text-white/20">|</span>
                    <span id="status-active-exp" class="text-white/75 truncate">光学仿真实验室</span>
                    <span class="text-white/20 hidden md:inline">|</span>
                    <span class="text-white/45 hidden md:inline">1:1 SI 米制 · 1500×600mm · ISO Class 6</span>
                </div>
                <div class="hidden sm:flex items-center gap-2 text-white/40 font-mono-num shrink-0">
                    <span>1 观测</span><span>·</span><span>2 控制</span><span>·</span><span>3 目录</span><span>·</span><span>F 全屏</span><span>·</span><span>R 复位</span>
                </div>
            </footer>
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
        const isLab = this.stage.envMode === 'lab';
        const envIcon = this.rootEl.querySelector('#global-env-icon');
        const envText = this.rootEl.querySelector('#global-env-text');
        if (envIcon) envIcon.innerHTML = isLab ? ENV_MODE_ICONS.lab : ENV_MODE_ICONS.open;
        if (envText) envText.textContent = isLab ? '洁净间' : '开放式';

        const isDark = this.stage.lightMode === 'dark';
        const preset = LAB_LIGHT_PRESETS[this.stage.brightPreset] || LAB_LIGHT_PRESETS.amber580;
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

/**
 * 自由光路搭建沙盒浮动 UI 模板
 * - 左侧停靠坞（buildSandboxLeftDockMarkup）：器件库 + 场景树常驻同屏
 * - 右侧控制坞（#win-controls）：预设 + 吸附 + 常驻属性检视器，无需反复切标签
 */
import { SANDBOX_CATALOG } from './engine.js';

export function buildSandboxLeftDockMarkup() {
    const groups = [];
    const seen = new Map();
    for (const item of SANDBOX_CATALOG) {
        const g = item.group || '通用器件';
        if (!seen.has(g)) {
            const arr = [];
            seen.set(g, arr);
            groups.push([g, arr]);
        }
        seen.get(g).push(item);
    }

    const libraryHTML = groups.map(([groupName, items]) => `
        <div class="mb-2 last:mb-0">
            <div class="text-[10px] font-medium text-white/45 px-0.5 mb-1">${groupName}</div>
            <div class="grid grid-cols-2 gap-1.5">
                ${items.map(item => `
                    <button data-add-type="${item.type}" class="ios-tile flex flex-col items-start gap-0.5 !py-1.5 !px-2 text-left" title="${item.specText}">
                        <span class="text-[11px] font-medium text-white truncate w-full">${item.short}</span>
                        <span class="text-[8.5px] font-mono-num text-[#64d2ff] truncate w-full">${item.vendor}</span>
                    </button>
                `).join('')}
            </div>
        </div>
    `).join('');

    return `
        <div class="px-2.5 pt-2 pb-1.5 border-b border-white/10 shrink-0 max-h-[54%] overflow-y-auto">
            <div class="studio-nav-heading !px-0.5">标准器件库（13 类 · 点击添加）</div>
            ${libraryHTML}
        </div>
        <div class="flex-1 min-h-0 flex flex-col px-2.5 pt-2 pb-2 overflow-hidden">
            <div class="flex items-center justify-between px-0.5 pb-1.5 shrink-0">
                <span class="studio-nav-heading !p-0">场景树 (SCENE TREE)</span>
                <span id="tree-comp-badge" class="text-[10px] font-mono-num text-[#64d2ff]">4</span>
            </div>
            <div id="sandbox-scene-tree" class="flex-1 overflow-y-auto flex flex-col gap-1 pr-0.5"></div>
        </div>
    `;
}

export function buildSandboxMarkup() {
    return `
        <!-- 左上角：iOS 灵动状态胶囊 -->
        <header class="fixed top-4 left-4 z-30 flex items-center gap-2 max-w-[calc(100vw-32px)] pointer-events-none">
            <div class="ios-pill px-3.5 h-10 flex items-center gap-2.5 pointer-events-auto max-w-full overflow-hidden">
                <div class="w-6 h-6 rounded-[7px] bg-gradient-to-b from-white/20 to-white/5 border border-white/20 flex items-center justify-center shrink-0">
                    <svg class="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
                        <polygon points="12 4 20 19 4 19"/><path d="M2 14h6M16 14l6-3M16 14l6 3"/>
                    </svg>
                </div>
                <div id="exp-switcher-slot" class="flex items-center">
                    <h1 class="text-[13px] font-semibold tracking-tight text-white whitespace-nowrap">自由光路沙盒</h1>
                </div>
                <span class="ios-bar-sep"></span>
                <div class="flex items-center gap-2 text-[11.5px] font-mono-num text-white/80 whitespace-nowrap overflow-hidden">
                    <span id="hud-comp-count" class="text-white font-medium">4 器件</span>
                    <span class="text-white/25 hidden xl:inline">·</span>
                    <span id="hud-ray-count" class="text-[#30d158] hidden xl:inline">Rays 42</span>
                    <span class="text-white/25 hidden sm:inline">·</span>
                    <span id="hud-rms" class="text-[#64d2ff] hidden sm:inline">RMS --</span>
                </div>
            </div>
        </header>

        <!-- 底部停靠分析窗：光斑剖面 · 点列图 RMS · 光程 OPL -->
        <section id="win-planes" class="ios-window" aria-label="光路定量分析">
            <div class="ios-win-header" data-drag-handle="win-planes">
                <div class="ios-win-title">
                    <svg class="ios-win-grip" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.1"/><circle cx="11" cy="5" r="1.1"/><circle cx="5" cy="11" r="1.1"/><circle cx="11" cy="11" r="1.1"/></svg>
                    <span>光路定量分析</span>
                </div>
                <div class="flex items-center gap-1.5" data-no-drag>
                    <button data-expand-win="win-planes" class="ios-icon-btn" title="放大 / 还原">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>
                    </button>
                    <button data-collapse-win="win-planes" class="ios-icon-btn" title="收起 / 展开">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14"/></svg>
                    </button>
                    <button data-close-win="win-planes" class="ios-icon-btn" title="关闭">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
            </div>
            <div class="ios-win-body">
                <div class="grid grid-cols-3 gap-2.5">
                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11px] font-medium text-white/90 truncate">
                                <span class="w-1.5 h-1.5 rounded-full bg-[#30d158] shrink-0"></span>光斑剖面
                            </span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-sb-profile" width="160" height="128" class="w-full h-full block"></canvas>
                        </div>
                        <p id="caption-profile" class="mt-1 text-[10px] font-mono-num text-white/55 truncate">2D Beam Profile</p>
                    </div>

                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11px] font-medium text-white/90 truncate">
                                <span class="w-1.5 h-1.5 rounded-full bg-[#ff9f0a] shrink-0"></span>点列图
                            </span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-sb-spot" width="160" height="128" class="w-full h-full block"></canvas>
                        </div>
                        <p id="caption-spot" class="mt-1 text-[10px] font-mono-num text-white/55 truncate">Spot Diagram</p>
                    </div>

                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11px] font-medium text-white/90 truncate">
                                <span class="w-1.5 h-1.5 rounded-full bg-[#0a84ff] shrink-0"></span>光程 OPL
                            </span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-sb-opl" width="160" height="128" class="w-full h-full block"></canvas>
                        </div>
                        <p id="caption-opl" class="mt-1 text-[10px] font-mono-num text-white/55 truncate">Sellmeier 追迹</p>
                    </div>
                </div>
            </div>
        </section>

        <!-- 右侧常驻属性检视器（无需切标签，点击左侧场景树或 3D 器件即时联动） -->
        <aside id="win-controls" class="ios-window" aria-label="属性检视器">
            <div class="ios-win-header" data-drag-handle="win-controls">
                <div class="ios-win-title">
                    <svg class="ios-win-grip" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.1"/><circle cx="11" cy="5" r="1.1"/><circle cx="5" cy="11" r="1.1"/><circle cx="11" cy="11" r="1.1"/></svg>
                    <span>属性检视器 (INSPECTOR)</span>
                </div>
                <div class="flex items-center gap-1.5" data-no-drag>
                    <button data-collapse-win="win-controls" class="ios-icon-btn" title="收起 / 展开"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14"/></svg></button>
                    <button data-close-win="win-controls" class="ios-icon-btn" title="关闭"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
                </div>
            </div>
            <div class="ios-win-body flex flex-col gap-3">
                <div>
                    <div class="ios-section-label">开箱沙盒预设</div>
                    <div class="grid grid-cols-3 gap-1.5">
                        <button data-preset="prismDispersion" class="preset-btn ios-tile is-active text-center py-1.5 text-[11px] font-medium">棱镜色散</button>
                        <button data-preset="lensFocus" class="preset-btn ios-tile text-center py-1.5 text-[11px] font-medium">双镜聚焦</button>
                        <button data-preset="galileanExpander" class="preset-btn ios-tile text-center py-1.5 text-[11px] font-medium">伽利略扩束</button>
                        <button data-preset="gratingSpec" class="preset-btn ios-tile text-center py-1.5 text-[11px] font-medium">光栅分光</button>
                        <button data-preset="tirPeriscope" class="preset-btn ios-tile text-center py-1.5 text-[11px] font-medium">直角TIR潜望</button>
                        <button data-preset="dualArm" class="preset-btn ios-tile text-center py-1.5 text-[11px] font-medium">分束双臂</button>
                    </div>
                </div>

                <!-- M6 孔距吸附与追迹深度设置 -->
                <div class="flex items-center justify-between text-[11px] px-0.5">
                    <span class="text-white/60">台面吸附</span>
                    <div class="inline-flex gap-1">
                        <button data-snap="25" class="snap-btn ios-chip-btn is-active !h-6 !px-2 !text-[10.5px]">25mm</button>
                        <button data-snap="5" class="snap-btn ios-chip-btn !h-6 !px-2 !text-[10.5px]">5mm</button>
                        <button data-snap="0" class="snap-btn ios-chip-btn !h-6 !px-2 !text-[10.5px]">自由</button>
                    </div>
                </div>
                <div class="flex items-center gap-2 text-[11px] px-0.5">
                    <span class="text-white/60 shrink-0">追迹深度</span>
                    <input id="sb-max-depth" type="range" min="4" max="20" step="1" value="12" style="--slider-accent:#bf5af2;" class="ios-slider flex-1" />
                    <span id="sb-val-depth" class="font-mono-num text-[#bf5af2] w-6 text-right">12</span>
                </div>

                <!-- 始终常驻的选中器件属性面板 -->
                <div id="panel-inspector" class="flex flex-col gap-2.5"></div>

                <div class="text-[10px] text-white/38 font-mono-num px-1 leading-relaxed">
                    快捷键：Q / E 旋转 · 方向键平移 · Del 删除 · 直接拖拽 3D 器件
                </div>
            </div>
        </aside>

        <!-- 右下角：相机视角胶囊坞 -->
        <div id="camera-dock" class="ios-pill px-1.5 h-10 flex items-center gap-0.5">
            <button data-cam="iso" class="cam-btn ios-bar-btn is-active">等轴测</button>
            <button data-cam="top" class="cam-btn ios-bar-btn">俯视搭建</button>
            <button data-cam="selected" class="cam-btn ios-bar-btn">选中器件</button>
        </div>

        <!-- 浮动窗口 3：物理原理（非模态） -->
        <section id="win-theory" class="ios-window is-hidden" aria-label="自由沙盒物理原理">
            <div class="ios-win-header" data-drag-handle="win-theory">
                <div class="ios-win-title">
                    <svg class="ios-win-grip" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.1"/><circle cx="11" cy="5" r="1.1"/><circle cx="5" cy="11" r="1.1"/><circle cx="11" cy="11" r="1.1"/></svg>
                    <span>物理原理</span>
                </div>
                <div class="flex items-center gap-1.5" data-no-drag>
                    <button data-collapse-win="win-theory" class="ios-icon-btn" title="收起 / 展开"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14"/></svg></button>
                    <button data-close-win="win-theory" class="ios-icon-btn" title="关闭"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
                </div>
            </div>
            <div class="ios-win-body space-y-2.5 text-[12.5px] text-white/75 leading-relaxed">
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">1. Sellmeier 真实玻璃色散</div>
                    采用 Schott / Corning 标准三项 Sellmeier 方程 <span class="font-mono-num text-[#64d2ff]">n²(λ) = 1 + Σ Bᵢλ²/(λ²−Cᵢ)</span>，精确计算 N-SF11（高色散阿贝数 <span class="font-mono-num">25.8</span>）与 N-BK7（<span class="font-mono-num">64.2</span>）在不同波长下的折射率与色差。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">2. 非序列光线追迹与直接拖拽</div>
                    可直接在 3D 光学平台上点击选中并拖拽任意器件（自动吸附 M6 25 mm 孔距），实时计算球面透镜折射、60° 棱镜偏向角与全内反射（TIR）、50:50 分束与像面点列图 RMS 半径。
                </div>
            </div>
        </section>

        <!-- 浮动窗口 4：动态 BOM（随台面器件实时生成） -->
        <section id="win-bom" class="ios-window is-hidden" aria-label="标准光机件清单">
            <div class="ios-win-header" data-drag-handle="win-bom">
                <div class="ios-win-title">
                    <svg class="ios-win-grip" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.1"/><circle cx="11" cy="5" r="1.1"/><circle cx="5" cy="11" r="1.1"/><circle cx="11" cy="11" r="1.1"/></svg>
                    <span>标准件清单 (BOM)</span>
                </div>
                <div class="flex items-center gap-1.5" data-no-drag>
                    <button data-collapse-win="win-bom" class="ios-icon-btn" title="收起 / 展开"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14"/></svg></button>
                    <button data-close-win="win-bom" class="ios-icon-btn" title="关闭"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
                </div>
            </div>
            <div class="ios-win-body">
                <div class="ios-group overflow-x-auto">
                    <table class="w-full text-left text-[11.5px] border-collapse">
                        <thead>
                            <tr class="border-b border-white/10 text-white/45">
                                <th class="py-2 px-2.5 font-medium whitespace-nowrap">器件</th>
                                <th class="py-2 px-2.5 font-medium whitespace-nowrap">参考型号</th>
                                <th class="py-2 px-2.5 font-medium">台面坐标 (mm)</th>
                                <th class="py-2 px-2.5 text-right font-medium whitespace-nowrap">定位</th>
                            </tr>
                        </thead>
                        <tbody id="sandbox-bom-body" class="divide-y divide-white/8"></tbody>
                    </table>
                </div>
            </div>
        </section>
    `;
}

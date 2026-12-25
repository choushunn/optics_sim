/**
 * 4F 空间滤波实验浮动 UI 模板 (零内联全局事件，纯声明式 data-action 绑定)
 */
import { TEST_PATTERNS } from '../../core/patterns.js';

export function buildFourFMarkup() {
    const patternButtons = TEST_PATTERNS.map((p, i) => `
        <button data-obj="${p.id}" class="obj-btn ios-tile ${i === 0 ? 'is-active-green' : ''} text-center py-2 px-1.5 text-[11.5px] font-medium">${p.label}</button>
    `).join('');

    return `
        <!-- 左上角：iOS 灵动状态胶囊 -->
        <header class="fixed top-4 left-4 z-30 flex items-center gap-2 max-w-[calc(100vw-32px)] pointer-events-none">
            <div class="ios-pill px-3.5 h-10 flex items-center gap-2.5 pointer-events-auto max-w-full overflow-hidden">
                <div class="w-6 h-6 rounded-[7px] bg-gradient-to-b from-white/20 to-white/5 border border-white/20 flex items-center justify-center shrink-0">
                    <svg class="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
                        <path d="M2 12h20" stroke-dasharray="2 2" opacity="0.5"/>
                        <ellipse cx="9" cy="12" rx="2.3" ry="7.2" />
                        <ellipse cx="15" cy="12" rx="2.3" ry="7.2" />
                        <circle cx="12" cy="12" r="1.4" fill="currentColor" />
                    </svg>
                </div>
                <div id="exp-switcher-slot" class="flex items-center">
                    <h1 class="text-[13px] font-semibold tracking-tight text-white whitespace-nowrap">4F 光学</h1>
                </div>
                <span class="ios-bar-sep"></span>
                <div class="flex items-center gap-2 text-[11.5px] font-mono-num text-white/80 whitespace-nowrap overflow-hidden">
                    <span class="flex items-center gap-1.5">
                        <span id="hud-laser-dot" class="w-2 h-2 rounded-full bg-[#ff453a] shadow-[0_0_8px_#ff453a] shrink-0"></span>
                        <span id="hud-wavelength" class="text-white font-medium">632.8 nm</span>
                    </span>
                    <span class="text-white/25 hidden xl:inline">·</span>
                    <span id="hud-lens-spec" class="text-white/80 hidden xl:inline">Ø1" NA 0.092</span>
                    <span class="text-white/25 hidden sm:inline">·</span>
                    <span id="hud-focal" class="text-white/75 hidden sm:inline">f 125mm</span>
                </div>
            </div>
        </header>

        <!-- 浮动窗口 1：光学平面观测窗 -->
        <section id="win-planes" class="ios-window" aria-label="光学平面">
            <div class="ios-win-header" data-drag-handle="win-planes">
                <div class="ios-win-title">
                    <svg class="ios-win-grip" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.1"/><circle cx="11" cy="5" r="1.1"/><circle cx="5" cy="11" r="1.1"/><circle cx="11" cy="11" r="1.1"/></svg>
                    <span>光学平面</span>
                </div>
                <div class="flex items-center gap-1.5" data-no-drag>
                    <button id="btn-expand-planes" data-expand-win="win-planes" class="ios-icon-btn" title="放大 / 还原">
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
                        <div class="flex items-center justify-between mb-1.5 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90 truncate">
                                <span class="w-1.5 h-1.5 rounded-full bg-[#30d158] shrink-0"></span>物面
                            </span>
                            <span class="text-[10.5px] font-mono-num text-white/40">z=0</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-object" width="128" height="128" class="w-full h-full plane-canvas"></canvas>
                        </div>
                        <p id="object-caption" class="mt-1.5 text-[10.5px] text-white/50 truncate">正交网格</p>
                    </div>

                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1.5 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90 truncate">
                                <span class="w-1.5 h-1.5 rounded-full bg-[#ff9f0a] shrink-0"></span>频谱
                            </span>
                            <span class="text-[10.5px] font-mono-num text-white/40">z=2f</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-fourier" width="128" height="128" class="w-full h-full plane-canvas touch-none"></canvas>
                            <div id="paint-hint-badge" class="hidden absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-[#ff9f0a]/25 backdrop-blur-md text-[9.5px] text-amber-200 border border-[#ff9f0a]/50 pointer-events-none">涂抹</div>
                        </div>
                        <p id="fourier-caption" class="mt-1.5 text-[10.5px] font-mono-num text-white/50 truncate">fc 145 lp/mm</p>
                    </div>

                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1.5 px-0.5 gap-1">
                            <span class="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90 truncate">
                                <span class="w-1.5 h-1.5 rounded-full bg-[#bf5af2] shrink-0"></span>像面
                            </span>
                            <span id="energy-ratio" class="text-[10.5px] font-mono-num text-[#bf5af2] shrink-0">100%</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-image" width="128" height="128" class="w-full h-full plane-canvas"></canvas>
                            <button id="btn-cmos-view" class="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-black/65 hover:bg-black/85 backdrop-blur-md text-[9.5px] text-[#64d2ff] border border-[#64d2ff]/40 transition cursor-pointer" title="切换靶面框与 CMOS 实际裁切">靶面框</button>
                        </div>
                        <p id="sensor-hud-badge" class="mt-1.5 text-[10.5px] font-mono-num text-white/50 truncate">IMX264 · 2/3"</p>
                    </div>
                </div>
            </div>
        </section>

        <!-- 浮动窗口 2：控制台（实验 / 光路） -->
        <aside id="win-controls" class="ios-window" aria-label="控制台">
            <div class="ios-win-header" data-drag-handle="win-controls">
                <div class="ios-win-title">
                    <svg class="ios-win-grip" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.1"/><circle cx="11" cy="5" r="1.1"/><circle cx="5" cy="11" r="1.1"/><circle cx="11" cy="11" r="1.1"/></svg>
                    <span>控制台</span>
                </div>
                <div class="flex items-center gap-1.5" data-no-drag>
                    <button data-collapse-win="win-controls" class="ios-icon-btn" title="收起 / 展开">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14"/></svg>
                    </button>
                    <button data-close-win="win-controls" class="ios-icon-btn" title="关闭">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
            </div>

            <div class="ios-win-body flex flex-col gap-3">
                <div class="ios-segmented" role="tablist" aria-label="控制分页">
                    <button data-tab="experiment" role="tab" class="ios-seg-btn is-active">实验</button>
                    <button data-tab="optics" role="tab" class="ios-seg-btn">光路</button>
                </div>

                <!-- 分页 1：实验 -->
                <div id="tab-experiment" class="flex flex-col gap-3">
                    <div>
                        <div class="flex items-center justify-between px-1 pb-1.5">
                            <span class="text-[11px] font-medium text-white/45">输入样本</span>
                            <label class="cursor-pointer text-[11.5px] font-medium text-[#0a84ff] hover:text-[#409cff] transition">
                                上传
                                <input id="input-upload" type="file" accept="image/*" class="hidden" />
                            </label>
                        </div>
                        <div class="grid grid-cols-3 gap-1.5">${patternButtons}</div>
                    </div>

                    <div>
                        <div class="ios-section-label">空间滤波</div>
                        <select id="filter-type" class="ios-select">
                            <option value="lowpass" selected>低通 · 圆孔光阑</option>
                            <option value="highpass">高通 · 中心挡板</option>
                            <option value="bandpass">带通 · 环形光阑</option>
                            <option value="hslit">水平狭缝</option>
                            <option value="vslit">垂直狭缝</option>
                            <option value="rotSlit">旋转狭缝</option>
                            <option value="allpass">全通</option>
                            <option value="custom">手绘掩模</option>
                        </select>
                    </div>

                    <div id="filter-sliders-group" class="ios-group ios-group-pad flex flex-col gap-3">
                        <div id="ctrl-radius" class="flex flex-col gap-2">
                            <div class="flex justify-between text-[12px]">
                                <span id="lbl-radius" class="text-white/80">截止半径</span>
                                <span id="val-radius" class="font-mono-num text-[#ff9f0a] font-medium">18 px</span>
                            </div>
                            <input id="slider-radius" type="range" min="2" max="62" step="1" value="18" style="--slider-accent: #ff9f0a;" class="ios-slider" />
                        </div>

                        <div id="ctrl-inner-radius" class="hidden flex-col gap-2">
                            <div class="flex justify-between text-[12px]">
                                <span class="text-white/80">内环半径</span>
                                <span id="val-inner-radius" class="font-mono-num text-[#ff9f0a] font-medium">8 px</span>
                            </div>
                            <input id="slider-inner-radius" type="range" min="1" max="50" step="1" value="8" style="--slider-accent: #ff9f0a;" class="ios-slider" />
                        </div>

                        <div id="ctrl-angle" class="hidden flex-col gap-2">
                            <div class="flex justify-between text-[12px]">
                                <span class="text-white/80">旋转角度</span>
                                <span id="val-angle" class="font-mono-num text-[#ff9f0a] font-medium">45°</span>
                            </div>
                            <input id="slider-angle" type="range" min="0" max="180" step="1" value="45" style="--slider-accent: #ff9f0a;" class="ios-slider" />
                        </div>
                    </div>

                    <div id="ctrl-custom-paint" class="hidden flex-col gap-2.5 ios-group ios-group-pad">
                        <div class="grid grid-cols-2 gap-1.5">
                            <button id="btn-paint-block" data-paint="block" class="py-1.5 rounded-[9px] text-[12px] font-medium bg-[#ff453a]/25 text-[#ff6961] border border-[#ff453a]/60 transition cursor-pointer">遮挡</button>
                            <button id="btn-paint-pass" data-paint="pass" class="py-1.5 rounded-[9px] text-[12px] font-medium bg-white/8 text-white/70 border border-white/10 transition cursor-pointer">透光</button>
                        </div>
                        <div class="flex flex-col gap-1.5">
                            <div class="flex justify-between text-[11.5px] text-white/65">
                                <span>画笔</span>
                                <span id="val-brush" class="font-mono-num text-[#ff9f0a]">6 px</span>
                            </div>
                            <input id="slider-brush" type="range" min="2" max="16" step="1" value="6" style="--slider-accent: #ff9f0a;" class="ios-slider" />
                        </div>
                        <div class="grid grid-cols-3 gap-1.5">
                            <button data-mask-reset="1" class="py-1.5 rounded-[9px] text-[11px] bg-white/10 hover:bg-white/16 text-white/85 transition cursor-pointer">全通</button>
                            <button data-mask-reset="0" class="py-1.5 rounded-[9px] text-[11px] bg-white/10 hover:bg-white/16 text-white/85 transition cursor-pointer">全阻</button>
                            <button id="btn-paint-expand" class="py-1.5 rounded-[9px] text-[11px] bg-[#0a84ff]/25 hover:bg-[#0a84ff]/35 text-[#64d2ff] transition cursor-pointer">放大</button>
                        </div>
                    </div>
                </div>

                <!-- 分页 2：光路 -->
                <div id="tab-optics" class="hidden flex-col gap-3">
                    <div>
                        <div class="ios-section-label">波长 λ</div>
                        <div class="grid grid-cols-4 gap-1.5">
                            <button data-wl="red" class="wl-btn is-active"><span class="w-1.5 h-1.5 rounded-full bg-[#ff453a]"></span>633</button>
                            <button data-wl="green" class="wl-btn"><span class="w-1.5 h-1.5 rounded-full bg-[#30d158]"></span>532</button>
                            <button data-wl="blue" class="wl-btn"><span class="w-1.5 h-1.5 rounded-full bg-[#0a84ff]"></span>450</button>
                            <button data-wl="gray" class="wl-btn"><span class="w-1.5 h-1.5 rounded-full bg-white/80"></span>灰度</button>
                        </div>
                    </div>

                    <div>
                        <div class="ios-section-label">透镜口径</div>
                        <div class="grid grid-cols-2 gap-2">
                            <button data-lens="1" class="lens-btn ios-tile is-active">
                                <div class="text-[12.5px] font-semibold">Ø1"</div>
                                <div class="text-[10px] text-white/45 font-mono-num mt-0.5">EO #49-361</div>
                            </button>
                            <button data-lens="2" class="lens-btn ios-tile">
                                <div class="text-[12.5px] font-semibold">Ø2"</div>
                                <div class="text-[10px] text-white/45 font-mono-num mt-0.5">EO #49-391</div>
                            </button>
                        </div>
                    </div>

                    <div class="ios-group ios-group-pad flex flex-col gap-2">
                        <div class="flex justify-between text-[12px]">
                            <span class="text-white/80">焦距 f</span>
                            <span id="val-focal" class="font-mono-num text-[#0a84ff] font-medium">125 mm</span>
                        </div>
                        <input id="slider-focal" type="range" min="75" max="200" step="25" value="125" style="--slider-accent: #0a84ff;" class="ios-slider" />
                    </div>

                    <div>
                        <div class="ios-section-label">探测器</div>
                        <select id="detector-type" class="ios-select">
                            <option value="im264" selected>FLIR IMX264 · 2/3" CMOS</option>
                            <option value="cs165">EO Compact · 1/2.9" CMOS</option>
                            <option value="scmos1">ORCA-Flash4.0 sCMOS</option>
                            <option value="screen">EO #58-509 陶瓷对准靶</option>
                        </select>
                    </div>

                    <div class="ios-group">
                        <label class="ios-row cursor-pointer">
                            <span>孔径截止 (NA/λ)</span>
                            <span class="ios-switch"><input id="chk-lens-aperture" data-bench-flag="enableLensAperture" type="checkbox" checked /><span class="ios-switch-track"></span></span>
                        </label>
                        <label class="ios-row cursor-pointer">
                            <span>倒立实像</span>
                            <span class="ios-switch"><input id="chk-invert" data-bench-flag="physicalInvert" type="checkbox" checked /><span class="ios-switch-track"></span></span>
                        </label>
                    </div>
                </div>
            </div>
        </aside>

        <!-- 右下角：相机视角胶囊坞 -->
        <div id="camera-dock" class="ios-pill px-1.5 h-10 flex items-center gap-0.5">
            <button data-cam="iso" class="cam-btn ios-bar-btn is-active">等轴测</button>
            <button data-cam="top" class="cam-btn ios-bar-btn">俯视</button>
            <button data-cam="side" class="cam-btn ios-bar-btn">侧视</button>
            <button data-cam="fourier" class="cam-btn ios-bar-btn">频谱</button>
            <button data-cam="image" data-focus="image" class="cam-btn ios-bar-btn">CMOS</button>
        </div>

        <!-- 浮动窗口 3：物理原理（非模态、可拖拽、不遮罩主界面） -->
        <section id="win-theory" class="ios-window is-hidden" aria-label="4F 物理原理">
            <div class="ios-win-header" data-drag-handle="win-theory">
                <div class="ios-win-title">
                    <svg class="ios-win-grip" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.1"/><circle cx="11" cy="5" r="1.1"/><circle cx="5" cy="11" r="1.1"/><circle cx="11" cy="11" r="1.1"/></svg>
                    <span>物理原理</span>
                </div>
                <div class="flex items-center gap-1.5" data-no-drag>
                    <button data-collapse-win="win-theory" class="ios-icon-btn" title="收起 / 展开">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14"/></svg>
                    </button>
                    <button data-close-win="win-theory" class="ios-icon-btn" title="关闭">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
            </div>
            <div class="ios-win-body space-y-2.5 text-[12.5px] text-white/75 leading-relaxed">
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">1. 4F 几何结构</div>
                    两片焦距为 <span class="font-mono-num text-white">f</span> 的透镜 <span class="font-mono-num text-white">L₁ / L₂</span> 共轴排列：物面 <span class="font-mono-num text-[#30d158]">z=0</span>、<span class="font-mono-num text-[#64d2ff]">L₁</span> <span class="font-mono-num">z=f</span>、频谱面 <span class="font-mono-num text-[#ff9f0a]">z=2f</span>、<span class="font-mono-num text-[#64d2ff]">L₂</span> <span class="font-mono-num">z=3f</span>、像面 <span class="font-mono-num text-[#bf5af2]">z=4f</span>。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">2. 二维光学傅里叶变换</div>
                    单色准直平面波照明下，<span class="font-mono-num text-white">L₁</span> 在后焦面 (<span class="font-mono-num">z=2f</span>) 形成空间频谱 <span class="font-mono-num">G(u,v) = ℱ{g(x,y)}</span>，满足 <span class="font-mono-num">u = x_f/(λf)</span>。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">3. 空间滤波与倒立实像</div>
                    频谱面乘以滤波器 <span class="font-mono-num">H(u,v)</span> 后经 <span class="font-mono-num text-white">L₂</span> 再次变换，在 <span class="font-mono-num">z=4f</span> 处得到倒立实像 <span class="font-mono-num">g_out(x,y) ∝ (g*h)(-x,-y)</span>。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">4. 数值孔径与截止频率</div>
                    透镜通光孔径决定 <span class="font-mono-num">NA ≈ CA/(2f)</span> 与相干截止频率 <span class="font-mono-num">fc = NA/λ</span>；波长越短或口径越大，高频分辨率越高。
                </div>
            </div>
        </section>

        <!-- 浮动窗口 4：标准件清单 BOM（非模态、可拖拽、不遮罩主界面） -->
        <section id="win-bom" class="ios-window is-hidden" aria-label="标准光机件清单">
            <div class="ios-win-header" data-drag-handle="win-bom">
                <div class="ios-win-title">
                    <svg class="ios-win-grip" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.1"/><circle cx="11" cy="5" r="1.1"/><circle cx="5" cy="11" r="1.1"/><circle cx="11" cy="11" r="1.1"/></svg>
                    <span>标准件清单 (BOM)</span>
                </div>
                <div class="flex items-center gap-1.5" data-no-drag>
                    <button data-collapse-win="win-bom" class="ios-icon-btn" title="收起 / 展开">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14"/></svg>
                    </button>
                    <button data-close-win="win-bom" class="ios-icon-btn" title="关闭">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </button>
                </div>
            </div>
            <div class="ios-win-body">
                <div class="ios-group overflow-x-auto">
                    <table class="w-full text-left text-[11.5px] border-collapse">
                        <thead>
                            <tr class="border-b border-white/10 text-white/45">
                                <th class="py-2 px-2.5 font-medium whitespace-nowrap">单元</th>
                                <th class="py-2 px-2.5 font-medium whitespace-nowrap">型号</th>
                                <th class="py-2 px-2.5 font-medium">规格</th>
                                <th class="py-2 px-2.5 text-right font-medium whitespace-nowrap">定位</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-white/8">
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-white whitespace-nowrap">隔振平台</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">T1560M</td>
                                <td class="py-2 px-2.5 text-white/60">1500×600×110mm M6×25 蜂窝平台 · 台高 900mm</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="table" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-white whitespace-nowrap">导轨接杆</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #54-404 + #4669</td>
                                <td class="py-2 px-2.5 text-white/60">TECHSPEC 燕尾导轨、夹紧滑块、3 点支座与 Ø12.7mm 接杆</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="rail" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#ff6961] whitespace-nowrap">激光光源</td>
                                <td id="bom-laser-model" class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #62-717 + #55-577</td>
                                <td id="bom-laser-desc" class="py-2 px-2.5 text-white/60">He-Ne Ø31.6×177.8mm + Arcturus 5X 扩束镜 + #11-386 电源</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="laser" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#30d158] whitespace-nowrap">物面支架</td>
                                <td id="bom-object-model" class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #64-561 + Target</td>
                                <td id="bom-object-desc" class="py-2 px-2.5 text-white/60">Ø1" TECHSPEC 固定镜座 (Delrin 缓冲环) + 载玻片靶</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="object" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#64d2ff] whitespace-nowrap">透镜 L₁/L₂</td>
                                <td id="bom-lens-model" class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #64-561 + #49-361</td>
                                <td id="bom-lens-desc" class="py-2 px-2.5 text-white/60">Ø1" 消色差双胶合透镜 + CNC 固定镜座 (OD 45mm)</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="lens1" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#ff9f0a] whitespace-nowrap">频谱滤波</td>
                                <td id="bom-fourier-model" class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO TECHSPEC XY-25</td>
                                <td id="bom-fourier-desc" class="py-2 px-2.5 text-white/60">Ø1" 圆形 XY 精密平移座 (OD 64mm) + 虹膜光阑</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="fourier" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#bf5af2] whitespace-nowrap">探测器</td>
                                <td id="bom-detector-model" class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">FLIR Blackfly S IMX264</td>
                                <td id="bom-detector-desc" class="py-2 px-2.5 text-white/60">29×29×30mm 工业 CMOS (Sony IMX264 · 8.45×7.07mm · 3.45μm)</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="image" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    `;
}

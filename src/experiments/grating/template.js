/**
 * 光栅光谱仪与色散测量浮动 UI 模板（iOS Spatial Dark Glass 非模态工作台）
 */

export function buildGratingMarkup() {
    return `
        <!-- 左上角：iOS 灵动状态胶囊 -->
        <header class="fixed top-4 left-4 z-30 flex items-center gap-2 max-w-[calc(100vw-32px)] pointer-events-none">
            <div class="ios-pill px-3.5 h-10 flex items-center gap-2.5 pointer-events-auto max-w-full overflow-hidden">
                <div class="w-6 h-6 rounded-[7px] bg-gradient-to-b from-white/20 to-white/5 border border-white/20 flex items-center justify-center shrink-0">
                    <svg class="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
                        <path d="M4 12h6l8-6M10 12h10M10 12l8 6"/>
                    </svg>
                </div>
                <div id="exp-switcher-slot" class="flex items-center">
                    <h1 class="text-[13px] font-semibold tracking-tight text-white whitespace-nowrap">光栅光谱仪</h1>
                </div>
                <span class="ios-bar-sep"></span>
                <div class="flex items-center gap-2 text-[11.5px] font-mono-num text-white/80 whitespace-nowrap overflow-hidden">
                    <span id="hud-grooves" class="text-white font-medium">600 lp/mm</span>
                    <span class="text-white/25 hidden xl:inline">·</span>
                    <span id="hud-disp" class="text-[#30d158] hidden xl:inline">Dθ 0.61 mrad/nm</span>
                    <span class="text-white/25 hidden sm:inline">·</span>
                    <span id="hud-res" class="text-[#64d2ff] hidden sm:inline">R 3600</span>
                </div>
            </div>
        </header>

        <!-- 浮动窗口 1：线阵彩色光谱屏 · 多级次衍射角分布双联观测窗 -->
        <section id="win-planes" class="ios-window" aria-label="光栅光谱观测">
            <div class="ios-win-header" data-drag-handle="win-planes">
                <div class="ios-win-title">
                    <svg class="ios-win-grip" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.1"/><circle cx="11" cy="5" r="1.1"/><circle cx="5" cy="11" r="1.1"/><circle cx="11" cy="11" r="1.1"/></svg>
                    <span>光谱色散分析</span>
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
                <div class="grid grid-cols-2 gap-2.5">
                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1.5 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90 truncate">
                                <span class="w-1.5 h-1.5 rounded-full bg-[#30d158] shrink-0"></span>S11639 线阵谱线
                            </span>
                            <span id="readout-span-short" class="text-[10.5px] font-mono-num text-[#30d158] shrink-0">Δθ 6.4°</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-grating-spec" width="220" height="128" class="w-full h-full block"></canvas>
                        </div>
                        <p id="caption-spec" class="mt-1.5 text-[10.5px] font-mono-num text-white/55 truncate">EO #15-776 · d 1.67μm</p>
                    </div>

                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1.5 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90 truncate">
                                <span class="w-1.5 h-1.5 rounded-full bg-[#0a84ff] shrink-0"></span>多级次角分布
                            </span>
                            <span id="readout-r-short" class="text-[10.5px] font-mono-num text-[#64d2ff] shrink-0">R 3600</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-grating-angle" width="220" height="128" class="w-full h-full block"></canvas>
                        </div>
                        <p id="caption-angle" class="mt-1.5 text-[10.5px] font-mono-num text-white/55 truncate">θi 26° · m=0,±1,+2</p>
                    </div>
                </div>
            </div>
        </section>

        <!-- 浮动窗口 2：控制台 -->
        <aside id="win-controls" class="ios-window" aria-label="控制台">
            <div class="ios-win-header" data-drag-handle="win-controls">
                <div class="ios-win-title">
                    <svg class="ios-win-grip" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.1"/><circle cx="11" cy="5" r="1.1"/><circle cx="5" cy="11" r="1.1"/><circle cx="11" cy="11" r="1.1"/></svg>
                    <span>控制台</span>
                </div>
                <div class="flex items-center gap-1.5" data-no-drag>
                    <button data-collapse-win="win-controls" class="ios-icon-btn" title="收起 / 展开"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14"/></svg></button>
                    <button data-close-win="win-controls" class="ios-icon-btn" title="关闭"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
                </div>
            </div>
            <div class="ios-win-body flex flex-col gap-3">
                <div>
                    <div class="ios-section-label">光源光谱预设</div>
                    <div class="grid grid-cols-3 gap-1.5">
                        <button data-src="rgb" class="preset-btn ios-tile is-active text-center py-2 text-[11px] font-medium">RGB 三基色</button>
                        <button data-src="mercury" class="preset-btn ios-tile text-center py-2 text-[11px] font-medium">汞灯 (Hg)</button>
                        <button data-src="hydrogen" class="preset-btn ios-tile text-center py-2 text-[11px] font-medium">氢巴尔末</button>
                    </div>
                </div>

                <div>
                    <div class="ios-section-label">EO 刻划光栅密度</div>
                    <div class="grid grid-cols-3 gap-1.5">
                        <button data-grating="g300" class="gr-btn ios-tile text-center py-2 text-[11px] font-mono-num font-medium">300/mm</button>
                        <button data-grating="g600" class="gr-btn ios-tile is-active text-center py-2 text-[11px] font-mono-num font-medium">600/mm</button>
                        <button data-grating="g1200" class="gr-btn ios-tile text-center py-2 text-[11px] font-mono-num font-medium">1200/mm</button>
                    </div>
                </div>

                <div class="ios-group ios-group-pad flex flex-col gap-2">
                    <div class="flex justify-between text-[12px]">
                        <span class="text-[#64d2ff] font-medium">光栅入射角 θi</span>
                        <span id="val-inc" class="font-mono-num text-[#64d2ff] font-medium">26°</span>
                    </div>
                    <input id="slider-inc" type="range" min="8" max="52" step="1" value="26" style="--slider-accent: #0a84ff;" class="ios-slider" />
                </div>
            </div>
        </aside>

        <!-- 右下角：相机视角胶囊坞 -->
        <div id="camera-dock" class="ios-pill px-1.5 h-10 flex items-center gap-0.5">
            <button data-cam="iso" class="cam-btn ios-bar-btn is-active">等轴测</button>
            <button data-cam="top" class="cam-btn ios-bar-btn">俯视</button>
            <button data-cam="grating" class="cam-btn ios-bar-btn">光栅</button>
        </div>

        <!-- 浮动窗口 3：物理原理（非模态） -->
        <section id="win-theory" class="ios-window is-hidden" aria-label="光栅光谱仪原理">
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
                    <div class="text-white font-medium mb-1">1. 反射光栅方程 (Grating Equation)</div>
                    复色平行光以入射角 <span class="font-mono-num">θi</span> 射向刻线周期为 <span class="font-mono-num">d</span> 的反射光栅，第 <span class="font-mono-num">m</span> 级主极大衍射角满足 <span class="font-mono-num text-[#30d158]">d(sin θi + sin θm) = mλ</span>。0 级无色散，长波红光在非零级偏折角更大。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">2. 角色散率与色分辨本领</div>
                    角色散率 <span class="font-mono-num text-[#64d2ff]">Dθ = m / (d cos θm)</span>，提高刻线密度（如 <span class="font-mono-num">600 → 1200 lp/mm</span>）显著拉开谱线间距；理论分辨本领 <span class="font-mono-num">R = λ/Δλ = |m|N</span> 仅取决于级次与照明刻槽总数。
                </div>
            </div>
        </section>

        <!-- 浮动窗口 4：标准件清单 BOM（非模态） -->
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
                                <th class="py-2 px-2.5 font-medium whitespace-nowrap">单元</th>
                                <th class="py-2 px-2.5 font-medium whitespace-nowrap">型号</th>
                                <th class="py-2 px-2.5 font-medium">真实尺寸规格</th>
                                <th class="py-2 px-2.5 text-right font-medium whitespace-nowrap">定位</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-white/8">
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-white whitespace-nowrap">复色光源</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #62-717 + #55-577</td>
                                <td class="py-2 px-2.5 text-white/60">多波长准直光源组件（RGB / Hg / H 特征谱线，桌面直装）</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="laser" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#30d158] whitespace-nowrap">反射闪耀光栅</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #15-776 / #37-137</td>
                                <td class="py-2 px-2.5 text-white/60">Richardson Gratings™ 25.0×25.0×6.0mm (600/1200 lp/mm) + Thorlabs PR01/M</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="grating" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#bf5af2] whitespace-nowrap">线阵光谱仪</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">Hamamatsu S11639-01</td>
                                <td class="py-2 px-2.5 text-white/60">2048 像元线阵 CMOS (14×200μm, 28.672mm) + 实时色散谱线屏</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="detector" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    `;
}

/**
 * 布儒斯特角与菲涅耳反射浮动 UI 模板（iOS Spatial Dark Glass 非模态工作台）
 */

export function buildBrewsterMarkup() {
    return `
        <!-- 左上角：iOS 灵动状态胶囊 -->
        <header class="fixed top-4 left-4 z-30 flex items-center gap-2 max-w-[calc(100vw-32px)] pointer-events-none">
            <div class="ios-pill px-3.5 h-10 flex items-center gap-2.5 pointer-events-auto max-w-full overflow-hidden">
                <div class="w-6 h-6 rounded-[7px] bg-gradient-to-b from-white/20 to-white/5 border border-white/20 flex items-center justify-center shrink-0">
                    <svg class="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
                        <path d="M12 3v18M4 6l8 6-8 6M12 12l8 4"/>
                    </svg>
                </div>
                <div id="exp-switcher-slot" class="flex items-center">
                    <h1 class="text-[13px] font-semibold tracking-tight text-white whitespace-nowrap">布儒斯特角</h1>
                </div>
                <span class="ios-bar-sep"></span>
                <div class="flex items-center gap-2 text-[11.5px] font-mono-num text-white/80 whitespace-nowrap overflow-hidden">
                    <span class="flex items-center gap-1.5">
                        <span id="hud-wl-dot" class="w-2 h-2 rounded-full bg-[#ff453a] shrink-0"></span>
                        <span id="hud-refl" class="text-white font-medium">R 0.00%</span>
                    </span>
                    <span class="text-white/25 hidden xl:inline">·</span>
                    <span id="hud-brewster" class="text-[#30d158] hidden xl:inline">θB 56.6°</span>
                    <span class="text-white/25 hidden sm:inline">·</span>
                    <span id="hud-pol" class="text-[#ff9f0a] hidden sm:inline">p 偏振</span>
                </div>
            </div>
        </header>

        <!-- 浮动窗口 1：菲涅耳反射率曲线 · 界面光路双联观测窗 -->
        <section id="win-planes" class="ios-window" aria-label="菲涅耳反射观测">
            <div class="ios-win-header" data-drag-handle="win-planes">
                <div class="ios-win-title">
                    <svg class="ios-win-grip" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.1"/><circle cx="11" cy="5" r="1.1"/><circle cx="5" cy="11" r="1.1"/><circle cx="11" cy="11" r="1.1"/></svg>
                    <span>菲涅耳界面分析</span>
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
                                <span class="w-1.5 h-1.5 rounded-full bg-[#ff9f0a] shrink-0"></span>反射率 R(θi)
                            </span>
                            <span id="readout-r-short" class="text-[10.5px] font-mono-num text-[#30d158] shrink-0">0.0%</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-fresnel" width="160" height="128" class="w-full h-full block"></canvas>
                        </div>
                        <p id="caption-fresnel" class="mt-1.5 text-[10.5px] font-mono-num text-white/55 truncate">Rs 15.2% · Rp 0.0%</p>
                    </div>

                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1.5 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90 truncate">
                                <span class="w-1.5 h-1.5 rounded-full bg-[#0a84ff] shrink-0"></span>界面反射/折射
                            </span>
                            <span id="readout-t-short" class="text-[10.5px] font-mono-num text-[#64d2ff] shrink-0">T 100%</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-interface" width="160" height="128" class="w-full h-full block"></canvas>
                        </div>
                        <p id="caption-interface" class="mt-1.5 text-[10.5px] font-mono-num text-white/55 truncate">θi 56.6° · θt 33.4°</p>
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
                    <div class="ios-section-label">经典实验预设</div>
                    <div class="grid grid-cols-2 gap-1.5">
                        <button data-preset="brewsterP" class="preset-btn ios-tile is-active text-center py-2 text-[11.5px] font-medium">布儒斯特消光 (p)</button>
                        <button data-preset="brewsterS" class="preset-btn ios-tile text-center py-2 text-[11.5px] font-medium">同角度 s 偏振反射</button>
                        <button data-preset="grazing" class="preset-btn ios-tile text-center py-2 text-[11.5px] font-medium">掠入射强反射</button>
                        <button data-preset="highIndex" class="preset-btn ios-tile text-center py-2 text-[11.5px] font-medium">N-SF11 高折 θB</button>
                    </div>
                </div>

                <div>
                    <div class="ios-section-label">光学介质样品</div>
                    <select id="sel-material" class="ios-select">
                        <option value="fusedSilica">熔融石英 UVFS (n = 1.457, θB = 55.5°)</option>
                        <option value="nbk7" selected>N-BK7 光学玻璃 (n = 1.515, θB = 56.6°)</option>
                        <option value="nsf11">N-SF11 高折玻璃 (n = 1.779, θB = 60.7°)</option>
                        <option value="zns">高折红外晶体 (n = 2.400, θB = 67.4°)</option>
                    </select>
                </div>

                <div class="ios-group ios-group-pad flex flex-col gap-3">
                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-[12px]">
                            <span class="text-[#30d158] font-medium">入射角 θi</span>
                            <span id="val-theta" class="font-mono-num text-[#30d158] font-medium">56.6°</span>
                        </div>
                        <input id="slider-theta" type="range" min="150" max="820" step="1" value="566" style="--slider-accent: #30d158;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-[12px]">
                            <span class="text-[#ff9f0a] font-medium">起偏器角 (0°=s, 90°=p)</span>
                            <span id="val-pol" class="font-mono-num text-[#ff9f0a] font-medium">90° (p)</span>
                        </div>
                        <input id="slider-pol" type="range" min="0" max="90" step="1" value="90" style="--slider-accent: #ff9f0a;" class="ios-slider" />
                    </div>
                </div>
            </div>
        </aside>

        <!-- 右下角：相机视角胶囊坞 -->
        <div id="camera-dock" class="ios-pill px-1.5 h-10 flex items-center gap-0.5">
            <button data-cam="iso" class="cam-btn ios-bar-btn is-active">等轴测</button>
            <button data-cam="top" class="cam-btn ios-bar-btn">俯视</button>
            <button data-cam="stage" class="cam-btn ios-bar-btn">测角台</button>
        </div>

        <!-- 浮动窗口 3：物理原理（非模态） -->
        <section id="win-theory" class="ios-window is-hidden" aria-label="布儒斯特角原理">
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
                    <div class="text-white font-medium mb-1">1. 布儒斯特定律 (Brewster's Law)</div>
                    当入射角满足 <span class="font-mono-num text-[#30d158]">tan θB = n₂ / n₁</span> 时，反射光与折射光严格正交（<span class="font-mono-num">θB + θt = 90°</span>），介质内电偶极子沿反射方向无辐射分量，导致 <span class="font-mono-num text-[#ff9f0a]">p 偏振反射率 Rp = 0</span>。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">2. 菲涅耳公式 (Fresnel Equations)</div>
                    垂直入射面振动的 <span class="font-mono-num text-[#64d2ff]">s 偏振</span> 反射率随入射角单调递增；掠入射（<span class="font-mono-num">θi → 90°</span>）时 s 与 p 偏振反射率均趋近 <span class="font-mono-num">100%</span>。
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
                                <td class="py-2 px-2.5 font-medium text-[#ff6961] whitespace-nowrap">激光光源</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #62-717 + #55-577</td>
                                <td class="py-2 px-2.5 text-white/60">He-Ne 632.8nm Ø31.6×177.8mm + 5X 扩束镜（桌面直装）</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="laser" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#30d158] whitespace-nowrap">起偏器 P₁</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #55-010 + LPVISE</td>
                                <td class="py-2 px-2.5 text-white/60">Ø25.4mm 360° 刻度旋转座，连续切换 s/p 线偏振</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="polarizer" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#64d2ff] whitespace-nowrap">测角转台与样品</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">Thorlabs PR01/M + EO #36-995</td>
                                <td class="py-2 px-2.5 text-white/60">Ø68.6×25.3mm 精密测角台 (底座 69.9×88.9mm) + λ/4 N-BK7 光学平板</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="stage" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#bf5af2] whitespace-nowrap">反射功率探头</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">Thorlabs S120C</td>
                                <td class="py-2 px-2.5 text-white/60">Ø30.5×12.7mm 硅光电探头，2θi 同步自动追踪反射光</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="probe" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    `;
}

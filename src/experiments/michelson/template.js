/**
 * 迈克尔逊干涉仪浮动 UI 模板（iOS Spatial Dark Glass 非模态工作台）
 */

export function buildMichelsonMarkup() {
    return `
        <!-- 左上角：iOS 灵动状态胶囊 -->
        <header class="fixed top-4 left-4 z-30 flex items-center gap-2 max-w-[calc(100vw-32px)] pointer-events-none">
            <div class="ios-pill px-3.5 h-10 flex items-center gap-2.5 pointer-events-auto max-w-full overflow-hidden">
                <div class="w-6 h-6 rounded-[7px] bg-gradient-to-b from-white/20 to-white/5 border border-white/20 flex items-center justify-center shrink-0">
                    <svg class="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
                        <rect x="8" y="8" width="8" height="8" rx="1"/>
                        <path d="M9 15l6-6M2 12h6M16 12h6M12 2v6M12 16v6"/>
                    </svg>
                </div>
                <div id="exp-switcher-slot" class="flex items-center">
                    <h1 class="text-[13px] font-semibold tracking-tight text-white whitespace-nowrap">迈克尔逊</h1>
                </div>
                <span class="ios-bar-sep"></span>
                <div class="flex items-center gap-2 text-[11.5px] font-mono-num text-white/80 whitespace-nowrap overflow-hidden">
                    <span class="flex items-center gap-1.5">
                        <span id="hud-src-dot" class="w-2 h-2 rounded-full bg-[#ff453a] shadow-[0_0_8px_#ff453a] shrink-0"></span>
                        <span id="hud-src-label" class="text-white font-medium">632.8 nm</span>
                    </span>
                    <span class="text-white/25 hidden xl:inline">·</span>
                    <span id="hud-opd" class="text-white/80 hidden xl:inline">OPD +500 μm</span>
                    <span class="text-white/25 hidden sm:inline">·</span>
                    <span id="hud-regime" class="text-[#64d2ff] hidden sm:inline">等倾圆环</span>
                </div>
            </div>
        </header>

        <!-- 浮动窗口 1：干涉条纹与光强剖面观测窗 -->
        <section id="win-planes" class="ios-window" aria-label="干涉观测窗">
            <div class="ios-win-header" data-drag-handle="win-planes">
                <div class="ios-win-title">
                    <svg class="ios-win-grip" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.1"/><circle cx="11" cy="5" r="1.1"/><circle cx="5" cy="11" r="1.1"/><circle cx="11" cy="11" r="1.1"/></svg>
                    <span>干涉观测</span>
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
                <div class="grid grid-cols-2 gap-3">
                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1.5 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90">
                                <span class="w-1.5 h-1.5 rounded-full bg-[#bf5af2]"></span>干涉条纹
                            </span>
                            <span id="readout-shift" class="text-[10.5px] font-mono-num text-[#64d2ff]">ΔN 0.00 级</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-fringe" width="160" height="160" class="w-full h-full block"></canvas>
                        </div>
                    </div>

                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1.5 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90">
                                <span class="w-1.5 h-1.5 rounded-full bg-[#30d158]"></span>水平剖面 I(x)
                            </span>
                            <span id="readout-vis" class="text-[10.5px] font-mono-num text-[#30d158]">V 100%</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-profile" width="240" height="240" class="w-full h-full block"></canvas>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <!-- 浮动窗口 2：控制台（干涉 / 器件） -->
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
                <div>
                    <div class="ios-section-label">经典实验预设</div>
                    <div class="grid grid-cols-2 gap-1.5">
                        <button data-preset="inclination" class="preset-btn ios-tile is-active text-center py-2 text-[11.5px] font-medium">等倾圆环</button>
                        <button data-preset="thickness" class="preset-btn ios-tile text-center py-2 text-[11.5px] font-medium">等厚直纹</button>
                        <button data-preset="whitezero" class="preset-btn ios-tile text-center py-2 text-[11.5px] font-medium">白光零光程</button>
                        <button data-preset="sodiumbeat" class="preset-btn ios-tile text-center py-2 text-[11.5px] font-medium">钠双线拍频</button>
                    </div>
                </div>

                <div>
                    <div class="ios-section-label">光源光谱</div>
                    <div class="grid grid-cols-5 gap-1">
                        <button data-src="hene" class="src-btn ios-tile is-active text-center !px-1 !py-1.5 text-[10.5px]">633</button>
                        <button data-src="green" class="src-btn ios-tile text-center !px-1 !py-1.5 text-[10.5px]">532</button>
                        <button data-src="blue" class="src-btn ios-tile text-center !px-1 !py-1.5 text-[10.5px]">450</button>
                        <button data-src="sodium" class="src-btn ios-tile text-center !px-1 !py-1.5 text-[10.5px]">钠灯</button>
                        <button data-src="white" class="src-btn ios-tile text-center !px-1 !py-1.5 text-[10.5px]">白光</button>
                    </div>
                </div>

                <div class="ios-group ios-group-pad flex flex-col gap-3">
                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-[12px]">
                            <span class="text-white/80">动镜粗调 Δd</span>
                            <span id="val-coarse" class="font-mono-num text-[#0a84ff] font-medium">+0.250 mm</span>
                        </div>
                        <input id="slider-coarse" type="range" min="-1.00" max="1.00" step="0.005" value="0.25" style="--slider-accent: #0a84ff;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-[12px]">
                            <span class="text-white/80">纳米微调 (数条纹)</span>
                            <span id="val-fine" class="font-mono-num text-[#64d2ff] font-medium">0 nm</span>
                        </div>
                        <input id="slider-fine" type="range" min="-1500" max="1500" step="10" value="0" style="--slider-accent: #64d2ff;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-[12px]">
                            <span class="text-white/80">M₂ 水平偏摆 αx</span>
                            <span id="val-tiltx" class="font-mono-num text-[#ff9f0a] font-medium">0″</span>
                        </div>
                        <input id="slider-tiltx" type="range" min="-60" max="60" step="1" value="0" style="--slider-accent: #ff9f0a;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-[12px]">
                            <span class="text-white/80">M₂ 竖直俯仰 αy</span>
                            <span id="val-tilty" class="font-mono-num text-[#ff9f0a] font-medium">0″</span>
                        </div>
                        <input id="slider-tilty" type="range" min="-60" max="60" step="1" value="0" style="--slider-accent: #ff9f0a;" class="ios-slider" />
                    </div>
                </div>

                <div class="ios-group">
                    <label class="ios-row cursor-pointer">
                        <span>光程补偿板 (白光消色散)</span>
                        <span class="ios-switch"><input id="chk-comp" data-param-flag="compensatorOn" type="checkbox" checked /><span class="ios-switch-track"></span></span>
                    </label>
                    <label class="ios-row cursor-pointer">
                        <span>臂 1 气体折射率池</span>
                        <span class="ios-switch"><input id="chk-gas" data-param-flag="gasCellOn" type="checkbox" /><span class="ios-switch-track"></span></span>
                    </label>
                </div>

                <div id="ctrl-gas-slider" class="hidden ios-group ios-group-pad flex-col gap-1.5">
                    <div class="flex justify-between text-[12px]">
                        <span class="text-white/80">气室折射率 n (20mm)</span>
                        <span id="val-gas" class="font-mono-num text-[#30d158] font-medium">1.00000</span>
                    </div>
                    <input id="slider-gas" type="range" min="0" max="5.0" step="0.05" value="0" style="--slider-accent: #30d158;" class="ios-slider" />
                </div>
            </div>
        </aside>

        <!-- 右下角：相机视角胶囊坞 -->
        <div id="camera-dock" class="ios-pill px-1.5 h-10 flex items-center gap-0.5">
            <button data-cam="iso" class="cam-btn ios-bar-btn is-active">等轴测</button>
            <button data-cam="top" class="cam-btn ios-bar-btn">俯视</button>
            <button data-cam="bs" class="cam-btn ios-bar-btn">分束镜</button>
            <button data-cam="m2" class="cam-btn ios-bar-btn">动镜 M₂</button>
            <button data-cam="screen" class="cam-btn ios-bar-btn">观察屏</button>
        </div>

        <!-- 浮动窗口 3：物理原理（非模态） -->
        <section id="win-theory" class="ios-window is-hidden" aria-label="迈克尔逊干涉原理">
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
                    <div class="text-white font-medium mb-1">1. 分振幅干涉与光程差</div>
                    入射光经 50:50 分束棱镜分成两束，分别经固定镜 <span class="font-mono-num text-white">M₁</span> 与动镜 <span class="font-mono-num text-white">M₂</span> 反射合束，光程差 <span class="font-mono-num text-[#64d2ff]">OPD = 2d cosθ</span>。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">2. 等倾圆环 vs 等厚直纹</div>
                    两镜严格垂直 (<span class="font-mono-num">α=0</span>) 且 <span class="font-mono-num">d≠0</span> 时形成同心等倾圆环；当 <span class="font-mono-num">d≈0</span> 且存在微小倾角 <span class="font-mono-num">α</span> 时形成平行等厚直条纹。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">3. 条纹吞吐测波长 / 折射率</div>
                    动镜每平移 <span class="font-mono-num text-[#30d158]">λ/2</span>，中心条纹移动 1 级（<span class="font-mono-num">ΔN = 2Δd / λ</span>）；在臂 1 插入长为 <span class="font-mono-num">L</span> 的气室时，<span class="font-mono-num">ΔN = 2(n−1)L / λ</span>。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">4. 时间相干性与白光零光程</div>
                    单色性越差相干长度 <span class="font-mono-num">Lc</span> 越短：钠双线在 <span class="font-mono-num">d≈0.145mm</span> 处出现拍频消光；白光仅在 <span class="font-mono-num">OPD=0</span> 附近出现彩色条纹（需补偿板消除色散）。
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
                                <td class="py-2 px-2.5 font-medium text-[#ff6961] whitespace-nowrap">光源组件</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #62-717 + #55-577</td>
                                <td class="py-2 px-2.5 text-white/60">He-Ne Ø31.6×177.8mm + Arcturus 5X 扩束镜</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="laser" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#64d2ff] whitespace-nowrap">分束棱镜</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #49-005 + #36-415</td>
                                <td class="py-2 px-2.5 text-white/60">25.4×25.4×25.4mm 50:50 N-BK7 立方分束镜</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="bs" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-white whitespace-nowrap">固定镜 M₁</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #85-695 + CP</td>
                                <td class="py-2 px-2.5 text-white/60">Ø25.4mm 镀银镜架 (40×40mm) + 6mm 补偿板</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="m1" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#ff9f0a] whitespace-nowrap">动镜 M₂</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO 70mm Stage + #85-695</td>
                                <td class="py-2 px-2.5 text-white/60">70×70mm 交叉滚子平移台 (25.4mm行程 · 2μm精度)</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="m2" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#bf5af2] whitespace-nowrap">观察屏</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #58-509 Screen</td>
                                <td class="py-2 px-2.5 text-white/60">56×56mm 漫反射干涉条纹观察屏 (实时同步)</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="screen" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    `;
}

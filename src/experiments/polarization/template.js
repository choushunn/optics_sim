/**
 * 偏振光学与波片调制浮动 UI 模板（iOS Spatial Dark Glass 非模态工作台）
 */

export function buildPolarizationMarkup() {
    return `
        <!-- 左上角：iOS 灵动状态胶囊 -->
        <header class="fixed top-4 left-4 z-30 flex items-center gap-2 max-w-[calc(100vw-32px)] pointer-events-none">
            <div class="ios-pill px-3.5 h-10 flex items-center gap-2.5 pointer-events-auto max-w-full overflow-hidden">
                <div class="w-6 h-6 rounded-[7px] bg-gradient-to-b from-white/20 to-white/5 border border-white/20 flex items-center justify-center shrink-0">
                    <svg class="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
                        <path d="M2 12c2-7 4-7 6 0s4 7 6 0 4-7 6 0"/>
                        <circle cx="12" cy="12" r="9" opacity="0.35"/>
                    </svg>
                </div>
                <div id="exp-switcher-slot" class="flex items-center">
                    <h1 class="text-[13px] font-semibold tracking-tight text-white whitespace-nowrap">偏振与波片</h1>
                </div>
                <span class="ios-bar-sep"></span>
                <div class="flex items-center gap-2 text-[11.5px] font-mono-num text-white/80 whitespace-nowrap overflow-hidden">
                    <span class="flex items-center gap-1.5">
                        <span id="hud-wl-dot" class="w-2 h-2 rounded-full bg-[#ff453a] shadow-[0_0_8px_#ff453a] shrink-0"></span>
                        <span id="hud-state" class="text-white font-medium">右旋圆偏 (RCP)</span>
                    </span>
                    <span class="text-white/25 hidden xl:inline">·</span>
                    <span id="hud-power" class="text-[#30d158] hidden xl:inline">5.00 mW</span>
                    <span class="text-white/25 hidden sm:inline">·</span>
                    <span id="hud-trans" class="text-[#bf5af2] hidden sm:inline">T 50.0%</span>
                </div>
            </div>
        </header>

        <!-- 浮动窗口 1：偏振椭圆 · 邦加球 · 检偏曲线三联观测窗 -->
        <section id="win-planes" class="ios-window" aria-label="偏振态观测">
            <div class="ios-win-header" data-drag-handle="win-planes">
                <div class="ios-win-title">
                    <svg class="ios-win-grip" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.1"/><circle cx="11" cy="5" r="1.1"/><circle cx="5" cy="11" r="1.1"/><circle cx="11" cy="11" r="1.1"/></svg>
                    <span>偏振态分析</span>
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
                        <div class="flex items-center justify-between mb-1.5 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90 truncate">
                                <span class="w-1.5 h-1.5 rounded-full bg-[#0a84ff] shrink-0"></span>偏振椭圆
                            </span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-ellipse" width="160" height="160" class="w-full h-full block"></canvas>
                        </div>
                        <p id="caption-ellipse" class="mt-1.5 text-[10.5px] font-mono-num text-white/55 truncate">波片后态</p>
                    </div>

                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1.5 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90 truncate">
                                <span class="w-1.5 h-1.5 rounded-full bg-[#ff9f0a] shrink-0"></span>邦加球
                            </span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-poincare" width="160" height="160" class="w-full h-full block"></canvas>
                        </div>
                        <p id="caption-stokes" class="mt-1.5 text-[10.5px] font-mono-num text-white/55 truncate">S=(0,0,1)</p>
                    </div>

                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1.5 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90 truncate">
                                <span class="w-1.5 h-1.5 rounded-full bg-[#bf5af2] shrink-0"></span>检偏曲线
                            </span>
                            <span id="readout-power-short" class="text-[10.5px] font-mono-num text-[#30d158] shrink-0">5.0mW</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-malus" width="160" height="160" class="w-full h-full block"></canvas>
                        </div>
                        <p id="caption-malus" class="mt-1.5 text-[10.5px] font-mono-num text-white/55 truncate">P₂ 45°</p>
                    </div>
                </div>
            </div>
        </section>

        <!-- 浮动窗口 2：控制台（偏振 / 光路） -->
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
                        <button data-preset="circular" class="preset-btn ios-tile is-active text-center py-2 text-[11.5px] font-medium">λ/4 圆偏振</button>
                        <button data-preset="malus" class="preset-btn ios-tile text-center py-2 text-[11.5px] font-medium">马吕斯定律</button>
                        <button data-preset="hwpRot" class="preset-btn ios-tile text-center py-2 text-[11.5px] font-medium">λ/2 旋偏振</button>
                        <button data-preset="crossed" class="preset-btn ios-tile text-center py-2 text-[11.5px] font-medium">正交插入复明</button>
                    </div>
                </div>

                <div>
                    <div class="ios-section-label">激光波长 λ</div>
                    <div class="grid grid-cols-3 gap-1.5">
                        <button data-wl="red" class="wl-btn is-active"><span class="w-1.5 h-1.5 rounded-full bg-[#ff453a]"></span>633</button>
                        <button data-wl="green" class="wl-btn"><span class="w-1.5 h-1.5 rounded-full bg-[#30d158]"></span>532</button>
                        <button data-wl="blue" class="wl-btn"><span class="w-1.5 h-1.5 rounded-full bg-[#0a84ff]"></span>450</button>
                    </div>
                </div>

                <div class="ios-group ios-group-pad flex flex-col gap-3">
                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-[12px]">
                            <span class="text-[#30d158] font-medium">起偏器 P₁</span>
                            <span id="val-p1" class="font-mono-num text-[#30d158] font-medium">0°</span>
                        </div>
                        <input id="slider-p1" type="range" min="0" max="360" step="1" value="0" style="--slider-accent: #30d158;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <div class="flex items-center justify-between gap-2 text-[12px]">
                            <span class="text-[#64d2ff] font-medium shrink-0">波片 W₁</span>
                            <select id="sel-wp1" class="ios-select !py-1 !text-[11px] !w-[132px]">
                                <option value="qwp" selected>λ/4 波片 (π/2)</option>
                                <option value="hwp">λ/2 波片 (π)</option>
                                <option value="none">移除波片</option>
                            </select>
                            <span id="val-wp1" class="font-mono-num text-[#64d2ff] font-medium w-9 text-right">45°</span>
                        </div>
                        <input id="slider-wp1" type="range" min="0" max="360" step="1" value="45" style="--slider-accent: #0a84ff;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <div class="flex items-center justify-between gap-2 text-[12px]">
                            <span class="text-[#ff9f0a] font-medium shrink-0">波片 W₂</span>
                            <select id="sel-wp2" class="ios-select !py-1 !text-[11px] !w-[132px]">
                                <option value="none" selected>移除波片</option>
                                <option value="qwp">λ/4 波片 (π/2)</option>
                                <option value="hwp">λ/2 波片 (π)</option>
                            </select>
                            <span id="val-wp2" class="font-mono-num text-[#ff9f0a] font-medium w-9 text-right">0°</span>
                        </div>
                        <input id="slider-wp2" type="range" min="0" max="360" step="1" value="0" style="--slider-accent: #ff9f0a;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-[12px]">
                            <span class="text-[#bf5af2] font-medium">检偏器 P₂</span>
                            <span id="val-p2" class="font-mono-num text-[#bf5af2] font-medium">45°</span>
                        </div>
                        <input id="slider-p2" type="range" min="0" max="360" step="1" value="45" style="--slider-accent: #bf5af2;" class="ios-slider" />
                    </div>
                </div>
            </div>
        </aside>

        <!-- 右下角：相机视角胶囊坞 -->
        <div id="camera-dock" class="ios-pill px-1.5 h-10 flex items-center gap-0.5">
            <button data-cam="iso" class="cam-btn ios-bar-btn is-active">等轴测</button>
            <button data-cam="wave" class="cam-btn ios-bar-btn">电场波</button>
            <button data-cam="side" class="cam-btn ios-bar-btn">侧视</button>
            <button data-cam="top" class="cam-btn ios-bar-btn">俯视</button>
            <button data-cam="meter" class="cam-btn ios-bar-btn">功率计</button>
        </div>

        <!-- 浮动窗口 3：物理原理（非模态） -->
        <section id="win-theory" class="ios-window is-hidden" aria-label="偏振光学原理">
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
                    <div class="text-white font-medium mb-1">1. 马吕斯定律 (Malus's Law)</div>
                    线偏振光通过夹角为 <span class="font-mono-num text-white">θ</span> 的检偏器后，透射光强满足 <span class="font-mono-num text-[#bf5af2]">I = I₀ cos²θ</span>；正交 (<span class="font-mono-num">90°</span>) 时完全消光。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">2. λ/4 波片与圆偏振</div>
                    双折射晶体对慢轴引入 <span class="font-mono-num text-[#64d2ff]">π/2</span> 相位延迟：当线偏振光与快轴夹角 <span class="font-mono-num">45°</span> 时，出射光成为三维螺旋推进的圆偏振光，旋转检偏器功率恒为 <span class="font-mono-num">50%</span>。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">3. λ/2 波片与偏振面旋转</div>
                    引入 <span class="font-mono-num text-[#ff9f0a]">π</span> 相位延迟：将入射方位角 <span class="font-mono-num">α</span> 的线偏振光无损旋转至 <span class="font-mono-num">2φ − α</span>（例如快轴 <span class="font-mono-num">45°</span> 将竖直偏振旋转 <span class="font-mono-num">90°</span>）。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">4. 琼斯矩阵与邦加球</div>
                    <span class="font-mono-num text-white">E_out = J_P2 · J_W2 · J_W1 · E_in</span>。邦加球赤道对应全部线偏振态，南北两极分别对应左/右旋圆偏振态。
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
                                <td class="py-2 px-2.5 font-medium text-[#30d158] whitespace-nowrap">起偏器 P₁</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #55-010 + LPVISE</td>
                                <td class="py-2 px-2.5 text-white/60">Ø25.4mm 360° 刻度旋转座 (CA 22mm) + 高消光偏振片</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="p1" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#64d2ff] whitespace-nowrap">波片 W₁</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #55-010 + WPQ10M</td>
                                <td class="py-2 px-2.5 text-white/60">Ø25.4mm 360° 刻度旋转座 + 零级石英 λ/4 / λ/2 波片</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="w1" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#ff9f0a] whitespace-nowrap">波片 W₂</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #55-010 + WPH10M</td>
                                <td class="py-2 px-2.5 text-white/60">Ø25.4mm 级联旋转波片座（支持组合双波片调控）</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="w2" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#bf5af2] whitespace-nowrap">检偏器 P₂</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #55-010 + LPVISE</td>
                                <td class="py-2 px-2.5 text-white/60">Ø25.4mm 360° 刻度检偏旋转座</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="p2" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-white whitespace-nowrap">功率探头</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">S120C + PM100D</td>
                                <td class="py-2 px-2.5 text-white/60">Ø30.5×12.7mm 硅光电二极管 (9.7×9.7mm) + 数字表头</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="sensor" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    `;
}

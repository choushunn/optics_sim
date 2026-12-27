/**
 * 计算全息 (HOLOEYE PLUTO-2.1-VIS 纯相位 SLM) 浮动 UI 模板
 */

export function buildCghMarkup() {
    return `
        <!-- 左上角：iOS 灵动状态胶囊 -->
        <header class="fixed top-4 left-4 z-30 flex items-center gap-2 max-w-[calc(100vw-32px)] pointer-events-none">
            <div class="ios-pill px-3.5 h-10 flex items-center gap-2.5 pointer-events-auto max-w-full overflow-hidden">
                <div class="w-6 h-6 rounded-[7px] bg-gradient-to-b from-white/20 to-white/5 border border-white/20 flex items-center justify-center shrink-0">
                    <svg class="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
                        <rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 9h8M8 15h8M12 9v6"/>
                    </svg>
                </div>
                <div id="exp-switcher-slot" class="flex items-center">
                    <h1 class="text-[13px] font-semibold tracking-tight text-white whitespace-nowrap">SLM 计算全息</h1>
                </div>
                <span class="ios-bar-sep"></span>
                <div class="flex items-center gap-2 text-[11.5px] font-mono-num text-white/80 whitespace-nowrap overflow-hidden">
                    <span class="flex items-center gap-1.5">
                        <span id="hud-wl-dot" class="w-2 h-2 rounded-full bg-[#30d158] shrink-0"></span>
                        <span id="hud-corr" class="text-white font-medium">保真 98.0%</span>
                    </span>
                    <span class="text-white/25 hidden xl:inline">·</span>
                    <span id="hud-eff" class="text-[#30d158] hidden xl:inline">η 92.5%</span>
                    <span class="text-white/25 hidden sm:inline">·</span>
                    <span id="hud-dc" class="text-[#ff9f0a] hidden sm:inline">零级 0.2%</span>
                </div>
            </div>
        </header>

        <!-- 底部观测窗：目标图 · HOLOEYE 纯相位全息图 · 光学重建图 -->
        <section id="win-planes" class="ios-window" aria-label="计算全息观测">
            <div class="ios-win-header" data-drag-handle="win-planes">
                <div class="ios-win-title">
                    <svg class="ios-win-grip" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.1"/><circle cx="11" cy="5" r="1.1"/><circle cx="5" cy="11" r="1.1"/><circle cx="11" cy="11" r="1.1"/></svg>
                    <span>HOLOEYE PLUTO-2.1-VIS 全息编码与光学重建</span>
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
                                <span class="w-1.5 h-1.5 rounded-full bg-white/80 shrink-0"></span>目标光场
                            </span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-cgh-target" width="128" height="128" class="w-full h-full block plane-canvas"></canvas>
                        </div>
                        <p id="caption-target" class="mt-1 text-[10px] font-mono-num text-white/55 truncate">Target Amplitude</p>
                    </div>

                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11px] font-medium text-white/90 truncate">
                                <span class="w-1.5 h-1.5 rounded-full bg-[#0a84ff] shrink-0"></span>SLM 纯相位图
                            </span>
                            <span id="readout-quant-short" class="text-[10px] font-mono-num text-[#64d2ff] shrink-0">8-bit</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-cgh-phase" width="128" height="128" class="w-full h-full block plane-canvas"></canvas>
                        </div>
                        <p id="caption-phase" class="mt-1 text-[10px] font-mono-num text-white/55 truncate">0–2π · 8.0µm</p>
                    </div>

                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11px] font-medium text-white/90 truncate">
                                <span class="w-1.5 h-1.5 rounded-full bg-[#30d158] shrink-0"></span>光学重建像面
                            </span>
                            <span id="readout-corr-short" class="text-[10px] font-mono-num text-[#30d158] shrink-0">98%</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-cgh-recon" width="128" height="128" class="w-full h-full block plane-canvas"></canvas>
                        </div>
                        <p id="caption-recon" class="mt-1 text-[10px] font-mono-num text-white/55 truncate">θmax 1.91°</p>
                    </div>
                </div>
            </div>
        </section>

        <!-- 右侧控制台 -->
        <aside id="win-controls" class="ios-window" aria-label="控制台">
            <div class="ios-win-header" data-drag-handle="win-controls">
                <div class="ios-win-title">
                    <svg class="ios-win-grip" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.1"/><circle cx="11" cy="5" r="1.1"/><circle cx="5" cy="11" r="1.1"/><circle cx="11" cy="11" r="1.1"/></svg>
                    <span>SLM 控制器</span>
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
                        <button data-preset="gsStandard" class="preset-btn ios-tile is-active text-center py-1.5 text-[11px] font-medium">标准 8-bit 全息</button>
                        <button data-preset="offAxis" class="preset-btn ios-tile text-center py-1.5 text-[11px] font-medium">闪耀离轴避零级</button>
                        <button data-preset="underMod" class="preset-btn ios-tile text-center py-1.5 text-[11px] font-medium">欠调制零级亮斑</button>
                        <button data-preset="binaryPhase" class="preset-btn ios-tile text-center py-1.5 text-[11px] font-medium">1-bit 二值共轭像</button>
                    </div>
                </div>

                <div>
                    <div class="ios-section-label">可见光波长 λ (420–650 nm)</div>
                    <div class="grid grid-cols-3 gap-1.5">
                        <button data-wl="green" class="wl-btn is-active"><span class="w-1.5 h-1.5 rounded-full bg-[#30d158]"></span>532</button>
                        <button data-wl="red" class="wl-btn"><span class="w-1.5 h-1.5 rounded-full bg-[#ff453a]"></span>633</button>
                        <button data-wl="blue" class="wl-btn"><span class="w-1.5 h-1.5 rounded-full bg-[#0a84ff]"></span>450</button>
                    </div>
                </div>

                <div>
                    <div class="ios-section-label">目标全息图案</div>
                    <select id="sel-target" class="ios-select">
                        <option value="star" selected>五角星目标光斑</option>
                        <option value="rings">双环涡旋光场</option>
                        <option value="dots">3×3 多点光学光镊阵列</option>
                        <option value="cross">精密十字分划靶</option>
                        <option value="letters">SLM 像素字样</option>
                    </select>
                </div>

                <div class="ios-group ios-group-pad flex flex-col gap-2.5">
                    <div class="flex flex-col gap-1">
                        <div class="flex justify-between text-[11.5px]">
                            <span class="text-[#30d158] font-medium">GS 迭代次数</span>
                            <span id="val-iters" class="font-mono-num text-[#30d158]">20 次</span>
                        </div>
                        <input id="slider-iters" type="range" min="1" max="40" step="1" value="20" style="--slider-accent:#30d158;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1">
                        <div class="flex justify-between text-[11.5px]">
                            <span class="text-[#64d2ff] font-medium">SLM 相位调制深度</span>
                            <span id="val-stroke" class="font-mono-num text-[#64d2ff]">2.00 π</span>
                        </div>
                        <input id="slider-stroke" type="range" min="50" max="240" step="5" value="200" style="--slider-accent:#0a84ff;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1">
                        <div class="flex justify-between text-[11.5px]">
                            <span class="text-[#ff9f0a] font-medium">闪耀光栅载频离轴</span>
                            <span id="val-blazed" class="font-mono-num text-[#ff9f0a]">0 px</span>
                        </div>
                        <input id="slider-blazed" type="range" min="0" max="24" step="1" value="0" style="--slider-accent:#ff9f0a;" class="ios-slider" />
                    </div>

                    <div class="flex items-center justify-between gap-2 text-[11.5px] pt-0.5">
                        <span class="text-white/75">相位量化位数</span>
                        <select id="sel-quant" class="ios-select !py-1 !text-[11px] !w-[132px]">
                            <option value="256" selected>8-bit (256 级)</option>
                            <option value="8">3-bit (8 级)</option>
                            <option value="4">2-bit (4 级)</option>
                            <option value="2">1-bit (二值相位)</option>
                        </select>
                    </div>
                </div>
            </div>
        </aside>

        <!-- 右下角：相机视角胶囊坞 -->
        <div id="camera-dock" class="ios-pill px-1.5 h-10 flex items-center gap-0.5">
            <button data-cam="iso" class="cam-btn ios-bar-btn is-active">等轴测</button>
            <button data-cam="slm" class="cam-btn ios-bar-btn">SLM 芯片</button>
            <button data-cam="recon" class="cam-btn ios-bar-btn">重建屏</button>
            <button data-cam="top" class="cam-btn ios-bar-btn">俯视</button>
        </div>

        <!-- 物理原理（非模态） -->
        <section id="win-theory" class="ios-window is-hidden" aria-label="计算全息原理">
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
                    <div class="text-white font-medium mb-1">1. Gerchberg-Saxton (GS) 纯相位全息</div>
                    通过 SLM 面（纯相位单位振幅约束）与傅里叶焦面（目标振幅约束）之间的交替 FFT/IFFT 迭代，求解高衍射效率的纯相位全息图 <span class="font-mono-num text-[#64d2ff]">φ(x,y) ∈ [0, 2π)</span>。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">2. HOLOEYE LCoS 零级光斑与闪耀离轴</div>
                    实际 LCoS 芯片存在 <span class="font-mono-num">93%</span> 填充因子死区；当相位调制行程偏离 <span class="font-mono-num">2π</span> 时中心会出现强烈未调制零级亮斑。在全息图上叠加线性闪耀光栅相位，可将重建像偏折离轴，完美避开零级直流干扰。
                </div>
            </div>
        </section>

        <!-- 标准件清单 BOM（非模态） -->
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
                                <td class="py-2 px-2.5 font-medium text-[#30d158] whitespace-nowrap">可见光激光器</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">Thorlabs CPS532 / EO #62-717</td>
                                <td class="py-2 px-2.5 text-white/60">532/450nm 4.5mW (Class 3R) · 632.8nm 0.8mW + 5X 扩束镜</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="laser" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-white whitespace-nowrap">线起偏器 P₁</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #55-010 + LPVISE</td>
                                <td class="py-2 px-2.5 text-white/60">Ø25.4mm 旋转偏振座，对准 LCoS 液晶分子纯相位调制轴</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="polarizer" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#64d2ff] whitespace-nowrap">纯相位 SLM</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">HOLOEYE PLUTO-2.1-VIS-016</td>
                                <td class="py-2 px-2.5 text-white/60">1920×1080 LCoS (8.0µm · 15.36×8.64mm · 93% FF) + 85×47×28.8mm 驱动盒</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="slm" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#ff9f0a] whitespace-nowrap">傅里叶透镜</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #64-561 + #49-362</td>
                                <td class="py-2 px-2.5 text-white/60">Ø25.4mm 消色差双胶合透镜 (EFL 150mm)</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="lens" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#bf5af2] whitespace-nowrap">重建观测面</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">FLIR IMX264 / EO #58-509</td>
                                <td class="py-2 px-2.5 text-white/60">傅里叶焦面全息光学重建实时观察靶</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="detector" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    `;
}

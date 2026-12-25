/**
 * 马赫-曾德尔干涉仪 & 离轴数字全息浮动 UI 模板（iOS Spatial Dark Glass 非模态工作台）
 */
import { PHASE_SAMPLES } from './engine.js';

export function buildHolographyMarkup() {
    const sampleButtons = PHASE_SAMPLES.map((s, idx) => `
        <button data-sample="${s.id}" class="sample-btn ios-tile ${idx === 0 ? 'is-active-green' : ''} text-center py-2 px-1 text-[11.5px] font-medium">${s.label}</button>
    `).join('');

    return `
        <!-- 左上角：iOS 灵动状态胶囊 -->
        <header class="fixed top-4 left-4 z-30 flex items-center gap-2 max-w-[calc(100vw-32px)] pointer-events-none">
            <div class="ios-pill px-3.5 h-10 flex items-center gap-2.5 pointer-events-auto max-w-full overflow-hidden">
                <div class="w-6 h-6 rounded-[7px] bg-gradient-to-b from-white/20 to-white/5 border border-white/20 flex items-center justify-center shrink-0">
                    <svg class="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
                        <rect x="4" y="6" width="16" height="12" rx="1.5"/>
                        <path d="M4 18l4-4M16 10l4-4M9 12h6"/>
                    </svg>
                </div>
                <div id="exp-switcher-slot" class="flex items-center">
                    <h1 class="text-[13px] font-semibold tracking-tight text-white whitespace-nowrap">数字全息</h1>
                </div>
                <span class="ios-bar-sep"></span>
                <div class="flex items-center gap-2 text-[11.5px] font-mono-num text-white/80 whitespace-nowrap overflow-hidden">
                    <span class="flex items-center gap-1.5">
                        <span id="hud-wl-dot" class="w-2 h-2 rounded-full bg-[#ff453a] shadow-[0_0_8px_#ff453a] shrink-0"></span>
                        <span id="hud-sep" class="text-[#30d158] font-medium">边带分离</span>
                    </span>
                    <span class="text-white/25 hidden xl:inline">·</span>
                    <span id="hud-rmse" class="text-white/80 hidden xl:inline">RMSE 0.08 rad</span>
                </div>
            </div>
        </header>

        <!-- 浮动窗口 1：离轴全息图 · 频谱滤波 · 定量重建相位三联观测窗 -->
        <section id="win-planes" class="ios-window" aria-label="数字全息重建">
            <div class="ios-win-header" data-drag-handle="win-planes">
                <div class="ios-win-title">
                    <svg class="ios-win-grip" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.1"/><circle cx="11" cy="5" r="1.1"/><circle cx="5" cy="11" r="1.1"/><circle cx="11" cy="11" r="1.1"/></svg>
                    <span>离轴全息与相位重建</span>
                </div>
                <div class="flex items-center gap-1.5" data-no-drag>
                    <button data-expand-win="win-planes" class="ios-icon-btn" title="放大 / 还原">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>
                    </button>
                    <button data-collapse-win="win-planes" class="ios-icon-btn" title="收起 / 展开"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14"/></svg></button>
                    <button data-close-win="win-planes" class="ios-icon-btn" title="关闭"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
                </div>
            </div>
            <div class="ios-win-body">
                <div class="grid grid-cols-3 gap-2.5">
                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1.5 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90 truncate"><span class="w-1.5 h-1.5 rounded-full bg-[#ff453a] shrink-0"></span>离轴全息图</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-holo" width="128" height="128" class="w-full h-full plane-canvas"></canvas>
                        </div>
                        <p id="caption-holo" class="mt-1.5 text-[10.5px] font-mono-num text-white/55 truncate">CMOS |O+R|²</p>
                    </div>

                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1.5 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90 truncate"><span class="w-1.5 h-1.5 rounded-full bg-[#ff9f0a] shrink-0"></span>全息频谱</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-spec" width="128" height="128" class="w-full h-full plane-canvas"></canvas>
                        </div>
                        <p id="caption-spec" class="mt-1.5 text-[10.5px] font-mono-num text-white/55 truncate">+1 级窗 r=16</p>
                    </div>

                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1.5 px-0.5 gap-1">
                            <span class="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90 truncate"><span class="w-1.5 h-1.5 rounded-full bg-[#30d158] shrink-0"></span>定量相位</span>
                            <button id="btn-toggle-gt" class="px-1.5 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-[9.5px] text-[#64d2ff] transition cursor-pointer shrink-0" title="切换重建相位与真实相位对比">重建</button>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-phase" width="128" height="128" class="w-full h-full plane-canvas"></canvas>
                        </div>
                        <p id="caption-rmse" class="mt-1.5 text-[10.5px] font-mono-num text-white/55 truncate">RMSE 0.08 rad</p>
                    </div>
                </div>
            </div>
        </section>

        <!-- 浮动窗口 2：控制台（全息 / 光路） -->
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
                    <div class="ios-section-label">纯透明相位样品</div>
                    <div class="grid grid-cols-2 gap-1.5">${sampleButtons}</div>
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
                            <span class="text-white/80">样品相位深度 Δφ</span>
                            <span id="val-amp" class="font-mono-num text-[#30d158] font-medium">2.2 rad</span>
                        </div>
                        <input id="slider-amp" type="range" min="0.5" max="2.8" step="0.1" value="2.2" style="--slider-accent: #30d158;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-[12px]">
                            <span class="text-white/80">参考臂水平载频 fx</span>
                            <span id="val-fx" class="font-mono-num text-[#ff9f0a] font-medium">22 cyc</span>
                        </div>
                        <input id="slider-fx" type="range" min="0" max="36" step="1" value="22" style="--slider-accent: #ff9f0a;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-[12px]">
                            <span class="text-white/80">参考臂竖直载频 fy</span>
                            <span id="val-fy" class="font-mono-num text-[#ff9f0a] font-medium">18 cyc</span>
                        </div>
                        <input id="slider-fy" type="range" min="0" max="36" step="1" value="18" style="--slider-accent: #ff9f0a;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-[12px]">
                            <span class="text-white/80">+1 级滤波窗半径</span>
                            <span id="val-fr" class="font-mono-num text-[#0a84ff] font-medium">16 px</span>
                        </div>
                        <input id="slider-fr" type="range" min="5" max="28" step="1" value="16" style="--slider-accent: #0a84ff;" class="ios-slider" />
                    </div>
                </div>

                <div class="ios-group">
                    <label class="ios-row cursor-pointer">
                        <span>参考光臂 (关闭即普通明场)</span>
                        <span class="ios-switch"><input id="chk-ref" data-param-flag="refBeamOn" type="checkbox" checked /><span class="ios-switch-track"></span></span>
                    </label>
                </div>
            </div>
        </aside>

        <!-- 右下角：相机视角胶囊坞 -->
        <div id="camera-dock" class="ios-pill px-1.5 h-10 flex items-center gap-0.5">
            <button data-cam="iso" class="cam-btn ios-bar-btn is-active">等轴测</button>
            <button data-cam="top" class="cam-btn ios-bar-btn">俯视</button>
            <button data-cam="sample" class="cam-btn ios-bar-btn">相位样品</button>
            <button data-cam="m2" class="cam-btn ios-bar-btn">离轴镜</button>
            <button data-cam="cmos" class="cam-btn ios-bar-btn">CMOS</button>
        </div>

        <!-- 浮动窗口 3：物理原理（非模态） -->
        <section id="win-theory" class="ios-window is-hidden" aria-label="数字全息原理">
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
                    <div class="text-white font-medium mb-1">1. 为什么透明细胞在明场下不可见？</div>
                    生物细胞等纯相位样品仅调制光波相位 <span class="font-mono-num text-white">O = exp(iφ)</span>，而 CMOS 仅响应光强 <span class="font-mono-num">|O|² ≡ 1</span>（可关闭「参考光臂」亲自验证）。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">2. 马赫-曾德尔离轴干涉记录</div>
                    倾斜参考镜 <span class="font-mono-num text-[#ff9f0a]">M₂</span> 引入空间载频 <span class="font-mono-num">(fx, fy)</span>，将相位编码为弯曲干涉条纹：<span class="font-mono-num text-[#64d2ff]">I_H = |O|² + |R|² + O·R* + O*·R</span>。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">3. 频谱边带分离与数字重现</div>
                    对全息图作 2D FFT 后，直流 0 级与 ±1 级像在频谱面完全分离；滤出 +1 级并移回中心作 IFFT，即可单帧定量恢复 <span class="font-mono-num text-[#30d158]">φ̂(x,y) = arg(Ô)</span>。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">4. 涡旋光的叉形干涉位错</div>
                    选择「光学涡旋」样品时，拓扑荷 <span class="font-mono-num">l</span> 的螺旋相位会在离轴全息图中心产生标志性的 <span class="font-mono-num">l</span> 叉位错条纹。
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
                                <td class="py-2 px-2.5 font-medium text-[#ff6961] whitespace-nowrap">相干光源</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #62-717 + #55-577</td>
                                <td class="py-2 px-2.5 text-white/60">He-Ne Ø31.6×177.8mm + Arcturus 5X 扩束镜</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="laser" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#64d2ff] whitespace-nowrap">分/合束镜</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #49-005 ×2</td>
                                <td class="py-2 px-2.5 text-white/60">25.4mm 50:50 N-BK7 立方体分束棱镜 (BS₁ / BS₂)</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="bs1" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#30d158] whitespace-nowrap">相位样品</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">Phase Slide Mount</td>
                                <td class="py-2 px-2.5 text-white/60">透明生物细胞 / 微透镜 / 螺旋相位板载片架</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="sample" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#ff9f0a] whitespace-nowrap">双反射镜</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #85-695 ×2</td>
                                <td class="py-2 px-2.5 text-white/60">Ø25.4mm 二维精密俯仰镜架 (M₂ 控制离轴载频角)</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="m2" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#bf5af2] whitespace-nowrap">全息相机</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">FLIR Blackfly S IMX264</td>
                                <td class="py-2 px-2.5 text-white/60">29×29×30mm 工业 CMOS (8.45×7.07mm · 3.45μm)</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="cmos" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    `;
}

/**
 * 法布里-珀罗干涉仪浮动 UI 模板（iOS Spatial Dark Glass 非模态工作台）
 */

export function buildFabryPerotMarkup() {
    return `
        <!-- 左上角：iOS 灵动状态胶囊 -->
        <header class="fixed top-4 left-4 z-30 flex items-center gap-2 max-w-[calc(100vw-32px)] pointer-events-none">
            <div class="ios-pill px-3.5 h-10 flex items-center gap-2.5 pointer-events-auto max-w-full overflow-hidden">
                <div class="w-6 h-6 rounded-[7px] bg-gradient-to-b from-white/20 to-white/5 border border-white/20 flex items-center justify-center shrink-0">
                    <svg class="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
                        <circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>
                    </svg>
                </div>
                <div id="exp-switcher-slot" class="flex items-center">
                    <h1 class="text-[13px] font-semibold tracking-tight text-white whitespace-nowrap">法布里-珀罗</h1>
                </div>
                <span class="ios-bar-sep"></span>
                <div class="flex items-center gap-2 text-[11.5px] font-mono-num text-white/80 whitespace-nowrap overflow-hidden">
                    <span class="flex items-center gap-1.5">
                        <span id="hud-wl-dot" class="w-2 h-2 rounded-full bg-[#ff453a] shrink-0"></span>
                        <span id="hud-finesse" class="text-white font-medium">ℱ 37.7</span>
                    </span>
                    <span class="text-white/25 hidden xl:inline">·</span>
                    <span id="hud-fsr" class="text-[#64d2ff] hidden xl:inline">FSR 500 GHz</span>
                    <span class="text-white/25 hidden sm:inline">·</span>
                    <span id="hud-fwhm" class="text-[#30d158] hidden sm:inline">δν 13.3 GHz</span>
                </div>
            </div>
        </header>

        <!-- 浮动窗口 1：多光束等倾环 · 艾里透射光谱双联观测窗 -->
        <section id="win-planes" class="ios-window" aria-label="法布里-珀罗干涉观测">
            <div class="ios-win-header" data-drag-handle="win-planes">
                <div class="ios-win-title">
                    <svg class="ios-win-grip" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.1"/><circle cx="11" cy="5" r="1.1"/><circle cx="5" cy="11" r="1.1"/><circle cx="11" cy="11" r="1.1"/></svg>
                    <span>多光束干涉观测</span>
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
                                <span class="w-1.5 h-1.5 rounded-full bg-[#0a84ff] shrink-0"></span>等倾多光束环
                            </span>
                            <span id="readout-r-short" class="text-[10.5px] font-mono-num text-[#64d2ff] shrink-0">R 92%</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-fp-rings" width="128" height="128" class="w-full h-full block"></canvas>
                        </div>
                        <p id="caption-rings" class="mt-1.5 text-[10.5px] font-mono-num text-white/55 truncate">d = 0.30 mm</p>
                    </div>

                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1.5 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90 truncate">
                                <span class="w-1.5 h-1.5 rounded-full bg-[#30d158] shrink-0"></span>艾里透射光谱
                            </span>
                            <span id="readout-res-short" class="text-[10.5px] font-mono-num text-[#30d158] shrink-0">高分辨</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-fp-airy" width="160" height="128" class="w-full h-full block"></canvas>
                        </div>
                        <p id="caption-airy" class="mt-1.5 text-[10.5px] font-mono-num text-white/55 truncate">FSR 0.67 nm</p>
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
                        <button data-preset="highFinesse" class="preset-btn ios-tile is-active text-center py-2 text-[11.5px] font-medium">高精细度锐环</button>
                        <button data-preset="lowRefl" class="preset-btn ios-tile text-center py-2 text-[11.5px] font-medium">低反射宽环</button>
                        <button data-preset="sodiumD" class="preset-btn ios-tile text-center py-2 text-[11.5px] font-medium">钠黄双线分辨</button>
                        <button data-preset="pztScan" class="preset-btn ios-tile text-center py-2 text-[11.5px] font-medium">压电腔扫描</button>
                    </div>
                </div>

                <div>
                    <div class="ios-section-label">光源光谱</div>
                    <div class="grid grid-cols-4 gap-1.5">
                        <button data-src="red" class="wl-btn is-active"><span class="w-1.5 h-1.5 rounded-full bg-[#ff453a]"></span>633</button>
                        <button data-src="green" class="wl-btn"><span class="w-1.5 h-1.5 rounded-full bg-[#30d158]"></span>532</button>
                        <button data-src="blue" class="wl-btn"><span class="w-1.5 h-1.5 rounded-full bg-[#0a84ff]"></span>450</button>
                        <button data-src="sodium" class="wl-btn"><span class="w-1.5 h-1.5 rounded-full bg-[#fbbf24]"></span>Na D</button>
                    </div>
                </div>

                <div class="ios-group ios-group-pad flex flex-col gap-3">
                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-[12px]">
                            <span class="text-[#64d2ff] font-medium">腔镜反射率 R</span>
                            <span id="val-refl" class="font-mono-num text-[#64d2ff] font-medium">92%</span>
                        </div>
                        <input id="slider-refl" type="range" min="20" max="96" step="1" value="92" style="--slider-accent: #0a84ff;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-[12px]">
                            <span class="text-[#30d158] font-medium">谐振腔长 d</span>
                            <span id="val-cavity" class="font-mono-num text-[#30d158] font-medium">0.30 mm</span>
                        </div>
                        <input id="slider-cavity" type="range" min="15" max="200" step="1" value="30" style="--slider-accent: #30d158;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-[12px]">
                            <span class="text-[#ff9f0a] font-medium">PZT 压电相位扫描</span>
                            <span id="val-pzt" class="font-mono-num text-[#ff9f0a] font-medium">0.00 λ/2</span>
                        </div>
                        <input id="slider-pzt" type="range" min="0" max="100" step="1" value="0" style="--slider-accent: #ff9f0a;" class="ios-slider" />
                    </div>
                </div>
            </div>
        </aside>

        <!-- 右下角：相机视角胶囊坞 -->
        <div id="camera-dock" class="ios-pill px-1.5 h-10 flex items-center gap-0.5">
            <button data-cam="iso" class="cam-btn ios-bar-btn is-active">等轴测</button>
            <button data-cam="cavity" class="cam-btn ios-bar-btn">F-P 腔</button>
            <button data-cam="screen" class="cam-btn ios-bar-btn">干涉屏</button>
            <button data-cam="top" class="cam-btn ios-bar-btn">俯视</button>
        </div>

        <!-- 浮动窗口 3：物理原理（非模态） -->
        <section id="win-theory" class="ios-window is-hidden" aria-label="法布里-珀罗原理">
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
                    <div class="text-white font-medium mb-1">1. 艾里透射函数 (Airy Function)</div>
                    光束在反射率为 <span class="font-mono-num text-white">R</span> 的双平行高反镜间无限次往返干涉，透射光强为 <span class="font-mono-num text-[#64d2ff]">T(δ) = 1 / [1 + F sin²(δ/2)]</span>，其中精细度系数 <span class="font-mono-num">F = 4R/(1−R)²</span>。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">2. 精细度与自由光谱区 (FSR)</div>
                    精细度 <span class="font-mono-num text-[#30d158]">ℱ = π√R/(1−R)</span> 决定透射峰锐度；自由光谱区 <span class="font-mono-num text-[#ff9f0a]">FSR = c / (2nd)</span>。提高 <span class="font-mono-num">R</span> 可将宽余弦环压缩为极细亮环，从而分辨钠 D 双线（<span class="font-mono-num">589.0 / 589.6 nm</span>）。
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
                                <td class="py-2 px-2.5 font-medium text-[#64d2ff] whitespace-nowrap">F-P 谐振腔</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">Thorlabs SA200 / SA210</td>
                                <td class="py-2 px-2.5 text-white/60">Ø50.8mm Invar 殷钢腔体 (74.4mm) + 双 Ø25.4mm 高反腔镜 + PZT</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="fp" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#30d158] whitespace-nowrap">成像透镜</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #64-561 + #49-361</td>
                                <td class="py-2 px-2.5 text-white/60">Ø25.4mm 消色差双胶合透镜 (EFL 125mm) + OD 45mm 镜座</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="lens" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#bf5af2] whitespace-nowrap">干涉接收屏</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #58-509 / IMX264</td>
                                <td class="py-2 px-2.5 text-white/60">焦面等倾多光束干涉环实时观察靶</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="detector" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    `;
}

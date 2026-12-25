/**
 * 菲涅耳—夫琅禾费自由空间衍射浮动 UI 模板（iOS Spatial Dark Glass 非模态工作台）
 */
import { DIFFRACTION_APERTURES } from './engine.js';

export function buildDiffractionMarkup() {
    const apButtons = DIFFRACTION_APERTURES.map((a, idx) => `
        <button data-ap="${a.id}" class="ap-btn ios-tile ${idx === 0 ? 'is-active-green' : ''} text-center py-2 px-1 text-[11.5px] font-medium">${a.label}</button>
    `).join('');

    return `
        <!-- 左上角：iOS 灵动状态胶囊 -->
        <header class="fixed top-4 left-4 z-30 flex items-center gap-2 max-w-[calc(100vw-32px)] pointer-events-none">
            <div class="ios-pill px-3.5 h-10 flex items-center gap-2.5 pointer-events-auto max-w-full overflow-hidden">
                <div class="w-6 h-6 rounded-[7px] bg-gradient-to-b from-white/20 to-white/5 border border-white/20 flex items-center justify-center shrink-0">
                    <svg class="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
                        <path d="M5 4v16"/>
                        <path d="M9 12c3-5 6-7 10-8M9 12c3 5 6 7 10 8M9 12h10"/>
                    </svg>
                </div>
                <div id="exp-switcher-slot" class="flex items-center">
                    <h1 class="text-[13px] font-semibold tracking-tight text-white whitespace-nowrap">菲涅耳衍射</h1>
                </div>
                <span class="ios-bar-sep"></span>
                <div class="flex items-center gap-2 text-[11.5px] font-mono-num text-white/80 whitespace-nowrap overflow-hidden">
                    <span class="flex items-center gap-1.5">
                        <span id="hud-wl-dot" class="w-2 h-2 rounded-full bg-[#ff453a] shadow-[0_0_8px_#ff453a] shrink-0"></span>
                        <span id="hud-z" class="text-white font-medium">z 45 mm</span>
                    </span>
                    <span class="text-white/25 hidden xl:inline">·</span>
                    <span id="hud-fresnel" class="text-white/80 hidden xl:inline">F 2.02</span>
                    <span class="text-white/25 hidden sm:inline">·</span>
                    <span id="hud-regime" class="text-[#64d2ff] hidden sm:inline">菲涅耳近场</span>
                </div>
            </div>
        </header>

        <!-- 浮动窗口 1：孔径 · 衍射光强 · 水平剖面三联观测窗 -->
        <section id="win-planes" class="ios-window" aria-label="自由空间衍射观测">
            <div class="ios-win-header" data-drag-handle="win-planes">
                <div class="ios-win-title">
                    <svg class="ios-win-grip" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.1"/><circle cx="11" cy="5" r="1.1"/><circle cx="5" cy="11" r="1.1"/><circle cx="11" cy="11" r="1.1"/></svg>
                    <span>衍射观测</span>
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
                            <span class="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90 truncate"><span class="w-1.5 h-1.5 rounded-full bg-[#30d158] shrink-0"></span>衍射孔径</span>
                            <span class="text-[10.5px] font-mono-num text-white/40">z=0</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-aperture" width="128" height="128" class="w-full h-full plane-canvas"></canvas>
                        </div>
                        <p id="caption-ap" class="mt-1.5 text-[10.5px] text-white/55 truncate">圆孔</p>
                    </div>

                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1.5 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90 truncate"><span class="w-1.5 h-1.5 rounded-full bg-[#bf5af2] shrink-0"></span>衍射图样</span>
                            <span id="readout-z" class="text-[10.5px] font-mono-num text-[#64d2ff]">45mm</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-pattern" width="128" height="128" class="w-full h-full plane-canvas"></canvas>
                        </div>
                        <p id="caption-regime" class="mt-1.5 text-[10.5px] font-mono-num text-white/55 truncate">菲涅耳近场</p>
                    </div>

                    <div class="flex flex-col min-w-0">
                        <div class="flex items-center justify-between mb-1.5 px-0.5">
                            <span class="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90 truncate"><span class="w-1.5 h-1.5 rounded-full bg-[#ff9f0a] shrink-0"></span>中心剖面</span>
                            <span id="readout-center" class="text-[10.5px] font-mono-num text-[#ff9f0a]">I₀ 1.00</span>
                        </div>
                        <div class="plane-frame">
                            <canvas id="canvas-profile" width="160" height="160" class="w-full h-full block"></canvas>
                        </div>
                        <p id="caption-fresnel" class="mt-1.5 text-[10.5px] font-mono-num text-white/55 truncate">F = 2.02</p>
                    </div>
                </div>
            </div>
        </section>

        <!-- 浮动窗口 2：控制台（衍射 / 光路） -->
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
                    <div class="ios-section-label">衍射孔径 / 障碍物</div>
                    <div class="grid grid-cols-3 gap-1.5">${apButtons}</div>
                </div>

                <div>
                    <div class="ios-section-label">经典现象速览</div>
                    <div class="grid grid-cols-2 gap-1.5">
                        <button data-preset="fresnelRings" class="preset-btn ios-tile text-center py-1.5 text-[11px] font-medium">菲涅耳亮暗环</button>
                        <button data-preset="airy" class="preset-btn ios-tile text-center py-1.5 text-[11px] font-medium">夫琅禾费艾里斑</button>
                        <button data-preset="poissonSpot" class="preset-btn ios-tile text-center py-1.5 text-[11px] font-medium">泊松中心亮斑</button>
                        <button data-preset="talbot" class="preset-btn ios-tile text-center py-1.5 text-[11px] font-medium">塔尔博特自成像</button>
                    </div>
                </div>

                <div>
                    <div class="ios-section-label">波长 λ</div>
                    <div class="grid grid-cols-3 gap-1.5">
                        <button data-wl="red" class="wl-btn is-active"><span class="w-1.5 h-1.5 rounded-full bg-[#ff453a]"></span>633</button>
                        <button data-wl="green" class="wl-btn"><span class="w-1.5 h-1.5 rounded-full bg-[#30d158]"></span>532</button>
                        <button data-wl="blue" class="wl-btn"><span class="w-1.5 h-1.5 rounded-full bg-[#0a84ff]"></span>450</button>
                    </div>
                </div>

                <div class="ios-group ios-group-pad flex flex-col gap-3">
                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-[12px]">
                            <span class="text-white/80">传播距离 z</span>
                            <span id="val-z" class="font-mono-num text-[#0a84ff] font-medium">45 mm</span>
                        </div>
                        <input id="slider-z" type="range" min="2" max="500" step="1" value="45" style="--slider-accent: #0a84ff;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-[12px]">
                            <span class="text-white/80">孔径尺寸倍率</span>
                            <span id="val-scale" class="font-mono-num text-[#30d158] font-medium">1.00×</span>
                        </div>
                        <input id="slider-scale" type="range" min="0.55" max="1.65" step="0.05" value="1.0" style="--slider-accent: #30d158;" class="ios-slider" />
                    </div>
                </div>

                <div class="ios-group">
                    <label class="ios-row cursor-pointer">
                        <span>对数动态范围增强</span>
                        <span class="ios-switch"><input id="chk-log" data-param-flag="logDisplay" type="checkbox" checked /><span class="ios-switch-track"></span></span>
                    </label>
                </div>
            </div>
        </aside>

        <!-- 右下角：相机视角胶囊坞 -->
        <div id="camera-dock" class="ios-pill px-1.5 h-10 flex items-center gap-0.5">
            <button data-cam="iso" class="cam-btn ios-bar-btn is-active">等轴测</button>
            <button data-cam="top" class="cam-btn ios-bar-btn">俯视</button>
            <button data-cam="side" class="cam-btn ios-bar-btn">侧视</button>
            <button data-cam="screen" class="cam-btn ios-bar-btn">接收屏</button>
        </div>

        <!-- 浮动窗口 3：物理原理（非模态） -->
        <section id="win-theory" class="ios-window is-hidden" aria-label="角谱衍射原理">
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
                    <div class="text-white font-medium mb-1">1. 角谱自由空间传播</div>
                    任意孔径出射场在频率域乘以传递函数 <span class="font-mono-num text-[#64d2ff]">H(fx,fy;z) = exp(ikz√(1−λ²f²))</span>，即可无近似统一求解近场与远场衍射。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">2. 菲涅耳数 F = a² / (λz)</div>
                    <span class="font-mono-num text-white">F ≥ 1</span> 处于菲涅耳近场（圆孔中心随距离亮暗交替）；<span class="font-mono-num text-white">F ≪ 1</span> 进入夫琅禾费远场（形成艾里斑与 sinc² 图样）。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">3. 泊松亮斑 (Arago Spot)</div>
                    相干光照射不透明圆盘时，圆盘边缘各点衍射波到几何阴影正中心的光程完全相等、相长干涉，在阴影中心形成清晰亮斑。
                </div>
                <div class="ios-group ios-group-pad">
                    <div class="text-white font-medium mb-1">4. 塔尔博特自成像效应</div>
                    周期为 <span class="font-mono-num">d</span> 的光栅在自由空间中每经过距离 <span class="font-mono-num text-[#30d158]">zT = 2d²/λ</span>（约 126 mm），无需透镜即会自动重现清晰光栅像。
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
                                <td class="py-2 px-2.5 font-medium text-[#ff6961] whitespace-nowrap">准直光源</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #62-717 + #55-577</td>
                                <td class="py-2 px-2.5 text-white/60">He-Ne Ø31.6×177.8mm + Arcturus 5X 准直扩束镜</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="laser" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#30d158] whitespace-nowrap">衍射孔径</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #64-561 + Mask</td>
                                <td class="py-2 px-2.5 text-white/60">Ø25.4mm 铬膜光刻微孔/双缝/圆盘/光栅板 (OD 45mm)</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="aperture" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                            <tr class="hover:bg-white/5 transition">
                                <td class="py-2 px-2.5 font-medium text-[#bf5af2] whitespace-nowrap">滑动接收屏</td>
                                <td class="py-2 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">EO #64-569 + #54-404</td>
                                <td class="py-2 px-2.5 text-white/60">Ø50.8mm 导轨滑移观察屏 (2–500 mm 1:1 真实行程)</td>
                                <td class="py-2 px-2.5 text-right"><button data-focus="screen" class="px-2.5 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[11px] font-medium transition cursor-pointer">聚焦</button></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    `;
}

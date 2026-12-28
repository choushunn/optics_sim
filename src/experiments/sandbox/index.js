/**
 * 自由光路搭建沙盒实验插件入口 (Experiment Contract)
 * 左侧停靠坞：13 类标准器件库 + 场景树常驻；右侧控制坞：全参数属性检视器常驻
 */
import { OPTICAL_GLASSES, refractiveIndex, abbeNumber, wavelengthToCss } from '../../core/materials.js';
import { syncSliderFill, syncAllSliders } from '../../ui/controls.js';
import { SandboxEngine, SANDBOX_CATALOG } from './engine.js';
import { SandboxCanvas2DView } from './canvas-2d.js';
import { SandboxScene3D } from './scene-3d.js';
import { buildSandboxMarkup, buildSandboxLeftDockMarkup } from './template.js';

function sliderRow(id, valId, label, valueText, { min, max, step, value, accent = '#0a84ff' }) {
    return `
        <div class="flex flex-col gap-1">
            <div class="flex justify-between text-[11.5px]">
                <span class="text-white/75">${label}</span>
                <span id="${valId}" class="font-mono-num text-[#64d2ff]">${valueText}</span>
            </div>
            <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" style="--slider-accent:${accent};" class="ios-slider" />
        </div>
    `;
}

export const SandboxExperiment = {
    id: 'sandbox',
    name: '自由光路搭建沙盒',
    shortName: '自由沙盒',
    summary: '13 类标准光学器件非序列 3D 追迹、Sellmeier 色散、光栅分光、偏振调制与点列图 RMS',

    mount(host) {
        const { stage, uiRoot, windowManager, prefs, setLeftCustomPanel } = host;
        uiRoot.innerHTML = buildSandboxMarkup();
        windowManager.bindRoot(uiRoot);

        const leftDockEl = typeof setLeftCustomPanel === 'function'
            ? setLeftCustomPanel({ label: '器件与大纲' })
            : null;
        if (leftDockEl) {
            leftDockEl.innerHTML = buildSandboxLeftDockMarkup();
        }

        const store = {
            preset: 'prismDispersion',
            view: {
                showRays: prefs.showRays,
                animate: prefs.animate,
                showBeamGlow: prefs.showBeamGlow,
                showLabels: prefs.showLabels
            }
        };

        const engine = new SandboxEngine();
        engine.loadPreset(store.preset);

        const canvas2D = new SandboxCanvas2DView({
            profileCanvas: uiRoot.querySelector('#canvas-sb-profile'),
            spotCanvas: uiRoot.querySelector('#canvas-sb-spot'),
            oplCanvas: uiRoot.querySelector('#canvas-sb-opl')
        });

        const $ = id => uiRoot.querySelector('#' + id);
        let latestResult = null;

        function syncInspectorValuesOnly(comp) {
            if (!comp) return;
            const xNum = $('insp-num-x');
            const zNum = $('insp-num-z');
            const yNum = $('insp-num-yaw');
            const xSlider = $('insp-x');
            const zSlider = $('insp-z');
            const ySlider = $('insp-yaw');
            if (xNum) xNum.value = String(Math.round(comp.xMm));
            if (zNum) zNum.value = String(Math.round(comp.zMm));
            if (yNum) yNum.value = String(Math.round(comp.yawDeg));
            if (xSlider) { xSlider.value = String(Math.round(comp.xMm)); syncSliderFill(xSlider); }
            if (zSlider) { zSlider.value = String(Math.round(comp.zMm)); syncSliderFill(zSlider); }
            if (ySlider) { ySlider.value = String(Math.round(comp.yawDeg)); syncSliderFill(ySlider); }
        }

        const scene3D = new SandboxScene3D(stage, canvas2D, engine, store, {
            onSelect(compId) {
                engine.selectedId = compId;
                syncInspectorAndTree();
                if (latestResult) scene3D.syncState(latestResult);
            },
            onDragMove(compId, xMm, zMm) {
                const comp = engine.updateComponent(compId, { xMm, zMm });
                runSimulation(false);
                syncInspectorValuesOnly(comp);
            }
        });

        function setActiveCamButton(camKey) {
            uiRoot.querySelectorAll('.cam-btn').forEach(btn => {
                btn.classList.toggle('is-active', camKey !== null && btn.dataset.cam === camKey);
            });
        }
        stage.onUserOrbit = () => setActiveCamButton(null);

        function renderInspectorHTML(comp) {
            if (!comp) {
                return `<div class="ios-group ios-group-pad text-[11.5px] text-white/55">在左侧「场景树」或 3D 台面点击任意器件，或点击左侧「标准器件库」添加新器件。</div>`;
            }

            const glassOptions = Object.values(OPTICAL_GLASSES).map(g =>
                `<option value="${g.id}" ${comp.material === g.id ? 'selected' : ''}>${g.shortName} (n=${refractiveIndex(g.id, 532).toFixed(3)}, Vd=${abbeNumber(g.id).toFixed(1)})</option>`
            ).join('');

            let specificHTML = '';
            if (comp.type === 'emitter') {
                const wl = Number(comp.wavelengthNm) || 532;
                const bType = comp.beamType || 'collimated';
                specificHTML = `
                    <div class="flex items-center justify-between gap-2 text-[11.5px]">
                        <span class="text-white/75">光谱模式</span>
                        <select id="insp-spectrum" class="ios-select !py-1 !text-[11px] !w-[152px]">
                            <option value="white" ${comp.spectrumMode === 'white' ? 'selected' : ''}>7 波长白光色散</option>
                            <option value="rgb" ${comp.spectrumMode === 'rgb' ? 'selected' : ''}>RGB 三基色合束</option>
                            <option value="mono" ${comp.spectrumMode === 'mono' ? 'selected' : ''}>单色可调激光</option>
                        </select>
                    </div>
                    ${comp.spectrumMode === 'mono' ? sliderRow('insp-wl', 'insp-val-wl', '激光波长 λ', `${wl.toFixed(1)} nm`, { min: 405, max: 780, step: 1, value: wl, accent: wavelengthToCss(wl) }) : ''}
                    <div class="flex items-center justify-between gap-2 text-[11.5px]">
                        <span class="text-white/75">光束形态</span>
                        <select id="insp-beamtype" class="ios-select !py-1 !text-[11px] !w-[152px]">
                            <option value="collimated" ${bType === 'collimated' ? 'selected' : ''}>平行准直光束</option>
                            <option value="point" ${bType === 'point' ? 'selected' : ''}>点源发散扇束</option>
                            <option value="converging" ${bType === 'converging' ? 'selected' : ''}>会聚入射光束</option>
                        </select>
                    </div>
                    ${bType !== 'point' ? sliderRow('insp-bw', 'insp-val-bw', '光束宽度', `${(comp.beamWidthMm ?? 6).toFixed(1)} mm`, { min: 0, max: 22, step: 0.5, value: comp.beamWidthMm ?? 6 }) : ''}
                    ${bType !== 'collimated' ? sliderRow('insp-div', 'insp-val-div', '张角 / 发散角', `${(comp.divergenceDeg ?? 12).toFixed(1)}°`, { min: 2, max: 36, step: 0.5, value: comp.divergenceDeg ?? 12, accent: '#ff9f0a' }) : ''}
                    ${sliderRow('insp-pol', 'insp-val-pol', '初始线偏振角', `${Math.round(comp.polAngleDeg || 0)}°`, { min: 0, max: 180, step: 5, value: Math.round(comp.polAngleDeg || 0), accent: '#bf5af2' })}
                    ${sliderRow('insp-rays', 'insp-val-rays', '采样光线数', `${comp.rayCount || 5}`, { min: 1, max: 25, step: 2, value: comp.rayCount || 5, accent: '#30d158' })}
                `;
            } else if (comp.type === 'lens') {
                const shape = comp.shape || 'plano-convex';
                specificHTML = `
                    <div class="flex items-center justify-between gap-2 text-[11.5px]">
                        <span class="text-white/75">透镜面型</span>
                        <select id="insp-lens-shape" class="ios-select !py-1 !text-[11px] !w-[158px]">
                            <option value="plano-convex" ${shape === 'plano-convex' ? 'selected' : ''}>平凸透镜 (Plano-Convex)</option>
                            <option value="biconvex" ${shape === 'biconvex' ? 'selected' : ''}>双凸透镜 (Biconvex)</option>
                            <option value="plano-concave" ${shape === 'plano-concave' ? 'selected' : ''}>平凹透镜 (Plano-Concave)</option>
                            <option value="biconcave" ${shape === 'biconcave' ? 'selected' : ''}>双凹透镜 (Biconcave)</option>
                            <option value="meniscus" ${shape === 'meniscus' ? 'selected' : ''}>弯月透镜 (Meniscus)</option>
                        </select>
                    </div>
                    <div class="flex items-center justify-between gap-2 text-[11.5px]">
                        <span class="text-white/75">光学材料</span>
                        <select id="insp-material" class="ios-select !py-1 !text-[11px] !w-[158px]">${glassOptions}</select>
                    </div>
                    ${sliderRow('insp-fl', 'insp-val-fl', '有效焦距 |EFL|', `${Math.round(Math.abs(comp.focalLengthMm || 120))} mm`, { min: 30, max: 350, step: 5, value: Math.round(Math.abs(comp.focalLengthMm || 120)) })}
                    ${sliderRow('insp-diam', 'insp-val-diam', '外径 OD', `Ø${(comp.diameterMm || 25.4).toFixed(1)} mm`, { min: 12.7, max: 50.8, step: 1.0, value: comp.diameterMm || 25.4, accent: '#30d158' })}
                    ${sliderRow('insp-ct', 'insp-val-ct', '中心厚度 CT', `${(comp.centerThicknessMm || 4.8).toFixed(1)} mm`, { min: 2.0, max: 12.0, step: 0.2, value: comp.centerThicknessMm || 4.8, accent: '#64d2ff' })}
                `;
            } else if (comp.type === 'plate') {
                specificHTML = `
                    <div class="flex items-center justify-between gap-2 text-[11.5px]">
                        <span class="text-white/75">玻璃材料</span>
                        <select id="insp-material" class="ios-select !py-1 !text-[11px] !w-[158px]">${glassOptions}</select>
                    </div>
                    ${sliderRow('insp-thick', 'insp-val-thick', '平板厚度 d', `${(comp.thicknessMm || 12).toFixed(1)} mm`, { min: 2, max: 30, step: 0.5, value: comp.thicknessMm || 12 })}
                    ${sliderRow('insp-width', 'insp-val-width', '通光宽度', `${(comp.widthMm || 32).toFixed(0)} mm`, { min: 16, max: 50, step: 2, value: comp.widthMm || 32, accent: '#30d158' })}
                `;
            } else if (comp.type === 'prism') {
                specificHTML = `
                    <div class="flex items-center justify-between gap-2 text-[11.5px]">
                        <span class="text-white/75">棱镜材料</span>
                        <select id="insp-material" class="ios-select !py-1 !text-[11px] !w-[158px]">${glassOptions}</select>
                    </div>
                    ${sliderRow('insp-apex', 'insp-val-apex', '棱镜顶角 α', `${(comp.apexDeg || 60).toFixed(0)}°`, { min: 30, max: 90, step: 1, value: comp.apexDeg || 60, accent: '#ff9f0a' })}
                    ${sliderRow('insp-side', 'insp-val-side', '棱镜腰长', `${(comp.sideMm || 25).toFixed(0)} mm`, { min: 15, max: 50, step: 1, value: comp.sideMm || 25 })}
                `;
            } else if (comp.type === 'right-prism') {
                specificHTML = `
                    <div class="flex items-center justify-between gap-2 text-[11.5px]">
                        <span class="text-white/75">棱镜材料</span>
                        <select id="insp-material" class="ios-select !py-1 !text-[11px] !w-[158px]">${glassOptions}</select>
                    </div>
                    ${sliderRow('insp-size', 'insp-val-size', '直角边长', `${(comp.sizeMm || 25).toFixed(0)} mm`, { min: 15, max: 45, step: 1, value: comp.sizeMm || 25 })}
                `;
            } else if (comp.type === 'grating') {
                const gm = comp.gratingMode || 'reflective';
                const so = comp.showOrders || 'all';
                specificHTML = `
                    <div class="flex items-center justify-between gap-2 text-[11.5px]">
                        <span class="text-white/75">光栅类型</span>
                        <select id="insp-grating-mode" class="ios-select !py-1 !text-[11px] !w-[152px]">
                            <option value="reflective" ${gm === 'reflective' ? 'selected' : ''}>反射式光栅</option>
                            <option value="transmissive" ${gm === 'transmissive' ? 'selected' : ''}>透射式光栅</option>
                        </select>
                    </div>
                    <div class="flex items-center justify-between gap-2 text-[11.5px]">
                        <span class="text-white/75">衍射级次</span>
                        <select id="insp-grating-orders" class="ios-select !py-1 !text-[11px] !w-[152px]">
                            <option value="all" ${so === 'all' ? 'selected' : ''}>0 级 + ±1 级</option>
                            <option value="first" ${so === 'first' ? 'selected' : ''}>仅 +1 级光谱</option>
                        </select>
                    </div>
                    ${sliderRow('insp-lpmm', 'insp-val-lpmm', '刻线密度', `${Math.round(comp.linesPerMm || 600)} lp/mm`, { min: 150, max: 1800, step: 50, value: Math.round(comp.linesPerMm || 600), accent: '#ff9f0a' })}
                    ${sliderRow('insp-diam', 'insp-val-diam', '有效口径', `Ø${(comp.diameterMm || 25.4).toFixed(1)} mm`, { min: 15, max: 50, step: 1, value: comp.diameterMm || 25.4 })}
                `;
            } else if (comp.type === 'mirror') {
                specificHTML = `
                    ${sliderRow('insp-refl', 'insp-val-refl', '反射率 R', `${Math.round((comp.reflectivity ?? 0.99) * 100)}%`, { min: 10, max: 100, step: 1, value: Math.round((comp.reflectivity ?? 0.99) * 100), accent: '#30d158' })}
                    ${sliderRow('insp-diam', 'insp-val-diam', '镜片口径', `Ø${(comp.diameterMm || 25.4).toFixed(1)} mm`, { min: 12.7, max: 50.8, step: 1, value: comp.diameterMm || 25.4 })}
                `;
            } else if (comp.type === 'curved-mirror') {
                const fl = Math.round(comp.focalLengthMm || 120);
                specificHTML = `
                    ${sliderRow('insp-cfl', 'insp-val-cfl', '焦距 f (正凹/负凸)', `${fl > 0 ? '+' : ''}${fl} mm (R=${fl * 2})`, { min: -300, max: 300, step: 10, value: fl, accent: '#ff9f0a' })}
                    ${sliderRow('insp-refl', 'insp-val-refl', '反射率 R', `${Math.round((comp.reflectivity ?? 0.96) * 100)}%`, { min: 20, max: 100, step: 1, value: Math.round((comp.reflectivity ?? 0.96) * 100), accent: '#30d158' })}
                    ${sliderRow('insp-diam', 'insp-val-diam', '镜片口径', `Ø${(comp.diameterMm || 25.4).toFixed(1)} mm`, { min: 15, max: 50.8, step: 1, value: comp.diameterMm || 25.4 })}
                `;
            } else if (comp.type === 'beamsplitter') {
                const ratio = Math.round((comp.splitRatio ?? 0.5) * 100);
                specificHTML = `
                    ${sliderRow('insp-split', 'insp-val-split', '分光比 R : T', `${ratio}% : ${100 - ratio}%`, { min: 10, max: 90, step: 5, value: ratio, accent: '#bf5af2' })}
                    ${sliderRow('insp-size', 'insp-val-size', '立方边长', `${(comp.sizeMm || 25.4).toFixed(1)} mm`, { min: 12.7, max: 50.8, step: 2.5, value: comp.sizeMm || 25.4 })}
                `;
            } else if (comp.type === 'polarizer') {
                const fm = comp.filterMode || 'polarizer';
                const od = Number(comp.opticalDensity ?? 0.3);
                specificHTML = `
                    <div class="flex items-center justify-between gap-2 text-[11.5px]">
                        <span class="text-white/75">器件模式</span>
                        <select id="insp-filter-mode" class="ios-select !py-1 !text-[11px] !w-[152px]">
                            <option value="polarizer" ${fm === 'polarizer' ? 'selected' : ''}>线偏振片 (马吕斯)</option>
                            <option value="nd" ${fm === 'nd' ? 'selected' : ''}>中性密度 ND 衰减</option>
                        </select>
                    </div>
                    ${fm === 'polarizer'
                        ? sliderRow('insp-polaxis', 'insp-val-polaxis', '透振轴角度', `${Math.round(comp.polAxisDeg || 0)}°`, { min: 0, max: 180, step: 1, value: Math.round(comp.polAxisDeg || 0), accent: '#bf5af2' })
                        : sliderRow('insp-od', 'insp-val-od', '光密度 OD', `OD ${od.toFixed(2)} (T ${(Math.pow(10, -od) * 100).toFixed(0)}%)`, { min: 0, max: 2.0, step: 0.05, value: od, accent: '#ff9f0a' })}
                    ${sliderRow('insp-diam', 'insp-val-diam', '通光口径', `Ø${(comp.diameterMm || 25.4).toFixed(1)} mm`, { min: 15, max: 50.8, step: 1, value: comp.diameterMm || 25.4 })}
                `;
            } else if (comp.type === 'aperture') {
                specificHTML = sliderRow('insp-ca', 'insp-val-ca', '通光孔径 CA', `${(comp.clearApertureMm || 10).toFixed(1)} mm`, { min: 1, max: 25, step: 0.5, value: comp.clearApertureMm || 10 });
            } else if (comp.type === 'beam-dump') {
                specificHTML = sliderRow('insp-diam', 'insp-val-diam', '吸收口直径', `Ø${(comp.diameterMm || 35.6).toFixed(1)} mm`, { min: 20, max: 45, step: 1, value: comp.diameterMm || 35.6, accent: '#ff453a' });
            } else if (comp.type === 'detector') {
                const ds = comp.detectorStyle || 'screen';
                specificHTML = `
                    <div class="flex items-center justify-between gap-2 text-[11.5px]">
                        <span class="text-white/75">探测器机身</span>
                        <select id="insp-det-style" class="ios-select !py-1 !text-[11px] !w-[152px]">
                            <option value="screen" ${ds === 'screen' ? 'selected' : ''}>EO #58-509 对准靶</option>
                            <option value="im264" ${ds === 'im264' ? 'selected' : ''}>FLIR Blackfly IMX264</option>
                            <option value="cs165" ${ds === 'cs165' ? 'selected' : ''}>EO Compact CMOS</option>
                            <option value="scmos1" ${ds === 'scmos1' ? 'selected' : ''}>Hamamatsu ORCA sCMOS</option>
                        </select>
                    </div>
                    ${sliderRow('insp-diam', 'insp-val-diam', '靶面有效宽度', `${(comp.diameterMm || 36).toFixed(0)} mm`, { min: 10, max: 80, step: 2, value: comp.diameterMm || 36, accent: '#30d158' })}
                `;
            }

            const numCls = 'w-16 bg-white/10 border border-white/15 rounded-md px-1.5 py-0.5 text-right font-mono-num text-[11px] text-white outline-none focus:border-[#0a84ff]';
            const isEnabled = comp.enabled !== false;

            return `
                <div class="ios-group ios-group-pad flex flex-col gap-2.5">
                    <div class="flex items-center justify-between gap-1.5">
                        <input id="insp-name" type="text" value="${comp.name}" class="min-w-0 flex-1 bg-white/8 border border-white/12 rounded-md px-2 py-0.5 text-[12px] font-semibold text-white outline-none focus:border-[#0a84ff]" title="修改器件名称" />
                        <div class="inline-flex items-center gap-1 shrink-0">
                            <button data-toggle-comp="${comp.id}" class="px-1.5 py-0.5 rounded-md ${isEnabled ? 'bg-[#30d158]/20 text-[#30d158]' : 'bg-white/10 text-white/45'} text-[10.5px] transition cursor-pointer" title="启用或临时旁路该器件">${isEnabled ? '启用' : '旁路'}</button>
                            <button data-focus="${comp.id}" class="px-1.5 py-0.5 rounded-md bg-white/10 hover:bg-[#0a84ff]/40 text-white/80 hover:text-white text-[10.5px] transition cursor-pointer">聚焦</button>
                            <button data-dup-comp="${comp.id}" class="px-1.5 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-white/80 hover:text-white text-[10.5px] transition cursor-pointer">复制</button>
                            <button data-delete-comp="${comp.id}" class="px-1.5 py-0.5 rounded-md bg-red-500/20 hover:bg-red-500/45 text-red-300 text-[10.5px] transition cursor-pointer">删</button>
                        </div>
                    </div>

                    <div class="flex flex-col gap-1">
                        <div class="flex items-center justify-between text-[11.5px]">
                            <span class="text-white/75">位置 X (mm)</span>
                            <input id="insp-num-x" type="number" min="-650" max="650" step="${Math.max(1, engine.snapMm || 1)}" value="${Math.round(comp.xMm)}" class="${numCls}" />
                        </div>
                        <input id="insp-x" type="range" min="-625" max="625" step="${Math.max(1, engine.snapMm || 1)}" value="${Math.round(comp.xMm)}" style="--slider-accent:#30d158;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1">
                        <div class="flex items-center justify-between text-[11.5px]">
                            <span class="text-white/75">位置 Z (mm)</span>
                            <input id="insp-num-z" type="number" min="-240" max="240" step="${Math.max(1, engine.snapMm || 1)}" value="${Math.round(comp.zMm)}" class="${numCls}" />
                        </div>
                        <input id="insp-z" type="range" min="-225" max="225" step="${Math.max(1, engine.snapMm || 1)}" value="${Math.round(comp.zMm)}" style="--slider-accent:#30d158;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <div class="flex items-center justify-between text-[11.5px]">
                            <span class="text-white/75">偏航角 Yaw (°)</span>
                            <input id="insp-num-yaw" type="number" min="-180" max="180" step="1" value="${Math.round(comp.yawDeg)}" class="${numCls}" />
                        </div>
                        <input id="insp-yaw" type="range" min="-180" max="180" step="1" value="${Math.round(comp.yawDeg)}" style="--slider-accent:#ff9f0a;" class="ios-slider" />
                        <div class="grid grid-cols-5 gap-1">
                            <button data-nudge-yaw="-45" class="studio-quick-btn">-45°</button>
                            <button data-nudge-yaw="-5" class="studio-quick-btn">-5°</button>
                            <button data-set-yaw="0" class="studio-quick-btn">0°</button>
                            <button data-nudge-yaw="5" class="studio-quick-btn">+5°</button>
                            <button data-nudge-yaw="45" class="studio-quick-btn">+45°</button>
                        </div>
                    </div>
                    ${specificHTML}
                </div>
            `;
        }

        function syncInspectorAndTree() {
            $('panel-inspector').innerHTML = renderInspectorHTML(engine.getSelected());

            if (leftDockEl) {
                const badge = leftDockEl.querySelector('#tree-comp-badge');
                if (badge) badge.textContent = String(engine.components.length);
                const treeEl = leftDockEl.querySelector('#sandbox-scene-tree');
                if (treeEl) {
                    treeEl.innerHTML = engine.components.map(c => {
                        const off = c.enabled === false;
                        return `
                        <div data-select-comp="${c.id}" class="studio-nav-item !py-1.5 !px-2 ${c.id === engine.selectedId ? 'is-active' : ''} ${off ? 'opacity-45' : ''}">
                            <span class="studio-nav-dot"></span>
                            <span class="min-w-0 flex-1 text-left text-[11.5px] font-medium truncate ${off ? 'line-through' : ''}">${c.name}</span>
                            <span class="inline-flex items-center gap-0.5 shrink-0">
                                <button data-toggle-comp="${c.id}" class="w-5 h-5 rounded hover:bg-white/15 inline-flex items-center justify-center text-[10px] ${off ? 'text-white/35' : 'text-[#30d158]'}" title="启用 / 旁路">●</button>
                                <button data-focus="${c.id}" class="w-5 h-5 rounded hover:bg-white/15 inline-flex items-center justify-center text-white/55 hover:text-[#64d2ff]" title="聚焦">◎</button>
                                <button data-delete-comp="${c.id}" class="w-5 h-5 rounded hover:bg-red-500/30 inline-flex items-center justify-center text-white/45 hover:text-red-300" title="删除">×</button>
                            </span>
                        </div>
                    `;
                    }).join('');
                }
            }

            $('sandbox-bom-body').innerHTML = engine.components.map(c => {
                const meta = SANDBOX_CATALOG.find(m => m.type === c.type);
                return `
                    <tr class="hover:bg-white/5 transition ${c.enabled === false ? 'opacity-45' : ''}">
                        <td class="py-1.5 px-2.5 font-medium text-white whitespace-nowrap">${c.name}</td>
                        <td class="py-1.5 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">${meta ? meta.vendor : c.type}</td>
                        <td class="py-1.5 px-2.5 font-mono-num text-white/60">(${Math.round(c.xMm)}, ${Math.round(c.zMm)}) · ${Math.round(c.yawDeg)}°</td>
                        <td class="py-1.5 px-2.5 text-right"><button data-focus="${c.id}" class="px-2 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[10.5px] transition cursor-pointer">聚焦</button></td>
                    </tr>
                `;
            }).join('');

            const depthSlider = $('sb-max-depth');
            const depthVal = $('sb-val-depth');
            if (depthSlider) depthSlider.value = String(engine.maxDepth);
            if (depthVal) depthVal.textContent = String(engine.maxDepth);
            syncAllSliders(uiRoot);
        }

        function syncHUD(res) {
            $('hud-comp-count').textContent = `${engine.components.length} 器件`;
            $('hud-ray-count').textContent = `Rays ${res.trace.segments.length}`;
            const st = res.primaryStats;
            if (st && st.hitCount > 0) {
                const rmsStr = st.rmsRadiusMm >= 1 ? `${st.rmsRadiusMm.toFixed(2)}mm` : `${st.rmsRadiusUm.toFixed(0)}µm`;
                $('hud-rms').textContent = `RMS ${rmsStr}`;
                $('caption-profile').textContent = `${res.activeDetector.name} · ${st.hitCount} 命中 · P ${(st.totalIntensity * 100).toFixed(0)}%`;
                $('caption-spot').textContent = `RMS ${rmsStr} · TIR ${res.trace.tirCount}`;
            } else {
                $('hud-rms').textContent = 'RMS --';
                $('caption-profile').textContent = '调整角度对准探测器';
                $('caption-spot').textContent = `无命中点 · TIR ${res.trace.tirCount}`;
            }

            uiRoot.querySelectorAll('.preset-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.preset === store.preset);
            });
            uiRoot.querySelectorAll('.snap-btn').forEach(btn => {
                btn.classList.toggle('is-active', Number(btn.dataset.snap) === engine.snapMm);
            });
        }

        function runSimulation(rebuildUi = true) {
            latestResult = engine.evaluate();
            canvas2D.renderAll(latestResult);
            scene3D.syncState(latestResult);
            syncHUD(latestResult);
            if (rebuildUi) syncInspectorAndTree();
        }

        const handleActionClick = e => {
            if (e.target.closest('[data-no-drag]')) e.stopPropagation();

            const collapseWin = e.target.closest('[data-collapse-win]');
            if (collapseWin) { windowManager.collapse(collapseWin.dataset.collapseWin); return; }
            const closeWin = e.target.closest('[data-close-win]');
            if (closeWin) { windowManager.toggle(closeWin.dataset.closeWin, false); return; }
            const expandWin = e.target.closest('[data-expand-win]');
            if (expandWin) { windowManager.expand(expandWin.dataset.expandWin); return; }

            const presetBtn = e.target.closest('[data-preset]');
            if (presetBtn) {
                store.preset = presetBtn.dataset.preset;
                const p = engine.loadPreset(store.preset);
                scene3D.rebuildHardware();
                runSimulation(true);
                windowManager.showToast(`已载入沙盒：${p.label}`);
                return;
            }

            const snapBtn = e.target.closest('[data-snap]');
            if (snapBtn) {
                engine.snapMm = Number(snapBtn.dataset.snap);
                syncHUD(latestResult);
                syncInspectorAndTree();
                return;
            }

            const addBtn = e.target.closest('[data-add-type]');
            if (addBtn) {
                store.preset = null;
                const comp = engine.addComponent(addBtn.dataset.addType);
                if (comp) {
                    scene3D.rebuildHardware();
                    runSimulation(true);
                    windowManager.showToast(`已添加：${comp.name}`);
                }
                return;
            }

            const toggleBtn = e.target.closest('[data-toggle-comp]');
            if (toggleBtn) {
                e.stopPropagation();
                const comp = engine.toggleEnabled(toggleBtn.dataset.toggleComp);
                if (comp) {
                    runSimulation(true);
                    windowManager.showToast(`${comp.name}：${comp.enabled === false ? '已旁路' : '已启用'}`);
                }
                return;
            }

            const delBtn = e.target.closest('[data-delete-comp]');
            if (delBtn) {
                e.stopPropagation();
                store.preset = null;
                engine.removeComponent(delBtn.dataset.deleteComp);
                scene3D.rebuildHardware();
                runSimulation(true);
                windowManager.showToast('已移除器件');
                return;
            }

            const dupBtn = e.target.closest('[data-dup-comp]');
            if (dupBtn) {
                e.stopPropagation();
                store.preset = null;
                const copy = engine.duplicateComponent(dupBtn.dataset.dupComp);
                if (copy) {
                    scene3D.rebuildHardware();
                    runSimulation(true);
                    windowManager.showToast(`已复制：${copy.name}`);
                }
                return;
            }

            const focusBtn = e.target.closest('[data-focus]');
            if (focusBtn) {
                e.stopPropagation();
                const cid = focusBtn.dataset.focus;
                engine.selectedId = cid;
                scene3D.focusComponent(cid);
                syncInspectorAndTree();
                if (latestResult) scene3D.syncState(latestResult);
                setActiveCamButton(null);
                return;
            }

            const selBtn = e.target.closest('[data-select-comp]');
            if (selBtn) {
                engine.selectedId = selBtn.dataset.selectComp;
                syncInspectorAndTree();
                if (latestResult) scene3D.syncState(latestResult);
                return;
            }

            const nudgeYaw = e.target.closest('[data-nudge-yaw]');
            if (nudgeYaw) {
                const sel = engine.getSelected();
                if (sel) {
                    engine.updateComponent(sel.id, { yawDeg: sel.yawDeg + Number(nudgeYaw.dataset.nudgeYaw) });
                    syncInspectorValuesOnly(sel);
                    runSimulation(false);
                }
                return;
            }

            const setYaw = e.target.closest('[data-set-yaw]');
            if (setYaw) {
                const sel = engine.getSelected();
                if (sel) {
                    engine.updateComponent(sel.id, { yawDeg: Number(setYaw.dataset.setYaw) });
                    syncInspectorValuesOnly(sel);
                    runSimulation(false);
                }
                return;
            }

            const camBtn = e.target.closest('[data-cam]');
            if (camBtn) {
                const preset = camBtn.dataset.cam;
                scene3D.setCameraPreset(preset);
                setActiveCamButton(preset);
            }
        };

        const onPointerDownStop = e => {
            if (e.target.closest('[data-no-drag]')) e.stopPropagation();
        };

        const onInput = e => {
            const t = e.target;
            if (t.classList.contains('ios-slider')) syncSliderFill(t);

            if (t.id === 'sb-max-depth') {
                engine.maxDepth = Math.max(4, Math.min(20, Number(t.value) || 12));
                const dv = $('sb-val-depth');
                if (dv) dv.textContent = String(engine.maxDepth);
                runSimulation(false);
                return;
            }

            const sel = engine.getSelected();
            if (!sel) return;

            if (t.id === 'insp-name') {
                sel.name = t.value.trim() || sel.name;
                runSimulation(false);
            } else if (t.id === 'insp-x' || t.id === 'insp-num-x') {
                engine.updateComponent(sel.id, { xMm: Number(t.value) });
                syncInspectorValuesOnly(sel);
                runSimulation(false);
            } else if (t.id === 'insp-z' || t.id === 'insp-num-z') {
                engine.updateComponent(sel.id, { zMm: Number(t.value) });
                syncInspectorValuesOnly(sel);
                runSimulation(false);
            } else if (t.id === 'insp-yaw' || t.id === 'insp-num-yaw') {
                engine.updateComponent(sel.id, { yawDeg: Number(t.value) });
                syncInspectorValuesOnly(sel);
                runSimulation(false);
            } else if (t.id === 'insp-fl') {
                engine.updateComponent(sel.id, { focalLengthMm: Number(t.value) });
                $('insp-val-fl').textContent = `${Math.round(sel.focalLengthMm)} mm`;
                runSimulation(false);
            } else if (t.id === 'insp-cfl') {
                let v = Number(t.value);
                if (Math.abs(v) < 30) v = v < 0 ? -30 : 30;
                engine.updateComponent(sel.id, { focalLengthMm: v });
                $('insp-val-cfl').textContent = `${v > 0 ? '+' : ''}${Math.round(v)} mm (R=${Math.round(v * 2)})`;
                runSimulation(false);
            } else if (t.id === 'insp-wl') {
                const wl = Number(t.value);
                engine.updateComponent(sel.id, { wavelengthNm: wl });
                $('insp-val-wl').textContent = `${wl.toFixed(1)} nm`;
                t.style.setProperty('--slider-accent', wavelengthToCss(wl));
                syncSliderFill(t);
                runSimulation(false);
            } else if (t.id === 'insp-bw') {
                engine.updateComponent(sel.id, { beamWidthMm: Number(t.value) });
                $('insp-val-bw').textContent = `${sel.beamWidthMm.toFixed(1)} mm`;
                runSimulation(false);
            } else if (t.id === 'insp-div') {
                engine.updateComponent(sel.id, { divergenceDeg: Number(t.value) });
                $('insp-val-div').textContent = `${sel.divergenceDeg.toFixed(1)}°`;
                runSimulation(false);
            } else if (t.id === 'insp-pol') {
                engine.updateComponent(sel.id, { polAngleDeg: Number(t.value) });
                $('insp-val-pol').textContent = `${Math.round(sel.polAngleDeg)}°`;
                runSimulation(false);
            } else if (t.id === 'insp-rays') {
                engine.updateComponent(sel.id, { rayCount: Number(t.value) });
                $('insp-val-rays').textContent = `${sel.rayCount}`;
                runSimulation(false);
            } else if (t.id === 'insp-ct') {
                engine.updateComponent(sel.id, { centerThicknessMm: Number(t.value) });
                $('insp-val-ct').textContent = `${sel.centerThicknessMm.toFixed(1)} mm`;
                runSimulation(false);
            } else if (t.id === 'insp-diam') {
                engine.updateComponent(sel.id, { diameterMm: Number(t.value) });
                const lbl = $('insp-val-diam');
                if (lbl) lbl.textContent = sel.type === 'detector' ? `${sel.diameterMm.toFixed(0)} mm` : `Ø${sel.diameterMm.toFixed(1)} mm`;
                scene3D.rebuildHardware();
                runSimulation(false);
            } else if (t.id === 'insp-thick') {
                engine.updateComponent(sel.id, { thicknessMm: Number(t.value) });
                $('insp-val-thick').textContent = `${sel.thicknessMm.toFixed(1)} mm`;
                scene3D.rebuildHardware();
                runSimulation(false);
            } else if (t.id === 'insp-width') {
                engine.updateComponent(sel.id, { widthMm: Number(t.value) });
                $('insp-val-width').textContent = `${sel.widthMm.toFixed(0)} mm`;
                scene3D.rebuildHardware();
                runSimulation(false);
            } else if (t.id === 'insp-apex') {
                engine.updateComponent(sel.id, { apexDeg: Number(t.value) });
                $('insp-val-apex').textContent = `${sel.apexDeg.toFixed(0)}°`;
                scene3D.rebuildHardware();
                runSimulation(false);
            } else if (t.id === 'insp-side') {
                engine.updateComponent(sel.id, { sideMm: Number(t.value) });
                $('insp-val-side').textContent = `${sel.sideMm.toFixed(0)} mm`;
                scene3D.rebuildHardware();
                runSimulation(false);
            } else if (t.id === 'insp-size') {
                engine.updateComponent(sel.id, { sizeMm: Number(t.value) });
                $('insp-val-size').textContent = `${sel.sizeMm.toFixed(1)} mm`;
                scene3D.rebuildHardware();
                runSimulation(false);
            } else if (t.id === 'insp-lpmm') {
                engine.updateComponent(sel.id, { linesPerMm: Number(t.value) });
                $('insp-val-lpmm').textContent = `${Math.round(sel.linesPerMm)} lp/mm`;
                runSimulation(false);
            } else if (t.id === 'insp-refl') {
                const pct = Number(t.value);
                engine.updateComponent(sel.id, { reflectivity: pct / 100 });
                $('insp-val-refl').textContent = `${Math.round(pct)}%`;
                runSimulation(false);
            } else if (t.id === 'insp-split') {
                const pct = Number(t.value);
                engine.updateComponent(sel.id, { splitRatio: pct / 100 });
                $('insp-val-split').textContent = `${Math.round(pct)}% : ${100 - Math.round(pct)}%`;
                runSimulation(false);
            } else if (t.id === 'insp-polaxis') {
                engine.updateComponent(sel.id, { polAxisDeg: Number(t.value) });
                $('insp-val-polaxis').textContent = `${Math.round(sel.polAxisDeg)}°`;
                runSimulation(false);
            } else if (t.id === 'insp-od') {
                const od = Number(t.value);
                engine.updateComponent(sel.id, { opticalDensity: od });
                $('insp-val-od').textContent = `OD ${od.toFixed(2)} (T ${(Math.pow(10, -od) * 100).toFixed(0)}%)`;
                runSimulation(false);
            } else if (t.id === 'insp-ca') {
                engine.updateComponent(sel.id, { clearApertureMm: Number(t.value) });
                $('insp-val-ca').textContent = `${sel.clearApertureMm.toFixed(1)} mm`;
                const node = scene3D.compNodes.get(sel.id);
                if (node && node.setClearAperture) node.setClearAperture(sel.clearApertureMm);
                runSimulation(false);
            }
        };

        const onChange = e => {
            const t = e.target;
            const sel = engine.getSelected();
            if (!sel) return;
            if (t.id === 'insp-material') {
                engine.updateComponent(sel.id, { material: t.value });
                runSimulation(false);
            } else if (t.id === 'insp-spectrum') {
                engine.updateComponent(sel.id, { spectrumMode: t.value });
                runSimulation(true);
            } else if (t.id === 'insp-beamtype') {
                engine.updateComponent(sel.id, { beamType: t.value });
                runSimulation(true);
            } else if (t.id === 'insp-lens-shape') {
                engine.updateComponent(sel.id, { shape: t.value });
                scene3D.rebuildHardware();
                runSimulation(false);
            } else if (t.id === 'insp-grating-mode') {
                engine.updateComponent(sel.id, { gratingMode: t.value });
                runSimulation(false);
            } else if (t.id === 'insp-grating-orders') {
                engine.updateComponent(sel.id, { showOrders: t.value });
                runSimulation(false);
            } else if (t.id === 'insp-filter-mode') {
                engine.updateComponent(sel.id, { filterMode: t.value });
                runSimulation(true);
            } else if (t.id === 'insp-det-style') {
                engine.updateComponent(sel.id, { detectorStyle: t.value });
                scene3D.rebuildHardware();
                runSimulation(false);
            }
        };

        const onKeyDown = e => {
            if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;
            const sel = engine.getSelected();
            if (!sel) return;

            const step = engine.snapMm || 5;
            const rotStep = e.shiftKey ? 1 : 5;

            if (e.key === 'q' || e.key === 'Q') {
                engine.updateComponent(sel.id, { yawDeg: sel.yawDeg - rotStep });
                syncInspectorValuesOnly(sel);
                runSimulation(false);
            } else if (e.key === 'e' || e.key === 'E') {
                engine.updateComponent(sel.id, { yawDeg: sel.yawDeg + rotStep });
                syncInspectorValuesOnly(sel);
                runSimulation(false);
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                engine.updateComponent(sel.id, { xMm: sel.xMm - step });
                syncInspectorValuesOnly(sel);
                runSimulation(false);
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                engine.updateComponent(sel.id, { xMm: sel.xMm + step });
                syncInspectorValuesOnly(sel);
                runSimulation(false);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                engine.updateComponent(sel.id, { zMm: sel.zMm - step });
                syncInspectorValuesOnly(sel);
                runSimulation(false);
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                engine.updateComponent(sel.id, { zMm: sel.zMm + step });
                syncInspectorValuesOnly(sel);
                runSimulation(false);
            } else if (e.key === 'Delete' || e.key === 'Backspace') {
                store.preset = null;
                engine.removeComponent(sel.id);
                scene3D.rebuildHardware();
                runSimulation(true);
                windowManager.showToast('已删除选中器件');
            }
        };

        uiRoot.addEventListener('click', handleActionClick);
        uiRoot.addEventListener('pointerdown', onPointerDownStop);
        uiRoot.addEventListener('input', onInput);
        uiRoot.addEventListener('change', onChange);
        if (leftDockEl) leftDockEl.addEventListener('click', handleActionClick);
        window.addEventListener('keydown', onKeyDown);

        scene3D.mount();
        runSimulation(true);
        stage.setLaptopFeed({
            expName: '自由光路搭建沙盒',
            panes: [
                { title: '光斑剖面', color: '#30d158', canvas: canvas2D.profileCanvas },
                { title: '点列图', color: '#ff9f0a', canvas: canvas2D.spotCanvas },
                { title: '光程 OPL', color: '#0a84ff', canvas: canvas2D.oplCanvas }
            ],
            getStatus: () => latestResult
                ? `${engine.components.length} 器件 · Rays ${latestResult.trace.segments.length}`
                : 'LIVE'
        });

        return {
            onPrefsChange(nextPrefs) {
                store.view.showRays = nextPrefs.showRays;
                store.view.animate = nextPrefs.animate;
                store.view.showBeamGlow = nextPrefs.showBeamGlow;
                store.view.showLabels = nextPrefs.showLabels;
                if (latestResult) scene3D.syncState(latestResult);
            },
            onLightChange() {
                if (latestResult) scene3D.syncState(latestResult);
            },
            reset() {
                store.preset = 'prismDispersion';
                engine.snapMm = 25;
                engine.maxDepth = 12;
                engine.loadPreset(store.preset);
                scene3D.rebuildHardware();
                runSimulation(true);
                scene3D.setCameraPreset('iso');
                setActiveCamButton('iso');
                windowManager.showToast('已重置沙盒光路');
            },
            resetCamera() {
                scene3D.setCameraPreset('iso');
                setActiveCamButton('iso');
            },
            unmount() {
                uiRoot.removeEventListener('click', handleActionClick);
                uiRoot.removeEventListener('pointerdown', onPointerDownStop);
                uiRoot.removeEventListener('input', onInput);
                uiRoot.removeEventListener('change', onChange);
                if (leftDockEl) leftDockEl.removeEventListener('click', handleActionClick);
                window.removeEventListener('keydown', onKeyDown);
                if (typeof setLeftCustomPanel === 'function') setLeftCustomPanel(null);
                canvas2D.destroy();
                scene3D.destroy();
                windowManager.clearBindings();
                uiRoot.innerHTML = '';
            }
        };
    }
};

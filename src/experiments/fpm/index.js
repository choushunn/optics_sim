/**
 * 傅里叶叠层显微 (FPM) 实验插件入口 (严格遵循平台统一 Experiment Contract)
 */
import { WAVELENGTHS } from '../../core/catalog.js';
import { syncSliderFill, syncAllSliders } from '../../ui/controls.js';
import {
    FPM_N_HR,
    FPM_OBJECTIVES,
    FPM_SAMPLE_MAP,
    FpmEngine,
    computeFpmMetrics
} from './engine.js';
import { FpmCanvas2DView } from './canvas-2d.js';
import { FpmScene3D, FPM_FOCUS_LABELS } from './scene-3d.js';
import { buildFpmMarkup } from './template.js';

const DEFAULT_PARAMS = Object.freeze({
    sampleType: 'usaf',
    customFileName: '',
    wavelength: 'green',
    objectiveKey: '4x',
    ledGrid: 7,
    ledPitchMm: 4.0,
    ledHeightMm: 55,
    defocusUm: 0,
    noisePct: 0.5,
    algorithm: 'rpie',
    maxIters: 50,
    recoverPupil: true
});

export const FpmExperiment = {
    id: 'fpm',
    name: '傅里叶叠层显微 (FPM)',
    shortName: '叠层显微',
    summary: '多角度 LED 阵列照明、合成大数值孔径超分辨与叠层定量相位恢复',

    mount(host) {
        const { stage, uiRoot, windowManager, prefs } = host;
        uiRoot.innerHTML = buildFpmMarkup();
        windowManager.bindRoot(uiRoot);

        const store = {
            params: { ...DEFAULT_PARAMS },
            view: {
                showRays: prefs.showRays,
                animatePhotons: prefs.animate,
                showBeamGlow: prefs.showBeamGlow,
                showLabels: prefs.showLabels,
                ampMode: 'rec',     // 'rec' | 'split' | 'gt'
                splitRatio: 0.5,
                phaseMode: 'rec'    // 'rec' | 'gt' | 'pupil'
            },
            runtime: {
                activeLedIdx: 0,
                scannedCount: 1,
                iterCount: 0,
                isRunning: false,
                runPhase: 'idle',   // 'idle' | 'scanning' | 'reconstructing'
                lossHistory: [],
                lastAmpRmse: null,
                lastPhaseRmse: null,
                metrics: null
            }
        };

        const $ = id => uiRoot.querySelector('#' + id);
        const engine = new FpmEngine();

        const canvas2D = new FpmCanvas2DView({
            lrCanvas: $('canvas-lr'),
            specCanvas: $('canvas-spectrum'),
            ampCanvas: $('canvas-amp'),
            phaseCanvas: $('canvas-phase'),
            lossCanvas: $('canvas-loss'),
            onSplitChange: ratio => {
                store.view.splitRatio = ratio;
                canvas2D.render(engine, store.runtime.metrics || computeFpmMetrics(store.params), store);
            }
        });

        const scene3D = new FpmScene3D(stage, {
            sample3DCanvas: canvas2D.sample3DCanvas,
            specCanvas: canvas2D.specCanvas,
            lrCanvas: canvas2D.lrCanvas
        }, store, engine);

        let ledDotElements = [];
        let tickDivider = 0;

        function setActiveCamButton(camKey) {
            uiRoot.querySelectorAll('.cam-btn').forEach(btn => {
                btn.classList.toggle('is-active', camKey !== null && btn.dataset.cam === camKey);
            });
        }
        stage.onUserOrbit = () => setActiveCamButton(null);

        function stopRunFPM() {
            store.runtime.isRunning = false;
            store.runtime.runPhase = 'idle';
            syncRunButton();
            syncReadouts();
        }

        function executeOneIteration(renderNow = true) {
            const res = engine.runOneIteration(store.params, store.runtime.iterCount);
            store.runtime.iterCount += 1;
            store.runtime.scannedCount = engine.leds.length;
            store.runtime.lossHistory.push(res.dataRmse);
            store.runtime.lastAmpRmse = res.ampRmse;
            store.runtime.lastPhaseRmse = res.phaseRmse;
            if (renderNow) {
                syncLedMatrixDOM();
                syncReadouts();
                canvas2D.render(engine, store.runtime.metrics, store);
                scene3D.syncGeometry();
            }
        }

        function onStageTick() {
            if (!store.runtime.isRunning) return;
            const leds = engine.leds;
            if (store.runtime.runPhase === 'scanning') {
                tickDivider++;
                if (tickDivider >= 2) {
                    tickDivider = 0;
                    if (store.runtime.scannedCount < leds.length) {
                        store.runtime.activeLedIdx = store.runtime.scannedCount;
                        store.runtime.scannedCount += 1;
                        syncLedMatrixDOM();
                        syncReadouts();
                        canvas2D.render(engine, store.runtime.metrics, store);
                        scene3D.syncGeometry();
                    } else {
                        store.runtime.runPhase = 'reconstructing';
                        store.runtime.activeLedIdx = 0;
                        syncRunButton();
                        windowManager.showToast(`已采集 ${leds.length} 帧，启动 ${store.params.algorithm.toUpperCase()} 叠层重建`);
                    }
                }
            } else if (store.runtime.runPhase === 'reconstructing') {
                // 前 15 轮慢速教学演示（每 2 帧 1 轮），后续高轮次自适应加速（每帧 1-2 轮），兼顾直观性与 50-150 轮流畅度
                const earlyPhase = store.runtime.iterCount < 15;
                if (earlyPhase) {
                    tickDivider++;
                    if (tickDivider < 2) return;
                    tickDivider = 0;
                }
                const batch = earlyPhase ? 1 : (store.params.maxIters >= 90 ? 2 : 1);
                for (let b = 0; b < batch && store.runtime.iterCount < store.params.maxIters; b++) {
                    executeOneIteration(false);
                }
                syncLedMatrixDOM();
                syncReadouts();
                canvas2D.render(engine, store.runtime.metrics, store);
                scene3D.syncGeometry();
                if (store.runtime.iterCount >= store.params.maxIters) {
                    stopRunFPM();
                    windowManager.showToast(`重建完成 (${store.runtime.iterCount} 轮) · 合成 NA ${store.runtime.metrics.naSyn.toFixed(2)}`);
                }
            } else if (store.runtime.runPhase === 'fast') {
                // 时间片分帧极速重建（单帧预算 ≤ 18 ms，避免 150 轮 × 81 LED 阻塞主线程）
                const tStart = performance.now();
                let steps = 0;
                while (store.runtime.iterCount < store.params.maxIters && (steps === 0 || performance.now() - tStart < 18)) {
                    executeOneIteration(false);
                    steps++;
                }
                syncLedMatrixDOM();
                syncReadouts();
                canvas2D.render(engine, store.runtime.metrics, store);
                scene3D.syncGeometry();
                if (store.runtime.iterCount >= store.params.maxIters) {
                    const total = store.runtime.iterCount;
                    stopRunFPM();
                    windowManager.showToast(`极速完成 ${total} 轮 ${store.params.algorithm.toUpperCase()} 重建`);
                }
            }
        }

        function rebuildLedMatrixDOM() {
            const container = $('led-matrix-grid');
            if (!container) return;
            const grid = store.params.ledGrid;
            const leds = engine.leds;
            container.innerHTML = '';
            container.style.gridTemplateColumns = `repeat(${grid}, 1fr)`;
            const dotPx = grid >= 9 ? 13 : (grid === 7 ? 16 : 20);
            container.style.gap = grid >= 9 ? '4px' : '6px';

            const mapRC = new Map();
            leds.forEach(ld => mapRC.set(`${ld.row},${ld.col}`, ld));
            ledDotElements = new Array(leds.length);

            for (let r = 0; r < grid; r++) {
                for (let c = 0; c < grid; c++) {
                    const ld = mapRC.get(`${r},${c}`);
                    const btn = document.createElement('button');
                    btn.className = 'fpm-led-dot' + (ld.isBrightfield ? ' is-bf' : '');
                    btn.dataset.ledIdx = String(ld.idx);
                    btn.style.width = `${dotPx}px`;
                    btn.style.height = `${dotPx}px`;
                    btn.title = `LED (${ld.m}, ${ld.n}) · ${ld.isBrightfield ? '明场 BF' : '暗场 DF'} · NA ${ld.naIllu.toFixed(3)}`;
                    container.appendChild(btn);
                    ledDotElements[ld.idx] = btn;
                }
            }
            syncLedMatrixDOM();
        }

        function syncLedMatrixDOM() {
            const leds = engine.leds;
            const wl = WAVELENGTHS[store.params.wavelength] || WAVELENGTHS.green;
            const activeIdx = store.runtime.activeLedIdx;
            const visCount = store.runtime.iterCount > 0 ? leds.length : store.runtime.scannedCount;

            for (let i = 0; i < ledDotElements.length && i < leds.length; i++) {
                const el = ledDotElements[i];
                if (!el) continue;
                const ld = leds[i];
                const isAct = i === activeIdx;
                const isVis = i < visCount;

                el.classList.toggle('is-active', isAct);
                el.classList.toggle('is-bf', ld.isBrightfield);
                el.classList.toggle('is-visited', isVis && ld.isBrightfield && !isAct);
                el.classList.toggle('is-df-visited', isVis && !ld.isBrightfield && !isAct);

                if (isAct) {
                    el.style.background = wl.css;
                    el.style.boxShadow = `0 0 10px ${wl.css}, 0 0 4px #ffffff`;
                } else {
                    el.style.background = '';
                    el.style.boxShadow = '';
                }
            }
        }

        function syncRunButton() {
            const btn = $('btn-run-fpm');
            const txt = $('text-run-fpm');
            const ico = $('icon-run-fpm');
            if (!btn || !txt || !ico) return;
            const running = store.runtime.isRunning;
            btn.classList.toggle('is-running', running);
            if (running) {
                txt.textContent = store.runtime.runPhase === 'scanning'
                    ? '暂停扫描采集'
                    : (store.runtime.runPhase === 'fast' ? '暂停极速重建' : '暂停叠层重建');
                ico.innerHTML = '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>';
            } else {
                txt.textContent = store.runtime.iterCount > 0 && store.runtime.iterCount < store.params.maxIters
                    ? '继续叠层重建'
                    : '扫描采集并叠层重建';
                ico.innerHTML = '<path d="M8 5v14l11-7z"/>';
            }
        }

        function syncReadouts() {
            const { params, view, runtime } = store;
            const metrics = runtime.metrics || computeFpmMetrics(params);
            const leds = engine.leds;
            const activeLed = leds[runtime.activeLedIdx] || leds[0];

            const pill = $('status-phase-pill');
            if (runtime.isRunning) {
                pill.textContent = runtime.runPhase === 'scanning'
                    ? `采集中 ${runtime.scannedCount}/${leds.length}`
                    : `重建中 Iter ${runtime.iterCount}`;
                pill.className = 'px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#0a84ff]/30 text-[#64d2ff]';
            } else if (runtime.iterCount >= params.maxIters) {
                pill.textContent = '超分辨已收敛';
                pill.className = 'px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#30d158]/22 text-[#30d158]';
            } else if (runtime.iterCount > 0) {
                pill.textContent = `已迭代 ${runtime.iterCount} 轮`;
                pill.className = 'px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#ff9f0a]/22 text-[#ff9f0a]';
            } else {
                pill.textContent = '初始低分态';
                pill.className = 'px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/10 text-white/75';
            }

            if (activeLed) {
                const modeBadge = $('lr-mode-badge');
                modeBadge.textContent = activeLed.isBrightfield ? '明场 BF' : '暗场 DF';
                modeBadge.className = activeLed.isBrightfield
                    ? 'text-[10px] font-mono-num px-1.5 rounded bg-[#64d2ff]/20 text-[#64d2ff]'
                    : 'text-[10px] font-mono-num px-1.5 rounded bg-[#ff9f0a]/22 text-[#ff9f0a]';
                $('lr-led-overlay').textContent = `(${activeLed.m}, ${activeLed.n})`;
                $('lr-caption').textContent = `NA_i ${activeLed.naIllu.toFixed(3)} · 64² px`;
            }

            const ovPct = Math.round(metrics.linearOverlap * 100);
            const ovBadge = $('overlap-badge');
            ovBadge.textContent = `重叠 ${ovPct}%`;
            ovBadge.style.color = ovPct >= 55 ? '#30d158' : (ovPct >= 35 ? '#ff9f0a' : '#ff453a');

            const visCount = runtime.iterCount > 0 ? leds.length : runtime.scannedCount;
            $('spec-caption').textContent = `${visCount}/${leds.length} 孔径合成`;

            $('amp-rmse-badge').textContent = runtime.lastAmpRmse !== null
                ? `E ${runtime.lastAmpRmse.toFixed(3)}`
                : '低分初值';
            $('phase-rmse-badge').textContent = view.phaseMode === 'pupil'
                ? `Δz ${params.defocusUm}μm`
                : (runtime.lastPhaseRmse !== null ? `E ${runtime.lastPhaseRmse.toFixed(2)}r` : '待恢复');

            $('metric-iter').textContent = `${runtime.iterCount} / ${params.maxIters}`;
            $('metric-res').textContent = `${metrics.resRawUm.toFixed(2)} → ${metrics.resSynUm.toFixed(2)} μm`;
            const lastLoss = runtime.lossHistory.length ? runtime.lossHistory[runtime.lossHistory.length - 1] : null;
            $('metric-loss').textContent = lastLoss !== null ? lastLoss.toFixed(4) : '--';
        }

        function syncUI() {
            const { params, view } = store;
            const metrics = computeFpmMetrics(params);
            store.runtime.metrics = metrics;
            const { wl, obj, naSyn, gain } = metrics;
            const leds = engine.leds;
            const bfCount = leds.filter(l => l.isBrightfield).length;

            $('hud-wavelength').textContent = wl.shortLabel;
            const dot = $('hud-led-dot');
            dot.style.backgroundColor = wl.css;
            dot.style.boxShadow = `0 0 8px ${wl.css}`;
            $('hud-obj-spec').textContent = obj.label;
            $('hud-syn-na').textContent = `NA_syn ${naSyn.toFixed(2)} (${gain.toFixed(1)}×)`;

            const sMeta = FPM_SAMPLE_MAP[params.sampleType];
            $('amp-caption').textContent = params.sampleType === 'upload'
                ? (params.customFileName || '自定义样本')
                : (sMeta ? sMeta.fullName : 'USAF 1951 分辨率靶');
            $('led-bf-count').textContent = `BF ${bfCount} · DF ${leds.length - bfCount}`;

            $('btn-amp-mode').textContent = view.ampMode === 'rec' ? '重建' : (view.ampMode === 'split' ? '对比' : '真值');
            canvas2D.ampCanvas.style.cursor = view.ampMode === 'split' ? 'ew-resize' : 'default';

            const phBtn = $('btn-phase-mode');
            const phTitle = $('phase-panel-title');
            const phCap = $('phase-caption');
            if (view.phaseMode === 'pupil') {
                phBtn.textContent = '瞳像差';
                phTitle.textContent = '瞳函数像差';
                phCap.textContent = params.recoverPupil ? 'ePIE 估计波前 P(k)' : '未开启像差校正';
            } else if (view.phaseMode === 'gt') {
                phBtn.textContent = '真值';
                phTitle.textContent = '相位真值';
                phCap.textContent = '参考定量相位 φ_true';
            } else {
                phBtn.textContent = '相位';
                phTitle.textContent = '定量相位';
                phCap.textContent = '重建相位 φ ∈ [-π, π]';
            }

            uiRoot.querySelectorAll('.sample-btn').forEach(btn => {
                btn.classList.toggle('is-active-green', btn.dataset.sample === params.sampleType);
            });
            uiRoot.querySelectorAll('.wl-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.wl === params.wavelength);
            });
            uiRoot.querySelectorAll('.grid-btn').forEach(btn => {
                btn.classList.toggle('is-active', parseInt(btn.dataset.grid, 10) === params.ledGrid);
            });
            uiRoot.querySelectorAll('.obj-spec-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.obj === params.objectiveKey);
            });

            $('algo-type').value = params.algorithm;
            $('slider-iters').value = params.maxIters;
            $('val-iters').textContent = `${params.maxIters} 次`;
            $('slider-pitch').value = params.ledPitchMm;
            $('val-pitch').textContent = `${params.ledPitchMm.toFixed(1)} mm`;
            $('slider-height').value = params.ledHeightMm;
            $('val-height').textContent = `${params.ledHeightMm} mm`;
            $('slider-defocus').value = params.defocusUm;
            $('val-defocus').textContent = `${params.defocusUm > 0 ? '+' : ''}${params.defocusUm} μm`;
            $('slider-noise').value = params.noisePct;
            $('val-noise').textContent = `${params.noisePct.toFixed(1)}%`;
            $('chk-pupil-rec').checked = params.recoverPupil;

            $('bom-led-model').textContent = `FPM-LED-${params.ledGrid}×${params.ledGrid}`;
            $('bom-led-desc').textContent = `${params.ledGrid}×${params.ledGrid} 可编程 RGB SMD 阵列 (${params.ledPitchMm.toFixed(1)}mm 间距 · h=${params.ledHeightMm}mm)`;
            $('bom-obj-model').textContent = obj.model;
            $('bom-obj-desc').textContent = obj.desc;

            syncRunButton();
            syncReadouts();
            syncAllSliders(uiRoot);
        }

        function rebuildPhysics(rebuildHardware = false) {
            stopRunFPM();
            store.runtime.metrics = engine.buildSystemAndForward(store.params);
            store.runtime.activeLedIdx = 0;
            store.runtime.scannedCount = 1;
            store.runtime.iterCount = 0;
            store.runtime.lossHistory = [];
            store.runtime.lastAmpRmse = null;
            store.runtime.lastPhaseRmse = null;

            rebuildLedMatrixDOM();
            syncUI();
            canvas2D.render(engine, store.runtime.metrics, store);
            if (rebuildHardware) scene3D.rebuildDynamicHardware();
            else scene3D.syncGeometry();
        }

        function switchControlTab(tabName) {
            ['experiment', 'optics'].forEach(key => {
                const panel = $('tab-' + key);
                if (!panel) return;
                const active = key === tabName;
                panel.classList.toggle('hidden', !active);
                panel.classList.toggle('flex', active);
            });
            uiRoot.querySelectorAll('.ios-seg-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.tab === tabName);
            });
            syncAllSliders(uiRoot);
        }

        function toggleRunFPM() {
            if (store.runtime.isRunning) {
                stopRunFPM();
                return;
            }
            if (store.runtime.iterCount >= store.params.maxIters) {
                engine.resetReconstruction();
                store.runtime.iterCount = 0;
                store.runtime.scannedCount = 1;
                store.runtime.activeLedIdx = 0;
                store.runtime.lossHistory = [];
                store.runtime.lastAmpRmse = null;
                store.runtime.lastPhaseRmse = null;
            }
            store.runtime.isRunning = true;
            store.runtime.runPhase = store.runtime.scannedCount < engine.leds.length ? 'scanning' : 'reconstructing';
            tickDivider = 0;
            syncRunButton();
            syncReadouts();
        }

        function instantReconstruct() {
            stopRunFPM();
            engine.resetReconstruction();
            store.runtime.iterCount = 0;
            store.runtime.scannedCount = engine.leds.length;
            store.runtime.activeLedIdx = 0;
            store.runtime.lossHistory = [];
            store.runtime.lastAmpRmse = null;
            store.runtime.lastPhaseRmse = null;
            store.runtime.isRunning = true;
            store.runtime.runPhase = 'fast';
            syncRunButton();
            syncReadouts();
        }

        function clearReconstruction() {
            stopRunFPM();
            engine.resetReconstruction();
            store.runtime.iterCount = 0;
            store.runtime.scannedCount = 1;
            store.runtime.activeLedIdx = 0;
            store.runtime.lossHistory = [];
            store.runtime.lastAmpRmse = null;
            store.runtime.lastPhaseRmse = null;
            syncLedMatrixDOM();
            syncReadouts();
            canvas2D.render(engine, store.runtime.metrics, store);
            scene3D.syncGeometry();
        }

        // 集中事件委托（零内联脚本）
        const onClick = e => {
            if (e.target.closest('[data-no-drag]')) e.stopPropagation();

            const collapseWin = e.target.closest('[data-collapse-win]');
            if (collapseWin) { windowManager.collapse(collapseWin.dataset.collapseWin); return; }
            const closeWin = e.target.closest('[data-close-win]');
            if (closeWin) { windowManager.toggle(closeWin.dataset.closeWin, false); return; }
            const expandWin = e.target.closest('[data-expand-win]');
            if (expandWin) { windowManager.expand(expandWin.dataset.expandWin); return; }

            const tabBtn = e.target.closest('[data-tab]');
            if (tabBtn) { switchControlTab(tabBtn.dataset.tab); return; }

            const sampleBtn = e.target.closest('[data-sample]');
            if (sampleBtn) {
                store.params.sampleType = sampleBtn.dataset.sample;
                engine.loadSample(store.params.sampleType);
                rebuildPhysics(false);
                return;
            }

            const ledBtn = e.target.closest('[data-led-idx]');
            if (ledBtn) {
                stopRunFPM();
                store.runtime.activeLedIdx = parseInt(ledBtn.dataset.ledIdx, 10);
                syncLedMatrixDOM();
                syncReadouts();
                canvas2D.render(engine, store.runtime.metrics, store);
                scene3D.syncGeometry();
                return;
            }

            const wlBtn = e.target.closest('[data-wl]');
            if (wlBtn) {
                store.params.wavelength = wlBtn.dataset.wl;
                rebuildPhysics(false);
                return;
            }

            const gridBtn = e.target.closest('[data-grid]');
            if (gridBtn) {
                const n = parseInt(gridBtn.dataset.grid, 10);
                store.params.ledGrid = n;
                rebuildPhysics(true);
                windowManager.showToast(`LED 阵列切换为 ${n}×${n} (${n * n} 颗)`);
                return;
            }

            const objBtn = e.target.closest('[data-obj]');
            if (objBtn) {
                store.params.objectiveKey = objBtn.dataset.obj;
                rebuildPhysics(true);
                windowManager.showToast(`物镜切换为 ${FPM_OBJECTIVES[store.params.objectiveKey].label}`);
                return;
            }

            const actionBtn = e.target.closest('[data-action]');
            if (actionBtn) {
                const act = actionBtn.dataset.action;
                if (act === 'toggle-run') toggleRunFPM();
                else if (act === 'step-iter') { stopRunFPM(); executeOneIteration(); }
                else if (act === 'instant-rec') instantReconstruct();
                else if (act === 'clear-rec') clearReconstruction();
                else if (act === 'cycle-amp') {
                    const order = ['rec', 'split', 'gt'];
                    store.view.ampMode = order[(order.indexOf(store.view.ampMode) + 1) % order.length];
                    syncUI();
                    canvas2D.render(engine, store.runtime.metrics, store);
                    if (store.view.ampMode === 'split') windowManager.showToast('分屏对比：左右拖拽中线对比低分明场与 FPM');
                } else if (act === 'cycle-phase') {
                    const order = ['rec', 'gt', 'pupil'];
                    store.view.phaseMode = order[(order.indexOf(store.view.phaseMode) + 1) % order.length];
                    syncUI();
                    canvas2D.render(engine, store.runtime.metrics, store);
                }
                return;
            }

            const focusBtn = e.target.closest('[data-focus]');
            if (focusBtn) {
                const key = focusBtn.dataset.focus;
                scene3D.focusComponent(key);
                setActiveCamButton(key === 'led' || key === 'objective' ? key : null);
                windowManager.showToast(`已聚焦 ${FPM_FOCUS_LABELS[key] || '器件'}`);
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
            const target = e.target;
            if (target.classList.contains('ios-slider')) syncSliderFill(target);

            if (target.id === 'slider-iters') {
                store.params.maxIters = parseInt(target.value, 10);
                syncUI();
            } else if (target.id === 'slider-pitch') {
                store.params.ledPitchMm = parseFloat(target.value);
                rebuildPhysics(true);
            } else if (target.id === 'slider-height') {
                store.params.ledHeightMm = parseInt(target.value, 10);
                rebuildPhysics(false);
            } else if (target.id === 'slider-defocus') {
                store.params.defocusUm = parseInt(target.value, 10);
                rebuildPhysics(false);
            } else if (target.id === 'slider-noise') {
                store.params.noisePct = parseFloat(target.value);
                rebuildPhysics(false);
            }
        };

        const onChange = e => {
            const target = e.target;
            if (target.id === 'algo-type') {
                store.params.algorithm = target.value;
                syncUI();
            } else if (target.dataset.paramFlag) {
                store.params[target.dataset.paramFlag] = target.checked;
                syncUI();
            } else if (target.id === 'input-upload') {
                const file = target.files && target.files[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = ev => {
                    const img = new Image();
                    img.onload = () => {
                        const tmp = document.createElement('canvas');
                        tmp.width = FPM_N_HR; tmp.height = FPM_N_HR;
                        const ctx = tmp.getContext('2d');
                        ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, FPM_N_HR, FPM_N_HR);
                        const s = Math.min(FPM_N_HR / img.width, FPM_N_HR / img.height);
                        const dw = img.width * s;
                        const dh = img.height * s;
                        ctx.drawImage(img, (FPM_N_HR - dw) / 2, (FPM_N_HR - dh) / 2, dw, dh);
                        const rgba = ctx.getImageData(0, 0, FPM_N_HR, FPM_N_HR).data;
                        const gray = new Float32Array(FPM_N_HR * FPM_N_HR);
                        for (let i = 0; i < gray.length; i++) {
                            const p = i * 4;
                            gray[i] = (0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]) / 255;
                        }
                        store.params.sampleType = 'upload';
                        store.params.customFileName = file.name;
                        engine.loadSample('upload', gray);
                        rebuildPhysics(false);
                        windowManager.showToast(`已载入 ${file.name}`);
                    };
                    img.src = ev.target.result;
                };
                reader.readAsDataURL(file);
                target.value = '';
            }
        };

        const onKeyDown = e => {
            if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;
            if (e.key === ' ') {
                e.preventDefault();
                toggleRunFPM();
            }
        };

        uiRoot.addEventListener('click', onClick);
        uiRoot.addEventListener('pointerdown', onPointerDownStop);
        uiRoot.addEventListener('input', onInput);
        uiRoot.addEventListener('change', onChange);
        window.addEventListener('keydown', onKeyDown);

        // 初始化物理引擎、3D 立式显微场景与洁净间 14" 笔记本实时屏幕
        engine.loadSample(store.params.sampleType);
        store.runtime.metrics = engine.buildSystemAndForward(store.params);
        rebuildLedMatrixDOM();
        scene3D.mount(onStageTick);
        syncUI();
        canvas2D.render(engine, store.runtime.metrics, store);
        scene3D.syncGeometry();

        stage.setLaptopFeed({
            expName: '傅里叶叠层显微 (FPM)',
            panes: [
                { title: '合成频谱', color: '#ff9f0a', canvas: canvas2D.specCanvas },
                { title: '重建振幅', color: '#0a84ff', canvas: canvas2D.ampCanvas },
                { title: '定量相位', color: '#bf5af2', canvas: canvas2D.phaseCanvas }
            ],
            getStatus: () => {
                const m = store.runtime.metrics || computeFpmMetrics(store.params);
                return `NA_syn ${m.naSyn.toFixed(2)} (${m.gain.toFixed(1)}×) · Iter ${store.runtime.iterCount}/${store.params.maxIters}`;
            }
        });

        return {
            onPrefsChange(nextPrefs) {
                store.view.showRays = nextPrefs.showRays;
                store.view.animatePhotons = nextPrefs.animate;
                store.view.showBeamGlow = nextPrefs.showBeamGlow;
                store.view.showLabels = nextPrefs.showLabels;
                scene3D.syncGeometry();
            },
            onLightChange() {
                scene3D.syncGeometry();
            },
            reset() {
                stopRunFPM();
                Object.assign(store.params, DEFAULT_PARAMS);
                store.view.showRays = prefs.showRays;
                store.view.animatePhotons = prefs.animate;
                store.view.showBeamGlow = prefs.showBeamGlow;
                store.view.showLabels = prefs.showLabels;
                store.view.ampMode = 'rec';
                store.view.phaseMode = 'rec';
                store.view.splitRatio = 0.5;
                engine.loadSample(store.params.sampleType);
                rebuildPhysics(true);
                scene3D.setCameraPreset('iso');
                setActiveCamButton('iso');
                windowManager.showToast('已重置');
            },
            resetCamera() {
                scene3D.setCameraPreset('iso');
                setActiveCamButton('iso');
            },
            unmount() {
                stopRunFPM();
                uiRoot.removeEventListener('click', onClick);
                uiRoot.removeEventListener('pointerdown', onPointerDownStop);
                uiRoot.removeEventListener('input', onInput);
                uiRoot.removeEventListener('change', onChange);
                window.removeEventListener('keydown', onKeyDown);
                canvas2D.destroy();
                scene3D.destroy();
                windowManager.clearBindings();
                uiRoot.innerHTML = '';
            }
        };
    }
};

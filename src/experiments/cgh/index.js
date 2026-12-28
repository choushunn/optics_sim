/**
 * 计算全息 (HOLOEYE PLUTO-2.1-VIS 纯相位 SLM) 实验插件入口 (Experiment Contract)
 */
import { syncSliderFill, syncAllSliders } from '../../ui/controls.js';
import { CghEngine } from './engine.js';
import { CghCanvas2DView } from './canvas-2d.js';
import { CghScene3D, CGH_FOCUS_LABELS } from './scene-3d.js';
import { buildCghMarkup } from './template.js';

const PRESETS = Object.freeze({
    gsStandard:  { label: '标准 8-bit 全息',  targetKey: 'star',    wavelength: 'green', iterations: 20, quantLevels: 256, phaseStrokePi: 2.0, blazedShift: 0  },
    offAxis:     { label: '闪耀离轴避零级',   targetKey: 'letters', wavelength: 'green', iterations: 22, quantLevels: 256, phaseStrokePi: 1.4, blazedShift: 18 },
    underMod:    { label: '欠调制零级亮斑',   targetKey: 'rings',   wavelength: 'red',   iterations: 20, quantLevels: 256, phaseStrokePi: 1.0, blazedShift: 0  },
    binaryPhase: { label: '1-bit 二值共轭像', targetKey: 'dots',    wavelength: 'blue',  iterations: 24, quantLevels: 2,   phaseStrokePi: 2.0, blazedShift: 14 }
});

export const CghExperiment = {
    id: 'cgh',
    name: 'HOLOEYE SLM 计算全息',
    shortName: 'SLM 计算全息',
    summary: 'HOLOEYE PLUTO-2.1-VIS 可见光纯相位 SLM、GS 算法编码、闪耀离轴与光学全息重建',

    mount(host) {
        const { stage, uiRoot, windowManager, prefs } = host;
        uiRoot.innerHTML = buildCghMarkup();
        windowManager.bindRoot(uiRoot);

        const store = {
            preset: 'gsStandard',
            params: { ...PRESETS.gsStandard, includeFillFactor: true },
            view: {
                showRays: prefs.showRays,
                animate: prefs.animate,
                showBeamGlow: prefs.showBeamGlow,
                showLabels: prefs.showLabels
            }
        };

        const engine = new CghEngine(128);
        const canvas2D = new CghCanvas2DView({
            targetCanvas: uiRoot.querySelector('#canvas-cgh-target'),
            phaseCanvas: uiRoot.querySelector('#canvas-cgh-phase'),
            reconCanvas: uiRoot.querySelector('#canvas-cgh-recon')
        });
        const scene3D = new CghScene3D(stage, canvas2D, store);

        const $ = id => uiRoot.querySelector('#' + id);
        let latestResult = null;

        function setActiveCamButton(camKey) {
            uiRoot.querySelectorAll('.cam-btn').forEach(btn => {
                btn.classList.toggle('is-active', camKey !== null && btn.dataset.cam === camKey);
            });
        }
        stage.onUserOrbit = () => setActiveCamButton(null);

        function syncUI(res) {
            const { params } = store;
            const dot = $('hud-wl-dot');
            dot.style.backgroundColor = res.wavelength.css;
            dot.style.boxShadow = `0 0 8px ${res.wavelength.css}`;

            $('hud-corr').textContent = `保真 ${(res.correlation * 100).toFixed(1)}%`;
            $('hud-eff').textContent = `η ${(res.diffractionEfficiency * 100).toFixed(1)}%`;
            $('hud-dc').textContent = `零级 ${(res.zeroOrderRatio * 100).toFixed(1)}%`;

            const bits = Math.round(Math.log2(params.quantLevels));
            $('readout-quant-short').textContent = `${bits}-bit`;
            $('readout-corr-short').textContent = `${(res.correlation * 100).toFixed(0)}%`;
            $('caption-phase').textContent = `0–${params.phaseStrokePi.toFixed(1)}π · 8.0µm`;
            $('caption-recon').textContent = `θmax ${res.maxDiffAngleDeg.toFixed(2)}° · DC ${(res.zeroOrderRatio * 100).toFixed(1)}%`;

            uiRoot.querySelectorAll('.preset-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.preset === store.preset);
            });
            uiRoot.querySelectorAll('.wl-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.wl === params.wavelength);
            });

            $('sel-target').value = params.targetKey;
            $('sel-quant').value = String(params.quantLevels);
            $('slider-iters').value = String(params.iterations);
            $('slider-stroke').value = String(Math.round(params.phaseStrokePi * 100));
            $('slider-blazed').value = String(params.blazedShift);

            $('val-iters').textContent = `${params.iterations} 次`;
            $('val-stroke').textContent = `${params.phaseStrokePi.toFixed(2)} π`;
            $('val-blazed').textContent = `${params.blazedShift} px`;
            syncAllSliders(uiRoot);
        }

        function runSimulation() {
            latestResult = engine.evaluate(store.params);
            canvas2D.renderAll(engine, latestResult);
            scene3D.syncState(latestResult);
            syncUI(latestResult);
        }

        const onClick = e => {
            if (e.target.closest('[data-no-drag]')) e.stopPropagation();

            const collapseWin = e.target.closest('[data-collapse-win]');
            if (collapseWin) { windowManager.collapse(collapseWin.dataset.collapseWin); return; }
            const closeWin = e.target.closest('[data-close-win]');
            if (closeWin) { windowManager.toggle(closeWin.dataset.closeWin, false); return; }
            const expandWin = e.target.closest('[data-expand-win]');
            if (expandWin) { windowManager.expand(expandWin.dataset.expandWin); return; }

            const presetBtn = e.target.closest('[data-preset]');
            if (presetBtn) {
                const key = presetBtn.dataset.preset;
                if (PRESETS[key]) {
                    store.preset = key;
                    Object.assign(store.params, PRESETS[key]);
                    runSimulation();
                    windowManager.showToast(`已切换：${PRESETS[key].label}`);
                }
                return;
            }

            const wlBtn = e.target.closest('[data-wl]');
            if (wlBtn) {
                store.preset = null;
                store.params.wavelength = wlBtn.dataset.wl;
                runSimulation();
                return;
            }

            const focusBtn = e.target.closest('[data-focus]');
            if (focusBtn) {
                const key = focusBtn.dataset.focus;
                scene3D.focusComponent(key);
                setActiveCamButton(null);
                windowManager.showToast(`已聚焦 ${CGH_FOCUS_LABELS[key] || '器件'}`);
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
            store.preset = null;

            if (target.id === 'slider-iters') {
                store.params.iterations = parseInt(target.value, 10);
                runSimulation();
            } else if (target.id === 'slider-stroke') {
                store.params.phaseStrokePi = parseInt(target.value, 10) / 100;
                runSimulation();
            } else if (target.id === 'slider-blazed') {
                store.params.blazedShift = parseInt(target.value, 10);
                runSimulation();
            }
        };

        const onChange = e => {
            const target = e.target;
            store.preset = null;
            if (target.id === 'sel-target') {
                store.params.targetKey = target.value;
                runSimulation();
            } else if (target.id === 'sel-quant') {
                store.params.quantLevels = parseInt(target.value, 10);
                runSimulation();
            }
        };

        uiRoot.addEventListener('click', onClick);
        uiRoot.addEventListener('pointerdown', onPointerDownStop);
        uiRoot.addEventListener('input', onInput);
        uiRoot.addEventListener('change', onChange);

        scene3D.mount();
        runSimulation();
        stage.setLaptopFeed({
            expName: 'HOLOEYE SLM 计算全息',
            panes: [
                { title: '目标光场', color: '#ffffff', canvas: canvas2D.targetCanvas },
                { title: 'SLM 纯相位', color: '#0a84ff', canvas: canvas2D.phaseCanvas },
                { title: '光学重建', color: '#30d158', canvas: canvas2D.reconCanvas }
            ],
            getStatus: () => latestResult
                ? `PLUTO-2.1 · 保真 ${(latestResult.correlation * 100).toFixed(0)}% · η ${(latestResult.diffractionEfficiency * 100).toFixed(0)}%`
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
                store.preset = 'gsStandard';
                Object.assign(store.params, PRESETS.gsStandard);
                store.view.showRays = prefs.showRays;
                store.view.animate = prefs.animate;
                store.view.showBeamGlow = prefs.showBeamGlow;
                store.view.showLabels = prefs.showLabels;
                runSimulation();
                scene3D.setCameraPreset('iso');
                setActiveCamButton('iso');
                windowManager.showToast('已重置');
            },
            resetCamera() {
                scene3D.setCameraPreset('iso');
                setActiveCamButton('iso');
            },
            unmount() {
                uiRoot.removeEventListener('click', onClick);
                uiRoot.removeEventListener('pointerdown', onPointerDownStop);
                uiRoot.removeEventListener('input', onInput);
                uiRoot.removeEventListener('change', onChange);
                canvas2D.destroy();
                scene3D.destroy();
                windowManager.clearBindings();
                uiRoot.innerHTML = '';
            }
        };
    }
};

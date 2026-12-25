/**
 * 马赫-曾德尔干涉仪 & 离轴数字全息实验插件入口 (遵循平台统一 Experiment Contract)
 */
import { WAVELENGTHS } from '../../core/catalog.js';
import { syncSliderFill, syncAllSliders } from '../../ui/controls.js';
import { HolographyEngine, PHASE_SAMPLE_MAP } from './engine.js';
import { HolographyCanvas2DView } from './canvas-2d.js';
import { HolographyScene3D, HOLO_FOCUS_LABELS } from './scene-3d.js';
import { buildHolographyMarkup } from './template.js';

const DEFAULT_PARAMS = Object.freeze({
    sampleId: 'cell',
    phaseAmpRad: 2.2,
    carrierFx: 22,
    carrierFy: 18,
    filterRadius: 16,
    refBeamOn: true,
    showGroundTruth: false,
    wavelength: 'red'
});

export const HolographyExperiment = {
    id: 'holography',
    name: '马赫-曾德尔与离轴数字全息',
    shortName: '数字全息',
    summary: '马赫-曾德尔离轴干涉记录、2D FFT 边带滤波与透明样品定量相位重建',

    mount(host) {
        const { stage, uiRoot, windowManager, prefs } = host;
        uiRoot.innerHTML = buildHolographyMarkup();
        windowManager.bindRoot(uiRoot);

        const store = {
            params: { ...DEFAULT_PARAMS },
            view: {
                showRays: prefs.showRays,
                animatePhotons: prefs.animate,
                showBeamGlow: prefs.showBeamGlow,
                showLabels: prefs.showLabels
            }
        };

        const engine = new HolographyEngine(128);
        const canvas2D = new HolographyCanvas2DView({
            holoCanvas:  uiRoot.querySelector('#canvas-holo'),
            specCanvas:  uiRoot.querySelector('#canvas-spec'),
            phaseCanvas: uiRoot.querySelector('#canvas-phase'),
            size: 128
        });
        const scene3D = new HolographyScene3D(stage, {
            holoCanvas: canvas2D.holoCanvas,
            phaseCanvas: canvas2D.phaseCanvas
        }, store);

        const $ = id => uiRoot.querySelector('#' + id);

        function setActiveCamButton(camKey) {
            uiRoot.querySelectorAll('.cam-btn').forEach(btn => {
                btn.classList.toggle('is-active', camKey !== null && btn.dataset.cam === camKey);
            });
        }
        stage.onUserOrbit = () => setActiveCamButton(null);

        function syncUI(metrics) {
            const { params } = store;
            const wl = WAVELENGTHS[params.wavelength] || WAVELENGTHS.red;
            const sample = PHASE_SAMPLE_MAP[params.sampleId];

            const dot = $('hud-wl-dot');
            dot.style.backgroundColor = wl.css;
            dot.style.boxShadow = `0 0 8px ${wl.css}`;

            const sepEl = $('hud-sep');
            if (!params.refBeamOn) {
                sepEl.textContent = '仅明场 (无干涉)';
                sepEl.className = 'text-[#ff9f0a] font-medium';
            } else if (metrics.sidebandSeparated) {
                sepEl.textContent = '边带分离';
                sepEl.className = 'text-[#30d158] font-medium';
            } else {
                sepEl.textContent = '边带混叠!';
                sepEl.className = 'text-[#ff453a] font-medium';
            }
            $('hud-rmse').textContent = `RMSE ${metrics.rmseRad.toFixed(2)} rad`;

            $('caption-holo').textContent = params.refBeamOn
                ? `${sample ? sample.label : ''} · 载频 (${params.carrierFx},${params.carrierFy})`
                : '明场 |O|²≡1 (透明不可见)';
            $('caption-spec').textContent = params.refBeamOn
                ? `+1 级窗 r=${params.filterRadius}px`
                : '仅 0 级直流';
            $('caption-rmse').textContent = params.showGroundTruth
                ? '真实相位参考 (Ground Truth)'
                : `RMSE ${metrics.rmseRad.toFixed(3)} rad`;

            const gtBtn = $('btn-toggle-gt');
            gtBtn.textContent = params.showGroundTruth ? '真值' : '重建';
            gtBtn.className = params.showGroundTruth
                ? 'px-1.5 py-0.5 rounded-md bg-[#30d158]/30 text-[#30d158] border border-[#30d158]/50 text-[9.5px] transition cursor-pointer shrink-0'
                : 'px-1.5 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-[9.5px] text-[#64d2ff] transition cursor-pointer shrink-0';

            uiRoot.querySelectorAll('.sample-btn').forEach(btn => {
                btn.classList.toggle('is-active-green', btn.dataset.sample === params.sampleId);
            });
            uiRoot.querySelectorAll('.wl-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.wl === params.wavelength);
            });

            $('slider-amp').value = params.phaseAmpRad;
            $('slider-fx').value = params.carrierFx;
            $('slider-fy').value = params.carrierFy;
            $('slider-fr').value = params.filterRadius;

            $('val-amp').textContent = `${params.phaseAmpRad.toFixed(1)} rad`;
            $('val-fx').textContent = `${params.carrierFx} cyc`;
            $('val-fy').textContent = `${params.carrierFy} cyc`;
            $('val-fr').textContent = `${params.filterRadius} px`;

            $('chk-ref').checked = params.refBeamOn;
            syncAllSliders(uiRoot);
        }

        function runSimulation(rebuild3D = false) {
            const metrics = engine.evaluate(store.params);
            canvas2D.render(engine, metrics, store.params);
            scene3D.markTexturesDirty();
            if (rebuild3D) scene3D.syncGeometry();
            syncUI(metrics);
        }

        const onClick = e => {
            if (e.target.closest('[data-no-drag]')) e.stopPropagation();

            const collapseWin = e.target.closest('[data-collapse-win]');
            if (collapseWin) { windowManager.collapse(collapseWin.dataset.collapseWin); return; }
            const closeWin = e.target.closest('[data-close-win]');
            if (closeWin) { windowManager.toggle(closeWin.dataset.closeWin, false); return; }
            const expandWin = e.target.closest('[data-expand-win]');
            if (expandWin) { windowManager.expand(expandWin.dataset.expandWin); return; }

            const sampleBtn = e.target.closest('[data-sample]');
            if (sampleBtn) {
                store.params.sampleId = sampleBtn.dataset.sample;
                runSimulation(false);
                return;
            }

            const wlBtn = e.target.closest('[data-wl]');
            if (wlBtn) {
                store.params.wavelength = wlBtn.dataset.wl;
                runSimulation(true);
                return;
            }

            if (e.target.closest('#btn-toggle-gt')) {
                store.params.showGroundTruth = !store.params.showGroundTruth;
                runSimulation(false);
                return;
            }

            const focusBtn = e.target.closest('[data-focus]');
            if (focusBtn) {
                const key = focusBtn.dataset.focus;
                scene3D.focusComponent(key);
                setActiveCamButton(null);
                windowManager.showToast(`已聚焦 ${HOLO_FOCUS_LABELS[key] || '器件'}`);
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

            if (target.id === 'slider-amp') {
                store.params.phaseAmpRad = parseFloat(target.value);
                runSimulation(false);
            } else if (target.id === 'slider-fx') {
                store.params.carrierFx = parseInt(target.value, 10);
                runSimulation(true);
            } else if (target.id === 'slider-fy') {
                store.params.carrierFy = parseInt(target.value, 10);
                runSimulation(true);
            } else if (target.id === 'slider-fr') {
                store.params.filterRadius = parseInt(target.value, 10);
                runSimulation(false);
            }
        };

        const onChange = e => {
            const target = e.target;
            if (target.dataset.paramFlag) {
                store.params[target.dataset.paramFlag] = target.checked;
                runSimulation(true);
                if (target.dataset.paramFlag === 'refBeamOn' && !target.checked) {
                    windowManager.showToast('已关闭参考臂：透明相位样品在明场中不可见');
                }
            }
        };

        uiRoot.addEventListener('click', onClick);
        uiRoot.addEventListener('pointerdown', onPointerDownStop);
        uiRoot.addEventListener('input', onInput);
        uiRoot.addEventListener('change', onChange);

        scene3D.mount();
        runSimulation(true);
        stage.setLaptopFeed({
            expName: '马赫-曾德尔数字全息',
            panes: [
                { title: '离轴全息图', color: '#ff453a', canvas: canvas2D.holoCanvas },
                { title: '全息频谱', color: '#ff9f0a', canvas: canvas2D.specCanvas },
                { title: '定量相位', color: '#30d158', canvas: canvas2D.phaseCanvas }
            ],
            getStatus: () => store.params.refBeamOn
                ? `载频 (${store.params.carrierFx},${store.params.carrierFy}) · +1窗 r=${store.params.filterRadius}px`
                : '仅明场 (无参考光)'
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
                Object.assign(store.params, DEFAULT_PARAMS);
                store.view.showRays = prefs.showRays;
                store.view.animatePhotons = prefs.animate;
                store.view.showBeamGlow = prefs.showBeamGlow;
                store.view.showLabels = prefs.showLabels;
                runSimulation(true);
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

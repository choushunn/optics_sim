/**
 * 偏振光学与波片调制实验插件入口 (遵循平台统一 Experiment Contract)
 */
import { WAVELENGTHS, getLaserSpec } from '../../core/catalog.js';
import { syncSliderFill, syncAllSliders } from '../../ui/controls.js';
import { PolarizationEngine } from './engine.js';
import { PolarizationCanvas2DView } from './canvas-2d.js';
import { PolarizationScene3D, POL_FOCUS_LABELS } from './scene-3d.js';
import { buildPolarizationMarkup } from './template.js';

const PRESETS = Object.freeze({
    circular: { label: 'λ/4 圆偏振',  p1Deg: 0, wp1Type: 'qwp',  wp1Deg: 45, wp2Type: 'none', wp2Deg: 0, p2Deg: 45 },
    malus:    { label: '马吕斯定律',   p1Deg: 0, wp1Type: 'none', wp1Deg: 0,  wp2Type: 'none', wp2Deg: 0, p2Deg: 45 },
    hwpRot:   { label: 'λ/2 旋偏振',  p1Deg: 0, wp1Type: 'hwp',  wp1Deg: 45, wp2Type: 'none', wp2Deg: 0, p2Deg: 90 },
    crossed:  { label: '正交插入复明', p1Deg: 0, wp1Type: 'qwp',  wp1Deg: 45, wp2Type: 'none', wp2Deg: 0, p2Deg: 90 }
});

export const PolarizationExperiment = {
    id: 'polarization',
    name: '偏振光学与波片调制',
    shortName: '偏振与波片',
    summary: '马吕斯定律、λ/4 与 λ/2 波片调制、3D 电场矢量波与邦加球仿真',

    mount(host) {
        const { stage, uiRoot, windowManager, prefs } = host;
        uiRoot.innerHTML = buildPolarizationMarkup();
        windowManager.bindRoot(uiRoot);

        const store = {
            preset: 'circular',
            params: {
                wavelength: 'red',
                inputPowerMw: getLaserSpec('red').powerMw,
                ...PRESETS.circular
            },
            view: {
                showEField: prefs.showRays,
                animateWave: prefs.animate,
                showBeamGlow: prefs.showBeamGlow,
                showLabels: prefs.showLabels
            }
        };

        const engine = new PolarizationEngine();
        const canvas2D = new PolarizationCanvas2DView({
            ellipseCanvas: uiRoot.querySelector('#canvas-ellipse'),
            poincareCanvas: uiRoot.querySelector('#canvas-poincare'),
            malusCanvas: uiRoot.querySelector('#canvas-malus')
        });

        let latestResult = null;
        let lastEllipseTick = 0;

        const scene3D = new PolarizationScene3D(stage, store, phase => {
            if (!latestResult) return;
            const now = performance.now();
            if (now - lastEllipseTick > 32) {
                lastEllipseTick = now;
                const wl = WAVELENGTHS[store.params.wavelength] || WAVELENGTHS.red;
                canvas2D.renderEllipse(
                    latestResult.stages[3],
                    latestResult.preAnalyzer,
                    store.params.p2Deg,
                    wl.css,
                    phase
                );
            }
        });

        const $ = id => uiRoot.querySelector('#' + id);

        function setActiveCamButton(camKey) {
            uiRoot.querySelectorAll('.cam-btn').forEach(btn => {
                btn.classList.toggle('is-active', camKey !== null && btn.dataset.cam === camKey);
            });
        }
        stage.onUserOrbit = () => setActiveCamButton(null);

        function syncUI(result) {
            const { params } = store;
            const wl = WAVELENGTHS[params.wavelength] || WAVELENGTHS.red;
            const st = result.preAnalyzer;

            const dot = $('hud-wl-dot');
            dot.style.backgroundColor = wl.css;
            dot.style.boxShadow = `0 0 8px ${wl.css}`;
            $('hud-state').textContent = st.stateLabel;
            $('hud-power').textContent = `${result.outputPowerMw.toFixed(2)} mW`;
            $('hud-trans').textContent = `T ${(result.transmittance * 100).toFixed(1)}%`;

            $('caption-ellipse').textContent = st.stateLabel;
            $('caption-stokes').textContent = `S(${st.n1.toFixed(2)},${st.n2.toFixed(2)},${st.n3.toFixed(2)})`;
            $('readout-power-short').textContent = `${result.outputPowerMw.toFixed(2)}mW`;
            $('caption-malus').textContent = `P₂ ${params.p2Deg}° · ${(result.transmittance * 100).toFixed(0)}%`;

            uiRoot.querySelectorAll('.preset-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.preset === store.preset);
            });
            uiRoot.querySelectorAll('.wl-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.wl === params.wavelength);
            });

            $('slider-p1').value = params.p1Deg;
            $('sel-wp1').value = params.wp1Type;
            $('slider-wp1').value = params.wp1Deg;
            $('slider-wp1').disabled = params.wp1Type === 'none';
            $('sel-wp2').value = params.wp2Type;
            $('slider-wp2').value = params.wp2Deg;
            $('slider-wp2').disabled = params.wp2Type === 'none';
            $('slider-p2').value = params.p2Deg;

            $('val-p1').textContent = `${params.p1Deg}°`;
            $('val-wp1').textContent = params.wp1Type === 'none' ? '—' : `${params.wp1Deg}°`;
            $('val-wp2').textContent = params.wp2Type === 'none' ? '—' : `${params.wp2Deg}°`;
            $('val-p2').textContent = `${params.p2Deg}°`;
            syncAllSliders(uiRoot);
        }

        function runSimulation() {
            latestResult = engine.evaluate(store.params);
            scene3D.syncState(latestResult);
            canvas2D.renderAll(engine, latestResult, store.params, scene3D._phase);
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
                store.params.wavelength = wlBtn.dataset.wl;
                store.params.inputPowerMw = getLaserSpec(store.params.wavelength).powerMw;
                runSimulation();
                return;
            }

            const focusBtn = e.target.closest('[data-focus]');
            if (focusBtn) {
                const key = focusBtn.dataset.focus;
                scene3D.focusComponent(key);
                setActiveCamButton(null);
                windowManager.showToast(`已聚焦 ${POL_FOCUS_LABELS[key] || '器件'}`);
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

            if (target.id === 'slider-p1') {
                store.params.p1Deg = parseInt(target.value, 10);
                runSimulation();
            } else if (target.id === 'slider-wp1') {
                store.params.wp1Deg = parseInt(target.value, 10);
                runSimulation();
            } else if (target.id === 'slider-wp2') {
                store.params.wp2Deg = parseInt(target.value, 10);
                runSimulation();
            } else if (target.id === 'slider-p2') {
                store.params.p2Deg = parseInt(target.value, 10);
                runSimulation();
            }
        };

        const onChange = e => {
            const target = e.target;
            if (target.id === 'sel-wp1') {
                store.preset = null;
                store.params.wp1Type = target.value;
                runSimulation();
            } else if (target.id === 'sel-wp2') {
                store.preset = null;
                store.params.wp2Type = target.value;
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
            expName: '偏振与波片调制',
            panes: [
                { title: '偏振椭圆', color: '#0a84ff', canvas: canvas2D.ellipseCanvas },
                { title: '邦加球', color: '#ff9f0a', canvas: canvas2D.poincareCanvas },
                { title: '检偏曲线', color: '#bf5af2', canvas: canvas2D.malusCanvas }
            ],
            getStatus: () => latestResult
                ? `${latestResult.preAnalyzer.stateLabel} · ${latestResult.outputPowerMw.toFixed(2)}mW (${(latestResult.transmittance * 100).toFixed(0)}%)`
                : 'LIVE'
        });

        return {
            onPrefsChange(nextPrefs) {
                store.view.showEField = nextPrefs.showRays;
                store.view.animateWave = nextPrefs.animate;
                store.view.showBeamGlow = nextPrefs.showBeamGlow;
                store.view.showLabels = nextPrefs.showLabels;
                if (latestResult) scene3D.syncState(latestResult);
            },
            onLightChange() {
                if (latestResult) scene3D.syncState(latestResult);
            },
            reset() {
                store.preset = 'circular';
                store.params.wavelength = 'red';
                store.params.inputPowerMw = getLaserSpec('red').powerMw;
                Object.assign(store.params, PRESETS.circular);
                store.view.showEField = prefs.showRays;
                store.view.animateWave = prefs.animate;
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

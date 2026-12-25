/**
 * 菲涅耳—夫琅禾费自由空间衍射实验插件入口 (遵循平台统一 Experiment Contract)
 */
import { syncSliderFill, syncAllSliders } from '../../ui/controls.js';
import { DiffractionEngine, APERTURE_MAP } from './engine.js';
import { DiffractionCanvas2DView } from './canvas-2d.js';
import { DiffractionScene3D, DIFF_FOCUS_LABELS } from './scene-3d.js';
import { buildDiffractionMarkup } from './template.js';

const PRESETS = Object.freeze({
    fresnelRings: { label: '菲涅耳亮暗环',   apertureId: 'circle',  apertureScale: 1.15, distanceMm: 42,  wavelength: 'red',   logDisplay: false },
    airy:         { label: '夫琅禾费艾里斑', apertureId: 'circle',  apertureScale: 0.85, distanceMm: 360, wavelength: 'red',   logDisplay: true  },
    poissonSpot:  { label: '泊松中心亮斑',   apertureId: 'poisson', apertureScale: 1.00, distanceMm: 75,  wavelength: 'green', logDisplay: false },
    talbot:       { label: '塔尔博特自成像', apertureId: 'grating', apertureScale: 1.00, distanceMm: 126, wavelength: 'red',   logDisplay: false }
});

export const DiffractionExperiment = {
    id: 'diffraction',
    name: '菲涅耳—夫琅禾费自由空间衍射',
    shortName: '菲涅耳衍射',
    summary: '带限角谱自由空间传播：近场菲涅耳环、泊松亮斑、塔尔博特效应与远场艾里斑',

    mount(host) {
        const { stage, uiRoot, windowManager, prefs } = host;
        uiRoot.innerHTML = buildDiffractionMarkup();
        windowManager.bindRoot(uiRoot);

        const store = {
            preset: 'fresnelRings',
            params: { ...PRESETS.fresnelRings },
            view: {
                showRays: prefs.showRays,
                animatePhotons: prefs.animate,
                showBeamGlow: prefs.showBeamGlow,
                showLabels: prefs.showLabels
            }
        };

        const engine = new DiffractionEngine(128);
        const canvas2D = new DiffractionCanvas2DView({
            apertureCanvas: uiRoot.querySelector('#canvas-aperture'),
            patternCanvas:  uiRoot.querySelector('#canvas-pattern'),
            profileCanvas:  uiRoot.querySelector('#canvas-profile'),
            size: 128
        });
        const scene3D = new DiffractionScene3D(stage, {
            apertureCanvas: canvas2D.apertureCanvas,
            patternCanvas: canvas2D.patternCanvas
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
            const ap = APERTURE_MAP[params.apertureId];

            const dot = $('hud-wl-dot');
            dot.style.backgroundColor = metrics.wl.css;
            dot.style.boxShadow = `0 0 8px ${metrics.wl.css}`;
            $('hud-z').textContent = `z ${params.distanceMm} mm`;
            $('hud-fresnel').textContent = `F ${metrics.fresnelNumber.toFixed(2)}`;
            $('hud-regime').textContent = metrics.regime;

            $('caption-ap').textContent = ap ? `${ap.label} · ${ap.desc}` : params.apertureId;
            $('readout-z').textContent = `${params.distanceMm}mm`;
            $('caption-regime').textContent = metrics.regime;
            $('readout-center').textContent = `I₀ ${metrics.centerIntensity.toFixed(2)}`;
            $('caption-fresnel').textContent = params.apertureId === 'grating'
                ? `zT ≈ ${metrics.talbotMm.toFixed(0)} mm`
                : `F = ${metrics.fresnelNumber.toFixed(2)}`;

            uiRoot.querySelectorAll('.ap-btn').forEach(btn => {
                btn.classList.toggle('is-active-green', btn.dataset.ap === params.apertureId);
            });
            uiRoot.querySelectorAll('.preset-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.preset === store.preset);
            });
            uiRoot.querySelectorAll('.wl-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.wl === params.wavelength);
            });

            $('slider-z').value = params.distanceMm;
            $('slider-scale').value = params.apertureScale;
            $('val-z').textContent = `${params.distanceMm} mm`;
            $('val-scale').textContent = `${params.apertureScale.toFixed(2)}×`;
            $('chk-log').checked = params.logDisplay;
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

            const apBtn = e.target.closest('[data-ap]');
            if (apBtn) {
                store.preset = null;
                store.params.apertureId = apBtn.dataset.ap;
                runSimulation(false);
                return;
            }

            const presetBtn = e.target.closest('[data-preset]');
            if (presetBtn) {
                const key = presetBtn.dataset.preset;
                if (PRESETS[key]) {
                    store.preset = key;
                    Object.assign(store.params, PRESETS[key]);
                    runSimulation(true);
                    windowManager.showToast(`已切换：${PRESETS[key].label}`);
                }
                return;
            }

            const wlBtn = e.target.closest('[data-wl]');
            if (wlBtn) {
                store.preset = null;
                store.params.wavelength = wlBtn.dataset.wl;
                runSimulation(true);
                return;
            }

            const focusBtn = e.target.closest('[data-focus]');
            if (focusBtn) {
                const key = focusBtn.dataset.focus;
                scene3D.focusComponent(key);
                setActiveCamButton(null);
                windowManager.showToast(`已聚焦 ${DIFF_FOCUS_LABELS[key] || '器件'}`);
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

            if (target.id === 'slider-z') {
                store.params.distanceMm = parseInt(target.value, 10);
                runSimulation(true);
            } else if (target.id === 'slider-scale') {
                store.params.apertureScale = parseFloat(target.value);
                runSimulation(false);
            }
        };

        const onChange = e => {
            const target = e.target;
            if (target.dataset.paramFlag) {
                store.params[target.dataset.paramFlag] = target.checked;
                runSimulation(false);
            }
        };

        uiRoot.addEventListener('click', onClick);
        uiRoot.addEventListener('pointerdown', onPointerDownStop);
        uiRoot.addEventListener('input', onInput);
        uiRoot.addEventListener('change', onChange);

        scene3D.mount();
        runSimulation(true);
        stage.setLaptopFeed({
            expName: '菲涅耳—夫琅禾费衍射',
            panes: [
                { title: '衍射孔径 z=0', color: '#30d158', canvas: canvas2D.apertureCanvas },
                { title: '衍射图样', color: '#bf5af2', canvas: canvas2D.patternCanvas },
                { title: '中心剖面', color: '#ff9f0a', canvas: canvas2D.profileCanvas }
            ],
            getStatus: () => `z=${store.params.distanceMm}mm · 孔径 ${store.params.apertureScale.toFixed(2)}×`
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
                store.preset = 'fresnelRings';
                Object.assign(store.params, PRESETS.fresnelRings);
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

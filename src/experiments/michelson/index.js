/**
 * 迈克尔逊干涉仪实验插件入口 (遵循平台统一 Experiment Contract)
 */
import { syncSliderFill, syncAllSliders } from '../../ui/controls.js';
import { MichelsonEngine } from './engine.js';
import { MichelsonCanvas2DView } from './canvas-2d.js';
import { MichelsonScene3D, MICHELSON_FOCUS_LABELS } from './scene-3d.js';
import { buildMichelsonMarkup } from './template.js';

const PRESETS = Object.freeze({
    inclination: { label: '等倾圆环',   sourceId: 'hene',   coarseMm: 0.25,  fineNm: 0, tiltXArcsec: 0,  tiltYArcsec: 0, compensatorOn: true, gasCellOn: false, gasDeltaN1e4: 0 },
    thickness:   { label: '等厚直纹',   sourceId: 'hene',   coarseMm: 0.00,  fineNm: 0, tiltXArcsec: 16, tiltYArcsec: 0, compensatorOn: true, gasCellOn: false, gasDeltaN1e4: 0 },
    whitezero:   { label: '白光零光程', sourceId: 'white',  coarseMm: 0.00,  fineNm: 0, tiltXArcsec: 12, tiltYArcsec: 0, compensatorOn: true, gasCellOn: false, gasDeltaN1e4: 0 },
    sodiumbeat:  { label: '钠双线拍频', sourceId: 'sodium', coarseMm: 0.145, fineNm: 0, tiltXArcsec: 0,  tiltYArcsec: 0, compensatorOn: true, gasCellOn: false, gasDeltaN1e4: 0 }
});

export const MichelsonExperiment = {
    id: 'michelson',
    name: '迈克尔逊干涉仪',
    shortName: '迈克尔逊',
    summary: '分振幅干涉、等倾/等厚条纹与时间相干性仿真',

    mount(host) {
        const { stage, uiRoot, windowManager, prefs } = host;
        uiRoot.innerHTML = buildMichelsonMarkup();
        windowManager.bindRoot(uiRoot);

        const store = {
            preset: 'inclination',
            params: { ...PRESETS.inclination },
            view: {
                showRays: prefs.showRays,
                animatePhotons: prefs.animate,
                showBeamGlow: prefs.showBeamGlow,
                showLabels: prefs.showLabels
            }
        };

        const engine = new MichelsonEngine(160);
        const canvas2D = new MichelsonCanvas2DView({
            fringeCanvas: uiRoot.querySelector('#canvas-fringe'),
            profileCanvas: uiRoot.querySelector('#canvas-profile'),
            size: 160
        });
        const scene3D = new MichelsonScene3D(stage, canvas2D.fringeCanvas, store);

        const $ = id => uiRoot.querySelector('#' + id);

        function setActiveCamButton(camKey) {
            uiRoot.querySelectorAll('.cam-btn').forEach(btn => {
                btn.classList.toggle('is-active', camKey !== null && btn.dataset.cam === camKey);
            });
        }
        stage.onUserOrbit = () => setActiveCamButton(null);

        function syncUI(metrics) {
            const { params } = store;

            $('hud-src-label').textContent = metrics.src.shortLabel;
            const dot = $('hud-src-dot');
            dot.style.backgroundColor = metrics.src.css;
            dot.style.boxShadow = `0 0 8px ${metrics.src.css}`;
            $('hud-opd').textContent = `OPD ${metrics.opdCenterUm >= 0 ? '+' : ''}${metrics.opdCenterUm.toFixed(1)} μm`;
            $('hud-regime').textContent = metrics.regime;

            $('readout-shift').textContent = `ΔN ${metrics.fringeShift >= 0 ? '+' : ''}${metrics.fringeShift.toFixed(2)} 级`;
            $('readout-vis').textContent = `V ${(metrics.visibility * 100).toFixed(0)}%`;

            uiRoot.querySelectorAll('.preset-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.preset === store.preset);
            });
            uiRoot.querySelectorAll('.src-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.src === params.sourceId);
            });

            $('slider-coarse').value = params.coarseMm;
            $('slider-fine').value = params.fineNm;
            $('slider-tiltx').value = params.tiltXArcsec;
            $('slider-tilty').value = params.tiltYArcsec;
            $('slider-gas').value = params.gasDeltaN1e4;

            $('val-coarse').textContent = `${params.coarseMm >= 0 ? '+' : ''}${params.coarseMm.toFixed(3)} mm`;
            $('val-fine').textContent = `${params.fineNm >= 0 ? '+' : ''}${params.fineNm} nm`;
            $('val-tiltx').textContent = `${params.tiltXArcsec}″`;
            $('val-tilty').textContent = `${params.tiltYArcsec}″`;
            $('val-gas').textContent = (1 + params.gasDeltaN1e4 * 1e-4).toFixed(5);

            $('ctrl-gas-slider').classList.toggle('hidden', !params.gasCellOn);
            $('ctrl-gas-slider').classList.toggle('flex', params.gasCellOn);

            $('chk-comp').checked = params.compensatorOn;
            $('chk-gas').checked = params.gasCellOn;
            syncAllSliders(uiRoot);
        }

        function runSimulation(rebuild3D = false) {
            const metrics = engine.evaluate(store.params);
            canvas2D.render(engine, metrics);
            scene3D.markTextureDirty();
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

            const srcBtn = e.target.closest('[data-src]');
            if (srcBtn) {
                store.preset = null;
                store.params.sourceId = srcBtn.dataset.src;
                runSimulation(true);
                return;
            }

            const focusBtn = e.target.closest('[data-focus]');
            if (focusBtn) {
                const key = focusBtn.dataset.focus;
                scene3D.focusComponent(key);
                setActiveCamButton(null);
                windowManager.showToast(`已聚焦 ${MICHELSON_FOCUS_LABELS[key] || '器件'}`);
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

            if (target.id === 'slider-coarse') {
                store.params.coarseMm = parseFloat(target.value);
                runSimulation(true);
            } else if (target.id === 'slider-fine') {
                store.params.fineNm = parseInt(target.value, 10);
                runSimulation(false);
            } else if (target.id === 'slider-tiltx') {
                store.params.tiltXArcsec = parseInt(target.value, 10);
                runSimulation(true);
            } else if (target.id === 'slider-tilty') {
                store.params.tiltYArcsec = parseInt(target.value, 10);
                runSimulation(true);
            } else if (target.id === 'slider-gas') {
                store.params.gasDeltaN1e4 = parseFloat(target.value);
                runSimulation(false);
            }
        };

        const onChange = e => {
            const target = e.target;
            if (target.dataset.paramFlag) {
                store.params[target.dataset.paramFlag] = target.checked;
                runSimulation(true);
            }
        };

        uiRoot.addEventListener('click', onClick);
        uiRoot.addEventListener('pointerdown', onPointerDownStop);
        uiRoot.addEventListener('input', onInput);
        uiRoot.addEventListener('change', onChange);

        scene3D.mount();
        runSimulation(true);
        stage.setLaptopFeed({
            expName: '迈克尔逊干涉仪',
            panes: [
                { title: '干涉条纹', color: '#bf5af2', canvas: canvas2D.fringeCanvas },
                { title: '水平剖面 I(x)', color: '#30d158', canvas: canvas2D.profileCanvas }
            ],
            getStatus: () => `Δd=${store.params.coarseMm.toFixed(3)}mm · ${store.params.fineNm}nm · α(${store.params.tiltXArcsec}″,${store.params.tiltYArcsec}″)`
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
                store.preset = 'inclination';
                Object.assign(store.params, PRESETS.inclination);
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

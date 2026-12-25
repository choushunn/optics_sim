/**
 * 布儒斯特角与菲涅耳反射实验插件入口 (Experiment Contract)
 */
import { WAVELENGTHS } from '../../core/catalog.js';
import { syncSliderFill, syncAllSliders } from '../../ui/controls.js';
import { BrewsterEngine } from './engine.js';
import { BrewsterCanvas2DView } from './canvas-2d.js';
import { BrewsterScene3D, BREWSTER_FOCUS_LABELS } from './scene-3d.js';
import { buildBrewsterMarkup } from './template.js';

const PRESETS = Object.freeze({
    brewsterP: { label: '布儒斯特消光 (p)', materialKey: 'nbk7',  incidenceDeg: 56.6, polAngleDeg: 90 },
    brewsterS: { label: '同角度 s 偏振反射', materialKey: 'nbk7',  incidenceDeg: 56.6, polAngleDeg: 0  },
    grazing:   { label: '掠入射强反射',      materialKey: 'nbk7',  incidenceDeg: 80.0, polAngleDeg: 90 },
    highIndex: { label: 'N-SF11 高折 θB',    materialKey: 'nsf11', incidenceDeg: 60.7, polAngleDeg: 90 }
});

export const BrewsterExperiment = {
    id: 'brewster',
    name: '布儒斯特角与菲涅耳反射',
    shortName: '布儒斯特角',
    summary: '菲涅耳 s/p 偏振反射率曲线、布儒斯特角 p 偏振零反射与 2θi 测角追踪',

    mount(host) {
        const { stage, uiRoot, windowManager, prefs } = host;
        uiRoot.innerHTML = buildBrewsterMarkup();
        windowManager.bindRoot(uiRoot);

        const store = {
            preset: 'brewsterP',
            params: {
                wavelength: 'red',
                ...PRESETS.brewsterP
            },
            view: {
                showRays: prefs.showRays,
                animate: prefs.animate,
                showBeamGlow: prefs.showBeamGlow,
                showLabels: prefs.showLabels
            }
        };

        const engine = new BrewsterEngine();
        const canvas2D = new BrewsterCanvas2DView({
            fresnelCanvas: uiRoot.querySelector('#canvas-fresnel'),
            vectorCanvas: uiRoot.querySelector('#canvas-interface')
        });
        const scene3D = new BrewsterScene3D(stage, store);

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
            const wl = WAVELENGTHS[params.wavelength] || WAVELENGTHS.red;
            const polTag = params.polAngleDeg === 90 ? 'p 偏振' : (params.polAngleDeg === 0 ? 's 偏振' : `${params.polAngleDeg}° 混合`);

            const dot = $('hud-wl-dot');
            dot.style.backgroundColor = wl.css;
            dot.style.boxShadow = `0 0 8px ${wl.css}`;

            $('hud-refl').textContent = `R ${(res.R * 100).toFixed(2)}%`;
            $('hud-brewster').textContent = `θB ${res.brewsterDeg.toFixed(1)}°`;
            $('hud-pol').textContent = polTag;

            $('readout-r-short').textContent = `${(res.R * 100).toFixed(1)}%`;
            $('readout-t-short').textContent = `T ${(res.T * 100).toFixed(1)}%`;
            $('caption-fresnel').textContent = `Rs ${(res.Rs * 100).toFixed(1)}% · Rp ${(res.Rp * 100).toFixed(2)}%`;
            $('caption-interface').textContent = `θi ${res.thetaIDeg.toFixed(1)}° · θt ${res.thetaTDeg.toFixed(1)}°`;

            uiRoot.querySelectorAll('.preset-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.preset === store.preset);
            });

            $('sel-material').value = params.materialKey;
            $('slider-theta').value = Math.round(params.incidenceDeg * 10);
            $('slider-pol').value = Math.round(params.polAngleDeg);

            $('val-theta').textContent = `${params.incidenceDeg.toFixed(1)}°`;
            $('val-pol').textContent = `${params.polAngleDeg}° (${polTag.split(' ')[0]})`;
            syncAllSliders(uiRoot);
        }

        function runSimulation() {
            const wl = WAVELENGTHS[store.params.wavelength] || WAVELENGTHS.red;
            latestResult = engine.evaluate(store.params);
            canvas2D.renderAll(engine, latestResult, wl.css);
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

            const focusBtn = e.target.closest('[data-focus]');
            if (focusBtn) {
                const key = focusBtn.dataset.focus;
                scene3D.focusComponent(key);
                setActiveCamButton(null);
                windowManager.showToast(`已聚焦 ${BREWSTER_FOCUS_LABELS[key] || '器件'}`);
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

            if (target.id === 'slider-theta') {
                store.params.incidenceDeg = parseInt(target.value, 10) / 10;
                runSimulation();
            } else if (target.id === 'slider-pol') {
                store.params.polAngleDeg = parseInt(target.value, 10);
                runSimulation();
            }
        };

        const onChange = e => {
            if (e.target.id === 'sel-material') {
                store.preset = null;
                store.params.materialKey = e.target.value;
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
            expName: '布儒斯特角与菲涅耳反射',
            panes: [
                { title: '菲涅耳反射率', color: '#ff9f0a', canvas: canvas2D.fresnelCanvas },
                { title: '界面反射折射', color: '#0a84ff', canvas: canvas2D.vectorCanvas }
            ],
            getStatus: () => latestResult
                ? `θi=${latestResult.thetaIDeg.toFixed(1)}° · R=${(latestResult.R * 100).toFixed(2)}% (θB=${latestResult.brewsterDeg.toFixed(1)}°)`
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
                store.preset = 'brewsterP';
                Object.assign(store.params, PRESETS.brewsterP);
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

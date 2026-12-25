/**
 * 法布里-珀罗干涉仪实验插件入口 (Experiment Contract)
 */
import { syncSliderFill, syncAllSliders } from '../../ui/controls.js';
import { FabryPerotEngine } from './engine.js';
import { FabryPerotCanvas2DView } from './canvas-2d.js';
import { FabryPerotScene3D, FP_FOCUS_LABELS } from './scene-3d.js';
import { buildFabryPerotMarkup } from './template.js';

const PRESETS = Object.freeze({
    highFinesse: { label: '高精细度锐环', sourceKey: 'red',    reflectivity: 0.92, cavityMm: 0.30, pztFrac: 0.0 },
    lowRefl:     { label: '低反射宽环',   sourceKey: 'red',    reflectivity: 0.40, cavityMm: 0.30, pztFrac: 0.0 },
    sodiumD:     { label: '钠黄双线分辨', sourceKey: 'sodium', reflectivity: 0.90, cavityMm: 0.22, pztFrac: 0.0 },
    pztScan:     { label: '压电腔扫描',   sourceKey: 'green',  reflectivity: 0.94, cavityMm: 0.45, pztFrac: 0.35 }
});

export const FabryPerotExperiment = {
    id: 'fabry-perot',
    name: '法布里-珀罗干涉仪',
    shortName: '法布里-珀罗',
    summary: '多光束等倾干涉、艾里透射函数、精细度与钠黄双线高分辨光谱仿真',

    mount(host) {
        const { stage, uiRoot, windowManager, prefs } = host;
        uiRoot.innerHTML = buildFabryPerotMarkup();
        windowManager.bindRoot(uiRoot);

        const store = {
            preset: 'highFinesse',
            params: { ...PRESETS.highFinesse },
            view: {
                showRays: prefs.showRays,
                animate: prefs.animate,
                showBeamGlow: prefs.showBeamGlow,
                showLabels: prefs.showLabels
            }
        };

        const engine = new FabryPerotEngine(128);
        const canvas2D = new FabryPerotCanvas2DView({
            ringsCanvas: uiRoot.querySelector('#canvas-fp-rings'),
            airyCanvas: uiRoot.querySelector('#canvas-fp-airy')
        });
        const scene3D = new FabryPerotScene3D(stage, canvas2D, store);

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
            dot.style.backgroundColor = res.source.css;
            dot.style.boxShadow = `0 0 8px ${res.source.css}`;

            $('hud-finesse').textContent = `ℱ ${res.finesse.toFixed(1)}`;
            $('hud-fsr').textContent = `FSR ${res.fsrGhz.toFixed(0)} GHz`;
            $('hud-fwhm').textContent = `δν ${res.fwhmGhz.toFixed(1)} GHz`;

            $('readout-r-short').textContent = `R ${Math.round(res.reflectivity * 100)}%`;
            $('readout-res-short').textContent = res.hasDoublet ? (res.doubletResolved ? '双线可分辨' : '双线混叠') : `ℱ ${res.finesse.toFixed(0)}`;
            $('caption-rings').textContent = `d = ${params.cavityMm.toFixed(2)} mm · Δd ${(params.pztFrac * 0.5).toFixed(2)}λ`;
            $('caption-airy').textContent = `FSR ${res.fsrNm.toFixed(2)} nm · FWHM ${res.fwhmNm.toFixed(3)} nm`;

            uiRoot.querySelectorAll('.preset-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.preset === store.preset);
            });
            uiRoot.querySelectorAll('.wl-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.src === params.sourceKey);
            });

            $('slider-refl').value = Math.round(params.reflectivity * 100);
            $('slider-cavity').value = Math.round(params.cavityMm * 100);
            $('slider-pzt').value = Math.round(params.pztFrac * 100);

            $('val-refl').textContent = `${Math.round(params.reflectivity * 100)}%`;
            $('val-cavity').textContent = `${params.cavityMm.toFixed(2)} mm`;
            $('val-pzt').textContent = `${params.pztFrac.toFixed(2)} λ/2`;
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

            const srcBtn = e.target.closest('[data-src]');
            if (srcBtn) {
                store.preset = null;
                store.params.sourceKey = srcBtn.dataset.src;
                runSimulation();
                return;
            }

            const focusBtn = e.target.closest('[data-focus]');
            if (focusBtn) {
                const key = focusBtn.dataset.focus;
                scene3D.focusComponent(key);
                setActiveCamButton(null);
                windowManager.showToast(`已聚焦 ${FP_FOCUS_LABELS[key] || '器件'}`);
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

            if (target.id === 'slider-refl') {
                store.params.reflectivity = parseInt(target.value, 10) / 100;
                runSimulation();
            } else if (target.id === 'slider-cavity') {
                store.params.cavityMm = parseInt(target.value, 10) / 100;
                runSimulation();
            } else if (target.id === 'slider-pzt') {
                store.params.pztFrac = parseInt(target.value, 10) / 100;
                runSimulation();
            }
        };

        uiRoot.addEventListener('click', onClick);
        uiRoot.addEventListener('pointerdown', onPointerDownStop);
        uiRoot.addEventListener('input', onInput);

        scene3D.mount();
        runSimulation();
        stage.setLaptopFeed({
            expName: '法布里-珀罗干涉仪',
            panes: [
                { title: '等倾干涉环', color: '#0a84ff', canvas: canvas2D.ringsCanvas },
                { title: '艾里透射谱', color: '#30d158', canvas: canvas2D.airyCanvas }
            ],
            getStatus: () => latestResult
                ? `ℱ=${latestResult.finesse.toFixed(1)} · FSR=${latestResult.fsrGhz.toFixed(0)}GHz`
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
                store.preset = 'highFinesse';
                Object.assign(store.params, PRESETS.highFinesse);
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
                canvas2D.destroy();
                scene3D.destroy();
                windowManager.clearBindings();
                uiRoot.innerHTML = '';
            }
        };
    }
};

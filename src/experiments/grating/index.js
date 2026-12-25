/**
 * 光栅光谱仪与色散测量实验插件入口 (Experiment Contract)
 */
import { syncSliderFill, syncAllSliders } from '../../ui/controls.js';
import { GratingEngine } from './engine.js';
import { GratingCanvas2DView } from './canvas-2d.js';
import { GratingScene3D, GRATING_FOCUS_LABELS } from './scene-3d.js';
import { buildGratingMarkup } from './template.js';

const DEFAULT_PARAMS = Object.freeze({
    sourceKey: 'rgb',
    gratingKey: 'g600',
    incidenceDeg: 26
});

export const GratingExperiment = {
    id: 'grating',
    name: '光栅光谱仪与色散测量',
    shortName: '光栅光谱仪',
    summary: '反射式闪耀衍射光栅方程、多波长三维色散分束与线阵 CMOS 谱线分析',

    mount(host) {
        const { stage, uiRoot, windowManager, prefs } = host;
        uiRoot.innerHTML = buildGratingMarkup();
        windowManager.bindRoot(uiRoot);

        const store = {
            params: { ...DEFAULT_PARAMS },
            view: {
                showRays: prefs.showRays,
                animate: prefs.animate,
                showBeamGlow: prefs.showBeamGlow,
                showLabels: prefs.showLabels
            }
        };

        const engine = new GratingEngine();
        const canvas2D = new GratingCanvas2DView({
            spectrumCanvas: uiRoot.querySelector('#canvas-grating-spec'),
            angleCanvas: uiRoot.querySelector('#canvas-grating-angle')
        });
        const scene3D = new GratingScene3D(stage, canvas2D, store);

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

            $('hud-grooves').textContent = `${res.grating.groovesPerMm} lp/mm`;
            $('hud-disp').textContent = `Dθ ${res.meanDispMradPerNm.toFixed(2)} mrad/nm`;
            $('hud-res').textContent = `R ${res.resolvingPower1}`;

            $('readout-span-short').textContent = `Δθ ${res.order1SpanDeg.toFixed(1)}°`;
            $('readout-r-short').textContent = `R ${res.resolvingPower1}`;
            $('caption-spec').textContent = `${res.grating.part} · d ${(res.dNm / 1000).toFixed(2)}μm`;
            $('caption-angle').textContent = `θi ${params.incidenceDeg}° · ${res.source.name}`;

            uiRoot.querySelectorAll('[data-src]').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.src === params.sourceKey);
            });
            uiRoot.querySelectorAll('[data-grating]').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.grating === params.gratingKey);
            });

            $('slider-inc').value = params.incidenceDeg;
            $('val-inc').textContent = `${params.incidenceDeg}°`;
            syncAllSliders(uiRoot);
        }

        function runSimulation() {
            latestResult = engine.evaluate(store.params);
            canvas2D.renderAll(latestResult);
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

            const srcBtn = e.target.closest('[data-src]');
            if (srcBtn) {
                store.params.sourceKey = srcBtn.dataset.src;
                runSimulation();
                return;
            }

            const grBtn = e.target.closest('[data-grating]');
            if (grBtn) {
                store.params.gratingKey = grBtn.dataset.grating;
                runSimulation();
                return;
            }

            const focusBtn = e.target.closest('[data-focus]');
            if (focusBtn) {
                const key = focusBtn.dataset.focus;
                scene3D.focusComponent(key);
                setActiveCamButton(null);
                windowManager.showToast(`已聚焦 ${GRATING_FOCUS_LABELS[key] || '器件'}`);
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
            if (target.id === 'slider-inc') {
                store.params.incidenceDeg = parseInt(target.value, 10);
                runSimulation();
            }
        };

        uiRoot.addEventListener('click', onClick);
        uiRoot.addEventListener('pointerdown', onPointerDownStop);
        uiRoot.addEventListener('input', onInput);

        scene3D.mount();
        runSimulation();
        stage.setLaptopFeed({
            expName: '光栅光谱仪与色散',
            panes: [
                { title: '线阵谱线', color: '#30d158', canvas: canvas2D.spectrumCanvas },
                { title: '多级角分布', color: '#0a84ff', canvas: canvas2D.angleCanvas }
            ],
            getStatus: () => latestResult
                ? `${latestResult.grating.groovesPerMm} lp/mm · Δθ=${latestResult.order1SpanDeg.toFixed(1)}°`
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
                Object.assign(store.params, DEFAULT_PARAMS);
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

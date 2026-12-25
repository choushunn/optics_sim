/**
 * 光学 4F 空间滤波实验插件入口 (遵循平台统一 Experiment Contract)
 */
import { LENS_SPECS, DETECTOR_SPECS } from '../../core/catalog.js';
import { PATTERN_NAME_MAP, readImageFileToGray } from '../../core/patterns.js';
import { syncSliderFill, syncAllSliders } from '../../ui/controls.js';
import { FourFEngine } from './engine.js';
import { FourFCanvas2DView } from './canvas-2d.js';
import { FourFScene3D, FOCUS_LABELS } from './scene-3d.js';
import { buildFourFMarkup } from './template.js';

const DEFAULT_STATE = Object.freeze({
    bench: {
        objectType: 'grid',
        customFileName: '',
        wavelength: 'red',
        lensInch: 1,
        focalLength: 125,
        detectorType: 'im264',
        enableLensAperture: true,
        physicalInvert: true
    },
    filter: {
        type: 'lowpass',
        radius: 18,
        innerRadius: 8,
        angle: 45,
        paintMode: 'block',
        brushSize: 6
    },
    view: {
        showRays: true,
        animatePhotons: true,
        showBeamGlow: true,
        showLabels: true,
        cmosCropView: false
    }
});

export const FourFExperiment = {
    id: '4f-spatial-filtering',
    name: '光学 4F 空间滤波系统',
    shortName: '4F 光学',
    summary: '相干傅里叶光学实时衍射仿真',

    mount(host) {
        const { stage, uiRoot, windowManager, prefs } = host;
        uiRoot.innerHTML = buildFourFMarkup();
        windowManager.bindRoot(uiRoot);

        const store = {
            bench:   { ...DEFAULT_STATE.bench },
            filter:  { ...DEFAULT_STATE.filter },
            view:    {
                showRays: prefs.showRays,
                animatePhotons: prefs.animate,
                showBeamGlow: prefs.showBeamGlow,
                showLabels: prefs.showLabels,
                cmosCropView: false
            },
            runtime: { transmissionRatio: 1.0, metrics: null }
        };

        const engine = new FourFEngine(128);
        const canvas2D = new FourFCanvas2DView({
            objCanvas:     uiRoot.querySelector('#canvas-object'),
            fourierCanvas: uiRoot.querySelector('#canvas-fourier'),
            imgCanvas:     uiRoot.querySelector('#canvas-image'),
            size: 128
        });
        const scene3D = new FourFScene3D(stage, {
            objCanvas: canvas2D.objCanvas,
            fourierCanvas: canvas2D.fourierCanvas,
            imgCanvas: canvas2D.imgCanvas
        }, store);

        const $ = id => uiRoot.querySelector('#' + id);

        function setActiveCamButton(camKey) {
            uiRoot.querySelectorAll('.cam-btn').forEach(btn => {
                btn.classList.toggle('is-active', camKey !== null && btn.dataset.cam === camKey);
            });
        }
        stage.onUserOrbit = () => setActiveCamButton(null);

        function syncReadouts() {
            const { bench, runtime } = store;
            const metrics = runtime.metrics || engine.computeMetrics(bench);
            $('energy-ratio').textContent = `${(runtime.transmissionRatio * 100).toFixed(1)}%`;
            $('fourier-caption').textContent = bench.enableLensAperture
                ? `fc ${Math.round(metrics.cutoffLpMm)} lp/mm`
                : '无孔径截止';
        }

        function syncPaintButtons() {
            const isBlock = store.filter.paintMode === 'block';
            $('btn-paint-block').className = isBlock
                ? 'py-1.5 rounded-[9px] text-[12px] font-medium bg-[#ff453a]/25 text-[#ff6961] border border-[#ff453a]/60 transition cursor-pointer'
                : 'py-1.5 rounded-[9px] text-[12px] font-medium bg-white/8 text-white/70 border border-white/10 transition cursor-pointer';
            $('btn-paint-pass').className = !isBlock
                ? 'py-1.5 rounded-[9px] text-[12px] font-medium bg-[#30d158]/22 text-[#30d158] border border-[#30d158]/60 transition cursor-pointer'
                : 'py-1.5 rounded-[9px] text-[12px] font-medium bg-white/8 text-white/70 border border-white/10 transition cursor-pointer';
        }

        function syncUI() {
            const { bench, filter, view } = store;
            const metrics = engine.computeMetrics(bench);
            const { spec, wl, na } = metrics;
            const det = DETECTOR_SPECS[bench.detectorType];

            // 1. 顶部 HUD
            $('hud-wavelength').textContent = wl.shortLabel;
            const dot = $('hud-laser-dot');
            dot.style.backgroundColor = wl.css;
            dot.style.boxShadow = `0 0 8px ${wl.css}`;
            $('hud-lens-spec').textContent = `Ø${spec.inch}" NA ${na.toFixed(3)}`;
            $('hud-focal').textContent = `f ${bench.focalLength}mm`;

            // 2. 光学平面窗读数与裁切按钮
            $('object-caption').textContent = bench.objectType === 'upload'
                ? (bench.customFileName || PATTERN_NAME_MAP.upload)
                : (PATTERN_NAME_MAP[bench.objectType] || '正交网格');
            $('sensor-hud-badge').textContent = det.shortLabel;

            const cropBtn = $('btn-cmos-view');
            if (det.isCamera) {
                cropBtn.classList.remove('hidden');
                cropBtn.textContent = view.cmosCropView ? '裁切' : '靶面框';
                cropBtn.className = view.cmosCropView
                    ? 'absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-[#0a84ff]/80 hover:bg-[#0a84ff] backdrop-blur-md text-[9.5px] text-white border border-white/25 transition cursor-pointer'
                    : 'absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-black/65 hover:bg-black/85 backdrop-blur-md text-[9.5px] text-[#64d2ff] border border-[#64d2ff]/40 transition cursor-pointer';
            } else {
                cropBtn.classList.add('hidden');
            }

            // 3. 控制台高亮与表单值
            uiRoot.querySelectorAll('.obj-btn').forEach(btn => {
                btn.classList.toggle('is-active-green', btn.dataset.obj === bench.objectType);
            });
            uiRoot.querySelectorAll('.wl-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.wl === bench.wavelength);
            });
            uiRoot.querySelectorAll('.lens-btn').forEach(btn => {
                btn.classList.toggle('is-active', parseInt(btn.dataset.lens, 10) === bench.lensInch);
            });

            $('filter-type').value = filter.type;
            $('slider-radius').value = filter.radius;
            $('slider-inner-radius').value = filter.innerRadius;
            $('slider-angle').value = filter.angle;
            $('slider-brush').value = filter.brushSize;
            $('slider-focal').value = bench.focalLength;
            $('detector-type').value = bench.detectorType;

            $('val-radius').textContent = `${filter.radius} px`;
            $('val-inner-radius').textContent = `${filter.innerRadius} px`;
            $('val-angle').textContent = `${filter.angle}°`;
            $('val-brush').textContent = `${filter.brushSize} px`;
            $('val-focal').textContent = `${bench.focalLength} mm`;

            const hideSliders = (filter.type === 'allpass' || filter.type === 'custom');
            $('filter-sliders-group').classList.toggle('hidden', hideSliders);
            $('ctrl-radius').classList.toggle('hidden', hideSliders);
            $('ctrl-inner-radius').classList.toggle('hidden', filter.type !== 'bandpass');
            $('ctrl-inner-radius').classList.toggle('flex', filter.type === 'bandpass');
            $('ctrl-angle').classList.toggle('hidden', filter.type !== 'rotSlit');
            $('ctrl-angle').classList.toggle('flex', filter.type === 'rotSlit');
            $('ctrl-custom-paint').classList.toggle('hidden', filter.type !== 'custom');
            $('ctrl-custom-paint').classList.toggle('flex', filter.type === 'custom');
            $('paint-hint-badge').classList.toggle('hidden', filter.type !== 'custom');
            canvas2D.fourierCanvas.style.cursor = filter.type === 'custom' ? 'crosshair' : 'default';

            $('lbl-radius').textContent = (filter.type === 'hslit' || filter.type === 'vslit' || filter.type === 'rotSlit')
                ? '狭缝半宽'
                : (filter.type === 'highpass' ? '挡板半径' : '截止半径');

            $('chk-lens-aperture').checked = bench.enableLensAperture;
            $('chk-invert').checked = bench.physicalInvert;

            // 4. BOM 清单同步 (Edmund Optics / FLIR / Hamamatsu 真实型号与尺寸)
            const mountOdMm = Math.round(spec.mountOuterR * 2000);
            const xyOdMm = Math.round(spec.xyOuterR * 2000);
            $('bom-laser-model').textContent = 'EO #62-717 + #55-577';
            $('bom-laser-desc').textContent  = 'He-Ne Ø31.6×177.8mm + Arcturus 5X 扩束镜 (Ø50×107.5mm) + #11-386 电源';
            $('bom-object-model').textContent = spec.objMount;
            $('bom-object-desc').textContent  = `Ø${spec.inch}" TECHSPEC 固定镜座 (Delrin 缓冲环) + 载玻片靶`;
            $('bom-lens-model').textContent   = `${spec.mountModel} + ${spec.series} (f=${bench.focalLength})`;
            $('bom-lens-desc').textContent    = `Ø${spec.inch}" 消色差双胶合透镜 + CNC 固定镜座 (OD ${mountOdMm}mm)`;
            $('bom-fourier-model').textContent = spec.xyMount;
            $('bom-fourier-desc').textContent  = `Ø${spec.inch}" 圆形 XY 精密平移座 (OD ${xyOdMm}mm) + 虹膜光阑`;
            $('bom-detector-model').textContent = det.model;
            $('bom-detector-desc').textContent  = det.bomDesc;

            syncPaintButtons();
            syncAllSliders(uiRoot);
        }

        function runSimulation() {
            const res = engine.evaluate(store.bench, store.filter);
            store.runtime.transmissionRatio = res.transmissionRatio;
            store.runtime.metrics = res.metrics;

            scene3D.syncIrisLever();
            syncReadouts();
            canvas2D.render(engine, store);
            scene3D.markTexturesDirty();
            scene3D.rebuildRays(engine.filterMask, engine.size);
        }

        function switchTab(tabName) {
            ['experiment', 'optics'].forEach(key => {
                const el = $('tab-' + key);
                const active = key === tabName;
                el.classList.toggle('hidden', !active);
                el.classList.toggle('flex', active);
            });
            uiRoot.querySelectorAll('.ios-seg-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.tab === tabName);
            });
            syncAllSliders(uiRoot);
        }

        function resetDefaults() {
            Object.assign(store.bench, DEFAULT_STATE.bench);
            Object.assign(store.filter, DEFAULT_STATE.filter);
            store.view.showRays = prefs.showRays;
            store.view.animatePhotons = prefs.animate;
            store.view.showBeamGlow = prefs.showBeamGlow;
            store.view.showLabels = prefs.showLabels;
            store.view.cmosCropView = false;
            engine.resetCustomMask(1);
            engine.loadPattern(store.bench.objectType);
            syncUI();
            scene3D.rebuildHardware();
            runSimulation();
            scene3D.setCameraPreset('iso');
            setActiveCamButton('iso');
            windowManager.showToast('已重置');
        }

        // --- 集中事件绑定（零全局污染，卸载自动清理） ---
        const onClick = e => {
            const noDrag = e.target.closest('[data-no-drag]');
            if (noDrag) e.stopPropagation();

            const toggleWin = e.target.closest('[data-toggle-win]');
            if (toggleWin) { windowManager.toggle(toggleWin.dataset.toggleWin); return; }

            const collapseWin = e.target.closest('[data-collapse-win]');
            if (collapseWin) { windowManager.collapse(collapseWin.dataset.collapseWin); return; }

            const closeWin = e.target.closest('[data-close-win]');
            if (closeWin) { windowManager.toggle(closeWin.dataset.closeWin, false); return; }

            const expandWin = e.target.closest('[data-expand-win]');
            if (expandWin) { windowManager.expand(expandWin.dataset.expandWin); return; }

            const tabBtn = e.target.closest('[data-tab]');
            if (tabBtn) { switchTab(tabBtn.dataset.tab); return; }

            const objBtn = e.target.closest('[data-obj]');
            if (objBtn) {
                store.bench.objectType = objBtn.dataset.obj;
                engine.loadPattern(store.bench.objectType);
                syncUI();
                runSimulation();
                return;
            }

            const wlBtn = e.target.closest('[data-wl]');
            if (wlBtn) {
                store.bench.wavelength = wlBtn.dataset.wl;
                syncUI();
                runSimulation();
                return;
            }

            const lensBtn = e.target.closest('[data-lens]');
            if (lensBtn) {
                const inch = parseInt(lensBtn.dataset.lens, 10);
                store.bench.lensInch = inch;
                syncUI();
                scene3D.rebuildHardware();
                runSimulation();
                windowManager.showToast(`Ø${inch}" 透镜 · ${LENS_SPECS[inch].series}`);
                return;
            }

            const paintBtn = e.target.closest('[data-paint]');
            if (paintBtn) {
                store.filter.paintMode = paintBtn.dataset.paint;
                syncPaintButtons();
                return;
            }

            const maskResetBtn = e.target.closest('[data-mask-reset]');
            if (maskResetBtn) {
                engine.resetCustomMask(parseInt(maskResetBtn.dataset.maskReset, 10));
                runSimulation();
                return;
            }

            if (e.target.closest('#btn-paint-expand')) {
                windowManager.expand('win-planes', true);
                return;
            }

            const focusBtn = e.target.closest('[data-focus]');
            if (focusBtn) {
                const key = focusBtn.dataset.focus;
                scene3D.focusComponent(key);
                setActiveCamButton(key === 'image' ? 'image' : null);
                windowManager.showToast(`已聚焦 ${FOCUS_LABELS[key] || '器件'}`);
                return;
            }

            const camBtn = e.target.closest('[data-cam]');
            if (camBtn) {
                const preset = camBtn.dataset.cam;
                scene3D.setCameraPreset(preset);
                setActiveCamButton(preset);
                return;
            }

            if (e.target.closest('#btn-cmos-view')) {
                if (!DETECTOR_SPECS[store.bench.detectorType].isCamera) return;
                store.view.cmosCropView = !store.view.cmosCropView;
                syncUI();
                canvas2D.render(engine, store);
                scene3D.markTexturesDirty();
                return;
            }
        };

        const onPointerDownStop = e => {
            if (e.target.closest('[data-no-drag]')) e.stopPropagation();
        };

        const onChange = async e => {
            const target = e.target;
            if (target.id === 'filter-type') {
                store.filter.type = target.value;
                if (store.filter.type === 'custom') windowManager.toggle('win-planes', true);
                syncUI();
                runSimulation();
            } else if (target.id === 'detector-type') {
                store.bench.detectorType = target.value;
                if (!DETECTOR_SPECS[target.value].isCamera) store.view.cmosCropView = false;
                syncUI();
                scene3D.rebuildHardware();
                runSimulation();
                windowManager.showToast(DETECTOR_SPECS[target.value].shortLabel);
            } else if (target.id === 'input-upload') {
                const file = target.files && target.files[0];
                if (!file) return;
                try {
                    const name = await readImageFileToGray(file, engine.size, engine.objectData);
                    engine.recomputeSpectrum();
                    store.bench.objectType = 'upload';
                    store.bench.customFileName = name;
                    syncUI();
                    runSimulation();
                    windowManager.showToast(`已载入 ${name}`);
                } catch (err) {
                    windowManager.showToast(err.message || '图片载入失败');
                }
                target.value = '';
            } else if (target.dataset.benchFlag) {
                store.bench[target.dataset.benchFlag] = target.checked;
                runSimulation();
            } else if (target.dataset.viewFlag) {
                store.view[target.dataset.viewFlag] = target.checked;
                scene3D.syncVisibility();
            }
        };

        const onInput = e => {
            const target = e.target;
            if (target.classList.contains('ios-slider')) syncSliderFill(target);

            if (target.id === 'slider-radius' || target.id === 'slider-inner-radius' || target.id === 'slider-angle') {
                store.filter.radius      = parseInt($('slider-radius').value, 10);
                store.filter.innerRadius = parseInt($('slider-inner-radius').value, 10);
                store.filter.angle       = parseInt($('slider-angle').value, 10);
                $('val-radius').textContent = `${store.filter.radius} px`;
                $('val-inner-radius').textContent = `${store.filter.innerRadius} px`;
                $('val-angle').textContent = `${store.filter.angle}°`;
                runSimulation();
            } else if (target.id === 'slider-brush') {
                store.filter.brushSize = parseInt(target.value, 10);
                $('val-brush').textContent = `${store.filter.brushSize} px`;
            } else if (target.id === 'slider-focal') {
                store.bench.focalLength = parseInt(target.value, 10);
                syncUI();
                scene3D.layoutComponents();
                runSimulation();
            }
        };

        uiRoot.addEventListener('click', onClick);
        uiRoot.addEventListener('pointerdown', onPointerDownStop);
        uiRoot.addEventListener('change', onChange);
        uiRoot.addEventListener('input', onInput);

        canvas2D.bindPainting(
            () => store.filter.type === 'custom',
            (px, py) => {
                engine.paintCustomMask(px, py, store.filter.brushSize, store.filter.paintMode === 'pass' ? 1 : 0);
                runSimulation();
            }
        );

        // 初始化启动
        engine.loadPattern(store.bench.objectType);
        scene3D.mount();
        syncUI();
        runSimulation();
        stage.setLaptopFeed({
            expName: '4F 空间滤波',
            panes: [
                { title: '物面 z=0', color: '#30d158', canvas: canvas2D.objCanvas },
                { title: '频谱 z=2f', color: '#ff9f0a', canvas: canvas2D.fourierCanvas },
                { title: '像面 z=4f', color: '#bf5af2', canvas: canvas2D.imgCanvas }
            ],
            getStatus: () => `f=${store.bench.focalLength}mm · Ø${store.bench.lensInch}" · T=${(store.runtime.transmissionRatio * 100).toFixed(1)}%`
        });

        return {
            onPrefsChange(nextPrefs) {
                store.view.showRays = nextPrefs.showRays;
                store.view.animatePhotons = nextPrefs.animate;
                store.view.showBeamGlow = nextPrefs.showBeamGlow;
                store.view.showLabels = nextPrefs.showLabels;
                scene3D.syncVisibility();
            },
            onLightChange() {
                scene3D.rebuildRays(engine.filterMask, engine.size);
            },
            reset() {
                resetDefaults();
            },
            resetCamera() {
                scene3D.setCameraPreset('iso');
                setActiveCamButton('iso');
            },
            unmount() {
                uiRoot.removeEventListener('click', onClick);
                uiRoot.removeEventListener('pointerdown', onPointerDownStop);
                uiRoot.removeEventListener('change', onChange);
                uiRoot.removeEventListener('input', onInput);
                canvas2D.destroy();
                scene3D.destroy();
                windowManager.clearBindings();
                uiRoot.innerHTML = '';
            }
        };
    }
};

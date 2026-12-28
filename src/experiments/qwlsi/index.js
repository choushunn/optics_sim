import { syncSliderFill, syncAllSliders } from '../../ui/controls.js';
import { relayLayout, paperLayout, calibrationFrame, measureShear } from './engine.js';
import { buildRelayMarkup } from './template.js';
import { RelayView } from './canvas-2d.js';
import { CageScene } from './scene-3d.js';

export const QwlsiExperiment = {
    id: 'qwlsi',
    name: '四波剪切光路',
    shortName: '四波剪切光路',
    summary: '棋盘相位光栅分光，焦面四孔选级，观察剪切瞳像和干涉条纹',

    mount({ stage, uiRoot, windowManager, prefs }) {
        let scene, layout;
        const state = { scheme: 1, front: 75, open: 0, calibration: 0, pattern: 0, point: 1, mode: 0, order: -1, zoom: 14, follow: 0 };
        uiRoot.innerHTML = buildRelayMarkup();
        windowManager.bindRoot(uiRoot);
        let view = new RelayView(uiRoot);

        const roi = { pane: 2, x: 0.5, y: 0.5 };
        let drag = null;

        function inspect(x = roi.x, y = roi.y) {
            const margin = 0.5 / state.zoom;
            roi.x = Math.max(margin, Math.min(1 - margin, x));
            roi.y = Math.max(margin, Math.min(1 - margin, y));
            view.inspect(roi, state.zoom);
        }

        function syncZoomControls() {
            for (const button of uiRoot.querySelectorAll('[data-zoom]')) {
                const active = Math.abs(Number(button.dataset.zoom) - state.zoom) < 0.05;
                button.classList.toggle('is-active', active);
                button.setAttribute('aria-pressed', String(active));
            }
            const slider = uiRoot.querySelector('#qw-zoom-slider');
            const label = uiRoot.querySelector('#qw-zoom-val');
            if (slider) {
                slider.value = String(state.zoom);
                syncSliderFill(slider);
            }
            if (label) label.textContent = (Number.isInteger(state.zoom) ? state.zoom : state.zoom.toFixed(1)) + '×';
            const followBtn = uiRoot.querySelector('[data-follow]');
            if (followBtn) {
                const on = Boolean(state.follow);
                followBtn.classList.toggle('bg-[#5eead4]/25', on);
                followBtn.classList.toggle('text-[#5eead4]', on);
                followBtn.classList.toggle('bg-white/10', !on);
                followBtn.classList.toggle('text-white/75', !on);
                followBtn.setAttribute('aria-pressed', String(on));
                followBtn.textContent = on ? '跟随中 · 点击锁定' : '跟随光标';
            }
        }

        function zoomTo(value, x = roi.x, y = roi.y) {
            state.zoom = Math.round(Math.max(2, Math.min(56, value)) * 2) / 2;
            syncZoomControls();
            inspect(x, y);
        }

        function clearDrag(canvas) {
            drag = null;
            canvas?.classList.remove('is-grabbing');
        }

        function navigate(event) {
            const canvas = event.target.closest('[data-qw-pane] canvas');
            if (!canvas) return;
            const pane = view.panes.findIndex(item => item.canvas === canvas);
            const rect = canvas.getBoundingClientRect();
            const x = (event.clientX - rect.left) / rect.width;
            const y = (event.clientY - rect.top) / rect.height;
            const inside = pane === roi.pane && Math.max(Math.abs(x - roi.x), Math.abs(y - roi.y)) <= 0.5 / state.zoom;
            if (event.type === 'pointerdown') {
                if (event.button !== 0 || !event.isPrimary) return;
                canvas.setPointerCapture(event.pointerId);
                canvas.classList.add('is-grabbing');
                if (pane >= 0) {
                    if (state.follow) {
                        state.follow = 0;
                        syncZoomControls();
                    }
                    if (!inside) {
                        roi.pane = pane;
                        inspect(x, y);
                    }
                }
                drag = { id: event.pointerId, x, y, cx: roi.x, cy: roi.y };
            } else if (event.type === 'pointermove') {
                if (drag?.id === event.pointerId) {
                    const scale = pane < 0 ? -1 / state.zoom : 1;
                    inspect(drag.cx + (x - drag.x) * scale, drag.cy + (y - drag.y) * scale);
                } else if (pane >= 0) {
                    canvas.classList.toggle('is-move', inside && !state.follow);
                    if (state.follow && event.buttons === 0) {
                        roi.pane = pane;
                        inspect(x, y);
                    }
                }
            } else if (event.type === 'pointerup' || event.type === 'pointercancel' || event.type === 'lostpointercapture') {
                if (!drag || drag.id === event.pointerId) clearDrag(canvas);
            } else if (event.type === 'pointerout') {
                canvas.classList.remove('is-move');
            } else if (event.type === 'wheel') {
                event.preventDefault();
                const factor = event.deltaY < 0 ? 1.25 : 0.8;
                const next = Math.round(Math.max(2, Math.min(56, state.zoom * factor)) * 2) / 2;
                if (pane >= 0) {
                    roi.pane = pane;
                    zoomTo(next, x, y);
                } else {
                    const shift = 1 / state.zoom - 1 / next;
                    zoomTo(next, roi.x + (x - 0.5) * shift, roi.y + (y - 0.5) * shift);
                }
            } else if (event.type === 'dblclick') {
                inspect(0.5, 0.5);
            } else if (event.type === 'keydown') {
                if (event.key === '+' || event.key === '=') {
                    event.preventDefault();
                    zoomTo(state.zoom * 1.25);
                    return;
                }
                if (event.key === '-' || event.key === '_') {
                    event.preventDefault();
                    zoomTo(state.zoom * 0.8);
                    return;
                }
                const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
                if (!delta && event.key !== 'Home') return;
                event.preventDefault();
                if (pane >= 0) roi.pane = pane;
                const step = (event.shiftKey ? 4 : 1) / (8 * state.zoom);
                if (!delta) inspect(0.5, 0.5);
                else inspect(roi.x + delta[0] * step, roi.y + delta[1] * step);
            }
        }

        function focus(key) {
            scene.focus(key);
            uiRoot.querySelectorAll('[data-cam]').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.cam === key);
            });
        }

        function render() {
            const paper = state.scheme === 1;
            const switched = scene && layout.paper !== paper;
            if (switched) {
                // 保留宿主窗口、拖动位置与实验切换器，仅替换实验内容。
                const fragment = document.createElement('template');
                fragment.innerHTML = buildRelayMarkup(paper);
                for (const selector of ['#qw-wavelength', '#camera-dock', '#win-planes .ios-win-body',
                    '#win-controls .ios-win-body', '#win-bom .ios-win-body', '#win-theory .ios-win-body']) {
                    const body = uiRoot.querySelector(selector);
                    body.replaceChildren(...fragment.content.querySelector(selector).childNodes);
                    body.scrollTop = 0;
                }
                view = new RelayView(uiRoot);
            }
            if (!scene || switched || layout.open !== Boolean(state.open) || layout.calibration !== Boolean(state.calibration) || (paper ? layout.point !== Boolean(state.point) || layout.frontFocal !== (state.front || null) : layout.expanded !== Boolean(state.mode))) {
                scene?.destroy();
                layout = paper ? paperLayout(Boolean(state.point), state.front || null) : relayLayout(Boolean(state.mode));
                layout.open = Boolean(state.open);
                layout.calibration = Boolean(state.calibration);
                const refLens = uiRoot.querySelector('[data-bom-key="l1"] [data-bom-reference]');
                const presetLens = uiRoot.querySelector('[data-bom-preset]');
                if (refLens && presetLens) {
                    refLens.hidden = Boolean(layout.frontFocal);
                    presetLens.hidden = !layout.frontFocal;
                    presetLens.querySelector('[data-front-title]').textContent = '前镜 · f₁ = ' + layout.f1 + ' mm';
                }
                const measured = layout.calibration
                    ? measureShear(calibrationFrame(layout, -1, 768), 768, layout.pixelUm) : null;
                const { rails } = layout;
                uiRoot.querySelector('#qw-plates').textContent = 'CP33T/M × ' + (rails.brace === null ? 6 : 7);
                uiRoot.querySelector('#qw-rods').textContent = '4 组 ' + rails.rods + ' · 每组 ' + (rails.end - rails.start).toFixed(1) + ' mm';
                scene = new CageScene(stage, layout, view.panes[2].canvas);
                scene.sync(prefs);
                stage.setLaserLight(0x56ffea, 0.85);
                focus(uiRoot.querySelector('[data-cam].is-active')?.dataset.cam ?? 'iso');
                stage.setLaptopFeed({
                    expName: '四波剪切光路',
                    panes: view.panes,
                    getStatus: () => `1064 nm · ${layout.open ? "全开" : "Ø" + layout.holeUm + " μm"} · s ${layout.shear.toFixed(3)} mm`
                });
                uiRoot.querySelectorAll('[data-position]').forEach(el => {
                    const i = Number(el.dataset.position);
                    el.previousElementSibling.textContent = scene.names[i][1];
                    el.textContent = !i && !layout.point ? '平面波' : layout.positions[i].toFixed(2);
                });
                uiRoot.querySelector('#qw-hole').textContent = layout.open ? '全开' : 'Ø' + layout.holeUm + ' μm';
                uiRoot.querySelector('#qw-results').innerHTML = [
                    ['前镜照明直径', layout.diameter + ' mm'],
                    ['f₁ (1064)', layout.f1.toFixed(2) + ' mm'],
                    ...(layout.frontFocal ? [] : [['BFL₁ (参考)', layout.bfl1.toFixed(2) + ' mm']]),
                    ['光源至前镜', layout.point ? (-layout.positions[0]).toFixed(2) + ' mm' : '平面波'],
                    ...(layout.point ? [['光源至 CCD', (layout.positions[5] - layout.positions[0]).toFixed(2) + ' mm']] : []),
                    ['f₂ / BFL₂ (1064)', layout.f2.toFixed(2) + ' / ' + layout.bfl2.toFixed(2) + ' mm'],
                    ...(paper ? [['光栅至焦面', layout.gap.toFixed(3) + ' mm']] : []),
                    [layout.open ? '一级焦斑间距' : '四孔中心距', layout.pitch.toFixed(3) + ' mm'],
                    ['定做孔径', layout.open ? '已移除' : 'Ø' + (layout.holeUm / 1000).toFixed(2) + ' mm'],
                    ...(paper ? [['剪切量 / 像元', (layout.shear * 1000 / layout.pixelUm).toFixed(2) + ' px']] : []),
                    ['后镜至感光面', layout.image.toFixed(2) + ' mm'],
                    ['单束瞳像直径', layout.pupil.toFixed(3) + ' mm'],
                    ['X / Y 剪切', layout.shear.toFixed(3) + ' mm · ' + (100 * layout.ratio).toFixed(1) + '%'],
                    ['条纹周期', layout.fringeUm.toFixed(2) + ' μm · ' + layout.samples.toFixed(1) + ' px'],
                    ...(layout.calibration ? [
                        ['出瞳子孔径', 'Ø0.30 mm'],
                        ['质心距均值', measured ? measured.pixels.toFixed(2) + ' px · ' + measured.mm.toFixed(3) + ' mm' : '未检出四斑']
                    ] : [])
                ].map(([k, v]) => `<div class="flex justify-between">${k}<span class="text-[#5eead4]">${v}</span></div>`).join('');
            }
            scene.select(state.order);
            uiRoot.querySelector('#qw-input-title').textContent = state.pattern ? '棋盘相位 · 36 μm' : '焦面光斑 · 光阑前';
            view.draw(layout, state.order, state.pattern);
            scene.updateDetectorTexture();
            syncZoomControls();
            inspect();
            for (const key of Object.keys(state)) {
                if (key === 'zoom' || key === 'follow') continue;
                uiRoot.querySelectorAll('[data-' + key + ']').forEach(btn => {
                    const active = Number(btn.dataset[key]) === state[key];
                    btn.classList.toggle('is-active', active);
                    btn.setAttribute('aria-pressed', String(active));
                });
            }
            syncAllSliders(uiRoot);
        }

        function onClick(event) {
            const button = event.target.closest('button');
            if (!button) return;
            const d = button.dataset;
            if (d.recenter !== undefined) inspect(0.5, 0.5);
            else if (d.follow !== undefined) {
                state.follow = state.follow ? 0 : 1;
                syncZoomControls();
            }
            else if (d.zoom) zoomTo(Number(d.zoom));
            else if (d.cam || d.focus) focus(d.cam || d.focus);
            else if (d.closeWin) windowManager.toggle(d.closeWin, false);
            else if (d.collapseWin) windowManager.collapse(d.collapseWin);
            else if (d.expandWin) windowManager.expand(d.expandWin);
            else for (const key of Object.keys(state)) {
                if (d[key] === undefined) continue;
                state[key] = Number(d[key]);
                if (key === 'open') {
                    state.order = -1;
                    if (state.open) state.calibration = 0;
                }
                if (key === 'calibration' && state.calibration) {
                    state.open = 0;
                    state.order = -1;
                }
                render();
            }
        }

        function onInput(event) {
            if (event.target.id !== 'qw-zoom-slider') return;
            zoomTo(Number(event.target.value));
        }

        stage.onUserOrbit = () => uiRoot.querySelector('[data-cam].is-active')?.classList.remove('is-active');
        const events = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture', 'pointerout', 'wheel', 'dblclick', 'keydown'];
        for (const type of events) uiRoot.addEventListener(type, navigate, { passive: false });
        uiRoot.addEventListener('click', onClick);
        uiRoot.addEventListener('input', onInput);
        render();
        return {
            onPrefsChange(next) { scene.sync(next); },
            onLightChange() { scene.sync(prefs); },
            reset() {
                Object.assign(roi, { pane: 2, x: 0.5, y: 0.5 });
                Object.assign(state, { scheme: 1, front: 75, open: 0, calibration: 0, pattern: 0, point: 1, mode: 0, order: -1, zoom: 14, follow: 0 });
                render();
                scene.sync(prefs);
                focus('iso');
            },
            resetCamera() { focus('iso'); },
            unmount() {
                for (const type of events) uiRoot.removeEventListener(type, navigate);
                uiRoot.removeEventListener('click', onClick);
                uiRoot.removeEventListener('input', onInput);
                stage.onUserOrbit = null;
                scene.destroy();
                windowManager.clearBindings();
                uiRoot.replaceChildren();
            }
        };
    }
};

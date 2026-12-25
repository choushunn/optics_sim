/**
 * 自由光路搭建沙盒实验插件入口 (Experiment Contract)
 * 左侧停靠坞：器件库 + 场景树常驻；右侧控制坞：属性检视器常驻（支持精确数值输入、角度步进与快捷键）
 */
import { OPTICAL_GLASSES, refractiveIndex, abbeNumber } from '../../core/materials.js';
import { syncSliderFill, syncAllSliders } from '../../ui/controls.js';
import { SandboxEngine, SANDBOX_CATALOG } from './engine.js';
import { SandboxCanvas2DView } from './canvas-2d.js';
import { SandboxScene3D } from './scene-3d.js';
import { buildSandboxMarkup, buildSandboxLeftDockMarkup } from './template.js';

export const SandboxExperiment = {
    id: 'sandbox',
    name: '自由光路搭建沙盒',
    shortName: '自由沙盒',
    summary: '非序列 3D 几何光线追迹、Sellmeier 棱镜色散、M6 台面拖拽与点列图 RMS 分析',

    mount(host) {
        const { stage, uiRoot, windowManager, prefs, setLeftCustomPanel } = host;
        uiRoot.innerHTML = buildSandboxMarkup();
        windowManager.bindRoot(uiRoot);

        // 将器件库与场景树挂载到左侧停靠坞，与右侧属性检视器同屏联动
        const leftDockEl = typeof setLeftCustomPanel === 'function'
            ? setLeftCustomPanel({ label: '器件与大纲' })
            : null;
        if (leftDockEl) {
            leftDockEl.innerHTML = buildSandboxLeftDockMarkup();
        }

        const store = {
            preset: 'prismDispersion',
            view: {
                showRays: prefs.showRays,
                animate: prefs.animate,
                showBeamGlow: prefs.showBeamGlow,
                showLabels: prefs.showLabels
            }
        };

        const engine = new SandboxEngine();
        engine.loadPreset(store.preset);

        const canvas2D = new SandboxCanvas2DView({
            profileCanvas: uiRoot.querySelector('#canvas-sb-profile'),
            spotCanvas: uiRoot.querySelector('#canvas-sb-spot'),
            oplCanvas: uiRoot.querySelector('#canvas-sb-opl')
        });

        const $ = id => uiRoot.querySelector('#' + id);
        let latestResult = null;

        function syncInspectorValuesOnly(comp) {
            if (!comp) return;
            const xNum = $('insp-num-x');
            const zNum = $('insp-num-z');
            const yNum = $('insp-num-yaw');
            const xSlider = $('insp-x');
            const zSlider = $('insp-z');
            const ySlider = $('insp-yaw');
            if (xNum) xNum.value = String(Math.round(comp.xMm));
            if (zNum) zNum.value = String(Math.round(comp.zMm));
            if (yNum) yNum.value = String(Math.round(comp.yawDeg));
            if (xSlider) { xSlider.value = String(Math.round(comp.xMm)); syncSliderFill(xSlider); }
            if (zSlider) { zSlider.value = String(Math.round(comp.zMm)); syncSliderFill(zSlider); }
            if (ySlider) { ySlider.value = String(Math.round(comp.yawDeg)); syncSliderFill(ySlider); }
        }

        const scene3D = new SandboxScene3D(stage, canvas2D, engine, store, {
            onSelect(compId) {
                engine.selectedId = compId;
                syncInspectorAndTree();
                if (latestResult) scene3D.syncState(latestResult);
            },
            onDragMove(compId, xMm, zMm) {
                const comp = engine.updateComponent(compId, { xMm, zMm });
                runSimulation(false);
                syncInspectorValuesOnly(comp);
            }
        });

        function setActiveCamButton(camKey) {
            uiRoot.querySelectorAll('.cam-btn').forEach(btn => {
                btn.classList.toggle('is-active', camKey !== null && btn.dataset.cam === camKey);
            });
        }
        stage.onUserOrbit = () => setActiveCamButton(null);

        function renderInspectorHTML(comp) {
            if (!comp) {
                return `<div class="ios-group ios-group-pad text-[11.5px] text-white/55">在左侧「场景树」或 3D 台面点击任意器件，或点击左侧「器件库」添加新器件。</div>`;
            }

            const glassOptions = Object.values(OPTICAL_GLASSES).map(g =>
                `<option value="${g.id}" ${comp.material === g.id ? 'selected' : ''}>${g.shortName} (n=${refractiveIndex(g.id, 532).toFixed(3)}, Vd=${abbeNumber(g.id).toFixed(1)})</option>`
            ).join('');

            let specificHTML = '';
            if (comp.type === 'emitter') {
                specificHTML = `
                    <div class="flex items-center justify-between gap-2 text-[11.5px]">
                        <span class="text-white/75">光谱模式</span>
                        <select id="insp-spectrum" class="ios-select !py-1 !text-[11px] !w-[152px]">
                            <option value="white" ${comp.spectrumMode === 'white' ? 'selected' : ''}>7 波长白光色散</option>
                            <option value="mono" ${comp.spectrumMode === 'mono' ? 'selected' : ''}>单色激光</option>
                        </select>
                    </div>
                    <div class="flex flex-col gap-1">
                        <div class="flex justify-between text-[11.5px]"><span class="text-white/75">光束宽度</span><span id="insp-val-bw" class="font-mono-num text-[#64d2ff]">${comp.beamWidthMm.toFixed(1)} mm</span></div>
                        <input id="insp-bw" type="range" min="0" max="20" step="0.5" value="${comp.beamWidthMm}" style="--slider-accent:#0a84ff;" class="ios-slider" />
                    </div>
                    <div class="flex flex-col gap-1">
                        <div class="flex justify-between text-[11.5px]"><span class="text-white/75">采样光线数</span><span id="insp-val-rays" class="font-mono-num text-[#30d158]">${comp.rayCount}</span></div>
                        <input id="insp-rays" type="range" min="1" max="19" step="2" value="${comp.rayCount}" style="--slider-accent:#30d158;" class="ios-slider" />
                    </div>
                `;
            } else if (comp.type === 'lens') {
                specificHTML = `
                    <div class="flex items-center justify-between gap-2 text-[11.5px]">
                        <span class="text-white/75">光学材料</span>
                        <select id="insp-material" class="ios-select !py-1 !text-[11px] !w-[162px]">${glassOptions}</select>
                    </div>
                    <div class="flex flex-col gap-1">
                        <div class="flex justify-between text-[11.5px]"><span class="text-white/75">焦距 EFL</span><span id="insp-val-fl" class="font-mono-num text-[#64d2ff]">${Math.round(comp.focalLengthMm)} mm</span></div>
                        <input id="insp-fl" type="range" min="40" max="300" step="5" value="${Math.round(comp.focalLengthMm)}" style="--slider-accent:#0a84ff;" class="ios-slider" />
                    </div>
                `;
            } else if (comp.type === 'prism') {
                specificHTML = `
                    <div class="flex items-center justify-between gap-2 text-[11.5px]">
                        <span class="text-white/75">棱镜材料</span>
                        <select id="insp-material" class="ios-select !py-1 !text-[11px] !w-[162px]">${glassOptions}</select>
                    </div>
                `;
            } else if (comp.type === 'aperture') {
                specificHTML = `
                    <div class="flex flex-col gap-1">
                        <div class="flex justify-between text-[11.5px]"><span class="text-white/75">通光孔径 CA</span><span id="insp-val-ca" class="font-mono-num text-[#64d2ff]">${comp.clearApertureMm.toFixed(1)} mm</span></div>
                        <input id="insp-ca" type="range" min="2" max="24" step="1" value="${comp.clearApertureMm}" style="--slider-accent:#0a84ff;" class="ios-slider" />
                    </div>
                `;
            }

            const numCls = 'w-16 bg-white/10 border border-white/15 rounded-md px-1.5 py-0.5 text-right font-mono-num text-[11px] text-white outline-none focus:border-[#0a84ff]';

            return `
                <div class="ios-group ios-group-pad flex flex-col gap-2.5">
                    <div class="flex items-center justify-between gap-1">
                        <span class="text-[12px] font-semibold text-white truncate">${comp.name}</span>
                        <div class="inline-flex items-center gap-1 shrink-0">
                            <button data-focus="${comp.id}" class="px-2 py-0.5 rounded-md bg-white/10 hover:bg-[#0a84ff]/40 text-white/80 hover:text-white text-[10.5px] transition cursor-pointer">聚焦</button>
                            <button data-dup-comp="${comp.id}" class="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-white/80 hover:text-white text-[10.5px] transition cursor-pointer">复制</button>
                            <button data-delete-comp="${comp.id}" class="px-2 py-0.5 rounded-md bg-red-500/20 hover:bg-red-500/45 text-red-300 text-[10.5px] transition cursor-pointer">删除</button>
                        </div>
                    </div>

                    <div class="flex flex-col gap-1">
                        <div class="flex items-center justify-between text-[11.5px]">
                            <span class="text-white/75">位置 X (mm)</span>
                            <input id="insp-num-x" type="number" min="-650" max="650" step="${Math.max(1, engine.snapMm || 1)}" value="${Math.round(comp.xMm)}" class="${numCls}" />
                        </div>
                        <input id="insp-x" type="range" min="-625" max="625" step="${Math.max(1, engine.snapMm || 1)}" value="${Math.round(comp.xMm)}" style="--slider-accent:#30d158;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1">
                        <div class="flex items-center justify-between text-[11.5px]">
                            <span class="text-white/75">位置 Z (mm)</span>
                            <input id="insp-num-z" type="number" min="-240" max="240" step="${Math.max(1, engine.snapMm || 1)}" value="${Math.round(comp.zMm)}" class="${numCls}" />
                        </div>
                        <input id="insp-z" type="range" min="-225" max="225" step="${Math.max(1, engine.snapMm || 1)}" value="${Math.round(comp.zMm)}" style="--slider-accent:#30d158;" class="ios-slider" />
                    </div>

                    <div class="flex flex-col gap-1.5">
                        <div class="flex items-center justify-between text-[11.5px]">
                            <span class="text-white/75">偏航角 Yaw (°)</span>
                            <input id="insp-num-yaw" type="number" min="-180" max="180" step="1" value="${Math.round(comp.yawDeg)}" class="${numCls}" />
                        </div>
                        <input id="insp-yaw" type="range" min="-180" max="180" step="1" value="${Math.round(comp.yawDeg)}" style="--slider-accent:#ff9f0a;" class="ios-slider" />
                        <div class="grid grid-cols-5 gap-1">
                            <button data-nudge-yaw="-15" class="studio-quick-btn">-15°</button>
                            <button data-nudge-yaw="-5" class="studio-quick-btn">-5°</button>
                            <button data-set-yaw="0" class="studio-quick-btn">0°</button>
                            <button data-nudge-yaw="5" class="studio-quick-btn">+5°</button>
                            <button data-nudge-yaw="15" class="studio-quick-btn">+15°</button>
                        </div>
                    </div>
                    ${specificHTML}
                </div>
            `;
        }

        function syncInspectorAndTree() {
            $('panel-inspector').innerHTML = renderInspectorHTML(engine.getSelected());

            if (leftDockEl) {
                const badge = leftDockEl.querySelector('#tree-comp-badge');
                if (badge) badge.textContent = String(engine.components.length);
                const treeEl = leftDockEl.querySelector('#sandbox-scene-tree');
                if (treeEl) {
                    treeEl.innerHTML = engine.components.map(c => `
                        <div data-select-comp="${c.id}" class="studio-nav-item !py-1.5 !px-2 ${c.id === engine.selectedId ? 'is-active' : ''}">
                            <span class="studio-nav-dot"></span>
                            <span class="min-w-0 flex-1 text-left text-[11.5px] font-medium truncate">${c.name}</span>
                            <span class="inline-flex items-center gap-0.5 shrink-0">
                                <button data-focus="${c.id}" class="w-5 h-5 rounded hover:bg-white/15 inline-flex items-center justify-center text-white/55 hover:text-[#64d2ff]" title="聚焦">◎</button>
                                <button data-delete-comp="${c.id}" class="w-5 h-5 rounded hover:bg-red-500/30 inline-flex items-center justify-center text-white/45 hover:text-red-300" title="删除">×</button>
                            </span>
                        </div>
                    `).join('');
                }
            }

            $('sandbox-bom-body').innerHTML = engine.components.map(c => {
                const meta = SANDBOX_CATALOG.find(m => m.type === c.type);
                return `
                    <tr class="hover:bg-white/5 transition">
                        <td class="py-1.5 px-2.5 font-medium text-white whitespace-nowrap">${c.name}</td>
                        <td class="py-1.5 px-2.5 font-mono-num text-[#64d2ff] whitespace-nowrap">${meta ? meta.vendor : c.type}</td>
                        <td class="py-1.5 px-2.5 font-mono-num text-white/60">(${Math.round(c.xMm)}, ${Math.round(c.zMm)}) · ${Math.round(c.yawDeg)}°</td>
                        <td class="py-1.5 px-2.5 text-right"><button data-focus="${c.id}" class="px-2 py-0.5 rounded-full bg-[#0a84ff]/20 hover:bg-[#0a84ff] text-[#64d2ff] hover:text-white text-[10.5px] transition cursor-pointer">聚焦</button></td>
                    </tr>
                `;
            }).join('');

            syncAllSliders(uiRoot);
        }

        function syncHUD(res) {
            $('hud-comp-count').textContent = `${engine.components.length} 器件`;
            $('hud-ray-count').textContent = `Rays ${res.trace.segments.length}`;
            const st = res.primaryStats;
            if (st && st.hitCount > 0) {
                const rmsStr = st.rmsRadiusMm >= 1 ? `${st.rmsRadiusMm.toFixed(2)}mm` : `${st.rmsRadiusUm.toFixed(0)}µm`;
                $('hud-rms').textContent = `RMS ${rmsStr}`;
                $('caption-profile').textContent = `${res.activeDetector.name} · ${st.hitCount} 命中`;
                $('caption-spot').textContent = `RMS ${rmsStr}`;
            } else {
                $('hud-rms').textContent = 'RMS --';
                $('caption-profile').textContent = '调整角度对准探测器';
                $('caption-spot').textContent = '无命中点';
            }

            uiRoot.querySelectorAll('.preset-btn').forEach(btn => {
                btn.classList.toggle('is-active', btn.dataset.preset === store.preset);
            });
            uiRoot.querySelectorAll('.snap-btn').forEach(btn => {
                btn.classList.toggle('is-active', Number(btn.dataset.snap) === engine.snapMm);
            });
        }

        function runSimulation(rebuildUi = true) {
            latestResult = engine.evaluate();
            canvas2D.renderAll(latestResult);
            scene3D.syncState(latestResult);
            syncHUD(latestResult);
            if (rebuildUi) syncInspectorAndTree();
        }

        const handleActionClick = e => {
            if (e.target.closest('[data-no-drag]')) e.stopPropagation();

            const collapseWin = e.target.closest('[data-collapse-win]');
            if (collapseWin) { windowManager.collapse(collapseWin.dataset.collapseWin); return; }
            const closeWin = e.target.closest('[data-close-win]');
            if (closeWin) { windowManager.toggle(closeWin.dataset.closeWin, false); return; }
            const expandWin = e.target.closest('[data-expand-win]');
            if (expandWin) { windowManager.expand(expandWin.dataset.expandWin); return; }

            const presetBtn = e.target.closest('[data-preset]');
            if (presetBtn) {
                store.preset = presetBtn.dataset.preset;
                const p = engine.loadPreset(store.preset);
                scene3D.rebuildHardware();
                runSimulation(true);
                windowManager.showToast(`已载入沙盒：${p.label}`);
                return;
            }

            const snapBtn = e.target.closest('[data-snap]');
            if (snapBtn) {
                engine.snapMm = Number(snapBtn.dataset.snap);
                syncHUD(latestResult);
                syncInspectorAndTree();
                return;
            }

            const addBtn = e.target.closest('[data-add-type]');
            if (addBtn) {
                store.preset = null;
                const comp = engine.addComponent(addBtn.dataset.addType);
                if (comp) {
                    scene3D.rebuildHardware();
                    runSimulation(true);
                    windowManager.showToast(`已添加：${comp.name}`);
                }
                return;
            }

            const delBtn = e.target.closest('[data-delete-comp]');
            if (delBtn) {
                e.stopPropagation();
                store.preset = null;
                engine.removeComponent(delBtn.dataset.deleteComp);
                scene3D.rebuildHardware();
                runSimulation(true);
                windowManager.showToast('已移除器件');
                return;
            }

            const dupBtn = e.target.closest('[data-dup-comp]');
            if (dupBtn) {
                e.stopPropagation();
                store.preset = null;
                const copy = engine.duplicateComponent(dupBtn.dataset.dupComp);
                if (copy) {
                    scene3D.rebuildHardware();
                    runSimulation(true);
                    windowManager.showToast(`已复制：${copy.name}`);
                }
                return;
            }

            const focusBtn = e.target.closest('[data-focus]');
            if (focusBtn) {
                e.stopPropagation();
                const cid = focusBtn.dataset.focus;
                engine.selectedId = cid;
                scene3D.focusComponent(cid);
                syncInspectorAndTree();
                if (latestResult) scene3D.syncState(latestResult);
                setActiveCamButton(null);
                return;
            }

            const selBtn = e.target.closest('[data-select-comp]');
            if (selBtn) {
                engine.selectedId = selBtn.dataset.selectComp;
                syncInspectorAndTree();
                if (latestResult) scene3D.syncState(latestResult);
                return;
            }

            const nudgeYaw = e.target.closest('[data-nudge-yaw]');
            if (nudgeYaw) {
                const sel = engine.getSelected();
                if (sel) {
                    engine.updateComponent(sel.id, { yawDeg: sel.yawDeg + Number(nudgeYaw.dataset.nudgeYaw) });
                    syncInspectorValuesOnly(sel);
                    runSimulation(false);
                }
                return;
            }

            const setYaw = e.target.closest('[data-set-yaw]');
            if (setYaw) {
                const sel = engine.getSelected();
                if (sel) {
                    engine.updateComponent(sel.id, { yawDeg: Number(setYaw.dataset.setYaw) });
                    syncInspectorValuesOnly(sel);
                    runSimulation(false);
                }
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
            const t = e.target;
            if (t.classList.contains('ios-slider')) syncSliderFill(t);
            const sel = engine.getSelected();
            if (!sel) return;

            if (t.id === 'insp-x' || t.id === 'insp-num-x') {
                engine.updateComponent(sel.id, { xMm: Number(t.value) });
                syncInspectorValuesOnly(sel);
                runSimulation(false);
            } else if (t.id === 'insp-z' || t.id === 'insp-num-z') {
                engine.updateComponent(sel.id, { zMm: Number(t.value) });
                syncInspectorValuesOnly(sel);
                runSimulation(false);
            } else if (t.id === 'insp-yaw' || t.id === 'insp-num-yaw') {
                engine.updateComponent(sel.id, { yawDeg: Number(t.value) });
                syncInspectorValuesOnly(sel);
                runSimulation(false);
            } else if (t.id === 'insp-fl') {
                engine.updateComponent(sel.id, { focalLengthMm: Number(t.value) });
                $('insp-val-fl').textContent = `${Math.round(sel.focalLengthMm)} mm`;
                runSimulation(false);
            } else if (t.id === 'insp-bw') {
                engine.updateComponent(sel.id, { beamWidthMm: Number(t.value) });
                $('insp-val-bw').textContent = `${sel.beamWidthMm.toFixed(1)} mm`;
                runSimulation(false);
            } else if (t.id === 'insp-rays') {
                engine.updateComponent(sel.id, { rayCount: Number(t.value) });
                $('insp-val-rays').textContent = `${sel.rayCount}`;
                runSimulation(false);
            } else if (t.id === 'insp-ca') {
                engine.updateComponent(sel.id, { clearApertureMm: Number(t.value) });
                $('insp-val-ca').textContent = `${sel.clearApertureMm.toFixed(1)} mm`;
                const node = scene3D.compNodes.get(sel.id);
                if (node && node.setClearAperture) node.setClearAperture(sel.clearApertureMm);
                runSimulation(false);
            }
        };

        const onChange = e => {
            const t = e.target;
            const sel = engine.getSelected();
            if (!sel) return;
            if (t.id === 'insp-material') {
                engine.updateComponent(sel.id, { material: t.value });
                runSimulation(false);
            } else if (t.id === 'insp-spectrum') {
                engine.updateComponent(sel.id, { spectrumMode: t.value });
                runSimulation(false);
            }
        };

        const onKeyDown = e => {
            if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;
            const sel = engine.getSelected();
            if (!sel) return;

            const step = engine.snapMm || 5;
            const rotStep = e.shiftKey ? 1 : 5;

            if (e.key === 'q' || e.key === 'Q') {
                engine.updateComponent(sel.id, { yawDeg: sel.yawDeg - rotStep });
                syncInspectorValuesOnly(sel);
                runSimulation(false);
            } else if (e.key === 'e' || e.key === 'E') {
                engine.updateComponent(sel.id, { yawDeg: sel.yawDeg + rotStep });
                syncInspectorValuesOnly(sel);
                runSimulation(false);
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                engine.updateComponent(sel.id, { xMm: sel.xMm - step });
                syncInspectorValuesOnly(sel);
                runSimulation(false);
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                engine.updateComponent(sel.id, { xMm: sel.xMm + step });
                syncInspectorValuesOnly(sel);
                runSimulation(false);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                engine.updateComponent(sel.id, { zMm: sel.zMm - step });
                syncInspectorValuesOnly(sel);
                runSimulation(false);
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                engine.updateComponent(sel.id, { zMm: sel.zMm + step });
                syncInspectorValuesOnly(sel);
                runSimulation(false);
            } else if (e.key === 'Delete' || e.key === 'Backspace') {
                store.preset = null;
                engine.removeComponent(sel.id);
                scene3D.rebuildHardware();
                runSimulation(true);
                windowManager.showToast('已删除选中器件');
            }
        };

        uiRoot.addEventListener('click', handleActionClick);
        uiRoot.addEventListener('pointerdown', onPointerDownStop);
        uiRoot.addEventListener('input', onInput);
        uiRoot.addEventListener('change', onChange);
        if (leftDockEl) leftDockEl.addEventListener('click', handleActionClick);
        window.addEventListener('keydown', onKeyDown);

        scene3D.mount();
        runSimulation(true);
        stage.setLaptopFeed({
            expName: '自由光路搭建沙盒',
            panes: [
                { title: '光斑剖面', color: '#30d158', canvas: canvas2D.profileCanvas },
                { title: '点列图', color: '#ff9f0a', canvas: canvas2D.spotCanvas },
                { title: '光程 OPL', color: '#0a84ff', canvas: canvas2D.oplCanvas }
            ],
            getStatus: () => latestResult
                ? `${engine.components.length} 器件 · Rays ${latestResult.trace.segments.length}`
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
                store.preset = 'prismDispersion';
                engine.snapMm = 25;
                engine.loadPreset(store.preset);
                scene3D.rebuildHardware();
                runSimulation(true);
                scene3D.setCameraPreset('iso');
                setActiveCamButton('iso');
                windowManager.showToast('已重置沙盒光路');
            },
            resetCamera() {
                scene3D.setCameraPreset('iso');
                setActiveCamButton('iso');
            },
            unmount() {
                uiRoot.removeEventListener('click', handleActionClick);
                uiRoot.removeEventListener('pointerdown', onPointerDownStop);
                uiRoot.removeEventListener('input', onInput);
                uiRoot.removeEventListener('change', onChange);
                if (leftDockEl) leftDockEl.removeEventListener('click', handleActionClick);
                window.removeEventListener('keydown', onKeyDown);
                if (typeof setLeftCustomPanel === 'function') setLeftCustomPanel(null);
                canvas2D.destroy();
                scene3D.destroy();
                windowManager.clearBindings();
                uiRoot.innerHTML = '';
            }
        };
    }
};

/**
 * 自由光路搭建沙盒 3D 交互场景 (SandboxScene3D · 1:1 SI 米制 · mountMode: 'table')
 * 支持：
 * - 动态装配真实厂商 1:1 光学器件（光源、透镜、60° 等边棱镜、反射镜、分束立方、光阑、CCD 探测器）
 * - 3D 射线拾取选中高亮 + 台面 XZ 平面直接拖拽（自动 M6 25mm / 5mm 孔距吸附）
 * - 零 GC 预分配 3D 彩色色散光束池
 */
import { BENCH_METRICS, mm } from '../../core/catalog.js';
import { OPTICAL_GLASSES } from '../../core/materials.js';
import { createLaserSourceAssembly } from '../../engine/hardware/sources.js';
import { createTablePostAssembly, createKinematicMirror, createCubeBeamsplitter, createBeamSegment } from '../../engine/hardware/interferometry.js';
import { createDetectorAssembly } from '../../engine/hardware/detectors.js';
import { createEquilateralPrismAssembly, createIrisApertureAssembly } from '../../engine/hardware/spectrometry.js';
import { createLabelSprite } from '../../engine/textures.js';

const MAX_RAY_POOL = 320;

function createTableLensAssembly({ focalLengthMm = 100, diameterMm = 25.4, tintHex = 0xbae6fd, showLabels = true, labelText = '透镜' } = {}) {
    const THREE = window.THREE;
    const { Y_AXIS } = BENCH_METRICS;
    const group = new THREE.Group();

    const blackMat = new THREE.MeshStandardMaterial({ color: 0x151a24, metalness: 0.68, roughness: 0.32 });
    const outerR = mm(diameterMm * 0.5 + 8.0);
    const innerR = mm(diameterMm * 0.5);

    const shape = new THREE.Shape();
    shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
    shape.holes.push(hole);

    const ringGeo = new THREE.ExtrudeGeometry(shape, {
        depth: mm(10),
        bevelEnabled: true,
        bevelSize: mm(0.5),
        bevelThickness: mm(0.5),
        curveSegments: 36
    });
    ringGeo.center();
    ringGeo.rotateY(Math.PI / 2);
    const ringMesh = new THREE.Mesh(ringGeo, blackMat);
    ringMesh.position.y = Y_AXIS;
    group.add(ringMesh);

    const glassMat = new THREE.MeshPhysicalMaterial({
        color: tintHex,
        transparent: true,
        opacity: 0.42,
        roughness: 0.05,
        metalness: 0.08,
        side: THREE.DoubleSide
    });
    const lensMesh = new THREE.Mesh(new THREE.CylinderGeometry(innerR, innerR, mm(4.2), 32), glassMat);
    lensMesh.rotation.z = Math.PI / 2;
    lensMesh.position.y = Y_AXIS;
    group.add(lensMesh);

    const boss = new THREE.Mesh(new THREE.BoxGeometry(mm(12), mm(6), mm(18)), blackMat);
    boss.position.set(0, Y_AXIS - outerR - mm(2.5), 0);
    group.add(boss);
    group.add(createTablePostAssembly(Y_AXIS - outerR - mm(5)));

    const labelSprite = createLabelSprite(`${labelText} f=${Math.round(focalLengthMm)}`, 'rgba(100, 210, 255, 0.35)', showLabels);
    labelSprite.position.set(0, Y_AXIS + outerR + mm(22), 0);
    group.add(labelSprite);

    return { group, glassMat, labelSprite };
}

export class SandboxScene3D {
    constructor(stage, canvas2D, engine, store, callbacks) {
        this.stage = stage;
        this.canvas2D = canvas2D;
        this.engine = engine;
        this.store = store;
        this.callbacks = callbacks || {};

        this.compRoot = null;
        this.compNodes = new Map();
        this.selectionRing = null;
        this.rayPool = [];

        this._raycaster = null;
        this._dragPlane = null;
        this._draggingId = null;
        this._dragOffset = null;

        this._boundPointerDown = e => this._onPointerDown(e);
        this._boundPointerMove = e => this._onPointerMove(e);
        this._boundPointerUp = () => this._onPointerUp();
    }

    mount() {
        if (!this.stage.ready) return;
        const THREE = window.THREE;
        const { TABLE_TOP_Y, Y_AXIS } = BENCH_METRICS;
        const root = this.stage.experimentRoot;

        this.compRoot = new THREE.Group();
        root.add(this.compRoot);

        // 选中高亮环（贴于光学平台表面，清晰指示当前选中器件）
        this.selectionRing = new THREE.Mesh(
            new THREE.RingGeometry(mm(26), mm(31), 36),
            new THREE.MeshBasicMaterial({ color: 0x0a84ff, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
        );
        this.selectionRing.rotation.x = -Math.PI / 2;
        this.selectionRing.position.y = TABLE_TOP_Y + mm(0.8);
        this.selectionRing.visible = false;
        root.add(this.selectionRing);

        // 预分配 320 条零 GC 3D 彩色光束池
        for (let i = 0; i < MAX_RAY_POOL; i++) {
            const seg = createBeamSegment(
                new THREE.Vector3(0, Y_AXIS, 0),
                new THREE.Vector3(0.1, Y_AXIS, 0),
                mm(1.8), 0x30d158, 0.28
            );
            seg.visible = false;
            root.add(seg);
            this.rayPool.push(seg);
        }

        this._raycaster = new THREE.Raycaster();
        this._dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -Y_AXIS);
        this._dragOffset = new THREE.Vector3();

        const dom = this.stage.renderer.domElement;
        dom.addEventListener('pointerdown', this._boundPointerDown, true);
        window.addEventListener('pointermove', this._boundPointerMove);
        window.addEventListener('pointerup', this._boundPointerUp);

        this.rebuildHardware();
        this.setCameraPreset('iso');
    }

    _buildComponentNode(comp) {
        const showLabels = this.store.view.showLabels;
        const glass = OPTICAL_GLASSES[comp.material] || OPTICAL_GLASSES.nbk7;
        let obj;

        if (comp.type === 'emitter') {
            obj = createLaserSourceAssembly({
                lensInch: 1,
                wavelengthHex: comp.spectrumMode === 'white' ? 0xf8fafc : 0x30d158,
                showLabels,
                labelText: comp.name,
                mountMode: 'table'
            });
        } else if (comp.type === 'lens') {
            obj = createTableLensAssembly({
                focalLengthMm: comp.focalLengthMm,
                diameterMm: comp.diameterMm,
                tintHex: glass.tintHex,
                showLabels,
                labelText: comp.name
            });
        } else if (comp.type === 'prism') {
            obj = createEquilateralPrismAssembly({
                sideMm: comp.sideMm || 25.0,
                tintHex: glass.tintHex,
                showLabels,
                labelText: comp.name
            });
        } else if (comp.type === 'mirror') {
            obj = createKinematicMirror({ showLabels, labelText: comp.name });
        } else if (comp.type === 'beamsplitter') {
            obj = createCubeBeamsplitter({ showLabels, labelText: comp.name });
        } else if (comp.type === 'aperture') {
            obj = createIrisApertureAssembly({ clearApertureMm: comp.clearApertureMm || 10, showLabels, labelText: comp.name });
        } else {
            obj = createDetectorAssembly({
                canvas: this.canvas2D.profileCanvas,
                detectorType: 'screen',
                showLabels,
                labelText: comp.name,
                mountMode: 'table'
            });
        }

        obj.group.userData.sandboxCompId = comp.id;
        obj.group.traverse(child => {
            child.userData.sandboxCompId = comp.id;
        });
        return obj;
    }

    rebuildHardware() {
        if (!this.compRoot) return;
        while (this.compRoot.children.length > 0) {
            this.compRoot.remove(this.compRoot.children[0]);
        }
        this.compNodes.clear();

        for (const comp of this.engine.components) {
            const node = this._buildComponentNode(comp);
            node.group.position.set(mm(comp.xMm), 0, mm(comp.zMm));
            node.group.rotation.y = (comp.yawDeg * Math.PI) / 180;
            this.compRoot.add(node.group);
            this.compNodes.set(comp.id, node);
        }
    }

    _updateSegment(mesh, x1, z1, x2, z2) {
        const THREE = window.THREE;
        const { Y_AXIS } = BENCH_METRICS;
        const p1 = new THREE.Vector3(mm(x1), Y_AXIS, mm(z1));
        const p2 = new THREE.Vector3(mm(x2), Y_AXIS, mm(z2));
        const dir = new THREE.Vector3().subVectors(p2, p1);
        const len = Math.max(0.001, dir.length());
        mesh.position.copy(p1).addScaledVector(dir, 0.5);
        mesh.scale.set(1, len / mesh.geometry.parameters.height, 1);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }

    syncState(res) {
        if (!this.stage.ready) return;
        const { view } = this.store;
        const glowScale = this.stage.lightMode === 'dark' ? 1.0 : 0.50;

        // 同步所有器件位姿与标签可见性
        for (const comp of this.engine.components) {
            const node = this.compNodes.get(comp.id);
            if (!node) continue;
            node.group.position.set(mm(comp.xMm), 0, mm(comp.zMm));
            node.group.rotation.y = (comp.yawDeg * Math.PI) / 180;
            if (node.labelSprite) node.labelSprite.visible = view.showLabels;
            if (node.tex) node.tex.needsUpdate = true;
            if (node.glassMat && comp.material) {
                const g = OPTICAL_GLASSES[comp.material];
                if (g) node.glassMat.color.setHex(g.tintHex);
            }
        }

        // 更新选中高亮环
        const sel = this.engine.getSelected();
        if (this.selectionRing) {
            if (sel) {
                this.selectionRing.position.x = mm(sel.xMm);
                this.selectionRing.position.z = mm(sel.zMm);
                this.selectionRing.visible = true;
            } else {
                this.selectionRing.visible = false;
            }
        }

        // 零 GC 更新 3D 光线池
        const segs = res.trace.segments;
        const showBeams = view.showBeamGlow || view.showRays;
        for (let i = 0; i < MAX_RAY_POOL; i++) {
            const mesh = this.rayPool[i];
            if (!showBeams || i >= segs.length) {
                mesh.visible = false;
                continue;
            }
            const s = segs[i];
            this._updateSegment(mesh, s.x1, s.z1, s.x2, s.z2);
            mesh.material.color.setHex(s.hex);
            const alpha = (s.isChief ? 0.34 : 0.20) * Math.min(1, 0.35 + s.intensity * 1.4) * glowScale;
            mesh.material.opacity = alpha;
            mesh.visible = true;
        }

        this.stage.setLaserLight(0x94a3b8, 0.4, sel ? [mm(sel.xMm), BENCH_METRICS.Y_AXIS, mm(sel.zMm)] : null);
    }

    _getPointerNDC(e) {
        const rect = this.stage.renderer.domElement.getBoundingClientRect();
        return {
            x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
            y: -((e.clientY - rect.top) / rect.height) * 2 + 1
        };
    }

    _onPointerDown(e) {
        if (e.button !== 0 || !this.compRoot || !this._raycaster) return;
        const THREE = window.THREE;
        const ndc = this._getPointerNDC(e);
        this._raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), this.stage.camera);
        const hits = this._raycaster.intersectObjects(this.compRoot.children, true);
        if (hits.length === 0) return;

        const compId = hits[0].object.userData.sandboxCompId;
        if (!compId) return;

        // 命中器件：拦截轨道相机并进入 XZ 台面拖拽模式
        e.stopImmediatePropagation();
        this._draggingId = compId;
        const comp = this.engine.components.find(c => c.id === compId);
        if (comp) {
            const pt = new THREE.Vector3();
            this._raycaster.ray.intersectPlane(this._dragPlane, pt);
            this._dragOffset.set(mm(comp.xMm) - pt.x, 0, mm(comp.zMm) - pt.z);
        }
        if (this.callbacks.onSelect) this.callbacks.onSelect(compId);
    }

    _onPointerMove(e) {
        if (!this._draggingId || !this._raycaster) return;
        const THREE = window.THREE;
        const ndc = this._getPointerNDC(e);
        this._raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), this.stage.camera);
        const pt = new THREE.Vector3();
        if (!this._raycaster.ray.intersectPlane(this._dragPlane, pt)) return;

        let xMm = (pt.x + this._dragOffset.x) * 1000;
        let zMm = (pt.z + this._dragOffset.z) * 1000;
        const snap = this.engine.snapMm;
        if (snap > 0) {
            xMm = Math.round(xMm / snap) * snap;
            zMm = Math.round(zMm / snap) * snap;
        }
        if (this.callbacks.onDragMove) this.callbacks.onDragMove(this._draggingId, xMm, zMm);
    }

    _onPointerUp() {
        this._draggingId = null;
    }

    setCameraPreset(preset) {
        const { Y_AXIS } = BENCH_METRICS;
        if (preset === 'iso') {
            this.stage.setCameraTarget({ theta: -0.35, phi: 1.02, radius: 1.12, center: [-0.04, 0.11, 0.02] });
        } else if (preset === 'top') {
            this.stage.setCameraTarget({ theta: 0.001, phi: 0.10, radius: 1.22, center: [-0.04, 0.10, 0.02] });
        } else if (preset === 'selected') {
            const sel = this.engine.getSelected();
            if (sel) {
                this.stage.setCameraTarget({ theta: -0.45, phi: 1.08, radius: 0.36, center: [mm(sel.xMm), Y_AXIS, mm(sel.zMm)] });
            }
        }
    }

    focusComponent(compId) {
        const comp = this.engine.components.find(c => c.id === compId);
        if (!comp) return;
        this.stage.setCameraTarget({
            theta: -0.45,
            phi: 1.08,
            radius: 0.38,
            center: [mm(comp.xMm), BENCH_METRICS.Y_AXIS, mm(comp.zMm)]
        });
    }

    destroy() {
        if (this.stage.renderer && this.stage.renderer.domElement) {
            this.stage.renderer.domElement.removeEventListener('pointerdown', this._boundPointerDown, true);
        }
        window.removeEventListener('pointermove', this._boundPointerMove);
        window.removeEventListener('pointerup', this._boundPointerUp);
        for (const node of this.compNodes.values()) {
            if (node.tex) node.tex.dispose();
        }
        this.compNodes.clear();
        this.rayPool = [];
        this.stage.clearExperimentRoot();
    }
}

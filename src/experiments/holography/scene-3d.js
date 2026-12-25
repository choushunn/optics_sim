/**
 * 马赫-曾德尔干涉仪 & 离轴数字全息 3D 矩形光路装配 (HolographyScene3D · 1:1 SI 米制)
 * 严格位于 1500×600 mm 蜂窝隔振平台内：
 * - 光源 (EO #62-717 + #55-577): x = -0.45 m, z = +0.11 m -> 沿 +X 射向 BS₁
 * - 分束镜 BS₁ (EO #49-005): (-0.18 m, +0.11 m)
 *   - 物光臂：BS₁ -> 透明相位样品 (-0.18 m, -0.02 m) -> 反射镜 M₁ (-0.18 m, -0.15 m) -> BS₂
 *   - 参考臂：BS₁ -> 反射镜 M₂ (+0.18 m, +0.11 m，随离轴载频角微倾) -> BS₂
 * - 合束镜 BS₂ (EO #49-005): (+0.18 m, -0.15 m)
 * - 探测器 (FLIR Blackfly S IMX264 CMOS): (+0.42 m, -0.15 m，接收离轴干涉全息图)
 */
import { BENCH_METRICS, WAVELENGTHS, mm } from '../../core/catalog.js';
import { disposeObject } from '../../engine/lab-stage.js';
import { createLaserPowerSupply, createPowerCable, createLaserSourceAssembly } from '../../engine/hardware/sources.js';
import {
    createCubeBeamsplitter,
    createKinematicMirror,
    createTablePostAssembly,
    createBeamSegment
} from '../../engine/hardware/interferometry.js';
import { createDetectorAssembly } from '../../engine/hardware/detectors.js';
import { createLabelSprite } from '../../engine/textures.js';

export const HOLO_FOCUS_LABELS = Object.freeze({
    table: '隔振平台',
    laser: '激光光源',
    bs1: '入口分束镜 BS₁',
    sample: '透明相位样品',
    m1: '物臂反射镜 M₁',
    m2: '离轴参考镜 M₂',
    bs2: '合束分束镜 BS₂',
    cmos: 'CMOS 全息相机'
});

const X_LEFT = -0.180;
const X_RIGHT = 0.180;
const Z_FRONT = 0.110;
const Z_BACK = -0.150;
const LASER_X = -0.450;
const CMOS_X = 0.420;

export class HolographyScene3D {
    constructor(stage, canvases, store) {
        this.stage = stage;
        this.canvases = canvases;
        this.store = store;

        this.laserObj = null;
        this.m2Obj = null;
        this.sampleTex = null;
        this.cmosTex = null;
        this.beamsGroup = null;
        this.labelSprites = [];
        this.photons = [];
        this._stopTick = null;
    }

    mount() {
        if (!this.stage.ready) return;
        const THREE = window.THREE;
        const { Y_AXIS } = BENCH_METRICS;
        const root = this.stage.experimentRoot;
        const { params, view } = this.store;
        const wl = WAVELENGTHS[params.wavelength] || WAVELENGTHS.red;

        // 1. 激光源 + 高压电源（桌面直装模式，与分束/反射镜完全齐平）
        const laser = createLaserSourceAssembly({
            lensInch: 1,
            wavelengthHex: wl.hex,
            showLabels: view.showLabels,
            labelText: '光源',
            mountMode: 'table'
        });
        laser.group.position.set(LASER_X, 0, Z_FRONT);
        root.add(laser.group);
        this.laserObj = laser;
        this.labelSprites.push(laser.labelSprite);

        const psuX = -0.60;
        const psuZ = -0.18;
        const psu = createLaserPowerSupply();
        psu.position.set(psuX, 0, psuZ);
        root.add(psu);
        root.add(createPowerCable(LASER_X + laser.localTailX, psuX, psuZ, Z_FRONT));

        // 2. 入口分束棱镜 BS₁ (-0.18, +0.11) 与出口合束棱镜 BS₂ (+0.18, -0.15)
        const bs1 = createCubeBeamsplitter({ sizeMm: 25.4, showLabels: view.showLabels, labelText: '分束镜 BS₁' });
        bs1.group.position.set(X_LEFT, 0, Z_FRONT);
        root.add(bs1.group);
        this.labelSprites.push(bs1.labelSprite);

        const bs2 = createCubeBeamsplitter({ sizeMm: 25.4, showLabels: view.showLabels, labelText: '合束镜 BS₂' });
        bs2.group.position.set(X_RIGHT, 0, Z_BACK);
        root.add(bs2.group);
        this.labelSprites.push(bs2.labelSprite);

        // 3. 物光臂透明相位样品载玻片架 (位于 BS₁ 与 M₁ 中点)
        const sampleGroup = this._createPhaseSampleMount(view.showLabels);
        sampleGroup.position.set(X_LEFT, 0, (Z_FRONT + Z_BACK) / 2);
        root.add(sampleGroup);

        // 4. 物臂转折镜 M₁ (-0.18, -0.15)：45° 将 -Z 物光反射至 +X
        const m1 = createKinematicMirror({ diameterMm: 25.4, showLabels: view.showLabels, labelText: '物臂镜 M₁' });
        m1.group.position.set(X_LEFT, 0, Z_BACK);
        m1.group.rotation.y = Math.PI / 4; // 镜面法线指向 (+X, +Z)
        root.add(m1.group);
        this.labelSprites.push(m1.labelSprite);

        // 5. 参考臂离轴倾斜镜 M₂ (+0.18, +0.11)：45° 将 +X 参考光反射至 -Z，并随载频微倾！
        const m2 = createKinematicMirror({ diameterMm: 25.4, showLabels: view.showLabels, labelText: '离轴镜 M₂' });
        m2.group.position.set(X_RIGHT, 0, Z_FRONT);
        m2.group.rotation.y = -Math.PI * 0.75; // 镜面法线指向 (-X, -Z)
        root.add(m2.group);
        this.m2Obj = m2;
        this.labelSprites.push(m2.labelSprite);

        // 6. CMOS 离轴全息相机（桌面直装模式，实时显示全息图纹理）
        const det = createDetectorAssembly({
            canvas: this.canvases.holoCanvas,
            detectorType: 'im264',
            showLabels: view.showLabels,
            mountMode: 'table'
        });
        det.group.position.set(CMOS_X, 0, Z_BACK);
        root.add(det.group);
        this.cmosTex = det.tex;
        this.labelSprites.push(det.labelSprite);

        this.beamsGroup = new THREE.Group();
        root.add(this.beamsGroup);

        this.syncGeometry();
        this.setCameraPreset('iso');

        this._stopTick = this.stage.onTick(() => this._tickPhotons());
    }

    _createPhaseSampleMount(showLabels) {
        const THREE = window.THREE;
        const { Y_AXIS } = BENCH_METRICS;
        const g = new THREE.Group();

        const blackMat = new THREE.MeshStandardMaterial({ color: 0x161b24, metalness: 0.68, roughness: 0.32 });
        const greenMat = new THREE.MeshStandardMaterial({ color: 0x30d158, metalness: 0.55, roughness: 0.30 });

        const slideW = mm(34);
        const slideH = mm(34);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(slideW + mm(6), slideH + mm(6), mm(5)), blackMat);
        frame.position.y = Y_AXIS;
        g.add(frame);

        const accent = new THREE.Mesh(new THREE.BoxGeometry(slideW + mm(7), mm(3), mm(6)), greenMat);
        accent.position.set(0, Y_AXIS + slideH / 2 + mm(2), 0);
        g.add(accent);

        this.sampleTex = new THREE.CanvasTexture(this.canvases.phaseCanvas);
        this.sampleTex.minFilter = THREE.LinearFilter;
        const glassMat = new THREE.MeshBasicMaterial({
            map: this.sampleTex,
            transparent: true,
            opacity: 0.72,
            side: THREE.DoubleSide
        });
        const face = new THREE.Mesh(new THREE.PlaneGeometry(slideW, slideH), glassMat);
        face.position.set(0, Y_AXIS, 0);
        g.add(face);

        g.add(createTablePostAssembly(Y_AXIS - (slideH + mm(6)) / 2));

        const lbl = createLabelSprite('透明相位样品', 'rgba(48, 209, 88, 0.42)', showLabels);
        lbl.position.set(0, Y_AXIS + slideH / 2 + mm(22), 0);
        g.add(lbl);
        this.labelSprites.push(lbl);
        return g;
    }

    syncGeometry() {
        if (!this.stage.ready) return;
        const THREE = window.THREE;
        const { Y_AXIS } = BENCH_METRICS;
        const { params, view } = this.store;
        const wl = WAVELENGTHS[params.wavelength] || WAVELENGTHS.red;

        // 离轴载频角实时驱动参考镜 M₂ 俯仰偏摆
        if (this.m2Obj) {
            this.m2Obj.mirrorPivot.rotation.y = (params.carrierFx / 36) * 0.06;
            this.m2Obj.mirrorPivot.rotation.x = -(params.carrierFy / 36) * 0.06;
        }

        if (this.laserObj && this.laserObj.ledMat) this.laserObj.ledMat.color.setHex(wl.hex);
        this.stage.setLaserLight(wl.hex, 0.9);

        while (this.beamsGroup.children.length > 0) {
            const c = this.beamsGroup.children[0];
            this.beamsGroup.remove(c);
            disposeObject(c);
        }
        this.photons = [];

        const pLaserOut = new THREE.Vector3(LASER_X + this.laserObj.localOutputX, Y_AXIS, Z_FRONT);
        const pBS1      = new THREE.Vector3(X_LEFT, Y_AXIS, Z_FRONT);
        const pM1       = new THREE.Vector3(X_LEFT, Y_AXIS, Z_BACK);
        const pM2       = new THREE.Vector3(X_RIGHT, Y_AXIS, Z_FRONT);
        const pBS2      = new THREE.Vector3(X_RIGHT, Y_AXIS, Z_BACK);
        const pCMOS     = new THREE.Vector3(CMOS_X, Y_AXIS, Z_BACK);

        // 离轴参考光在合束后以轻微夹角进入 CMOS（直观展示离轴角 θ）
        const offTiltY = (params.carrierFy / 36) * mm(4.5);
        const offTiltZ = (params.carrierFx / 36) * mm(4.5);
        const pRefAtCMOS = new THREE.Vector3(CMOS_X, Y_AXIS + offTiltY, Z_BACK + offTiltZ);

        const glowScale = this.stage.lightMode === 'dark' ? 1.0 : 0.45;
        const beamR = mm(3.8);

        if (view.showBeamGlow) {
            this.beamsGroup.add(createBeamSegment(pLaserOut, pBS1, beamR, wl.hex, 0.24 * glowScale));
            // 物光臂 (始终导通)
            this.beamsGroup.add(createBeamSegment(pBS1, pM1, beamR * 0.92, wl.hex, 0.20 * glowScale));
            this.beamsGroup.add(createBeamSegment(pM1, pBS2, beamR * 0.92, wl.hex, 0.20 * glowScale));
            this.beamsGroup.add(createBeamSegment(pBS2, pCMOS, beamR * 1.05, wl.hex, 0.22 * glowScale));
            // 参考光臂（开关可断开验证明场透明不可见！）
            if (params.refBeamOn) {
                this.beamsGroup.add(createBeamSegment(pBS1, pM2, beamR * 0.92, wl.hex, 0.18 * glowScale));
                this.beamsGroup.add(createBeamSegment(pM2, pBS2, beamR * 0.92, wl.hex, 0.18 * glowScale));
                this.beamsGroup.add(createBeamSegment(pBS2, pRefAtCMOS, beamR * 0.85, 0xff9f0a, 0.16 * glowScale));
            }
        }

        if (view.showRays) {
            const objMat = new THREE.LineBasicMaterial({ color: 0x30d158, transparent: true, opacity: 0.72 });
            const refMat = new THREE.LineBasicMaterial({ color: 0xff9f0a, transparent: true, opacity: 0.72 });
            const inMat  = new THREE.LineBasicMaterial({ color: wl.hex, transparent: true, opacity: 0.72 });

            this.beamsGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([pLaserOut, pBS1]), inMat));
            this.beamsGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([pBS1, pM1, pBS2, pCMOS]), objMat));

            const pGeo = new THREE.SphereGeometry(mm(2.1), 10, 10);
            const objPath = [pLaserOut, pBS1, pM1, pBS2, pCMOS];
            for (let k = 0; k < 3; k++) {
                const dotO = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0x30d158 }));
                this.beamsGroup.add(dotO);
                this.photons.push({ mesh: dotO, path: objPath, t: k / 3 });
            }

            if (params.refBeamOn) {
                this.beamsGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([pBS1, pM2, pBS2, pRefAtCMOS]), refMat));
                const refPath = [pLaserOut, pBS1, pM2, pBS2, pRefAtCMOS];
                for (let k = 0; k < 3; k++) {
                    const dotR = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0xff9f0a }));
                    this.beamsGroup.add(dotR);
                    this.photons.push({ mesh: dotR, path: refPath, t: k / 3 });
                }
            }
        }

        for (let i = 0; i < this.labelSprites.length; i++) {
            this.labelSprites[i].visible = view.showLabels;
        }
    }

    markTexturesDirty() {
        if (this.sampleTex) this.sampleTex.needsUpdate = true;
        if (this.cmosTex) this.cmosTex.needsUpdate = true;
    }

    setCameraPreset(preset) {
        const { Y_AXIS } = BENCH_METRICS;
        if (preset === 'iso') {
            this.stage.setCameraTarget({ theta: -0.35, phi: 1.02, radius: 1.05, center: [0.02, 0.11, -0.02] });
        } else if (preset === 'top') {
            this.stage.setCameraTarget({ theta: 0.001, phi: 0.12, radius: 1.02, center: [0.02, 0.10, -0.02] });
        } else if (preset === 'sample') {
            this.stage.setCameraTarget({ theta: 0.72, phi: 1.22, radius: 0.26, center: [X_LEFT, Y_AXIS, (Z_FRONT + Z_BACK) / 2] });
        } else if (preset === 'm2') {
            this.stage.setCameraTarget({ theta: -0.65, phi: 1.18, radius: 0.26, center: [X_RIGHT, Y_AXIS, Z_FRONT] });
        } else if (preset === 'cmos') {
            this.stage.setCameraTarget({ theta: -0.78, phi: 1.25, radius: 0.22, center: [CMOS_X, Y_AXIS, Z_BACK] });
        }
    }

    focusComponent(key) {
        const { Y_AXIS } = BENCH_METRICS;
        const map = {
            table:  { theta: -0.42, phi: 1.08, radius: 2.25, center: [0, -0.14, 0] },
            laser:  { theta:  0.65, phi: 1.22, radius: 0.36, center: [LASER_X, Y_AXIS, Z_FRONT] },
            bs1:    { theta:  0.65, phi: 1.18, radius: 0.26, center: [X_LEFT, Y_AXIS, Z_FRONT] },
            sample: { theta:  0.72, phi: 1.22, radius: 0.26, center: [X_LEFT, Y_AXIS, (Z_FRONT + Z_BACK) / 2] },
            m1:     { theta:  0.55, phi: 1.18, radius: 0.26, center: [X_LEFT, Y_AXIS, Z_BACK] },
            m2:     { theta: -0.65, phi: 1.18, radius: 0.26, center: [X_RIGHT, Y_AXIS, Z_FRONT] },
            bs2:    { theta: -0.65, phi: 1.18, radius: 0.26, center: [X_RIGHT, Y_AXIS, Z_BACK] },
            cmos:   { theta: -0.78, phi: 1.25, radius: 0.22, center: [CMOS_X, Y_AXIS, Z_BACK] }
        };
        if (map[key]) this.stage.setCameraTarget(map[key]);
    }

    _tickPhotons() {
        const active = this.store.view.animatePhotons && this.store.view.showRays;
        for (let i = 0; i < this.photons.length; i++) {
            const p = this.photons[i];
            p.mesh.visible = active;
            if (!active) continue;
            p.t = (p.t + 0.0052) % 1.0;
            const segs = p.path.length - 1;
            const scaled = p.t * segs;
            const idx = Math.min(segs - 1, Math.floor(scaled));
            p.mesh.position.lerpVectors(p.path[idx], p.path[idx + 1], scaled - idx);
        }
    }

    destroy() {
        if (this._stopTick) {
            this._stopTick();
            this._stopTick = null;
        }
        if (this.sampleTex) this.sampleTex.dispose();
        if (this.cmosTex) this.cmosTex.dispose();
        this.stage.clearExperimentRoot();
        this.labelSprites = [];
        this.photons = [];
    }
}

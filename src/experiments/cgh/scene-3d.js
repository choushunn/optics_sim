/**
 * 计算全息 (CGH) 3D 反射式 HOLOEYE PLUTO-2.1-VIS 光路场景 (1:1 SI 米制 · mountMode: 'table')
 * 小角度离轴反射布局 (18° 入射角，36° 反射夹角)：
 * - 可见光激光器 (EO #62-717 + #55-577): (-0.460, -0.045)
 * - 线起偏器 P₁ (EO #55-010, 对准 LCoS 液晶分子长轴): (-0.220, -0.045)
 * - HOLOEYE PLUTO-2.1-VIS-016 反射式纯相位 SLM: (+0.260, -0.045), yaw = +18°
 * - 傅里叶变换透镜 L₁ (f=150mm): (+0.143, +0.040)
 * - 傅里叶重建观测屏 / CMOS (EO #58-509 / FLIR IMX264): (+0.013, +0.134)
 */
import { BENCH_METRICS, WAVELENGTHS, mm } from '../../core/catalog.js';
import { createLaserPowerSupply, createPowerCable, createLaserSourceAssembly } from '../../engine/hardware/sources.js';
import { createRotaryOpticMount } from '../../engine/hardware/polarization.js';
import { createTablePostAssembly, createBeamSegment } from '../../engine/hardware/interferometry.js';
import { createDetectorAssembly } from '../../engine/hardware/detectors.js';
import { createHoloeyeSlmAssembly } from '../../engine/hardware/slm.js';
import { createLabelSprite } from '../../engine/textures.js';

export const CGH_FOCUS_LABELS = Object.freeze({
    table: '隔振平台',
    laser: '可见光激光器',
    polarizer: '起偏器 P₁',
    slm: 'HOLOEYE PLUTO-2.1 SLM',
    lens: '傅里叶透镜 L₁',
    detector: '全息重建像面'
});

const INC_DEG = 18;
const REFL_RAD = (2 * INC_DEG * Math.PI) / 180; // 36°
const RX = -Math.cos(REFL_RAD);
const RZ = Math.sin(REFL_RAD);

const POS = Object.freeze({
    laserX: -0.460,
    laserZ: -0.045,
    polX:   -0.220,
    polZ:   -0.045,
    slmX:    0.260,
    slmZ:   -0.045,
    lensX:   0.260 + RX * 0.145,
    lensZ:  -0.045 + RZ * 0.145,
    detX:    0.260 + RX * 0.305,
    detZ:   -0.045 + RZ * 0.305
});

function createFourierLensTableMount(showLabels) {
    const THREE = window.THREE;
    const { Y_AXIS } = BENCH_METRICS;
    const group = new THREE.Group();
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x151a24, metalness: 0.68, roughness: 0.32 });
    const outerR = mm(21.5);
    const innerR = mm(12.7);

    const shape = new THREE.Shape();
    shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
    shape.holes.push(hole);

    const ringGeo = new THREE.ExtrudeGeometry(shape, { depth: mm(10), bevelEnabled: true, bevelSize: mm(0.5), bevelThickness: mm(0.5), curveSegments: 36 });
    ringGeo.center();
    ringGeo.rotateY(Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, blackMat);
    ring.position.y = Y_AXIS;
    group.add(ring);

    const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(innerR, innerR, mm(4.2), 32),
        new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.42, roughness: 0.05, metalness: 0.08, side: THREE.DoubleSide })
    );
    glass.rotation.z = Math.PI / 2;
    glass.position.y = Y_AXIS;
    group.add(glass);

    const boss = new THREE.Mesh(new THREE.BoxGeometry(mm(12), mm(6), mm(18)), blackMat);
    boss.position.set(0, Y_AXIS - outerR - mm(2.5), 0);
    group.add(boss);
    group.add(createTablePostAssembly(Y_AXIS - outerR - mm(5)));

    const labelSprite = createLabelSprite('傅里叶透镜 f=150mm', 'rgba(100, 210, 255, 0.35)', showLabels);
    labelSprite.position.set(0, Y_AXIS + outerR + mm(22), 0);
    group.add(labelSprite);

    return { group, labelSprite };
}

export class CghScene3D {
    constructor(stage, canvas2D, store) {
        this.stage = stage;
        this.canvas2D = canvas2D;
        this.store = store;

        this.laserObj = null;
        this.polObj = null;
        this.slmObj = null;
        this.lensObj = null;
        this.detObj = null;

        this.beams = [];
        this.labelSprites = [];
    }

    mount() {
        if (!this.stage.ready) return;
        const THREE = window.THREE;
        const { Y_AXIS } = BENCH_METRICS;
        const root = this.stage.experimentRoot;
        const { params, view } = this.store;
        const wl = WAVELENGTHS[params.wavelength] || WAVELENGTHS.green;

        // 1. 桌面直装可见光激光器 + 电源
        this.laserObj = createLaserSourceAssembly({
            lensInch: 1,
            wavelengthHex: wl.hex,
            showLabels: view.showLabels,
            labelText: '可见光激光器',
            mountMode: 'table'
        });
        this.laserObj.group.position.set(POS.laserX, 0, POS.laserZ);
        root.add(this.laserObj.group);
        this.labelSprites.push(this.laserObj.labelSprite);

        const psuX = -0.60;
        const psuZ = -0.215;
        const psu = createLaserPowerSupply({ type: 'dpss' });
        psu.position.set(psuX, 0, psuZ);
        root.add(psu);
        root.add(createPowerCable(POS.laserX + this.laserObj.localTailX, psuX, psuZ, POS.laserZ));

        // 2. 线起偏器 P₁（对准 HOLOEYE LCoS 纯相位调制偏振轴）
        this.polObj = createRotaryOpticMount({
            kind: 'polarizer',
            angleDeg: 0,
            showLabels: view.showLabels,
            labelText: '起偏器 P₁',
            mountMode: 'table'
        });
        this.polObj.group.position.set(POS.polX, 0, POS.polZ);
        root.add(this.polObj.group);
        this.labelSprites.push(this.polObj.labelSprite);

        // 3. HOLOEYE PLUTO-2.1-VIS-016 反射式纯相位 SLM（18° 小角度反射）
        this.slmObj = createHoloeyeSlmAssembly({
            phaseCanvas: this.canvas2D.phaseCanvas,
            showLabels: view.showLabels,
            labelText: 'HOLOEYE PLUTO-2.1'
        });
        this.slmObj.group.position.set(POS.slmX, 0, POS.slmZ);
        this.slmObj.group.rotation.y = (INC_DEG * Math.PI) / 180;
        root.add(this.slmObj.group);
        this.labelSprites.push(this.slmObj.labelSprite);

        // 4. 傅里叶变换透镜 L₁ (f = 150 mm)
        this.lensObj = createFourierLensTableMount(view.showLabels);
        this.lensObj.group.position.set(POS.lensX, 0, POS.lensZ);
        this.lensObj.group.rotation.y = REFL_RAD;
        root.add(this.lensObj.group);
        this.labelSprites.push(this.lensObj.labelSprite);

        // 5. 傅里叶重建观测屏 / CMOS 探测器（实时投射全息重建图）
        this.detObj = createDetectorAssembly({
            canvas: this.canvas2D.reconCanvas,
            detectorType: 'screen',
            showLabels: view.showLabels,
            labelText: '全息重建像面',
            mountMode: 'table'
        });
        this.detObj.group.position.set(POS.detX, 0, POS.detZ);
        // 探测器接收面 (-X) 面向 SLM 与 L₁（即法线指向 (+cos 36°, -sin 36°)）
        this.detObj.group.rotation.y = REFL_RAD + Math.PI;
        root.add(this.detObj.group);
        this.labelSprites.push(this.detObj.labelSprite);

        // 6. 四段可见光束：激光 -> 起偏器 -> SLM 靶面 -> 傅里叶透镜 -> 全息重建像面
        const outX = POS.laserX + this.laserObj.localOutputX;
        const pts = [
            [new THREE.Vector3(outX, Y_AXIS, POS.laserZ), new THREE.Vector3(POS.polX - mm(9), Y_AXIS, POS.polZ), mm(4.2), 0.22],
            [new THREE.Vector3(POS.polX + mm(9), Y_AXIS, POS.polZ), new THREE.Vector3(POS.slmX, Y_AXIS, POS.slmZ), mm(4.6), 0.24],
            [new THREE.Vector3(POS.slmX, Y_AXIS, POS.slmZ), new THREE.Vector3(POS.lensX, Y_AXIS, POS.lensZ), mm(5.6), 0.22],
            [new THREE.Vector3(POS.lensX, Y_AXIS, POS.lensZ), new THREE.Vector3(POS.detX, Y_AXIS, POS.detZ), mm(6.8), 0.20]
        ];
        this.beams = pts.map(([p1, p2, r, op]) => {
            const seg = createBeamSegment(p1, p2, r, wl.hex, op);
            root.add(seg);
            return seg;
        });

        this.setCameraPreset('iso');
    }

    syncState(res) {
        if (!this.stage.ready) return;
        const { view } = this.store;
        const wl = res.wavelength;
        const glowScale = this.stage.lightMode === 'dark' ? 1.0 : 0.45;

        if (this.laserObj && this.laserObj.ledMat) this.laserObj.ledMat.color.setHex(wl.hex);
        this.stage.setLaserLight(wl.hex, 0.5 + 0.5 * res.diffractionEfficiency, [POS.slmX, BENCH_METRICS.Y_AXIS, POS.slmZ]);

        if (this.slmObj && this.slmObj.phaseTex) this.slmObj.phaseTex.needsUpdate = true;
        if (this.detObj && this.detObj.tex) this.detObj.tex.needsUpdate = true;

        this.beams.forEach((b, idx) => {
            if (!b || !b.material) return;
            b.material.color.setHex(wl.hex);
            b.visible = view.showBeamGlow;
            const eff = idx >= 2 ? (0.35 + 0.65 * res.diffractionEfficiency) : 1.0;
            b.material.opacity = 0.22 * eff * glowScale;
        });

        for (let i = 0; i < this.labelSprites.length; i++) {
            this.labelSprites[i].visible = view.showLabels;
        }
    }

    setCameraPreset(preset) {
        const { Y_AXIS } = BENCH_METRICS;
        if (preset === 'iso') {
            this.stage.setCameraTarget({ theta: -0.45, phi: 1.06, radius: 1.05, center: [-0.04, 0.11, 0.02] });
        } else if (preset === 'slm') {
            this.stage.setCameraTarget({ theta: -0.78, phi: 1.18, radius: 0.32, center: [POS.slmX, Y_AXIS, POS.slmZ] });
        } else if (preset === 'recon') {
            this.stage.setCameraTarget({ theta: 0.62, phi: 1.18, radius: 0.30, center: [POS.detX, Y_AXIS, POS.detZ] });
        } else if (preset === 'top') {
            this.stage.setCameraTarget({ theta: 0.001, phi: 0.12, radius: 1.18, center: [-0.04, 0.10, 0.02] });
        }
    }

    focusComponent(key) {
        const { Y_AXIS } = BENCH_METRICS;
        const map = {
            table:     { theta: -0.45, phi: 1.10, radius: 2.30, center: [0, -0.14, 0] },
            laser:     { theta:  0.65, phi: 1.20, radius: 0.36, center: [POS.laserX, Y_AXIS, POS.laserZ] },
            polarizer: { theta: -0.68, phi: 1.24, radius: 0.24, center: [POS.polX, Y_AXIS, POS.polZ] },
            slm:       { theta: -0.78, phi: 1.18, radius: 0.30, center: [POS.slmX, Y_AXIS, POS.slmZ] },
            lens:      { theta: -0.55, phi: 1.16, radius: 0.26, center: [POS.lensX, Y_AXIS, POS.lensZ] },
            detector:  { theta:  0.62, phi: 1.18, radius: 0.28, center: [POS.detX, Y_AXIS, POS.detZ] }
        };
        if (map[key]) this.stage.setCameraTarget(map[key]);
    }

    destroy() {
        if (this.slmObj && this.slmObj.phaseTex) this.slmObj.phaseTex.dispose();
        if (this.detObj && this.detObj.tex) this.detObj.tex.dispose();
        this.stage.clearExperimentRoot();
        this.beams = [];
        this.labelSprites = [];
    }
}

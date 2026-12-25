/**
 * 傅里叶叠层显微 (FPM) 1:1 SI 米制 3D 立式显微光学平台 (FpmScene3D)
 * 严格位于 1500 × 600 mm 蜂窝隔振平台边界内（x ∈ [-0.750, +0.750], z ∈ [-0.300, +0.300]）：
 * - 垂直光轴：(x = 0.000 m, z = +0.025 m)
 * - XT66-500 立柱：(x = 0.000 m, z = -0.115 m, 高 500 mm)
 * - LED 阵列高度：Y_LED = Y_SAMPLE - mm(ledHeightMm) ∈ [75 mm, 145 mm]
 * - XY 精密载物台：Y_SAMPLE = 175 mm
 * - 无限远低倍率物镜：196 mm ~ 246 mm (EO Plan 2× / 4× / 10× + ISO 色环)
 * - 后焦面合成频谱环：Y_PUPIL = 278 mm
 * - 无限远校正筒镜：Y_TUBE = 342 mm
 * - 科研级 CMOS 相机 (FLIR IMX264)：Y_CMOS = 438 mm（机身顶高 495 mm）
 * - STM32 同步控制盒：(-0.280 m, 0.000 m, +0.040 m)
 */
import { BENCH_METRICS, WAVELENGTHS, mm } from '../../core/catalog.js';
import { disposeObject } from '../../engine/lab-stage.js';
import { createLabelSprite } from '../../engine/textures.js';
import { FPM_OBJECTIVES } from './engine.js';

export const FPM_FOCUS_LABELS = Object.freeze({
    table:      '隔振平台',
    column:     'XT66 立式机架',
    led:        '可编程 LED 阵列',
    sample:     'XY 精密载物台',
    objective:  '低倍率显微物镜',
    tubelens:   '无限远筒镜 ITL200',
    cmos:       'FLIR CMOS 相机',
    controller: 'STM32 同步控制器'
});

const X_AXIS    = 0.000;
const Z_AXIS    = mm(25);
const COLUMN_Z  = mm(-115);

const Y_SAMPLE  = mm(175);
const Y_OBJ_TIP = mm(196);
const Y_OBJ_TOP = mm(246);
const Y_PUPIL   = mm(278);
const Y_TUBE    = mm(342);
const Y_CMOS    = mm(438);

const CTRL_X    = mm(-280);
const CTRL_Z    = mm(40);

function createTiltedBeamCone(pStart, pEnd, rStart, rEnd, colorHex, opacity) {
    const THREE = window.THREE;
    const dir = new THREE.Vector3().subVectors(pEnd, pStart);
    const len = Math.max(mm(0.5), dir.length());
    const geo = new THREE.CylinderGeometry(rEnd, rStart, len, 20, 1, true);
    const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pStart).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return mesh;
}

export class FpmScene3D {
    constructor(stage, canvases, store, engine) {
        this.stage = stage;
        this.canvases = canvases;
        this.store = store;
        this.engine = engine;

        this.ledArrayGroup = null;
        this.objectiveGroup = null;
        this.ribbonCableMesh = null;
        this.raysGroup = null;
        this.beamGlowGroup = null;
        this.ledPointLight = null;

        this.texSample = null;
        this.texSpectrum3D = null;
        this.texCmos = null;

        this.ledEmissiveMats = [];
        this.staticLabels = [];
        this.dynamicLabels = [];
        this.photons = [];
        this._stopTick = null;
        this._onTickExternal = null;
    }

    getLedPlaneY() {
        return Math.max(mm(55), Y_SAMPLE - mm(this.store.params.ledHeightMm));
    }

    mount(onTickExternal) {
        if (!this.stage.ready) return;
        const THREE = window.THREE;
        const root = this.stage.experimentRoot;
        this._onTickExternal = onTickExternal || null;

        const wl = WAVELENGTHS[this.store.params.wavelength] || WAVELENGTHS.green;
        // 短距平方反比 LED 局部散射补光（避免在暗室 0% 下把不锈钢台面照出过亮反光斑）
        this.ledPointLight = new THREE.PointLight(wl.hex, 0.35, 0.34, 2);
        this.ledPointLight.position.set(X_AXIS, this.getLedPlaneY() + mm(18), Z_AXIS);
        root.add(this.ledPointLight);

        root.add(this._createColumnAndCage());
        root.add(this._createControllerBox());
        root.add(this._createSampleStage());
        root.add(this._createPupilAndTubeLens());
        root.add(this._createCmosCamera());

        this.raysGroup = new THREE.Group();
        root.add(this.raysGroup);

        this.beamGlowGroup = new THREE.Group();
        root.add(this.beamGlowGroup);

        this.rebuildDynamicHardware();
        this.setCameraPreset('iso');

        this._stopTick = this.stage.onTick(() => {
            if (this._onTickExternal) this._onTickExternal();
            this._tickPhotons();
        });
    }

    _createColumnAndCage() {
        const THREE = window.THREE;
        const { TABLE_TOP_Y } = BENCH_METRICS;
        const group = new THREE.Group();

        const blackMat = new THREE.MeshStandardMaterial({ color: 0x151a24, metalness: 0.66, roughness: 0.34 });
        const darkMat  = new THREE.MeshStandardMaterial({ color: 0x263042, metalness: 0.74, roughness: 0.28 });
        const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.16 });
        const eoBlue   = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.72, roughness: 0.28 });

        // 1. 底部法兰底板 (150 × 12 × 150 mm) + 4 颗 M6 锁紧螺栓
        const baseH = mm(12);
        const base = new THREE.Mesh(new THREE.BoxGeometry(mm(150), baseH, mm(150)), blackMat);
        base.position.set(X_AXIS, TABLE_TOP_Y + baseH / 2, COLUMN_Z);
        group.add(base);

        const accent = new THREE.Mesh(new THREE.BoxGeometry(mm(151), mm(2.5), mm(151)), eoBlue);
        accent.position.set(X_AXIS, TABLE_TOP_Y + mm(3), COLUMN_Z);
        group.add(accent);

        [[-mm(58), -mm(58)], [mm(58), -mm(58)], [-mm(58), mm(58)], [mm(58), mm(58)]].forEach(([bx, bz]) => {
            const bolt = new THREE.Mesh(new THREE.CylinderGeometry(mm(5.0), mm(5.0), mm(10), 12), steelMat);
            bolt.position.set(X_AXIS + bx, TABLE_TOP_Y + baseH + mm(3), COLUMN_Z + bz);
            group.add(bolt);
        });

        // 2. XT66-500 垂直光学立柱 (66 × 485 × 66 mm)
        const colH = mm(485);
        const col = new THREE.Mesh(new THREE.BoxGeometry(mm(66), colH, mm(66)), blackMat);
        col.position.set(X_AXIS, TABLE_TOP_Y + baseH + colH / 2, COLUMN_Z);
        group.add(col);

        // 立柱前侧毫米刻度尺
        const sc = document.createElement('canvas');
        sc.width = 64; sc.height = 512;
        const sctx = sc.getContext('2d');
        sctx.fillStyle = '#18202e'; sctx.fillRect(0, 0, 64, 512);
        sctx.strokeStyle = '#cbd5e1';
        for (let i = 0; i < 64; i++) {
            const y = i * 8 + 4;
            sctx.lineWidth = (i % 8 === 0) ? 2.5 : 1.2;
            sctx.beginPath(); sctx.moveTo(0, y); sctx.lineTo((i % 8 === 0) ? 32 : 18, y); sctx.stroke();
        }
        const scaleTex = new THREE.CanvasTexture(sc);
        scaleTex.wrapT = THREE.RepeatWrapping;
        scaleTex.repeat.set(1, 4);
        const strip = new THREE.Mesh(
            new THREE.PlaneGeometry(mm(12), colH - mm(18)),
            new THREE.MeshStandardMaterial({ map: scaleTex, roughness: 0.45, metalness: 0.25 })
        );
        strip.position.set(X_AXIS + mm(20), TABLE_TOP_Y + baseH + colH / 2, COLUMN_Z + mm(33.4));
        group.add(strip);

        // 左右加强肋板
        [-mm(36), mm(36)].forEach(sx => {
            const gusset = new THREE.Mesh(new THREE.BoxGeometry(mm(8), mm(96), mm(68)), darkMat);
            gusset.position.set(X_AXIS + sx, TABLE_TOP_Y + baseH + mm(48), COLUMN_Z + mm(32));
            group.add(gusset);
        });

        // 3. 30mm 四杆精密不锈钢笼式支撑杆（连接物镜座 → 筒镜 → CMOS）
        const cageStart = Y_OBJ_TOP - mm(6);
        const cageEnd = Y_CMOS - mm(4);
        const cageLen = cageEnd - cageStart;
        const cageR = mm(30); // 60mm 笼式间距，视野通透无遮挡
        [[-cageR, -cageR], [-cageR, cageR], [cageR, -cageR], [cageR, cageR]].forEach(([rx, rz]) => {
            const rod = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.0), mm(3.0), cageLen, 14), steelMat);
            rod.position.set(X_AXIS + rx, (cageStart + cageEnd) / 2, Z_AXIS + rz);
            group.add(rod);
        });

        return group;
    }

    _createControllerBox() {
        const THREE = window.THREE;
        const { TABLE_TOP_Y } = BENCH_METRICS;
        const g = new THREE.Group();

        const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1a2230, metalness: 0.62, roughness: 0.36 });
        const panelMat   = new THREE.MeshStandardMaterial({ color: 0x0f1520, metalness: 0.45, roughness: 0.50 });
        const steelMat   = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.90, roughness: 0.20 });

        const boxW = mm(120);
        const boxH = mm(44);
        const boxD = mm(86);
        const box = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, boxD), chassisMat);
        box.position.y = TABLE_TOP_Y + boxH / 2;
        g.add(box);

        const front = new THREE.Mesh(new THREE.BoxGeometry(boxW - mm(8), boxH - mm(8), mm(2)), panelMat);
        front.position.set(0, TABLE_TOP_Y + boxH / 2, boxD / 2 + mm(0.8));
        g.add(front);

        const oc = document.createElement('canvas');
        oc.width = 256; oc.height = 96;
        const octx = oc.getContext('2d');
        octx.fillStyle = '#050b14'; octx.fillRect(0, 0, 256, 96);
        octx.strokeStyle = '#0a84ff'; octx.lineWidth = 3; octx.strokeRect(3, 3, 250, 90);
        octx.fillStyle = '#30d158'; octx.font = 'bold 20px monospace';
        octx.fillText('STM32 FPM-SYNC', 14, 34);
        octx.fillStyle = '#64d2ff'; octx.font = '15px monospace';
        octx.fillText('LED MATRIX + TRIG', 14, 62);
        octx.fillStyle = '#94a3b8'; octx.font = '13px monospace';
        octx.fillText('ISO-6 · 16-BIT DAQ', 14, 82);

        const oledTex = new THREE.CanvasTexture(oc);
        const oled = new THREE.Mesh(
            new THREE.PlaneGeometry(mm(58), mm(22)),
            new THREE.MeshStandardMaterial({
                map: oledTex,
                emissive: 0xffffff,
                emissiveMap: oledTex,
                emissiveIntensity: 0.65,
                roughness: 0.30,
                metalness: 0.05
            })
        );
        oled.position.set(-mm(18), TABLE_TOP_Y + boxH / 2 + mm(1), boxD / 2 + mm(2.2));
        g.add(oled);

        const knob = new THREE.Mesh(new THREE.CylinderGeometry(mm(7.5), mm(7.5), mm(7), 20), steelMat);
        knob.rotation.x = Math.PI / 2;
        knob.position.set(mm(34), TABLE_TOP_Y + boxH / 2 + mm(4), boxD / 2 + mm(4));
        g.add(knob);

        const bnc = new THREE.Mesh(new THREE.CylinderGeometry(mm(4.0), mm(4.0), mm(8), 14), steelMat);
        bnc.rotation.x = Math.PI / 2;
        bnc.position.set(mm(34), TABLE_TOP_Y + boxH / 2 - mm(10), boxD / 2 + mm(4.5));
        g.add(bnc);

        const lbl = createLabelSprite('同步控制器', 'rgba(100, 210, 255, 0.55)', this.store.view.showLabels);
        lbl.position.set(0, TABLE_TOP_Y + boxH + mm(24), 0);
        g.add(lbl);
        this.staticLabels.push(lbl);

        g.position.set(CTRL_X, 0, CTRL_Z);
        return g;
    }

    _createSampleStage() {
        const THREE = window.THREE;
        const group = new THREE.Group();

        const blackMat    = new THREE.MeshStandardMaterial({ color: 0x151a24, metalness: 0.65, roughness: 0.35 });
        const gunmetalMat = new THREE.MeshStandardMaterial({ color: 0x263042, metalness: 0.74, roughness: 0.28 });
        const steelMat    = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.16 });
        const brassMat    = new THREE.MeshStandardMaterial({ color: 0xd9a05b, metalness: 0.85, roughness: 0.26 });

        const stageOuter = mm(96);
        const holeR = mm(24);
        const shape = new THREE.Shape();
        shape.moveTo(-stageOuter / 2, -stageOuter / 2);
        shape.lineTo( stageOuter / 2, -stageOuter / 2);
        shape.lineTo( stageOuter / 2,  stageOuter / 2);
        shape.lineTo(-stageOuter / 2,  stageOuter / 2);
        shape.closePath();
        const hole = new THREE.Path();
        hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
        shape.holes.push(hole);

        const stageGeo = new THREE.ExtrudeGeometry(shape, {
            depth: mm(11), bevelEnabled: true, bevelSize: mm(1), bevelThickness: mm(1), curveSegments: 32
        });
        stageGeo.center();
        stageGeo.rotateX(Math.PI / 2);
        const stagePlate = new THREE.Mesh(stageGeo, blackMat);
        stagePlate.position.set(X_AXIS, Y_SAMPLE, Z_AXIS);
        group.add(stagePlate);

        const armSpan = (Z_AXIS - stageOuter / 2) - COLUMN_Z;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(mm(46), mm(12), Math.max(mm(20), armSpan + mm(10))), blackMat);
        arm.position.set(X_AXIS, Y_SAMPLE, COLUMN_Z + armSpan / 2);
        group.add(arm);

        const carriage = new THREE.Mesh(new THREE.BoxGeometry(mm(78), mm(34), mm(76)), gunmetalMat);
        carriage.position.set(X_AXIS, Y_SAMPLE, COLUMN_Z);
        group.add(carriage);

        // X / Z 双向千分尺微分筒
        const xSleeve = new THREE.Mesh(new THREE.CylinderGeometry(mm(4.0), mm(4.0), mm(18), 16), steelMat);
        xSleeve.rotation.z = Math.PI / 2; xSleeve.position.set(X_AXIS + stageOuter / 2 + mm(9), Y_SAMPLE, Z_AXIS + mm(16)); group.add(xSleeve);
        const xThimble = new THREE.Mesh(new THREE.CylinderGeometry(mm(5.4), mm(5.4), mm(20), 20), blackMat);
        xThimble.rotation.z = Math.PI / 2; xThimble.position.set(X_AXIS + stageOuter / 2 + mm(26), Y_SAMPLE, Z_AXIS + mm(16)); group.add(xThimble);
        const xRatchet = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.4), mm(3.4), mm(7), 14), brassMat);
        xRatchet.rotation.z = Math.PI / 2; xRatchet.position.set(X_AXIS + stageOuter / 2 + mm(39), Y_SAMPLE, Z_AXIS + mm(16)); group.add(xRatchet);

        const zSleeve = new THREE.Mesh(new THREE.CylinderGeometry(mm(4.0), mm(4.0), mm(18), 16), steelMat);
        zSleeve.rotation.x = Math.PI / 2; zSleeve.position.set(X_AXIS - mm(18), Y_SAMPLE, Z_AXIS + stageOuter / 2 + mm(9)); group.add(zSleeve);
        const zThimble = new THREE.Mesh(new THREE.CylinderGeometry(mm(5.4), mm(5.4), mm(20), 20), blackMat);
        zThimble.rotation.x = Math.PI / 2; zThimble.position.set(X_AXIS - mm(18), Y_SAMPLE, Z_AXIS + stageOuter / 2 + mm(26)); group.add(zThimble);
        const zRatchet = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.4), mm(3.4), mm(7), 14), brassMat);
        zRatchet.rotation.x = Math.PI / 2; zRatchet.position.set(X_AXIS - mm(18), Y_SAMPLE, Z_AXIS + stageOuter / 2 + mm(39)); group.add(zRatchet);

        // 标准 75 × 25 mm 载玻片 + 压片 + 中心真实样本贴图
        const slideMat = new THREE.MeshPhysicalMaterial({
            color: 0xbae6fd, transparent: true, opacity: 0.30, roughness: 0.08, metalness: 0.05
        });
        const slide = new THREE.Mesh(new THREE.BoxGeometry(mm(76), mm(1.6), mm(26)), slideMat);
        slide.position.set(X_AXIS, Y_SAMPLE + mm(7.2), Z_AXIS);
        group.add(slide);

        [-mm(30), mm(30)].forEach(cx => {
            const clip = new THREE.Mesh(new THREE.BoxGeometry(mm(11), mm(1.5), mm(6)), steelMat);
            clip.position.set(X_AXIS + cx, Y_SAMPLE + mm(9.0), Z_AXIS + mm(11));
            group.add(clip);
        });

        this.texSample = new THREE.CanvasTexture(this.canvases.sample3DCanvas);
        this.texSample.minFilter = THREE.LinearFilter;
        this.texSample.magFilter = THREE.NearestFilter;

        const patch = new THREE.Mesh(
            new THREE.PlaneGeometry(mm(26), mm(26)),
            new THREE.MeshBasicMaterial({ map: this.texSample, side: THREE.DoubleSide })
        );
        patch.rotation.x = -Math.PI / 2;
        patch.position.set(X_AXIS, Y_SAMPLE + mm(8.4), Z_AXIS);
        group.add(patch);

        const border = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(mm(27), mm(0.6), mm(27))),
            new THREE.LineBasicMaterial({ color: 0xff9f0a, transparent: true, opacity: 0.88 })
        );
        border.position.set(X_AXIS, Y_SAMPLE + mm(8.4), Z_AXIS);
        group.add(border);

        const lbl = createLabelSprite('XY 载物台', 'rgba(255, 159, 10, 0.72)', this.store.view.showLabels);
        lbl.position.set(X_AXIS - mm(80), Y_SAMPLE + mm(12), Z_AXIS);
        group.add(lbl);
        this.staticLabels.push(lbl);

        return group;
    }

    _createPupilAndTubeLens() {
        const THREE = window.THREE;
        const group = new THREE.Group();

        const blackMat = new THREE.MeshStandardMaterial({ color: 0x151a24, metalness: 0.65, roughness: 0.34 });
        const glassMat = new THREE.MeshPhysicalMaterial({
            color: 0x67e8f9, transparent: true, opacity: 0.36, roughness: 0.05, metalness: 0.08, side: THREE.DoubleSide
        });

        // 1. 后焦面合成频谱实时全息透视环 (Y_PUPIL)
        this.texSpectrum3D = new THREE.CanvasTexture(this.canvases.specCanvas);
        this.texSpectrum3D.minFilter = THREE.LinearFilter;
        this.texSpectrum3D.magFilter = THREE.NearestFilter;

        const specDisc = new THREE.Mesh(
            new THREE.CircleGeometry(mm(22), 36),
            new THREE.MeshBasicMaterial({ map: this.texSpectrum3D, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
        );
        specDisc.rotation.x = -Math.PI / 2;
        specDisc.position.set(X_AXIS, Y_PUPIL, Z_AXIS);
        group.add(specDisc);

        const pupilRing = new THREE.Mesh(
            new THREE.TorusGeometry(mm(22.6), mm(0.9), 10, 40),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.65, roughness: 0.30 })
        );
        pupilRing.rotation.x = Math.PI / 2;
        pupilRing.position.set(X_AXIS, Y_PUPIL, Z_AXIS);
        group.add(pupilRing);

        // 2. ITL200 无限远筒镜 (Y_TUBE)
        const plateW = mm(76);
        const plate = new THREE.Mesh(new THREE.BoxGeometry(plateW, mm(12), plateW), blackMat);
        plate.position.set(X_AXIS, Y_TUBE, Z_AXIS);
        group.add(plate);

        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(mm(27), mm(27), mm(22), 32, 1, true), blackMat);
        barrel.position.set(X_AXIS, Y_TUBE, Z_AXIS);
        group.add(barrel);

        const lensGeo = new THREE.SphereGeometry(mm(23), 32, 24);
        lensGeo.scale(1, 0.22, 1);
        const lens = new THREE.Mesh(lensGeo, glassMat);
        lens.position.set(X_AXIS, Y_TUBE, Z_AXIS);
        group.add(lens);

        const armSpan = (Z_AXIS - plateW / 2) - COLUMN_Z;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(mm(42), mm(11), Math.max(mm(20), armSpan + mm(10))), blackMat);
        arm.position.set(X_AXIS, Y_TUBE, COLUMN_Z + armSpan / 2);
        group.add(arm);

        const carriage = new THREE.Mesh(new THREE.BoxGeometry(mm(78), mm(28), mm(76)), blackMat);
        carriage.position.set(X_AXIS, Y_TUBE, COLUMN_Z);
        group.add(carriage);

        const lbl = createLabelSprite('筒镜 ITL200', 'rgba(100, 210, 255, 0.65)', this.store.view.showLabels);
        lbl.position.set(X_AXIS + mm(72), Y_TUBE, Z_AXIS);
        group.add(lbl);
        this.staticLabels.push(lbl);

        return group;
    }

    _createCmosCamera() {
        const THREE = window.THREE;
        const { TABLE_TOP_Y } = BENCH_METRICS;
        const group = new THREE.Group();

        const blackMat = new THREE.MeshStandardMaterial({ color: 0x151a24, metalness: 0.66, roughness: 0.34 });
        const bodyMat  = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.68, roughness: 0.32 });

        // 顶笼安装板与立柱滑块
        const plateW = mm(76);
        const topPlate = new THREE.Mesh(new THREE.BoxGeometry(plateW, mm(10), plateW), blackMat);
        topPlate.position.set(X_AXIS, Y_CMOS - mm(8), Z_AXIS);
        group.add(topPlate);

        const armSpan = (Z_AXIS - plateW / 2) - COLUMN_Z;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(mm(42), mm(10), Math.max(mm(20), armSpan + mm(10))), blackMat);
        arm.position.set(X_AXIS, Y_CMOS - mm(8), COLUMN_Z + armSpan / 2);
        group.add(arm);

        const carriage = new THREE.Mesh(new THREE.BoxGeometry(mm(78), mm(26), mm(76)), blackMat);
        carriage.position.set(X_AXIS, Y_CMOS - mm(8), COLUMN_Z);
        group.add(carriage);

        // C-Mount 法兰圈 + 像面紫环 + 向下朝向光路的实时硅芯片
        const flange = new THREE.Mesh(new THREE.CylinderGeometry(mm(16), mm(16), mm(12), 28), blackMat);
        flange.position.set(X_AXIS, Y_CMOS, Z_AXIS);
        group.add(flange);

        const focalRing = new THREE.Mesh(
            new THREE.TorusGeometry(mm(17.5), mm(0.8), 10, 32),
            new THREE.MeshStandardMaterial({ color: 0xbf5af2, metalness: 0.65, roughness: 0.30 })
        );
        focalRing.rotation.x = Math.PI / 2;
        focalRing.position.set(X_AXIS, Y_CMOS - mm(2), Z_AXIS);
        group.add(focalRing);

        this.texCmos = new THREE.CanvasTexture(this.canvases.lrCanvas);
        this.texCmos.minFilter = THREE.LinearFilter;
        this.texCmos.magFilter = THREE.NearestFilter;

        const die = new THREE.Mesh(
            new THREE.PlaneGeometry(mm(22), mm(22)),
            new THREE.MeshBasicMaterial({ map: this.texCmos, side: THREE.DoubleSide })
        );
        die.rotation.x = Math.PI / 2;
        die.position.set(X_AXIS, Y_CMOS - mm(3.2), Z_AXIS);
        group.add(die);

        // FLIR Blackfly S IMX264 科研工业机身 (46 × 48 × 46 mm 比例可视化强化)
        const bodyH = mm(48);
        const bodyW = mm(46);
        const camBody = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyW), bodyMat);
        camBody.position.set(X_AXIS, Y_CMOS + mm(6) + bodyH / 2, Z_AXIS);
        group.add(camBody);

        const statusLed = new THREE.Mesh(
            new THREE.SphereGeometry(mm(2.2), 10, 10),
            new THREE.MeshStandardMaterial({ color: 0x14532d, emissive: 0x30d158, emissiveIntensity: 0.68, roughness: 0.25 })
        );
        statusLed.position.set(X_AXIS + mm(15), Y_CMOS + mm(42), Z_AXIS + bodyW / 2 + mm(0.6));
        group.add(statusLed);

        const usbPlug = new THREE.Mesh(
            new THREE.BoxGeometry(mm(11), mm(10), mm(9)),
            new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 })
        );
        usbPlug.position.set(X_AXIS + mm(8), Y_CMOS + mm(6) + bodyH + mm(4), Z_AXIS - mm(8));
        group.add(usbPlug);

        // 蓝色 USB 3.0 线缆沿立柱后侧自然落至光学平台内
        const usbCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(X_AXIS + mm(8), Y_CMOS + mm(6) + bodyH + mm(9), Z_AXIS - mm(8)),
            new THREE.Vector3(X_AXIS + mm(52), Y_CMOS + mm(56), COLUMN_Z - mm(22)),
            new THREE.Vector3(X_AXIS + mm(92), mm(260), COLUMN_Z - mm(58)),
            new THREE.Vector3(X_AXIS + mm(138), mm(52), COLUMN_Z - mm(78)),
            new THREE.Vector3(X_AXIS + mm(240), TABLE_TOP_Y + mm(4), mm(-205))
        ]);
        const usbCable = new THREE.Mesh(
            new THREE.TubeGeometry(usbCurve, 32, mm(2.1), 8, false),
            new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.60 })
        );
        group.add(usbCable);

        const lbl = createLabelSprite('FLIR CMOS', 'rgba(191, 90, 242, 0.78)', this.store.view.showLabels);
        lbl.position.set(X_AXIS + mm(66), Y_CMOS + mm(32), Z_AXIS);
        group.add(lbl);
        this.staticLabels.push(lbl);

        return group;
    }

    _createLedArrayAssembly() {
        const THREE = window.THREE;
        const group = new THREE.Group();
        this.ledEmissiveMats = [];

        const grid = this.store.params.ledGrid;
        const pitchM = mm(this.store.params.ledPitchMm);
        const activeSpan = (grid - 1) * pitchM;
        const pcbSize = Math.max(mm(58), activeSpan + mm(24));

        const blackMat  = new THREE.MeshStandardMaterial({ color: 0x151a24, metalness: 0.65, roughness: 0.35 });
        const pcbMat    = new THREE.MeshStandardMaterial({ color: 0x0d2b1f, metalness: 0.25, roughness: 0.55 });
        const goldMat   = new THREE.MeshStandardMaterial({ color: 0xd9a05b, metalness: 0.88, roughness: 0.24 });
        const smdMat    = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.15, roughness: 0.45 });
        const steelMat  = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.16 });

        // 散热托盘 + 悬臂 + 立柱滑块
        const heatsink = new THREE.Mesh(new THREE.BoxGeometry(pcbSize + mm(10), mm(8), pcbSize + mm(10)), blackMat);
        heatsink.position.set(X_AXIS, -mm(5.5), Z_AXIS);
        group.add(heatsink);

        const armSpan = (Z_AXIS - pcbSize / 2) - COLUMN_Z;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(mm(38), mm(9), Math.max(mm(16), armSpan + mm(12))), blackMat);
        arm.position.set(X_AXIS, -mm(5.5), COLUMN_Z + armSpan / 2);
        group.add(arm);

        const carriage = new THREE.Mesh(new THREE.BoxGeometry(mm(78), mm(30), mm(76)), blackMat);
        carriage.position.set(X_AXIS, -mm(5.5), COLUMN_Z);
        group.add(carriage);

        const lockKnob = new THREE.Mesh(new THREE.CylinderGeometry(mm(6.2), mm(6.2), mm(10), 18), steelMat);
        lockKnob.rotation.z = Math.PI / 2;
        lockKnob.position.set(X_AXIS + mm(44), -mm(5.5), COLUMN_Z);
        group.add(lockKnob);

        // 沉金 PCB 基板
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(pcbSize, mm(3.2), pcbSize), pcbMat);
        pcb.position.set(X_AXIS, 0, Z_AXIS);
        group.add(pcb);

        const cOff = pcbSize / 2 - mm(7);
        [[-cOff, -cOff], [cOff, -cOff], [-cOff, cOff], [cOff, cOff]].forEach(([cx, cz]) => {
            const pad = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.6), mm(3.6), mm(4.2), 12), goldMat);
            pad.position.set(X_AXIS + cx, mm(0.4), Z_AXIS + cz);
            group.add(pad);
        });

        // 逐颗构建 1:1 真实间距 SMD5050 LED 灯珠
        const smdSize = Math.min(mm(3.2), pitchM * 0.62);
        const smdGeo = new THREE.BoxGeometry(smdSize, mm(1.6), smdSize);
        const domeGeo = new THREE.SphereGeometry(smdSize * 0.38, 10, 10);

        for (let i = 0; i < this.engine.leds.length; i++) {
            const led = this.engine.leds[i];
            const lx = X_AXIS + mm(led.xMm);
            const lz = Z_AXIS + mm(led.yMm);

            const body = new THREE.Mesh(smdGeo, smdMat);
            body.position.set(lx, mm(2.2), lz);
            group.add(body);

            const emMat = new THREE.MeshStandardMaterial({
                color: 0x1e293b,
                emissive: 0x000000,
                emissiveIntensity: 0.0,
                roughness: 0.25
            });
            const dome = new THREE.Mesh(domeGeo, emMat);
            dome.position.set(lx, mm(3.2), lz);
            group.add(dome);
            this.ledEmissiveMats.push(emMat);
        }

        const lbl = createLabelSprite('LED 阵列', 'rgba(48, 209, 88, 0.72)', this.store.view.showLabels);
        lbl.position.set(X_AXIS + pcbSize / 2 + mm(42), mm(6), Z_AXIS);
        group.add(lbl);
        this.dynamicLabels.push(lbl);

        group.position.y = this.getLedPlaneY();
        return group;
    }

    _createObjectiveAssembly() {
        const THREE = window.THREE;
        const group = new THREE.Group();
        const obj = FPM_OBJECTIVES[this.store.params.objectiveKey] || FPM_OBJECTIVES['4x'];

        const blackMat  = new THREE.MeshStandardMaterial({ color: 0x151a24, metalness: 0.68, roughness: 0.30 });
        const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.92, roughness: 0.16 });
        const ringMat   = new THREE.MeshStandardMaterial({ color: obj.ringColor, metalness: 0.25, roughness: 0.38 });
        const glassMat  = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.48, roughness: 0.06 });

        const objLen = (Y_OBJ_TOP - Y_OBJ_TIP) * obj.barrelScale;
        const topY = Y_OBJ_TOP;
        const tipY = topY - objLen;

        const plateW = mm(76);
        const cagePlate = new THREE.Mesh(new THREE.BoxGeometry(plateW, mm(10), plateW), blackMat);
        cagePlate.position.set(X_AXIS, topY, Z_AXIS);
        group.add(cagePlate);

        const armSpan = (Z_AXIS - plateW / 2) - COLUMN_Z;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(mm(44), mm(12), Math.max(mm(20), armSpan + mm(10))), blackMat);
        arm.position.set(X_AXIS, topY, COLUMN_Z + armSpan / 2);
        group.add(arm);

        const carriage = new THREE.Mesh(new THREE.BoxGeometry(mm(78), mm(34), mm(76)), blackMat);
        carriage.position.set(X_AXIS, topY, COLUMN_Z);
        group.add(carriage);

        const focusKnob = new THREE.Mesh(new THREE.CylinderGeometry(mm(11), mm(11), mm(12), 24), chromeMat);
        focusKnob.rotation.z = Math.PI / 2;
        focusKnob.position.set(X_AXIS + mm(45), topY, COLUMN_Z);
        group.add(focusKnob);

        // 阶梯 CNC 物镜筒 + ISO 倍率色环 + 锥形鼻端
        const upperBarrel = new THREE.Mesh(new THREE.CylinderGeometry(mm(17.5), mm(17.5), objLen * 0.52, 32), chromeMat);
        upperBarrel.position.set(X_AXIS, topY - mm(5) - objLen * 0.26, Z_AXIS);
        group.add(upperBarrel);

        const colorBand = new THREE.Mesh(new THREE.CylinderGeometry(mm(18.0), mm(18.0), mm(4.2), 32), ringMat);
        colorBand.position.set(X_AXIS, topY - mm(5) - objLen * 0.34, Z_AXIS);
        group.add(colorBand);

        const taper = new THREE.Mesh(new THREE.CylinderGeometry(mm(16.0), mm(10.5), objLen * 0.42, 32), blackMat);
        taper.position.set(X_AXIS, tipY + objLen * 0.21, Z_AXIS);
        group.add(taper);

        const frontLens = new THREE.Mesh(new THREE.CylinderGeometry(mm(7.8), mm(7.8), mm(1.8), 24), glassMat);
        frontLens.position.set(X_AXIS, tipY + mm(0.5), Z_AXIS);
        group.add(frontLens);

        const lbl = createLabelSprite(`物镜 ${obj.label}`, 'rgba(100, 210, 255, 0.78)', this.store.view.showLabels);
        lbl.position.set(X_AXIS + mm(66), (topY + tipY) / 2, Z_AXIS);
        group.add(lbl);
        this.dynamicLabels.push(lbl);

        return group;
    }

    _rebuildRibbonCable() {
        const THREE = window.THREE;
        const root = this.stage.experimentRoot;
        if (this.ribbonCableMesh) {
            root.remove(this.ribbonCableMesh);
            disposeObject(this.ribbonCableMesh);
            this.ribbonCableMesh = null;
        }
        const yLed = this.getLedPlaneY();
        const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(CTRL_X + mm(60), mm(20), CTRL_Z),
            new THREE.Vector3(mm(-155), mm(16), mm(36)),
            new THREE.Vector3(mm(-92), Math.max(mm(14), yLed - mm(18)), mm(30)),
            new THREE.Vector3(X_AXIS - mm(34), yLed - mm(4), Z_AXIS)
        ]);
        this.ribbonCableMesh = new THREE.Mesh(
            new THREE.TubeGeometry(curve, 24, mm(2.4), 8, false),
            new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 })
        );
        root.add(this.ribbonCableMesh);
    }

    rebuildDynamicHardware() {
        if (!this.stage.ready) return;
        const root = this.stage.experimentRoot;
        [this.ledArrayGroup, this.objectiveGroup].forEach(g => {
            if (g) {
                root.remove(g);
                disposeObject(g);
            }
        });
        this.dynamicLabels = [];

        this.ledArrayGroup = this._createLedArrayAssembly();
        root.add(this.ledArrayGroup);

        this.objectiveGroup = this._createObjectiveAssembly();
        root.add(this.objectiveGroup);

        this._rebuildRibbonCable();
        this.syncGeometry();
    }

    /**
     * 同步 LED 高度、发光状态、体积光束、明/暗场衍射光线与 3D 标签显隐
     */
    syncGeometry() {
        if (!this.stage.ready || !this.raysGroup || !this.beamGlowGroup) return;
        const THREE = window.THREE;

        while (this.raysGroup.children.length > 0) {
            const c = this.raysGroup.children[0];
            this.raysGroup.remove(c);
            disposeObject(c);
        }
        while (this.beamGlowGroup.children.length > 0) {
            const c = this.beamGlowGroup.children[0];
            this.beamGlowGroup.remove(c);
            disposeObject(c);
        }
        this.photons = [];

        const { params, view, runtime } = this.store;
        const wl = WAVELENGTHS[params.wavelength] || WAVELENGTHS.green;
        const leds = this.engine.leds;
        if (!leds.length) return;

        const yLed = this.getLedPlaneY();
        if (this.ledArrayGroup) {
            const prevY = this.ledArrayGroup.position.y;
            this.ledArrayGroup.position.y = yLed;
            if (Math.abs(prevY - yLed) > mm(0.5)) this._rebuildRibbonCable();
        }

        const activeIdx = Math.max(0, Math.min(leds.length - 1, runtime.activeLedIdx));
        const activeLed = leds[activeIdx];
        const visCount = runtime.iterCount > 0 ? leds.length : runtime.scannedCount;

        // 1. 刷新 PCB 上每颗 SMD LED 发光状态
        for (let i = 0; i < this.ledEmissiveMats.length && i < leds.length; i++) {
            const mat = this.ledEmissiveMats[i];
            if (i === activeIdx) {
                mat.color.setHex(0xffffff);
                mat.emissive.setHex(wl.hex);
                mat.emissiveIntensity = 3.2;
            } else if (i < visCount) {
                mat.color.setHex(leds[i].isBrightfield ? 0x38bdf8 : 0xf59e0b);
                mat.emissive.setHex(leds[i].isBrightfield ? 0x0ea5e9 : 0xd97706);
                mat.emissiveIntensity = 0.45;
            } else {
                mat.color.setHex(0x1e293b);
                mat.emissive.setHex(0x000000);
                mat.emissiveIntensity = 0.0;
            }
        }

        const lx = X_AXIS + mm(activeLed.xMm);
        const lz = Z_AXIS + mm(activeLed.yMm);
        const pLed = new THREE.Vector3(lx, yLed + mm(3.5), lz);
        const pSampleC = new THREE.Vector3(X_AXIS, Y_SAMPLE + mm(8.4), Z_AXIS);

        if (this.ledPointLight) {
            this.ledPointLight.color.setHex(wl.hex);
            this.ledPointLight.position.set(lx, yLed + mm(18), lz);
            this.ledPointLight.intensity = this.stage.lightMode === 'dark' ? (0.18 + this.stage.darkIntensity * 0.14) : 0.14;
        }
        this.stage.setLaserLight(wl.hex, activeLed.isBrightfield ? 0.95 : 0.45, [X_AXIS, Y_SAMPLE, Z_AXIS]);

        const isBF = activeLed.isBrightfield;
        const glowScale = this.stage.lightMode === 'dark' ? 1.0 : 0.45;

        // 2. 体积光锥（倾斜照明光锥 + 物镜收集光锥 + 无限远光柱 + 筒镜汇聚光锥）
        this.beamGlowGroup.add(createTiltedBeamCone(pLed, pSampleC, mm(2.2), mm(14), wl.hex, 0.16 * glowScale));
        this.beamGlowGroup.add(createTiltedBeamCone(
            pSampleC, new THREE.Vector3(X_AXIS, Y_OBJ_TIP + mm(2), Z_AXIS),
            mm(12), mm(7.8), wl.hex, (isBF ? 0.12 : 0.055) * glowScale
        ));
        this.beamGlowGroup.add(createTiltedBeamCone(
            new THREE.Vector3(X_AXIS, Y_OBJ_TOP, Z_AXIS), new THREE.Vector3(X_AXIS, Y_TUBE, Z_AXIS),
            mm(13), mm(16), wl.hex, (isBF ? 0.09 : 0.045) * glowScale
        ));
        this.beamGlowGroup.add(createTiltedBeamCone(
            new THREE.Vector3(X_AXIS, Y_TUBE, Z_AXIS), new THREE.Vector3(X_AXIS, Y_CMOS - mm(3), Z_AXIS),
            mm(16), mm(7.5), wl.hex, (isBF ? 0.10 : 0.05) * glowScale
        ));
        this.beamGlowGroup.visible = view.showBeamGlow;

        // 3. 明场 (BF) vs 暗场 (DF) 物理衍射光线追踪
        const photonGeo = new THREE.SphereGeometry(mm(2.0), 8, 8);
        const offsets = [
            { dx: 0, dz: 0 },
            { dx: mm(9.5), dz: 0 }, { dx: -mm(9.5), dz: 0 },
            { dx: 0, dz: mm(9.5) }, { dx: 0, dz: -mm(9.5) }
        ];
        const illuDir = new THREE.Vector3().subVectors(pSampleC, pLed).normalize();
        const dyToObj = Y_OBJ_TIP - (Y_SAMPLE + mm(8.4));

        offsets.forEach((off, idx) => {
            const pS = new THREE.Vector3(X_AXIS + off.dx, Y_SAMPLE + mm(8.4), Z_AXIS + off.dz);
            const incMat = new THREE.LineBasicMaterial({ color: wl.hex, transparent: true, opacity: 0.65 });
            this.raysGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([pLed, pS]), incMat));

            const stepToObj = dyToObj / Math.max(0.15, illuDir.y);
            const zeroAtObj = new THREE.Vector3(
                pS.x + illuDir.x * stepToObj,
                Y_OBJ_TIP,
                pS.z + illuDir.z * stepToObj
            );

            if (isBF) {
                const dx0 = zeroAtObj.x - X_AXIS;
                const dz0 = zeroAtObj.z - Z_AXIS;
                const r0 = Math.hypot(dx0, dz0);
                const clamp = r0 > mm(7.5) ? (mm(7.5) / r0) : 1.0;
                const pObjIn = new THREE.Vector3(X_AXIS + dx0 * clamp, Y_OBJ_TIP, Z_AXIS + dz0 * clamp);
                const pPupil = new THREE.Vector3(X_AXIS + dx0 * 1.4, Y_PUPIL, Z_AXIS + dz0 * 1.4);
                const pTube  = new THREE.Vector3(X_AXIS + dx0 * 1.5, Y_TUBE, Z_AXIS + dz0 * 1.5);
                const pCmos  = new THREE.Vector3(X_AXIS - off.dx * 0.72, Y_CMOS - mm(3.2), Z_AXIS - off.dz * 0.72);

                const bfMat = new THREE.LineBasicMaterial({ color: wl.hex, transparent: true, opacity: 0.74 });
                this.raysGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([pS, pObjIn, pPupil, pTube, pCmos]), bfMat));

                const pm = new THREE.Mesh(photonGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
                this.raysGroup.add(pm);
                this.photons.push({ mesh: pm, path: [pLed, pS, pObjIn, pPupil, pTube, pCmos], t: (idx * 0.19) % 1.0 });
            } else {
                // 暗场：零级直透光偏出物镜 NA 被物镜外框截断（红点警示）
                if (idx === 0 || idx === 1 || idx === 3) {
                    const pBlocked = new THREE.Vector3(
                        pS.x + illuDir.x * stepToObj * 1.15,
                        Y_OBJ_TIP + mm(3.0),
                        pS.z + illuDir.z * stepToObj * 1.15
                    );
                    const blkMat = new THREE.LineBasicMaterial({ color: 0xff453a, transparent: true, opacity: 0.50 });
                    this.raysGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([pS, pBlocked]), blkMat));
                    const stopDot = new THREE.Mesh(
                        new THREE.SphereGeometry(mm(2.0), 8, 8),
                        new THREE.MeshBasicMaterial({ color: 0xff453a })
                    );
                    stopDot.position.copy(pBlocked);
                    this.raysGroup.add(stopDot);
                }

                // 高频散射衍射光折入物镜孔径并经筒镜成像至 CMOS
                const pObjIn = new THREE.Vector3(X_AXIS + off.dx * 0.45, Y_OBJ_TIP, Z_AXIS + off.dz * 0.45);
                const pPupil = new THREE.Vector3(X_AXIS + off.dx * 1.25, Y_PUPIL, Z_AXIS + off.dz * 1.25);
                const pTube  = new THREE.Vector3(X_AXIS + off.dx * 1.45, Y_TUBE, Z_AXIS + off.dz * 1.45);
                const pCmos  = new THREE.Vector3(X_AXIS - off.dx * 0.72, Y_CMOS - mm(3.2), Z_AXIS - off.dz * 0.72);

                const dfMat = new THREE.LineBasicMaterial({ color: 0xff9f0a, transparent: true, opacity: 0.78 });
                this.raysGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([pS, pObjIn, pPupil, pTube, pCmos]), dfMat));

                const pm = new THREE.Mesh(photonGeo, new THREE.MeshBasicMaterial({ color: 0xfde68a }));
                this.raysGroup.add(pm);
                this.photons.push({ mesh: pm, path: [pLed, pS, pObjIn, pPupil, pTube, pCmos], t: (idx * 0.21) % 1.0 });
            }
        });

        this.raysGroup.visible = view.showRays;

        // 同步全部 3D 标签显隐
        const allLabels = this.staticLabels.concat(this.dynamicLabels);
        for (let i = 0; i < allLabels.length; i++) {
            allLabels[i].visible = view.showLabels;
        }
        this.markTexturesDirty();
    }

    markTexturesDirty() {
        if (this.texSample) this.texSample.needsUpdate = true;
        if (this.texSpectrum3D) this.texSpectrum3D.needsUpdate = true;
        if (this.texCmos) this.texCmos.needsUpdate = true;
    }

    setCameraPreset(preset) {
        if (preset === 'iso') {
            this.stage.setCameraTarget({ theta: 0.56, phi: 1.16, radius: 0.86, center: [-0.02, 0.23, 0.00] });
        } else if (preset === 'led') {
            this.stage.setCameraTarget({ theta: 0.52, phi: 1.08, radius: 0.34, center: [X_AXIS, (this.getLedPlaneY() + Y_SAMPLE) * 0.52, Z_AXIS] });
        } else if (preset === 'objective') {
            this.stage.setCameraTarget({ theta: 0.74, phi: 1.28, radius: 0.28, center: [X_AXIS, (Y_SAMPLE + Y_OBJ_TOP) * 0.5, Z_AXIS] });
        } else if (preset === 'side') {
            this.stage.setCameraTarget({ theta: Math.PI / 2, phi: 1.44, radius: 0.82, center: [0, 0.24, -0.02] });
        } else if (preset === 'top') {
            this.stage.setCameraTarget({ theta: 0.001, phi: 0.16, radius: 0.92, center: [0, 0.18, -0.02] });
        }
    }

    focusComponent(key) {
        if (key === 'led' || key === 'objective') {
            this.setCameraPreset(key);
            return;
        }
        const map = {
            table:      { theta: 0.58, phi: 1.08, radius: 1.95, center: [0, 0.06, 0] },
            column:     { theta: 1.12, phi: 1.24, radius: 0.72, center: [X_AXIS, 0.26, COLUMN_Z + 0.04] },
            sample:     { theta: 0.68, phi: 1.18, radius: 0.26, center: [X_AXIS, Y_SAMPLE + mm(6), Z_AXIS] },
            tubelens:   { theta: 0.72, phi: 1.26, radius: 0.28, center: [X_AXIS, (Y_PUPIL + Y_TUBE) * 0.5, Z_AXIS] },
            cmos:       { theta: 0.68, phi: 1.22, radius: 0.26, center: [X_AXIS, Y_CMOS + mm(24), Z_AXIS] },
            controller: { theta: 0.35, phi: 1.14, radius: 0.30, center: [CTRL_X, mm(30), CTRL_Z] }
        };
        if (map[key]) this.stage.setCameraTarget(map[key]);
    }

    _tickPhotons() {
        const active = this.store.view.animatePhotons && this.store.view.showRays;
        for (let i = 0; i < this.photons.length; i++) {
            const p = this.photons[i];
            p.mesh.visible = active;
            if (!active) continue;
            p.t = (p.t + 0.0085) % 1.0;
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
        if (this.texSample) { this.texSample.dispose(); this.texSample = null; }
        if (this.texSpectrum3D) { this.texSpectrum3D.dispose(); this.texSpectrum3D = null; }
        if (this.texCmos) { this.texCmos.dispose(); this.texCmos = null; }
        this.stage.clearExperimentRoot();
        this.ledEmissiveMats = [];
        this.staticLabels = [];
        this.dynamicLabels = [];
        this.photons = [];
    }
}

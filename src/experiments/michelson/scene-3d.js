/**
 * 迈克尔逊干涉仪 3D 光路装配 (MichelsonScene3D · 1:1 SI 米制)
 * T 型正交光路全部严格位于 1500×600 mm 蜂窝隔振平台内：
 * - 激光源 (EO #62-717 + #55-577): x = -0.36 m, z = -0.02 m -> 沿 +X 射向分束镜
 * - 分束镜 BS (EO #49-005 25.4mm): x = -0.04 m, z = -0.02 m
 * - 臂 1 (固定臂，沿 -Z): 补偿板 CP (z = -0.10 m) + 可选气室 + 反射镜 M₁ (z = -0.215 m)
 * - 臂 2 (移动臂，沿 +X): 70×70mm 交叉滚子测微平移台 + 俯仰反射镜 M₂ (x = +0.18 m + Δd)
 * - 观察臂 (沿 +Z): Ø50.8mm 干涉观察屏 / CMOS 相机 (z = +0.205 m)
 */
import { BENCH_METRICS, mm } from '../../core/catalog.js';
import { disposeObject } from '../../engine/lab-stage.js';
import { createLaserPowerSupply, createPowerCable, createLaserSourceAssembly } from '../../engine/hardware/sources.js';
import {
    createCubeBeamsplitter,
    createCompensatorPlate,
    createKinematicMirror,
    createTranslationStage70,
    createTablePostAssembly,
    createBeamSegment
} from '../../engine/hardware/interferometry.js';
import { createLabelSprite } from '../../engine/textures.js';
import { MICHELSON_SOURCES } from './engine.js';

export const MICHELSON_FOCUS_LABELS = Object.freeze({
    table: '隔振平台',
    laser: '光源组件',
    bs: '分束棱镜 BS',
    m1: '固定镜 M₁',
    m2: '动镜 M₂ 平移台',
    screen: '干涉观察屏'
});

const BS_X = -0.040;
const BS_Z = -0.020;
const ARM_LEN = 0.195;   // 基准臂长 195 mm（严格留在 600 mm 台深内！）
const LASER_X = -0.345;
const SCREEN_Z = BS_Z + 0.215; // +0.195 m（距 +0.300 m 台缘留 105 mm 净空）

export class MichelsonScene3D {
    constructor(stage, fringeCanvas, store) {
        this.stage = stage;
        this.fringeCanvas = fringeCanvas;
        this.store = store;

        this.laserObj = null;
        this.compObj = null;
        this.gasCellGroup = null;
        this.m1Obj = null;
        this.stageObj = null;
        this.m2Obj = null;
        this.screenTex = null;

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
        const showLabels = this.store.view.showLabels;
        const src = MICHELSON_SOURCES[this.store.params.sourceId] || MICHELSON_SOURCES.hene;

        // 1. 激光源 + 扩束准直 + 高压电源与电缆（桌面直装模式，与分束/反射镜完全齐平）
        const laser = createLaserSourceAssembly({
            lensInch: 1,
            wavelengthHex: src.hex,
            showLabels,
            labelText: '光源',
            mountMode: 'table'
        });
        laser.group.position.set(LASER_X, 0, BS_Z);
        root.add(laser.group);
        this.laserObj = laser;
        this.labelSprites.push(laser.labelSprite);

        const psuX = -0.58;
        const psuZ = -0.21;
        const psu = createLaserPowerSupply();
        psu.position.set(psuX, 0, psuZ);
        root.add(psu);

        const cable = createPowerCable(LASER_X + laser.localTailX, psuX, psuZ, BS_Z);
        root.add(cable);

        // 2. 50:50 立方体分束棱镜 BS
        const bs = createCubeBeamsplitter({ sizeMm: 25.4, showLabels, labelText: '分束镜 BS' });
        bs.group.position.set(BS_X, 0, BS_Z);
        root.add(bs.group);
        this.labelSprites.push(bs.labelSprite);

        // 3. 补偿板 CP（置于臂 1: BS -> M₁ 中间）
        const comp = createCompensatorPlate({ showLabels, labelText: '补偿板' });
        comp.group.position.set(BS_X, 0, BS_Z - 0.080);
        root.add(comp.group);
        this.compObj = comp;
        this.labelSprites.push(comp.labelSprite);

        // 4. 可选气体折射率池（置于补偿板与 M₁ 之间，20 mm 长透明石英盒）
        this.gasCellGroup = this._createGasCell(showLabels);
        this.gasCellGroup.position.set(BS_X, 0, BS_Z - 0.142);
        root.add(this.gasCellGroup);

        // 5. 固定参考镜 M₁（位于 -Z 端，镜面法线朝 +Z 面向 BS）
        const m1 = createKinematicMirror({ diameterMm: 25.4, showLabels, labelText: '固定镜 M₁' });
        m1.group.position.set(BS_X, 0, BS_Z - ARM_LEN);
        root.add(m1.group);
        this.m1Obj = m1;
        this.labelSprites.push(m1.labelSprite);

        // 6. 移动反射镜 M₂ + 70×70mm 交叉滚子测微平移台（位于 +X 端，镜面法线朝 -X 面向 BS）
        const stage70 = createTranslationStage70();
        stage70.group.position.set(BS_X + ARM_LEN + mm(14), 0, BS_Z);
        root.add(stage70.group);
        this.stageObj = stage70;

        const m2 = createKinematicMirror({
            diameterMm: 25.4,
            baseY: stage70.topSurfaceY,
            showLabels,
            labelText: '动镜 M₂'
        });
        m2.group.rotation.y = -Math.PI / 2; // 局部 +Z 镜面法线转向 -X（正对 BS）
        m2.group.position.set(-mm(14), 0, 0);
        stage70.carriage.add(m2.group);
        this.m2Obj = m2;
        this.labelSprites.push(m2.labelSprite);

        // 7. 干涉条纹实时观察屏（位于 +Z 端，正面朝向 -Z 接收 BS 合束光，背面也可见以便等轴测观察）
        const screenGroup = new THREE.Group();
        screenGroup.position.set(BS_X, 0, SCREEN_Z);

        const scrW = mm(56);
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x151a24, metalness: 0.68, roughness: 0.34 });
        const frame = new THREE.Mesh(new THREE.BoxGeometry(scrW + mm(10), scrW + mm(10), mm(8)), frameMat);
        frame.position.y = Y_AXIS;
        screenGroup.add(frame);

        this.screenTex = new THREE.CanvasTexture(this.fringeCanvas);
        this.screenTex.minFilter = THREE.LinearFilter;
        const scrMat = new THREE.MeshBasicMaterial({ map: this.screenTex, side: THREE.DoubleSide });
        const scrFaceFront = new THREE.Mesh(new THREE.PlaneGeometry(scrW, scrW), scrMat);
        scrFaceFront.position.set(0, Y_AXIS, -mm(4.6));
        scrFaceFront.rotation.y = Math.PI;
        screenGroup.add(scrFaceFront);

        const scrFaceBack = new THREE.Mesh(new THREE.PlaneGeometry(scrW, scrW), scrMat);
        scrFaceBack.position.set(0, Y_AXIS, mm(4.6));
        screenGroup.add(scrFaceBack);

        screenGroup.add(createTablePostAssembly(Y_AXIS - (scrW + mm(10)) / 2));

        const scrLabel = createLabelSprite('观察屏', 'rgba(191, 90, 242, 0.38)', showLabels);
        scrLabel.position.set(0, Y_AXIS + scrW / 2 + mm(24), 0);
        screenGroup.add(scrLabel);
        this.labelSprites.push(scrLabel);

        root.add(screenGroup);

        // 8. 3D 干涉激光光束容器
        this.beamsGroup = new THREE.Group();
        root.add(this.beamsGroup);

        this.syncGeometry();
        this.setCameraPreset('iso');

        this._stopTick = this.stage.onTick(() => this._tickPhotons());
    }

    _createGasCell(showLabels) {
        const THREE = window.THREE;
        const { Y_AXIS } = BENCH_METRICS;
        const g = new THREE.Group();
        const metalMat = new THREE.MeshStandardMaterial({ color: 0x2a3342, metalness: 0.78, roughness: 0.28 });
        const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.28, roughness: 0.05 });

        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(mm(14), mm(14), mm(24), 24), glassMat);
        cyl.rotation.x = Math.PI / 2;
        cyl.position.y = Y_AXIS;
        g.add(cyl);

        [-mm(11), mm(11)].forEach(dz => {
            const cap = new THREE.Mesh(new THREE.TorusGeometry(mm(14), mm(1.6), 10, 24), metalMat);
            cap.position.set(0, Y_AXIS, dz);
            g.add(cap);
        });

        // 顶部充气微阀
        const valve = new THREE.Mesh(new THREE.CylinderGeometry(mm(2.2), mm(2.2), mm(12), 12), metalMat);
        valve.position.set(0, Y_AXIS + mm(18), 0);
        g.add(valve);

        g.add(createTablePostAssembly(Y_AXIS - mm(14)));

        const lbl = createLabelSprite('气室 (20mm)', 'rgba(103, 232, 249, 0.38)', showLabels);
        lbl.position.set(0, Y_AXIS + mm(32), 0);
        g.add(lbl);
        this.labelSprites.push(lbl);

        return g;
    }

    syncGeometry() {
        if (!this.stage.ready) return;
        const THREE = window.THREE;
        const { Y_AXIS } = BENCH_METRICS;
        const { params, view } = this.store;
        const src = MICHELSON_SOURCES[params.sourceId] || MICHELSON_SOURCES.hene;

        // 1. 补偿板与气室显隐
        if (this.compObj) this.compObj.group.visible = params.compensatorOn;
        if (this.gasCellGroup) this.gasCellGroup.visible = params.gasCellOn;

        // 2. 动镜 M₂ 平移台位移（将 ±1.5mm 物理粗调以 6× 放大到 ±9mm 直观机械位移，同时保证在 25.4mm 行程内）
        const visualDisp = mm(params.coarseMm * 6.0);
        if (this.stageObj) this.stageObj.setDisplacement(visualDisp);

        // 3. 动镜 M₂ 俯仰角可视化放大（让 30'' 级微调在 3D 镜架上轻微可见）
        if (this.m2Obj) {
            this.m2Obj.mirrorPivot.rotation.y = (params.tiltXArcsec / 80) * 0.065;
            this.m2Obj.mirrorPivot.rotation.x = -(params.tiltYArcsec / 80) * 0.065;
        }

        // 4. 更新光源 LED 与环境激光补光
        if (this.laserObj && this.laserObj.ledMat) this.laserObj.ledMat.color.setHex(src.hex);
        this.stage.setLaserLight(src.hex, 0.9);

        // 5. 重建双臂 3D 干涉激光束与光子包路径
        while (this.beamsGroup.children.length > 0) {
            const c = this.beamsGroup.children[0];
            this.beamsGroup.remove(c);
            disposeObject(c);
        }
        this.photons = [];

        const pLaserOut = new THREE.Vector3(LASER_X + this.laserObj.localOutputX, Y_AXIS, BS_Z);
        const pBS       = new THREE.Vector3(BS_X, Y_AXIS, BS_Z);
        const pM1       = new THREE.Vector3(BS_X, Y_AXIS, BS_Z - ARM_LEN);
        const pM2       = new THREE.Vector3(BS_X + ARM_LEN + visualDisp, Y_AXIS, BS_Z);
        const pScreen   = new THREE.Vector3(BS_X, Y_AXIS, SCREEN_Z - mm(5));

        const glowScale = this.stage.lightMode === 'dark' ? 1.0 : 0.45;
        const beamR = mm(4.2);

        if (view.showBeamGlow) {
            this.beamsGroup.add(createBeamSegment(pLaserOut, pBS, beamR, src.hex, 0.24 * glowScale));
            this.beamsGroup.add(createBeamSegment(pBS, pM1, beamR * 0.92, src.hex, 0.18 * glowScale));
            this.beamsGroup.add(createBeamSegment(pBS, pM2, beamR * 0.92, src.hex, 0.18 * glowScale));
            this.beamsGroup.add(createBeamSegment(pBS, pScreen, beamR * 1.15, src.hex, 0.22 * glowScale));
        }

        if (view.showRays) {
            const rayMat = new THREE.LineBasicMaterial({ color: src.hex, transparent: true, opacity: 0.72 });
            [
                [pLaserOut, pBS],
                [pBS, pM1],
                [pBS, pM2],
                [pBS, pScreen]
            ].forEach(pts => {
                this.beamsGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), rayMat));
            });

            // 两臂等相位对比光子球（直观展示分束 -> 两臂往返 -> 合束干涉！）
            const pGeo = new THREE.SphereGeometry(mm(2.2), 10, 10);
            const arm1Path = [pLaserOut, pBS, pM1, pBS, pScreen];
            const arm2Path = [pLaserOut, pBS, pM2, pBS, pScreen];

            for (let k = 0; k < 3; k++) {
                const m1Dot = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0x64d2ff }));
                const m2Dot = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0xff9f0a }));
                this.beamsGroup.add(m1Dot);
                this.beamsGroup.add(m2Dot);
                this.photons.push({ mesh: m1Dot, path: arm1Path, t: k / 3 });
                this.photons.push({ mesh: m2Dot, path: arm2Path, t: k / 3 });
            }
        }

        this.syncVisibility();
    }

    markTextureDirty() {
        if (this.screenTex) this.screenTex.needsUpdate = true;
    }

    syncVisibility() {
        const showLabels = this.store.view.showLabels;
        for (let i = 0; i < this.labelSprites.length; i++) {
            this.labelSprites[i].visible = showLabels;
        }
    }

    setCameraPreset(preset) {
        const { Y_AXIS } = BENCH_METRICS;
        if (preset === 'iso') {
            this.stage.setCameraTarget({ theta: 0.42, phi: 1.06, radius: 0.92, center: [-0.04, 0.11, -0.02] });
        } else if (preset === 'top') {
            this.stage.setCameraTarget({ theta: 0.001, phi: 0.14, radius: 0.96, center: [-0.04, 0.10, -0.01] });
        } else if (preset === 'bs') {
            this.stage.setCameraTarget({ theta: 0.65, phi: 1.18, radius: 0.28, center: [BS_X, Y_AXIS, BS_Z] });
        } else if (preset === 'm2') {
            this.stage.setCameraTarget({ theta: 0.55, phi: 1.15, radius: 0.30, center: [BS_X + ARM_LEN, Y_AXIS - 0.02, BS_Z] });
        } else if (preset === 'screen') {
            this.stage.setCameraTarget({ theta: 0.15, phi: 1.38, radius: 0.24, center: [BS_X, Y_AXIS, SCREEN_Z] });
        }
    }

    focusComponent(key) {
        const { Y_AXIS } = BENCH_METRICS;
        const map = {
            table:  { theta: 0.45, phi: 1.08, radius: 2.25, center: [0, -0.14, 0] },
            laser:  { theta: 0.62, phi: 1.22, radius: 0.38, center: [LASER_X - 0.02, Y_AXIS, BS_Z] },
            bs:     { theta: 0.65, phi: 1.18, radius: 0.26, center: [BS_X, Y_AXIS, BS_Z] },
            m1:     { theta: 0.60, phi: 1.20, radius: 0.28, center: [BS_X, Y_AXIS, BS_Z - ARM_LEN] },
            m2:     { theta: 0.55, phi: 1.15, radius: 0.30, center: [BS_X + ARM_LEN, Y_AXIS - 0.02, BS_Z] },
            screen: { theta: 0.15, phi: 1.38, radius: 0.24, center: [BS_X, Y_AXIS, SCREEN_Z] }
        };
        if (map[key]) this.stage.setCameraTarget(map[key]);
    }

    _tickPhotons() {
        const active = this.store.view.animatePhotons && this.store.view.showRays;
        for (let i = 0; i < this.photons.length; i++) {
            const p = this.photons[i];
            p.mesh.visible = active;
            if (!active) continue;
            p.t = (p.t + 0.005) % 1.0;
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
        if (this.screenTex) {
            this.screenTex.dispose();
            this.screenTex = null;
        }
        this.stage.clearExperimentRoot();
        this.labelSprites = [];
        this.photons = [];
    }
}

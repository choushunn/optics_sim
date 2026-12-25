/**
 * 光栅光谱仪与色散测量 3D 二维桌面场景 (1:1 SI 米制 · mountMode: 'table')
 * - 复色准直光源: x = -0.460, z = 0 (mountMode: 'table')
 * - Thorlabs PR01/M 测角转台 + EO 反射式刻划闪耀光栅 (#15-776 / #37-137): x = +0.120, z = 0
 * - 实时多级次彩色 3D 色散光束扇面（0 级白光反射 + ±1/+2 级彩色分叉展开）
 * - Hamamatsu S11639-01 线阵光谱仪接收屏（自动追踪 +1 级色散扇面中心）
 */
import { BENCH_METRICS, mm } from '../../core/catalog.js';
import { createLaserPowerSupply, createPowerCable, createLaserSourceAssembly } from '../../engine/hardware/sources.js';
import { createBeamSegment } from '../../engine/hardware/interferometry.js';
import {
    createRotationStagePR01,
    createReflectiveGratingMount,
    createLinearSpectrometerDetector
} from '../../engine/hardware/spectrometry.js';

export const GRATING_FOCUS_LABELS = Object.freeze({
    table: '隔振平台',
    laser: '复色准直光源',
    grating: '反射闪耀光栅',
    detector: '线阵光谱仪 S11639'
});

const POS = Object.freeze({
    laserX:   -0.460,
    gratingX:  0.120,
    detRadius: 0.235
});

const MAX_DISPERSION_RAYS = 24;

export class GratingScene3D {
    constructor(stage, canvas2D, store) {
        this.stage = stage;
        this.canvas2D = canvas2D;
        this.store = store;

        this.laserObj = null;
        this.stageObj = null;
        this.gratingObj = null;
        this.detectorObj = null;
        this.beamIn = null;
        this.rayPool = [];
        this.labelSprites = [];
    }

    mount() {
        if (!this.stage.ready) return;
        const THREE = window.THREE;
        const { Y_AXIS } = BENCH_METRICS;
        const root = this.stage.experimentRoot;
        const { params, view } = this.store;

        // 1. 复色/多波长准直光源（桌面直装）+ 电源
        this.laserObj = createLaserSourceAssembly({
            lensInch: 1,
            wavelengthHex: 0xf8fafc,
            showLabels: view.showLabels,
            labelText: '复色光源',
            mountMode: 'table'
        });
        this.laserObj.group.position.set(POS.laserX, 0, 0);
        root.add(this.laserObj.group);
        this.labelSprites.push(this.laserObj.labelSprite);

        const psuX = -0.60;
        const psuZ = -0.205;
        const psu = createLaserPowerSupply();
        psu.position.set(psuX, 0, psuZ);
        root.add(psu);
        root.add(createPowerCable(POS.laserX + this.laserObj.localTailX, psuX, psuZ, 0));

        // 2. Thorlabs PR01/M 测角转台 + EO 反射式平面刻划衍射光栅
        this.stageObj = createRotationStagePR01({
            angleDeg: params.incidenceDeg,
            showLabels: view.showLabels,
            labelText: '闪耀光栅'
        });
        this.stageObj.group.position.set(POS.gratingX, 0, 0);
        this.gratingObj = createReflectiveGratingMount();
        this.stageObj.rotorGroup.add(this.gratingObj.group);
        root.add(this.stageObj.group);
        this.labelSprites.push(this.stageObj.labelSprite);

        // 3. Hamamatsu S11639-01 线阵光谱仪接收屏（桌面直装，实时投影 2D 彩色谱线）
        this.detectorObj = createLinearSpectrometerDetector({
            canvas: this.canvas2D.spectrumCanvas,
            showLabels: view.showLabels,
            labelText: '线阵光谱仪 S11639'
        });
        this.detectorObj.group.position.set(-0.08, 0, 0.16);
        root.add(this.detectorObj.group);
        this.labelSprites.push(this.detectorObj.labelSprite);

        // 4. 入射复色白光主光束
        const outX = POS.laserX + this.laserObj.localOutputX;
        this.beamIn = createBeamSegment(
            new THREE.Vector3(outX, Y_AXIS, 0),
            new THREE.Vector3(POS.gratingX, Y_AXIS, 0),
            mm(4.2), 0xf8fafc, 0.24
        );
        root.add(this.beamIn);

        // 5. 预分配 24 条零 GC 彩色色散光束池
        for (let i = 0; i < MAX_DISPERSION_RAYS; i++) {
            const seg = createBeamSegment(
                new THREE.Vector3(POS.gratingX, Y_AXIS, 0),
                new THREE.Vector3(POS.gratingX - 0.2, Y_AXIS, 0.1),
                mm(2.6), 0xffffff, 0.22
            );
            seg.visible = false;
            root.add(seg);
            this.rayPool.push(seg);
        }

        this.setCameraPreset('iso');
    }

    _updateSegment(mesh, p1, p2) {
        const THREE = window.THREE;
        const dir = new THREE.Vector3().subVectors(p2, p1);
        const len = Math.max(0.001, dir.length());
        mesh.position.copy(p1).addScaledVector(dir, 0.5);
        mesh.scale.set(1, len / mesh.geometry.parameters.height, 1);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }

    syncState(res) {
        if (!this.stage.ready) return;
        const THREE = window.THREE;
        const { Y_AXIS } = BENCH_METRICS;
        const { view } = this.store;
        const glowScale = this.stage.lightMode === 'dark' ? 1.0 : 0.48;

        this.stage.setLaserLight(0xe2e8f0, 0.7, [POS.gratingX, Y_AXIS, 0]);
        if (this.stageObj) this.stageObj.setAngle(res.thetaIDeg);

        // 光栅法线世界角 α_n = π - θ_i（法线指向 (-cos θ_i, +sin θ_i)）
        const alphaN = Math.PI - (res.thetaIDeg * Math.PI) / 180;

        // 将线阵光谱仪自动定位到 +1 级色散扇面中心（保证严格留在台面内）
        const detAlpha = alphaN + (res.meanOrder1Deg * Math.PI) / 180;
        const rawDx = POS.gratingX + Math.cos(detAlpha) * POS.detRadius;
        const rawDz = Math.sin(detAlpha) * POS.detRadius;
        const detX = Math.max(-0.22, Math.min(0.56, rawDx));
        const detZ = Math.max(-0.22, Math.min(0.22, rawDz));

        if (this.detectorObj) {
            this.detectorObj.group.position.set(detX, 0, detZ);
            // 接收屏法线 (-X) 正对光栅中心 (POS.gratingX, 0, 0)
            const toGratingX = POS.gratingX - detX;
            const toGratingZ = -detZ;
            this.detectorObj.group.rotation.y = Math.atan2(-toGratingZ, -toGratingX);
            if (this.detectorObj.tex) this.detectorObj.tex.needsUpdate = true;
        }

        if (this.beamIn) {
            this.beamIn.material.opacity = 0.24 * glowScale;
            this.beamIn.visible = view.showBeamGlow;
        }

        const pGrating = new THREE.Vector3(POS.gratingX, Y_AXIS, 0);
        const visibleRays = res.rays.slice(0, MAX_DISPERSION_RAYS);

        for (let i = 0; i < MAX_DISPERSION_RAYS; i++) {
            const seg = this.rayPool[i];
            if (i >= visibleRays.length || !view.showBeamGlow) {
                seg.visible = false;
                continue;
            }
            const ray = visibleRays[i];
            // 0 级仅绘制一条白色零级反射主光束，避免多条重叠发白过曝
            if (ray.order === 0 && ray !== visibleRays.find(r => r.order === 0)) {
                seg.visible = false;
                continue;
            }

            const alphaM = alphaN + ray.thetaMRad;
            const rayLen = ray.order === 1 ? POS.detRadius : 0.21;
            const ex = Math.max(-0.68, Math.min(0.68, POS.gratingX + Math.cos(alphaM) * rayLen));
            const ez = Math.max(-0.26, Math.min(0.26, Math.sin(alphaM) * rayLen));

            this._updateSegment(seg, pGrating, new THREE.Vector3(ex, Y_AXIS, ez));
            seg.material.color.setHex(ray.order === 0 ? 0xf8fafc : ray.hex);
            seg.material.opacity = (0.10 + 0.28 * ray.intensity) * glowScale;
            seg.visible = true;
        }

        for (let i = 0; i < this.labelSprites.length; i++) {
            this.labelSprites[i].visible = view.showLabels;
        }
    }

    setCameraPreset(preset) {
        const { Y_AXIS } = BENCH_METRICS;
        if (preset === 'iso') {
            this.stage.setCameraTarget({ theta: -0.35, phi: 1.04, radius: 1.06, center: [-0.04, 0.11, 0.04] });
        } else if (preset === 'top') {
            this.stage.setCameraTarget({ theta: 0.001, phi: 0.14, radius: 1.15, center: [-0.02, 0.10, 0.04] });
        } else if (preset === 'grating') {
            this.stage.setCameraTarget({ theta: -0.58, phi: 1.12, radius: 0.36, center: [POS.gratingX, Y_AXIS, 0.03] });
        }
    }

    focusComponent(key) {
        const { Y_AXIS } = BENCH_METRICS;
        const map = {
            table:    { theta: -0.45, phi: 1.10, radius: 2.30, center: [0, -0.14, 0] },
            laser:    { theta:  0.65, phi: 1.20, radius: 0.36, center: [POS.laserX, Y_AXIS, 0] },
            grating:  { theta: -0.55, phi: 1.10, radius: 0.34, center: [POS.gratingX, Y_AXIS, 0] },
            detector: { theta: -0.35, phi: 1.04, radius: 0.36, center: [this.detectorObj ? this.detectorObj.group.position.x : 0, Y_AXIS, this.detectorObj ? this.detectorObj.group.position.z : 0.15] }
        };
        if (map[key]) this.stage.setCameraTarget(map[key]);
    }

    destroy() {
        if (this.detectorObj && this.detectorObj.tex) this.detectorObj.tex.dispose();
        this.stage.clearExperimentRoot();
        this.rayPool = [];
        this.labelSprites = [];
    }
}

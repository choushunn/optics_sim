/**
 * 偏振光学与波片调制 3D 光路与实时三维电场矢量波场景 (PolarizationScene3D · 1:1 SI 米制)
 * 沿 Edmund TECHSPEC 燕尾导轨共轴布置：
 * - 光源 (EO #62-717 + #55-577): x = -0.44 m (出光 x = -0.324 m)
 * - 起偏器 P₁ (EO #55-010 360°): x = -0.22 m
 * - 波片 W₁   (EO #55-010 360°): x = -0.04 m
 * - 波片 W₂   (EO #55-010 360°): x = +0.14 m
 * - 检偏器 P₂ (EO #55-010 360°): x = +0.32 m
 * - 功率探头 S120C + 桌面实时数字功率计: x = +0.48 m
 */
import { BENCH_METRICS, WAVELENGTHS, mm } from '../../core/catalog.js';
import { createRailSystem } from '../../engine/hardware/table.js';
import { createLaserPowerSupply, createPowerCable, createLaserSourceAssembly } from '../../engine/hardware/sources.js';
import { createRotaryOpticMount, createPowerSensorAssembly, EFieldWaveSegment } from '../../engine/hardware/polarization.js';
import { createBeamSegment } from '../../engine/hardware/interferometry.js';

export const POL_FOCUS_LABELS = Object.freeze({
    table: '隔振平台',
    laser: '激光光源',
    p1: '起偏器 P₁',
    w1: '波片 W₁',
    w2: '波片 W₂',
    p2: '检偏器 P₂',
    sensor: '功率探头 S120C'
});

const POS = Object.freeze({
    laser: -0.450,
    p1:    -0.215,
    w1:    -0.035,
    w2:     0.145,
    p2:     0.325,
    sensor: 0.485
});

export class PolarizationScene3D {
    constructor(stage, store, onPhaseTick) {
        this.stage = stage;
        this.store = store;
        this.onPhaseTick = onPhaseTick;

        this.rail = null;
        this.laserObj = null;
        this.p1Obj = null;
        this.w1Obj = null;
        this.w2Obj = null;
        this.p2Obj = null;
        this.sensorObj = null;

        this.waveSegments = [];
        this.beamCones = [];
        this.labelSprites = [];
        this._phase = 0;
        this._stopTick = null;
    }

    mount() {
        if (!this.stage.ready) return;
        const THREE = window.THREE;
        const { Y_AXIS } = BENCH_METRICS;
        const root = this.stage.experimentRoot;
        const { params, view } = this.store;
        const wl = WAVELENGTHS[params.wavelength] || WAVELENGTHS.red;

        // 1. Edmund TECHSPEC 燕尾导轨
        this.rail = createRailSystem(4);
        this.rail.updateSpan(POS.laser - mm(155), POS.sensor + mm(75));
        root.add(this.rail.group);

        // 2. 光源与高压电源
        const laser = createLaserSourceAssembly({
            lensInch: 1,
            wavelengthHex: wl.hex,
            showLabels: view.showLabels,
            labelText: '光源'
        });
        laser.group.position.x = POS.laser;
        root.add(laser.group);
        this.laserObj = laser;
        this.labelSprites.push(laser.labelSprite);

        const psuX = -0.60;
        const psuZ = -0.205;
        const psu = createLaserPowerSupply();
        psu.position.set(psuX, 0, psuZ);
        root.add(psu);
        root.add(createPowerCable(POS.laser + laser.localTailX, psuX, psuZ));

        // 3. 四组 EO #55-010 360° 刻度旋转光学镜座
        this.p1Obj = createRotaryOpticMount({ kind: 'polarizer', angleDeg: params.p1Deg, showLabels: view.showLabels, labelText: '起偏器 P₁' });
        this.p1Obj.group.position.x = POS.p1;
        root.add(this.p1Obj.group);
        this.labelSprites.push(this.p1Obj.labelSprite);

        this.w1Obj = createRotaryOpticMount({ kind: 'qwp', angleDeg: params.wp1Deg, showLabels: view.showLabels, labelText: '波片 W₁' });
        this.w1Obj.group.position.x = POS.w1;
        root.add(this.w1Obj.group);
        this.labelSprites.push(this.w1Obj.labelSprite);

        this.w2Obj = createRotaryOpticMount({ kind: 'hwp', angleDeg: params.wp2Deg, showLabels: view.showLabels, labelText: '波片 W₂' });
        this.w2Obj.group.position.x = POS.w2;
        root.add(this.w2Obj.group);
        this.labelSprites.push(this.w2Obj.labelSprite);

        this.p2Obj = createRotaryOpticMount({ kind: 'analyzer', angleDeg: params.p2Deg, showLabels: view.showLabels, labelText: '检偏器 P₂' });
        this.p2Obj.group.position.x = POS.p2;
        root.add(this.p2Obj.group);
        this.labelSprites.push(this.p2Obj.labelSprite);

        // 4. S120C 硅光电二极管光功率探头 + 实时液晶功率计主机
        this.sensorObj = createPowerSensorAssembly({ showLabels: view.showLabels, labelText: '功率计 S120C' });
        this.sensorObj.group.position.x = POS.sensor;
        root.add(this.sensorObj.group);
        this.labelSprites.push(this.sensorObj.labelSprite);

        // 5. 五段零 GC 三维动态电场矢量波 E(x, t)
        const spans = [
            [POS.laser + laser.localOutputX + mm(2), POS.p1 - mm(10)],
            [POS.p1 + mm(10), POS.w1 - mm(10)],
            [POS.w1 + mm(10), POS.w2 - mm(10)],
            [POS.w2 + mm(10), POS.p2 - mm(10)],
            [POS.p2 + mm(10), POS.sensor - mm(3)]
        ];
        this.waveSegments = spans.map(([sx, ex], idx) => {
            const seg = new EFieldWaveSegment({
                startX: sx,
                endX: ex,
                yAxis: Y_AXIS,
                maxAmp: mm(17),
                samples: idx === 0 ? 32 : 48,
                colorHex: wl.hex
            });
            root.add(seg.group);
            return seg;
        });

        // 6. 柔和空气光束包络（与 3D 电场矢量波叠加，不抢主视觉）
        this.beamCones = spans.map(([sx, ex]) => {
            const mesh = createBeamSegment(
                new THREE.Vector3(sx, Y_AXIS, 0),
                new THREE.Vector3(ex, Y_AXIS, 0),
                mm(3.6),
                wl.hex,
                0.10
            );
            root.add(mesh);
            return mesh;
        });

        this.setCameraPreset('iso');

        this._stopTick = this.stage.onTick(() => this._tickWave());
    }

    syncState(result) {
        if (!this.stage.ready) return;
        const { params, view } = this.store;
        const wl = WAVELENGTHS[params.wavelength] || WAVELENGTHS.red;

        // 旋转各刻度镜座
        if (this.p1Obj) this.p1Obj.setAngle(params.p1Deg);
        if (this.w1Obj) {
            this.w1Obj.setAngle(params.wp1Deg);
            this.w1Obj.group.visible = params.wp1Type !== 'none';
            this.w1Obj.opticMat.color.setHex(params.wp1Type === 'qwp' ? 0x38bdf8 : 0xf59e0b);
        }
        if (this.w2Obj) {
            this.w2Obj.setAngle(params.wp2Deg);
            this.w2Obj.group.visible = params.wp2Type !== 'none';
            this.w2Obj.opticMat.color.setHex(params.wp2Type === 'qwp' ? 0x38bdf8 : 0xf59e0b);
        }
        if (this.p2Obj) this.p2Obj.setAngle(params.p2Deg);

        // 更新光源颜色与 3D 功率计读数
        if (this.laserObj && this.laserObj.ledMat) this.laserObj.ledMat.color.setHex(wl.hex);
        this.stage.setLaserLight(wl.hex, 0.3 + 0.7 * result.transmittance);
        if (this.sensorObj) {
            this.sensorObj.updateReadout(result.outputPowerMw, result.transmittance, wl.shortLabel);
        }

        // 更新 5 段三维电场琼斯矢量与光束颜色/亮度
        const glowScale = this.stage.lightMode === 'dark' ? 1.0 : 0.45;
        for (let i = 0; i < this.waveSegments.length; i++) {
            const seg = this.waveSegments[i];
            seg.setColor(wl.hex);
            seg.setJones(result.stages[i]);
            seg.group.visible = view.showEField;
            seg.update(this._phase);

            const cone = this.beamCones[i];
            if (cone && cone.material) {
                cone.material.color.setHex(wl.hex);
                const intensity = i === 4 ? result.transmittance : 1.0;
                cone.material.opacity = (0.02 + 0.11 * Math.sqrt(intensity)) * glowScale;
                cone.visible = view.showBeamGlow;
            }
        }

        for (let i = 0; i < this.labelSprites.length; i++) {
            this.labelSprites[i].visible = view.showLabels;
        }
    }

    _tickWave() {
        if (this.store.view.animateWave) {
            this._phase = (this._phase + 0.085) % (Math.PI * 200);
        }
        if (this.store.view.showEField) {
            for (let i = 0; i < this.waveSegments.length; i++) {
                this.waveSegments[i].update(this._phase);
            }
        }
        if (this.onPhaseTick) this.onPhaseTick(this._phase);
    }

    setCameraPreset(preset) {
        const { Y_AXIS } = BENCH_METRICS;
        if (preset === 'iso') {
            this.stage.setCameraTarget({ theta: -0.40, phi: 1.16, radius: 1.12, center: [0.06, 0.12, 0] });
        } else if (preset === 'side') {
            this.stage.setCameraTarget({ theta: 0.001, phi: 1.48, radius: 1.04, center: [0.06, 0.13, 0] });
        } else if (preset === 'wave') {
            this.stage.setCameraTarget({ theta: -0.62, phi: 1.24, radius: 0.42, center: [0.06, Y_AXIS, 0] });
        } else if (preset === 'top') {
            this.stage.setCameraTarget({ theta: 0.001, phi: 0.14, radius: 1.26, center: [0.05, 0.10, 0] });
        } else if (preset === 'meter') {
            this.stage.setCameraTarget({ theta: -0.45, phi: 0.92, radius: 0.36, center: [POS.sensor - 0.04, 0.08, -0.10] });
        }
    }

    focusComponent(key) {
        const { Y_AXIS } = BENCH_METRICS;
        const map = {
            table:  { theta: -0.45, phi: 1.10, radius: 2.30, center: [0, -0.14, 0] },
            laser:  { theta:  0.65, phi: 1.22, radius: 0.36, center: [POS.laser - 0.02, Y_AXIS, 0] },
            p1:     { theta: -0.70, phi: 1.26, radius: 0.22, center: [POS.p1, Y_AXIS, 0] },
            w1:     { theta: -0.70, phi: 1.26, radius: 0.22, center: [POS.w1, Y_AXIS, 0] },
            w2:     { theta: -0.70, phi: 1.26, radius: 0.22, center: [POS.w2, Y_AXIS, 0] },
            p2:     { theta: -0.70, phi: 1.26, radius: 0.22, center: [POS.p2, Y_AXIS, 0] },
            sensor: { theta: -0.55, phi: 1.02, radius: 0.34, center: [POS.sensor - 0.03, 0.09, -0.09] }
        };
        if (map[key]) this.stage.setCameraTarget(map[key]);
    }

    destroy() {
        if (this._stopTick) {
            this._stopTick();
            this._stopTick = null;
        }
        this.stage.clearExperimentRoot();
        this.waveSegments = [];
        this.beamCones = [];
        this.labelSprites = [];
    }
}

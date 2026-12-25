/**
 * 法布里-珀罗干涉仪 3D 光路场景 (1:1 SI 米制 · 共轴燕尾导轨布局)
 * 导轨跨度 [-0.690, +0.620] m，全部滑块与 4 组压板保持 ≥ 18 mm 净空
 */
import { BENCH_METRICS, mm } from '../../core/catalog.js';
import { createRailSystem } from '../../engine/hardware/table.js';
import { createLaserPowerSupply, createPowerCable, createLaserSourceAssembly } from '../../engine/hardware/sources.js';
import { createLensAssembly, createBeamCone } from '../../engine/hardware/optics.js';
import { createDetectorAssembly } from '../../engine/hardware/detectors.js';
import { createFabryPerotCavity } from '../../engine/hardware/spectrometry.js';
import { createBeamSegment } from '../../engine/hardware/interferometry.js';

export const FP_FOCUS_LABELS = Object.freeze({
    table: '隔振平台',
    laser: '激光光源',
    fp: 'F-P 谐振腔 SA200',
    lens: '成像透镜 f=125mm',
    detector: '干涉环接收屏'
});

const POS = Object.freeze({
    laser:    -0.455,
    fp:       -0.040,
    lens:      0.220,
    detector:  0.460
});

export class FabryPerotScene3D {
    constructor(stage, canvas2D, store) {
        this.stage = stage;
        this.canvas2D = canvas2D;
        this.store = store;

        this.rail = null;
        this.laserObj = null;
        this.fpObj = null;
        this.lensObj = null;
        this.detectorObj = null;

        this.beamIn = null;
        this.beamCavity = null;
        this.beamMid = null;
        this.beamFocus = null;
        this.labelSprites = [];
        this._phase = 0;
        this._stopTick = null;
    }

    mount() {
        if (!this.stage.ready) return;
        const THREE = window.THREE;
        const { Y_AXIS } = BENCH_METRICS;
        const root = this.stage.experimentRoot;
        const { view } = this.store;

        // 1. Edmund TECHSPEC 燕尾导轨（精确避让全部滑块与 4 组压板）
        this.rail = createRailSystem(4);
        this.rail.updateSpan(-0.690, 0.620);
        root.add(this.rail.group);

        // 2. 光源与高压电源
        this.laserObj = createLaserSourceAssembly({
            lensInch: 1,
            wavelengthHex: 0xff3b30,
            showLabels: view.showLabels,
            labelText: '光源'
        });
        this.laserObj.group.position.x = POS.laser;
        root.add(this.laserObj.group);
        this.labelSprites.push(this.laserObj.labelSprite);

        const psuX = -0.60;
        const psuZ = -0.205;
        const psu = createLaserPowerSupply();
        psu.position.set(psuX, 0, psuZ);
        root.add(psu);
        root.add(createPowerCable(POS.laser + this.laserObj.localTailX, psuX, psuZ));

        // 3. Thorlabs SA200 / SA210 扫描法布里-珀罗谐振腔
        this.fpObj = createFabryPerotCavity({ showLabels: view.showLabels, labelText: 'F-P 谐振腔' });
        this.fpObj.group.position.x = POS.fp;
        root.add(this.fpObj.group);
        this.labelSprites.push(this.fpObj.labelSprite);

        // 4. EO #64-561 成像聚焦透镜 (f = 125 mm)
        this.lensObj = createLensAssembly({ lensInch: 1, showLabels: view.showLabels, labelText: '聚焦透镜 L₁' });
        this.lensObj.group.position.x = POS.lens;
        root.add(this.lensObj.group);
        this.labelSprites.push(this.lensObj.labelSprite);

        // 5. 观察靶/探测器接收面（实时投射 2D F-P 锐利干涉环）
        this.detectorObj = createDetectorAssembly({
            canvas: this.canvas2D.ringsCanvas,
            detectorType: 'screen',
            showLabels: view.showLabels,
            labelText: '等倾干涉屏'
        });
        this.detectorObj.group.position.x = POS.detector;
        root.add(this.detectorObj.group);
        this.labelSprites.push(this.detectorObj.labelSprite);

        // 6. 四段相干光束：入射扩束 -> 腔内高能驻波 -> 出射多光束 -> 聚焦至焦面干涉环
        const outX = POS.laser + this.laserObj.localOutputX;
        this.beamIn = createBeamSegment(
            new THREE.Vector3(outX, Y_AXIS, 0),
            new THREE.Vector3(POS.fp - mm(22), Y_AXIS, 0),
            mm(7.5),
            0xff3b30,
            0.16
        );
        root.add(this.beamIn);

        // 腔内多光束共振驻波核心
        this.beamCavity = createBeamSegment(
            new THREE.Vector3(POS.fp - mm(18), Y_AXIS, 0),
            new THREE.Vector3(POS.fp + mm(18), Y_AXIS, 0),
            mm(8.5),
            0xff3b30,
            0.34
        );
        root.add(this.beamCavity);

        this.beamMid = createBeamSegment(
            new THREE.Vector3(POS.fp + mm(22), Y_AXIS, 0),
            new THREE.Vector3(POS.lens - mm(4), Y_AXIS, 0),
            mm(8.5),
            0xff3b30,
            0.14
        );
        root.add(this.beamMid);

        this.beamFocus = createBeamCone(
            POS.lens + mm(4),
            POS.detector - mm(2),
            mm(8.5),
            mm(14.5),
            0xff3b30,
            0.14
        );
        root.add(this.beamFocus);

        this.setCameraPreset('iso');
        this._stopTick = this.stage.onTick(() => this._tick());
    }

    syncState(result) {
        if (!this.stage.ready) return;
        const { params, view } = this.store;
        const hex = result.source.hex;
        const glowScale = this.stage.lightMode === 'dark' ? 1.0 : 0.45;

        if (this.laserObj && this.laserObj.ledMat) this.laserObj.ledMat.color.setHex(hex);
        this.stage.setLaserLight(hex, 0.35 + 0.65 * result.centerTrans, [POS.fp, BENCH_METRICS.Y_AXIS, 0]);

        if (this.fpObj) {
            const normGap = (params.cavityMm - 0.15) / (2.0 - 0.15);
            this.fpObj.setCavityGapNorm(Math.max(0, Math.min(1, normGap)));
            this.fpObj.mirrorMat.opacity = 0.25 + result.reflectivity * 0.55;
        }

        if (this.detectorObj && this.detectorObj.tex) {
            this.detectorObj.tex.needsUpdate = true;
        }

        const beams = [this.beamIn, this.beamCavity, this.beamMid, this.beamFocus];
        beams.forEach((b, idx) => {
            if (!b || !b.material) return;
            b.material.color.setHex(hex);
            b.visible = view.showBeamGlow;
            if (idx === 1) {
                // 腔内驻波亮度随反射率与共振增强
                b.material.opacity = (0.18 + 0.38 * result.reflectivity) * glowScale;
            } else if (idx >= 2) {
                b.material.opacity = (0.06 + 0.14 * Math.sqrt(result.centerTrans)) * glowScale;
            } else {
                b.material.opacity = 0.16 * glowScale;
            }
        });

        for (let i = 0; i < this.labelSprites.length; i++) {
            this.labelSprites[i].visible = view.showLabels;
        }
    }

    _tick() {
        if (this.store.view.animate && this.beamCavity && this.beamCavity.material) {
            this._phase += 0.10;
            const pulse = 0.88 + 0.12 * Math.sin(this._phase);
            this.beamCavity.scale.set(1, pulse, pulse);
        }
    }

    setCameraPreset(preset) {
        const { Y_AXIS } = BENCH_METRICS;
        if (preset === 'iso') {
            this.stage.setCameraTarget({ theta: -0.42, phi: 1.15, radius: 1.15, center: [0.02, 0.12, 0] });
        } else if (preset === 'cavity') {
            this.stage.setCameraTarget({ theta: -0.68, phi: 1.24, radius: 0.32, center: [POS.fp, Y_AXIS, 0] });
        } else if (preset === 'screen') {
            this.stage.setCameraTarget({ theta: -0.95, phi: 1.28, radius: 0.30, center: [POS.detector, Y_AXIS, 0] });
        } else if (preset === 'top') {
            this.stage.setCameraTarget({ theta: 0.001, phi: 0.14, radius: 1.28, center: [0.02, 0.10, 0] });
        }
    }

    focusComponent(key) {
        const { Y_AXIS } = BENCH_METRICS;
        const map = {
            table:    { theta: -0.45, phi: 1.10, radius: 2.30, center: [0, -0.14, 0] },
            laser:    { theta:  0.65, phi: 1.22, radius: 0.36, center: [POS.laser - 0.02, Y_AXIS, 0] },
            fp:       { theta: -0.68, phi: 1.24, radius: 0.30, center: [POS.fp, Y_AXIS, 0] },
            lens:     { theta: -0.68, phi: 1.24, radius: 0.28, center: [POS.lens, Y_AXIS, 0] },
            detector: { theta: -0.95, phi: 1.26, radius: 0.28, center: [POS.detector, Y_AXIS, 0] }
        };
        if (map[key]) this.stage.setCameraTarget(map[key]);
    }

    destroy() {
        if (this._stopTick) {
            this._stopTick();
            this._stopTick = null;
        }
        if (this.detectorObj && this.detectorObj.tex) this.detectorObj.tex.dispose();
        this.stage.clearExperimentRoot();
        this.labelSprites = [];
    }
}

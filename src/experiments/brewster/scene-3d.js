/**
 * 布儒斯特角与菲涅耳反射 3D 二维桌面测角仪场景 (1:1 SI 米制 · mountMode: 'table')
 * - 光源 (EO #62-717 + #55-577): x = -0.500, z = 0
 * - 起偏器 P₁ (EO #55-010, table): x = -0.260, z = 0 (0°=s 偏振, 90°=p 偏振)
 * - 测角转台 (Thorlabs PR01/M) + 光学平板样品: x = +0.020, z = 0
 * - 反射光追踪探测臂 (S120C 探头, 半径 0.210 m, 随 2θ_i 自动旋转追踪反射光)
 */
import { BENCH_METRICS, WAVELENGTHS, mm } from '../../core/catalog.js';
import { createLaserPowerSupply, createPowerCable, createLaserSourceAssembly } from '../../engine/hardware/sources.js';
import { createRotaryOpticMount } from '../../engine/hardware/polarization.js';
import { createTablePostAssembly, createBeamSegment } from '../../engine/hardware/interferometry.js';
import { createRotationStagePR01, createOpticalFlatSample } from '../../engine/hardware/spectrometry.js';
import { createLabelSprite } from '../../engine/textures.js';

export const BREWSTER_FOCUS_LABELS = Object.freeze({
    table: '隔振平台',
    laser: '激光光源',
    polarizer: '起偏器 P₁',
    stage: 'PR01/M 测角转台',
    probe: 'S120C 反射功率探头'
});

const POS = Object.freeze({
    laserX: -0.500,
    polX:   -0.260,
    stageX:  0.020,
    armR:    0.210
});

export class BrewsterScene3D {
    constructor(stage, store) {
        this.stage = stage;
        this.store = store;

        this.laserObj = null;
        this.polObj = null;
        this.stageObj = null;
        this.sampleObj = null;
        this.probeGroup = null;
        this.beamIn = null;
        this.beamPol = null;
        this.beamRefl = null;
        this.beamTrans = null;
        this.labelSprites = [];
    }

    mount() {
        if (!this.stage.ready) return;
        const THREE = window.THREE;
        const { TABLE_TOP_Y, Y_AXIS } = BENCH_METRICS;
        const root = this.stage.experimentRoot;
        const { params, view } = this.store;
        const wl = WAVELENGTHS[params.wavelength] || WAVELENGTHS.red;

        // 1. 桌面直装相干激光光源 + 高压电源
        this.laserObj = createLaserSourceAssembly({
            lensInch: 1,
            wavelengthHex: wl.hex,
            showLabels: view.showLabels,
            labelText: '光源',
            mountMode: 'table'
        });
        this.laserObj.group.position.set(POS.laserX, 0, 0);
        root.add(this.laserObj.group);
        this.labelSprites.push(this.laserObj.labelSprite);

        const psuX = -0.62;
        const psuZ = -0.205;
        const psu = createLaserPowerSupply();
        psu.position.set(psuX, 0, psuZ);
        root.add(psu);
        root.add(createPowerCable(POS.laserX + this.laserObj.localTailX, psuX, psuZ, 0));

        // 2. EO #55-010 360° 起偏器（桌面直装，0° = s 偏振，90° = p 偏振）
        this.polObj = createRotaryOpticMount({
            kind: 'polarizer',
            angleDeg: params.polAngleDeg,
            showLabels: view.showLabels,
            labelText: '起偏器 P₁',
            mountMode: 'table'
        });
        this.polObj.group.position.set(POS.polX, 0, 0);
        root.add(this.polObj.group);
        this.labelSprites.push(this.polObj.labelSprite);

        // 3. Thorlabs PR01/M 测角转台 + EO 光学平板样品
        this.stageObj = createRotationStagePR01({
            angleDeg: params.incidenceDeg,
            showLabels: view.showLabels,
            labelText: '测角台 PR01/M'
        });
        this.stageObj.group.position.set(POS.stageX, 0, 0);
        this.sampleObj = createOpticalFlatSample({ tintHex: 0xbae6fd });
        this.stageObj.rotorGroup.add(this.sampleObj.group);
        root.add(this.stageObj.group);
        this.labelSprites.push(this.stageObj.labelSprite);

        // 4. 反射光追踪探测臂 + S120C 硅光电功率探头（绕转台中心按 2θ_i 自动追踪）
        this.probeGroup = new THREE.Group();
        const blackMat = new THREE.MeshStandardMaterial({ color: 0x151a24, metalness: 0.68, roughness: 0.32 });
        const eoBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.72, roughness: 0.26 });

        const bodyR = mm(15.25);
        const bodyT = mm(12.7);
        const housing = new THREE.Mesh(new THREE.CylinderGeometry(bodyR, bodyR, bodyT, 28), blackMat);
        housing.rotation.z = Math.PI / 2;
        housing.position.set(bodyT / 2, Y_AXIS, 0);
        this.probeGroup.add(housing);

        const rim = new THREE.Mesh(new THREE.TorusGeometry(bodyR + mm(0.2), mm(0.8), 8, 28), eoBlueMat);
        rim.rotation.y = Math.PI / 2;
        rim.position.set(mm(2), Y_AXIS, 0);
        this.probeGroup.add(rim);

        const post = createTablePostAssembly(Y_AXIS - bodyR - mm(2));
        post.position.x = bodyT / 2;
        this.probeGroup.add(post);

        const probeLabel = createLabelSprite('反射功率探头 S120C', 'rgba(191, 90, 242, 0.35)', view.showLabels);
        probeLabel.position.set(bodyT / 2, Y_AXIS + bodyR + mm(24), 0);
        this.probeGroup.add(probeLabel);
        this.labelSprites.push(probeLabel);
        root.add(this.probeGroup);

        // 后方透射光束收集器（光阱 Beam Trap，x = +0.340, z = 0）
        const trapGroup = new THREE.Group();
        const trapBody = new THREE.Mesh(new THREE.CylinderGeometry(mm(16), mm(18), mm(36), 24), blackMat);
        trapBody.rotation.z = Math.PI / 2;
        trapBody.position.set(mm(18), Y_AXIS, 0);
        trapGroup.add(trapBody);
        const trapPost = createTablePostAssembly(Y_AXIS - mm(17));
        trapPost.position.x = mm(18);
        trapGroup.add(trapPost);
        trapGroup.position.set(0.340, 0, 0);
        root.add(trapGroup);

        // 5. 四段光束（入射 -> 起偏后 -> 反射追踪 -> 透射光阱）
        const outX = POS.laserX + this.laserObj.localOutputX;
        this.beamIn = createBeamSegment(
            new THREE.Vector3(outX, Y_AXIS, 0),
            new THREE.Vector3(POS.polX - mm(9), Y_AXIS, 0),
            mm(3.4), wl.hex, 0.22
        );
        root.add(this.beamIn);

        this.beamPol = createBeamSegment(
            new THREE.Vector3(POS.polX + mm(9), Y_AXIS, 0),
            new THREE.Vector3(POS.stageX, Y_AXIS, 0),
            mm(3.4), wl.hex, 0.24
        );
        root.add(this.beamPol);

        this.beamRefl = createBeamSegment(
            new THREE.Vector3(POS.stageX, Y_AXIS, 0),
            new THREE.Vector3(POS.stageX, Y_AXIS, POS.armR),
            mm(3.2), wl.hex, 0.20
        );
        root.add(this.beamRefl);

        this.beamTrans = createBeamSegment(
            new THREE.Vector3(POS.stageX, Y_AXIS, 0),
            new THREE.Vector3(0.340, Y_AXIS, 0),
            mm(3.2), wl.hex, 0.20
        );
        root.add(this.beamTrans);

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
        const { params, view } = this.store;
        const wl = WAVELENGTHS[params.wavelength] || WAVELENGTHS.red;
        const glowScale = this.stage.lightMode === 'dark' ? 1.0 : 0.45;

        if (this.laserObj && this.laserObj.ledMat) this.laserObj.ledMat.color.setHex(wl.hex);
        this.stage.setLaserLight(wl.hex, 0.5 + 0.5 * res.R, [POS.stageX, Y_AXIS, 0]);

        if (this.polObj) this.polObj.setAngle(params.polAngleDeg);
        if (this.stageObj) this.stageObj.setAngle(res.thetaIDeg);
        if (this.sampleObj) this.sampleObj.glassMat.color.setHex(res.material.tintHex);

        // 反射光方向 r = (-cos(2θ_i), 0, +sin(2θ_i))
        const twoTheta = (2 * res.thetaIDeg * Math.PI) / 180;
        const rx = -Math.cos(twoTheta);
        const rz = Math.sin(twoTheta);
        const px = POS.stageX + rx * POS.armR;
        const pz = rz * POS.armR;

        if (this.probeGroup) {
            this.probeGroup.position.set(px, 0, pz);
            // 探头入光口 (-X) 严格正对转台中心 (stageX, 0, 0)
            this.probeGroup.rotation.y = Math.atan2(-rz, rx);
        }

        const pStage = new THREE.Vector3(POS.stageX, Y_AXIS, 0);
        const pProbe = new THREE.Vector3(px, Y_AXIS, pz);
        if (this.beamRefl) {
            this._updateSegment(this.beamRefl, pStage, pProbe);
            this.beamRefl.material.color.setHex(wl.hex);
            // 布儒斯特角 p 偏振时 R -> 0，反射光束几乎完全熄灭！
            this.beamRefl.material.opacity = (res.R < 0.002 ? 0.0 : (0.04 + 0.30 * Math.sqrt(res.R))) * glowScale;
            this.beamRefl.visible = view.showBeamGlow && res.R >= 0.0005;
        }

        if (this.beamTrans) {
            this.beamTrans.material.color.setHex(wl.hex);
            this.beamTrans.material.opacity = (0.04 + 0.24 * Math.sqrt(res.T)) * glowScale;
            this.beamTrans.visible = view.showBeamGlow;
        }

        [this.beamIn, this.beamPol].forEach(b => {
            if (!b) return;
            b.material.color.setHex(wl.hex);
            b.material.opacity = 0.24 * glowScale;
            b.visible = view.showBeamGlow;
        });

        for (let i = 0; i < this.labelSprites.length; i++) {
            this.labelSprites[i].visible = view.showLabels;
        }
    }

    setCameraPreset(preset) {
        const { Y_AXIS } = BENCH_METRICS;
        if (preset === 'iso') {
            this.stage.setCameraTarget({ theta: -0.35, phi: 1.06, radius: 1.05, center: [-0.04, 0.11, 0.04] });
        } else if (preset === 'top') {
            this.stage.setCameraTarget({ theta: 0.001, phi: 0.14, radius: 1.15, center: [-0.04, 0.10, 0.04] });
        } else if (preset === 'stage') {
            this.stage.setCameraTarget({ theta: -0.52, phi: 1.12, radius: 0.38, center: [POS.stageX, Y_AXIS, 0.04] });
        }
    }

    focusComponent(key) {
        const { Y_AXIS } = BENCH_METRICS;
        const map = {
            table:     { theta: -0.45, phi: 1.10, radius: 2.30, center: [0, -0.14, 0] },
            laser:     { theta:  0.65, phi: 1.20, radius: 0.36, center: [POS.laserX, Y_AXIS, 0] },
            polarizer: { theta: -0.68, phi: 1.24, radius: 0.24, center: [POS.polX, Y_AXIS, 0] },
            stage:     { theta: -0.50, phi: 1.10, radius: 0.34, center: [POS.stageX, Y_AXIS, 0] },
            probe:     { theta: -0.40, phi: 1.06, radius: 0.36, center: [this.probeGroup ? this.probeGroup.position.x : POS.stageX, Y_AXIS, this.probeGroup ? this.probeGroup.position.z : 0.18] }
        };
        if (map[key]) this.stage.setCameraTarget(map[key]);
    }

    destroy() {
        this.stage.clearExperimentRoot();
        this.labelSprites = [];
    }
}

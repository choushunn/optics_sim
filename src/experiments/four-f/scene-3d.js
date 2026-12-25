/**
 * 4F 空间滤波 3D 光路装配与衍射光线追踪 (FourFScene3D · 1:1 SI 米制)
 */
import { BENCH_METRICS, WAVELENGTHS, LENS_SPECS, DETECTOR_SPECS, mm } from '../../core/catalog.js';
import { disposeObject } from '../../engine/lab-stage.js';
import { createRailSystem } from '../../engine/hardware/table.js';
import { createLaserPowerSupply, createPowerCable, createLaserSourceAssembly } from '../../engine/hardware/sources.js';
import { createLensAssembly, createOpticalPlane, createBeamCone } from '../../engine/hardware/optics.js';
import { createDetectorAssembly } from '../../engine/hardware/detectors.js';

export const FOCUS_LABELS = Object.freeze({
    table: '隔振平台', rail: '光学导轨', laser: '激光光源',
    object: '物面', lens1: '透镜 L₁', fourier: '频谱架', image: 'CMOS'
});

const LASER_OFFSET = mm(138); // 匹配 EO #62-717 (177.8mm) + #55-577 (107.5mm)，满焦距 f=200mm 时尾端距平台边缘留 13.2mm 净空

export class FourFScene3D {
    constructor(stage, canvases, store) {
        this.stage = stage;
        this.canvases = canvases;
        this.store = store;

        this.rail = null;
        this.psuGroup = null;
        this.hvCableMesh = null;
        this.raysGroup = null;
        this.beamGlowGroup = null;

        this.laserGroup = null;
        this.laserLedMat = null;
        this.laserLocalOutputX = mm(115.5);
        this.laserLocalTailX = -mm(198.8);
        this.meshObject = null;
        this.lensGroup1 = null;
        this.meshFourier = null;
        this.lensGroup2 = null;
        this.meshImage = null;

        this.texObject = null;
        this.texFourier = null;
        this.texImage = null;
        this.irisLeverPivot = null;
        this.labelSprites = [];
        this.photonMeshes = [];

        this._stopTick = null;
    }

    mount() {
        if (!this.stage.ready) return;
        const THREE = window.THREE;
        const root = this.stage.experimentRoot;

        this.rail = createRailSystem(4);
        root.add(this.rail.group);

        this.psuGroup = createLaserPowerSupply();
        this.psuGroup.position.set(-0.52, 0, -0.205);
        root.add(this.psuGroup);

        this.raysGroup = new THREE.Group();
        root.add(this.raysGroup);

        this.beamGlowGroup = new THREE.Group();
        root.add(this.beamGlowGroup);

        this.rebuildHardware();
        this.setCameraPreset('iso');

        this._stopTick = this.stage.onTick(() => this._tickPhotons());
    }

    rebuildHardware() {
        if (!this.stage.ready) return;
        const root = this.stage.experimentRoot;
        const preserve = new Set([this.texObject, this.texFourier, this.texImage].filter(Boolean));

        [this.laserGroup, this.meshObject, this.lensGroup1, this.meshFourier, this.lensGroup2, this.meshImage].forEach(g => {
            if (g) {
                root.remove(g);
                disposeObject(g, preserve);
            }
        });
        if (this.texObject)  { this.texObject.dispose();  this.texObject = null; }
        if (this.texFourier) { this.texFourier.dispose(); this.texFourier = null; }
        if (this.texImage)   { this.texImage.dispose();   this.texImage = null; }

        this.irisLeverPivot = null;
        this.labelSprites = [];

        const { bench, view } = this.store;
        const wlHex = WAVELENGTHS[bench.wavelength].hex;

        const laser = createLaserSourceAssembly({
            lensInch: bench.lensInch,
            wavelengthHex: wlHex,
            showLabels: view.showLabels,
            labelText: '光源'
        });
        this.laserGroup = laser.group;
        this.laserLedMat = laser.ledMat;
        this.laserLocalOutputX = laser.localOutputX;
        this.laserLocalTailX = laser.localTailX;
        this.labelSprites.push(laser.labelSprite);
        root.add(this.laserGroup);

        const objPlane = createOpticalPlane({
            canvas: this.canvases.objCanvas,
            lensInch: bench.lensInch,
            frameColor: 0x30d158,
            labelText: '物面',
            planeType: 'object',
            showLabels: view.showLabels
        });
        this.meshObject = objPlane.group;
        this.texObject = objPlane.tex;
        this.labelSprites.push(objPlane.labelSprite);
        root.add(this.meshObject);

        const l1 = createLensAssembly({ lensInch: bench.lensInch, labelText: 'L₁', showLabels: view.showLabels });
        this.lensGroup1 = l1.group;
        this.labelSprites.push(l1.labelSprite);
        root.add(this.lensGroup1);

        const fourierPlane = createOpticalPlane({
            canvas: this.canvases.fourierCanvas,
            lensInch: bench.lensInch,
            frameColor: 0xff9f0a,
            labelText: '频谱',
            planeType: 'fourier',
            showLabels: view.showLabels
        });
        this.meshFourier = fourierPlane.group;
        this.texFourier = fourierPlane.tex;
        this.irisLeverPivot = fourierPlane.irisLeverPivot;
        this.labelSprites.push(fourierPlane.labelSprite);
        root.add(this.meshFourier);

        const l2 = createLensAssembly({ lensInch: bench.lensInch, labelText: 'L₂', showLabels: view.showLabels });
        this.lensGroup2 = l2.group;
        this.labelSprites.push(l2.labelSprite);
        root.add(this.lensGroup2);

        const det = createDetectorAssembly({
            canvas: this.canvases.imgCanvas,
            detectorType: bench.detectorType,
            showLabels: view.showLabels
        });
        this.meshImage = det.group;
        this.texImage = det.tex;
        this.labelSprites.push(det.labelSprite);
        root.add(this.meshImage);

        this.layoutComponents();
    }

    /**
     * 零硬件重建布局更新：焦距拖动时按真实米制坐标平移器件、伸缩导轨与高压电缆
     */
    layoutComponents() {
        if (!this.stage.ready) return;
        const { TABLE_W } = BENCH_METRICS;
        const f = mm(this.store.bench.focalLength); // 0.075 m ~ 0.200 m
        const z0 = -2 * f;
        const z1 = -1 * f;
        const z2 = 0;
        const z3 =  1 * f;
        const z4 =  2 * f;

        const laserX = z0 - LASER_OFFSET;
        if (this.laserGroup)  this.laserGroup.position.x = laserX;
        if (this.meshObject)  this.meshObject.position.x = z0;
        if (this.lensGroup1)  this.lensGroup1.position.x = z1;
        if (this.meshFourier) this.meshFourier.position.x = z2;
        if (this.lensGroup2)  this.lensGroup2.position.x = z3;
        if (this.meshImage)   this.meshImage.position.x = z4;

        const psuX = Math.max(-TABLE_W / 2 + mm(105), laserX - mm(45));
        const psuZ = -mm(205);
        if (this.psuGroup) this.psuGroup.position.set(psuX, 0, psuZ);

        const root = this.stage.experimentRoot;
        if (this.hvCableMesh) {
            root.remove(this.hvCableMesh);
            disposeObject(this.hvCableMesh);
            this.hvCableMesh = null;
        }
        if (this.laserGroup) {
            this.hvCableMesh = createPowerCable(laserX + this.laserLocalTailX, psuX, psuZ);
            root.add(this.hvCableMesh);
        }

        if (this.rail) {
            this.rail.updateSpan(laserX - mm(160), z4 + mm(135));
        }
    }

    syncIrisLever() {
        if (!this.irisLeverPivot) return;
        const { filter } = this.store;
        this.irisLeverPivot.rotation.x = filter.type === 'rotSlit'
            ? (filter.angle * Math.PI) / 180
            : -0.65 + (filter.radius / 62) * 1.3;
    }

    markTexturesDirty() {
        if (this.texObject)  this.texObject.needsUpdate = true;
        if (this.texFourier) this.texFourier.needsUpdate = true;
        if (this.texImage)   this.texImage.needsUpdate = true;
    }

    syncVisibility() {
        const { view } = this.store;
        if (this.raysGroup) this.raysGroup.visible = view.showRays;
        if (this.beamGlowGroup) this.beamGlowGroup.visible = view.showBeamGlow;
        for (let i = 0; i < this.labelSprites.length; i++) {
            this.labelSprites[i].visible = view.showLabels;
        }
    }

    rebuildRays(filterMask, gridSize) {
        if (!this.stage.ready || !this.raysGroup || !this.beamGlowGroup) return;
        const THREE = window.THREE;
        const { Y_AXIS } = BENCH_METRICS;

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
        this.photonMeshes = [];

        const { bench, view, runtime } = this.store;
        const f = mm(bench.focalLength);
        const spec = LENS_SPECS[bench.lensInch];
        const det = DETECTOR_SPECS[bench.detectorType];

        const z0 = -2 * f;
        const z1 = -1 * f;
        const z2 = 0;
        const z3 =  1 * f;
        const z4 =  2 * f;
        const zLaserOut = (z0 - LASER_OFFSET) + this.laserLocalOutputX;

        const wlColor = WAVELENGTHS[bench.wavelength].hex;
        if (this.laserLedMat) this.laserLedMat.color.setHex(wlColor);
        this.stage.setLaserLight(wlColor, runtime.transmissionRatio);

        const clearR = spec.lensR * 0.91;
        const beamR = spec.beamR;
        const fourierSpotR = bench.lensInch === 2 ? mm(3.6) : mm(2.4);
        const detSpotR = det.isCamera ? Math.min(beamR, mm(det.sensorWmm * 0.65)) : beamR;

        // 丁达尔空气体积光束
        const glowFactor = this.stage.lightMode === 'dark' ? 1.0 : 0.42;
        const postOpacity = Math.max(0.012, 0.088 * Math.pow(runtime.transmissionRatio, 0.55)) * glowFactor;
        this.beamGlowGroup.add(createBeamCone(zLaserOut, z0, beamR * 0.85, beamR, wlColor, 0.095 * glowFactor));
        this.beamGlowGroup.add(createBeamCone(z0, z1, beamR, clearR * 0.84, wlColor, 0.068 * glowFactor));
        this.beamGlowGroup.add(createBeamCone(z1, z2, clearR * 0.84, fourierSpotR, wlColor, 0.095 * glowFactor));
        this.beamGlowGroup.add(createBeamCone(z2, z3, fourierSpotR, clearR * 0.84, wlColor, postOpacity));
        this.beamGlowGroup.add(createBeamCone(z3, z4, clearR * 0.84, detSpotR, wlColor, postOpacity * 0.92));
        this.beamGlowGroup.visible = view.showBeamGlow;

        // 准直入射束
        const beamOffsets = [
            { dy: 0, dz: 0 },
            { dy: beamR, dz: 0 }, { dy: -beamR, dz: 0 },
            { dy: 0, dz: beamR }, { dy: 0, dz: -beamR }
        ];
        const colMat = new THREE.LineBasicMaterial({ color: wlColor, transparent: true, opacity: 0.52 });
        beamOffsets.forEach(off => {
            const pts = [
                new THREE.Vector3(zLaserOut, Y_AXIS + off.dy * 0.82, off.dz * 0.82),
                new THREE.Vector3(z0, Y_AXIS + off.dy, off.dz)
            ];
            this.raysGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), colMat));
        });

        // 多级衍射光线追踪
        const halfWin = spec.planeWin * 0.5;
        const fSpread = halfWin * 0.84;
        const highFreqOff = mm(14.5); // 大衍射角高频示例光：Ø1" 镜框截断，Ø2" 顺利通过
        const rayConfigs = [
            { y0:  beamR * 0.85, z0p: 0,             fy:  0.0,            fz:  0.0            },
            { y0: -beamR * 0.85, z0p: 0,             fy:  0.0,            fz:  0.0            },
            { y0:  0,            z0p:  beamR * 0.85, fy:  0.0,            fz:  0.0            },
            { y0:  0,            z0p: -beamR * 0.85, fy:  0.0,            fz:  0.0            },
            { y0:  beamR * 0.45, z0p: 0,             fy:  fSpread * 0.62, fz:  0.0            },
            { y0: -beamR * 0.45, z0p: 0,             fy: -fSpread * 0.62, fz:  0.0            },
            { y0:  0,            z0p:  beamR * 0.45, fy:  0.0,            fz:  fSpread * 0.62 },
            { y0:  0,            z0p: -beamR * 0.45, fy:  0.0,            fz: -fSpread * 0.62 },
            { y0:  mm(3.5),      z0p:  mm(3.5),      fy:  highFreqOff,    fz:  highFreqOff    },
            { y0: -mm(3.5),      z0p: -mm(3.5),      fy: -highFreqOff,    fz: -highFreqOff    }
        ];

        const photonGeo = new THREE.SphereGeometry(mm(1.6), 8, 8);
        rayConfigs.forEach((rc, idx) => {
            const p0 = new THREE.Vector3(z0, Y_AXIS + rc.y0, rc.z0p);
            const y1Raw = rc.y0 + rc.fy;
            const z1Raw = rc.z0p + rc.fz;
            const rAtLens1 = Math.hypot(y1Raw, z1Raw);

            if (bench.enableLensAperture && rAtLens1 > clearR) {
                const clampScale = clearR / rAtLens1;
                const pClip = new THREE.Vector3(z1, Y_AXIS + y1Raw * clampScale, z1Raw * clampScale);
                const clipMat = new THREE.LineBasicMaterial({ color: 0xff9f0a, transparent: true, opacity: 0.40 });
                this.raysGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p0, pClip]), clipMat));
                const clipDot = new THREE.Mesh(
                    new THREE.SphereGeometry(mm(1.8), 8, 8),
                    new THREE.MeshBasicMaterial({ color: 0xff9f0a })
                );
                clipDot.position.copy(pClip);
                this.raysGroup.add(clipDot);
                return;
            }

            const pxU = Math.max(0, Math.min(gridSize - 1, Math.round(gridSize / 2 + (rc.fz / halfWin) * (gridSize / 2))));
            const pxV = Math.max(0, Math.min(gridSize - 1, Math.round(gridSize / 2 - (rc.fy / halfWin) * (gridSize / 2))));
            const passes = filterMask[pxV * gridSize + pxU] > 0.5;

            const p1 = new THREE.Vector3(z1, Y_AXIS + y1Raw, z1Raw);
            const p2 = new THREE.Vector3(z2, Y_AXIS + rc.fy, rc.fz);

            const preMat = new THREE.LineBasicMaterial({
                color: passes ? wlColor : 0xff453a,
                transparent: true,
                opacity: passes ? 0.68 : 0.34
            });
            this.raysGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p0, p1, p2]), preMat));

            if (passes) {
                const y3 = Math.max(-clearR, Math.min(clearR, rc.fy - rc.y0));
                const z3p = Math.max(-clearR, Math.min(clearR, rc.fz - rc.z0p));
                const p3 = new THREE.Vector3(z3, Y_AXIS + y3, z3p);
                const p4 = new THREE.Vector3(z4, Y_AXIS - rc.y0, -rc.z0p);

                const postMat = new THREE.LineBasicMaterial({ color: wlColor, transparent: true, opacity: 0.74 });
                this.raysGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p2, p3, p4]), postMat));

                const pMesh = new THREE.Mesh(photonGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
                this.raysGroup.add(pMesh);
                this.photonMeshes.push({ mesh: pMesh, path: [p0, p1, p2, p3, p4], t: (idx * 0.13) % 1.0 });
            } else {
                const stopDot = new THREE.Mesh(
                    new THREE.SphereGeometry(mm(2.0), 10, 10),
                    new THREE.MeshBasicMaterial({ color: 0xff453a })
                );
                stopDot.position.copy(p2);
                this.raysGroup.add(stopDot);
            }
        });

        this.raysGroup.visible = view.showRays;
    }

    setCameraPreset(preset) {
        const { Y_AXIS } = BENCH_METRICS;
        if (preset === 'iso') {
            this.stage.setCameraTarget({ theta: -0.38, phi: 1.15, radius: 1.24, center: [0.05, 0.10, 0] });
        } else if (preset === 'top') {
            this.stage.setCameraTarget({ theta: 0.001, phi: 0.14, radius: 1.38, center: [0.04, 0.10, 0] });
        } else if (preset === 'side') {
            this.stage.setCameraTarget({ theta: 0.001, phi: 1.48, radius: 1.18, center: [0.04, 0.12, 0] });
        } else if (preset === 'fourier') {
            this.stage.setCameraTarget({ theta: -0.82, phi: 1.26, radius: 0.24, center: [0, Y_AXIS, 0] });
        }
    }

    focusComponent(compKey) {
        const { Y_AXIS } = BENCH_METRICS;
        const f = mm(this.store.bench.focalLength);
        const z0 = -2 * f;
        const z1 = -1 * f;
        const z4 =  2 * f;

        const targets = {
            table:   { theta: -0.45, phi: 1.10, radius: 2.35, center: [0, -0.14, 0] },
            laser:   { theta:  0.65, phi: 1.22, radius: 0.34, center: [z0 - 0.14, Y_AXIS, -0.01] },
            object:  { theta:  0.80, phi: 1.28, radius: 0.20, center: [z0, Y_AXIS, 0] },
            lens1:   { theta:  0.72, phi: 1.26, radius: 0.20, center: [z1, Y_AXIS, 0] },
            fourier: { theta: -0.82, phi: 1.26, radius: 0.22, center: [0, Y_AXIS + 0.004, 0.004] },
            image:   { theta: -0.78, phi: 1.28, radius: 0.18, center: [z4 + 0.014, Y_AXIS, 0] },
            rail:    { theta:  0.45, phi: 1.32, radius: 0.34, center: [z1 / 2, 0.03, 0.01] }
        };
        if (targets[compKey]) {
            this.stage.setCameraTarget(targets[compKey]);
        }
    }

    _tickPhotons() {
        const showPhotons = this.store.view.animatePhotons && this.store.view.showRays;
        for (let i = 0; i < this.photonMeshes.length; i++) {
            const pm = this.photonMeshes[i];
            pm.mesh.visible = showPhotons;
            if (showPhotons) {
                pm.t = (pm.t + 0.0055) % 1.0;
                const segCount = pm.path.length - 1;
                const scaled = pm.t * segCount;
                const segIdx = Math.min(segCount - 1, Math.floor(scaled));
                pm.mesh.position.lerpVectors(pm.path[segIdx], pm.path[segIdx + 1], scaled - segIdx);
            }
        }
    }

    destroy() {
        if (this._stopTick) {
            this._stopTick();
            this._stopTick = null;
        }
        this.stage.clearExperimentRoot();
        this.texObject = this.texFourier = this.texImage = null;
        this.labelSprites = [];
        this.photonMeshes = [];
    }
}

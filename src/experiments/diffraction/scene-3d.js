/**
 * 菲涅耳—夫琅禾费自由空间衍射 3D 导轨装配 (DiffractionScene3D · 1:1 SI 米制)
 * - 激光源 (EO #62-717 + #55-577): x = -0.440 m (出光 x = -0.324 m)
 * - 衍射孔径架 (EO #64-561): x = -0.240 m
 * - 可滑动观察屏 / CMOS 探测器: x = -0.240 m + z (z ∈ [2, 500] mm -> 1:1 真实滑移！)
 */
import { BENCH_METRICS, WAVELENGTHS, mm } from '../../core/catalog.js';
import { disposeObject } from '../../engine/lab-stage.js';
import { createRailSystem } from '../../engine/hardware/table.js';
import { createLaserPowerSupply, createPowerCable, createLaserSourceAssembly } from '../../engine/hardware/sources.js';
import { createOpticalPlane, createBeamCone } from '../../engine/hardware/optics.js';

export const DIFF_FOCUS_LABELS = Object.freeze({
    table: '隔振平台',
    laser: '激光光源',
    aperture: '衍射孔径 z=0',
    screen: '滑动接收屏'
});

const LASER_X = -0.440;
const APERTURE_X = -0.240;

export class DiffractionScene3D {
    constructor(stage, canvases, store) {
        this.stage = stage;
        this.canvases = canvases;
        this.store = store;

        this.rail = null;
        this.laserObj = null;
        this.apPlane = null;
        this.detPlane = null;
        this.beamsGroup = null;
        this.labelSprites = [];
        this.photons = [];
        this._stopTick = null;
    }

    mount() {
        if (!this.stage.ready) return;
        const THREE = window.THREE;
        const root = this.stage.experimentRoot;
        const { params, view } = this.store;
        const wl = WAVELENGTHS[params.wavelength] || WAVELENGTHS.red;

        this.rail = createRailSystem(4);
        this.rail.updateSpan(LASER_X - mm(155), APERTURE_X + mm(560));
        root.add(this.rail.group);

        const laser = createLaserSourceAssembly({
            lensInch: 1,
            wavelengthHex: wl.hex,
            showLabels: view.showLabels,
            labelText: '光源'
        });
        laser.group.position.x = LASER_X;
        root.add(laser.group);
        this.laserObj = laser;
        this.labelSprites.push(laser.labelSprite);

        const psuX = -0.60;
        const psuZ = -0.205;
        const psu = createLaserPowerSupply();
        psu.position.set(psuX, 0, psuZ);
        root.add(psu);
        root.add(createPowerCable(LASER_X + laser.localTailX, psuX, psuZ));

        // 衍射孔径支架 (z = 0)
        this.apPlane = createOpticalPlane({
            canvas: this.canvases.apertureCanvas,
            lensInch: 1,
            frameColor: 0x30d158,
            labelText: '衍射屏 z=0',
            planeType: 'object',
            showLabels: view.showLabels
        });
        this.apPlane.group.position.x = APERTURE_X;
        root.add(this.apPlane.group);
        this.labelSprites.push(this.apPlane.labelSprite);

        // 自由滑动的 Ø2" 衍射接收屏 (z = distanceMm，严格 1:1 真实米制位移！)
        this.detPlane = createOpticalPlane({
            canvas: this.canvases.patternCanvas,
            lensInch: 2,
            frameColor: 0xbf5af2,
            labelText: '接收屏 z',
            planeType: 'object',
            showLabels: view.showLabels
        });
        root.add(this.detPlane.group);
        this.labelSprites.push(this.detPlane.labelSprite);

        this.beamsGroup = new THREE.Group();
        root.add(this.beamsGroup);

        this.syncGeometry();
        this.setCameraPreset('iso');

        this._stopTick = this.stage.onTick(() => this._tickPhotons());
    }

    syncGeometry() {
        if (!this.stage.ready) return;
        const THREE = window.THREE;
        const { Y_AXIS } = BENCH_METRICS;
        const { params, view } = this.store;
        const wl = WAVELENGTHS[params.wavelength] || WAVELENGTHS.red;

        // 1:1 SI 真实传播距离滑移 (最小视觉间距保留 24 mm 防止两镜座实体穿模)
        const screenX = APERTURE_X + Math.max(mm(24), mm(params.distanceMm));
        if (this.detPlane) this.detPlane.group.position.x = screenX;

        if (this.laserObj && this.laserObj.ledMat) this.laserObj.ledMat.color.setHex(wl.hex);
        this.stage.setLaserLight(wl.hex, 0.9);

        while (this.beamsGroup.children.length > 0) {
            const c = this.beamsGroup.children[0];
            this.beamsGroup.remove(c);
            disposeObject(c);
        }
        this.photons = [];

        const zLaserOut = LASER_X + this.laserObj.localOutputX;
        const glowFactor = this.stage.lightMode === 'dark' ? 1.0 : 0.42;

        // 衍射角随距离与波长物理展宽
        const spreadR = Math.min(mm(22), mm(5.5) + mm(params.distanceMm) * 0.038 * (wl.nm / 632.8));

        if (view.showBeamGlow) {
            this.beamsGroup.add(createBeamCone(zLaserOut, APERTURE_X, mm(7.0), mm(7.5), wl.hex, 0.10 * glowFactor));
            this.beamsGroup.add(createBeamCone(APERTURE_X, screenX, mm(4.2), spreadR, wl.hex, 0.085 * glowFactor));
        }

        if (view.showRays) {
            const rayMat = new THREE.LineBasicMaterial({ color: wl.hex, transparent: true, opacity: 0.60 });
            const fanAngles = [
                [0, 0],
                [1, 0], [-1, 0], [0, 1], [0, -1],
                [0.7, 0.7], [-0.7, -0.7]
            ];
            const pGeo = new THREE.SphereGeometry(mm(1.6), 8, 8);
            fanAngles.forEach(([sy, sz], idx) => {
                const p0 = new THREE.Vector3(zLaserOut, Y_AXIS + sy * mm(3.5), sz * mm(3.5));
                const p1 = new THREE.Vector3(APERTURE_X, Y_AXIS + sy * mm(3.5), sz * mm(3.5));
                const p2 = new THREE.Vector3(screenX, Y_AXIS + sy * spreadR * 0.92, sz * spreadR * 0.92);
                this.beamsGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p0, p1, p2]), rayMat));

                const dot = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
                this.beamsGroup.add(dot);
                this.photons.push({ mesh: dot, path: [p0, p1, p2], t: (idx * 0.14) % 1.0 });
            });
        }

        for (let i = 0; i < this.labelSprites.length; i++) {
            this.labelSprites[i].visible = view.showLabels;
        }
    }

    markTexturesDirty() {
        if (this.apPlane && this.apPlane.tex) this.apPlane.tex.needsUpdate = true;
        if (this.detPlane && this.detPlane.tex) this.detPlane.tex.needsUpdate = true;
    }

    setCameraPreset(preset) {
        const { Y_AXIS } = BENCH_METRICS;
        const screenX = APERTURE_X + Math.max(mm(24), mm(this.store.params.distanceMm));
        if (preset === 'iso') {
            this.stage.setCameraTarget({ theta: -0.38, phi: 1.15, radius: 1.18, center: [0.0, 0.11, 0] });
        } else if (preset === 'top') {
            this.stage.setCameraTarget({ theta: 0.001, phi: 0.14, radius: 1.32, center: [0.0, 0.10, 0] });
        } else if (preset === 'side') {
            this.stage.setCameraTarget({ theta: 0.001, phi: 1.48, radius: 1.12, center: [0.0, 0.12, 0] });
        } else if (preset === 'screen') {
            this.stage.setCameraTarget({ theta: -0.78, phi: 1.25, radius: 0.24, center: [screenX, Y_AXIS, 0] });
        }
    }

    focusComponent(key) {
        const { Y_AXIS } = BENCH_METRICS;
        const screenX = APERTURE_X + Math.max(mm(24), mm(this.store.params.distanceMm));
        const map = {
            table:    { theta: -0.45, phi: 1.10, radius: 2.30, center: [0, -0.14, 0] },
            laser:    { theta:  0.65, phi: 1.22, radius: 0.36, center: [LASER_X, Y_AXIS, 0] },
            aperture: { theta:  0.76, phi: 1.26, radius: 0.22, center: [APERTURE_X, Y_AXIS, 0] },
            screen:   { theta: -0.78, phi: 1.25, radius: 0.24, center: [screenX, Y_AXIS, 0] }
        };
        if (map[key]) this.stage.setCameraTarget(map[key]);
    }

    _tickPhotons() {
        const active = this.store.view.animatePhotons && this.store.view.showRays;
        for (let i = 0; i < this.photons.length; i++) {
            const p = this.photons[i];
            p.mesh.visible = active;
            if (!active) continue;
            p.t = (p.t + 0.006) % 1.0;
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
        if (this.apPlane && this.apPlane.tex) this.apPlane.tex.dispose();
        if (this.detPlane && this.detPlane.tex) this.detPlane.tex.dispose();
        this.stage.clearExperimentRoot();
        this.labelSprites = [];
        this.photons = [];
    }
}

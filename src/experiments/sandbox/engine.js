/**
 * 自由光路搭建沙盒纯物理与状态管理引擎 (零 DOM / 零 Three.js)
 * 聚合根 OpticalBench：管理器件增删改查、预设光路加载与非序列几何光线追迹
 */
import { OPTICAL_GLASSES, refractiveIndex, abbeNumber } from '../../core/materials.js';
import { traceOpticalBench } from '../../core/raytracer.js';

export const SANDBOX_CATALOG = Object.freeze([
    {
        type: 'emitter',
        label: '激光 / 白光光源',
        short: '光源',
        vendor: 'EO #62-717 / Thorlabs CPS532 / SLS201L',
        specText: '0.8–4.5 mW Class 3R 单色激光 / 宽带白光准直源',
        defaults: {
            name: '激光光源',
            spectrumMode: 'white',
            wavelengthNm: 532,
            beamWidthMm: 6.0,
            rayCount: 5,
            outputOffsetMm: 116
        }
    },
    {
        type: 'lens',
        label: '光学透镜',
        short: '透镜',
        vendor: 'EO #49-858 / #64-561',
        specText: 'Ø25.4mm 球面透镜 (Sellmeier 色散)',
        defaults: {
            name: '平凸透镜',
            shape: 'plano-convex',
            focalLengthMm: 120,
            diameterMm: 25.4,
            centerThicknessMm: 4.8,
            material: 'nbk7'
        }
    },
    {
        type: 'prism',
        label: '60° 等边色散棱镜',
        short: '棱镜',
        vendor: 'EO #47-282 (N-SF11)',
        specText: '25×25mm 60° 等边棱镜 (高色散)',
        defaults: {
            name: '等边棱镜',
            sideMm: 25.0,
            material: 'nsf11'
        }
    },
    {
        type: 'mirror',
        label: '平面反射镜',
        short: '反射镜',
        vendor: 'EO #85-695 + #43-409',
        specText: 'Ø25.4mm 宽带高反介质镜 (R=99%)',
        defaults: {
            name: '平面反射镜',
            diameterMm: 25.4,
            reflectivity: 0.99
        }
    },
    {
        type: 'beamsplitter',
        label: '50:50 分束立方',
        short: '分束镜',
        vendor: 'EO #49-005',
        specText: '25.4mm 非偏振分束立方 (50:50)',
        defaults: {
            name: '分束立方',
            sizeMm: 25.4,
            splitRatio: 0.5
        }
    },
    {
        type: 'aperture',
        label: '可调虹膜光阑',
        short: '光阑',
        vendor: 'Thorlabs ID25/M',
        specText: 'Ø1–25mm 精密可调通光孔径',
        defaults: {
            name: '虹膜光阑',
            clearApertureMm: 10.0
        }
    },
    {
        type: 'detector',
        label: 'CCD 像面探测器',
        short: '探测器',
        vendor: 'FLIR IMX264 / #58-509',
        specText: '像面光斑剖面 & 点列图 RMS 统计',
        defaults: {
            name: 'CCD 探测器',
            diameterMm: 36.0
        }
    }
]);

export const SANDBOX_PRESETS = Object.freeze({
    prismDispersion: {
        id: 'prismDispersion',
        label: '棱镜白光色散',
        components: [
            { id: 'src-1', type: 'emitter', name: '白光复色光源', xMm: -425, zMm: -50, yawDeg: 0, spectrumMode: 'white', wavelengthNm: 532, beamWidthMm: 4.0, rayCount: 3, outputOffsetMm: 116 },
            { id: 'lens-1', type: 'lens', name: '会聚透镜 L1', xMm: -225, zMm: -50, yawDeg: 0, shape: 'plano-convex', focalLengthMm: 220, diameterMm: 25.4, centerThicknessMm: 4.5, material: 'nbk7' },
            { id: 'prism-1', type: 'prism', name: 'N-SF11 等边棱镜', xMm: -50, zMm: -50, yawDeg: -26, sideMm: 25.0, material: 'nsf11' },
            { id: 'det-1', type: 'detector', name: 'CCD 色散像面', xMm: 25, zMm: 150, yawDeg: -72, diameterMm: 76.0 }
        ]
    },
    lensFocus: {
        id: 'lensFocus',
        label: '双透镜聚焦扩束',
        components: [
            { id: 'src-1', type: 'emitter', name: '532nm 绿光激光', xMm: -450, zMm: 0, yawDeg: 0, spectrumMode: 'mono', wavelengthNm: 532, beamWidthMm: 12.0, rayCount: 11, outputOffsetMm: 116 },
            { id: 'lens-1', type: 'lens', name: '平凸透镜 L1 (f=100)', xMm: -200, zMm: 0, yawDeg: 0, shape: 'plano-convex', focalLengthMm: 100, diameterMm: 25.4, centerThicknessMm: 4.8, material: 'nbk7' },
            { id: 'lens-2', type: 'lens', name: '双凸透镜 L2 (f=150)', xMm: 50, zMm: 0, yawDeg: 0, shape: 'biconvex', focalLengthMm: 150, diameterMm: 25.4, centerThicknessMm: 4.5, material: 'nbk7' },
            { id: 'det-1', type: 'detector', name: 'CCD 观测靶面', xMm: 275, zMm: 0, yawDeg: 0, diameterMm: 36.0 }
        ]
    },
    dualArm: {
        id: 'dualArm',
        label: '分束双臂反射',
        components: [
            { id: 'src-1', type: 'emitter', name: '633nm He-Ne 激光', xMm: -425, zMm: 0, yawDeg: 0, spectrumMode: 'mono', wavelengthNm: 632.8, beamWidthMm: 8.0, rayCount: 7, outputOffsetMm: 116 },
            { id: 'bs-1', type: 'beamsplitter', name: '50:50 分束立方', xMm: -75, zMm: 0, yawDeg: 0, sizeMm: 25.4, splitRatio: 0.5 },
            { id: 'mir-1', type: 'mirror', name: '偏折反射镜 M1', xMm: 150, zMm: 0, yawDeg: 45, diameterMm: 25.4, reflectivity: 0.99 },
            { id: 'det-1', type: 'detector', name: '透射臂探测器 D1', xMm: 150, zMm: 175, yawDeg: 90, diameterMm: 36.0 },
            { id: 'det-2', type: 'detector', name: '反射臂探测器 D2', xMm: -75, zMm: 175, yawDeg: 90, diameterMm: 36.0 }
        ]
    }
});

export class SandboxEngine {
    constructor() {
        this.components = [];
        this.selectedId = null;
        this.snapMm = 25; // 默认 M6 标准 25 mm 孔距吸附
        this._idCounter = 10;
    }

    loadPreset(presetKey) {
        const preset = SANDBOX_PRESETS[presetKey] || SANDBOX_PRESETS.prismDispersion;
        this.components = preset.components.map(c => ({ ...c }));
        this.selectedId = this.components[2]?.id || this.components[0]?.id || null;
        return preset;
    }

    addComponent(type) {
        const meta = SANDBOX_CATALOG.find(item => item.type === type);
        if (!meta) return null;
        this._idCounter++;
        const id = `${type}-${this._idCounter}`;
        // 放置在台面中心略偏空位（按 M6 25mm 对齐）
        const offset = ((this._idCounter % 5) - 2) * 25;
        const comp = {
            id,
            type,
            xMm: offset,
            zMm: ((this._idCounter % 3) - 1) * 50,
            yawDeg: 0,
            ...meta.defaults,
            name: `${meta.defaults.name} ${this._idCounter - 10}`
        };
        this.components.push(comp);
        this.selectedId = id;
        return comp;
    }

    removeComponent(id) {
        const idx = this.components.findIndex(c => c.id === id);
        if (idx === -1) return false;
        this.components.splice(idx, 1);
        if (this.selectedId === id) {
            this.selectedId = this.components[0]?.id || null;
        }
        return true;
    }

    duplicateComponent(id) {
        const src = this.components.find(c => c.id === id);
        if (!src) return null;
        this._idCounter++;
        const copy = {
            ...src,
            id: `${src.type}-${this._idCounter}`,
            name: `${src.name.replace(/\s+\d+$/, '')} ${this._idCounter - 10}`,
            xMm: Math.min(625, src.xMm + (this.snapMm || 25)),
            zMm: Math.min(225, src.zMm + (this.snapMm || 25))
        };
        this.components.push(copy);
        this.selectedId = copy.id;
        return copy;
    }

    getSelected() {
        return this.components.find(c => c.id === this.selectedId) || null;
    }

    updateComponent(id, patch) {
        const comp = this.components.find(c => c.id === id);
        if (!comp) return null;
        Object.assign(comp, patch);
        comp.xMm = Math.max(-650, Math.min(650, Number(comp.xMm) || 0));
        comp.zMm = Math.max(-240, Math.min(240, Number(comp.zMm) || 0));
        comp.yawDeg = ((Number(comp.yawDeg) || 0) % 360 + 540) % 360 - 180;
        return comp;
    }

    evaluate() {
        const trace = traceOpticalBench({
            components: this.components,
            simConfig: { maxDepth: 10 }
        });

        // 选出主探测器（优先当前选中的探测器，否则命中数最多的探测器）
        const detectors = this.components.filter(c => c.type === 'detector');
        let activeDetector = detectors.find(d => d.id === this.selectedId) || null;
        if (!activeDetector && detectors.length > 0) {
            activeDetector = detectors.reduce((best, cur) => {
                const bh = trace.detectorStats[best.id]?.hitCount || 0;
                const ch = trace.detectorStats[cur.id]?.hitCount || 0;
                return ch > bh ? cur : best;
            }, detectors[0]);
        }

        const primaryStats = activeDetector ? trace.detectorStats[activeDetector.id] : null;
        return {
            trace,
            activeDetector,
            primaryStats,
            glassInfo: OPTICAL_GLASSES,
            refractiveIndex,
            abbeNumber
        };
    }
}

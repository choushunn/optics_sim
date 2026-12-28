/**
 * 自由光路搭建沙盒纯物理与状态管理引擎 (零 DOM / 零 Three.js)
 * 聚合根 SandboxEngine：管理 13 类真实厂商标准器件、6 组典型预设与非序列几何光线追迹
 */
import { OPTICAL_GLASSES, refractiveIndex, abbeNumber } from '../../core/materials.js';
import { traceOpticalBench } from '../../core/raytracer.js';

export const SANDBOX_CATALOG = Object.freeze([
    {
        type: 'emitter',
        group: '光源与调制',
        label: '激光 / 白光光源',
        short: '光源',
        vendor: 'EO #62-717 / CPS532 / SLS201L',
        specText: '单色(405–780nm)/RGB/白光 · 准直/点源/会聚 · 可调偏振角',
        defaults: {
            name: '激光光源',
            spectrumMode: 'white',
            wavelengthNm: 532,
            beamType: 'collimated',
            beamWidthMm: 6.0,
            divergenceDeg: 12.0,
            polAngleDeg: 0,
            rayCount: 5,
            outputOffsetMm: 116
        }
    },
    {
        type: 'lens',
        group: '透镜与平板',
        label: '球面光学透镜',
        short: '球面透镜',
        vendor: 'EO #49-858 / #64-561',
        specText: '平凸/双凸/平凹/双凹/弯月 · Ø12.7–50.8mm · 6种玻璃材料',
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
        type: 'plate',
        group: '透镜与平板',
        label: '平行平板窗口',
        short: '平行平板',
        vendor: 'EO #48-921',
        specText: '光学平行玻璃板 · 侧向光束位移与色散分析',
        defaults: {
            name: '平行平板',
            thicknessMm: 12.0,
            widthMm: 32.0,
            material: 'nbk7'
        }
    },
    {
        type: 'prism',
        group: '棱镜与光栅',
        label: '色散三角棱镜',
        short: '三角棱镜',
        vendor: 'EO #47-282 (N-SF11)',
        specText: '可调顶角 30°–90° 与边长 · 高色散光谱展开',
        defaults: {
            name: '色散棱镜',
            sideMm: 25.0,
            apexDeg: 60.0,
            material: 'nsf11'
        }
    },
    {
        type: 'right-prism',
        group: '棱镜与光栅',
        label: '90° 直角全反棱镜',
        short: '直角棱镜',
        vendor: 'EO #32-537 (N-BK7)',
        specText: '45°-45°-90° 全内反射(TIR) 折转/回归棱镜',
        defaults: {
            name: '直角棱镜',
            sizeMm: 25.0,
            material: 'nbk7'
        }
    },
    {
        type: 'grating',
        group: '棱镜与光栅',
        label: '衍射光栅',
        short: '衍射光栅',
        vendor: 'EO #43-210 (600 lp/mm)',
        specText: '反射/透射式光栅 · 150–1800 lp/mm · 0/±1 级实时色散',
        defaults: {
            name: '衍射光栅',
            gratingMode: 'reflective',
            linesPerMm: 600,
            showOrders: 'all',
            diameterMm: 25.4
        }
    },
    {
        type: 'mirror',
        group: '反射与分束',
        label: '平面反射镜',
        short: '平面镜',
        vendor: 'EO #85-695 + #43-409',
        specText: 'Ø12.7–50.8mm 介质/金属高反镜 · 反射率可调',
        defaults: {
            name: '平面反射镜',
            diameterMm: 25.4,
            reflectivity: 0.99
        }
    },
    {
        type: 'curved-mirror',
        group: '反射与分束',
        label: '球面凹/凸反射镜',
        short: '球面反射镜',
        vendor: 'EO #43-465 (Al)',
        specText: '无色差凹面聚焦 / 凸面发散球面反射镜 (R = 2f)',
        defaults: {
            name: '凹面反射镜',
            focalLengthMm: 120,
            diameterMm: 25.4,
            reflectivity: 0.96
        }
    },
    {
        type: 'beamsplitter',
        group: '反射与分束',
        label: '非偏振分束立方',
        short: '分束立方',
        vendor: 'EO #49-005',
        specText: '分光比 R:T (10–90%) 与尺寸可调',
        defaults: {
            name: '分束立方',
            sizeMm: 25.4,
            splitRatio: 0.5
        }
    },
    {
        type: 'polarizer',
        group: '光源与调制',
        label: '线偏振片 / ND 滤光',
        short: '偏振/衰减',
        vendor: 'EO #55-010 / Thorlabs NE10A',
        specText: '马吕斯定律偏振轴 (0–180°) 或 ND 光密度衰减 (OD)',
        defaults: {
            name: '线偏振片',
            filterMode: 'polarizer',
            polAxisDeg: 45,
            opticalDensity: 0.3,
            diameterMm: 25.4
        }
    },
    {
        type: 'aperture',
        group: '光源与调制',
        label: '可调虹膜光阑',
        short: '虹膜光阑',
        vendor: 'Thorlabs ID25/M',
        specText: 'Ø1–25mm 精密可调通光孔径',
        defaults: {
            name: '虹膜光阑',
            clearApertureMm: 10.0
        }
    },
    {
        type: 'beam-dump',
        group: '探测与安全',
        label: '光束收集器',
        short: '光束挡板',
        vendor: 'Thorlabs LB1/M',
        specText: '10W 级光束陷阱，安全吸收杂散光路分支',
        defaults: {
            name: '光束挡板',
            diameterMm: 35.6
        }
    },
    {
        type: 'detector',
        group: '探测与安全',
        label: 'CCD 像面探测器',
        short: 'CCD 探测器',
        vendor: 'FLIR BFS-U3-50S5M-C / #58-509',
        specText: '光斑剖面 · 点列图 RMS · 靶面宽度与形态可调',
        defaults: {
            name: 'CCD 探测器',
            diameterMm: 36.0,
            detectorStyle: 'screen'
        }
    }
]);

export const SANDBOX_PRESETS = Object.freeze({
    prismDispersion: {
        id: 'prismDispersion',
        label: '棱镜色散',
        components: [
            { id: 'src-1', type: 'emitter', name: '白光复色光源', xMm: -425, zMm: -50, yawDeg: 0, spectrumMode: 'white', wavelengthNm: 532, beamType: 'collimated', beamWidthMm: 4.0, divergenceDeg: 10, polAngleDeg: 0, rayCount: 3, outputOffsetMm: 116 },
            { id: 'lens-1', type: 'lens', name: '会聚透镜 L1', xMm: -225, zMm: -50, yawDeg: 0, shape: 'plano-convex', focalLengthMm: 220, diameterMm: 25.4, centerThicknessMm: 4.5, material: 'nbk7' },
            { id: 'prism-1', type: 'prism', name: 'N-SF11 等边棱镜', xMm: -50, zMm: -50, yawDeg: -26, sideMm: 25.0, apexDeg: 60.0, material: 'nsf11' },
            { id: 'det-1', type: 'detector', name: 'CCD 色散像面', xMm: 25, zMm: 150, yawDeg: -72, diameterMm: 76.0, detectorStyle: 'screen' }
        ]
    },
    lensFocus: {
        id: 'lensFocus',
        label: '双镜聚焦',
        components: [
            { id: 'src-1', type: 'emitter', name: '532nm 绿光激光', xMm: -450, zMm: 0, yawDeg: 0, spectrumMode: 'mono', wavelengthNm: 532, beamType: 'collimated', beamWidthMm: 12.0, divergenceDeg: 10, polAngleDeg: 0, rayCount: 11, outputOffsetMm: 116 },
            { id: 'lens-1', type: 'lens', name: '平凸透镜 L1 (f=100)', xMm: -200, zMm: 0, yawDeg: 0, shape: 'plano-convex', focalLengthMm: 100, diameterMm: 25.4, centerThicknessMm: 4.8, material: 'nbk7' },
            { id: 'lens-2', type: 'lens', name: '双凸透镜 L2 (f=150)', xMm: 50, zMm: 0, yawDeg: 0, shape: 'biconvex', focalLengthMm: 150, diameterMm: 25.4, centerThicknessMm: 4.5, material: 'nbk7' },
            { id: 'det-1', type: 'detector', name: 'CCD 观测靶面', xMm: 275, zMm: 0, yawDeg: 0, diameterMm: 36.0, detectorStyle: 'im264' }
        ]
    },
    galileanExpander: {
        id: 'galileanExpander',
        label: '伽利略扩束',
        components: [
            { id: 'src-1', type: 'emitter', name: 'RGB 准直激光', xMm: -450, zMm: 0, yawDeg: 0, spectrumMode: 'rgb', wavelengthNm: 532, beamType: 'collimated', beamWidthMm: 6.0, divergenceDeg: 10, polAngleDeg: 0, rayCount: 7, outputOffsetMm: 116 },
            { id: 'lens-1', type: 'lens', name: '平凹发散镜 L1', xMm: -200, zMm: 0, yawDeg: 0, shape: 'plano-concave', focalLengthMm: 60, diameterMm: 25.4, centerThicknessMm: 3.0, material: 'caf2' },
            { id: 'lens-2', type: 'lens', name: '平凸准直镜 L2', xMm: -75, zMm: 0, yawDeg: 0, shape: 'plano-convex', focalLengthMm: 185, diameterMm: 50.8, centerThicknessMm: 6.5, material: 'nbk7' },
            { id: 'ap-1', type: 'aperture', name: '出射孔径光阑', xMm: 125, zMm: 0, yawDeg: 0, clearApertureMm: 20.0 },
            { id: 'det-1', type: 'detector', name: '扩束光斑探测器', xMm: 275, zMm: 0, yawDeg: 0, diameterMm: 48.0, detectorStyle: 'screen' }
        ]
    },
    gratingSpec: {
        id: 'gratingSpec',
        label: '光栅分光',
        components: [
            { id: 'src-1', type: 'emitter', name: '宽带白光点源', xMm: -425, zMm: -75, yawDeg: 0, spectrumMode: 'white', wavelengthNm: 532, beamType: 'point', beamWidthMm: 4.0, divergenceDeg: 5.0, polAngleDeg: 0, rayCount: 3, outputOffsetMm: 116 },
            { id: 'lens-1', type: 'lens', name: '准直透镜 L1', xMm: -175, zMm: -75, yawDeg: 0, shape: 'plano-convex', focalLengthMm: 135, diameterMm: 25.4, centerThicknessMm: 4.5, material: 'uvfs' },
            { id: 'gr-1', type: 'grating', name: '600 lp/mm 反射光栅', xMm: 75, zMm: -75, yawDeg: 22, gratingMode: 'reflective', linesPerMm: 600, showOrders: 'all', diameterMm: 25.4 },
            { id: 'cm-1', type: 'curved-mirror', name: '凹面聚焦镜 M1', xMm: -15, zMm: 125, yawDeg: -147, focalLengthMm: 220, diameterMm: 50.8, reflectivity: 0.96 },
            { id: 'det-1', type: 'detector', name: '光谱像面探测器', xMm: 175, zMm: 125, yawDeg: 0, diameterMm: 80.0, detectorStyle: 'screen' }
        ]
    },
    tirPeriscope: {
        id: 'tirPeriscope',
        label: '直角TIR潜望',
        components: [
            { id: 'src-1', type: 'emitter', name: '633nm He-Ne 激光', xMm: -425, zMm: -75, yawDeg: 0, spectrumMode: 'mono', wavelengthNm: 632.8, beamType: 'collimated', beamWidthMm: 6.0, divergenceDeg: 10, polAngleDeg: 0, rayCount: 5, outputOffsetMm: 116 },
            { id: 'rp-1', type: 'right-prism', name: '直角 TIR 棱镜 P1', xMm: -125, zMm: -75, yawDeg: 0, sizeMm: 25.0, material: 'nbk7' },
            { id: 'rp-2', type: 'right-prism', name: '直角 TIR 棱镜 P2', xMm: -125, zMm: 100, yawDeg: 180, sizeMm: 25.0, material: 'nbk7' },
            { id: 'pl-1', type: 'plate', name: '平行位移平板', xMm: 50, zMm: 100, yawDeg: 35, thicknessMm: 16.0, widthMm: 34.0, material: 'nlasf9' },
            { id: 'pol-1', type: 'polarizer', name: '偏振衰减片', xMm: 175, zMm: 100, yawDeg: 0, filterMode: 'polarizer', polAxisDeg: 30, opticalDensity: 0.3, diameterMm: 25.4 },
            { id: 'det-1', type: 'detector', name: '像面探测器', xMm: 300, zMm: 100, yawDeg: 0, diameterMm: 36.0, detectorStyle: 'im264' }
        ]
    },
    dualArm: {
        id: 'dualArm',
        label: '分束双臂',
        components: [
            { id: 'src-1', type: 'emitter', name: '633nm He-Ne 激光', xMm: -425, zMm: 0, yawDeg: 0, spectrumMode: 'mono', wavelengthNm: 632.8, beamType: 'collimated', beamWidthMm: 8.0, divergenceDeg: 10, polAngleDeg: 0, rayCount: 7, outputOffsetMm: 116 },
            { id: 'bs-1', type: 'beamsplitter', name: '50:50 分束立方', xMm: -75, zMm: 0, yawDeg: 0, sizeMm: 25.4, splitRatio: 0.5 },
            { id: 'mir-1', type: 'mirror', name: '偏折反射镜 M1', xMm: 150, zMm: 0, yawDeg: 45, diameterMm: 25.4, reflectivity: 0.99 },
            { id: 'det-1', type: 'detector', name: '透射臂探测器 D1', xMm: 150, zMm: 175, yawDeg: 90, diameterMm: 36.0, detectorStyle: 'im264' },
            { id: 'bd-1', type: 'beam-dump', name: '反射臂光束挡板', xMm: -75, zMm: 175, yawDeg: 90, diameterMm: 35.6 }
        ]
    }
});

export class SandboxEngine {
    constructor() {
        this.components = [];
        this.selectedId = null;
        this.snapMm = 25; // 默认 M6 标准 25 mm 孔距吸附
        this.maxDepth = 12;
        this._idCounter = 10;
    }

    loadPreset(presetKey) {
        const preset = SANDBOX_PRESETS[presetKey] || SANDBOX_PRESETS.prismDispersion;
        this.components = preset.components.map(c => ({ enabled: true, ...c }));
        this.selectedId = this.components[2]?.id || this.components[0]?.id || null;
        return preset;
    }

    addComponent(type) {
        const meta = SANDBOX_CATALOG.find(item => item.type === type);
        if (!meta) return null;
        this._idCounter++;
        const id = `${type}-${this._idCounter}`;
        const offset = ((this._idCounter % 5) - 2) * 25;
        const comp = {
            id,
            type,
            enabled: true,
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

    toggleEnabled(id) {
        const comp = this.components.find(c => c.id === id);
        if (!comp) return null;
        comp.enabled = comp.enabled === false ? true : false;
        return comp;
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
            simConfig: { maxDepth: this.maxDepth }
        });

        const detectors = this.components.filter(c => c.type === 'detector' && c.enabled !== false);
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

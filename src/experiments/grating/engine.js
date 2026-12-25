/**
 * 光栅光谱仪与色散测量纯物理引擎 (零 DOM / 零 Three.js)
 * 反射式衍射光栅方程：d (sin θ_i + sin θ_m) = m λ
 * 角色散率：D_θ = m / (d cos θ_m)
 * 理论色分辨本领：R = |m| N
 */

export const GRATING_SOURCES = Object.freeze({
    rgb: {
        id: 'rgb',
        name: '三基色复合激光',
        lines: [
            { nm: 632.8, label: '632.8', css: '#ff453a', hex: 0xff3b30, weight: 1.0 },
            { nm: 532.0, label: '532.0', css: '#30d158', hex: 0x30d158, weight: 1.0 },
            { nm: 450.0, label: '450.0', css: '#0a84ff', hex: 0x0a84ff, weight: 0.95 }
        ]
    },
    mercury: {
        id: 'mercury',
        name: '汞灯特征谱线 (Hg)',
        lines: [
            { nm: 579.1, label: '579.1', css: '#facc15', hex: 0xfacc15, weight: 0.90 },
            { nm: 577.0, label: '577.0', css: '#fde047', hex: 0xfde047, weight: 0.85 },
            { nm: 546.1, label: '546.1', css: '#22c55e', hex: 0x22c55e, weight: 1.00 },
            { nm: 435.8, label: '435.8', css: '#3b82f6', hex: 0x3b82f6, weight: 0.92 },
            { nm: 404.7, label: '404.7', css: '#8b5cf6', hex: 0x8b5cf6, weight: 0.78 }
        ]
    },
    hydrogen: {
        id: 'hydrogen',
        name: '氢巴尔末系 (H)',
        lines: [
            { nm: 656.3, label: 'Hα 656', css: '#ef4444', hex: 0xef4444, weight: 1.00 },
            { nm: 486.1, label: 'Hβ 486', css: '#06b6d4', hex: 0x06b6d4, weight: 0.88 },
            { nm: 434.0, label: 'Hγ 434', css: '#6366f1', hex: 0x6366f1, weight: 0.72 },
            { nm: 410.2, label: 'Hδ 410', css: '#a855f7', hex: 0xa855f7, weight: 0.58 }
        ]
    }
});

export const GRATING_TYPES = Object.freeze({
    g300:  { id: 'g300',  groovesPerMm: 300,  blazeNm: 500, part: 'EO #43-748', label: '300 lp/mm (d=3.33μm)' },
    g600:  { id: 'g600',  groovesPerMm: 600,  blazeNm: 500, part: 'EO #15-776', label: '600 lp/mm (d=1.67μm)' },
    g1200: { id: 'g1200', groovesPerMm: 1200, blazeNm: 750, part: 'EO #37-137', label: '1200 lp/mm (d=0.83μm)' }
});

export class GratingEngine {
    constructor() {
        this.angleSpectrum = new Float32Array(181); // -90° ~ +90°
    }

    /**
     * params: {
     *   sourceKey: 'rgb' | 'mercury' | 'hydrogen',
     *   gratingKey: 'g300' | 'g600' | 'g1200',
     *   incidenceDeg: 5 ~ 55
     * }
     */
    evaluate(params) {
        const src = GRATING_SOURCES[params.sourceKey] || GRATING_SOURCES.rgb;
        const gr = GRATING_TYPES[params.gratingKey] || GRATING_TYPES.g600;
        const thetaIDeg = Math.max(5, Math.min(55, Number(params.incidenceDeg) || 26));
        const thetaIRad = (thetaIDeg * Math.PI) / 180;
        const sinI = Math.sin(thetaIRad);
        const dNm = 1e6 / gr.groovesPerMm; // 光栅常数 d (nm)

        // 有效照明光束宽度 6 mm -> 参与干涉刻槽数 N
        const illumWidthMm = 6.0;
        const N_grooves = Math.round(illumWidthMm * gr.groovesPerMm);

        const rays = [];
        const orders = [-1, 0, 1, 2];

        for (const m of orders) {
            for (const line of src.lines) {
                const sinM = (m * line.nm) / dNm - sinI;
                if (Math.abs(sinM) >= 0.94) continue;
                const thetaMRad = Math.asin(sinM);
                const thetaMDeg = (thetaMRad * 180) / Math.PI;
                const cosM = Math.cos(thetaMRad);
                // 闪耀效率近似包络（+1 级最亮，0 级次之，高阶递减）
                const orderEff = m === 1 ? 0.88 : (m === 0 ? 0.55 : (m === 2 ? 0.42 : 0.35));
                const intensity = line.weight * orderEff;
                const angularDispMradPerNm = Math.abs(m) / Math.max(0.15, dNm * cosM) * 1000;

                rays.push({
                    order: m,
                    nm: line.nm,
                    label: line.label,
                    css: line.css,
                    hex: line.hex,
                    thetaMDeg,
                    thetaMRad,
                    intensity,
                    angularDispMradPerNm
                });
            }
        }

        // 计算 +1 级代表性角色散率与理论分辨本领 R = |m|N
        const order1Rays = rays.filter(r => r.order === 1);
        const meanDisp = order1Rays.length
            ? order1Rays.reduce((acc, r) => acc + r.angularDispMradPerNm, 0) / order1Rays.length
            : 0;
        const order1SpanDeg = order1Rays.length >= 2
            ? Math.abs(Math.max(...order1Rays.map(r => r.thetaMDeg)) - Math.min(...order1Rays.map(r => r.thetaMDeg)))
            : 0;
        const meanOrder1Deg = order1Rays.length
            ? order1Rays.reduce((acc, r) => acc + r.thetaMDeg, 0) / order1Rays.length
            : -thetaIDeg;

        return {
            source: src,
            grating: gr,
            dNm,
            thetaIDeg,
            N_grooves,
            resolvingPower1: N_grooves,
            meanDispMradPerNm: meanDisp,
            order1SpanDeg,
            meanOrder1Deg,
            rays,
            order1Rays
        };
    }
}

/**
 * 迈克尔逊干涉仪纯物理仿真引擎 (MichelsonEngine)
 * 严格零 DOM / 零 Three.js 依赖，支持等倾圆环、等厚直纹、钠双线拍频与白光多光谱干涉
 */
import { LASER_SPECS } from '../../core/catalog.js';

export const MICHELSON_SOURCES = Object.freeze({
    hene: {
        id: 'hene',
        label: 'He-Ne',
        shortLabel: '632.8 nm',
        name: '632.8 nm He-Ne 激光',
        lambdaNm: LASER_SPECS.red.wavelengthNm,
        coherenceMm: LASER_SPECS.red.coherenceLengthMm,
        powerMw: LASER_SPECS.red.powerMw,
        hex: 0xff3b30,
        css: '#ff453a',
        rgb: [1.0, 0.22, 0.18],
        isWhite: false,
        isDoublet: false
    },
    green: {
        id: 'green',
        label: '532',
        shortLabel: '532.0 nm',
        name: '532.0 nm DPSS 激光',
        lambdaNm: LASER_SPECS.green.wavelengthNm,
        coherenceMm: LASER_SPECS.green.coherenceLengthMm,
        powerMw: LASER_SPECS.green.powerMw,
        hex: 0x30d158,
        css: '#30d158',
        rgb: [0.16, 1.0, 0.36],
        isWhite: false,
        isDoublet: false
    },
    blue: {
        id: 'blue',
        label: '450',
        shortLabel: '450.0 nm',
        name: '450.0 nm 半导体激光',
        lambdaNm: LASER_SPECS.blue.wavelengthNm,
        coherenceMm: LASER_SPECS.blue.coherenceLengthMm,
        powerMw: LASER_SPECS.blue.powerMw,
        hex: 0x0a84ff,
        css: '#0a84ff',
        rgb: [0.22, 0.56, 1.0],
        isWhite: false,
        isDoublet: false
    },
    sodium: {
        id: 'sodium',
        label: '钠灯',
        shortLabel: '589.3 nm 双线',
        name: '589.0 / 589.6 nm 钠黄双线',
        lambdaNm: 589.3,
        lambda1Nm: 589.0,
        lambda2Nm: 589.6,
        coherenceMm: 18.0,
        hex: 0xffbe0b,
        css: '#ffbe0b',
        rgb: [1.0, 0.78, 0.14],
        isWhite: false,
        isDoublet: true
    },
    white: {
        id: 'white',
        label: '白光',
        shortLabel: '白光 430-660nm',
        name: '宽带白光 (连续光谱)',
        lambdaNm: 550.0,
        coherenceMm: 0.0022,
        hex: 0xf8fafc,
        css: '#f8fafc',
        rgb: [1.0, 1.0, 1.0],
        isWhite: true,
        isDoublet: false
    }
});

// 白光多光谱离散积分采样点（9 波长覆盖可见光 RGB，真实还原零光程差彩色干涉条纹）
const WHITE_SPECTRUM = [
    { nm: 440, r: 0.20, g: 0.12, b: 1.00 },
    { nm: 468, r: 0.08, g: 0.42, b: 0.98 },
    { nm: 495, r: 0.05, g: 0.80, b: 0.76 },
    { nm: 522, r: 0.18, g: 0.96, b: 0.30 },
    { nm: 550, r: 0.58, g: 0.95, b: 0.10 },
    { nm: 578, r: 0.94, g: 0.82, b: 0.06 },
    { nm: 605, r: 1.00, g: 0.52, b: 0.05 },
    { nm: 632, r: 1.00, g: 0.24, b: 0.08 },
    { nm: 660, r: 0.85, g: 0.08, b: 0.08 }
];

const WHITE_NORM = WHITE_SPECTRUM.reduce(
    (acc, s) => [acc[0] + s.r, acc[1] + s.g, acc[2] + s.b],
    [0, 0, 0]
);

const ARCSEC_TO_RAD = Math.PI / (180 * 3600);

export class MichelsonEngine {
    constructor(size = 160) {
        this.size = size;
        this.rgba = new Uint8ClampedArray(size * size * 4);
        this.profile = new Float32Array(size);
    }

    /**
     * 计算给定物理参数下的二维干涉条纹、水平截线与核心光学指标
     * params: {
     *   sourceId, coarseMm, fineNm, tiltXArcsec, tiltYArcsec,
     *   compensatorOn, gasCellOn, gasDeltaN1e4
     * }
     */
    evaluate(params) {
        const N = this.size;
        const src = MICHELSON_SOURCES[params.sourceId] || MICHELSON_SOURCES.hene;

        // 臂长差 d = d2 - d1（毫米）
        const dMm = params.coarseMm + params.fineNm * 1e-6;
        // 可选 20 mm 气体折射率池附加单程光程 (n - 1) * L_cell
        const cellLenMm = 20.0;
        const gasDeltaN = params.gasCellOn ? (params.gasDeltaN1e4 * 1e-4) : 0;
        const gasOpdMm = 2 * gasDeltaN * cellLenMm;

        // 补偿板关闭时，单臂多过两次 6mm N-BK7 玻璃（对单色光仅平移相位，对白光引起严重色散失配）
        const uncompDispersionUm = params.compensatorOn ? 0 : 12.0;

        // 中心光程差 OPD_0 (微米)
        const opdCenterMm = 2 * dMm + gasOpdMm;
        const opdCenterUm = opdCenterMm * 1000;

        // 虚拟扩展光源发散锥：观察面半宽 18 mm，等效距离 120 mm
        const halfScreenMm = 18.0;
        const effDistMm = 120.0;
        const inv2L2 = 1.0 / (2.0 * effDistMm * effDistMm);

        const tiltXRad = params.tiltXArcsec * ARCSEC_TO_RAD;
        const tiltYRad = params.tiltYArcsec * ARCSEC_TO_RAD;

        const twoPi = Math.PI * 2;
        const halfN = (N - 1) * 0.5;
        const midRow = Math.floor(N / 2);

        // 中心条纹可见度（用于 HUD 与相干性曲线）
        const centerVisibility = this.computeVisibility(src, opdCenterMm, params.compensatorOn);

        const rgba = this.rgba;
        const profile = this.profile;

        if (src.isWhite) {
            for (let py = 0; py < N; py++) {
                const yMm = ((halfN - py) / halfN) * halfScreenMm;
                const y2 = yMm * yMm;
                for (let px = 0; px < N; px++) {
                    const xMm = ((px - halfN) / halfN) * halfScreenMm;
                    const r2 = xMm * xMm + y2;

                    // 局部几何光程差（微米）：等倾圆环项 + 等厚楔角项 + 气室项
                    const opdUm = (2 * dMm * (1 - r2 * inv2L2) + 2 * (tiltXRad * xMm + tiltYRad * yMm) + gasOpdMm) * 1000;

                    let sumR = 0;
                    let sumG = 0;
                    let sumB = 0;
                    for (let k = 0; k < WHITE_SPECTRUM.length; k++) {
                        const sp = WHITE_SPECTRUM[k];
                        // N-BK7 简化的柯西色散（补偿板开启时两臂玻璃完全抵消！）
                        const dispUm = uncompDispersionUm * ((550 / sp.nm) - 1);
                        const phase = twoPi * ((opdUm + dispUm) / (sp.nm * 1e-3)) + Math.PI;
                        const inten = 0.5 * (1 + Math.cos(phase));
                        sumR += inten * sp.r;
                        sumG += inten * sp.g;
                        sumB += inten * sp.b;
                    }
                    const r = Math.min(1, sumR / WHITE_NORM[0]);
                    const g = Math.min(1, sumG / WHITE_NORM[1]);
                    const b = Math.min(1, sumB / WHITE_NORM[2]);

                    const idx = (py * N + px) * 4;
                    rgba[idx]     = Math.round(r * 255);
                    rgba[idx + 1] = Math.round(g * 255);
                    rgba[idx + 2] = Math.round(b * 255);
                    rgba[idx + 3] = 255;

                    if (py === midRow) {
                        profile[px] = 0.299 * r + 0.587 * g + 0.114 * b;
                    }
                }
            }
        } else if (src.isDoublet) {
            const lam1Mm = src.lambda1Nm * 1e-6;
            const lam2Mm = src.lambda2Nm * 1e-6;
            const lc = src.coherenceMm;
            const [cr, cg, cb] = src.rgb;

            for (let py = 0; py < N; py++) {
                const yMm = ((halfN - py) / halfN) * halfScreenMm;
                const y2 = yMm * yMm;
                for (let px = 0; px < N; px++) {
                    const xMm = ((px - halfN) / halfN) * halfScreenMm;
                    const r2 = xMm * xMm + y2;
                    const opdMm = 2 * dMm * (1 - r2 * inv2L2) + 2 * (tiltXRad * xMm + tiltYRad * yMm) + gasOpdMm;
                    const env = Math.exp(-Math.pow(opdMm / lc, 2));
                    const i1 = 0.5 * (1 + env * Math.cos(twoPi * (opdMm / lam1Mm) + Math.PI));
                    const i2 = 0.5 * (1 + env * Math.cos(twoPi * (opdMm / lam2Mm) + Math.PI));
                    const inten = 0.5 * (i1 + i2);

                    const idx = (py * N + px) * 4;
                    rgba[idx]     = Math.round(inten * cr * 255);
                    rgba[idx + 1] = Math.round(inten * cg * 255);
                    rgba[idx + 2] = Math.round(inten * cb * 255);
                    rgba[idx + 3] = 255;

                    if (py === midRow) profile[px] = inten;
                }
            }
        } else {
            const lamMm = src.lambdaNm * 1e-6;
            const lc = src.coherenceMm;
            const [cr, cg, cb] = src.rgb;

            for (let py = 0; py < N; py++) {
                const yMm = ((halfN - py) / halfN) * halfScreenMm;
                const y2 = yMm * yMm;
                for (let px = 0; px < N; px++) {
                    const xMm = ((px - halfN) / halfN) * halfScreenMm;
                    const r2 = xMm * xMm + y2;
                    const opdMm = 2 * dMm * (1 - r2 * inv2L2) + 2 * (tiltXRad * xMm + tiltYRad * yMm) + gasOpdMm;
                    const env = Math.exp(-Math.pow(opdMm / lc, 2));
                    const inten = 0.5 * (1 + env * Math.cos(twoPi * (opdMm / lamMm) + Math.PI));

                    const idx = (py * N + px) * 4;
                    rgba[idx]     = Math.round(inten * cr * 255);
                    rgba[idx + 1] = Math.round(inten * cg * 255);
                    rgba[idx + 2] = Math.round(inten * cb * 255);
                    rgba[idx + 3] = 255;

                    if (py === midRow) profile[px] = inten;
                }
            }
        }

        const tiltMag = Math.hypot(params.tiltXArcsec, params.tiltYArcsec);
        let regime = '混合条纹';
        if (src.isWhite && Math.abs(opdCenterUm) < 3.5) {
            regime = '白光零光程';
        } else if (tiltMag < 3 && Math.abs(dMm) >= 0.02) {
            regime = '等倾圆环';
        } else if (tiltMag >= 5 && Math.abs(dMm) < 0.05) {
            regime = '等厚直纹';
        } else if (tiltMag < 3 && Math.abs(dMm) < 0.02) {
            regime = '零光程展宽';
        }

        // 精细微调 + 气室引起的级次移动数 ΔN = ΔOPD / λ
        const fineOpdNm = 2 * params.fineNm + gasOpdMm * 1e6;
        const fringeShift = fineOpdNm / src.lambdaNm;

        return {
            src,
            dMm,
            opdCenterUm,
            fringeShift,
            visibility: centerVisibility,
            regime
        };
    }

    /**
     * 解析计算给定光程差处的条纹可见度 V ∈ [0, 1]
     */
    computeVisibility(src, opdMm, compensatorOn = true) {
        const env = Math.exp(-Math.pow(opdMm / src.coherenceMm, 2));
        if (src.isDoublet) {
            const deltaInvLam = Math.abs(1 / (src.lambda1Nm * 1e-6) - 1 / (src.lambda2Nm * 1e-6));
            return env * Math.abs(Math.cos(Math.PI * opdMm * deltaInvLam));
        }
        if (src.isWhite) {
            return compensatorOn ? env : env * 0.22;
        }
        return env;
    }
}

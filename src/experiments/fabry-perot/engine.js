/**
 * 法布里-珀罗（Fabry-Pérot）多光束干涉纯物理引擎 (零 DOM / 零 Three.js)
 * 艾里透射函数：T(δ) = 1 / (1 + F sin²(δ/2)), F = 4R / (1 - R)²
 */
import { WAVELENGTHS } from '../../core/catalog.js';

const C_LIGHT = 299792458; // m/s

export const FP_SOURCES = Object.freeze({
    red:    { id: 'red',    nm: 632.8, deltaNm: 0.0,  label: '632.8 nm He-Ne',     css: '#ff453a', hex: 0xff3b30, r: 1.0,  g: 0.22, b: 0.18 },
    green:  { id: 'green',  nm: 532.0, deltaNm: 0.0,  label: '532.0 nm Nd:YAG',    css: '#30d158', hex: 0x30d158, r: 0.15, g: 1.0,  b: 0.35 },
    blue:   { id: 'blue',   nm: 450.0, deltaNm: 0.0,  label: '450.0 nm Diode',     css: '#0a84ff', hex: 0x0a84ff, r: 0.22, g: 0.55, b: 1.0  },
    sodium: { id: 'sodium', nm: 589.0, deltaNm: 0.60, label: '589.0/589.6 钠双线', css: '#fbbf24', hex: 0xfbbf24, r: 1.0,  g: 0.78, b: 0.12 }
});

export function airyTransmission(deltaRad, reflectivity) {
    const R = Math.max(0.05, Math.min(0.985, reflectivity));
    const F = (4 * R) / ((1 - R) * (1 - R));
    const s = Math.sin(deltaRad * 0.5);
    return 1 / (1 + F * s * s);
}

export class FabryPerotEngine {
    constructor(size = 128) {
        this.size = size;
        this.ringField = new Float32Array(size * size);
        this.ringField2 = new Float32Array(size * size);
        this.airyCurve = new Float32Array(256);
        this.airyCurve2 = new Float32Array(256);
    }

    /**
     * params: {
     *   sourceKey: 'red' | 'green' | 'blue' | 'sodium',
     *   reflectivity: 0.20 ~ 0.96,
     *   cavityMm: 0.15 ~ 2.00 (标准具空气隙 d, mm),
     *   pztFrac: 0 ~ 1.0 (压电微调 Δd / (λ/2), 1 周期 = 1 FSR)
     * }
     */
    evaluate(params) {
        const src = FP_SOURCES[params.sourceKey] || FP_SOURCES.red;
        const R = Math.max(0.10, Math.min(0.97, Number(params.reflectivity) || 0.85));
        const dMm = Math.max(0.10, Math.min(5.0, Number(params.cavityMm) || 0.30));
        const pztFrac = Number(params.pztFrac) || 0;

        const dMeters = dMm * 1e-3;
        const lambda1 = src.nm * 1e-9;
        const hasDoublet = src.deltaNm > 0;
        const lambda2 = (src.nm + src.deltaNm) * 1e-9;

        const F = (4 * R) / ((1 - R) * (1 - R));
        const finesse = (Math.PI * Math.sqrt(R)) / (1 - R);
        const fsrGhz = (C_LIGHT / (2 * dMeters)) * 1e-9;
        const fsrNm = ((lambda1 * lambda1) / (2 * dMeters)) * 1e9;
        const fwhmGhz = fsrGhz / finesse;
        const fwhmNm = fsrNm / finesse;
        const orderM = (2 * dMeters) / lambda1;
        const resolvingPower = orderM * finesse;
        const doubletResolved = hasDoublet ? (src.deltaNm >= fwhmNm * 0.85) : true;

        // 1. 计算 2D 等倾多光束干涉同心环（成像透镜焦距 f = 125 mm，观测屏半宽 8.5 mm）
        const N = this.size;
        const half = (N - 1) / 2;
        const fLen = 0.125;
        const screenHalf = 0.0085;
        const dEff = dMeters + pztFrac * (lambda1 * 0.5);
        const k1 = (4 * Math.PI * dEff) / lambda1;
        const k2 = (4 * Math.PI * dEff) / lambda2;

        for (let y = 0; y < N; y++) {
            const dy = ((y - half) / half) * screenHalf;
            for (let x = 0; x < N; x++) {
                const dx = ((x - half) / half) * screenHalf;
                const r2 = dx * dx + dy * dy;
                const cosTheta = fLen / Math.sqrt(fLen * fLen + r2);
                const idx = y * N + x;

                const t1 = airyTransmission(k1 * cosTheta, R);
                this.ringField[idx] = t1;
                this.ringField2[idx] = hasDoublet ? airyTransmission(k2 * cosTheta, R) : 0;
            }
        }

        // 2. 计算 1D 艾里透射光谱曲线（跨 2 个完整 FSR，δ ∈ [0, 4π]）
        const phaseShift2 = hasDoublet ? (2 * Math.PI * (src.deltaNm / fsrNm)) : 0;
        for (let i = 0; i < 256; i++) {
            const u = i / 255;
            const delta = u * 4 * Math.PI + pztFrac * 2 * Math.PI;
            this.airyCurve[i] = airyTransmission(delta, R);
            this.airyCurve2[i] = hasDoublet ? airyTransmission(delta - phaseShift2, R) : 0;
        }

        const centerTrans = airyTransmission(k1, R);

        return {
            source: src,
            reflectivity: R,
            cavityMm: dMm,
            coefficientF: F,
            finesse,
            fsrGhz,
            fsrNm,
            fwhmGhz,
            fwhmNm,
            resolvingPower,
            hasDoublet,
            doubletResolved,
            centerTrans
        };
    }
}

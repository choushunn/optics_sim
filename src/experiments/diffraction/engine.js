/**
 * 菲涅耳—夫琅禾费自由空间衍射纯物理引擎 (DiffractionEngine · 带限角谱传播法)
 * 严格零 DOM / 零 Three.js 依赖，复用核心零 GC FFT2D 引擎
 *
 * 物理原理：
 *   U(x, y, z) = IFFT2{ FFT2{ U(x, y, 0) } * H_BL(fx, fy; z) }
 *   其中 H_BL 为 Matsushima-Shimobaba 带限角谱传递函数，消除大传播距离下的 FFT 周期混叠。
 */
import { FFT2D } from '../../core/fft2d.js';
import { WAVELENGTHS } from '../../core/catalog.js';

export const DIFFRACTION_APERTURES = Object.freeze([
    { id: 'circle',     label: '圆孔',     desc: '菲涅耳环 → 艾里斑',    charHalfMm: 0.24 },
    { id: 'doubleSlit', label: '杨氏双缝', desc: '双缝衍射与干涉包络',    charHalfMm: 0.22 },
    { id: 'singleSlit', label: '单缝',     desc: '菲涅耳波纹 → sinc²',   charHalfMm: 0.14 },
    { id: 'poisson',    label: '泊松圆盘', desc: '阴影中心泊松亮斑',      charHalfMm: 0.28 },
    { id: 'square',     label: '方孔',     desc: '二维正交十字衍射',      charHalfMm: 0.24 },
    { id: 'grating',    label: '周期光栅', desc: '塔尔博特自成像 (zT)',   charHalfMm: 0.10 }
]);

export const APERTURE_MAP = Object.freeze(
    Object.fromEntries(DIFFRACTION_APERTURES.map(a => [a.id, a]))
);

export class DiffractionEngine {
    constructor(size = 128) {
        this.size = size;
        this.windowMm = 3.2; // 采样窗物理宽度 3.2 mm (dx = 25 μm)
        this.dxMm = this.windowMm / size;

        this.fft = new FFT2D(size);
        const N2 = size * size;
        this.aperture = new Float32Array(N2);

        // 零 GC 工作缓冲
        this.srcRe = new Float32Array(N2);
        this.srcIm = new Float32Array(N2);
        this.specRe = new Float32Array(N2);
        this.specIm = new Float32Array(N2);
        this.propRe = new Float32Array(N2);
        this.propIm = new Float32Array(N2);

        this.intensity = new Float32Array(N2);
        this.profile = new Float32Array(size);
        this.maxIntensity = 1.0;

        this._cachedApertureKey = '';
    }

    /**
     * 生成衍射孔径透射函数 t(x, y) ∈ [0, 1] 并预计算其空间频谱
     */
    buildAperture(apertureId, scale = 1.0) {
        const key = `${apertureId}:${scale.toFixed(2)}`;
        if (this._cachedApertureKey === key) return;
        this._cachedApertureKey = key;

        const N = this.size;
        const half = N * 0.5;
        const ap = this.aperture;

        for (let y = 0; y < N; y++) {
            const dy = (y - half + 0.5) * this.dxMm;
            for (let x = 0; x < N; x++) {
                const dx = (x - half + 0.5) * this.dxMm;
                const r = Math.hypot(dx, dy);
                let t = 0;

                if (apertureId === 'circle') {
                    const rad = 0.24 * scale;
                    t = this._smoothStep(rad + 0.018, rad - 0.018, r);
                } else if (apertureId === 'singleSlit') {
                    const hw = 0.14 * scale;
                    const hh = 0.95;
                    t = this._smoothStep(hw + 0.015, hw - 0.015, Math.abs(dx))
                      * this._smoothStep(hh + 0.04, hh - 0.04, Math.abs(dy));
                } else if (apertureId === 'doubleSlit') {
                    const sep = 0.22 * scale; // 半间距 -> 总间距 0.44 * scale mm
                    const hw = 0.055 * scale;
                    const hh = 0.95;
                    const s1 = this._smoothStep(hw + 0.012, hw - 0.012, Math.abs(dx - sep));
                    const s2 = this._smoothStep(hw + 0.012, hw - 0.012, Math.abs(dx + sep));
                    const envY = this._smoothStep(hh + 0.04, hh - 0.04, Math.abs(dy));
                    t = Math.min(1, s1 + s2) * envY;
                } else if (apertureId === 'poisson') {
                    // 高斯平滑照明光束 + 中心不透明圆盘（避免边界硬截断伪影，突出泊松亮斑）
                    const beamEnv = Math.exp(-Math.pow(r / 1.18, 6));
                    const diskR = 0.28 * scale;
                    const diskMask = this._smoothStep(diskR - 0.018, diskR + 0.018, r);
                    t = beamEnv * diskMask;
                } else if (apertureId === 'square') {
                    const h = 0.24 * scale;
                    t = this._smoothStep(h + 0.016, h - 0.016, Math.abs(dx))
                      * this._smoothStep(h + 0.016, h - 0.016, Math.abs(dy));
                } else if (apertureId === 'grating') {
                    // 周期 d = 0.20 mm (严格 8 px 周期，16 个完整周期无周期截断误差，完美呈现塔尔博特效应)
                    const period = 0.20 * (scale < 0.8 ? 0.75 : (scale > 1.3 ? 1.5 : 1.0));
                    const phase = (((dx / period) % 1) + 1) % 1;
                    t = phase < 0.5 ? 1.0 : 0.0;
                }

                ap[y * N + x] = t;
            }
        }

        // 计算 U0(x, y) 的二维傅里叶频谱（标准未移位顺序，直接配合带限传递函数）
        this.srcRe.set(ap);
        this.srcIm.fill(0);
        this.fft.forward(this.srcRe, this.srcIm);
        this.specRe.set(this.srcRe);
        this.specIm.set(this.srcIm);
    }

    _smoothStep(edge0, edge1, x) {
        const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
        return t * t * (3 - 2 * t);
    }

    /**
     * 执行自由空间角谱传播至距离 zMm（单位：毫米）
     */
    evaluate(params) {
        const { apertureId, apertureScale, distanceMm, wavelength } = params;
        this.buildAperture(apertureId, apertureScale);

        const N = this.size;
        const wl = WAVELENGTHS[wavelength] || WAVELENGTHS.red;
        const lamMm = wl.nm * 1e-6;
        const df = 1.0 / this.windowMm; // 频率分辨率 (lp/mm)
        const twoPi = Math.PI * 2;
        const z = Math.max(0.5, distanceMm);

        // Matsushima-Shimobaba 带限截止频率（周期光栅无需限带以完整保留塔尔博特自成像）
        const isPeriodic = apertureId === 'grating';
        const fLimit = isPeriodic
            ? 1e9
            : 1.0 / (lamMm * Math.sqrt(Math.pow((2 * z) / this.windowMm, 2) + 1));

        const specRe = this.specRe;
        const specIm = this.specIm;
        const propRe = this.propRe;
        const propIm = this.propIm;

        for (let ky = 0; ky < N; ky++) {
            const fy = (ky < N / 2 ? ky : ky - N) * df;
            const fy2 = fy * fy;
            for (let kx = 0; kx < N; kx++) {
                const fx = (kx < N / 2 ? kx : kx - N) * df;
                const f2 = fx * fx + fy2;
                const idx = ky * N + kx;

                const arg = 1.0 - lamMm * lamMm * f2;
                if (arg <= 0) {
                    propRe[idx] = 0;
                    propIm[idx] = 0;
                    continue;
                }

                // 柔和带限窗，彻底消除高 z 混叠振铃
                let bandW = 1.0;
                if (!isPeriodic) {
                    const fMag = Math.sqrt(f2);
                    if (fMag > fLimit) {
                        bandW = 0;
                    } else if (fMag > fLimit * 0.85) {
                        bandW = 0.5 * (1 + Math.cos(Math.PI * (fMag - fLimit * 0.85) / (fLimit * 0.15)));
                    }
                }

                if (bandW <= 0) {
                    propRe[idx] = 0;
                    propIm[idx] = 0;
                    continue;
                }

                const phase = (twoPi * z / lamMm) * Math.sqrt(arg);
                const c = Math.cos(phase) * bandW;
                const s = Math.sin(phase) * bandW;

                const sr = specRe[idx];
                const si = specIm[idx];
                propRe[idx] = sr * c - si * s;
                propIm[idx] = sr * s + si * c;
            }
        }

        this.fft.inverse(propRe, propIm);

        const inten = this.intensity;
        let maxI = 1e-12;
        for (let i = 0; i < N * N; i++) {
            const v = propRe[i] * propRe[i] + propIm[i] * propIm[i];
            inten[i] = v;
            if (v > maxI) maxI = v;
        }
        this.maxIntensity = maxI;

        // 中心水平剖面 I(x)
        const midRow = Math.floor(N / 2) * N;
        for (let x = 0; x < N; x++) {
            this.profile[x] = inten[midRow + x] / maxI;
        }

        const apMeta = APERTURE_MAP[apertureId] || DIFFRACTION_APERTURES[0];
        const aMm = apMeta.charHalfMm * apertureScale;
        const fresnelNumber = (aMm * aMm) / (lamMm * z);
        const talbotMm = (2 * Math.pow(0.20 * (apertureScale < 0.8 ? 0.75 : (apertureScale > 1.3 ? 1.5 : 1.0)), 2)) / lamMm;

        let regime = '过渡区';
        if (apertureId === 'grating') {
            regime = `z / zT = ${(z / talbotMm).toFixed(2)}`;
        } else if (fresnelNumber >= 1.5) {
            regime = '菲涅耳近场';
        } else if (fresnelNumber <= 0.35) {
            regime = '夫琅禾费远场';
        }

        return {
            wl,
            fresnelNumber,
            talbotMm,
            regime,
            centerIntensity: inten[midRow + Math.floor(N / 2)] / maxI
        };
    }
}

/**
 * 计算全息 (CGH) 与 HOLOEYE PLUTO-2.1-VIS 纯相位空间光调制器纯物理引擎
 * 严格零 DOM / 零 Three.js 依赖，可直接由 Node 单元测试
 *
 * 物理模型：
 * 1. Gerchberg-Saxton (GS) 迭代傅里叶变换算法 (IFTA) 求解纯相位全息图 φ(x, y) ∈ [0, 2π)
 * 2. 真实 HOLOEYE PLUTO-2.1-VIS-016 参数：像元间距 p = 8.0 µm、填充因子 93%、8-bit (256级) 相位量化
 * 3. 支持离轴闪耀光栅载频（分离未调制零级光斑）、相位行程误差（< 2π 产生零级直流亮斑）与多级量化
 */
import { WAVELENGTHS } from '../../core/catalog.js';
import { FFT2D } from '../../core/fft2d.js';

export const HOLOEYE_PLUTO_SPECS = Object.freeze({
    model: 'HOLOEYE PLUTO-2.1-VIS-016',
    resolution: '1920 × 1080',
    pixelPitchUm: 8.0,
    activeWidthMm: 15.36,
    activeHeightMm: 8.64,
    fillFactor: 0.93,
    wavelengthRangeNm: '420–650 nm'
});

export const CGH_TARGETS = Object.freeze({
    star:    { id: 'star',    label: '五角星' },
    rings:   { id: 'rings',   label: '双环涡旋' },
    dots:    { id: 'dots',    label: '3×3 光镊阵' },
    cross:   { id: 'cross',   label: '精密分划靶' },
    letters: { id: 'letters', label: 'SLM 字样' }
});

function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function buildTargetAmplitude(targetKey, N, outAmp) {
    outAmp.fill(0);
    const half = N / 2;

    if (targetKey === 'rings') {
        for (let y = 0; y < N; y++) {
            for (let x = 0; x < N; x++) {
                const r = Math.hypot(x - half, y - half) / half;
                const ring1 = Math.exp(-Math.pow((r - 0.24) / 0.045, 2));
                const ring2 = Math.exp(-Math.pow((r - 0.50) / 0.045, 2));
                outAmp[y * N + x] = Math.min(1, ring1 + ring2);
            }
        }
        return;
    }

    if (targetKey === 'dots') {
        const offsets = [-0.34, 0, 0.34];
        for (let y = 0; y < N; y++) {
            const ny = (y - half) / half;
            for (let x = 0; x < N; x++) {
                const nx = (x - half) / half;
                let v = 0;
                for (const ox of offsets) {
                    for (const oy of offsets) {
                        const d2 = (nx - ox) * (nx - ox) + (ny - oy) * (ny - oy);
                        v += Math.exp(-d2 / (0.055 * 0.055));
                    }
                }
                outAmp[y * N + x] = Math.min(1, v);
            }
        }
        return;
    }

    if (targetKey === 'cross') {
        for (let y = 0; y < N; y++) {
            const ny = Math.abs(y - half) / half;
            for (let x = 0; x < N; x++) {
                const nx = Math.abs(x - half) / half;
                const r = Math.hypot(nx, ny);
                const arm = (nx < 0.04 && ny < 0.52) || (ny < 0.04 && nx < 0.52);
                const circle = Math.abs(r - 0.36) < 0.032;
                outAmp[y * N + x] = (arm || circle) ? 1.0 : 0.0;
            }
        }
        return;
    }

    if (targetKey === 'letters') {
        // 5×7 点阵像素字样 "SLM"
        const glyphs = {
            S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
            L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
            M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001']
        };
        const word = [glyphs.S, glyphs.L, glyphs.M];
        const cell = Math.floor(N / 26); // 4 px per dot
        const totalW = (3 * 5 + 2 * 2) * cell;
        const totalH = 7 * cell;
        const startX = Math.floor((N - totalW) / 2);
        const startY = Math.floor((N - totalH) / 2);

        word.forEach((g, gi) => {
            const gx0 = startX + gi * 7 * cell;
            for (let r = 0; r < 7; r++) {
                for (let c = 0; c < 5; c++) {
                    if (g[r][c] !== '1') continue;
                    for (let dy = 0; dy < cell; dy++) {
                        for (let dx = 0; dx < cell; dx++) {
                            const px = gx0 + c * cell + dx;
                            const py = startY + r * cell + dy;
                            if (px >= 0 && px < N && py >= 0 && py < N) {
                                outAmp[py * N + px] = 1.0;
                            }
                        }
                    }
                }
            }
        });
        return;
    }

    // 默认：五角星
    for (let y = 0; y < N; y++) {
        const dy = (y - half) / half;
        for (let x = 0; x < N; x++) {
            const dx = (x - half) / half;
            const r = Math.hypot(dx, dy);
            const ang = Math.atan2(dy, dx) + Math.PI / 2;
            const sector = ((ang % (2 * Math.PI / 5)) + (2 * Math.PI / 5)) % (2 * Math.PI / 5);
            const t = Math.abs(sector - Math.PI / 5) / (Math.PI / 5);
            const rEdge = 0.22 + 0.34 * t;
            outAmp[y * N + x] = r <= rEdge ? 1.0 : 0.0;
        }
    }
}

export class CghEngine {
    constructor(size = 128) {
        this.size = size;
        this.fft = new FFT2D(size);
        const len = size * size;

        this.targetAmp = new Float32Array(len);
        this.shiftedTarget = new Float32Array(len);
        this.phaseMap = new Float32Array(len);     // 0 ~ 2π 纯相位全息图（含载频与量化）
        this.rawPhase = new Float32Array(len);     // GS 迭代纯相位（未加载频）
        this.slmRe = new Float32Array(len);
        this.slmIm = new Float32Array(len);
        this.recRe = new Float32Array(len);
        this.recIm = new Float32Array(len);
        this.recIntensity = new Float32Array(len);
    }

    /**
     * params: {
     *   targetKey: 'star' | 'rings' | 'dots' | 'cross' | 'letters',
     *   wavelength: 'green' | 'red' | 'blue',
     *   iterations: 1 ~ 40,
     *   quantLevels: 256 | 8 | 4 | 2,
     *   phaseStrokePi: 0.5 ~ 2.5 (以 π 为单位，2.0 = 完整 2π 调制),
     *   blazedShift: 0 ~ 24 (离轴闪耀光栅载频位移像素，分离零级光斑),
     *   includeFillFactor: boolean (是否模拟 93% 填充因子引入的零级未调制直流光)
     * }
     */
    evaluate(params) {
        const N = this.size;
        const len = N * N;
        const wl = WAVELENGTHS[params.wavelength] || WAVELENGTHS.green;
        const iterations = Math.max(1, Math.min(50, Math.round(params.iterations || 15)));
        const quantLevels = Math.max(2, Math.round(params.quantLevels || 256));
        const phaseStrokePi = Math.max(0.2, Math.min(2.5, Number(params.phaseStrokePi) || 2.0));
        const blazedShift = Math.max(0, Math.min(28, Math.round(params.blazedShift || 0)));
        const includeFillFactor = params.includeFillFactor !== false;

        // 1. 生成目标振幅并按 fftshift 组织到傅里叶像面
        buildTargetAmplitude(params.targetKey || 'star', N, this.targetAmp);
        // 归一化目标能量，使与单位振幅 SLM 入射光匹配
        let targetEnergy = 0;
        for (let i = 0; i < len; i++) targetEnergy += this.targetAmp[i] * this.targetAmp[i];
        const targetNorm = targetEnergy > 1e-6 ? Math.sqrt(len / targetEnergy) : 1.0;

        // 将居中目标 fftshift 到角点坐标系，配合 FFT2D.forward/inverse
        const half = N >> 1;
        for (let y = 0; y < N; y++) {
            const sy = (y + half) & (N - 1);
            for (let x = 0; x < N; x++) {
                const sx = (x + half) & (N - 1);
                this.shiftedTarget[sy * N + sx] = this.targetAmp[y * N + x] * targetNorm;
            }
        }

        // 2. 初始化随机相位 + Gerchberg-Saxton (GS) 迭代
        const rand = mulberry32(20260532);
        for (let i = 0; i < len; i++) {
            const phi = rand() * Math.PI * 2;
            this.slmRe[i] = Math.cos(phi);
            this.slmIm[i] = Math.sin(phi);
        }

        const scaleInv = 1 / N;
        for (let it = 0; it < iterations; it++) {
            this.recRe.set(this.slmRe);
            this.recIm.set(this.slmIm);
            this.fft.forward(this.recRe, this.recIm);

            // 傅里叶像面振幅约束
            for (let i = 0; i < len; i++) {
                const re = this.recRe[i];
                const im = this.recIm[i];
                const mag = Math.hypot(re, im) + 1e-12;
                const tgt = this.shiftedTarget[i];
                this.recRe[i] = (re / mag) * tgt;
                this.recIm[i] = (im / mag) * tgt;
            }

            this.fft.inverse(this.recRe, this.recIm);

            // SLM 面纯相位约束（单位振幅）
            for (let i = 0; i < len; i++) {
                const re = this.recRe[i];
                const im = this.recIm[i];
                const mag = Math.hypot(re, im) + 1e-12;
                this.slmRe[i] = re / mag;
                this.slmIm[i] = im / mag;
            }
        }

        // 3. 提取纯相位图 + 叠加闪耀光栅载频 + 量化 + HOLOEYE LCoS 真实相位行程与 93% 填充因子
        const twoPi = Math.PI * 2;
        const strokeScale = phaseStrokePi / 2.0; // 1.0 表示完整 2π 校准
        const modWeight = includeFillFactor ? Math.sqrt(HOLOEYE_PLUTO_SPECS.fillFactor) : 1.0;
        const dcWeight = 1.0 - modWeight;

        for (let y = 0; y < N; y++) {
            for (let x = 0; x < N; x++) {
                const i = y * N + x;
                let phi = Math.atan2(this.slmIm[i], this.slmRe[i]);
                if (phi < 0) phi += twoPi;
                this.rawPhase[i] = phi;

                // 叠加离轴闪耀光栅载频相位
                const ramp = blazedShift > 0 ? ((twoPi * blazedShift * (x - y * 0.4)) / N) : 0;
                let totalPhi = ((phi + ramp) % twoPi + twoPi) % twoPi;

                // 离散相位量化（如 8-bit 256 级 / 2-bit 4 级 / 1-bit 二值）
                const q = Math.floor((totalPhi / twoPi) * quantLevels) / quantLevels;
                const quantPhi = q * twoPi;
                this.phaseMap[i] = quantPhi;

                // 实际液晶相位行程调制 + 未调制死区零级直流分量
                const effPhi = quantPhi * strokeScale;
                this.slmRe[i] = modWeight * Math.cos(effPhi) + dcWeight;
                this.slmIm[i] = modWeight * Math.sin(effPhi);
            }
        }

        // 4. 正向傅里叶光学重建（经 f=150 mm 傅里叶透镜到达 CMOS 焦面）
        this.recRe.set(this.slmRe);
        this.recIm.set(this.slmIm);
        this.fft.forward(this.recRe, this.recIm);

        let maxI = 1e-9;
        let totalEnergy = 0;
        for (let y = 0; y < N; y++) {
            const sy = (y + half) & (N - 1);
            for (let x = 0; x < N; x++) {
                const sx = (x + half) & (N - 1);
                const sIdx = sy * N + sx;
                const re = this.recRe[sIdx] * scaleInv;
                const im = this.recIm[sIdx] * scaleInv;
                const inten = re * re + im * im;
                this.recIntensity[y * N + x] = inten;
                if (inten > maxI) maxI = inten;
                totalEnergy += inten;
            }
        }

        // 5. 计算重建质量指标：相关系数（保真度）、衍射效率、零级光斑能量占比、最大衍射角
        const dcIdx = half * N + half;
        const dcEnergy = this.recIntensity[dcIdx];
        const zeroOrderRatio = totalEnergy > 1e-9 ? dcEnergy / totalEnergy : 0;

        // 计算目标区域（按闪耀载频偏移对齐）与重建振幅的皮尔逊相关系数
        const shiftX = blazedShift;
        const shiftY = -Math.round(blazedShift * 0.4);
        let sumT = 0, sumR = 0, sumTT = 0, sumRR = 0, sumTR = 0, sigEnergy = 0;
        for (let y = 0; y < N; y++) {
            const ry = ((y + shiftY) % N + N) % N;
            for (let x = 0; x < N; x++) {
                const rx = ((x + shiftX) % N + N) % N;
                const tVal = this.targetAmp[y * N + x];
                const rInt = this.recIntensity[ry * N + rx];
                const rAmp = Math.sqrt(rInt);
                if (tVal > 0.2) sigEnergy += rInt;
                sumT += tVal;
                sumR += rAmp;
                sumTT += tVal * tVal;
                sumRR += rAmp * rAmp;
                sumTR += tVal * rAmp;
            }
        }
        const meanT = sumT / len;
        const meanR = sumR / len;
        const cov = sumTR / len - meanT * meanR;
        const stdT = Math.sqrt(Math.max(1e-12, sumTT / len - meanT * meanT));
        const stdR = Math.sqrt(Math.max(1e-12, sumRR / len - meanR * meanR));
        const correlation = Math.max(0, Math.min(1, cov / (stdT * stdR)));
        const diffractionEfficiency = totalEnergy > 1e-9 ? Math.min(1, sigEnergy / totalEnergy) : 0;

        const maxDiffAngleDeg = (Math.asin(Math.min(1, (wl.nm * 1e-9) / (2 * HOLOEYE_PLUTO_SPECS.pixelPitchUm * 1e-6))) * 180) / Math.PI;

        return {
            wavelength: wl,
            iterations,
            quantLevels,
            phaseStrokePi,
            blazedShift,
            maxIntensity: maxI,
            correlation,
            diffractionEfficiency,
            zeroOrderRatio,
            maxDiffAngleDeg
        };
    }
}

/**
 * 马赫-曾德尔干涉仪 & 离轴数字全息定量相位重建纯物理引擎 (HolographyEngine)
 * 严格零 DOM / 零 Three.js 依赖，复用核心零 GC FFT2D 引擎
 *
 * 数值重建流水线 (Takeda 频谱滤波法)：
 *   1. 物光波 O(x,y) = exp(i φ(x,y))（纯透明相位样品，明场不可见）
 *   2. 离轴参考波 R(x,y) = A_R exp(-i 2π (fx·x + fy·y) / N)
 *   3. CMOS 记录离轴全息图 I_H = |O + R|² = |O|² + |R|² + O·R* + O*·R
 *   4. 2D FFT 频谱分离出 0 级直流项与 ±1 级边带，圆窗提取 +1 级并移频至零频
 *   5. 2D IFFT 复振幅重现 -> 定量提取相位 φ̂(x,y) = arg(Ô(x,y)) 并计算重建 RMSE
 */
import { FFT2D } from '../../core/fft2d.js';

export const PHASE_SAMPLES = Object.freeze([
    { id: 'cell',      label: '红细胞',     desc: '双凹圆盘生物相位体' },
    { id: 'microlens', label: '微透镜阵',   desc: '2×2 抛物面微透镜相位' },
    { id: 'vortex',    label: '光学涡旋',   desc: '螺旋相位 (叉形条纹)' },
    { id: 'step',      label: '相位台阶',   desc: '标准标定相位方台' }
]);

export const PHASE_SAMPLE_MAP = Object.freeze(
    Object.fromEntries(PHASE_SAMPLES.map(s => [s.id, s]))
);

export class HolographyEngine {
    constructor(size = 128) {
        this.size = size;
        this.fft = new FFT2D(size);
        const N2 = size * size;

        this.truePhase = new Float32Array(N2);
        this.hologram = new Float32Array(N2);
        this.specLog = new Float32Array(N2);
        this.reconPhase = new Float32Array(N2);

        // 零 GC 工作缓冲
        this.fftRe = new Float32Array(N2);
        this.fftIm = new Float32Array(N2);
        this.shiftRe = new Float32Array(N2);
        this.shiftIm = new Float32Array(N2);
        this.filtRe = new Float32Array(N2);
        this.filtIm = new Float32Array(N2);
    }

    /**
     * 生成纯透明相位样品真实相位分布 φ(x, y)（单位：弧度）
     */
    buildSample(sampleId, phaseAmpRad = 2.2) {
        const N = this.size;
        const half = N * 0.5;
        const phi = this.truePhase;

        for (let y = 0; y < N; y++) {
            const ny = (y - half) / half; // [-1, 1]
            for (let x = 0; x < N; x++) {
                const nx = (x - half) / half;
                let val = 0;

                if (sampleId === 'cell') {
                    // 经典红细胞双凹圆盘相位轮廓（中心凹陷、外环隆起）
                    const r = Math.hypot(nx, ny) / 0.56;
                    if (r < 1.0) {
                        const r2 = r * r;
                        const profile = Math.sqrt(Math.max(0, 1 - r2)) * (0.38 + 1.55 * r2 - 0.85 * r2 * r2);
                        val = phaseAmpRad * Math.min(1.0, profile);
                    }
                } else if (sampleId === 'microlens') {
                    // 2×2 抛物面微透镜阵列
                    const centers = [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]];
                    for (let c = 0; c < 4; c++) {
                        const r = Math.hypot(nx - centers[c][0], ny - centers[c][1]) / 0.27;
                        if (r < 1.0) {
                            val = Math.max(val, phaseAmpRad * (1 - r * r));
                        }
                    }
                } else if (sampleId === 'vortex') {
                    // 拓扑荷 l=1 或 l=2 螺旋相位板（在离轴全息图中形成标志性叉形干涉位错！）
                    const r = Math.hypot(nx, ny);
                    const env = Math.exp(-Math.pow(r / 0.72, 6));
                    const theta = Math.atan2(ny, nx);
                    const charge = phaseAmpRad >= 2.2 ? 2 : 1;
                    val = Math.atan2(Math.sin(charge * theta), Math.cos(charge * theta)) * env;
                } else if (sampleId === 'step') {
                    // 带平滑斜坡的标定相位台阶（模拟光刻石英台阶）
                    const sx = this._smoothStep(0.46, 0.38, Math.abs(nx));
                    const sy = this._smoothStep(0.46, 0.38, Math.abs(ny));
                    const inner = this._smoothStep(0.20, 0.14, Math.abs(nx)) * this._smoothStep(0.20, 0.14, Math.abs(ny));
                    val = phaseAmpRad * (0.55 * sx * sy + 0.45 * inner);
                }

                phi[y * N + x] = val;
            }
        }
    }

    _smoothStep(edge0, edge1, x) {
        const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
        return t * t * (3 - 2 * t);
    }

    /**
     * 执行离轴全息图记录 + 2D FFT 边带滤波 + 移频解调定量相位重建
     * params: { sampleId, phaseAmpRad, carrierFx, carrierFy, filterRadius, refBeamOn }
     */
    evaluate(params) {
        const { sampleId, phaseAmpRad, carrierFx, carrierFy, filterRadius, refBeamOn } = params;
        this.buildSample(sampleId, phaseAmpRad);

        const N = this.size;
        const half = N >> 1;
        const twoPiOverN = (Math.PI * 2) / N;
        const phi = this.truePhase;
        const holo = this.hologram;

        // 1. CMOS 强度记录 I_H = |O + R|²
        let minH = Infinity;
        let maxH = -Infinity;
        for (let y = 0; y < N; y++) {
            for (let x = 0; x < N; x++) {
                const idx = y * N + x;
                const oRe = Math.cos(phi[idx]);
                const oIm = Math.sin(phi[idx]);

                let intensity;
                if (refBeamOn) {
                    const carrierPhase = -twoPiOverN * (carrierFx * x + carrierFy * y);
                    const rRe = Math.cos(carrierPhase);
                    const rIm = Math.sin(carrierPhase);
                    const sumRe = oRe + rRe;
                    const sumIm = oIm + rIm;
                    intensity = 0.25 * (sumRe * sumRe + sumIm * sumIm); // 归一化至 [0, 1]
                } else {
                    // 关闭参考光臂：仅普通明场成像，纯透明相位样品 |exp(iφ)|² ≡ 1 完全不可见！
                    intensity = 0.50;
                }

                holo[idx] = intensity;
                if (intensity < minH) minH = intensity;
                if (intensity > maxH) maxH = intensity;

                this.fftRe[idx] = intensity;
                this.fftIm[idx] = 0;
            }
        }

        // 2. 二维全息频谱 FFT + fftshift 居中
        this.fft.forward(this.fftRe, this.fftIm);
        this.fft.fftshift(this.fftRe, this.shiftRe);
        this.fft.fftshift(this.fftIm, this.shiftIm);

        let maxMag = 1e-9;
        for (let i = 0; i < N * N; i++) {
            const m = Math.hypot(this.shiftRe[i], this.shiftIm[i]);
            const lv = Math.log1p(m * 0.28);
            this.specLog[i] = lv;
            if (lv > maxMag) maxMag = lv;
        }
        const invMax = 1.0 / maxMag;
        for (let i = 0; i < N * N; i++) {
            this.specLog[i] *= invMax;
        }

        // 3. +1 级边带圆形频谱滤波并移频至 DC 中心 (0, 0) 解调载频
        const filtRe = this.filtRe;
        const filtIm = this.filtIm;
        filtRe.fill(0);
        filtIm.fill(0);

        const cx = half + carrierFx;
        const cy = half + carrierFy;
        const rMax = filterRadius;
        const r2Max = rMax * rMax;

        if (refBeamOn) {
            for (let dy = -rMax; dy <= rMax; dy++) {
                const sy = cy + dy;
                if (sy < 0 || sy >= N) continue;
                const dy2 = dy * dy;
                for (let dx = -rMax; dx <= rMax; dx++) {
                    const sx = cx + dx;
                    if (sx < 0 || sx >= N) continue;
                    const d2 = dx * dx + dy2;
                    if (d2 > r2Max) continue;

                    // 边缘微柔化窗口，抑制吉布斯振铃
                    const dist = Math.sqrt(d2);
                    const win = dist > rMax * 0.85
                        ? 0.5 * (1 + Math.cos(Math.PI * (dist - rMax * 0.85) / (rMax * 0.15)))
                        : 1.0;

                    // 将 +1 级边带直接写入未移位 IFFT 缓冲的零频邻域 (dx mod N, dy mod N)
                    const tx = (dx + N) % N;
                    const ty = (dy + N) % N;
                    const sIdx = sy * N + sx;
                    const tIdx = ty * N + tx;
                    filtRe[tIdx] = this.shiftRe[sIdx] * win;
                    filtIm[tIdx] = this.shiftIm[sIdx] * win;
                }
            }

            // 4. 2D IFFT 复振幅重现 -> 提取定量相位 φ̂(x, y)
            this.fft.inverse(filtRe, filtIm);
        }

        // 计算全局活塞相位偏置（确保背景零相位对齐，便于与真值对比）
        let refCos = 0;
        let refSin = 0;
        for (let y = 12; y < N - 12; y++) {
            for (let x = 12; x < N - 12; x++) {
                const idx = y * N + x;
                const est = refBeamOn ? Math.atan2(filtIm[idx], filtRe[idx]) : 0;
                const diff = est - phi[idx];
                refCos += Math.cos(diff);
                refSin += Math.sin(diff);
            }
        }
        const piston = Math.atan2(refSin, refCos);

        let sumSqErr = 0;
        let errCount = 0;
        for (let y = 0; y < N; y++) {
            for (let x = 0; x < N; x++) {
                const idx = y * N + x;
                const raw = refBeamOn ? Math.atan2(filtIm[idx], filtRe[idx]) - piston : 0;
                const wrapped = Math.atan2(Math.sin(raw), Math.cos(raw));
                this.reconPhase[idx] = wrapped;

                if (x >= 16 && x < N - 16 && y >= 16 && y < N - 16) {
                    const err = Math.atan2(Math.sin(wrapped - phi[idx]), Math.cos(wrapped - phi[idx]));
                    sumSqErr += err * err;
                    errCount++;
                }
            }
        }

        const rmseRad = Math.sqrt(sumSqErr / Math.max(1, errCount));
        const carrierMag = Math.hypot(carrierFx, carrierFy);
        const sidebandSeparated = refBeamOn && (carrierMag > filterRadius * 1.15);

        return {
            rmseRad,
            carrierMag,
            sidebandSeparated,
            fringeContrast: maxH - minH,
            centerU: cx,
            centerV: cy
        };
    }
}

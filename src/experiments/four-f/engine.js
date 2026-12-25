/**
 * 4F 空间滤波核心物理引擎 (FourFEngine)
 * 依赖 src/core/{catalog, fft2d, patterns}，零 DOM / 零 Three.js 依赖
 */
import { computeOpticalCutoff } from '../../core/catalog.js';
import { FFT2D } from '../../core/fft2d.js';
import { fillTestPattern, rgbaToGrayFloat } from '../../core/patterns.js';

export class FourFEngine {
    constructor(size = 128) {
        this.size = size;
        this.total = size * size;
        this.fft = new FFT2D(size);

        // 预分配缓冲区，消除 60fps 滑动与手绘时的 GC 分配
        this.objectData   = new Float32Array(this.total);
        this.specRe       = new Float32Array(this.total);
        this.specIm       = new Float32Array(this.total);
        this.specMagLog   = new Float32Array(this.total);
        this.filterMask   = new Float32Array(this.total);
        this.customMask   = new Float32Array(this.total);
        this.imageDataArr = new Float32Array(this.total);
        this._outRe       = new Float32Array(this.total);
        this._outIm       = new Float32Array(this.total);
        this._rawAmp      = new Float32Array(this.total);
        this.customMask.fill(1);
    }

    computeMetrics(bench) {
        const base = computeOpticalCutoff(bench.lensInch, bench.focalLength, bench.wavelength);
        const pupilRadiusPx = Math.min(this.size * 0.72, Math.max(12, base.na * base.lambdaScale * 370));
        return { ...base, pupilRadiusPx };
    }

    loadPattern(patternId) {
        fillTestPattern(patternId, this.size, this.objectData);
        this.recomputeSpectrum();
    }

    loadGrayPixels(rgba) {
        rgbaToGrayFloat(rgba, this.objectData);
        this.recomputeSpectrum();
    }

    recomputeSpectrum() {
        this.fft.computeCenteredSpectrum(this.objectData, this.specRe, this.specIm, this.specMagLog);
    }

    paintCustomMask(px, py, brushRadius, value) {
        const size = this.size;
        const r2 = brushRadius * brushRadius;
        for (let dy = -brushRadius; dy <= brushRadius; dy++) {
            const yy = py + dy;
            if (yy < 0 || yy >= size) continue;
            for (let dx = -brushRadius; dx <= brushRadius; dx++) {
                if (dx * dx + dy * dy > r2) continue;
                const xx = px + dx;
                if (xx >= 0 && xx < size) {
                    this.customMask[yy * size + xx] = value;
                }
            }
        }
    }

    resetCustomMask(value = 1) {
        this.customMask.fill(value);
    }

    evaluate(bench, filter) {
        const size = this.size;
        const total = this.total;
        const metrics = this.computeMetrics(bench);
        const cx = size / 2;
        const cy = size / 2;
        const R = filter.radius;
        const R2 = R * R;
        const R1 = Math.min(filter.innerRadius, R - 1);
        const R1_2 = R1 * R1;
        const slitHalf = Math.max(1.5, R * 0.25);
        const theta = filter.angle * Math.PI / 180;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const pupilR2 = metrics.pupilRadiusPx * metrics.pupilRadiusPx;
        const type = filter.type;

        let totalEnergy = 1e-9;
        let passEnergy = 0;

        for (let y = 0; y < size; y++) {
            const dy = y - cy;
            for (let x = 0; x < size; x++) {
                const dx = x - cx;
                const idx = y * size + x;
                const r2 = dx * dx + dy * dy;
                let h = 1;

                if (type === 'lowpass') {
                    h = r2 <= R2 ? 1 : 0;
                } else if (type === 'highpass') {
                    h = r2 >= R2 ? 1 : 0;
                } else if (type === 'bandpass') {
                    h = (r2 >= R1_2 && r2 <= R2) ? 1 : 0;
                } else if (type === 'hslit') {
                    h = Math.abs(dy) <= slitHalf ? 1 : 0;
                } else if (type === 'vslit') {
                    h = Math.abs(dx) <= slitHalf ? 1 : 0;
                } else if (type === 'rotSlit') {
                    h = Math.abs(-dx * sinT + dy * cosT) <= slitHalf ? 1 : 0;
                } else if (type === 'custom') {
                    h = this.customMask[idx];
                }

                if (bench.enableLensAperture && r2 > pupilR2) {
                    h = 0;
                }

                this.filterMask[idx] = h;
                const re = this.specRe[idx];
                const im = this.specIm[idx];
                const e = re * re + im * im;
                totalEnergy += e;
                this._outRe[idx] = re * h;
                this._outIm[idx] = im * h;
                if (h > 0.5) passEnergy += e;
            }
        }

        this.fft.inverse(this._outRe, this._outIm);

        let maxAmp = 1e-6;
        const invertImg = bench.physicalInvert;
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const srcIdx = invertImg ? ((size - 1 - y) * size + (size - 1 - x)) : (y * size + x);
                const amp = Math.hypot(this._outRe[srcIdx], this._outIm[srcIdx]);
                this._rawAmp[y * size + x] = amp;
                if (amp > maxAmp) maxAmp = amp;
            }
        }

        const invNorm = 1 / Math.max(maxAmp, 0.08);
        for (let i = 0; i < total; i++) {
            const v = this._rawAmp[i] * invNorm;
            this.imageDataArr[i] = v > 1 ? 1 : v;
        }

        return {
            transmissionRatio: Math.min(1, passEnergy / totalEnergy),
            metrics
        };
    }
}

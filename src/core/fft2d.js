/**
 * 深模块：零 GC 原生 2D Cooley-Tukey 快速傅里叶变换 (FFT / IFFT)
 * 零外部依赖，支持所有相干衍射、角谱传播、全息与 4F 滤波实验复用
 */

export class FFT2D {
    /**
     * @param {number} size 网格边长，必须为 2 的整数次幂（如 128、256）
     */
    constructor(size) {
        if ((size & (size - 1)) !== 0 || size < 2) {
            throw new Error(`FFT2D size must be a power of 2, got ${size}`);
        }
        this.size = size;
        this._lineRe = new Float32Array(size);
        this._lineIm = new Float32Array(size);
    }

    /**
     * 1D 原地 Cooley-Tukey FFT / IFFT
     */
    fft1D(re, im, invert = false) {
        const n = re.length;
        for (let i = 1, j = 0; i < n; i++) {
            let bit = n >> 1;
            for (; j & bit; bit >>= 1) j ^= bit;
            j ^= bit;
            if (i < j) {
                let t = re[i]; re[i] = re[j]; re[j] = t;
                t = im[i]; im[i] = im[j]; im[j] = t;
            }
        }
        for (let len = 2; len <= n; len <<= 1) {
            const ang = (2 * Math.PI / len) * (invert ? 1 : -1);
            const wlenRe = Math.cos(ang);
            const wlenIm = Math.sin(ang);
            const half = len >> 1;
            for (let i = 0; i < n; i += len) {
                let wRe = 1.0;
                let wIm = 0.0;
                for (let j = 0; j < half; j++) {
                    const uRe = re[i + j];
                    const uIm = im[i + j];
                    const vRe = re[i + j + half] * wRe - im[i + j + half] * wIm;
                    const vIm = re[i + j + half] * wIm + im[i + j + half] * wRe;
                    re[i + j]        = uRe + vRe;
                    im[i + j]        = uIm + vIm;
                    re[i + j + half] = uRe - vRe;
                    im[i + j + half] = uIm - vIm;
                    const nextWRe = wRe * wlenRe - wIm * wlenIm;
                    wIm = wRe * wlenIm + wIm * wlenRe;
                    wRe = nextWRe;
                }
            }
        }
        if (invert) {
            const invN = 1 / n;
            for (let i = 0; i < n; i++) {
                re[i] *= invN;
                im[i] *= invN;
            }
        }
    }

    /**
     * 2D 原地正/逆傅里叶变换（复用行/列缓冲，零每帧内存分配）
     */
    transform(re, im, invert = false) {
        const size = this.size;
        const lineRe = this._lineRe;
        const lineIm = this._lineIm;

        // 行变换
        for (let y = 0; y < size; y++) {
            const offset = y * size;
            for (let x = 0; x < size; x++) {
                lineRe[x] = re[offset + x];
                lineIm[x] = im[offset + x];
            }
            this.fft1D(lineRe, lineIm, invert);
            for (let x = 0; x < size; x++) {
                re[offset + x] = lineRe[x];
                im[offset + x] = lineIm[x];
            }
        }

        // 列变换
        for (let x = 0; x < size; x++) {
            for (let y = 0; y < size; y++) {
                lineRe[y] = re[y * size + x];
                lineIm[y] = im[y * size + x];
            }
            this.fft1D(lineRe, lineIm, invert);
            for (let y = 0; y < size; y++) {
                re[y * size + x] = lineRe[y];
                im[y * size + x] = lineIm[y];
            }
        }
    }

    forward(re, im) {
        this.transform(re, im, false);
    }

    inverse(re, im) {
        this.transform(re, im, true);
    }

    /**
     * 2D 零频象限移位 (fftshift)：将 (0,0) 移至 (N/2, N/2)，零内存分配
     */
    fftshift(src, dst) {
        const size = this.size;
        const half = size >> 1;
        for (let y = 0; y < size; y++) {
            const dy = (y + half) & (size - 1);
            const sRow = y * size;
            const dRow = dy * size;
            for (let x = 0; x < size; x++) {
                const dx = (x + half) & (size - 1);
                dst[dRow + dx] = src[sRow + x];
            }
        }
    }

    /**
     * 通过 (-1)^(x+y) 棋盘调制计算零频居中的 2D 频谱及归一化对数幅度谱
     */
    computeCenteredSpectrum(realInput, specRe, specIm, specMagLog) {
        const size = this.size;
        const total = size * size;
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const i = y * size + x;
                specRe[i] = ((x + y) & 1) ? -realInput[i] : realInput[i];
                specIm[i] = 0;
            }
        }
        this.forward(specRe, specIm);

        if (specMagLog) {
            let maxLog = 1e-6;
            for (let i = 0; i < total; i++) {
                const lg = Math.log1p(Math.hypot(specRe[i], specIm[i]) * 0.25);
                specMagLog[i] = lg;
                if (lg > maxLog) maxLog = lg;
            }
            const invMax = 1 / maxLog;
            for (let i = 0; i < total; i++) {
                specMagLog[i] *= invMax;
            }
        }
    }
}

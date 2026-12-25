/**
 * 深模块：傅里叶叠层显微 (FPM) 纯物理与叠层相位恢复计算引擎
 * 严格遵循平台铁律：零 DOM / 零 window / 零 Three.js 依赖，可直接由 Node / Python 单测验证
 *
 * 物理模型：
 *   - 高分辨率复振幅物场 O(x, y) = A(x, y) · exp(i φ(x, y))，网格 128×128，视场 51.2 μm (Δx = 0.40 μm)
 *   - 第 j 颗 LED 倾斜相干照明对应频移 (Δu_j, Δv_j) = round(NA_illu,j · L_fov / λ)
 *   - 低 NA 显微物镜复光瞳 P(u, v) = M_NA(u, v) · exp(i · 2π Δz (k_z - 1/λ))
 *   - 正向低分强度采集：I_j = |IFFT2D(Ô(u - Δu_j, v - Δv_j) · P(u, v))|² + 噪声
 *   - 叠层相位恢复：支持 rPIE / ePIE / GS 及均值正则化瞳函数像差联合校正 (Pupil Recovery)
 */
import { WAVELENGTHS } from '../../core/catalog.js';
import { FFT2D } from '../../core/fft2d.js';

export const FPM_N_HR = 128;
export const FPM_N_LR = 64;
export const FPM_FOV_UM = 51.2; // 128 × 0.40 μm

export const FPM_OBJECTIVES = Object.freeze({
    '2x': {
        key: '2x', mag: 2, na: 0.08, label: '2× NA 0.08',
        model: 'EO Plan 2× / 0.08', ringColor: 0xe2e8f0, barrelScale: 0.88,
        desc: '2× / NA 0.08 超大视场无限远平场消色差物镜 + Z 向微调座'
    },
    '4x': {
        key: '4x', mag: 4, na: 0.10, label: '4× NA 0.10',
        model: 'EO Plan 4× / 0.10', ringColor: 0xef4444, barrelScale: 1.00,
        desc: '4× / NA 0.10 无限远平场消色差物镜 + Z 向微调座'
    },
    '10x': {
        key: '10x', mag: 10, na: 0.20, label: '10× NA 0.20',
        model: 'EO Plan 10× / 0.20', ringColor: 0xfacc15, barrelScale: 1.12,
        desc: '10× / NA 0.20 无限远平场消色差物镜 + Z 向微调座'
    }
});

export const FPM_SAMPLES = Object.freeze([
    { id: 'usaf',      label: 'USAF 靶',  fullName: 'USAF 1951 分辨率靶' },
    { id: 'cells',     label: '血细胞',   fullName: '生物红细胞涂片' },
    { id: 'purePhase', label: '纯相位',   fullName: '纯相位生物切片' },
    { id: 'siemens',   label: '西门子星', fullName: '西门子星分辨率靶' },
    { id: 'ic',        label: '芯片电路', fullName: '半导体微芯片电路' },
    { id: 'fpmText',   label: '微字光栅', fullName: '高密光栅与相位水印' }
]);

export const FPM_SAMPLE_MAP = Object.freeze(
    Object.fromEntries(FPM_SAMPLES.map(s => [s.id, s]))
);

// 极简 5×7 点阵字库（零 Canvas/DOM 依赖，用于生成 USAF 标号与 FPM 微字）
const BITMAP_FONT_5X7 = Object.freeze({
    'F': ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
    'P': ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
    'M': ['10001', '11011', '10101', '10001', '10001', '10001', '10001'],
    '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100']
});

function fillRectBuf(buf, size, x0, y0, w, h, val) {
    const xStart = Math.max(0, Math.floor(x0));
    const yStart = Math.max(0, Math.floor(y0));
    const xEnd = Math.min(size, Math.floor(x0 + w));
    const yEnd = Math.min(size, Math.floor(y0 + h));
    for (let y = yStart; y < yEnd; y++) {
        const off = y * size;
        for (let x = xStart; x < xEnd; x++) {
            buf[off + x] = val;
        }
    }
}

function drawBitmapText(buf, size, text, startX, startY, scale, val) {
    let cursorX = startX;
    for (let ci = 0; ci < text.length; ci++) {
        const glyph = BITMAP_FONT_5X7[text[ci]];
        if (glyph) {
            for (let gy = 0; gy < 7; gy++) {
                for (let gx = 0; gx < 5; gx++) {
                    if (glyph[gy][gx] === '1') {
                        fillRectBuf(buf, size, cursorX + gx * scale, startY + gy * scale, scale, scale, val);
                    }
                }
            }
        }
        cursorX += 6 * scale;
    }
}

function fftShiftInPlace(re, im, size) {
    const h = size >> 1;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < h; x++) {
            const i1 = y * size + x;
            const i2 = (y + h) * size + (x + h);
            let t = re[i1]; re[i1] = re[i2]; re[i2] = t;
            t = im[i1]; im[i1] = im[i2]; im[i2] = t;

            const i3 = y * size + (x + h);
            const i4 = (y + h) * size + x;
            t = re[i3]; re[i3] = re[i4]; re[i4] = t;
            t = im[i3]; im[i3] = im[i4]; im[i4] = t;
        }
    }
}

/**
 * 纯物理系统指标计算：NA_illu、合成 NA、频谱线性重叠率与衍射分辨极限
 */
export function computeFpmMetrics(params) {
    const wl = WAVELENGTHS[params.wavelength] || WAVELENGTHS.green;
    const obj = FPM_OBJECTIVES[params.objectiveKey] || FPM_OBJECTIVES['4x'];
    const wlUm = wl.nm * 1e-3;
    const halfN = (params.ledGrid - 1) / 2;
    const maxAxisMm = halfN * params.ledPitchMm;
    const maxDiagMm = Math.hypot(maxAxisMm, maxAxisMm);
    const naIlluAxis = maxAxisMm / Math.hypot(maxAxisMm, params.ledHeightMm);
    const naIlluMax = maxDiagMm / Math.hypot(maxDiagMm, params.ledHeightMm);
    const naSyn = obj.na + naIlluMax;
    const naSynAxis = obj.na + naIlluAxis;

    const deltaNA = params.ledPitchMm / Math.hypot(params.ledPitchMm, params.ledHeightMm);
    const linearOverlap = Math.max(0, 1 - deltaNA / (2 * obj.na));

    const resRawUm = wlUm / (2 * obj.na);
    const resSynUm = wlUm / (2 * naSyn);
    const gain = naSyn / obj.na;
    const rPupil = Math.min((FPM_N_LR >> 1) - 3, Math.max(4.5, (obj.na * FPM_FOV_UM) / wlUm));

    return {
        wl, wlUm, obj, naIlluAxis, naIlluMax, naSyn, naSynAxis,
        deltaNA, linearOverlap, resRawUm, resSynUm, gain, rPupil
    };
}

export class FpmEngine {
    constructor() {
        this.nHR = FPM_N_HR;
        this.nLR = FPM_N_LR;
        this.totalHR = this.nHR * this.nHR;
        this.totalLR = this.nLR * this.nLR;
        this.cHR = this.nHR >> 1;
        this.cLR = this.nLR >> 1;
        this.scaleLR = (this.nLR / this.nHR) * (this.nLR / this.nHR);

        this.fftHR = new FFT2D(this.nHR);
        this.fftLR = new FFT2D(this.nLR);

        // 零 GC 预分配全部高分/低分复数缓冲
        this.trueAmp    = new Float32Array(this.totalHR);
        this.truePhase  = new Float32Array(this.totalHR);
        this.trueSpecRe = new Float32Array(this.totalHR);
        this.trueSpecIm = new Float32Array(this.totalHR);

        this.recSpecRe  = new Float32Array(this.totalHR);
        this.recSpecIm  = new Float32Array(this.totalHR);
        this.recObjRe   = new Float32Array(this.totalHR);
        this.recObjIm   = new Float32Array(this.totalHR);
        this.recAmp     = new Float32Array(this.totalHR);
        this.recPhase   = new Float32Array(this.totalHR);
        this.bfUpsamp   = new Float32Array(this.totalHR);
        this.specMagLog = new Float32Array(this.totalHR);

        this.pupilMask  = new Float32Array(this.totalLR);
        this.truePRe    = new Float32Array(this.totalLR);
        this.truePIm    = new Float32Array(this.totalLR);
        this.estPRe     = new Float32Array(this.totalLR);
        this.estPIm     = new Float32Array(this.totalLR);

        this._psiRe     = new Float32Array(this.totalLR);
        this._psiIm     = new Float32Array(this.totalLR);
        this._fieldRe   = new Float32Array(this.totalLR);
        this._fieldIm   = new Float32Array(this.totalLR);
        this._subRe     = new Float32Array(this.totalLR);
        this._subIm     = new Float32Array(this.totalLR);
        this._tmpMask   = new Float32Array(this.totalHR);

        this.leds = [];
        this.measAmps = [];
        this.pupilRadiusPx = 9.6;
        this._rngState = 202605;
    }

    _gaussRand() {
        this._rngState = (this._rngState * 1664525 + 1013904223) >>> 0;
        const u1 = Math.max(1e-7, this._rngState / 4294967296);
        this._rngState = (this._rngState * 1664525 + 1013904223) >>> 0;
        const u2 = this._rngState / 4294967296;
        return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    }

    /**
     * 加载高分辨率复振幅样本（零 DOM 依赖纯数学光栅生成，或接收外部上传灰度数组）
     */
    loadSample(type, customGrayFloat) {
        const N = this.nHR;
        const total = this.totalHR;
        const mask = this._tmpMask;

        if (type === 'upload' && customGrayFloat && customGrayFloat.length === total) {
            for (let i = 0; i < total; i++) {
                const lum = Math.max(0, Math.min(1, customGrayFloat[i]));
                this.trueAmp[i] = 0.22 + 0.76 * lum;
                this.truePhase[i] = (lum - 0.5) * 1.1;
            }
        } else if (type === 'usaf') {
            mask.fill(1.0);
            const drawTriplet = (x, y, w, len, horiz) => {
                for (let k = 0; k < 3; k++) {
                    if (horiz) fillRectBuf(mask, N, x, y + k * w * 2, len, w, 0.0);
                    else fillRectBuf(mask, N, x + k * w * 2, y, w, len, 0.0);
                }
            };
            // 粗组 (4px)、中组 (3px)、细组 (2px — 超过 4× NA 0.10 极限)、超细组 (1px)
            drawTriplet(12, 14, 4, 22, false);
            drawTriplet(12, 42, 4, 22, true);
            drawTriplet(46, 16, 3, 18, false);
            drawTriplet(46, 38, 3, 18, true);
            drawTriplet(76, 18, 2, 14, false);
            drawTriplet(76, 36, 2, 14, true);
            drawTriplet(98, 20, 1, 12, false);
            drawTriplet(98, 36, 1, 12, true);
            drawTriplet(16, 74, 2, 16, false);
            drawTriplet(38, 74, 2, 16, true);
            drawTriplet(64, 72, 3, 18, false);
            drawTriplet(90, 72, 1, 14, true);
            drawTriplet(90, 92, 1, 14, false);
            fillRectBuf(mask, N, 16, 98, 16, 16, 0.0);
            fillRectBuf(mask, N, 42, 98, 10, 10, 0.0);
            drawBitmapText(mask, N, '1951', 62, 100, 2, 0.0);

            for (let y = 0; y < N; y++) {
                for (let x = 0; x < N; x++) {
                    const i = y * N + x;
                    const v = mask[i];
                    this.trueAmp[i] = 0.18 + 0.80 * v;
                    const r = Math.hypot(x - 64, y - 64) / 64;
                    this.truePhase[i] = (1 - v) * 0.65 + 0.45 * Math.cos(r * 2.8);
                }
            }
        } else if (type === 'cells') {
            const cells = [
                { x: 34, y: 34, r: 15, ph: 1.45 },
                { x: 76, y: 30, r: 13, ph: 1.30 },
                { x: 102, y: 58, r: 14, ph: 1.40 },
                { x: 60, y: 66, r: 17, ph: 1.55 },
                { x: 28, y: 84, r: 14, ph: 1.35 },
                { x: 92, y: 98, r: 15, ph: 1.48 },
                { x: 56, y: 106, r: 11, ph: 1.20 }
            ];
            for (let y = 0; y < N; y++) {
                for (let x = 0; x < N; x++) {
                    const i = y * N + x;
                    let amp = 0.94;
                    let ph = 0.0;
                    for (let c = 0; c < cells.length; c++) {
                        const cl = cells[c];
                        const rn = Math.hypot(x - cl.x, y - cl.y) / cl.r;
                        if (rn < 1.0) {
                            const profile = Math.sqrt(Math.max(0, 1 - rn * rn)) * (0.42 + 1.15 * rn * rn);
                            ph += cl.ph * profile;
                            amp -= 0.24 * profile;
                            if (Math.hypot(x - (cl.x + 3), y - (cl.y - 2)) < 2.2) {
                                ph += 0.35;
                                amp -= 0.12;
                            }
                        }
                    }
                    this.trueAmp[i] = Math.max(0.25, amp);
                    this.truePhase[i] = ph;
                }
            }
        } else if (type === 'purePhase') {
            for (let y = 0; y < N; y++) {
                for (let x = 0; x < N; x++) {
                    const i = y * N + x;
                    const dx = x - 64;
                    const dy = y - 64;
                    const r = Math.hypot(dx, dy);
                    this.trueAmp[i] = 0.95; // 近乎纯透明样本，单帧明场几乎不可见
                    let ph = 0.0;
                    if (r < 42 && r > 33) ph += 0.95 * Math.sin(((r - 33) / 9) * Math.PI);
                    if (r < 16) ph += 1.35 * Math.cos((r / 16) * (Math.PI / 2));
                    const d1 = Math.hypot(dx + 20, dy + 14);
                    const d2 = Math.hypot(dx - 20, dy - 16);
                    const d3 = Math.hypot(dx - 18, dy + 18);
                    if (d1 < 9) ph += 1.1 * (1 - d1 / 9);
                    if (d2 < 8) ph += 1.0 * (1 - d2 / 8);
                    if (d3 < 7) ph += 0.9 * (1 - d3 / 7);
                    if (Math.abs(dx) < 28 && Math.abs(dy + 46) < 9) {
                        ph += 0.65 * (0.5 + 0.5 * Math.cos(dx * 1.1));
                    }
                    this.truePhase[i] = ph;
                }
            }
        } else if (type === 'siemens') {
            for (let y = 0; y < N; y++) {
                for (let x = 0; x < N; x++) {
                    const i = y * N + x;
                    const dx = x - 64;
                    const dy = y - 64;
                    const r = Math.hypot(dx, dy);
                    const ang = Math.atan2(dy, dx);
                    if (r > 6 && r < 54) {
                        const spoke = Math.cos(ang * 20) >= 0 ? 1 : 0;
                        this.trueAmp[i] = 0.20 + 0.76 * spoke;
                        this.truePhase[i] = spoke * 0.55 + 0.4 * Math.sin(r * 0.14);
                    } else if (r <= 6) {
                        this.trueAmp[i] = 0.55;
                        this.truePhase[i] = 0.90;
                    } else {
                        this.trueAmp[i] = 0.92;
                        this.truePhase[i] = 0.0;
                    }
                }
            }
        } else if (type === 'ic') {
            mask.fill(0.0);
            for (let k = 0; k < 10; k++) {
                fillRectBuf(mask, N, 14, 16 + k * 4, 44, 2, 1.0);
                fillRectBuf(mask, N, 72 + k * 4, 16, 2, 46, 1.0);
            }
            fillRectBuf(mask, N, 16, 68, 42, 42, 1.0);
            for (let gy = 0; gy < 4; gy++) {
                for (let gx = 0; gx < 4; gx++) {
                    fillRectBuf(mask, N, 20 + gx * 9, 72 + gy * 9, 5, 5, 0.0);
                }
            }
            for (let k = 0; k < 7; k++) {
                fillRectBuf(mask, N, 68, 72 + k * 6, 46, 3, 1.0);
            }
            for (let i = 0; i < total; i++) {
                const v = mask[i];
                this.trueAmp[i] = 0.22 + 0.74 * v;
                this.truePhase[i] = v * 1.15;
            }
        } else {
            // fpmText: 微字 "FPM" + 高频垂直光栅 + 隐藏圆环相位水印
            mask.fill(0.0);
            drawBitmapText(mask, N, 'FPM', 22, 24, 5, 1.0);
            for (let x = 14; x < 114; x += 4) {
                fillRectBuf(mask, N, x, 76, 2, 32, 1.0);
            }
            for (let y = 0; y < N; y++) {
                for (let x = 0; x < N; x++) {
                    const i = y * N + x;
                    const v = mask[i];
                    this.trueAmp[i] = 0.20 + 0.78 * v;
                    const r = Math.hypot(x - 64, y - 64);
                    this.truePhase[i] = 1.15 * Math.exp(-Math.pow((r - 32) / 9, 2)) + 0.4 * v;
                }
            }
        }

        // 计算高分复物场真值频谱 O_true(u, v)
        for (let i = 0; i < total; i++) {
            const a = this.trueAmp[i];
            const p = this.truePhase[i];
            this.trueSpecRe[i] = a * Math.cos(p);
            this.trueSpecIm[i] = a * Math.sin(p);
        }
        this.fftHR.forward(this.trueSpecRe, this.trueSpecIm);
        fftShiftInPlace(this.trueSpecRe, this.trueSpecIm, this.nHR);
    }

    /**
     * 构建 LED 阵列几何、复光瞳 P_true（含离焦像差）并正向模拟全部低分 CMOS 图像
     */
    buildSystemAndForward(params) {
        const metrics = computeFpmMetrics(params);
        const { wlUm, obj, rPupil } = metrics;
        this.pupilRadiusPx = rPupil;

        const cLR = this.cLR;
        const cHR = this.cHR;
        const defocusUm = params.defocusUm;
        const invLam = 1 / wlUm;
        const invLam2 = invLam * invLam;

        // 1. 真实物镜光瞳 P_true
        for (let y = 0; y < this.nLR; y++) {
            const v = y - cLR;
            const fy = v / FPM_FOV_UM;
            for (let x = 0; x < this.nLR; x++) {
                const u = x - cLR;
                const fx = u / FPM_FOV_UM;
                const idx = y * this.nLR + x;
                if (Math.hypot(u, v) <= rPupil) {
                    this.pupilMask[idx] = 1.0;
                    if (Math.abs(defocusUm) > 0.01) {
                        const kz = Math.sqrt(Math.max(0, invLam2 - fx * fx - fy * fy));
                        const ph = 2 * Math.PI * defocusUm * (kz - invLam);
                        this.truePRe[idx] = Math.cos(ph);
                        this.truePIm[idx] = Math.sin(ph);
                    } else {
                        this.truePRe[idx] = 1.0;
                        this.truePIm[idx] = 0.0;
                    }
                } else {
                    this.pupilMask[idx] = 0.0;
                    this.truePRe[idx] = 0.0;
                    this.truePIm[idx] = 0.0;
                }
            }
        }

        // 2. 构建按半径由中心向外螺旋排序的 LED 阵列
        const halfN = (params.ledGrid - 1) / 2;
        const list = [];
        for (let row = 0; row < params.ledGrid; row++) {
            for (let col = 0; col < params.ledGrid; col++) {
                const m = col - halfN;
                const n = row - halfN;
                const xMm = m * params.ledPitchMm;
                const yMm = n * params.ledPitchMm;
                const distMm = Math.hypot(xMm, yMm, params.ledHeightMm);
                const naX = xMm / distMm;
                const naY = yMm / distMm;
                const naIllu = Math.hypot(naX, naY);
                const du = Math.round((naX * FPM_FOV_UM) / wlUm);
                const dv = Math.round((naY * FPM_FOV_UM) / wlUm);
                const isBrightfield = naIllu <= obj.na + 1e-4;
                list.push({
                    row, col, m, n, xMm, yMm,
                    naX, naY, naIllu, du, dv, isBrightfield,
                    r2: m * m + n * n,
                    ang: Math.atan2(n, m)
                });
            }
        }
        list.sort((a, b) => (a.r2 - b.r2) || (a.ang - b.ang));
        list.forEach((led, idx) => { led.idx = idx; });
        this.leds = list;

        // 3. 正向仿真每颗 LED 对应的 64×64 低分强度振幅图
        this._rngState = 202605;
        const noiseStd = params.noisePct * 0.01;
        this.measAmps = new Array(list.length);

        for (let li = 0; li < list.length; li++) {
            const led = list[li];
            for (let y = 0; y < this.nLR; y++) {
                const sv = cHR + led.dv + (y - cLR);
                for (let x = 0; x < this.nLR; x++) {
                    const su = cHR + led.du + (x - cLR);
                    const idx = y * this.nLR + x;
                    if (this.pupilMask[idx] > 0.5 && su >= 0 && su < this.nHR && sv >= 0 && sv < this.nHR) {
                        const sIdx = sv * this.nHR + su;
                        const ore = this.trueSpecRe[sIdx];
                        const oim = this.trueSpecIm[sIdx];
                        const pre = this.truePRe[idx];
                        const pim = this.truePIm[idx];
                        this._subRe[idx] = ore * pre - oim * pim;
                        this._subIm[idx] = ore * pim + oim * pre;
                    } else {
                        this._subRe[idx] = 0;
                        this._subIm[idx] = 0;
                    }
                }
            }
            fftShiftInPlace(this._subRe, this._subIm, this.nLR);
            this.fftLR.inverse(this._subRe, this._subIm);

            const amp = new Float32Array(this.totalLR);
            for (let i = 0; i < this.totalLR; i++) {
                const aClean = Math.hypot(this._subRe[i], this._subIm[i]) * this.scaleLR;
                let intensity = aClean * aClean;
                if (noiseStd > 0) {
                    // 物理真实噪声：泊松散粒噪声 (∝ √I) + 极低 CMOS 暗场读出底噪
                    const sigmaI = noiseStd * (0.12 * aClean + 0.0025);
                    intensity = Math.max(0, intensity + this._gaussRand() * sigmaI);
                }
                amp[i] = Math.sqrt(intensity);
            }
            this.measAmps[li] = amp;
        }

        this.resetReconstruction();
        return metrics;
    }

    /**
     * 以中心明场低分图初始化高分估计频谱
     */
    resetReconstruction() {
        this.recSpecRe.fill(0);
        this.recSpecIm.fill(0);
        this.estPRe.set(this.pupilMask);
        this.estPIm.fill(0);

        if (!this.measAmps.length) return;
        const bfAmp = this.measAmps[0];
        for (let i = 0; i < this.totalLR; i++) {
            this._subRe[i] = bfAmp[i];
            this._subIm[i] = 0;
        }
        this.fftLR.forward(this._subRe, this._subIm);
        fftShiftInPlace(this._subRe, this._subIm, this.nLR);

        const invScale = 1 / this.scaleLR;
        for (let y = 0; y < this.nLR; y++) {
            const hy = this.cHR - this.cLR + y;
            for (let x = 0; x < this.nLR; x++) {
                const hx = this.cHR - this.cLR + x;
                const idx = y * this.nLR + x;
                const hIdx = hy * this.nHR + hx;
                this.recSpecRe[hIdx] = this._subRe[idx] * invScale;
                this.recSpecIm[hIdx] = this._subIm[idx] * invScale;
            }
        }

        this._updateSpatialFromSpectrum();
        this.bfUpsamp.set(this.recAmp);
    }

    /**
     * 执行一轮完整的叠层相位恢复迭代（支持 rPIE / ePIE / GS 及均值正则化瞳函数校正）
     */
    runOneIteration(params, iterIndex) {
        const algo = params.algorithm;
        const doPupil = params.recoverPupil && iterIndex >= 1 && algo !== 'gs';
        const invScale = 1 / this.scaleLR;
        const cHR = this.cHR;
        const cLR = this.cLR;

        const alphaObj = algo === 'gs' ? 1.0 : (algo === 'epie' ? 0.72 : 0.92);
        const regObj = algo === 'gs' ? 1e-6 : (algo === 'epie' ? 0.04 : 0.02);

        let errSum = 0;
        let refSum = 1e-9;

        for (let li = 0; li < this.leds.length; li++) {
            const led = this.leds[li];
            const ampM = this.measAmps[li];
            let o2Sum = 0;
            let o2Count = 0;

            for (let y = 0; y < this.nLR; y++) {
                const sv = cHR + led.dv + (y - cLR);
                for (let x = 0; x < this.nLR; x++) {
                    const su = cHR + led.du + (x - cLR);
                    const idx = y * this.nLR + x;
                    if (this.pupilMask[idx] > 0.5 && su >= 0 && su < this.nHR && sv >= 0 && sv < this.nHR) {
                        const sIdx = sv * this.nHR + su;
                        const ore = this.recSpecRe[sIdx];
                        const oim = this.recSpecIm[sIdx];
                        const pre = this.estPRe[idx];
                        const pim = this.estPIm[idx];
                        this._psiRe[idx] = ore * pre - oim * pim;
                        this._psiIm[idx] = ore * pim + oim * pre;
                        o2Sum += ore * ore + oim * oim;
                        o2Count++;
                    } else {
                        this._psiRe[idx] = 0;
                        this._psiIm[idx] = 0;
                    }
                }
            }

            this._fieldRe.set(this._psiRe);
            this._fieldIm.set(this._psiIm);
            fftShiftInPlace(this._fieldRe, this._fieldIm, this.nLR);
            this.fftLR.inverse(this._fieldRe, this._fieldIm);

            for (let i = 0; i < this.totalLR; i++) {
                const fr = this._fieldRe[i] * this.scaleLR;
                const fi = this._fieldIm[i] * this.scaleLR;
                const aEst = Math.hypot(fr, fi);
                const aM = ampM[i];
                const diff = aEst - aM;
                errSum += diff * diff;
                refSum += aM * aM;
                const ratio = aM / (aEst + 1e-7);
                this._fieldRe[i] = fr * ratio;
                this._fieldIm[i] = fi * ratio;
            }

            this.fftLR.forward(this._fieldRe, this._fieldIm);
            fftShiftInPlace(this._fieldRe, this._fieldIm, this.nLR);

            const regP = 0.25 * (o2Sum / Math.max(1, o2Count)) + 1e-6;

            for (let y = 0; y < this.nLR; y++) {
                const sv = cHR + led.dv + (y - cLR);
                for (let x = 0; x < this.nLR; x++) {
                    const su = cHR + led.du + (x - cLR);
                    const idx = y * this.nLR + x;
                    if (this.pupilMask[idx] > 0.5 && su >= 0 && su < this.nHR && sv >= 0 && sv < this.nHR) {
                        const sIdx = sv * this.nHR + su;
                        const dRe = this._fieldRe[idx] * invScale - this._psiRe[idx];
                        const dIm = this._fieldIm[idx] * invScale - this._psiIm[idx];
                        const ore = this.recSpecRe[sIdx];
                        const oim = this.recSpecIm[sIdx];
                        const pre = this.estPRe[idx];
                        const pim = this.estPIm[idx];

                        const pDen = pre * pre + pim * pim + regObj;
                        this.recSpecRe[sIdx] = ore + alphaObj * (pre * dRe + pim * dIm) / pDen;
                        this.recSpecIm[sIdx] = oim + alphaObj * (pre * dIm - pim * dRe) / pDen;

                        if (doPupil) {
                            const oDen = ore * ore + oim * oim + regP;
                            const npr = pre + 0.35 * (ore * dRe + oim * dIm) / oDen;
                            const npi = pim + 0.35 * (ore * dIm - oim * dRe) / oDen;
                            const pm = Math.hypot(npr, npi) + 1e-7;
                            this.estPRe[idx] = npr / pm;
                            this.estPIm[idx] = npi / pm;
                        }
                    }
                }
            }
        }

        this._updateSpatialFromSpectrum();
        const err = this.computeReconstructionErrors();
        return {
            dataRmse: Math.sqrt(errSum / refSum),
            ampRmse: err.ampRmse,
            phaseRmse: err.phaseRmse
        };
    }

    _updateSpatialFromSpectrum() {
        this.recObjRe.set(this.recSpecRe);
        this.recObjIm.set(this.recSpecIm);
        fftShiftInPlace(this.recObjRe, this.recObjIm, this.nHR);
        this.fftHR.inverse(this.recObjRe, this.recObjIm);

        // 盲 DC 全局相位对齐（不接触真值）
        const dcIdx = this.cHR * this.nHR + this.cHR;
        const dcPhase = Math.atan2(this.recSpecIm[dcIdx], this.recSpecRe[dcIdx]);
        const cosD = Math.cos(-dcPhase);
        const sinD = Math.sin(-dcPhase);

        let maxLog = 1e-6;
        for (let i = 0; i < this.totalHR; i++) {
            const re = this.recObjRe[i];
            const im = this.recObjIm[i];
            this.recAmp[i] = Math.hypot(re, im);
            const ar = re * cosD - im * sinD;
            const ai = re * sinD + im * cosD;
            this.recPhase[i] = Math.atan2(ai, ar);

            const lg = Math.log1p(Math.hypot(this.recSpecRe[i], this.recSpecIm[i]) * 0.08);
            this.specMagLog[i] = lg;
            if (lg > maxLog) maxLog = lg;
        }
        const invMax = 1 / maxLog;
        for (let i = 0; i < this.totalHR; i++) {
            this.specMagLog[i] *= invMax;
        }
    }

    computeReconstructionErrors() {
        let dotRe = 0;
        let dotIm = 0;
        for (let i = 0; i < this.totalHR; i++) {
            const tre = this.trueAmp[i] * Math.cos(this.truePhase[i]);
            const tim = this.trueAmp[i] * Math.sin(this.truePhase[i]);
            const rre = this.recObjRe[i];
            const rim = this.recObjIm[i];
            dotRe += rre * tre + rim * tim;
            dotIm += rim * tre - rre * tim;
        }
        const gPh = Math.atan2(dotIm, dotRe);
        const cG = Math.cos(-gPh);
        const sG = Math.sin(-gPh);

        let aSum = 0;
        let pSum = 0;
        for (let i = 0; i < this.totalHR; i++) {
            const da = this.recAmp[i] - this.trueAmp[i];
            aSum += da * da;
            const rre = this.recObjRe[i] * cG - this.recObjIm[i] * sG;
            const rim = this.recObjRe[i] * sG + this.recObjIm[i] * cG;
            let dp = Math.atan2(rim, rre) - this.truePhase[i];
            while (dp > Math.PI) dp -= 2 * Math.PI;
            while (dp < -Math.PI) dp += 2 * Math.PI;
            pSum += dp * dp;
        }
        return {
            ampRmse: Math.sqrt(aSum / this.totalHR),
            phaseRmse: Math.sqrt(pSum / this.totalHR)
        };
    }
}

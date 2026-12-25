/**
 * 傅里叶叠层显微 (FPM) 四联 2D 观测窗与收敛曲线渲染器 (FpmCanvas2DView)
 * 含：原始低分单帧、合成 k 空间拼图、高分重建振幅（支持可拖拽分屏对比）、定量相位/瞳像差、真实样本 3D 离屏纹理
 */
import { WAVELENGTHS } from '../../core/catalog.js';
import { FPM_N_HR, FPM_N_LR, FPM_FOV_UM } from './engine.js';

function phaseToRGB(rad) {
    const t = Math.max(0, Math.min(1, (rad + Math.PI) / (2 * Math.PI)));
    let r, g, b;
    if (t < 0.25) {
        const k = t / 0.25;
        r = 12 + k * 24; g = 24 + k * 116; b = 78 + k * 150;
    } else if (t < 0.5) {
        const k = (t - 0.25) / 0.25;
        r = 36 + k * 18; g = 140 + k * 85; b = 228 - k * 26;
    } else if (t < 0.75) {
        const k = (t - 0.5) / 0.25;
        r = 54 + k * 195; g = 225 - k * 45; b = 202 - k * 145;
    } else {
        const k = (t - 0.75) / 0.25;
        r = 249 - k * 40; g = 180 - k * 120; b = 57 + k * 165;
    }
    return [r, g, b];
}

export class FpmCanvas2DView {
    constructor({ lrCanvas, specCanvas, ampCanvas, phaseCanvas, lossCanvas, onSplitChange }) {
        this.lrCanvas = lrCanvas;
        this.specCanvas = specCanvas;
        this.ampCanvas = ampCanvas;
        this.phaseCanvas = phaseCanvas;
        this.lossCanvas = lossCanvas;
        this.onSplitChange = onSplitChange;

        this.lrCtx = lrCanvas.getContext('2d');
        this.specCtx = specCanvas.getContext('2d');
        this.ampCtx = ampCanvas.getContext('2d');
        this.phaseCtx = phaseCanvas.getContext('2d');
        this.lossCtx = lossCanvas.getContext('2d');

        // 专用于 3D 载玻片表面的真实样本离屏画布（不受分屏对比模式影响）
        this.sample3DCanvas = document.createElement('canvas');
        this.sample3DCanvas.width = FPM_N_HR;
        this.sample3DCanvas.height = FPM_N_HR;
        this.sample3DCtx = this.sample3DCanvas.getContext('2d');

        this._lrBuf = this.lrCtx.createImageData(FPM_N_HR, FPM_N_HR);
        this._specBuf = this.specCtx.createImageData(FPM_N_HR, FPM_N_HR);
        this._ampBuf = this.ampCtx.createImageData(FPM_N_HR, FPM_N_HR);
        this._phaseBuf = this.phaseCtx.createImageData(FPM_N_HR, FPM_N_HR);
        this._sample3DBuf = this.sample3DCtx.createImageData(FPM_N_HR, FPM_N_HR);

        this._draggingSplit = false;
        this._splitEnabled = false;
        this._bindSplitDrag();
    }

    _bindSplitDrag() {
        const updateFromClientX = clientX => {
            const rect = this.ampCanvas.getBoundingClientRect();
            if (rect.width <= 0) return;
            const ratio = Math.max(0.08, Math.min(0.92, (clientX - rect.left) / rect.width));
            if (this.onSplitChange) this.onSplitChange(ratio);
        };

        this._onDown = e => {
            if (!this._splitEnabled) return;
            this._draggingSplit = true;
            this.ampCanvas.setPointerCapture(e.pointerId);
            updateFromClientX(e.clientX);
        };
        this._onMove = e => {
            if (!this._draggingSplit || !this._splitEnabled) return;
            updateFromClientX(e.clientX);
        };
        this._onUp = () => { this._draggingSplit = false; };

        this.ampCanvas.addEventListener('pointerdown', this._onDown);
        this.ampCanvas.addEventListener('pointermove', this._onMove);
        this.ampCanvas.addEventListener('pointerup', this._onUp);
        this.ampCanvas.addEventListener('pointercancel', this._onUp);
    }

    render(engine, metrics, store) {
        const { params, view, runtime } = store;
        const wl = WAVELENGTHS[params.wavelength] || WAVELENGTHS.green;
        const leds = engine.leds;
        const measAmps = engine.measAmps;
        if (!leds.length || !measAmps.length) return;

        this._splitEnabled = view.ampMode === 'split';
        const N = FPM_N_HR;
        const cHR = N >> 1;
        const activeIdx = Math.max(0, Math.min(leds.length - 1, runtime.activeLedIdx));
        const activeLed = leds[activeIdx];
        const ampLR = measAmps[activeIdx];
        const rPupil = engine.pupilRadiusPx;

        // 1. 原始低分单帧 (64×64 -> 128×128，暗场适度增益)
        let maxLR = 1e-4;
        for (let i = 0; i < FPM_N_LR * FPM_N_LR; i++) {
            if (ampLR[i] > maxLR) maxLR = ampLR[i];
        }
        const lrGain = activeLed.isBrightfield ? (1.0 / Math.max(0.85, maxLR)) : (0.95 / Math.max(0.06, maxLR));
        const lrD = this._lrBuf.data;
        for (let y = 0; y < N; y++) {
            const sy = y >> 1;
            for (let x = 0; x < N; x++) {
                const sx = x >> 1;
                const v = Math.min(1, ampLR[sy * FPM_N_LR + sx] * lrGain);
                const p = (y * N + x) * 4;
                lrD[p]     = Math.round(v * wl.r * 255);
                lrD[p + 1] = Math.round(v * wl.g * 255);
                lrD[p + 2] = Math.round(v * wl.b * 255);
                lrD[p + 3] = 255;
            }
        }
        this.lrCtx.putImageData(this._lrBuf, 0, 0);

        // 2. 合成 k 空间频谱 + 子孔径拼图
        const sD = this._specBuf.data;
        const specLog = engine.specMagLog;
        for (let i = 0; i < N * N; i++) {
            const v = specLog[i];
            const p = i * 4;
            sD[p]     = Math.round(Math.min(255, v * (wl.r * 225 + 45)));
            sD[p + 1] = Math.round(Math.min(255, v * (wl.g * 225 + 45)));
            sD[p + 2] = Math.round(Math.min(255, v * (wl.b * 225 + 45)));
            sD[p + 3] = 255;
        }
        this.specCtx.putImageData(this._specBuf, 0, 0);

        const sCtx = this.specCtx;
        sCtx.save();
        const visCount = runtime.iterCount > 0 ? leds.length : runtime.scannedCount;
        sCtx.lineWidth = 0.65;
        for (let i = 0; i < Math.min(visCount, leds.length); i++) {
            const ld = leds[i];
            sCtx.strokeStyle = ld.isBrightfield ? 'rgba(100, 210, 255, 0.22)' : 'rgba(255, 159, 10, 0.16)';
            sCtx.beginPath();
            sCtx.arc(cHR + ld.du, cHR + ld.dv, rPupil, 0, Math.PI * 2);
            sCtx.stroke();
        }
        const rSyn = Math.min(cHR - 1, (metrics.naSyn * FPM_FOV_UM) / metrics.wlUm);
        sCtx.strokeStyle = 'rgba(191, 90, 242, 0.68)';
        sCtx.lineWidth = 1.0;
        sCtx.setLineDash([3, 2]);
        sCtx.beginPath();
        sCtx.arc(cHR, cHR, rSyn, 0, Math.PI * 2);
        sCtx.stroke();

        sCtx.strokeStyle = 'rgba(100, 210, 255, 0.85)';
        sCtx.beginPath();
        sCtx.arc(cHR, cHR, rPupil, 0, Math.PI * 2);
        sCtx.stroke();
        sCtx.setLineDash([]);

        sCtx.strokeStyle = activeLed.isBrightfield ? '#30d158' : '#ff9f0a';
        sCtx.lineWidth = 1.6;
        sCtx.beginPath();
        sCtx.arc(cHR + activeLed.du, cHR + activeLed.dv, rPupil, 0, Math.PI * 2);
        sCtx.stroke();
        sCtx.restore();

        // 3. 高分重建振幅 (重建 / 分屏对比 / 真值) & 3D 载玻片样本贴图
        const aD = this._ampBuf.data;
        const s3D = this._sample3DBuf.data;
        const recA = engine.recAmp;
        const gtA = engine.trueAmp;
        const bfA = engine.bfUpsamp;
        const splitX = Math.round(view.splitRatio * N);

        for (let y = 0; y < N; y++) {
            for (let x = 0; x < N; x++) {
                const i = y * N + x;
                const gVal = Math.max(0, Math.min(1, gtA[i]));
                let v = view.ampMode === 'gt'
                    ? gVal
                    : (view.ampMode === 'split' ? (x < splitX ? bfA[i] : recA[i]) : recA[i]);
                v = Math.max(0, Math.min(1, v));
                const p = i * 4;

                aD[p]     = Math.round(v * (0.25 + 0.75 * wl.r) * 255);
                aD[p + 1] = Math.round(v * (0.25 + 0.75 * wl.g) * 255);
                aD[p + 2] = Math.round(v * (0.25 + 0.75 * wl.b) * 255);
                aD[p + 3] = 255;

                s3D[p]     = Math.round(gVal * (0.25 + 0.75 * wl.r) * 255);
                s3D[p + 1] = Math.round(gVal * (0.25 + 0.75 * wl.g) * 255);
                s3D[p + 2] = Math.round(gVal * (0.25 + 0.75 * wl.b) * 255);
                s3D[p + 3] = 255;
            }
        }
        this.ampCtx.putImageData(this._ampBuf, 0, 0);
        this.sample3DCtx.putImageData(this._sample3DBuf, 0, 0);

        if (view.ampMode === 'split') {
            const aCtx = this.ampCtx;
            aCtx.save();
            aCtx.strokeStyle = '#64d2ff';
            aCtx.lineWidth = 1.5;
            aCtx.beginPath();
            aCtx.moveTo(splitX + 0.5, 0);
            aCtx.lineTo(splitX + 0.5, N);
            aCtx.stroke();
            aCtx.fillStyle = 'rgba(0,0,0,0.68)';
            aCtx.fillRect(3, N - 15, 28, 12);
            aCtx.fillRect(N - 32, N - 15, 29, 12);
            aCtx.fillStyle = '#cbd5e1';
            aCtx.font = 'bold 8px sans-serif';
            aCtx.fillText('明场', 7, N - 6);
            aCtx.fillStyle = '#64d2ff';
            aCtx.fillText('FPM', N - 27, N - 6);
            aCtx.restore();
        }

        // 4. 定量相位 / 相位真值 / 瞳函数像差
        const pD = this._phaseBuf.data;
        if (view.phaseMode === 'pupil') {
            const cLR = FPM_N_LR >> 1;
            const zoomR = Math.max(8, rPupil * 1.25);
            for (let y = 0; y < N; y++) {
                for (let x = 0; x < N; x++) {
                    const p = (y * N + x) * 4;
                    const ux = ((x - cHR) / cHR) * zoomR;
                    const vy = ((y - cHR) / cHR) * zoomR;
                    const sx = Math.round(cLR + ux);
                    const sy = Math.round(cLR + vy);
                    if (sx >= 0 && sx < FPM_N_LR && sy >= 0 && sy < FPM_N_LR && engine.pupilMask[sy * FPM_N_LR + sx] > 0.5) {
                        const idx = sy * FPM_N_LR + sx;
                        const ph = Math.atan2(engine.estPIm[idx], engine.estPRe[idx]);
                        const [r, g, b] = phaseToRGB(ph);
                        pD[p] = r; pD[p + 1] = g; pD[p + 2] = b;
                    } else {
                        pD[p] = 10; pD[p + 1] = 12; pD[p + 2] = 18;
                    }
                    pD[p + 3] = 255;
                }
            }
            this.phaseCtx.putImageData(this._phaseBuf, 0, 0);
            this.phaseCtx.save();
            this.phaseCtx.strokeStyle = 'rgba(191, 90, 242, 0.78)';
            this.phaseCtx.lineWidth = 1.2;
            this.phaseCtx.beginPath();
            this.phaseCtx.arc(cHR, cHR, (rPupil / zoomR) * cHR, 0, Math.PI * 2);
            this.phaseCtx.stroke();
            this.phaseCtx.restore();
        } else {
            const srcPh = view.phaseMode === 'gt' ? engine.truePhase : engine.recPhase;
            for (let i = 0; i < N * N; i++) {
                const [r, g, b] = phaseToRGB(srcPh[i] * 1.45);
                const p = i * 4;
                pD[p] = r; pD[p + 1] = g; pD[p + 2] = b; pD[p + 3] = 255;
            }
            this.phaseCtx.putImageData(this._phaseBuf, 0, 0);
        }

        // 5. 收敛曲线 Sparkline
        this._renderLoss(runtime.lossHistory, params.maxIters);
    }

    _renderLoss(hist, maxIters) {
        const ctx = this.lossCtx;
        const w = this.lossCanvas.width;
        const h = this.lossCanvas.height;
        ctx.clearRect(0, 0, w, h);

        if (!hist.length) {
            ctx.strokeStyle = 'rgba(255,255,255,0.12)';
            ctx.beginPath();
            ctx.moveTo(4, h / 2);
            ctx.lineTo(w - 4, h / 2);
            ctx.stroke();
            return;
        }

        // 对数坐标收敛曲线 (log10 RMSE)，清晰呈现 50–150 轮后期精细收敛趋势
        const logVals = hist.map(v => Math.log10(Math.max(1e-4, v)));
        const maxLog = Math.max(-0.5, logVals[0] + 0.1);
        const minLog = Math.min(-2.8, Math.min(...logVals) - 0.15);
        const span = Math.max(0.5, maxLog - minLog);
        const n = Math.max(maxIters, hist.length);

        ctx.beginPath();
        for (let i = 0; i < logVals.length; i++) {
            const px = 4 + (i / Math.max(1, n - 1)) * (w - 8);
            const norm = Math.max(0, Math.min(1, (logVals[i] - minLog) / span));
            const py = h - 4 - norm * (h - 8);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = '#ff9f0a';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        const lastIdx = logVals.length - 1;
        const lastX = 4 + (lastIdx / Math.max(1, n - 1)) * (w - 8);
        const lastNorm = Math.max(0, Math.min(1, (logVals[lastIdx] - minLog) / span));
        const lastY = h - 4 - lastNorm * (h - 8);
        ctx.fillStyle = '#30d158';
        ctx.beginPath();
        ctx.arc(lastX, lastY, 2.5, 0, Math.PI * 2);
        ctx.fill();
    }

    destroy() {
        this.ampCanvas.removeEventListener('pointerdown', this._onDown);
        this.ampCanvas.removeEventListener('pointermove', this._onMove);
        this.ampCanvas.removeEventListener('pointerup', this._onUp);
        this.ampCanvas.removeEventListener('pointercancel', this._onUp);
    }
}

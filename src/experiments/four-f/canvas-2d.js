/**
 * 4F 三联 2D 光学平面渲染器与频谱手绘交互 (FourFCanvas2DView)
 */
import { WAVELENGTHS, DETECTOR_SPECS } from '../../core/catalog.js';

export class FourFCanvas2DView {
    constructor({ objCanvas, fourierCanvas, imgCanvas, size = 128 }) {
        this.size = size;
        this.objCanvas = objCanvas;
        this.fourierCanvas = fourierCanvas;
        this.imgCanvas = imgCanvas;

        this.objCtx = objCanvas.getContext('2d');
        this.fourierCtx = fourierCanvas.getContext('2d');
        this.imgCtx = imgCanvas.getContext('2d');

        this._objBuf = this.objCtx.createImageData(size, size);
        this._fourierBuf = this.fourierCtx.createImageData(size, size);
        this._outBuf = this.imgCtx.createImageData(size, size);
        this._paintCleanups = [];
    }

    render(engine, store) {
        const N = this.size;
        const { bench, filter, view, runtime } = store;
        const wl = WAVELENGTHS[bench.wavelength];
        const det = DETECTOR_SPECS[bench.detectorType];
        const metrics = runtime.metrics || engine.computeMetrics(bench);
        const { pupilRadiusPx } = metrics;
        const { objectData, specMagLog, filterMask, imageDataArr } = engine;

        // 1. 物面
        const objD = this._objBuf.data;
        for (let i = 0; i < N * N; i++) {
            const v = objectData[i];
            const p = i * 4;
            objD[p]     = Math.round(v * wl.r * 255);
            objD[p + 1] = Math.round(v * wl.g * 255);
            objD[p + 2] = Math.round(v * wl.b * 255);
            objD[p + 3] = 255;
        }
        this.objCtx.putImageData(this._objBuf, 0, 0);

        // 2. 频谱面
        const fD = this._fourierBuf.data;
        for (let i = 0; i < N * N; i++) {
            const v = specMagLog[i];
            const p = i * 4;
            if (filterMask[i] > 0.5) {
                fD[p]     = Math.round(Math.min(255, v * (wl.r * 240 + 40)));
                fD[p + 1] = Math.round(Math.min(255, v * (wl.g * 240 + 40)));
                fD[p + 2] = Math.round(Math.min(255, v * (wl.b * 240 + 40)));
            } else {
                fD[p]     = Math.round(v * 55 + 22);
                fD[p + 1] = Math.round(v * 20 + 6);
                fD[p + 2] = Math.round(v * 25 + 10);
            }
            fD[p + 3] = 255;
        }
        this.fourierCtx.putImageData(this._fourierBuf, 0, 0);

        const cx = N / 2;
        const cy = N / 2;
        this.fourierCtx.strokeStyle = 'rgba(255, 159, 10, 0.80)';
        this.fourierCtx.lineWidth = 1;
        if (filter.type === 'lowpass' || filter.type === 'highpass') {
            this.fourierCtx.beginPath();
            this.fourierCtx.arc(cx, cy, filter.radius, 0, Math.PI * 2);
            this.fourierCtx.stroke();
        } else if (filter.type === 'bandpass') {
            this.fourierCtx.beginPath();
            this.fourierCtx.arc(cx, cy, filter.radius, 0, Math.PI * 2);
            this.fourierCtx.stroke();
            this.fourierCtx.beginPath();
            this.fourierCtx.arc(cx, cy, Math.min(filter.innerRadius, filter.radius - 1), 0, Math.PI * 2);
            this.fourierCtx.stroke();
        }

        if (bench.enableLensAperture && pupilRadiusPx < N * 0.68) {
            this.fourierCtx.save();
            this.fourierCtx.setLineDash([3, 3]);
            this.fourierCtx.strokeStyle = 'rgba(100, 210, 255, 0.80)';
            this.fourierCtx.lineWidth = 1;
            this.fourierCtx.beginPath();
            this.fourierCtx.arc(cx, cy, pupilRadiusPx, 0, Math.PI * 2);
            this.fourierCtx.stroke();
            this.fourierCtx.restore();
        }

        // 3. 像面 / CMOS 探测器输出
        const outD = this._outBuf.data;
        const halfW = (det.fovFracX * N) / 2;
        const halfH = (det.fovFracY * N) / 2;

        if (det.isCamera && view.cmosCropView) {
            const aspect = det.sensorWmm / det.sensorHmm;
            const dispW = aspect >= 1 ? N : Math.round(N * aspect);
            const dispH = aspect >= 1 ? Math.round(N / aspect) : N;
            const offX = Math.floor((N - dispW) / 2);
            const offY = Math.floor((N - dispH) / 2);

            for (let y = 0; y < N; y++) {
                for (let x = 0; x < N; x++) {
                    const p = (y * N + x) * 4;
                    if (x >= offX && x < offX + dispW && y >= offY && y < offY + dispH) {
                        const sx = Math.min(N - 1, Math.max(0, Math.floor((cx - halfW) + ((x - offX) / dispW) * (2 * halfW))));
                        const sy = Math.min(N - 1, Math.max(0, Math.floor((cy - halfH) + ((y - offY) / dispH) * (2 * halfH))));
                        const val = imageDataArr[sy * N + sx];
                        outD[p]     = Math.round(val * wl.r * 255);
                        outD[p + 1] = Math.round(val * wl.g * 255);
                        outD[p + 2] = Math.round(val * wl.b * 255);
                    } else {
                        outD[p] = 8; outD[p + 1] = 10; outD[p + 2] = 16;
                    }
                    outD[p + 3] = 255;
                }
            }
            this.imgCtx.putImageData(this._outBuf, 0, 0);
        } else {
            for (let y = 0; y < N; y++) {
                for (let x = 0; x < N; x++) {
                    const i = y * N + x;
                    const inside = !det.isCamera || (Math.abs(x - cx) <= halfW && Math.abs(y - cy) <= halfH);
                    const v = imageDataArr[i] * (inside ? 1.0 : 0.28);
                    const p = i * 4;
                    outD[p]     = Math.round(v * wl.r * 255);
                    outD[p + 1] = Math.round(v * wl.g * 255);
                    outD[p + 2] = Math.round(v * wl.b * 255);
                    outD[p + 3] = 255;
                }
            }
            this.imgCtx.putImageData(this._outBuf, 0, 0);

            if (det.isCamera) {
                this.imgCtx.save();
                this.imgCtx.strokeStyle = 'rgba(100, 210, 255, 0.90)';
                this.imgCtx.lineWidth = 1.2;
                this.imgCtx.setLineDash([4, 2]);
                this.imgCtx.strokeRect(cx - halfW, cy - halfH, halfW * 2, halfH * 2);
                this.imgCtx.restore();
            }
        }
    }

    bindPainting(canPaint, onPaint) {
        let painting = false;
        const handlePoint = (clientX, clientY) => {
            if (!canPaint()) return;
            const rect = this.fourierCanvas.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) return;
            const px = Math.floor(((clientX - rect.left) / rect.width) * this.size);
            const py = Math.floor(((clientY - rect.top) / rect.height) * this.size);
            onPaint(px, py);
        };

        const onDown = e => {
            if (!canPaint()) return;
            painting = true;
            this.fourierCanvas.setPointerCapture(e.pointerId);
            handlePoint(e.clientX, e.clientY);
        };
        const onMove = e => {
            if (!painting || !canPaint()) return;
            handlePoint(e.clientX, e.clientY);
        };
        const stop = () => { painting = false; };

        this.fourierCanvas.addEventListener('pointerdown', onDown);
        this.fourierCanvas.addEventListener('pointermove', onMove);
        this.fourierCanvas.addEventListener('pointerup', stop);
        this.fourierCanvas.addEventListener('pointercancel', stop);

        this._paintCleanups.push(() => {
            this.fourierCanvas.removeEventListener('pointerdown', onDown);
            this.fourierCanvas.removeEventListener('pointermove', onMove);
            this.fourierCanvas.removeEventListener('pointerup', stop);
            this.fourierCanvas.removeEventListener('pointercancel', stop);
        });
    }

    destroy() {
        this._paintCleanups.forEach(fn => fn());
        this._paintCleanups = [];
    }
}

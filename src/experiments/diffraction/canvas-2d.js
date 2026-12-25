/**
 * 菲涅耳—夫琅禾费衍射 2D 三联观测窗渲染器（孔径图 + 衍射光强图 + 中心剖面曲线）
 */

export class DiffractionCanvas2DView {
    constructor({ apertureCanvas, patternCanvas, profileCanvas, size = 128 }) {
        this.apertureCanvas = apertureCanvas;
        this.patternCanvas = patternCanvas;
        this.profileCanvas = profileCanvas;
        this.size = size;

        this.apCtx = apertureCanvas.getContext('2d');
        this.patCtx = patternCanvas.getContext('2d');
        this.profCtx = profileCanvas.getContext('2d');

        this.apImg = this.apCtx.createImageData(size, size);
        this.patImg = this.patCtx.createImageData(size, size);
    }

    render(engine, metrics, params) {
        const N = this.size;
        const { wl } = metrics;
        const useLog = params.logDisplay;

        // 1. 衍射孔径透射函数
        const apData = this.apImg.data;
        for (let i = 0; i < N * N; i++) {
            const v = engine.aperture[i];
            const idx = i * 4;
            apData[idx]     = Math.round(v * 230);
            apData[idx + 1] = Math.round(v * 242);
            apData[idx + 2] = Math.round(v * 255);
            apData[idx + 3] = 255;
        }
        this.apCtx.putImageData(this.apImg, 0, 0);

        // 2. 传播距离 z 处的二维衍射光强分布（支持线性 / 对数增强以观察微弱次级极大）
        const patData = this.patImg.data;
        const maxI = engine.maxIntensity || 1;
        const logDenom = Math.log(1 + 45);
        for (let i = 0; i < N * N; i++) {
            const norm = engine.intensity[i] / maxI;
            const v = useLog ? Math.log(1 + norm * 45) / logDenom : Math.pow(norm, 0.72);
            const idx = i * 4;
            patData[idx]     = Math.min(255, Math.round(v * wl.r * 255));
            patData[idx + 1] = Math.min(255, Math.round(v * wl.g * 255));
            patData[idx + 2] = Math.min(255, Math.round(v * wl.b * 255));
            patData[idx + 3] = 255;
        }
        this.patCtx.putImageData(this.patImg, 0, 0);

        // 3. 中心水平剖面 I(x)
        const pCtx = this.profCtx;
        const w = this.profileCanvas.width;
        const h = this.profileCanvas.height;
        pCtx.fillStyle = '#060a12';
        pCtx.fillRect(0, 0, w, h);

        pCtx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        pCtx.lineWidth = 1;
        for (let g = 1; g < 4; g++) {
            const gy = (h * g) / 4;
            pCtx.beginPath(); pCtx.moveTo(0, gy); pCtx.lineTo(w, gy); pCtx.stroke();
        }
        pCtx.beginPath(); pCtx.moveTo(w / 2, 0); pCtx.lineTo(w / 2, h); pCtx.stroke();

        const padT = 18;
        const padB = 22;
        const plotH = h - padT - padB;
        pCtx.beginPath();
        for (let x = 0; x < N; x++) {
            const norm = engine.profile[x];
            const val = useLog ? Math.log(1 + norm * 45) / logDenom : norm;
            const px = (x / (N - 1)) * w;
            const py = padT + (1 - val) * plotH;
            if (x === 0) pCtx.moveTo(px, py); else pCtx.lineTo(px, py);
        }
        pCtx.strokeStyle = wl.css;
        pCtx.lineWidth = 1.9;
        pCtx.stroke();

        pCtx.lineTo(w, padT + plotH);
        pCtx.lineTo(0, padT + plotH);
        pCtx.closePath();
        pCtx.fillStyle = `${wl.css}26`;
        pCtx.fill();

        pCtx.fillStyle = 'rgba(226, 232, 240, 0.80)';
        pCtx.font = '10px monospace';
        pCtx.fillText(`z=${params.distanceMm}mm`, 6, 13);
        pCtx.fillStyle = 'rgba(148, 163, 184, 0.72)';
        pCtx.fillText(`F=${metrics.fresnelNumber.toFixed(2)}`, 6, h - 6);
    }

    destroy() {}
}

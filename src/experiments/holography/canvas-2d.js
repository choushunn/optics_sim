/**
 * 离轴数字全息 2D 三联观测窗渲染器：
 * 1. CMOS 离轴干涉全息图 I_H(x, y)
 * 2. 2D 傅里叶全息频谱 |F{I_H}|（带 0 级与 +1 级滤波圆窗高亮圈）
 * 3. 数值解调重建定量相位图 φ̂(x, y)（类 Turbo/Viridis 科研伪彩）
 */
import { WAVELENGTHS } from '../../core/catalog.js';

function phaseToRgb(rad) {
    // 将相位 [-π, π] 映射至高对比科学彩虹/Twilight 伪彩
    const t = Math.max(0, Math.min(1, (rad + Math.PI) / (Math.PI * 2)));
    const r = Math.max(0, Math.min(1, 0.5 + 0.5 * Math.cos(Math.PI * 2 * (t - 0.82))));
    const g = Math.max(0, Math.min(1, 0.5 + 0.5 * Math.cos(Math.PI * 2 * (t - 0.50))));
    const b = Math.max(0, Math.min(1, 0.5 + 0.5 * Math.cos(Math.PI * 2 * (t - 0.18))));
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

export class HolographyCanvas2DView {
    constructor({ holoCanvas, specCanvas, phaseCanvas, size = 128 }) {
        this.holoCanvas = holoCanvas;
        this.specCanvas = specCanvas;
        this.phaseCanvas = phaseCanvas;
        this.size = size;

        this.hCtx = holoCanvas.getContext('2d');
        this.sCtx = specCanvas.getContext('2d');
        this.pCtx = phaseCanvas.getContext('2d');

        this.hImg = this.hCtx.createImageData(size, size);
        this.sImg = this.sCtx.createImageData(size, size);
        this.pImg = this.pCtx.createImageData(size, size);
    }

    render(engine, metrics, params) {
        const N = this.size;
        const wl = WAVELENGTHS[params.wavelength] || WAVELENGTHS.red;

        // 1. 离轴干涉全息图 I_H(x, y)
        const hData = this.hImg.data;
        for (let i = 0; i < N * N; i++) {
            const v = engine.hologram[i];
            const idx = i * 4;
            hData[idx]     = Math.round(v * wl.r * 255);
            hData[idx + 1] = Math.round(v * wl.g * 255);
            hData[idx + 2] = Math.round(v * wl.b * 255);
            hData[idx + 3] = 255;
        }
        this.hCtx.putImageData(this.hImg, 0, 0);

        // 2. 全息频谱 |F{I_H}| + 0 级与 +1 级滤波圆窗标示
        const sData = this.sImg.data;
        for (let i = 0; i < N * N; i++) {
            const v = engine.specLog[i];
            const idx = i * 4;
            sData[idx]     = Math.min(255, Math.round(Math.pow(v, 0.85) * 255));
            sData[idx + 1] = Math.min(255, Math.round(Math.pow(v, 1.45) * 215));
            sData[idx + 2] = Math.min(255, Math.round(Math.pow(v, 2.2) * 140));
            sData[idx + 3] = 255;
        }
        this.sCtx.putImageData(this.sImg, 0, 0);

        // 叠加 +1 级滤波选区绿圈与 0 级参考十字
        const sCtx = this.sCtx;
        sCtx.save();
        sCtx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
        sCtx.lineWidth = 1;
        sCtx.beginPath();
        sCtx.moveTo(N / 2 - 4, N / 2); sCtx.lineTo(N / 2 + 4, N / 2);
        sCtx.moveTo(N / 2, N / 2 - 4); sCtx.lineTo(N / 2, N / 2 + 4);
        sCtx.stroke();

        if (params.refBeamOn) {
            sCtx.strokeStyle = metrics.sidebandSeparated ? '#30d158' : '#ff453a';
            sCtx.lineWidth = 1.6;
            sCtx.beginPath();
            sCtx.arc(metrics.centerU, metrics.centerV, params.filterRadius, 0, Math.PI * 2);
            sCtx.stroke();

            sCtx.fillStyle = metrics.sidebandSeparated ? '#30d158' : '#ff453a';
            sCtx.font = 'bold 9.5px monospace';
            sCtx.fillText('+1', Math.min(N - 18, metrics.centerU + params.filterRadius + 2), Math.max(10, metrics.centerV + 3));
        }
        sCtx.restore();

        // 3. 定量重建相位图 φ̂(x, y)（支持切换真值对比）
        const pData = this.pImg.data;
        const srcField = params.showGroundTruth ? engine.truePhase : engine.reconPhase;
        for (let i = 0; i < N * N; i++) {
            const [r, g, b] = phaseToRgb(srcField[i]);
            const idx = i * 4;
            pData[idx]     = r;
            pData[idx + 1] = g;
            pData[idx + 2] = b;
            pData[idx + 3] = 255;
        }
        this.pCtx.putImageData(this.pImg, 0, 0);
    }

    destroy() {}
}

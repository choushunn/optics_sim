/**
 * 迈克尔逊干涉仪 2D 观测窗渲染器（干涉条纹图 + 水平光强剖面 & 可见度曲线）
 */

export class MichelsonCanvas2DView {
    constructor({ fringeCanvas, profileCanvas, size = 160 }) {
        this.fringeCanvas = fringeCanvas;
        this.profileCanvas = profileCanvas;
        this.size = size;

        this.fringeCtx = fringeCanvas.getContext('2d');
        this.profileCtx = profileCanvas.getContext('2d');
        this.imgData = this.fringeCtx.createImageData(size, size);
    }

    render(engine, metrics) {
        const N = this.size;

        // 1. 渲染二维干涉条纹图（含极淡中心十字准星，方便数条纹吞吐）
        this.imgData.data.set(engine.rgba);
        this.fringeCtx.putImageData(this.imgData, 0, 0);

        const ctx = this.fringeCtx;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(0, N / 2); ctx.lineTo(N, N / 2);
        ctx.moveTo(N / 2, 0); ctx.lineTo(N / 2, N);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(100, 210, 255, 0.72)';
        ctx.beginPath();
        ctx.arc(N / 2, N / 2, 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // 2. 渲染水平截线光强分布 I(x) + 底部相干包络参考
        const pCtx = this.profileCtx;
        const w = this.profileCanvas.width;
        const h = this.profileCanvas.height;

        pCtx.fillStyle = '#060a12';
        pCtx.fillRect(0, 0, w, h);

        // 背景网格
        pCtx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        pCtx.lineWidth = 1;
        for (let g = 1; g < 4; g++) {
            const gy = (h * g) / 4;
            pCtx.beginPath(); pCtx.moveTo(0, gy); pCtx.lineTo(w, gy); pCtx.stroke();
        }
        pCtx.beginPath(); pCtx.moveTo(w / 2, 0); pCtx.lineTo(w / 2, h); pCtx.stroke();

        // 光强剖面折线 + 渐变填充
        const padTop = 18;
        const padBot = 24;
        const plotH = h - padTop - padBot;

        pCtx.beginPath();
        for (let i = 0; i < N; i++) {
            const x = (i / (N - 1)) * w;
            const y = padTop + (1 - engine.profile[i]) * plotH;
            if (i === 0) pCtx.moveTo(x, y); else pCtx.lineTo(x, y);
        }
        pCtx.strokeStyle = metrics.src.css;
        pCtx.lineWidth = 1.8;
        pCtx.stroke();

        pCtx.lineTo(w, padTop + plotH);
        pCtx.lineTo(0, padTop + plotH);
        pCtx.closePath();
        pCtx.fillStyle = metrics.src.isWhite ? 'rgba(248, 250, 252, 0.14)' : `${metrics.src.css}28`;
        pCtx.fill();

        // 顶部与底部数值标注
        pCtx.fillStyle = 'rgba(226, 232, 240, 0.78)';
        pCtx.font = '10px monospace';
        pCtx.fillText(`I(x) · V=${(metrics.visibility * 100).toFixed(0)}%`, 7, 13);
        pCtx.fillStyle = 'rgba(148, 163, 184, 0.72)';
        pCtx.fillText(`OPD ${metrics.opdCenterUm >= 0 ? '+' : ''}${metrics.opdCenterUm.toFixed(1)} μm`, 7, h - 7);
    }

    destroy() {}
}

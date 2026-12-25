/**
 * 光栅光谱仪 2D 科研观测窗渲染器：
 * 1. Hamamatsu S11639-01 线阵焦面彩色光谱条纹（同时投射到 3D 接收屏）
 * 2. 衍射角分布与多级次色散图 θ_m(λ)
 */

export class GratingCanvas2DView {
    constructor({ spectrumCanvas, angleCanvas }) {
        this.spectrumCanvas = spectrumCanvas;
        this.angleCanvas = angleCanvas;
        this.sCtx = spectrumCanvas.getContext('2d');
        this.aCtx = angleCanvas.getContext('2d');
    }

    renderAll(res) {
        this.renderSpectrumStrip(res);
        this.renderAngleChart(res);
    }

    renderSpectrumStrip(res) {
        const ctx = this.sCtx;
        const w = this.spectrumCanvas.width;
        const h = this.spectrumCanvas.height;

        ctx.fillStyle = '#05080f';
        ctx.fillRect(0, 0, w, h);

        // 刻度网格（以 +1 级中心角为中线，跨度 ±22°）
        const centerDeg = res.meanOrder1Deg;
        const halfSpan = 22;

        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = 1;
        for (let i = 1; i < 6; i++) {
            const x = (w * i) / 6;
            ctx.beginPath(); ctx.moveTo(x, 14); ctx.lineTo(x, h - 18); ctx.stroke();
        }

        // 在线阵屏幕上渲染落入视野的全部色散谱线（带真实高斯线宽光晕）
        for (const ray of res.order1Rays) {
            const u = 0.5 + (ray.thetaMDeg - centerDeg) / (halfSpan * 2);
            if (u < 0.04 || u > 0.96) continue;
            const px = u * w;

            const grad = ctx.createLinearGradient(px - 10, 0, px + 10, 0);
            grad.addColorStop(0.0, 'rgba(0,0,0,0)');
            grad.addColorStop(0.5, ray.css);
            grad.addColorStop(1.0, 'rgba(0,0,0,0)');
            ctx.fillStyle = grad;
            ctx.globalAlpha = Math.min(1, 0.35 + ray.intensity * 0.65);
            ctx.fillRect(px - 10, 18, 20, h - 38);

            ctx.globalAlpha = 1.0;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(px - 1, 18, 2, h - 38);

            ctx.fillStyle = ray.css;
            ctx.font = 'bold 9px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(ray.label, px, h - 6);
        }

        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.font = '9.5px monospace';
        ctx.fillText(`m=+1 色散屏  Δθ=${res.order1SpanDeg.toFixed(1)}°`, 8, 12);
    }

    renderAngleChart(res) {
        const ctx = this.aCtx;
        const w = this.angleCanvas.width;
        const h = this.angleCanvas.height;

        ctx.fillStyle = '#060a12';
        ctx.fillRect(0, 0, w, h);

        const padL = 12;
        const padR = 12;
        const padT = 20;
        const padB = 22;
        const pw = w - padL - padR;
        const ph = h - padT - padB;

        // 角度轴：-70° ~ +70°
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = 1;
        for (let r = 0; r <= 3; r++) {
            const y = padT + (ph * r) / 3;
            ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + pw, y); ctx.stroke();
        }
        const zeroX = padL + pw / 2;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
        ctx.beginPath(); ctx.moveTo(zeroX, padT); ctx.lineTo(zeroX, padT + ph); ctx.stroke();

        for (const ray of res.rays) {
            const u = (ray.thetaMDeg + 70) / 140;
            if (u < 0 || u > 1) continue;
            const x = padL + u * pw;
            const barH = ray.intensity * ph * 0.92;
            const y = padT + ph - barH;

            ctx.strokeStyle = ray.order === 0 ? '#e2e8f0' : ray.css;
            ctx.lineWidth = ray.order === 0 ? 2.4 : 2.0;
            ctx.beginPath();
            ctx.moveTo(x, padT + ph);
            ctx.lineTo(x, y);
            ctx.stroke();

            ctx.fillStyle = ray.order === 0 ? '#ffffff' : ray.css;
            ctx.beginPath();
            ctx.arc(x, y, 2.4, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.font = '9.5px monospace';
        ctx.fillText(`Dθ=${res.meanDispMradPerNm.toFixed(2)} mrad/nm`, 8, 13);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
        ctx.fillText('-70°', padL, h - 6);
        ctx.fillText('0°(法线)', zeroX - 20, h - 6);
        ctx.fillText('+70°', padL + pw - 22, h - 6);
    }

    destroy() {}
}

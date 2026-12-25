/**
 * 法布里-珀罗干涉仪 2D 科研观测窗渲染器：
 * 1. 2D 锐利多光束等倾同心环（Haidinger Rings）
 * 2. 1D 艾里透射光谱扫描曲线 T(δ)（标注 FSR 与 FWHM）
 */

export class FabryPerotCanvas2DView {
    constructor({ ringsCanvas, airyCanvas }) {
        this.ringsCanvas = ringsCanvas;
        this.airyCanvas = airyCanvas;
        this.rCtx = ringsCanvas.getContext('2d');
        this.aCtx = airyCanvas.getContext('2d');
        this._img = this.rCtx.createImageData(ringsCanvas.width, ringsCanvas.height);
    }

    renderAll(engine, result) {
        this.renderRings(engine, result);
        this.renderAiry(engine, result);
    }

    renderRings(engine, result) {
        const N = engine.size;
        const { r, g, b } = result.source;
        const hasDoublet = result.hasDoublet;
        const f1 = engine.ringField;
        const f2 = engine.ringField2;
        const data = this._img.data;

        for (let i = 0; i < N * N; i++) {
            const v1 = Math.pow(f1[i], 0.72);
            const v2 = hasDoublet ? Math.pow(f2[i], 0.72) : 0;
            const p = i * 4;
            if (hasDoublet) {
                // D1(金黄) 与 D2(橙红) 轻微色差区分双线
                const cr = Math.min(1, v1 * 1.0 + v2 * 0.95);
                const cg = Math.min(1, v1 * 0.85 + v2 * 0.42);
                const cb = Math.min(1, v1 * 0.16 + v2 * 0.08);
                data[p]     = Math.round(cr * 255);
                data[p + 1] = Math.round(cg * 255);
                data[p + 2] = Math.round(cb * 255);
            } else {
                data[p]     = Math.round(Math.min(1, v1 * r * 1.15) * 255);
                data[p + 1] = Math.round(Math.min(1, v1 * g * 1.15) * 255);
                data[p + 2] = Math.round(Math.min(1, v1 * b * 1.15) * 255);
            }
            data[p + 3] = 255;
        }
        this.rCtx.putImageData(this._img, 0, 0);
    }

    renderAiry(engine, result) {
        const ctx = this.aCtx;
        const w = this.airyCanvas.width;
        const h = this.airyCanvas.height;

        ctx.fillStyle = '#060a12';
        ctx.fillRect(0, 0, w, h);

        const padL = 10;
        const padR = 10;
        const padT = 18;
        const padB = 20;
        const pw = w - padL - padR;
        const ph = h - padT - padB;

        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = 1;
        for (let r = 0; r <= 4; r++) {
            const y = padT + (ph * r) / 4;
            ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + pw, y); ctx.stroke();
        }
        for (let c = 0; c <= 4; c++) {
            const x = padL + (pw * c) / 4;
            ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ph); ctx.stroke();
        }

        // 主谱线艾里函数曲线
        const drawCurve = (arr, color, fillAlpha) => {
            ctx.beginPath();
            for (let i = 0; i < arr.length; i++) {
                const x = padL + (i / (arr.length - 1)) * pw;
                const y = padT + (1 - arr[i]) * ph;
                if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.9;
            ctx.stroke();

            if (fillAlpha) {
                ctx.lineTo(padL + pw, padT + ph);
                ctx.lineTo(padL, padT + ph);
                ctx.closePath();
                ctx.fillStyle = fillAlpha;
                ctx.fill();
            }
        };

        drawCurve(engine.airyCurve, result.source.css, `${result.source.css}26`);
        if (result.hasDoublet) {
            drawCurve(engine.airyCurve2, '#fb923c', 'rgba(251, 146, 60, 0.16)');
        }

        ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.font = '10px monospace';
        ctx.fillText(`ℱ=${result.finesse.toFixed(1)}  FSR=${result.fsrGhz.toFixed(0)}GHz`, 8, 12);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
        ctx.fillText('0', padL, h - 5);
        ctx.fillText('1 FSR', padL + pw * 0.43, h - 5);
        ctx.fillText('2 FSR', padL + pw - 28, h - 5);
    }

    destroy() {}
}

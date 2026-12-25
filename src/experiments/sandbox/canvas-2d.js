/**
 * 自由光路沙盒 2D 多标签定量分析渲染器：
 * 1. 光斑剖面 (2D Beam Profile + 1D 强度分布曲线)
 * 2. 点列图 (Spot Diagram + RMS 半径 µm)
 * 3. 光程表 (Optical Path Length 逐面累积柱状图)
 */

export class SandboxCanvas2DView {
    constructor({ profileCanvas, spotCanvas, oplCanvas }) {
        this.profileCanvas = profileCanvas;
        this.spotCanvas = spotCanvas;
        this.oplCanvas = oplCanvas;

        this.pCtx = profileCanvas.getContext('2d');
        this.sCtx = spotCanvas.getContext('2d');
        this.oCtx = oplCanvas.getContext('2d');
    }

    renderAll(res) {
        this.renderBeamProfile(res);
        this.renderSpotDiagram(res);
        this.renderOplChart(res);
    }

    renderBeamProfile(res) {
        const ctx = this.pCtx;
        const w = this.profileCanvas.width;
        const h = this.profileCanvas.height;
        ctx.fillStyle = '#05080f';
        ctx.fillRect(0, 0, w, h);

        const stats = res.primaryStats;
        const det = res.activeDetector;
        if (!stats || !det || stats.hitCount === 0) {
            ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
            ctx.font = '11px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('无光线命中探测器', w / 2, h / 2);
            ctx.textAlign = 'left';
            return;
        }

        const halfW = (det.diameterMm || 36) * 0.5;
        const bins = 48;
        const hist = new Float32Array(bins);
        const histR = new Float32Array(bins);
        const histG = new Float32Array(bins);
        const histB = new Float32Array(bins);

        for (const hit of stats.hits) {
            const u = (hit.localZMm + halfW) / (2 * halfW);
            const b = Math.floor(u * bins);
            if (b < 0 || b >= bins) continue;
            const r = ((hit.hex >> 16) & 255) / 255;
            const g = ((hit.hex >> 8) & 255) / 255;
            const bl = (hit.hex & 255) / 255;
            // 高斯展宽 3 个 bin 模拟真实像素光斑
            for (let d = -2; d <= 2; d++) {
                const idx = b + d;
                if (idx < 0 || idx >= bins) continue;
                const wt = hit.intensity * Math.exp(-0.5 * d * d);
                hist[idx] += wt;
                histR[idx] += wt * r;
                histG[idx] += wt * g;
                histB[idx] += wt * bl;
            }
        }

        let maxV = 1e-6;
        for (let i = 0; i < bins; i++) if (hist[i] > maxV) maxV = hist[i];

        // 上半部：彩色 2D 光斑带
        const stripH = Math.round(h * 0.44);
        for (let i = 0; i < bins; i++) {
            const norm = hist[i] / maxV;
            if (norm < 0.01) continue;
            const x = (i / bins) * w;
            const bw = w / bins + 1;
            const cr = Math.min(255, Math.round((histR[i] / maxV) * 280));
            const cg = Math.min(255, Math.round((histG[i] / maxV) * 280));
            const cb = Math.min(255, Math.round((histB[i] / maxV) * 280));
            const grad = ctx.createLinearGradient(0, 14, 0, 14 + stripH);
            grad.addColorStop(0.0, 'rgba(0,0,0,0)');
            grad.addColorStop(0.5, `rgb(${cr},${cg},${cb})`);
            grad.addColorStop(1.0, 'rgba(0,0,0,0)');
            ctx.fillStyle = grad;
            ctx.fillRect(x, 14, bw, stripH);
        }

        // 下半部：1D 强度剖面曲线
        const baseY = h - 14;
        const plotH = h - stripH - 34;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
        ctx.beginPath();
        ctx.moveTo(8, baseY); ctx.lineTo(w - 8, baseY);
        ctx.stroke();

        ctx.beginPath();
        for (let i = 0; i < bins; i++) {
            const x = 8 + (i / (bins - 1)) * (w - 16);
            const y = baseY - (hist[i] / maxV) * plotH;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = '#64d2ff';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.font = '9.5px monospace';
        ctx.fillText(`${det.name} · Hits ${stats.hitCount}`, 6, 11);
    }

    renderSpotDiagram(res) {
        const ctx = this.sCtx;
        const w = this.spotCanvas.width;
        const h = this.spotCanvas.height;
        const cx = w / 2;
        const cy = h / 2;
        const R = Math.min(w, h) * 0.38;

        ctx.fillStyle = '#060a12';
        ctx.fillRect(0, 0, w, h);

        // 靶面同心圆刻度
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
        ctx.lineWidth = 1;
        [0.33, 0.66, 1.0].forEach(f => {
            ctx.beginPath();
            ctx.arc(cx, cy, R * f, 0, Math.PI * 2);
            ctx.stroke();
        });
        ctx.beginPath();
        ctx.moveTo(cx - R - 6, cy); ctx.lineTo(cx + R + 6, cy);
        ctx.moveTo(cx, cy - R - 6); ctx.lineTo(cx, cy + R + 6);
        ctx.stroke();

        const stats = res.primaryStats;
        const det = res.activeDetector;
        if (!stats || !det || stats.hitCount === 0) {
            ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
            ctx.font = '10px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('等待命中', cx, cy + 3);
            ctx.textAlign = 'left';
            return;
        }

        const halfW = (det.diameterMm || 36) * 0.5;
        for (let i = 0; i < stats.hits.length; i++) {
            const hit = stats.hits[i];
            const px = cx + (hit.localZMm / halfW) * R;
            // 轻微纵向散开不同波长，便于观察色差分离
            const py = cy + ((hit.wavelengthNm - 540) / 140) * (R * 0.35);
            const hexCss = '#' + hit.hex.toString(16).padStart(6, '0');
            ctx.fillStyle = hexCss;
            ctx.beginPath();
            ctx.arc(px, py, 3.0, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
        ctx.font = '9.5px monospace';
        const rmsText = stats.rmsRadiusMm >= 1
            ? `RMS ${stats.rmsRadiusMm.toFixed(2)} mm`
            : `RMS ${stats.rmsRadiusUm.toFixed(0)} µm`;
        ctx.fillText(rmsText, 6, 12);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
        ctx.fillText(`z̄=${stats.meanZMm.toFixed(1)}mm`, 6, h - 5);
    }

    renderOplChart(res) {
        const ctx = this.oCtx;
        const w = this.oplCanvas.width;
        const h = this.oplCanvas.height;
        ctx.fillStyle = '#060a12';
        ctx.fillRect(0, 0, w, h);

        const rows = res.trace.oplRows.slice(0, 6);
        if (rows.length === 0) {
            ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
            ctx.font = '10px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('无主光线光程记录', w / 2, h / 2);
            ctx.textAlign = 'left';
            return;
        }

        const maxOpl = Math.max(100, ...rows.map(r => r.oplMm));
        const rowH = Math.floor((h - 24) / rows.length);

        ctx.font = '9px monospace';
        rows.forEach((row, idx) => {
            const y = 18 + idx * rowH;
            const barW = Math.max(4, (row.oplMm / maxOpl) * (w - 92));
            ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
            ctx.fillText(row.compName.slice(0, 7), 6, y + 10);
            ctx.fillStyle = 'rgba(10, 132, 255, 0.55)';
            ctx.fillRect(62, y + 2, barW, Math.max(6, rowH - 6));
            ctx.fillStyle = '#64d2ff';
            ctx.fillText(`${row.oplMm.toFixed(0)}`, 66 + barW, y + 10);
        });

        ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.fillText('主光线累积光程 OPL (mm)', 6, 11);
    }

    destroy() {}
}

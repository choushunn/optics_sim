/**
 * 偏振光学 2D 三联科研观测窗渲染器：
 * 1. 波片后偏振椭圆（带实时旋转电场箭头 + 检偏器轴线）
 * 2. 邦加球投影（Poincaré Sphere，实时标出 P₁ → W₁ → W₂ 偏振演化轨迹）
 * 3. 检偏器透射曲线 I(θ_P2)（验证马吕斯 cos²θ 与圆偏振等强响应）
 */
import { WAVELENGTHS } from '../../core/catalog.js';

export class PolarizationCanvas2DView {
    constructor({ ellipseCanvas, poincareCanvas, malusCanvas }) {
        this.ellipseCanvas = ellipseCanvas;
        this.poincareCanvas = poincareCanvas;
        this.malusCanvas = malusCanvas;

        this.eCtx = ellipseCanvas.getContext('2d');
        this.pCtx = poincareCanvas.getContext('2d');
        this.mCtx = malusCanvas.getContext('2d');
    }

    renderAll(engine, result, params, phase = 0) {
        const wl = WAVELENGTHS[params.wavelength] || WAVELENGTHS.red;
        this.renderEllipse(result.stages[3], result.preAnalyzer, params.p2Deg, wl.css, phase);
        this.renderPoincare(result.stokes);
        this.renderMalus(engine.malusCurve, params.p2Deg, result.transmittance, wl.css);
    }

    renderEllipse(jones, stokes, analyzerDeg, colorCss, phase) {
        const ctx = this.eCtx;
        const w = this.ellipseCanvas.width;
        const h = this.ellipseCanvas.height;
        const cx = w / 2;
        const cy = h / 2;
        const R = w * 0.36;

        ctx.fillStyle = '#060a12';
        ctx.fillRect(0, 0, w, h);

        // 坐标轴与单位参考圆（0° 竖直 +Y，90° 水平 +Z）
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.moveTo(cx, 12); ctx.lineTo(cx, h - 12);
        ctx.moveTo(12, cy); ctx.lineTo(w - 12, cy);
        ctx.stroke();

        // 检偏器透振轴虚线 (紫色)
        const aRad = (analyzerDeg * Math.PI) / 180;
        const adz = Math.sin(aRad) * (R + 10);
        const ady = Math.cos(aRad) * (R + 10);
        ctx.save();
        ctx.strokeStyle = 'rgba(191, 90, 242, 0.72)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(cx - adz, cy + ady);
        ctx.lineTo(cx + adz, cy - ady);
        ctx.stroke();
        ctx.restore();

        // 绘制偏振椭圆轨迹：Re{ E * exp(-i*t) }
        ctx.beginPath();
        for (let i = 0; i <= 96; i++) {
            const t = (i / 96) * Math.PI * 2;
            const c = Math.cos(t);
            const s = Math.sin(t);
            const ey = jones.yr * c + jones.yi * s;
            const ez = jones.zr * c + jones.zi * s;
            const px = cx + ez * R;
            const py = cy - ey * R;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = colorCss;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // 当前瞬时电场矢量箭头 E(t)
        const ct = Math.cos(phase);
        const st = Math.sin(phase);
        const eyNow = jones.yr * ct + jones.yi * st;
        const ezNow = jones.zr * ct + jones.zi * st;
        const tx = cx + ezNow * R;
        const ty = cy - eyNow * R;

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(tx, ty, 3.6, 0, Math.PI * 2);
        ctx.fill();

        // 标注坐标轴与旋向
        ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
        ctx.font = '10px monospace';
        ctx.fillText('Y(0°)', cx + 4, 14);
        ctx.fillText('Z(90°)', w - 38, cy - 4);
        ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.fillText(`χ=${stokes.chiDeg.toFixed(0)}°`, 7, h - 7);
    }

    renderPoincare(stokesList) {
        const ctx = this.pCtx;
        const w = this.poincareCanvas.width;
        const h = this.poincareCanvas.height;
        const cx = w / 2;
        const cy = h / 2;
        const R = w * 0.36;

        ctx.fillStyle = '#060a12';
        ctx.fillRect(0, 0, w, h);

        // 等轴测球面投影 (S1 前左, S2 前右, S3 竖直向上)
        const proj = (s1, s2, s3) => {
            const x = (-0.68 * s1 + 0.74 * s2) * R;
            const y = (0.28 * s1 + 0.24 * s2 - 0.92 * s3) * R;
            return [cx + x, cy + y];
        };

        // 球体外轮廓
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.30)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.stroke();

        // 赤道（全部线偏振态 S3 = 0）
        ctx.strokeStyle = 'rgba(100, 210, 255, 0.32)';
        ctx.beginPath();
        for (let i = 0; i <= 64; i++) {
            const a = (i / 64) * Math.PI * 2;
            const [px, py] = proj(Math.cos(a), Math.sin(a), 0);
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // 主经线 (S2 = 0)
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.beginPath();
        for (let i = 0; i <= 64; i++) {
            const a = (i / 64) * Math.PI * 2;
            const [px, py] = proj(Math.cos(a), 0, Math.sin(a));
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // 三主轴 S1 / S2 / S3
        const axes = [
            { v: [1.15, 0, 0], label: 'S₁' },
            { v: [0, 1.15, 0], label: 'S₂' },
            { v: [0, 0, 1.15], label: 'RCP' },
            { v: [0, 0, -1.15], label: 'LCP' }
        ];
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.fillStyle = 'rgba(203, 213, 225, 0.65)';
        ctx.font = '10px monospace';
        axes.forEach(ax => {
            const [px, py] = proj(ax.v[0], ax.v[1], ax.v[2]);
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(px, py);
            ctx.stroke();
            ctx.fillText(ax.label, px - 10, py + 3);
        });

        // 演化路径：P₁ -> W₁ -> W₂
        const pts = [stokesList[0], stokesList[1], stokesList[2]];
        const colors = ['#30d158', '#0a84ff', '#ff9f0a'];
        const labels = ['P₁', 'W₁', 'W₂'];

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        pts.forEach((st, idx) => {
            const [px, py] = proj(st.n1, st.n2, st.n3);
            if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.stroke();

        pts.forEach((st, idx) => {
            const [px, py] = proj(st.n1, st.n2, st.n3);
            ctx.fillStyle = colors[idx];
            ctx.beginPath();
            ctx.arc(px, py, idx === 2 ? 4.8 : 3.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 9.5px monospace';
            ctx.fillText(labels[idx], px + 6, py + 3);
        });
    }

    renderMalus(curve, analyzerDeg, currentT, colorCss) {
        const ctx = this.mCtx;
        const w = this.malusCanvas.width;
        const h = this.malusCanvas.height;

        ctx.fillStyle = '#060a12';
        ctx.fillRect(0, 0, w, h);

        const padL = 12;
        const padR = 10;
        const padT = 20;
        const padB = 22;
        const pw = w - padL - padR;
        const ph = h - padT - padB;

        // 网格线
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

        // I(θ) 曲线
        ctx.beginPath();
        for (let i = 0; i < curve.length; i++) {
            const x = padL + (i / (curve.length - 1)) * pw;
            const y = padT + (1 - curve[i]) * ph;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = colorCss;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.lineTo(padL + pw, padT + ph);
        ctx.lineTo(padL, padT + ph);
        ctx.closePath();
        ctx.fillStyle = `${colorCss}28`;
        ctx.fill();

        // 当前检偏器角度竖线与高亮圆点
        const normDeg = ((analyzerDeg % 360) + 360) % 360;
        const cx = padL + (normDeg / 360) * pw;
        const cy = padT + (1 - currentT) * ph;

        ctx.strokeStyle = 'rgba(191, 90, 242, 0.72)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(cx, padT);
        ctx.lineTo(cx, padT + ph);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#bf5af2';
        ctx.beginPath();
        ctx.arc(cx, cy, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
        ctx.font = '10px monospace';
        ctx.fillText(`T=${(currentT * 100).toFixed(1)}%`, 8, 13);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
        ctx.fillText('0°', padL, h - 6);
        ctx.fillText('180°', padL + pw * 0.45, h - 6);
        ctx.fillText('360°', padL + pw - 22, h - 6);
    }

    destroy() {}
}

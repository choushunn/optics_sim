/**
 * 布儒斯特角与菲涅耳反射 2D 科研观测窗渲染器：
 * 1. 菲涅耳反射率曲线 R_s(θ_i) / R_p(θ_i) / R(θ_i)（标注布儒斯特角 θ_B）
 * 2. 界面反射/折射几何与能量分配图（直观展示 θ_i + θ_t = 90° 正交关系）
 */

export class BrewsterCanvas2DView {
    constructor({ fresnelCanvas, vectorCanvas }) {
        this.fresnelCanvas = fresnelCanvas;
        this.vectorCanvas = vectorCanvas;
        this.fCtx = fresnelCanvas.getContext('2d');
        this.vCtx = vectorCanvas.getContext('2d');
    }

    renderAll(engine, res, wlCss) {
        this.renderFresnelCurve(engine, res, wlCss);
        this.renderInterfaceDiagram(res, wlCss);
    }

    renderFresnelCurve(engine, res, wlCss) {
        const ctx = this.fCtx;
        const w = this.fresnelCanvas.width;
        const h = this.fresnelCanvas.height;

        ctx.fillStyle = '#060a12';
        ctx.fillRect(0, 0, w, h);

        const padL = 16;
        const padR = 10;
        const padT = 18;
        const padB = 20;
        const pw = w - padL - padR;
        const ph = h - padT - padB;

        // 网格
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = 1;
        for (let r = 0; r <= 4; r++) {
            const y = padT + (ph * r) / 4;
            ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + pw, y); ctx.stroke();
        }
        for (let c = 0; c <= 3; c++) {
            const x = padL + (pw * c) / 3;
            ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ph); ctx.stroke();
        }

        const drawArr = (arr, color, width, dash = []) => {
            ctx.save();
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.setLineDash(dash);
            ctx.beginPath();
            for (let deg = 0; deg <= 90; deg++) {
                const x = padL + (deg / 90) * pw;
                const y = padT + (1 - arr[deg]) * ph;
                if (deg === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.restore();
        };

        // R_s (蓝), R_p (橙), 当前偏振 R (激光色)
        drawArr(engine.curveRs, '#38bdf8', 1.5, [3, 2]);
        drawArr(engine.curveRp, '#ff9f0a', 1.6);
        drawArr(engine.curveRmix, wlCss, 2.2);

        // 布儒斯特角竖直参考线 θ_B
        const bx = padL + (res.brewsterDeg / 90) * pw;
        ctx.save();
        ctx.strokeStyle = 'rgba(48, 209, 88, 0.72)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(bx, padT);
        ctx.lineTo(bx, padT + ph);
        ctx.stroke();
        ctx.restore();

        // 当前入射角工作点
        const cx = padL + (res.thetaIDeg / 90) * pw;
        const cy = padT + (1 - res.R) * ph;
        ctx.fillStyle = wlCss;
        ctx.beginPath();
        ctx.arc(cx, cy, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.font = '9.5px monospace';
        ctx.fillText(`θB=${res.brewsterDeg.toFixed(1)}°`, 6, 12);
        ctx.fillStyle = '#38bdf8';
        ctx.fillText('Rs', w - 38, 12);
        ctx.fillStyle = '#ff9f0a';
        ctx.fillText('Rp', w - 19, 12);

        ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
        ctx.fillText('0°', padL, h - 5);
        ctx.fillText('45°', padL + pw * 0.45, h - 5);
        ctx.fillText('90°', padL + pw - 18, h - 5);
    }

    renderInterfaceDiagram(res, wlCss) {
        const ctx = this.vCtx;
        const w = this.vectorCanvas.width;
        const h = this.vectorCanvas.height;
        const cx = w / 2;
        const cy = h / 2;

        ctx.fillStyle = '#060a12';
        ctx.fillRect(0, 0, w, h);

        // 右半区介质块 (n2)
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.fillRect(cx, 12, w - cx - 10, h - 24);
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx, 12);
        ctx.lineTo(cx, h - 12);
        ctx.stroke();

        // 法线
        ctx.save();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(14, cy);
        ctx.lineTo(w - 14, cy);
        ctx.stroke();
        ctx.restore();

        const L = Math.min(w, h) * 0.36;
        const radI = (res.thetaIDeg * Math.PI) / 180;
        const radT = (res.thetaTDeg * Math.PI) / 180;

        // 入射光
        ctx.strokeStyle = wlCss;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(cx - Math.cos(radI) * L, cy - Math.sin(radI) * L);
        ctx.lineTo(cx, cy);
        ctx.stroke();

        // 反射光（线宽与透明度随反射率 R 实时变化）
        ctx.save();
        ctx.strokeStyle = wlCss;
        ctx.globalAlpha = Math.max(0.08, Math.sqrt(res.R));
        ctx.lineWidth = 1.0 + 2.4 * Math.sqrt(res.R);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx - Math.cos(radI) * L, cy + Math.sin(radI) * L);
        ctx.stroke();
        ctx.restore();

        // 折射光
        ctx.save();
        ctx.strokeStyle = wlCss;
        ctx.globalAlpha = Math.max(0.15, Math.sqrt(res.T));
        ctx.lineWidth = 1.0 + 2.4 * Math.sqrt(res.T);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(radT) * L, cy + Math.sin(radT) * L);
        ctx.stroke();
        ctx.restore();

        // 标注角度与正交提示
        ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.font = '9.5px monospace';
        ctx.fillText(`n₁=1.00`, 8, 14);
        ctx.fillText(`n₂=${res.n2.toFixed(2)}`, cx + 6, 14);
        ctx.fillStyle = res.isAtBrewster ? '#30d158' : 'rgba(203, 213, 225, 0.78)';
        ctx.fillText(`θi+θt=${(res.thetaIDeg + res.thetaTDeg).toFixed(1)}°`, 8, h - 6);
    }

    destroy() {}
}

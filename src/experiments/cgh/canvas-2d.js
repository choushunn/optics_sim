/**
 * 计算全息 (CGH) 三联 2D 科研观测窗渲染器：
 * 1. 目标振幅图 (Target)
 * 2. HOLOEYE PLUTO-2.1-VIS 8-bit 纯相位全息图 (0 ~ 2π 相位灰度/伪彩)
 * 3. 傅里叶像面光学重建图 (含零级未调制光斑与离轴重建效果)
 */

export class CghCanvas2DView {
    constructor({ targetCanvas, phaseCanvas, reconCanvas }) {
        this.targetCanvas = targetCanvas;
        this.phaseCanvas = phaseCanvas;
        this.reconCanvas = reconCanvas;

        this.tCtx = targetCanvas.getContext('2d');
        this.pCtx = phaseCanvas.getContext('2d');
        this.rCtx = reconCanvas.getContext('2d');

        const N = targetCanvas.width;
        this._tImg = this.tCtx.createImageData(N, N);
        this._pImg = this.pCtx.createImageData(N, N);
        this._rImg = this.rCtx.createImageData(N, N);
    }

    renderAll(engine, res) {
        const N = engine.size;
        const len = N * N;
        const { r, g, b } = res.wavelength;

        // 1. 目标振幅
        const td = this._tImg.data;
        for (let i = 0; i < len; i++) {
            const v = Math.round(Math.min(1, engine.targetAmp[i]) * 240);
            const p = i * 4;
            td[p] = v; td[p + 1] = v; td[p + 2] = v; td[p + 3] = 255;
        }
        this.tCtx.putImageData(this._tImg, 0, 0);

        // 2. HOLOEYE SLM 纯相位全息图 (0 ~ 2π 映射到 0 ~ 255 8-bit 灰度)
        const pd = this._pImg.data;
        const invTwoPi = 1 / (Math.PI * 2);
        for (let i = 0; i < len; i++) {
            const norm = Math.max(0, Math.min(1, engine.phaseMap[i] * invTwoPi));
            const gv = Math.round(norm * 255);
            const p = i * 4;
            // 轻微青蓝液晶色调，真实还原 SLM 相位灰度编码
            pd[p]     = Math.round(gv * 0.88);
            pd[p + 1] = Math.round(gv * 0.96);
            pd[p + 2] = gv;
            pd[p + 3] = 255;
        }
        this.pCtx.putImageData(this._pImg, 0, 0);

        // 3. 傅里叶像面光学重建（采用柔和伽马压缩，既看清重建图案又直观呈现零级光斑）
        const rd = this._rImg.data;
        // 排除极端中心零级尖峰对自动曝光的压制，取 99.5% 稳健归一化基准
        const dcIdx = (N >> 1) * N + (N >> 1);
        let peakSig = 1e-6;
        for (let i = 0; i < len; i++) {
            if (i === dcIdx) continue;
            if (engine.recIntensity[i] > peakSig) peakSig = engine.recIntensity[i];
        }
        const normScale = 1 / Math.max(peakSig, res.maxIntensity * 0.08);

        for (let i = 0; i < len; i++) {
            const raw = engine.recIntensity[i] * normScale;
            const v = Math.pow(Math.min(1.0, raw), 0.58);
            const p = i * 4;
            rd[p]     = Math.round(Math.min(1, v * r * 1.18) * 255);
            rd[p + 1] = Math.round(Math.min(1, v * g * 1.18) * 255);
            rd[p + 2] = Math.round(Math.min(1, v * b * 1.18) * 255);
            rd[p + 3] = 255;
        }
        this.rCtx.putImageData(this._rImg, 0, 0);
    }

    destroy() {}
}

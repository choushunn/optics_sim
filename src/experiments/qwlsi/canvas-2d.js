import { ALL_ORDERS, spotIntensity, interferogram, calibrationFrame } from './engine.js';

export class RelayView {
    constructor(root) {
        this.panes = ['input', 'focus', 'ccd'].map((key, i) => ({
            canvas: root.querySelector('#qw-' + key),
            title: ['棋盘相位', '焦面选级', '干涉光强'][i],
            color: '#5eead4'
        }));
        this.detail = root.querySelector('#qw-detail');
        this.title = root.querySelector('#qw-detail-title');
        this.span = root.querySelector('#qw-span');
        this.coords = root.querySelector('#qw-coords');
        this.scalebar = root.querySelector('#qw-scalebar');
        this.boxes = this.panes.map(({ canvas }) => canvas.nextElementSibling);
        this.tile = this.detail.getContext('2d').createImageData(128, 128);
    }

    draw(layout, order, pattern) {
        const [grid, mask, detector] = this.panes.map(pane => pane.canvas.getContext('2d'));
        const n = grid.canvas.width;
        this.panes[0].title = pattern ? '棋盘相位' : '光阑前';
        this.panes[1].title = '光阑后';
        if (pattern) {
            const cell = n / 8;
            grid.font = '20px sans-serif';
            grid.textAlign = 'center';
            for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
                const odd = (i + j) % 2;
                grid.fillStyle = odd ? '#194056' : '#83e4dc';
                grid.fillRect(i * cell, j * cell, cell, cell);
                grid.fillStyle = odd ? '#83e4dc' : '#194056';
                grid.fillText(odd ? 'π' : '0', (i + 0.5) * cell, (j + 0.5) * cell + 7);
            }
        }

        // 前后共用视场与亮度标尺。小于屏幕像素的焦点加定位标记。
        const scale = n / (layout.pitch * 4);
        const radius = layout.holeUm * scale / 2000;
        const unfiltered = { ...layout, open: true };
        for (const ctx of pattern ? [mask] : [grid, mask]) {
            ctx.fillStyle = '#030b16';
            ctx.fillRect(0, 0, n, n);
            ctx.font = '28px monospace';
            ALL_ORDERS.forEach(([p, q], k) => {
                const x = n / 2 + p * scale * layout.pitch / 2;
                const y = n / 2 - q * scale * layout.pitch / 2;
                const target = k < 4;
                const passed = ctx === grid || layout.open || target;
                if (passed && (ctx === grid || order < 0 || order === k)) {
                    const extent = ctx === mask && !layout.open ? radius : radius * 2;
                    const gradient = ctx.createRadialGradient(x, y, 0, x, y, extent);
                    for (let i = 0; i <= 96; i++) {
                        const intensity = spotIntensity(i / 96 * extent / scale, unfiltered) / (p * q) ** 2;
                        const alpha = Math.max(0, 1 + Math.log10(intensity) / 4);
                        gradient.addColorStop(i / 96, 'rgba(154,255,240,' + alpha + ')');
                    }
                    ctx.fillStyle = gradient;
                    ctx.fillRect(x - extent, y - extent, extent * 2, extent * 2);
                    ctx.fillStyle = 'rgba(154,255,240,' + (1 - Math.log10(Math.abs(p * q)) / 2) + ')';
                    ctx.fillRect(x - 3, y - 3, 6, 6);
                }
                if (!target) return;
                ctx.strokeStyle = ctx.fillStyle = '#ffc77d';
                if (!layout.open) {
                    ctx.beginPath();
                    ctx.arc(x, y, radius, 0, Math.PI * 2);
                    ctx.lineWidth = 1.8;
                    ctx.stroke();
                }
                ctx.fillText('ABCD'[k], x + 13, y + 8);
            });
        }

        // 全景以 8 × 8 像元积分，避免缩略图与条纹拍频。局部保留原生采样。
        const size = 224, bin = 8;
        this.fields = [pattern ? 0.288 : layout.pitch * 4, layout.pitch * 4, size * bin * layout.pixelUm / 1000];
        detector.canvas.width = detector.canvas.height = size;
        const data = this.pixels = layout.calibration
            ? calibrationFrame(layout, order, size * bin)
            : interferogram(layout, order, size * bin);
        this.panes[2].title = layout.calibration ? '子孔径像' : '干涉光强';
        const frame = detector.createImageData(size, size);
        for (let i = 0; i < size * size; i++) {
            const start = (Math.floor(i / size) * size * bin + i % size) * bin;
            let sum = 0;
            for (let y = 0; y < bin; y++) for (let x = 0; x < bin; x++) {
                sum += data[start + y * size * bin + x];
            }
            const v = Math.sqrt(sum) / bin;
            frame.data[4 * i] = 3 + 224 * v;
            frame.data[4 * i + 1] = 11 + 244 * v;
            frame.data[4 * i + 2] = 22 + 233 * v;
            frame.data[4 * i + 3] = 255;
        }
        detector.putImageData(frame, 0, 0);
    }

    // 始终从原始 CCD 数据裁取，平移时不重新传播光场。
    inspect(roi, zoom) {
        const { pane, x, y } = roi;
        const width = 1 / zoom;
        this.boxes.forEach((box, i) => { box.hidden = i !== pane; });
        const box = this.boxes[pane];
        box.style.width = box.style.height = width * 100 + '%';
        box.style.left = (x - width / 2) * 100 + '%';
        box.style.top = (y - width / 2) * 100 + '%';
        const field = this.fields[pane];
        const spanMm = field * width;
        const cx = (x - 0.5) * field;
        const cy = (0.5 - y) * field;
        const zoomLabel = Number.isInteger(zoom) ? zoom : zoom.toFixed(1);
        this.title.textContent = ['前', '后', 'CCD'][pane] + ' ×' + zoomLabel;
        this.span.textContent = spanMm.toFixed(3) + ' mm';
        if (this.coords) {
            const fmt = v => (v >= 0 ? '+' : '') + v.toFixed(3);
            this.coords.textContent = `${fmt(cx)}, ${fmt(cy)} mm`;
        }
        if (this.scalebar) {
            const target = spanMm * 0.34;
            const steps = [0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5];
            const barMm = steps.reduce((best, cur) =>
                Math.abs(cur - target) < Math.abs(best - target) ? cur : best, steps[0]);
            const pct = Math.min(60, Math.max(10, (barMm / spanMm) * 100));
            this.scalebar.firstElementChild.textContent = barMm < 1 ? Math.round(barMm * 1000) + ' μm' : barMm + ' mm';
            this.scalebar.lastElementChild.style.width = Math.round(pct * 1.4) + 'px';
        }
        this.detail.title = `中心 (${cx.toFixed(3)}, ${cy.toFixed(3)}) mm · 视场 ${spanMm.toFixed(3)} mm · 双击回中`;
        this.detail.classList.toggle('is-pixelated', pane === 2);
        const ctx = this.detail.getContext('2d');
        if (pane !== 2) {
            const src = this.panes[pane].canvas;
            if (this.detail.width !== 512) this.detail.width = this.detail.height = 512;
            ctx.imageSmoothingEnabled = true;
            const sw = width * src.width;
            const sx = Math.max(0, Math.min(src.width - sw, (x - width / 2) * src.width));
            const sy = Math.max(0, Math.min(src.height - sw, (y - width / 2) * src.height));
            ctx.drawImage(src, sx, sy, sw, sw, 0, 0, 512, 512);
            return;
        }
        const n = 1792, extent = n / zoom;
        const size = Math.min(128, Math.max(16, Math.round(extent)));
        const bin = extent / size;
        const sampleSteps = Math.max(1, Math.round(bin));
        const left = Math.max(0, Math.min(n - extent, n * x - extent / 2));
        const top = Math.max(0, Math.min(n - extent, n * y - extent / 2));
        if (this.detail.width !== size) this.detail.width = this.detail.height = size;
        if (this.tile.width !== size) this.tile = ctx.createImageData(size, size);
        const data = this.tile.data;
        const invCount = 1 / (sampleSteps * sampleSteps);
        for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) {
            let sum = 0;
            for (let j = 0; j < sampleSteps; j++) {
                const py = Math.min(n - 1, Math.floor(top + (row + (j + 0.5) / sampleSteps) * bin));
                const rowOff = py * n;
                for (let i = 0; i < sampleSteps; i++) {
                    const px = Math.min(n - 1, Math.floor(left + (col + (i + 0.5) / sampleSteps) * bin));
                    sum += this.pixels[rowOff + px];
                }
            }
            const v = Math.sqrt(sum * invCount), offset = 4 * (size * row + col);
            data[offset] = 3 + 224 * v;
            data[offset + 1] = 11 + 244 * v;
            data[offset + 2] = 22 + 233 * v;
            data[offset + 3] = 255;
        }
        ctx.putImageData(this.tile, 0, 0);
    }
}

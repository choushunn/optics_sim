/**
 * 程序化光学实验材质与 3D 胶囊标签精灵工厂 (SI 米制)
 */
import { BENCH_METRICS } from '../core/catalog.js';

/**
 * 拉丝不锈钢标准 M6×25mm 螺纹孔阵列贴图与凹凸贴图
 * 每张纹理瓦片代表 4×4 个 M6 孔 = 100 mm × 100 mm (0.100 m × 0.100 m)
 */
export function createOpticalTableTextures() {
    const THREE = window.THREE;
    const { TABLE_W, TABLE_D, HOLE_PITCH } = BENCH_METRICS;
    const tileMeters = HOLE_PITCH * 4; // 0.100 m
    const size = 512;

    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = size;
    colorCanvas.height = size;
    const ctx = colorCanvas.getContext('2d');

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bctx = bumpCanvas.getContext('2d');

    ctx.fillStyle = '#606b7b';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y += 2) {
        const delta = (Math.random() - 0.5) * 18;
        const c = Math.max(62, Math.min(132, 98 + delta));
        ctx.fillStyle = `rgb(${c}, ${c + 5}, ${c + 12})`;
        ctx.fillRect(0, y, size, 1.5);
        bctx.fillStyle = `rgb(${128 + delta}, ${128 + delta}, ${128 + delta})`;
        bctx.fillRect(0, y, size, 1.5);
    }

    const step = size / 4; // 128 px = 25 mm -> 1 px = 0.195 mm -> M6 孔半径 3mm ≈ 15px
    for (let gy = 0; gy < 4; gy++) {
        for (let gx = 0; gx < 4; gx++) {
            const cx = gx * step + step / 2;
            const cy = gy * step + step / 2;

            ctx.beginPath();
            ctx.arc(cx, cy, 16, 0, Math.PI * 2);
            ctx.fillStyle = '#8b97a8';
            ctx.fill();

            ctx.beginPath();
            ctx.arc(cx, cy, 12.5, 0, Math.PI * 2);
            ctx.fillStyle = '#101520';
            ctx.fill();

            ctx.beginPath();
            ctx.arc(cx, cy, 9.5, 0, Math.PI * 2);
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            bctx.beginPath();
            bctx.arc(cx, cy, 15, 0, Math.PI * 2);
            bctx.fillStyle = '#141414';
            bctx.fill();
        }
    }

    const colorTex = new THREE.CanvasTexture(colorCanvas);
    colorTex.wrapS = THREE.RepeatWrapping;
    colorTex.wrapT = THREE.RepeatWrapping;
    colorTex.repeat.set(TABLE_W / tileMeters, TABLE_D / tileMeters);
    colorTex.anisotropy = 4;

    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.wrapS = THREE.RepeatWrapping;
    bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(TABLE_W / tileMeters, TABLE_D / tileMeters);

    return { colorTex, bumpTex };
}

/**
 * 公制燕尾槽光学导轨毫米刻度贴图（1 瓦片 = 100 mm）
 */
export function createRailScaleTexture() {
    const THREE = window.THREE;
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#141923';
    ctx.fillRect(0, 0, 512, 64);

    ctx.strokeStyle = '#cbd5e1';
    for (let i = 0; i < 64; i++) {
        const x = i * 8 + 4;
        const isMajor = (i % 8 === 0);
        const isMid = (i % 4 === 0);
        ctx.lineWidth = isMajor ? 2 : 1;
        const h = isMajor ? 24 : (isMid ? 16 : 9);
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(10, 1);
    return tex;
}

/**
 * 绘制符合 ISO 7010 W004 / IEC 60825-1 / GB 7247.1 标准的激光辐射警告三角徽标（放射星芒 + 水平射线）
 */
export function drawIsoLaserHazardIcon(ctx, cx, cy, size) {
    const h = size * 0.88;
    const topY = cy - h * 0.56;
    const botY = cy + h * 0.44;
    const halfW = size * 0.52;

    ctx.save();
    // 黄色警告三角底板 + 黑色国标/ISO 边框
    ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.lineTo(cx - halfW, botY);
    ctx.lineTo(cx + halfW, botY);
    ctx.closePath();
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = Math.max(2.5, size * 0.065);
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 内部放射星芒中心（略偏左下方，右侧延伸水平激光束）
    const sx = cx - size * 0.05;
    const sy = cy + h * 0.14;
    const coreR = size * 0.07;

    ctx.strokeStyle = '#111827';
    ctx.fillStyle = '#111827';
    ctx.lineCap = 'round';

    for (let i = 0; i < 12; i++) {
        const ang = (i * Math.PI) / 6;
        const isMainBeam = (i === 0);
        const rLen = isMainBeam ? size * 0.34 : (i % 2 === 0 ? size * 0.19 : size * 0.13);
        ctx.lineWidth = isMainBeam ? Math.max(2.0, size * 0.042) : Math.max(1.2, size * 0.024);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(ang) * rLen, sy + Math.sin(ang) * rLen);
        ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(sx, sy, coreR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

/**
 * Class 3R 激光安全警告贴纸纹理（对标 IEC 60825-1 / GB 7247.1-2024，匹配真实 0.8–4.5 mW 光源）
 */
export function createLaserWarningTexture({
    safetyClass = 'CLASS 3R LASER',
    specLine = '450-633nm CW ≤5mW'
} = {}) {
    const THREE = window.THREE;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 112;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 256, 112);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 104);

    drawIsoLaserHazardIcon(ctx, 46, 58, 62);

    ctx.fillStyle = '#111827';
    ctx.textAlign = 'left';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(safetyClass, 88, 38);
    ctx.font = 'bold 12px monospace';
    ctx.fillText(specLine, 88, 62);
    ctx.font = 'bold 11px monospace';
    ctx.fillText('GB 7247.1 / IEC 60825-1', 88, 86);

    return new THREE.CanvasTexture(c);
}

/**
 * 极简 iOS 胶囊悬浮 3D 标签精灵 (物理尺寸约 64 mm × 16 mm)
 */
export function createLabelSprite(text, borderColor = 'rgba(255, 255, 255, 0.28)', visible = true) {
    const THREE = window.THREE;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');

    const pad = 6;
    const w = c.width - pad * 2;
    const h = c.height - pad * 2;
    const r = h / 2;

    ctx.fillStyle = 'rgba(24, 24, 28, 0.80)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(pad + r, pad);
    ctx.lineTo(pad + w - r, pad);
    ctx.arcTo(pad + w, pad, pad + w, pad + r, r);
    ctx.lineTo(pad + w, pad + h - r);
    ctx.arcTo(pad + w, pad + h, pad + w - r, pad + h, r);
    ctx.lineTo(pad + r, pad + h);
    ctx.arcTo(pad, pad + h, pad, pad + h - r, r);
    ctx.lineTo(pad, pad + r);
    ctx.arcTo(pad, pad, pad + r, pad, r);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 24px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, c.width / 2, c.height / 2 + 1);

    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(0.068, 0.017, 1); // 68 mm × 17 mm
    sprite.visible = visible;
    return sprite;
}

/**
 * 3D 光学实验室双环境方案工厂 (1:1 SI 米制)
 * 1. createOpenEnvironment()    — 开放式工作室空间（无墙面遮挡，适合宽视角教学与截图）
 * 2. createLabRoomEnvironment() — 标准 ISO Class 6 (千级) 光学洁净间 (6.4 × 5.2 × 3.2 m):
 *    - 1200mm 模数洁净彩钢板墙面 + 圆弧洁净踢脚/顶角线
 *    - 1200×600mm 铝合金 T-Bar 吊顶龙骨 + 1175×575mm HEPA FFU 风机过滤单元 + 嵌入式 LED 净化灯盘
 *    - 600×600×600mm 不锈钢机械互锁传递窗 + Ø120mm 正压压差表 (+15 Pa) + ISO Class 6 铭牌
 *    - 底部 600×300mm 回风百叶 + 150mm 搭接防静电洁净垂帘 (离地 80mm 回风间隙)
 *    - 独立落地隔振仪表桥架 + 304 不锈钢洁净推车 (700×500×780mm) + 14" 笔记本电脑 (312.6×221.2×15.5mm)
 */
import { BENCH_METRICS, mm } from '../core/catalog.js';
import { drawIsoLaserHazardIcon } from './textures.js';

function createCleanroomFloorTexture() {
    const THREE = window.THREE;
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    // 标准 600×600mm 防静电浅冷灰 PVC 洁净地砖（单瓦片 = 2×2 块 = 1.2 m）
    ctx.fillStyle = '#cfd7e2';
    ctx.fillRect(0, 0, size, size);

    // 导电碳纤维微粒斑点
    for (let i = 0; i < 1600; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const dark = Math.random() > 0.35;
        ctx.fillStyle = dark ? 'rgba(71, 85, 105, 0.24)' : 'rgba(248, 250, 252, 0.36)';
        ctx.fillRect(x, y, 2, 2);
    }

    // 热熔焊缝（600×600 mm 格网）
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(size, 0);
    ctx.moveTo(0, size / 2); ctx.lineTo(size, size / 2);
    ctx.moveTo(0, 0); ctx.lineTo(0, size);
    ctx.moveTo(size / 2, 0); ctx.lineTo(size / 2, size);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(BENCH_METRICS.ROOM_W / 1.2, BENCH_METRICS.ROOM_D / 1.2);
    tex.anisotropy = 4;
    return tex;
}

function createHepaFfuTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');

    // HEPA FFU 1175×575 mm 均流微孔散流板
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 246);

    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(16, 16, 480, 224);

    // 规则微孔阵列
    ctx.fillStyle = '#334155';
    for (let y = 26; y < 232; y += 8) {
        for (let x = 26; x < 488; x += 8) {
            ctx.fillRect(x, y, 3, 3);
        }
    }

    // 中心洁净均流十字加强筋
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(252, 16, 8, 224);
    ctx.fillRect(16, 124, 480, 8);

    const tex = new window.THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
}

function createMagnehelicGaugeTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(128, 128, 118, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 8;
    ctx.stroke();

    // 刻度弧 (0 ~ +60 Pa)
    for (let i = 0; i <= 12; i++) {
        const a = Math.PI * 0.78 + (i / 12) * Math.PI * 1.44;
        const r1 = 84;
        const r2 = i % 2 === 0 ? 102 : 94;
        ctx.strokeStyle = i >= 3 && i <= 6 ? '#0284c7' : '#334155';
        ctx.lineWidth = i % 2 === 0 ? 3.5 : 2;
        ctx.beginPath();
        ctx.moveTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1);
        ctx.lineTo(128 + Math.cos(a) * r2, 128 + Math.sin(a) * r2);
        ctx.stroke();
    }

    // 绿色合规区间弧 (+10 ~ +25 Pa)
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(128, 128, 76, Math.PI * 0.78 + 0.18 * Math.PI * 1.44, Math.PI * 0.78 + 0.44 * Math.PI * 1.44);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('+15 Pa', 128, 178);
    ctx.fillStyle = '#475569';
    ctx.font = '600 13px monospace';
    ctx.fillText('MAGNEHELIC', 128, 86);
    ctx.fillText('DIFF PRESSURE', 128, 200);

    // 指针指向 +15 Pa
    const needleA = Math.PI * 0.78 + 0.28 * Math.PI * 1.44;
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + Math.cos(needleA) * 86, 128 + Math.sin(needleA) * 86);
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(128, 128, 10, 0, Math.PI * 2);
    ctx.fill();

    return new window.THREE.CanvasTexture(c);
}

function createCleanroomPlacardTexture() {
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 256;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, 384, 256);

    // 顶栏 ISO 14644-1 / GB 50073 洁净室蓝条
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 0, 384, 54);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ISO CLASS 6 · GB 50073', 192, 34);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 15px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('光学千级洁净实验室 · ISO 14644-1', 20, 84);

    ctx.fillStyle = '#334155';
    ctx.font = '600 13.5px monospace';
    const specs = [
        'TEMP  : 20.0 °C ± 0.5 °C (ISO 1)',
        'RH    : 45 % ± 5 % RH (ESD SAFE)',
        'PRESS : +15 Pa (ΔP ≥ +10 Pa)',
        'AIR   : HEPA H14 · ≥ 50 ACH',
        'LASER : CLASS 3R · GB 7247.1 (≤5 mW)'
    ];
    specs.forEach((line, idx) => {
        ctx.fillText(line, 20, 116 + idx * 26);
    });

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 380, 252);
    return new window.THREE.CanvasTexture(c);
}

function createLaserInUseTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 144;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#18090c';
    ctx.fillRect(0, 0, 512, 144);
    ctx.strokeStyle = '#ff453a';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 128);

    // 标准 ISO 7010 W004 / GB 7247.1 激光辐射警示图标
    drawIsoLaserHazardIcon(ctx, 64, 76, 82);

    ctx.fillStyle = '#ff5247';
    ctx.font = 'bold 38px -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LASER IN USE · 3R', 120, 64);
    ctx.fillStyle = 'rgba(255, 175, 165, 0.92)';
    ctx.font = '600 20px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('GB 7247.1 / IEC 60825-1 · ≤5 mW 勿直视光束', 120, 108);

    return new window.THREE.CanvasTexture(c);
}

function createExitSignTexture() {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 128;
    const ctx = c.getContext('2d');

    // GB 13495.1 / ISO 7010 E001 安全绿色疏散指示灯箱
    ctx.fillStyle = '#065f46';
    ctx.fillRect(0, 0, 320, 128);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 308, 116);

    // 左侧向左疏散箭头
    ctx.fillStyle = '#ecfdf5';
    ctx.beginPath();
    ctx.moveTo(28, 64);
    ctx.lineTo(66, 36);
    ctx.lineTo(66, 52);
    ctx.lineTo(100, 52);
    ctx.lineTo(100, 76);
    ctx.lineTo(66, 76);
    ctx.lineTo(66, 92);
    ctx.closePath();
    ctx.fill();

    ctx.font = 'bold 34px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('安全出口', 120, 66);
    ctx.font = 'bold 20px -apple-system, sans-serif';
    ctx.fillStyle = '#a7f3d0';
    ctx.fillText('EXIT · ISO 7010', 122, 98);

    return new window.THREE.CanvasTexture(c);
}

function createLaptopScreenController() {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 416;
    const ctx = c.getContext('2d');
    const tex = new window.THREE.CanvasTexture(c);
    tex.minFilter = window.THREE.LinearFilter;

    function render(feed) {
        const expName = (feed && feed.expName) || 'OPTICS LAB DAQ';
        const statusText = (feed && typeof feed.getStatus === 'function')
            ? feed.getStatus()
            : ((feed && feed.statusText) || 'LIVE ACQUISITION · 60 FPS');
        const panes = (feed && Array.isArray(feed.panes)) ? feed.panes.filter(p => p && p.canvas) : [];

        // 深色科研光学采集界面底色
        ctx.fillStyle = '#070b14';
        ctx.fillRect(0, 0, 640, 416);

        // macOS 风格顶部标题栏
        ctx.fillStyle = '#111827';
        ctx.fillRect(0, 0, 640, 32);
        ctx.fillStyle = '#ff5f56'; ctx.beginPath(); ctx.arc(18, 16, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffbd2e'; ctx.beginPath(); ctx.arc(34, 16, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#27c93f'; ctx.beginPath(); ctx.arc(50, 16, 5, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 13px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`OPTICS-DAQ · ${expName}`, 72, 21);

        ctx.fillStyle = '#30d158';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'right';
        ctx.fillText('● LIVE', 624, 20);
        ctx.textAlign = 'left';

        // 主体：实时绘制当前实验的 2D 观测画布（自适应 1/2/3 联视窗）
        if (panes.length > 0) {
            const count = Math.min(3, panes.length);
            const padX = 18;
            const gap = 14;
            const boxW = Math.floor((640 - padX * 2 - gap * (count - 1)) / count);
            const boxY = 48;
            const boxH = 312;

            for (let i = 0; i < count; i++) {
                const p = panes[i];
                const bx = padX + i * (boxW + gap);

                ctx.fillStyle = '#0c1220';
                ctx.fillRect(bx, boxY, boxW, boxH);
                ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
                ctx.lineWidth = 1.5;
                ctx.strokeRect(bx, boxY, boxW, boxH);

                // 视窗标题与色点
                ctx.fillStyle = p.color || '#64d2ff';
                ctx.beginPath();
                ctx.arc(bx + 12, boxY + 16, 4, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#e2e8f0';
                ctx.font = 'bold 12px "PingFang SC", "Microsoft YaHei", monospace';
                ctx.fillText(p.title || `CH ${i + 1}`, bx + 22, boxY + 20);

                // 居中保持 1:1 比例绘制实时实验画布
                const innerPad = 10;
                const availW = boxW - innerPad * 2;
                const availH = boxH - 36 - innerPad;
                const drawSize = Math.min(availW, availH);
                const dx = bx + Math.floor((boxW - drawSize) / 2);
                const dy = boxY + 32 + Math.floor((availH - drawSize) / 2);

                ctx.fillStyle = '#000000';
                ctx.fillRect(dx, dy, drawSize, drawSize);
                try {
                    ctx.drawImage(p.canvas, dx, dy, drawSize, drawSize);
                } catch (_) {
                    // 忽略画布初始化前瞬态异常
                }
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
                ctx.lineWidth = 1;
                ctx.strokeRect(dx, dy, drawSize, drawSize);
            }
        } else {
            ctx.fillStyle = '#64748b';
            ctx.font = '14px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('WAITING FOR OPTICAL EXPERIMENT FEED...', 320, 210);
            ctx.textAlign = 'left';
        }

        // 底部洁净间与实时光学参数状态栏
        ctx.fillStyle = '#0c1220';
        ctx.fillRect(18, 372, 604, 30);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
        ctx.lineWidth = 1;
        ctx.strokeRect(18, 372, 604, 30);

        ctx.fillStyle = '#64d2ff';
        ctx.font = 'bold 11.5px monospace';
        ctx.fillText('ISO-6 · 20.0°C · +15Pa', 28, 391);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '11.5px "SF Mono", "PingFang SC", "Microsoft YaHei", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(String(statusText).slice(0, 56), 612, 391);
        ctx.textAlign = 'left';

        tex.needsUpdate = true;
    }

    render(null);
    return { tex, render };
}

function createLaptopKeyboardTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 200;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#12161e';
    ctx.fillRect(0, 0, 512, 200);

    // 6 行剪刀脚黑色背光键帽阵列
    const rows = [14, 14, 13, 12, 11, 8];
    const rowY = [10, 42, 74, 106, 138, 168];
    const keyH = [22, 24, 24, 24, 24, 24];

    rows.forEach((count, rIdx) => {
        const y = rowY[rIdx];
        const h = keyH[rIdx];
        const pad = 8;
        const usableW = 512 - pad * 2;
        const gap = 5;
        const w = (usableW - gap * (count - 1)) / count;
        for (let i = 0; i < count; i++) {
            const x = pad + i * (w + gap);
            ctx.fillStyle = '#1f2530';
            ctx.fillRect(x, y, w, h);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
        }
    });

    return new window.THREE.CanvasTexture(c);
}

function createBenchPowerMeterDisplay() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 148;
    const ctx = c.getContext('2d');
    const texture = new window.THREE.CanvasTexture(c);
    let lastKey = '';

    function update({ wavelengthNm = 632.8, powerMw = 0.80, rangeMw = 5.0 } = {}) {
        const key = `${wavelengthNm.toFixed(1)}|${powerMw.toFixed(2)}|${rangeMw}`;
        if (key === lastKey) return;
        lastKey = key;

        // 深色 OLED 仪器屏幕底色
        ctx.fillStyle = '#050b14';
        ctx.fillRect(0, 0, 256, 148);

        // 顶部状态栏
        ctx.fillStyle = '#0c1c30';
        ctx.fillRect(0, 0, 256, 26);
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 12px monospace';
        ctx.fillText('PM100D  CW', 10, 17);
        ctx.fillStyle = '#94a3b8';
        ctx.textAlign = 'right';
        ctx.fillText(`λ ${wavelengthNm.toFixed(1)} nm`, 246, 17);
        ctx.textAlign = 'left';

        // 主光功率数值
        ctx.fillStyle = '#e0f2fe';
        ctx.font = 'bold 36px monospace';
        ctx.fillText(powerMw.toFixed(2), 14, 82);
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 18px monospace';
        ctx.fillText('mW', 118, 82);

        // 底部模拟光功率条形图
        const frac = Math.max(0, Math.min(1, powerMw / Math.max(0.1, rangeMw)));
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(14, 102, 228, 12);
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(14, 102, Math.round(228 * frac), 12);

        ctx.fillStyle = '#64748b';
        ctx.font = '10px monospace';
        ctx.fillText(`RANGE ${rangeMw.toFixed(0)} mW`, 14, 134);
        ctx.textAlign = 'right';
        ctx.fillText('AVG 16  ZERO OK', 242, 134);
        ctx.textAlign = 'left';

        texture.needsUpdate = true;
    }

    update({ wavelengthNm: 632.8, powerMw: 0.80, rangeMw: 5.0 });
    return { texture, update };
}

/**
 * 构建 1:1 真实尺寸 14 英寸笔记本电脑 (MacBook Pro 14" 规格: 312.6 × 221.2 × 15.5 mm)
 */
function createLaptop14Inch() {
    const THREE = window.THREE;
    const laptop = new THREE.Group();

    const W = mm(312.6);
    const D = mm(221.2);
    const baseH = mm(10.5);
    const lidH = mm(4.6);

    const aluBodyMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.82, roughness: 0.28 });
    const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x11151d, metalness: 0.45, roughness: 0.55 });
    const trackpadMat = new THREE.MeshStandardMaterial({ color: 0x7e8c9f, metalness: 0.72, roughness: 0.22 });
    const bezelMat = new THREE.MeshStandardMaterial({ color: 0x090c12, metalness: 0.30, roughness: 0.40 });

    // 底部 4 颗防滑硅胶脚垫 (2.0 mm 高)
    [[-mm(132), -mm(88)], [mm(132), -mm(88)], [-mm(132), mm(88)], [mm(132), mm(88)]].forEach(([fx, fz]) => {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(mm(8), mm(8), mm(2.0), 12), darkTrimMat);
        foot.position.set(fx, mm(1.0), fz);
        laptop.add(foot);
    });

    // CNC 一体成型铝合金机身底座 (312.6 × 221.2 × 10.5 mm)
    const base = new THREE.Mesh(new THREE.BoxGeometry(W, baseH, D), aluBodyMat);
    base.position.y = mm(2.0) + baseH / 2;
    laptop.add(base);

    const topSurfaceY = mm(2.0) + baseH;

    // 嵌入式黑色键盘槽 (276 × 106 mm)
    const kbMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(mm(276), mm(106)),
        new THREE.MeshStandardMaterial({ map: createLaptopKeyboardTexture(), roughness: 0.62, metalness: 0.15 })
    );
    kbMesh.rotation.x = -Math.PI / 2;
    kbMesh.position.set(0, topSurfaceY + mm(0.4), -mm(32));
    laptop.add(kbMesh);

    // 居中玻璃触控板 (130 × 82 mm)
    const trackpad = new THREE.Mesh(new THREE.BoxGeometry(mm(130), mm(0.5), mm(82)), trackpadMat);
    trackpad.position.set(0, topSurfaceY + mm(0.2), mm(65));
    laptop.add(trackpad);

    // 两侧激光微孔扬声器格栅
    [-mm(146), mm(146)].forEach(sx => {
        const grille = new THREE.Mesh(new THREE.PlaneGeometry(mm(12), mm(100)), darkTrimMat);
        grille.rotation.x = -Math.PI / 2;
        grille.position.set(sx, topSurfaceY + mm(0.3), -mm(32));
        laptop.add(grille);
    });

    // 前缘开合指槽
    const notch = new THREE.Mesh(new THREE.BoxGeometry(mm(44), mm(3.2), mm(2.5)), darkTrimMat);
    notch.position.set(0, topSurfaceY - mm(1.5), D / 2 + mm(0.4));
    laptop.add(notch);

    // 左侧 USB-C / Thunderbolt 采集数据插头
    const usbcPlug = new THREE.Mesh(new THREE.BoxGeometry(mm(18), mm(5.5), mm(9.0)), darkTrimMat);
    usbcPlug.position.set(-W / 2 - mm(8.5), topSurfaceY - mm(5.2), -mm(68));
    laptop.add(usbcPlug);

    // 精密黑色屏轴 (206 × 8 × 7 mm)
    const hinge = new THREE.Mesh(new THREE.BoxGeometry(mm(206), mm(7.0), mm(8.0)), darkTrimMat);
    hinge.position.set(0, topSurfaceY + mm(1.5), -D / 2 + mm(5.5));
    laptop.add(hinge);

    // 超薄 CNC 铝合金屏幕顶盖 (打开至 108°)
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, topSurfaceY + mm(2.0), -D / 2 + mm(5.0));
    lidPivot.rotation.x = -0.314; // 向后打开 18°（相对底座 108° 标准人体工学视角）

    const lidShell = new THREE.Mesh(new THREE.BoxGeometry(W, D, lidH), aluBodyMat);
    lidShell.position.set(0, D / 2, -lidH / 2);
    lidPivot.add(lidShell);

    const screenBezel = new THREE.Mesh(new THREE.PlaneGeometry(W - mm(4), D - mm(6)), bezelMat);
    screenBezel.position.set(0, D / 2, mm(0.3));
    lidPivot.add(screenBezel);

    // 14.2" Liquid Retina 采集显示屏 (302 × 198 mm，实时同步当前实验观测画布)
    const screenCtrl = createLaptopScreenController();
    const screenMat = new THREE.MeshBasicMaterial({ map: screenCtrl.tex });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(mm(302), mm(198)), screenMat);
    screen.position.set(0, D / 2 + mm(2), mm(0.6));
    lidPivot.add(screen);

    laptop.add(lidPivot);
    return {
        group: laptop,
        updateDisplay: screenCtrl.render,
        setBrightness(level) {
            screenMat.color.setScalar(Math.max(0.25, Math.min(1.0, level)));
        }
    };
}

/**
 * 方案 A：开放式环境 (Open Studio Bench)
 * 无围墙、无顶棚，仅保留 1:1 公制地面基准网格，适合大角度观察与干净截图
 */
export function createOpenEnvironment() {
    const THREE = window.THREE;
    const { FLOOR_Y } = BENCH_METRICS;
    const group = new THREE.Group();

    // 14m × 14m，56 格 -> 每格严格 250 mm (0.25 m)
    const floorGrid = new THREE.GridHelper(14.0, 56, 0x263449, 0x111827);
    floorGrid.position.y = FLOOR_Y;
    group.add(floorGrid);

    const floorMat = new THREE.MeshStandardMaterial({
        color: 0x060911,
        roughness: 0.92,
        metalness: 0.08
    });
    const floorPlane = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), floorMat);
    floorPlane.rotation.x = -Math.PI / 2;
    floorPlane.position.y = FLOOR_Y - 0.002;
    group.add(floorPlane);

    const _openDarkColor = new THREE.Color();
    const _openBrightColor = new THREE.Color();

    function setLightMode(config) {
        const isDark = typeof config === 'string' ? config === 'dark' : config.mode === 'dark';
        const b = (typeof config === 'object' && typeof config.brightBlend === 'number')
            ? Math.max(0, Math.min(1, config.brightBlend))
            : (isDark ? 0 : 1);
        const d = typeof config === 'object' ? (config.darkIntensity ?? 0.0) : 0.0;
        const r = Math.round(4 + d * 14);
        const g = Math.round(6 + d * 18);
        const bl = Math.round(11 + d * 28);
        _openDarkColor.setHex((r << 16) | (g << 8) | bl);

        const hex = (typeof config === 'object' && config.preset) ? config.preset.openFloorHex : 0x182233;
        _openBrightColor.setHex(hex);
        floorMat.color.lerpColors(_openDarkColor, _openBrightColor, b);
    }

    return { group, setLightMode };
}

/**
 * 方案 B：标准 ISO Class 6 (千级) 光学洁净间 (6.4 × 5.2 × 3.2 m，1:1 SI 米制)
 */
export function createLabRoomEnvironment() {
    const THREE = window.THREE;
    const { FLOOR_Y, ROOM_W, ROOM_D, ROOM_H, TABLE_W } = BENCH_METRICS;
    const group = new THREE.Group();

    const ceilingY = FLOOR_Y + ROOM_H;     // +2.300 m
    const wallBackZ = -1.95;               // 后墙距光轴 1.95 m
    const wallFrontZ = wallBackZ + ROOM_D; // +3.25 m
    const halfW = ROOM_W / 2;              // ±3.20 m
    const roomCenterZ = (wallBackZ + wallFrontZ) / 2;

    // 1. 600×600mm 防静电 PVC 洁净地砖
    const floorMat = new THREE.MeshStandardMaterial({
        map: createCleanroomFloorTexture(),
        color: 0x4b5563,
        roughness: 0.56,
        metalness: 0.12
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, FLOOR_Y, roomCenterZ);
    group.add(floor);

    // 2. 洁净室彩钢板模块化墙面（低反光哑光处理以抑制激光杂散光，FrontSide 朝向室内）
    const wallMat = new THREE.MeshStandardMaterial({
        color: 0x26303d,
        roughness: 0.78,
        metalness: 0.06,
        side: THREE.FrontSide
    });
    const ceilingMat = new THREE.MeshStandardMaterial({
        color: 0x1e2632,
        roughness: 0.72,
        metalness: 0.14,
        side: THREE.FrontSide
    });
    const aluMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.78, roughness: 0.28 });
    const stainlessMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.22 });
    const darkAluMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.36 });

    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_H), wallMat);
    backWall.position.set(0, FLOOR_Y + ROOM_H / 2, wallBackZ);
    group.add(backWall);

    const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_H), wallMat);
    frontWall.rotation.y = Math.PI;
    frontWall.position.set(0, FLOOR_Y + ROOM_H / 2, wallFrontZ);
    group.add(frontWall);

    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_D, ROOM_H), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-halfW, FLOOR_Y + ROOM_H / 2, roomCenterZ);
    group.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_D, ROOM_H), wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(halfW, FLOOR_Y + ROOM_H / 2, roomCenterZ);
    group.add(rightWall);

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, ceilingY, roomCenterZ);
    group.add(ceiling);

    // 1200mm 标准洁净彩钢板竖向铝合金 H 型压缝条
    const seamMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.62, roughness: 0.38 });
    for (let sx = -2.40; sx <= 2.41; sx += 1.20) {
        const seam = new THREE.Mesh(new THREE.BoxGeometry(mm(22), ROOM_H, mm(8)), seamMat);
        seam.position.set(sx, FLOOR_Y + ROOM_H / 2, wallBackZ + mm(4));
        group.add(seam);
    }
    for (let sz = wallBackZ + 1.20; sz < wallFrontZ - 0.2; sz += 1.20) {
        const seamL = new THREE.Mesh(new THREE.BoxGeometry(mm(8), ROOM_H, mm(22)), seamMat);
        seamL.position.set(-halfW + mm(4), FLOOR_Y + ROOM_H / 2, sz);
        group.add(seamL);
        const seamR = new THREE.Mesh(new THREE.BoxGeometry(mm(8), ROOM_H, mm(22)), seamMat);
        seamR.position.set(halfW - mm(4), FLOOR_Y + ROOM_H / 2, sz);
        group.add(seamR);
    }

    // 洁净室圆弧铝合金防积尘踢脚线 (80 mm) 与顶角圆弧压条 (60 mm)
    [
        [ROOM_W, mm(80), mm(20), 0, FLOOR_Y + mm(40), wallBackZ + mm(10)],
        [mm(20), mm(80), ROOM_D, -halfW + mm(10), FLOOR_Y + mm(40), roomCenterZ],
        [mm(20), mm(80), ROOM_D, halfW - mm(10), FLOOR_Y + mm(40), roomCenterZ],
        [ROOM_W, mm(55), mm(20), 0, ceilingY - mm(28), wallBackZ + mm(10)],
        [mm(20), mm(55), ROOM_D, -halfW + mm(10), ceilingY - mm(28), roomCenterZ],
        [mm(20), mm(55), ROOM_D, halfW - mm(10), ceilingY - mm(28), roomCenterZ]
    ].forEach(([w, h, d, x, y, z]) => {
        const cove = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), aluMat);
        cove.position.set(x, y, z);
        group.add(cove);
    });

    // 3. 标准 1200×600mm 洁净室铝合金 T-Bar 吊顶龙骨 + HEPA FFU (1175×575mm) + LED 净化灯盘
    const tBarMat = new THREE.MeshStandardMaterial({ color: 0x8594a8, metalness: 0.72, roughness: 0.30 });
    for (let tx = -2.40; tx <= 2.41; tx += 1.20) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(mm(36), mm(18), ROOM_D - 0.04), tBarMat);
        bar.position.set(tx, ceilingY - mm(9), roomCenterZ);
        group.add(bar);
    }
    for (let tz = wallBackZ + 0.60; tz <= wallFrontZ - 0.2; tz += 0.60) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W - 0.04, mm(18), mm(32)), tBarMat);
        bar.position.set(0, ceilingY - mm(9), tz);
        group.add(bar);
    }

    // HEPA FFU 风机过滤单元 (1175×575mm，覆盖光路平台正上方及洁净区约 35% 顶面)
    const ffuTex = createHepaFfuTexture();
    const ffuMat = new THREE.MeshStandardMaterial({ map: ffuTex, roughness: 0.45, metalness: 0.35 });
    const ffuCoords = [
        [-1.80, -1.05], [-0.60, -1.05], [0.60, -1.05], [1.80, -1.05],
        [-0.60,  0.15], [ 0.60,  0.15],
        [-1.80,  1.35], [ 1.80,  1.35]
    ];
    ffuCoords.forEach(([fx, fz]) => {
        const ffuFrame = new THREE.Mesh(new THREE.BoxGeometry(mm(1175), mm(24), mm(575)), aluMat);
        ffuFrame.position.set(fx, ceilingY - mm(12), fz);
        group.add(ffuFrame);

        const ffuFace = new THREE.Mesh(new THREE.PlaneGeometry(mm(1150), mm(550)), ffuMat);
        ffuFace.rotation.x = Math.PI / 2;
        ffuFace.position.set(fx, ceilingY - mm(25), fz);
        group.add(ffuFace);
    });

    // 4 组嵌入式 1200×600mm 泪滴/平板洁净室 LED 净化灯盘
    const ceilingLedMats = [];
    [[-1.80, 0.15], [1.80, 0.15], [-0.60, 1.35], [0.60, 1.35]].forEach(([lx, lz]) => {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(mm(1175), mm(22), mm(575)), aluMat);
        frame.position.set(lx, ceilingY - mm(11), lz);
        group.add(frame);

        const panelMat = new THREE.MeshStandardMaterial({
            color: 0x334155,
            emissive: 0xf1f5f9,
            emissiveIntensity: 0.04,
            roughness: 0.22
        });
        ceilingLedMats.push(panelMat);
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(mm(1110), mm(510)), panelMat);
        panel.rotation.x = Math.PI / 2;
        panel.position.set(lx, ceilingY - mm(23), lz);
        group.add(panel);
    });

    // 4. 后墙 600×600×600mm 不锈钢机械互锁传递窗 (Pass-Through Box) + Ø120mm 压差表 + ISO 铭牌
    const passGroup = new THREE.Group();
    const ptOuter = new THREE.Mesh(new THREE.BoxGeometry(mm(660), mm(660), mm(42)), stainlessMat);
    passGroup.add(ptOuter);

    const ptDoor = new THREE.Mesh(new THREE.BoxGeometry(mm(560), mm(560), mm(24)), stainlessMat);
    ptDoor.position.z = mm(24);
    passGroup.add(ptDoor);

    const ptRecess = new THREE.Mesh(new THREE.BoxGeometry(mm(380), mm(380), mm(8)), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }));
    ptRecess.position.z = mm(34);
    passGroup.add(ptRecess);

    const ptGlass = new THREE.Mesh(
        new THREE.PlaneGeometry(mm(372), mm(372)),
        new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.24, roughness: 0.06, metalness: 0.12 })
    );
    ptGlass.position.z = mm(39);
    passGroup.add(ptGlass);

    const ptHandle = new THREE.Mesh(new THREE.BoxGeometry(mm(16), mm(110), mm(26)), darkAluMat);
    ptHandle.position.set(mm(235), 0, mm(44));
    passGroup.add(ptHandle);

    // 电子互锁绿灯 + UV 灭菌指示灯（有源状态 LED）
    const ptLedMat = new THREE.MeshStandardMaterial({
        color: 0x14532d,
        emissive: 0x22c55e,
        emissiveIntensity: 0.42,
        roughness: 0.25
    });
    const ptLed = new THREE.Mesh(new THREE.SphereGeometry(mm(6), 10, 10), ptLedMat);
    ptLed.position.set(mm(235), mm(170), mm(39));
    passGroup.add(ptLed);

    passGroup.position.set(-1.12, FLOOR_Y + 1.28, wallBackZ + mm(20));
    group.add(passGroup);

    // Ø120mm Magnehelic 正压压差表 (+15 Pa，无源机械表盘，受环境光照明)
    const gaugeBody = new THREE.Mesh(new THREE.CylinderGeometry(mm(60), mm(60), mm(38), 28), darkAluMat);
    gaugeBody.rotation.x = Math.PI / 2;
    gaugeBody.position.set(-0.60, FLOOR_Y + 1.48, wallBackZ + mm(19));
    group.add(gaugeBody);

    const gaugeFace = new THREE.Mesh(
        new THREE.CircleGeometry(mm(54), 28),
        new THREE.MeshStandardMaterial({
            map: createMagnehelicGaugeTexture(),
            roughness: 0.42,
            metalness: 0.05
        })
    );
    gaugeFace.position.set(-0.60, FLOOR_Y + 1.48, wallBackZ + mm(39));
    group.add(gaugeFace);

    // ISO Class 6 洁净间参数铭牌 (420 × 280 mm，无源印刷标牌，受环境光照明)
    const placard = new THREE.Mesh(
        new THREE.PlaneGeometry(mm(420), mm(280)),
        new THREE.MeshStandardMaterial({
            map: createCleanroomPlacardTexture(),
            roughness: 0.38,
            metalness: 0.12
        })
    );
    placard.position.set(0.88, FLOOR_Y + 1.54, wallBackZ + mm(8));
    group.add(placard);

    // 5. 低位 600×300mm 洁净室回风百叶 (距地 160 mm，标准垂直层流回风设计)
    [-2.05, 0.92, 2.25].forEach(rx => {
        const retFrame = new THREE.Mesh(new THREE.BoxGeometry(mm(600), mm(300), mm(24)), aluMat);
        retFrame.position.set(rx, FLOOR_Y + mm(310), wallBackZ + mm(12));
        group.add(retFrame);

        const retBack = new THREE.Mesh(new THREE.BoxGeometry(mm(560), mm(260), mm(8)), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 }));
        retBack.position.set(rx, FLOOR_Y + mm(310), wallBackZ + mm(20));
        group.add(retBack);

        for (let lv = -105; lv <= 105; lv += 30) {
            const slat = new THREE.Mesh(new THREE.BoxGeometry(mm(556), mm(14), mm(18)), aluMat);
            slat.rotation.x = 0.42;
            slat.position.set(rx, FLOOR_Y + mm(310 + lv), wallBackZ + mm(22));
            group.add(slat);
        }
    });

    // 6. 防静电透明网格洁净室垂帘 (300mm 宽条带，150mm 50% 搭接，底部离地 80mm 留回风间隙)
    const curtainHeaderW = 1.25;
    const curtainTopY = ceilingY - mm(90);
    const curtainBottomY = FLOOR_Y + mm(80); // 真实洁净室标准：50–100 mm 底部回风净空
    const stripH = curtainTopY - curtainBottomY;

    const curtainTrack = new THREE.Mesh(new THREE.BoxGeometry(curtainHeaderW, mm(44), mm(44)), stainlessMat);
    curtainTrack.position.set(-2.36, curtainTopY + mm(22), wallBackZ + mm(75));
    group.add(curtainTrack);

    const stripMat = new THREE.MeshPhysicalMaterial({
        color: 0x1e293b,
        transparent: true,
        opacity: 0.62,
        roughness: 0.25,
        metalness: 0.06,
        side: THREE.DoubleSide
    });
    for (let i = 0; i < 7; i++) {
        const sx = -2.84 + i * mm(150); // 150 mm 间距，条宽 300 mm -> 严格 150 mm 搭接
        const zOff = (i % 2 === 0 ? 0 : mm(7));
        const strip = new THREE.Mesh(new THREE.BoxGeometry(mm(260), stripH, mm(2.5)), stripMat);
        strip.position.set(sx, curtainBottomY + stripH / 2, wallBackZ + mm(75) + zOff);
        group.add(strip);
    }

    // 7. 后墙「LASER IN USE」洁净间激光互锁发光警示灯箱 (460 × 130 × 55 mm，有源背光灯箱)
    const beaconBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.13, 0.055), darkAluMat);
    beaconBox.position.set(0, 1.32, wallBackZ + 0.03);
    group.add(beaconBox);

    const beaconTex = createLaserInUseTexture();
    const beaconFaceMat = new THREE.MeshStandardMaterial({
        map: beaconTex,
        emissive: 0xffffff,
        emissiveMap: beaconTex,
        emissiveIntensity: 0.28,
        roughness: 0.32,
        metalness: 0.05
    });
    const beaconFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.43, 0.11),
        beaconFaceMat
    );
    beaconFace.position.set(0, 1.32, wallBackZ + 0.059);
    group.add(beaconFace);

    // 7b. 入口上方 GB 13495.1 / ISO 7010 安全出口绿色微光指示灯箱 (360 × 140 × 38 mm)
    const exitBox = new THREE.Mesh(new THREE.BoxGeometry(mm(360), mm(140), mm(38)), darkAluMat);
    exitBox.position.set(-2.36, ceilingY - mm(175), wallBackZ + mm(20));
    group.add(exitBox);

    const exitTex = createExitSignTexture();
    const exitFaceMat = new THREE.MeshStandardMaterial({
        map: exitTex,
        emissive: 0xffffff,
        emissiveMap: exitTex,
        emissiveIntensity: 0.28,
        roughness: 0.32,
        metalness: 0.05
    });
    const exitFace = new THREE.Mesh(new THREE.PlaneGeometry(mm(336), mm(120)), exitFaceMat);
    exitFace.position.set(-2.36, ceilingY - mm(175), wallBackZ + mm(40));
    group.add(exitFace);

    // 7c. IEC 60947-5-5 / GB/T 14048.5 激光紧急互锁急停按钮盒 (E-Stop, 90×90×68 mm) + EN 207 护目镜收纳盒
    const eStopGroup = new THREE.Group();
    const eStopMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.48, metalness: 0.12 });
    const eStopBtnMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.15 });
    const eStopBox = new THREE.Mesh(new THREE.BoxGeometry(mm(90), mm(90), mm(54)), eStopMat);
    eStopGroup.add(eStopBox);
    const eStopCollar = new THREE.Mesh(new THREE.CylinderGeometry(mm(22), mm(24), mm(12), 20), darkAluMat);
    eStopCollar.rotation.x = Math.PI / 2;
    eStopCollar.position.z = mm(32);
    eStopGroup.add(eStopCollar);
    const eStopMushroom = new THREE.Mesh(new THREE.CylinderGeometry(mm(21), mm(17), mm(18), 24), eStopBtnMat);
    eStopMushroom.rotation.x = Math.PI / 2;
    eStopMushroom.position.z = mm(44);
    eStopGroup.add(eStopMushroom);
    eStopGroup.position.set(-1.62, FLOOR_Y + 1.32, wallBackZ + mm(28));
    group.add(eStopGroup);

    // EN 207 / ANSI Z136.1 激光安全护目镜壁挂透明收纳盒 (210 × 120 × 105 mm)
    const goggleCase = new THREE.Mesh(
        new THREE.BoxGeometry(mm(210), mm(120), mm(105)),
        new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.28, roughness: 0.18, metalness: 0.05 })
    );
    goggleCase.position.set(-1.62, FLOOR_Y + 1.12, wallBackZ + mm(54));
    group.add(goggleCase);
    const goggleFrame = new THREE.Mesh(new THREE.BoxGeometry(mm(148), mm(44), mm(46)), new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.38, metalness: 0.12 }));
    goggleFrame.position.set(-1.62, FLOOR_Y + 1.09, wallBackZ + mm(56));
    group.add(goggleFrame);

    // 8. 光学实验台上方独立落地不锈钢/阳极氧化仪表桥架 (完全与隔振平台机械解耦)
    const gantryHalfX = TABLE_W / 2 + 0.08; // ±0.83 m
    const gantryZ = -0.36;
    const shelfY = 0.78;

    [-gantryHalfX, gantryHalfX].forEach(gx => {
        const colH = shelfY - FLOOR_Y;
        const col = new THREE.Mesh(new THREE.BoxGeometry(mm(48), colH, mm(48)), darkAluMat);
        col.position.set(gx, FLOOR_Y + colH / 2, gantryZ);
        group.add(col);

        const foot = new THREE.Mesh(new THREE.BoxGeometry(mm(110), mm(14), mm(240)), stainlessMat);
        foot.position.set(gx, FLOOR_Y + mm(7), gantryZ);
        group.add(foot);
    });

    const shelfBoard = new THREE.Mesh(new THREE.BoxGeometry(gantryHalfX * 2 + 0.06, mm(30), 0.34), stainlessMat);
    shelfBoard.position.set(0, shelfY, gantryZ + 0.12);
    group.add(shelfBoard);

    const taskLedMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        emissive: 0xf8fafc,
        emissiveIntensity: 0.05,
        roughness: 0.25
    });
    const taskLightBar = new THREE.Mesh(new THREE.BoxGeometry(1.20, mm(14), mm(45)), taskLedMat);
    taskLightBar.position.set(0, shelfY - mm(22), gantryZ + 0.20);
    group.add(taskLightBar);

    // 桥架上的光功率计表头 (210 × 105 × 165 mm，带深色 OLED 读数屏)
    const meterBody = new THREE.Mesh(new THREE.BoxGeometry(mm(210), mm(105), mm(165)), new THREE.MeshStandardMaterial({ color: 0x161c26, metalness: 0.55, roughness: 0.38 }));
    meterBody.position.set(-0.42, shelfY + mm(67.5), gantryZ + 0.12);
    group.add(meterBody);

    const powerMeter = createBenchPowerMeterDisplay();
    const meterTex = powerMeter.texture;
    const meterScreenMat = new THREE.MeshStandardMaterial({
        map: meterTex,
        emissive: 0xffffff,
        emissiveMap: meterTex,
        emissiveIntensity: 0.34,
        roughness: 0.28,
        metalness: 0.05
    });
    const meterScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(mm(100), mm(58)),
        meterScreenMat
    );
    meterScreen.position.set(-0.46, shelfY + mm(72), gantryZ + mm(204));
    group.add(meterScreen);

    // 9. 304 不锈钢洁净推车 (700 × 500 × 780 mm) + 14" 笔记本电脑 (312.6 × 221.2 × 15.5 mm)
    const cart = new THREE.Group();
    const cartW = mm(700);
    const cartD = mm(500);
    const cartTopY = FLOOR_Y + mm(780);
    const casterMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.18 });

    // 上层与下层 304 不锈钢洁净台面
    const topDeck = new THREE.Mesh(new THREE.BoxGeometry(cartW, mm(22), cartD), stainlessMat);
    topDeck.position.y = cartTopY - mm(11);
    cart.add(topDeck);

    const lowDeck = new THREE.Mesh(new THREE.BoxGeometry(cartW - mm(24), mm(18), cartD - mm(24)), stainlessMat);
    lowDeck.position.y = FLOOR_Y + mm(240);
    cart.add(lowDeck);

    // 四角 Ø22mm 不锈钢立柱 + Ø75mm 防静电万向脚轮
    const legH = mm(695);
    [[-cartW / 2 + mm(26), -cartD / 2 + mm(26)], [cartW / 2 - mm(26), -cartD / 2 + mm(26)],
     [-cartW / 2 + mm(26),  cartD / 2 - mm(26)], [cartW / 2 - mm(26),  cartD / 2 - mm(26)]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(mm(11), mm(11), legH, 12), stainlessMat);
        leg.position.set(lx, FLOOR_Y + mm(85) + legH / 2, lz);
        cart.add(leg);

        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(mm(37.5), mm(37.5), mm(24), 16), casterMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(lx, FLOOR_Y + mm(37.5), lz);
        cart.add(wheel);
    });

    // 右侧圆管推手扶栏
    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(mm(10), mm(10), cartD - mm(52), 12), stainlessMat);
    handleBar.rotation.x = Math.PI / 2;
    handleBar.position.set(cartW / 2 - mm(26), cartTopY + mm(85), 0);
    cart.add(handleBar);

    [-cartD / 2 + mm(26), cartD / 2 - mm(26)].forEach(hz => {
        const riser = new THREE.Mesh(new THREE.CylinderGeometry(mm(10), mm(10), mm(90), 12), stainlessMat);
        riser.position.set(cartW / 2 - mm(26), cartTopY + mm(45), hz);
        cart.add(riser);
    });

    // 放置 1:1 14 英寸笔记本电脑于洁净推车台面
    const laptop = createLaptop14Inch();
    laptop.group.position.set(-mm(25), cartTopY, mm(18));
    laptop.group.rotation.y = 0.08;
    cart.add(laptop.group);

    // 推车右侧配一只紧凑型无线光电鼠标 (106 × 60 × 32 mm)
    const mouse = new THREE.Mesh(new THREE.BoxGeometry(mm(60), mm(28), mm(106)), darkAluMat);
    mouse.position.set(mm(205), cartTopY + mm(14), mm(65));
    cart.add(mouse);

    cart.position.set(1.42, 0, -0.78);
    cart.rotation.y = -0.46;
    group.add(cart);

    const _darkWall = new THREE.Color();
    const _darkCeil = new THREE.Color();
    const _darkFloor = new THREE.Color();
    const _brightWall = new THREE.Color();
    const _brightCeil = new THREE.Color();
    const _brightFloor = new THREE.Color();
    const _darkLed = new THREE.Color(0xf1f5f9);
    const _brightLed = new THREE.Color();

    function setLightMode(config) {
        const isDark = typeof config === 'string' ? config === 'dark' : config.mode === 'dark';
        const b = (typeof config === 'object' && typeof config.brightBlend === 'number')
            ? Math.max(0, Math.min(1, config.brightBlend))
            : (isDark ? 0 : 1);
        const d = typeof config === 'object' ? (config.darkIntensity ?? 0.0) : 0.0;
        const p = (typeof config === 'object' && config.preset) ? config.preset : null;

        const wr = Math.round(6 + d * 54);
        const wg = Math.round(8 + d * 62);
        const wb = Math.round(12 + d * 74);
        _darkWall.setHex((wr << 16) | (wg << 8) | wb);
        _brightWall.setHex(p ? p.wallHex : 0xdbe4ee);
        wallMat.color.lerpColors(_darkWall, _brightWall, b);

        const cr = Math.round(5 + d * 40);
        const cg = Math.round(7 + d * 46);
        const cb = Math.round(10 + d * 56);
        _darkCeil.setHex((cr << 16) | (cg << 8) | cb);
        _brightCeil.setHex(p ? p.ceilingHex : 0xcbd5e1);
        ceilingMat.color.lerpColors(_darkCeil, _brightCeil, b);

        const fr = Math.round(14 + d * 92);
        const fg = Math.round(17 + d * 100);
        const fb = Math.round(22 + d * 112);
        _darkFloor.setHex((fr << 16) | (fg << 8) | fb);
        _brightFloor.setHex(p ? p.floorHex : 0xe2e8f0);
        floorMat.color.lerpColors(_darkFloor, _brightFloor, b);

        _brightLed.setHex(p ? p.ledHex : 0xf1f5f9);
        taskLedMat.emissive.lerpColors(_darkLed, _brightLed, b);
        taskLedMat.emissiveIntensity = (d * 0.26) * (1 - b) + 1.15 * b;
        ceilingLedMats.forEach(m => {
            m.emissive.lerpColors(_darkLed, _brightLed, b);
            m.emissiveIntensity = (d * 0.22) * (1 - b) + 1.05 * b;
        });

        beaconFaceMat.emissiveIntensity = (0.16 + d * 0.50) * (1 - b) + 0.95 * b;
        exitFaceMat.emissiveIntensity = (0.14 + d * 0.45) * (1 - b) + 0.85 * b;
        meterScreenMat.emissiveIntensity = (0.16 + d * 0.55) * (1 - b) + 0.90 * b;
        ptLedMat.emissiveIntensity = (0.22 + d * 0.50) * (1 - b) + 0.90 * b;
        laptop.setBrightness((0.32 + d * 0.58) * (1 - b) + 1.0 * b);
    }

    return { group, setLightMode, updateLaptopDisplay: laptop.updateDisplay, updatePowerMeter: powerMeter.update };
}

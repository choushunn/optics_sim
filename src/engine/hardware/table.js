/**
 * 标准光学防震平台 (1500 × 600 × 110 mm · 台面高 900 mm)
 * 与 Edmund Optics TECHSPEC® 真实梯形燕尾槽导轨 (高 15 mm × 底宽 50 mm + CL5 压板)
 */
import { BENCH_METRICS, mm } from '../../core/catalog.js';
import { createOpticalTableTextures, createRailScaleTexture } from '../textures.js';
import { createStandardTableClamp } from './mounts.js';

export function createOpticalTable() {
    const THREE = window.THREE;
    const { TABLE_W, TABLE_D, TABLE_THICK, TABLE_TOP_Y, FLOOR_Y } = BENCH_METRICS;
    const group = new THREE.Group();
    const topH = mm(6);
    const botH = mm(5);
    const coreH = TABLE_THICK - topH - botH;
    const { colorTex, bumpTex } = createOpticalTableTextures();

    // 1. 顶层 6mm 哑光低反光 430 导磁不锈钢穿孔面板（M6 × 25mm 精确孔阵，对标 ANSI Z136.1 杂散光抑制）
    const topPlateMat = new THREE.MeshStandardMaterial({
        map: colorTex,
        bumpMap: bumpTex,
        bumpScale: 0.0015,
        metalness: 0.55,
        roughness: 0.54
    });
    const sideSteelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.72, roughness: 0.35 });
    const topPlate = new THREE.Mesh(
        new THREE.BoxGeometry(TABLE_W, topH, TABLE_D),
        [sideSteelMat, sideSteelMat, topPlateMat, sideSteelMat, sideSteelMat, sideSteelMat]
    );
    topPlate.position.y = TABLE_TOP_Y - topH / 2;
    group.add(topPlate);

    // 2. 中间蜂窝芯阻尼夹层侧板
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x111622, metalness: 0.55, roughness: 0.48 });
    const coreBox = new THREE.Mesh(new THREE.BoxGeometry(TABLE_W - mm(4), coreH, TABLE_D - mm(4)), coreMat);
    coreBox.position.y = TABLE_TOP_Y - topH - coreH / 2;
    group.add(coreBox);

    // 平台前侧激光蚀刻铭牌
    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 256;
    badgeCanvas.height = 64;
    const bctx = badgeCanvas.getContext('2d');
    bctx.fillStyle = '#0f172a';
    bctx.fillRect(0, 0, 256, 64);
    bctx.strokeStyle = '#0ea5e9';
    bctx.lineWidth = 4;
    bctx.strokeRect(3, 3, 250, 58);
    bctx.fillStyle = '#f8fafc';
    bctx.font = 'bold 16px monospace';
    bctx.fillText('METRIC OPTICAL TABLE', 18, 27);
    bctx.fillStyle = '#38bdf8';
    bctx.font = '13px monospace';
    bctx.fillText('1500×600×110mm · M6×25', 18, 48);

    const nameplate = new THREE.Mesh(
        new THREE.PlaneGeometry(mm(145), mm(36)),
        new THREE.MeshStandardMaterial({
            map: new THREE.CanvasTexture(badgeCanvas),
            roughness: 0.38,
            metalness: 0.42
        })
    );
    nameplate.position.set(-TABLE_W / 2 + mm(160), TABLE_TOP_Y - topH - coreH / 2, TABLE_D / 2 - mm(1.5));
    group.add(nameplate);

    // 3. 底部封板与防撞橡胶护角
    const botPlate = new THREE.Mesh(new THREE.BoxGeometry(TABLE_W, botH, TABLE_D), sideSteelMat);
    botPlate.position.y = TABLE_TOP_Y - topH - coreH - botH / 2;
    group.add(botPlate);

    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 0.85, metalness: 0.1 });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
        const bumper = new THREE.Mesh(new THREE.BoxGeometry(mm(14), TABLE_THICK + mm(4), mm(14)), rubberMat);
        bumper.position.set(sx * (TABLE_W / 2 - mm(5)), TABLE_TOP_Y - TABLE_THICK / 2, sz * (TABLE_D / 2 - mm(5)));
        group.add(bumper);
    });

    // 4. 四根 790mm 高主动气浮隔振支腿（台面工作高 900 mm）
    const legTopY = TABLE_TOP_Y - TABLE_THICK;
    const legHeight = legTopY - FLOOR_Y;
    const legBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e2532, metalness: 0.65, roughness: 0.38 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.92, roughness: 0.15 });

    const legX = TABLE_W / 2 - mm(135);
    const legZ = TABLE_D / 2 - mm(95);
    [[-legX, -legZ], [legX, -legZ], [-legX, legZ], [legX, legZ]].forEach(([lx, lz]) => {
        const piston = new THREE.Mesh(new THREE.CylinderGeometry(mm(34), mm(34), mm(45), 20), chromeMat);
        piston.position.set(lx, legTopY - mm(22.5), lz);
        group.add(piston);

        const bellow = new THREE.Mesh(new THREE.TorusGeometry(mm(38), mm(9), 12, 24), rubberMat);
        bellow.rotation.x = Math.PI / 2;
        bellow.position.set(lx, legTopY - mm(48), lz);
        group.add(bellow);

        const cylH = legHeight - mm(68);
        const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(mm(40), mm(44), cylH, 20), legBodyMat);
        cylinder.position.set(lx, legTopY - mm(55) - cylH / 2, lz);
        group.add(cylinder);

        const foot = new THREE.Mesh(new THREE.CylinderGeometry(mm(52), mm(56), mm(14), 20), rubberMat);
        foot.position.set(lx, FLOOR_Y + mm(7), lz);
        group.add(foot);
    });

    // 左前气浮隔振腿气压指示表 (Ø45 mm, 0.35 MPa 气源监控)
    const airGaugeBody = new THREE.Mesh(new THREE.CylinderGeometry(mm(22.5), mm(22.5), mm(20), 20), legBodyMat);
    airGaugeBody.rotation.x = Math.PI / 2;
    airGaugeBody.position.set(-legX, legTopY - mm(115), legZ + mm(46));
    group.add(airGaugeBody);

    const airGaugeFace = new THREE.Mesh(
        new THREE.CircleGeometry(mm(19), 20),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.1 })
    );
    airGaugeFace.position.set(-legX, legTopY - mm(115), legZ + mm(56.5));
    group.add(airGaugeFace);

    const tieY = FLOOR_Y + mm(160);
    const longBarGeo = new THREE.CylinderGeometry(mm(12), mm(12), legX * 2, 12);
    longBarGeo.rotateZ(Math.PI / 2);
    [-legZ, legZ].forEach(tz => {
        const bar = new THREE.Mesh(longBarGeo, legBodyMat);
        bar.position.set(0, tieY, tz);
        group.add(bar);
    });

    const crossBarGeo = new THREE.CylinderGeometry(mm(12), mm(12), legZ * 2, 12);
    crossBarGeo.rotateX(Math.PI / 2);
    [-legX, legX].forEach(tx => {
        const bar = new THREE.Mesh(crossBarGeo, legBodyMat);
        bar.position.set(tx, tieY, 0);
        group.add(bar);
    });

    return group;
}

/**
 * Edmund Optics TECHSPEC® 真实梯形燕尾槽导轨 (高 15 mm，顶宽 50 mm 燕尾斜边 + 侧边毫米刻度条)
 */
export function createRailSystem(clampCount = 4) {
    const THREE = window.THREE;
    const { TABLE_W, TABLE_TOP_Y, RAIL_HEIGHT } = BENCH_METRICS;
    const group = new THREE.Group();

    const scaleTex = createRailScaleTexture();
    const railScaleMat = new THREE.MeshStandardMaterial({
        map: scaleTex,
        metalness: 0.55,
        roughness: 0.35
    });
    const railDarkMat = new THREE.MeshStandardMaterial({
        color: 0x131720,
        metalness: 0.72,
        roughness: 0.30
    });

    // 真实梯形燕尾截面（ExtrudeGeometry 沿 Z 拉伸 1m 后旋转至沿 X 轴）
    const halfBase = mm(20);
    const halfNeck = mm(17.5);
    const halfTop  = mm(24);
    const hBase    = mm(5.5);
    const hTotal   = RAIL_HEIGHT;

    const dovetailShape = new THREE.Shape();
    dovetailShape.moveTo(-halfBase, 0);
    dovetailShape.lineTo( halfBase, 0);
    dovetailShape.lineTo( halfNeck, hBase);
    dovetailShape.lineTo( halfTop,  hTotal);
    dovetailShape.lineTo(-halfTop,  hTotal);
    dovetailShape.lineTo(-halfNeck, hBase);
    dovetailShape.closePath();

    const railGeo = new THREE.ExtrudeGeometry(dovetailShape, { depth: 1.0, bevelEnabled: false });
    railGeo.translate(0, 0, -0.5);
    railGeo.rotateY(Math.PI / 2);

    const bodyMesh = new THREE.Mesh(railGeo, railDarkMat);
    bodyMesh.position.y = TABLE_TOP_Y;
    group.add(bodyMesh);

    // 顶面居中激光蚀刻毫米刻度条
    const scaleStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(1.0, mm(12)),
        railScaleMat
    );
    scaleStrip.rotation.x = -Math.PI / 2;
    scaleStrip.position.set(0, TABLE_TOP_Y + hTotal + mm(0.3), mm(14));
    group.add(scaleStrip);

    const clamps = [];
    for (let i = 0; i < clampCount; i++) {
        const front = createStandardTableClamp(0, mm(32), 0);
        const back = createStandardTableClamp(0, -mm(32), Math.PI);
        group.add(front);
        group.add(back);
        clamps.push({ front, back });
    }

    function updateSpan(rawStart, rawEnd) {
        const start = Math.max(-TABLE_W / 2 + mm(35), rawStart);
        const end = Math.min(TABLE_W / 2 - mm(35), rawEnd);
        const len = Math.max(mm(300), end - start);
        const center = (start + end) / 2;

        bodyMesh.scale.x = len;
        bodyMesh.position.x = center;
        scaleStrip.scale.x = len;
        scaleStrip.position.x = center;
        scaleTex.repeat.set(len / 0.100, 1);

        const fracs = [0.04, 0.35, 0.65, 0.96];
        clamps.forEach((pair, idx) => {
            const fr = fracs[idx] !== undefined ? fracs[idx] : idx / Math.max(1, clamps.length - 1);
            const cx = start + len * fr;
            pair.front.position.x = cx;
            pair.back.position.x = cx;
        });
    }

    return { group, updateSpan };
}

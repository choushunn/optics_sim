/**
 * 通用干涉光路标准件库 (Edmund Optics TECHSPEC® 1:1 真实毫米尺寸)
 * 供迈克尔逊干涉仪、马赫-曾德尔干涉仪、法布里-珀罗干涉仪等实验复用：
 * - createTablePostAssembly()  — 桌面 M6 压叉 + 3 点接杆座 + #58-992 限位环 + #4669 Ø12.7mm 接杆
 * - createCubeBeamsplitter()   — EO #49-005 25.4mm 50:50 分束棱镜 + #36-415 底座
 * - createCompensatorPlate()   — 25.4×25.4×6.0mm 45° N-BK7 光程补偿板
 * - createKinematicMirror()    — EO #85-695 Ø25.4mm 二维俯仰反射镜架（可实时俯仰转动）
 * - createTranslationStage70() — EO TECHSPEC 70×70mm 交叉滚子测微平移台（25.4mm 行程）
 * - createBeamSegment()        — 任意两点间 3D 圆柱激光束段
 */
import { BENCH_METRICS, mm } from '../../core/catalog.js';
import { createLabelSprite } from '../textures.js';

/**
 * 桌面直装式 Edmund Optics 接杆组合（不依赖直线导轨，适合二维 T 型/环形光路）
 */
export function createTablePostAssembly(targetY, baseY = BENCH_METRICS.TABLE_TOP_Y) {
    const THREE = window.THREE;
    const g = new THREE.Group();

    const blackMat = new THREE.MeshStandardMaterial({ color: 0x161b24, metalness: 0.65, roughness: 0.34 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.16 });
    const eoBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.72, roughness: 0.28 });

    // M6 压叉底座 (Ø32 × 6 mm)
    const baseFoot = new THREE.Mesh(new THREE.CylinderGeometry(mm(16), mm(17.5), mm(6), 24), blackMat);
    baseFoot.position.y = baseY + mm(3);
    g.add(baseFoot);

    // 3 点接触公制支座 (Ø25.4 × 50.8 mm，若空间紧凑则自适应高度)
    const availH = Math.max(mm(26), targetY - baseY - mm(10));
    const holderH = Math.min(mm(50.8), availH * 0.68);
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(mm(12.7), mm(12.7), holderH, 24), blackMat);
    holder.position.y = baseY + mm(6) + holderH / 2;
    g.add(holder);

    const blueBand = new THREE.Mesh(new THREE.CylinderGeometry(mm(13.0), mm(13.0), mm(3.0), 24), eoBlueMat);
    blueBand.position.y = baseY + mm(6) + holderH - mm(5.5);
    g.add(blueBand);

    // 侧面锁紧滚花拇指螺钉
    const thumbScrew = new THREE.Mesh(new THREE.CylinderGeometry(mm(4.5), mm(4.5), mm(9), 14), steelMat);
    thumbScrew.rotation.x = Math.PI / 2;
    thumbScrew.position.set(0, baseY + mm(6) + holderH - mm(12), mm(15));
    g.add(thumbScrew);

    // #58-992 限位锁紧环
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(mm(11.0), mm(11.0), mm(6.5), 20), blackMat);
    collar.position.y = baseY + mm(6) + holderH + mm(3.25);
    g.add(collar);

    // #4669 Ø12.7 mm 不锈钢接杆
    const postBot = baseY + mm(6) + holderH;
    const postLen = Math.max(mm(6), targetY - postBot);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(mm(6.35), mm(6.35), postLen, 20), steelMat);
    post.position.y = postBot + postLen / 2;
    g.add(post);

    return g;
}

/**
 * Edmund Optics #49-005 25.4mm 50:50 非偏振分束棱镜 + 平台夹持座
 */
export function createCubeBeamsplitter({ sizeMm = 25.4, showLabels = true, labelText = '分束镜 BS' } = {}) {
    const THREE = window.THREE;
    const { Y_AXIS } = BENCH_METRICS;
    const group = new THREE.Group();

    const blackMat = new THREE.MeshStandardMaterial({ color: 0x161b24, metalness: 0.68, roughness: 0.32 });
    const eoBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.72, roughness: 0.28 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.18 });

    const s = mm(sizeMm);
    const platH = mm(9);
    const platY = Y_AXIS - s / 2 - platH / 2;

    // 底部精密载物平台 (38 × 9 × 38 mm)
    const platform = new THREE.Mesh(new THREE.BoxGeometry(mm(38), platH, mm(38)), blackMat);
    platform.position.y = platY;
    group.add(platform);

    const accentStrip = new THREE.Mesh(new THREE.BoxGeometry(mm(38.6), mm(2.2), mm(38.6)), eoBlueMat);
    accentStrip.position.y = platY - mm(1.5);
    group.add(accentStrip);

    // 25.4 mm N-BK7 光学玻璃分束立方体
    const cubeMat = new THREE.MeshPhysicalMaterial({
        color: 0xbbe8ff,
        transparent: true,
        opacity: 0.34,
        roughness: 0.05,
        metalness: 0.06,
        transmission: 0.55
    });
    const cube = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), cubeMat);
    cube.position.y = Y_AXIS;
    group.add(cube);

    // 立方体棱边细线框（增强玻璃体辨识度）
    const edgeLines = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(s, s, s)),
        new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.65 })
    );
    edgeLines.position.y = Y_AXIS;
    group.add(edgeLines);

    // 45° 半透半反介质膜对角面（从 (-x,-z) 到 (+x,+z) 方向反射 -X 光束至 -Z）
    const diagW = s * Math.SQRT2 - mm(0.8);
    const diagMat = new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.22,
        transparent: true,
        opacity: 0.48,
        roughness: 0.08,
        metalness: 0.35,
        side: THREE.DoubleSide
    });
    const diagPlane = new THREE.Mesh(new THREE.PlaneGeometry(diagW, s - mm(0.8)), diagMat);
    diagPlane.position.y = Y_AXIS;
    diagPlane.rotation.y = Math.PI / 4;
    group.add(diagPlane);

    // 顶部龙门压紧臂与尼龙尖 M3 压紧螺钉（仅压角落，完全不遮挡 4 个通光面）
    const cornerOff = s / 2 + mm(2.5);
    [[-cornerOff, -cornerOff], [cornerOff, cornerOff]].forEach(([cx, cz]) => {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(mm(2.2), mm(2.2), s + mm(7), 12), blackMat);
        pillar.position.set(cx, Y_AXIS + mm(3.5), cz);
        group.add(pillar);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(s * Math.SQRT2 + mm(9), mm(4.5), mm(6)), blackMat);
    bridge.rotation.y = -Math.PI / 4;
    bridge.position.y = Y_AXIS + s / 2 + mm(5);
    group.add(bridge);

    const clampScrew = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.2), mm(3.2), mm(8), 14), steelMat);
    clampScrew.position.y = Y_AXIS + s / 2 + mm(8);
    group.add(clampScrew);

    group.add(createTablePostAssembly(platY - platH / 2));

    const labelSprite = createLabelSprite(labelText, 'rgba(56, 189, 248, 0.45)', showLabels);
    labelSprite.position.set(0, Y_AXIS + s / 2 + mm(26), 0);
    group.add(labelSprite);

    return { group, labelSprite };
}

/**
 * 25.4×25.4×6.0mm 45° 光程补偿板 (N-BK7，置于固定臂用于白光等光程补偿)
 */
export function createCompensatorPlate({ showLabels = true, labelText = '补偿板 CP' } = {}) {
    const THREE = window.THREE;
    const { Y_AXIS } = BENCH_METRICS;
    const group = new THREE.Group();

    const blackMat = new THREE.MeshStandardMaterial({ color: 0x181d27, metalness: 0.65, roughness: 0.35 });
    const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.36,
        roughness: 0.04,
        metalness: 0.05
    });

    const holder = new THREE.Group();
    holder.position.y = Y_AXIS;
    holder.rotation.y = Math.PI / 4; // 与分束棱镜 45° 半透膜面严格平行

    const frame = new THREE.Mesh(new THREE.BoxGeometry(mm(32), mm(32), mm(7.5)), blackMat);
    // 用镂空框的 4 根边框构成通光窗
    frame.visible = false;
    const borderThick = mm(3.5);
    const winW = mm(25.4);
    [
        [winW + borderThick * 2, borderThick, mm(7.5), 0,  winW / 2 + borderThick / 2, 0],
        [winW + borderThick * 2, borderThick, mm(7.5), 0, -winW / 2 - borderThick / 2, 0],
        [borderThick, winW, mm(7.5),  winW / 2 + borderThick / 2, 0, 0],
        [borderThick, winW, mm(7.5), -winW / 2 - borderThick / 2, 0, 0]
    ].forEach(([w, h, d, x, y, z]) => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), blackMat);
        bar.position.set(x, y, z);
        holder.add(bar);
    });

    const plate = new THREE.Mesh(new THREE.BoxGeometry(winW, winW, mm(6.0)), glassMat);
    holder.add(plate);
    group.add(holder);

    group.add(createTablePostAssembly(Y_AXIS - winW / 2 - borderThick));

    const labelSprite = createLabelSprite(labelText, 'rgba(148, 163, 184, 0.35)', showLabels);
    labelSprite.position.set(0, Y_AXIS + mm(28), 0);
    group.add(labelSprite);

    return { group, labelSprite };
}

/**
 * Edmund Optics #85-695 风格 Ø25.4mm 二维精密俯仰反射镜架
 * 默认镜面法线朝向 +Z（局部坐标系），外部旋转 group 即可朝向任意臂
 */
export function createKinematicMirror({ diameterMm = 25.4, baseY = BENCH_METRICS.TABLE_TOP_Y, showLabels = true, labelText = '反射镜' } = {}) {
    const THREE = window.THREE;
    const { Y_AXIS } = BENCH_METRICS;
    const group = new THREE.Group();

    const blackMat = new THREE.MeshStandardMaterial({ color: 0x151a24, metalness: 0.68, roughness: 0.32 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2a3342, metalness: 0.78, roughness: 0.28 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a047, metalness: 0.88, roughness: 0.22 });
    const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.98, roughness: 0.04 });
    const eoBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.72, roughness: 0.28 });

    const r = mm(diameterMm / 2);
    const plateW = mm(40);
    const plateH = mm(40);

    // 后固定 L 型背板 (40 × 40 × 8 mm，位于 z = -14 mm)
    const backPlate = new THREE.Mesh(new THREE.BoxGeometry(plateW, plateH, mm(8)), blackMat);
    backPlate.position.set(0, Y_AXIS, -mm(14));
    group.add(backPlate);

    // 2 颗 100-TPI 精密黄铜俯仰/偏摆测微调谐旋钮（位于背板后方）
    [[-mm(13), mm(13)], [mm(13), -mm(13)]].forEach(([kx, ky]) => {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.0), mm(3.0), mm(12), 14), brassMat);
        stem.rotation.x = Math.PI / 2;
        stem.position.set(kx, Y_AXIS + ky, -mm(20));
        group.add(stem);

        const knob = new THREE.Mesh(new THREE.CylinderGeometry(mm(5.4), mm(5.4), mm(8.5), 18), darkMetal);
        knob.rotation.x = Math.PI / 2;
        knob.position.set(kx, Y_AXIS + ky, -mm(28));
        group.add(knob);

        const cap = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.6), mm(3.6), mm(1.2), 16), eoBlueMat);
        cap.rotation.x = Math.PI / 2;
        cap.position.set(kx, Y_AXIS + ky, -mm(32.5));
        group.add(cap);
    });

    // 前活动镜框组（支持实时俯仰偏摆微调！）
    const mirrorPivot = new THREE.Group();
    mirrorPivot.position.set(0, Y_AXIS, -mm(4));

    const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(plateW, plateH, mm(10)), blackMat);
    mirrorPivot.add(frontPlate);

    // Ø25.4mm 高反镀银平面反射镜（镜面位于局部 z = +5 mm，即世界坐标原点！）
    const mirrorDisk = new THREE.Mesh(new THREE.CylinderGeometry(r, r, mm(6), 36), mirrorMat);
    mirrorDisk.rotation.x = Math.PI / 2;
    mirrorDisk.position.z = mm(2.2);
    mirrorPivot.add(mirrorDisk);

    // 镜圈压环
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(r + mm(1.2), mm(1.6), 12, 36), darkMetal);
    bezel.position.z = mm(4.5);
    mirrorPivot.add(bezel);

    group.add(mirrorPivot);

    // 底部接杆安装于背板下方
    const post = createTablePostAssembly(Y_AXIS - plateH / 2, baseY);
    post.position.z = -mm(14);
    group.add(post);

    const labelSprite = createLabelSprite(labelText, 'rgba(255, 255, 255, 0.28)', showLabels);
    labelSprite.position.set(0, Y_AXIS + plateH / 2 + mm(20), -mm(4));
    group.add(labelSprite);

    return { group, mirrorPivot, labelSprite };
}

/**
 * Edmund Optics TECHSPEC 70×70mm 交叉滚子精密直线平移台（行程 25.4 mm）
 * 滑动方向沿局部 +X 轴；topY = TABLE_TOP_Y + 20 mm
 */
export function createTranslationStage70() {
    const THREE = window.THREE;
    const { TABLE_TOP_Y } = BENCH_METRICS;
    const group = new THREE.Group();

    const blackMat = new THREE.MeshStandardMaterial({ color: 0x161b24, metalness: 0.66, roughness: 0.34 });
    const railSteel = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.90, roughness: 0.22 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.16 });
    const eoBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.72, roughness: 0.26 });

    const stageW = mm(70);
    const stageD = mm(70);
    const baseH = mm(10);
    const topH = mm(10);

    // 固定底台 (70 × 10 × 70 mm)
    const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(stageW, baseH, stageD), blackMat);
    baseBlock.position.y = TABLE_TOP_Y + baseH / 2;
    group.add(baseBlock);

    // 两侧不锈钢交叉滚子精密导轨条
    [-stageD / 2 - mm(1), stageD / 2 + mm(1)].forEach(sz => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(stageW - mm(4), mm(6), mm(3)), railSteel);
        rail.position.set(0, TABLE_TOP_Y + baseH, sz);
        group.add(rail);
    });

    // 测微头支架块 (+X 端)
    const micBlock = new THREE.Mesh(new THREE.BoxGeometry(mm(14), mm(18), mm(26)), blackMat);
    micBlock.position.set(stageW / 2 + mm(7), TABLE_TOP_Y + mm(9), 0);
    group.add(micBlock);

    // 公制微分头套筒与旋转微分鼓轮 (Ø14 × 52 mm)
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(mm(5.5), mm(5.5), mm(26), 20), chromeMat);
    sleeve.rotation.z = Math.PI / 2;
    sleeve.position.set(stageW / 2 + mm(27), TABLE_TOP_Y + mm(10), 0);
    group.add(sleeve);

    const thimble = new THREE.Group();
    thimble.position.set(stageW / 2 + mm(46), TABLE_TOP_Y + mm(10), 0);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(mm(7.2), mm(7.2), mm(26), 24), chromeMat);
    barrel.rotation.z = Math.PI / 2;
    thimble.add(barrel);

    const fineKnob = new THREE.Mesh(new THREE.CylinderGeometry(mm(4.8), mm(4.8), mm(12), 20), blackMat);
    fineKnob.rotation.z = Math.PI / 2;
    fineKnob.position.x = mm(18);
    thimble.add(fineKnob);

    const blueRing = new THREE.Mesh(new THREE.TorusGeometry(mm(7.3), mm(0.8), 8, 24), eoBlueMat);
    blueRing.rotation.y = Math.PI / 2;
    blueRing.position.x = -mm(10);
    thimble.add(blueRing);
    group.add(thimble);

    // 移动滑台面 (70 × 10 × 70 mm)
    const carriage = new THREE.Group();
    const topBlock = new THREE.Mesh(new THREE.BoxGeometry(stageW, topH, stageD), blackMat);
    topBlock.position.y = TABLE_TOP_Y + baseH + topH / 2;
    carriage.add(topBlock);

    const topAccent = new THREE.Mesh(new THREE.BoxGeometry(stageW + mm(0.4), mm(2), stageD + mm(0.4)), eoBlueMat);
    topAccent.position.y = TABLE_TOP_Y + baseH + mm(2);
    carriage.add(topAccent);
    group.add(carriage);

    const topSurfaceY = TABLE_TOP_Y + baseH + topH;

    function setDisplacement(meters) {
        const clamped = Math.max(-mm(12.5), Math.min(mm(12.5), meters));
        carriage.position.x = clamped;
        thimble.position.x = stageW / 2 + mm(46) + clamped * 0.45;
        thimble.rotation.x = clamped * 400; // 丝杠旋转视觉联动
    }

    return { group, carriage, topSurfaceY, setDisplacement };
}

/**
 * 任意两点间 3D 圆柱激光束（供干涉仪正交臂与反射回光束共用）
 */
export function createBeamSegment(pStart, pEnd, radius, colorHex, opacity = 0.22) {
    const THREE = window.THREE;
    const dir = new THREE.Vector3().subVectors(pEnd, pStart);
    const len = dir.length();
    if (len < 1e-5) return new THREE.Group();

    const geo = new THREE.CylinderGeometry(radius, radius, len, 18, 1, true);
    const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.addVectors(pStart, pEnd).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return mesh;
}

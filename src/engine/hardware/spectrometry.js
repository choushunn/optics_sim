/**
 * 通用光谱仪、法布里-珀罗腔与精密测角转台标准件库 (1:1 SI 米制)
 * 真实厂商尺寸溯源：
 * - Thorlabs PR01/M       : 高精度旋转测角台 (台面 Ø68.6 mm × 高 25.3 mm，底座 69.9 × 88.9 mm，M6)
 * - Thorlabs SA200 / SA210: Invar 殷钢扫描法布里-珀罗腔 (Ø50.8 mm 法兰，双 Ø25.4 mm 高反介质膜腔镜)
 * - EO #15-776 / #37-137  : Richardson Gratings™ 平面刻划反射光栅 (25.0 × 25.0 × 6.0 mm，600/1200 lp/mm)
 * - EO #36-995 (N-BK7)    : TECHSPEC® λ/4 光学平板样品 (Ø25.0 mm × 厚 6.0 mm，未镀膜)
 * - Hamamatsu S11639-01   : 2048 像元线阵 CMOS 光谱探测器 (14 × 200 µm 像元，28.672 mm 有效长度)
 */
import { BENCH_METRICS, mm } from '../../core/catalog.js';
import { createLabelSprite } from '../textures.js';
import { createRailPostAssembly } from './mounts.js';
import { createTablePostAssembly } from './interferometry.js';

function createStageDialTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const cx = 128;
    const cy = 128;

    ctx.fillStyle = '#181e29';
    ctx.beginPath();
    ctx.arc(cx, cy, 126, 0, Math.PI * 2);
    ctx.fill();

    // 360° 激光刻蚀刻度环
    for (let deg = 0; deg < 360; deg += 5) {
        const rad = (deg * Math.PI) / 180;
        const isMajor = deg % 30 === 0;
        const isMid = deg % 10 === 0;
        const rIn = isMajor ? 94 : (isMid ? 102 : 108);
        const rOut = 120;
        ctx.strokeStyle = isMajor ? '#38bdf8' : 'rgba(226, 232, 240, 0.72)';
        ctx.lineWidth = isMajor ? 2.4 : 1.2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rad) * rIn, cy + Math.sin(rad) * rIn);
        ctx.lineTo(cx + Math.cos(rad) * rOut, cy + Math.sin(rad) * rOut);
        ctx.stroke();
    }

    // 中心 M6 螺纹安装孔与十字参考线
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - 70, cy); ctx.lineTo(cx + 70, cy);
    ctx.moveTo(cx, cy - 70); ctx.lineTo(cx, cy + 70);
    ctx.stroke();

    ctx.fillStyle = '#0b0f17';
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fill();

    const tex = new window.THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
}

function createGratingGrooveTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    // 金属镀铝/金光栅基底 + 精细竖向刻槽光栅纹路
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0.0, '#94a3b8');
    grad.addColorStop(0.25, '#60a5fa');
    grad.addColorStop(0.50, '#34d399');
    grad.addColorStop(0.75, '#fbbf24');
    grad.addColorStop(1.0, '#f87171');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    for (let x = 0; x < 256; x += 4) {
        ctx.fillRect(x, 0, 1.5, 256);
    }

    // 25×25 mm 有效通光边框
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 246);

    const tex = new window.THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
}

/**
 * Thorlabs PR01/M 高精度手动测角旋转台 (台面 Ø68.6 mm × 高 25.3 mm，底座 69.9 × 88.9 mm)
 * 顶部自带接杆座，可将光学平板/光栅稳固抬升至 Y_AXIS = 140 mm
 */
export function createRotationStagePR01({ angleDeg = 0, showLabels = true, labelText = '测角转台 PR01/M' } = {}) {
    const THREE = window.THREE;
    const { TABLE_TOP_Y, Y_AXIS } = BENCH_METRICS;
    const group = new THREE.Group();

    const blackMat = new THREE.MeshStandardMaterial({ color: 0x151a24, metalness: 0.65, roughness: 0.34 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x263040, metalness: 0.78, roughness: 0.28 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.18 });

    // 1. 固定方形底座 (69.9 × 88.9 × 14 mm)
    const baseH = mm(14.0);
    const base = new THREE.Mesh(new THREE.BoxGeometry(mm(69.9), baseH, mm(88.9)), blackMat);
    base.position.y = TABLE_TOP_Y + baseH / 2;
    group.add(base);

    // 精密微分头驱动杆 (±5° 微调)
    const microBarrel = new THREE.Mesh(new THREE.CylinderGeometry(mm(5.5), mm(5.5), mm(32), 18), steelMat);
    microBarrel.rotation.z = Math.PI / 2;
    microBarrel.position.set(mm(48), TABLE_TOP_Y + mm(10), mm(26));
    group.add(microBarrel);

    const microThimble = new THREE.Mesh(new THREE.CylinderGeometry(mm(6.5), mm(6.5), mm(18), 20), darkMetal);
    microThimble.rotation.z = Math.PI / 2;
    microThimble.position.set(mm(68), TABLE_TOP_Y + mm(10), mm(26));
    group.add(microThimble);

    // 2. 旋转台面组 (Ø68.6 mm，总高 25.3 mm)
    const rotorGroup = new THREE.Group();
    const stageTopY = TABLE_TOP_Y + mm(25.3);
    const diskH = mm(11.3);

    const platter = new THREE.Mesh(new THREE.CylinderGeometry(mm(34.3), mm(34.3), diskH, 40), darkMetal);
    platter.position.y = TABLE_TOP_Y + baseH + diskH / 2;
    rotorGroup.add(platter);

    // 无源激光刻蚀 360° 刻度盘（受环境光照明）
    const dial = new THREE.Mesh(
        new THREE.CircleGeometry(mm(33.8), 40),
        new THREE.MeshStandardMaterial({
            map: createStageDialTexture(),
            roughness: 0.44,
            metalness: 0.28
        })
    );
    dial.rotation.x = -Math.PI / 2;
    dial.position.y = stageTopY + mm(0.3);
    rotorGroup.add(dial);

    // 中心 Ø12.7 mm 接杆座与不锈钢立柱，直达样品底部 (Y_AXIS - 20 mm)
    const holderH = mm(46);
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(mm(11.5), mm(12.2), holderH, 24), blackMat);
    holder.position.y = stageTopY + holderH / 2;
    rotorGroup.add(holder);

    const postTopY = Y_AXIS - mm(18);
    const postH = Math.max(mm(12), postTopY - (stageTopY + holderH));
    const post = new THREE.Mesh(new THREE.CylinderGeometry(mm(6.35), mm(6.35), postH, 24), steelMat);
    post.position.y = stageTopY + holderH + postH / 2;
    rotorGroup.add(post);

    // 样品承载平台 (Ø30 × 5 mm)
    const mountPad = new THREE.Mesh(new THREE.CylinderGeometry(mm(15), mm(15), mm(5), 24), blackMat);
    mountPad.position.y = postTopY + mm(2.5);
    rotorGroup.add(mountPad);

    group.add(rotorGroup);

    const labelSprite = createLabelSprite(labelText, 'rgba(56, 189, 248, 0.35)', showLabels);
    labelSprite.position.set(0, Y_AXIS + mm(44), 0);
    group.add(labelSprite);

    function setAngle(deg) {
        rotorGroup.rotation.y = (deg * Math.PI) / 180;
    }
    setAngle(angleDeg);

    return { group, rotorGroup, stageTopY, mountTopY: postTopY + mm(5), labelSprite, setAngle };
}

/**
 * Edmund Optics TECHSPEC® λ/4 光学玻璃平板样品 (Ø25.0 mm × 厚 6.0 mm，用于布儒斯特角与菲涅耳反射)
 * 局部坐标系：表面法线朝向 -X（入射角 0° 时垂直于 +X 入射光）
 */
export function createOpticalFlatSample({ tintHex = 0xbae6fd } = {}) {
    const THREE = window.THREE;
    const { Y_AXIS } = BENCH_METRICS;
    const group = new THREE.Group();

    const blackMat = new THREE.MeshStandardMaterial({ color: 0x181d27, metalness: 0.65, roughness: 0.34 });
    const glassMat = new THREE.MeshPhysicalMaterial({
        color: tintHex,
        transparent: true,
        opacity: 0.42,
        roughness: 0.05,
        metalness: 0.08,
        side: THREE.DoubleSide
    });

    // U 型底夹具
    const clampBase = new THREE.Mesh(new THREE.BoxGeometry(mm(12), mm(6), mm(32)), blackMat);
    clampBase.position.set(mm(3), Y_AXIS - mm(15), 0);
    group.add(clampBase);

    // 方形光学平板 (宽 30 mm × 高 28 mm × 厚 6.0 mm)，前反射面严格位于 x = 0（转台旋转中心！）
    const slab = new THREE.Mesh(new THREE.BoxGeometry(mm(6.0), mm(28.0), mm(30.0)), glassMat);
    slab.position.set(mm(3.0), Y_AXIS, 0);
    group.add(slab);

    // 侧边保护窄框（不遮挡前表面 x = 0）
    [-mm(15.5), mm(15.5)].forEach(sz => {
        const edge = new THREE.Mesh(new THREE.BoxGeometry(mm(6.4), mm(29.0), mm(1.6)), blackMat);
        edge.position.set(mm(3.0), Y_AXIS, sz);
        group.add(edge);
    });

    return { group, glassMat };
}

/**
 * Edmund Optics / Richardson Gratings™ 反射式平面刻划衍射光栅 (#15-776 / #37-137: 25.0 × 25.0 × 6.0 mm)
 * 反射刻槽面严格位于 x = 0，法线指向 -X
 */
export function createReflectiveGratingMount() {
    const THREE = window.THREE;
    const { Y_AXIS } = BENCH_METRICS;
    const group = new THREE.Group();

    const blackMat = new THREE.MeshStandardMaterial({ color: 0x161b24, metalness: 0.68, roughness: 0.32 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x263042, metalness: 0.78, roughness: 0.28 });

    // 光栅铝框保护座 (32 × 32 × 9 mm)
    const holder = new THREE.Mesh(new THREE.BoxGeometry(mm(9.0), mm(32.0), mm(32.0)), frameMat);
    holder.position.set(mm(4.8), Y_AXIS, 0);
    group.add(holder);

    // 25.0 × 25.0 × 6.0 mm 浮法玻璃基底
    const substrate = new THREE.Mesh(new THREE.BoxGeometry(mm(6.0), mm(25.0), mm(25.0)), blackMat);
    substrate.position.set(mm(3.1), Y_AXIS, 0);
    group.add(substrate);

    // 反射刻槽面（严格位于 x = 0，法线 -X，受环境光照明）
    const gratingFace = new THREE.Mesh(
        new THREE.PlaneGeometry(mm(24.6), mm(24.6)),
        new THREE.MeshStandardMaterial({
            map: createGratingGrooveTexture(),
            metalness: 0.82,
            roughness: 0.22
        })
    );
    gratingFace.rotation.y = -Math.PI / 2;
    gratingFace.position.set(0, Y_AXIS, 0);
    group.add(gratingFace);

    // 底部接杆过渡块
    const foot = new THREE.Mesh(new THREE.BoxGeometry(mm(12), mm(5), mm(26)), blackMat);
    foot.position.set(mm(4.5), Y_AXIS - mm(17.5), 0);
    group.add(foot);

    return { group, gratingFace };
}

/**
 * Thorlabs SA200 / SA210 风格扫描法布里-珀罗谐振腔 (Invar 殷钢低膨胀外筒 + 双 Ø25.4 mm 高反平行腔镜)
 * 沿 X 轴导轨安装，支持实时调节视觉腔长微移
 */
export function createFabryPerotCavity({ showLabels = true, labelText = 'F-P 谐振腔 SA200' } = {}) {
    const THREE = window.THREE;
    const { Y_AXIS } = BENCH_METRICS;
    const group = new THREE.Group();

    const invarMat = new THREE.MeshStandardMaterial({ color: 0x1a202c, metalness: 0.72, roughness: 0.30 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.80, roughness: 0.26 });
    const eoBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.68, roughness: 0.28 });
    const pztMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.62, roughness: 0.34 });
    const mirrorMat = new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.52,
        roughness: 0.05,
        metalness: 0.35,
        side: THREE.DoubleSide
    });

    const outerR = mm(25.4); // Ø50.8 mm (2") 标准法兰外径
    const len = mm(76.0);    // 总长 ~76 mm (参照 Thorlabs SA210 74.4 mm)

    // 前后 Ø50.8 mm 端盖法兰 + 4 根 Invar 殷钢低膨胀拉杆（镂空设计，可直接看到内部双平行腔镜与腔内驻波！）
    [-len / 2 + mm(7), len / 2 - mm(7)].forEach(fx => {
        const shape = new THREE.Shape();
        shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
        const hole = new THREE.Path();
        hole.absarc(0, 0, mm(12.7), 0, Math.PI * 2, true);
        shape.holes.push(hole);
        const geo = new THREE.ExtrudeGeometry(shape, { depth: mm(14), bevelEnabled: true, bevelSize: mm(0.6), bevelThickness: mm(0.6), curveSegments: 36 });
        geo.center();
        geo.rotateY(Math.PI / 2);
        const flange = new THREE.Mesh(geo, invarMat);
        flange.position.set(fx, Y_AXIS, 0);
        group.add(flange);
    });

    // 4 根 Ø5mm Invar 殷钢定距导杆
    const rodR = outerR - mm(4.5);
    [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4].forEach(ang => {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(mm(2.5), mm(2.5), len - mm(14), 12), collarMat);
        rod.rotation.z = Math.PI / 2;
        rod.position.set(0, Y_AXIS + Math.sin(ang) * rodR, Math.cos(ang) * rodR);
        group.add(rod);
    });

    // 前端高反固定腔镜 M1 (Ø25.4 × 6 mm)
    const m1 = new THREE.Mesh(new THREE.CylinderGeometry(mm(12.7), mm(12.7), mm(5.0), 32), mirrorMat);
    m1.rotation.z = Math.PI / 2;
    m1.position.set(-mm(20), Y_AXIS, 0);
    group.add(m1);

    // 后端压电扫描腔镜 M2 + 金色 PZT 压电陶瓷驱动环
    const m2Group = new THREE.Group();
    const m2 = new THREE.Mesh(new THREE.CylinderGeometry(mm(12.7), mm(12.7), mm(5.0), 32), mirrorMat);
    m2.rotation.z = Math.PI / 2;
    m2Group.add(m2);

    const pztRing = new THREE.Mesh(new THREE.TorusGeometry(mm(14.5), mm(2.2), 12, 32), pztMat);
    pztRing.rotation.y = Math.PI / 2;
    pztRing.position.x = mm(4.5);
    m2Group.add(pztRing);

    m2Group.position.set(mm(20), Y_AXIS, 0);
    group.add(m2Group);

    // 蓝色标识环
    const ring = new THREE.Mesh(new THREE.TorusGeometry(outerR + mm(0.3), mm(0.9), 8, 36), eoBlueMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(-len / 2 + mm(7), Y_AXIS, 0);
    group.add(ring);

    // 底部双点支撑块 + 燕尾导轨滑块接杆
    const boss = new THREE.Mesh(new THREE.BoxGeometry(mm(28), mm(7), mm(24)), invarMat);
    boss.position.set(0, Y_AXIS - outerR - mm(2.5), 0);
    group.add(boss);
    group.add(createRailPostAssembly(Y_AXIS - outerR - mm(6)));

    const labelSprite = createLabelSprite(labelText, 'rgba(56, 189, 248, 0.35)', showLabels);
    labelSprite.position.set(0, Y_AXIS + outerR + mm(24), 0);
    group.add(labelSprite);

    function setCavityGapNorm(norm01) {
        // norm01 ∈ [0, 1] 视觉呈现 M2 压电/微调位移 (-8 mm ~ +22 mm)
        m2Group.position.x = mm(-6 + norm01 * 28);
    }

    return { group, m1, m2Group, mirrorMat, labelSprite, setCavityGapNorm };
}

/**
 * Hamamatsu S11639-01 线阵 CMOS 光谱接收屏组件（桌面直装，实时显示色散光谱条纹）
 * 有效像元阵列 28.672 mm，配备 120 × 32 mm 荧光观测接收屏直观呈现 0 / ±1 / ±2 级彩色色散谱线
 */
export function createLinearSpectrometerDetector({ canvas, showLabels = true, labelText = '线阵光谱仪 S11639' } = {}) {
    const THREE = window.THREE;
    const { Y_AXIS } = BENCH_METRICS;
    const group = new THREE.Group();

    const bodyW = mm(136);
    const bodyH = mm(44);
    const bodyD = mm(24);

    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x161c26, metalness: 0.65, roughness: 0.32 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.65, roughness: 0.28 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(bodyD, bodyH, bodyW), chassisMat);
    chassis.position.set(bodyD / 2, Y_AXIS, 0);
    group.add(chassis);

    // 顶部蓝色饰条
    const trim = new THREE.Mesh(new THREE.BoxGeometry(bodyD + mm(0.8), mm(3.0), bodyW + mm(0.8)), trimMat);
    trim.position.set(bodyD / 2, Y_AXIS + bodyH / 2 - mm(1.5), 0);
    group.add(trim);

    // 前置实时光谱条纹观测屏（法线指向 -X）
    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    const screenMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.85,
        roughness: 0.28,
        metalness: 0.05
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(mm(124), mm(32)), screenMat);
    screen.rotation.y = -Math.PI / 2;
    screen.position.set(-mm(0.4), Y_AXIS, 0);
    group.add(screen);

    const post = createTablePostAssembly(Y_AXIS - bodyH / 2 - mm(2));
    post.position.x = bodyD / 2;
    group.add(post);

    const labelSprite = createLabelSprite(labelText, 'rgba(191, 90, 242, 0.35)', showLabels);
    labelSprite.position.set(bodyD / 2, Y_AXIS + bodyH / 2 + mm(24), 0);
    group.add(labelSprite);

    return { group, tex, labelSprite };
}

/**
 * Edmund Optics #47-282 / #47-277 TECHSPEC® 25.0 mm 60° 等边色散棱镜 (N-SF11 / N-BK7)
 * 局部 XZ 三角形顶点与 src/core/raytracer.js getPrismVertices() 100% 一致
 */
export function createEquilateralPrismAssembly({ sideMm = 25.0, tintHex = 0xfde68a, showLabels = true, labelText = '等边棱镜' } = {}) {
    const THREE = window.THREE;
    const { Y_AXIS } = BENCH_METRICS;
    const group = new THREE.Group();

    const side = mm(sideMm);
    const Rc = side / Math.sqrt(3);
    const prismH = mm(25.0);

    // Three.js Shape 在 XY 平面绘制，经 rotateX(Math.PI / 2) 后 (x, y) -> (x, 0, y)
    const tri = new THREE.Shape();
    tri.moveTo(0, -Rc);
    tri.lineTo(side / 2, Rc * 0.5);
    tri.lineTo(-side / 2, Rc * 0.5);
    tri.closePath();

    const prismGeo = new THREE.ExtrudeGeometry(tri, {
        depth: prismH,
        bevelEnabled: true,
        bevelSize: mm(0.35),
        bevelThickness: mm(0.35)
    });
    prismGeo.rotateX(Math.PI / 2);

    const glassMat = new THREE.MeshPhysicalMaterial({
        color: tintHex,
        transparent: true,
        opacity: 0.44,
        roughness: 0.04,
        metalness: 0.08,
        side: THREE.DoubleSide
    });
    const prismMesh = new THREE.Mesh(prismGeo, glassMat);
    prismMesh.position.y = Y_AXIS + prismH / 2;
    group.add(prismMesh);

    // 棱镜边缘细轮廓线（暗室中清晰可辨三棱几何）
    const edgeLines = new THREE.LineSegments(
        new THREE.EdgesGeometry(prismGeo, 25),
        new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.42 })
    );
    edgeLines.position.copy(prismMesh.position);
    group.add(edgeLines);

    // 圆形托台 (Ø34 × 5 mm) + 桌面直装接杆
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x151a24, metalness: 0.65, roughness: 0.34 });
    const stageDisk = new THREE.Mesh(new THREE.CylinderGeometry(mm(17), mm(17), mm(5), 28), blackMat);
    stageDisk.position.y = Y_AXIS - prismH / 2 - mm(2.5);
    group.add(stageDisk);
    group.add(createTablePostAssembly(Y_AXIS - prismH / 2 - mm(5)));

    const labelSprite = createLabelSprite(labelText, 'rgba(250, 204, 21, 0.35)', showLabels);
    labelSprite.position.set(0, Y_AXIS + prismH / 2 + mm(24), 0);
    group.add(labelSprite);

    return { group, glassMat, labelSprite };
}

/**
 * Thorlabs ID25/M 精密可调虹膜光阑 (OD 44 mm，通光孔径 1–25 mm，桌面直装)
 */
export function createIrisApertureAssembly({ clearApertureMm = 10.0, showLabels = true, labelText = '可调光阑' } = {}) {
    const THREE = window.THREE;
    const { Y_AXIS } = BENCH_METRICS;
    const group = new THREE.Group();

    const blackMat = new THREE.MeshStandardMaterial({ color: 0x141821, metalness: 0.68, roughness: 0.34 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.45, side: THREE.DoubleSide });
    const outerR = mm(22.0);

    function buildRing(innerMm) {
        const innerR = Math.max(mm(1.0), Math.min(mm(18.0), mm(innerMm * 0.5)));
        const shape = new THREE.Shape();
        shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
        const hole = new THREE.Path();
        hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
        shape.holes.push(hole);
        const geo = new THREE.ExtrudeGeometry(shape, { depth: mm(6.5), bevelEnabled: true, bevelSize: mm(0.4), bevelThickness: mm(0.4), curveSegments: 32 });
        geo.center();
        geo.rotateY(Math.PI / 2);
        return geo;
    }

    const bodyMesh = new THREE.Mesh(buildRing(clearApertureMm), blackMat);
    bodyMesh.position.y = Y_AXIS;
    group.add(bodyMesh);

    // 底部安装块与桌面接杆
    const boss = new THREE.Mesh(new THREE.BoxGeometry(mm(12), mm(6), mm(18)), leafMat);
    boss.position.set(0, Y_AXIS - outerR - mm(2.5), 0);
    group.add(boss);
    group.add(createTablePostAssembly(Y_AXIS - outerR - mm(5)));

    const labelSprite = createLabelSprite(labelText, 'rgba(148, 163, 184, 0.35)', showLabels);
    labelSprite.position.set(0, Y_AXIS + outerR + mm(22), 0);
    group.add(labelSprite);

    function setClearAperture(caMm) {
        bodyMesh.geometry.dispose();
        bodyMesh.geometry = buildRing(caMm);
    }

    return { group, labelSprite, setClearAperture };
}

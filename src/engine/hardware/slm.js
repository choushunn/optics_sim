/**
 * HOLOEYE PLUTO-2.1-VIS-016 反射式纯相位空间光调制器 (LCoS SLM) 1:1 SI 米制硬件模型
 * 真实厂商规格溯源 (HOLOEYE Photonics AG · PLUTO-2.1-VIS-016 Datasheet)：
 * - 面板类型：反射式硅基液晶 (LCoS)，可见光波段 420–650 nm (>2π 纯相位调制，8-bit 256 级)
 * - 分辨率与像元：1920 × 1080 (Full HD)，像元间距 8.0 µm，填充因子 93%
 * - 有效光学靶面：15.36 × 8.64 mm (0.7" 16:9)
 * - 驱动控制盒尺寸：85.0 × 47.0 × 28.8 mm (HDMI + USB + Trigger)
 */
import { BENCH_METRICS, mm } from '../../core/catalog.js';
import { createLabelSprite } from '../textures.js';
import { createTablePostAssembly } from './interferometry.js';

function createHoloeyeBadgeTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#0f141e';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 120);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px -apple-system, sans-serif';
    ctx.fillText('HOLOEYE', 18, 42);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('PLUTO-2.1-VIS-016', 18, 72);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px monospace';
    ctx.fillText('1920×1080 · 8.0µm · LCoS', 18, 102);

    const tex = new window.THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
}

/**
 * 构建 HOLOEYE PLUTO-2.1-VIS-016 反射式 SLM 微显示头 + 桌面驱动控制盒
 * 局部坐标约定：LCoS 反射光学面严格位于 x = 0，法线指向 -X
 */
export function createHoloeyeSlmAssembly({ phaseCanvas, showLabels = true, labelText = 'HOLOEYE PLUTO-2.1 SLM' } = {}) {
    const THREE = window.THREE;
    const { TABLE_TOP_Y, Y_AXIS } = BENCH_METRICS;
    const group = new THREE.Group();

    const blackMat = new THREE.MeshStandardMaterial({ color: 0x141821, metalness: 0.68, roughness: 0.32 });
    const slateMat = new THREE.MeshStandardMaterial({ color: 0x242d3d, metalness: 0.72, roughness: 0.28 });
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xd1dae6, metalness: 0.90, roughness: 0.18 });
    const copperFlexMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.45, roughness: 0.42 });

    // 1. SLM 微显示头铝壳 (38 × 28 × 14 mm) + 后置俯仰调整背板
    const headW = mm(38.0); // Z 向宽度
    const headH = mm(28.0); // Y 向高度
    const headT = mm(14.0); // X 向厚度

    const headBox = new THREE.Mesh(new THREE.BoxGeometry(headT, headH, headW), blackMat);
    headBox.position.set(headT / 2 + mm(0.4), Y_AXIS, 0);
    group.add(headBox);

    // 金属保护边框与散热鳍片
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(mm(2.4), mm(14.0), mm(21.0)), slateMat);
    bezel.position.set(mm(1.0), Y_AXIS, 0);
    group.add(bezel);

    // 真实 15.36 × 8.64 mm LCoS 反射式有效靶面（实时映射 2D 纯相位全息图）
    const activeW = mm(15.36);
    const activeH = mm(8.64);
    let phaseTex = null;
    if (phaseCanvas) {
        phaseTex = new THREE.CanvasTexture(phaseCanvas);
        phaseTex.minFilter = THREE.LinearFilter;
        phaseTex.magFilter = THREE.NearestFilter;
    }
    const lcosMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        map: phaseTex,
        emissive: 0xffffff,
        emissiveMap: phaseTex,
        emissiveIntensity: 0.42,
        metalness: 0.45,
        roughness: 0.18
    });
    const lcosFace = new THREE.Mesh(new THREE.PlaneGeometry(activeW, activeH), lcosMat);
    lcosFace.rotation.y = -Math.PI / 2;
    lcosFace.position.set(0, Y_AXIS, 0);
    group.add(lcosFace);

    // 后置俯仰调节微调旋钮 (×2)
    [[-mm(11), mm(12)], [mm(11), -mm(12)]].forEach(([dy, dz]) => {
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.4), mm(3.4), mm(10), 16), silverMat);
        knob.rotation.z = Math.PI / 2;
        knob.position.set(headT + mm(5.2), Y_AXIS + dy * 0.7, dz);
        group.add(knob);
    });

    // 桌面直装 Ø12.7 mm 接杆座
    const post = createTablePostAssembly(Y_AXIS - headH / 2 - mm(2));
    post.position.x = headT / 2;
    group.add(post);

    // 2. HOLOEYE PLUTO-2.1 驱动控制盒 (真实尺寸: 85.0 × 47.0 × 28.8 mm，位于 SLM 后侧台面)
    const drvX = mm(72);
    const drvZ = -mm(58);
    const drvW = mm(85.0);
    const drvD = mm(47.0);
    const drvH = mm(28.8);

    const driverGroup = new THREE.Group();
    const drvBody = new THREE.Mesh(new THREE.BoxGeometry(drvW, drvH, drvD), blackMat);
    drvBody.position.y = TABLE_TOP_Y + drvH / 2;
    driverGroup.add(drvBody);

    // 顶面无源丝印铭牌（MeshStandardMaterial 受环境光照明，遵守暗室规范）
    const badge = new THREE.Mesh(
        new THREE.PlaneGeometry(mm(66), mm(33)),
        new THREE.MeshStandardMaterial({
            map: createHoloeyeBadgeTexture(),
            roughness: 0.42,
            metalness: 0.22
        })
    );
    badge.rotation.x = -Math.PI / 2;
    badge.position.set(0, TABLE_TOP_Y + drvH + mm(0.3), 0);
    driverGroup.add(badge);

    // 状态绿灯（受控低亮发光，暗室不眩光）
    const drvLed = new THREE.Mesh(
        new THREE.SphereGeometry(mm(2.0), 10, 10),
        new THREE.MeshStandardMaterial({ color: 0x14532d, emissive: 0x30d158, emissiveIntensity: 0.42, roughness: 0.25 })
    );
    drvLed.position.set(-drvW / 2 + mm(8), TABLE_TOP_Y + drvH / 2, drvD / 2 + mm(0.8));
    driverGroup.add(drvLed);

    driverGroup.position.set(drvX, 0, drvZ);
    group.add(driverGroup);

    // FPC 柔性排线（连接微显示头底部至驱动盒）
    const flexCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(headT, Y_AXIS - mm(6), -mm(4)),
        new THREE.Vector3(headT + mm(28), Y_AXIS - mm(48), -mm(22)),
        new THREE.Vector3(drvX - mm(22), TABLE_TOP_Y + mm(24), drvZ + mm(16)),
        new THREE.Vector3(drvX - mm(18), TABLE_TOP_Y + mm(16), drvZ + drvD / 2)
    ]);
    const flexCable = new THREE.Mesh(new THREE.TubeGeometry(flexCurve, 20, mm(2.0), 8, false), copperFlexMat);
    group.add(flexCable);

    const labelSprite = createLabelSprite(labelText, 'rgba(56, 189, 248, 0.35)', showLabels);
    labelSprite.position.set(headT / 2, Y_AXIS + headH / 2 + mm(26), 0);
    group.add(labelSprite);

    return { group, lcosFace, lcosMat, phaseTex, labelSprite };
}

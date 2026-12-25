/**
 * 通用偏振光学与光功率计标准件库 (Edmund Optics / S120C 1:1 真实毫米尺寸)
 * - createRotaryOpticMount()    — EO #55-010 360° 刻度旋转偏振/波片座 (Ø25.4mm 元件，实时旋转与轴向标线)
 * - createPowerSensorAssembly() — S120C 硅光电二极管功率探头 (Ø30.5×12.7mm) + 台式实时数字功率计
 * - createEFieldWaveVisualizer()— 零 GC 3D 动态电场矢量波 E(x,t) 渲染器（直观展示线偏/圆偏/椭圆偏振）
 */
import { BENCH_METRICS, mm } from '../../core/catalog.js';
import { createLabelSprite } from '../textures.js';
import { createRailPostAssembly } from './mounts.js';
import { createTablePostAssembly } from './interferometry.js';

function createDegreeDialTexture(accentColor = '#38bdf8') {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    ctx.clearRect(0, 0, 256, 256);
    const cx = 128;
    const cy = 128;

    // 黑色阳极氧化外环底盘
    ctx.beginPath();
    ctx.arc(cx, cy, 124, 0, Math.PI * 2);
    ctx.arc(cx, cy, 78, 0, Math.PI * 2, true);
    ctx.fillStyle = '#141923';
    ctx.fill();

    // 360° 激光雕刻刻度线（每 5° 短线，每 15° 中线，每 45° 强调线）
    for (let deg = 0; deg < 360; deg += 5) {
        const rad = ((deg - 90) * Math.PI) / 180;
        const isMajor = deg % 45 === 0;
        const isMid = deg % 15 === 0;
        const rIn = isMajor ? 88 : (isMid ? 95 : 102);
        const rOut = 114;
        ctx.strokeStyle = isMajor ? accentColor : 'rgba(226, 232, 240, 0.72)';
        ctx.lineWidth = isMajor ? 2.6 : (isMid ? 1.6 : 1.0);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rad) * rIn, cy + Math.sin(rad) * rIn);
        ctx.lineTo(cx + Math.cos(rad) * rOut, cy + Math.sin(rad) * rOut);
        ctx.stroke();
    }

    // 主刻度文字 0 / 90 / 180 / 270
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [
        [0, 128, 82],
        [90, 174, 128],
        [180, 128, 174],
        [270, 82, 128]
    ].forEach(([label, x, y]) => {
        ctx.fillText(String(label), x, y);
    });

    const tex = new window.THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
}

/**
 * Edmund Optics #55-010 风格 360° 连续旋转偏振片 / 波片镜座 (Ø25.4mm 元件，CA 22mm)
 * kind: 'polarizer' | 'qwp' | 'hwp' | 'analyzer'
 */
export function createRotaryOpticMount({ kind = 'polarizer', angleDeg = 0, showLabels = true, labelText = '起偏器', mountMode = 'rail' } = {}) {
    const THREE = window.THREE;
    const { Y_AXIS } = BENCH_METRICS;
    const group = new THREE.Group();

    const palette = {
        polarizer: { accent: 0x30d158, css: '#30d158', glass: 0x1e293b, glassOpacity: 0.62 },
        qwp:       { accent: 0x0a84ff, css: '#38bdf8', glass: 0x38bdf8, glassOpacity: 0.36 },
        hwp:       { accent: 0xff9f0a, css: '#ff9f0a', glass: 0xf59e0b, glassOpacity: 0.36 },
        analyzer:  { accent: 0xbf5af2, css: '#bf5af2', glass: 0x1e293b, glassOpacity: 0.62 }
    }[kind] || { accent: 0x38bdf8, css: '#38bdf8', glass: 0x38bdf8, glassOpacity: 0.4 };

    const blackMat = new THREE.MeshStandardMaterial({ color: 0x131720, metalness: 0.68, roughness: 0.32 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2a3342, metalness: 0.78, roughness: 0.28 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.16 });
    const accentMat = new THREE.MeshStandardMaterial({ color: palette.accent, metalness: 0.65, roughness: 0.28 });

    const outerR = mm(24.0); // OD 48 mm 刻度定子外圈
    const innerR = mm(17.0); // Ø34 mm 旋转镜筒
    const caR = mm(11.0);    // 22.0 mm 真实通光孔径

    // 1. 外定子圆环主体 (厚 16 mm)
    const statorShape = new THREE.Shape();
    statorShape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
    const statorHole = new THREE.Path();
    statorHole.absarc(0, 0, innerR + mm(0.4), 0, Math.PI * 2, true);
    statorShape.holes.push(statorHole);

    const statorGeo = new THREE.ExtrudeGeometry(statorShape, {
        depth: mm(16),
        bevelEnabled: true,
        bevelSize: mm(0.8),
        bevelThickness: mm(0.8),
        curveSegments: 40
    });
    statorGeo.center();
    statorGeo.rotateY(Math.PI / 2);
    const statorMesh = new THREE.Mesh(statorGeo, blackMat);
    statorMesh.position.y = Y_AXIS;
    group.add(statorMesh);

    // 两侧 360° 刻度盘贴面（无源激光刻蚀阳极铝环，受环境光照明）
    const dialTex = createDegreeDialTexture(palette.css);
    const dialMat = new THREE.MeshStandardMaterial({
        map: dialTex,
        transparent: true,
        roughness: 0.42,
        metalness: 0.32,
        side: THREE.DoubleSide
    });
    [-mm(8.9), mm(8.9)].forEach(dx => {
        const dial = new THREE.Mesh(new THREE.PlaneGeometry(outerR * 2, outerR * 2), dialMat);
        dial.rotation.y = dx > 0 ? Math.PI / 2 : -Math.PI / 2;
        dial.position.set(dx, Y_AXIS, 0);
        group.add(dial);
    });

    // 顶部锁紧拇指螺钉
    const lockScrew = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.4), mm(3.4), mm(9), 16), steelMat);
    lockScrew.position.set(0, Y_AXIS + outerR + mm(4.2), 0);
    group.add(lockScrew);

    // 底部接杆安装凸台 + 导轨/桌面接杆
    const boss = new THREE.Mesh(new THREE.BoxGeometry(mm(16), mm(7), mm(22)), blackMat);
    boss.position.set(0, Y_AXIS - outerR - mm(2.8), 0);
    group.add(boss);
    const makePost = mountMode === 'table' ? createTablePostAssembly : createRailPostAssembly;
    group.add(makePost(Y_AXIS - outerR - mm(6)));

    // 2. 内部 360° 旋转转子（承载 Ø25.4mm 偏振片/波片、快轴/透振轴标线与拨杆）
    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(0, Y_AXIS, 0);

    const rotorRing = new THREE.Mesh(new THREE.TorusGeometry(innerR - mm(2.6), mm(2.8), 14, 36), darkMetal);
    rotorRing.rotation.y = Math.PI / 2;
    rotorGroup.add(rotorRing);

    // 光学晶体/偏振片玻璃
    const opticMat = new THREE.MeshPhysicalMaterial({
        color: palette.glass,
        transparent: true,
        opacity: palette.glassOpacity,
        roughness: 0.08,
        metalness: 0.12,
        side: THREE.DoubleSide
    });
    const opticDisk = new THREE.Mesh(new THREE.CylinderGeometry(caR + mm(1.5), caR + mm(1.5), mm(3.2), 32), opticMat);
    opticDisk.rotation.z = Math.PI / 2;
    rotorGroup.add(opticDisk);

    // 亮色透振轴 / 快轴双向刻度标线（位于通光孔径外缘，不遮挡中心激光束，0° 沿竖直 Y 轴）
    [-1, 1].forEach(dir => {
        const tick = new THREE.Mesh(new THREE.BoxGeometry(mm(4.2), mm(5.2), mm(1.6)), accentMat);
        tick.position.set(0, dir * (caR + mm(1.4)), 0);
        rotorGroup.add(tick);
    });

    // 偏置 L 型旋转调节拨杆（从内转子前表面轴向伸出，360° 旋转全程避开定子、顶部锁紧螺钉与底部接杆）
    const rotorAttachR = innerR - mm(2.6);
    const leverX = mm(12.4);
    const leverStandoff = new THREE.Mesh(new THREE.CylinderGeometry(mm(1.8), mm(1.8), mm(10.6), 12), steelMat);
    leverStandoff.rotation.z = Math.PI / 2;
    leverStandoff.position.set(mm(7.1), rotorAttachR, 0);
    rotorGroup.add(leverStandoff);

    const leverLen = mm(16.5);
    const leverStem = new THREE.Mesh(new THREE.CylinderGeometry(mm(1.6), mm(1.6), leverLen, 12), steelMat);
    leverStem.position.set(leverX, rotorAttachR + leverLen / 2, 0);
    rotorGroup.add(leverStem);

    const leverKnob = new THREE.Mesh(new THREE.SphereGeometry(mm(3.0), 14, 14), accentMat);
    leverKnob.position.set(leverX, rotorAttachR + leverLen + mm(1.6), 0);
    rotorGroup.add(leverKnob);

    group.add(rotorGroup);

    const labelSprite = createLabelSprite(labelText, 'rgba(255, 255, 255, 0.25)', showLabels);
    labelSprite.position.set(0, Y_AXIS + outerR + mm(24), 0);
    group.add(labelSprite);

    function setAngle(deg) {
        // 0° 沿竖直 +Y，90° 沿水平 +Z（右手绕 +X 旋转）
        rotorGroup.rotation.x = (deg * Math.PI) / 180;
    }
    setAngle(angleDeg);

    return { group, rotorGroup, opticMat, labelSprite, setAngle };
}

/**
 * S120C 硅光电二极管光功率探头 (Ø30.5 × 12.7 mm) + 桌面实时液晶光功率计表头
 */
export function createPowerSensorAssembly({ showLabels = true, labelText = '功率探头 S120C' } = {}) {
    const THREE = window.THREE;
    const { TABLE_TOP_Y, Y_AXIS } = BENCH_METRICS;
    const group = new THREE.Group();

    const blackMat = new THREE.MeshStandardMaterial({ color: 0x141821, metalness: 0.68, roughness: 0.30 });
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.90, roughness: 0.20 });
    const eoBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.72, roughness: 0.26 });

    // 1. S120C 探头本体（真实尺寸：Ø30.5 mm × 厚 12.7 mm，光敏区 9.7 × 9.7 mm）
    const bodyR = mm(15.25);
    const bodyT = mm(12.7);

    const housing = new THREE.Mesh(new THREE.CylinderGeometry(bodyR, bodyR, bodyT, 32), blackMat);
    housing.rotation.z = Math.PI / 2;
    housing.position.set(bodyT / 2, Y_AXIS, 0);
    group.add(housing);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(bodyR + mm(0.2), mm(0.8), 8, 32), eoBlueMat);
    rim.rotation.y = Math.PI / 2;
    rim.position.set(mm(2.0), Y_AXIS, 0);
    group.add(rim);

    // 硅光电二极管芯片窗 (9.7 × 9.7 mm)
    const chipMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, metalness: 0.85, roughness: 0.12 });
    const chip = new THREE.Mesh(new THREE.PlaneGeometry(mm(9.7), mm(9.7)), chipMat);
    chip.rotation.y = -Math.PI / 2;
    chip.position.set(-mm(0.3), Y_AXIS, 0);
    group.add(chip);

    // 探头入光口 SM1 保护圈 (Ø9.5 mm)
    const apRing = new THREE.Mesh(new THREE.TorusGeometry(mm(6.2), mm(1.2), 10, 24), silverMat);
    apRing.rotation.y = Math.PI / 2;
    apRing.position.set(-mm(0.2), Y_AXIS, 0);
    group.add(apRing);

    const post = createRailPostAssembly(Y_AXIS - bodyR - mm(2));
    post.position.x = bodyT / 2;
    group.add(post);

    // 2. 桌面实时数字光功率计主机 (140 × 32 × 92 mm，斜向放置于平台后侧)
    const meterGroup = new THREE.Group();
    const meterBody = new THREE.Mesh(new THREE.BoxGeometry(mm(140), mm(32), mm(92)), blackMat);
    meterBody.position.y = TABLE_TOP_Y + mm(16);
    meterGroup.add(meterBody);

    const lcdCanvas = document.createElement('canvas');
    lcdCanvas.width = 320;
    lcdCanvas.height = 160;
    const lcdCtx = lcdCanvas.getContext('2d');
    const lcdTex = new THREE.CanvasTexture(lcdCanvas);

    const lcdMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(mm(112), mm(56)),
        new THREE.MeshStandardMaterial({
            map: lcdTex,
            emissive: 0xffffff,
            emissiveMap: lcdTex,
            emissiveIntensity: 0.72,
            roughness: 0.30,
            metalness: 0.05
        })
    );
    lcdMesh.rotation.x = -Math.PI / 2;
    lcdMesh.position.set(0, TABLE_TOP_Y + mm(32.5), -mm(4));
    meterGroup.add(lcdMesh);

    meterGroup.position.set(-mm(45), 0, -mm(175));
    meterGroup.rotation.y = 0.18;
    group.add(meterGroup);

    // 连接线缆（探头尾部 -> 功率计主机）
    const cableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(bodyT, Y_AXIS - mm(6), 0),
        new THREE.Vector3(bodyT + mm(28), Y_AXIS - mm(55), -mm(45)),
        new THREE.Vector3(mm(2), TABLE_TOP_Y + mm(18), -mm(115)),
        new THREE.Vector3(-mm(35), TABLE_TOP_Y + mm(18), -mm(130))
    ]);
    const cable = new THREE.Mesh(
        new THREE.TubeGeometry(cableCurve, 22, mm(2.2), 8, false),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72 })
    );
    group.add(cable);

    const labelSprite = createLabelSprite(labelText, 'rgba(191, 90, 242, 0.35)', showLabels);
    labelSprite.position.set(bodyT / 2, Y_AXIS + bodyR + mm(24), 0);
    group.add(labelSprite);

    function updateReadout(powerMw, transRatio, wlText) {
        lcdCtx.fillStyle = '#06111f';
        lcdCtx.fillRect(0, 0, 320, 160);
        lcdCtx.strokeStyle = '#0ea5e9';
        lcdCtx.lineWidth = 3;
        lcdCtx.strokeRect(4, 4, 312, 152);

        lcdCtx.fillStyle = '#38bdf8';
        lcdCtx.font = 'bold 16px monospace';
        lcdCtx.fillText(`OPTICAL POWER · ${wlText}`, 16, 30);

        lcdCtx.fillStyle = '#f8fafc';
        lcdCtx.font = 'bold 46px monospace';
        lcdCtx.fillText(`${powerMw.toFixed(2)} mW`, 16, 94);

        // 能量进度条
        lcdCtx.fillStyle = '#1e293b';
        lcdCtx.fillRect(16, 118, 288, 18);
        lcdCtx.fillStyle = '#30d158';
        lcdCtx.fillRect(16, 118, Math.round(288 * Math.max(0, Math.min(1, transRatio))), 18);

        lcdCtx.fillStyle = '#94a3b8';
        lcdCtx.font = 'bold 14px monospace';
        lcdCtx.fillText(`T = ${(transRatio * 100).toFixed(1)}%`, 228, 150);

        lcdTex.needsUpdate = true;
    }

    updateReadout(10.0, 1.0, '632.8 nm');

    return { group, labelSprite, updateReadout };
}

/**
 * 零 GC 3D 动态电场矢量波可视化器 E(x, t)
 * 在光轴区间 [startX, endX] 渲染：
 * 1) 空间包络曲线（电场端点轨迹）
 * 2) 离散电场矢量垂线（从光轴指向 E(x, t)）
 * 精确由复琼斯矢量 (exRe, exIm, eyRe, eyIm) 驱动：
 * - 线偏振：平面内正弦振荡
 * - 圆偏振：沿光轴 3D 螺旋推进
 * - 椭圆偏振：椭圆螺旋包络
 */
export class EFieldWaveSegment {
    constructor({ startX, endX, yAxis = BENCH_METRICS.Y_AXIS, maxAmp = mm(16), samples = 56, colorHex = 0xff453a }) {
        const THREE = window.THREE;
        this.startX = startX;
        this.endX = endX;
        this.yAxis = yAxis;
        this.maxAmp = maxAmp;
        this.samples = samples;

        // 复琼斯分量：E_y (竖直 Y，0° 方向), E_z (水平 Z，90° 方向)
        this.jones = { yr: 1, yi: 0, zr: 0, zi: 0 };

        this.group = new THREE.Group();

        // 1. 电场端点连续曲线
        this.curvePos = new Float32Array(samples * 3);
        const curveGeo = new THREE.BufferGeometry();
        curveGeo.setAttribute('position', new THREE.BufferAttribute(this.curvePos, 3));
        this.curveMat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
        this.curveLine = new THREE.Line(curveGeo, this.curveMat);
        this.group.add(this.curveLine);

        // 2. 从光轴发出的离散电场矢量垂线
        this.vecPos = new Float32Array(samples * 2 * 3);
        const vecGeo = new THREE.BufferGeometry();
        vecGeo.setAttribute('position', new THREE.BufferAttribute(this.vecPos, 3));
        this.vecMat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.48 });
        this.vecLines = new THREE.LineSegments(vecGeo, this.vecMat);
        this.group.add(this.vecLines);

        // 3. 中心光轴引导细线
        const axisPts = [
            new THREE.Vector3(startX, yAxis, 0),
            new THREE.Vector3(endX, yAxis, 0)
        ];
        this.axisMat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.30 });
        this.axisLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(axisPts), this.axisMat);
        this.group.add(this.axisLine);
    }

    setColor(colorHex) {
        this.curveMat.color.setHex(colorHex);
        this.vecMat.color.setHex(colorHex);
        this.axisMat.color.setHex(colorHex);
    }

    setJones(jones) {
        this.jones.yr = jones.yr;
        this.jones.yi = jones.yi;
        this.jones.zr = jones.zr;
        this.jones.zi = jones.zi;
    }

    /**
     * 零分配逐帧更新三维电场矢量波 (k 空间波数按可视化波长缩放，保证肉眼清晰可见)
     */
    update(phaseOffset) {
        const { startX, endX, yAxis, maxAmp, samples, jones } = this;
        const len = endX - startX;
        const k = (Math.PI * 2) / mm(48); // 每 48 mm 显示一个空间波长，视觉清晰流畅

        for (let i = 0; i < samples; i++) {
            const u = i / (samples - 1);
            const x = startX + u * len;
            // 行波相位 phi = k*x - omega*t
            const phi = k * x - phaseOffset;
            const c = Math.cos(phi);
            const s = Math.sin(phi);

            // Re{ E * exp(i * phi) } = E_re * cos(phi) - E_im * sin(phi)
            const ey = (jones.yr * c - jones.yi * s) * maxAmp;
            const ez = (jones.zr * c - jones.zi * s) * maxAmp;

            const ci = i * 3;
            this.curvePos[ci]     = x;
            this.curvePos[ci + 1] = yAxis + ey;
            this.curvePos[ci + 2] = ez;

            const vi = i * 6;
            this.vecPos[vi]     = x;
            this.vecPos[vi + 1] = yAxis;
            this.vecPos[vi + 2] = 0;
            this.vecPos[vi + 3] = x;
            this.vecPos[vi + 4] = yAxis + ey;
            this.vecPos[vi + 5] = ez;
        }

        this.curveLine.geometry.attributes.position.needsUpdate = true;
        this.vecLines.geometry.attributes.position.needsUpdate = true;
    }
}

/**
 * Edmund Optics TECHSPEC® 光学元件组件库 (1:1 真实毫米尺寸)
 * - 固定透镜座: #64-561 (Ø25.4mm: OD 45 × 16mm) / #64-569 (Ø50.8mm: OD 70 × 24mm) + 白色 Delrin 缓冲圈
 * - XY 平移滤波座: TECHSPEC XY Mount (Ø25.4mm: OD 64 × 20mm / Ø50.8mm: OD 88 × 22mm，圆形 CNC 外壳 + 正交微分调谐器)
 * - 空气丁达尔体积光锥
 */
import { BENCH_METRICS, LENS_SPECS, mm } from '../../core/catalog.js';
import { createLabelSprite } from '../textures.js';
import { createRailPostAssembly } from './mounts.js';

export function createLensAssembly({ lensInch = 1, labelText = 'L₁', showLabels = true } = {}) {
    const THREE = window.THREE;
    const { Y_AXIS } = BENCH_METRICS;
    const spec = LENS_SPECS[lensInch];
    const lensR = spec.lensR;
    const outerR = spec.mountOuterR;  // 22.5 mm (#64-561) 或 35.0 mm (#64-569)
    const ringThick = spec.mountThick; // 16.0 mm 或 24.0 mm

    const group = new THREE.Group();
    const blackAnodized = new THREE.MeshStandardMaterial({ color: 0x141820, metalness: 0.64, roughness: 0.32 });
    const rimMetalMat   = new THREE.MeshStandardMaterial({ color: 0x262f40, metalness: 0.74, roughness: 0.28 });
    const steelMat      = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.16 });
    const delrinMat     = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.52, metalness: 0.04 });

    // 1. 消色差双胶合透镜片（带 AR 镀膜淡青反光）
    const glassR = lensR * 0.94;
    const lensGeo = new THREE.SphereGeometry(glassR, 36, 28);
    lensGeo.scale(lensInch === 2 ? 0.22 : 0.28, 1, 1);
    const lensMat = new THREE.MeshPhysicalMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.34,
        roughness: 0.04,
        metalness: 0.08,
        reflectivity: 0.95,
        side: THREE.DoubleSide
    });
    const lensMesh = new THREE.Mesh(lensGeo, lensMat);
    lensMesh.position.y = Y_AXIS;
    group.add(lensMesh);

    // 2. Edmund Optics #64-561 / #64-569 精密倒角 CNC 圆筒镜座
    const housingProfile = new THREE.Shape();
    housingProfile.absarc(0, 0, outerR, 0, Math.PI * 2, false);
    const holePath = new THREE.Path();
    holePath.absarc(0, 0, glassR * 0.97, 0, Math.PI * 2, true);
    housingProfile.holes.push(holePath);

    const extrudeGeo = new THREE.ExtrudeGeometry(housingProfile, {
        depth: ringThick,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: mm(1.0),
        bevelThickness: mm(1.0),
        curveSegments: 44
    });
    extrudeGeo.center();
    extrudeGeo.rotateY(Math.PI / 2);
    const housingMesh = new THREE.Mesh(extrudeGeo, blackAnodized);
    housingMesh.position.y = Y_AXIS;
    group.add(housingMesh);

    // 标志性白色 Delrin 缓冲压圈 + 螺纹卡环（Edmund Optics 标准防压伤结构）
    const delrinRing = new THREE.Mesh(new THREE.TorusGeometry(glassR + mm(0.8), mm(1.1), 10, 40), delrinMat);
    delrinRing.rotation.y = Math.PI / 2;
    delrinRing.position.set(ringThick / 2 - mm(2.2), Y_AXIS, 0);
    group.add(delrinRing);

    [-ringThick / 2 - mm(0.2), ringThick / 2 + mm(0.2)].forEach(rx => {
        const retainer = new THREE.Mesh(new THREE.TorusGeometry(glassR + mm(1.1), mm(1.3), 10, 40), rimMetalMat);
        retainer.rotation.y = Math.PI / 2;
        retainer.position.set(rx, Y_AXIS, 0);
        group.add(retainer);

        [-1, 1].forEach(dir => {
            const notch = new THREE.Mesh(new THREE.BoxGeometry(mm(1.6), mm(1.6), mm(4.0)), steelMat);
            notch.position.set(rx, Y_AXIS + dir * (glassR + mm(1.1)), 0);
            group.add(notch);
        });
    });

    // 底部 CNC 平削安装凸台（M6 接杆螺纹孔位）
    const bossH = mm(6.5);
    const bossW = lensInch === 2 ? mm(26) : mm(20);
    const boss = new THREE.Mesh(new THREE.BoxGeometry(ringThick + mm(1.0), bossH, bossW), blackAnodized);
    boss.position.set(0, Y_AXIS - outerR - bossH * 0.25, 0);
    group.add(boss);

    group.add(createRailPostAssembly(Y_AXIS - outerR - bossH * 0.75));

    const labelSprite = createLabelSprite(labelText, 'rgba(100, 210, 255, 0.65)', showLabels);
    labelSprite.position.set(0, Y_AXIS + outerR + mm(18), 0);
    group.add(labelSprite);

    return { group, labelSprite };
}

/**
 * 标准光学平面支架：
 * - 'object': Edmund #64-561 / #64-569 圆形固定靶座（带白 Delrin 压圈与防刮压臂）
 * - 'fourier': Edmund TECHSPEC® 圆形 XY 平移光学座（Ø64mm×20mm / Ø88mm×22mm，正交精密微调螺杆 + 复位弹簧 + 虹膜拨杆）
 */
export function createOpticalPlane({
    canvas,
    lensInch = 1,
    frameColor = 0x30d158,
    labelText = '物面',
    planeType = 'object',
    showLabels = true
}) {
    const THREE = window.THREE;
    const { Y_AXIS } = BENCH_METRICS;
    const spec = LENS_SPECS[lensInch];

    const group = new THREE.Group();
    const blackAnodized = new THREE.MeshStandardMaterial({ color: 0x141820, metalness: 0.64, roughness: 0.34 });
    const gunmetalMat   = new THREE.MeshStandardMaterial({ color: 0x263042, metalness: 0.74, roughness: 0.28 });
    const steelMat      = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.16 });
    const brassMat      = new THREE.MeshStandardMaterial({ color: 0xd9a05b, metalness: 0.85, roughness: 0.26 });
    const delrinMat     = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55, metalness: 0.05 });

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.NearestFilter;

    // 圆形/方形通光视窗，贴合 Edmund 圆形光机外框
    const winSize = spec.planeWin;
    const screenMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(winSize, winSize),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
    );
    screenMesh.rotation.y = Math.PI / 2;
    screenMesh.position.y = Y_AXIS;
    group.add(screenMesh);

    const isFourier = planeType === 'fourier';
    const outerR = isFourier ? spec.xyOuterR : spec.mountOuterR;
    const depth  = isFourier ? spec.xyThick : spec.mountThick;
    const innerR = winSize * 0.5;

    // Edmund 特征圆形外框（中空圆环 CNC 外壳，内切方形通光槽）
    const housingShape = new THREE.Shape();
    housingShape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, innerR * 0.98, 0, Math.PI * 2, true);
    housingShape.holes.push(hole);

    const bodyGeo = new THREE.ExtrudeGeometry(housingShape, {
        depth,
        bevelEnabled: true,
        bevelSize: mm(1.0),
        bevelThickness: mm(1.0),
        curveSegments: 44
    });
    bodyGeo.center();
    bodyGeo.rotateY(Math.PI / 2);
    const housingMesh = new THREE.Mesh(bodyGeo, blackAnodized);
    housingMesh.position.y = Y_AXIS;
    group.add(housingMesh);

    // 指示细光环（绿=物面 / 橙=频谱面）
    const accentRing = new THREE.Mesh(
        new THREE.TorusGeometry(innerR + mm(1.2), mm(0.65), 8, 44),
        new THREE.MeshBasicMaterial({ color: frameColor })
    );
    accentRing.rotation.y = Math.PI / 2;
    accentRing.position.set(depth / 2 + mm(0.8), Y_AXIS, 0);
    group.add(accentRing);

    let irisLeverPivot = null;

    if (!isFourier) {
        // 物面：白色 Delrin 固定压圈 + 顶部尼龙防刮紧固螺钉
        const delrinRing = new THREE.Mesh(new THREE.TorusGeometry(innerR + mm(1.0), mm(1.0), 8, 40), delrinMat);
        delrinRing.rotation.y = Math.PI / 2;
        delrinRing.position.set(-depth / 2 - mm(0.4), Y_AXIS, 0);
        group.add(delrinRing);

        const topTip = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.0), mm(3.0), mm(8), 16), steelMat);
        topTip.position.set(0, Y_AXIS + outerR + mm(3.5), 0);
        group.add(topTip);
    } else {
        // Edmund TECHSPEC® XY 平移座：内嵌平移载体环 + 3点/12点精密微调微分筒 + 9点复位弹簧筒 + 虹膜拨杆
        const innerCarriage = new THREE.Mesh(new THREE.TorusGeometry(innerR + mm(4.5), mm(2.6), 12, 44), gunmetalMat);
        innerCarriage.rotation.y = Math.PI / 2;
        innerCarriage.position.set(0, Y_AXIS, 0);
        group.add(innerCarriage);

        // 水平 Z 向微调微分筒 (3 点钟方向)
        const zSleeve = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.6), mm(3.6), mm(11), 16), steelMat);
        zSleeve.rotation.x = Math.PI / 2;
        zSleeve.position.set(0, Y_AXIS, outerR + mm(5.5));
        group.add(zSleeve);

        const zThimble = new THREE.Mesh(new THREE.CylinderGeometry(mm(5.0), mm(5.0), mm(15), 24), blackAnodized);
        zThimble.rotation.x = Math.PI / 2;
        zThimble.position.set(0, Y_AXIS, outerR + mm(18));
        group.add(zThimble);

        const zCap = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.2), mm(3.2), mm(5), 16), brassMat);
        zCap.rotation.x = Math.PI / 2;
        zCap.position.set(0, Y_AXIS, outerR + mm(27.5));
        group.add(zCap);

        // 9 点钟复位弹簧柱
        const zReturn = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.0), mm(3.0), mm(9), 14), steelMat);
        zReturn.rotation.x = Math.PI / 2;
        zReturn.position.set(0, Y_AXIS, -outerR - mm(4.5));
        group.add(zReturn);

        // 垂直 Y 向微调微分筒 (12 点钟方向)
        const ySleeve = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.6), mm(3.6), mm(11), 16), steelMat);
        ySleeve.position.set(0, Y_AXIS + outerR + mm(5.5), 0);
        group.add(ySleeve);

        const yThimble = new THREE.Mesh(new THREE.CylinderGeometry(mm(5.0), mm(5.0), mm(15), 24), blackAnodized);
        yThimble.position.set(0, Y_AXIS + outerR + mm(18), 0);
        group.add(yThimble);

        const yCap = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.2), mm(3.2), mm(5), 16), brassMat);
        yCap.position.set(0, Y_AXIS + outerR + mm(27.5), 0);
        group.add(yCap);

        // 联动虹膜光阑拨杆
        irisLeverPivot = new THREE.Group();
        irisLeverPivot.position.set(0, Y_AXIS, 0);
        const leverPin = new THREE.Mesh(new THREE.CylinderGeometry(mm(1.3), mm(1.3), mm(11), 12), steelMat);
        leverPin.position.set(depth / 2 + mm(2), innerR + mm(9), 0);
        irisLeverPivot.add(leverPin);

        const leverTip = new THREE.Mesh(new THREE.SphereGeometry(mm(2.2), 12, 12), brassMat);
        leverTip.position.set(depth / 2 + mm(2), innerR + mm(14.5), 0);
        irisLeverPivot.add(leverTip);
        group.add(irisLeverPivot);
    }

    // 底部安装凸台 + 接杆滑块组
    const bossH = mm(6.5);
    const boss = new THREE.Mesh(new THREE.BoxGeometry(depth + mm(1.0), bossH, mm(24)), blackAnodized);
    boss.position.set(0, Y_AXIS - outerR - bossH * 0.25, 0);
    group.add(boss);

    group.add(createRailPostAssembly(Y_AXIS - outerR - bossH * 0.75));

    const labelSprite = createLabelSprite(labelText, '#' + frameColor.toString(16).padStart(6, '0'), showLabels);
    labelSprite.position.set(0, Y_AXIS + outerR + (isFourier ? mm(40) : mm(22)), 0);
    group.add(labelSprite);

    return { group, tex, irisLeverPivot, labelSprite };
}

export function createBeamCone(xStart, xEnd, rStart, rEnd, colorHex, opacity) {
    const THREE = window.THREE;
    const { Y_AXIS } = BENCH_METRICS;
    const len = Math.max(0.0005, Math.abs(xEnd - xStart));
    const geo = new THREE.CylinderGeometry(rEnd, rStart, len, 24, 1, true);
    geo.rotateZ(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((xStart + xEnd) / 2, Y_AXIS, 0);
    return mesh;
}

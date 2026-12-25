/**
 * Edmund Optics 相干光源组件库 (1:1 真实毫米尺寸)
 * - Edmund #62-717 He-Ne 激光头 (Lumentum 1107P: Ø31.6 mm × 177.8 mm)
 * - Edmund #55-577 TECHSPEC Arcturus® 5X 扩束镜 (Ø50.0 mm × 107.5 mm，出射孔径 27 mm，滚花调焦环 + 蓝色饰环)
 * - Edmund #11-386 台式激光高压电源 (108 × 84 × 38 mm) + Alden 高压电缆
 */
import { BENCH_METRICS, LENS_SPECS, mm } from '../../core/catalog.js';
import { createLaserWarningTexture, createLabelSprite } from '../textures.js';
import { createRailPostAssembly } from './mounts.js';
import { createTablePostAssembly } from './interferometry.js';

export function createLaserPowerSupply() {
    const THREE = window.THREE;
    const { TABLE_TOP_Y } = BENCH_METRICS;
    const g = new THREE.Group();
    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1a202c, metalness: 0.62, roughness: 0.36 });
    const panelMat   = new THREE.MeshStandardMaterial({ color: 0x0f141e, metalness: 0.45, roughness: 0.48 });
    const keyMat     = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.90, roughness: 0.20 });

    // Edmund #11-386 SL92 台式电源：108 × 84 × 38 mm
    const box = new THREE.Mesh(new THREE.BoxGeometry(mm(108), mm(38), mm(84)), chassisMat);
    box.position.y = TABLE_TOP_Y + mm(20);
    g.add(box);

    const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(mm(100), mm(32), mm(2)), panelMat);
    frontPanel.position.set(0, TABLE_TOP_Y + mm(20), mm(42.5));
    g.add(frontPanel);

    const keySwitch = new THREE.Mesh(new THREE.CylinderGeometry(mm(4.5), mm(4.5), mm(7), 14), keyMat);
    keySwitch.rotation.x = Math.PI / 2;
    keySwitch.position.set(-mm(28), TABLE_TOP_Y + mm(20), mm(45));
    g.add(keySwitch);

    // 电源指示绿灯 + 激光发射警示琥珀灯（对标 IEC 60825-1 / GB 7247.1 Class 3B，暗室低亮防杂散光）
    const pwrLed = new THREE.Mesh(
        new THREE.SphereGeometry(mm(2.6), 10, 10),
        new THREE.MeshStandardMaterial({ color: 0x14532d, emissive: 0x22c55e, emissiveIntensity: 0.38, roughness: 0.25 })
    );
    pwrLed.position.set(mm(26), TABLE_TOP_Y + mm(24), mm(44));
    g.add(pwrLed);

    const emissionLed = new THREE.Mesh(
        new THREE.SphereGeometry(mm(2.6), 10, 10),
        new THREE.MeshStandardMaterial({ color: 0x78350f, emissive: 0xf59e0b, emissiveIntensity: 0.45, roughness: 0.25 })
    );
    emissionLed.position.set(mm(36), TABLE_TOP_Y + mm(24), mm(44));
    g.add(emissionLed);

    return g;
}

export function createPowerCable(tailX, psuX, psuZ = -0.205, tailZ = 0) {
    const THREE = window.THREE;
    const { TABLE_TOP_Y, Y_AXIS } = BENCH_METRICS;
    const midZ = tailZ + (psuZ - tailZ) * 0.35;
    const hvCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(tailX, Y_AXIS, tailZ),
        new THREE.Vector3(tailX - mm(34), Y_AXIS - mm(34), midZ),
        new THREE.Vector3(psuX + mm(14), TABLE_TOP_Y + mm(18), psuZ + mm(82)),
        new THREE.Vector3(psuX + mm(6), TABLE_TOP_Y + mm(20), psuZ + mm(42))
    ]);
    return new THREE.Mesh(
        new THREE.TubeGeometry(hvCurve, 24, mm(2.8), 8, false),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.75 })
    );
}

export function createLaserSourceAssembly({ lensInch = 1, wavelengthHex = 0xff3b30, showLabels = true, labelText = '光源', mountMode = 'rail' } = {}) {
    const THREE = window.THREE;
    const { Y_AXIS } = BENCH_METRICS;
    const spec = LENS_SPECS[lensInch];
    const group = new THREE.Group();
    const makePost = mountMode === 'table' ? createTablePostAssembly : createRailPostAssembly;

    const blackAnodized = new THREE.MeshStandardMaterial({ color: 0x131720, metalness: 0.66, roughness: 0.32 });
    const darkMetal     = new THREE.MeshStandardMaterial({ color: 0x262f3e, metalness: 0.78, roughness: 0.28 });
    const steelMat      = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.16 });
    const eoBlueMat     = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.72, roughness: 0.26 });
    const redShutterMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.40, roughness: 0.40 });

    // 1. Edmund #62-717 He-Ne 激光腔体（真实尺寸 Ø31.6 mm × 177.8 mm，尾端 x = -177.8 mm，出光口 x = 0）
    const tubeR = mm(15.8);
    const tubeLen = mm(177.8);
    const tubeCenterX = -tubeLen / 2;

    const tube = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR, tubeLen, 32), blackAnodized);
    tube.rotation.z = Math.PI / 2;
    tube.position.set(tubeCenterX, Y_AXIS, 0);
    group.add(tube);

    const tailCap = new THREE.Mesh(new THREE.CylinderGeometry(tubeR + mm(0.8), tubeR + mm(0.8), mm(10), 24), darkMetal);
    tailCap.rotation.z = Math.PI / 2;
    tailCap.position.set(-tubeLen - mm(5), Y_AXIS, 0);
    group.add(tailCap);

    const hvPlug = new THREE.Mesh(new THREE.CylinderGeometry(mm(5.0), mm(5.0), mm(12), 16), blackAnodized);
    hvPlug.rotation.z = Math.PI / 2;
    hvPlug.position.set(-tubeLen - mm(15), Y_AXIS, 0);
    group.add(hvPlug);

    const ledMat = new THREE.MeshBasicMaterial({ color: wavelengthHex });
    const led = new THREE.Mesh(new THREE.SphereGeometry(mm(2.4), 12, 12), ledMat);
    led.position.set(-tubeLen + mm(10), Y_AXIS + mm(12), mm(10));
    group.add(led);

    // 激光头前端红杆安全快门
    const shutterRing = new THREE.Mesh(new THREE.CylinderGeometry(tubeR + mm(0.8), tubeR + mm(0.8), mm(7), 24), darkMetal);
    shutterRing.rotation.z = Math.PI / 2;
    shutterRing.position.set(-mm(3.5), Y_AXIS, 0);
    group.add(shutterRing);

    const shutterLever = new THREE.Mesh(new THREE.BoxGeometry(mm(3.0), mm(10), mm(3.0)), redShutterMat);
    shutterLever.position.set(-mm(3.5), Y_AXIS + tubeR + mm(3.5), mm(5));
    shutterLever.rotation.x = 0.35;
    group.add(shutterLever);

    const warnLabel = new THREE.Mesh(
        new THREE.PlaneGeometry(mm(52), mm(22)),
        new THREE.MeshStandardMaterial({
            map: createLaserWarningTexture(),
            roughness: 0.55,
            metalness: 0.05
        })
    );
    warnLabel.position.set(tubeCenterX, Y_AXIS, tubeR + mm(0.6));
    group.add(warnLabel);

    // 双 Edmund 风格精密开口环支架（匹配 Ø31.6mm 激光筒）
    [-mm(138), -mm(36)].forEach(rx => {
        const ringOuter = tubeR + mm(8.5);
        const shape = new THREE.Shape();
        shape.absarc(0, 0, ringOuter, 0, Math.PI * 2, false);
        const hole = new THREE.Path();
        hole.absarc(0, 0, tubeR + mm(0.3), 0, Math.PI * 2, true);
        shape.holes.push(hole);

        const mountGeo = new THREE.ExtrudeGeometry(shape, { depth: mm(14), bevelEnabled: true, bevelSize: mm(0.6), bevelThickness: mm(0.6), curveSegments: 32 });
        mountGeo.center();
        mountGeo.rotateY(Math.PI / 2);
        const ringMesh = new THREE.Mesh(mountGeo, darkMetal);
        ringMesh.position.set(rx, Y_AXIS, 0);
        group.add(ringMesh);

        // 顶部锁紧拇指螺钉
        const topScrew = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.2), mm(3.2), mm(8), 16), steelMat);
        topScrew.position.set(rx, Y_AXIS + ringOuter + mm(3.5), 0);
        group.add(topScrew);

        const boss = new THREE.Mesh(new THREE.BoxGeometry(mm(15), mm(7), mm(22)), blackAnodized);
        boss.position.set(rx, Y_AXIS - ringOuter - mm(2.5), 0);
        group.add(boss);

        const subPost = makePost(Y_AXIS - ringOuter - mm(6));
        subPost.position.x = rx;
        group.add(subPost);
    });

    // 2. Edmund #55-577 TECHSPEC Arcturus® 5X 扩束镜（真实尺寸：外径 Ø50.0 mm × 总长 107.5 mm，27 mm 出射孔径）
    const expStartX = mm(6);
    const expLen = mm(107.5);
    const expEndX = expStartX + expLen;
    const expOuterR = mm(25.0); // Ø50.0 mm

    // C-Mount 输入衔接颈段 (22 mm)
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(mm(15.0), mm(13.0), mm(22), 28), darkMetal);
    neck.rotation.z = Math.PI / 2;
    neck.position.set(expStartX + mm(11), Y_AXIS, 0);
    group.add(neck);

    // 主锥形扩束腔体 (35 mm)
    const taper = new THREE.Mesh(new THREE.CylinderGeometry(expOuterR, mm(15.0), mm(35), 32), blackAnodized);
    taper.rotation.z = Math.PI / 2;
    taper.position.set(expStartX + mm(39.5), Y_AXIS, 0);
    group.add(taper);

    // 前段 Ø50mm 主镜筒 (50.5 mm)
    const mainBarrel = new THREE.Mesh(new THREE.CylinderGeometry(expOuterR, expOuterR, mm(50.5), 36), blackAnodized);
    mainBarrel.rotation.z = Math.PI / 2;
    mainBarrel.position.set(expStartX + mm(82.25), Y_AXIS, 0);
    group.add(mainBarrel);

    // Edmund Optics TECHSPEC 标志性蓝色阳极氧化饰环 + 银色精细滚花发散角调焦环
    const eoRing = new THREE.Mesh(new THREE.TorusGeometry(expOuterR + mm(0.3), mm(1.1), 10, 40), eoBlueMat);
    eoRing.rotation.y = Math.PI / 2;
    eoRing.position.set(expStartX + mm(64), Y_AXIS, 0);
    group.add(eoRing);

    const focusCollar = new THREE.Mesh(new THREE.CylinderGeometry(expOuterR + mm(1.4), expOuterR + mm(1.4), mm(18), 36), darkMetal);
    focusCollar.rotation.z = Math.PI / 2;
    focusCollar.position.set(expStartX + mm(84), Y_AXIS, 0);
    group.add(focusCollar);

    // 出射端 Ø27mm AR 镀膜准直镜片
    const exitR = Math.min(mm(13.5), Math.max(spec.beamR + mm(2), mm(11.5)));
    const colLens = new THREE.Mesh(
        new THREE.CylinderGeometry(exitR, exitR, mm(2.5), 28),
        new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.48, roughness: 0.06, metalness: 0.08 })
    );
    colLens.rotation.z = Math.PI / 2;
    colLens.position.set(expEndX + mm(0.5), Y_AXIS, 0);
    group.add(colLens);

    // 扩束镜支撑环与接杆
    const expSupportX = expStartX + mm(74);
    const expClamp = new THREE.Mesh(new THREE.TorusGeometry(expOuterR + mm(2.0), mm(2.4), 12, 36), darkMetal);
    expClamp.rotation.y = Math.PI / 2;
    expClamp.position.set(expSupportX, Y_AXIS, 0);
    group.add(expClamp);

    const expPost = makePost(Y_AXIS - expOuterR - mm(4));
    expPost.position.x = expSupportX;
    group.add(expPost);

    const labelSprite = createLabelSprite(labelText, 'rgba(255, 255, 255, 0.25)', showLabels);
    labelSprite.position.set(-mm(25), Y_AXIS + expOuterR + mm(24), 0);
    group.add(labelSprite);

    return {
        group,
        ledMat,
        labelSprite,
        localOutputX: expEndX + mm(2),
        localTailX: -tubeLen - mm(21)
    };
}

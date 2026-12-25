/**
 * 真实工业/科研像面探测器组件库 (1:1 真实毫米尺寸)
 * - FLIR Blackfly S IMX264 (29 × 29 × 30 mm) / EO Compact CMOS (29 × 29 × 29 mm)
 * - Hamamatsu ORCA-Flash4.0 V3 sCMOS (85 × 86 × 125 mm，银白/深灰双色科研机身 + 13.31mm 芯片)
 * - Edmund #58-509 Ø50.8 mm 陶瓷对准靶
 */
import { BENCH_METRICS, DETECTOR_SPECS, mm } from '../../core/catalog.js';
import { createLabelSprite } from '../textures.js';
import { createRailPostAssembly } from './mounts.js';
import { createTablePostAssembly } from './interferometry.js';

export function createDetectorAssembly({ canvas, detectorType = 'im264', showLabels = true, mountMode = 'rail' }) {
    const THREE = window.THREE;
    const { TABLE_TOP_Y, Y_AXIS } = BENCH_METRICS;
    const det = DETECTOR_SPECS[detectorType];
    const group = new THREE.Group();
    const makePost = mountMode === 'table' ? createTablePostAssembly : createRailPostAssembly;

    const blackAnodized = new THREE.MeshStandardMaterial({ color: 0x141820, metalness: 0.64, roughness: 0.34 });
    const gunmetalMat   = new THREE.MeshStandardMaterial({ color: 0x263042, metalness: 0.74, roughness: 0.28 });
    const steelMat      = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.16 });
    const ceramicMat    = new THREE.MeshStandardMaterial({ color: 0x1f2430, metalness: 0.30, roughness: 0.55 });

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.NearestFilter;

    if (!det.isCamera) {
        // Edmund #58-509 Ø50.8mm 圆形对准观察靶（装于 Ø70mm 镜座内）
        const size = mm(50.8);
        const outerR = mm(35.0);

        const screenMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(size, size),
            new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
        );
        screenMesh.rotation.y = Math.PI / 2;
        screenMesh.position.set(0, Y_AXIS, 0);
        group.add(screenMesh);

        const ringShape = new THREE.Shape();
        ringShape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
        const ringHole = new THREE.Path();
        ringHole.absarc(0, 0, size * 0.49, 0, Math.PI * 2, true);
        ringShape.holes.push(ringHole);

        const ringGeo = new THREE.ExtrudeGeometry(ringShape, { depth: mm(14), bevelEnabled: true, bevelSize: mm(0.8), bevelThickness: mm(0.8), curveSegments: 40 });
        ringGeo.center();
        ringGeo.rotateY(Math.PI / 2);
        const holder = new THREE.Mesh(ringGeo, blackAnodized);
        holder.position.set(mm(7), Y_AXIS, 0);
        group.add(holder);

        const backPlate = new THREE.Mesh(new THREE.CylinderGeometry(outerR - mm(2), outerR - mm(2), mm(3), 40), gunmetalMat);
        backPlate.rotation.z = Math.PI / 2;
        backPlate.position.set(mm(13), Y_AXIS, 0);
        group.add(backPlate);

        group.add(makePost(Y_AXIS - outerR - mm(3)));

        const labelSprite = createLabelSprite('观察屏', 'rgba(191, 90, 242, 0.7)', showLabels);
        labelSprite.position.set(mm(6), Y_AXIS + outerR + mm(20), 0);
        group.add(labelSprite);
        return { group, tex, labelSprite };
    }

    const bodyW = mm(det.bodyWmm);
    const bodyH = mm(det.bodyHmm);
    const bodyLen = mm(det.bodyLenMm);
    const chipW = mm(det.sensorWmm);
    const chipH = mm(det.sensorHmm);
    const flangeR = mm(det.flangeRmm);
    const isOrca = det.key === 'scmos1';

    // Hamamatsu ORCA-Flash4.0 采用标志性洁净银白+深炭灰机身，IMX264 采用工业深蓝灰，CS165 采用纯黑阳极氧化
    const bodyMat = isOrca
        ? new THREE.MeshStandardMaterial({ color: 0xd8dee9, metalness: 0.35, roughness: 0.34 })
        : new THREE.MeshStandardMaterial({ color: det.key === 'im264' ? 0x1e293b : 0x141820, metalness: 0.68, roughness: 0.32 });

    // 1. 传感器陶瓷封装 + 金线外框 + 1:1 真实硅芯片感光区（x = 0 为精确像面）
    const pkgMesh = new THREE.Mesh(new THREE.BoxGeometry(mm(1.8), chipH + mm(4.5), chipW + mm(4.5)), ceramicMat);
    pkgMesh.position.set(mm(1.8), Y_AXIS, 0);
    group.add(pkgMesh);

    const goldFrame = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(mm(0.6), chipH + mm(1.6), chipW + mm(1.6))),
        new THREE.LineBasicMaterial({ color: 0xfbbf24 })
    );
    goldFrame.position.set(mm(0.45), Y_AXIS, 0);
    group.add(goldFrame);

    const siliconDie = new THREE.Mesh(
        new THREE.PlaneGeometry(chipW, chipH),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
    );
    siliconDie.rotation.y = -Math.PI / 2;
    siliconDie.position.set(0.0, Y_AXIS, 0);
    group.add(siliconDie);

    const coverGlass = new THREE.Mesh(
        new THREE.PlaneGeometry(chipW + mm(3.5), chipH + mm(3.5)),
        new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false })
    );
    coverGlass.rotation.y = -Math.PI / 2;
    coverGlass.position.set(-mm(1.2), Y_AXIS, 0);
    group.add(coverGlass);

    // 2. 标准 C-Mount 法兰筒
    const flangeShape = new THREE.Shape();
    flangeShape.absarc(0, 0, flangeR, 0, Math.PI * 2, false);
    const flangeHole = new THREE.Path();
    flangeHole.absarc(0, 0, flangeR * 0.80, 0, Math.PI * 2, true);
    flangeShape.holes.push(flangeHole);

    const cMountGeo = new THREE.ExtrudeGeometry(flangeShape, {
        depth: mm(13),
        bevelEnabled: true,
        bevelSize: mm(0.5),
        bevelThickness: mm(0.5),
        curveSegments: 32
    });
    cMountGeo.center();
    cMountGeo.rotateY(Math.PI / 2);
    const cMountBarrel = new THREE.Mesh(cMountGeo, blackAnodized);
    cMountBarrel.position.set(-mm(5.5), Y_AXIS, 0);
    group.add(cMountBarrel);

    const cMountCollar = new THREE.Mesh(new THREE.TorusGeometry(flangeR + mm(0.3), mm(0.8), 10, 32), steelMat);
    cMountCollar.rotation.y = Math.PI / 2;
    cMountCollar.position.set(mm(1.8), Y_AXIS, 0);
    group.add(cMountCollar);

    // 3. CNC 相机机身
    const camBody = new THREE.Mesh(new THREE.BoxGeometry(bodyLen, bodyH, bodyW), bodyMat);
    camBody.position.set(mm(3.0) + bodyLen / 2, Y_AXIS, 0);
    group.add(camBody);

    const focalRing = new THREE.Mesh(
        new THREE.TorusGeometry(flangeR + mm(0.8), mm(0.5), 8, 32),
        new THREE.MeshBasicMaterial({ color: 0xc084fc })
    );
    focalRing.rotation.y = Math.PI / 2;
    focalRing.position.set(0, Y_AXIS, 0);
    group.add(focalRing);

    if (isOrca) {
        // Hamamatsu ORCA-Flash4.0 前部黑色散热中框 + 侧面通风散热栅 + 滨松蓝条
        const frontCap = new THREE.Mesh(new THREE.BoxGeometry(mm(24), bodyH + mm(0.5), bodyW + mm(0.5)), blackAnodized);
        frontCap.position.set(mm(15), Y_AXIS, 0);
        group.add(frontCap);

        const blueStripe = new THREE.Mesh(
            new THREE.BoxGeometry(mm(4), bodyH + mm(0.8), bodyW + mm(0.8)),
            new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.4 })
        );
        blueStripe.position.set(mm(28), Y_AXIS, 0);
        group.add(blueStripe);

        for (let f = 0; f < 5; f++) {
            const vent = new THREE.Mesh(new THREE.BoxGeometry(mm(42), mm(2.5), bodyW + mm(1.2)), gunmetalMat);
            vent.position.set(mm(74), Y_AXIS - mm(16) + f * mm(8), 0);
            group.add(vent);
        }
    }

    // 4. 后部运行 LED、GPIO 触发口与蓝色 USB 3.0 线缆
    const backX = mm(3.0) + bodyLen;
    const statusLed = new THREE.Mesh(
        new THREE.SphereGeometry(mm(1.5), 10, 10),
        new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    statusLed.position.set(backX + mm(0.6), Y_AXIS + bodyH * 0.32, bodyW * 0.30);
    group.add(statusLed);

    const gpioPlug = new THREE.Mesh(new THREE.CylinderGeometry(mm(2.8), mm(2.8), mm(7), 14), steelMat);
    gpioPlug.rotation.z = Math.PI / 2;
    gpioPlug.position.set(backX + mm(3.5), Y_AXIS + bodyH * 0.18, -bodyW * 0.22);
    group.add(gpioPlug);

    const usbPlug = new THREE.Mesh(
        new THREE.BoxGeometry(mm(11), mm(6), mm(9.5)),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 })
    );
    usbPlug.position.set(backX + mm(5.5), Y_AXIS - bodyH * 0.18, mm(2.5));
    group.add(usbPlug);

    const usbCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(backX + mm(10.5), Y_AXIS - bodyH * 0.18, mm(2.5)),
        new THREE.Vector3(backX + mm(32), Y_AXIS - mm(42), -mm(30)),
        new THREE.Vector3(backX + mm(22), TABLE_TOP_Y + mm(8), -mm(82)),
        new THREE.Vector3(backX + mm(8), TABLE_TOP_Y + mm(4), -mm(125))
    ]);
    const usbCable = new THREE.Mesh(
        new THREE.TubeGeometry(usbCurve, 24, mm(1.8), 8, false),
        new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.65 })
    );
    group.add(usbCable);

    // 5. 底部转接安装块 + 接杆滑块组
    const adapterBlock = new THREE.Mesh(new THREE.BoxGeometry(mm(24), mm(6), mm(24)), gunmetalMat);
    adapterBlock.position.set(mm(3.0) + bodyLen * 0.42, Y_AXIS - bodyH / 2 - mm(3), 0);
    group.add(adapterBlock);

    const postGroup = makePost(Y_AXIS - bodyH / 2 - mm(6));
    postGroup.position.x = mm(3.0) + bodyLen * 0.42;
    group.add(postGroup);

    const labelSprite = createLabelSprite(isOrca ? 'sCMOS' : 'CMOS', 'rgba(191, 90, 242, 0.7)', showLabels);
    labelSprite.position.set(mm(3.0) + bodyLen * 0.4, Y_AXIS + bodyH / 2 + mm(20), 0);
    group.add(labelSprite);

    return { group, tex, labelSprite };
}

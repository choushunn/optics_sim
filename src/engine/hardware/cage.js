// Thorlabs CP33T/M + ER10/ER12 笼式系统，麓邦 MCX10613-B、MCX10608-B、LCCG25-1064-36。
// 标准光源：Thorlabs S1FC1064 + P3-980A-FC 单模光纤 + SM1FC / F810FC-1064；
// 标准相机：Teledyne FLIR Blackfly S BFS-U3-50S5M-C (Sony IMX264) + Thorlabs SM1A9。
import { BENCH_METRICS, mm } from '../../core/catalog.js';
import { createRailPostAssembly } from './mounts.js';
import { createTablePostAssembly } from './interferometry.js';

export function createCageRelay(spec, layout, { detectorCanvas = null, mountMode = 'rail' } = {}) {
    const T = window.THREE;
    const { cage, grating, ccd } = spec;
    const { positions, holeUm, pitch } = layout;
    const root = new T.Group();
    const axis = BENCH_METRICS.Y_AXIS;
    const anodized = new T.MeshStandardMaterial({ color: 0x354052, metalness: 0.53, roughness: 0.36 });
    const black = new T.MeshStandardMaterial({ color: 0x111721, metalness: 0.3, roughness: 0.43 });
    const steel = new T.MeshStandardMaterial({ color: 0xc0d2df, metalness: 0.66, roughness: 0.27 });
    const glass = new T.MeshPhysicalMaterial({ color: 0x8edbff, transparent: true, opacity: 0.36,
        roughness: 0.08, side: T.DoubleSide, depthWrite: false });
    const halfPitch = cage.pitch / 2;
    const offsets = [-halfPitch, halfPitch];
    const bore = 1.035 * 25.4 / 2; // SM1 公称螺纹半径

    function place(geometry, material, x, y = 0, z = 0) {
        const mesh = new T.Mesh(geometry, material);
        mesh.position.set(mm(x), axis + mm(y), mm(z));
        root.add(mesh);
        return mesh;
    }
    function solid(shape, depth) {
        return new T.ExtrudeGeometry(shape, { depth: mm(depth), bevelEnabled: false, curveSegments: 40 })
            .translate(0, 0, -mm(depth / 2)).rotateY(Math.PI / 2);
    }
    function circle(radius, x = 0, y = 0) {
        const p = new T.Path();
        p.absarc(mm(x), mm(y), mm(radius), 0, Math.PI * 2, false);
        return p;
    }
    function ringGeometry(outer, inner, thickness) {
        const shape = new T.Shape();
        shape.absarc(0, 0, mm(outer), 0, Math.PI * 2, false);
        shape.holes.push(circle(inner));
        return solid(shape, thickness);
    }
    function ring(x, outer, inner, thickness, material) {
        return place(ringGeometry(outer, inner, thickness), material, x);
    }
    function outline(w, h) {
        const shape = new T.Shape();
        const a = mm(w / 2), b = mm(h / 2);
        shape.moveTo(-a, -b);
        shape.lineTo(a, -b);
        shape.lineTo(a, b);
        shape.lineTo(-a, b);
        shape.closePath();
        return shape;
    }
    const makePost = mountMode === 'table' ? createTablePostAssembly : createRailPostAssembly;
    function post(x, bodyHeight) {
        const support = makePost(axis - mm(bodyHeight / 2));
        support.position.x = mm(x);
        root.add(support);
    }

    // Thorlabs Ø6 mm ER10 + ER12 或 ER6 + ER8，各杆段首尾相接。
    let stop = layout.rails.start;
    for (const length of layout.rails.segments) {
        const rod = new T.CylinderGeometry(mm(cage.rodDiameter / 2), mm(cage.rodDiameter / 2),
            mm(length), 32).rotateZ(Math.PI / 2);
        for (const y of offsets) for (const z of offsets) place(rod, steel, stop + length / 2, y, z);
        stop += length;
    }
    const plate = outline(cage.side, cage.side);
    plate.holes.push(circle(bore));
    for (const y of offsets) for (const z of offsets) plate.holes.push(circle(cage.rodDiameter / 2, y, z));
    const plateGeometry = solid(plate, cage.thickness);
    const [source, first, second, mask, rear, sensor] = positions;
    const [front, grid] = layout.paper ? [first, second] : [second, first];
    // 1. 标准 1064 nm 光纤耦合光源：Thorlabs SM1FC（轴上点光源）或 F810FC-1064（光纤准直器）+ P3-980A-FC + S1FC1064 台式光源
    const seat = source - cage.thickness / 2;
    place(plateGeometry, anodized, seat);
    post(seat, cage.side);
    if (layout.rails.brace !== null) place(plateGeometry, anodized, layout.rails.brace);

    const brassMat = new T.MeshStandardMaterial({ color: 0xd4a843, metalness: 0.82, roughness: 0.28 });
    const ceramicMat = new T.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.12, roughness: 0.35 });
    const fiberYellowMat = new T.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55, metalness: 0.08 });
    const bootBlackMat = new T.MeshStandardMaterial({ color: 0x111827, roughness: 0.72 });
    const emitMat = new T.MeshStandardMaterial({
        color: 0x0f172a, emissive: 0x20ecec,
        emissiveIntensity: 0.55, roughness: 0.3, side: T.DoubleSide
    });

    let fiberTailX = seat - cage.thickness / 2 - 18;
    if (layout.point) {
        // Thorlabs SM1FC：SM1 外螺纹光纤法兰盘 + Ø2.5 mm 陶瓷插芯（光纤端面精确位于 x = source）
        ring(seat, bore, 4.5, cage.thickness, black);
        place(new T.CylinderGeometry(mm(5.5), mm(5.5), mm(8.5), 24).rotateZ(Math.PI / 2), steel, seat - cage.thickness / 2 - 4.25);
        place(new T.CylinderGeometry(mm(4.2), mm(4.2), mm(7.0), 20).rotateZ(Math.PI / 2), brassMat, seat - cage.thickness / 2 - 11.5);
        place(new T.CylinderGeometry(mm(2.2), mm(2.8), mm(12.0), 16).rotateZ(Math.PI / 2), bootBlackMat, seat - cage.thickness / 2 - 20.5);
        place(new T.CylinderGeometry(mm(1.25), mm(1.25), mm(4.0), 16).rotateZ(Math.PI / 2), ceramicMat, source - 2.0);
        place(new T.CircleGeometry(mm(0.55), 20).rotateY(Math.PI / 2), emitMat, source + 0.05);
        fiberTailX = seat - cage.thickness / 2 - 26.5;
    } else {
        // Thorlabs F810FC-1064 + SM1FC：1064 nm FC/PC 光纤准直筒（Ø24 × 38 mm）
        const aperture = layout.diameter / 2;
        ring(seat, bore, aperture, cage.thickness, black);
        place(new T.CylinderGeometry(mm(12.0), mm(12.0), mm(28.0), 32).rotateZ(Math.PI / 2), black, seat - cage.thickness / 2 - 14.0);
        place(new T.CylinderGeometry(mm(5.5), mm(5.5), mm(7.5), 24).rotateZ(Math.PI / 2), steel, seat - cage.thickness / 2 - 31.5);
        place(new T.CylinderGeometry(mm(2.2), mm(2.8), mm(12.0), 16).rotateZ(Math.PI / 2), bootBlackMat, seat - cage.thickness / 2 - 40.5);
        place(new T.CircleGeometry(mm(aperture), 48).rotateY(Math.PI / 2), glass, source - 0.5);
        place(new T.CircleGeometry(mm(aperture * 0.85), 48).rotateY(Math.PI / 2), emitMat, source + 0.05);
        fiberTailX = seat - cage.thickness / 2 - 46.5;
    }

    // Thorlabs S1FC1064 台式 1064 nm 光纤耦合激光光源（146 × 135 × 66 mm，稳妥放置于台面后侧）
    const s1Dims = spec.source?.benchtopDimsMm || [146, 135, 66];
    const s1W = mm(s1Dims[0]), s1D = mm(s1Dims[1]), s1H = mm(s1Dims[2]);
    const s1X = Math.max(-0.62, mm(source) - 0.16);
    const s1Z = -0.205;
    const s1Group = new T.Group();
    s1Group.position.set(s1X, BENCH_METRICS.TABLE_TOP_Y, s1Z);
    const s1Chassis = new T.Mesh(new T.BoxGeometry(s1W, s1H, s1D), anodized);
    s1Chassis.position.y = s1H / 2;
    s1Group.add(s1Chassis);
    const s1Face = new T.Mesh(new T.BoxGeometry(s1W - mm(10), s1H - mm(10), mm(2)), black);
    s1Face.position.set(0, s1H / 2, s1D / 2 + mm(0.5));
    s1Group.add(s1Face);
    const s1Key = new T.Mesh(new T.CylinderGeometry(mm(4.5), mm(4.5), mm(7), 14).rotateX(Math.PI / 2), steel);
    s1Key.position.set(-mm(42), s1H * 0.52, s1D / 2 + mm(3.5));
    s1Group.add(s1Key);
    const s1FcPort = new T.Mesh(new T.CylinderGeometry(mm(4.2), mm(4.2), mm(8), 16).rotateX(Math.PI / 2), brassMat);
    s1FcPort.position.set(mm(40), s1H * 0.50, s1D / 2 + mm(4.0));
    s1Group.add(s1FcPort);
    const s1PwrLed = new T.Mesh(
        new T.SphereGeometry(mm(2.2), 10, 10),
        new T.MeshStandardMaterial({ color: 0x14532d, emissive: 0x22c55e, emissiveIntensity: 0.35, roughness: 0.25 })
    );
    s1PwrLed.position.set(mm(10), s1H * 0.62, s1D / 2 + mm(1.8));
    s1Group.add(s1PwrLed);
    const s1EmitLed = new T.Mesh(
        new T.SphereGeometry(mm(2.2), 10, 10),
        new T.MeshStandardMaterial({ color: 0x78350f, emissive: 0xf59e0b, emissiveIntensity: 0.42, roughness: 0.25 })
    );
    s1EmitLed.position.set(mm(22), s1H * 0.62, s1D / 2 + mm(1.8));
    s1Group.add(s1EmitLed);
    root.add(s1Group);

    // Thorlabs P3-980A-FC 1064 nm 单模黄色铠装光纤跳线（连接 S1FC1064 与笼式 FC/PC 法兰）
    const fiberCurve = new T.CatmullRomCurve3([
        new T.Vector3(mm(fiberTailX), axis, 0),
        new T.Vector3(mm(fiberTailX - 28), axis - mm(22), -mm(42)),
        new T.Vector3(s1X + mm(46), BENCH_METRICS.TABLE_TOP_Y + s1H * 0.48, s1Z + s1D / 2 + mm(44)),
        new T.Vector3(s1X + mm(40), BENCH_METRICS.TABLE_TOP_Y + s1H * 0.50, s1Z + s1D / 2 + mm(8))
    ]);
    root.add(new T.Mesh(new T.TubeGeometry(fiberCurve, 28, mm(1.5), 8, false), fiberYellowMat));

    for (const x of positions.slice(1)) place(plateGeometry, anodized, x);
    post(front, cage.side);
    post(rear, cage.side);

    // 平面朝内，机械中心对齐等效薄透镜位置；外包 SM1 标准透镜套筒（清单注明安装于 SM1 套筒中）。
    for (const [x, sign, lens] of [[front, -1, spec.l1], [rear, 1, spec.l2]]) {
        if (x === front && layout.frontFocal) {
            // 焦距预设仅定义近轴光学面，镜架沿用参考外形示意。
            ring(x, bore, lens.od / 2 - 0.6, cage.thickness, anodized);
            place(new T.CircleGeometry(mm(lens.od / 2 - 0.6), 64).rotateY(Math.PI / 2), glass, x);
            continue;
        }
        const profile = [new T.Vector2(0, 0), new T.Vector2(mm(lens.od / 2), 0)];
        for (let i = 48; i >= 0; i--) {
            const r = lens.od * i / 96;
            const sag = lens.radius - Math.sqrt(lens.radius ** 2 - r ** 2);
            profile.push(new T.Vector2(mm(r), mm(lens.ct - sag)));
        }
        place(new T.LatheGeometry(profile, 80), glass, x - sign * lens.ct / 2).rotation.z = -sign * Math.PI / 2;
        const tubeOuter = (lens.sm1Od ?? 30.5) / 2;
        const tubeLen = Math.max(cage.thickness, lens.sm1Len ?? cage.thickness);
        ring(x, tubeOuter, lens.od / 2 - 0.6, tubeLen, black);
        ring(x, bore, tubeOuter, cage.thickness, anodized);
        // 压圈唇边细节（微距观察可辨识 SM1 套筒端面与镜片倒角边界）
        ring(x - sign * (tubeLen / 2 + 0.6), lens.od / 2 + 0.5, lens.od / 2 - 1.1, 1.2, anodized);
        ring(x + sign * (tubeLen / 2 + 0.6), lens.od / 2 + 0.5, lens.od / 2 - 1.1, 1.2, anodized);
    }
    // 标定时以薄片表示前镜出瞳的等效子孔径面。
    if (layout.calibration) {
        ring(front + spec.l1.ct / 2 + 0.2, spec.l1.od / 2, 0.15, 0.1, black);
    }
    const radius = grating.od / 2;
    const angle = Math.acos(1 - grating.cut / radius);
    const substrate = new T.Shape();
    substrate.absarc(0, 0, mm(radius), angle, Math.PI * 2 - angle, false);
    substrate.closePath();
    place(solid(substrate, grating.ct), glass, grid);
    ring(grid, bore, radius, cage.thickness, black);

    // 以双面受光贴图标识液晶层的相位，限定到 15 mm 方形通光区。
    const pattern = new T.DataTexture(new Uint8Array([
        70,190,190,255, 30,63,124,255, 30,63,124,255, 70,190,190,255
    ]), 2, 2);
    pattern.wrapS = pattern.wrapT = T.RepeatWrapping;
    const field = grating.ca;
    pattern.repeat.setScalar(field / (2 * grating.cellUm / 1000));
    pattern.generateMipmaps = true;
    pattern.minFilter = T.LinearMipmapLinearFilter;
    pattern.needsUpdate = true;
    place(new T.PlaneGeometry(mm(field), mm(field)).rotateY(Math.PI / 2),
        new T.MeshStandardMaterial({ map: pattern, side: T.DoubleSide, transparent: true, opacity: 0.5 }), grid);

    const foil = new T.Shape();
    foil.absarc(0, 0, mm(bore), 0, Math.PI * 2, false);
    for (const u of [-pitch / 2, pitch / 2]) for (const v of [-pitch / 2, pitch / 2]) {
        foil.holes.push(circle(holeUm / 2000, u, v));
    }
    black.side = T.DoubleSide;
    if (!layout.open) {
        place(new T.ShapeGeometry(foil, 48).rotateY(Math.PI / 2), black, mask);
        // 孔缘微距亮环标记（真实金属光阑 Ø0.30 mm 切口高光，便于贴近放大辨识 4 孔边界）
        const rimMat = new T.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.78, roughness: 0.25, side: T.DoubleSide });
        for (const u of [-pitch / 2, pitch / 2]) for (const v of [-pitch / 2, pitch / 2]) {
            place(ringGeometry(holeUm / 2000 + 0.04, holeUm / 2000, 0.35), rimMat, mask, v, u);
        }
    }
    // 5. 标准工业相机：Teledyne FLIR Blackfly S BFS-U3-50S5M-C (Sony IMX264, 29×29×30 mm) + Thorlabs SM1A9
    const width = ccd.cols * layout.pixelUm / 1000;
    const height = ccd.rows * layout.pixelUm / 1000;
    const bodyDims = ccd.bodyMm || [29, 29, 30];
    const bodyStart = Math.max(sensor + cage.thickness / 2 + 2.5, layout.rails.end + 1.0);
    const bodyCenterX = bodyStart + bodyDims[2] / 2;

    // Thorlabs SM1A9 C-Mount 转 SM1 接圈 + C-Mount 筒身（连接 CP33T/M 与相机机身，避开笼杆干涉）
    ring(sensor, bore, 11.2, cage.thickness, black);
    const barrelLen = Math.max(4.4, bodyStart - (sensor + cage.thickness / 2));
    ring(sensor + cage.thickness / 2 + barrelLen / 2, 12.7, 10.6, barrelLen, black);
    place(new T.TorusGeometry(mm(12.9), mm(0.65), 10, 32).rotateY(Math.PI / 2), steel, bodyStart);

    // 1:1 真实 Sony IMX264 硅芯片感光面（精确位于 x = sensor，支持实时 2D 像面映射）
    let detectorTex = null;
    let sensorMat;
    if (detectorCanvas) {
        detectorTex = new T.CanvasTexture(detectorCanvas);
        detectorTex.minFilter = T.LinearFilter;
        detectorTex.magFilter = T.NearestFilter;
        sensorMat = new T.MeshStandardMaterial({
            map: detectorTex,
            emissive: 0xffffff,
            emissiveMap: detectorTex,
            emissiveIntensity: 0.65,
            roughness: 0.25,
            metalness: 0.15,
            side: T.DoubleSide
        });
    } else {
        sensorMat = new T.MeshStandardMaterial({ color: 0x3b6cb7, metalness: 0.45, roughness: 0.25, side: T.DoubleSide });
    }
    place(new T.BoxGeometry(mm(1.4), mm(height + 3.2), mm(width + 3.2)), black, sensor + 0.9);
    place(new T.PlaneGeometry(mm(width), mm(height)).rotateY(-Math.PI / 2), sensorMat, sensor);
    place(new T.PlaneGeometry(mm(width + 2.2), mm(height + 2.2)).rotateY(-Math.PI / 2), glass, sensor - 0.8);

    // FLIR Blackfly S CNC 工业深蓝灰机身 (29 × 29 × 30 mm) + 底部台面接杆 + 尾部 USB3/GPIO 接口
    const flirBodyMat = new T.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.68, roughness: 0.32 });
    place(new T.BoxGeometry(mm(bodyDims[2]), mm(bodyDims[1]), mm(bodyDims[0])), flirBodyMat, bodyCenterX);
    place(new T.BoxGeometry(mm(3.0), mm(6.5), mm(11.5)), steel, bodyStart + bodyDims[2] + 1.5, -4.0, 0);
    place(new T.CylinderGeometry(mm(3.0), mm(3.0), mm(4.0), 14).rotateZ(Math.PI / 2), steel, bodyStart + bodyDims[2] + 2.0, 5.5, 0);
    const camLed = new T.Mesh(
        new T.SphereGeometry(mm(1.3), 10, 10),
        new T.MeshStandardMaterial({ color: 0x14532d, emissive: 0x22c55e, emissiveIntensity: 0.38, roughness: 0.25 })
    );
    camLed.position.set(mm(bodyStart + bodyDims[2] + 0.6), axis + mm(10.5), mm(8.5));
    root.add(camLed);
    post(bodyCenterX, bodyDims[1]);

    return { root, detectorTex };
}

// Thorlabs CP33T/M + ER10/ER12 笼式系统，麓邦 MCX10613-B、MCX10608-B、LCCG25-1064-36。
// 定制四孔光阑与 ToupTek IUA5000KMA 以功能光学面示意，真实规格见 src/experiments/qwlsi/engine.js。
import { BENCH_METRICS, mm } from '../../core/catalog.js';
import { createTablePostAssembly } from './interferometry.js';

export function createCageRelay(spec, layout) {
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
    function post(x, bodyHeight) {
        const support = createTablePostAssembly(axis - mm(bodyHeight / 2));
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
    // 出光端复用 CP33T/M 与台面接杆。仅表示光源边界，不虚构激光器腔体。
    const seat = source - cage.thickness / 2;
    place(plateGeometry, anodized, seat);
    post(seat, cage.side);
    if (layout.rails.brace !== null) place(plateGeometry, anodized, layout.rails.brace);
    const aperture = layout.point ? 0 : layout.diameter / 2;
    if (aperture) ring(seat, bore, aperture, cage.thickness, black);
    else place(new T.CylinderGeometry(mm(bore), mm(bore), mm(cage.thickness), 64)
        .rotateZ(Math.PI / 2), black, seat);
    const light = new T.MeshStandardMaterial({
        color: 0xffffff, emissive: 0x20ecec,
        emissiveIntensity: 1, side: T.DoubleSide, polygonOffset: true,
        polygonOffsetFactor: -1, polygonOffsetUnits: -1
    });
    // 点源符号仅作可视化，几何光束从光轴上一点出发。
    if (layout.point) place(new T.SphereGeometry(mm(1), 16, 12), light, source);
    else place(new T.CircleGeometry(mm(aperture), 64).rotateY(Math.PI / 2), light, source);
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
    const width = ccd.cols * layout.pixelUm / 1000;
    const height = ccd.rows * layout.pixelUm / 1000;
    const carrier = new T.Shape();
    carrier.absarc(0, 0, mm(bore), 0, Math.PI * 2, false);
    carrier.holes.push(outline(width, height));
    place(new T.ShapeGeometry(carrier).rotateY(Math.PI / 2), black, sensor);
    place(new T.PlaneGeometry(mm(width), mm(height)).rotateY(-Math.PI / 2),
        new T.MeshStandardMaterial({ color: 0x4879c4, side: T.DoubleSide }), sensor);
    return { root };
}

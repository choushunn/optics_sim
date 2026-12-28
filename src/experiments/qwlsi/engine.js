import { refractiveIndex } from '../../core/materials.js';

// 长度默认 mm。器件参数依据麓邦官网规格书与 Thorlabs 30mm 笼式系统标准（REFERENCE 定义）。
export const REFERENCE = {
    wavelengthNm: 1064, diameter: 10, gridDistance: 33.835,
    l1: {
        part: 'MCX10613-B', radius: 51.50, ct: 3.59, et: 2.0, od: 25.4,
        nominalF: 100.0, nominalBfl: 97.3, ar: '700–1100 nm',
        sm1Od: 30.5, sm1Len: 12.7, price: 326, leadTime: '当天',
        url: 'https://www.lbtek.com/product/15#MCX10613-B'
    },
    l2: {
        part: 'MCX10608-B', radius: 18.02, ct: 7.23, et: 2.0, od: 25.4,
        nominalF: 35.0, nominalBfl: 30.1, ar: '700–1100 nm',
        sm1Od: 30.5, sm1Len: 14.0, price: 348, leadTime: '当天',
        url: 'https://www.lbtek.com/product/15#MCX10608-B'
    },
    grating: {
        part: 'LCCG25-1064-36', od: 25.4, ct: 3.2, ca: 15, cellUm: 36, cut: 1.5,
        price: 7834, leadTime: '4周',
        url: 'https://www.lbtek.com/product/689#LCCG25-1064-36'
    },
    mask: {
        holeUm: 300, pitchMm: 1.00, count: 4,
        note: '清单原文写 1024 nm 遮光，按 1064 nm 工作波长核算'
    },
    source: {
        vendor: 'Thorlabs',
        benchtop: 'S1FC1064',
        wavelengthNm: 1064,
        powerMw: 1.5,
        safetyClass: 'Class 3R',
        fiber: 'P3-980A-FC',
        mfdUm: 6.2,
        na: 0.13,
        pointAdapter: 'SM1FC',
        collimator: 'F810FC-1064',
        benchtopDimsMm: [146, 135, 66]
    },
    ccd: {
        vendor: 'Teledyne FLIR',
        part: 'BFS-U3-50S5M-C',
        sensor: 'Sony IMX264',
        mount: 'C-Mount + Thorlabs SM1A9',
        cols: 2448,
        rows: 2048,
        pitchUm: 3.45,
        bodyMm: [29, 29, 30]
    },
    cage: { pitch: 30, rodDiameter: 6, side: 41, thickness: 12.7 },
    listTotalCny: 8508
};

// Thorlabs ER 系列端接，四根平行笼杆各贯穿光源板和感光面板。
function cageLayout(long) {
    const segments = long ? [254, 304.8] : [152.4, 203.2];
    const start = long ? -318 : -130;
    return {
        start, segments, end: start + segments[0] + segments[1],
        rods: long ? 'ER10 + ER12' : 'ER6 + ER8',
        brace: long ? start + segments[0] : null
    };
}

export const ORDERS = [[-1, 1], [1, 1], [-1, -1], [1, -1]];

// 论文图 4 的子孔径位于被测出瞳，和焦面选级光阑是两个不同的面。
export const SUBAPERTURE_MM = 0.30;
export const FRONT_FOCALS = [60, 75, 100];

// 使用现有笼杆长度，接头支板避开各光学面。
function presetCage(positions) {
    const start = Math.floor(positions[0] - 20);
    const rods = [152.4, 203.2, 254, 304.8];
    let best = null;
    for (const a of rods) for (const b of rods) {
        const joint = start + a, end = joint + b;
        if (end < positions.at(-1) + 13 || positions.some(x => Math.abs(x - joint) < 20)) continue;
        if (!best || end < best.end) best = {
            start, end, segments: [a, b], rods: 'ER' + Math.round(a / 25.4) + ' + ER' + Math.round(b / 25.4), brace: joint
        };
    }
    return best;
}

// 出瞳共轭面的几何子孔径像。忽略有限孔径衍射和像差。
export function subapertureImages(layout) {
    return ORDERS.map(([p, q]) => ({
        x: layout.direction * p * layout.shear / 2,
        y: layout.direction * q * layout.shear / 2,
        radius: Math.abs(layout.M) * SUBAPERTURE_MM / 2
    }));
}

export function calibrationFrame(layout, order = -1, size = 1536) {
    const frame = new Float32Array(size * size);
    const pixel = layout.pixelUm / 1000;
    const images = subapertureImages(layout);
    for (let k = 0; k < images.length; k++) {
        if (order >= 0 && order !== k) continue;
        const { x, y, radius } = images[k];
        const cx = x / pixel + size / 2 - 0.5;
        const cy = -y / pixel + size / 2 - 0.5;
        const r = radius / pixel;
        for (let j = Math.max(0, Math.floor(cy - r - 1)); j <= Math.min(size - 1, Math.ceil(cy + r + 1)); j++) {
            for (let i = Math.max(0, Math.floor(cx - r - 1)); i <= Math.min(size - 1, Math.ceil(cx + r + 1)); i++) {
                const distance = Math.hypot(i - cx, j - cy);
                frame[j * size + i] = Math.max(frame[j * size + i], Math.max(0, Math.min(1, r + 0.5 - distance)));
            }
        }
    }
    return frame;
}

// 四个象限分别二值化并求质心，取两条横边和两条竖边长度的平均值。
export function measureShear(frame, size, pixelUm) {
    const sums = Array.from({ length: 4 }, () => ({ x: 0, y: 0, count: 0 }));
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        if (frame[y * size + x] < 0.5) continue;
        const s = sums[(y >= size / 2 ? 2 : 0) + (x >= size / 2 ? 1 : 0)];
        s.x += x;
        s.y += y;
        s.count++;
    }
    if (sums.some(s => !s.count)) return null;
    const centers = sums.map(s => [s.x / s.count, s.y / s.count]);
    const distance = (a, b) => Math.hypot(centers[a][0] - centers[b][0], centers[a][1] - centers[b][1]);
    const pixels = (distance(0, 1) + distance(2, 3) + distance(0, 2) + distance(1, 3)) / 4;
    return { centers, pixels, mm: pixels * pixelUm / 1000 };
}

const axes = [-3, -1, 1, 3];
export const ALL_ORDERS = [...ORDERS, ...axes.flatMap(p => axes
    .filter(q => Math.abs(p * q) > 1).map(q => [p, q]))];

export function relayLayout(expanded = false) {
    const { wavelengthNm, gridDistance: gap, l1, l2, grating, mask, ccd } = REFERENCE;
    const lambda = wavelengthNm / 1e6;
    const n = refractiveIndex('nbk7', wavelengthNm);
    const f1 = l1.radius / (n - 1), f2 = l2.radius / (n - 1);
    const bfl1 = f1 - l1.ct / n, bfl2 = f2 - l2.ct / n;
    const period = grating.cellUm * 2 / 1000;
    const diameter = expanded ? grating.ca : REFERENCE.diameter;
    const L = f1;
    // 前镜前的光栅使各级次入射高度相差 2dλ/P，后焦面由角度选级。
    const pitch = 2 * lambda * f1 / period;
    const M = -f2 / L;
    const pupil = -M * diameter;
    const shear = -M * 2 * lambda * gap / period;
    const fringeUm = lambda * f2 / pitch * 1000;
    const image = f2 * (1 - M);
    return {
        expanded, diameter, pitch, lambda, n, f1, f2, bfl1, bfl2, L, M, gap, pupil, shear, ratio: shear / pupil,
        fringeUm, samples: fringeUm / ccd.pitchUm, image, holeUm: mask.holeUm,
        paper: false, pixelUm: ccd.pitchUm, direction: -1,
        rails: cageLayout(false),
        positions: [-100, -gap, 0, L, L + f2, L + f2 + image]
    };
}

// 匹配购物清单：MCX10613-B → LCCG25-1064-36 → 定做四孔光阑(Ø0.30 mm, 间距 1.00 mm) → MCX10608-B → 探测器
export function paperLayout(point = true, frontFocal = null) {
    const { wavelengthNm, l1, l2, diameter, grating, mask, ccd } = REFERENCE;
    const lambda = wavelengthNm / 1e6, period = 2 * grating.cellUm / 1000;
    const n = refractiveIndex('nbk7', wavelengthNm);
    const referenceF = l1.radius / (n - 1);
    const f1 = FRONT_FOCALS.includes(frontFocal) ? frontFocal : referenceF, f2 = l2.radius / (n - 1);
    const bfl1 = f1 - l1.ct / n, bfl2 = f2 - l2.ct / n;
    const distance = frontFocal === null ? 300 : 2 * f1;
    const L = 1 / (1 / f1 - (point ? 1 / distance : 0));
    const pitch = mask.pitchMm, gap = pitch * period / (2 * lambda);
    const M = -f2 / L, pupil = -M * diameter;
    const image = f2 * (1 - M);
    const shear = 2 * lambda * f2 * (1 - gap / L) / period;
    const fringeUm = lambda * f2 / pitch * 1000;
    const positions = [point ? -distance : -100, 0, L - gap, L, L + f2, L + f2 + image];
    return {
        paper: true, point, frontFocal, pixelUm: ccd.pitchUm, lambda, n, diameter, f1, L, gap, f2, bfl1, bfl2, M, pupil, pitch, image,
        shear, ratio: shear / pupil, fringeUm, samples: fringeUm / ccd.pitchUm,
        holeUm: mask.holeUm, direction: 1, period,
        rails: frontFocal === null ? cageLayout(point) : presetCage(positions),
        positions
    };
}

// 均匀圆瞳的 Airy 强度。对 J₁ 的积分表示做周期求积，仅用于孔内。
export function spotIntensity(r, layout) {
    if (!layout.open && r > layout.holeUm / 2000) return 0;
    const z = Math.PI * layout.diameter * r / (layout.lambda * layout.L);
    if (z < 1e-6) return 1;
    let sum = 0;
    for (let i = 0; i < 32; i++) {
        const t = (i + 0.5) * Math.PI / 32;
        sum += Math.cos(t - z * Math.sin(t));
    }
    return (2 * sum / (32 * z)) ** 2;
}

// 取棋盘格中心为相位原点。光栅前置和后置对应相反的瞳像位移方向。
// 单束与四束分别归一化，保留相机的原生像元间距。
export function interferogram(layout, order = -1, size = 1536) {
    const frame = new Float32Array(size * size);
    const pitch = layout.pixelUm / 1000;
    const k = Math.PI * 1000 / layout.fringeUm;
    const r2 = (layout.pupil / 2) ** 2;
    const active = order >= 0 ? [ORDERS[order]] : layout.open ? ALL_ORDERS : ORDERS;
    const coords = Float64Array.from({ length: size }, (_, i) => (i + 0.5 - size / 2) * pitch);
    // 棋盘相位原点在格心。±3 级的单轴振幅为 ±1 级的 −1/3。
    // 级次间的常相位来自光栅到前镜等效面的近轴传播。
    const period = REFERENCE.grating.cellUm * 2 / 1000;
    const distance = layout.paper ? (layout.L - layout.gap) * layout.gap / layout.L : -layout.gap;
    const phase = Math.PI * layout.lambda * distance / (period * period);
    const re = new Float32Array(frame.length), im = new Float32Array(frame.length);
    const half = layout.direction * layout.shear / 2;
    for (const [p, q] of active) {
        const amplitude = (Math.abs(p) === 1 ? 1 : -1 / 3) * (Math.abs(q) === 1 ? 1 : -1 / 3);
        const delta = phase * (p * p + q * q - 2);
        const cos = coords.map(x => amplitude * Math.cos(delta - k * p * x));
        const sin = coords.map(x => amplitude * Math.sin(delta - k * p * x));
        for (let j = 0; j < size; j++) {
            const width2 = r2 - (coords[j] + q * half) ** 2;
            if (width2 < 0) continue;
            const c = Math.cos(k * q * coords[j]), t = Math.sin(k * q * coords[j]);
            const width = Math.sqrt(width2);
            const start = Math.max(0, Math.ceil((p * half - width - coords[0]) / pitch));
            const end = Math.min(size - 1, Math.floor((p * half + width - coords[0]) / pitch));
            for (let i = start; i <= end; i++) {
                const idx = j * size + i;
                re[idx] += cos[i] * c - sin[i] * t;
                im[idx] += sin[i] * c + cos[i] * t;
            }
        }
    }
    let peak = active.length === 16 ? 0 : active.length ** 2;
    for (let i = 0; i < frame.length; i++) {
        frame[i] = re[i] ** 2 + im[i] ** 2;
        peak = Math.max(peak, frame[i]);
    }
    if (peak) for (let i = 0; i < frame.length; i++) frame[i] /= peak;
    return frame;
}

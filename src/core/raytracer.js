/**
 * 2D/3D 共面非序列几何光线追迹引擎 (纯物理内核 · 零 DOM / 零 Three.js)
 * 坐标系约定与 Three.js XZ 平面完全一致（单位：mm，光轴高程恒为 Y_AXIS = 140 mm）：
 *   local -> world (rotation.y = yawRad):
 *     wx = cx + lx * cos + lz * sin
 *     wz = cz - lx * sin + lz * cos
 */
import { refractiveIndex, WHITE_SPECTRUM_LINES, RGB_SPECTRUM_LINES, wavelengthToHex } from './materials.js';

const EPS = 1e-4; // 0.1 µm 防自相交偏移
const N_AIR = 1.00029;
const TABLE_HALF_X = 720;
const TABLE_HALF_Z = 285;

function toLocalPoint(wx, wz, comp) {
    const rad = (comp.yawDeg * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const dx = wx - comp.xMm;
    const dz = wz - comp.zMm;
    return {
        x:  dx * c - dz * s,
        z:  dx * s + dz * c
    };
}

function toLocalDir(dx, dz, comp) {
    const rad = (comp.yawDeg * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    return {
        x:  dx * c - dz * s,
        z:  dx * s + dz * c
    };
}

function toWorldPoint(lx, lz, comp) {
    const rad = (comp.yawDeg * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    return {
        x: comp.xMm + lx * c + lz * s,
        z: comp.zMm - lx * s + lz * c
    };
}

function toWorldDir(lx, lz, comp) {
    const rad = (comp.yawDeg * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const wx = lx * c + lz * s;
    const wz = -lx * s + lz * c;
    const len = Math.hypot(wx, wz) || 1;
    return { x: wx / len, z: wz / len };
}

/**
 * 2D 射线 (ox, oz) + t*(dx, dz) 与线段 A(ax, az) -> B(bx, bz) 求交
 */
function intersectSegment(ox, oz, dx, dz, ax, az, bx, bz) {
    const ex = bx - ax;
    const ez = bz - az;
    const denom = dx * ez - dz * ex;
    if (Math.abs(denom) < 1e-10) return null;

    const qx = ax - ox;
    const qz = az - oz;
    const t = (qx * ez - qz * ex) / denom;
    const u = (qx * dz - qz * dx) / denom;
    if (t <= EPS || u < -1e-6 || u > 1 + 1e-6) return null;

    // 线段单位法线
    const elen = Math.hypot(ex, ez) || 1;
    let nx = -ez / elen;
    let nz = ex / elen;
    // 确保法线与入射光方向点积 < 0（指向入射侧）
    if (dx * nx + dz * nz > 0) {
        nx = -nx;
        nz = -nz;
    }
    return { t, u, nx, nz };
}

/**
 * 2D 射线与球面圆弧求交：圆心 (cx, 0)，半径 |R|，仅接受半口径 |z| <= halfAp 且位于透镜该侧的弧段
 */
function intersectLensArc(ox, oz, dx, dz, vertexX, R, halfAp) {
    if (!Number.isFinite(R) || Math.abs(R) > 1e6) {
        // 平面透镜面 x = vertexX
        if (Math.abs(dx) < 1e-10) return null;
        const t = (vertexX - ox) / dx;
        if (t <= EPS) return null;
        const hz = oz + t * dz;
        if (Math.abs(hz) > halfAp) return null;
        const nx = dx > 0 ? -1 : 1;
        return { t, hx: vertexX, hz, nx, nz: 0 };
    }

    const cx = vertexX + R;
    const absR = Math.abs(R);
    const fx = ox - cx;
    const fz = oz;
    const b = 2 * (fx * dx + fz * dz);
    const c = fx * fx + fz * fz - absR * absR;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;

    const sq = Math.sqrt(disc);
    const candidates = [(-b - sq) * 0.5, (-b + sq) * 0.5];
    let best = null;

    for (const t of candidates) {
        if (t <= EPS) continue;
        const hx = ox + t * dx;
        const hz = oz + t * dz;
        if (Math.abs(hz) > halfAp + 1e-4) continue;
        // 仅保留与顶点 vertexX 同侧的球冠弧（避免击中球面另一侧）
        if ((hx - cx) * (vertexX - cx) < 0) continue;

        let nx = (hx - cx) / absR;
        let nz = hz / absR;
        if (dx * nx + dz * nz > 0) {
            nx = -nx;
            nz = -nz;
        }
        if (!best || t < best.t) {
            best = { t, hx, hz, nx, nz };
        }
    }
    return best;
}

function refractOrReflect(dx, dz, nx, nz, n1, n2) {
    const cosI = -(dx * nx + dz * nz);
    const eta = n1 / n2;
    const sin2T = eta * eta * Math.max(0, 1 - cosI * cosI);
    if (sin2T >= 1.0) {
        // 全内反射 (TIR)
        return {
            tir: true,
            dx: dx + 2 * cosI * nx,
            dz: dz + 2 * cosI * nz
        };
    }
    const cosT = Math.sqrt(1 - sin2T);
    const rx = eta * dx + (eta * cosI - cosT) * nx;
    const rz = eta * dz + (eta * cosI - cosT) * nz;
    const len = Math.hypot(rx, rz) || 1;
    return { tir: false, dx: rx / len, dz: rz / len };
}

function getLensRadii(comp) {
    const nd = refractiveIndex(comp.material || 'nbk7', 587.56);
    const rawF = Number(comp.focalLengthMm) || 100;
    const f = Math.abs(rawF) < 15 ? (rawF < 0 ? -100 : 100) : rawF;
    const tc = Math.max(1.5, Number(comp.centerThicknessMm) || 4.8);
    const shape = comp.shape || 'plano-convex';

    if (shape === 'plano-convex') {
        return { R1: (nd - 1) * Math.abs(f), R2: Infinity, tc };
    }
    if (shape === 'plano-concave') {
        return { R1: -(nd - 1) * Math.abs(f), R2: Infinity, tc: Math.max(2.0, tc * 0.7) };
    }
    if (shape === 'biconcave') {
        const fNeg = -Math.abs(f);
        return { R1: 2 * (nd - 1) * fNeg, R2: -2 * (nd - 1) * fNeg, tc: Math.max(2.0, tc * 0.7) };
    }
    if (shape === 'meniscus') {
        // 正弯月透镜：R1 > 0, R2 > 0 且 R2 = 2.5 * R1 -> 1/f = (n-1)(1/R1 - 1/R2) = 0.6(n-1)/R1
        const R1 = 0.6 * (nd - 1) * Math.abs(f);
        return { R1, R2: 2.5 * R1, tc };
    }
    // biconvex
    const R = 2 * (nd - 1) * Math.abs(f);
    return { R1: R, R2: -R, tc };
}

function getPrismVertices(sideMm = 25.0, apexDeg = 60.0) {
    const alpha = Math.max(25, Math.min(95, Number(apexDeg) || 60)) * Math.PI / 180;
    const halfBase = sideMm * Math.sin(alpha * 0.5);
    const height = sideMm * Math.cos(alpha * 0.5);
    return [
        { x: 0,         z: -height * (2 / 3) },  // 顶角 (-Z)
        { x:  halfBase, z:  height * (1 / 3) },  // 右底角
        { x: -halfBase, z:  height * (1 / 3) }   // 左底角
    ];
}

function getRightPrismVertices(sizeMm = 25.0) {
    // 45°-45°-90° 直角棱镜：直角顶点在 (-h, +h)，斜边从 (-h, -h) 到 (+h, +h) 面向 +X/-Z
    const h = sizeMm * 0.5;
    return [
        { x: -h, z: -h },
        { x:  h, z:  h },
        { x: -h, z:  h }
    ];
}

function getPlateVertices(thicknessMm = 10.0, widthMm = 30.0) {
    const hx = Math.max(1.0, thicknessMm * 0.5);
    const hz = Math.max(5.0, widthMm * 0.5);
    return [
        { x: -hx, z: -hz },
        { x:  hx, z: -hz },
        { x:  hx, z:  hz },
        { x: -hx, z:  hz }
    ];
}

function intersectPolygon(lo, ld, verts, comp, prefix) {
    let best = null;
    for (let i = 0; i < verts.length; i++) {
        const a = verts[i];
        const b = verts[(i + 1) % verts.length];
        const h = intersectSegment(lo.x, lo.z, ld.x, ld.z, a.x, a.z, b.x, b.z);
        if (h && (!best || h.t < best.t)) {
            best = { ...h, comp, surface: `${prefix}-${i}`, localZ: lo.z + h.t * ld.z };
        }
    }
    return best;
}

function intersectComponent(ray, comp) {
    const lo = toLocalPoint(ray.x, ray.z, comp);
    const ld = toLocalDir(ray.dx, ray.dz, comp);

    if (comp.type === 'mirror') {
        const half = (comp.diameterMm || 25.4) * 0.5;
        const hit = intersectSegment(lo.x, lo.z, ld.x, ld.z, 0, -half, 0, half);
        if (!hit) return null;
        return { ...hit, comp, surface: 'mirror', localZ: lo.z + hit.t * ld.z };
    }

    if (comp.type === 'curved-mirror') {
        const halfAp = (comp.diameterMm || 25.4) * 0.5;
        const f = Number(comp.focalLengthMm) || 100;
        // 凹面镜 (f > 0) 面向 -X 入射光，曲率中心在 x = -2f (R = -2f)；凸面镜 (f < 0) 曲率中心在 x = +2|f|
        const R = -2 * f;
        const hit = intersectLensArc(lo.x, lo.z, ld.x, ld.z, 0, R, halfAp);
        if (!hit) return null;
        return { t: hit.t, nx: hit.nx, nz: hit.nz, comp, surface: 'mirror', localZ: hit.hz };
    }

    if (comp.type === 'beam-dump') {
        const half = (comp.diameterMm || 35.6) * 0.5;
        const hit = intersectSegment(lo.x, lo.z, ld.x, ld.z, 0, -half, 0, half);
        if (!hit) return null;
        return { ...hit, comp, surface: 'beam-dump', localZ: lo.z + hit.t * ld.z };
    }

    if (comp.type === 'polarizer') {
        const half = (comp.diameterMm || 25.4) * 0.5;
        const hit = intersectSegment(lo.x, lo.z, ld.x, ld.z, 0, -half, 0, half);
        if (!hit) return null;
        return { ...hit, comp, surface: 'polarizer', localZ: lo.z + hit.t * ld.z };
    }

    if (comp.type === 'grating') {
        const half = (comp.diameterMm || 25.4) * 0.5;
        const hit = intersectSegment(lo.x, lo.z, ld.x, ld.z, 0, -half, 0, half);
        if (!hit) return null;
        return { ...hit, comp, surface: 'grating', localZ: lo.z + hit.t * ld.z };
    }

    if (comp.type === 'detector') {
        const half = (comp.diameterMm || 32.0) * 0.5;
        const hit = intersectSegment(lo.x, lo.z, ld.x, ld.z, 0, -half, 0, half);
        if (!hit) return null;
        return { ...hit, comp, surface: 'detector', localZ: lo.z + hit.t * ld.z };
    }

    if (comp.type === 'aperture') {
        const outerHalf = 22.0;
        const innerHalf = (comp.clearApertureMm || 10.0) * 0.5;
        const hit = intersectSegment(lo.x, lo.z, ld.x, ld.z, 0, -outerHalf, 0, outerHalf);
        if (!hit) return null;
        const hz = lo.z + hit.t * ld.z;
        if (Math.abs(hz) <= innerHalf) return null; // 通过孔径，不阻挡
        return { ...hit, comp, surface: 'aperture-block', localZ: hz };
    }

    if (comp.type === 'beamsplitter') {
        const half = (comp.sizeMm || 25.4) * 0.5;
        // 45° 分束面：从 (-half, -half) 到 (+half, +half)
        const hit = intersectSegment(lo.x, lo.z, ld.x, ld.z, -half, -half, half, half);
        if (!hit) return null;
        return { ...hit, comp, surface: 'beamsplitter', localZ: lo.z + hit.t * ld.z };
    }

    if (comp.type === 'lens') {
        const { R1, R2, tc } = getLensRadii(comp);
        const halfAp = (comp.diameterMm || 25.4) * 0.5;
        const h1 = intersectLensArc(lo.x, lo.z, ld.x, ld.z, -tc * 0.5, R1, halfAp);
        const h2 = intersectLensArc(lo.x, lo.z, ld.x, ld.z,  tc * 0.5, R2, halfAp);
        let best = null;
        if (h1 && (!h2 || h1.t < h2.t)) best = { ...h1, surface: 'lens-front' };
        else if (h2) best = { ...h2, surface: 'lens-back' };
        if (!best) return null;
        return { t: best.t, nx: best.nx, nz: best.nz, comp, surface: best.surface, localZ: best.hz };
    }

    if (comp.type === 'prism') {
        const v = getPrismVertices(comp.sideMm || 25.0, comp.apexDeg || 60.0);
        return intersectPolygon(lo, ld, v, comp, 'prism-face');
    }

    if (comp.type === 'right-prism') {
        const v = getRightPrismVertices(comp.sizeMm || 25.0);
        return intersectPolygon(lo, ld, v, comp, 'right-prism-face');
    }

    if (comp.type === 'plate') {
        const v = getPlateVertices(comp.thicknessMm || 10.0, comp.widthMm || 32.0);
        return intersectPolygon(lo, ld, v, comp, 'plate-face');
    }

    return null;
}

function distanceToTableBounds(x, z, dx, dz) {
    let tMax = 1600;
    if (dx > 1e-8) tMax = Math.min(tMax, (TABLE_HALF_X - x) / dx);
    else if (dx < -1e-8) tMax = Math.min(tMax, (-TABLE_HALF_X - x) / dx);
    if (dz > 1e-8) tMax = Math.min(tMax, (TABLE_HALF_Z - z) / dz);
    else if (dz < -1e-8) tMax = Math.min(tMax, (-TABLE_HALF_Z - z) / dz);
    return Math.max(10, tMax);
}

/**
 * 执行完整光学实验台非序列光线追迹
 * @param {{ components: Array, simConfig?: { rayCount?: number, maxDepth?: number } }} benchState
 */
export function traceOpticalBench(benchState) {
    const components = (benchState.components || []).filter(c => c.enabled !== false);
    const emitters = components.filter(c => c.type === 'emitter');
    const optics = components.filter(c => c.type !== 'emitter');
    const maxDepth = benchState.simConfig?.maxDepth ?? 10;

    const segments = [];
    const detectorHits = new Map();
    const oplRows = [];
    let blockedCount = 0;
    let tirCount = 0;

    for (const det of optics.filter(c => c.type === 'detector')) {
        detectorHits.set(det.id, []);
    }

    // 生成初始射线队列
    const queue = [];
    for (const em of emitters) {
        const rayCount = Math.max(1, Math.min(41, em.rayCount || 7));
        const beamWidthMm = Math.max(0, em.beamWidthMm ?? 8.0);
        const beamType = em.beamType || 'collimated';
        const divRad = (Math.max(1, Math.min(40, Number(em.divergenceDeg) || 12)) * Math.PI) / 180;
        const polAngleDeg = Number(em.polAngleDeg) || 0;
        const wavelengths = em.spectrumMode === 'white'
            ? WHITE_SPECTRUM_LINES.map(w => w.nm)
            : em.spectrumMode === 'rgb'
                ? RGB_SPECTRUM_LINES.map(w => w.nm)
                : [Number(em.wavelengthNm) || 532.0];

        for (const nm of wavelengths) {
            const hex = wavelengthToHex(nm);
            const wWeight = 1 / wavelengths.length;
            for (let i = 0; i < rayCount; i++) {
                const frac = rayCount === 1 ? 0 : (i / (rayCount - 1) - 0.5);
                let lz = frac * beamWidthMm;
                let localDx = 1;
                let localDz = 0;

                if (beamType === 'point') {
                    lz = 0;
                    const ang = frac * divRad;
                    localDx = Math.cos(ang);
                    localDz = Math.sin(ang);
                } else if (beamType === 'converging') {
                    const ang = -frac * divRad * 0.5;
                    localDx = Math.cos(ang);
                    localDz = Math.sin(ang);
                }

                const origin = toWorldPoint(em.outputOffsetMm || 0, lz, em);
                const dir = toWorldDir(localDx, localDz, em);
                queue.push({
                    x: origin.x,
                    z: origin.z,
                    dx: dir.x,
                    dz: dir.z,
                    wavelengthNm: nm,
                    hex,
                    intensity: wWeight,
                    polAngleDeg,
                    oplMm: 0,
                    nCurrent: N_AIR,
                    insideCompId: null,
                    depth: 0,
                    isChief: (i === Math.floor(rayCount / 2))
                });
            }
        }
    }

    // 非序列追迹主循环
    while (queue.length > 0 && segments.length < 4500) {
        const ray = queue.shift();
        if (ray.depth > maxDepth || ray.intensity < 0.01) continue;

        let nearest = null;
        for (const comp of optics) {
            const hit = intersectComponent(ray, comp);
            if (hit && (!nearest || hit.t < nearest.t)) {
                nearest = hit;
            }
        }

        if (!nearest) {
            const tBound = distanceToTableBounds(ray.x, ray.z, ray.dx, ray.dz);
            const ex = ray.x + ray.dx * tBound;
            const ez = ray.z + ray.dz * tBound;
            segments.push({
                x1: ray.x, z1: ray.z, x2: ex, z2: ez,
                wavelengthNm: ray.wavelengthNm,
                hex: ray.hex,
                intensity: ray.intensity,
                isChief: ray.isChief
            });
            continue;
        }

        const hx = ray.x + ray.dx * nearest.t;
        const hz = ray.z + ray.dz * nearest.t;
        const nextOpl = ray.oplMm + nearest.t * ray.nCurrent;

        segments.push({
            x1: ray.x, z1: ray.z, x2: hx, z2: hz,
            wavelengthNm: ray.wavelengthNm,
            hex: ray.hex,
            intensity: ray.intensity,
            isChief: ray.isChief
        });

        const comp = nearest.comp;
        if (ray.isChief && oplRows.length < 24) {
            oplRows.push({
                compId: comp.id,
                compName: comp.name,
                surface: nearest.surface,
                wavelengthNm: ray.wavelengthNm,
                oplMm: nextOpl,
                n: ray.nCurrent
            });
        }

        if (nearest.surface === 'detector') {
            const list = detectorHits.get(comp.id);
            if (list) {
                list.push({
                    localZMm: nearest.localZ,
                    wavelengthNm: ray.wavelengthNm,
                    hex: ray.hex,
                    intensity: ray.intensity,
                    oplMm: nextOpl,
                    xMm: hx,
                    zMm: hz
                });
            }
            continue;
        }

        if (nearest.surface === 'aperture-block' || nearest.surface === 'beam-dump') {
            blockedCount++;
            continue;
        }

        if (nearest.surface === 'polarizer') {
            const mode = comp.filterMode || 'polarizer';
            let nextI = ray.intensity;
            let nextPol = ray.polAngleDeg ?? 0;
            if (mode === 'nd') {
                const od = Math.max(0, Math.min(3.0, Number(comp.opticalDensity) || 0.3));
                nextI = ray.intensity * Math.pow(10, -od);
            } else {
                const axisDeg = Number(comp.polAxisDeg) || 0;
                const dRad = ((nextPol - axisDeg) * Math.PI) / 180;
                const c = Math.cos(dRad);
                nextI = ray.intensity * c * c;
                nextPol = axisDeg;
            }
            if (nextI >= 0.01) {
                queue.push({
                    ...ray,
                    x: hx + ray.dx * EPS * 6,
                    z: hz + ray.dz * EPS * 6,
                    intensity: nextI,
                    polAngleDeg: nextPol,
                    oplMm: nextOpl,
                    depth: ray.depth + 1
                });
            } else {
                blockedCount++;
            }
            continue;
        }

        // 将局部法线转回世界坐标
        const wn = toWorldDir(nearest.nx, nearest.nz, comp);
        const cosI = -(ray.dx * wn.x + ray.dz * wn.z);

        if (nearest.surface === 'grating') {
            const lpmm = Math.max(100, Math.min(2400, Number(comp.linesPerMm) || 600));
            const dMm = 1.0 / lpmm;
            const lambdaMm = ray.wavelengthNm * 1e-6;
            const isTrans = comp.gratingMode === 'transmissive';
            // 局部坐标系切向 t = (-wn.z, wn.x)
            const tx = -wn.z;
            const tz = wn.x;
            const sinI = ray.dx * tx + ray.dz * tz;
            const orders = comp.showOrders === 'first' ? [1] : [0, 1, -1];
            const weights = { 0: 0.28, 1: 0.52, '-1': 0.20 };
            for (const m of orders) {
                const sinM = sinI + (m * lambdaMm) / dMm;
                if (Math.abs(sinM) >= 0.995) continue;
                const cosM = Math.sqrt(1 - sinM * sinM);
                // 反射级次沿 +wn 出射，透射级次沿 -wn 出射
                const nSign = isTrans ? -1 : 1;
                const odx = nSign * cosM * wn.x + sinM * tx;
                const odz = nSign * cosM * wn.z + sinM * tz;
                const len = Math.hypot(odx, odz) || 1;
                queue.push({
                    ...ray,
                    x: hx + (odx / len) * EPS * 6,
                    z: hz + (odz / len) * EPS * 6,
                    dx: odx / len,
                    dz: odz / len,
                    intensity: ray.intensity * (weights[m] || 0.35),
                    oplMm: nextOpl,
                    depth: ray.depth + 1
                });
            }
            continue;
        }

        if (nearest.surface === 'mirror') {
            const rdx = ray.dx + 2 * cosI * wn.x;
            const rdz = ray.dz + 2 * cosI * wn.z;
            const len = Math.hypot(rdx, rdz) || 1;
            queue.push({
                ...ray,
                x: hx + (rdx / len) * EPS * 4,
                z: hz + (rdz / len) * EPS * 4,
                dx: rdx / len,
                dz: rdz / len,
                intensity: ray.intensity * (comp.reflectivity ?? 0.99),
                oplMm: nextOpl,
                depth: ray.depth + 1
            });
            continue;
        }

        if (nearest.surface === 'beamsplitter') {
            const splitR = comp.splitRatio ?? 0.5;
            const rdx = ray.dx + 2 * cosI * wn.x;
            const rdz = ray.dz + 2 * cosI * wn.z;
            const rlen = Math.hypot(rdx, rdz) || 1;
            // 反射分支
            queue.push({
                ...ray,
                x: hx + (rdx / rlen) * EPS * 6,
                z: hz + (rdz / rlen) * EPS * 6,
                dx: rdx / rlen,
                dz: rdz / rlen,
                intensity: ray.intensity * splitR,
                oplMm: nextOpl,
                depth: ray.depth + 1
            });
            // 透射分支
            queue.push({
                ...ray,
                x: hx + ray.dx * EPS * 6,
                z: hz + ray.dz * EPS * 6,
                intensity: ray.intensity * (1 - splitR),
                oplMm: nextOpl,
                depth: ray.depth + 1
            });
            continue;
        }

        if (comp.type === 'lens' || comp.type === 'prism' || comp.type === 'right-prism' || comp.type === 'plate') {
            const entering = ray.insideCompId !== comp.id;
            const nGlass = refractiveIndex(comp.material || 'nbk7', ray.wavelengthNm);
            const n1 = entering ? N_AIR : nGlass;
            const n2 = entering ? nGlass : N_AIR;
            const res = refractOrReflect(ray.dx, ray.dz, wn.x, wn.z, n1, n2);
            if (res.tir) tirCount++;

            const nextInside = res.tir ? ray.insideCompId : (entering ? comp.id : null);
            const nextN = res.tir ? ray.nCurrent : n2;

            queue.push({
                ...ray,
                x: hx + res.dx * EPS * 5,
                z: hz + res.dz * EPS * 5,
                dx: res.dx,
                dz: res.dz,
                nCurrent: nextN,
                insideCompId: nextInside,
                oplMm: nextOpl,
                depth: ray.depth + 1
            });
        }
    }

    // 汇总每个探测器的定量指标（质心、RMS 光斑半径、总相对功率）
    const detectorStats = {};
    for (const [detId, hits] of detectorHits.entries()) {
        let sumI = 0;
        let sumZ = 0;
        let sumOpl = 0;
        for (const h of hits) {
            sumI += h.intensity;
            sumZ += h.localZMm * h.intensity;
            sumOpl += h.oplMm * h.intensity;
        }
        const meanZMm = sumI > 1e-9 ? sumZ / sumI : 0;
        const meanOplMm = sumI > 1e-9 ? sumOpl / sumI : 0;
        let sumVar = 0;
        for (const h of hits) {
            const dz = h.localZMm - meanZMm;
            sumVar += dz * dz * h.intensity;
        }
        const rmsRadiusMm = sumI > 1e-9 ? Math.sqrt(sumVar / sumI) : 0;
        detectorStats[detId] = {
            hitCount: hits.length,
            totalIntensity: sumI,
            meanZMm,
            rmsRadiusMm,
            rmsRadiusUm: rmsRadiusMm * 1000,
            meanOplMm,
            hits
        };
    }

    return {
        segments,
        detectorStats,
        oplRows,
        blockedCount,
        tirCount
    };
}

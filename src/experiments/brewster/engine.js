/**
 * 布儒斯特角与菲涅耳反射折射定律纯物理引擎 (零 DOM / 零 Three.js)
 * 严格遵循电磁场界面边界条件：
 *   r_s = (n1 cos θ_i - n2 cos θ_t) / (n1 cos θ_i + n2 cos θ_t)
 *   r_p = (n2 cos θ_i - n1 cos θ_t) / (n2 cos θ_i + n1 cos θ_t)
 *   R_s = |r_s|², R_p = |r_p|², θ_B = arctan(n2 / n1)
 */

export const OPTICAL_MATERIALS = Object.freeze({
    fusedSilica: { id: 'fusedSilica', name: '熔融石英 (UVFS)',  n: 1.4570, tintHex: 0xe0f2fe, part: 'EO #45-462' },
    nbk7:        { id: 'nbk7',        name: 'N-BK7 光学玻璃',   n: 1.5151, tintHex: 0xbae6fd, part: 'EO #36-995' },
    nsf11:       { id: 'nsf11',       name: 'N-SF11 高折重火石', n: 1.7786, tintHex: 0xfde68a, part: 'EO #47-318' },
    zns:         { id: 'zns',         name: 'ZnSe / 高折晶体',   n: 2.4000, tintHex: 0xfdba74, part: 'EO #39-340' }
});

export function computeFresnel(thetaIDeg, n1, n2) {
    const radI = (Math.max(0, Math.min(89.9, thetaIDeg)) * Math.PI) / 180;
    const sinI = Math.sin(radI);
    const cosI = Math.cos(radI);
    const sinT = (n1 / n2) * sinI;

    if (sinT >= 1.0) {
        return {
            thetaIDeg,
            thetaTDeg: 90,
            isTIR: true,
            rs: 1,
            rp: 1,
            Rs: 1,
            Rp: 1,
            Ts: 0,
            Tp: 0
        };
    }

    const cosT = Math.sqrt(Math.max(0, 1 - sinT * sinT));
    const thetaTDeg = (Math.asin(sinT) * 180) / Math.PI;

    const rs = (n1 * cosI - n2 * cosT) / (n1 * cosI + n2 * cosT);
    const rp = (n2 * cosI - n1 * cosT) / (n2 * cosI + n1 * cosT);
    const Rs = rs * rs;
    const Rp = rp * rp;

    return {
        thetaIDeg,
        thetaTDeg,
        isTIR: false,
        rs,
        rp,
        Rs,
        Rp,
        Ts: 1 - Rs,
        Tp: 1 - Rp
    };
}

export class BrewsterEngine {
    constructor() {
        this.curveRs = new Float32Array(91); // 0° ~ 90°
        this.curveRp = new Float32Array(91);
        this.curveRmix = new Float32Array(91);
    }

    /**
     * params: {
     *   materialKey: 'fusedSilica' | 'nbk7' | 'nsf11' | 'zns',
     *   incidenceDeg: 15 ~ 82,
     *   polAngleDeg: 0 (s 偏振竖直) ~ 90 (p 偏振水平)
     * }
     */
    evaluate(params) {
        const mat = OPTICAL_MATERIALS[params.materialKey] || OPTICAL_MATERIALS.nbk7;
        const n1 = 1.0003; // 空气折射率
        const n2 = mat.n;
        const thetaI = Math.max(10, Math.min(85, Number(params.incidenceDeg) || 56.6));
        const polDeg = Number(params.polAngleDeg) ?? 90;

        // 0° 沿竖直 Y（s 偏振），90° 沿水平 Z（p 偏振）
        const polRad = (polDeg * Math.PI) / 180;
        const ws = Math.cos(polRad) * Math.cos(polRad);
        const wp = Math.sin(polRad) * Math.sin(polRad);

        const brewsterDeg = (Math.atan(n2 / n1) * 180) / Math.PI;
        const f = computeFresnel(thetaI, n1, n2);
        const R = ws * f.Rs + wp * f.Rp;
        const T = 1 - R;

        // 反射光偏振度 DOP = |R_s - R_p| / (R_s + R_p)（布儒斯特角处自然光反射变为 100% s 线偏振）
        const sumR = f.Rs + f.Rp;
        const dop = sumR > 1e-9 ? Math.abs(f.Rs - f.Rp) / sumR : 1.0;

        for (let deg = 0; deg <= 90; deg++) {
            const pt = computeFresnel(deg, n1, n2);
            this.curveRs[deg] = pt.Rs;
            this.curveRp[deg] = pt.Rp;
            this.curveRmix[deg] = ws * pt.Rs + wp * pt.Rp;
        }

        const isAtBrewster = Math.abs(thetaI - brewsterDeg) < 0.6;

        return {
            material: mat,
            n1,
            n2,
            thetaIDeg: thetaI,
            thetaTDeg: f.thetaTDeg,
            brewsterDeg,
            polAngleDeg: polDeg,
            Rs: f.Rs,
            Rp: f.Rp,
            R,
            T,
            dop,
            isAtBrewster
        };
    }
}

/**
 * 偏振光学与波片调制纯物理仿真引擎 (PolarizationEngine · 琼斯矩阵 + 斯托克斯参量 + 邦加球)
 * 严格零 DOM / 零 Three.js 依赖
 *
 * 约定：光沿 +X 传播；横向基矢为 (Y 竖直 0°, Z 水平 90°)
 */

export const WAVEPLATE_TYPES = Object.freeze({
    none: { id: 'none', label: '无波片', shortLabel: '无', retardanceRad: 0 },
    qwp:  { id: 'qwp',  label: 'λ/4 波片 (π/2)', shortLabel: 'λ/4', retardanceRad: Math.PI / 2 },
    hwp:  { id: 'hwp',  label: 'λ/2 波片 (π)',   shortLabel: 'λ/2', retardanceRad: Math.PI }
});

export function applyPolarizer(j, angleDeg) {
    const rad = (angleDeg * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    // 沿透振轴投影：E_proj = E_y * c + E_z * s
    const pr = j.yr * c + j.zr * s;
    const pi = j.yi * c + j.zi * s;
    return {
        yr: pr * c,
        yi: pi * c,
        zr: pr * s,
        zi: pi * s
    };
}

export function applyWaveplate(j, typeId, fastAngleDeg) {
    const wp = WAVEPLATE_TYPES[typeId];
    if (!wp || wp.id === 'none') {
        return { ...j };
    }
    const phi = (fastAngleDeg * Math.PI) / 180;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    const cd = Math.cos(wp.retardanceRad);
    const sd = Math.sin(wp.retardanceRad);

    // 投影至快轴 f=(c,s) 与慢轴 s=(-s,c)
    const fr =  j.yr * c + j.zr * s;
    const fi =  j.yi * c + j.zi * s;
    const sr = -j.yr * s + j.zr * c;
    const si = -j.yi * s + j.zi * c;

    // 慢轴附加相位延迟 exp(i * delta)
    const sdr = sr * cd - si * sd;
    const sdi = sr * sd + si * cd;

    return {
        yr: fr * c - sdr * s,
        yi: fi * c - sdi * s,
        zr: fr * s + sdr * c,
        zi: fi * s + sdi * c
    };
}

export function jonesToStokes(j) {
    const iy = j.yr * j.yr + j.yi * j.yi;
    const iz = j.zr * j.zr + j.zi * j.zi;
    const s0 = iy + iz;
    const s1 = iy - iz;
    // E_y^* * E_z = (yr - i*yi)(zr + i*zi) = (yr*zr + yi*zi) + i(yr*zi - yi*zr)
    const s2 = 2 * (j.yr * j.zr + j.yi * j.zi);
    const s3 = 2 * (j.yr * j.zi - j.yi * j.zr);

    const norm = s0 > 1e-9 ? s0 : 1;
    const n1 = s1 / norm;
    const n2 = s2 / norm;
    const n3 = s3 / norm;

    // 方位角 ψ ∈ [0, 180°), 椭率角 χ ∈ [-45°, +45°]
    let psiDeg = (0.5 * Math.atan2(n2, n1) * 180) / Math.PI;
    if (psiDeg < 0) psiDeg += 180;
    const chiDeg = (0.5 * Math.asin(Math.max(-1, Math.min(1, n3))) * 180) / Math.PI;

    let stateLabel = '无光';
    if (s0 > 1e-4) {
        const absN3 = Math.abs(n3);
        if (absN3 < 0.05) {
            stateLabel = `线偏振 ${psiDeg.toFixed(0)}°`;
        } else if (absN3 > 0.96) {
            stateLabel = n3 > 0 ? '右旋圆偏 (RCP)' : '左旋圆偏 (LCP)';
        } else {
            stateLabel = n3 > 0 ? '右旋椭圆偏振' : '左旋椭圆偏振';
        }
    }

    return { s0, s1, s2, s3, n1, n2, n3, psiDeg, chiDeg, stateLabel };
}

export class PolarizationEngine {
    constructor() {
        this.malusCurve = new Float32Array(181); // 0° ~ 360° 每 2° 采样
    }

    /**
     * params: {
     *   p1Deg, wp1Type, wp1Deg, wp2Type, wp2Deg, p2Deg, inputPowerMw
     * }
     */
    evaluate(params) {
        const p1Rad = (params.p1Deg * Math.PI) / 180;

        // Stage 0: 起偏器前激光（参考竖直偏振，进入 P1 后以 P0 归一化）
        const j0 = { yr: 1, yi: 0, zr: 0, zi: 0 };

        // Stage 1: 经起偏器 P1 输出 100% 线偏振基准光束
        const j1 = { yr: Math.cos(p1Rad), yi: 0, zr: Math.sin(p1Rad), zi: 0 };

        // Stage 2: 经波片 1 (W1)
        const j2 = applyWaveplate(j1, params.wp1Type, params.wp1Deg);

        // Stage 3: 经波片 2 (W2) — 待检偏光束状态
        const j3 = applyWaveplate(j2, params.wp2Type, params.wp2Deg);

        // Stage 4: 经检偏器 P2 射入 S120C 功率计
        const j4 = applyPolarizer(j3, params.p2Deg);

        const st1 = jonesToStokes(j1);
        const st2 = jonesToStokes(j2);
        const st3 = jonesToStokes(j3);
        const st4 = jonesToStokes(j4);

        const transmittance = Math.max(0, Math.min(1, st4.s0));
        const outputPowerMw = params.inputPowerMw * transmittance;

        // 扫描检偏器 0° ~ 360° 透射率曲线 I(θ_P2)
        for (let i = 0; i <= 180; i++) {
            const deg = i * 2;
            const jp = applyPolarizer(j3, deg);
            this.malusCurve[i] = jp.yr * jp.yr + jp.yi * jp.yi + jp.zr * jp.zr + jp.zi * jp.zi;
        }

        return {
            stages: [j0, j1, j2, j3, j4],
            stokes: [st1, st2, st3, st4],
            preAnalyzer: st3,
            postAnalyzer: st4,
            transmittance,
            outputPowerMw
        };
    }
}

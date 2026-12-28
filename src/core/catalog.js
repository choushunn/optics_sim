/**
 * 公制光学实验室物理常量与 Edmund Optics / 科研标准器件规格目录 (Domain Catalog)
 *
 * 物理单位基准 (SI)：
 *   1.0 Three.js 场景世界单位 = 1.0 米 (m) = 1000 毫米 (mm)
 *   y = 0.000 m 为光学隔振平台上表面；洁净间地面 y = -0.900 m；光轴高度 y = +0.140 m
 *
 * 严格零 DOM / 零 Three.js 依赖，供所有光学实验与单元测试复用
 */

export const MM = 0.001; // 毫米 -> 米 (世界单位)
export const mm = v => v * MM;

export const BENCH_METRICS = Object.freeze({
    MM,
    TABLE_W: 1.500,        // 1500 mm (60 × 25 mm 标准 M6 孔距)
    TABLE_D: 0.600,        //  600 mm (24 × 25 mm 标准 M6 孔距)
    TABLE_THICK: 0.110,    //  110 mm 蜂窝隔振台板总厚
    FLOOR_Y: -0.900,       // -900 mm 洁净间地面（台面工作高 900 mm）
    TABLE_TOP_Y: 0.000,    //    0 mm 光学平台上表面基准面
    RAIL_HEIGHT: 0.015,    //   15 mm Edmund TECHSPEC 梯形燕尾导轨高度
    RAIL_TOP_Y: 0.015,     //  +15 mm 导轨顶面高度
    Y_AXIS: 0.140,         // +140 mm 光轴中心高（兼容 Ø88mm XY 滤波座与 Ø70mm 镜座无干涉）
    HOLE_PITCH: 0.025,     //   25 mm 标准公制 M6 螺孔间距
    ROOM_W: 6.400,         //  6.4 m ISO Class 6 光学洁净间宽度
    ROOM_D: 5.200,         //  5.2 m ISO Class 6 光学洁净间进深
    ROOM_H: 3.200          //  3.2 m ISO Class 6 洁净间层高（吊顶 y = +2.300 m）
});

export const WAVELENGTHS = Object.freeze({
    red:   { nm: 632.8, shortLabel: '632.8 nm', name: '632.8 nm (He-Ne)',  hex: 0xff3b30, css: '#ff453a', r: 1.0,  g: 0.22, b: 0.18 },
    green: { nm: 532.0, shortLabel: '532.0 nm', name: '532.0 nm (DPSS)',   hex: 0x30d158, css: '#30d158', r: 0.15, g: 1.0,  b: 0.35 },
    blue:  { nm: 450.0, shortLabel: '450.0 nm', name: '450.0 nm (Diode)',  hex: 0x0a84ff, css: '#0a84ff', r: 0.22, g: 0.55, b: 1.0  },
    gray:  { nm: 550.0, shortLabel: '灰度',     name: '宽带灰度',           hex: 0xe2e8f0, css: '#e2e8f0', r: 1.0,  g: 1.0,  b: 1.0  }
});

/**
 * 真实光电器件厂商标准激光光源目录（严格溯源官方产品手册）
 * - red   : Edmund Optics #62-717 (Lumentum 1107P He-Ne) + #11-386 高压电源 + #55-577 5X 扩束镜
 * - green : Thorlabs CPS532 (532 nm DPSS 准直模块) + DS5 5 VDC 驱动器
 * - blue  : Thorlabs CPS450 (450 nm 半导体激光二极管模块) + DS5 5 VDC 驱动器
 * - white : Thorlabs SLS201L + RC08FC-P01 宽带光纤准直白光光源
 */
export const LASER_SPECS = Object.freeze({
    red: Object.freeze({
        key: 'red',
        type: 'hene',
        vendor: 'Edmund Optics / Lumentum',
        model: 'EO #62-717 (1107P)',
        psuModel: 'EO #11-386',
        wavelengthNm: 632.8,
        powerMw: 0.8,                  // 0.8 mW min CW (TEM00)
        safetyClass: 'Class 3R',       // IEC 60825-1 / GB 7247.1 (CDRH Class IIIa)
        rawBeamDiamMm: 0.48,           // 1/e² 原始光束直径 0.48 mm
        divergenceMrad: 1.70,          // 全角发散角 1.70 mrad
        polarization: '500:1 线偏振',
        polarizationRatio: 500,
        coherenceLengthMm: 300.0,      // 多纵模 He-Ne 典型相干长度 ~30 cm
        housingDiamMm: 31.6,
        housingLenMm: 177.8,
        psuDimsMm: [228.6, 139.7, 60.5], // 9.00 × 5.50 × 2.38 in
        expanderModel: 'EO #55-577 (5X)',
        expanderMag: 5.0
    }),
    green: Object.freeze({
        key: 'green',
        type: 'dpss',
        vendor: 'Thorlabs',
        model: 'Thorlabs CPS532',
        psuModel: 'Thorlabs DS5 (5V DC)',
        wavelengthNm: 532.0,
        powerMw: 4.5,                  // 4.5 mW typical CW (4–5 mW)
        safetyClass: 'Class 3R',       // IEC 60825-1 / GB 7247.1 (≤ 5 mW)
        rawBeamDiamMm: 3.50,           // 准直圆光斑 Ø3.5 mm
        divergenceMrad: 0.50,          // 全角发散角 ~0.50 mrad
        polarization: '3:1 线偏振 (~5 dB)',
        polarizationRatio: 3,
        coherenceLengthMm: 200.0,
        housingDiamMm: 11.0,
        housingLenMm: 72.8,
        psuDimsMm: [86.0, 52.0, 32.0],
        expanderModel: 'EO #55-577 (5X)',
        expanderMag: 5.0
    }),
    blue: Object.freeze({
        key: 'blue',
        type: 'diode',
        vendor: 'Thorlabs',
        model: 'Thorlabs CPS450',
        psuModel: 'Thorlabs DS5 (5V DC)',
        wavelengthNm: 450.0,
        powerMw: 4.5,                  // 4.5 mW typical CW (4 mW min)
        safetyClass: 'Class 3R',       // IEC 60825-1 / GB 7247.1 (≤ 5 mW)
        rawBeamDiamMm: 1.80,           // 椭圆光斑 3.2 × 1.0 mm 等效几何平均 Ø1.80 mm
        divergenceMrad: 1.50,          // 全角发散角 ≤1.50 mrad
        polarization: '316:1 线偏振 (25 dB)',
        polarizationRatio: 316,
        coherenceLengthMm: 4.0,        // 宽线宽多纵模半导体 LD
        housingDiamMm: 11.0,
        housingLenMm: 40.0,
        psuDimsMm: [86.0, 52.0, 32.0],
        expanderModel: 'EO #55-577 (5X)',
        expanderMag: 5.0
    }),
    white: Object.freeze({
        key: 'white',
        type: 'broadband',
        vendor: 'Thorlabs',
        model: 'SLS201L + RC08FC-P01',
        psuModel: 'SLS201L 稳压电源',
        wavelengthNm: 550.0,
        powerMw: 3.2,
        safetyClass: 'Class 1',
        rawBeamDiamMm: 8.50,           // RC08FC 反射准直器出射 Ø8.5 mm
        divergenceMrad: 0.60,
        polarization: '非偏振 (1:1)',
        polarizationRatio: 1,
        coherenceLengthMm: 0.0022,     // 连续白光相干长度 ~2.2 µm
        housingDiamMm: 25.4,
        housingLenMm: 58.0,
        psuDimsMm: [110.0, 75.0, 42.0],
        expanderModel: 'RC08FC-P01 准直器',
        expanderMag: 1.0
    })
});

export function getLaserSpec(wavelengthKey = 'red') {
    if (wavelengthKey === 'hene') return LASER_SPECS.red;
    if (wavelengthKey === 'gray') return LASER_SPECS.white;
    return LASER_SPECS[wavelengthKey] || LASER_SPECS.red;
}

/**
 * 计算扩束后高斯光束在传播距离 z (mm) 处的 1/e² 直径、发散角与瑞利长度
 */
export function computeExpandedBeam(wavelengthKey = 'red', expanderMag = null, distanceMm = 0) {
    const spec = getLaserSpec(wavelengthKey);
    const mag = Math.max(1, Number(expanderMag ?? spec.expanderMag) || 1);
    const d0Mm = spec.rawBeamDiamMm * mag;
    const divMrad = spec.divergenceMrad / mag;
    const w0Mm = d0Mm * 0.5;
    const halfAngleRad = (divMrad * 1e-3) * 0.5;
    const lambdaMm = spec.wavelengthNm * 1e-6;
    const rayleighMm = (Math.PI * w0Mm * w0Mm) / lambdaMm;
    const zMm = Math.max(0, Number(distanceMm) || 0);
    const wAtZMm = Math.sqrt(w0Mm * w0Mm + Math.pow(halfAngleRad * zMm, 2));
    return {
        spec,
        expanderMag: mag,
        d0Mm,
        divMrad,
        rayleighMm,
        beamDiameterMm: wAtZMm * 2,
        beamRadiusMm: wAtZMm
    };
}

/**
 * Edmund Optics TECHSPEC® 标准消色差透镜与光机镜座目录（真实毫米外径与厚度）
 * - Ø25.4mm: 固定座 #64-561 (OD 45.0 × 16.0mm), XY 平移座 (OD 64.0 × 20.0mm, CA 22.0mm)
 * - Ø50.8mm: 固定座 #64-569 (OD 70.0 × 28.0mm), XY 平移座 (OD 88.0 × 22.0mm, CA 46.0mm)
 */
export const LENS_SPECS = Object.freeze({
    1: {
        inch: 1,
        diameterMm: 25.4,
        clearApertureMm: 22.0,
        series: 'EO #49-361',
        mountModel: 'EO #64-561',
        xyMount: 'EO TECHSPEC XY-25',
        objMount: 'EO #64-561 + Target',
        thread: 'M27 / Delrin Ring',
        lensR: mm(12.7),          // Ø25.4 mm
        mountOuterR: mm(22.5),    // #64-561 真实外径 45.0 mm -> 半径 22.5 mm
        mountThick: mm(16.0),     // #64-561 真实厚度 16.0 mm
        xyOuterR: mm(32.0),       // TECHSPEC XY 25mm 真实外径 64.0 mm -> 半径 32.0 mm
        xyThick: mm(20.0),        // 真实厚度 20.0 mm
        planeWin: mm(25.4),       // Ø25.4 mm 通光窗
        beamR: mm(7.5)            // Ø15 mm 准直光束
    },
    2: {
        inch: 2,
        diameterMm: 50.8,
        clearApertureMm: 46.0,
        series: 'EO #49-391',
        mountModel: 'EO #64-569',
        xyMount: 'EO TECHSPEC XY-50',
        objMount: 'EO #64-569 + Target',
        thread: 'M54 / Delrin Ring',
        lensR: mm(25.4),          // Ø50.8 mm
        mountOuterR: mm(35.0),    // #64-569 真实外径 70.0 mm -> 半径 35.0 mm
        mountThick: mm(24.0),     // 真实厚度 24.0 mm (#64-568/#64-569 系列)
        xyOuterR: mm(44.0),       // TECHSPEC XY 50mm 真实外径 88.0 mm -> 半径 44.0 mm
        xyThick: mm(22.0),        // 真实厚度 22.0 mm
        planeWin: mm(50.8),       // Ø50.8 mm 通光窗
        beamR: mm(13.5)           // 匹配 #55-577 27mm 出射孔径
    }
});

/**
 * 真实工业/科研 CMOS 探测器与对准观察靶目录（毫米级真实机身与靶面尺寸）
 */
export const DETECTOR_SPECS = Object.freeze({
    cs165: {
        key: 'cs165',
        shortLabel: 'EO-1312M · 1/2.9"',
        model: 'EO Compact CMOS (1/2.9")',
        bomDesc: '紧凑型 C-Mount CMOS (29×29×29mm 机身 · 5.0×3.7mm 靶面)',
        sensorWmm: 5.0,
        sensorHmm: 3.7,
        bodyWmm: 29, bodyHmm: 29, bodyLenMm: 29,
        flangeRmm: 13.0,
        fovFracX: 0.42,
        fovFracY: 0.32,
        isCamera: true
    },
    im264: {
        key: 'im264',
        shortLabel: 'IMX264 · 2/3"',
        model: 'FLIR Blackfly S IMX264',
        bomDesc: '29×29×30mm 工业 CMOS (Sony IMX264 · 8.45×7.07mm · 3.45μm)',
        sensorWmm: 8.45,
        sensorHmm: 7.07,
        bodyWmm: 29, bodyHmm: 29, bodyLenMm: 30,
        flangeRmm: 13.0,
        fovFracX: 0.68,
        fovFracY: 0.57,
        isCamera: true
    },
    scmos1: {
        key: 'scmos1',
        shortLabel: 'ORCA-Flash4.0',
        model: 'Hamamatsu ORCA-Flash4.0 V3',
        bomDesc: '科研 sCMOS (85×86×125mm 机身 · 13.31×13.31mm 靶面 · 6.5μm)',
        sensorWmm: 13.312,
        sensorHmm: 13.312,
        bodyWmm: 85, bodyHmm: 86, bodyLenMm: 125,
        flangeRmm: 16.0,
        fovFracX: 0.92,
        fovFracY: 0.92,
        isCamera: true
    },
    screen: {
        key: 'screen',
        shortLabel: 'EO 对准靶 Ø50.8',
        model: 'EO #58-509 陶瓷对准靶',
        bomDesc: 'Ø50.8mm 漫反射对准观察靶（无传感器裁切，装调用）',
        sensorWmm: 50.8,
        sensorHmm: 50.8,
        fovFracX: 1.0,
        fovFracY: 1.0,
        isCamera: false
    }
});

/**
 * 计算物理数值孔径 (NA) 与相干截止频率 f_c = NA / λ (lp/mm)
 */
export function computeOpticalCutoff(lensInch, focalLengthMm, wavelengthKey) {
    const spec = LENS_SPECS[lensInch];
    const wl = WAVELENGTHS[wavelengthKey];
    const na = spec.clearApertureMm / (2 * focalLengthMm);
    const cutoffLpMm = na / (wl.nm * 1e-6);
    const lambdaScale = 632.8 / wl.nm;
    return { spec, wl, na, cutoffLpMm, lambdaScale };
}

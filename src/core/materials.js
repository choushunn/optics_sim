/**
 * 光学玻璃材料库与 Sellmeier 色散方程 (纯物理内核 · 零 DOM / 零 Three.js)
 * n²(λ) = 1 + Σ [ B_i λ² / (λ² - C_i) ]，其中 λ 单位为 μm
 * 系数溯源：Schott Optical Glass Catalog & Corning 7980 Datasheet
 */

export const OPTICAL_GLASSES = Object.freeze({
    nbk7: {
        id: 'nbk7',
        name: 'N-BK7 冕牌玻璃',
        shortName: 'N-BK7',
        B: [1.03961212, 0.231792344, 1.01046945],
        C: [0.00600069867, 0.0200179144, 103.560653],
        tintHex: 0xbae6fd
    },
    nsf11: {
        id: 'nsf11',
        name: 'N-SF11 高色散重火石',
        shortName: 'N-SF11',
        B: [1.73759695, 0.313747346, 1.89878101],
        C: [0.013188707, 0.0623068142, 155.23629],
        tintHex: 0xfde68a
    },
    uvfs: {
        id: 'uvfs',
        name: 'UVFS 熔融石英',
        shortName: 'UVFS',
        B: [0.6961663, 0.4079426, 0.8974794],
        C: [0.00467914826, 0.0135120631, 97.9340025],
        tintHex: 0xe0f2fe
    },
    f2: {
        id: 'f2',
        name: 'F2 火石玻璃',
        shortName: 'F2',
        B: [1.34533359, 0.209073176, 0.937357162],
        C: [0.00997743871, 0.0470450767, 111.886764],
        tintHex: 0xfef3c7
    },
    caf2: {
        id: 'caf2',
        name: 'CaF₂ 氟化钙 (超低色散)',
        shortName: 'CaF₂',
        B: [0.5675888, 0.4710914, 3.8484723],
        C: [0.00252643, 0.01007833, 1200.556],
        tintHex: 0xeff6ff
    },
    nlasf9: {
        id: 'nlasf9',
        name: 'N-LASF9 高折射率重镧',
        shortName: 'N-LASF9',
        B: [2.00029547, 0.298926886, 1.80691843],
        C: [0.0121426017, 0.0538736236, 156.530829],
        tintHex: 0xfed7aa
    }
});

/**
 * 三基色激光合束光谱 (632.8 / 532.0 / 450.0 nm)
 */
export const RGB_SPECTRUM_LINES = Object.freeze([
    { nm: 632.8, hex: 0xff3b30, css: '#ff3b30', label: '633 nm' },
    { nm: 532.0, hex: 0x30d158, css: '#30d158', label: '532 nm' },
    { nm: 450.0, hex: 0x0a84ff, css: '#0a84ff', label: '450 nm' }
]);

/**
 * 7 波段可见光白光色散光谱（420 nm 紫 -> 660 nm 红）
 */
export const WHITE_SPECTRUM_LINES = Object.freeze([
    { nm: 656.3, hex: 0xff3b30, css: '#ff3b30', label: '656 nm' },
    { nm: 610.0, hex: 0xff8c00, css: '#ff8c00', label: '610 nm' },
    { nm: 587.6, hex: 0xfacc15, css: '#facc15', label: '588 nm' },
    { nm: 532.0, hex: 0x30d158, css: '#30d158', label: '532 nm' },
    { nm: 486.1, hex: 0x06b6d4, css: '#06b6d4', label: '486 nm' },
    { nm: 450.0, hex: 0x0a84ff, css: '#0a84ff', label: '450 nm' },
    { nm: 420.0, hex: 0x8b5cf6, css: '#8b5cf6', label: '420 nm' }
]);

export function refractiveIndex(materialId, wavelengthNm = 587.56) {
    if (materialId === 'air') return 1.00029;
    const mat = OPTICAL_GLASSES[materialId] || OPTICAL_GLASSES.nbk7;
    const um = Math.max(0.25, Math.min(2.5, wavelengthNm * 1e-3));
    const l2 = um * um;
    let n2 = 1.0;
    for (let i = 0; i < 3; i++) {
        n2 += (mat.B[i] * l2) / (l2 - mat.C[i]);
    }
    return Math.sqrt(Math.max(1.0, n2));
}

export function abbeNumber(materialId) {
    const nd = refractiveIndex(materialId, 587.56);
    const nF = refractiveIndex(materialId, 486.13);
    const nC = refractiveIndex(materialId, 656.27);
    const denom = nF - nC;
    return denom > 1e-9 ? (nd - 1) / denom : 999;
}

export function wavelengthToHex(nm) {
    if (nm >= 620) return 0xff3b30;
    if (nm >= 595) return 0xff8c00;
    if (nm >= 565) return 0xfacc15;
    if (nm >= 505) return 0x30d158;
    if (nm >= 472) return 0x06b6d4;
    if (nm >= 435) return 0x0a84ff;
    return 0x8b5cf6;
}

export function wavelengthToCss(nm) {
    const hex = wavelengthToHex(nm);
    return '#' + hex.toString(16).padStart(6, '0');
}

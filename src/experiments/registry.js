/**
 * 光学实验注册表 (Experiment Registry)
 * 覆盖物理光学、信息光学与计算成像六大核心实验：
 * 1. 4F 空间滤波    — 傅里叶光学与相干成像
 * 2. 迈克尔逊干涉   — 分振幅干涉、等倾/等厚与时间相干性
 * 3. 偏振与波片     — 马吕斯定律、波片调制、3D 电场矢量波与邦加球
 * 4. 菲涅耳衍射     — 带限角谱自由空间传播（近场菲涅耳/泊松亮斑/塔尔博特 → 远场艾里斑）
 * 5. 数字全息       — 马赫-曾德尔离轴干涉与 2D FFT 定量相位重建
 * 6. 傅里叶叠层显微 — 多角度 LED 阵列照明、合成大 NA 超分辨与叠层定量相位恢复
 */
import { FourFExperiment } from './four-f/index.js';
import { MichelsonExperiment } from './michelson/index.js';
import { PolarizationExperiment } from './polarization/index.js';
import { DiffractionExperiment } from './diffraction/index.js';
import { HolographyExperiment } from './holography/index.js';
import { FpmExperiment } from './fpm/index.js';

export const EXPERIMENTS = [
    FourFExperiment,
    MichelsonExperiment,
    PolarizationExperiment,
    DiffractionExperiment,
    HolographyExperiment,
    FpmExperiment
];

export function getExperimentById(id) {
    return EXPERIMENTS.find(exp => exp.id === id) || EXPERIMENTS[0];
}

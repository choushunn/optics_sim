/**
 * 光学实验注册表 (Experiment Registry)
 * 覆盖物理光学、信息光学、光谱测量、计算成像与自由光路搭建：
 * 1. 4F 空间滤波    — 傅里叶光学与相干成像
 * 2. 迈克尔逊干涉   — 分振幅干涉、等倾/等厚与时间相干性
 * 3. 偏振与波片     — 马吕斯定律、波片调制、3D 电场矢量波与邦加球
 * 4. 菲涅耳衍射     — 带限角谱自由空间传播（近场菲涅耳/泊松亮斑/塔尔博特 → 远场艾里斑）
 * 5. 数字全息       — 马赫-曾德尔离轴干涉与 2D FFT 定量相位重建
 * 6. 法布里-珀罗    — 多光束等倾干涉、艾里透射函数、精细度与钠双线高分辨
 * 7. 布儒斯特角     — 菲涅耳 s/p 偏振反射率曲线、布儒斯特零反射与 2θi 测角追踪
 * 8. 光栅光谱仪     — 反射式闪耀光栅方程、多波长三维色散分束与线阵 CMOS 谱线分析
 * 9. 傅里叶叠层显微 — 多角度 LED 阵列照明、合成大 NA 超分辨与叠层定量相位恢复
 * 10. 自由光路沙盒  — 非序列 3D 几何光线追迹、Sellmeier 色散、M6 台面拖拽与点列图 RMS
 * 11. SLM 计算全息  — HOLOEYE PLUTO-2.1-VIS 可见光纯相位 SLM、GS 迭代全息编码与光学重建
 * 12. 四波剪切光路 — 棋盘光栅选级、瞳像干涉与剪切量标定
 */
import { FourFExperiment } from './four-f/index.js';
import { MichelsonExperiment } from './michelson/index.js';
import { PolarizationExperiment } from './polarization/index.js';
import { DiffractionExperiment } from './diffraction/index.js';
import { HolographyExperiment } from './holography/index.js';
import { FabryPerotExperiment } from './fabry-perot/index.js';
import { BrewsterExperiment } from './brewster/index.js';
import { GratingExperiment } from './grating/index.js';
import { FpmExperiment } from './fpm/index.js';
import { SandboxExperiment } from './sandbox/index.js';
import { QwlsiExperiment } from './qwlsi/index.js';
import { CghExperiment } from './cgh/index.js';

export const EXPERIMENTS = [
    FourFExperiment,
    MichelsonExperiment,
    PolarizationExperiment,
    DiffractionExperiment,
    HolographyExperiment,
    FabryPerotExperiment,
    BrewsterExperiment,
    GratingExperiment,
    FpmExperiment,
    SandboxExperiment,
    CghExperiment,
    QwlsiExperiment
];

export function getExperimentById(id) {
    return EXPERIMENTS.find(exp => exp.id === id) || EXPERIMENTS[0];
}

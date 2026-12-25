# 光学仿真实验室 · 领域词汇表 (Glossary)

本词汇表定义平台内各光学实验共享的统一领域语言。

- **光学平台 (Optical Bench)**：承载所有光学与机械器件的公制隔振基准面（标准孔距 25 mm），定义统一的实验室光轴高度与空间坐标系。
- **光路配置 (Bench Configuration)**：描述实验物理硬件组合的规范集合，包括相干光源波长、透镜口径、焦距、探测器型号以及物理开关（孔径截止、倒立成像）。
- **物平面 (Object Plane, $z=0$)**：输入复振幅光场 $g(x, y)$ 所在平面，通常放置分辨率靶、光栅或载玻片样本。
- **频谱面 (Fourier Plane, $z=2f$)**：第一片傅里叶透镜后焦面，呈现物平面光场的二维空间频谱 $G(u, v)$，空间频率与物理坐标满足 $u = x_f / (\lambda f)$。
- **空间滤波器 (Spatial Filter, $H(u, v)$)**：置于频谱面处的复透过率掩模（圆孔光阑、中心挡板、环形带通、狭缝或自由手绘掩模），用于按空间频率选通或拦截衍射光。
- **像平面 (Image Plane, $z=4f$)**：第二片傅里叶透镜后焦面，也是探测器感光面所在位置，形成滤波后的倒立实像 $g_{\text{out}}(x, y) \propto (g * h)(-x, -y)$。
- **数值孔径 (Numerical Aperture, NA)**：由透镜有效通光孔径 $\text{CA}$ 与焦距 $f$ 决定的集光能力指标，$\text{NA} \approx \text{CA} / (2f)$。
- **相干截止频率 (Coherent Cutoff Frequency, $f_c$)**：光学系统能够传递的最高空间频率（单位 `lp/mm`），满足 $f_c = \text{NA} / \lambda$。
- **能量透过率 (Transmission Ratio)**：经空间滤波器与透镜通光孔径截取后，透射光场总能量与输入频谱总能量之比。
- **探测器 (Detector)**：位于像平面的光强采集器件，涵盖不同靶面尺寸的 C-Mount CMOS 相机及装调用陶瓷对准观察屏。
- **光机标准件 (Optomechanical Hardware)**：按公制实验室规范（如 Ø1" SM1、Ø2" SM2、M6×25 孔阵、燕尾槽导轨）建立的可复用物理器件单元。
- **实验插件 (Experiment)**：挂载于统一光学实验台上的独立仿真课题（如傅里叶叠层显微、4F 空间滤波、迈克尔逊干涉、衍射实验、数字全息），拥有独立的物理计算与浮动操控界面。
- **傅里叶叠层显微 (Fourier Ptychographic Microscopy, FPM)**：结合低 NA 物镜大视场与多角度 LED 阵列倾斜照明的计算显微技术，通过在 k 空间迭代拼接重叠子孔径合成等效大数值孔径 $\text{NA}_{\text{syn}} = \text{NA}_{\text{obj}} + \text{NA}_{\text{illu}}$，同步恢复高分辨振幅、定量相位与物镜瞳函数像差。
- **明场 / 暗场照明 (Brightfield / Darkfield, BF/DF)**：当照明数值孔径 $\text{NA}_{\text{illu}} \le \text{NA}_{\text{obj}}$ 时零级透射光进入物镜形成明场；当 $\text{NA}_{\text{illu}} > \text{NA}_{\text{obj}}$ 时零级光被物镜孔径截断，仅高频散射衍射光进入物镜形成暗场。

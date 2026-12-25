# 自由光路搭建沙盒（Optical Bench Sandbox）实施文档

本文档基于第一性原理、奥卡姆剃刀、系统工程、软件工程、领域建模（DDD）与需求工程（MoSCoW）六大方法论制定，指导在 **零构建原生 ES Modules + iOS Spatial Dark Glass** 现有架构内，落地自由搭建光学实验台与非序列几何光线追迹 + Sellmeier 色散引擎。

---

## 1. 架构定位与核心边界

* **双引擎清晰分工**：
  * 现有 9 个经典实验继续使用各自高精度专用波动/干涉/偏振/计算成像引擎；
  * 新增 **第 10 个实验插件「自由光路沙盒 (`sandbox`)」**，专注 **2D/3D 共面非序列几何光线追迹 + Sellmeier 真实玻璃色散 + 菲涅耳能量分束 + 像面点列图（Spot Diagram RMS）分析**。
* **严格保留现有页面风格**：
  * 保持 100vw × 100vh 全屏 3D 光学洁净室主画布、顶部全局胶囊栏（`LabShell`）与非模态可拖拽 `.ios-window`；
  * 不新增遮挡视口的左侧常驻大窗，将 **`器件库 / 场景树 / 属性检视器`** 收纳在右侧 `#win-controls` 顶部三段切换（`.ios-segmented`）中；
  * 下方 `#win-planes` 升级为三标签定量分析窗：**`光斑剖面`** · **`点列图 (RMS)`** · **`光程表 (OPL)`**，并实时同步至洁净间 14" 笔记本电脑屏幕。
* **物理约束（遵循 `AGENTS.md`）**：
  * 所有器件锁定在标准光轴高程 `Y_AXIS = 0.140 m`，自由度收敛为台面共面 `Pose2D { xMm, zMm, yawDeg }`，严格裁剪在 `1500 × 600 mm` 平台边界内（`x ∈ [-680, +680] mm`, `z ∈ [-250, +250] mm`）；
  * 严禁对光学元件做任意 3D `Scale`，所有尺寸均按真实厂商手册（Edmund Optics / Thorlabs / FLIR）1:1 建模；
  * 纯暗室 `0%` 下严禁无源印刷/刻蚀件使用 `MeshBasicMaterial`。

---

## 2. 真实厂商标准件映射（Vendor ACL）

| 领域子类型 | 器件名称 | 真实厂商与料号 | 关键机械与光学规格 |
| :--- | :--- | :--- | :--- |
| `Emitter` | 准直激光 / 白光多波长光源 | EO `#62-717` + `#55-577` | Ø31.6×177.8 mm + 5X 扩束镜，单色（632.8/532/450 nm）或 7 波长白光色散谱 |
| `RefractiveOptic` | 平凸 / 双凸 / 平凹透镜 | EO `#49-858` / `#64-561` | Ø25.4 mm / Ø50.8 mm，真实中心厚度与双球面曲率，N-BK7 / UVFS / N-SF11 |
| `RefractiveOptic` | 60° 等边色散棱镜 | EO `#47-282` / `#47-277` | 25.0 × 25.0 mm 侧面，60°±2′，N-SF11（$V_d=25.76$ 高色散，支持切换 N-BK7 / UVFS） |
| `ReflectiveSplitter` | 平面反射镜 | EO `#85-695` + `#43-409` | Ø25.4 mm 宽带介质膜反射镜（$R \approx 99\%$）+ 俯仰调整架 |
| `ReflectiveSplitter` | 50:50 分束立方 | EO `#49-005` | 25.4 × 25.4 × 25.4 mm N-BK7 非偏振分束立方（$R=50\%, T=50\%$） |
| `Aperture` | 精密可调光阑 | Thorlabs `ID25/M` | Ø25 mm 通光孔径可调虹膜光阑 |
| `Detector` | CCD 像面探测器 / 观察屏 | FLIR `BFS-U3-51S5M` / EO `#58-509` | 实时统计命中光斑分布、点列图 RMS 半径与总光功率 |

---

## 3. 分阶段实施步骤与文件清单

### 阶段 1：纯物理深模块（`src/core/`，零 DOM / 零 Three.js）
1. **`src/core/materials.js`**：
   * 内置 Schott / Corning 标准 Sellmeier 方程系数（`N-BK7`、`N-SF11`、`UVFS`、`N-FK51A`、`F2`）；
   * 导出 `refractiveIndex(materialId, wavelengthNm)`、`abbeNumber(materialId)`、`wavelengthToHex(nm)`、`WHITE_SPECTRUM_NM`。
2. **`src/core/raytracer.js`**：
   * 导出 `traceOpticalBench(benchState)`：非序列 2D/3D 共面光线追迹器（最大跳数 `maxDepth = 10`）；
   * 精确实现：球面折射（真实厚透镜球差 + 色差）、等边棱镜三平面 Snell 折射与全内反射（TIR）、平面镜反射、分束立方双分支能量劈裂、光阑通光截断、探测器命中采集（计算 1D/2D 强度分布、质心、RMS 光斑半径与逐面光程表 OPL）。
3. **Node 确定性单测**：验证 N-BK7 / N-SF11 折射率、等边棱镜最小偏向角 $\delta_{\min} = 2\arcsin(n\sin 30^\circ) - 60^\circ$（误差 `< 0.05°`）、透镜焦距与分束能量守恒。

### 阶段 2：3D 标准棱镜硬件与自由沙盒插件
1. **`src/engine/hardware/spectrometry.js`**：新增 `createEquilateralPrismAssembly()`（1:1 真实 25 mm 60° 等边色散棱镜 + 桌面立柱底座）。
2. **`src/experiments/sandbox/`**：
   * `engine.js`：封装沙盒预设光路（棱镜白光彩虹色散、双透镜扩束聚焦、分束双臂反射）、状态克隆/增删改查与 `traceOpticalBench` 调度；
   * `canvas-2d.js`：渲染三联/多标签定量分析（2D 光斑热图 + 1D 剖面、Spot Diagram + RMS 半径 µm、逐面 OPL 光程表）；
   * `scene-3d.js`：复用 `src/engine/hardware/*` 动态装配器件、实现 3D 射线拾取选中高亮 + 台面 XZ 平面拖拽（25 mm M6 孔距 / 5 mm 吸附）+ 零 GC 预分配 3D 彩色色散光束池；
   * `template.js` & `index.js`：实现右窗 `器件库 / 场景树 / 属性检视器` 三段切换、下窗 `光斑 / 点列图 / 光程表` 切换、14" 笔记本实时同步与全部 5 个生命周期钩子。

### 阶段 3：平台注册、CI 集成与验收
1. 注册至 `src/experiments/registry.js`（共 10 大实验，支持 `?exp=sandbox`）；
2. 将 `src/core/materials.js`、`src/core/raytracer.js`、`src/experiments/sandbox/engine.js` 加入 `.github/workflows/ci-deploy.yml` 自动校验；
3. 更新 `README.md` 与 `docs/EXPERIMENT_GUIDE.md`，执行全量语法、相对导入、DOM ID、物理单测与 CI/CD 验收。

# 后续光学实验接入指南 (Experiment Integration Guide)

本平台采用 **平台宿主 + 通用 3D 光机资产库 + 可插拔实验插件** 架构。新增一个完整的 3D + 2D 光学实验无需改动宿主引擎与全局 UI，只需按本指南完成 **物理内核 → 2D 观测 → 3D 装配 → 模板与入口 → 注册与验证** 五步即可上线。

---

## 1. 标准目录结构

在 `src/experiments/<exp-id>/` 下创建 5 个职责单一的文件（参考现有实验 `michelson`、`polarization`、`diffraction`、`holography`）：

```text
src/experiments/<exp-id>/
├── engine.js       # 纯物理与数值计算内核（零 DOM / 零 Three.js，可直接用 Node 单测）
├── canvas-2d.js    # 浮动观测窗内的 2D 画布渲染器（图样、曲线、频谱、椭圆等）
├── scene-3d.js     # 1:1 SI 米制 3D 光路装配、光束与动画（复用 src/engine/hardware/*）
├── template.js     # 声明式浮动窗 HTML（仅含实验专属状态胶囊、观测窗、控制台、BOM、原理、相机坞）
└── index.js        # 实验插件入口：实现 Experiment Contract，负责事件委托与状态同步
```

---

## 2. 第一步：物理与空间尺度设计清单

动笔写代码前，先核对以下物理约束（常量统一从 `src/core/catalog.js` 导入）：

| 基准项 | 常量 / 数值 | 说明 |
| :--- | :--- | :--- |
| 世界单位 | `mm(v)` = `v * 0.001` | `1.0 Three.js 单位 = 1.0 m = 1000 mm` |
| 隔振平台范围 | `x ∈ [-0.750, +0.750]`，`z ∈ [-0.300, +0.300]` | 1500 × 600 × 110 mm，台面工作高 900 mm |
| 光轴中心高度 | `BENCH_METRICS.Y_AXIS = 0.140` | 距平台上表面 `140 mm` |
| 导轨顶面高度 | `BENCH_METRICS.RAIL_TOP_Y = 0.015` | 15 mm 高梯形燕尾导轨 |
| 通用数学内核 | `src/core/fft2d.js` | 零 GC `FFT2D(128)`，含 `forward` / `inverse` / `fftshift` / `computeCenteredSpectrum` |

> **关键检查**：
> * 直线导轨光路：光源和探测器使用默认 `mountMode: 'rail'`，并用 `rail.updateSpan(startX, endX)` 包裹所有滑块。
> * 二维桌面光路（T 型 / 矩形 / 环形）：光源和探测器必须传 `mountMode: 'table'`，且 `createPowerCable(tailX, psuX, psuZ, tailZ)` 必须传入真实 `tailZ`。

---

## 3. 第二步：真实厂商器件选型与 1:1 标准光机硬件库

### 3.1 新增器件的真实厂商数据溯源（必做）

当新实验需要引入硬件库中尚未包含的光机件、光学元件、光源、调制器或探测器时，**必须先从真实光电器件公司官网或 Datasheet（机械图纸 + 规格书）检索真实参数**，严禁拍脑袋估算尺寸或性能指标：

* **推荐权威厂商**：**爱特蒙特光学（Edmund Optics TECHSPEC®）**、Thorlabs（索雷博）、Newport（MKS）、大恒光电（Daheng Optics）、卓立汉光（Zolix）、Hamamatsu（滨松）、FLIR / Teledyne。
* **机械结构核对项**：
  * 元件外形尺寸（外径 OD / 长宽高 mm）、通光孔径（CA）、中心/边缘厚度；
  * 安装接口（M6×25 光学平台螺孔、Ø12.7 mm 接杆、SM1 / C-Mount 螺纹、燕尾导轨滑块宽度）与机械行程（平移台/旋转台最小分度与最大行程）。
* **光学与光电特性核对项**：
  * 光学元件：有效焦距（EFL）、后焦距（BFL）、折射率/基材（N-BK7、熔融石英等）、设计波长与镀膜反射率/透过率、分束比、消光比或光栅刻线密度；
  * 光源与探测器：输出波长、光束直径与发散角、传感器靶面尺寸、像元间距（pixel pitch）、分辨率与光谱响应范围。
* **暗室材质与 BOM 规范**：
  * 无源印刷/刻蚀表面（铭牌、警示贴纸、机械表盘、角度刻度环）必须使用 `MeshStandardMaterial` 受环境光照明，避免 `暗室 0%` 下异常发白；仅真实背光屏幕与指示 LED 可使用受控 `emissive` / `emissiveMap`；
  * 在 `src/engine/hardware/*` 注释及实验 `#win-bom` 清单中写明厂商与真实料号（Stock No. / Part No.），确保 3D 模型、物理引擎参数与 BOM 三者完全一致。

### 3.2 优先复用现有 1:1 标准光机硬件库

优先直接复用 `src/engine/hardware/` 中已按真实厂商尺寸建好的通用组件；仅当需要全新的通用元件（例如法布里-珀罗标准具、棱镜分光计、空间光调制器 SLM）时，再按 3.1 规范在 `src/engine/hardware/` 中新增独立模块，方便后续实验共享。

| 模块 | 导出工厂函数 | 真实参考型号与尺寸 | 适用场景 |
| :--- | :--- | :--- | :--- |
| `table.js` | `createRailSystem(clampCount)` | EO `#54-404` 15mm 梯形燕尾导轨 + CL5 压板 | 共轴直线光路 |
| `mounts.js` | `createRailPostAssembly(mountBottomY)` | 侧夹滑块 + 3 点支座 + `#58-992` + `#4669` Ø12.7mm 接杆 | 导轨装调器件 |
| `sources.js` | `createLaserSourceAssembly({ lensInch, wavelengthHex, showLabels, labelText, mountMode })` | EO `#62-717` (Ø31.6×177.8mm) + `#55-577` 5X 扩束镜 (Ø50×107.5mm) | 相干激光光源 |
| `sources.js` | `createLaserPowerSupply()` / `createPowerCable(tailX, psuX, psuZ, tailZ)` | EO `#11-386` (108×84×38mm) + 高压线 | 激光高压电源 |
| `optics.js` | `createLensAssembly` / `createOpticalPlane` / `createBeamCone` | EO `#64-561` (OD 45mm) / `#64-569` (OD 70mm) / XY 座 (OD 64/88mm) | 透镜、物/频谱面、光锥 |
| `detectors.js` | `createDetectorAssembly({ canvas, detectorType, showLabels, mountMode })` | FLIR IMX264 (29×29×30mm) / ORCA-Flash4.0 (85×86×125mm) / `#58-509` 靶 | CMOS / sCMOS / 观察靶 |
| `interferometry.js` | `createTablePostAssembly` / `createCubeBeamsplitter` / `createCompensatorPlate` / `createKinematicMirror` / `createTranslationStage70` / `createBeamSegment` | EO `#49-005` 25.4mm 分束立方、`#85-695` 俯仰镜架、70×70mm 交叉滚子平移台 | 各类干涉仪、分束光路 |
| `polarization.js` | `createRotaryOpticMount` / `createPowerSensorAssembly` / `EFieldWaveSegment` | EO `#55-010` 360° 旋转座、S120C (Ø30.5×12.7mm) + 数字功率计、3D 电场波 | 偏振、波片、晶体光学 |
| `spectrometry.js` | `createRotationStagePR01` / `createFabryPerotCavity` / `createOpticalFlatSample` / `createReflectiveGratingMount` / `createLinearSpectrometerDetector` | Thorlabs `PR01/M` (Ø68.6×25.3mm)、`SA200/SA210` F-P 腔、EO `#15-776`/`#37-137` 光栅 (25×25×6mm)、滨松 `S11639-01` | F-P 干涉、布儒斯特角、光栅光谱仪 |

---

## 4. 第三步：编写模板 `template.js`（复用 iOS 样式槽位）

平台 `styles/ios-lab.css` 与 `LabShell` 已预留标准窗口槽位，实验模板**只需输出以下 6 块内容**，不要重复编写顶部全局设置栏与右上角按钮：

1. **左上角状态胶囊**：必须包含 `<div id="exp-switcher-slot" class="flex items-center">...</div>`（宿主会自动替换为 5 实验下拉切换器）及简短实时物理 HUD。
2. **`#win-planes`**：2D 实时观测窗（通常放 2 或 3 块 `.plane-frame > canvas`），支持 `data-drag-handle="win-planes"`、`data-expand-win`、`data-collapse-win`、`data-close-win`。
3. **`#win-controls`**：实验专属参数控制台（滑块使用 `.ios-slider` 并在更新后调用 `syncAllSliders(uiRoot)`；开关使用 `.ios-switch`；预设按钮使用 `.ios-tile`）。
4. **`#camera-dock`**：右下角相机视角按钮（纯视角切换，如 `等轴测 / 俯视 / 侧视 / 关键器件`，无需重复放环境与照明按钮）。
5. **`#win-theory`**（初始带 `is-hidden`）：非模态物理原理浮动窗。
6. **`#win-bom`**（初始带 `is-hidden`）：非模态标准件清单，聚焦按钮绑定 `data-focus="<key>"`。

---

## 5. 第四步：实现插件入口 `index.js`（标准模板）

```js
import { syncSliderFill, syncAllSliders } from '../../ui/controls.js';
import { MyEngine } from './engine.js';
import { MyCanvas2DView } from './canvas-2d.js';
import { MyScene3D } from './scene-3d.js';
import { buildMyMarkup } from './template.js';

export const MyExperiment = {
    id: 'my-experiment',
    name: '新光学实验全称',
    shortName: '新实验',
    summary: '一句话描述核心物理原理',

    mount(host) {
        const { stage, uiRoot, windowManager, prefs } = host;
        uiRoot.innerHTML = buildMyMarkup();
        windowManager.bindRoot(uiRoot);

        // 1. 继承全局 3D 显示偏好（光线 / 动画 / 光束 / 标注）
        const store = {
            params: { /* 实验专属默认参数 */ },
            view: {
                showRays: prefs.showRays,
                animatePhotons: prefs.animate,
                showBeamGlow: prefs.showBeamGlow,
                showLabels: prefs.showLabels
            }
        };

        const engine = new MyEngine();
        const canvas2D = new MyCanvas2DView({ /* 绑定 uiRoot 内的 canvas */ });
        const scene3D = new MyScene3D(stage, canvas2D, store);

        // 2. 集中事件委托（严禁使用内联 onclick 或 window 全局函数）
        const onClick = e => { /* 处理窗口折叠/关闭、预设、聚焦、视角等 */ };
        const onInput = e => {
            if (e.target.classList.contains('ios-slider')) syncSliderFill(e.target);
            /* 更新参数并重算 */
        };
        uiRoot.addEventListener('click', onClick);
        uiRoot.addEventListener('input', onInput);

        // 3. 挂载 3D 场景、执行首次仿真，并接入洁净间 14" 笔记本实时屏幕
        scene3D.mount();
        // runSimulation(true);
        stage.setLaptopFeed({
            expName: '新光学实验',
            panes: [
                { title: '主观测图', color: '#30d158', canvas: canvas2D.mainCanvas }
            ],
            getStatus: () => '实时参数摘要'
        });

        // 4. 返回完整生命周期契约供 LabShell 与宿主调用
        return {
            onPrefsChange(nextPrefs) {
                store.view.showRays = nextPrefs.showRays;
                store.view.animatePhotons = nextPrefs.animate;
                store.view.showBeamGlow = nextPrefs.showBeamGlow;
                store.view.showLabels = nextPrefs.showLabels;
                scene3D.syncGeometry();
            },
            onLightChange() {
                scene3D.syncGeometry();
            },
            reset() {
                /* 恢复默认参数，同步 prefs，重置相机并 showToast('已重置') */
            },
            resetCamera() {
                scene3D.setCameraPreset('iso');
            },
            unmount() {
                uiRoot.removeEventListener('click', onClick);
                uiRoot.removeEventListener('input', onInput);
                canvas2D.destroy();
                scene3D.destroy();          // 内部必须释放 tick、CanvasTexture 并调用 stage.clearExperimentRoot()
                windowManager.clearBindings();
                uiRoot.innerHTML = '';
            }
        };
    }
};
```

---

## 6. 第五步：注册实验与验证

1. **注册到 `src/experiments/registry.js`**：
   ```js
   import { MyExperiment } from './my-experiment/index.js';
   export const EXPERIMENTS = [ ..., MyExperiment ];
   ```
   注册后，左上角状态胶囊会自动出现新实验选项，并支持通过 `http://127.0.0.1:8000/?exp=my-experiment` 直达。

2. **运行语法、契约与物理验证**：
   * 对新增文件执行 `node --check src/experiments/<exp-id>/*.js`；
   * 编写 Node 物理单测直接导入 `engine.js` 校验解析公式（零浏览器依赖）；
   * 启动 `python start-server.py`，在浏览器中依次测试：
     * 参数滑块、预设按钮与 2D 观测画布实时联动；
     * 洁净间右侧 14" 笔记本屏幕是否同步显示本实验画布；
     * 顶部全局栏（洁净间/开放式、暗室调光、亮室 4 色灯光、光线/动画/光束/标注、BOM/原理非模态弹窗、重置）全部生效；
     * 切出至其他实验再切回时，控制台无报错、3D 场景无残留旧器件、内存纹理无泄漏。

---

## 7. 推荐后续可扩展的高价值实验方向

* **法布里-珀罗（Fabry-Pérot）干涉仪**：复用 `interferometry.js` + 新增双高反平行镜腔，演示艾里透射函数、精细度 $\mathcal{F}$ 与自由光谱区 FSR。
* **布儒斯特角与菲涅耳反射折射定律**：复用 `polarization.js`（p 偏振 / s 偏振旋转座 + S120C 功率计）+ 玻璃半圆柱台，直观验证布儒斯特角处 p 偏振零反射。
* **阿贝显微镜与相衬成像（Zernike Phase Contrast）**：在现有 4F 光路频谱面引入 $\pi/2$ 零级相移板，演示透明生物样品从明场到暗场再到泽尼克相衬的对比度跃升。
* **光栅光谱仪与色散测量**：复用 `sources.js` 与 `optics.js` + 反射式闪耀光栅，演示不同级次色散与角色散分辨率。

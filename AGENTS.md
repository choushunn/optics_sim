# AGENTS.md — 光学仿真实验室工程规范与代理协作指南

本文件面向 AI 编程代理与人类贡献者，定义本项目的硬性工程约束、架构边界、物理单位准则与验收流程。在修改任何代码或新增光学实验前，请先遵循本规范。

---

## 1. 项目定位与硬性技术栈约束

* **零构建架构**：纯浏览器原生 ES Modules（`index.html` + `src/**/*.js` + `styles/ios-lab.css`），**严禁引入** npm 构建链、Webpack/Vite 打包或 TypeScript 编译步骤。用户必须能够直接双击 `start-server.bat` 或运行 `python start-server.py` 立即使用。
* **本地启动方式**：
  ```bash
  python start-server.py          # 默认 http://127.0.0.1:8000/，自动修正 JS MIME 并防缓存
  python start-server.py --port 8080 --no-browser
  ```
* **物理世界 1:1 SI 米制基准**（定义于 `src/core/catalog.js`）：
  * `1.0 Three.js 世界单位 = 1.0 m = 1000 mm`，所有毫米尺寸必须经 `mm(v)` 转换。
  * 基准高程：`TABLE_TOP_Y = 0.000 m`（光学平台上表面），`FLOOR_Y = -0.900 m`（工作台高 `900 mm`），`RAIL_HEIGHT = 0.015 m`，`Y_AXIS = 0.140 m`（光轴中心高）。
  * 隔振平台尺寸：`1500 × 600 × 110 mm`（`x ∈ [-0.750, +0.750]`，`z ∈ [-0.300, +0.300]`）。**任何实验的全部台面器件在最大行程下都必须严格位于平台边界内且不穿模**。
* **真实标准件尺寸建模**：所有光机件必须参照真实厂商手册尺寸建模（当前以 Edmund Optics TECHSPEC®、FLIR Blackfly S、Hamamatsu ORCA-Flash4.0、S120C 与 ISO Class 6 洁净间规范为基准）。

---

## 2. 分层架构与模块边界

```text
OPTICS/
├── index.html                   # 唯一宿主入口（#lab-stage, #global-chrome-root, #experiment-ui-root）
├── start-server.py / .bat       # 零依赖本地静态服务器（修正 ES Module MIME + 禁缓存）
├── styles/ios-lab.css           # iOS Spatial Dark Glass 通用设计系统与标准浮动窗槽位
├── GLOSSARY.md                  # 光学领域统一术语表
├── docs/EXPERIMENT_GUIDE.md     # 后续新实验接入完整开发指南
└── src/
    ├── app.js                   # 平台宿主调度器（管理 LabStage / WindowManager / LabShell / 路由切换）
    ├── core/                    # 【纯物理/数学层】严禁依赖 DOM 或 Three.js，必须可由 Node 直接单测
    ├── engine/                  # 【通用 3D 舞台与光机资产库】LabStage、双环境、笔记本实时屏幕、hardware/*
    ├── ui/                      # 【通用交互层】LabShell 全局设置栏、WindowManager 非模态窗口管理、controls
    └── experiments/             # 【可插拔实验插件】registry.js + 各独立实验目录
```

### 不可违背的边界铁律
1. **`src/core/*` 与各实验的 `engine.js` 保持纯函数/纯计算**：零 `document` / `window` / `THREE` 引用，确保可直接通过 `node --input-type=module` 执行确定性物理单元测试。
2. **禁止重复实现全局顶栏与全局开关**：
   * 环境切换（洁净间/开放式）、照明（暗室无级调光 + 亮室 4 种标准实验室灯）、3D 可视化开关（`光线 / 动画 / 光束 / 标注`）、窗口显隐按钮（`观测 / 控制 / BOM / 原理 / 重置`）及全局快捷键（`1` / `2` / `R` / `Esc`）全部由 `src/ui/lab-shell.js` 统一托管。
   * 实验模板 **禁止** 自行声明 `#btn-env-mode`、`#btn-lab-light`、`#btn-reset`、`#toggle-win-*`。
3. **无导轨实验必须显式使用桌面直装模式**：
   * 直线导轨实验（如 4F、偏振、衍射）中，光源与探测器使用默认 `mountMode: 'rail'`。
   * 二维桌面实验（如迈克尔逊、马赫-曾德尔）未铺设导轨时，调用 `createLaserSourceAssembly` / `createDetectorAssembly` **必须传入 `mountMode: 'table'`**，并在 `createPowerCable(tailX, psuX, psuZ, tailZ)` 中传入真实 `tailZ`，杜绝悬空滑块与电缆错位。
4. **非模态浮动窗口原则**：
   * `#win-bom` 与 `#win-theory` 必须是可拖拽的非模态 `.ios-window`，**严禁添加遮挡 3D 主画布的全屏半透明遮罩**；点击 BOM「聚焦」后不得自动关闭 BOM 窗口。
5. **零全局事件污染**：
   * 禁止在模板 HTML 中编写内联 `onclick="..."` 或挂载 `window.*` 函数；统一在 `uiRoot` 上使用事件委托（`data-*`），并在 `unmount()` 中完整移除监听、停止 tick、释放 `CanvasTexture` 与 Three.js 几何/材质。
6. **同步洁净间 14" 笔记本实时屏幕**：
   * 每个实验在 `mount()` 结束前必须调用 `stage.setLaptopFeed({ expName, panes, getStatus })`，让 3D 洁净间推车上的 14 寸笔记本屏幕实时同步当前实验的 2D 观测画布与光学读数。

---

## 3. 实验插件契约 (Experiment Contract)

所有注册在 `src/experiments/registry.js` 的实验对象必须导出：

```js
export const MyExperiment = {
    id: 'my-exp',           // URL ?exp=<id> 标识
    name: '完整实验名称',
    shortName: '胶囊短名',   // 显示于左上角下拉切换器（2–6 字）
    summary: '一句话物理摘要',
    mount(host) {
        // host = { stage, uiRoot, windowManager, prefs, switchExperiment }
        return {
            onPrefsChange(prefs, changedKey) {},
            onLightChange(mode) {},
            reset() {},
            resetCamera() {},
            unmount() {}
        };
    }
};
```

详细接入步骤与代码模板请查阅 [docs/EXPERIMENT_GUIDE.md](./docs/EXPERIMENT_GUIDE.md)。

---

## 4. 视觉与文案规范

* **界面风格**：iOS Spatial Dark Glass（半透明毛玻璃胶囊与浮动卡片、无冗余说明文字、不使用 Emoji）。
* **文案精简（奥卡姆剃刀）**：界面仅保留必要物理符号、器件型号、实时数值与简短操作词；原理说明与 BOM 统一收归非模态浮动窗。
* **零 GC 实时渲染**：在 60 FPS `onTick` 回调（光子动画、3D 电场矢量波、2D 实时 FFT）中预分配 `Float32Array` 缓冲，避免每帧分配新对象或重建几何体。

---

## 5. 提交前必须通过的验收检查

修改代码或新增实验后，必须验证以下全部条目：
1. **语法与导入检查**：对 `src/**/*.js` 全部执行 `node --check`，并验证所有相对 `import` 路径存在。
2. **DOM ID 与契约检查**：
   * 每个实验 `index.js` 查询的 DOM ID 均在对应 `template.js` 或全局壳层中存在；
   * 模板必须包含 `#exp-switcher-slot`，且不包含重复的全局按钮 ID；
   * 实现全部 5 个生命周期钩子并调用 `stage.setLaptopFeed(...)`。
3. **纯物理单元测试**：用 Node 直接导入对应实验的 `engine.js` 验证核心物理定律与边界条件（如守恒律、解析公式对照、极端参数无 NaN）。
4. **物理台面间隙断言**：确认所有 3D 器件在极限参数下均位于 `1500 × 600 mm` 平台范围与 `Y_AXIS = 140 mm` 光轴净空内。
5. **更新文档**：若新增通用硬件或新实验，同步更新 `README.md` 与 `docs/EXPERIMENT_GUIDE.md`（若引入新领域术语，同步更新 `GLOSSARY.md`）。

# 光学仿真实验室 (Optics Simulation Lab)

零构建、原生 ES Modules 驱动的全屏 3D 光学实验平台。内置 1:1 公制光机标准件库、零 GC 2D 傅里叶光学引擎与非模态 iOS 磨砂玻璃浮动工作台，支持以插件方式快速扩展更多光学实验。

## 启动方式

双击根目录的 `start-server.bat`（Windows）或在终端运行：

```bash
python start-server.py
```

脚本会自动修正 ES Modules MIME 类型、禁用缓存并在默认端口 `8000` 被占用时自动顺延端口；默认绑定 `0.0.0.0` 允许同局域网设备访问，同时自动在终端打印本机与局域网访问地址并打开本机浏览器 `http://127.0.0.1:8000/`。如需指定端口、仅限本机访问或不自动打开浏览器，可附加参数：

```bash
python start-server.py --port 8080 --no-browser
python start-server.py --host 127.0.0.1
```

## 目录结构

```text
OPTICS/
├── index.html                      # 统一平台宿主入口（全屏 3D 舞台 + 全局设置栏 + 浮动窗口根）
├── start-server.py / .bat          # 零依赖本地静态服务器启动脚本（修正 ES Module MIME + 禁缓存）
├── AGENTS.md                       # 项目工程规范与 AI 代理协作准则
├── GLOSSARY.md                     # 光学领域统一词汇表
├── docs/
│   └── EXPERIMENT_GUIDE.md         # 后续光学实验接入完整开发指南
├── styles/
│   └── ios-lab.css                 # 通用 iOS 磨砂玻璃工作台与控件设计系统
└── src/
    ├── app.js                      # 平台启动与实验挂载/切换调度器（支持 ?exp=<id>）
    ├── core/                       # 纯物理与数学内核（零 DOM / 零 Three.js 依赖）
    │   ├── catalog.js              # 公制基准、波长光谱、透镜与探测器规格、NA/λ 截止计算
    │   ├── fft2d.js                # 零 GC 原生 2D Cooley-Tukey FFT/IFFT 引擎
    │   ├── materials.js            # Schott/Corning Sellmeier 真实玻璃色散材料库
    │   ├── raytracer.js            # 非序列 2D/3D 共面几何光线追迹与点列图 RMS 内核
    │   └── patterns.js             # 标准光学测试靶生成与图片载入工具
    ├── engine/                     # 通用 3D 光学实验室舞台与标准光机件资产库 (1:1 SI 米制)
    │   ├── lab-stage.js            # WebGL 舞台、双环境切换、暗/亮室照明、阻尼轨道相机
    │   ├── environment.js          # 开放式空间 & 6.4×5.2×3.2m ISO Class 6 洁净间 + 14" 笔记本
    │   ├── textures.js             # 拉丝不锈钢 M6 孔阵、导轨刻度、激光警示牌、3D 胶囊浮标
    │   └── hardware/               # 1:1 Edmund Optics / 科研标准光机件工厂（跨实验复用）
    │       ├── table.js            # 1500×600 蜂窝隔振平台、EO #54-404 燕尾槽导轨
    │       ├── mounts.js           # 侧锁滑块、3 点支座、#58-992 限位环、#4669 Ø12.7mm 接杆
    │       ├── sources.js          # EO #62-717 He-Ne 激光器、#55-577 5X 扩束镜、#11-386 电源
    │       ├── optics.js           # EO #64-561/#64-569 固定镜座、TECHSPEC XY 平移滤波座
    │       ├── detectors.js        # FLIR IMX264 / EO CMOS / Hamamatsu ORCA-Flash4.0 / 对准靶
    │       ├── interferometry.js   # EO #49-005 分束棱镜、#85-695 俯仰镜架、70mm 交叉滚子平移台
    │       ├── polarization.js     # EO #55-010 360° 刻度旋转座、S120C 功率计、3D 电场矢量波
    │       ├── spectrometry.js     # Thorlabs PR01/M 测角台、SA200 F-P 腔、EO 闪耀光栅、滨松 S11639
    │       ├── slm.js              # HOLOEYE PLUTO-2.1-VIS-016 反射式纯相位 LCoS SLM + 驱动盒
    │       └── cage.js             # Thorlabs 30mm 笼式系统 (CP33T/M + ER) 与麓邦 QWLSI 中继组件
    ├── ui/                         # 通用非模态 iOS 浮动窗口与全局顶栏框架
    │   ├── lab-shell.js            # 顶部全局共用实验室设置栏（环境/照明/光线/动画/光束/标注）与统一窗口控制
    │   ├── window-manager.js       # 拖拽、置顶、折叠、放大、视口防溢出、Toast
    │   └── controls.js             # iOS UISlider 进度填充同步、通用图标
    └── experiments/                # 可插拔光学实验目录（经典光学、计算成像与自由光路沙盒）
        ├── registry.js             # 实验注册表（自动渲染左上角实验切换器，支持 ?exp=<id>）
        ├── four-f/                 # 实验 1：光学 4F 空间滤波系统 (?exp=4f-spatial-filtering)
        ├── michelson/              # 实验 2：迈克尔逊干涉仪 (?exp=michelson)
        ├── polarization/           # 实验 3：偏振光学与波片调制 (?exp=polarization)
        ├── diffraction/            # 实验 4：菲涅耳—夫琅禾费自由空间衍射 (?exp=diffraction)
        ├── holography/             # 实验 5：马赫-曾德尔与离轴数字全息 (?exp=holography)
        ├── fabry-perot/            # 实验 6：法布里-珀罗多光束干涉仪 (?exp=fabry-perot)
        ├── brewster/               # 实验 7：布儒斯特角与菲涅耳反射 (?exp=brewster)
        ├── grating/                # 实验 8：光栅光谱仪与色散测量 (?exp=grating)
        ├── fpm/                    # 实验 9：傅里叶叠层显微 (?exp=fpm)
        ├── sandbox/                # 实验 10：自由光路搭建沙盒 (?exp=sandbox)
        ├── cgh/                    # 实验 11：HOLOEYE SLM 计算全息 (?exp=cgh)
        └── qwlsi/                  # 实验 12：四波剪切干涉光路 (?exp=qwlsi)
```

## 接入新光学实验指南

以新增「迈克尔逊干涉仪」为例，只需 3 步：

1. **按需查阅真实厂商手册并补充硬件模型**：如新实验需要新增通用光机件、光学元件、光源或探测器，**必须**先从**爱特蒙特光学（Edmund Optics）**、Thorlabs、Newport、大恒光电、滨松、FLIR 等真实光电器件公司手册获取真实机械尺寸与光学特性，再放入 `src/engine/hardware/` 供跨实验复用，并在 BOM 中注明厂商料号（详见 [docs/EXPERIMENT_GUIDE.md](./docs/EXPERIMENT_GUIDE.md)）。
2. **创建实验目录** `src/experiments/michelson/index.js`，导出符合平台协议的对象：
   ```js
   export const MichelsonExperiment = {
       id: 'michelson',
       name: '迈克尔逊干涉仪',
       shortName: '迈克尔逊',
       summary: '等倾/等厚干涉条纹实时仿真',
       mount(host) {
           // host = { stage, uiRoot, windowManager, switchExperiment }
           // 1. 渲染浮动窗口到 host.uiRoot 并调用 host.windowManager.bindRoot(host.uiRoot)
           // 2. 从 src/engine/hardware/* 装配器件到 host.stage.experimentRoot
           return {
               unmount() {
                   // 释放事件监听、tick 回调并调用 host.stage.clearExperimentRoot()
               }
           };
       }
   };
   ```
3. **注册实验**：在 `src/experiments/registry.js` 的 `EXPERIMENTS` 数组中加入该实验对象。平台会自动在左上角状态胶囊显示实验切换器，并支持 `?exp=michelson` 直达链接。

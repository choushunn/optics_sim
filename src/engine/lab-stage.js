/**
 * 深模块：LabStage — 通用全屏 3D 光学实验室舞台 (1:1 SI 米制)
 * 支持「实验室环境 (lab)」与「开放式 (open)」双方案零重建切换 + 暗室/亮室照明 + 防穿墙轨道相机
 */
import { BENCH_METRICS, LASER_SPECS } from '../core/catalog.js';
import { createOpticalTable } from './hardware/table.js';
import { createOpenEnvironment, createLabRoomEnvironment } from './environment.js';

/**
 * 常用光学洁净实验室照明光源标准目录（色温 / 工业安全灯）
 */
export const LAB_LIGHT_PRESETS = Object.freeze({
    clean6500: {
        id: 'clean6500',
        label: '6500K 洁净白',
        shortLabel: '洁净白',
        css: '#e0f2fe',
        ambientHex: 0xcbd5e1,
        keyHex: 0xf8fafc,
        rimHex: 0x7dd3fc,
        overheadHex: 0xf8fafc,
        ledHex: 0xf1f5f9,
        wallHex: 0xdbe4ee,
        ceilingHex: 0xcbd5e1,
        floorHex: 0xe2e8f0,
        openFloorHex: 0x182233,
        bgHex: 0x1b2436,
        ambientInt: 1.48,
        keyInt: 1.85,
        overheadInt: 1.35
    },
    neutral4500: {
        id: 'neutral4500',
        label: '4500K 自然白',
        shortLabel: '自然白',
        css: '#fef3c7',
        ambientHex: 0xd6cfc2,
        keyHex: 0xfff5e4,
        rimHex: 0xfde68a,
        overheadHex: 0xfff3db,
        ledHex: 0xfff3d6,
        wallHex: 0xe6dfd3,
        ceilingHex: 0xd6cfc2,
        floorHex: 0xdfd9ce,
        openFloorHex: 0x201e1a,
        bgHex: 0x22201c,
        ambientInt: 1.42,
        keyInt: 1.80,
        overheadInt: 1.30
    },
    amber580: {
        id: 'amber580',
        label: '580nm 黄光灯',
        shortLabel: '黄光灯',
        css: '#fbbf24',
        ambientHex: 0xb45309,
        keyHex: 0xffd166,
        rimHex: 0xf59e0b,
        overheadHex: 0xffb703,
        ledHex: 0xffc300,
        wallHex: 0xe0c078,
        ceilingHex: 0xc9a85d,
        floorHex: 0xb89c60,
        openFloorHex: 0x241c0d,
        bgHex: 0x241b0b,
        ambientInt: 1.28,
        keyInt: 1.65,
        overheadInt: 1.45
    },
    red630: {
        id: 'red630',
        label: '630nm 红光灯',
        shortLabel: '红光灯',
        css: '#ff453a',
        ambientHex: 0x7f1d1d,
        keyHex: 0xff6b6b,
        rimHex: 0xef4444,
        overheadHex: 0xff453a,
        ledHex: 0xff3b30,
        wallHex: 0x8f3a3a,
        ceilingHex: 0x722b2b,
        floorHex: 0x6b2f2f,
        openFloorHex: 0x1c0b0d,
        bgHex: 0x18090b,
        ambientInt: 1.05,
        keyInt: 1.35,
        overheadInt: 1.30
    }
});

/**
 * 递归安全释放 Three.js 对象树的几何体与材质（可保护外部共享的 CanvasTexture）
 */
export function disposeObject(root, preserveTextures = new Set()) {
    if (!root) return;
    root.traverse(obj => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach(m => {
                if (m.map && !preserveTextures.has(m.map)) m.map.dispose();
                if (m.bumpMap && !preserveTextures.has(m.bumpMap)) m.bumpMap.dispose();
                m.dispose();
            });
        }
    });
}

export class LabStage {
    constructor(containerEl, { onFallback, onUserOrbit, initialEnv = 'lab' } = {}) {
        this.container = containerEl;
        this.onFallback = onFallback;
        this.onUserOrbit = onUserOrbit;

        this.ready = false;
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.lights = {};
        this.lightMode = 'dark';
        this.darkIntensity = 0.0;        // 暗室环境光强 0.0（全黑对准，默认最低）~ 1.0（柔光读数）
        this.brightPreset = 'amber580';  // 亮室标准实验室灯光预设（默认 580nm 黄光灯）
        this.envMode = initialEnv === 'open' ? 'open' : 'lab';

        this.openEnv = null;
        this.labEnv = null;
        this.tableGroup = null;
        this.experimentRoot = null;

        this._tickCallbacks = new Set();
        this._rafId = null;
        this._resizeObserver = null;
        this._boundResize = () => this.resize();
        this._laptopFeed = null;
        this._lastLaptopSync = 0;
        this._lightTransition = null;

        // 轨道相机默认位于光学台前侧约 1.18 m 处（真实人眼站立观察距离）
        const THREE = window.THREE;
        this.orbit = {
            theta: -0.38,
            phi: 1.15,
            radius: 1.18,
            minRadius: 0.015,
            maxRadius: 4.80,
            target: THREE ? new THREE.Vector3(0.05, 0.08, 0) : { x: 0.05, y: 0.08, z: 0 },
            targetTheta: -0.38,
            targetPhi: 1.15,
            targetRadius: 1.18,
            targetCenter: THREE ? new THREE.Vector3(0.05, 0.08, 0) : { x: 0.05, y: 0.08, z: 0 },
            isDragging: false,
            isPanning: false,
            prevX: 0,
            prevY: 0
        };
        this._lastNear = 0.004;
    }

    init() {
        const THREE = window.THREE;
        if (!this.container) return false;
        if (typeof THREE === 'undefined') {
            this._triggerFallback('未能加载 Three.js 3D 渲染库，请检查网络连接。');
            return false;
        }

        try {
            const w = Math.max(this.container.clientWidth || 640, 300);
            const h = Math.max(this.container.clientHeight || 400, 260);

            this.scene = new THREE.Scene();
            this.scene.background = new THREE.Color(0x05070c);
            this.scene.fog = new THREE.FogExp2(0x05070c, 0.04);

            // 1:1 SI 米制相机：46° 自然人眼视野，近裁剪动态适配至 0.5 mm（支持微距贴近光束/光阑边缘）
            this.camera = new THREE.PerspectiveCamera(46, w / h, 0.001, 45.0);
            this._lastNear = 0.001;

            this.renderer = new THREE.WebGLRenderer({
                antialias: true,
                alpha: false,
                powerPreference: 'high-performance'
            });
            this.renderer.setSize(w, h);
            this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
            this.renderer.toneMappingExposure = 1.12;
            this.container.innerHTML = '';
            this.container.appendChild(this.renderer.domElement);

            // 物理尺度多光源系统（单位：米）
            this.lights.ambient = new THREE.AmbientLight(0x64748b, 0.55);
            this.scene.add(this.lights.ambient);

            this.lights.key = new THREE.DirectionalLight(0xe2e8f0, 0.95);
            this.lights.key.position.set(1.2, 2.0, 1.4);
            this.scene.add(this.lights.key);

            this.lights.rim = new THREE.DirectionalLight(0x38bdf8, 0.45);
            this.lights.rim.position.set(-1.6, 1.1, -1.2);
            this.scene.add(this.lights.rim);

            this.lights.overhead = new THREE.PointLight(0xf8fafc, 0.25, 6.0);
            this.lights.overhead.position.set(0, 1.85, 0.2);
            this.scene.add(this.lights.overhead);

            // 极微弱的短距光轴散射补光（真实毫瓦级准直激光不会在远处不锈钢台面形成红灯泡镜面反光）
            this.lights.laser = new THREE.PointLight(0xff3b30, 0.08, 0.45, 2);
            this.lights.laser.position.set(0, BENCH_METRICS.Y_AXIS, 0);
            this.scene.add(this.lights.laser);

            // 双环境方案预构建（零重建瞬切）
            this.openEnv = createOpenEnvironment();
            this.labEnv = createLabRoomEnvironment();
            this.scene.add(this.openEnv.group);
            this.scene.add(this.labEnv.group);

            // 1:1 真实尺度隔振光学平台（所有实验共享）
            this.tableGroup = createOpticalTable();
            this.scene.add(this.tableGroup);

            // 实验专属场景根节点
            this.experimentRoot = new THREE.Group();
            this.scene.add(this.experimentRoot);

            this._bindOrbitControls();
            if (typeof ResizeObserver !== 'undefined') {
                this._resizeObserver = new ResizeObserver(this._boundResize);
                this._resizeObserver.observe(this.container);
            }
            window.addEventListener('resize', this._boundResize);

            this.setEnvironmentMode(this.envMode);
            this.setLightMode('dark', { immediate: true });
            this.ready = true;
            this._startLoop();
            return true;
        } catch (err) {
            console.error('LabStage 初始化失败:', err);
            this._triggerFallback(`WebGL 上下文创建失败（${err.message}）。下方 2D 仿真仍可正常使用。`);
            return false;
        }
    }

    _triggerFallback(msg) {
        if (this.onFallback) this.onFallback(msg);
    }

    resize() {
        if (!this.renderer || !this.camera || !this.container) return;
        const w = this.container.clientWidth;
        const h = this.container.clientHeight;
        if (w <= 0 || h <= 0) return;
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
    }

    /**
     * 在「实验室环境 (lab)」与「开放式 (open)」之间零重建瞬切
     */
    setEnvironmentMode(mode) {
        this.envMode = mode === 'open' ? 'open' : 'lab';
        const isLab = this.envMode === 'lab';

        if (this.openEnv) this.openEnv.group.visible = !isLab;
        if (this.labEnv) this.labEnv.group.visible = isLab;

        // 实验室墙壁采用单面向内渲染（背面自动剔除），支持从微距拉远至 4.8m 全局剖视；开放式支持 8.0m 超宽俯瞰
        this.orbit.maxRadius = isLab ? 4.80 : 8.00;
        if (this.orbit.targetRadius > this.orbit.maxRadius) {
            this.orbit.targetRadius = this.orbit.maxRadius;
        }

        if (this.scene && this.scene.fog) {
            this.scene.fog.density = isLab ? 0.022 : 0.065;
        }
    }

    setLightMode(mode, { immediate = false, durationMs = 650 } = {}) {
        this.lightMode = mode === 'bright' ? 'bright' : 'dark';
        this.applyLighting({ immediate, durationMs });
    }

    setDarkIntensity(intensity, { immediate = true, durationMs = 360 } = {}) {
        this.darkIntensity = Math.max(0, Math.min(1, Number(intensity)));
        this.applyLighting({ immediate, durationMs });
    }

    setBrightPreset(presetKey, { immediate = false, durationMs = 450 } = {}) {
        if (LAB_LIGHT_PRESETS[presetKey]) {
            this.brightPreset = presetKey;
            this.applyLighting({ immediate, durationMs });
        }
    }

    _computeLightTarget() {
        const isDark = this.lightMode === 'dark';
        const d = this.darkIntensity;
        const preset = LAB_LIGHT_PRESETS[this.brightPreset] || LAB_LIGHT_PRESETS.amber580;

        if (isDark) {
            const bgR = Math.round(1 + d * 16);
            const bgG = Math.round(2 + d * 20);
            const bgB = Math.round(4 + d * 28);
            const bgHex = (bgR << 16) | (bgG << 8) | bgB;
            return {
                bgHex,
                ambientHex: 0x475569,
                keyHex: 0xcbd5e1,
                rimHex: 0x38bdf8,
                overheadHex: 0xf8fafc,
                ambientInt: 0.05 + d * 1.18,
                keyInt: 0.10 + d * 1.48,
                rimInt: 0.05 + d * 0.78,
                overheadInt: d * 0.65,
                brightBlend: 0.0,
                darkIntensity: d,
                preset
            };
        }
        return {
            bgHex: preset.bgHex,
            ambientHex: preset.ambientHex,
            keyHex: preset.keyHex,
            rimHex: preset.rimHex,
            overheadHex: preset.overheadHex,
            ambientInt: preset.ambientInt,
            keyInt: preset.keyInt,
            rimInt: 0.72,
            overheadInt: preset.overheadInt,
            brightBlend: 1.0,
            darkIntensity: d,
            preset
        };
    }

    _applyLightSnapshot(snap) {
        if (this.openEnv) {
            this.openEnv.setLightMode({
                mode: snap.brightBlend >= 0.5 ? 'bright' : 'dark',
                brightBlend: snap.brightBlend,
                darkIntensity: snap.darkIntensity,
                preset: snap.preset
            });
        }
        if (this.labEnv) {
            this.labEnv.setLightMode({
                mode: snap.brightBlend >= 0.5 ? 'bright' : 'dark',
                brightBlend: snap.brightBlend,
                darkIntensity: snap.darkIntensity,
                preset: snap.preset
            });
        }
        if (!this.scene || !this.lights.ambient) return;

        this.scene.background.copy(snap.bg);
        this.scene.fog.color.copy(snap.bg);
        this.lights.ambient.color.copy(snap.ambientColor);
        this.lights.key.color.copy(snap.keyColor);
        this.lights.rim.color.copy(snap.rimColor);
        this.lights.overhead.color.copy(snap.overheadColor);

        this.lights.ambient.intensity = snap.ambientInt;
        this.lights.key.intensity = snap.keyInt;
        this.lights.rim.intensity = snap.rimInt;
        this.lights.overhead.intensity = snap.overheadInt;
    }

    applyLighting({ immediate = false, durationMs = 650 } = {}) {
        const THREE = window.THREE;
        const isDark = this.lightMode === 'dark';
        document.body.classList.toggle('lab-bright', !isDark);

        const target = this._computeLightTarget();
        if (!THREE || !this.scene || !this.lights.ambient) {
            const envConfig = { mode: this.lightMode, brightBlend: target.brightBlend, darkIntensity: target.darkIntensity, preset: target.preset };
            if (this.openEnv) this.openEnv.setLightMode(envConfig);
            if (this.labEnv) this.labEnv.setLightMode(envConfig);
            return;
        }

        if (!this._lightTransition) {
            this._lightTransition = {
                active: false,
                startTime: 0,
                durationMs: 650,
                from: {
                    bg: new THREE.Color(target.bgHex),
                    ambientColor: new THREE.Color(target.ambientHex),
                    keyColor: new THREE.Color(target.keyHex),
                    rimColor: new THREE.Color(target.rimHex),
                    overheadColor: new THREE.Color(target.overheadHex),
                    ambientInt: target.ambientInt,
                    keyInt: target.keyInt,
                    rimInt: target.rimInt,
                    overheadInt: target.overheadInt,
                    brightBlend: target.brightBlend,
                    darkIntensity: target.darkIntensity
                },
                to: {
                    bg: new THREE.Color(target.bgHex),
                    ambientColor: new THREE.Color(target.ambientHex),
                    keyColor: new THREE.Color(target.keyHex),
                    rimColor: new THREE.Color(target.rimHex),
                    overheadColor: new THREE.Color(target.overheadHex),
                    ambientInt: target.ambientInt,
                    keyInt: target.keyInt,
                    rimInt: target.rimInt,
                    overheadInt: target.overheadInt,
                    brightBlend: target.brightBlend,
                    darkIntensity: target.darkIntensity,
                    preset: target.preset
                },
                cur: {
                    bg: new THREE.Color(target.bgHex),
                    ambientColor: new THREE.Color(target.ambientHex),
                    keyColor: new THREE.Color(target.keyHex),
                    rimColor: new THREE.Color(target.rimHex),
                    overheadColor: new THREE.Color(target.overheadHex),
                    ambientInt: target.ambientInt,
                    keyInt: target.keyInt,
                    rimInt: target.rimInt,
                    overheadInt: target.overheadInt,
                    brightBlend: target.brightBlend,
                    darkIntensity: target.darkIntensity,
                    preset: target.preset
                }
            };
        }

        const lt = this._lightTransition;
        if (immediate || durationMs <= 0) {
            lt.active = false;
            lt.cur.bg.setHex(target.bgHex);
            lt.cur.ambientColor.setHex(target.ambientHex);
            lt.cur.keyColor.setHex(target.keyHex);
            lt.cur.rimColor.setHex(target.rimHex);
            lt.cur.overheadColor.setHex(target.overheadHex);
            lt.cur.ambientInt = target.ambientInt;
            lt.cur.keyInt = target.keyInt;
            lt.cur.rimInt = target.rimInt;
            lt.cur.overheadInt = target.overheadInt;
            lt.cur.brightBlend = target.brightBlend;
            lt.cur.darkIntensity = target.darkIntensity;
            lt.cur.preset = target.preset;
            this._applyLightSnapshot(lt.cur);
            return;
        }

        // 从当前插值状态平滑过渡至新目标（中途再次切换也不会跳变）
        lt.from.bg.copy(lt.cur.bg);
        lt.from.ambientColor.copy(lt.cur.ambientColor);
        lt.from.keyColor.copy(lt.cur.keyColor);
        lt.from.rimColor.copy(lt.cur.rimColor);
        lt.from.overheadColor.copy(lt.cur.overheadColor);
        lt.from.ambientInt = lt.cur.ambientInt;
        lt.from.keyInt = lt.cur.keyInt;
        lt.from.rimInt = lt.cur.rimInt;
        lt.from.overheadInt = lt.cur.overheadInt;
        lt.from.brightBlend = lt.cur.brightBlend;
        lt.from.darkIntensity = lt.cur.darkIntensity;

        lt.to.bg.setHex(target.bgHex);
        lt.to.ambientColor.setHex(target.ambientHex);
        lt.to.keyColor.setHex(target.keyHex);
        lt.to.rimColor.setHex(target.rimHex);
        lt.to.overheadColor.setHex(target.overheadHex);
        lt.to.ambientInt = target.ambientInt;
        lt.to.keyInt = target.keyInt;
        lt.to.rimInt = target.rimInt;
        lt.to.overheadInt = target.overheadInt;
        lt.to.brightBlend = target.brightBlend;
        lt.to.darkIntensity = target.darkIntensity;
        lt.to.preset = target.preset;

        lt.startTime = performance.now();
        lt.durationMs = durationMs;
        lt.active = true;
    }

    _stepLightTransition(now) {
        const lt = this._lightTransition;
        if (!lt || !lt.active) return;
        const rawT = Math.max(0, Math.min(1, (now - lt.startTime) / lt.durationMs));
        // 平滑三次缓动（模拟真实洁净室灯管点亮与暗室人眼暗适应）
        const t = rawT < 0.5
            ? 4 * rawT * rawT * rawT
            : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

        lt.cur.bg.lerpColors(lt.from.bg, lt.to.bg, t);
        lt.cur.ambientColor.lerpColors(lt.from.ambientColor, lt.to.ambientColor, t);
        lt.cur.keyColor.lerpColors(lt.from.keyColor, lt.to.keyColor, t);
        lt.cur.rimColor.lerpColors(lt.from.rimColor, lt.to.rimColor, t);
        lt.cur.overheadColor.lerpColors(lt.from.overheadColor, lt.to.overheadColor, t);

        lt.cur.ambientInt = lt.from.ambientInt + (lt.to.ambientInt - lt.from.ambientInt) * t;
        lt.cur.keyInt = lt.from.keyInt + (lt.to.keyInt - lt.from.keyInt) * t;
        lt.cur.rimInt = lt.from.rimInt + (lt.to.rimInt - lt.from.rimInt) * t;
        lt.cur.overheadInt = lt.from.overheadInt + (lt.to.overheadInt - lt.from.overheadInt) * t;
        lt.cur.brightBlend = lt.from.brightBlend + (lt.to.brightBlend - lt.from.brightBlend) * t;
        lt.cur.darkIntensity = lt.from.darkIntensity + (lt.to.darkIntensity - lt.from.darkIntensity) * t;
        lt.cur.preset = lt.to.preset;

        this._applyLightSnapshot(lt.cur);
        if (rawT >= 1) lt.active = false;
    }

    setLaserLight(colorHex, transmissionRatio = 1.0, position = null) {
        if (!this.lights.laser) return;
        this.lights.laser.color.setHex(colorHex);
        if (Array.isArray(position) && position.length === 3) {
            this.lights.laser.position.set(position[0], position[1], position[2]);
        } else {
            this.lights.laser.position.set(0, BENCH_METRICS.Y_AXIS, 0);
        }
        const base = this.lightMode === 'dark' ? (0.05 - this.darkIntensity * 0.02) : 0.03;
        this.lights.laser.intensity = base * (0.35 + 0.65 * transmissionRatio);

        // 实时同步洁净间台式 Thorlabs PM100D 功率计读数（严格依据真实激光器标称功率）
        if (this.labEnv && this.labEnv.updatePowerMeter) {
            let spec = LASER_SPECS.red;
            if (colorHex === 0x30d158) spec = LASER_SPECS.green;
            else if (colorHex === 0x0a84ff) spec = LASER_SPECS.blue;
            else if (colorHex === 0xf8fafc || colorHex === 0xe2e8f0) spec = LASER_SPECS.white;
            const t = Math.max(0, Math.min(1, Number(transmissionRatio) || 0));
            this.labEnv.updatePowerMeter({
                wavelengthNm: spec.wavelengthNm,
                powerMw: spec.powerMw * t,
                rangeMw: 5.0
            });
        }
    }

    setCameraTarget({ theta, phi, radius, center }) {
        if (typeof theta === 'number') this.orbit.targetTheta = theta;
        if (typeof phi === 'number') this.orbit.targetPhi = phi;
        if (typeof radius === 'number') {
            this.orbit.targetRadius = Math.max(this.orbit.minRadius, Math.min(this.orbit.maxRadius, radius));
        }
        if (center && this.orbit.targetCenter.set) {
            this.orbit.targetCenter.set(center[0], center[1], center[2]);
        }
    }

    clearExperimentRoot(preserveTextures) {
        this._laptopFeed = null;
        if (!this.experimentRoot) return;
        while (this.experimentRoot.children.length > 0) {
            const child = this.experimentRoot.children[0];
            this.experimentRoot.remove(child);
            disposeObject(child, preserveTextures);
        }
    }

    /**
     * 绑定当前实验的实时 2D 观测画布到 3D 洁净间 14" 笔记本电脑屏幕
     * @param {{ expName: string, panes: Array<{ title: string, color: string, canvas: HTMLCanvasElement }>, getStatus?: () => string } | null} feed
     */
    setLaptopFeed(feed) {
        this._laptopFeed = feed || null;
        this.refreshLaptopDisplay(true);
    }

    refreshLaptopDisplay(force = false) {
        if (!this.labEnv || !this.labEnv.updateLaptopDisplay || !this._laptopFeed) return;
        if (this.envMode !== 'lab' && !force) return;
        const now = performance.now();
        if (!force && now - this._lastLaptopSync < 140) return;
        this._lastLaptopSync = now;
        this.labEnv.updateLaptopDisplay(this._laptopFeed);
    }

    onTick(fn) {
        this._tickCallbacks.add(fn);
        return () => this._tickCallbacks.delete(fn);
    }

    _bindOrbitControls() {
        const THREE = window.THREE;
        const el = this.container;
        const raycaster = new THREE.Raycaster();
        const ndc = new THREE.Vector2();
        el.addEventListener('contextmenu', e => e.preventDefault());

        el.addEventListener('pointerdown', e => {
            if (e.button === 1 || e.button === 2 || e.shiftKey) {
                this.orbit.isPanning = true;
            } else {
                this.orbit.isDragging = true;
            }
            this.orbit.prevX = e.clientX;
            this.orbit.prevY = e.clientY;
            el.setPointerCapture(e.pointerId);
        });

        el.addEventListener('pointermove', e => {
            const dx = e.clientX - this.orbit.prevX;
            const dy = e.clientY - this.orbit.prevY;
            this.orbit.prevX = e.clientX;
            this.orbit.prevY = e.clientY;

            if (this.orbit.isDragging) {
                this.orbit.targetTheta -= dx * 0.0075;
                this.orbit.targetPhi = Math.max(0.08, Math.min(Math.PI / 2 + 0.12, this.orbit.targetPhi - dy * 0.0075));
                if (this.onUserOrbit) this.onUserOrbit();
            } else if (this.orbit.isPanning && this.camera) {
                const panSpeed = this.orbit.targetRadius * 0.0016;
                const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
                const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
                this.orbit.targetCenter.addScaledVector(right, -dx * panSpeed);
                this.orbit.targetCenter.addScaledVector(up, dy * panSpeed);
                this.orbit.targetCenter.y = Math.max(BENCH_METRICS.TABLE_TOP_Y - 0.02, Math.min(1.2, this.orbit.targetCenter.y));
                this.orbit.targetCenter.x = Math.max(-0.85, Math.min(0.85, this.orbit.targetCenter.x));
                this.orbit.targetCenter.z = Math.max(-0.45, Math.min(0.45, this.orbit.targetCenter.z));
                if (this.onUserOrbit) this.onUserOrbit();
            }
        });

        const endDrag = () => {
            this.orbit.isDragging = false;
            this.orbit.isPanning = false;
        };
        el.addEventListener('pointerup', endDrag);
        el.addEventListener('pointercancel', endDrag);

        el.addEventListener('dblclick', e => {
            if (!this.camera || !this.experimentRoot) return;
            const rect = el.getBoundingClientRect();
            ndc.set(
                ((e.clientX - rect.left) / rect.width) * 2 - 1,
                -((e.clientY - rect.top) / rect.height) * 2 + 1
            );
            raycaster.setFromCamera(ndc, this.camera);
            const hits = raycaster.intersectObjects([this.experimentRoot, this.tableGroup].filter(Boolean), true)
                .filter(hit => hit.object.visible && hit.object.type === 'Mesh');
            if (!hits.length) return;
            this.orbit.targetCenter.copy(hits[0].point);
            this.orbit.targetRadius = Math.max(
                this.orbit.minRadius,
                Math.min(this.orbit.targetRadius, Math.max(0.06, this.orbit.targetRadius * 0.55))
            );
            if (this.onUserOrbit) this.onUserOrbit();
        });

        el.addEventListener('wheel', e => {
            e.preventDefault();
            const delta = Math.max(-180, Math.min(180, e.deltaY));
            const zoomFactor = Math.exp(delta * 0.0014);
            const prevRadius = this.orbit.targetRadius;
            const nextRadius = Math.max(
                this.orbit.minRadius,
                Math.min(this.orbit.maxRadius, prevRadius * zoomFactor)
            );
            // 放大时朝光标指向的视平面位置微移焦点，方便直接贴近检查边缘与光束细节
            if (this.camera && nextRadius < prevRadius) {
                const rect = el.getBoundingClientRect();
                const mx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
                const my = -((e.clientY - rect.top) / rect.height) * 2 + 1;
                const halfH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * prevRadius;
                const halfW = halfH * this.camera.aspect;
                const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
                const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
                const shift = 1 - nextRadius / prevRadius;
                this.orbit.targetCenter.addScaledVector(right, mx * halfW * shift * 0.65);
                this.orbit.targetCenter.addScaledVector(up, my * halfH * shift * 0.65);
                this.orbit.targetCenter.x = Math.max(-0.85, Math.min(0.85, this.orbit.targetCenter.x));
                this.orbit.targetCenter.y = Math.max(BENCH_METRICS.TABLE_TOP_Y - 0.02, Math.min(1.2, this.orbit.targetCenter.y));
                this.orbit.targetCenter.z = Math.max(-0.45, Math.min(0.45, this.orbit.targetCenter.z));
                if (this.onUserOrbit) this.onUserOrbit();
            }
            this.orbit.targetRadius = nextRadius;
        }, { passive: false });
    }

    _startLoop() {
        const step = () => {
            this._rafId = requestAnimationFrame(step);
            if (!this.ready || !this.renderer || !this.scene || !this.camera) return;

            const damp = 0.14;
            const o = this.orbit;
            o.theta += (o.targetTheta - o.theta) * damp;
            o.phi   += (o.targetPhi - o.phi) * damp;
            o.radius += (o.targetRadius - o.radius) * damp;
            o.target.lerp(o.targetCenter, damp);

            // 动态调整近裁剪面：微距贴近光阑/镜片边缘时不裁切，拉远时保持深度缓冲精度
            const desiredNear = Math.max(0.0005, Math.min(0.004, o.radius * 0.04));
            if (Math.abs(desiredNear - this._lastNear) / this._lastNear > 0.15) {
                this.camera.near = desiredNear;
                this._lastNear = desiredNear;
                this.camera.updateProjectionMatrix();
            }

            const sinPhi = Math.sin(o.phi);
            let camY = o.target.y + o.radius * Math.cos(o.phi);
            const camX = o.target.x + o.radius * sinPhi * Math.sin(o.theta);
            const camZ = o.target.z + o.radius * sinPhi * Math.cos(o.theta);
            if (Math.abs(camX) < BENCH_METRICS.TABLE_W / 2 + 0.02 && Math.abs(camZ) < BENCH_METRICS.TABLE_D / 2 + 0.02) {
                camY = Math.max(BENCH_METRICS.TABLE_TOP_Y + 0.005, camY);
            }
            this.camera.position.set(camX, camY, camZ);
            this.camera.lookAt(o.target);

            this._stepLightTransition(performance.now());
            this._tickCallbacks.forEach(cb => cb());
            this.refreshLaptopDisplay(false);
            this.renderer.render(this.scene, this.camera);
        };
        step();
    }
}

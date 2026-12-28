import { BENCH_METRICS, mm } from '../../core/catalog.js';
import { createOpticalRail } from '../../engine/hardware/table.js';
import { createCageRelay } from '../../engine/hardware/cage.js';
import { createLabelSprite } from '../../engine/textures.js';
import { REFERENCE, ALL_ORDERS } from './engine.js';

export const STATIONS = [
    ['source', '1064 nm 光纤光源'], ['grid', '棋盘相位光栅'], ['l1', '平凸前镜'], ['mask', '四孔光阑'],
    ['l2', '平凸后镜'], ['ccd', 'FLIR IMX264']
];

export const PAPER_STATIONS = [STATIONS[0], STATIONS[2], STATIONS[1], ...STATIONS.slice(3)];

export class CageScene {
    constructor(stage, layout, detectorCanvas = null) {
        this.stage = stage;
        this.stations = layout.positions.map(mm);

        this.point = layout.point;
        this.names = (layout.paper ? PAPER_STATIONS : STATIONS).map(([id, label]) => {
            if (id === 'source') return [id, layout.point ? 'SM1FC 光纤点源' : layout.expanded ? 'F810FC 扩束输入' : 'F810FC 准直输入'];
            if (id === 'mask' && layout.open) return [id, '全开焦面'];
            return [id, label];
        });
        if (!stage.ready) return;
        const T = window.THREE;
        const { Y_AXIS } = BENCH_METRICS;
        const root = stage.experimentRoot;
        this.rail = createOpticalRail();
        root.add(this.rail.group);
        const railMinX = Math.max(-BENCH_METRICS.TABLE_W / 2 + mm(35), mm(layout.rails.start) - mm(45));
        const railMaxX = Math.min(BENCH_METRICS.TABLE_W / 2 - mm(35), mm(Math.max(layout.rails.end, layout.positions[5] + 45)) + mm(45));
        this.rail.updateSpan(railMinX, railMaxX);

        this.assembly = createCageRelay(REFERENCE, layout, { detectorCanvas, mountMode: 'rail' });
        root.add(this.assembly.root);
        this.labels = new T.Group();
        this.rays = new T.Group();
        this.beams = new T.Group();
        this.dots = new T.Group();
        root.add(this.labels, this.rays, this.beams, this.dots);
        this.names.forEach(([, name], i) => {
            const sprite = createLabelSprite(name, '#5adadc');
            sprite.position.set(this.stations[i], Y_AXIS + mm(layout.point ? [48, 48, 42, 72, 102, 42][i] : i % 2 ? 66 : 40), 0);
            this.labels.add(sprite);
        });

        // 每个级次按光栅、焦面、后镜和出瞳像四处的主光线高度连接。
        const { diameter, gap, L, f2, shear, pupil, pitch } = layout;
        const r = diameter / 2, h = pitch / 2, shift = h * gap / L;
        const split = layout.paper ? 2 : 1;
        const radii = [layout.point ? 0 : r, r, layout.paper ? r * gap / L : r, 0, pupil / 2, pupil / 2].map(mm);
        const offsets = (layout.paper
            ? [0, 0, 0, h, h * (1 + f2 / gap), shear / 2]
            : [0, 0, shift, h, h + (h - shift) * f2 / L, -shear / 2]).map(mm);
        const dotGeo = new T.SphereGeometry(mm(0.38), 8, 6);
        const tracks = [];
        ALL_ORDERS.forEach(([p, q], index) => {
            const color = [0x56ffea, 0xffbc72, 0x7acfff, 0xf699ee][index] ?? 0x84a4ba;
            const dotMat = new T.MeshBasicMaterial({ color });
            const line = new T.LineBasicMaterial({ color, transparent: true, opacity: index < 4 ? 1 : 0.35 });
            const glow = new T.MeshBasicMaterial({
                color, transparent: true, opacity: index < 4 ? 0.19 : 0.025,
                depthWrite: false, side: T.DoubleSide
            });
            const centers = this.stations.map((x, j) => new T.Vector3(x, Y_AXIS + q * offsets[j], p * offsets[j]));
            for (let j = index ? split : 0; j < (index >= 4 && !layout.open ? 3 : 5); j++) {
                const a = centers[j], b = centers[j + 1];
                const direction = b.clone().sub(a);
                const beam = new T.Mesh(new T.CylinderGeometry(radii[j + 1], radii[j], direction.length(), 32, 1, true), glow);
                beam.position.lerpVectors(a, b, 0.5);
                beam.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize());
                this.beams.add(beam);
                const sign = j < 3 ? 1 : -1;
                for (const side of [-sign, sign]) {
                    const start = a.clone(), end = b.clone();
                    start.y += side * radii[j];
                    end.y += side * radii[j + 1];
                    this.rays.add(new T.Line(new T.BufferGeometry().setFromPoints([start, end]), line));
                }
                const dot = new T.Mesh(dotGeo, dotMat);
                this.dots.add(dot);
                tracks.push({ dot, a, b });
                for (const obj of [beam, dot, ...this.rays.children.slice(-2)]) obj.userData.order = j < split ? -1 : index;
            }
        });
        this.stop = stage.onTick(() => {
            if (!this.dots.visible) return;
            const phase = performance.now() * 0.001 % 1;
            for (let i = 0; i < tracks.length; i++) {
                const { dot, a, b } = tracks[i];
                dot.position.lerpVectors(a, b, phase);
            }
        });
    }

    updateDetectorTexture() {
        if (this.assembly && this.assembly.detectorTex) {
            this.assembly.detectorTex.needsUpdate = true;
        }
    }

    select(order) {
        if (!this.assembly) return;
        for (const group of [this.rays, this.beams, this.dots]) {
            for (const item of group.children) {
                const k = item.userData.order;
                item.visible = order < 0 || k < 0 || k === order;
            }
        }
    }

    sync(prefs) {
        if (!this.assembly) return;
        this.labels.visible = prefs.showLabels;
        this.rays.visible = prefs.showRays;
        this.beams.visible = prefs.showBeamGlow;
        this.dots.visible = prefs.showRays && prefs.animate;
    }

    focus(key) {
        if (!this.assembly) return;
        const i = this.names.findIndex(([id]) => id === key);
        const close = i >= 0;
        this.labels.children.forEach((sprite, j) => {
            sprite.visible = !close || i === j;
            sprite.scale.set(mm(close ? 42 : this.point ? 83 : 54), mm(close ? 10.5 : this.point ? 20.75 : 13.5), 1);
        });
        const side = key === 'side';
        const top = key === 'top';
        this.stage.setCameraTarget({
            theta: close ? (i < 2 ? 1.02 : -1.02) : top || side ? 0 : 0.45,
            phi: side ? Math.PI / 2 : top ? 0.08 : close ? 1.29 : 1.23,
            radius: key === 'ccd' ? 0.18 : close ? 0.14 : this.point ? 0.94 : 0.6,
            center: [close ? this.stations[i] : side ? (this.stations[0] + this.stations[5]) / 2 : mm(this.point ? 0 : 60), BENCH_METRICS.Y_AXIS - mm(close ? 12 : this.point ? 82 : 54), 0]
        });
    }

    destroy() {
        this.stop?.();
        this.stage.clearExperimentRoot();
    }
}

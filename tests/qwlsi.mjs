import assert from 'node:assert/strict';
import { REFERENCE, paperLayout, relayLayout, spotIntensity, interferogram, ALL_ORDERS, ORDERS, subapertureImages, calibrationFrame, measureShear } from '../src/experiments/qwlsi/engine.js';

function near(value, expected, tol = 0.005) {
    assert.ok(Math.abs(value - expected) < tol, `${value} / ${expected}`);
}

for (const expanded of [false, true]) {
    const layout = relayLayout(expanded);
    const { positions, gap, pupil, shear, samples, holeUm, L, lambda } = layout;
    const expected = [-33.835, 0, 101.65, 137.22, 185.23];
    const half = REFERENCE.cage.thickness / 2;
    expected.forEach((x, i) => {
        near(positions[i + 1], x);
        assert.ok(x - half > layout.rails.start && x + half < layout.rails.end);
        if (i) assert.ok(x - expected[i - 1] > 2 * half);
    });
    assert.equal(positions[0], -100);
    near(gap, 33.835, 0.0005);
    near(samples, 3.651);
    near(layout.pitch, 3.004, 0.0005);
    near(pupil, expanded ? 5.249 : 3.499, 0.0005);
    near(shear, 0.350, 0.0005);
    near(layout.ratio * 100, expanded ? 6.7 : 10, 0.05);
    assert.equal(holeUm, 300);
    assert.equal(spotIntensity(0, layout), 1);
    assert.equal(spotIntensity(0.2, layout), 0);
    const dr = holeUm / 2000 / 1000;
    let energy = 0;
    for (let i = 0; i < 1000; i++) {
        const r = (i + 0.5) * dr;
        energy += spotIntensity(r, layout) * r * dr;
    }
    const encircled = energy * (Math.PI * layout.diameter / (lambda * L)) ** 2 / 2;
    assert.ok(encircled > 0.98 && encircled <= 1, `encircled ${encircled}`);
    const frame = interferogram(layout, -1, 193);
    const center = 96 * 194;
    near(frame[center], 1);
    for (const stride of [1, 193]) {
        near(frame[center + stride * 11], 1);
        near(frame[center + stride * 5], Math.cos(Math.PI * 5 / samples) ** 2);
    }
    for (const [order, [p, q]] of ORDERS.entries()) {
        const single = interferogram(layout, order, 1792);
        let x = 0, y = 0, count = 0;
        single.forEach((v, i) => {
            if (!v) return;
            x += i % 1792 - 895.5;
            y += 895.5 - Math.floor(i / 1792);
            count++;
        });
        near(x / count * 0.00345, -p * shear / 2, 0.0001);
        near(y / count * 0.00345, -q * shear / 2, 0.0001);
    }
}
console.log('QWLSI geometry, Airy energy, fringe sampling and order centroids OK');

for (const point of [false, true]) {
    const model = paperLayout(point);
    const positions = point ? [-300, 0, 119.91, 153.75, 189.31, 233.11]
        : [-100, 0, 67.82, 101.65, 137.22, 185.23];
    model.positions.forEach((x, i) => {
        near(x, positions[i]);
        if (!i) return;
        assert.ok(x - 6.35 > model.rails.start && x + 6.35 < model.rails.end);
        assert.ok(x - model.positions[i - 1] > 12.7);
    });
    near(model.lambda, 0.001064, 1e-10);
    near(model.gap, 33.835, 0.0005);
    near(model.pitch, 1);
    near(model.fringeUm, 37.84);
    near(model.samples, 10.97);
    near(model.image, point ? 43.80 : 48.01);
    near(model.shear, point ? 0.820 : 0.701, 0.0005);
    near(model.pupil, point ? 2.313 : 3.499, 0.0005);
    near(model.ratio * 100, point ? 35.4 : 20, 0.05);
    assert.equal(model.holeUm, 300);
    assert.equal(spotIntensity(0.2, model), 0);
    const frame = interferogram(model, -1, 193);
    near(frame[96 * 194 + 11], 1);
    const a = interferogram(model, 0, 1536);
    let x = 0, y = 0, count = 0;
    a.forEach((v, i) => {
        if (!v) return;
        x += i % 1536 - 767.5;
        y += 767.5 - Math.floor(i / 1536);
        count++;
    });
    near(x / count * 0.00345, -model.shear / 2, 0.0001);
    near(y / count * 0.00345, model.shear / 2, 0.0001);
}
console.log('1064 nm point and collimated designs OK');

assert.equal(new Set(ALL_ORDERS.map(pair => pair.join(','))).size, 16);
for (const layout of [paperLayout(true), paperLayout(false), relayLayout(), relayLayout(true)]) {
    const open = { ...layout, open: true };
    const filtered = interferogram(layout, -1, 193);
    const full = interferogram(open, -1, 193);
    assert.ok(full.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
    assert.ok(full.some((v, i) => Math.abs(v - filtered[i]) > 0.01));
    assert.deepEqual(interferogram(open, 0, 193), interferogram(layout, 0, 193));
}
console.log('Four-hole and open focal plane OK');
for (const layout of [relayLayout(), relayLayout(true), paperLayout(false), paperLayout(true)]) {
    const { start, end, segments } = layout.rails;
    assert.ok(start < layout.positions[0] - 12.7);
    assert.ok(end > layout.positions[5] + 6.35);
    near(end - start, segments.reduce((a, b) => a + b, 0));
    assert.ok(start >= -750 && end <= 750);
}
console.log('Continuous cage coverage OK');

for (const layout of [paperLayout(true), paperLayout(false), relayLayout()]) {
    const images = subapertureImages(layout);
    near(images[1].x - images[0].x, layout.direction * layout.shear, 1e-10);
    near(images[0].y - images[2].y, layout.direction * layout.shear, 1e-10);
    near(images[0].radius * 2, Math.abs(layout.M) * 0.30, 1e-10);
    const frame = calibrationFrame(layout, -1, 1792);
    assert.ok(frame.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
    assert.ok(frame.some(v => v === 1));
    const single = calibrationFrame(layout, 0, 1792);
    assert.ok(single.reduce((a, b) => a + b, 0) < frame.reduce((a, b) => a + b, 0));
    const measured = measureShear(frame, 1792, layout.pixelUm);
    near(measured.mm, layout.shear, layout.pixelUm / 1000);
    assert.equal(measureShear(single, 1792, layout.pixelUm), null);
}
console.log('Subaperture calibration OK');

for (const focal of [60, 75, 100]) for (const point of [false, true]) {
    const layout = paperLayout(point, focal);
    near(layout.f1, focal, 1e-10);
    if (point) {
        near(layout.positions[0], -2 * focal, 1e-10);
        near(layout.L, 2 * focal, 1e-10);
    }
    near(layout.gap, 33.835, 0.0005);
    const { start, end, brace, segments } = layout.rails;
    assert.ok(start < layout.positions[0] - 12.7 && end > layout.positions[5] + 12.7);
    assert.ok(layout.positions.every(x => Math.abs(x - brace) >= 20));
    near(end - start, segments[0] + segments[1], 1e-10);
    assert.ok(start >= -750 && end <= 750);
    assert.ok(Number.isFinite(layout.shear) && layout.shear > 0);
    assert.ok(calibrationFrame(layout, -1, 768).every(Number.isFinite));
}
console.log('Front focal presets OK');

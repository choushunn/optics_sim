/**
 * Edmund Optics TECHSPEC® 标准公制支承组件库 (1:1 SI 米制)
 * - CL5 压板 + M6 螺栓
 * - 两片式侧夹燕尾导轨滑块 (#54-404 风格，50.8 × 60 × 12.7mm，无损侧压夹块 + 滚花手拧螺钉)
 * - TECHSPEC® 3 点接触公制接杆座 (Ø25.4mm) + #58-992 限位环 + #4669 系列 Ø12.7mm 不锈钢接杆
 */
import { BENCH_METRICS, mm } from '../../core/catalog.js';

export function createStandardTableClamp(xPos, zPos, rotY) {
    const THREE = window.THREE;
    const { TABLE_TOP_Y } = BENCH_METRICS;
    const g = new THREE.Group();
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x181d26, metalness: 0.65, roughness: 0.34 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.18 });

    const clampBody = new THREE.Mesh(new THREE.BoxGeometry(mm(16), mm(7), mm(30)), blackMat);
    clampBody.position.set(0, TABLE_TOP_Y + mm(6.5), 0);
    g.add(clampBody);

    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.0), mm(3.0), mm(11), 12), steelMat);
    bolt.position.set(0, TABLE_TOP_Y + mm(10.5), mm(5));
    g.add(bolt);

    g.position.set(xPos, 0, zPos);
    g.rotation.y = rotY;
    return g;
}

export function createRailPostAssembly(mountBottomY) {
    const THREE = window.THREE;
    const { RAIL_TOP_Y } = BENCH_METRICS;
    const group = new THREE.Group();

    const blackAnodized = new THREE.MeshStandardMaterial({ color: 0x141820, metalness: 0.62, roughness: 0.34 });
    const darkClampMat  = new THREE.MeshStandardMaterial({ color: 0x222936, metalness: 0.72, roughness: 0.30 });
    const stainlessMat  = new THREE.MeshStandardMaterial({ color: 0xe5ebf2, metalness: 0.94, roughness: 0.15 });
    const knurlMat      = new THREE.MeshStandardMaterial({ color: 0xd1dae6, metalness: 0.88, roughness: 0.26 });
    const eoAccentMat   = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.65, roughness: 0.30 });

    // 1. Edmund Optics 两片式侧夹燕尾导轨滑块 (宽 38mm × 跨度 56mm × 高 12mm，带独立侧压爪与滚花旋钮)
    const carrierMain = new THREE.Mesh(new THREE.BoxGeometry(mm(38), mm(10), mm(54)), blackAnodized);
    carrierMain.position.y = RAIL_TOP_Y + mm(1.0);
    group.add(carrierMain);

    const sideJaw = new THREE.Mesh(new THREE.BoxGeometry(mm(36), mm(9), mm(9)), darkClampMat);
    sideJaw.position.set(0, RAIL_TOP_Y + mm(0.5), mm(30));
    group.add(sideJaw);

    const topPad = new THREE.Mesh(new THREE.BoxGeometry(mm(32), mm(3.5), mm(40)), darkClampMat);
    topPad.position.y = RAIL_TOP_Y + mm(7.5);
    group.add(topPad);

    const lockStem = new THREE.Mesh(new THREE.CylinderGeometry(mm(2.2), mm(2.2), mm(8), 12), stainlessMat);
    lockStem.rotation.x = Math.PI / 2;
    lockStem.position.set(0, RAIL_TOP_Y + mm(1.0), mm(36));
    group.add(lockStem);

    const lockKnob = new THREE.Mesh(new THREE.CylinderGeometry(mm(6.0), mm(6.0), mm(8), 24), knurlMat);
    lockKnob.rotation.x = Math.PI / 2;
    lockKnob.position.set(0, RAIL_TOP_Y + mm(1.0), mm(42));
    group.add(lockKnob);

    // 2. Edmund TECHSPEC® 3 点接触公制接杆座 (Ø25.4mm，顶部不锈钢耐磨环 + 激光刻度饰环)
    const carrierTopY = RAIL_TOP_Y + mm(9.25);
    const availH = Math.max(mm(24), mountBottomY - carrierTopY);
    const holderH = Math.min(mm(50.8), availH * 0.60); // 2" (50.8mm) 标准接杆座
    const holderY = carrierTopY + holderH / 2;

    const holder = new THREE.Mesh(new THREE.CylinderGeometry(mm(12.2), mm(12.7), holderH, 28), blackAnodized);
    holder.position.y = holderY;
    group.add(holder);

    // 底部定位法兰盘
    const baseFlange = new THREE.Mesh(new THREE.CylinderGeometry(mm(14.5), mm(14.5), mm(3.2), 28), darkClampMat);
    baseFlange.position.y = carrierTopY + mm(1.6);
    group.add(baseFlange);

    // 顶部不锈钢倒角套环 + Edmund 标志蓝细饰环
    const topSleeve = new THREE.Mesh(new THREE.CylinderGeometry(mm(10.8), mm(12.2), mm(3.0), 28), stainlessMat);
    topSleeve.position.y = holderY + holderH / 2 + mm(1.5);
    group.add(topSleeve);

    const eoBand = new THREE.Mesh(new THREE.TorusGeometry(mm(12.35), mm(0.55), 8, 32), eoAccentMat);
    eoBand.rotation.x = Math.PI / 2;
    eoBand.position.y = holderY + holderH * 0.34;
    group.add(eoBand);

    // 侧面不锈钢滚花锁紧手拧螺钉
    const thumbStem = new THREE.Mesh(new THREE.CylinderGeometry(mm(2.2), mm(2.2), mm(8), 12), stainlessMat);
    thumbStem.rotation.x = Math.PI / 2;
    thumbStem.position.set(0, holderY + holderH * 0.16, mm(15.5));
    group.add(thumbStem);

    const thumbHead = new THREE.Mesh(new THREE.CylinderGeometry(mm(5.5), mm(5.5), mm(6.5), 24), knurlMat);
    thumbHead.rotation.x = Math.PI / 2;
    thumbHead.position.set(0, holderY + holderH * 0.16, mm(21.0));
    group.add(thumbHead);

    // 3. Edmund #58-992 高度记忆限位环 + Family #4669 Ø12.7mm 抛光不锈钢接杆
    const postStart = holderY + holderH / 2 + mm(1.5);
    const postH = Math.max(mm(8), mountBottomY - postStart + mm(2));

    if (postH > mm(10)) {
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(mm(9.5), mm(9.5), mm(6.0), 24), darkClampMat);
        collar.position.y = postStart + mm(4.2);
        group.add(collar);
    }

    const post = new THREE.Mesh(new THREE.CylinderGeometry(mm(6.35), mm(6.35), postH, 28), stainlessMat);
    post.position.y = postStart + postH / 2;
    group.add(post);

    if (postH > mm(14)) {
        const crossHole = new THREE.Mesh(
            new THREE.CylinderGeometry(mm(1.8), mm(1.8), mm(13.2), 12),
            new THREE.MeshBasicMaterial({ color: 0x090d16 })
        );
        crossHole.rotation.x = Math.PI / 2;
        crossHole.position.y = mountBottomY - mm(6.5);
        group.add(crossHole);
    }

    return group;
}

import { REFERENCE as ref } from './engine.js';
import { STATIONS, PAPER_STATIONS } from './scene-3d.js';

function panel(id, title, body, floating = false) {
    return `<section id="${id}" class="ios-window ${floating ? 'is-hidden' : ''}" aria-label="${title}">
        <div class="ios-win-header" data-drag-handle="${id}">
            <div class="ios-win-title">${title}</div>
            <div class="flex gap-1.5" data-no-drag>
                ${id === 'win-planes' ? '<button class="ios-icon-btn" data-expand-win="win-planes" title="放大或还原">⤢</button>' : ''}
                <button class="ios-icon-btn" data-collapse-win="${id}" title="收起">−</button>
                <button class="ios-icon-btn" data-close-win="${id}" title="关闭">×</button>
            </div>
        </div>
        <div class="ios-win-body text-[12px] leading-relaxed text-white/80">${body}</div>
    </section>`;
}

function choices(key, labels) {
    return `<div class="ios-segmented mb-3" style="grid-template-columns:repeat(${labels.length},1fr)">${labels.map(([value, label]) =>
        `<button class="ios-seg-btn" data-${key}="${value}">${label}</button>`).join('')}</div>`;
}

export function buildRelayMarkup(paper = true) {
    const planes = [
        ['input', '<span id="qw-input-title">焦面光斑 · 光阑前</span>', ''],
        ['focus', '焦面光斑 · 光阑后', '<span id="qw-hole"></span>'],
        ['ccd', 'CCD 全景', '6.182 mm'],
        ['detail', '<span id="qw-detail-title"></span>', '<span id="qw-span"></span>']
    ];
    const observations = `<div class="qw-planes">
        ${planes.map(([key, name, span]) => `<div class="min-w-0">
            <div class="flex justify-between mb-1.5">${name}<span class="text-white/50">${span}</span></div>
            <div class="plane-frame" data-qw-pane="${key}"><canvas tabindex="0" aria-label="${key === 'detail' ? '拖动放大图，滚轮缩放，双击回中' : '点击或拖动选择放大位置，方向键移动'}" class="w-full h-full" width="512" height="512" id="qw-${key}"></canvas>${key === 'detail' ? '<div class="qw-scalebar" id="qw-scalebar"><span></span><i></i></div><div class="qw-hud-chip" id="qw-coords"></div>' : '<span class="qw-region" hidden></span>'}</div>
        </div>`).join('')}
    </div>`;
    const controls = `
        <div class="ios-section-label">光路布局 · 1064 nm（清单匹配主光路）</div>
        ${choices('scheme', [[1, '出瞳共轭成像'], [0, '光栅前置 · 理论对比']])}
        ${paper ? '<div class="ios-section-label">前镜有效焦距 · 1064 nm 理想模型</div>' +
            choices('front', [[60, '60'], [75, '75'], [100, '100'], [0, '原清单']]) : ''}
        <div class="ios-section-label">入射光</div>
        ${paper ? choices('point', [[0, '准直光 · 共焦 f₁+f₂'], [1, '−300 mm 点光源']]) :
            choices('mode', [[0, '准直光 Ø10 mm'], [1, '扩束 Ø15 mm']])}
        <div class="ios-section-label">焦面光阑</div>
        ${choices('open', [[0, '四孔选级'], [1, '移除光阑']])}
        <div class="ios-section-label">出瞳观测</div>
        ${choices('calibration', [[0, '干涉'], [1, '子孔径标定']])}
        <div class="ios-section-label">级次检查 · A–D 单束</div>
        ${choices('order', [[-1, '全部'], [0, 'A'], [1, 'B'], [2, 'C'], [3, 'D']])}
        ${choices('pattern', [[0, '光阑前后'], [1, '棋盘相位']])}
        <div class="ios-section-label flex items-center justify-between">
            <span>局部放大 · 拖动选区</span>
            <span class="flex items-center gap-2">
                <button class="px-1.5 py-0.5 rounded bg-white/10 text-white/75 hover:text-white transition" data-follow="toggle" aria-pressed="false">跟随光标</button>
                <button class="text-[#5eead4]" data-recenter>回中</button>
            </span>
        </div>
        ${choices('zoom', [[3.5, '3.5×'], [7, '7×'], [14, '14×'], [28, '28×'], [56, '56×']])}
        <div class="ios-group px-3 py-2 mb-3 flex items-center gap-2.5">
            <span class="text-[11px] text-white/60 shrink-0">倍率</span>
            <input type="range" id="qw-zoom-slider" class="ios-slider flex-1" min="2" max="56" step="0.5" value="14" aria-label="局部放大倍率">
            <span class="font-mono-num text-[11px] text-[#5eead4] w-10 text-right shrink-0" id="qw-zoom-val">14×</span>
        </div>
        <div class="ios-group p-3 space-y-1 mb-3 font-mono-num" id="qw-results"></div>
        <div class="ios-section-label">相对前镜 / mm · 点击聚焦</div>
        <div class="ios-group">
        ${(paper ? PAPER_STATIONS : STATIONS).map(([key, name], i) => `<button data-focus="${key}"
            class="flex items-center w-full gap-3 px-3 py-2 hover:bg-white/10">
            <span class="text-[#5eead4]">0${i + 1}</span>
            <span class="flex-1 text-left">${name}</span>
            <span class="font-mono-num text-white/65" data-position="${i}"></span> ›
        </button>`).join('')}</div>`;

    const bom = [
        ['source', `Thorlabs ${ref.source.benchtop} + ${paper ? ref.source.pointAdapter : ref.source.collimator}`, paper ? `1064 nm 光纤耦合激光 (${ref.source.powerMw} mW · ${ref.source.safetyClass}) · ${ref.source.fiber} 单模光纤 (MFD ${ref.source.mfdUm} μm, NA ${ref.source.na}) 接入 SM1FC 笼式法兰` : `1064 nm 光纤激光 (${ref.source.powerMw} mW · ${ref.source.safetyClass}) + ${ref.source.collimator} 光纤准直器`],
        ['grid', `麓邦 ${ref.grating.part} · ¥${ref.grating.price}`, `LCP / N-BK7 · Ø25.4 × 3.2 mm · 单侧切边 1.5 mm · 通光 15 × 15 mm · 像元 36×36 μm（P=72 μm）· 货期 ${ref.grating.leadTime}`],
        ['l1', `麓邦 ${ref.l1.part} · ¥${ref.l1.price}`, `N-BK7 · Ø25.4 mm · f 100.0 mm（BFL 97.3 mm @ 587.6 nm）· R 51.50 · CT 3.59 / ET 2.0 mm · AR 700–1100 nm · 预装 SM1 套筒 · 货期 ${ref.l1.leadTime}`],
        ['mask', '定做四孔光阑 · 2×2 正方形阵列', paper ? '4 × Ø0.30 mm 圆孔 · 相邻中心距 1.00 mm（±0.50, ±0.50 mm）· 清单原文 1024 nm 遮光，按 1064 nm 核算' : '清单孔距 1.00 mm 不适配光栅前置方案（需 3.004 mm）；本图仅作 Ø0.30 mm 理论对比'],
        ['l2', `麓邦 ${ref.l2.part} · ¥${ref.l2.price}`, `N-BK7 · Ø25.4 mm · f 35.0 mm（BFL 30.1 mm @ 587.6 nm）· R 18.02 · CT 7.23 / ET 2.0 mm · AR 700–1100 nm · 预装 SM1 套筒 · 货期 ${ref.l2.leadTime}`],
        ['ccd', `${ref.ccd.vendor} ${ref.ccd.part}`, `${ref.ccd.sensor} 全局快门 CMOS · 2448 × 2048 · 3.45 μm (8.45 × 7.07 mm) · 29×29×30 mm 机身 · ${ref.ccd.mount}`],
        ['iso', 'Thorlabs <span id="qw-plates"></span>', `<span id="qw-rods"></span> · SM1 / M4 · 30 mm 孔距 · 麓邦清单折后合计 ¥${ref.listTotalCny}.00（不含定做光阑与相机）`]
    ].sort(([a], [b]) => {
        const rank = key => key === "iso" ? 6 : (paper ? PAPER_STATIONS : STATIONS).findIndex(([id]) => id === key);
        return rank(a) - rank(b);
    }).map(([key, title, desc]) => `<div class="flex gap-3 py-2 border-b border-white/10 items-center" data-bom-key="${key}">
        <div class="flex-1"><div data-bom-reference><strong class="text-white">${title}</strong><p class="text-white/60">${desc}</p></div>
        ${key === 'l1' ? '<div data-bom-preset hidden><strong class="text-white" data-front-title></strong><p class="text-white/60">理想薄透镜 · 实际型号、孔径与镀膜待核实 · 镜架为示意</p></div>' : ''}</div>
        <button data-focus="${key}" class="ios-bar-btn">聚焦</button>
    </div>`).join('');
    const theory = `<div class="space-y-3">
        <p>本系统按标准光机器件与麓邦商城清单构建：光源采用 <code>Thorlabs S1FC1064</code> 1064 nm 光纤耦合激光器（1.5 mW Class 3R）经 <code>P3-980A-FC</code> 单模光纤接入 <code>SM1FC</code>（点光源）/ <code>F810FC-1064</code>（准直）；中继采用麓邦 <code>MCX10613-B</code>（f=100.0 mm）、<code>MCX10608-B</code>（f=35.0 mm）、<code>LCCG25-1064-36</code>（36×36 μm 棋盘相栅）及定做四孔光阑（4 × Ø0.30 mm，间距 1.00 mm）；像面探测器采用标准 <code>Teledyne FLIR Blackfly S BFS-U3-50S5M-C</code>（Sony IMX264，2448×2048，3.45 μm）经 <code>Thorlabs SM1A9</code> 接入笼式系统。</p>
        <p>按 N-BK7 1064 nm 色散计算：f₁ ≈ 101.65 mm（厚透镜 BFL₁ ≈ 99.27 mm）、f₂ ≈ 35.57 mm（BFL₂ ≈ 30.77 mm）。清单原文光阑标注“1024 nm 遮光”，实际系统工作波长为 1064 nm，定制前需与加工商确认遮光波段。</p>
        <p>棋盘相邻格相差 π（周期 P = 72 μm）。A–D 从左上到右下对应 (−1,+1)、(+1,+1)、(−1,−1)、(+1,−1)。${paper ? '「出瞳共轭成像」完全匹配采购清单的 1.00 mm 四孔中心距：1064 nm 光经前镜会聚后再经光栅分光，光栅距焦面 l = pP/(2λ) ≈ 33.835 mm，四孔位于 (±0.50, ±0.50) mm。' : '「光栅前置」为理论对比：平行入射时焦面一级间距 p = 2λf₁/P ≈ 3.004 mm，清单采购的 1.00 mm 光阑不直接兼容。'}光阑距后镜 f₂。</p>
        <p>由于定做光阑孔径为 Ø0.30 mm（半径 150 μm，占 1.00 mm 孔距的 30%），远大于单束 Airy 焦斑，因此 ±1 级目标斑几乎无损通过、装调容差宽松；同时相邻 ±3 级距最近孔心仍有 1.00 mm，仍被有效遮挡。</p>
        <p>L 为前镜至光阑距离。M = −f₂/L，双向剪切 ${paper ? 's = 2λf₂(1−l/L)/P' : 's = 2λd|M|/P'}，轴向条纹周期 T = λf₂/p。探测面按理想棋盘级次系数对移位圆瞳相干叠加，全景按 8 × 8 像元平均，局部放大保留原生像元采样。</p>
        <p>实测标定时，在前镜出瞳引入小孔，沿行列测子孔像质心距并乘像元尺寸。单帧复原需提取二维傅里叶双向侧带、移频、逆变换，在共同有效区展开相位并乘 λ/(2π) 得到光程差（nm）。</p>
        <p>朱文华等论文图 2 使用点源经被测透镜形成球面波。图 4 的 Ø0.30 mm 子孔径置于被测出瞳，和焦面四孔选级光阑独立。标定视图采用出瞳共轭面的几何成像近似，忽略衍射和像差；相邻子孔径像的行列质心距为剪切量。</p>
        <p>60、75、100 mm 为 1064 nm 下的理想前镜有效焦距。点源模式取 2f₁，准直模式取无穷远物距。原清单选项保留原镜片色散与 300 mm 点源距离。预设镜片以平面示意，实际镜片型号、主平面与像差需另行核对。</p>
    </div>`;

    return `<header class="fixed flex">
        <div class="ios-pill flex items-center gap-3 px-3 h-10 text-xs whitespace-nowrap overflow-hidden">
            <div id="exp-switcher-slot"></div><span class="text-[#5eead4]" id="qw-wavelength">1064 nm</span>笼式光路
        </div>
    </header>
    ${panel('win-planes', '几何级次近似 · 点击选区，拖动平移，滚轮缩放', observations)}
    ${panel('win-controls', '四波剪切光路', controls)}
    ${panel('win-bom', '器件与设计参数', bom, true)}
    ${panel('win-theory', '横向剪切原理', theory, true)}
    <div id="camera-dock" class="ios-pill px-1.5 h-10 flex items-center gap-0.5">
        ${[['iso', '等轴测'], ['side', '侧视'], ['top', '俯视'], ['source', '光源'], ['grid', '棋盘光栅'], ['mask', '四孔'], ['ccd', 'CCD']]
            .map(([id, label]) => `<button class="ios-bar-btn" data-cam="${id}">${label}</button>`).join('')}
    </div>`;
}

/**
 * 标准光学测试靶图案生成器 (Optical Test Targets)
 * 可供 4F 空间滤波、菲涅尔衍射、相干成像等多个实验复用
 */

export const TEST_PATTERNS = Object.freeze([
    { id: 'grid',        label: '正交网格' },
    { id: 'striped4f',   label: '条纹 4F' },
    { id: 'letterF',     label: '字母 F' },
    { id: 'rings',       label: '同心圆' },
    { id: 'diagGrating', label: '斜交光栅' },
    { id: 'dots',        label: '微孔点阵' }
]);

export const PATTERN_NAME_MAP = Object.freeze(
    Object.fromEntries([
        ...TEST_PATTERNS.map(p => [p.id, p.label]),
        ['upload', '自定义']
    ])
);

/**
 * 将预设光学测试靶绘制到目标 Float32Array (取值 [0, 1])
 */
export function fillTestPattern(type, size, outBuffer) {
    const tmp = document.createElement('canvas');
    tmp.width = size;
    tmp.height = size;
    const ctx = tmp.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, size, size);

    if (type === 'grid') {
        ctx.fillStyle = '#ffffff';
        for (let i = 4; i < size; i += 10) {
            ctx.fillRect(i, 6, 2, size - 12);
            ctx.fillRect(6, i, size - 12, 2);
        }
    } else if (type === 'striped4f') {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 58px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('4F', size / 2, size / 2 + 2);
        const img = ctx.getImageData(0, 0, size, size);
        for (let y = 0; y < size; y++) {
            const stripe = 0.5 + 0.5 * Math.sin((y / size) * Math.PI * 2 * 22);
            for (let x = 0; x < size; x++) {
                const p = (y * size + x) * 4;
                const v = Math.min(1, (img.data[p] / 255) * 0.65 + stripe * 0.35);
                img.data[p] = img.data[p + 1] = img.data[p + 2] = Math.round(v * 255);
            }
        }
        ctx.putImageData(img, 0, 0);
    } else if (type === 'letterF') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(36, 22, 16, 84);
        ctx.fillRect(36, 22, 54, 16);
        ctx.fillRect(36, 56, 40, 14);
        ctx.beginPath();
        ctx.arc(88, 92, 6, 0, Math.PI * 2);
        ctx.fill();
    } else if (type === 'rings') {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.2;
        for (let r = 10; r <= 54; r += 11) {
            ctx.beginPath();
            ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
            ctx.stroke();
        }
    } else if (type === 'diagGrating') {
        const img = ctx.getImageData(0, 0, size, size);
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const dx = x - size / 2;
                const dy = y - size / 2;
                const mask = (dx * dx + dy * dy <= 56 * 56) ? 1 : 0;
                const g1 = 0.5 + 0.5 * Math.cos((dx + dy) * 0.42);
                const g2 = 0.5 + 0.5 * Math.cos((dx - dy) * 0.42);
                const v = mask * (g1 * 0.5 + g2 * 0.5);
                const p = (y * size + x) * 4;
                img.data[p] = img.data[p + 1] = img.data[p + 2] = Math.round(v * 255);
                img.data[p + 3] = 255;
            }
        }
        ctx.putImageData(img, 0, 0);
    } else if (type === 'dots') {
        ctx.fillStyle = '#ffffff';
        for (let y = 12; y < size - 8; y += 14) {
            for (let x = 12; x < size - 8; x += 14) {
                ctx.beginPath();
                ctx.arc(x, y, 2.8, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    rgbaToGrayFloat(ctx.getImageData(0, 0, size, size).data, outBuffer);
}

/**
 * 将 RGBA 像素数据按亮度权重转换为 [0, 1] 浮点数组
 */
export function rgbaToGrayFloat(rgba, outBuffer) {
    const n = outBuffer.length;
    for (let i = 0; i < n; i++) {
        const p = i * 4;
        outBuffer[i] = (0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]) / 255;
    }
}

/**
 * 读取用户上传的图片文件并居中适配到指定正方形灰度数组
 */
export function readImageFileToGray(file, size, outBuffer) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('图片读取失败'));
        reader.onload = e => {
            const img = new Image();
            img.onerror = () => reject(new Error('图片解码失败'));
            img.onload = () => {
                const tmp = document.createElement('canvas');
                tmp.width = size;
                tmp.height = size;
                const ctx = tmp.getContext('2d');
                ctx.fillStyle = '#000000';
                ctx.fillRect(0, 0, size, size);
                const scale = Math.min(size / img.width, size / img.height);
                const dw = img.width * scale;
                const dh = img.height * scale;
                ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
                rgbaToGrayFloat(ctx.getImageData(0, 0, size, size).data, outBuffer);
                resolve(file.name);
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}

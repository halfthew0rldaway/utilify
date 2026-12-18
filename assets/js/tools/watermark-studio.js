function stampWatermarkCanvas(canvas, img, opts) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const text = (opts.text || '').trim();
    if (!text) return;

    const scale = (opts.scale || 100) / 100;
    const basePx = Math.max(14, Math.round(Math.min(w, h) * 0.042 * scale));
    const opacity = Math.min(0.95, Math.max(0.05, (opts.opacity || 28) / 100));
    const color = opts.ink === 'dark' ? `rgba(20, 20, 19, ${opacity})` : `rgba(250, 248, 244, ${opacity})`;

    ctx.save();
    ctx.font = `600 ${basePx}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = color;
    ctx.shadowColor = opts.ink === 'dark' ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = Math.max(2, Math.round(basePx * 0.14));

    if (opts.layout === 'bottom-right') {
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        const inset = Math.max(16, Math.round(Math.min(w, h) * 0.035));
        ctx.fillText(text, w - inset, h - inset);
    } else if (opts.layout === 'center') {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.translate(w / 2, h / 2);
        ctx.rotate(-Math.PI / 10);
        ctx.fillText(text, 0, 0);
    } else {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const metrics = ctx.measureText(text);
        const stepX = Math.max(basePx * 5, Math.round(metrics.width * 1.55));
        const stepY = Math.max(basePx * 3.8, Math.round(basePx * 4.2));
        const diag = Math.hypot(w, h);
        ctx.translate(w / 2, h / 2);
        ctx.rotate(-Math.PI / 6);
        for (let y = -diag / 2; y <= diag / 2; y += stepY) {
            for (let x = -diag / 2; x <= diag / 2; x += stepX) {
                ctx.fillText(text, x, y);
            }
        }
    }
    ctx.restore();
}

document.addEventListener('DOMContentLoaded', () => {
    const textInput = document.getElementById('wm-text');
    const layoutSel = document.getElementById('wm-layout');
    const inkSel = document.getElementById('wm-ink');
    const opRange = document.getElementById('wm-opacity');
    const opVal = document.getElementById('wm-opacity-val');
    const sizeRange = document.getElementById('wm-size');
    const sizeVal = document.getElementById('wm-size-val');
    const downloadBtn = document.getElementById('wm-download-btn');
    const zipBtn = document.getElementById('wm-zip-btn');
    const dropzone = document.getElementById('wm-dropzone');
    const fileInput = document.getElementById('wm-file-input');
    const stage = document.getElementById('wm-stage');
    const previewLabel = document.getElementById('wm-preview-label');
    const queueCount = document.getElementById('wm-queue-count');
    const canvas = document.getElementById('wm-canvas');

    let items = [];

    function getOpts() {
        return {
            text: textInput.value,
            layout: layoutSel.value,
            ink: inkSel.value,
            opacity: parseInt(opRange.value, 10) || 28,
            scale: parseInt(sizeRange.value, 10) || 100
        };
    }

    function renderPreview() {
        if (!items.length) {
            stage.style.display = 'none';
            downloadBtn.disabled = true;
            zipBtn.disabled = true;
            return;
        }
        stage.style.display = '';
        previewLabel.textContent = `Preview: ${items[0].file.name}`;
        queueCount.textContent = `${items.length} ${items.length === 1 ? 'image' : 'images'} queued`;
        stampWatermarkCanvas(canvas, items[0].img, getOpts());
        downloadBtn.disabled = false;
        zipBtn.disabled = items.length === 0;
    }

    async function addFiles(fileList) {
        const valid = Array.from(fileList || []).filter(f => f.type.startsWith('image/'));
        for (const file of valid) {
            const url = URL.createObjectURL(file);
            try {
                const img = await new Promise((res, rej) => {
                    const el = new Image();
                    el.onload = () => res(el);
                    el.onerror = rej;
                    el.src = url;
                });
                URL.revokeObjectURL(url);
                items.push({ file, img });
            } catch {
                URL.revokeObjectURL(url);
            }
        }
        renderPreview();
    }

    [textInput, layoutSel, inkSel].forEach(el => el.addEventListener('input', renderPreview));
    opRange.addEventListener('input', () => { opVal.textContent = `${opRange.value}%`; renderPreview(); });
    sizeRange.addEventListener('input', () => { sizeVal.textContent = `${sizeRange.value}%`; renderPreview(); });

    downloadBtn.addEventListener('click', () => {
        if (!items.length) return;
        stampWatermarkCanvas(canvas, items[0].img, getOpts());
        canvas.toBlob(blob => {
            if (!blob) return;
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            const base = items[0].file.name.replace(/\.[^.]+$/, '');
            a.href = url;
            a.download = `${base}-watermarked.webp`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            Toast.show('Watermarked image downloaded');
        }, 'image/webp', 0.9);
    });

    zipBtn.addEventListener('click', async () => {
        if (!items.length || typeof UtilifyShared === 'undefined') return;
        zipBtn.disabled = true;
        try {
            const opts = getOpts();
            const entries = [];
            const off = document.createElement('canvas');
            for (const item of items) {
                stampWatermarkCanvas(off, item.img, opts);
                const blob = await new Promise(r => off.toBlob(r, 'image/webp', 0.9));
                const base = item.file.name.replace(/\.[^.]+$/, '');
                entries.push({ name: `${base}-watermarked.webp`, data: blob });
            }
            const zipBytes = await UtilifyShared.buildZip(entries);
            const url = URL.createObjectURL(new Blob([zipBytes], { type: 'application/zip' }));
            const a = document.createElement('a');
            a.href = url;
            a.download = `watermarked-${entries.length}-images.zip`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            Toast.show(`Exported ${entries.length} images as ZIP`);
        } finally {
            zipBtn.disabled = items.length === 0;
        }
    });

    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
    fileInput.addEventListener('change', () => { addFiles(fileInput.files); fileInput.value = ''; });
    dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('drag-over'); });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
    dropzone.addEventListener('drop', (e) => { e.preventDefault(); dropzone.classList.remove('drag-over'); addFiles(e.dataTransfer.files); });
    document.addEventListener('paste', (e) => {
        if (e.clipboardData?.files?.length) addFiles(e.clipboardData.files);
    });

    if (typeof UtilifyShared !== 'undefined') {
        UtilifyShared.consumeFile('watermark-studio').then(file => {
            if (file) { addFiles([file]); Toast.show(`Loaded ${file.name}`); }
        });
    }
});

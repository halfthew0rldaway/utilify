function optimizeSvgMarkup(rawSvg) {
    let svg = String(rawSvg || '').trim();
    if (!svg) return '';
    // Strip XML declaration, DOCTYPE, HTML comments, scripts, metadata, and editor namespaces
    svg = svg
        .replace(/<\?xml[\s\S]*?\?>/gi, '')
        .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<script\b[\s\S]*?<\/script>/gi, '')
        .replace(/<metadata\b[\s\S]*?<\/metadata>/gi, '')
        .replace(/<sodipodi:namedview\b[\s\S]*?(?:\/>|<\/sodipodi:namedview>)/gi, '')
        .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/\s+(?:xmlns:)?(?:inkscape|sodipodi|sketch):[a-zA-Z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*')/g, '')
        .replace(/\s+data-name\s*=\s*(?:"[^"]*"|'[^']*')/gi, '')
        .replace(/javascript:/gi, '')
        .replace(/\s{2,}/g, ' ')
        .replace(/>\s+</g, '><')
        .replace(/\s+\/>/g, '/>')
        .trim();
    return svg;
}

document.addEventListener('DOMContentLoaded', () => {
    const fileInput = document.getElementById('svg-file-input');
    const uploadBtn = document.getElementById('svg-upload-btn');
    const optimizeBtn = document.getElementById('svg-optimize-btn');
    const exampleBtn = document.getElementById('svg-example-btn');
    const clearBtn = document.getElementById('svg-clear-btn');
    const statsEl = document.getElementById('svg-stats');
    const scaleSelect = document.getElementById('svg-scale');
    const exportPngBtn = document.getElementById('svg-export-png');
    const downloadBtn = document.getElementById('svg-download-btn');
    const copyBtn = document.getElementById('svg-copy-btn');
    const inputEl = document.getElementById('svg-input');
    const outputEl = document.getElementById('svg-output');
    const previewImg = document.getElementById('svg-preview-img');
    const previewEmpty = document.getElementById('svg-preview-empty');

    let previewUrl = null;
    let fileName = 'optimized.svg';

    function run() {
        const raw = inputEl.value;
        if (!raw.trim()) {
            outputEl.value = '';
            statsEl.textContent = 'Ready';
            previewImg.style.display = 'none';
            previewEmpty.style.display = '';
            return;
        }
        const cleaned = optimizeSvgMarkup(raw);
        outputEl.value = cleaned;

        const origBytes = new TextEncoder().encode(raw).length;
        const outBytes = new TextEncoder().encode(cleaned).length;
        const saved = origBytes > 0 ? ((origBytes - outBytes) / origBytes) * 100 : 0;
        statsEl.textContent = `${origBytes} B → ${outBytes} B (-${Math.max(0, saved).toFixed(1)}%)`;

        if (previewUrl) URL.revokeObjectURL(previewUrl);
        if (cleaned.toLowerCase().includes('<svg')) {
            const blob = new Blob([cleaned], { type: 'image/svg+xml;charset=utf-8' });
            previewUrl = URL.createObjectURL(blob);
            previewImg.src = previewUrl;
            previewImg.style.display = '';
            previewEmpty.style.display = 'none';
        }
    }

    uploadBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
        const f = fileInput.files[0];
        if (!f) return;
        fileName = f.name;
        inputEl.value = await f.text();
        run();
        fileInput.value = '';
    });

    inputEl.addEventListener('input', run);
    optimizeBtn.addEventListener('click', run);
    exampleBtn.addEventListener('click', () => {
        inputEl.value = `<?xml version="1.0" encoding="UTF-8"?>\n<!-- Exported from Design Tool -->\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" data-name="Badge">\n  <metadata>Creator software metadata</metadata>\n  <rect x="10" y="10" width="140" height="140" rx="18" fill="#141413" />\n  <circle cx="80" cy="80" r="42" fill="#C83223" />\n  <circle cx="80" cy="80" r="16" fill="#F6F4EF" />\n</svg>`;
        run();
    });
    clearBtn.addEventListener('click', () => {
        const prev = inputEl.value;
        inputEl.value = '';
        run();
        if (prev) Toast.show('Cleared SVG', { actionLabel: 'Undo', onAction: () => { inputEl.value = prev; run(); } });
    });

    copyBtn.addEventListener('click', () => {
        if (!outputEl.value) { Toast.show('Nothing to copy'); return; }
        App.copyText(outputEl.value, 'Optimized SVG copied', copyBtn);
    });

    downloadBtn.addEventListener('click', () => {
        if (!outputEl.value) { Toast.show('Nothing to download'); return; }
        const url = URL.createObjectURL(new Blob([outputEl.value], { type: 'image/svg+xml;charset=utf-8' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName.replace(/\.svg$/i, '') + '.min.svg';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    exportPngBtn.addEventListener('click', () => {
        if (!previewUrl || !previewImg.naturalWidth) { Toast.show('Load a valid SVG first'); return; }
        const scale = parseInt(scaleSelect.value, 10) || 2;
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(previewImg.naturalWidth * scale));
        c.height = Math.max(1, Math.round(previewImg.naturalHeight * scale));
        c.getContext('2d').drawImage(previewImg, 0, 0, c.width, c.height);
        c.toBlob(blob => {
            if (!blob) return;
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${fileName.replace(/\.svg$/i, '')}@${scale}x.png`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            Toast.show(`Exported PNG @${scale}x`);
        }, 'image/png');
    });

    if (typeof UtilifyShared !== 'undefined') {
        UtilifyShared.consumeFile('svg-optimizer').then(async file => {
            if (file) { fileName = file.name; inputEl.value = await file.text(); run(); Toast.show(`Loaded ${file.name}`); }
        });
    }
});

// Pure-JS binary ICO container writer (embeds PNG payloads per Vista+/modern browser spec)
function buildIcoFromPngs(entries) {
    const count = entries.length;
    const headerSize = 6 + count * 16;
    const totalSize = headerSize + entries.reduce((s, e) => s + e.pngBytes.length, 0);
    const out = new Uint8Array(totalSize);
    const view = new DataView(out.buffer);

    view.setUint16(0, 0, true); // Reserved
    view.setUint16(2, 1, true); // Type 1 = ICO
    view.setUint16(4, count, true);

    let dataOffset = headerSize;
    entries.forEach((e, i) => {
        const dirOffset = 6 + i * 16;
        view.setUint8(dirOffset + 0, e.size >= 256 ? 0 : e.size);
        view.setUint8(dirOffset + 1, e.size >= 256 ? 0 : e.size);
        view.setUint8(dirOffset + 2, 0);
        view.setUint8(dirOffset + 3, 0);
        view.setUint16(dirOffset + 4, 1, true);
        view.setUint16(dirOffset + 6, 32, true);
        view.setUint32(dirOffset + 8, e.pngBytes.length, true);
        view.setUint32(dirOffset + 12, dataOffset, true);
        out.set(e.pngBytes, dataOffset);
        dataOffset += e.pngBytes.length;
    });
    return out;
}

document.addEventListener('DOMContentLoaded', () => {
    const radiusRange = document.getElementById('fav-radius');
    const padRange = document.getElementById('fav-pad');
    const bgInput = document.getElementById('fav-bg');
    const bgToggle = document.getElementById('fav-bg-toggle');
    const zipBtn = document.getElementById('fav-zip-btn');
    const icoBtn = document.getElementById('fav-ico-btn');
    const dropzone = document.getElementById('fav-dropzone');
    const fileInput = document.getElementById('fav-file-input');
    const stage = document.getElementById('fav-stage');
    const previewsEl = document.getElementById('fav-previews');
    const tagsEl = document.getElementById('fav-tags');
    const copyTagsBtn = document.getElementById('fav-copy-tags');

    let loadedImg = null;

    function renderIconCanvas(size) {
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        const radiusPct = (parseInt(radiusRange.value, 10) || 0) / 100;
        const padPct = (parseInt(padRange.value, 10) || 0) / 100;
        const r = size * radiusPct;

        ctx.beginPath();
        ctx.moveTo(r, 0);
        ctx.arcTo(size, 0, size, size, r);
        ctx.arcTo(size, size, 0, size, r);
        ctx.arcTo(0, size, 0, 0, r);
        ctx.arcTo(0, 0, size, 0, r);
        ctx.closePath();
        ctx.clip();

        if (bgToggle.classList.contains('on')) {
            ctx.fillStyle = bgInput.value;
            ctx.fillRect(0, 0, size, size);
        }

        const pad = size * padPct;
        const avail = size - pad * 2;
        const ratio = loadedImg.naturalWidth / loadedImg.naturalHeight;
        let dw = avail;
        let dh = avail;
        if (ratio > 1) dh = avail / ratio;
        else dw = avail * ratio;
        ctx.drawImage(loadedImg, (size - dw) / 2, (size - dh) / 2, dw, dh);
        return c;
    }

    function updatePreviews() {
        if (!loadedImg) return;
        stage.style.display = '';
        previewsEl.textContent = '';
        [16, 32, 64, 128].forEach(sz => {
            const wrap = document.createElement('div');
            wrap.className = 'flex flex-col items-center gap-xs';
            const c = renderIconCanvas(sz);
            c.style.cssText = `width:${sz}px;height:${sz}px;border:1px solid var(--color-border);border-radius:4px;`;
            const lbl = document.createElement('span');
            lbl.className = 'mono text-xs text-tertiary';
            lbl.textContent = `${sz}px`;
            wrap.append(c, lbl);
            previewsEl.appendChild(wrap);
        });
        zipBtn.disabled = false;
        icoBtn.disabled = false;
    }

    function loadFile(file) {
        if (!file) return;
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(url);
            loadedImg = img;
            updatePreviews();
        };
        img.onerror = () => { URL.revokeObjectURL(url); Toast.show('Could not load image'); };
        img.src = url;
    }

    async function canvasToBytes(size) {
        const c = renderIconCanvas(size);
        const blob = await new Promise(r => c.toBlob(r, 'image/png'));
        return new Uint8Array(await blob.arrayBuffer());
    }

    icoBtn.addEventListener('click', async () => {
        if (!loadedImg) return;
        const p16 = await canvasToBytes(16);
        const p32 = await canvasToBytes(32);
        const ico = buildIcoFromPngs([{ size: 16, pngBytes: p16 }, { size: 32, pngBytes: p32 }]);
        const url = URL.createObjectURL(new Blob([ico], { type: 'image/x-icon' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = 'favicon.ico';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        Toast.show('favicon.ico downloaded');
    });

    zipBtn.addEventListener('click', async () => {
        if (!loadedImg || typeof UtilifyShared === 'undefined') return;
        zipBtn.disabled = true;
        try {
            const [p16, p32, p180, p192, p512] = await Promise.all([
                canvasToBytes(16), canvasToBytes(32), canvasToBytes(180), canvasToBytes(192), canvasToBytes(512)
            ]);
            const ico = buildIcoFromPngs([{ size: 16, pngBytes: p16 }, { size: 32, pngBytes: p32 }]);
            const htmlSnippet = new TextEncoder().encode(tagsEl.value + '\n');
            const zipBytes = await UtilifyShared.buildZip([
                { name: 'favicon.ico', data: ico },
                { name: 'favicon-16x16.png', data: p16 },
                { name: 'favicon-32x32.png', data: p32 },
                { name: 'apple-touch-icon.png', data: p180 },
                { name: 'icon-192.png', data: p192 },
                { name: 'icon-512.png', data: p512 },
                { name: 'head-tags.html', data: htmlSnippet }
            ]);
            const url = URL.createObjectURL(new Blob([zipBytes], { type: 'application/zip' }));
            const a = document.createElement('a');
            a.href = url;
            a.download = 'favicon-pack.zip';
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            Toast.show('Favicon pack (.zip) downloaded');
        } finally {
            zipBtn.disabled = false;
        }
    });

    [radiusRange, padRange, bgInput].forEach(el => el.addEventListener('input', updatePreviews));
    bgToggle.addEventListener('click', () => {
        const on = bgToggle.classList.toggle('on');
        bgToggle.setAttribute('aria-checked', on ? 'true' : 'false');
        updatePreviews();
    });
    copyTagsBtn.addEventListener('click', () => App.copyText(tagsEl.value, 'HTML tags copied', copyTagsBtn));

    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
    fileInput.addEventListener('change', () => { if (fileInput.files[0]) loadFile(fileInput.files[0]); fileInput.value = ''; });
    dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('drag-over'); });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
    dropzone.addEventListener('drop', (e) => { e.preventDefault(); dropzone.classList.remove('drag-over'); if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]); });

    if (typeof UtilifyShared !== 'undefined') {
        UtilifyShared.consumeFile('favicon-generator').then(file => {
            if (file) { loadFile(file); Toast.show(`Loaded ${file.name}`); }
        });
    }
});

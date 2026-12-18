const FRAME_BACKDROPS = {
    paper: { bg: '#EDE9DF', chrome: '#FAF8F4', chromeLine: '#DFDBD0', dot: '#C4BFB2', border: 'rgba(20,20,19,0.12)' },
    charcoal: { bg: '#171715', chrome: '#22221F', chromeLine: '#32312D', dot: '#57554E', border: 'rgba(255,255,255,0.12)' },
    stone: { bg: '#DCD7CC', chrome: '#F6F4EF', chromeLine: '#D4CFC3', dot: '#B6B0A2', border: 'rgba(20,20,19,0.14)' },
    ink: { bg: '#0E0E0D', chrome: '#1B1B19', chromeLine: '#2B2A26', dot: '#4D4B45', border: 'rgba(255,255,255,0.14)' },
    signal: { bg: '#2A1816', chrome: '#211615', chromeLine: '#3D2724', dot: '#7A544E', border: 'rgba(255,255,255,0.14)' }
};

function computeFrameCanvasSize(imgW, imgH, pad, chromeH, aspect) {
    const innerW = imgW + pad * 2;
    const innerH = imgH + chromeH + pad * 2;
    if (aspect === 'auto') return { width: innerW, height: innerH };
    const [rw, rh] = aspect.split(':').map(Number);
    const ratio = rw / rh;
    if (innerW / innerH > ratio) {
        return { width: innerW, height: Math.round(innerW / ratio) };
    }
    return { width: Math.round(innerH * ratio), height: innerH };
}

document.addEventListener('DOMContentLoaded', () => {
    const backdropSel = document.getElementById('sf-backdrop');
    const aspectSel = document.getElementById('sf-aspect');
    const padRange = document.getElementById('sf-padding');
    const padVal = document.getElementById('sf-padding-val');
    const radRange = document.getElementById('sf-radius');
    const radVal = document.getElementById('sf-radius-val');
    const chromeToggle = document.getElementById('sf-chrome-toggle');
    const shadowToggle = document.getElementById('sf-shadow-toggle');
    const downloadBtn = document.getElementById('sf-download-btn');
    const sendCompressBtn = document.getElementById('sf-send-compress');
    const dropzone = document.getElementById('sf-dropzone');
    const fileInput = document.getElementById('sf-file-input');
    const stage = document.getElementById('sf-stage');
    const dimsEl = document.getElementById('sf-dims');
    const canvas = document.getElementById('sf-canvas');

    let loadedImg = null;
    let baseName = 'screenshot';

    function roundedRectPath(ctx, x, y, w, h, r) {
        const rr = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + rr, y);
        ctx.arcTo(x + w, y, x + w, y + h, rr);
        ctx.arcTo(x + w, y + h, x, y + h, rr);
        ctx.arcTo(x, y + h, x, y, rr);
        ctx.arcTo(x, y, x + w, y, rr);
        ctx.closePath();
    }

    function render() {
        if (!loadedImg) return;
        const theme = FRAME_BACKDROPS[backdropSel.value] || FRAME_BACKDROPS.paper;
        const pad = parseInt(padRange.value, 10) || 72;
        const radius = parseInt(radRange.value, 10) || 0;
        const showChrome = chromeToggle.classList.contains('on');
        const showShadow = shadowToggle.classList.contains('on');
        const chromeH = showChrome ? Math.max(28, Math.round(loadedImg.naturalWidth * 0.028)) : 0;

        const size = computeFrameCanvasSize(loadedImg.naturalWidth, loadedImg.naturalHeight, pad, chromeH, aspectSel.value);
        canvas.width = size.width;
        canvas.height = size.height;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = theme.bg;
        ctx.fillRect(0, 0, size.width, size.height);

        const boxW = loadedImg.naturalWidth;
        const boxH = loadedImg.naturalHeight + chromeH;
        const bx = Math.round((size.width - boxW) / 2);
        const by = Math.round((size.height - boxH) / 2);

        if (showShadow) {
            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
            ctx.shadowBlur = Math.max(24, Math.round(pad * 0.65));
            ctx.shadowOffsetY = Math.max(10, Math.round(pad * 0.24));
            roundedRectPath(ctx, bx, by, boxW, boxH, radius);
            ctx.fillStyle = theme.chrome;
            ctx.fill();
            ctx.restore();
        }

        ctx.save();
        roundedRectPath(ctx, bx, by, boxW, boxH, radius);
        ctx.clip();

        if (showChrome) {
            ctx.fillStyle = theme.chrome;
            ctx.fillRect(bx, by, boxW, chromeH);
            ctx.fillStyle = theme.chromeLine;
            ctx.fillRect(bx, by + chromeH - 1, boxW, 1);
            const dotR = Math.max(4, Math.round(chromeH * 0.16));
            const dotY = by + chromeH / 2;
            ctx.fillStyle = theme.dot;
            [0, 1, 2].forEach(i => {
                ctx.beginPath();
                ctx.arc(bx + chromeH * 0.55 + i * dotR * 3.1, dotY, dotR, 0, Math.PI * 2);
                ctx.fill();
            });
        }

        ctx.drawImage(loadedImg, bx, by + chromeH, loadedImg.naturalWidth, loadedImg.naturalHeight);
        ctx.restore();

        // Crisp 1px hairline border around the framed window
        ctx.save();
        roundedRectPath(ctx, bx + 0.5, by + 0.5, boxW - 1, boxH - 1, radius);
        ctx.strokeStyle = theme.border;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();

        dimsEl.textContent = `${size.width}×${size.height} px`;
        downloadBtn.disabled = false;
        sendCompressBtn.disabled = false;
    }

    function loadFile(file) {
        if (!file || !file.type.startsWith('image/')) { Toast.show('Please choose an image file'); return; }
        baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]+/g, '-');
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(url);
            loadedImg = img;
            stage.style.display = '';
            render();
        };
        img.onerror = () => { URL.revokeObjectURL(url); Toast.show('Could not decode image'); };
        img.src = url;
    }

    padRange.addEventListener('input', () => { padVal.textContent = `${padRange.value} px`; render(); });
    radRange.addEventListener('input', () => { radVal.textContent = `${radRange.value} px`; render(); });
    backdropSel.addEventListener('change', render);
    aspectSel.addEventListener('change', render);
    [chromeToggle, shadowToggle].forEach(btn => {
        btn.addEventListener('click', () => {
            const on = btn.classList.toggle('on');
            btn.setAttribute('aria-checked', on ? 'true' : 'false');
            render();
        });
    });

    downloadBtn.addEventListener('click', () => {
        if (!loadedImg) return;
        canvas.toBlob(blob => {
            if (!blob) return;
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${baseName}-framed.png`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            Toast.show('Framed screenshot downloaded');
        }, 'image/png');
    });

    sendCompressBtn.addEventListener('click', () => {
        if (!loadedImg || typeof UtilifyShared === 'undefined') return;
        canvas.toBlob(blob => {
            if (blob) UtilifyShared.sendFile('image-compressor', blob, `${baseName}-framed.png`);
        }, 'image/png');
    });

    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
    fileInput.addEventListener('change', () => { if (fileInput.files[0]) loadFile(fileInput.files[0]); fileInput.value = ''; });
    dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('drag-over'); });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
    dropzone.addEventListener('drop', (e) => { e.preventDefault(); dropzone.classList.remove('drag-over'); if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]); });
    document.addEventListener('paste', (e) => {
        const f = e.clipboardData?.files?.[0];
        if (f && f.type.startsWith('image/')) loadFile(f);
    });

    if (typeof UtilifyShared !== 'undefined') {
        UtilifyShared.consumeFile('screenshot-frame').then(file => {
            if (file) { loadFile(file); Toast.show(`Loaded ${file.name}`); }
        });
    }
});

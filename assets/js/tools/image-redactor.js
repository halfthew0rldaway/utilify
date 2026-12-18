function normalizeRedactionRect(x1, y1, x2, y2, maxW, maxH) {
    const x = Math.max(0, Math.min(maxW, Math.round(Math.min(x1, x2))));
    const y = Math.max(0, Math.min(maxH, Math.round(Math.min(y1, y2))));
    const r = Math.max(0, Math.min(maxW, Math.round(Math.max(x1, x2))));
    const b = Math.max(0, Math.min(maxH, Math.round(Math.max(y1, y2))));
    return { x, y, w: r - x, h: b - y };
}

document.addEventListener('DOMContentLoaded', () => {
    const modePixel = document.getElementById('red-mode-pixel');
    const modeSolid = document.getElementById('red-mode-solid');
    const modeBlur = document.getElementById('red-mode-blur');
    const undoBtn = document.getElementById('red-undo-btn');
    const resetBtn = document.getElementById('red-reset-btn');
    const downloadBtn = document.getElementById('red-download-btn');
    const sendCompressBtn = document.getElementById('red-send-compress');
    const dropzone = document.getElementById('red-dropzone');
    const fileInput = document.getElementById('red-file-input');
    const stage = document.getElementById('red-stage');
    const filenameEl = document.getElementById('red-filename');
    const countEl = document.getElementById('red-count');
    const canvas = document.getElementById('red-canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    let mode = 'pixel';
    let loadedImg = null;
    let baseName = 'redacted';
    let boxes = [];
    let draft = null;

    function setMode(next) {
        mode = next;
        [[modePixel, 'pixel'], [modeSolid, 'solid'], [modeBlur, 'blur']].forEach(([btn, key]) => {
            btn.classList.toggle('active', key === next);
            btn.setAttribute('aria-selected', key === next ? 'true' : 'false');
        });
    }
    modePixel.addEventListener('click', () => setMode('pixel'));
    modeSolid.addEventListener('click', () => setMode('solid'));
    modeBlur.addEventListener('click', () => setMode('blur'));

    function applyBox(box) {
        if (box.w < 2 || box.h < 2) return;
        if (box.mode === 'solid') {
            ctx.fillStyle = '#141413';
            ctx.fillRect(box.x, box.y, box.w, box.h);
            return;
        }
        if (box.mode === 'blur') {
            ctx.save();
            ctx.beginPath();
            ctx.rect(box.x, box.y, box.w, box.h);
            ctx.clip();
            ctx.filter = `blur(${Math.max(10, Math.round(Math.min(box.w, box.h) * 0.22))}px)`;
            ctx.drawImage(loadedImg, 0, 0);
            ctx.restore();
            return;
        }
        // True pixelation (averages block colors so original characters cannot be recovered)
        const block = Math.max(8, Math.round(Math.max(canvas.width, canvas.height) / 90));
        const imgData = ctx.getImageData(box.x, box.y, box.w, box.h);
        const data = imgData.data;
        for (let by = 0; by < box.h; by += block) {
            for (let bx = 0; bx < box.w; bx += block) {
                let r = 0, g = 0, b = 0, count = 0;
                const limY = Math.min(box.h, by + block);
                const limX = Math.min(box.w, bx + block);
                for (let py = by; py < limY; py++) {
                    for (let px = bx; px < limX; px++) {
                        const i = (py * box.w + px) * 4;
                        r += data[i]; g += data[i + 1]; b += data[i + 2]; count++;
                    }
                }
                const ar = Math.round(r / count), ag = Math.round(g / count), ab = Math.round(b / count);
                for (let py = by; py < limY; py++) {
                    for (let px = bx; px < limX; px++) {
                        const i = (py * box.w + px) * 4;
                        data[i] = ar; data[i + 1] = ag; data[i + 2] = ab;
                    }
                }
            }
        }
        ctx.putImageData(imgData, box.x, box.y);
    }

    function render() {
        if (!loadedImg) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(loadedImg, 0, 0);
        boxes.forEach(applyBox);
        if (draft && draft.w > 2 && draft.h > 2) {
            ctx.save();
            ctx.strokeStyle = '#C83223';
            ctx.lineWidth = Math.max(2, Math.round(canvas.width / 500));
            ctx.setLineDash([6, 4]);
            ctx.strokeRect(draft.x, draft.y, draft.w, draft.h);
            ctx.restore();
        }
        countEl.textContent = `${boxes.length} ${boxes.length === 1 ? 'redaction' : 'redactions'} · Drag on image to mask`;
        undoBtn.disabled = boxes.length === 0;
        resetBtn.disabled = boxes.length === 0;
        downloadBtn.disabled = false;
        sendCompressBtn.disabled = false;
    }

    function pointerToCanvas(e) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: ((e.clientX - rect.left) / rect.width) * canvas.width,
            y: ((e.clientY - rect.top) / rect.height) * canvas.height
        };
    }

    let startPt = null;
    canvas.addEventListener('pointerdown', (e) => {
        if (!loadedImg) return;
        canvas.setPointerCapture(e.pointerId);
        startPt = pointerToCanvas(e);
        draft = { x: startPt.x, y: startPt.y, w: 0, h: 0 };
    });
    canvas.addEventListener('pointermove', (e) => {
        if (!startPt) return;
        const cur = pointerToCanvas(e);
        draft = normalizeRedactionRect(startPt.x, startPt.y, cur.x, cur.y, canvas.width, canvas.height);
        render();
    });
    canvas.addEventListener('pointerup', () => {
        if (!startPt) return;
        if (draft && draft.w >= 4 && draft.h >= 4) {
            boxes.push({ ...draft, mode });
        }
        startPt = null;
        draft = null;
        render();
    });

    function loadFile(file) {
        if (!file || !file.type.startsWith('image/')) { Toast.show('Please choose an image'); return; }
        baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]+/g, '-');
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(url);
            loadedImg = img;
            boxes = [];
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            filenameEl.textContent = `${file.name} (${img.naturalWidth}×${img.naturalHeight})`;
            stage.style.display = '';
            render();
        };
        img.onerror = () => { URL.revokeObjectURL(url); Toast.show('Could not decode image'); };
        img.src = url;
    }

    undoBtn.addEventListener('click', () => { boxes.pop(); render(); });
    resetBtn.addEventListener('click', () => {
        const backup = [...boxes];
        boxes = [];
        render();
        Toast.show('Cleared redactions', { actionLabel: 'Undo', onAction: () => { boxes = backup; render(); } });
    });

    downloadBtn.addEventListener('click', () => {
        if (!loadedImg) return;
        canvas.toBlob(blob => {
            if (!blob) return;
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${baseName}-redacted.png`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            Toast.show('Redacted image downloaded');
        }, 'image/png');
    });

    sendCompressBtn.addEventListener('click', () => {
        if (!loadedImg || typeof UtilifyShared === 'undefined') return;
        canvas.toBlob(blob => {
            if (blob) UtilifyShared.sendFile('image-compressor', blob, `${baseName}-redacted.png`);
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
        UtilifyShared.consumeFile('image-redactor').then(file => {
            if (file) { loadFile(file); Toast.show(`Loaded ${file.name}`); }
        });
    }
});

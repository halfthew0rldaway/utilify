function computeFitRect(srcW, srcH, dstW, dstH, mode) {
    const srcRatio = srcW / srcH;
    const dstRatio = dstW / dstH;
    let drawW, drawH;
    if (mode === 'cover') {
        if (srcRatio > dstRatio) {
            drawH = dstH;
            drawW = dstH * srcRatio;
        } else {
            drawW = dstW;
            drawH = dstW / srcRatio;
        }
    } else {
        if (srcRatio > dstRatio) {
            drawW = dstW;
            drawH = dstW / srcRatio;
        } else {
            drawH = dstH;
            drawW = dstH * srcRatio;
        }
    }
    const x = Math.round((dstW - drawW) / 2);
    const y = Math.round((dstH - drawH) / 2);
    return { x, y, width: Math.round(drawW), height: Math.round(drawH) };
}

document.addEventListener('DOMContentLoaded', () => {
    const dropzone = document.getElementById('soc-dropzone');
    const fileInput = document.getElementById('soc-file-input');
    const presetSelect = document.getElementById('soc-preset');
    const fitSelect = document.getElementById('soc-fit');
    const formatSelect = document.getElementById('soc-format');
    const downloadBtn = document.getElementById('soc-download-btn');
    const sendCompressBtn = document.getElementById('soc-send-compress');
    const stage = document.getElementById('soc-stage');
    const stageTitle = document.getElementById('soc-stage-title');
    const dimsMeta = document.getElementById('soc-dims-meta');
    const canvas = document.getElementById('soc-canvas');

    let loadedImg = null;
    let fileName = 'social-image';

    function render() {
        if (!loadedImg) return;
        const [dstW, dstH] = presetSelect.value.split('x').map(n => parseInt(n, 10));
        const mode = fitSelect.value;

        canvas.width = dstW;
        canvas.height = dstH;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, dstW, dstH);

        if (mode === 'blur') {
            const bgRect = computeFitRect(loadedImg.naturalWidth, loadedImg.naturalHeight, dstW, dstH, 'cover');
            ctx.save();
            ctx.filter = 'blur(28px) brightness(0.88)';
            ctx.drawImage(loadedImg, bgRect.x - 30, bgRect.y - 30, bgRect.width + 60, bgRect.height + 60);
            ctx.restore();
            const fgRect = computeFitRect(loadedImg.naturalWidth, loadedImg.naturalHeight, dstW, dstH, 'contain');
            ctx.drawImage(loadedImg, fgRect.x, fgRect.y, fgRect.width, fgRect.height);
        } else if (mode === 'paper' || mode === 'dark') {
            ctx.fillStyle = mode === 'paper' ? '#F6F4EF' : '#121210';
            ctx.fillRect(0, 0, dstW, dstH);
            const fgRect = computeFitRect(loadedImg.naturalWidth, loadedImg.naturalHeight, dstW, dstH, 'contain');
            ctx.drawImage(loadedImg, fgRect.x, fgRect.y, fgRect.width, fgRect.height);
        } else {
            const rect = computeFitRect(loadedImg.naturalWidth, loadedImg.naturalHeight, dstW, dstH, 'cover');
            ctx.drawImage(loadedImg, rect.x, rect.y, rect.width, rect.height);
        }

        stageTitle.textContent = presetSelect.options[presetSelect.selectedIndex].textContent;
        dimsMeta.textContent = `${dstW}×${dstH} px · Clean export`;
        downloadBtn.disabled = false;
        sendCompressBtn.disabled = false;
    }

    function loadFile(file) {
        if (!file || !file.type.startsWith('image/')) {
            Toast.show('Please choose an image file');
            return;
        }
        fileName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]+/g, '-');
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(url);
            loadedImg = img;
            stage.style.display = '';
            render();
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            Toast.show('Could not decode image');
        };
        img.src = url;
    }

    presetSelect.addEventListener('change', render);
    fitSelect.addEventListener('change', render);

    downloadBtn.addEventListener('click', () => {
        if (!loadedImg) return;
        const mime = formatSelect.value;
        const ext = mime === 'image/jpeg' ? 'jpg' : mime === 'image/png' ? 'png' : 'webp';
        canvas.toBlob(blob => {
            if (!blob) return;
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${fileName}-${presetSelect.value}.${ext}`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            Toast.show('Resized image downloaded');
        }, mime, mime === 'image/png' ? undefined : 0.92);
    });

    sendCompressBtn.addEventListener('click', () => {
        if (!loadedImg || typeof UtilifyShared === 'undefined') return;
        const mime = formatSelect.value;
        const ext = mime === 'image/jpeg' ? 'jpg' : mime === 'image/png' ? 'png' : 'webp';
        canvas.toBlob(blob => {
            if (blob) UtilifyShared.sendFile('image-compressor', blob, `${fileName}-${presetSelect.value}.${ext}`);
        }, mime, mime === 'image/png' ? undefined : 0.92);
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
        UtilifyShared.consumeFile('social-resizer').then(file => {
            if (file) { loadFile(file); Toast.show(`Loaded ${file.name}`); }
        });
    }
});

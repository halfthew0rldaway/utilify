function formatByteSize(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function computeTargetDimensions(width, height, maxDim) {
    if (!maxDim || maxDim <= 0 || (width <= maxDim && height <= maxDim)) {
        return { width, height };
    }
    const scale = maxDim / Math.max(width, height);
    return {
        width: Math.max(1, Math.round(width * scale)),
        height: Math.max(1, Math.round(height * scale))
    };
}

function buildOutputFilename(originalName, mimeType, suffix = '-compressed') {
    const extMap = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };
    const ext = extMap[mimeType] || 'webp';
    const base = (originalName || 'image').replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]+/g, '-');
    return `${base}${suffix}.${ext}`;
}

document.addEventListener('DOMContentLoaded', () => {
    const dropzone = document.getElementById('img-dropzone');
    const fileInput = document.getElementById('img-file-input');
    const formatSelect = document.getElementById('img-format');
    const qualityRange = document.getElementById('img-quality');
    const qualityVal = document.getElementById('img-quality-val');
    const maxDimSelect = document.getElementById('img-max-dim');
    const targetKbInput = document.getElementById('img-target-kb');
    const recompressBtn = document.getElementById('img-recompress-btn');
    const zipBtn = document.getElementById('img-zip-btn');
    const clearBtn = document.getElementById('img-clear-btn');
    const summaryEl = document.getElementById('img-summary');
    const sumCount = document.getElementById('sum-count');
    const sumOrig = document.getElementById('sum-orig');
    const sumOut = document.getElementById('sum-out');
    const sumSaved = document.getElementById('sum-saved');
    const curtainPanel = document.getElementById('img-curtain-panel');
    const curtainTitle = document.getElementById('img-curtain-title');
    const curtainMount = document.getElementById('img-curtain-mount');
    const resultsEl = document.getElementById('img-results');

    const MAX_FILE_BYTES = 25 * 1024 * 1024;
    let queue = [];
    let selectedCompareIdx = 0;

    function canvasToBlob(canvas, type, quality) {
        return new Promise((resolve, reject) => {
            canvas.toBlob(blob => {
                if (blob) resolve(blob);
                else reject(new Error('Encoding failed'));
            }, type, quality);
        });
    }

    function loadImageFromFile(file) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
                URL.revokeObjectURL(url);
                resolve(img);
            };
            img.onerror = () => {
                URL.revokeObjectURL(url);
                reject(new Error(`Unable to decode ${file.name}`));
            };
            img.src = url;
        });
    }

    async function compressEntry(entry) {
        const mime = formatSelect.value;
        const maxDim = parseInt(maxDimSelect.value, 10) || 0;
        const targetKb = parseFloat(targetKbInput.value);
        const manualQuality = Math.min(1, Math.max(0.1, (parseInt(qualityRange.value, 10) || 82) / 100));

        const img = await loadImageFromFile(entry.file);
        const dims = computeTargetDimensions(img.naturalWidth, img.naturalHeight, maxDim);

        const canvas = document.createElement('canvas');
        canvas.width = dims.width;
        canvas.height = dims.height;
        const ctx = canvas.getContext('2d');
        if (mime === 'image/jpeg') {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, dims.width, dims.height);
        }
        ctx.drawImage(img, 0, 0, dims.width, dims.height);

        let outBlob;
        let usedQuality = manualQuality;
        if (mime !== 'image/png' && Number.isFinite(targetKb) && targetKb >= 10) {
            const targetBytes = targetKb * 1024;
            let low = 0.08;
            let high = 0.96;
            let bestBlob = await canvasToBlob(canvas, mime, low);
            let bestQ = low;
            for (let i = 0; i < 7; i++) {
                const mid = (low + high) / 2;
                const candidate = await canvasToBlob(canvas, mime, mid);
                if (candidate.size <= targetBytes) {
                    bestBlob = candidate;
                    bestQ = mid;
                    low = mid;
                } else {
                    high = mid;
                }
            }
            outBlob = bestBlob;
            usedQuality = bestQ;
        } else {
            outBlob = await canvasToBlob(canvas, mime, mime === 'image/png' ? undefined : manualQuality);
        }

        if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl);
        if (!entry.origUrl) entry.origUrl = URL.createObjectURL(entry.file);
        entry.outBlob = outBlob;
        entry.outDims = dims;
        entry.origDims = { width: img.naturalWidth, height: img.naturalHeight };
        entry.usedQuality = usedQuality;
        entry.mime = mime;
        entry.previewUrl = URL.createObjectURL(outBlob);
    }

    function updateCurtainPreview() {
        if (!queue.length || typeof UtilifyShared === 'undefined') {
            curtainPanel.style.display = 'none';
            return;
        }
        const item = queue[Math.min(selectedCompareIdx, queue.length - 1)];
        if (!item || !item.origUrl || !item.previewUrl) {
            curtainPanel.style.display = 'none';
            return;
        }
        curtainPanel.style.display = '';
        curtainTitle.textContent = `Compare: ${item.file.name}`;
        UtilifyShared.mountCurtain(
            curtainMount,
            item.origUrl,
            item.previewUrl,
            `Original (${formatByteSize(item.file.size)})`,
            `Compressed (${formatByteSize(item.outBlob.size)})`
        );
    }

    function renderQueue() {
        resultsEl.textContent = '';
        zipBtn.disabled = queue.length === 0;
        if (queue.length === 0) {
            summaryEl.style.display = 'none';
            curtainPanel.style.display = 'none';
            return;
        }
        updateCurtainPreview();

        let origTotal = 0;
        let outTotal = 0;
        queue.forEach(item => {
            origTotal += item.file.size;
            outTotal += item.outBlob ? item.outBlob.size : item.file.size;
        });

        summaryEl.style.display = '';
        sumCount.textContent = String(queue.length);
        sumOrig.textContent = formatByteSize(origTotal);
        sumOut.textContent = formatByteSize(outTotal);
        const pct = origTotal > 0 ? ((origTotal - outTotal) / origTotal) * 100 : 0;
        sumSaved.textContent = pct >= 0 ? `-${pct.toFixed(1)}%` : `+${Math.abs(pct).toFixed(1)}%`;
        sumSaved.style.color = pct >= 0 ? 'var(--success)' : 'var(--warning)';

        queue.forEach((item, idx) => {
            const panel = document.createElement('div');
            panel.className = 'panel';

            const head = document.createElement('div');
            head.className = 'panel-header';

            const title = document.createElement('h3');
            title.textContent = item.file.name;

            const actions = document.createElement('div');
            actions.className = 'flex gap-xs flex-wrap';

            const dlBtn = document.createElement('button');
            dlBtn.type = 'button';
            dlBtn.className = 'btn btn-primary btn-sm';
            dlBtn.textContent = 'Download';
            dlBtn.addEventListener('click', () => {
                if (!item.outBlob) return;
                const url = URL.createObjectURL(item.outBlob);
                const a = document.createElement('a');
                a.href = url;
                a.download = buildOutputFilename(item.file.name, item.mime);
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            });

            const compareBtn = document.createElement('button');
            compareBtn.type = 'button';
            compareBtn.className = 'btn btn-secondary btn-sm';
            compareBtn.textContent = 'Compare';
            compareBtn.addEventListener('click', () => {
                selectedCompareIdx = idx;
                updateCurtainPreview();
                curtainPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            });

            const rmBtn = document.createElement('button');
            rmBtn.type = 'button';
            rmBtn.className = 'btn btn-ghost btn-sm';
            rmBtn.textContent = 'Remove';
            rmBtn.addEventListener('click', () => {
                if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
                if (item.origUrl) URL.revokeObjectURL(item.origUrl);
                queue.splice(idx, 1);
                renderQueue();
            });

            actions.append(compareBtn, dlBtn, rmBtn);
            head.append(title, actions);

            const body = document.createElement('div');
            body.className = 'panel-body flex items-center gap-lg flex-wrap';

            if (item.previewUrl) {
                const thumb = document.createElement('img');
                thumb.src = item.previewUrl;
                thumb.alt = `Compressed preview of ${item.file.name}`;
                thumb.style.cssText = 'width:88px;height:88px;object-fit:cover;border-radius:4px;border:1px solid var(--color-border);flex-shrink:0;';
                body.appendChild(thumb);
            }

            const info = document.createElement('div');
            info.className = 'flex flex-col gap-xs';
            info.style.flex = '1';

            const savedPct = item.outBlob ? ((item.file.size - item.outBlob.size) / item.file.size) * 100 : 0;
            const sizeLine = document.createElement('div');
            sizeLine.className = 'mono text-sm';
            sizeLine.textContent = `${formatByteSize(item.file.size)} → ${formatByteSize(item.outBlob ? item.outBlob.size : 0)} (${savedPct >= 0 ? '-' : '+'}${Math.abs(savedPct).toFixed(1)}%)`;

            const metaLine = document.createElement('div');
            metaLine.className = 'text-xs text-secondary';
            const qLabel = item.mime === 'image/png' ? 'Lossless PNG' : `Quality ${Math.round(item.usedQuality * 100)}%`;
            metaLine.textContent = `${item.origDims.width}×${item.origDims.height} → ${item.outDims.width}×${item.outDims.height} · ${qLabel}`;

            info.append(sizeLine, metaLine);
            if (savedPct < 0) {
                const note = document.createElement('div');
                note.className = 'text-xs';
                note.style.color = 'var(--warning)';
                note.textContent = 'Output is larger than original—try WebP or lower quality.';
                info.appendChild(note);
            }
            body.appendChild(info);

            panel.append(head, body);
            resultsEl.appendChild(panel);
        });
    }

    async function addFiles(fileList) {
        const incoming = Array.from(fileList || []).filter(f => f.type.startsWith('image/'));
        if (!incoming.length) {
            Toast.show('Please select valid image files');
            return;
        }
        for (const file of incoming) {
            if (file.size > MAX_FILE_BYTES) {
                Toast.show(`${file.name} exceeds 25 MB limit`);
                continue;
            }
            const entry = { file, outBlob: null, previewUrl: null, origDims: { width: 0, height: 0 }, outDims: { width: 0, height: 0 }, usedQuality: 0.82, mime: formatSelect.value };
            try {
                await compressEntry(entry);
                queue.push(entry);
            } catch (err) {
                Toast.show(err.message);
            }
        }
        renderQueue();
    }

    async function recompressAll() {
        if (!queue.length) return;
        for (const entry of queue) {
            await compressEntry(entry);
        }
        renderQueue();
        Toast.show('Recompressed all images');
    }

    qualityRange.addEventListener('input', () => {
        qualityVal.textContent = `${qualityRange.value}%`;
    });
    formatSelect.addEventListener('change', () => {
        const isPng = formatSelect.value === 'image/png';
        qualityRange.disabled = isPng;
        targetKbInput.disabled = isPng;
        qualityVal.textContent = isPng ? 'Lossless' : `${qualityRange.value}%`;
    });

    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
    });
    fileInput.addEventListener('change', () => {
        addFiles(fileInput.files);
        fileInput.value = '';
    });
    dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('drag-over'); });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
    dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('drag-over');
        addFiles(e.dataTransfer.files);
    });
    document.addEventListener('paste', (e) => {
        const items = e.clipboardData?.files;
        if (items && items.length) addFiles(items);
    });

    recompressBtn.addEventListener('click', recompressAll);

    zipBtn.addEventListener('click', async () => {
        if (!queue.length || typeof UtilifyShared === 'undefined') return;
        zipBtn.disabled = true;
        try {
            const entries = queue.filter(q => q.outBlob).map(q => ({
                name: buildOutputFilename(q.file.name, q.mime),
                data: q.outBlob
            }));
            const zipBytes = await UtilifyShared.buildZip(entries);
            const url = URL.createObjectURL(new Blob([zipBytes], { type: 'application/zip' }));
            const a = document.createElement('a');
            a.href = url;
            a.download = `utilify-compressed-${entries.length}-images.zip`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            Toast.show(`Downloaded ${entries.length} images as ZIP`);
        } finally {
            zipBtn.disabled = queue.length === 0;
        }
    });

    clearBtn.addEventListener('click', () => {
        if (!queue.length) return;
        const backup = [...queue];
        queue = [];
        renderQueue();
        Toast.show('Cleared image queue', {
            actionLabel: 'Undo',
            onAction: () => {
                queue = backup;
                renderQueue();
            }
        });
    });

    if (typeof UtilifyShared !== 'undefined') {
        UtilifyShared.consumeFile('image-compressor').then(file => {
            if (file) { addFiles([file]); Toast.show(`Loaded ${file.name}`); }
        });
    }
});

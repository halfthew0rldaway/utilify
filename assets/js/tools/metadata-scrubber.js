function inspectImageMetadata(bytes) {
    const findings = [];
    if (!bytes || bytes.length < 12) return findings;
    const decoder = new TextDecoder('latin1');

    // JPEG binary segment parser (FF D8 ...)
    if (bytes[0] === 0xFF && bytes[1] === 0xD8) {
        let offset = 2;
        while (offset + 4 <= bytes.length) {
            if (bytes[offset] !== 0xFF) break;
            const marker = bytes[offset + 1];
            if (marker === 0xDA || marker === 0xD9) break; // SOS / EOI
            const segLen = (bytes[offset + 2] << 8) | bytes[offset + 3];
            if (segLen < 2 || offset + 2 + segLen > bytes.length) break;
            const payload = bytes.subarray(offset + 4, offset + 2 + segLen);
            const head = decoder.decode(payload.subarray(0, Math.min(payload.length, 64)));
            const fullSample = decoder.decode(payload.subarray(0, Math.min(payload.length, 4096)));

            if (marker === 0xE1 && head.startsWith('Exif')) {
                const hasGps = /GPS|Latitude|Longitude/i.test(fullSample) || hasExifGpsTag(payload);
                findings.push({ type: 'EXIF (APP1)', bytes: segLen, detail: hasGps ? 'Camera & device metadata + GPS tag detected' : 'Camera, lens, timestamp, or software metadata' });
            } else if (marker === 0xE1 && head.includes('http://ns.adobe.com/xap/')) {
                const hasAi = /c2pa|jumbf|midjourney|stable diffusion|dall-e|firefly|ai|generative/i.test(fullSample);
                findings.push({ type: 'XMP (APP1)', bytes: segLen, detail: hasAi ? 'Adobe XMP with AI/C2PA provenance tags' : 'XMP editing history & creator metadata' });
            } else if (marker === 0xEB || (marker === 0xE2 && /c2pa|jumb/i.test(fullSample))) {
                findings.push({ type: 'C2PA / JUMBF', bytes: segLen, detail: 'Content Credentials / cryptographic provenance block' });
            } else if (marker === 0xED) {
                findings.push({ type: 'IPTC / Photoshop (APP13)', bytes: segLen, detail: 'Editorial caption, copyright, or Photoshop metadata' });
            } else if (marker === 0xFE) {
                const preview = fullSample.replace(/[^\x20-\x7E]/g, '').slice(0, 120);
                findings.push({ type: 'JPEG Comment (COM)', bytes: segLen, detail: preview || 'Embedded text comment' });
            } else if (marker === 0xE2 && head.startsWith('ICC_PROFILE')) {
                findings.push({ type: 'ICC Profile (APP2)', bytes: segLen, detail: 'Embedded display color profile' });
            }
            offset += 2 + segLen;
        }
        return findings;
    }

    // PNG chunk parser (89 50 4E 47 0D 0A 1A 0A)
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        let offset = 8;
        while (offset + 12 <= bytes.length) {
            const len = view.getUint32(offset, false);
            const chunkType = decoder.decode(bytes.subarray(offset + 4, offset + 8));
            if (offset + 12 + len > bytes.length) break;
            if (chunkType === 'tEXt' || chunkType === 'iTXt' || chunkType === 'zTXt') {
                const sample = decoder.decode(bytes.subarray(offset + 8, offset + 8 + Math.min(len, 180))).replace(/\0/g, ': ').replace(/[^\x20-\x7E]/g, '');
                const isAi = /parameters|prompt|workflow|comfy|negative prompt|steps:|sampler:|c2pa|seed:/i.test(sample);
                findings.push({
                    type: isAi ? `PNG ${chunkType} (AI Generation Data)` : `PNG ${chunkType}`,
                    bytes: len,
                    detail: sample.slice(0, 120) || 'Embedded text chunk'
                });
            } else if (chunkType === 'eXIf') {
                findings.push({ type: 'PNG eXIf', bytes: len, detail: 'Embedded EXIF block inside PNG' });
            } else if (chunkType === 'caBX' || chunkType === 'jUMb') {
                findings.push({ type: `PNG ${chunkType} (C2PA)`, bytes: len, detail: 'Content Credentials / provenance manifest' });
            }
            offset += 12 + len;
            if (chunkType === 'IEND') break;
        }
    }
    return findings;
}

function hasExifGpsTag(payload) {
    // Check for standard TIFF GPSInfoIFDPointer tag 0x8825 in either endianness
    for (let i = 6; i < Math.min(payload.length - 1, 2048); i++) {
        if ((payload[i] === 0x88 && payload[i + 1] === 0x25) || (payload[i] === 0x25 && payload[i + 1] === 0x88)) {
            return true;
        }
    }
    return false;
}

function applyPerceptualCloak(rgbaData, width, height, strength) {
    if (!strength || strength <= 0) return;
    const amp = Math.min(24, Math.max(1, strength));
    // Deterministic high-frequency spatial pattern + cryptographic salt per pixel
    const salt = new Uint8Array(64);
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        crypto.getRandomValues(salt);
    } else {
        for (let i = 0; i < salt.length; i++) salt[i] = (i * 37 + 13) & 255;
    }

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const idx = (y * width + x) * 4;
            if (rgbaData[idx + 3] === 0) continue;
            // High-frequency opposing wave + pseudo-random salt disrupts perceptual hashes & naive feature extractors
            const s1 = salt[(x * 7 + y * 13) & 63] / 255 - 0.5;
            const wave = Math.sin(x * 0.73 + y * 0.41) * Math.cos(y * 0.67 - x * 0.29);
            const deltaR = Math.round((wave * 0.65 + s1 * 0.7) * amp);
            const deltaG = Math.round((-wave * 0.55 + s1 * 0.5) * amp);
            const deltaB = Math.round((wave * 0.75 - s1 * 0.6) * amp);

            rgbaData[idx] = Math.max(0, Math.min(255, rgbaData[idx] + deltaR));
            rgbaData[idx + 1] = Math.max(0, Math.min(255, rgbaData[idx + 1] + deltaG));
            rgbaData[idx + 2] = Math.max(0, Math.min(255, rgbaData[idx + 2] + deltaB));
        }
    }
}

function generateCleanFilename(originalName, mimeType, randomize) {
    const extMap = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };
    const ext = extMap[mimeType] || 'webp';
    if (randomize) {
        const buf = new Uint8Array(4);
        if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
            crypto.getRandomValues(buf);
        }
        const hex = Array.from(buf, b => b.toString(16).padStart(2, '0')).join('');
        return `media-clean-${hex}.${ext}`;
    }
    const base = (originalName || 'image').replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]+/g, '-');
    return `${base}-clean.${ext}`;
}

document.addEventListener('DOMContentLoaded', () => {
    const dropzone = document.getElementById('scrub-dropzone');
    const fileInput = document.getElementById('scrub-file-input');
    const workspace = document.getElementById('scrub-workspace');
    const metaCount = document.getElementById('scrub-meta-count');
    const metaList = document.getElementById('scrub-meta-list');
    const previewTitle = document.getElementById('scrub-preview-title');
    const outStats = document.getElementById('scrub-out-stats');
    const curtainMount = document.getElementById('scrub-curtain-mount');
    const canvas = document.getElementById('scrub-canvas');
    const verifyBadge = document.getElementById('scrub-verify-badge');

    const formatSelect = document.getElementById('scrub-format');
    const shieldSelect = document.getElementById('scrub-shield');
    const cropToggle = document.getElementById('scrub-crop-toggle');
    const renameToggle = document.getElementById('scrub-rename-toggle');
    const diffToggle = document.getElementById('scrub-diff-toggle');
    const downloadBtn = document.getElementById('scrub-download-btn');
    const reprocessBtn = document.getElementById('scrub-reprocess-btn');
    const sendCompressBtn = document.getElementById('scrub-send-compress');
    const sendResizeBtn = document.getElementById('scrub-send-resize');

    let currentFile = null;
    let loadedImg = null;
    let cleanBlob = null;
    let origPreviewUrl = null;
    let afterPreviewUrl = null;

    function bindSwitch(btn, onChange) {
        btn.addEventListener('click', () => {
            const on = btn.classList.toggle('on');
            btn.setAttribute('aria-checked', on ? 'true' : 'false');
            if (onChange) onChange();
        });
    }

    function renderMetadataList(findings) {
        metaList.textContent = '';
        metaCount.textContent = `${findings.length} ${findings.length === 1 ? 'segment' : 'segments'}`;
        if (!findings.length) {
            const p = document.createElement('p');
            p.className = 'text-secondary';
            p.textContent = 'No EXIF, XMP, IPTC, C2PA, or PNG text chunks detected. Re-encoding still ensures a fresh, sanitized output.';
            metaList.appendChild(p);
            return;
        }
        findings.forEach(item => {
            const row = document.createElement('div');
            row.style.cssText = 'padding:10px 0;border-bottom:1px solid var(--color-border);';
            const top = document.createElement('div');
            top.className = 'flex justify-between gap-sm items-baseline';
            const strong = document.createElement('strong');
            strong.textContent = item.type;
            const size = document.createElement('span');
            size.className = 'mono text-xs text-tertiary';
            size.textContent = `${item.bytes} B`;
            top.append(strong, size);

            const desc = document.createElement('div');
            desc.className = 'text-xs text-secondary mt-xs';
            desc.style.wordBreak = 'break-word';
            desc.textContent = item.detail;
            row.append(top, desc);
            metaList.appendChild(row);
        });
    }

    async function processImage() {
        if (!loadedImg || !currentFile) return;
        const mime = formatSelect.value;
        const strength = parseInt(shieldSelect.value, 10) || 0;
        const microCrop = cropToggle.classList.contains('on');
        const showDiff = diffToggle.classList.contains('on');

        const natW = loadedImg.naturalWidth;
        const natH = loadedImg.naturalHeight;
        const insetX = microCrop ? Math.max(1, Math.floor(natW * 0.005)) : 0;
        const insetY = microCrop ? Math.max(1, Math.floor(natH * 0.005)) : 0;
        const outW = Math.max(1, natW - insetX * 2);
        const outH = Math.max(1, natH - insetY * 2);

        const workCanvas = document.createElement('canvas');
        workCanvas.width = outW;
        workCanvas.height = outH;
        const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
        if (mime === 'image/jpeg') {
            wCtx.fillStyle = '#ffffff';
            wCtx.fillRect(0, 0, outW, outH);
        }
        wCtx.drawImage(loadedImg, insetX, insetY, outW, outH, 0, 0, outW, outH);

        const beforeData = showDiff ? new Uint8ClampedArray(wCtx.getImageData(0, 0, outW, outH).data) : null;
        if (strength > 0) {
            const imgData = wCtx.getImageData(0, 0, outW, outH);
            applyPerceptualCloak(imgData.data, outW, outH, strength);
            wCtx.putImageData(imgData, 0, 0);
        }

        cleanBlob = await new Promise(resolve => workCanvas.toBlob(resolve, mime, mime === 'image/png' ? undefined : 0.9));

        // Verify output metadata count === 0
        const outBytes = new Uint8Array(await cleanBlob.arrayBuffer());
        const remaining = inspectImageMetadata(outBytes);
        verifyBadge.textContent = remaining.length === 0
            ? `Verified clean: 0 metadata segments in output (${outW}×${outH})`
            : `Remaining segments: ${remaining.length}`;

        outStats.textContent = `${(currentFile.size / 1024).toFixed(1)} KB → ${(cleanBlob.size / 1024).toFixed(1)} KB`;

        // Draw preview (either clean image or x15 amplified diff map)
        canvas.width = outW;
        canvas.height = outH;
        const pCtx = canvas.getContext('2d');
        if (showDiff && beforeData) {
            previewTitle.textContent = 'Amplified Pixel Diff (×15)';
            const afterImgData = wCtx.getImageData(0, 0, outW, outH);
            const diffImg = pCtx.createImageData(outW, outH);
            for (let i = 0; i < afterImgData.data.length; i += 4) {
                diffImg.data[i] = Math.min(255, Math.abs(afterImgData.data[i] - beforeData[i]) * 15);
                diffImg.data[i + 1] = Math.min(255, Math.abs(afterImgData.data[i + 1] - beforeData[i + 1]) * 15);
                diffImg.data[i + 2] = Math.min(255, Math.abs(afterImgData.data[i + 2] - beforeData[i + 2]) * 15);
                diffImg.data[i + 3] = 255;
            }
            pCtx.putImageData(diffImg, 0, 0);
        } else {
            previewTitle.textContent = 'Clean Output Preview (drag to compare)';
            pCtx.drawImage(workCanvas, 0, 0);
        }

        if (afterPreviewUrl) URL.revokeObjectURL(afterPreviewUrl);
        const previewBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        afterPreviewUrl = URL.createObjectURL(previewBlob);
        if (typeof UtilifyShared !== 'undefined' && origPreviewUrl) {
            UtilifyShared.mountCurtain(
                curtainMount,
                origPreviewUrl,
                afterPreviewUrl,
                'Original',
                showDiff ? 'Pixel Diff (×15)' : 'Scrubbed Clean'
            );
        }

        downloadBtn.disabled = false;
        reprocessBtn.disabled = false;
        sendCompressBtn.disabled = false;
        sendResizeBtn.disabled = false;
    }

    async function loadFile(file) {
        if (!file || !file.type.startsWith('image/')) {
            Toast.show('Please choose an image file');
            return;
        }
        currentFile = file;
        if (origPreviewUrl) URL.revokeObjectURL(origPreviewUrl);
        origPreviewUrl = URL.createObjectURL(file);
        const bytes = new Uint8Array(await file.arrayBuffer());
        const findings = inspectImageMetadata(bytes);
        renderMetadataList(findings);

        const img = new Image();
        img.onload = async () => {
            loadedImg = img;
            workspace.style.display = '';
            await processImage();
            Toast.show(findings.length ? `Stripped ${findings.length} metadata segment(s)` : 'Image cleaned');
        };
        img.onerror = () => {
            Toast.show('Could not decode image');
        };
        img.src = origPreviewUrl;
    }

    bindSwitch(cropToggle, processImage);
    bindSwitch(renameToggle);
    bindSwitch(diffToggle, processImage);
    formatSelect.addEventListener('change', processImage);
    shieldSelect.addEventListener('change', processImage);
    reprocessBtn.addEventListener('click', processImage);

    downloadBtn.addEventListener('click', () => {
        if (!cleanBlob || !currentFile) return;
        const url = URL.createObjectURL(cleanBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = generateCleanFilename(currentFile.name, formatSelect.value, renameToggle.classList.contains('on'));
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        Toast.show('Clean image downloaded');
    });

    sendCompressBtn.addEventListener('click', () => {
        if (!cleanBlob || !currentFile || typeof UtilifyShared === 'undefined') return;
        const name = generateCleanFilename(currentFile.name, formatSelect.value, renameToggle.classList.contains('on'));
        UtilifyShared.sendFile('image-compressor', cleanBlob, name);
    });

    sendResizeBtn.addEventListener('click', () => {
        if (!cleanBlob || !currentFile || typeof UtilifyShared === 'undefined') return;
        const name = generateCleanFilename(currentFile.name, formatSelect.value, renameToggle.classList.contains('on'));
        UtilifyShared.sendFile('social-resizer', cleanBlob, name);
    });

    if (typeof UtilifyShared !== 'undefined') {
        UtilifyShared.consumeFile('metadata-scrubber').then(file => {
            if (file) { loadFile(file); Toast.show(`Loaded ${file.name}`); }
        });
    }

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
});

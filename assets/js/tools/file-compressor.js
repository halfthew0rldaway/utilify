const CRC32_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        table[i] = c >>> 0;
    }
    return table;
})();

function crc32Bytes(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
        crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
}

function sanitizeZipEntryName(name) {
    return String(name || 'file')
        .replace(/\\/g, '/')
        .replace(/^\/+/, '')
        .split('/')
        .filter(seg => seg && seg !== '.' && seg !== '..')
        .join('/') || 'file';
}

async function streamTransformBytes(bytes, Ctor, format) {
    const stream = new Ctor(format);
    const writer = stream.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const chunks = [];
    const reader = stream.readable.getReader();
    let total = 0;
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        total += value.length;
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
        out.set(c, offset);
        offset += c.length;
    }
    return out;
}

async function buildZipArchive(entries) {
    const encoder = new TextEncoder();
    const useDeflate = typeof CompressionStream !== 'undefined';
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const entry of entries) {
        const cleanName = sanitizeZipEntryName(entry.name);
        const nameBytes = encoder.encode(cleanName);
        const raw = entry.data instanceof Uint8Array ? entry.data : new Uint8Array(entry.data);
        const crc = crc32Bytes(raw);

        let method = 0;
        let payload = raw;
        if (useDeflate && raw.length > 0) {
            try {
                const deflated = await streamTransformBytes(raw, CompressionStream, 'deflate-raw');
                if (deflated.length < raw.length) {
                    method = 8;
                    payload = deflated;
                }
            } catch { /* fallback to STORE */ }
        }

        const local = new Uint8Array(30 + nameBytes.length);
        const lv = new DataView(local.buffer);
        lv.setUint32(0, 0x04034B50, true);
        lv.setUint16(4, 20, true);
        lv.setUint16(6, 0x0800, true);
        lv.setUint16(8, method, true);
        lv.setUint16(10, 0, true);
        lv.setUint16(12, 0x21, true);
        lv.setUint32(14, crc, true);
        lv.setUint32(18, payload.length, true);
        lv.setUint32(22, raw.length, true);
        lv.setUint16(26, nameBytes.length, true);
        lv.setUint16(28, 0, true);
        local.set(nameBytes, 30);

        const central = new Uint8Array(46 + nameBytes.length);
        const cv = new DataView(central.buffer);
        cv.setUint32(0, 0x02014B50, true);
        cv.setUint16(4, 20, true);
        cv.setUint16(6, 20, true);
        cv.setUint16(8, 0x0800, true);
        cv.setUint16(10, method, true);
        cv.setUint16(12, 0, true);
        cv.setUint16(14, 0x21, true);
        cv.setUint32(16, crc, true);
        cv.setUint32(20, payload.length, true);
        cv.setUint32(24, raw.length, true);
        cv.setUint16(28, nameBytes.length, true);
        cv.setUint16(30, 0, true);
        cv.setUint16(32, 0, true);
        cv.setUint16(34, 0, true);
        cv.setUint16(36, 0, true);
        cv.setUint32(38, 0, true);
        cv.setUint32(42, offset, true);
        central.set(nameBytes, 46);

        localParts.push(local, payload);
        centralParts.push(central);
        offset += local.length + payload.length;
    }

    const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054B50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const all = [...localParts, ...centralParts, eocd];
    const totalLen = all.reduce((s, p) => s + p.length, 0);
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const part of all) {
        out.set(part, pos);
        pos += part.length;
    }
    return out;
}

function parseZipDirectory(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const decoder = new TextDecoder();
    let eocdPos = -1;
    const minPos = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= minPos; i--) {
        if (view.getUint32(i, true) === 0x06054B50) {
            eocdPos = i;
            break;
        }
    }
    if (eocdPos === -1) throw new Error('Invalid ZIP file (end of central directory not found)');
    const totalEntries = view.getUint16(eocdPos + 10, true);
    let ptr = view.getUint32(eocdPos + 16, true);
    const entries = [];
    for (let i = 0; i < totalEntries; i++) {
        if (view.getUint32(ptr, true) !== 0x02014B50) break;
        const method = view.getUint16(ptr + 10, true);
        const compSize = view.getUint32(ptr + 20, true);
        const uncompSize = view.getUint32(ptr + 24, true);
        const nameLen = view.getUint16(ptr + 28, true);
        const extraLen = view.getUint16(ptr + 30, true);
        const commentLen = view.getUint16(ptr + 32, true);
        const localOffset = view.getUint32(ptr + 42, true);
        const rawName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
        const lNameLen = view.getUint16(localOffset + 26, true);
        const lExtraLen = view.getUint16(localOffset + 28, true);
        const dataStart = localOffset + 30 + lNameLen + lExtraLen;
        entries.push({
            name: sanitizeZipEntryName(rawName),
            isDir: rawName.endsWith('/'),
            method,
            compSize,
            uncompSize,
            compressedData: bytes.subarray(dataStart, dataStart + compSize)
        });
        ptr += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
}

function formatArchiveBytes(b) {
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

document.addEventListener('DOMContentLoaded', () => {
    const tabCreate = document.getElementById('tab-zip-create');
    const tabExtract = document.getElementById('tab-zip-extract');
    const tabGzip = document.getElementById('tab-gzip');
    const viewCreate = document.getElementById('view-zip-create');
    const viewExtract = document.getElementById('view-zip-extract');
    const viewGzip = document.getElementById('view-gzip');
    const zipStatus = document.getElementById('zip-status');

    const addDrop = document.getElementById('zip-add-dropzone');
    const addInput = document.getElementById('zip-add-input');
    const archiveName = document.getElementById('zip-archive-name');
    const buildBtn = document.getElementById('zip-build-btn');
    const clearBtn = document.getElementById('zip-clear-btn');
    const fileListEl = document.getElementById('zip-file-list');

    const openDrop = document.getElementById('zip-open-dropzone');
    const openInput = document.getElementById('zip-open-input');
    const inspectTitle = document.getElementById('zip-inspect-title');
    const entriesEl = document.getElementById('zip-entries');

    const gzCompInput = document.getElementById('gz-compress-input');
    const gzCompBtn = document.getElementById('gz-compress-btn');
    const gzCompOut = document.getElementById('gz-compress-out');
    const gzDecInput = document.getElementById('gz-decompress-input');
    const gzDecBtn = document.getElementById('gz-decompress-btn');
    const gzDecOut = document.getElementById('gz-decompress-out');

    let queuedFiles = [];

    function setTab(active) {
        [
            [tabCreate, viewCreate, 'create'],
            [tabExtract, viewExtract, 'extract'],
            [tabGzip, viewGzip, 'gzip']
        ].forEach(([btn, view, key]) => {
            const on = key === active;
            btn.classList.toggle('active', on);
            btn.setAttribute('aria-selected', on ? 'true' : 'false');
            view.style.display = on ? '' : 'none';
        });
    }
    tabCreate.addEventListener('click', () => setTab('create'));
    tabExtract.addEventListener('click', () => setTab('extract'));
    tabGzip.addEventListener('click', () => setTab('gzip'));

    function triggerDownload(bytes, name, type = 'application/octet-stream') {
        const blob = new Blob([bytes], { type });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function renderQueuedFiles() {
        fileListEl.textContent = '';
        buildBtn.disabled = queuedFiles.length === 0;
        if (!queuedFiles.length) {
            fileListEl.textContent = 'No files added yet.';
            return;
        }
        queuedFiles.forEach((f, idx) => {
            const row = document.createElement('div');
            row.className = 'flex items-center justify-between gap-sm';
            row.style.cssText = 'padding:8px 0;border-bottom:1px solid var(--color-border);';
            const left = document.createElement('span');
            left.textContent = `${f.name} (${formatArchiveBytes(f.size)})`;
            const rm = document.createElement('button');
            rm.type = 'button';
            rm.className = 'btn btn-ghost btn-sm';
            rm.textContent = 'Remove';
            rm.addEventListener('click', () => { queuedFiles.splice(idx, 1); renderQueuedFiles(); });
            row.append(left, rm);
            fileListEl.appendChild(row);
        });
    }

    function addToQueue(files) {
        Array.from(files || []).forEach(f => queuedFiles.push(f));
        renderQueuedFiles();
    }

    addDrop.addEventListener('click', () => addInput.click());
    addDrop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); addInput.click(); } });
    addInput.addEventListener('change', () => { addToQueue(addInput.files); addInput.value = ''; });
    addDrop.addEventListener('dragover', (e) => { e.preventDefault(); addDrop.classList.add('drag-over'); });
    addDrop.addEventListener('dragleave', () => addDrop.classList.remove('drag-over'));
    addDrop.addEventListener('drop', (e) => { e.preventDefault(); addDrop.classList.remove('drag-over'); addToQueue(e.dataTransfer.files); });

    clearBtn.addEventListener('click', () => { queuedFiles = []; renderQueuedFiles(); });

    buildBtn.addEventListener('click', async () => {
        if (!queuedFiles.length) return;
        buildBtn.disabled = true;
        zipStatus.textContent = 'Compressing ZIP…';
        try {
            let origTotal = 0;
            const entries = [];
            for (const f of queuedFiles) {
                origTotal += f.size;
                entries.push({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) });
            }
            const zipBytes = await buildZipArchive(entries);
            const rawName = (archiveName.value.trim() || 'archive.zip');
            const finalName = rawName.endsWith('.zip') ? rawName : `${rawName}.zip`;
            triggerDownload(zipBytes, finalName, 'application/zip');
            const saved = origTotal > 0 ? ((origTotal - zipBytes.length) / origTotal) * 100 : 0;
            zipStatus.textContent = `Built ${finalName}: ${formatArchiveBytes(origTotal)} → ${formatArchiveBytes(zipBytes.length)} (${saved >= 0 ? '-' : '+'}${Math.abs(saved).toFixed(1)}%)`;
            Toast.show('ZIP downloaded');
        } catch (err) {
            zipStatus.textContent = err.message;
        } finally {
            buildBtn.disabled = queuedFiles.length === 0;
        }
    });

    async function openZipFile(file) {
        if (!file) return;
        entriesEl.textContent = 'Reading ZIP…';
        inspectTitle.textContent = file.name;
        try {
            const bytes = new Uint8Array(await file.arrayBuffer());
            const entries = parseZipDirectory(bytes).filter(e => !e.isDir);
            entriesEl.textContent = '';
            if (!entries.length) {
                entriesEl.textContent = 'Archive contains no files.';
                return;
            }
            entries.forEach(entry => {
                const row = document.createElement('div');
                row.className = 'flex items-center justify-between gap-sm flex-wrap';
                row.style.cssText = 'padding:8px 0;border-bottom:1px solid var(--color-border);';
                const info = document.createElement('span');
                info.className = 'mono text-xs';
                info.textContent = `${entry.name} · ${formatArchiveBytes(entry.compSize)} → ${formatArchiveBytes(entry.uncompSize)} (${entry.method === 8 ? 'DEFLATE' : entry.method === 0 ? 'STORE' : `Method ${entry.method}`})`;

                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'btn btn-secondary btn-sm';
                btn.textContent = 'Extract';
                btn.disabled = entry.method !== 0 && (entry.method !== 8 || typeof DecompressionStream === 'undefined');
                btn.addEventListener('click', async () => {
                    try {
                        const out = entry.method === 0
                            ? entry.compressedData
                            : await streamTransformBytes(entry.compressedData, DecompressionStream, 'deflate-raw');
                        const baseName = entry.name.split('/').pop() || 'extracted';
                        triggerDownload(out, baseName);
                        Toast.show(`Extracted ${baseName}`);
                    } catch (err) {
                        Toast.show(`Extraction failed: ${err.message}`);
                    }
                });
                row.append(info, btn);
                entriesEl.appendChild(row);
            });
            zipStatus.textContent = `${entries.length} file(s) found in ${file.name}`;
        } catch (err) {
            entriesEl.textContent = err.message;
        }
    }

    openDrop.addEventListener('click', () => openInput.click());
    openDrop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openInput.click(); } });
    openInput.addEventListener('change', () => { if (openInput.files[0]) openZipFile(openInput.files[0]); openInput.value = ''; });
    openDrop.addEventListener('dragover', (e) => { e.preventDefault(); openDrop.classList.add('drag-over'); });
    openDrop.addEventListener('dragleave', () => openDrop.classList.remove('drag-over'));
    openDrop.addEventListener('drop', (e) => { e.preventDefault(); openDrop.classList.remove('drag-over'); if (e.dataTransfer.files[0]) openZipFile(e.dataTransfer.files[0]); });

    gzCompBtn.addEventListener('click', async () => {
        const file = gzCompInput.files[0];
        if (!file) { Toast.show('Select a file first'); return; }
        if (typeof CompressionStream === 'undefined') { gzCompOut.textContent = 'CompressionStream API is unavailable in this browser.'; return; }
        const raw = new Uint8Array(await file.arrayBuffer());
        const out = await streamTransformBytes(raw, CompressionStream, 'gzip');
        triggerDownload(out, `${file.name}.gz`, 'application/gzip');
        const saved = raw.length ? ((raw.length - out.length) / raw.length) * 100 : 0;
        gzCompOut.textContent = `${formatArchiveBytes(raw.length)} → ${formatArchiveBytes(out.length)} (${saved >= 0 ? '-' : '+'}${Math.abs(saved).toFixed(1)}%)`;
        Toast.show('Gzip file downloaded');
    });

    gzDecBtn.addEventListener('click', async () => {
        const file = gzDecInput.files[0];
        if (!file) { Toast.show('Select a .gz file first'); return; }
        if (typeof DecompressionStream === 'undefined') { gzDecOut.textContent = 'DecompressionStream API is unavailable in this browser.'; return; }
        try {
            const raw = new Uint8Array(await file.arrayBuffer());
            const out = await streamTransformBytes(raw, DecompressionStream, 'gzip');
            const outName = file.name.replace(/\.gz$/i, '') || 'decompressed.bin';
            triggerDownload(out, outName);
            gzDecOut.textContent = `${formatArchiveBytes(raw.length)} → ${formatArchiveBytes(out.length)} (${outName})`;
            Toast.show('Decompressed file downloaded');
        } catch (err) {
            gzDecOut.textContent = `Invalid Gzip file: ${err.message}`;
        }
    });

    if (typeof UtilifyShared !== 'undefined') {
        UtilifyShared.consumeFile('file-compressor').then(file => {
            if (!file) return;
            if (file.name.toLowerCase().endsWith('.zip')) {
                setTab('extract');
                openZipFile(file);
            } else {
                setTab('create');
                addToQueue([file]);
            }
            Toast.show(`Loaded ${file.name}`);
        });
    }
});

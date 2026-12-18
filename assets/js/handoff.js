/* ========================================
   UTILIFY — Ephemeral Handoff, Shared ZIP,
   Split-Curtain Scrubber & Global Drop Sheet
   ======================================== */

const UtilifyShared = (() => {
    const DB_NAME = 'utilify-ephemeral-handoff';
    const STORE_NAME = 'blobs';
    const TTL_MS = 5 * 60 * 1000;

    // --- Shared CRC32 + Pure-JS DEFLATE ZIP Builder ---
    const CRC32_TABLE = (() => {
        const table = new Uint32Array(256);
        for (let i = 0; i < 256; i++) {
            let c = i;
            for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
            table[i] = c >>> 0;
        }
        return table;
    })();

    function crc32(bytes) {
        let crc = 0xFFFFFFFF;
        for (let i = 0; i < bytes.length; i++) crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
        return (crc ^ 0xFFFFFFFF) >>> 0;
    }

    function sanitizeZipName(name) {
        return String(name || 'file')
            .replace(/\\/g, '/')
            .replace(/^\/+/, '')
            .split('/')
            .filter(seg => seg && seg !== '.' && seg !== '..')
            .join('/') || 'file';
    }

    async function deflateRaw(bytes) {
        const stream = new CompressionStream('deflate-raw');
        const writer = stream.writable.getWriter();
        writer.write(bytes);
        writer.close();
        const reader = stream.readable.getReader();
        const chunks = [];
        let total = 0;
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value);
            total += value.length;
        }
        const out = new Uint8Array(total);
        let pos = 0;
        for (const c of chunks) { out.set(c, pos); pos += c.length; }
        return out;
    }

    async function buildZip(entries) {
        const encoder = new TextEncoder();
        const useDeflate = typeof CompressionStream !== 'undefined';
        const localParts = [];
        const centralParts = [];
        let offset = 0;

        for (const entry of entries) {
            const clean = sanitizeZipName(entry.name);
            const nameBytes = encoder.encode(clean);
            const raw = entry.data instanceof Uint8Array
                ? entry.data
                : entry.data instanceof Blob
                    ? new Uint8Array(await entry.data.arrayBuffer())
                    : new Uint8Array(entry.data);
            const sum = crc32(raw);

            let method = 0;
            let payload = raw;
            if (useDeflate && raw.length > 0) {
                try {
                    const def = await deflateRaw(raw);
                    if (def.length < raw.length) { method = 8; payload = def; }
                } catch { /* fallback to STORE */ }
            }

            const local = new Uint8Array(30 + nameBytes.length);
            const lv = new DataView(local.buffer);
            lv.setUint32(0, 0x04034B50, true);
            lv.setUint16(4, 20, true);
            lv.setUint16(6, 0x0800, true);
            lv.setUint16(8, method, true);
            lv.setUint16(12, 0x21, true);
            lv.setUint32(14, sum, true);
            lv.setUint32(18, payload.length, true);
            lv.setUint32(22, raw.length, true);
            lv.setUint16(26, nameBytes.length, true);
            local.set(nameBytes, 30);

            const central = new Uint8Array(46 + nameBytes.length);
            const cv = new DataView(central.buffer);
            cv.setUint32(0, 0x02014B50, true);
            cv.setUint16(4, 20, true);
            cv.setUint16(6, 20, true);
            cv.setUint16(8, 0x0800, true);
            cv.setUint16(10, method, true);
            cv.setUint16(14, 0x21, true);
            cv.setUint32(16, sum, true);
            cv.setUint32(20, payload.length, true);
            cv.setUint32(24, raw.length, true);
            cv.setUint16(28, nameBytes.length, true);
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
        ev.setUint16(8, entries.length, true);
        ev.setUint16(10, entries.length, true);
        ev.setUint32(12, centralSize, true);
        ev.setUint32(16, offset, true);

        const parts = [...localParts, ...centralParts, eocd];
        const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
        let pos = 0;
        for (const p of parts) { out.set(p, pos); pos += p.length; }
        return out;
    }

    // --- Ephemeral IndexedDB Blob Handoff (auto-deletes on read or after 5m) ---
    function openDb() {
        return new Promise((resolve, reject) => {
            if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB unavailable')); return; }
            const req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = () => {
                if (!req.result.objectStoreNames.contains(STORE_NAME)) {
                    req.result.createObjectStore(STORE_NAME);
                }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    async function sendFile(targetSlug, blob, name) {
        const db = await openDb();
        await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).put({
                blob,
                name: name || 'handoff-file',
                type: blob.type || 'application/octet-stream',
                createdAt: Date.now()
            }, targetSlug);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
        db.close();
        const inPages = window.location.pathname.includes('/pages/');
        window.location.href = inPages ? `${targetSlug}.html` : `pages/${targetSlug}.html`;
    }

    async function consumeFile(expectedSlug) {
        try {
            const db = await openDb();
            const record = await new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readwrite');
                const store = tx.objectStore(STORE_NAME);
                const getReq = store.get(expectedSlug);
                getReq.onsuccess = () => {
                    const val = getReq.result;
                    if (val) store.delete(expectedSlug);
                    resolve(val || null);
                };
                getReq.onerror = () => reject(getReq.error);
            });
            db.close();
            if (!record || !record.blob) return null;
            if (Date.now() - (record.createdAt || 0) > TTL_MS) return null;
            return new File([record.blob], record.name, { type: record.type });
        } catch {
            return null;
        }
    }

    // --- Interactive Before/After Split-Curtain Scrubber ---
    function mountCurtain(container, beforeUrl, afterUrl, beforeLabel = 'Original', afterLabel = 'Processed') {
        container.textContent = '';
        container.className = 'curtain-compare';

        const imgAfter = document.createElement('img');
        imgAfter.src = afterUrl;
        imgAfter.alt = afterLabel;
        imgAfter.className = 'curtain-img curtain-after';
        imgAfter.draggable = false;

        const clipWrap = document.createElement('div');
        clipWrap.className = 'curtain-before-wrap';

        const imgBefore = document.createElement('img');
        imgBefore.src = beforeUrl;
        imgBefore.alt = beforeLabel;
        imgBefore.className = 'curtain-img curtain-before';
        imgBefore.draggable = false;
        clipWrap.appendChild(imgBefore);

        const tagBefore = document.createElement('span');
        tagBefore.className = 'curtain-tag curtain-tag-left';
        tagBefore.textContent = beforeLabel;

        const tagAfter = document.createElement('span');
        tagAfter.className = 'curtain-tag curtain-tag-right';
        tagAfter.textContent = afterLabel;

        const divider = document.createElement('div');
        divider.className = 'curtain-divider';
        divider.setAttribute('role', 'slider');
        divider.setAttribute('tabindex', '0');
        divider.setAttribute('aria-label', `Compare ${beforeLabel} and ${afterLabel}`);
        divider.setAttribute('aria-valuemin', '0');
        divider.setAttribute('aria-valuemax', '100');
        divider.setAttribute('aria-valuenow', '50');

        const knob = document.createElement('span');
        knob.className = 'curtain-knob';
        knob.setAttribute('aria-hidden', 'true');
        knob.textContent = '↔';
        divider.appendChild(knob);

        let pct = 50;
        const setPos = (nextPct) => {
            pct = Math.max(0, Math.min(100, nextPct));
            // Subtle magnetic detent right around 50%
            if (Math.abs(pct - 50) < 1.2) pct = 50;
            clipWrap.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
            divider.style.left = `${pct}%`;
            divider.setAttribute('aria-valuenow', String(Math.round(pct)));
        };

        const updateFromPointer = (clientX) => {
            const rect = container.getBoundingClientRect();
            if (!rect.width) return;
            setPos(((clientX - rect.left) / rect.width) * 100);
        };

        let dragging = false;
        container.addEventListener('pointerdown', (e) => {
            dragging = true;
            container.setPointerCapture(e.pointerId);
            updateFromPointer(e.clientX);
        });
        container.addEventListener('pointermove', (e) => {
            if (dragging) updateFromPointer(e.clientX);
        });
        container.addEventListener('pointerup', () => { dragging = false; });
        container.addEventListener('pointercancel', () => { dragging = false; });

        divider.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowLeft') { e.preventDefault(); setPos(pct - 5); }
            else if (e.key === 'ArrowRight') { e.preventDefault(); setPos(pct + 5); }
            else if (e.key === 'Home') { e.preventDefault(); setPos(0); }
            else if (e.key === 'End') { e.preventDefault(); setPos(100); }
        });

        container.append(imgAfter, clipWrap, tagBefore, tagAfter, divider);
        setPos(50);
    }

    // --- Global Drag-Anywhere Smart Drop Overlay (Homepage) ---
    function suggestToolsForFile(file) {
        const type = (file.type || '').toLowerCase();
        const name = (file.name || '').toLowerCase();
        if (type === 'image/svg+xml' || name.endsWith('.svg')) {
            return [
                { slug: 'svg-optimizer', label: 'SVG Optimizer & Exporter' },
                { slug: 'favicon-generator', label: 'Favicon & App Icon Pack' },
                { slug: 'image-compressor', label: 'Image Compressor' }
            ];
        }
        if (type.startsWith('image/')) {
            return [
                { slug: 'metadata-scrubber', label: 'Metadata & AI Scrubber' },
                { slug: 'image-compressor', label: 'Image Compressor' },
                { slug: 'color-extractor', label: 'Image Color Extractor' },
                { slug: 'screenshot-frame', label: 'Screenshot Studio' },
                { slug: 'watermark-studio', label: 'Watermark & Proofing Studio' },
                { slug: 'image-redactor', label: 'Screenshot Redactor' },
                { slug: 'social-resizer', label: 'Social Media Resizer' },
                { slug: 'favicon-generator', label: 'Favicon & App Icon Pack' },
                { slug: 'images-to-pdf', label: 'Images to PDF' }
            ];
        }
        if (type === 'application/pdf' || name.endsWith('.pdf')) {
            return [
                { slug: 'pdf-splitter', label: 'PDF Page Splitter' },
                { slug: 'local-encryptor', label: 'Local File Encryptor' },
                { slug: 'file-compressor', label: 'ZIP & Gzip Compressor' }
            ];
        }
        if (name.endsWith('.sql')) {
            return [
                { slug: 'sql-formatter', label: 'SQL Formatter' },
                { slug: 'secret-redactor', label: 'PII & Secret Redactor' }
            ];
        }
        if (name.endsWith('.env') || name.startsWith('.env')) {
            return [
                { slug: 'env-diff', label: '.env Diff & Sanitizer' },
                { slug: 'secret-redactor', label: 'PII & Secret Redactor' }
            ];
        }
        if (type.startsWith('video/') || type.startsWith('audio/')) {
            return [
                { slug: 'media-compressor', label: 'Video & Audio Compressor' },
                { slug: 'file-compressor', label: 'ZIP & Gzip Compressor' }
            ];
        }
        if (name.endsWith('.zip') || name.endsWith('.gz')) {
            return [
                { slug: 'file-compressor', label: 'ZIP & Gzip Compressor' },
                { slug: 'local-encryptor', label: 'Local File Encryptor' }
            ];
        }
        if (name.endsWith('.csv') || name.endsWith('.tsv')) {
            return [
                { slug: 'csv-converter', label: 'CSV Converter' },
                { slug: 'file-compressor', label: 'ZIP & Gzip Compressor' }
            ];
        }
        return [
            { slug: 'file-compressor', label: 'ZIP & Gzip Compressor' },
            { slug: 'local-encryptor', label: 'Local File Encryptor' }
        ];
    }

    function initGlobalDrop() {
        if (window.location.pathname.includes('/pages/')) return;
        let dragDepth = 0;
        let overlay = null;
        let pendingFile = null;

        function ensureOverlay() {
            if (overlay) return overlay;
            overlay = document.createElement('div');
            overlay.className = 'global-drop-overlay';
            overlay.setAttribute('role', 'dialog');
            overlay.setAttribute('aria-modal', 'true');
            overlay.setAttribute('aria-label', 'Drop file to open tool');

            const sheet = document.createElement('div');
            sheet.className = 'global-drop-sheet';
            overlay.appendChild(sheet);

            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) closeOverlay();
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && overlay.classList.contains('open')) closeOverlay();
            });
            document.body.appendChild(overlay);
            return overlay;
        }

        function closeOverlay() {
            dragDepth = 0;
            pendingFile = null;
            if (overlay) overlay.classList.remove('open');
        }

        function showDropPrompt() {
            const ov = ensureOverlay();
            const sheet = ov.querySelector('.global-drop-sheet');
            sheet.textContent = '';
            const h = document.createElement('h2');
            h.textContent = 'Drop file anywhere';
            const p = document.createElement('p');
            p.className = 'text-secondary';
            p.textContent = 'Utilify will route images, video, audio, SVGs, CSVs, or archives directly into a local browser tool.';
            sheet.append(h, p);
            ov.classList.add('open');
        }

        function showFileRouter(file) {
            pendingFile = file;
            const ov = ensureOverlay();
            const sheet = ov.querySelector('.global-drop-sheet');
            sheet.textContent = '';

            const h = document.createElement('h2');
            h.textContent = `Open "${file.name}" with…`;

            const meta = document.createElement('p');
            meta.className = 'text-xs text-tertiary mono';
            meta.textContent = `${(file.size / 1024).toFixed(1)} KB · ${file.type || 'file'} · stays 100% in your browser`;

            const list = document.createElement('div');
            list.className = 'global-drop-actions';

            suggestToolsForFile(file).forEach(opt => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'btn btn-secondary';
                btn.textContent = opt.label;
                btn.addEventListener('click', () => {
                    if (pendingFile) sendFile(opt.slug, pendingFile, pendingFile.name);
                });
                list.appendChild(btn);
            });

            const cancel = document.createElement('button');
            cancel.type = 'button';
            cancel.className = 'btn btn-ghost btn-sm';
            cancel.textContent = 'Cancel';
            cancel.addEventListener('click', closeOverlay);

            sheet.append(h, meta, list, cancel);
            ov.classList.add('open');
        }

        window.addEventListener('dragenter', (e) => {
            if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
            dragDepth++;
            if (dragDepth === 1) showDropPrompt();
        });
        window.addEventListener('dragover', (e) => {
            if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
            e.preventDefault();
        });
        window.addEventListener('dragleave', () => {
            if (dragDepth > 0) dragDepth--;
            if (dragDepth === 0 && !pendingFile) closeOverlay();
        });
        window.addEventListener('drop', (e) => {
            if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
            e.preventDefault();
            dragDepth = 0;
            showFileRouter(e.dataTransfer.files[0]);
        });
    }

    // --- Ephemeral Cross-Tool Text Handoff (sessionStorage, 5-min TTL, auto-deleted on read) ---
    function sendText(targetSlug, text) {
        if (!targetSlug) return false;
        const key = `utilify-handoff-text:${targetSlug}`;
        try {
            sessionStorage.setItem(key, JSON.stringify({ text: String(text || ''), createdAt: Date.now() }));
        } catch {
            return false;
        }
        const prefix = (typeof window !== 'undefined' && window.location.pathname.includes('/pages/')) ? '' : 'pages/';
        if (typeof window !== 'undefined') window.location.href = `${prefix}${targetSlug}.html`;
        return true;
    }

    function consumeText(slug) {
        if (!slug || typeof sessionStorage === 'undefined') return null;
        const key = `utilify-handoff-text:${slug}`;
        try {
            const raw = sessionStorage.getItem(key);
            if (!raw) return null;
            sessionStorage.removeItem(key);
            const parsed = JSON.parse(raw);
            if (!parsed || Date.now() - parsed.createdAt > TTL_MS) return null;
            return parsed.text;
        } catch {
            return null;
        }
    }

    if (typeof document !== 'undefined') {
        document.addEventListener('DOMContentLoaded', initGlobalDrop);
    }

    return { buildZip, sendFile, consumeFile, sendText, consumeText, mountCurtain, suggestToolsForFile };
})();

/* ========================================
   UTILIFY — PDF Page Inspector & Splitter
   Pure-JS local PDF 1.x parser & extractor
   ======================================== */

function parsePageRangeSpec(spec, maxPages) {
    const raw = String(spec || '').trim();
    if (!raw) throw new Error('Enter at least one page number or range (e.g. 1, 3-5).');
    const out = [];
    for (const token of raw.split(',')) {
        const t = token.trim();
        if (!t) continue;
        const m = /^(\d+)\s*-\s*(\d+)$/.exec(t);
        if (m) {
            const a = parseInt(m[1], 10);
            const b = parseInt(m[2], 10);
            if (a < 1 || b < 1 || a > maxPages || b > maxPages) {
                throw new Error(`Range "${t}" is outside 1–${maxPages}.`);
            }
            const step = a <= b ? 1 : -1;
            for (let p = a; step > 0 ? p <= b : p >= b; p += step) out.push(p);
        } else if (/^\d+$/.test(t)) {
            const n = parseInt(t, 10);
            if (n < 1 || n > maxPages) throw new Error(`Page ${n} is outside 1–${maxPages}.`);
            out.push(n);
        } else {
            throw new Error(`Invalid page token "${t}".`);
        }
    }
    if (!out.length) throw new Error('No pages selected.');
    return out;
}

function bytesToLatin1(bytes) {
    const chunkSize = 0x8000;
    const parts = [];
    for (let i = 0; i < bytes.length; i += chunkSize) {
        parts.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
    }
    return parts.join('');
}

function latin1ToBytes(str) {
    const out = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xFF;
    return out;
}

function parsePdfObjects(bytes) {
    const text = bytesToLatin1(bytes);
    const verMatch = /%PDF-(\d+\.\d+)/.exec(text.slice(0, 64));
    if (!verMatch) throw new Error('File is not a valid PDF document.');
    if (/\/Encrypt\b/.test(text)) {
        throw new Error('Encrypted/password-protected PDFs cannot be split locally without decrypting first.');
    }

    const objects = new Map();
    const objRe = /(?:^|[\r\n])(\d+)\s+(\d+)\s+obj\b/g;
    let match;
    while ((match = objRe.exec(text)) !== null) {
        const objNum = parseInt(match[1], 10);
        const bodyStart = match.index + match[0].length;
        // Skip binary streams cleanly if present inside this object
        const endObjIdx = text.indexOf('endobj', bodyStart);
        if (endObjIdx === -1) continue;
        const streamIdx = text.indexOf('stream', bodyStart);
        let actualEnd = endObjIdx;
        if (streamIdx !== -1 && streamIdx < endObjIdx) {
            const endStreamIdx = text.indexOf('endstream', streamIdx + 6);
            if (endStreamIdx !== -1) {
                const afterStream = text.indexOf('endobj', endStreamIdx + 9);
                if (afterStream !== -1) actualEnd = afterStream;
            }
        }
        const body = text.slice(bodyStart, actualEnd).trim();
        objects.set(objNum, body);
        objRe.lastIndex = actualEnd + 6;
    }

    // Locate Catalog (/Type /Catalog) or trailer /Root
    let rootNum = null;
    const rootMatches = [...text.matchAll(/\/Root\s+(\d+)\s+\d+\s+R/g)];
    if (rootMatches.length) rootNum = parseInt(rootMatches[rootMatches.length - 1][1], 10);
    if (!rootNum || !objects.has(rootNum)) {
        for (const [num, body] of objects.entries()) {
            if (/\/Type\s*\/Catalog\b/.test(body)) { rootNum = num; break; }
        }
    }
    if (!rootNum || !objects.has(rootNum)) {
        throw new Error('This PDF uses compressed object streams (PDF 1.5+ ObjStm) which are not yet supported by the lightweight local splitter.');
    }

    const catalog = objects.get(rootNum);
    const pagesRef = /\/Pages\s+(\d+)\s+\d+\s+R/.exec(catalog);
    if (!pagesRef) throw new Error('Could not locate /Pages tree in PDF catalog.');

    const pageList = [];
    const visited = new Set();

    function walkPages(nodeNum, inherited = {}) {
        if (visited.has(nodeNum) || !objects.has(nodeNum)) return;
        visited.add(nodeNum);
        const body = objects.get(nodeNum);
        const nextInherited = { ...inherited };
        const mb = /\/MediaBox\s*(\[[^\]]+\])/.exec(body);
        if (mb) nextInherited.mediaBox = mb[1];
        const resRef = /\/Resources\s+(\d+\s+\d+\s+R|<<[\s\S]*?>>)/.exec(body);
        if (resRef) nextInherited.resources = resRef[1];

        if (/\/Type\s*\/Pages\b/.test(body) && /\/Kids\s*\[/.test(body)) {
            const kidsMatch = /\/Kids\s*\[([\s\S]*?)\]/.exec(body);
            if (kidsMatch) {
                for (const m of kidsMatch[1].matchAll(/(\d+)\s+\d+\s+R/g)) {
                    walkPages(parseInt(m[1], 10), nextInherited);
                }
            }
        } else if (/\/Type\s*\/Page\b/.test(body)) {
            pageList.push({ objNum: nodeNum, inherited: nextInherited });
        }
    }

    walkPages(parseInt(pagesRef[1], 10), {});
    if (!pageList.length) {
        throw new Error('Could not resolve uncompressed /Page entries (PDF may use ObjStm compression).');
    }

    return { version: verMatch[1], objects, pages: pageList };
}

function extractPdfPages(bytes, oneBasedPages) {
    const parsed = parsePdfObjects(bytes);
    const selected = oneBasedPages.map(n => {
        if (n < 1 || n > parsed.pages.length) throw new Error(`Page ${n} out of bounds (1–${parsed.pages.length}).`);
        return parsed.pages[n - 1];
    });

    // Reserve object 1 = Catalog, object 2 = Pages tree
    const newObjects = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        '' // placeholder for /Pages
    ];

    const sharedMap = new Map(); // oldObjNum -> newObjNum (for non-page dependencies)

    function cloneDependency(oldNum) {
        if (sharedMap.has(oldNum)) return sharedMap.get(oldNum);
        const raw = parsed.objects.get(oldNum);
        if (raw == null) return oldNum;
        const newNum = newObjects.length + 1;
        sharedMap.set(oldNum, newNum);
        newObjects.push(''); // reserve slot
        // Split dictionary vs binary stream so we only rewrite refs outside binary streams
        const streamIdx = raw.indexOf('stream');
        let rewritten;
        if (streamIdx !== -1) {
            const head = raw.slice(0, streamIdx).replace(/(\d+)\s+0\s+R\b/g, (m, ref) => {
                const rn = parseInt(ref, 10);
                return parsed.objects.has(rn) ? `${cloneDependency(rn)} 0 R` : m;
            });
            rewritten = head + raw.slice(streamIdx);
        } else {
            rewritten = raw.replace(/(\d+)\s+0\s+R\b/g, (m, ref) => {
                const rn = parseInt(ref, 10);
                return parsed.objects.has(rn) ? `${cloneDependency(rn)} 0 R` : m;
            });
        }
        newObjects[newNum - 1] = rewritten;
        return newNum;
    }

    const newPageNums = [];
    for (const page of selected) {
        const rawPage = parsed.objects.get(page.objNum);
        const pageNewNum = newObjects.length + 1;
        newPageNums.push(pageNewNum);
        newObjects.push('');

        // Strip old /Parent reference, rewrite dependencies, ensure /Parent 2 0 R and inherited /MediaBox
        let cleaned = rawPage.replace(/\/Parent\s+\d+\s+\d+\s+R/g, '/Parent 2 0 R');
        if (!/\/MediaBox\b/.test(cleaned) && page.inherited.mediaBox) {
            cleaned = cleaned.replace('<<', `<< /MediaBox ${page.inherited.mediaBox} `);
        }
        if (!/\/Resources\b/.test(cleaned) && page.inherited.resources) {
            cleaned = cleaned.replace('<<', `<< /Resources ${page.inherited.resources} `);
        }

        const rewritten = cleaned.replace(/(\d+)\s+0\s+R\b/g, (m, ref) => {
            const rn = parseInt(ref, 10);
            if (rn === 2 && m === '2 0 R' && cleaned.includes('/Parent 2 0 R')) return m;
            return parsed.objects.has(rn) ? `${cloneDependency(rn)} 0 R` : m;
        });
        // Re-assert /Parent 2 0 R in case object 2 existed in original PDF
        const finalPage = rewritten.replace(/\/Parent\s+\d+\s+\d+\s+R/g, '/Parent 2 0 R');
        newObjects[pageNewNum - 1] = finalPage;
    }

    newObjects[1] = `<< /Type /Pages /Kids [${newPageNums.map(n => `${n} 0 R`).join(' ')}] /Count ${newPageNums.length} >>`;

    // Assemble binary PDF with exact byte offsets
    const chunks = [];
    const offsets = [0];
    let pos = 0;
    const pushStr = (s) => {
        const b = latin1ToBytes(s);
        chunks.push(b);
        pos += b.length;
    };

    pushStr(`%PDF-${parsed.version}\n%\xE2\xE3\xCF\xD3\n`);
    for (let i = 0; i < newObjects.length; i++) {
        offsets.push(pos);
        pushStr(`${i + 1} 0 obj\n${newObjects[i]}\nendobj\n`);
    }

    const xrefStart = pos;
    pushStr(`xref\n0 ${newObjects.length + 1}\n0000000000 65535 f \n`);
    for (let i = 1; i <= newObjects.length; i++) {
        pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }
    pushStr(`trailer\n<< /Size ${newObjects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

    const total = chunks.reduce((s, c) => s + c.length, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) { out.set(c, offset); offset += c.length; }
    return out;
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        const dropzone = document.getElementById('pdf-dropzone');
        const fileInput = document.getElementById('pdf-file-input');
        const rangeEl = document.getElementById('pdf-range');
        const selAllBtn = document.getElementById('pdf-sel-all');
        const selOddBtn = document.getElementById('pdf-sel-odd');
        const selEvenBtn = document.getElementById('pdf-sel-even');
        const selRevBtn = document.getElementById('pdf-sel-reverse');
        const extractBtn = document.getElementById('pdf-extract-btn');
        const errorEl = document.getElementById('pdf-error');
        const infoPanel = document.getElementById('pdf-info-panel');
        const filenameEl = document.getElementById('pdf-filename');
        const versionEl = document.getElementById('pdf-version');
        const pageCountEl = document.getElementById('pdf-page-count');
        const fileSizeEl = document.getElementById('pdf-file-size');
        const selectedCountEl = document.getElementById('pdf-selected-count');
        const pagesListEl = document.getElementById('pdf-pages-list');
        if (!dropzone) return;

        let loadedBytes = null;
        let loadedPages = 0;
        let baseName = 'document';

        function syncSelectedCount() {
            if (!loadedPages) return;
            try {
                const list = parsePageRangeSpec(rangeEl.value, loadedPages);
                selectedCountEl.textContent = String(list.length);
                errorEl.style.display = 'none';
                extractBtn.disabled = false;
            } catch (err) {
                selectedCountEl.textContent = '0';
                errorEl.textContent = err.message;
                errorEl.style.display = 'block';
                extractBtn.disabled = true;
            }
        }

        async function loadPdfFile(file) {
            if (!file) return;
            errorEl.style.display = 'none';
            try {
                const bytes = new Uint8Array(await file.arrayBuffer());
                const info = parsePdfObjects(bytes);
                loadedBytes = bytes;
                loadedPages = info.pages.length;
                baseName = file.name.replace(/\.pdf$/i, '') || 'document';

                filenameEl.textContent = file.name;
                versionEl.textContent = `PDF ${info.version}`;
                pageCountEl.textContent = String(loadedPages);
                fileSizeEl.textContent = `${(bytes.length / 1024).toFixed(1)} KB`;
                rangeEl.value = loadedPages === 1 ? '1' : `1-${loadedPages}`;

                [rangeEl, selAllBtn, selOddBtn, selEvenBtn, selRevBtn, extractBtn].forEach(el => { el.disabled = false; });
                infoPanel.style.display = '';

                pagesListEl.textContent = '';
                for (let p = 1; p <= Math.min(loadedPages, 60); p++) {
                    const chip = document.createElement('button');
                    chip.type = 'button';
                    chip.className = 'btn btn-ghost btn-sm mono';
                    chip.textContent = `p.${p}`;
                    chip.addEventListener('click', () => {
                        rangeEl.value = rangeEl.value.trim() ? `${rangeEl.value.trim()}, ${p}` : String(p);
                        syncSelectedCount();
                    });
                    pagesListEl.appendChild(chip);
                }
                syncSelectedCount();
            } catch (err) {
                loadedBytes = null;
                loadedPages = 0;
                infoPanel.style.display = 'none';
                [rangeEl, selAllBtn, selOddBtn, selEvenBtn, selRevBtn, extractBtn].forEach(el => { el.disabled = true; });
                errorEl.textContent = err.message || 'Could not inspect PDF.';
                errorEl.style.display = 'block';
            }
        }

        rangeEl.addEventListener('input', syncSelectedCount);
        selAllBtn.addEventListener('click', () => { rangeEl.value = `1-${loadedPages}`; syncSelectedCount(); });
        selOddBtn.addEventListener('click', () => {
            const odds = [];
            for (let i = 1; i <= loadedPages; i += 2) odds.push(i);
            rangeEl.value = odds.join(', ');
            syncSelectedCount();
        });
        selEvenBtn.addEventListener('click', () => {
            const evens = [];
            for (let i = 2; i <= loadedPages; i += 2) evens.push(i);
            rangeEl.value = evens.length ? evens.join(', ') : '1';
            syncSelectedCount();
        });
        selRevBtn.addEventListener('click', () => {
            rangeEl.value = `${loadedPages}-1`;
            syncSelectedCount();
        });

        extractBtn.addEventListener('click', () => {
            if (!loadedBytes || !loadedPages) return;
            try {
                const pages = parsePageRangeSpec(rangeEl.value, loadedPages);
                const outBytes = extractPdfPages(loadedBytes, pages);
                const url = URL.createObjectURL(new Blob([outBytes], { type: 'application/pdf' }));
                const a = document.createElement('a');
                a.href = url;
                a.download = `${baseName}-extracted-${pages.length}p.pdf`;
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                Toast.show(`Extracted ${pages.length} page${pages.length === 1 ? '' : 's'}`);
            } catch (err) {
                errorEl.textContent = err.message || 'Extraction failed.';
                errorEl.style.display = 'block';
            }
        });

        dropzone.addEventListener('click', () => fileInput.click());
        dropzone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
        fileInput.addEventListener('change', () => { if (fileInput.files[0]) loadPdfFile(fileInput.files[0]); fileInput.value = ''; });
        dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('drag-over'); });
        dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
        dropzone.addEventListener('drop', (e) => { e.preventDefault(); dropzone.classList.remove('drag-over'); if (e.dataTransfer.files[0]) loadPdfFile(e.dataTransfer.files[0]); });

        if (typeof UtilifyShared !== 'undefined' && typeof UtilifyShared.consumeFile === 'function') {
            UtilifyShared.consumeFile('pdf-splitter').then(file => {
                if (file) { loadPdfFile(file); Toast.show(`Loaded ${file.name}`); }
            });
        }
    });
}

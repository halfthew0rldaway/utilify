// Pure-JS PDF 1.4 multi-page JPEG builder (zero dependencies)
function buildPdfFromJpegs(pages) {
    if (!pages || !pages.length) throw new Error('At least one page is required');
    const encoder = new TextEncoder();
    const chunks = [];
    const offsets = [0];
    let byteLen = 0;

    const pushBytes = (arr) => { chunks.push(arr); byteLen += arr.length; };
    const pushStr = (str) => pushBytes(encoder.encode(str));

    pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

    // Object numbering:
    // 1 = Catalog, 2 = Pages, then per page i (0-based):
    // imgObj = 3 + i*3, contentObj = 4 + i*3, pageObj = 5 + i*3
    const totalObjs = 2 + pages.length * 3;
    const pageRefs = pages.map((_, i) => `${5 + i * 3} 0 R`).join(' ');

    const startObj = (num) => {
        offsets[num] = byteLen;
        pushStr(`${num} 0 obj\n`);
    };

    startObj(1);
    pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    startObj(2);
    pushStr(`<< /Type /Pages /Kids [${pageRefs}] /Count ${pages.length} >>\nendobj\n`);

    pages.forEach((p, i) => {
        const imgId = 3 + i * 3;
        const contentId = 4 + i * 3;
        const pageId = 5 + i * 3;

        startObj(imgId);
        pushStr(`<< /Type /XObject /Subtype /Image /Width ${p.imgWidth} /Height ${p.imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpegBytes.length} >>\nstream\n`);
        pushBytes(p.jpegBytes);
        pushStr('\nendstream\nendobj\n');

        const drawCmd = `q\n${p.drawW.toFixed(2)} 0 0 ${p.drawH.toFixed(2)} ${p.drawX.toFixed(2)} ${p.drawY.toFixed(2)} cm\n/Im0 Do\nQ\n`;
        const cmdBytes = encoder.encode(drawCmd);

        startObj(contentId);
        pushStr(`<< /Length ${cmdBytes.length} >>\nstream\n`);
        pushBytes(cmdBytes);
        pushStr('endstream\nendobj\n');

        startObj(pageId);
        pushStr(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.pageW.toFixed(2)} ${p.pageH.toFixed(2)}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`);
    });

    const xrefOffset = byteLen;
    pushStr(`xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`);
    for (let id = 1; id <= totalObjs; id++) {
        pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
    }
    pushStr(`trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

    const out = new Uint8Array(byteLen);
    let pos = 0;
    for (const c of chunks) { out.set(c, pos); pos += c.length; }
    return out;
}

document.addEventListener('DOMContentLoaded', () => {
    const dropzone = document.getElementById('pdf-dropzone');
    const fileInput = document.getElementById('pdf-file-input');
    const sizeSelect = document.getElementById('pdf-page-size');
    const marginSelect = document.getElementById('pdf-margin');
    const filenameInput = document.getElementById('pdf-filename');
    const buildBtn = document.getElementById('pdf-build-btn');
    const clearBtn = document.getElementById('pdf-clear-btn');
    const statusEl = document.getElementById('pdf-status');
    const countEl = document.getElementById('pdf-page-count');
    const pagesEl = document.getElementById('pdf-pages');

    let items = [];

    function renderList() {
        pagesEl.textContent = '';
        countEl.textContent = `Pages (${items.length})`;
        buildBtn.disabled = items.length === 0;
        if (!items.length) {
            pagesEl.textContent = 'No pages added yet.';
            return;
        }
        items.forEach((item, idx) => {
            const row = document.createElement('div');
            row.className = 'flex items-center justify-between gap-sm flex-wrap';
            row.style.cssText = 'padding:8px 0;border-bottom:1px solid var(--color-border);';

            const left = document.createElement('div');
            left.className = 'flex items-center gap-sm';
            const thumb = document.createElement('img');
            thumb.src = item.thumbUrl;
            thumb.alt = item.file.name;
            thumb.style.cssText = 'width:44px;height:44px;object-fit:cover;border-radius:3px;border:1px solid var(--color-border);';
            const label = document.createElement('span');
            label.textContent = `${idx + 1}. ${item.file.name} (${item.width}×${item.height})`;
            left.append(thumb, label);

            const btns = document.createElement('div');
            btns.className = 'flex gap-xs';
            const up = document.createElement('button');
            up.type = 'button'; up.className = 'btn btn-ghost btn-sm'; up.textContent = 'Up'; up.disabled = idx === 0;
            up.addEventListener('click', () => { [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]]; renderList(); });
            const down = document.createElement('button');
            down.type = 'button'; down.className = 'btn btn-ghost btn-sm'; down.textContent = 'Down'; down.disabled = idx === items.length - 1;
            down.addEventListener('click', () => { [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]]; renderList(); });
            const rm = document.createElement('button');
            rm.type = 'button'; rm.className = 'btn btn-ghost btn-sm'; rm.textContent = 'Remove';
            rm.addEventListener('click', () => { URL.revokeObjectURL(item.thumbUrl); items.splice(idx, 1); renderList(); });
            btns.append(up, down, rm);

            row.append(left, btns);
            pagesEl.appendChild(row);
        });
    }

    async function addFiles(fileList) {
        const valid = Array.from(fileList || []).filter(f => f.type.startsWith('image/'));
        for (const file of valid) {
            const thumbUrl = URL.createObjectURL(file);
            try {
                const img = await new Promise((res, rej) => {
                    const el = new Image();
                    el.onload = () => res(el);
                    el.onerror = rej;
                    el.src = thumbUrl;
                });
                items.push({ file, img, thumbUrl, width: img.naturalWidth, height: img.naturalHeight });
            } catch {
                URL.revokeObjectURL(thumbUrl);
            }
        }
        renderList();
        statusEl.textContent = `${items.length} page(s) ready.`;
    }

    buildBtn.addEventListener('click', async () => {
        if (!items.length) return;
        buildBtn.disabled = true;
        statusEl.textContent = 'Generating PDF locally…';
        try {
            const mode = sizeSelect.value;
            const margin = parseInt(marginSelect.value, 10) || 0;
            const pages = [];

            for (const item of items) {
                const maxSide = 2200;
                const scale = Math.min(1, maxSide / Math.max(item.width, item.height));
                const w = Math.max(1, Math.round(item.width * scale));
                const h = Math.max(1, Math.round(item.height * scale));
                const c = document.createElement('canvas');
                c.width = w; c.height = h;
                const ctx = c.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, w, h);
                ctx.drawImage(item.img, 0, 0, w, h);
                const jpegBlob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.88));
                const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());

                let pageW, pageH;
                if (mode === 'fit') {
                    pageW = w * 0.75 + margin * 2;
                    pageH = h * 0.75 + margin * 2;
                } else {
                    const [pw, ph] = mode === 'letter' ? [612, 792] : [595.28, 841.89];
                    const landscape = w > h;
                    pageW = landscape ? ph : pw;
                    pageH = landscape ? pw : ph;
                }

                const availW = Math.max(10, pageW - margin * 2);
                const availH = Math.max(10, pageH - margin * 2);
                const fitScale = Math.min(availW / w, availH / h);
                const drawW = w * fitScale;
                const drawH = h * fitScale;
                const drawX = (pageW - drawW) / 2;
                const drawY = (pageH - drawH) / 2;

                pages.push({ imgWidth: w, imgHeight: h, jpegBytes, pageW, pageH, drawW, drawH, drawX, drawY });
            }

            const pdfBytes = buildPdfFromJpegs(pages);
            const rawName = filenameInput.value.trim() || 'document.pdf';
            const outName = rawName.toLowerCase().endsWith('.pdf') ? rawName : `${rawName}.pdf`;
            const url = URL.createObjectURL(new Blob([pdfBytes], { type: 'application/pdf' }));
            const a = document.createElement('a');
            a.href = url;
            a.download = outName;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            statusEl.textContent = `Downloaded ${outName} (${(pdfBytes.length / 1024).toFixed(1)} KB, ${pages.length} pages).`;
            Toast.show('PDF downloaded');
        } catch (err) {
            statusEl.textContent = err.message;
        } finally {
            buildBtn.disabled = items.length === 0;
        }
    });

    clearBtn.addEventListener('click', () => {
        items.forEach(i => URL.revokeObjectURL(i.thumbUrl));
        items = [];
        renderList();
        statusEl.textContent = 'Cleared pages.';
    });

    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
    fileInput.addEventListener('change', () => { addFiles(fileInput.files); fileInput.value = ''; });
    dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('drag-over'); });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
    dropzone.addEventListener('drop', (e) => { e.preventDefault(); dropzone.classList.remove('drag-over'); addFiles(e.dataTransfer.files); });

    if (typeof UtilifyShared !== 'undefined') {
        UtilifyShared.consumeFile('images-to-pdf').then(file => {
            if (file) { addFiles([file]); Toast.show(`Loaded ${file.name}`); }
        });
    }
});

/* ========================================
   UTILIFY — Image Color Extractor
   Pure Canvas quantization + CSS tokens
   ======================================== */

function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
}

function rgbToHslString(r, g, b) {
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
        else if (max === gn) h = ((bn - rn) / d + 2) / 6;
        else h = ((rn - gn) / d + 4) / 6;
    }
    return `hsl(${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
}

function relLuminance(r, g, b) {
    const toLin = (c) => {
        const n = c / 255;
        return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function extractDominantColors(rgba, count = 6) {
    const buckets = new Map();
    const step = Math.max(1, Math.floor((rgba.length / 4) / 12000));
    for (let i = 0; i < rgba.length; i += 4 * step) {
        if (rgba[i + 3] < 128) continue;
        const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
        // Quantize to 4-bit bins (16x16x16 = 4096 bins)
        const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
        let entry = buckets.get(key);
        if (!entry) {
            entry = { r: 0, g: 0, b: 0, n: 0 };
            buckets.set(key, entry);
        }
        entry.r += r;
        entry.g += g;
        entry.b += b;
        entry.n++;
    }

    const candidates = Array.from(buckets.values())
        .map(b => ({
            r: Math.round(b.r / b.n),
            g: Math.round(b.g / b.n),
            b: Math.round(b.b / b.n),
            count: b.n
        }))
        .sort((a, b) => b.count - a.count);

    const picked = [];
    const minDist = 42;
    for (const c of candidates) {
        if (picked.length >= count) break;
        const tooClose = picked.some(p => Math.hypot(p.r - c.r, p.g - c.g, p.b - c.b) < minDist);
        if (!tooClose) picked.push(c);
    }
    // Fill remaining if image is monochromatic
    for (const c of candidates) {
        if (picked.length >= count) break;
        if (!picked.includes(c)) picked.push(c);
    }

    const total = picked.reduce((s, c) => s + c.count, 0) || 1;
    return picked.map(c => ({
        r: c.r,
        g: c.g,
        b: c.b,
        hex: rgbToHex(c.r, c.g, c.b),
        rgb: `rgb(${c.r}, ${c.g}, ${c.b})`,
        hsl: rgbToHslString(c.r, c.g, c.b),
        lum: relLuminance(c.r, c.g, c.b),
        share: Math.round((c.count / total) * 100)
    }));
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        const countRange = document.getElementById('ce-count');
        const countVal = document.getElementById('ce-count-val');
        const copyCssBtn = document.getElementById('ce-copy-css');
        const sendContrastBtn = document.getElementById('ce-send-contrast');
        const dropzone = document.getElementById('ce-dropzone');
        const fileInput = document.getElementById('ce-file-input');
        const stage = document.getElementById('ce-stage');
        const imgName = document.getElementById('ce-img-name');
        const imgDims = document.getElementById('ce-img-dims');
        const previewImg = document.getElementById('ce-preview');
        const swatchesEl = document.getElementById('ce-swatches');
        const cssOut = document.getElementById('ce-css-out');
        if (!dropzone) return;

        let sampledData = null;
        let currentPalette = [];
        let previewUrl = null;

        function renderPalette() {
            if (!sampledData) return;
            const k = Number(countRange.value) || 6;
            countVal.textContent = String(k);
            currentPalette = extractDominantColors(sampledData, k);

            swatchesEl.textContent = '';
            currentPalette.forEach((c, idx) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.style.cssText = 'display:flex;flex-direction:column;border:1px solid var(--color-border);border-radius:var(--radius-sm);overflow:hidden;background:var(--color-surface);text-align:left;cursor:pointer;padding:0';
                const block = document.createElement('div');
                block.style.cssText = `height:68px;width:100%;background:${c.hex}`;
                const meta = document.createElement('div');
                meta.style.cssText = 'padding:10px 12px;display:flex;flex-direction:column;gap:2px';
                const top = document.createElement('div');
                top.className = 'flex justify-between items-center';
                const hexEl = document.createElement('strong');
                hexEl.className = 'mono text-xs';
                hexEl.textContent = c.hex;
                const pctEl = document.createElement('span');
                pctEl.className = 'mono text-xs text-tertiary';
                pctEl.textContent = `${c.share}%`;
                top.append(hexEl, pctEl);
                const sub = document.createElement('span');
                sub.className = 'mono text-xs text-secondary';
                sub.textContent = c.hsl;
                meta.append(top, sub);
                btn.append(block, meta);
                btn.setAttribute('aria-label', `Copy color ${idx + 1}: ${c.hex}`);
                btn.addEventListener('click', () => App.copyText(c.hex, `Copied ${c.hex}`));
                swatchesEl.appendChild(btn);
            });

            cssOut.value = `:root {\n${currentPalette.map((c, i) => `  --palette-${i + 1}: ${c.hex}; /* ${c.hsl} */`).join('\n')}\n}`;
            copyCssBtn.disabled = false;
            sendContrastBtn.disabled = currentPalette.length < 2;
        }

        function loadFile(file) {
            if (!file || !file.type.startsWith('image/')) {
                Toast.show('Please choose an image file');
                return;
            }
            if (previewUrl) URL.revokeObjectURL(previewUrl);
            previewUrl = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
                previewImg.src = previewUrl;
                imgName.textContent = file.name;
                imgDims.textContent = `${img.naturalWidth}×${img.naturalHeight} px`;

                const maxSide = 240;
                const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
                const cw = Math.max(1, Math.round(img.naturalWidth * scale));
                const ch = Math.max(1, Math.round(img.naturalHeight * scale));
                const canvas = document.createElement('canvas');
                canvas.width = cw;
                canvas.height = ch;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, cw, ch);
                sampledData = ctx.getImageData(0, 0, cw, ch).data;
                stage.style.display = '';
                renderPalette();
            };
            img.onerror = () => Toast.show('Could not decode image');
            img.src = previewUrl;
        }

        countRange.addEventListener('input', renderPalette);
        copyCssBtn.addEventListener('click', () => App.copyText(cssOut.value, 'CSS variables copied', copyCssBtn));

        sendContrastBtn.addEventListener('click', () => {
            if (currentPalette.length < 2 || typeof UtilifyShared === 'undefined') return;
            const byLum = [...currentPalette].sort((a, b) => a.lum - b.lum);
            const fg = byLum[0].hex;
            const bg = byLum[byLum.length - 1].hex;
            UtilifyShared.sendText('contrast-checker', JSON.stringify({ fg, bg }));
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

        if (typeof UtilifyShared !== 'undefined' && typeof UtilifyShared.consumeFile === 'function') {
            UtilifyShared.consumeFile('color-extractor').then(file => {
                if (file) { loadFile(file); Toast.show(`Loaded ${file.name}`); }
            });
        }
    });
}

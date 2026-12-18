function isValidHex(hex) {
    return /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex.trim());
}

function normalizeHex(hex) {
    let h = hex.trim().replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return '#' + h.toLowerCase();
}

function hexToRgbTuple(hex) {
    const n = parseInt(normalizeHex(hex).slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relativeLuminance(r, g, b) {
    const [rs, gs, bs] = [r, g, b].map(c => {
        c /= 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function computeContrastRatio(fgHex, bgHex) {
    const fgLum = relativeLuminance(...hexToRgbTuple(fgHex));
    const bgLum = relativeLuminance(...hexToRgbTuple(bgHex));
    const l1 = Math.max(fgLum, bgLum);
    const l2 = Math.min(fgLum, bgLum);
    return (l1 + 0.05) / (l2 + 0.05);
}

document.addEventListener('DOMContentLoaded', () => {
    const fgPicker = document.getElementById('fg-picker');
    const fgInput = document.getElementById('fg-input');
    const bgPicker = document.getElementById('bg-picker');
    const bgInput = document.getElementById('bg-input');
    const previewBox = document.getElementById('preview-box');
    const ratioEl = document.getElementById('ratio');
    const aaNormal = document.getElementById('aa-normal');
    const aaLarge = document.getElementById('aa-large');
    const aaaNormal = document.getElementById('aaa-normal');
    const aaaLarge = document.getElementById('aaa-large');

    function check(fg, bg) {
        if (!isValidHex(fg) || !isValidHex(bg)) return;
        const fgNorm = normalizeHex(fg);
        const bgNorm = normalizeHex(bg);
        const ratio = computeContrastRatio(fgNorm, bgNorm);

        previewBox.style.background = bgNorm;
        previewBox.style.color = fgNorm;
        ratioEl.textContent = ratio.toFixed(2) + ':1';

        const setBadge = (el, ok) => {
            el.textContent = ok ? 'Pass' : 'Fail';
            el.style.color = ok ? 'var(--success)' : 'var(--danger)';
        };

        setBadge(aaNormal, ratio >= 4.5);
        setBadge(aaLarge, ratio >= 3);
        setBadge(aaaNormal, ratio >= 7);
        setBadge(aaaLarge, ratio >= 4.5);
    }

    function sync() { check(fgInput.value, bgInput.value); }

    fgPicker.addEventListener('input', () => { fgInput.value = fgPicker.value; sync(); });
    bgPicker.addEventListener('input', () => { bgInput.value = bgPicker.value; sync(); });
    fgInput.addEventListener('input', () => {
        if (isValidHex(fgInput.value)) fgPicker.value = normalizeHex(fgInput.value);
        sync();
    });
    bgInput.addEventListener('input', () => {
        if (isValidHex(bgInput.value)) bgPicker.value = normalizeHex(bgInput.value);
        sync();
    });
    if (typeof UtilifyShared !== 'undefined' && typeof UtilifyShared.consumeText === 'function') {
        const raw = UtilifyShared.consumeText('contrast-checker');
        if (raw) {
            try {
                const pair = JSON.parse(raw);
                if (isValidHex(pair.fg)) { fgInput.value = normalizeHex(pair.fg); fgPicker.value = normalizeHex(pair.fg); }
                if (isValidHex(pair.bg)) { bgInput.value = normalizeHex(pair.bg); bgPicker.value = normalizeHex(pair.bg); }
                Toast.show('Loaded extracted color pair');
            } catch { /* ignore */ }
        }
    }
    sync();
});

function computeCssClamp(minPx, maxPx, minVw, maxVw, rootFontPx = 16) {
    if (maxVw <= minVw) throw new Error('Max viewport must be greater than min viewport');
    const minRem = minPx / rootFontPx;
    const maxRem = maxPx / rootFontPx;
    const slope = (maxPx - minPx) / (maxVw - minVw);
    const yAxisIntersection = (-minVw * slope + minPx) / rootFontPx;
    const vwPart = (slope * 100).toFixed(4).replace(/\.?0+$/, '');
    const remIntercept = yAxisIntersection.toFixed(4).replace(/\.?0+$/, '');
    const minStr = `${Number(minRem.toFixed(4))}rem`;
    const maxStr = `${Number(maxRem.toFixed(4))}rem`;
    const sign = yAxisIntersection >= 0 ? '+' : '-';
    const absIntercept = Math.abs(Number(remIntercept));
    const preferred = absIntercept === 0 ? `${vwPart}vw` : `${absIntercept}rem ${sign} ${vwPart}vw`;
    return `clamp(${minStr}, ${preferred}, ${maxStr})`;
}

document.addEventListener('DOMContentLoaded', () => {
    const minSize = document.getElementById('min-size');
    const maxSize = document.getElementById('max-size');
    const minVw = document.getElementById('min-vw');
    const maxVw = document.getElementById('max-vw');
    const output = document.getElementById('css-output');
    const preview = document.getElementById('clamp-preview');
    const copyBtn = document.getElementById('copy-btn');

    function update() {
        const mn = parseFloat(minSize.value);
        const mx = parseFloat(maxSize.value);
        const vMin = parseFloat(minVw.value);
        const vMax = parseFloat(maxVw.value);
        if ([mn, mx, vMin, vMax].some(Number.isNaN)) return;
        try {
            const expr = computeCssClamp(mn, mx, vMin, vMax);
            output.textContent = `font-size: ${expr};`;
            preview.style.fontSize = expr;
        } catch (e) {
            output.textContent = `/* ${e.message} */`;
        }
    }

    [minSize, maxSize, minVw, maxVw].forEach(el => el.addEventListener('input', update));
    copyBtn.addEventListener('click', () => App.copyText(output.textContent, 'CSS copied'));
    if (typeof App !== 'undefined' && typeof App.mountShareButton === 'function') {
        App.mountShareButton(
            () => ({ minSize: minSize.value, maxSize: maxSize.value, minVw: minVw.value, maxVw: maxVw.value }),
            (s) => {
                if (s.minSize != null) minSize.value = String(s.minSize);
                if (s.maxSize != null) maxSize.value = String(s.maxSize);
                if (s.minVw != null) minVw.value = String(s.minVw);
                if (s.maxVw != null) maxVw.value = String(s.maxVw);
            }
        );
    }
    update();
});

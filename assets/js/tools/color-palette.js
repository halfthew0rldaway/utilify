document.addEventListener('DOMContentLoaded', () => {
    const palette = document.getElementById('palette');
    const generateBtn = document.getElementById('generate-btn');
    const locked = new Set();

    function hslToHex(h, s, l) {
        s /= 100; l /= 100;
        const a = s * Math.min(l, 1 - l);
        const f = n => { const k = (n + h / 30) % 12; return l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1); };
        return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
    }

    function randomColor() {
        const h = Math.floor(Math.random() * 360);
        const s = 50 + Math.floor(Math.random() * 30);
        const l = 40 + Math.floor(Math.random() * 30);
        return { h, s, l, hex: hslToHex(h, s, l) };
    }

    let colors = [];
    function generate() {
        colors = Array.from({ length: 5 }, (_, i) => locked.has(i) ? colors[i] : randomColor());
        render();
    }

    function render() {
        palette.textContent = '';
        colors.forEach((c, i) => {
            const textColor = c.l > 55 ? '#111111' : '#ffffff';
            const hexUpper = c.hex.toUpperCase();
            const isLocked = locked.has(i);

            const swatch = document.createElement('div');
            swatch.className = 'palette-swatch';
            swatch.style.background = c.hex;
            swatch.style.color = textColor;
            swatch.addEventListener('click', () => App.copyText(hexUpper, `${hexUpper} copied`));

            const bar = document.createElement('div');
            bar.className = 'palette-swatch-bar';

            const hexSpan = document.createElement('span');
            hexSpan.className = 'palette-hex';
            hexSpan.textContent = hexUpper;

            const actions = document.createElement('div');
            actions.className = 'palette-actions';

            const lockBtn = document.createElement('button');
            lockBtn.type = 'button';
            lockBtn.className = 'palette-btn lock-btn';
            lockBtn.style.color = textColor;
            lockBtn.setAttribute('aria-label', isLocked ? `Unlock ${hexUpper}` : `Lock ${hexUpper}`);
            lockBtn.setAttribute('aria-pressed', isLocked ? 'true' : 'false');
            lockBtn.textContent = isLocked ? 'Locked' : 'Lock';
            lockBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                isLocked ? locked.delete(i) : locked.add(i);
                render();
            });

            const copyBtn = document.createElement('button');
            copyBtn.type = 'button';
            copyBtn.className = 'palette-btn copy-color';
            copyBtn.style.color = textColor;
            copyBtn.setAttribute('aria-label', `Copy ${hexUpper}`);
            copyBtn.textContent = 'Copy';
            copyBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                App.copyText(hexUpper, `${hexUpper} copied`);
            });

            actions.append(lockBtn, copyBtn);
            bar.append(hexSpan, actions);
            swatch.appendChild(bar);
            palette.appendChild(swatch);
        });
    }

    generateBtn.addEventListener('click', generate);
    document.addEventListener('keydown', (e) => {
        if (e.code === 'Space' && e.target === document.body) {
            e.preventDefault();
            generate();
        }
    });
    generate();
});

function parseUnixTimestamp(raw) {
    const trimmed = raw.trim();
    if (!/^-?\d+$/.test(trimmed)) return new Date(NaN);
    const num = Number(trimmed);
    if (!Number.isSafeInteger(num)) return new Date(NaN);
    // >= 1e11 (~year 5138 in seconds, or 1973 in ms) treated as milliseconds
    const ms = Math.abs(num) >= 1e11 ? num : num * 1000;
    return new Date(ms);
}

document.addEventListener('DOMContentLoaded', () => {
    const currentUnix = document.getElementById('current-unix');
    const currentIso = document.getElementById('current-iso');
    const currentUtc = document.getElementById('current-utc');
    const currentLocal = document.getElementById('current-local');
    const unixInput = document.getElementById('unix-input');
    const unixResult = document.getElementById('unix-result');
    const humanInput = document.getElementById('human-input');
    const humanResult = document.getElementById('human-result');
    const copyUnixBtn = document.getElementById('copy-unix-btn');
    const copyIsoBtn = document.getElementById('copy-iso-btn');
    const useNowBtn = document.getElementById('use-now-btn');

    function renderRows(container, rows) {
        container.textContent = '';
        rows.forEach(([label, value], i) => {
            if (i > 0) container.appendChild(document.createElement('br'));
            const strong = document.createElement('strong');
            strong.textContent = label + ': ';
            container.append(strong, document.createTextNode(value));
        });
    }

    function updateCurrent() {
        const now = new Date();
        currentUnix.textContent = Math.floor(now.getTime() / 1000);
        currentIso.textContent = now.toISOString();
        currentUtc.textContent = now.toUTCString();
        currentLocal.textContent = now.toLocaleString();
    }
    updateCurrent();
    setInterval(updateCurrent, 1000);

    unixInput.addEventListener('input', () => {
        const val = unixInput.value.trim();
        if (!val) { unixResult.textContent = ''; return; }
        const d = parseUnixTimestamp(val);
        if (isNaN(d.getTime())) { unixResult.textContent = 'Invalid timestamp'; return; }
        renderRows(unixResult, [
            ['UTC', d.toUTCString()],
            ['Local', d.toLocaleString()],
            ['ISO', d.toISOString()]
        ]);
    });

    function convertHuman() {
        if (!humanInput.value) { humanResult.textContent = ''; return; }
        const d = new Date(humanInput.value);
        if (isNaN(d.getTime())) { humanResult.textContent = 'Invalid date'; return; }
        renderRows(humanResult, [
            ['Unix (s)', String(Math.floor(d.getTime() / 1000))],
            ['Unix (ms)', String(d.getTime())],
            ['UTC', d.toUTCString()]
        ]);
    }

    humanInput.addEventListener('change', convertHuman);
    humanInput.addEventListener('input', convertHuman);

    const now = new Date();
    const localIso = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    humanInput.value = localIso;
    convertHuman();

    if (copyUnixBtn) copyUnixBtn.addEventListener('click', () => App.copyText(currentUnix.textContent, 'Unix timestamp copied', copyUnixBtn));
    if (copyIsoBtn) copyIsoBtn.addEventListener('click', () => App.copyText(currentIso.textContent, 'ISO date copied', copyIsoBtn));
    if (useNowBtn) {
        useNowBtn.addEventListener('click', () => {
            unixInput.value = String(Math.floor(Date.now() / 1000));
            unixInput.dispatchEvent(new Event('input'));
        });
    }
});

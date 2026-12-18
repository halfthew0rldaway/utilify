function generateUuidV4() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

document.addEventListener('DOMContentLoaded', () => {
    const countInput = document.getElementById('count');
    const generateBtn = document.getElementById('generate-btn');
    const copyAllBtn = document.getElementById('copy-all-btn');
    const output = document.getElementById('output');

    function generate() {
        const n = Math.max(1, Math.min(100, parseInt(countInput.value, 10) || 1));
        countInput.value = String(n);
        const uuids = Array.from({ length: n }, generateUuidV4);

        output.textContent = '';
        uuids.forEach(u => {
            const row = document.createElement('div');
            row.style.padding = '4px 0';
            const code = document.createElement('code');
            code.textContent = u;
            row.appendChild(code);
            output.appendChild(row);
        });
        output.dataset.uuids = uuids.join('\n');
    }

    generateBtn.addEventListener('click', generate);
    copyAllBtn.addEventListener('click', () => {
        if (output.dataset.uuids) App.copyText(output.dataset.uuids, 'All UUIDs copied');
    });
    generate();
});

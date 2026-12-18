/* ========================================
   UTILIFY — Unix Chmod Calculator
   Octal ↔ Symbolic ↔ Checkbox Matrix
   ======================================== */

function chmodFromBits(bits) {
    const groups = [
        [bits.ur, bits.uw, bits.ux],
        [bits.gr, bits.gw, bits.gx],
        [bits.or, bits.ow, bits.ox]
    ];
    let octal = '';
    let symbolic = '';
    for (const [r, w, x] of groups) {
        octal += String((r ? 4 : 0) + (w ? 2 : 0) + (x ? 1 : 0));
        symbolic += (r ? 'r' : '-') + (w ? 'w' : '-') + (x ? 'x' : '-');
    }
    return { octal, symbolic };
}

function bitsFromOctal(input) {
    const clean = String(input || '').trim().replace(/^0(?=\d{3}$)/, '');
    if (!/^[0-7]{3}$/.test(clean)) return null;
    const [u, g, o] = clean.split('').map(d => parseInt(d, 10));
    return {
        ur: Boolean(u & 4), uw: Boolean(u & 2), ux: Boolean(u & 1),
        gr: Boolean(g & 4), gw: Boolean(g & 2), gx: Boolean(g & 1),
        or: Boolean(o & 4), ow: Boolean(o & 2), ox: Boolean(o & 1)
    };
}

function describeGroup(label, r, w, x) {
    const perms = [];
    if (r) perms.push('read');
    if (w) perms.push('write');
    if (x) perms.push('execute');
    return `${label}: ${perms.length ? perms.join(', ') : 'no access'}`;
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        const ids = ['ur', 'uw', 'ux', 'gr', 'gw', 'gx', 'or', 'ow', 'ox'];
        const boxes = {};
        ids.forEach(k => { boxes[k] = document.getElementById('ch-' + k); });
        const octalInput = document.getElementById('chmod-octal-input');
        const pathInput = document.getElementById('chmod-path');
        const recursiveEl = document.getElementById('chmod-recursive');
        const octalDisplay = document.getElementById('chmod-octal-display');
        const symbolicDisplay = document.getElementById('chmod-symbolic-display');
        const cmdEl = document.getElementById('chmod-cmd');
        const summaryEl = document.getElementById('chmod-summary');
        const copyBtn = document.getElementById('chmod-copy-cmd');
        const presetsEl = document.getElementById('chmod-presets');
        if (!octalInput) return;

        function readBits() {
            const bits = {};
            ids.forEach(k => { bits[k] = boxes[k].checked; });
            return bits;
        }

        function writeBits(bits) {
            ids.forEach(k => { boxes[k].checked = Boolean(bits[k]); });
        }

        function syncFromBoxes(updateOctalField = true) {
            const bits = readBits();
            const { octal, symbolic } = chmodFromBits(bits);
            if (updateOctalField) octalInput.value = octal;
            octalDisplay.textContent = octal;
            symbolicDisplay.textContent = symbolic;
            const target = (pathInput.value.trim() || 'file.txt').replace(/\s+/g, '\\ ');
            const flag = recursiveEl.checked ? '-R ' : '';
            cmdEl.value = `chmod ${flag}${octal} ${target}`;
            summaryEl.textContent = [
                describeGroup('Owner', bits.ur, bits.uw, bits.ux),
                describeGroup('Group', bits.gr, bits.gw, bits.gx),
                describeGroup('Public', bits.or, bits.ow, bits.ox)
            ].join(' · ');
        }

        ids.forEach(k => boxes[k].addEventListener('change', () => syncFromBoxes(true)));
        pathInput.addEventListener('input', () => syncFromBoxes(false));
        recursiveEl.addEventListener('change', () => syncFromBoxes(false));

        octalInput.addEventListener('input', () => {
            const parsed = bitsFromOctal(octalInput.value);
            if (parsed) {
                writeBits(parsed);
                syncFromBoxes(false);
            }
        });

        presetsEl.querySelectorAll('[data-octal]').forEach(btn => {
            btn.addEventListener('click', () => {
                const parsed = bitsFromOctal(btn.dataset.octal);
                if (!parsed) return;
                writeBits(parsed);
                syncFromBoxes(true);
            });
        });

        copyBtn.addEventListener('click', () => {
            App.copyToClipboard(cmdEl.value, copyBtn);
        });

        syncFromBoxes(true);
    });
}

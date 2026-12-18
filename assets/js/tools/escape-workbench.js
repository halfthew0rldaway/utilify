/* ========================================
   UTILIFY — Escape & Unescape Workbench
   HTML / JSON / Regex / Unicode \uXXXX
   ======================================== */

const HTML_ENTITY_MAP = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
};

const HTML_UNESCAPE_MAP = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'",
    '&nbsp;': '\u00A0'
};

function escapeHtmlEntities(str) {
    return String(str || '').replace(/[&<>"']/g, ch => HTML_ENTITY_MAP[ch]);
}

function unescapeHtmlEntities(str) {
    return String(str || '')
        .replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/g, m => HTML_UNESCAPE_MAP[m] || m)
        .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
            const cp = parseInt(hex, 16);
            return cp <= 0x10FFFF ? String.fromCodePoint(cp) : _;
        })
        .replace(/&#(\d+);/g, (_, dec) => {
            const cp = parseInt(dec, 10);
            return cp <= 0x10FFFF ? String.fromCodePoint(cp) : _;
        });
}

function escapeJsonString(str) {
    return JSON.stringify(String(str || '')).slice(1, -1);
}

function unescapeJsonString(str) {
    return JSON.parse('"' + String(str || '').replace(/(^|[^\\])"/g, '$1\\"') + '"');
}

function escapeRegexLiteral(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function unescapeRegexLiteral(str) {
    return String(str || '').replace(/\\([.*+?^${}()|[\]\\])/g, '$1');
}

function toUnicodeEscapes(str) {
    let out = '';
    for (let i = 0; i < str.length; i++) {
        const code = str.charCodeAt(i);
        if (code < 0x20 || code > 0x7E) {
            out += '\\u' + code.toString(16).toUpperCase().padStart(4, '0');
        } else {
            out += str[i];
        }
    }
    return out;
}

function fromUnicodeEscapes(str) {
    return String(str || '')
        .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
        .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        const tabs = document.getElementById('esc-mode-tabs');
        const inputEl = document.getElementById('esc-input');
        const outputEl = document.getElementById('esc-output');
        const inLen = document.getElementById('esc-in-len');
        const encodeBtn = document.getElementById('esc-encode-btn');
        const decodeBtn = document.getElementById('esc-decode-btn');
        const swapBtn = document.getElementById('esc-swap-btn');
        const clearBtn = document.getElementById('esc-clear-btn');
        const copyBtn = document.getElementById('esc-copy-btn');
        if (!inputEl) return;

        let mode = 'html';

        function encode() {
            const val = inputEl.value;
            inLen.textContent = `${val.length} chars`;
            if (mode === 'html') outputEl.value = escapeHtmlEntities(val);
            else if (mode === 'json') outputEl.value = escapeJsonString(val);
            else if (mode === 'regex') outputEl.value = escapeRegexLiteral(val);
            else outputEl.value = toUnicodeEscapes(val);
        }

        function decode() {
            try {
                const val = outputEl.value;
                if (mode === 'html') inputEl.value = unescapeHtmlEntities(val);
                else if (mode === 'json') inputEl.value = unescapeJsonString(val);
                else if (mode === 'regex') inputEl.value = unescapeRegexLiteral(val);
                else inputEl.value = fromUnicodeEscapes(val);
                inLen.textContent = `${inputEl.value.length} chars`;
            } catch (err) {
                Toast.show('Could not unescape: ' + (err.message || 'invalid sequence'));
            }
        }

        tabs.querySelectorAll('[data-mode]').forEach(btn => {
            btn.addEventListener('click', () => {
                mode = btn.dataset.mode;
                tabs.querySelectorAll('[data-mode]').forEach(b => {
                    const active = b === btn;
                    b.classList.toggle('active', active);
                    b.setAttribute('aria-selected', active ? 'true' : 'false');
                });
                encode();
            });
        });

        inputEl.addEventListener('input', encode);
        encodeBtn.addEventListener('click', encode);
        decodeBtn.addEventListener('click', decode);
        swapBtn.addEventListener('click', () => {
            const tmp = inputEl.value;
            inputEl.value = outputEl.value;
            outputEl.value = tmp;
            inLen.textContent = `${inputEl.value.length} chars`;
        });
        clearBtn.addEventListener('click', () => {
            const prevIn = inputEl.value;
            const prevOut = outputEl.value;
            if (!prevIn && !prevOut) return;
            inputEl.value = '';
            outputEl.value = '';
            inLen.textContent = '0 chars';
            Toast.show('Cleared editors', {
                actionLabel: 'Undo',
                onAction: () => { inputEl.value = prevIn; outputEl.value = prevOut; inLen.textContent = `${prevIn.length} chars`; }
            });
        });
        copyBtn.addEventListener('click', () => {
            if (!outputEl.value) { Toast.show('Nothing to copy'); return; }
            App.copyText(outputEl.value, 'Copied output', copyBtn);
        });

        inputEl.value = `<a href="https://utilify.example.com?q=a&b=1">Café — $100 (draft)</a>`;
        encode();
    });
}

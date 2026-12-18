function luhnValid(digits) {
    if (!/^\d{13,19}$/.test(digits)) return false;
    let sum = 0;
    let alt = false;
    for (let i = digits.length - 1; i >= 0; i--) {
        let n = parseInt(digits[i], 10);
        if (alt) { n *= 2; if (n > 9) n -= 9; }
        sum += n;
        alt = !alt;
    }
    return sum % 10 === 0;
}

function redactSensitiveText(text, opts = { keys: true, emails: true, ips: true, phones: true, cards: true }) {
    let out = String(text || '');
    const counts = { keys: 0, emails: 0, ips: 0, phones: 0, cards: 0 };

    if (opts.keys) {
        // JWTs
        out = out.replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, () => { counts.keys++; return '[REDACTED_JWT]'; });
        // Bearer tokens
        out = out.replace(/\b(Bearer\s+)[A-Za-z0-9._~+/=-]{16,}\b/gi, (_, p) => { counts.keys++; return `${p}[REDACTED_TOKEN]`; });
        // Common vendor API keys (OpenAI/Anthropic/GitHub/AWS/Stripe/Slack)
        out = out.replace(/\b(?:sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|pk_(?:live|test)_[A-Za-z0-9]{16,}|rk_(?:live|test)_[A-Za-z0-9]{16,})\b/g, () => { counts.keys++; return '[REDACTED_API_KEY]'; });
    }
    if (opts.emails) {
        out = out.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, () => { counts.emails++; return '[REDACTED_EMAIL]'; });
    }
    if (opts.cards) {
        out = out.replace(/\b(?:\d[ -]?){13,19}\b/g, (match) => {
            const digits = match.replace(/[^\d]/g, '');
            if (luhnValid(digits)) {
                counts.cards++;
                return '[REDACTED_CARD]';
            }
            return match;
        });
    }
    if (opts.ips) {
        out = out.replace(/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g, () => { counts.ips++; return '[REDACTED_IP]'; });
    }
    if (opts.phones) {
        out = out.replace(/(?<!\d)(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]\d{3,4}[\s.-]\d{3,4}(?!\d)/g, () => { counts.phones++; return '[REDACTED_PHONE]'; });
    }

    const total = counts.keys + counts.emails + counts.ips + counts.phones + counts.cards;
    return { output: out, counts, total };
}

document.addEventListener('DOMContentLoaded', () => {
    const tKeys = document.getElementById('pii-keys');
    const tEmails = document.getElementById('pii-emails');
    const tIps = document.getElementById('pii-ips');
    const tPhones = document.getElementById('pii-phones');
    const tCards = document.getElementById('pii-cards');
    const countEl = document.getElementById('pii-count');
    const exampleBtn = document.getElementById('pii-example-btn');
    const clearBtn = document.getElementById('pii-clear-btn');
    const copyBtn = document.getElementById('pii-copy-btn');
    const inputEl = document.getElementById('pii-input');
    const outputEl = document.getElementById('pii-output');

    function run() {
        const res = redactSensitiveText(inputEl.value, {
            keys: tKeys.classList.contains('on'),
            emails: tEmails.classList.contains('on'),
            ips: tIps.classList.contains('on'),
            phones: tPhones.classList.contains('on'),
            cards: tCards.classList.contains('on')
        });
        outputEl.value = res.output;
        countEl.textContent = `${res.total} redacted`;
    }

    [tKeys, tEmails, tIps, tPhones, tCards].forEach(btn => {
        btn.addEventListener('click', () => {
            const on = btn.classList.toggle('on');
            btn.setAttribute('aria-checked', on ? 'true' : 'false');
            run();
        });
    });

    inputEl.addEventListener('input', run);
    exampleBtn.addEventListener('click', () => {
        inputEl.value = [
            '2026-12-18 ERROR Auth failed for alice.smith@example.com from 203.0.113.42',
            'Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc123def456',
            'OPENAI_API_KEY=sk-proj1234567890abcdefghijklmnop',
            'Support callback: +1 (415) 555-0198'
        ].join('\n');
        run();
    });
    clearBtn.addEventListener('click', () => {
        const prev = inputEl.value;
        inputEl.value = '';
        run();
        if (prev) Toast.show('Cleared text', { actionLabel: 'Undo', onAction: () => { inputEl.value = prev; run(); } });
    });
    copyBtn.addEventListener('click', () => {
        if (!outputEl.value) { Toast.show('Nothing to copy'); return; }
        App.copyText(outputEl.value, 'Safe text copied', copyBtn);
    });
});

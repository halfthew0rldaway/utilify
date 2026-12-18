/* ========================================
   UTILIFY — 2FA TOTP Authenticator (RFC 6238)
   Web Crypto HMAC-SHA1/256/512 in memory
   ======================================== */

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Decode(input) {
    const clean = String(input || '').toUpperCase().replace(/[\s=-]+/g, '');
    if (!clean) throw new Error('Enter a Base32 secret key.');
    const bytes = [];
    let buffer = 0;
    let bitsLeft = 0;
    for (let i = 0; i < clean.length; i++) {
        const val = BASE32_ALPHABET.indexOf(clean[i]);
        if (val === -1) throw new Error(`Invalid Base32 character "${clean[i]}". Allowed: A–Z, 2–7.`);
        buffer = (buffer << 5) | val;
        bitsLeft += 5;
        if (bitsLeft >= 8) {
            bitsLeft -= 8;
            bytes.push((buffer >>> bitsLeft) & 0xFF);
        }
    }
    return new Uint8Array(bytes);
}

function base32Encode(bytes) {
    let out = '';
    let buffer = 0;
    let bitsLeft = 0;
    for (const b of bytes) {
        buffer = (buffer << 8) | b;
        bitsLeft += 8;
        while (bitsLeft >= 5) {
            bitsLeft -= 5;
            out += BASE32_ALPHABET[(buffer >>> bitsLeft) & 0x1F];
        }
    }
    if (bitsLeft > 0) {
        out += BASE32_ALPHABET[(buffer << (5 - bitsLeft)) & 0x1F];
    }
    return out;
}

async function generateTotp(secretBase32, timeSec = Math.floor(Date.now() / 1000), digits = 6, period = 30, algorithm = 'SHA-1') {
    const subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
    if (!subtle) throw new Error('Web Crypto API requires HTTPS or localhost.');
    const keyBytes = base32Decode(secretBase32);
    const counter = Math.floor(timeSec / period);

    const counterBuf = new ArrayBuffer(8);
    const view = new DataView(counterBuf);
    view.setUint32(0, Math.floor(counter / 0x100000000), false);
    view.setUint32(4, counter >>> 0, false);

    const key = await subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: { name: algorithm } }, false, ['sign']);
    const sig = new Uint8Array(await subtle.sign('HMAC', key, counterBuf));
    const offset = sig[sig.length - 1] & 0x0F;
    const binCode = ((sig[offset] & 0x7F) << 24)
        | ((sig[offset + 1] & 0xFF) << 16)
        | ((sig[offset + 2] & 0xFF) << 8)
        | (sig[offset + 3] & 0xFF);

    const mod = Math.pow(10, digits);
    return String(binCode % mod).padStart(digits, '0');
}

function formatOtpDisplay(code) {
    if (!code) return '------';
    if (code.length === 6) return code.slice(0, 3) + ' ' + code.slice(3);
    if (code.length === 8) return code.slice(0, 4) + ' ' + code.slice(4);
    return code;
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        const secretEl = document.getElementById('totp-secret');
        const digitsEl = document.getElementById('totp-digits');
        const periodEl = document.getElementById('totp-period');
        const algoEl = document.getElementById('totp-algo');
        const issuerEl = document.getElementById('totp-issuer');
        const accountEl = document.getElementById('totp-account');
        const errorEl = document.getElementById('totp-error');
        const codeEl = document.getElementById('totp-code');
        const prevEl = document.getElementById('totp-prev');
        const nextEl = document.getElementById('totp-next');
        const timerText = document.getElementById('totp-timer-text');
        const windowLabel = document.getElementById('totp-window-label');
        const ringEl = document.getElementById('totp-ring');
        const uriEl = document.getElementById('totp-uri');
        const randomBtn = document.getElementById('totp-random-btn');
        const copyCodeBtn = document.getElementById('totp-copy-code');
        const copyUriBtn = document.getElementById('totp-copy-uri');
        if (!secretEl) return;

        const RING_CIRC = 2 * Math.PI * 19; // 119.38
        let lastCode = '';

        function maybeParseOtpAuth() {
            const v = secretEl.value.trim();
            if (!v.toLowerCase().startsWith('otpauth://totp/')) return;
            try {
                const u = new URL(v);
                const s = u.searchParams.get('secret');
                if (s) secretEl.value = s;
                const d = u.searchParams.get('digits');
                if (d === '6' || d === '8') digitsEl.value = d;
                const p = u.searchParams.get('period');
                if (p === '30' || p === '60') periodEl.value = p;
                const alg = (u.searchParams.get('algorithm') || '').toUpperCase();
                if (alg === 'SHA1' || alg === 'SHA-1') algoEl.value = 'SHA-1';
                if (alg === 'SHA256' || alg === 'SHA-256') algoEl.value = 'SHA-256';
                if (alg === 'SHA512' || alg === 'SHA-512') algoEl.value = 'SHA-512';
                const iss = u.searchParams.get('issuer');
                if (iss) issuerEl.value = iss;
                const label = decodeURIComponent(u.pathname.replace(/^\/+/, ''));
                if (label.includes(':')) accountEl.value = label.split(':').slice(1).join(':');
                else if (label) accountEl.value = label;
                Toast.show('Parsed otpauth:// URI');
            } catch { /* ignore invalid URI */ }
        }

        function updateUri() {
            const cleanSecret = secretEl.value.toUpperCase().replace(/[\s=-]+/g, '');
            const issuer = issuerEl.value.trim() || 'Utilify';
            const account = accountEl.value.trim() || 'account';
            const label = encodeURIComponent(`${issuer}:${account}`);
            const algoParam = algoEl.value.replace('-', '');
            uriEl.value = `otpauth://totp/${label}?secret=${encodeURIComponent(cleanSecret)}&issuer=${encodeURIComponent(issuer)}&algorithm=${algoParam}&digits=${digitsEl.value}&period=${periodEl.value}`;
        }

        async function tick() {
            maybeParseOtpAuth();
            updateUri();
            const period = Number(periodEl.value) || 30;
            const digits = Number(digitsEl.value) || 6;
            const algo = algoEl.value || 'SHA-1';
            const nowSec = Math.floor(Date.now() / 1000);
            const remaining = period - (nowSec % period);
            timerText.textContent = `${remaining}s remaining`;
            windowLabel.textContent = `Current ${period}s window`;
            ringEl.style.strokeDashoffset = String(RING_CIRC * (1 - remaining / period));

            try {
                const [curr, prev, next] = await Promise.all([
                    generateTotp(secretEl.value, nowSec, digits, period, algo),
                    generateTotp(secretEl.value, nowSec - period, digits, period, algo),
                    generateTotp(secretEl.value, nowSec + period, digits, period, algo)
                ]);
                lastCode = curr;
                codeEl.textContent = formatOtpDisplay(curr);
                prevEl.textContent = formatOtpDisplay(prev);
                nextEl.textContent = formatOtpDisplay(next);
                errorEl.style.display = 'none';
            } catch (err) {
                lastCode = '';
                codeEl.textContent = '------';
                prevEl.textContent = '------';
                nextEl.textContent = '------';
                errorEl.textContent = err.message || 'Invalid secret.';
                errorEl.style.display = 'block';
            }
        }

        [secretEl, digitsEl, periodEl, algoEl, issuerEl, accountEl].forEach(el => {
            el.addEventListener('input', tick);
            el.addEventListener('change', tick);
        });

        randomBtn.addEventListener('click', () => {
            const bytes = new Uint8Array(20);
            crypto.getRandomValues(bytes);
            secretEl.value = base32Encode(bytes);
            tick();
            Toast.show('Generated 160-bit Base32 secret');
        });

        copyCodeBtn.addEventListener('click', () => {
            if (!lastCode) { Toast.show('No valid code to copy'); return; }
            App.copyToClipboard(lastCode, copyCodeBtn);
        });

        copyUriBtn.addEventListener('click', () => {
            if (!uriEl.value) return;
            App.copyToClipboard(uriEl.value, copyUriBtn);
        });

        tick();
        const interval = setInterval(tick, 1000);
        window.addEventListener('pagehide', () => clearInterval(interval));
    });
}

/* ========================================
   UTILIFY — JWT Signer & HS256/384/512 Verifier
   Web Crypto HMAC signing & constant-time check
   ======================================== */

const JWT_HASH_MAP = {
    HS256: 'SHA-256',
    HS384: 'SHA-384',
    HS512: 'SHA-512'
};

function bytesToBase64Url(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64url) {
    let b64 = String(b64url || '').replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
}

async function signJwtHmac(payloadObj, secret, alg = 'HS256') {
    const hashName = JWT_HASH_MAP[alg];
    if (!hashName) throw new Error(`Unsupported HMAC algorithm: ${alg}`);
    if (!secret) throw new Error('Enter a non-empty HMAC signing secret.');
    if (typeof crypto === 'undefined' || !crypto.subtle) {
        throw new Error('Web Crypto API requires HTTPS or localhost.');
    }

    const enc = new TextEncoder();
    const header = { alg, typ: 'JWT' };
    const headB64 = bytesToBase64Url(enc.encode(JSON.stringify(header)));
    const bodyB64 = bytesToBase64Url(enc.encode(JSON.stringify(payloadObj)));
    const signingInput = `${headB64}.${bodyB64}`;

    const key = await crypto.subtle.importKey(
        'raw',
        enc.encode(secret),
        { name: 'HMAC', hash: { name: hashName } },
        false,
        ['sign']
    );
    const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(signingInput));
    const sigB64 = bytesToBase64Url(new Uint8Array(sigBuf));
    return `${signingInput}.${sigB64}`;
}

async function verifyJwtHmac(token, secret) {
    const parts = String(token || '').trim().split('.');
    if (parts.length !== 3) return { valid: false, reason: 'JWT must contain 3 dot-separated segments.' };
    if (!secret) return { valid: false, reason: 'Provide the HMAC secret to verify.' };
    if (typeof crypto === 'undefined' || !crypto.subtle) {
        return { valid: false, reason: 'Web Crypto API requires HTTPS or localhost.' };
    }

    let header;
    try {
        header = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[0])));
    } catch {
        return { valid: false, reason: 'Malformed JWT header.' };
    }
    const hashName = JWT_HASH_MAP[header.alg];
    if (!hashName) return { valid: false, reason: `Header algorithm "${header.alg || 'none'}" is not HS256/HS384/HS512.` };

    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
        'raw',
        enc.encode(secret),
        { name: 'HMAC', hash: { name: hashName } },
        false,
        ['verify']
    );
    let sigBytes;
    try {
        sigBytes = base64UrlToBytes(parts[2]);
    } catch {
        return { valid: false, reason: 'Malformed signature encoding.' };
    }
    const ok = await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(`${parts[0]}.${parts[1]}`));
    return ok
        ? { valid: true, alg: header.alg, reason: `Valid ${header.alg} cryptographic signature` }
        : { valid: false, alg: header.alg, reason: `Invalid ${header.alg} signature (secret mismatch or tampered payload)` };
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        const algSel = document.getElementById('jwts-alg');
        const payloadEl = document.getElementById('jwts-payload');
        const secretEl = document.getElementById('jwts-secret');
        const errorEl = document.getElementById('jwts-error');
        const tokenEl = document.getElementById('jwts-token');
        const verifyStatus = document.getElementById('jwts-verify-status');
        const verifyBanner = document.getElementById('jwts-verify-banner');
        const copyBtn = document.getElementById('jwts-copy-btn');
        const sendDecoderBtn = document.getElementById('jwts-send-decoder');
        if (!payloadEl) return;

        const now = Math.floor(Date.now() / 1000);
        payloadEl.value = JSON.stringify({
            sub: 'user_42',
            name: 'Ada Lovelace',
            role: 'admin',
            iat: now,
            exp: now + 3600
        }, null, 2);

        async function verifyCurrentToken() {
            const res = await verifyJwtHmac(tokenEl.value, secretEl.value);
            verifyStatus.textContent = res.reason;
            verifyStatus.style.color = res.valid ? 'var(--success)' : 'var(--danger)';
            verifyBanner.style.borderColor = res.valid ? 'var(--success)' : 'var(--danger)';
        }

        async function rebuildToken() {
            try {
                const parsed = JSON.parse(payloadEl.value);
                const jwt = await signJwtHmac(parsed, secretEl.value, algSel.value);
                tokenEl.value = jwt;
                errorEl.style.display = 'none';
                await verifyCurrentToken();
            } catch (err) {
                errorEl.textContent = err.message || 'Invalid JSON payload or signing configuration.';
                errorEl.style.display = 'block';
                verifyStatus.textContent = 'Fix payload or secret to sign.';
                verifyStatus.style.color = 'var(--warning)';
            }
        }

        [algSel, payloadEl, secretEl].forEach(el => {
            el.addEventListener('input', rebuildToken);
            el.addEventListener('change', rebuildToken);
        });

        tokenEl.addEventListener('input', verifyCurrentToken);

        document.querySelectorAll('[data-exp]').forEach(btn => {
            btn.addEventListener('click', () => {
                try {
                    const obj = JSON.parse(payloadEl.value || '{}');
                    const t = Math.floor(Date.now() / 1000);
                    obj.iat = t;
                    obj.exp = t + Number(btn.dataset.exp);
                    payloadEl.value = JSON.stringify(obj, null, 2);
                    rebuildToken();
                } catch {
                    Toast.show('Fix JSON syntax before setting exp');
                }
            });
        });

        copyBtn.addEventListener('click', () => {
            if (!tokenEl.value) return;
            App.copyText(tokenEl.value, 'Signed JWT copied', copyBtn);
        });

        sendDecoderBtn.addEventListener('click', () => {
            if (!tokenEl.value || typeof UtilifyShared === 'undefined') return;
            UtilifyShared.sendText('jwt-decoder', tokenEl.value);
        });

        rebuildToken();
    });
}

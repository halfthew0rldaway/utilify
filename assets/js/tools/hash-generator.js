// Pure-JS RFC 1321 MD5 (UTF-8 aware)
function md5(str) {
    const bytes = new TextEncoder().encode(str);
    const bitLen = bytes.length * 8;
    const paddedLen = (((bytes.length + 8) >> 6) + 1) * 64;
    const buf = new Uint8Array(paddedLen);
    buf.set(bytes);
    buf[bytes.length] = 0x80;

    const view = new DataView(buf.buffer);
    view.setUint32(paddedLen - 8, bitLen >>> 0, true);
    view.setUint32(paddedLen - 4, Math.floor(bitLen / 0x100000000) >>> 0, true);

    const s = [
        7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
        5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
        4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
        6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
    ];
    const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0);

    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;

    for (let offset = 0; offset < paddedLen; offset += 64) {
        const M = new Uint32Array(16);
        for (let j = 0; j < 16; j++) M[j] = view.getUint32(offset + j * 4, true);

        let A = a0, B = b0, C = c0, D = d0;
        for (let i = 0; i < 64; i++) {
            let F, g;
            if (i < 16) { F = (B & C) | (~B & D); g = i; }
            else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
            else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
            else { F = C ^ (B | ~D); g = (7 * i) % 16; }

            F = (F + A + K[i] + M[g]) >>> 0;
            A = D;
            D = C;
            C = B;
            B = (B + ((F << s[i]) | (F >>> (32 - s[i])))) >>> 0;
        }
        a0 = (a0 + A) >>> 0;
        b0 = (b0 + B) >>> 0;
        c0 = (c0 + C) >>> 0;
        d0 = (d0 + D) >>> 0;
    }

    return [a0, b0, c0, d0].map(word => {
        let hex = '';
        for (let i = 0; i < 4; i++) hex += ((word >>> (i * 8)) & 0xff).toString(16).padStart(2, '0');
        return hex;
    }).join('');
}

document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('input');
    const generateBtn = document.getElementById('generate-btn');
    const clearBtn = document.getElementById('clear-btn');
    const hashIds = ['md5', 'sha256', 'sha384', 'sha512', 'sha1'];

    async function hash(algorithm, text) {
        if (!window.crypto || !crypto.subtle) {
            throw new Error('Web Crypto requires HTTPS or localhost');
        }
        const data = new TextEncoder().encode(text);
        const hashBuffer = await crypto.subtle.digest(algorithm, data);
        return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
    }

    generateBtn.addEventListener('click', async () => {
        const text = input.value;
        if (!text) { Toast.show('Enter text first'); return; }

        const md5El = document.getElementById('md5');
        if (md5El) md5El.textContent = md5(text);

        try {
            document.getElementById('sha256').textContent = await hash('SHA-256', text);
            document.getElementById('sha384').textContent = await hash('SHA-384', text);
            document.getElementById('sha512').textContent = await hash('SHA-512', text);
            document.getElementById('sha1').textContent = await hash('SHA-1', text);
        } catch (e) {
            Toast.show(e.message);
        }
    });

    document.querySelectorAll('.copy-hash').forEach(btn => {
        btn.addEventListener('click', () => {
            const el = document.getElementById(btn.dataset.target);
            if (el && el.textContent && el.textContent !== '—') App.copyText(el.textContent, 'Hash copied');
        });
    });

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            hashIds.forEach(id => {
                const el = document.getElementById(id);
                if (el) el.textContent = '—';
            });
        });
    }
});

const UENC_MAGIC = new Uint8Array([0x55, 0x45, 0x4E, 0x43, 0x01]); // "UENC\x01"
const PBKDF2_ITERS = 250000;

async function deriveAesKey(passphrase, salt, usage) {
    if (!crypto || !crypto.subtle) {
        throw new Error('Web Crypto API requires HTTPS or localhost.');
    }
    const baseKey = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(passphrase),
        'PBKDF2',
        false,
        ['deriveKey']
    );
    return crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations: PBKDF2_ITERS, hash: 'SHA-256' },
        baseKey,
        { name: 'AES-GCM', length: 256 },
        false,
        [usage]
    );
}

async function encryptBytesAesGcm(plainBytes, passphrase) {
    if (!passphrase) throw new Error('Enter a passphrase first.');
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveAesKey(passphrase, salt, 'encrypt');
    const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plainBytes);
    const cipher = new Uint8Array(cipherBuf);
    const out = new Uint8Array(UENC_MAGIC.length + salt.length + iv.length + cipher.length);
    out.set(UENC_MAGIC, 0);
    out.set(salt, UENC_MAGIC.length);
    out.set(iv, UENC_MAGIC.length + 16);
    out.set(cipher, UENC_MAGIC.length + 28);
    return out;
}

async function decryptBytesAesGcm(envelope, passphrase) {
    if (!passphrase) throw new Error('Enter a passphrase first.');
    if (!envelope || envelope.length < UENC_MAGIC.length + 28 + 16) {
        throw new Error('Invalid or truncated encrypted payload.');
    }
    for (let i = 0; i < UENC_MAGIC.length; i++) {
        if (envelope[i] !== UENC_MAGIC[i]) throw new Error('Unrecognized encrypted header.');
    }
    const salt = envelope.subarray(UENC_MAGIC.length, UENC_MAGIC.length + 16);
    const iv = envelope.subarray(UENC_MAGIC.length + 16, UENC_MAGIC.length + 28);
    const cipher = envelope.subarray(UENC_MAGIC.length + 28);
    const key = await deriveAesKey(passphrase, salt, 'decrypt');
    try {
        const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
        return new Uint8Array(plainBuf);
    } catch {
        throw new Error('Decryption failed — wrong passphrase or corrupted data.');
    }
}

function bytesToBase64(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
}

function base64ToBytes(b64) {
    const bin = atob(b64.trim());
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
}

document.addEventListener('DOMContentLoaded', () => {
    const tabText = document.getElementById('enc-tab-text');
    const tabFile = document.getElementById('enc-tab-file');
    const viewText = document.getElementById('enc-view-text');
    const viewFile = document.getElementById('enc-view-file');
    const passEl = document.getElementById('enc-passphrase');

    const textEncryptBtn = document.getElementById('enc-text-encrypt');
    const textDecryptBtn = document.getElementById('enc-text-decrypt');
    const textCopyBtn = document.getElementById('enc-text-copy');
    const textStatus = document.getElementById('enc-text-status');
    const textIn = document.getElementById('enc-text-in');
    const textOut = document.getElementById('enc-text-out');

    const fileInput = document.getElementById('enc-file-input');
    const fileEncryptBtn = document.getElementById('enc-file-encrypt');
    const fileDecryptBtn = document.getElementById('enc-file-decrypt');
    const fileStatus = document.getElementById('enc-file-status');

    function setTab(mode) {
        const isText = mode === 'text';
        viewText.style.display = isText ? '' : 'none';
        viewFile.style.display = isText ? 'none' : '';
        tabText.classList.toggle('active', isText);
        tabFile.classList.toggle('active', !isText);
        tabText.setAttribute('aria-selected', isText ? 'true' : 'false');
        tabFile.setAttribute('aria-selected', !isText ? 'true' : 'false');
    }
    tabText.addEventListener('click', () => setTab('text'));
    tabFile.addEventListener('click', () => setTab('file'));

    textEncryptBtn.addEventListener('click', async () => {
        try {
            textStatus.textContent = 'Deriving key & encrypting…';
            const raw = new TextEncoder().encode(textIn.value);
            const env = await encryptBytesAesGcm(raw, passEl.value);
            textOut.value = `UENC1:${bytesToBase64(env)}`;
            textStatus.textContent = 'Encrypted with AES-256-GCM.';
        } catch (err) {
            textStatus.textContent = err.message;
        }
    });

    textDecryptBtn.addEventListener('click', async () => {
        try {
            textStatus.textContent = 'Deriving key & decrypting…';
            const cleaned = textIn.value.trim().replace(/^UENC1:/, '');
            const env = base64ToBytes(cleaned);
            const plain = await decryptBytesAesGcm(env, passEl.value);
            textOut.value = new TextDecoder().decode(plain);
            textStatus.textContent = 'Decrypted and authenticated.';
        } catch (err) {
            textStatus.textContent = err.message;
        }
    });

    textCopyBtn.addEventListener('click', () => {
        if (!textOut.value) { Toast.show('Nothing to copy'); return; }
        App.copyText(textOut.value, 'Output copied', textCopyBtn);
    });

    function triggerDownload(bytes, name) {
        const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    let handoffFile = null;
    function getSelectedFile() { return fileInput.files[0] || handoffFile; }

    fileEncryptBtn.addEventListener('click', async () => {
        const f = getSelectedFile();
        if (!f) { fileStatus.textContent = 'Select a file first.'; return; }
        try {
            fileStatus.textContent = 'Encrypting file…';
            const raw = new Uint8Array(await f.arrayBuffer());
            const env = await encryptBytesAesGcm(raw, passEl.value);
            triggerDownload(env, `${f.name}.uenc`);
            fileStatus.textContent = `Encrypted ${f.name} → ${f.name}.uenc (${(env.length / 1024).toFixed(1)} KB)`;
            Toast.show('Encrypted file downloaded');
        } catch (err) {
            fileStatus.textContent = err.message;
        }
    });

    fileDecryptBtn.addEventListener('click', async () => {
        const f = getSelectedFile();
        if (!f) { fileStatus.textContent = 'Select a .uenc file first.'; return; }
        try {
            fileStatus.textContent = 'Decrypting file…';
            const raw = new Uint8Array(await f.arrayBuffer());
            const plain = await decryptBytesAesGcm(raw, passEl.value);
            const outName = f.name.replace(/\.uenc$/i, '') || 'decrypted.bin';
            triggerDownload(plain, outName);
            fileStatus.textContent = `Decrypted → ${outName} (${(plain.length / 1024).toFixed(1)} KB)`;
            Toast.show('Decrypted file downloaded');
        } catch (err) {
            fileStatus.textContent = err.message;
        }
    });

    if (typeof UtilifyShared !== 'undefined') {
        UtilifyShared.consumeFile('local-encryptor').then(file => {
            if (file) {
                handoffFile = file;
                setTab('file');
                fileStatus.textContent = `Loaded "${file.name}" (${(file.size / 1024).toFixed(1)} KB). Enter passphrase to encrypt or decrypt.`;
            }
        });
    }
});

document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('input');
    const output = document.getElementById('output');
    const encodeBtn = document.getElementById('encode-btn');
    const decodeBtn = document.getElementById('decode-btn');
    const copyBtn = document.getElementById('copy-btn');
    const clearBtn = document.getElementById('clear-btn');

    function encodeUtf8Base64(str) {
        const bytes = new TextEncoder().encode(str);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        return btoa(binary);
    }

    function decodeUtf8Base64(b64) {
        const binary = atob(b64.trim());
        const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
        return new TextDecoder().decode(bytes);
    }

    encodeBtn.addEventListener('click', () => {
        try { output.value = encodeUtf8Base64(input.value); }
        catch (e) { output.value = 'Error: ' + e.message; }
    });
    decodeBtn.addEventListener('click', () => {
        try { output.value = decodeUtf8Base64(input.value); }
        catch { output.value = 'Error: Invalid Base64'; }
    });
    copyBtn.addEventListener('click', () => { if (output.value) App.copyText(output.value, 'Copied'); });
    clearBtn.addEventListener('click', () => { input.value = ''; output.value = ''; });
});

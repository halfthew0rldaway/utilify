function decodeBase64Url(segment) {
    let base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4;
    if (pad === 2) base64 += '==';
    else if (pad === 3) base64 += '=';
    else if (pad === 1) throw new Error('Invalid Base64url length');

    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
}

document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('input');
    const headerOutput = document.getElementById('header-output');
    const payloadOutput = document.getElementById('payload-output');
    const details = document.getElementById('details');
    const clearBtn = document.getElementById('clear-btn');

    function appendDetailRow(label, value, badge) {
        const row = document.createElement('div');
        row.style.marginBottom = '8px';
        const strong = document.createElement('strong');
        strong.textContent = label + ': ';
        row.appendChild(strong);
        row.appendChild(document.createTextNode(String(value)));
        if (badge) {
            const span = document.createElement('span');
            span.style.color = badge.color;
            span.textContent = ' ' + badge.text;
            row.appendChild(span);
        }
        details.appendChild(row);
    }

    function showError(message) {
        details.textContent = '';
        const span = document.createElement('span');
        span.style.color = '#ef4444';
        span.textContent = message;
        details.appendChild(span);
    }

    function decode() {
        const token = input.value.trim();
        details.textContent = '';

        if (!token) {
            headerOutput.textContent = '';
            payloadOutput.textContent = '';
            return;
        }

        const parts = token.split('.');
        if (parts.length !== 3) {
            headerOutput.textContent = 'Invalid JWT';
            payloadOutput.textContent = '';
            showError('Token must have 3 parts separated by dots.');
            return;
        }

        try {
            const header = JSON.parse(decodeBase64Url(parts[0]));
            const payload = JSON.parse(decodeBase64Url(parts[1]));
            headerOutput.textContent = JSON.stringify(header, null, 2);
            payloadOutput.textContent = JSON.stringify(payload, null, 2);

            let hasDetails = false;
            if (typeof payload.exp === 'number') {
                const expDate = new Date(payload.exp * 1000);
                const expired = expDate < new Date();
                appendDetailRow(
                    'Expires',
                    expDate.toLocaleString(),
                    expired ? { text: '(Expired)', color: '#ef4444' } : { text: '(Valid)', color: '#22c55e' }
                );
                hasDetails = true;
            }
            if (typeof payload.iat === 'number') {
                appendDetailRow('Issued', new Date(payload.iat * 1000).toLocaleString());
                hasDetails = true;
            }
            if (payload.iss !== undefined) {
                appendDetailRow('Issuer', payload.iss);
                hasDetails = true;
            }
            if (payload.sub !== undefined) {
                appendDetailRow('Subject', payload.sub);
                hasDetails = true;
            }

            if (!hasDetails) {
                const empty = document.createElement('span');
                empty.style.color = 'var(--color-text-tertiary)';
                empty.textContent = 'No additional details.';
                details.appendChild(empty);
            }
        } catch (e) {
            headerOutput.textContent = 'Error decoding';
            payloadOutput.textContent = '';
            showError(e.message);
        }
    }

    input.addEventListener('input', decode);
    clearBtn.addEventListener('click', () => { input.value = ''; decode(); });

    document.querySelectorAll('.copy-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const target = document.getElementById(btn.dataset.target);
            if (target && target.textContent) App.copyText(target.textContent, 'Copied');
        });
    });

    if (typeof UtilifyShared !== 'undefined' && typeof UtilifyShared.consumeText === 'function') {
        const handed = UtilifyShared.consumeText('jwt-decoder');
        if (handed) {
            input.value = handed;
            decode();
            Toast.show('Loaded JWT from Signer');
        }
    }
});

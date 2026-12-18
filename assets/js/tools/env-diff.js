/* ========================================
   UTILIFY — .env Diff & Example Generator
   ======================================== */

function parseEnvText(raw) {
    const map = new Map();
    const lines = String(raw || '').replace(/\r\n/g, '\n').split('\n');
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const clean = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
        const eq = clean.indexOf('=');
        if (eq <= 0) continue;
        const key = clean.slice(0, eq).trim();
        let val = clean.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
        }
        map.set(key, val);
    }
    return map;
}

function diffEnvMaps(mapA, mapB) {
    const allKeys = Array.from(new Set([...mapA.keys(), ...mapB.keys()])).sort();
    const rows = [];
    for (const key of allKeys) {
        const hasA = mapA.has(key);
        const hasB = mapB.has(key);
        const valA = mapA.get(key) ?? '';
        const valB = mapB.get(key) ?? '';
        if (hasA && !hasB) rows.push({ key, status: 'missing-in-b', valA, valB: '' });
        else if (!hasA && hasB) rows.push({ key, status: 'only-in-b', valA: '', valB });
        else if (valA !== valB) rows.push({ key, status: 'changed', valA, valB });
        else rows.push({ key, status: 'same', valA, valB });
    }
    return rows;
}

function toEnvExample(raw) {
    const lines = String(raw || '').replace(/\r\n/g, '\n').split('\n');
    return lines.map(line => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) return line;
        const prefix = /^\s*export\s+/.test(line) ? 'export ' : '';
        const clean = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
        const eq = clean.indexOf('=');
        if (eq <= 0) return line;
        const key = clean.slice(0, eq).trim();
        const val = clean.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
        if (/^(true|false)$/i.test(val)) return `${prefix}${key}=${val}`;
        if (/^\d{1,5}$/.test(val) && /port|timeout|max|limit|ttl|workers/i.test(key)) return `${prefix}${key}=${val}`;
        return `${prefix}${key}=`;
    }).join('\n');
}

function maskEnvVal(val) {
    if (!val) return '(empty)';
    if (val.length <= 4) return '••••';
    return val.slice(0, 2) + '••••' + val.slice(-2);
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        const envA = document.getElementById('env-a');
        const envB = document.getElementById('env-b');
        const countA = document.getElementById('env-count-a');
        const countB = document.getElementById('env-count-b');
        const diffStats = document.getElementById('env-diff-stats');
        const diffList = document.getElementById('env-diff-list');
        const templateOut = document.getElementById('env-template-out');
        const maskToggle = document.getElementById('env-mask-values');
        const exampleBtn = document.getElementById('env-example-btn');
        const clearBtn = document.getElementById('env-clear-btn');
        const copyBtn = document.getElementById('env-copy-template');
        const downloadBtn = document.getElementById('env-download-template');
        if (!envA) return;

        const EXAMPLE_A = `# Core App\nNODE_ENV=development\nPORT=3000\nDATABASE_URL=postgres://dev:supersecret@localhost:5432/app\nJWT_SECRET=dev_jwt_secret_987654321\nSTRIPE_SECRET_KEY=sk_test_51abc123xyz\nENABLE_ANALYTICS=false`;
        const EXAMPLE_B = `# Production\nNODE_ENV=production\nPORT=8080\nDATABASE_URL=postgres://prod:prodpass@db.internal:5432/app\nJWT_SECRET=prod_jwt_secret_123456789\nSENTRY_DSN=https://public@sentry.example.com/1\nENABLE_ANALYTICS=true`;

        function update() {
            const mapA = parseEnvText(envA.value);
            const mapB = parseEnvText(envB.value);
            countA.textContent = `${mapA.size} keys`;
            countB.textContent = `${mapB.size} keys`;
            templateOut.value = toEnvExample(envA.value);

            const rows = diffEnvMaps(mapA, mapB);
            const missing = rows.filter(r => r.status === 'missing-in-b').length;
            const added = rows.filter(r => r.status === 'only-in-b').length;
            const changed = rows.filter(r => r.status === 'changed').length;
            diffStats.textContent = rows.length ? `${missing} missing in B · ${added} only in B · ${changed} changed` : '';

            diffList.textContent = '';
            if (!rows.length) {
                const p = document.createElement('p');
                p.className = 'text-sm text-tertiary';
                p.textContent = 'Paste two .env files above to compare keys.';
                diffList.appendChild(p);
                return;
            }

            const mask = maskToggle.checked;
            const fmt = (v) => (mask ? maskEnvVal(v) : (v || '(empty)'));
            const labels = {
                'missing-in-b': ['Missing in B', 'var(--danger)'],
                'only-in-b': ['Only in B', 'var(--success)'],
                changed: ['Changed', 'var(--warning)'],
                same: ['Match', 'var(--color-text-tertiary)']
            };

            rows.forEach(r => {
                const row = document.createElement('div');
                row.style.cssText = 'display:flex;flex-direction:column;gap:3px;padding:8px 0;border-bottom:1px solid var(--color-border)';
                const top = document.createElement('div');
                top.className = 'flex justify-between items-center gap-sm';
                const k = document.createElement('span');
                k.className = 'mono text-xs';
                k.style.fontWeight = '600';
                k.textContent = r.key;
                const badge = document.createElement('span');
                badge.className = 'mono text-xs';
                badge.style.color = labels[r.status][1];
                badge.textContent = labels[r.status][0];
                top.append(k, badge);

                const sub = document.createElement('div');
                sub.className = 'mono text-xs text-secondary';
                sub.style.wordBreak = 'break-all';
                if (r.status === 'missing-in-b') sub.textContent = `A: ${fmt(r.valA)}`;
                else if (r.status === 'only-in-b') sub.textContent = `B: ${fmt(r.valB)}`;
                else if (r.status === 'changed') sub.textContent = `A: ${fmt(r.valA)} → B: ${fmt(r.valB)}`;
                else sub.textContent = fmt(r.valA);

                row.append(top, sub);
                diffList.appendChild(row);
            });
        }

        [envA, envB].forEach(el => el.addEventListener('input', update));
        maskToggle.addEventListener('change', update);

        exampleBtn.addEventListener('click', () => {
            envA.value = EXAMPLE_A;
            envB.value = EXAMPLE_B;
            update();
        });

        clearBtn.addEventListener('click', () => {
            const prevA = envA.value;
            const prevB = envB.value;
            if (!prevA && !prevB) return;
            envA.value = '';
            envB.value = '';
            update();
            Toast.show('Cleared .env inputs', {
                actionLabel: 'Undo',
                onAction: () => { envA.value = prevA; envB.value = prevB; update(); }
            });
        });

        copyBtn.addEventListener('click', () => {
            if (!templateOut.value) { Toast.show('Nothing to copy'); return; }
            App.copyText(templateOut.value, '.env.example copied', copyBtn);
        });

        downloadBtn.addEventListener('click', () => {
            if (!templateOut.value) return;
            const blob = new Blob([templateOut.value + '\n'], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = '.env.example';
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            Toast.show('Downloaded .env.example');
        });

        if (typeof UtilifyShared !== 'undefined' && typeof UtilifyShared.consumeFile === 'function') {
            UtilifyShared.consumeFile('env-diff').then(async file => {
                if (file) {
                    envA.value = await file.text();
                    update();
                    Toast.show(`Loaded ${file.name}`);
                }
            });
        }

        envA.value = EXAMPLE_A;
        envB.value = EXAMPLE_B;
        update();
    });
}

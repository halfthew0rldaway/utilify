/* ========================================
   UTILIFY — cURL to Fetch Converter
   Pure local parser + secret redaction
   ======================================== */

const SENSITIVE_HEADER_RE = /^(authorization|proxy-authorization|cookie|set-cookie|x-api-key|api-key|x-auth-token|x-access-token|x-secret|x-csrf-token|x-xsrf-token)$/i;
const SENSITIVE_PARAM_RE = /^(api[_-]?key|token|access[_-]?token|secret|key|auth|password|passwd|sig|signature)$/i;

function tokenizeCurl(raw) {
    const cleaned = String(raw || '').replace(/\\\r?\n/g, ' ').trim();
    const tokens = [];
    let current = '';
    let quote = null;
    let inToken = false;

    for (let i = 0; i < cleaned.length; i++) {
        const ch = cleaned[i];
        if (quote) {
            if (quote === '"' && ch === '\\' && i + 1 < cleaned.length) {
                const next = cleaned[++i];
                if (next === 'n') current += '\n';
                else if (next === 't') current += '\t';
                else if (next === 'r') current += '\r';
                else current += next;
            } else if (ch === quote) {
                quote = null;
            } else {
                current += ch;
            }
        } else if (ch === "'" || ch === '"') {
            quote = ch;
            inToken = true;
        } else if (ch === '\\' && i + 1 < cleaned.length) {
            current += cleaned[++i];
            inToken = true;
        } else if (/\s/.test(ch)) {
            if (inToken) {
                tokens.push(current);
                current = '';
                inToken = false;
            }
        } else {
            current += ch;
            inToken = true;
        }
    }
    if (inToken) tokens.push(current);
    return tokens;
}

function parseCurlCommand(raw) {
    const tokens = tokenizeCurl(raw);
    if (!tokens.length) throw new Error('Enter a cURL command to convert.');

    let idx = 0;
    if (tokens[0].toLowerCase() === 'curl') idx = 1;

    let method = null;
    let url = '';
    const headers = [];
    const dataParts = [];
    let isGetFlag = false;
    let basicAuth = null;

    while (idx < tokens.length) {
        const t = tokens[idx++];
        if (t === '-X' || t === '--request') {
            method = (tokens[idx++] || 'GET').toUpperCase();
        } else if (t === '-H' || t === '--header') {
            const h = tokens[idx++] || '';
            const colon = h.indexOf(':');
            if (colon > 0) {
                headers.push([h.slice(0, colon).trim(), h.slice(colon + 1).trim()]);
            }
        } else if (t === '-d' || t === '--data' || t === '--data-raw' || t === '--data-binary' || t === '--data-ascii' || t === '--data-urlencode') {
            dataParts.push(tokens[idx++] || '');
        } else if (t === '-u' || t === '--user') {
            basicAuth = tokens[idx++] || '';
        } else if (t === '-b' || t === '--cookie') {
            headers.push(['Cookie', tokens[idx++] || '']);
        } else if (t === '-A' || t === '--user-agent') {
            headers.push(['User-Agent', tokens[idx++] || '']);
        } else if (t === '-e' || t === '--referer') {
            headers.push(['Referer', tokens[idx++] || '']);
        } else if (t === '-G' || t === '--get') {
            isGetFlag = true;
        } else if (t === '--url') {
            url = tokens[idx++] || '';
        } else if (t === '-I' || t === '--head') {
            method = 'HEAD';
        } else if (t === '-L' || t === '--location' || t === '-s' || t === '--silent' || t === '-i' || t === '--include' || t === '-k' || t === '--insecure' || t === '--compressed' || t === '-v' || t === '--verbose') {
            continue;
        } else if (t.startsWith('-')) {
            // Skip unknown flag's argument if next token doesn't look like a flag or URL
            if (idx < tokens.length && !tokens[idx].startsWith('-') && !/^https?:\/\//i.test(tokens[idx])) {
                idx++;
            }
        } else if (!url) {
            url = t;
        }
    }

    if (!url) throw new Error('No URL found in the cURL command.');
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

    if (basicAuth) {
        const b64 = typeof btoa === 'function' ? btoa(basicAuth) : Buffer.from(basicAuth, 'utf8').toString('base64');
        headers.push(['Authorization', 'Basic ' + b64]);
    }

    let body = dataParts.length ? dataParts.join('&') : null;
    if (isGetFlag && body) {
        url += (url.includes('?') ? '&' : '?') + body;
        body = null;
        method = 'GET';
    }
    if (!method) method = body !== null ? 'POST' : 'GET';

    let parsedUrl;
    try {
        parsedUrl = new URL(url);
    } catch {
        throw new Error('Could not parse URL: ' + url);
    }

    const params = Array.from(parsedUrl.searchParams.entries());
    return { method, url: parsedUrl.toString(), origin: parsedUrl.origin, pathname: parsedUrl.pathname, params, headers, body };
}

function redactParsedRequest(parsed) {
    let redactedCount = 0;
    const u = new URL(parsed.url);
    const params = [];
    for (const [k, v] of u.searchParams.entries()) {
        if (SENSITIVE_PARAM_RE.test(k)) {
            u.searchParams.set(k, 'REDACTED');
            params.push([k, 'REDACTED']);
            redactedCount++;
        } else {
            params.push([k, v]);
        }
    }
    const headers = parsed.headers.map(([k, v]) => {
        if (SENSITIVE_HEADER_RE.test(k)) {
            redactedCount++;
            if (/^bearer\s+/i.test(v)) return [k, 'Bearer <REDACTED>'];
            if (/^basic\s+/i.test(v)) return [k, 'Basic <REDACTED>'];
            return [k, '<REDACTED>'];
        }
        return [k, v];
    });
    return { ...parsed, url: u.toString(), params, headers, redactedCount };
}

function generateFetchCode(parsed, redactSecrets = true) {
    const req = redactSecrets ? redactParsedRequest(parsed) : { ...parsed, redactedCount: 0 };
    const hasHeaders = req.headers.length > 0;
    const hasBody = req.body !== null;

    let isJsonBody = false;
    let parsedJson = null;
    if (hasBody) {
        try {
            parsedJson = JSON.parse(req.body);
            isJsonBody = true;
        } catch { /* raw string body */ }
    }

    const opts = [];
    if (req.method !== 'GET' || hasHeaders || hasBody) {
        opts.push(`  method: ${JSON.stringify(req.method)}`);
    }
    if (hasHeaders) {
        const hdrLines = req.headers.map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
        opts.push(`  headers: {\n${hdrLines.join(',\n')}\n  }`);
    }
    if (hasBody) {
        if (isJsonBody) {
            const pretty = JSON.stringify(parsedJson, null, 2).replace(/\n/g, '\n  ');
            opts.push(`  body: JSON.stringify(${pretty})`);
        } else {
            opts.push(`  body: ${JSON.stringify(req.body)}`);
        }
    }

    const call = opts.length
        ? `const response = await fetch(${JSON.stringify(req.url)}, {\n${opts.join(',\n')}\n});`
        : `const response = await fetch(${JSON.stringify(req.url)});`;

    const code = `${call}\nconst data = await response.json();\nconsole.log(data);`;
    return { code, request: req, redactedCount: req.redactedCount };
}

function generateRawHttp(parsed, redactSecrets = true) {
    const req = redactSecrets ? redactParsedRequest(parsed) : { ...parsed, redactedCount: 0 };
    const u = new URL(req.url);
    const lines = [`${req.method} ${u.pathname}${u.search} HTTP/1.1`, `Host: ${u.host}`];
    req.headers.forEach(([k, v]) => lines.push(`${k}: ${v}`));
    if (req.body !== null) {
        lines.push('', req.body);
    }
    return { code: lines.join('\n'), request: req, redactedCount: req.redactedCount };
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        const inputEl = document.getElementById('curl-input');
        const outputEl = document.getElementById('curl-output');
        const outputTitleEl = document.getElementById('curl-output-title');
        const redactToggle = document.getElementById('curl-redact-toggle');
        const formatSelect = document.getElementById('curl-format');
        const errorEl = document.getElementById('curl-error');
        const redactedNote = document.getElementById('curl-redacted-note');
        const methodBadge = document.getElementById('curl-method-badge');
        const breakdownEl = document.getElementById('curl-breakdown');
        const exampleBtn = document.getElementById('curl-example-btn');
        const clearBtn = document.getElementById('curl-clear-btn');
        const copyBtn = document.getElementById('curl-copy-btn');
        if (!inputEl) return;

        const EXAMPLE = `curl -X POST 'https://api.example.com/v1/projects?api_key=sk_live_987654321&limit=10' \\\n  -H 'Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.secret' \\\n  -H 'Content-Type: application/json' \\\n  -H 'Accept: application/json' \\\n  --data-raw '{"name":"Utilify Launch","region":"ap-southeast-1","public":true}'`;

        function renderBreakdown(req) {
            breakdownEl.textContent = '';
            const makeSection = (title, rows) => {
                const wrap = document.createElement('div');
                wrap.style.marginBottom = '12px';
                const h = document.createElement('div');
                h.className = 'text-xs text-tertiary mono';
                h.style.marginBottom = '4px';
                h.textContent = title;
                wrap.appendChild(h);
                rows.forEach(([k, v]) => {
                    const row = document.createElement('div');
                    row.className = 'flex justify-between gap-sm text-xs';
                    row.style.padding = '5px 0';
                    row.style.borderBottom = '1px solid var(--color-border)';
                    const kEl = document.createElement('span');
                    kEl.className = 'mono';
                    kEl.style.fontWeight = '500';
                    kEl.textContent = k;
                    const vEl = document.createElement('span');
                    vEl.className = 'mono text-secondary';
                    vEl.style.wordBreak = 'break-all';
                    vEl.style.textAlign = 'right';
                    vEl.textContent = v;
                    row.append(kEl, vEl);
                    wrap.appendChild(row);
                });
                breakdownEl.appendChild(wrap);
            };

            makeSection('Endpoint', [['URL', req.origin + req.pathname]]);
            if (req.params.length) makeSection(`Query Parameters (${req.params.length})`, req.params);
            if (req.headers.length) makeSection(`Headers (${req.headers.length})`, req.headers);
            if (req.body !== null) makeSection('Body', [['Length', `${req.body.length} chars`]]);
        }

        function convert() {
            const val = inputEl.value.trim();
            if (!val) {
                errorEl.style.display = 'none';
                outputEl.value = '';
                redactedNote.textContent = '';
                methodBadge.textContent = '';
                breakdownEl.textContent = '';
                const p = document.createElement('p');
                p.className = 'text-sm text-tertiary';
                p.textContent = 'Paste a cURL command to inspect method, URL, query parameters, headers, and payload.';
                breakdownEl.appendChild(p);
                return;
            }
            try {
                const parsed = parseCurlCommand(val);
                const redact = redactToggle.checked;
                const fmt = formatSelect.value;
                outputTitleEl.textContent = fmt === 'http' ? 'Raw HTTP Request' : 'JavaScript fetch()';
                const res = fmt === 'http' ? generateRawHttp(parsed, redact) : generateFetchCode(parsed, redact);
                outputEl.value = res.code;
                errorEl.style.display = 'none';
                methodBadge.textContent = res.request.method;
                redactedNote.textContent = res.redactedCount > 0 ? `${res.redactedCount} secret${res.redactedCount === 1 ? '' : 's'} redacted` : '';
                renderBreakdown(res.request);
            } catch (err) {
                errorEl.textContent = err.message || 'Could not parse cURL command.';
                errorEl.style.display = 'block';
                outputEl.value = '';
                methodBadge.textContent = '';
                redactedNote.textContent = '';
            }
        }

        inputEl.addEventListener('input', convert);
        redactToggle.addEventListener('change', convert);
        formatSelect.addEventListener('change', convert);

        exampleBtn.addEventListener('click', () => {
            inputEl.value = EXAMPLE;
            convert();
        });

        clearBtn.addEventListener('click', () => {
            const prev = inputEl.value;
            if (!prev) return;
            inputEl.value = '';
            convert();
            Toast.show('Cleared cURL input', {
                actionLabel: 'Undo',
                onAction: () => { inputEl.value = prev; convert(); }
            });
        });

        copyBtn.addEventListener('click', () => {
            if (!outputEl.value) { Toast.show('Nothing to copy'); return; }
            App.copyToClipboard(outputEl.value, copyBtn);
        });

        inputEl.value = EXAMPLE;
        convert();
    });
}

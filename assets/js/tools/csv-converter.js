function parseCsvMatrix(text) {
    const src = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!src) return [];
    const firstLine = src.split('\n')[0];
    const delim = (firstLine.split('\t').length > firstLine.split(',').length) ? '\t' : ',';

    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < src.length; i++) {
        const ch = src[i];
        if (inQuotes) {
            if (ch === '"') {
                if (src[i + 1] === '"') { field += '"'; i++; }
                else inQuotes = false;
            } else {
                field += ch;
            }
        } else if (ch === '"') {
            inQuotes = true;
        } else if (ch === delim) {
            row.push(field);
            field = '';
        } else if (ch === '\n') {
            row.push(field);
            rows.push(row);
            row = [];
            field = '';
        } else {
            field += ch;
        }
    }
    row.push(field);
    rows.push(row);
    return rows;
}

function csvToJsonObjects(rows) {
    if (rows.length < 2) return [];
    const headers = rows[0].map((h, i) => h.trim() || `col_${i + 1}`);
    return rows.slice(1).map(r => {
        const obj = {};
        headers.forEach((h, i) => { obj[h] = r[i] !== undefined ? r[i] : ''; });
        return obj;
    });
}

function csvToMarkdownTable(rows) {
    if (!rows.length) return '';
    const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
    const cols = rows[0].length;
    const header = `| ${rows[0].map(esc).join(' | ')} |`;
    const sep = `| ${Array.from({ length: cols }, () => '---').join(' | ')} |`;
    const body = rows.slice(1).map(r => `| ${Array.from({ length: cols }, (_, i) => esc(r[i] ?? '')).join(' | ')} |`);
    return [header, sep, ...body].join('\n');
}

document.addEventListener('DOMContentLoaded', () => {
    const outJsonBtn = document.getElementById('csv-out-json');
    const outMdBtn = document.getElementById('csv-out-md');
    const fileInput = document.getElementById('csv-file-input');
    const uploadBtn = document.getElementById('csv-upload-btn');
    const exampleBtn = document.getElementById('csv-example-btn');
    const clearBtn = document.getElementById('csv-clear-btn');
    const statsEl = document.getElementById('csv-stats');
    const copyBtn = document.getElementById('csv-copy-btn');
    const inputEl = document.getElementById('csv-input');
    const outputEl = document.getElementById('csv-output');
    const outTitle = document.getElementById('csv-out-title');
    const tableWrap = document.getElementById('csv-table-wrap');

    let format = 'json';

    function setFormat(next) {
        format = next;
        outJsonBtn.classList.toggle('active', next === 'json');
        outMdBtn.classList.toggle('active', next === 'md');
        outJsonBtn.setAttribute('aria-selected', next === 'json' ? 'true' : 'false');
        outMdBtn.setAttribute('aria-selected', next === 'md' ? 'true' : 'false');
        outTitle.textContent = next === 'json' ? 'JSON Output' : 'Markdown Table Output';
        run();
    }
    outJsonBtn.addEventListener('click', () => setFormat('json'));
    outMdBtn.addEventListener('click', () => setFormat('md'));

    function renderTable(rows) {
        tableWrap.textContent = '';
        if (!rows.length) {
            tableWrap.textContent = 'Paste or upload CSV data to preview rows.';
            return;
        }
        const table = document.createElement('table');
        table.style.cssText = 'width:100%;border-collapse:collapse;font-size:0.875rem;';
        const thead = document.createElement('thead');
        const trH = document.createElement('tr');
        rows[0].forEach(h => {
            const th = document.createElement('th');
            th.style.cssText = 'text-align:left;padding:8px 12px;border-bottom:2px solid var(--color-border);font-weight:600;white-space:nowrap;';
            th.textContent = h;
            trH.appendChild(th);
        });
        thead.appendChild(trH);
        table.appendChild(thead);

        const tbody = document.createElement('tbody');
        rows.slice(1, 51).forEach(r => {
            const tr = document.createElement('tr');
            rows[0].forEach((_, i) => {
                const td = document.createElement('td');
                td.style.cssText = 'padding:8px 12px;border-bottom:1px solid var(--color-border);color:var(--color-text-secondary);';
                td.textContent = r[i] ?? '';
                tr.appendChild(td);
            });
            tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        tableWrap.appendChild(table);
        if (rows.length > 51) {
            const note = document.createElement('p');
            note.className = 'text-xs text-tertiary mt-sm';
            note.textContent = `Showing first 50 of ${rows.length - 1} data rows (all rows included in output).`;
            tableWrap.appendChild(note);
        }
    }

    function run() {
        const rows = parseCsvMatrix(inputEl.value);
        const dataRows = Math.max(0, rows.length - 1);
        statsEl.textContent = `${dataRows} ${dataRows === 1 ? 'row' : 'rows'}`;
        if (!rows.length) {
            outputEl.value = '';
            renderTable([]);
            return;
        }
        outputEl.value = format === 'json'
            ? JSON.stringify(csvToJsonObjects(rows), null, 2)
            : csvToMarkdownTable(rows);
        renderTable(rows);
    }

    inputEl.addEventListener('input', run);
    uploadBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
        const f = fileInput.files[0];
        if (!f) return;
        inputEl.value = await f.text();
        run();
        fileInput.value = '';
    });
    exampleBtn.addEventListener('click', () => {
        inputEl.value = 'name,category,local_only,notes\nImage Compressor,Media,true,"Batch WebP, JPEG, PNG"\nMetadata Scrubber,Media,true,"EXIF, GPS, C2PA"\nLocal Encryptor,Utilities,true,"AES-256-GCM"';
        run();
    });
    clearBtn.addEventListener('click', () => {
        const prev = inputEl.value;
        inputEl.value = '';
        run();
        if (prev) Toast.show('Cleared CSV', { actionLabel: 'Undo', onAction: () => { inputEl.value = prev; run(); } });
    });
    copyBtn.addEventListener('click', () => {
        if (!outputEl.value) { Toast.show('Nothing to copy'); return; }
        App.copyText(outputEl.value, 'Converted output copied', copyBtn);
    });

    if (typeof UtilifyShared !== 'undefined') {
        UtilifyShared.consumeFile('csv-converter').then(async file => {
            if (file) { inputEl.value = await file.text(); run(); Toast.show(`Loaded ${file.name}`); }
        });
    }
});

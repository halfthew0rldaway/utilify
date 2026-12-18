const WORKFLOW_OPS = {
    trim: { label: 'Trim & Normalize Whitespace', run: (s) => s.trim().replace(/[ \t]+/g, ' ') },
    lowercase: { label: 'Convert to lowercase', run: (s) => s.toLowerCase() },
    uppercase: { label: 'Convert to UPPERCASE', run: (s) => s.toUpperCase() },
    slugify: {
        label: 'Slugify (URL-safe)',
        run: (s) => s.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]+/g, '').replace(/--+/g, '-').replace(/^-+|-+$/g, '')
    },
    jsonFormat: { label: 'JSON Format (2 spaces)', run: (s) => JSON.stringify(JSON.parse(s), null, 2) },
    jsonMinify: { label: 'JSON Minify', run: (s) => JSON.stringify(JSON.parse(s)) },
    base64Encode: {
        label: 'Base64 Encode (UTF-8)',
        run: (s) => {
            const bytes = new TextEncoder().encode(s);
            let bin = '';
            for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
            return btoa(bin);
        }
    },
    base64Decode: {
        label: 'Base64 Decode (UTF-8)',
        run: (s) => {
            const bin = atob(s.trim());
            const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
            return new TextDecoder().decode(bytes);
        }
    },
    urlEncode: { label: 'URL Encode Component', run: (s) => encodeURIComponent(s) },
    urlDecode: { label: 'URL Decode Component', run: (s) => decodeURIComponent(s) },
    sortLines: { label: 'Sort Lines (A–Z)', run: (s) => s.split('\n').sort().join('\n') },
    uniqueLines: { label: 'Deduplicate Lines', run: (s) => [...new Set(s.split('\n'))].join('\n') }
};

function runWorkflowPipeline(input, steps) {
    let current = String(input);
    const trace = [];
    for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        if (step.enabled === false) {
            trace.push({ index: i, op: step.op, skipped: true, output: current });
            continue;
        }
        const def = WORKFLOW_OPS[step.op];
        if (!def) throw new Error(`Step ${i + 1}: Unknown operation "${step.op}"`);
        try {
            current = def.run(current);
            trace.push({ index: i, op: step.op, skipped: false, output: current });
        } catch (e) {
            throw new Error(`Step ${i + 1} (${def.label}) failed: ${e.message}`);
        }
    }
    return { output: current, trace };
}

document.addEventListener('DOMContentLoaded', () => {
    const inputEl = document.getElementById('wf-input');
    const outputEl = document.getElementById('wf-output');
    const stepsEl = document.getElementById('wf-steps');
    const opSelect = document.getElementById('wf-op-select');
    const addStepBtn = document.getElementById('wf-add-step');
    const runBtn = document.getElementById('wf-run-btn');
    const exportBtn = document.getElementById('wf-export-btn');
    const importBtn = document.getElementById('wf-import-btn');
    const importFile = document.getElementById('wf-import-file');
    const copyBtn = document.getElementById('wf-copy-btn');
    const statusEl = document.getElementById('wf-status');

    Object.entries(WORKFLOW_OPS).forEach(([key, def]) => {
        const opt = document.createElement('option');
        opt.value = key;
        opt.textContent = def.label;
        opSelect.appendChild(opt);
    });

    let steps = [
        { op: 'trim', enabled: true },
        { op: 'slugify', enabled: true }
    ];

    const templates = {
        slug: [{ op: 'trim', enabled: true }, { op: 'slugify', enabled: true }],
        jsonBase64: [{ op: 'jsonMinify', enabled: true }, { op: 'base64Encode', enabled: true }],
        cleanList: [{ op: 'trim', enabled: true }, { op: 'uniqueLines', enabled: true }, { op: 'sortLines', enabled: true }]
    };

    function renderSteps() {
        stepsEl.textContent = '';
        if (steps.length === 0) {
            const p = document.createElement('p');
            p.className = 'text-sm text-secondary';
            p.textContent = 'No steps yet. Add a transform below.';
            stepsEl.appendChild(p);
            return;
        }

        steps.forEach((step, idx) => {
            const card = document.createElement('div');
            card.className = 'workflow-step' + (step.enabled ? '' : ' disabled');

            const header = document.createElement('div');
            header.className = 'workflow-step-header';

            const title = document.createElement('span');
            title.className = 'text-sm';
            title.style.fontWeight = '600';
            title.textContent = `${String(idx + 1).padStart(2, '0')} · ${WORKFLOW_OPS[step.op]?.label || step.op}`;

            const actions = document.createElement('div');
            actions.className = 'flex gap-xs flex-wrap';

            const upBtn = document.createElement('button');
            upBtn.type = 'button';
            upBtn.className = 'btn btn-ghost btn-sm';
            upBtn.textContent = 'Up';
            upBtn.disabled = idx === 0;
            upBtn.addEventListener('click', () => {
                [steps[idx - 1], steps[idx]] = [steps[idx], steps[idx - 1]];
                renderSteps();
            });

            const downBtn = document.createElement('button');
            downBtn.type = 'button';
            downBtn.className = 'btn btn-ghost btn-sm';
            downBtn.textContent = 'Down';
            downBtn.disabled = idx === steps.length - 1;
            downBtn.addEventListener('click', () => {
                [steps[idx + 1], steps[idx]] = [steps[idx], steps[idx + 1]];
                renderSteps();
            });

            const toggleBtn = document.createElement('button');
            toggleBtn.type = 'button';
            toggleBtn.className = 'btn btn-ghost btn-sm';
            toggleBtn.textContent = step.enabled ? 'Disable' : 'Enable';
            toggleBtn.addEventListener('click', () => {
                step.enabled = !step.enabled;
                renderSteps();
            });

            const removeBtn = document.createElement('button');
            removeBtn.type = 'button';
            removeBtn.className = 'btn btn-ghost btn-sm';
            removeBtn.textContent = 'Remove';
            removeBtn.addEventListener('click', () => {
                steps.splice(idx, 1);
                renderSteps();
            });

            actions.append(upBtn, downBtn, toggleBtn, removeBtn);
            header.append(title, actions);
            card.appendChild(header);
            stepsEl.appendChild(card);
        });
    }

    function execute() {
        try {
            const res = runWorkflowPipeline(inputEl.value, steps);
            outputEl.value = res.output;
            statusEl.textContent = `Completed ${res.trace.filter(t => !t.skipped).length} step(s)`;
            statusEl.style.color = 'var(--success)';
        } catch (e) {
            outputEl.value = '';
            statusEl.textContent = e.message;
            statusEl.style.color = 'var(--danger)';
        }
    }

    addStepBtn.addEventListener('click', () => {
        steps.push({ op: opSelect.value, enabled: true });
        renderSteps();
    });

    runBtn.addEventListener('click', execute);

    copyBtn.addEventListener('click', () => {
        if (outputEl.value) App.copyText(outputEl.value, 'Output copied');
    });

    exportBtn.addEventListener('click', () => {
        const payload = JSON.stringify({ version: 1, steps }, null, 2);
        const blob = new Blob([payload], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.download = 'utilify-workflow.json';
        a.href = url;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        Toast.show('Workflow exported');
    });

    importBtn.addEventListener('click', () => importFile.click());
    importFile.addEventListener('change', () => {
        const file = importFile.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const parsed = JSON.parse(e.target.result);
                if (parsed.version !== 1 || !Array.isArray(parsed.steps)) {
                    throw new Error('Invalid workflow schema');
                }
                steps = parsed.steps
                    .filter(s => s && WORKFLOW_OPS[s.op])
                    .map(s => ({ op: s.op, enabled: s.enabled !== false }));
                renderSteps();
                Toast.show('Workflow imported');
            } catch (err) {
                Toast.show('Import failed: ' + err.message);
            }
        };
        reader.readAsText(file);
        importFile.value = '';
    });

    document.querySelectorAll('[data-template]').forEach(btn => {
        btn.addEventListener('click', () => {
            const tpl = templates[btn.dataset.template];
            if (tpl) {
                steps = tpl.map(s => ({ ...s }));
                renderSteps();
                Toast.show('Template loaded');
            }
        });
    });

    if (typeof App !== 'undefined' && typeof App.mountShareButton === 'function') {
        App.mountShareButton(
            () => ({ version: 1, steps }),
            (s) => {
                if (Array.isArray(s.steps)) {
                    const valid = s.steps
                        .filter(item => item && WORKFLOW_OPS[item.op])
                        .map(item => ({ op: item.op, enabled: item.enabled !== false }));
                    if (valid.length) steps = valid;
                }
            }
        );
    }

    renderSteps();
});

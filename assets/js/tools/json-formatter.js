document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('input');
    const output = document.getElementById('output');
    const status = document.getElementById('status');
    const formatBtn = document.getElementById('format-btn');
    const minifyBtn = document.getElementById('minify-btn');
    const indentSelect = document.getElementById('indent-select');
    const exampleBtn = document.getElementById('example-btn');
    const downloadBtn = document.getElementById('download-btn');
    const copyBtn = document.getElementById('copy-btn');
    const clearBtn = document.getElementById('clear-btn');

    const SAMPLE_JSON = JSON.stringify({
        project: 'Utilify',
        localFirst: true,
        categories: ['Developer', 'Text', 'Design', 'Utilities'],
        metrics: { runtimeDependencies: 0, offlineReady: true }
    });

    function getIndent() {
        if (!indentSelect) return 2;
        return indentSelect.value === 'tab' ? '\t' : Number(indentSelect.value) || 2;
    }

    function setStatus(text, ok) {
        status.textContent = text;
        status.style.background = ok ? 'var(--color-accent-subtle)' : 'rgba(220,38,38,0.1)';
        status.style.color = ok ? 'var(--color-text-secondary)' : 'var(--danger)';
    }

    function formatJson() {
        if (!input.value.trim()) {
            output.value = '';
            setStatus('Ready', true);
            return;
        }
        try {
            const obj = JSON.parse(input.value);
            output.value = JSON.stringify(obj, null, getIndent());
            setStatus('Valid JSON', true);
        } catch (e) {
            setStatus(e.message, false);
            output.value = '';
        }
    }

    function minifyJson() {
        if (!input.value.trim()) return;
        try {
            const obj = JSON.parse(input.value);
            output.value = JSON.stringify(obj);
            setStatus('Minified', true);
        } catch (e) {
            setStatus(e.message, false);
        }
    }

    formatBtn.addEventListener('click', formatJson);
    minifyBtn.addEventListener('click', minifyJson);
    if (indentSelect) indentSelect.addEventListener('change', () => { if (output.value) formatJson(); });
    if (exampleBtn) exampleBtn.addEventListener('click', () => { input.value = SAMPLE_JSON; formatJson(); });
    if (downloadBtn) {
        downloadBtn.addEventListener('click', () => {
            if (!output.value) { Toast.show('Format JSON first'); return; }
            const blob = new Blob([output.value], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.download = 'formatted.json';
            a.href = url;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        });
    }
    input.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            formatJson();
        }
    });
    copyBtn.addEventListener('click', () => { if (output.value) App.copyText(output.value, 'JSON copied', copyBtn); });
    clearBtn.addEventListener('click', () => { input.value = ''; output.value = ''; setStatus('Ready', true); });
});

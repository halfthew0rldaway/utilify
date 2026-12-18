function toPascalCase(name) {
    const cleaned = String(name).replace(/[^a-zA-Z0-9]+/g, ' ').trim();
    if (!cleaned) return 'Root';
    const result = cleaned.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('');
    return /^[0-9]/.test(result) ? 'I' + result : result;
}

function jsonToTypeScript(value, rootName = 'Root') {
    const interfaces = [];
    const usedNames = new Set();

    function uniqueName(base) {
        let name = toPascalCase(base);
        let counter = 2;
        while (usedNames.has(name)) {
            name = `${toPascalCase(base)}${counter++}`;
        }
        usedNames.add(name);
        return name;
    }

    function infer(val, hint) {
        if (val === null) return 'null';
        const t = typeof val;
        if (t === 'string' || t === 'number' || t === 'boolean') return t;

        if (Array.isArray(val)) {
            if (val.length === 0) return 'unknown[]';
            const types = Array.from(new Set(val.map(item => infer(item, `${hint}Item`))));
            const inner = types.length === 1 ? types[0] : `(${types.join(' | ')})`;
            return `${inner}[]`;
        }

        if (t === 'object') {
            const ifaceName = uniqueName(hint);
            const lines = [`export interface ${ifaceName} {`];
            for (const [key, propVal] of Object.entries(val)) {
                const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key) ? key : JSON.stringify(key);
                const propType = infer(propVal, key);
                lines.push(`  ${safeKey}: ${propType};`);
            }
            lines.push('}');
            interfaces.push(lines.join('\n'));
            return ifaceName;
        }

        return 'unknown';
    }

    const rootType = infer(value, rootName);
    if (interfaces.length === 0) {
        return `export type ${toPascalCase(rootName)} = ${rootType};`;
    }
    return interfaces.reverse().join('\n\n');
}

document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('input');
    const rootNameInput = document.getElementById('root-name');
    const output = document.getElementById('output');
    const convertBtn = document.getElementById('convert-btn');
    const exampleBtn = document.getElementById('example-btn');
    const copyBtn = document.getElementById('copy-btn');
    const clearBtn = document.getElementById('clear-btn');

    function convert() {
        const raw = input.value.trim();
        if (!raw) { output.value = ''; return; }
        try {
            const parsed = JSON.parse(raw);
            output.value = jsonToTypeScript(parsed, rootNameInput.value.trim() || 'Root');
        } catch (e) {
            output.value = '// Error: ' + e.message;
        }
    }

    convertBtn.addEventListener('click', convert);
    if (exampleBtn) {
        exampleBtn.addEventListener('click', () => {
            input.value = JSON.stringify({ id: 42, title: 'Editorial Workbench', published: true, author: { name: 'Ada', role: 'Editor' }, tags: ['local', 'static'] }, null, 2);
            convert();
        });
    }
    input.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); convert(); }
    });
    copyBtn.addEventListener('click', () => {
        if (output.value && !output.value.startsWith('// Error:')) {
            App.copyText(output.value, 'TypeScript copied');
        }
    });
    clearBtn.addEventListener('click', () => { input.value = ''; output.value = ''; });
});

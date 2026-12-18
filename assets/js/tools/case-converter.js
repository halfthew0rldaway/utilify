function splitWords(str) {
    return str
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
        .split(/[^a-zA-Z0-9]+/)
        .filter(Boolean);
}

function toTitleCase(str) {
    return str.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
}

function toSentenceCase(str) {
    return str.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, c => c.toUpperCase());
}

function toCamelCase(str) {
    const words = splitWords(str);
    return words.map((w, i) => {
        const lower = w.toLowerCase();
        return i === 0 ? lower : lower.charAt(0).toUpperCase() + lower.slice(1);
    }).join('');
}

function toSnakeCase(str) {
    return splitWords(str).map(w => w.toLowerCase()).join('_');
}

function toKebabCase(str) {
    return splitWords(str).map(w => w.toLowerCase()).join('-');
}

document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('input');
    const output = document.getElementById('output');
    const copyBtn = document.getElementById('copy-btn');
    const clearBtn = document.getElementById('clear-btn');

    document.querySelectorAll('[data-case]').forEach(btn => {
        btn.addEventListener('click', () => {
            const text = input.value;
            let result = '';
            switch (btn.dataset.case) {
                case 'upper': result = text.toUpperCase(); break;
                case 'lower': result = text.toLowerCase(); break;
                case 'title': result = toTitleCase(text); break;
                case 'sentence': result = toSentenceCase(text); break;
                case 'camel': result = toCamelCase(text); break;
                case 'snake': result = toSnakeCase(text); break;
                case 'kebab': result = toKebabCase(text); break;
            }
            output.value = result;
        });
    });

    copyBtn.addEventListener('click', () => {
        if (output.value) App.copyText(output.value, 'Copied to clipboard');
    });

    clearBtn.addEventListener('click', () => {
        input.value = '';
        output.value = '';
    });
});

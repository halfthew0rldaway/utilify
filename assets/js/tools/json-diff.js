function diffJsonValues(left, right, path = '$', out = []) {
    if (left === right) return out;

    const leftIsObj = left !== null && typeof left === 'object';
    const rightIsObj = right !== null && typeof right === 'object';

    if (!leftIsObj || !rightIsObj || Array.isArray(left) !== Array.isArray(right)) {
        out.push({ type: 'changed', path, before: left, after: right });
        return out;
    }

    if (Array.isArray(left)) {
        const maxLen = Math.max(left.length, right.length);
        for (let i = 0; i < maxLen; i++) {
            const p = `${path}[${i}]`;
            if (i >= left.length) out.push({ type: 'added', path: p, after: right[i] });
            else if (i >= right.length) out.push({ type: 'removed', path: p, before: left[i] });
            else diffJsonValues(left[i], right[i], p, out);
        }
        return out;
    }

    const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
    for (const key of keys) {
        const p = `${path}.${key}`;
        if (!(key in left)) out.push({ type: 'added', path: p, after: right[key] });
        else if (!(key in right)) out.push({ type: 'removed', path: p, before: left[key] });
        else diffJsonValues(left[key], right[key], p, out);
    }
    return out;
}

document.addEventListener('DOMContentLoaded', () => {
    const leftInput = document.getElementById('left-input');
    const rightInput = document.getElementById('right-input');
    const compareBtn = document.getElementById('compare-btn');
    const swapBtn = document.getElementById('swap-btn');
    const exampleBtn = document.getElementById('example-btn');
    const clearBtn = document.getElementById('clear-btn');
    const summaryEl = document.getElementById('diff-summary');
    const outputEl = document.getElementById('diff-output');

    function renderDiff() {
        outputEl.textContent = '';
        if (!leftInput.value.trim() && !rightInput.value.trim()) {
            summaryEl.textContent = 'Ready';
            return;
        }
        try {
            const left = JSON.parse(leftInput.value);
            const right = JSON.parse(rightInput.value);
            const changes = diffJsonValues(left, right);

            if (changes.length === 0) {
                summaryEl.textContent = 'Identical';
                const p = document.createElement('p');
                p.className = 'text-sm text-secondary';
                p.textContent = 'No structural differences found.';
                outputEl.appendChild(p);
                return;
            }

            const added = changes.filter(c => c.type === 'added').length;
            const removed = changes.filter(c => c.type === 'removed').length;
            const changed = changes.filter(c => c.type === 'changed').length;
            summaryEl.textContent = `+${added} / -${removed} / ~${changed}`;

            changes.forEach(c => {
                const row = document.createElement('div');
                row.className = `diff-line diff-${c.type}`;
                if (c.type === 'added') {
                    row.textContent = `+ ${c.path}: ${JSON.stringify(c.after)}`;
                } else if (c.type === 'removed') {
                    row.textContent = `- ${c.path}: ${JSON.stringify(c.before)}`;
                } else {
                    row.textContent = `~ ${c.path}: ${JSON.stringify(c.before)} → ${JSON.stringify(c.after)}`;
                }
                outputEl.appendChild(row);
            });
        } catch (e) {
            summaryEl.textContent = 'Invalid JSON';
            const err = document.createElement('p');
            err.style.color = 'var(--danger)';
            err.textContent = e.message;
            outputEl.appendChild(err);
        }
    }

    compareBtn.addEventListener('click', renderDiff);
    if (exampleBtn) {
        exampleBtn.addEventListener('click', () => {
            leftInput.value = JSON.stringify({ name: 'Utilify', version: 2, features: ['local', 'fast'], theme: 'light' }, null, 2);
            rightInput.value = JSON.stringify({ name: 'Utilify', version: 3, features: ['local', 'fast', 'offline'], darkMode: true }, null, 2);
            renderDiff();
        });
    }
    [leftInput, rightInput].forEach(el => {
        el.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); renderDiff(); }
        });
    });
    swapBtn.addEventListener('click', () => {
        const tmp = leftInput.value;
        leftInput.value = rightInput.value;
        rightInput.value = tmp;
        renderDiff();
    });
    clearBtn.addEventListener('click', () => {
        leftInput.value = '';
        rightInput.value = '';
        outputEl.textContent = '';
        summaryEl.textContent = 'Ready';
    });
});

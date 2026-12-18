function diffLines(leftText, rightText) {
    const a = leftText === '' ? [] : leftText.replace(/\r\n/g, '\n').split('\n');
    const b = rightText === '' ? [] : rightText.replace(/\r\n/g, '\n').split('\n');
    const m = a.length, n = b.length;

    // Guard memory for very large inputs
    if (m * n > 2_000_000) {
        throw new Error('Input too large for line-by-line LCS diff (try smaller excerpts).');
    }

    const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
    for (let i = m - 1; i >= 0; i--) {
        for (let j = n - 1; j >= 0; j--) {
            dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
    }

    const result = [];
    let i = 0, j = 0;
    while (i < m && j < n) {
        if (a[i] === b[j]) {
            result.push({ type: 'same', text: a[i] });
            i++; j++;
        } else if (dp[i + 1][j] >= dp[i][j + 1]) {
            result.push({ type: 'removed', text: a[i++] });
        } else {
            result.push({ type: 'added', text: b[j++] });
        }
    }
    while (i < m) result.push({ type: 'removed', text: a[i++] });
    while (j < n) result.push({ type: 'added', text: b[j++] });
    return result;
}

document.addEventListener('DOMContentLoaded', () => {
    const leftInput = document.getElementById('left-input');
    const rightInput = document.getElementById('right-input');
    const compareBtn = document.getElementById('compare-btn');
    const clearBtn = document.getElementById('clear-btn');
    const summaryEl = document.getElementById('diff-summary');
    const outputEl = document.getElementById('diff-output');

    function compare() {
        outputEl.textContent = '';
        try {
            const lines = diffLines(leftInput.value, rightInput.value);
            const added = lines.filter(l => l.type === 'added').length;
            const removed = lines.filter(l => l.type === 'removed').length;
            summaryEl.textContent = added === 0 && removed === 0 ? 'Identical' : `+${added} / -${removed}`;

            lines.forEach(l => {
                const row = document.createElement('div');
                row.className = l.type === 'same' ? 'diff-line' : `diff-line diff-${l.type}`;
                const prefix = l.type === 'added' ? '+ ' : l.type === 'removed' ? '- ' : '  ';
                row.textContent = prefix + l.text;
                outputEl.appendChild(row);
            });
        } catch (e) {
            summaryEl.textContent = 'Limit exceeded';
            const err = document.createElement('p');
            err.style.color = 'var(--danger)';
            err.textContent = e.message;
            outputEl.appendChild(err);
        }
    }

    compareBtn.addEventListener('click', compare);
    clearBtn.addEventListener('click', () => {
        leftInput.value = '';
        rightInput.value = '';
        outputEl.textContent = '';
        summaryEl.textContent = 'Ready';
    });
});

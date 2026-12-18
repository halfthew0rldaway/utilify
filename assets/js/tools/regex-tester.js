function escapeRegexHtml(str) {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function findRegexMatches(pattern, flags, text, maxMatches = 2000) {
    const safeFlags = flags.includes('g') ? flags : flags + 'g';
    const regex = new RegExp(pattern, safeFlags);
    const matches = [];
    let match;

    while ((match = regex.exec(text)) !== null) {
        matches.push({ start: match.index, end: match.index + match[0].length });
        if (match[0].length === 0) {
            regex.lastIndex++;
        }
        if (matches.length >= maxMatches) break;
        if (!flags.includes('g')) break;
    }

    return matches;
}

document.addEventListener('DOMContentLoaded', () => {
    const patternInput = document.getElementById('pattern');
    const flagsInput = document.getElementById('flags');
    const input = document.getElementById('input');
    const highlightOutput = document.getElementById('highlight-output');
    const matchCount = document.getElementById('match-count');

    function test() {
        const pattern = patternInput.value;
        const flags = flagsInput.value;
        const text = input.value;

        highlightOutput.textContent = '';

        if (!pattern || !text) {
            if (text) {
                highlightOutput.textContent = text;
            } else {
                const placeholder = document.createElement('span');
                placeholder.style.color = 'var(--color-text-tertiary)';
                placeholder.textContent = 'Matches will be highlighted here…';
                highlightOutput.appendChild(placeholder);
            }
            matchCount.textContent = '0 matches';
            return;
        }

        try {
            // Validate user's exact flags first
            new RegExp(pattern, flags);
            const matches = findRegexMatches(pattern, flags, text);
            matchCount.textContent = matches.length + ' match' + (matches.length !== 1 ? 'es' : '');

            const frag = document.createDocumentFragment();
            let cursor = 0;
            for (const m of matches) {
                if (m.start > cursor) {
                    frag.appendChild(document.createTextNode(text.slice(cursor, m.start)));
                }
                if (m.end > m.start) {
                    const mark = document.createElement('mark');
                    mark.style.cssText = 'background:rgba(250,204,21,0.4);color:inherit;padding:1px 2px;border-radius:2px';
                    mark.textContent = text.slice(m.start, m.end);
                    frag.appendChild(mark);
                }
                cursor = Math.max(cursor, m.end);
            }
            if (cursor < text.length) {
                frag.appendChild(document.createTextNode(text.slice(cursor)));
            }
            highlightOutput.appendChild(frag);
        } catch (e) {
            const errSpan = document.createElement('span');
            errSpan.style.color = '#ef4444';
            errSpan.textContent = e.message;
            highlightOutput.appendChild(errSpan);
            matchCount.textContent = 'Error';
        }
    }

    patternInput.addEventListener('input', test);
    flagsInput.addEventListener('input', test);
    input.addEventListener('input', test);
    test();
});

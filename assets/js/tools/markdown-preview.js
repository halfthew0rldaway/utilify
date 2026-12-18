function escapeMarkdownHtml(str) {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function sanitizeMarkdownUrl(url) {
    const trimmed = url.trim();
    if (/^(https?:|mailto:|#|\/)/i.test(trimmed)) {
        return trimmed.replace(/"/g, '%22');
    }
    return '';
}

function parseMarkdown(md) {
    const placeholders = [];
    const stash = (html) => {
        const key = `\u0000BLOCK${placeholders.length}\u0000`;
        placeholders.push(html);
        return key;
    };

    // 1. Protect fenced code blocks first (escaped, untouched by inline rules)
    let text = md.replace(/\r\n/g, '\n').replace(/```(\w*)\n([\s\S]*?)```/g, (_, _lang, code) => {
        return '\n\n' + stash(`<pre><code>${escapeMarkdownHtml(code)}</code></pre>`) + '\n\n';
    });

    // 2. Escape remaining raw HTML to prevent XSS
    text = escapeMarkdownHtml(text);

    // 3. Protect inline code spans
    text = text.replace(/`([^`\n]+)`/g, (_, code) => stash(`<code>${code}</code>`));

    const formatInline = (line) => {
        return line
            // Images (must run before links)
            .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, url) => {
                const safe = sanitizeMarkdownUrl(url);
                return safe ? `<img src="${safe}" alt="${alt}">` : alt;
            })
            // Links
            .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
                const safe = sanitizeMarkdownUrl(url);
                return safe ? `<a href="${safe}" target="_blank" rel="noopener noreferrer">${label}</a>` : label;
            })
            .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.+?)\*/g, '<em>$1</em>');
    };

    const lines = text.split('\n');
    const out = [];
    let i = 0;

    while (i < lines.length) {
        const line = lines[i];

        if (!line.trim()) {
            i++;
            continue;
        }

        if (/^\u0000BLOCK\d+\u0000$/.test(line.trim())) {
            out.push(line.trim());
            i++;
            continue;
        }

        if (/^---+$/.test(line.trim())) {
            out.push('<hr>');
            i++;
            continue;
        }

        const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line);
        if (headingMatch) {
            const level = headingMatch[1].length;
            out.push(`<h${level}>${formatInline(headingMatch[2])}</h${level}>`);
            i++;
            continue;
        }

        if (/^&gt;\s+/.test(line)) {
            const quoteLines = [];
            while (i < lines.length && /^&gt;\s+/.test(lines[i])) {
                quoteLines.push(formatInline(lines[i].replace(/^&gt;\s+/, '')));
                i++;
            }
            out.push(`<blockquote>${quoteLines.join('<br>')}</blockquote>`);
            continue;
        }

        if (/^[\-\*]\s+/.test(line)) {
            const items = [];
            while (i < lines.length && /^[\-\*]\s+/.test(lines[i])) {
                items.push(`<li>${formatInline(lines[i].replace(/^[\-\*]\s+/, ''))}</li>`);
                i++;
            }
            out.push(`<ul>${items.join('')}</ul>`);
            continue;
        }

        if (/^\d+\.\s+/.test(line)) {
            const items = [];
            while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
                items.push(`<li>${formatInline(lines[i].replace(/^\d+\.\s+/, ''))}</li>`);
                i++;
            }
            out.push(`<ol>${items.join('')}</ol>`);
            continue;
        }

        const paraLines = [];
        while (
            i < lines.length &&
            lines[i].trim() &&
            !/^(#{1,3}\s+|&gt;\s+|[\-\*]\s+|\d+\.\s+|---+$|\u0000BLOCK\d+\u0000$)/.test(lines[i])
        ) {
            paraLines.push(formatInline(lines[i]));
            i++;
        }
        out.push(`<p>${paraLines.join('<br>')}</p>`);
    }

    let html = out.join('\n');
    html = html.replace(/\u0000BLOCK(\d+)\u0000/g, (_, idx) => placeholders[Number(idx)]);
    return html;
}

document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('input');
    const preview = document.getElementById('preview');
    const copyHtmlBtn = document.getElementById('copy-html-btn');
    const exampleBtn = document.getElementById('example-btn');
    const clearBtn = document.getElementById('clear-btn');

    function render() {
        if (!input.value) {
            preview.textContent = '';
            const empty = document.createElement('p');
            empty.style.color = 'var(--color-text-tertiary)';
            empty.textContent = 'Preview will appear here…';
            preview.appendChild(empty);
            return;
        }
        preview.innerHTML = parseMarkdown(input.value);
    }

    input.addEventListener('input', render);
    if (exampleBtn) {
        exampleBtn.addEventListener('click', () => {
            input.value = '# Editorial Preview\n\nWrite **bold**, *italic*, or `inline code` locally.\n\n1. Safe HTML escaping\n2. Sanitized link schemes\n3. Instant HTML export\n\n> Everything stays in your browser.';
            render();
        });
    }
    clearBtn.addEventListener('click', () => { input.value = ''; render(); });
    copyHtmlBtn.addEventListener('click', () => {
        if (!input.value) return;
        App.copyText(preview.innerHTML, 'HTML copied to clipboard');
    });

    render();
});

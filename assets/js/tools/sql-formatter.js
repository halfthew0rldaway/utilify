/* ========================================
   UTILIFY — SQL Formatter & Minifier
   Token-aware formatter preserving strings/comments
   ======================================== */

const SQL_KEYWORDS = new Set([
    'SELECT', 'DISTINCT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'AS', 'ON',
    'JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'OUTER', 'CROSS', 'GROUP', 'BY', 'HAVING',
    'ORDER', 'ASC', 'DESC', 'LIMIT', 'OFFSET', 'UNION', 'ALL', 'INTERSECT', 'EXCEPT',
    'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'CREATE', 'TABLE', 'INDEX',
    'VIEW', 'DROP', 'ALTER', 'ADD', 'COLUMN', 'PRIMARY', 'KEY', 'FOREIGN', 'REFERENCES',
    'DEFAULT', 'UNIQUE', 'CHECK', 'CONSTRAINT', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END',
    'WITH', 'RECURSIVE', 'RETURNING', 'EXISTS', 'BETWEEN', 'LIKE', 'ILIKE', 'CAST',
    'COALESCE', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'OVER', 'PARTITION'
]);

const MAJOR_CLAUSES = new Set([
    'SELECT', 'FROM', 'WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'OFFSET',
    'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'FULL JOIN', 'CROSS JOIN', 'LEFT OUTER JOIN',
    'RIGHT OUTER JOIN', 'JOIN', 'UNION', 'UNION ALL', 'INSERT INTO', 'VALUES',
    'UPDATE', 'SET', 'DELETE FROM', 'RETURNING', 'WITH'
]);

function tokenizeSql(sql) {
    const tokens = [];
    const s = String(sql || '');
    let i = 0;
    while (i < s.length) {
        const ch = s[i];
        if (/\s/.test(ch)) { i++; continue; }
        // Line comment --
        if (ch === '-' && s[i + 1] === '-') {
            let end = s.indexOf('\n', i);
            if (end === -1) end = s.length;
            tokens.push({ type: 'comment', value: s.slice(i, end) });
            i = end;
            continue;
        }
        // Block comment /* */
        if (ch === '/' && s[i + 1] === '*') {
            let end = s.indexOf('*/', i + 2);
            end = end === -1 ? s.length : end + 2;
            tokens.push({ type: 'comment', value: s.slice(i, end) });
            i = end;
            continue;
        }
        // Quoted strings / identifiers
        if (ch === "'" || ch === '"' || ch === '`') {
            const q = ch;
            let j = i + 1;
            while (j < s.length) {
                if (s[j] === '\\' && j + 1 < s.length) { j += 2; continue; }
                if (s[j] === q) {
                    if (s[j + 1] === q) { j += 2; continue; } // SQL doubled quote escape
                    j++;
                    break;
                }
                j++;
            }
            tokens.push({ type: 'string', value: s.slice(i, j) });
            i = j;
            continue;
        }
        if (/[(),;]/.test(ch)) {
            tokens.push({ type: 'punct', value: ch });
            i++;
            continue;
        }
        if (/[=<>!+\-*/|&%]/.test(ch)) {
            let j = i + 1;
            if (j < s.length && /[=<>|&]/.test(s[j])) j++;
            tokens.push({ type: 'op', value: s.slice(i, j) });
            i = j;
            continue;
        }
        let j = i;
        while (j < s.length && !/[\s(),;'"`=<>!+\-*/|&%]/.test(s[j])) j++;
        const word = s.slice(i, j);
        tokens.push({ type: SQL_KEYWORDS.has(word.toUpperCase()) ? 'keyword' : 'word', value: word });
        i = j;
    }
    return tokens;
}

function applyKeywordCase(word, mode) {
    if (mode === 'upper') return word.toUpperCase();
    if (mode === 'lower') return word.toLowerCase();
    return word;
}

function formatSql(sql, { indent = 2, keywordCase = 'upper' } = {}) {
    const tokens = tokenizeSql(sql);
    if (!tokens.length) return '';
    const pad = (lvl) => ' '.repeat(Math.max(0, lvl) * indent);
    const out = [];
    let level = 0;
    let inSelectList = false;

    for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        const up = tok.type === 'keyword' ? tok.value.toUpperCase() : '';
        const nextUp = (i + 1 < tokens.length && tokens[i + 1].type === 'keyword') ? tokens[i + 1].value.toUpperCase() : '';
        const next2Up = (i + 2 < tokens.length && tokens[i + 2].type === 'keyword') ? tokens[i + 2].value.toUpperCase() : '';

        // Check multi-word clauses
        let clause = null;
        let consume = 1;
        if (up && nextUp && next2Up && MAJOR_CLAUSES.has(`${up} ${nextUp} ${next2Up}`)) {
            clause = `${applyKeywordCase(tok.value, keywordCase)} ${applyKeywordCase(tokens[i + 1].value, keywordCase)} ${applyKeywordCase(tokens[i + 2].value, keywordCase)}`;
            consume = 3;
        } else if (up && nextUp && MAJOR_CLAUSES.has(`${up} ${nextUp}`)) {
            clause = `${applyKeywordCase(tok.value, keywordCase)} ${applyKeywordCase(tokens[i + 1].value, keywordCase)}`;
            consume = 2;
        } else if (up && MAJOR_CLAUSES.has(up)) {
            clause = applyKeywordCase(tok.value, keywordCase);
        }

        if (clause) {
            inSelectList = up === 'SELECT';
            if (out.length && !out[out.length - 1].endsWith('\n')) out.push('\n');
            out.push(pad(level) + clause);
            if (up === 'SELECT') out.push('\n' + pad(level + 1));
            else out.push(' ');
            i += consume - 1;
            continue;
        }

        if (tok.type === 'keyword' && (up === 'AND' || up === 'OR') && level === 0) {
            out.push('\n' + pad(level + 1) + applyKeywordCase(tok.value, keywordCase) + ' ');
            continue;
        }

        if (tok.type === 'comment') {
            if (out.length && !out[out.length - 1].endsWith('\n')) out.push('\n');
            out.push(pad(level) + tok.value + '\n');
            continue;
        }

        if (tok.value === ',') {
            if (out.length) out[out.length - 1] = out[out.length - 1].replace(/ +$/, '');
            if (inSelectList && level === 0) out.push(',\n' + pad(level + 1));
            else out.push(', ');
            continue;
        }

        if (tok.value === ';') {
            if (out.length) out[out.length - 1] = out[out.length - 1].replace(/ +$/, '');
            out.push(';\n\n');
            inSelectList = false;
            continue;
        }

        if (tok.value === '(') {
            level++;
            out.push('(');
            continue;
        }
        if (tok.value === ')') {
            if (out.length) out[out.length - 1] = out[out.length - 1].replace(/ +$/, '');
            level = Math.max(0, level - 1);
            out.push(') ');
            continue;
        }

        const val = tok.type === 'keyword' ? applyKeywordCase(tok.value, keywordCase) : tok.value;
        out.push(val + ' ');
    }

    return out.join('')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function minifySql(sql, keywordCase = 'preserve') {
    const tokens = tokenizeSql(sql).filter(t => t.type !== 'comment');
    const out = [];
    for (const tok of tokens) {
        if (tok.value === ',' || tok.value === ';' || tok.value === ')') {
            if (out.length) out[out.length - 1] = out[out.length - 1].replace(/ +$/, '');
            out.push(tok.value);
            if (tok.value !== ';') out.push(' ');
        } else if (tok.value === '(') {
            out.push('(');
        } else {
            const v = tok.type === 'keyword' ? applyKeywordCase(tok.value, keywordCase) : tok.value;
            out.push(v + ' ');
        }
    }
    return out.join('').trim();
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        const inputEl = document.getElementById('sql-input');
        const outputEl = document.getElementById('sql-output');
        const caseSel = document.getElementById('sql-case');
        const indentSel = document.getElementById('sql-indent');
        const statsEl = document.getElementById('sql-in-stats');
        const formatBtn = document.getElementById('sql-format-btn');
        const minifyBtn = document.getElementById('sql-minify-btn');
        const exampleBtn = document.getElementById('sql-example-btn');
        const clearBtn = document.getElementById('sql-clear-btn');
        const copyBtn = document.getElementById('sql-copy-btn');
        if (!inputEl) return;

        const EXAMPLE = `-- Active paying customers by region\nselect u.id, u.email, count(o.id) as order_count, sum(o.total_cents) as revenue from users u inner join orders o on o.user_id = u.id where u.active = true and o.status = 'paid' group by u.id, u.email having count(o.id) > 2 order by revenue desc limit 25;`;

        let mode = 'format';

        function run() {
            const raw = inputEl.value;
            statsEl.textContent = `${raw.length} chars`;
            if (!raw.trim()) { outputEl.value = ''; return; }
            outputEl.value = mode === 'minify'
                ? minifySql(raw, caseSel.value)
                : formatSql(raw, { indent: Number(indentSel.value) || 2, keywordCase: caseSel.value });
        }

        formatBtn.addEventListener('click', () => { mode = 'format'; run(); });
        minifyBtn.addEventListener('click', () => { mode = 'minify'; run(); });
        inputEl.addEventListener('input', run);
        caseSel.addEventListener('change', run);
        indentSel.addEventListener('change', run);

        exampleBtn.addEventListener('click', () => { inputEl.value = EXAMPLE; mode = 'format'; run(); });
        clearBtn.addEventListener('click', () => {
            const prev = inputEl.value;
            if (!prev) return;
            inputEl.value = '';
            run();
            Toast.show('Cleared SQL input', {
                actionLabel: 'Undo',
                onAction: () => { inputEl.value = prev; run(); }
            });
        });
        copyBtn.addEventListener('click', () => {
            if (!outputEl.value) { Toast.show('Nothing to copy'); return; }
            App.copyText(outputEl.value, 'SQL copied', copyBtn);
        });

        if (typeof UtilifyShared !== 'undefined' && typeof UtilifyShared.consumeFile === 'function') {
            UtilifyShared.consumeFile('sql-formatter').then(async file => {
                if (file) { inputEl.value = await file.text(); run(); Toast.show(`Loaded ${file.name}`); }
            });
        }

        inputEl.value = EXAMPLE;
        run();
    });
}

/* ========================================
   UTILIFY — YAML ↔ JSON Converter
   Pure-JS bidirectional parser & serializer
   ======================================== */

function stripYamlComment(line) {
    let quote = null;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (quote) {
            if (quote === '"' && ch === '\\') { i++; continue; }
            if (ch === quote) quote = null;
        } else {
            if (ch === "'" || ch === '"') quote = ch;
            else if (ch === '#' && (i === 0 || /\s/.test(line[i - 1]))) {
                return line.slice(0, i).trimEnd();
            }
        }
    }
    return line.trimEnd();
}

function splitFlowItems(str) {
    const items = [];
    let cur = '';
    let depth = 0;
    let quote = null;
    for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (quote) {
            cur += ch;
            if (quote === '"' && ch === '\\' && i + 1 < str.length) cur += str[++i];
            else if (ch === quote) quote = null;
        } else if (ch === '"' || ch === "'") {
            quote = ch;
            cur += ch;
        } else if (ch === '[' || ch === '{') {
            depth++;
            cur += ch;
        } else if (ch === ']' || ch === '}') {
            depth--;
            cur += ch;
        } else if (ch === ',' && depth === 0) {
            items.push(cur.trim());
            cur = '';
        } else {
            cur += ch;
        }
    }
    if (cur.trim() !== '') items.push(cur.trim());
    return items;
}

function parseYamlScalar(raw, lineNo) {
    const s = raw.trim();
    if (s === '' || s === 'null' || s === '~' || s === 'Null' || s === 'NULL') return null;
    if (s === 'true' || s === 'True' || s === 'TRUE') return true;
    if (s === 'false' || s === 'False' || s === 'FALSE') return false;
    if (s === '[]') return [];
    if (s === '{}') return {};
    if ((s.startsWith('"') && s.endsWith('"')) && s.length >= 2) {
        try { return JSON.parse(s); } catch { return s.slice(1, -1); }
    }
    if ((s.startsWith("'") && s.endsWith("'")) && s.length >= 2) {
        return s.slice(1, -1).replace(/''/g, "'");
    }
    if (s.startsWith('[') && s.endsWith(']')) {
        const inner = s.slice(1, -1).trim();
        if (!inner) return [];
        return splitFlowItems(inner).map(item => parseYamlScalar(item, lineNo));
    }
    if (s.startsWith('{') && s.endsWith('}')) {
        const inner = s.slice(1, -1).trim();
        if (!inner) return {};
        const obj = {};
        for (const pair of splitFlowItems(inner)) {
            const colon = findUnquotedColon(pair);
            if (colon === -1) throw new Error(`Line ${lineNo}: Invalid inline mapping entry "${pair}"`);
            const k = unquoteKey(pair.slice(0, colon).trim());
            const v = parseYamlScalar(pair.slice(colon + 1), lineNo);
            obj[k] = v;
        }
        return obj;
    }
    if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(s)) {
        const n = Number(s);
        if (Number.isFinite(n)) return n;
    }
    return s;
}

function findUnquotedColon(str) {
    let quote = null;
    let depth = 0;
    for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (quote) {
            if (quote === '"' && ch === '\\') { i++; continue; }
            if (ch === quote) quote = null;
        } else if (ch === '"' || ch === "'") {
            quote = ch;
        } else if (ch === '[' || ch === '{') {
            depth++;
        } else if (ch === ']' || ch === '}') {
            depth--;
        } else if (ch === ':' && depth === 0 && (i + 1 === str.length || /\s/.test(str[i + 1]))) {
            return i;
        }
    }
    return -1;
}

function unquoteKey(k) {
    if ((k.startsWith('"') && k.endsWith('"')) || (k.startsWith("'") && k.endsWith("'"))) {
        return k.slice(1, -1);
    }
    return k;
}

function parseSimpleYaml(text) {
    const rawLines = String(text || '').replace(/\r\n/g, '\n').split('\n');
    const lines = [];
    for (let i = 0; i < rawLines.length; i++) {
        const raw = rawLines[i];
        if (/^\t+/.test(raw)) {
            throw new Error(`Line ${i + 1}: Tabs are not allowed for YAML indentation. Use spaces.`);
        }
        const trimmedStart = raw.trimStart();
        if (!trimmedStart || trimmedStart.startsWith('#') || trimmedStart === '---' || trimmedStart === '...') continue;
        const indent = raw.length - trimmedStart.length;
        const content = stripYamlComment(trimmedStart);
        if (!content) continue;
        lines.push({ indent, content, raw, lineNo: i + 1 });
    }
    if (!lines.length) return null;

    let pos = 0;

    function parseBlock(minIndent) {
        if (pos >= lines.length) return null;
        const first = lines[pos];
        if (first.content === '-' || first.content.startsWith('- ')) {
            return parseSequence(first.indent);
        }
        if (findUnquotedColon(first.content) !== -1) {
            return parseMapping(first.indent);
        }
        pos++;
        return parseYamlScalar(first.content, first.lineNo);
    }

    function readMultilineScalar(style, parentIndent, startRawIdx) {
        const collected = [];
        let blockIndent = null;
        let rawIdx = startRawIdx;
        while (rawIdx < rawLines.length) {
            const line = rawLines[rawIdx];
            if (line.trim() === '') {
                collected.push('');
                rawIdx++;
                continue;
            }
            const curIndent = line.length - line.trimStart().length;
            if (curIndent <= parentIndent) break;
            if (blockIndent === null) blockIndent = curIndent;
            collected.push(line.slice(Math.min(blockIndent, curIndent)));
            rawIdx++;
        }
        // Advance `pos` past all parsed lines inside this multiline block
        while (pos < lines.length && lines[pos].lineNo <= rawIdx) pos++;
        while (collected.length && collected[collected.length - 1] === '') collected.pop();
        return style.startsWith('>') ? collected.join(' ').replace(/\s+/g, ' ').trim() : collected.join('\n');
    }

    function parseSequence(seqIndent) {
        const arr = [];
        while (pos < lines.length) {
            const cur = lines[pos];
            if (cur.indent < seqIndent) break;
            if (cur.indent > seqIndent) {
                throw new Error(`Line ${cur.lineNo}: Unexpected indentation in list.`);
            }
            if (!(cur.content === '-' || cur.content.startsWith('- '))) break;

            const rest = cur.content.slice(1).trim();
            pos++;
            if (!rest) {
                if (pos < lines.length && lines[pos].indent > seqIndent) {
                    arr.push(parseBlock(lines[pos].indent));
                } else {
                    arr.push(null);
                }
            } else if (findUnquotedColon(rest) !== -1 && !rest.startsWith('{') && !rest.startsWith('"') && !rest.startsWith("'")) {
                // Inline object item inside sequence (e.g. `- name: web`)
                const itemIndent = seqIndent + 2;
                const colon = findUnquotedColon(rest);
                const key = unquoteKey(rest.slice(0, colon).trim());
                const valStr = rest.slice(colon + 1).trim();
                const obj = {};
                if (valStr === '|' || valStr === '>' || valStr === '|-' || valStr === '>-') {
                    obj[key] = readMultilineScalar(valStr, itemIndent, cur.lineNo);
                } else if (valStr) {
                    obj[key] = parseYamlScalar(valStr, cur.lineNo);
                } else if (pos < lines.length && lines[pos].indent > itemIndent) {
                    obj[key] = parseBlock(lines[pos].indent);
                } else {
                    obj[key] = null;
                }
                while (pos < lines.length && lines[pos].indent >= itemIndent) {
                    if (lines[pos].indent > itemIndent) {
                        throw new Error(`Line ${lines[pos].lineNo}: Unexpected indentation inside list object.`);
                    }
                    const next = lines[pos];
                    const c2 = findUnquotedColon(next.content);
                    if (c2 === -1) break;
                    const k2 = unquoteKey(next.content.slice(0, c2).trim());
                    const v2 = next.content.slice(c2 + 1).trim();
                    pos++;
                    if (v2 === '|' || v2 === '>' || v2 === '|-' || v2 === '>-') {
                        obj[k2] = readMultilineScalar(v2, itemIndent, next.lineNo);
                    } else if (v2) {
                        obj[k2] = parseYamlScalar(v2, next.lineNo);
                    } else if (pos < lines.length && lines[pos].indent > itemIndent) {
                        obj[k2] = parseBlock(lines[pos].indent);
                    } else {
                        obj[k2] = null;
                    }
                }
                arr.push(obj);
            } else {
                arr.push(parseYamlScalar(rest, cur.lineNo));
            }
        }
        return arr;
    }

    function parseMapping(mapIndent) {
        const obj = {};
        while (pos < lines.length) {
            const cur = lines[pos];
            if (cur.indent < mapIndent) break;
            if (cur.indent > mapIndent) {
                throw new Error(`Line ${cur.lineNo}: Unexpected indentation.`);
            }
            const colon = findUnquotedColon(cur.content);
            if (colon === -1) {
                throw new Error(`Line ${cur.lineNo}: Expected "key: value" pair.`);
            }
            const key = unquoteKey(cur.content.slice(0, colon).trim());
            const valStr = cur.content.slice(colon + 1).trim();
            pos++;
            if (valStr === '|' || valStr === '>' || valStr === '|-' || valStr === '>-') {
                obj[key] = readMultilineScalar(valStr, mapIndent, cur.lineNo);
            } else if (valStr) {
                obj[key] = parseYamlScalar(valStr, cur.lineNo);
            } else if (pos < lines.length && lines[pos].indent > mapIndent) {
                obj[key] = parseBlock(lines[pos].indent);
            } else if (pos < lines.length && lines[pos].indent === mapIndent && (lines[pos].content === '-' || lines[pos].content.startsWith('- '))) {
                obj[key] = parseSequence(mapIndent);
            } else {
                obj[key] = null;
            }
        }
        return obj;
    }

    return parseBlock(lines[0].indent);
}

function needsYamlQuotes(str) {
    if (str === '') return true;
    if (/^(true|false|null|~|yes|no|on|off)$/i.test(str)) return true;
    if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(str)) return true;
    if (/^\s|\s$/.test(str)) return true;
    if (/[:#\[\]{},&*!|>'"%@`?]/.test(str)) return true;
    return false;
}

function toSimpleYaml(value, indentSize = 2, level = 0) {
    const pad = ' '.repeat(indentSize * level);
    if (value === null || value === undefined) return 'null';
    if (typeof value === 'boolean' || typeof value === 'number') return String(value);
    if (typeof value === 'string') {
        if (value.includes('\n')) {
            const childPad = ' '.repeat(indentSize * (level + 1));
            return '|\n' + value.split('\n').map(l => childPad + l).join('\n');
        }
        return needsYamlQuotes(value) ? JSON.stringify(value) : value;
    }
    if (Array.isArray(value)) {
        if (!value.length) return '[]';
        return value.map(item => {
            if (item !== null && typeof item === 'object') {
                const rendered = toSimpleYaml(item, indentSize, level + 1);
                if (Array.isArray(item) && !item.length) return `${pad}- []`;
                if (!Array.isArray(item) && !Object.keys(item).length) return `${pad}- {}`;
                const lines = rendered.split('\n');
                const firstLine = lines[0].trimStart();
                const rest = lines.slice(1).join('\n');
                return rest ? `${pad}- ${firstLine}\n${rest}` : `${pad}- ${firstLine}`;
            }
            return `${pad}- ${toSimpleYaml(item, indentSize, level + 1)}`;
        }).join('\n');
    }
    const keys = Object.keys(value);
    if (!keys.length) return '{}';
    return keys.map(k => {
        const safeKey = needsYamlQuotes(k) ? JSON.stringify(k) : k;
        const v = value[k];
        if (v !== null && typeof v === 'object') {
            if (Array.isArray(v) && !v.length) return `${pad}${safeKey}: []`;
            if (!Array.isArray(v) && !Object.keys(v).length) return `${pad}${safeKey}: {}`;
            return `${pad}${safeKey}:\n${toSimpleYaml(v, indentSize, level + 1)}`;
        }
        return `${pad}${safeKey}: ${toSimpleYaml(v, indentSize, level)}`;
    }).join('\n');
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        const yamlEl = document.getElementById('yj-yaml');
        const jsonEl = document.getElementById('yj-json');
        const errorEl = document.getElementById('yj-error');
        const indentEl = document.getElementById('yj-indent');
        const toJsonBtn = document.getElementById('yj-to-json');
        const toYamlBtn = document.getElementById('yj-to-yaml');
        const exampleBtn = document.getElementById('yj-example');
        const clearBtn = document.getElementById('yj-clear');
        const copyYamlBtn = document.getElementById('yj-copy-yaml');
        const copyJsonBtn = document.getElementById('yj-copy-json');
        if (!yamlEl) return;

        const EXAMPLE_YAML = `service: utilify-edge\nversion: 5.0\nlocal_first: true\nports:\n  - 443\n  - 8443\ncache:\n  strategy: network-first\n  max_age: 3600\nroutes:\n  - path: /index.html\n    public: true\n  - path: /pages/yaml-json.html\n    public: true`;

        function showError(msg) {
            errorEl.textContent = msg;
            errorEl.style.display = 'block';
        }
        function clearError() {
            errorEl.style.display = 'none';
        }

        function yamlToJson() {
            clearError();
            const raw = yamlEl.value.trim();
            if (!raw) { jsonEl.value = ''; return; }
            try {
                const parsed = parseSimpleYaml(raw);
                jsonEl.value = JSON.stringify(parsed, null, Number(indentEl.value) || 2);
            } catch (err) {
                showError(err.message || 'Invalid YAML syntax.');
            }
        }

        function jsonToYaml() {
            clearError();
            const raw = jsonEl.value.trim();
            if (!raw) { yamlEl.value = ''; return; }
            try {
                const parsed = JSON.parse(raw);
                yamlEl.value = toSimpleYaml(parsed, Number(indentEl.value) || 2);
            } catch (err) {
                showError('JSON Error: ' + (err.message || 'Invalid JSON syntax.'));
            }
        }

        toJsonBtn.addEventListener('click', yamlToJson);
        toYamlBtn.addEventListener('click', jsonToYaml);
        yamlEl.addEventListener('input', yamlToJson);
        indentEl.addEventListener('change', () => {
            if (yamlEl.value.trim()) yamlToJson();
        });

        exampleBtn.addEventListener('click', () => {
            yamlEl.value = EXAMPLE_YAML;
            yamlToJson();
        });

        clearBtn.addEventListener('click', () => {
            const prevY = yamlEl.value;
            const prevJ = jsonEl.value;
            if (!prevY && !prevJ) return;
            yamlEl.value = '';
            jsonEl.value = '';
            clearError();
            Toast.show('Cleared editors', {
                actionLabel: 'Undo',
                onAction: () => { yamlEl.value = prevY; jsonEl.value = prevJ; }
            });
        });

        copyYamlBtn.addEventListener('click', () => {
            if (!yamlEl.value) { Toast.show('Nothing to copy'); return; }
            App.copyToClipboard(yamlEl.value, copyYamlBtn);
        });
        copyJsonBtn.addEventListener('click', () => {
            if (!jsonEl.value) { Toast.show('Nothing to copy'); return; }
            App.copyToClipboard(jsonEl.value, copyJsonBtn);
        });

        yamlEl.value = EXAMPLE_YAML;
        yamlToJson();
    });
}

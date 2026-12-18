/* ========================================
   UTILIFY — Search & Command Palette
   ======================================== */

const CommandPalette = (() => {
    let overlay, input, results, selectedIndex, lastFocused;
    let tools = [];

    const CATEGORIES = ['Developer', 'Text', 'Design', 'Media', 'Utilities'];

    function getToolList() {
        if (typeof ToolRegistry !== 'undefined' && Array.isArray(ToolRegistry.tools)) {
            return ToolRegistry.tools;
        }
        return [];
    }

    function init() {
        tools = getToolList();
        overlay = document.getElementById('command-overlay');
        if (!overlay) return;

        overlay.setAttribute('aria-modal', 'true');
        if (!overlay.getAttribute('aria-label')) {
            overlay.setAttribute('aria-label', 'Command palette');
        }

        input = overlay.querySelector('.command-input');
        results = overlay.querySelector('.command-results');
        results.setAttribute('role', 'listbox');

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) close();
        });

        input.addEventListener('input', () => renderResults(input.value));

        input.addEventListener('keydown', (e) => {
            const items = results.querySelectorAll('.command-item');
            if (e.key === 'ArrowDown' && items.length > 0) {
                e.preventDefault();
                selectedIndex = (selectedIndex + 1) % items.length;
                updateActive(items);
            } else if (e.key === 'ArrowUp' && items.length > 0) {
                e.preventDefault();
                selectedIndex = (selectedIndex - 1 + items.length) % items.length;
                updateActive(items);
            } else if (e.key === 'Enter') {
                e.preventDefault();
                if (items[selectedIndex]) {
                    executeItem(items[selectedIndex]);
                }
            } else if (e.key === 'Escape') {
                close();
            } else if (e.key === 'Tab') {
                e.preventDefault();
                input.focus();
            }
        });

        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                isOpen() ? close() : open();
            }
            if (e.key === '/' && !isOpen() && !isTyping(e)) {
                e.preventDefault();
                open();
            }
            if (e.key === 'Escape' && isOpen()) {
                close();
            }
        });
    }

    function isTyping(e) {
        const tag = e.target.tagName;
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable;
    }

    function isOpen() {
        return overlay && overlay.classList.contains('open');
    }

    function open() {
        if (!overlay) return;
        tools = getToolList();
        lastFocused = document.activeElement;
        overlay.classList.add('open');
        input.value = '';
        selectedIndex = 0;
        renderResults('');
        requestAnimationFrame(() => input.focus());
    }

    function close() {
        if (!overlay) return;
        overlay.classList.remove('open');
        if (lastFocused && typeof lastFocused.focus === 'function') {
            lastFocused.focus();
            lastFocused = null;
        }
    }

    function generateQuickUuid() {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
        return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }

    function generateQuickPassword(len = 20) {
        const clamped = Math.min(64, Math.max(8, len));
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*_-';
        const limit = 256 - (256 % chars.length);
        let out = '';
        const buf = new Uint8Array(clamped * 2);
        while (out.length < clamped) {
            crypto.getRandomValues(buf);
            for (let i = 0; i < buf.length && out.length < clamped; i++) {
                if (buf[i] < limit) out += chars[buf[i] % chars.length];
            }
        }
        return out;
    }

    function quickCleanUrl(raw) {
        try {
            const url = new URL(raw);
            if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
            const strip = new Set(['fbclid', 'gclid', 'dclid', 'msclkid', 'igsh', 'igshid', 'si', 'ref_src', 'ref_url', 'tt_from', 'is_from_webapp', 'sender_device', 'rdt_cid', 'share_id', 'mc_cid', 'mc_eid', 'yclid', 'trk']);
            for (const key of [...url.searchParams.keys()]) {
                const lk = key.toLowerCase();
                if (lk.startsWith('utm_') || strip.has(lk)) url.searchParams.delete(key);
            }
            return url.toString();
        } catch { return null; }
    }

    function getInstantActions(rawQuery) {
        const q = rawQuery.trim();
        const lower = q.toLowerCase();
        const actions = [];

        if (lower === 'uuid' || lower === 'guid') {
            actions.push({
                type: 'action',
                name: 'Generate & copy UUID v4',
                meta: 'Instant',
                run: () => App.copyText(generateQuickUuid(), 'UUID v4 copied')
            });
        }
        const passMatch = lower.match(/^pass(?:word)?(?:\s+(\d+))?$/);
        if (passMatch) {
            const len = Math.min(64, Math.max(8, parseInt(passMatch[1], 10) || 20));
            actions.push({
                type: 'action',
                name: `Generate & copy ${len}-char password`,
                meta: 'Instant',
                run: () => App.copyText(generateQuickPassword(len), `${len}-char password copied`)
            });
        }
        if (lower === 'now' || lower === 'unix' || lower === 'epoch') {
            const unix = String(Math.floor(Date.now() / 1000));
            actions.push({
                type: 'action',
                name: `Copy Unix timestamp (${unix})`,
                meta: 'Instant',
                run: () => App.copyText(unix, 'Unix timestamp copied')
            });
        }
        if (lower === 'theme' || lower === 'dark' || lower === 'light') {
            actions.push({
                type: 'action',
                name: `Switch to ${Theme.resolved() === 'dark' ? 'Light' : 'Dark'} mode`,
                meta: 'Instant',
                run: () => { Theme.toggle(); Toast.show(`Switched to ${Theme.resolved()} mode`); }
            });
        }
        if (/^https?:\/\//i.test(q)) {
            const cleaned = quickCleanUrl(q);
            if (cleaned) {
                actions.push({
                    type: 'action',
                    name: 'Strip tracking params & copy clean URL',
                    meta: 'Instant',
                    run: () => App.copyText(cleaned, 'Clean URL copied')
                });
            }
        }
        return actions;
    }

    let activeActionHandlers = [];

    function executeItem(el) {
        const type = el.dataset.type || 'tool';
        if (type === 'action') {
            const fn = activeActionHandlers[parseInt(el.dataset.actionIdx, 10)];
            close();
            if (typeof fn === 'function') fn();
        } else if (type === 'category') {
            navigateToCategory(el.dataset.category);
        } else {
            navigateToTool(el.dataset.slug);
        }
    }

    function appendGroup(labelText, entries, idxRef) {
        if (!entries.length) return;
        const groupLabel = document.createElement('div');
        groupLabel.className = 'command-group-label';
        groupLabel.textContent = labelText;
        results.appendChild(groupLabel);

        entries.forEach(entry => {
            const idx = idxRef.current++;
            const item = document.createElement('div');
            item.className = 'command-item' + (idx === 0 ? ' active' : '');
            item.setAttribute('role', 'option');
            item.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
            item.dataset.type = entry.type || 'tool';
            if (entry.slug) item.dataset.slug = entry.slug;
            if (entry.categoryKey) item.dataset.category = entry.categoryKey;
            if (entry.type === 'action' && typeof entry.run === 'function') {
                item.dataset.actionIdx = String(activeActionHandlers.length);
                activeActionHandlers.push(entry.run);
            }
            item.dataset.index = String(idx);

            const label = document.createElement('span');
            label.className = 'item-label';
            label.textContent = entry.name;

            const meta = document.createElement('span');
            meta.className = 'item-category';
            meta.textContent = entry.meta || '';

            const arrow = document.createElement('span');
            arrow.className = 'item-arrow';
            arrow.setAttribute('aria-hidden', 'true');
            arrow.textContent = '→';

            item.append(label, meta, arrow);
            item.addEventListener('click', () => executeItem(item));
            item.addEventListener('mouseenter', () => {
                selectedIndex = parseInt(item.dataset.index, 10);
                updateActive(results.querySelectorAll('.command-item'));
            });
            results.appendChild(item);
        });
    }

    function renderResults(query) {
        const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
        selectedIndex = 0;
        results.textContent = '';
        activeActionHandlers = [];
        const idxRef = { current: 0 };

        if (tokens.length === 0) {
            const bySlug = Object.fromEntries(tools.map(t => [t.slug, t]));
            const recents = (typeof App !== 'undefined' ? App.getRecent() : [])
                .slice(0, 4)
                .map(s => bySlug[s])
                .filter(Boolean)
                .map(t => ({ type: 'tool', slug: t.slug, name: t.name, meta: t.category }));

            const favs = (typeof App !== 'undefined' ? App.getFavorites() : [])
                .slice(0, 4)
                .map(s => bySlug[s])
                .filter(Boolean)
                .map(t => ({ type: 'tool', slug: t.slug, name: t.name, meta: t.category }));

            const catEntries = CATEGORIES.map(c => ({
                type: 'category',
                categoryKey: c.toLowerCase(),
                name: c,
                meta: 'Category'
            }));

            appendGroup('Recently Used', recents, idxRef);
            appendGroup('Favorites', favs, idxRef);
            appendGroup('Categories', catEntries, idxRef);
            appendGroup('All Tools', tools.map(t => ({ type: 'tool', slug: t.slug, name: t.name, meta: t.category })), idxRef);
            return;
        }

        const instantActions = getInstantActions(query);
        const matchedCats = CATEGORIES
            .filter(c => tokens.every(tok => c.toLowerCase().includes(tok) || 'category'.includes(tok)))
            .map(c => ({ type: 'category', categoryKey: c.toLowerCase(), name: c, meta: 'Category' }));

        const matchedTools = tools.filter(t => {
            const haystack = `${t.name} ${t.category} ${t.description || ''} ${t.keywords || ''}`.toLowerCase();
            return tokens.every(tok => haystack.includes(tok));
        });

        if (instantActions.length === 0 && matchedCats.length === 0 && matchedTools.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'command-empty';
            empty.textContent = 'No matching tools or actions. Try "uuid", "pass 24", "now", or paste a URL.';
            results.appendChild(empty);
            return;
        }

        appendGroup('Instant Actions', instantActions, idxRef);
        appendGroup('Categories', matchedCats, idxRef);

        const groups = {};
        matchedTools.forEach(t => {
            if (!groups[t.category]) groups[t.category] = [];
            groups[t.category].push({ type: 'tool', slug: t.slug, name: t.name, meta: t.category });
        });
        for (const [cat, items] of Object.entries(groups)) {
            appendGroup(cat, items, idxRef);
        }
    }

    function updateActive(items) {
        items.forEach((item, i) => {
            const active = i === selectedIndex;
            item.classList.toggle('active', active);
            item.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        if (items[selectedIndex]) {
            items[selectedIndex].scrollIntoView({ block: 'nearest' });
        }
    }

    function navigateToTool(slug) {
        close();
        if (typeof App !== 'undefined') App.addRecent(slug);
        const inPagesDir = window.location.pathname.includes('/pages/');
        window.location.href = inPagesDir ? `${slug}.html` : `pages/${slug}.html`;
    }

    function navigateToCategory(categoryKey) {
        close();
        const inPagesDir = window.location.pathname.includes('/pages/');
        if (inPagesDir) {
            window.location.href = `../index.html?category=${encodeURIComponent(categoryKey)}#all-tools`;
        } else if (typeof App !== 'undefined' && typeof App.selectCategory === 'function') {
            App.selectCategory(categoryKey);
            const target = document.getElementById('all-tools');
            if (target) target.scrollIntoView({ behavior: 'smooth' });
        }
    }

    return { init, open, close, isOpen, get toolList() { return getToolList(); } };
})();

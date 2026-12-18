/* ========================================
   UTILIFY — Main Application Shell
   ======================================== */

const App = (() => {
    const FAVORITES_KEY = 'utilify-favorites';
    const RECENTS_KEY = 'utilify-recents';
    const VIEW_KEY = 'utilify-view';
    const PRESETS_KEY = 'utilify-presets';

    const CATEGORY_TITLES = {
        all: 'All Tools',
        favorites: 'Favorites',
        developer: 'Developer',
        text: 'Text',
        design: 'Design',
        media: 'Media & Privacy',
        utilities: 'Utilities'
    };

    let selectCategoryFn = null;

    function getFavorites() {
        try {
            const raw = JSON.parse(localStorage.getItem(FAVORITES_KEY));
            return Array.isArray(raw) ? raw : [];
        } catch { return []; }
    }

    function isFavorite(slug) {
        return getFavorites().includes(slug);
    }

    function toggleFavorite(slug) {
        const favs = getFavorites();
        const idx = favs.indexOf(slug);
        if (idx > -1) favs.splice(idx, 1);
        else favs.push(slug);
        try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(favs)); } catch { /* ignore */ }
        updateFavoriteButtons();
    }

    function updateFavoriteButtons() {
        document.querySelectorAll('.favorite-btn').forEach(btn => {
            const slug = btn.dataset.slug;
            const active = isFavorite(slug);
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
            btn.setAttribute('aria-label', active ? 'Remove from favorites' : 'Add to favorites');
        });
        const favCountEl = document.getElementById('fav-tab-count');
        if (favCountEl) {
            favCountEl.textContent = String(getFavorites().length);
        }
    }

    function getRecent() {
        try {
            const raw = JSON.parse(localStorage.getItem(RECENTS_KEY));
            return Array.isArray(raw) ? raw : [];
        } catch { return []; }
    }

    function addRecent(slug) {
        if (!slug) return;
        let recents = getRecent().filter(r => r !== slug);
        recents.unshift(slug);
        recents = recents.slice(0, 8);
        try { localStorage.setItem(RECENTS_KEY, JSON.stringify(recents)); } catch { /* ignore */ }
    }

    function getCurrentToolSlug() {
        const match = window.location.pathname.match(/\/pages\/([^/]+)\.html$/);
        return match ? match[1] : null;
    }

    function initMobileMenu() {
        const btn = document.getElementById('mobile-menu-btn');
        const drawer = document.getElementById('mobile-drawer');
        if (!btn || !drawer) return;

        const close = () => {
            drawer.classList.remove('open');
            btn.setAttribute('aria-expanded', 'false');
        };

        btn.addEventListener('click', () => {
            const open = drawer.classList.toggle('open');
            btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        });

        drawer.querySelectorAll('a').forEach(link => link.addEventListener('click', close));
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && drawer.classList.contains('open')) close();
        });
    }

    // --- Tool Page Shell (clean 2-col editorial header + favorite toggle + related tools) ---
    function initToolShell() {
        const slug = getCurrentToolSlug();
        if (!slug) return;
        addRecent(slug);

        if (typeof ToolRegistry === 'undefined') return;
        const meta = ToolRegistry.get(slug);
        if (!meta) return;

        const header = document.querySelector('.tool-header');
        const h1 = header && header.querySelector('h1');
        if (header && h1 && !header.querySelector('.tool-header-grid')) {
            const backLink = header.querySelector('.back-link');
            const desc = header.querySelector('p');

            const grid = document.createElement('div');
            grid.className = 'tool-header-grid';

            const leftCol = document.createElement('div');
            if (backLink) leftCol.appendChild(backLink);
            leftCol.appendChild(h1);
            if (desc) leftCol.appendChild(desc);

            const rightCol = document.createElement('div');
            rightCol.className = 'tool-header-meta';

            const note = document.createElement('span');
            note.className = 'tool-meta-note';
            note.textContent = `${meta.category} · Runs locally in your browser`;

            const pinBtn = document.createElement('button');
            pinBtn.type = 'button';
            pinBtn.className = 'tool-pin-btn';
            const syncPin = () => {
                const fav = isFavorite(slug);
                pinBtn.classList.toggle('active', fav);
                pinBtn.setAttribute('aria-pressed', fav ? 'true' : 'false');
                pinBtn.textContent = fav ? 'Favorited' : 'Add to favorites';
            };
            syncPin();
            pinBtn.addEventListener('click', () => {
                toggleFavorite(slug);
                syncPin();
                Toast.show(isFavorite(slug) ? 'Added to favorites' : 'Removed from favorites');
            });

            const focusBtn = document.createElement('button');
            focusBtn.type = 'button';
            focusBtn.className = 'tool-pin-btn tool-focus-btn';
            focusBtn.textContent = 'Focus (F)';
            focusBtn.setAttribute('aria-pressed', 'false');
            focusBtn.addEventListener('click', () => toggleFocusMode());

            const actionsWrap = document.createElement('div');
            actionsWrap.className = 'tool-header-actions';
            actionsWrap.append(focusBtn, pinBtn);

            rightCol.append(note, actionsWrap);
            grid.append(leftCol, rightCol);
            header.textContent = '';
            header.appendChild(grid);
        }

        const container = document.querySelector('.tool-container');
        const related = ToolRegistry.getRelated(slug);
        if (container && related.length > 0 && !container.querySelector('.related-tools-section')) {
            const section = document.createElement('section');
            section.className = 'related-tools-section';
            section.setAttribute('aria-label', 'Related tools');

            const heading = document.createElement('h2');
            heading.className = 'text-sm text-secondary';
            heading.style.fontWeight = '500';
            heading.textContent = 'Related tools';

            const grid = document.createElement('div');
            grid.className = 'related-tools-grid';

            related.forEach(t => {
                const a = document.createElement('a');
                a.href = `${t.slug}.html`;
                a.className = 'related-tool-link';

                const title = document.createElement('strong');
                title.textContent = t.name;

                const desc = document.createElement('span');
                desc.textContent = t.description;

                a.append(title, desc);
                grid.appendChild(a);
            });

            section.append(heading, grid);
            container.appendChild(section);
        }
    }

    // --- Homepage Discovery (search, clear, category, sort, list/grid view, clear filters) ---
    function initHomepage() {
        const searchInput = document.getElementById('search-input');
        const searchClear = document.getElementById('search-clear');
        const categoryTabs = document.querySelectorAll('.category-tab');
        const toolsGrid = document.getElementById('tools-grid');
        const sortSelect = document.getElementById('index-sort');
        const viewGridBtn = document.getElementById('view-grid');
        const viewListBtn = document.getElementById('view-list');
        const clearFiltersBtn = document.getElementById('clear-filters-btn');
        if (!toolsGrid) return;

        const originalOrder = Array.from(toolsGrid.children);
        let activeCategory = 'all';
        let activeSort = 'default';

        // Persist view mode
        function applyViewMode(mode) {
            const isList = mode === 'list';
            toolsGrid.classList.toggle('list-view', isList);
            if (viewGridBtn) {
                viewGridBtn.classList.toggle('active', !isList);
                viewGridBtn.setAttribute('aria-pressed', !isList ? 'true' : 'false');
            }
            if (viewListBtn) {
                viewListBtn.classList.toggle('active', isList);
                viewListBtn.setAttribute('aria-pressed', isList ? 'true' : 'false');
            }
            try { localStorage.setItem(VIEW_KEY, mode); } catch { /* ignore */ }
        }

        try {
            const savedView = localStorage.getItem(VIEW_KEY);
            if (savedView === 'list' || savedView === 'grid') applyViewMode(savedView);
        } catch { /* ignore */ }

        function withViewTransition(fn) {
            const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (!reduced && typeof document.startViewTransition === 'function') {
                document.startViewTransition(fn);
            } else {
                fn();
            }
        }

        if (viewGridBtn) viewGridBtn.addEventListener('click', () => withViewTransition(() => applyViewMode('grid')));
        if (viewListBtn) viewListBtn.addEventListener('click', () => withViewTransition(() => applyViewMode('list')));

        function selectCategory(cat) {
            activeCategory = cat;
            categoryTabs.forEach(t => {
                const match = t.dataset.category === cat;
                t.classList.toggle('active', match);
                t.setAttribute('aria-pressed', match ? 'true' : 'false');
            });
            withViewTransition(filterAndSort);
        }
        selectCategoryFn = selectCategory;

        categoryTabs.forEach(tab => {
            tab.addEventListener('click', () => selectCategory(tab.dataset.category));
        });

        if (searchInput) {
            searchInput.addEventListener('input', () => {
                if (searchClear) searchClear.classList.toggle('visible', searchInput.value.length > 0);
                filterAndSort();
            });
        }

        if (searchClear && searchInput) {
            searchClear.addEventListener('click', () => {
                searchInput.value = '';
                searchClear.classList.remove('visible');
                filterAndSort();
                searchInput.focus();
            });
        }

        if (sortSelect) {
            sortSelect.addEventListener('change', () => {
                activeSort = sortSelect.value;
                withViewTransition(filterAndSort);
            });
        }

        if (clearFiltersBtn) {
            clearFiltersBtn.addEventListener('click', () => {
                if (searchInput) searchInput.value = '';
                if (searchClear) searchClear.classList.remove('visible');
                if (sortSelect) sortSelect.value = 'default';
                activeSort = 'default';
                selectCategory('all');
            });
        }

        function filterAndSort() {
            const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
            const favSet = new Set(getFavorites());
            const recents = getRecent();

            // Sort DOM order
            const sorted = [...originalOrder];
            if (activeSort === 'alpha') {
                sorted.sort((a, b) => {
                    const na = a.querySelector('.tool-card')?.dataset.name || '';
                    const nb = b.querySelector('.tool-card')?.dataset.name || '';
                    return na.localeCompare(nb);
                });
            } else if (activeSort === 'recent') {
                sorted.sort((a, b) => {
                    const sa = a.querySelector('.favorite-btn')?.dataset.slug || '';
                    const sb = b.querySelector('.favorite-btn')?.dataset.slug || '';
                    const ia = recents.indexOf(sa);
                    const ib = recents.indexOf(sb);
                    const ra = ia === -1 ? 999 : ia;
                    const rb = ib === -1 ? 999 : ib;
                    return ra - rb;
                });
            }
            sorted.forEach(node => toolsGrid.appendChild(node));

            let visibleCount = 0;
            const tokens = query.split(/\s+/).filter(Boolean);

            sorted.forEach(item => {
                const card = item.matches('.tool-card') ? item : item.querySelector('.tool-card');
                if (!card) return;
                const haystack = `${card.dataset.name || ''} ${card.dataset.category || ''} ${card.dataset.keywords || ''}`.toLowerCase();
                const slug = item.querySelector('.favorite-btn')?.dataset.slug || '';

                const matchesCategory = activeCategory === 'all'
                    || (activeCategory === 'favorites' ? favSet.has(slug) : card.dataset.category === activeCategory);
                const matchesSearch = tokens.length === 0 || tokens.every(tok => haystack.includes(tok));

                const visible = matchesCategory && matchesSearch;
                item.style.display = visible ? '' : 'none';
                if (visible) visibleCount++;
            });

            const titleEl = document.getElementById('index-active-title');
            const countEl = document.getElementById('index-result-count');
            if (titleEl) titleEl.textContent = CATEGORY_TITLES[activeCategory] || 'All Tools';
            if (countEl) {
                countEl.textContent = visibleCount === originalOrder.length
                    ? `${originalOrder.length} tools`
                    : `${visibleCount} of ${originalOrder.length}`;
            }

            const hasFilters = activeCategory !== 'all' || query.length > 0 || activeSort !== 'default';
            if (clearFiltersBtn) clearFiltersBtn.style.display = hasFilters ? '' : 'none';

            let emptyState = toolsGrid.parentElement.querySelector('.empty-state');
            if (visibleCount === 0) {
                if (!emptyState) {
                    emptyState = document.createElement('div');
                    emptyState.className = 'empty-state';
                    const p = document.createElement('p');
                    emptyState.appendChild(p);
                    toolsGrid.parentElement.appendChild(emptyState);
                }
                emptyState.querySelector('p').textContent = activeCategory === 'favorites' && !query
                    ? 'No favorites yet. Select the heart on any tool to save it here.'
                    : 'No tools match your search.';
                emptyState.style.display = '';
            } else if (emptyState) {
                emptyState.style.display = 'none';
            }
        }

        document.querySelectorAll('.favorite-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                toggleFavorite(btn.dataset.slug);
                const nowFav = isFavorite(btn.dataset.slug);
                if (nowFav) {
                    btn.classList.remove('just-favorited');
                    void btn.offsetWidth;
                    btn.classList.add('just-favorited');
                    setTimeout(() => btn.classList.remove('just-favorited'), 400);
                }
                Toast.show(nowFav ? 'Added to favorites' : 'Removed from favorites');
                if (activeCategory === 'favorites') filterAndSort();
            });
        });

        // Apply ?category= URL param if present
        const params = new URLSearchParams(window.location.search);
        const urlCat = params.get('category');
        updateFavoriteButtons();
        if (urlCat && CATEGORY_TITLES[urlCat]) {
            selectCategory(urlCat);
        } else {
            filterAndSort();
        }
        renderRecentSection();
    }

    function clearRecent() {
        try { localStorage.removeItem(RECENTS_KEY); } catch { /* ignore */ }
        renderRecentSection();
    }

    function renderRecentSection() {
        const recentSection = document.getElementById('recent-section');
        const recentGrid = document.getElementById('recent-grid');
        if (!recentSection || !recentGrid) return;

        const recents = getRecent();
        const toolLookup = {};
        CommandPalette.toolList.forEach(t => { toolLookup[t.slug] = t; });
        const validRecents = recents.filter(slug => Boolean(toolLookup[slug])).slice(0, 6);

        recentSection.style.display = '';
        recentGrid.textContent = '';

        const clearBtn = document.getElementById('recent-clear-btn');

        if (validRecents.length === 0) {
            const empty = document.createElement('span');
            empty.className = 'recent-empty';
            empty.textContent = 'Tools you open will appear here for quick access.';
            recentGrid.appendChild(empty);
            if (clearBtn) clearBtn.style.display = 'none';
            return;
        }

        validRecents.forEach(slug => {
            const tool = toolLookup[slug];
            const link = document.createElement('a');
            link.href = `pages/${slug}.html`;
            link.className = 'recent-link';
            link.textContent = tool.name;
            recentGrid.appendChild(link);
        });

        if (clearBtn) {
            clearBtn.style.display = '';
            if (!clearBtn.dataset.bound) {
                clearBtn.dataset.bound = '1';
                clearBtn.addEventListener('click', () => {
                    clearRecent();
                    Toast.show('Cleared recent tools');
                });
            }
        }

        recentGrid.classList.add('revealed');
    }

    function initThemeToggle() {
        document.querySelectorAll('.theme-toggle').forEach(btn => {
            btn.addEventListener('click', (e) => {
                Theme.toggle(e);
                Toast.show(`Switched to ${Theme.resolved()} mode`);
            });
        });
    }

    function fallbackCopy(text) {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch { ok = false; }
        textarea.remove();
        return ok;
    }

    function flashCopyButton(btn) {
        if (!btn || btn.tagName !== 'BUTTON' || btn.dataset.copying) return;
        const originalNodes = Array.from(btn.childNodes).map(n => n.cloneNode(true));
        btn.dataset.copying = '1';
        btn.classList.add('is-copied');
        btn.textContent = '';

        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '2.5');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        svg.classList.add('copy-check-svg');
        const path = document.createElementNS(ns, 'polyline');
        path.setAttribute('points', '20 6 9 17 4 12');
        svg.appendChild(path);

        const label = document.createElement('span');
        label.textContent = 'Copied';
        btn.append(svg, label);

        setTimeout(() => {
            btn.textContent = '';
            originalNodes.forEach(n => btn.appendChild(n));
            btn.classList.remove('is-copied');
            delete btn.dataset.copying;
        }, 1250);
    }

    function copyText(text, label = 'Copied', triggerBtn = null) {
        const btn = triggerBtn || (document.activeElement && document.activeElement.classList?.contains('btn') ? document.activeElement : null);
        const onSuccess = () => {
            flashCopyButton(btn);
            Toast.show(label);
        };
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            navigator.clipboard.writeText(text).then(onSuccess).catch(() => {
                if (fallbackCopy(text)) onSuccess();
                else Toast.show('Failed to copy');
            });
        } else {
            if (fallbackCopy(text)) onSuccess();
            else Toast.show('Failed to copy');
        }
    }

    function registerServiceWorker() {
        if (!('serviceWorker' in navigator)) return;
        if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
            return;
        }
        const swPath = window.location.pathname.includes('/pages/') ? '../sw.js' : 'sw.js';
        navigator.serviceWorker.register(swPath, { updateViaCache: 'none' }).then(reg => {
            reg.update().catch(() => {});
        }).catch(() => {});
    }

    // --- Zero-Backend Shareable URL-Hash Presets (#state=...) ---
    function encodeHashState(obj) {
        const json = JSON.stringify(obj);
        const bytes = new TextEncoder().encode(json);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    function decodeHashState(hashStr = window.location.hash) {
        if (!hashStr) return null;
        const m = String(hashStr).match(/(?:^#|&)state=([A-Za-z0-9_-]+)/);
        if (!m) return null;
        try {
            let b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
            while (b64.length % 4) b64 += '=';
            const bin = atob(b64);
            const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
            return JSON.parse(new TextDecoder().decode(bytes));
        } catch {
            return null;
        }
    }

    // --- Saved Local Presets & Snippets (synced in Workspace Backup) ---
    let currentToolPresetBridge = null;

    function getPresets() {
        try {
            const raw = JSON.parse(localStorage.getItem(PRESETS_KEY));
            return Array.isArray(raw) ? raw : [];
        } catch { return []; }
    }

    function savePreset(slug, name, state) {
        const cleanName = String(name || '').trim();
        if (!slug || !cleanName) throw new Error('Preset name is required.');
        const list = getPresets();
        const entry = {
            id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            slug,
            name: cleanName.slice(0, 60),
            state,
            savedAt: new Date().toISOString()
        };
        list.unshift(entry);
        try { localStorage.setItem(PRESETS_KEY, JSON.stringify(list.slice(0, 80))); } catch { /* ignore */ }
        return entry;
    }

    function deletePreset(id) {
        const next = getPresets().filter(p => p.id !== id);
        try { localStorage.setItem(PRESETS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    }

    function openPresetsModal() {
        const slug = getCurrentToolSlug();
        openModal('utilify-presets-modal', 'Saved Presets', (body) => {
            if (slug && currentToolPresetBridge) {
                const form = document.createElement('form');
                form.className = 'flex gap-sm';
                const inp = document.createElement('input');
                inp.type = 'text';
                inp.className = 'input-field';
                inp.placeholder = 'Name current settings (e.g. Editorial Hero Clamp)…';
                inp.setAttribute('aria-label', 'Preset name');
                const saveBtn = document.createElement('button');
                saveBtn.type = 'submit';
                saveBtn.className = 'btn btn-primary btn-sm';
                saveBtn.textContent = 'Save';
                form.append(inp, saveBtn);
                form.addEventListener('submit', (e) => {
                    e.preventDefault();
                    if (!inp.value.trim()) return;
                    savePreset(slug, inp.value, currentToolPresetBridge.getState());
                    Toast.show('Preset saved locally');
                    openPresetsModal();
                });
                body.appendChild(form);
            }

            const all = getPresets();
            const filtered = slug ? all.filter(p => p.slug === slug) : all;
            const listWrap = document.createElement('div');
            if (!filtered.length) {
                const p = document.createElement('p');
                p.className = 'text-sm text-secondary';
                p.textContent = slug
                    ? 'No saved presets for this tool yet. Enter a name above to save your current configuration locally.'
                    : 'No saved presets yet. Open tools like CSS Clamp, Cron Parser, CIDR Calculator, or Workflows to save reusable presets.';
                listWrap.appendChild(p);
            } else {
                filtered.forEach(item => {
                    const row = document.createElement('div');
                    row.className = 'preset-row';
                    const meta = document.createElement('div');
                    meta.style.minWidth = '0';
                    const title = document.createElement('div');
                    title.className = 'text-sm';
                    title.style.fontWeight = '600';
                    title.textContent = item.name;
                    const sub = document.createElement('div');
                    sub.className = 'mono text-xs text-tertiary';
                    const toolName = (typeof ToolRegistry !== 'undefined' && ToolRegistry.get(item.slug)?.name) || item.slug;
                    sub.textContent = toolName;
                    meta.append(title, sub);

                    const btns = document.createElement('div');
                    btns.className = 'flex gap-xs';
                    const loadBtn = document.createElement('button');
                    loadBtn.type = 'button';
                    loadBtn.className = 'btn btn-secondary btn-sm';
                    loadBtn.textContent = slug === item.slug ? 'Apply' : 'Open';
                    loadBtn.addEventListener('click', () => {
                        if (slug === item.slug && currentToolPresetBridge) {
                            currentToolPresetBridge.applyState(item.state);
                            Toast.show(`Applied "${item.name}"`);
                            closeActiveModal();
                        } else {
                            const hash = `#state=${encodeHashState(item.state)}`;
                            const prefix = window.location.pathname.includes('/pages/') ? '' : 'pages/';
                            window.location.href = `${prefix}${item.slug}.html${hash}`;
                        }
                    });
                    const delBtn = document.createElement('button');
                    delBtn.type = 'button';
                    delBtn.className = 'btn btn-ghost btn-sm';
                    delBtn.textContent = 'Delete';
                    delBtn.addEventListener('click', () => {
                        deletePreset(item.id);
                        Toast.show('Preset deleted');
                        openPresetsModal();
                    });
                    btns.append(loadBtn, delBtn);
                    row.append(meta, btns);
                    listWrap.appendChild(row);
                });
            }
            body.appendChild(listWrap);
        });
    }

    function toggleFocusMode(forceState) {
        if (!document.querySelector('.tool-container')) return;
        const next = typeof forceState === 'boolean'
            ? forceState
            : !document.body.classList.contains('focus-mode');
        document.body.classList.toggle('focus-mode', next);
        const btn = document.querySelector('.tool-focus-btn');
        if (btn) {
            btn.classList.toggle('active', next);
            btn.setAttribute('aria-pressed', next ? 'true' : 'false');
            btn.textContent = next ? 'Exit focus (F)' : 'Focus (F)';
        }
    }

    function mountShareButton(getState, applyState) {
        currentToolPresetBridge = { getState, applyState };
        const restored = decodeHashState();
        if (restored && typeof applyState === 'function') {
            try { applyState(restored); } catch { /* ignore invalid state */ }
        }
        const actionsWrap = document.querySelector('.tool-header-actions');
        if (!actionsWrap || actionsWrap.querySelector('.tool-share-btn')) return;

        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'tool-pin-btn';
        saveBtn.textContent = 'Presets';
        saveBtn.addEventListener('click', () => openPresetsModal());

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tool-pin-btn tool-share-btn';
        btn.textContent = 'Copy share link';
        btn.addEventListener('click', () => {
            try {
                const encoded = encodeHashState(getState());
                const nextHash = `#state=${encoded}`;
                if (typeof history.replaceState === 'function') {
                    history.replaceState(null, '', nextHash);
                } else {
                    window.location.hash = nextHash;
                }
                copyText(window.location.href, 'Share link copied', btn);
            } catch {
                Toast.show('Could not encode preset link');
            }
        });
        actionsWrap.append(saveBtn, btn);
    }

    // --- Reusable Accessible Modal Helper ---
    let activeModal = null;
    function closeActiveModal() {
        if (!activeModal) return;
        const { overlay, prevFocus } = activeModal;
        overlay.classList.remove('open');
        activeModal = null;
        if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus();
    }

    function openModal(id, title, buildBody) {
        closeActiveModal();
        let overlay = document.getElementById(id);
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = id;
            overlay.className = 'utilify-modal-overlay';
            overlay.setAttribute('role', 'dialog');
            overlay.setAttribute('aria-modal', 'true');
            overlay.setAttribute('aria-label', title);

            const modal = document.createElement('div');
            modal.className = 'utilify-modal';

            const header = document.createElement('div');
            header.className = 'utilify-modal-header';
            const h2 = document.createElement('h2');
            h2.textContent = title;
            const closeBtn = document.createElement('button');
            closeBtn.type = 'button';
            closeBtn.className = 'btn btn-ghost btn-sm';
            closeBtn.setAttribute('aria-label', 'Close dialog');
            closeBtn.textContent = 'Close';
            closeBtn.addEventListener('click', closeActiveModal);
            header.append(h2, closeBtn);

            const body = document.createElement('div');
            body.className = 'utilify-modal-body';
            modal.append(header, body);
            overlay.appendChild(modal);
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) closeActiveModal();
            });
            document.body.appendChild(overlay);
        }

        const body = overlay.querySelector('.utilify-modal-body');
        body.textContent = '';
        buildBody(body);

        const prevFocus = document.activeElement;
        activeModal = { overlay, prevFocus };
        requestAnimationFrame(() => overlay.classList.add('open'));
        const focusTarget = overlay.querySelector('button, input, a');
        if (focusTarget) focusTarget.focus();
    }

    function openShortcutsModal() {
        openModal('utilify-shortcuts-modal', 'Keyboard Shortcuts', (body) => {
            const rows = [
                ['Open Command Palette', ['Ctrl', 'K']],
                ['Quick-open Search', ['/']],
                ['Toggle Workbench Focus Mode', ['F']],
                ['Open Shortcuts Cheat Sheet', ['?']],
                ['Toggle Light / Dark Theme', ['Alt', 'T']],
                ['Close Dialog or Exit Focus', ['Esc']]
            ];
            const list = document.createElement('div');
            rows.forEach(([desc, keys]) => {
                const row = document.createElement('div');
                row.className = 'shortcut-row';
                const label = document.createElement('span');
                label.textContent = desc;
                const kwrap = document.createElement('span');
                kwrap.className = 'shortcut-keys';
                keys.forEach(k => {
                    const kbd = document.createElement('kbd');
                    kbd.textContent = k;
                    kwrap.appendChild(kbd);
                });
                row.append(label, kwrap);
                list.appendChild(row);
            });
            body.appendChild(list);

            const note = document.createElement('p');
            note.className = 'text-xs text-tertiary';
            note.textContent = 'Tip: Inside the Command Palette, type "uuid", "pass 24", "now", "theme", or paste any tracking URL for instant actions.';
            body.appendChild(note);
        });
    }

    function buildWorkspaceBackup() {
        let theme = 'system';
        let view = 'grid';
        try {
            theme = localStorage.getItem('utilify-theme') || 'system';
            view = localStorage.getItem(VIEW_KEY) || 'grid';
        } catch { /* ignore */ }
        return {
            version: 1,
            exportedAt: new Date().toISOString(),
            theme,
            view,
            favorites: getFavorites(),
            recents: getRecent(),
            presets: getPresets()
        };
    }

    function applyWorkspaceBackup(data) {
        if (!data || data.version !== 1) {
            throw new Error('Unsupported backup file format.');
        }
        if (Array.isArray(data.favorites)) {
            const cleanFavs = data.favorites.filter(s => typeof s === 'string');
            try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(cleanFavs)); } catch { /* ignore */ }
        }
        if (Array.isArray(data.recents)) {
            const cleanRecents = data.recents.filter(s => typeof s === 'string').slice(0, 8);
            try { localStorage.setItem(RECENTS_KEY, JSON.stringify(cleanRecents)); } catch { /* ignore */ }
        }
        if (Array.isArray(data.presets)) {
            const cleanPresets = data.presets
                .filter(p => p && typeof p.slug === 'string' && typeof p.name === 'string')
                .slice(0, 80);
            try { localStorage.setItem(PRESETS_KEY, JSON.stringify(cleanPresets)); } catch { /* ignore */ }
        }
        if (data.view === 'grid' || data.view === 'list') {
            try { localStorage.setItem(VIEW_KEY, data.view); } catch { /* ignore */ }
        }
        if (data.theme === 'light' || data.theme === 'dark' || data.theme === 'system') {
            try { localStorage.setItem('utilify-theme', data.theme); } catch { /* ignore */ }
            if (typeof Theme !== 'undefined' && typeof Theme.apply === 'function') Theme.apply(data.theme);
        }
        updateFavoriteButtons();
        renderRecentSection();
    }

    function openBackupModal() {
        openModal('utilify-backup-modal', 'Local Workspace Backup', (body) => {
            const desc = document.createElement('p');
            desc.className = 'text-sm text-secondary';
            desc.textContent = 'Export or restore your local preferences (favorites, recent tools, theme, and index layout) as a JSON file. No tool inputs are ever stored.';

            const summary = document.createElement('div');
            summary.className = 'mono text-xs text-tertiary';
            summary.textContent = `${getFavorites().length} favorites · ${getRecent().length} recent · ${getPresets().length} saved presets`;

            const actions = document.createElement('div');
            actions.className = 'flex flex-wrap gap-sm';

            const downloadBtn = document.createElement('button');
            downloadBtn.type = 'button';
            downloadBtn.className = 'btn btn-primary btn-sm';
            downloadBtn.textContent = 'Download backup JSON';
            downloadBtn.addEventListener('click', () => {
                const payload = JSON.stringify(buildWorkspaceBackup(), null, 2);
                const blob = new Blob([payload], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'utilify-workspace-backup.json';
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                Toast.show('Workspace backup downloaded');
            });

            const copyBtn = document.createElement('button');
            copyBtn.type = 'button';
            copyBtn.className = 'btn btn-secondary btn-sm';
            copyBtn.textContent = 'Copy JSON';
            copyBtn.addEventListener('click', () => {
                copyText(JSON.stringify(buildWorkspaceBackup(), null, 2), 'Backup JSON copied', copyBtn);
            });

            const fileInput = document.createElement('input');
            fileInput.type = 'file';
            fileInput.accept = 'application/json,.json';
            fileInput.style.display = 'none';
            fileInput.addEventListener('change', () => {
                const f = fileInput.files?.[0];
                if (!f) return;
                const reader = new FileReader();
                reader.onload = () => {
                    try {
                        applyWorkspaceBackup(JSON.parse(String(reader.result || '')));
                        Toast.show('Workspace backup restored');
                        closeActiveModal();
                    } catch (err) {
                        Toast.show('Restore failed: ' + (err.message || 'Invalid JSON'));
                    }
                };
                reader.readAsText(f);
            });

            const restoreBtn = document.createElement('button');
            restoreBtn.type = 'button';
            restoreBtn.className = 'btn btn-ghost btn-sm';
            restoreBtn.textContent = 'Restore from JSON…';
            restoreBtn.addEventListener('click', () => fileInput.click());

            actions.append(downloadBtn, copyBtn, restoreBtn, fileInput);
            body.append(desc, summary, actions);
        });
    }

    function initGlobalShortcuts() {
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (activeModal) {
                    e.preventDefault();
                    closeActiveModal();
                    return;
                }
                if (document.body.classList.contains('focus-mode')) {
                    e.preventDefault();
                    toggleFocusMode(false);
                    return;
                }
            }
            const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
            const editing = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);
            if (editing) return;

            if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault();
                openShortcutsModal();
            } else if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey && document.querySelector('.tool-container')) {
                e.preventDefault();
                toggleFocusMode();
            } else if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 't') {
                e.preventDefault();
                if (typeof Theme !== 'undefined') {
                    Theme.toggle();
                    Toast.show(`Switched to ${Theme.resolved()} mode`);
                }
            }
        });
    }

    function initOfflineNotice() {
        let banner = null;
        const sync = () => {
            const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
            if (offline && !banner) {
                banner = document.createElement('div');
                banner.className = 'offline-banner';
                banner.setAttribute('role', 'status');
                banner.textContent = 'Offline mode — running locally from your browser cache.';
                document.body.appendChild(banner);
            } else if (!offline && banner) {
                banner.remove();
                banner = null;
            }
        };
        window.addEventListener('offline', sync);
        window.addEventListener('online', sync);
        sync();
    }

    function initPwaInstall() {
        const installBtn = document.getElementById('pwa-install-btn');
        if (!installBtn) return;
        let deferredPrompt = null;

        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            deferredPrompt = e;
            installBtn.style.display = '';
        });

        installBtn.addEventListener('click', async () => {
            if (!deferredPrompt) return;
            deferredPrompt.prompt();
            try { await deferredPrompt.userChoice; } catch { /* ignore */ }
            deferredPrompt = null;
            installBtn.style.display = 'none';
        });

        window.addEventListener('appinstalled', () => {
            deferredPrompt = null;
            installBtn.style.display = 'none';
            Toast.show('Utilify installed for offline access');
        });
    }

    function init() {
        initMobileMenu();
        initToolShell();
        initThemeToggle();
        CommandPalette.init();
        Transitions.init();
        initHomepage();
        initGlobalShortcuts();
        initOfflineNotice();
        initPwaInstall();
        registerServiceWorker();
    }

    return {
        init,
        copyText,
        copyToClipboard: (text, triggerBtn) => copyText(text, 'Copied', triggerBtn),
        encodeHashState,
        decodeHashState,
        mountShareButton,
        toggleFocusMode,
        getPresets,
        savePreset,
        deletePreset,
        openPresetsModal,
        openShortcutsModal,
        openBackupModal,
        buildWorkspaceBackup,
        applyWorkspaceBackup,
        getFavorites,
        isFavorite,
        toggleFavorite,
        getRecent,
        addRecent,
        updateFavoriteButtons,
        selectCategory: (cat) => { if (selectCategoryFn) selectCategoryFn(cat); }
    };
})();

document.addEventListener('DOMContentLoaded', App.init);

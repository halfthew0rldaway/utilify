/* ========================================
   UTILIFY V2 — Theme Manager + Radial Wipe
   ======================================== */

const Theme = (() => {
    const STORAGE_KEY = 'utilify-theme';
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    function get() {
        try {
            return localStorage.getItem(STORAGE_KEY) || 'auto';
        } catch {
            return 'auto';
        }
    }

    function set(theme) {
        try {
            localStorage.setItem(STORAGE_KEY, theme);
        } catch {
            // Ignore storage errors (private mode / quota)
        }
        apply(theme);
    }

    function resolved(theme = get()) {
        if (theme !== 'auto') return theme;
        return mediaQuery.matches ? 'dark' : 'light';
    }

    function syncMetaThemeColor(mode) {
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) {
            meta.setAttribute('content', mode === 'dark' ? '#121210' : '#F6F4EF');
        }
    }

    function apply(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        syncMetaThemeColor(resolved(theme));
    }

    function toggle(originEvent) {
        const next = resolved() === 'dark' ? 'light' : 'dark';
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduced || typeof document.startViewTransition !== 'function') {
            set(next);
            return;
        }

        let x = window.innerWidth - 48;
        let y = 32;
        if (originEvent && typeof originEvent.clientX === 'number' && (originEvent.clientX > 0 || originEvent.clientY > 0)) {
            x = originEvent.clientX;
            y = originEvent.clientY;
        } else if (originEvent && originEvent.currentTarget && typeof originEvent.currentTarget.getBoundingClientRect === 'function') {
            const rect = originEvent.currentTarget.getBoundingClientRect();
            x = rect.left + rect.width / 2;
            y = rect.top + rect.height / 2;
        }

        const maxR = Math.hypot(
            Math.max(x, window.innerWidth - x),
            Math.max(y, window.innerHeight - y)
        );
        const root = document.documentElement;
        root.style.setProperty('--vt-x', `${Math.round(x)}px`);
        root.style.setProperty('--vt-y', `${Math.round(y)}px`);
        root.style.setProperty('--vt-r', `${Math.ceil(maxR)}px`);
        root.classList.add('theme-wiping');

        const vt = document.startViewTransition(() => {
            set(next);
        });
        vt.finished.finally(() => {
            root.classList.remove('theme-wiping');
        });
    }

    function init() {
        apply(get());
        mediaQuery.addEventListener('change', () => {
            if (get() === 'auto') apply('auto');
        });
    }

    return { get, set, toggle, resolved, init };
})();

// Init immediately to prevent theme flash
Theme.init();

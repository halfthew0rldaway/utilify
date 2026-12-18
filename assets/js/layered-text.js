/* ========================================
   UTILIFY — Editorial LayeredText Module
   Accessible kinetic stacked typography
   using existing Instrument Serif / Space Grotesk
   ======================================== */

const LayeredText = (() => {
    const instances = new Map();

    function prefersReducedMotion() {
        return typeof window !== 'undefined'
            && typeof window.matchMedia === 'function'
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    /**
     * Splits text into display tokens while preserving whitespace for clean line wrapping.
     * Pure helper exported for unit testing.
     */
    function tokenizeLayeredWords(text) {
        return String(text || '')
            .split(/(\s+)/)
            .filter(part => part.length > 0)
            .map(part => ({
                text: part,
                isSpace: /^\s+$/.test(part)
            }));
    }

    function mount(el, options = {}) {
        if (!el || el.dataset.layeredInit === '1') return null;
        if (prefersReducedMotion()) {
            el.dataset.layeredInit = 'reduced';
            return { destroy() {} };
        }

        const originalText = (el.textContent || '').trim();
        if (!originalText) return null;

        const mode = options.mode || el.dataset.layeredMode || 'word';
        const staggerMs = Number(options.staggerMs ?? el.dataset.layeredStagger ?? 38);
        const accent = options.accent || el.dataset.layeredAccent || 'signal';

        el.dataset.layeredInit = '1';
        el.classList.add('layered-text', `layered-accent-${accent}`);

        // Preserve single clean accessible text for screen readers
        const sr = document.createElement('span');
        sr.className = 'sr-only';
        sr.textContent = originalText;

        const visual = document.createElement('span');
        visual.className = 'layered-visual';
        visual.setAttribute('aria-hidden', 'true');

        const tokens = mode === 'line'
            ? [{ text: originalText, isSpace: false }]
            : tokenizeLayeredWords(originalText);

        let wordIdx = 0;
        tokens.forEach(tok => {
            if (tok.isSpace) {
                visual.appendChild(document.createTextNode(tok.text));
                return;
            }
            const slot = document.createElement('span');
            slot.className = 'layered-slot';
            slot.style.setProperty('--layer-delay', `${Math.min(wordIdx * staggerMs, 260)}ms`);

            const primary = document.createElement('span');
            primary.className = 'layered-face layered-face-primary';
            primary.textContent = tok.text;

            const secondary = document.createElement('span');
            secondary.className = 'layered-face layered-face-secondary';
            secondary.textContent = tok.text;

            slot.append(primary, secondary);
            visual.appendChild(slot);
            wordIdx++;
        });

        el.textContent = '';
        el.append(sr, visual);

        // Allow hover, focus, or touch tap interaction without hover-only lock-in
        const controller = new AbortController();
        const { signal } = controller;

        const interactive = el.dataset.layeredInteractive !== 'false';
        if (interactive) {
            if (!el.hasAttribute('tabindex') && !el.closest('a, button')) {
                el.setAttribute('tabindex', '0');
            }
            const activate = () => el.classList.add('is-layered-active');
            const deactivate = () => el.classList.remove('is-layered-active');
            const toggle = () => el.classList.toggle('is-layered-active');

            el.addEventListener('pointerenter', (e) => {
                if (e.pointerType !== 'touch') activate();
            }, { signal });
            el.addEventListener('pointerleave', (e) => {
                if (e.pointerType !== 'touch') deactivate();
            }, { signal });
            el.addEventListener('pointerdown', (e) => {
                if (e.pointerType === 'touch') toggle();
            }, { signal });
            el.addEventListener('focus', activate, { signal });
            el.addEventListener('blur', deactivate, { signal });
            el.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggle();
                }
            }, { signal });
        }

        const handle = {
            triggerOnce(durationMs = 1150) {
                if (prefersReducedMotion()) return;
                el.classList.add('is-layered-active');
                setTimeout(() => {
                    if (!el.matches(':hover') && document.activeElement !== el) {
                        el.classList.remove('is-layered-active');
                    }
                }, durationMs);
            },
            destroy() {
                controller.abort();
                el.classList.remove('layered-text', `layered-accent-${accent}`, 'is-layered-active');
                delete el.dataset.layeredInit;
                el.textContent = originalText;
                instances.delete(el);
            }
        };

        instances.set(el, handle);
        return handle;
    }

    function initAll() {
        if (typeof document === 'undefined') return;
        document.querySelectorAll('[data-layered-text]').forEach(el => mount(el));
    }

    function destroyAll() {
        instances.forEach(inst => inst.destroy());
        instances.clear();
    }

    return { mount, initAll, destroyAll, tokenizeLayeredWords };
})();

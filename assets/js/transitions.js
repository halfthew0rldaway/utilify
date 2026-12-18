/* ========================================
   UTILIFY V2 — Editorial Scroll Choreography,
   Shared-Element Transitions & Sliding Controls
   ======================================== */

const Transitions = (() => {
    const prefersReduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function initHeroWordCascade() {
        const h1 = document.querySelector('.hero-welcome h1');
        if (!h1 || h1.dataset.cascaded || prefersReduced()) return;
        h1.dataset.cascaded = '1';

        const walk = (node) => {
            if (node.nodeType === Node.TEXT_NODE) {
                const parts = node.textContent.split(/(\s+)/);
                const frag = document.createDocumentFragment();
                parts.forEach(part => {
                    if (!part) return;
                    if (/^\s+$/.test(part)) {
                        frag.appendChild(document.createTextNode(part));
                    } else {
                        const mask = document.createElement('span');
                        mask.className = 'hero-word-mask';
                        const inner = document.createElement('span');
                        inner.className = 'hero-word';
                        inner.textContent = part;
                        mask.appendChild(inner);
                        frag.appendChild(mask);
                    }
                });
                node.parentNode.replaceChild(frag, node);
            } else if (node.nodeType === Node.ELEMENT_NODE) {
                Array.from(node.childNodes).forEach(walk);
            }
        };

        walk(h1);
        h1.querySelectorAll('.hero-word').forEach((w, idx) => {
            w.style.setProperty('--word-delay', `${Math.min(idx * 42, 420)}ms`);
        });
        h1.classList.add('hero-cascade-ready');
    }

    function initReveals() {
        const elements = document.querySelectorAll('.reveal, .reveal-mask, .reveal-stagger, .rule-draw');
        if (!elements.length) return;

        if (prefersReduced() || !('IntersectionObserver' in window)) {
            elements.forEach(el => el.classList.add('revealed'));
            return;
        }

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('revealed');
                    observer.unobserve(entry.target);
                }
            });
        }, {
            threshold: 0,
            rootMargin: '0px 0px 100px 0px'
        });

        elements.forEach(el => {
            const rect = el.getBoundingClientRect();
            if (rect.top < window.innerHeight + 60) {
                el.classList.add('revealed');
            } else {
                observer.observe(el);
            }
        });
    }

    function initScrollChoreography() {
        if (prefersReduced()) return;

        let progressBar = document.querySelector('.scroll-progress');
        if (!progressBar) {
            progressBar = document.createElement('div');
            progressBar.className = 'scroll-progress';
            progressBar.setAttribute('aria-hidden', 'true');
            document.body.appendChild(progressBar);
        }

        const heroWelcome = document.querySelector('.hero-welcome');
        const heroHeading = heroWelcome ? heroWelcome.querySelector('h1') : null;
        const privacyList = document.querySelector('#privacy .privacy-list');

        let ticking = false;
        const update = () => {
            ticking = false;
            const y = window.scrollY;
            const vh = window.innerHeight || 800;
            const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
            const pct = Math.min(1, Math.max(0, y / maxScroll));
            progressBar.style.transform = `scaleX(${pct.toFixed(4)})`;

            if (heroWelcome && heroHeading) {
                const h = heroWelcome.offsetHeight || vh;
                const progress = Math.min(1, Math.max(0, y / (h * 0.85)));
                if (progress > 0) {
                    const shift = -(progress * 56);
                    const scale = 1 - progress * 0.06;
                    const opacity = Math.max(0.06, 1 - progress * 1.15);
                    heroHeading.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
                    heroHeading.style.opacity = opacity.toFixed(3);
                } else {
                    heroHeading.style.transform = '';
                    heroHeading.style.opacity = '';
                }
            }

            if (privacyList && window.innerWidth > 960) {
                const rect = privacyList.getBoundingClientRect();
                const centerDelta = (rect.top + rect.height / 2 - vh / 2) / vh;
                const clamped = Math.max(-1, Math.min(1, centerDelta));
                privacyList.style.transform = `translate3d(0, ${(clamped * 14).toFixed(1)}px, 0)`;
            } else if (privacyList) {
                privacyList.style.transform = '';
            }
        };

        const onScroll = () => {
            if (!ticking) {
                ticking = true;
                requestAnimationFrame(update);
            }
        };

        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll, { passive: true });
        update();
    }

    function initSurfaceSheen() {
        if (prefersReduced() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
        document.querySelectorAll('.surface-sheen').forEach(card => {
            card.addEventListener('pointermove', (e) => {
                const rect = card.getBoundingClientRect();
                card.style.setProperty('--mx', `${(e.clientX - rect.left).toFixed(1)}px`);
                card.style.setProperty('--my', `${(e.clientY - rect.top).toFixed(1)}px`);
            }, { passive: true });
        });
    }

    function initSharedElementLinks() {
        if (prefersReduced()) return;
        document.querySelectorAll('.tool-card, .featured-tile, .featured-lead').forEach(card => {
            card.addEventListener('click', () => {
                document.querySelectorAll('[data-vt-active]').forEach(el => {
                    el.style.viewTransitionName = '';
                    delete el.dataset.vtActive;
                });
                const heading = card.querySelector('h3');
                if (heading) {
                    heading.style.viewTransitionName = 'tool-hero-title';
                    heading.dataset.vtActive = '1';
                }
            });
        });
    }

    function initCategoryRail() {
        const nav = document.querySelector('.category-nav');
        if (!nav) return;

        let rail = nav.querySelector('.category-rail');
        if (!rail) {
            rail = document.createElement('span');
            rail.className = 'category-rail';
            rail.setAttribute('aria-hidden', 'true');
            nav.appendChild(rail);
            nav.classList.add('has-rail');
        }

        const syncRail = () => {
            const active = nav.querySelector('.category-tab.active');
            if (!active || window.innerWidth <= 960) {
                rail.style.opacity = '0';
                return;
            }
            rail.style.opacity = '1';
            rail.style.transform = `translateY(${active.offsetTop}px)`;
            rail.style.height = `${active.offsetHeight}px`;
        };

        nav.addEventListener('click', () => requestAnimationFrame(syncRail));
        window.addEventListener('resize', syncRail, { passive: true });
        requestAnimationFrame(syncRail);
    }

    function initSegmentedPills() {
        const groups = document.querySelectorAll('.segmented-control');
        groups.forEach(group => {
            if (group.dataset.pillInit) return;
            group.dataset.pillInit = '1';
            group.classList.add('has-pill');

            const pill = document.createElement('span');
            pill.className = 'segmented-pill';
            pill.setAttribute('aria-hidden', 'true');
            group.prepend(pill);

            const sync = () => {
                const active = group.querySelector('.segmented-btn.active');
                if (!active || active.offsetWidth === 0) {
                    pill.style.opacity = '0';
                    return;
                }
                pill.style.opacity = '1';
                pill.style.width = `${active.offsetWidth}px`;
                pill.style.height = `${active.offsetHeight}px`;
                pill.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
            };

            group.addEventListener('click', () => requestAnimationFrame(sync));
            const obs = new MutationObserver(() => requestAnimationFrame(sync));
            obs.observe(group, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
            window.addEventListener('resize', sync, { passive: true });
            requestAnimationFrame(sync);
        });
    }

    function initScrollSpy() {
        const links = Array.from(document.querySelectorAll('.site-nav .nav-link[href^="#"]'));
        if (!links.length || !('IntersectionObserver' in window)) return;

        const map = new Map();
        links.forEach(link => {
            const id = link.getAttribute('href').slice(1);
            const section = document.getElementById(id);
            if (section) map.set(section, link);
        });
        if (!map.size) return;

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    links.forEach(l => l.classList.remove('active'));
                    const match = map.get(entry.target);
                    if (match) match.classList.add('active');
                }
            });
        }, {
            rootMargin: '-25% 0px -55% 0px',
            threshold: 0
        });

        map.forEach((_, section) => observer.observe(section));
    }

    function init() {
        initHeroWordCascade();
        initReveals();
        initScrollChoreography();
        initSurfaceSheen();
        initSharedElementLinks();
        initCategoryRail();
        initSegmentedPills();
        initScrollSpy();
    }

    return { init, refreshPills: initSegmentedPills };
})();

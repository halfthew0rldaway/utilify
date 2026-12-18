# AGENTS.md — Utilify Repository Instructions

These instructions apply to every AI coding agent and human contributor working in this repository. Read `docs/PLAN.md` and `docs/AUDIT.md` before proposing major product or architecture changes.

## Product Intent

Utilify is a privacy-first, local-first utility platform with an editorial visual identity. It must remain practical, fast, accessible, and trustworthy. Discovery surfaces may be expressive; utility workspaces must prioritize task completion.

## Current Architecture (Verified)

- **Stack:** Static HTML5, CSS3 custom properties, Vanilla ES6+ JavaScript, Service Worker PWA, zero runtime npm dependencies, GitHub Pages compatible.
- **Entry point:** `index.html`
- **Tool pages:** `pages/<slug>.html` paired with `assets/js/tools/<slug>.js`
- **Central registry:** `assets/js/registry.js` (single source of truth for tool metadata, search, related tools, and workflows)
- **Shared shell & behavior:** `assets/js/theme.js`, `assets/js/toast.js`, `assets/js/search.js`, `assets/js/transitions.js`, `assets/js/app.js`
- **Tests:** `node --test tests/audit.test.mjs`

## Non-Negotiable Principles

1. **Audit before changing.** Inspect existing routes, registry entries, and tests before modifying architecture.
2. **Preserve working behavior.** Keep stable URLs (`pages/<slug>.html`). Never silently remove or break a tool.
3. **Local-first.** All processing stays in the browser. Never send user input over the network without explicit approval and visible disclosure.
4. **No secrets or arbitrary code execution.** Never commit credentials or `eval()` user input.
5. **No XSS / safe DOM rendering.** Treat pasted text, URLs, Markdown, regexes, JWTs, JSON, and uploaded files as untrusted. Prefer `textContent` and `document.createElement`. Always sanitize HTML and validate URL schemes (`http:`, `https:`, `mailto:`, `#`, `/`).
6. **Cryptographic randomness & honest labeling.** Use `crypto.getRandomValues()` / `crypto.randomUUID()` with rejection sampling. Clearly label legacy hashes (MD5, SHA-1) and distinguish JWT decoding from signature verification.
7. **Accessible by default.** Semantic HTML, skip links, `<main id="main-content">`, no `<button>` inside `<a>`, visible `:focus-visible` rings, `aria-label` on icon buttons, `prefers-reduced-motion`, and zero horizontal overflow at 320px.
8. **Editorial design discipline.** Use semantic design tokens (`--paper`, `--ink`, `--signal`, etc.), restrained Utilify red signal accents, explicit CSS transitions (never `transition: all`), and no emoji as interface icons.
9. **No speculative infrastructure or dependency sprawl.** Do not add frameworks, backends, or packages without a documented requirement.
10. **Test every meaningful behavior.** Run `node --test tests/audit.test.mjs` before claiming work is done.

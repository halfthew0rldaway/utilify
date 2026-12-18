# Utilify — Repository & Product Audit (Phase 0)

**Date:** 2026-12-18  
**Scope:** Full static repository (`index.html`, `pages/*.html`, `assets/css/*.css`, `assets/js/*.js`, `assets/js/tools/*.js`).

## 1. Current Stack & Deployment
- **Frontend:** Vanilla HTML5, CSS3 custom properties, ES6+ JavaScript.
- **Dependencies:** Zero runtime npm dependencies; zero build step. External requests limited to Google Fonts (`Instrument Serif`) and jsDelivr (`Geist`), both non-blocking `<link>` tags with graceful system fallbacks.
- **Deployment:** Static hosting (GitHub Pages ready) with `manifest.webmanifest`, `sw.js` (offline app-shell cache), `robots.txt`, and `sitemap.xml`.
- **Recommendation:** **Keep the lightweight static stack** and evolve incrementally via the central `assets/js/registry.js` contract rather than doing a speculative React/Vite rewrite. Initial load is near-instant, maintenance overhead is minimal, and offline caching is straightforward.

## 2. Baseline Issues Found & Resolved
| Severity | Area | Issue | Resolution |
|---|---|---|---|
| Critical | `timezone-converter.js` | Syntax error (`\'`) crashed script; ignored selected source timezone | Fixed syntax and implemented DST-aware `Intl.DateTimeFormat` offset math |
| Critical | `qr-generator.js` | Drew fake hash-seeded pattern instead of scannable QR; raster SVG export | Implemented pure-JS ISO/IEC 18004 QR encoder + vector `<rect>` SVG export |
| Critical | `markdown-preview.js`, `regex-tester.js`, `jwt-decoder.js` | Raw `innerHTML` XSS vulnerabilities; broken `escapeHtml` no-op; broken UTF-8 JWT decode | Added HTML escaping, URL scheme sanitization, safe DOM node rendering, and UTF-8 Base64url decoding |
| High | `theme.js` / `themes.css` | OS `auto` dark mode never activated (`removeAttribute` mismatch) | Fixed `data-theme="auto"`, added `color-scheme: dark` and `theme-color` meta sync |
| High | `hash-generator` | Advertised MD5 without computing it; unguarded `crypto.subtle` | Added pure-JS RFC 1321 MD5 + legacy hash warning labels + HTTPS guard |
| High | `url-encoder.js` | Decode used `decodeURI`, breaking `Encode Component` output | Switched to `decodeURIComponent` |
| High | `password-generator.js`, `uuid-generator.js` | Modulo bias in password generator; `Math.random()` in UUIDs | Added rejection sampling and `crypto.randomUUID()` / `crypto.getRandomValues()` |
| High | Accessibility & UI/UX | `<button>` nested inside `<a>`, `<div>` toggles, 15× `transition: all`, bare `outline: none`, mobile overflow in Color Palette, broken `startViewTransition` | Fixed HTML semantics, ARIA switches, `:focus-visible`, responsive `.palette-grid`, CSS `@view-transition`, skip links, `<main>` landmarks |
| Medium | Tooling & Tests | Zero automated tests | Added zero-dependency `node --test tests/audit.test.mjs` suite |

## 3. Tool Inventory (30 Tools)
- **Original 24 tools (kept & hardened):** Text Analyzer, Case Converter, Markdown Preview, Lorem Ipsum Generator, Slug Generator, JSON Formatter, JWT Decoder, Base64 Tool, URL Encoder, Regex Tester, Hash Generator, UUID Generator, Timestamp Converter, Color Palette Generator, Color Converter, Contrast Checker, Gradient Generator, Box Shadow Generator, Border Radius Generator, Unit Converter, Timezone Converter, Password Generator, QR Generator, QR Scanner.
- **Phase 4 additions (5 tools):** JSON Diff, JSON to TypeScript, Text Diff, CSS Clamp Calculator, Cron Parser.
- **Phase 5 addition (1 workbench):** Local Workflow Builder (`pages/workflows.html`).

## 4. Privacy & Security Posture
- **User input:** Memory-only, processed locally in the browser; never sent to a server.
- **Persistence:** Only metadata (`utilify-theme`, `utilify-favorites`, `utilify-recents`, and explicitly saved workflow definitions) stored in `localStorage`.
- **Service Worker:** Caches static app shell assets only; never caches user payloads.

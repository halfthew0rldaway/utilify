---
name: utilify-tool-authoring
description: >-
  Use when adding a new browser tool to Utilify or updating an existing tool page,
  script, or shared UI component. Ensures consistent HTML structure, accessibility,
  XSS safety, dark mode, and test verification.
---

# Utilify Tool Authoring

Follow this procedure whenever adding or modifying a tool in Utilify.

## 1. Files Required for a Tool (`<slug>`)

1. `pages/<slug>.html` — tool page using the standard header, skip link, `<main id="main-content">`, `.tool-header`, `.tool-container`, `<footer>`, `#command-overlay`, and shared scripts.
2. `assets/js/tools/<slug>.js` — tool logic wrapped in `DOMContentLoaded` (or exported pure helpers if shared/tested).
3. `index.html` — add a `.tool-card-wrap` block (sibling `<a class="tool-card">` + `<button class="favorite-btn" data-slug="<slug>">`) in `#tools-grid`.
4. `assets/js/search.js` — add `{ name, slug, category, keywords }` to `toolList`.

## 2. Security & Correctness Checklist

- Never assign untrusted input or `error.message` to `innerHTML` without escaping.
- Validate and clamp numeric inputs in JS (do not rely solely on HTML `min`/`max`).
- Guard browser APIs that may be unavailable on non-HTTPS or non-Chromium browsers (`navigator.clipboard`, `crypto.subtle`, `BarcodeDetector`).
- Use `TextEncoder`/`TextDecoder` instead of deprecated `escape()`/`unescape()` for UTF-8 Base64.
- Always revoke Blob URLs (`URL.revokeObjectURL`) after triggering downloads.

## 3. UI/UX & Accessibility Checklist

- Wrap tool content in `<main id="main-content">` with `<a href="#main-content" class="skip-link">Skip to content</a>`.
- Associate every `<label for="...">` with its input `id`, or provide `aria-label`.
- Use `<button type="button" role="switch" aria-checked="...">` for toggle switches (never clickable `<div>`).
- Ensure grids collapse cleanly on mobile (`@media (max-width: 768px)` or `auto-fit` minmax).
- Avoid inline `transition: all` or bare `outline: none`.

## 4. Verification

Run:

```bash
node --test tests/audit.test.mjs
```

Confirm all syntax, DOM ID, accessibility, and unit tests pass before finishing.

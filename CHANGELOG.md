# Changelog

## 5.0.0 — 2026-12-18 (50 Local-First Tools & Platform Upgrades)
- **Creator & Publishing Studio (4 new tools):** Added Screenshot Studio (`screenshot-frame`), Watermark & Proofing Studio (`watermark-studio`), Favicon & App Icon Pack (`favicon-generator` with binary `.ico` + ZIP generator), and Social Card Previewer (`og-preview` with escaped Open Graph/Twitter HTML tags).
- **Developer & Sysadmin Utilities (4 new tools):** Added cURL to Fetch (`curl-converter` with 1-click auth secret redaction), YAML ↔ JSON Converter (`yaml-json` bidirectional pure-JS parser), 2FA TOTP Authenticator (`totp-generator` with Web Crypto RFC 6238 HMAC + live countdown ring), and Unix Chmod Calculator (`chmod-calculator`).
- **Platform Upgrades:** Added `?` Keyboard Shortcuts cheat sheet modal, `Alt+T` quick theme switch, Local Workspace Backup/Restore JSON modal, quiet `beforeinstallprompt` PWA install button, and zero-backend shareable URL-hash presets (`#state=...`) across CSS Clamp, Gradient, Box Shadow, Border Radius, Cron Parser, and Workflow Builder.
- **Service Worker:** Bumped shell cache to `utilify-shell-v5.0.0`.

## 4.0.0 — 2026-12-18 (Media, Privacy & Editorial Motion Overhaul)
- Added 12 local-first media, compression, and privacy tools (`image-compressor`, `media-compressor`, `file-compressor`, `metadata-scrubber`, `social-cleaner`, `social-resizer`, `image-redactor`, `images-to-pdf`, `svg-optimizer`, `secret-redactor`, `local-encryptor`, `csv-converter`) plus ephemeral IndexedDB handoff (`assets/js/handoff.js`), global drag-anywhere drop sheet, interactive split-curtain comparison, and radial theme-wipe View Transitions.
- Redesigned the editorial welcome screen, high-contrast light/dark tokens, and wide-to-edge 1800px responsive layout.

## 2.1.0 — 2026-12-18 (Blueprint Implementation)
- **Editorial Design System:** Added semantic tokens (`--paper`, `--ink`, `--signal` Utilify red accent, `--success`, `--warning`, `--danger`), masthead issue marker, editorial numbered featured workbench, and Privacy note on homepage.
- **Central Tool Registry (`assets/js/registry.js`):** Unified metadata contract for all 30 tools, powering Command Palette search, Favorites filter, Recently Used, automatic local-processing badges, and Related Tools navigation on every tool page.
- **Phase 3 Offline PWA:** Added `manifest.webmanifest`, `sw.js` static app-shell Service Worker, `robots.txt`, and `sitemap.xml`.
- **Phase 4 New Tools:** Added JSON Diff, JSON to TypeScript, Text Diff, CSS Clamp Calculator, and Cron Parser.
- **Phase 5 Workflow Builder:** Added local-first multi-step pipeline runner (`pages/workflows.html`) with templates and versioned JSON import/export.
- **Docs & Governance:** Added `docs/AUDIT.md`, `docs/PLAN.md`, `docs/DEVELOPMENT_SKILLS.md`, `PRIVACY.md`, `SECURITY.md`, `AGENTS.md`, and `.agents/skills/utilify-tool-authoring/`.

## 2.0.1 — 2026-12-18 (Full Audit & Hardening)
- Fixed critical bugs in Timezone Converter, QR Generator, Markdown Preview, Regex Tester, JWT Decoder, Hash Generator (added MD5), URL Encoder, Contrast Checker, Color Converter, Timestamp Converter, Password Generator, UUID Generator, Case Converter, and Text Analyzer.
- Fixed auto dark mode, View Transitions, Recently Used tracking, keyboard accessibility, focus states, and mobile responsiveness.
- Added automated Node test suite (`tests/audit.test.mjs`).

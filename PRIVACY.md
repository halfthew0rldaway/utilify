# Privacy Policy — Utilify

Utilify is built **local-first**. Your data stays on your device.

## What runs locally
Every utility in Utilify (JSON formatting, diffing, Markdown preview, regex testing, JWT decoding, hashing, password/UUID generation, QR generation/scanning, CSS tools, cron parsing, and workflows) runs **100% inside your browser**. No user input, files, passwords, or tokens are sent to any server.

## What is stored in your browser
Utilify uses `localStorage` strictly for interface metadata:
- `utilify-theme` — your light/dark/auto theme preference
- `utilify-favorites` — slugs of tools you pinned
- `utilify-recents` — slugs of up to 8 recently opened tools (never your input/output)
- `utilify-workflows` — workflow definitions you explicitly save

You can clear this data at any time via your browser's site storage settings.

## Third-party network requests
- **Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`):** Loads `Instrument Serif` for editorial display headings.
- **jsDelivr (`cdn.jsdelivr.net`):** Loads `Geist` sans-serif font.
- **Zero analytics, zero tracking pixels, zero cookies, zero accounts.**

## Offline caching (PWA)
The Service Worker (`sw.js`) caches static application files (HTML, CSS, JS) so tools work offline after your first visit. It never caches user inputs or generated secrets.

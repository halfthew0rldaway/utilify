# Security Policy — Utilify

## Security Architecture
- **Zero backend / static client-side execution:** Eliminates server-side injection, SSRF, and database credential exposure.
- **XSS prevention:** All user-supplied text, Markdown, regex patterns, JWT claims, diffs, and error messages are escaped or rendered via `textContent` / DOM creation. Markdown URLs are restricted to `http:`, `https:`, `mailto:`, `#`, and `/`.
- **Cryptographic randomness:** Passwords use `crypto.getRandomValues()` with rejection sampling; UUIDs use `crypto.randomUUID()` with `crypto.getRandomValues()` fallback.
- **Honest cryptographic labeling:** MD5 and SHA-1 are labeled as legacy/non-security hashes. JWT Decoder explicitly states that it decodes tokens without verifying signatures.
- **Resource & input bounds:** Numeric generators are clamped in JavaScript; regex highlighting caps match iterations and prevents zero-length infinite loops; image uploads enforce file type and size limits.

## Reporting a Vulnerability
If you discover a security issue (such as an XSS vector or unsafe parsing), please open a private security advisory or report it to the repository maintainer with reproduction steps.

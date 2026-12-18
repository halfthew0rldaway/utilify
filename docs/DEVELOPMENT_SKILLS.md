# Development skills and agent capabilities

This document describes the specialist capabilities recommended for building Utilify. It is a capability checklist, not a claim that these skills are already installed in a particular agent runtime.

## Essential capabilities

| Skill / capability | Needed for | Priority |
|---|---|---|
| Frontend architecture | React, TypeScript, routing, module boundaries, lazy loading | Required |
| Editorial art direction | Typography, grid, composition, visual hierarchy, responsive art direction | Required |
| Design systems | Tokens, themes, reusable components, interaction states | Required |
| Accessibility engineering | WCAG, keyboard, focus, screen readers, reduced motion | Required |
| Browser API engineering | Clipboard, files, Canvas, Web Crypto, IndexedDB, Workers | Required |
| Testing / QA | Vitest, Testing Library, Playwright, regression design | Required |
| Web security | XSS, CSP, ReDoS, SSRF, file validation, privacy threat modeling | Required |
| Performance engineering | Core Web Vitals, bundle analysis, main-thread profiling | Required |
| Technical writing | Tool docs, architecture decisions, changelog, runbooks | Required |
| DevOps | Docker, reverse proxy, TLS, backups, monitoring | Conditional on VPS/backend |
| API engineering | Fastify, OpenAPI, validation, rate limits | Conditional on backend |
| Database engineering | PostgreSQL schema, migrations, backups | Conditional on accounts/sync |
| Motion design engineering | Motion/GSAP, transitions, reduced-motion fallbacks | Useful, selective |
| PWA engineering | Service workers, Workbox, offline/update lifecycle | Phase 3 |

## Suggested agent roles

### 1. Lead / Product Architect
Owns scope, sequencing, technical decisions, repository audit, architecture records and integration. Must prevent scope creep and keep decisions evidence-based.

### 2. Art Director / Design Engineer
Owns the editorial visual system, typography, color, grid, responsive compositions, component states and motion direction. Must protect tool usability and accessibility.

### 3. Frontend Platform Engineer
Owns app shell, routing, tool registry, shared components, state boundaries, lazy loading and build performance.

### 4. Utility Engineer
Implements individual tools as isolated modules with pure transformation functions, schema validation, typed errors and tests.

### 5. Security & Privacy Reviewer
Reviews data flows, browser/server boundaries, dependency risk, sanitization, file handling, cryptography, SSRF and logging. Can block unsafe releases.

### 6. QA & Accessibility Engineer
Owns test plans, Playwright journeys, edge cases, keyboard and screen-reader checks, responsive testing and regression reports.

### 7. Platform / DevOps Engineer
Only activated when backend/VPS is approved. Owns containerization, HTTPS, firewall, secrets, backup/restore, monitoring and rollback.

## Useful agent skill packs to install or configure

Names vary by agent environment. Prefer maintained, auditable skill definitions and review their instructions before use.

- `frontend-design` — high-quality web UI composition and implementation.
- `react-typescript` — React patterns, strict TypeScript and component architecture.
- `design-system` — tokens, component APIs and theme consistency.
- `web-accessibility` — WCAG and assistive technology review.
- `playwright-testing` — browser automation and E2E testing.
- `vitest-testing` — unit and component testing.
- `web-performance` — bundle analysis, Core Web Vitals and profiling.
- `web-security` — OWASP-aligned secure implementation and threat review.
- `pwa-offline` — service worker, caching and offline lifecycle.
- `technical-writing` — concise developer docs and runbooks.
- `docker-deployment` — only if the backend/VPS phase is approved.

Do not install every skill blindly. Start with frontend design, React/TypeScript, accessibility, testing, performance and security. Add PWA and DevOps capabilities when those phases begin.

## Agent workflow

1. Lead agent creates a scoped task with acceptance criteria and files allowed to change.
2. Design/architecture agent supplies a brief or decision record before large implementation.
3. Implementation agent changes one bounded module.
4. QA agent independently verifies behavior and edge cases.
5. Security reviewer examines data handling and external boundaries.
6. Lead agent integrates, runs full checks and updates docs.

## Useful project prompts

### Repository audit
"Audit this repository before changing it. Identify the actual stack, routes, utilities, dependencies, deployment, tests, performance and privacy/security behavior. Do not assume the proposed architecture is already implemented. Produce an evidence-based AUDIT.md with keep/refactor/replace recommendations. Do not edit application code during the audit."

### Implement one utility
"Implement only [TOOL] using the existing tool contract and registry. Keep transformation logic pure and typed, validate input, handle empty/malformed/boundary cases, disclose local/remote processing, add tests and document the tool. Do not refactor unrelated modules. Think beyond the request: include relevant safeguards, fallbacks, error handling, accessibility and future-proofing without overengineering."

### Design review
"Review the page as an editorial art director and usability/accessibility reviewer. Evaluate hierarchy, typography, grid, contrast, responsive behavior, tool discoverability, focus states and motion. Provide concrete changes tied to components/tokens. Do not add decorative complexity that slows down task completion."

### Security review
"Threat-model the changed feature. Treat all user content, files, URLs and external responses as untrusted. Check XSS, injection, ReDoS, SSRF where applicable, data leakage, unsafe persistence, secrets, resource exhaustion and dependency risk. Report severity, exploit preconditions, affected code and actionable fixes."

### Release verification
"Run the relevant tests, typecheck, lint, production build, accessibility checks and Playwright critical paths. Report exact commands and results. Separate pre-existing failures from regressions. Do not claim unrun checks passed."

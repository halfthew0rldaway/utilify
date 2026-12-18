# Utilify — Product & Engineering Blueprint

> **Status:** Proposed direction / pre-implementation  
> **Product:** Utilify — privacy-first everyday digital tools  
> **Planning date:** 18 December 2026  
> **Primary goal:** Evolve a collection of browser utilities into a cohesive, editorially art-directed, fast, accessible and extensible tool platform.

---

## 0. Executive direction

Utilify should feel like an independent digital publication crossed with a precision-built creative toolbench: expressive typography, strong art direction, carefully composed layouts and purposeful motion — without sacrificing the speed and clarity expected from developer tools.

This is **not** a plan to turn every screen into an Awwwards-style animation. The editorial character belongs in the brand, landing page, category discovery, transitions and storytelling. The actual utilities must remain focused, dense, readable, keyboard-friendly and fast.

### Product principles

1. **Utility before spectacle.** Every interaction should make a task easier.
2. **Local-first by default.** Sensitive input stays in the browser unless a feature explicitly requires a remote service.
3. **One system, many tools.** Utilities share navigation, design tokens, patterns, error handling and quality standards.
4. **Progressive complexity.** Simple use is immediate; advanced controls are available when needed.
5. **Composable workflows.** Related tools can pass data to one another with explicit user control.
6. **Accessible motion.** Animation is meaningful, brief, interruptible and respects reduced-motion preferences.
7. **No speculative infrastructure.** A VPS and database are introduced only when a real product requirement justifies them.

### Success definition

- A first-time visitor understands what Utilify is and finds a useful tool quickly.
- Returning users can open frequent tools in one or two actions.
- Existing tools behave consistently and have meaningful tests.
- Core local tools work offline after first load.
- Adding a tool does not require editing unrelated parts of the application.
- The application remains responsive on modest laptops and mobile devices.
- Remote processing, telemetry and persistence are transparent and opt-in where appropriate.

---

## 1. Product and design direction

### 1.1 Art direction: editorial utility

**Creative direction:** *The digital field guide / modern technical journal.*

Think of a carefully art-directed independent magazine: oversized typographic headlines, asymmetric but disciplined grids, small metadata, issue-like numbering, restrained color, editorial captions, fine rules and purposeful negative space. Then transition into a highly practical tool workspace.

Use Awwwards as a source of craft references — typography, composition, interaction choreography and art direction — not as a mandate to imitate a particular winning site or copy its assets.

#### Visual language

- **Canvas:** warm paper / off-white surfaces rather than a sterile all-white app.
- **Ink:** deep charcoal rather than pure black.
- **Accent:** retain Utilify's red identity as the primary signal color. Use it sparingly for actions, active states, numbering and editorial marks.
- **Secondary tones:** muted gray, warm neutral and carefully controlled category colors.
- **Typography:** one expressive display face, one highly legible UI sans and one technical monospace.
  - Display candidate: Instrument Serif or Newsreader.
  - UI candidate: Space Grotesk or a similarly legible grotesk.
  - Code/data candidate: IBM Plex Mono.
  - Keep the existing Kanit + Space Grotesk pairing if it is already part of the brand and performs well; validate the role of each face rather than adding fonts indiscriminately.
- **Grid:** editorial asymmetric compositions on marketing/discovery surfaces; consistent columns and predictable spacing inside tools.
- **Shapes:** mostly square or modestly rounded corners; avoid excessive pill cards.
- **Surface treatment:** paper-like contrast, hairline dividers, subtle texture only where it does not reduce legibility.
- **Imagery:** use original diagrams, cropped editorial photography or custom tool illustrations only when they explain something. Avoid generic stock imagery in utility workspaces.
- **No:** gratuitous gradients, neon, glassmorphism, excessive blur, decorative cursors, scroll hijacking, sound-on-by-default or animation that delays a task.

#### Suggested palette tokens (starting point, not final brand values)

| Token | Direction | Usage |
|---|---|---|
| `--paper` | warm near-white | main canvas |
| `--paper-raised` | lighter neutral | panels and inputs |
| `--ink` | charcoal | primary text |
| `--ink-muted` | cool/warm gray | secondary text |
| `--rule` | low-contrast gray | separators and borders |
| `--signal` | Utilify red | primary action and active states |
| `--signal-soft` | pale red tint | subtle highlights |
| `--success` | accessible green | successful validation |
| `--warning` | amber | warnings |
| `--danger` | accessible red distinct from brand accent where needed | destructive/error states |

Define semantic tokens for light and dark themes. Do not hard-code colors into individual tool components.

#### Layout and responsive behavior

- Desktop: editorial hero and multi-column tool index; compact persistent navigation.
- Tablet: reduce columns and simplify decorative composition.
- Mobile: single-column discovery, sticky but compact search/action access, tool controls stacked in task order.
- Tool workspace: prioritize input and output over decorative chrome; allow split panes on wide screens and stacked panes on narrow screens.
- Avoid horizontal overflow at 320px viewport width.
- Use a consistent spacing scale and a small set of container widths.

### 1.2 Landing page concept

1. **Masthead:** Utilify wordmark, issue/version marker, concise navigation and theme control.
2. **Hero:** a short editorial statement, oversized type and a useful global search field. Avoid a giant marketing paragraph.
3. **Featured workbench:** a few high-value tools represented as editorial modules, not generic identical cards.
4. **Tool index:** searchable, filterable directory grouped by real user tasks.
5. **Workflow stories:** show useful chains such as “Inspect → Transform → Validate → Export”.
6. **Privacy note:** explain what runs locally and which features contact a server.
7. **Footer:** version, changelog, keyboard shortcuts, privacy, accessibility and contribution links.

### 1.3 Navigation and discovery

- Global command palette: `Ctrl/Cmd + K`.
- Fuzzy search over names, aliases, categories, descriptions and tags.
- Category index and task-oriented filters.
- Favorites and recently used tools, stored locally.
- Related tools and “continue workflow” suggestions.
- Recently used data is metadata only by default; do not silently retain sensitive input/output.
- Direct, shareable URLs for each tool.
- Empty, loading, error, success and unsupported-browser states are designed, not improvised.

### 1.4 Tool workspace standard

Every tool should use a common shell:

- Breadcrumb and category.
- Tool name, one-line purpose and local/remote processing indicator.
- Input region with clear labels and examples.
- Main action and secondary actions.
- Output region with copy/download/export where relevant.
- Validation and error feedback near the relevant field.
- Reset/clear control and confirmation for destructive actions.
- Keyboard shortcuts where discoverable.
- Optional advanced settings behind a disclosure.
- Related tools and workflow handoff.
- Accessible focus order and live announcements for results.

Tool-specific controls should not be forced into a generic template when the task genuinely needs a different layout.

---

## 2. Information architecture

### Primary navigation

- **Discover** — landing page and featured tools.
- **All tools** — searchable catalog.
- **Workflows** — reusable multi-step chains.
- **Favorites** — locally pinned tools.
- **About / Privacy** — product principles, processing model and changelog.

### Tool categories and proposed catalog

The existing live catalog must be inventoried and mapped before any feature is removed. The following is a proposed expansion, not a claim that all tools already exist.

| Category | Existing / expected foundation | Useful additions |
|---|---|---|
| Developer / Data | JSON formatter, validator, Base64, URL encode/decode, JWT decoder, regex, hash, UUID, timestamp | JSON diff, JSONPath tester, JSON Schema validator, JSON-to-TypeScript, YAML/TOML/XML converter, CSV/JSON converter, SQL formatter, HTML/CSS/JS formatter, cron parser, cURL builder, HTTP header inspector |
| API / Network | URL and encoding helpers | API request client, webhook payload viewer, HTTP status reference, IP/subnet calculator, DNS lookup, user-agent parser, TLS/certificate inspector |
| Security | password generator, JWT inspection, hashing | password strength/entropy estimator, secure random generator, CSP builder, security header analyzer, PEM/JWK inspector |
| Text / Writing | case converter, text analyzer, Markdown preview, slug generator | diff checker, word/character counter, text cleanup, HTML-to-Markdown, Markdown table generator, Unicode inspector, Lorem Ipsum, reading-time estimator |
| Design / Color | palette, contrast, gradient, shadow, radius | SVG optimizer, favicon/app-icon generator, CSS clamp calculator, type-scale generator, color-format converter, image compressor/resizer, aspect-ratio calculator, design-token exporter |
| Image / Media | QR generation/scanning where present | image metadata viewer, EXIF removal (local), image format converter, sprite/contact sheet utility |
| Date / Time | timezone and timestamp utilities | date arithmetic, epoch converter, business-day calculator, cron humanizer, meeting-time comparison |
| Productivity | unit conversion and general utilities | scratchpad, Pomodoro, checklist, clipboard snippets, local notes, file checksum |
| Math / Units | unit conversion | percentage calculator, ratio calculator, data-size calculator, scientific notation, number-base converter |

#### Tool selection criteria

Prioritize tools that:
- Solve a frequent, well-defined task.
- Can be implemented safely and reliably.
- Have a clear local-processing story.
- Fit a workflow with existing tools.
- Have a testable correctness contract.
- Do not merely duplicate a mature external service without a compelling advantage.

Do not build a huge catalog just to inflate tool count.

---

## 3. Workflow system

The workflow system is a differentiator, but should be phased.

### Initial workflow model

A workflow is a user-authored sequence of typed steps:

- Input source (paste, file, or previous step output).
- Transform step (a registered local utility).
- Validation step.
- Preview step.
- Export step.

Examples:
- JSON → format → validate schema → convert to TypeScript.
- Text → normalize whitespace → compare → export.
- Image → resize → convert format → download.
- URL → parse → inspect query parameters → encode/decode selected values.

### Safety and UX rules

- No step runs until the user starts it, unless the workflow explicitly opts into preview.
- Show each step's input/output type and whether it runs locally or remotely.
- Validate compatible input/output types before execution.
- Allow step reorder, duplicate, disable and remove.
- Provide clear failure location and retry behavior.
- Do not run arbitrary user-supplied JavaScript.
- Export/import workflow definitions as versioned JSON.
- Workflow execution should be deterministic where possible and cancellable for long operations.

---

## 4. Recommended architecture and technology choices

### 4.1 Architecture decision

**Recommended starting point: React + TypeScript + Vite as a static-first client application, with a modular tool registry and optional backend services.**

Why:
- Most utility interactions are client-side and highly interactive.
- A client application can still be deployed as static assets on GitHub Pages or a CDN.
- It avoids adding server rendering and backend operations before there is a real need.
- It gives the project a clear component and tool-module model.
- A backend can be introduced later for features that genuinely require secrets, shared state, remote integrations or server-side processing.

**Alternative:** Astro is attractive if the product becomes content-heavy and SEO-led, with a mostly static editorial front end and isolated interactive tool islands. Astro documents its server-first and islands approach; that is a valid option, but mixing Astro and React now would add architecture complexity without a demonstrated need. See [Astro islands](https://docs.astro.build/en/concepts/islands/) and [Why Astro](https://docs.astro.build/en/concepts/why-astro/).

**Do not migrate frameworks until Phase 0 establishes the current stack, maintainability and migration cost.** If the existing stack is healthy, keep it and adopt the architecture incrementally.

### 4.2 Target architecture

```text
┌───────────────────────────────────────────────────────┐
│                   Web / PWA client                    │
├───────────────────────────────────────────────────────┤
│ App shell · Router · Search · Theme · Preferences     │
├───────────────────────────────────────────────────────┤
│ Tool catalog / registry                               │
│ ├── Developer tools                                   │
│ ├── Text tools                                        │
│ ├── Design tools                                      │
│ ├── Data tools                                        │
│ └── Productivity tools                                 │
├───────────────────────────────────────────────────────┤
│ Shared tool contracts · UI primitives · Validators   │
├───────────────────────────────────────────────────────┤
│ Local execution                                       │
│ Web Workers · Web APIs · IndexedDB · File APIs        │
├────────────────────── optional ───────────────────────┤
│ Backend API                                           │
│ Auth · Remote integrations · Sync · Rate limiting    │
├───────────────────────────────────────────────────────┤
│ PostgreSQL (only for durable account/shared data)     │
│ Redis/queue (only if job/cache workload justifies it)  │
└───────────────────────────────────────────────────────┘
```

### 4.3 Frontend stack

| Concern | Recommended | Notes |
|---|---|---|
| Language | TypeScript, strict mode | Avoid `any`; define contracts |
| Framework | React | Keep if current stack is already React |
| Build | Vite | Fast development and static production build |
| Routing | React Router | Use direct, stable URLs for every tool |
| Styling | Tailwind CSS + CSS variables | Semantic tokens; avoid utility-class sprawl |
| Components | Radix UI primitives + project-owned components | Use shadcn/ui selectively as copied source, not as a design system substitute |
| Icons | Lucide | Consistent stroke and sizing |
| Motion | Motion for React | Microinteractions and page transitions |
| Complex animation | GSAP only when justified | Use sparingly; avoid making all navigation depend on animation |
| Smooth scroll | Native scroll first; Lenis only if a measured design need exists | Never hijack scroll or break accessibility |
| Forms | React Hook Form where forms become complex | Simple forms can use native React state |
| Validation | Zod | Runtime validation at boundaries |
| Server state | TanStack Query, only when APIs exist | Do not introduce for purely local state |
| Local persistence | IndexedDB via Dexie | Versioned local data and preferences |
| Small UI state | React state/context; Zustand only if cross-tree state becomes complex | Avoid premature state frameworks |
| Rich code editor | CodeMirror 6 | Use for code-oriented tools requiring editing |
| Diff view | `diff` + CodeMirror merge view or a focused diff component | Avoid a large editor bundle on every route |
| Markdown | `remark` / `rehype` pipeline with sanitization | Never render untrusted HTML unsafely |
| Dates | date-fns or Temporal when platform support is suitable | Avoid multiple overlapping date libraries |
| Color | culori or Color.js | Color-space aware operations |
| QR | maintained QR library | Validate maintenance and license |
| Image processing | Canvas / OffscreenCanvas / WebCodecs where supported | Graceful fallback |
| Workers | Web Workers; Comlink optional | Keep CPU-heavy tasks off the UI thread |
| PWA | Vite PWA plugin + Workbox | Explicit cache strategy and update UX |

### 4.4 Backend — optional, not a prerequisite

Introduce a backend only for:
- DNS/TLS lookups or external API calls where browser restrictions require a proxy.
- User accounts and cross-device synchronization.
- Shared workflows or teams.
- Server-side jobs too heavy or unsuitable for the browser.
- Securely held third-party API credentials.
- Durable product data that users explicitly expect to sync.

If justified:

| Concern | Recommendation |
|---|---|
| Runtime | Node.js LTS |
| API framework | Fastify |
| API contract | OpenAPI |
| Validation | Zod at API boundaries |
| Database | PostgreSQL |
| ORM | Drizzle ORM or Prisma; choose one |
| Authentication | Mature OIDC provider or carefully maintained session solution |
| Cache/queue | Redis only when measured need exists |
| Object storage | S3-compatible storage only if files must be stored remotely |
| Reverse proxy | Caddy or Nginx |
| Deployment | Docker Compose initially |
| Observability | structured logs, health checks, uptime monitoring; OpenTelemetry when useful |

Do not add Kubernetes, microservices, Kafka, Redis, a message broker or a complex identity platform to a small utility site without a concrete workload requiring them.

### 4.5 Hosting evolution

**Stage A — static hosting**
- GitHub Pages or another static host.
- CDN and HTTPS.
- No server required for local tools.

**Stage B — hybrid**
- Static frontend on CDN.
- Small VPS runs Fastify API in Docker.
- Caddy/Nginx handles HTTPS and reverse proxy.
- PostgreSQL added only for accounts/sync.
- Backups, firewall, updates and monitoring documented.

**Stage C — scale only when necessary**
- Separate worker process for queued jobs.
- Managed database or replicated services when availability needs justify them.
- Object storage for remote files if required.
- Load testing before horizontal scaling.

---

## 5. Tool module architecture

Every utility should be a self-contained module registered in a central catalog.

### Suggested directory structure

```text
src/
├── app/
│   ├── router/
│   ├── providers/
│   ├── layouts/
│   └── bootstrap/
├── components/
│   ├── ui/
│   ├── navigation/
│   ├── discovery/
│   └── tool-shell/
├── design-system/
│   ├── tokens/
│   ├── typography/
│   └── themes/
├── features/
│   ├── search/
│   ├── favorites/
│   ├── recents/
│   ├── workflows/
│   └── preferences/
├── tools/
│   ├── registry.ts
│   ├── developer/
│   │   ├── json-formatter/
│   │   ├── json-diff/
│   │   └── ...
│   ├── text/
│   ├── design/
│   ├── data/
│   └── productivity/
├── workers/
├── services/
│   ├── local-storage/
│   └── api/
├── hooks/
├── lib/
├── types/
└── test/
```

### Tool contract

Each tool entry should provide:
- Stable `id`.
- Display name and concise description.
- Category and tags.
- Search aliases.
- Route.
- Icon identifier.
- Component entry.
- Processing classification: `local`, `remote` or `hybrid`.
- Capability flags (file input, export, worker, offline).
- Related tool IDs.
- Version and optional deprecation metadata.

Keep tool metadata separate from the tool implementation. Lazy-load tool routes so the entire catalog does not ship in the initial JavaScript bundle.

### Data flow

- Tools receive typed input.
- Tools return typed output or a structured error.
- Workflow handoff is explicit and user-controlled.
- No global mutable input/output store.
- Do not persist raw content unless the user chooses to save it.
- Worker messages are versioned and validated.
- Cancellation and progress reporting are supported for expensive operations.

---

## 6. Motion and interaction design

Motion should communicate hierarchy, state and continuity.

### Recommended motion language

- Route transition: brief fade/translate, no long theatrical intro.
- Tool cards: subtle hover/focus treatment and a small directional cue.
- Command palette: quick opacity/scale entrance, immediate keyboard focus.
- Tool result: restrained reveal or status change.
- Workflow builder: animate connection and reorder only when it clarifies structure.
- Editorial landing page: limited scroll-linked typography or image reveals, never required to access content.

### Technical options

- CSS transitions for most interface states.
- Motion for React for component-level transitions and layout animation.
- GSAP for one or two bespoke editorial sequences if needed.
- View Transitions API where supported, with graceful fallback.
- Avoid WebGL/Three.js unless a specific concept truly needs 3D. It adds bundle, performance, battery and accessibility costs.

### Accessibility requirements

- Respect `prefers-reduced-motion`.
- Every animated interaction has a non-animated equivalent.
- No flashing, forced scroll, cursor traps or motion-dependent instructions.
- Focus remains predictable during route and dialog transitions.
- Animation never blocks copy, export or core tool use.

---

## 7. Privacy, security and trust

Privacy is a product feature, not just marketing copy.

### Data classification

| Data | Default behavior |
|---|---|
| Text pasted into local utility | Memory-only; not sent to server |
| Password generation | Browser cryptographic randomness; never transmitted |
| JWT decoding | Local decoding; prominently distinguish decoding from verification |
| File processing | Local where feasible; show any remote processing clearly |
| Favorites and preferences | Local storage / IndexedDB |
| Recent tools | Store tool IDs and timestamps, not sensitive payloads |
| Analytics | Minimal, privacy-preserving and disclosed; no sensitive input capture |
| Account synchronization | Explicit opt-in and clear retention controls |

### Security checklist

- Use `crypto.getRandomValues()` for security-sensitive random generation.
- Never claim a password is secure based only on a simplistic score.
- Clearly label legacy hashes (MD5/SHA-1) and explain their limitations.
- JWT decode is not signature validation; never imply otherwise.
- Sanitize Markdown/HTML output and prevent XSS.
- Validate file type, size and content; never trust extensions alone.
- Apply resource limits to regex and expensive transforms; guard against ReDoS.
- Do not evaluate arbitrary user-provided JavaScript on the server.
- Prevent SSRF in any URL-fetching backend; block private, loopback, link-local and metadata ranges and re-check redirects/DNS resolution.
- Rate-limit remote endpoints and set strict timeouts.
- Keep API secrets out of frontend bundles and source maps.
- Use secure cookies, CSRF protections where applicable, and safe session lifecycle.
- Apply CSP, HSTS, `X-Content-Type-Options`, frame protections and an appropriate referrer policy.
- Run dependency and secret scanning in CI.
- Document data flows and third-party requests.
- Add a privacy review to every new tool.

---

## 8. Testing and quality engineering

### Testing stack

- **Unit/integration:** Vitest + React Testing Library.
- **Browser/E2E:** Playwright.
- **Accessibility:** axe-core integration plus manual keyboard and screen-reader checks.
- **Type safety:** TypeScript strict mode.
- **Lint/format:** ESLint + Prettier.
- **Dependency/security:** Dependabot or Renovate, `npm audit`/equivalent, secret scanning.
- **Performance:** Lighthouse CI and bundle analysis.

### Test pyramid

1. Pure transformation tests for every utility.
2. Component tests for input, output, validation and errors.
3. Tool integration tests for end-to-end task behavior.
4. Playwright smoke tests for routes, navigation, responsive layouts and critical workflows.
5. Accessibility checks for all shared primitives and representative tools.
6. Performance budgets for initial route and heavy tool chunks.

### Definition of done for a tool

- Correct output for normal, boundary and malformed input.
- Clear error messages and no uncaught exceptions.
- Keyboard-accessible.
- Responsive at mobile, tablet and desktop widths.
- Correct local/remote processing disclosure.
- No accidental sensitive-data persistence.
- Unit tests and at least one integration/E2E path.
- Empty, loading, success, warning and error states.
- Documentation and related-tool links.
- Bundle impact reviewed.

### Initial performance targets

Targets are budgets to validate, not promises:
- Fast first contentful render on a mid-range mobile device.
- Keep initial JavaScript small; lazy-load heavy editors and tools.
- No layout shift from late font/image loading.
- Avoid main-thread blocking during large transformations.
- Measure Core Web Vitals in production where real-user data is available.
- Define route-level bundle budgets after the first baseline build.

---

## 9. SEO, content and discoverability

- Each tool has a unique title, description and canonical URL.
- Add structured metadata where appropriate.
- Generate sitemap and robots rules.
- Use semantic headings and useful explanatory copy.
- Tool pages should answer “what does this do?”, “what input does it accept?” and “where is processing performed?”
- Add concise examples and practical use cases.
- Avoid doorway pages or thin SEO pages generated only to target keywords.
- Use a changelog and versioned documentation.

If content and editorial pages become a major acquisition channel, reconsider Astro as a content shell with React islands. Do not introduce it before there is evidence it improves the actual product.

---

## 10. Delivery roadmap

### Phase 0 — Repository and product audit

**Goal:** establish facts before choosing migrations.

Tasks:
- Inspect repository, current framework, build system and deployment.
- Inventory all routes and existing utilities.
- Capture screenshots at desktop/tablet/mobile.
- Run the existing build, tests, lint and type checks.
- Inspect dependencies, licenses, security advisories and bundle size.
- Inspect network requests and storage behavior.
- Test current utilities with representative, malformed and boundary inputs.
- Record accessibility and performance baseline.
- Produce `AUDIT.md` with keep/refactor/replace/remove recommendations.

**Exit gate:** no stack migration approved until evidence and migration cost are documented.

### Phase 1 — Design foundation and product shell

- Finalize art direction and tokens.
- Establish typography and color system.
- Build responsive app shell and navigation.
- Build search and command palette.
- Build tool registry and route conventions.
- Build reusable tool shell and status patterns.
- Add theme support and reduced-motion behavior.

**Exit gate:** a few representative existing tools work inside the new shell without regressions.

### Phase 2 — Existing tool migration

- Migrate tools by category.
- Extract pure transformation logic from UI.
- Add schema validation and typed errors.
- Add unit and integration tests.
- Lazy-load heavy modules.
- Preserve stable URLs and existing functionality.

**Exit gate:** every existing tool is inventoried, tested and either migrated or explicitly deprecated.

### Phase 3 — Offline-first and local workspace

- Add PWA manifest and install experience.
- Define Workbox cache policy.
- Add offline status and update prompt.
- Add IndexedDB for preferences/favorites/optional saved workflows.
- Add Web Workers for CPU-heavy operations.
- Ensure sensitive input is not cached accidentally.

**Exit gate:** offline behavior is tested and documented; cache invalidation/update is reliable.

### Phase 4 — High-value tool expansion

Suggested order:
1. JSON Diff and JSON Schema Validator.
2. JSON to TypeScript and YAML/CSV conversion.
3. Text Diff and HTML-to-Markdown.
4. CSS clamp and type-scale tools.
5. SVG optimizer and local image utilities.
6. Cron parser and date arithmetic.
7. cURL builder and HTTP request workspace.
8. IP/subnet calculator and DNS lookup (backend decision required).

Each tool must pass the tool definition of done.

### Phase 5 — Workflow builder

- Define versioned workflow schema.
- Build typed step contracts.
- Build visual step editor.
- Add import/export and validation.
- Add cancellation, progress and recoverable errors.
- Add first-party workflow templates.

**Exit gate:** workflows can be imported, validated, executed and exported without arbitrary code execution.

### Phase 6 — Optional backend and VPS

Only proceed if account sync, remote integrations or server-only tools are approved.

- Write backend requirements and threat model.
- Implement Fastify API and OpenAPI contract.
- Add PostgreSQL only for durable shared/account data.
- Add authentication only if accounts are needed.
- Containerize and deploy to VPS.
- Configure firewall, TLS, reverse proxy, backups, health checks, logs and alerts.
- Add rate limiting and SSRF defenses for network tools.
- Document rollback and restore procedures.

**Exit gate:** security review, restore test, deployment rollback and operational runbook completed.

### Phase 7 — Polish and ongoing operations

- Accessibility audit.
- Browser/device regression.
- Performance budgets and bundle review.
- Security dependency review.
- User feedback and product analytics review.
- Changelog and documentation.
- Deprecation and maintenance policy.

---

## 11. Repository and agent documentation

Recommended repository-level files:

```text
AGENTS.md
README.md
CHANGELOG.md
CONTRIBUTING.md
SECURITY.md
PRIVACY.md
docs/
├── PLAN.md
├── AUDIT.md
├── ARCHITECTURE.md
├── DESIGN_SYSTEM.md
├── TOOL_CATALOG.md
├── TOOL_CONTRACT.md
├── TESTING.md
├── DEPLOYMENT.md
├── THREAT_MODEL.md
└── DEVELOPMENT_SKILLS.md
```

Keep `AGENTS.md` concise and authoritative. Put detailed plans in `docs/` so agent instructions do not become an unmaintainable wall of text.

### Suggested specialist agents

- **Product / Research:** requirements, user journeys, tool prioritization.
- **Art Director / UI Designer:** visual direction, editorial layouts, tokens and motion.
- **Frontend Architect:** module boundaries, routing, tool registry and performance.
- **Tool Engineer:** implement one utility at a time with tests.
- **Security Reviewer:** threat model, privacy and input/output safety.
- **QA / Accessibility:** regression, E2E, keyboard, screen-reader and responsive checks.
- **DevOps:** deployment, backups, monitoring and rollback.

Agents should not all edit the same files concurrently. Assign ownership by phase and use small reviewed changes.

---

## 12. Risks and decisions still open

| Decision / risk | Default recommendation |
|---|---|
| Current framework unknown | Audit first; retain if sound |
| Full rewrite temptation | Incremental migration |
| Too many tools too soon | Prioritize by use and quality |
| Over-designed utility screens | Editorial brand, functional workspace |
| Backend too early | Static-first; backend only for real requirements |
| Local data persistence risk | Metadata by default; explicit save |
| Heavy animation | CSS/Motion first; GSAP selectively |
| WebGL/3D | Avoid unless a clear user benefit |
| Analytics and privacy | Minimal, disclosed and non-invasive |
| PWA cache may retain data | Cache app shell/assets, not user payloads |
| Dependency sprawl | One library per concern unless justified |

### Decisions required after Phase 0

1. Is the current codebase worth keeping?
2. Which existing tools are correct, broken, duplicated or obsolete?
3. Which tool categories matter most to actual users?
4. Is cross-device sync a real requirement?
5. Which server-only tools justify a VPS?
6. What is the final brand palette and type pairing?
7. What browser support range is required?

---

## 13. Reference material

Use these as design and technical references; revisit official documentation before implementation because versions and APIs change.

### Art direction / editorial design

- [Awwwards — From Poster to Screen: Designing Editorial Based Websites](https://www.youtube.com/watch?v=bfGcigdhMEE) — typography, grids, color, graphic elements and art direction.
- [Awwwards — Brutalism in Web Design](https://medium.com/awwwards/brutalism-the-mind-bending-world-of-brutalist-web-design-b7b616d0f1d) — useful historical reference for unconventional composition; do not copy usability-hostile patterns.
- [Editorial New — Awwwards reference](https://www.awwwards.com/sites/editorial-new) — typography-led art direction and restrained palette.
- [Awwwards](https://www.awwwards.com/) — browse current editorial, portfolio, interaction and typography collections. Evaluate usability and performance as well as visual novelty.

### Architecture and engineering

- [Astro Islands Architecture](https://docs.astro.build/en/concepts/islands/)
- [React](https://react.dev/)
- [Vite](https://vite.dev/guide/)
- [TypeScript](https://www.typescriptlang.org/docs/)
- [Tailwind CSS](https://tailwindcss.com/docs)
- [Radix UI](https://www.radix-ui.com/primitives/docs/overview/introduction)
- [Motion](https://motion.dev/docs/react)
- [GSAP](https://gsap.com/docs/)
- [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview)
- [Dexie](https://dexie.org/docs/)
- [Vite PWA](https://vite-pwa-org.netlify.app/)
- [Playwright](https://playwright.dev/docs/intro)
- [Vitest](https://vitest.dev/guide/)
- [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/)

---

## 14. Final recommendation

Build a **fast, local-first React utility platform with an editorial identity**. Keep the expressive design on the discovery and brand surfaces; keep the tools calm, dense and precise. Establish the registry, design system, testing and privacy contracts before expanding the catalog. Keep static hosting until a specific backend requirement appears.

The most important first deliverable is not a new homepage. It is a verified repository audit and a small vertical slice: the new app shell, registry, one existing utility migrated end-to-end, tests, responsive behavior and a measured production build. That slice will prove whether the architecture and art direction work before the entire product is moved.

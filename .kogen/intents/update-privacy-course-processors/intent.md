# Update privacy page with course processors

Slug: update-privacy-course-processors
Model: not applicable — static privacy copy and build-time env gating with no state machine or multi-step protocol
Acceptance:
- .kogen/intents/update-privacy-course-processors/acceptance.feature
- features/steps/update-privacy-course-processors__privacy.js

Update `src/pages/privacy.astro` (keeping `src/layouts/Information.astro` and plain-language style, without editing `package.json`, which is protected in `.kogen/project.yaml`) so `/privacy/` (`dist/privacy/index.html` and generated `dist/privacy.md`) covers both `vibecodingforadults.com` and `course.vibecodingforadults.com` and discloses all course processors:

- Controller `Optimum Tech, LLC` and contact `almir@optimum.ba`
- `Stripe` checkout processing, including visitor `IP` and `user-agent` metadata forwarded for checkout and measurement
- Plausible analytics for both client-side page and interaction events on the public site and `server-side` purchase events
- `Mux` video streaming, `Better Auth` and `PostgreSQL` account, session and purchase storage, and `SMTP` magic-link email delivery
- X ad measurement pixels `rjojn` and `rjod3` in the always-visible privacy notice text
- `x-consent.js` and `data-x-withdraw` remaining gated on `PUBLIC_X_AD_MEASUREMENT === 'true'` (as required by `spec/steps.mjs:590`)

Default build verification commands:
- `npm run build && node -e 'const s=require("fs").readFileSync("dist/privacy.md","utf8"); for (const t of ["course.vibecodingforadults.com","Optimum Tech, LLC","almir@optimum.ba","Stripe","IP","user-agent","server-side","Mux","Better Auth","PostgreSQL","SMTP","rjojn","rjod3"]) if (!s.includes(t)) throw new Error("missing "+t)'`
- `sh spec/check.sh`

## Decisions
- Update src/pages/privacy.astro in place using src/layouts/Information.astro and plain-language prose so npm run build generates both dist/privacy/index.html and dist/privacy.md with all required disclosures (decision: D1, round 1) (constraint: Keep src/layouts/Information.astro and plain-language style) (constraint: Do not edit package.json) (evidence: src/pages/privacy.astro; src/layouts/Information.astro; scripts/build-agent-content.py; package.json; .kogen/project.yaml) (source: request)
- Place the X ad measurement pixel disclosures for rjojn and rjod3 in the always-visible privacy notice text while keeping x-consent.js and data-x-withdraw gated on PUBLIC_X_AD_MEASUREMENT === 'true' (decision: D2, round 1) (constraint: Always disclose rjojn and rjod3 in default builds) (constraint: Omit x-consent.js and data-x-withdraw unless PUBLIC_X_AD_MEASUREMENT === 'true') (evidence: src/pages/privacy.astro; src/layouts/Site.astro; public/x-consent.js; spec/steps.mjs) (source: request)
- Keep existing living specification files under spec/ unchanged because the update preserves PAGE-4 and DISC-4 while adding course processor disclosures to the privacy page (decision: D3, round 1) (constraint: Pass sh spec/check.sh unchanged) (evidence: spec/check.sh; spec/prose/01-course-pages.md; spec/prose/02-discovery-and-headers.md; spec/steps.mjs) (source: request)

## Source comparison
- Addressed problem baseline on `main` (`2abc08c7`): `src/pages/privacy.astro` covered only `vibecodingforadults.com` and `dist/privacy.md` missed `course.vibecodingforadults.com`, `Optimum Tech, LLC`, `Stripe`, `IP`, `user-agent`, `server-side`, `Mux`, `Better Auth`, `PostgreSQL`, `SMTP`, `rjojn`, `rjod3`.
- Addressed layout and outputs: keeps `src/layouts/Information.astro` and plain-language prose for `/privacy/`, generating both `dist/privacy/index.html` and `dist/privacy.md` via `npm run build`.
- Addressed controller, contact, and processors: covers `vibecodingforadults.com` and `course.vibecodingforadults.com`, names `Optimum Tech, LLC` and `almir@optimum.ba`, discloses `Stripe` checkout with visitor `IP` and `user-agent`, Plausible client-side and `server-side` purchase events, `Mux`, `Better Auth`, `PostgreSQL`, `SMTP`, and always-visible X ad measurement pixels `rjojn` and `rjod3`.
- Addressed gating and protection: keeps `x-consent.js` and `data-x-withdraw` gated on `PUBLIC_X_AD_MEASUREMENT === 'true'` per `spec/steps.mjs:590`, leaves `package.json` untouched per `.kogen/project.yaml`, and passes `sh spec/check.sh` and the default-build Markdown check.

## Tests
- Default build discloses both domains, controller, contact, Stripe checkout with IP and user-agent, Plausible server-side purchase events, Mux, Better Auth, PostgreSQL, SMTP, and always-visible X pixels rjojn and rjod3 in dist/privacy/index.html and dist/privacy.md: acceptance scenario for default build privacy outputs (scenario)
- Default build keeps src/layouts/Information.astro without Plausible, x-consent.js, or data-x-withdraw and passes the living specification: sh spec/check.sh and default build acceptance scenario (existing)
- Opt-in PUBLIC_X_AD_MEASUREMENT === 'true' build renders x-consent.js and data-x-withdraw alongside the updated privacy disclosures: acceptance scenario for opt-in privacy HTML build (scenario)

## Feasibility
- none

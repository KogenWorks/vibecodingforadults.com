# Vibe Coding for Adults specification

Behavioral specification for the public Vibe Coding for Adults website (`https://vibecodingforadults.com`), describing what the site promises to visitors, search engines, and coding agents today.

## Structure

```text
spec/
  README.md
  prose/
    01-course-pages.md            PAGE-1..PAGE-5
    02-discovery-and-headers.md   DISC-1..DISC-4
    03-agent-markdown.md          AGNT-1..AGNT-4
  features/
    01-course-pages.feature
    02-discovery-and-headers.feature
    03-agent-markdown.feature
  lib/
    gherkin.mjs
  ensure-build.mjs
  steps.mjs
  spec.test.mjs
  check.sh
```

## Running the specification

```sh
sh spec/check.sh
```

`spec/check.sh` rebuilds `dist/` when `dist/_routes.json` or `dist/index.html` is missing, or when any build input (including `package.json`) is newer than `dist/_routes.json` (`SPEC_REBUILD=1` forces a rebuild), and runs `node --test spec/spec.test.mjs` using Node's built-in test runner with no added packages. It verifies:

1. Prose requirement IDs (`**ID — Title.**`) are unique and every ID referenced in prose or this README is defined.
2. Every Gherkin scenario parses cleanly, has at least one `Then` step, carries valid `@ID` requirement tags, and covers every prose requirement.
3. Every step matches exactly one step definition in `spec/steps.mjs` and no step definition is unused.
4. Every Gherkin scenario passes against the real built `dist/` output and the real Pages middleware (`functions/_middleware.js` and `lib/agent-response.js`).

## Why there is no Quint model

This repository is a five-page static Astro site with a stateless HTTP `Accept` negotiator (`lib/agent-response.js`), a two-state client demo form, and an optional off-by-default browser consent script (`public/x-consent.js`). It has no server-side persistence, sessions, locks, or multi-step protocol whose state-space invariants require a Quint model.

## Scope limits

These offline checks cover the default production build and do not test the optional `PUBLIC_X_AD_MEASUREMENT=true` build variant, live Cloudflare DNS/TLS delivery, live `www` redirect rules managed in Cloudflare DNS, real Stripe Checkout redirection, or live Plausible/X network beacons. Browser layout and interactive DOM behavior on real viewports remain separate browser checks.

# Add Terms and refund page

Slug: add-terms-and-refund-page
Model: not applicable — static page, link, discovery, and specification additions with no stateful transitions
Acceptance:
- .kogen/intents/add-terms-and-refund-page/acceptance.feature
- features/steps/add-terms-and-refund-page__steps.js

On `KogenWorks/vibecodingforadults.com` `main` (`0d97d06`), `dist/terms/index.html` and `dist/terms.md` do not exist (404), and `src/components/SiteInformationLinks.astro`, `scripts/build-agent-content.py`, `spec/README.md`, and `spec/steps.mjs` omit `/terms/`.

Add `src/pages/terms.astro` using `src/layouts/Information.astro` with title `Terms`. Because `src/layouts/Information.astro` passes `analytics={false}`, `/terms/` loads no Plausible analytics. The page holds only the following, verbatim, with no other sentence:

```text
Seller
Optimum Tech, LLC, 1207 Delaware Ave #2578, Wilmington, DE 19806, United States

What you buy
The Vibe Coding for Adults course. A video walkthrough and written notes. Guided practice with your own coding agent. Homework you can do on your own project.

Price and access
One payment of $49 through Stripe. Your sign-in link goes to the email you use at checkout. One payment gives you access to the available lessons and future lessons as they’re released.

Refunds
All sales are final. No refunds once course access is granted.

Privacy and contact
Privacy
Questions about the course? Email me at almir@optimum.ba.
```

The five headings are `h2`; the word `Privacy` under the last heading links to `/privacy/`; the address `almir@optimum.ba` is a `mailto:` link. State no governing law, jurisdiction, liability limit, warranty, withdrawal or waiver wording, access duration, licence or sharing rule, lesson count, bundle extra or date.

`npm run build` must generate `dist/terms/index.html`, `dist/terms.md`, and `dist/agent-content/terms.md`. Add the `Terms` link to `src/components/SiteInformationLinks.astro`, and update `scripts/build-agent-content.py` to add `/terms/` to the sitemap (`dist/sitemap.xml`) and `llms.txt` (`dist/llms.txt`). Update `spec/prose/`, `spec/features/`, `spec/steps.mjs` (lines 13-15, 382-384, 672-674), and `spec/README.md` (page count, requirement and scenario counts). Spec features name no price. `sh spec/check.sh` must keep passing. Do not edit `package.json`.

## Decisions
- Use src/layouts/Information.astro for src/pages/terms.astro with title Terms and exact verbatim copy so /terms/ disables Plausible analytics automatically (decision: D1, round 1) (constraint: The page body holds only the five h2 headings and verbatim text with no extra sentence or invented legal terms) (constraint: Privacy links to /privacy/ and almir@optimum.ba uses a mailto: link) (constraint: Do not edit package.json) (evidence: src/layouts/Information.astro; src/pages/about.astro; src/pages/contact.astro; package.json) (source: request)
- Add the Terms link to src/components/SiteInformationLinks.astro and add /terms/ to scripts/build-agent-content.py so npm run build generates dist/terms/index.html, dist/terms.md, dist/agent-content/terms.md, sitemap, and llms.txt entries (decision: D2, round 1) (constraint: dist/terms.md and dist/agent-content/terms.md must match verbatim) (constraint: dist/sitemap.xml and dist/llms.txt must include https://vibecodingforadults.com/terms/) (evidence: src/components/SiteInformationLinks.astro; src/layouts/Site.astro; scripts/build-agent-content.py) (source: request)
- Update spec/prose/01-course-pages.md, spec/features/01-course-pages.feature, spec/steps.mjs, and spec/README.md to cover /terms/ in public pages, footer links, llms.txt, and a Terms requirement and scenario while keeping sh spec/check.sh passing (decision: D3, round 1) (constraint: Spec features must name no price) (constraint: spec/README.md must reflect the updated page count, requirement range, and scenario count) (evidence: spec/README.md; spec/prose/01-course-pages.md; spec/features/01-course-pages.feature; spec/steps.mjs; spec/spec.test.mjs; spec/check.sh) (source: request)

## Source comparison
- Addressed: `src/pages/terms.astro` using `src/layouts/Information.astro`, title `Terms`, five `h2` headings, verbatim copy with no other sentence, `/privacy/` link on `Privacy`, `mailto:` link on `almir@optimum.ba`, no Plausible analytics, and no invented legal/access/bundle/date terms — covered by D1 and the Terms page scenario in `.kogen/intents/add-terms-and-refund-page/acceptance.feature`.
- Addressed: `dist/terms/index.html`, `dist/terms.md`, `dist/agent-content/terms.md`, `src/components/SiteInformationLinks.astro`, and `scripts/build-agent-content.py` updating `dist/sitemap.xml` and `llms.txt` — covered by D2 and the Markdown twins and navigation/discovery scenarios.
- Addressed: `spec/prose/`, `spec/features/`, `spec/steps.mjs`, `spec/README.md`, no price in spec features, `sh spec/check.sh` passing, and `package.json` untouched — covered by D3 and the living specification scenario.
- Addressed request verification checks preserved verbatim:
  - `npm run build && node -e 'const fs=require("fs"); const h=fs.readFileSync("dist/terms/index.html","utf8"); const m=fs.readFileSync("dist/terms.md","utf8"); if (m!==fs.readFileSync("dist/agent-content/terms.md","utf8")) throw new Error("twin"); for (const t of ["All sales are final. No refunds once course access is granted.","One payment of $49 through Stripe.","Optimum Tech, LLC","1207 Delaware Ave #2578","Wilmington, DE 19806","almir@optimum.ba"]) if (!m.includes(t) || !h.includes(t)) throw new Error("missing "+t); if (/governing|jurisdiction|liabilit|warrant|withdraw|lifetime/i.test(m)) throw new Error("invented terms")'`
  - `npm run build && grep -q 'href="/terms/"' dist/index.html && grep -q 'https://vibecodingforadults.com/terms/' dist/sitemap.xml && grep -q 'https://vibecodingforadults.com/terms/' dist/llms.txt`

## Tests
- Terms page renders verbatim content, five h2 headings, privacy and mailto links, and omits Plausible analytics: update spec/prose/01-course-pages.md, spec/features/01-course-pages.feature, and spec/steps.mjs to cover the built /terms/ HTML without naming a price in spec features (scenario)
- Markdown twins, sitemap, and llms.txt include /terms/: update PUBLIC_PAGES and llms.txt checks in spec/steps.mjs so existing discovery and Markdown scenarios cover /terms/ (integration)
- Shared site information navigation includes /terms/ on every public page: update PAGE-4 in spec/prose/01-course-pages.md, spec/features/01-course-pages.feature, and spec/steps.mjs (scenario)
- Living specification documentation and traceability stay synchronized: update spec/README.md counts and run sh spec/check.sh (existing)

## Feasibility
- none

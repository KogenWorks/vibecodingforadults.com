# Correct privacy page course disclosures

Slug: correct-privacy-course-disclosures
Model: not applicable — a static copy change with no state
Acceptance:
- .kogen/intents/correct-privacy-course-disclosures/acceptance.feature
- features/steps/correct-privacy-course-disclosures__privacy.js

`src/pages/privacy.astro` on `main` misstates or omits what the course application does. Correct the page in plain first-person language, stating these facts and no others:

- The course application loads Plausible in the browser for page views on the sign-in, lesson and purchase-success pages, including engagement and scroll depth.
- Its server sends checkout start and purchase events to Plausible with the visitor's IP address and user-agent, and campaign tags when present.
- Starting checkout stores IP address, user-agent, campaign tags and ad click IDs from the link with the Stripe checkout session, for purchase measurement, whether or not X sharing was allowed.
- PostgreSQL also stores session IP address and user-agent, and sign-in rate-limit records.
- The video player sends playback analytics to Mux Data and may set a cookie.
- A sign-in link goes to the address entered; using it creates an account if none exists. After a purchase a link is sent to the address used at checkout.
- The course application runs on a server from Hetzner in the United States, which keeps access logs with IP addresses. Sign-in email is delivered through Resend. Encrypted database backups are stored with Backblaze.

Remove the statement that sign-in links go to the address associated with a purchase, and the words about checkout handling.

## Decisions
- Correct the page in plain first-person language. This needs human evaluation: no automatic step can observe it. (source: request)
- The page is corrected stating these facts and no others. That no other fact is stated needs human evaluation: no automatic step can observe it. (source: request)
- State no retention period, legal basis or user right that the page does not state today. This needs human evaluation: no automatic step can observe it. (source: request)
- Keep every other statement, including the X section, the names `rjojn` and `rjod3`, and the strings `Stripe`, `IP`, `user-agent`, `server-side`, `Mux`, `Better Auth`, `PostgreSQL` and `SMTP`. (source: request)
- The living specification under `spec/` stays unchanged. (evidence: spec/check.sh) (source: request)
- Statements that stay keep their current wording, as the acceptance table lists them. Only the sentences about server-side Plausible events, checkout metadata and the sign-in link destination are rewritten; new sentences may sit beside kept ones. (evidence: src/pages/privacy.astro) (source: request)

## Source comparison
- Every fact in the request's Need section is addressed: see the list above and the fact table in `acceptance.feature`.
- Superseded: the server sentence that names only purchase events becomes checkout start and purchase events with IP address, user-agent and campaign tags; `server-side` stays.
- Superseded: the checkout sentence about forwarding metadata becomes the statement about what is stored with the Stripe checkout session.
- Removed: the sign-in link destination "the email address associated with your purchase" and the words "checkout handling"; see One-time proofs.
- Unchanged literals: `src/pages/privacy.astro`, `main`, `rjojn`, `rjod3`, `Stripe`, `IP`, `user-agent`, `server-side`, `Mux`, `Better Auth`, `PostgreSQL`, `SMTP`.
- The request's acceptance command, unchanged: `npm run build && node -e 'const s=require("fs").readFileSync("dist/privacy.md","utf8"); for (const t of ["Hetzner","Resend","Backblaze","Mux Data","campaign"]) if (!s.includes(t)) throw new Error("missing "+t); if (s.includes("email address associated with your purchase")) throw new Error("old sentence")'`. It is the first one-time proof; its presence checks are also covered by the scenario.

## Tests
- none: copy-only change to `src/pages/privacy.astro`; no executable behavior changes and the living specification stays unchanged.

## One-time proofs
- old-sign-in-sentence: `npm run build && node -e 'const s=require("fs").readFileSync("dist/privacy.md","utf8"); for (const t of ["Hetzner","Resend","Backblaze","Mux Data","campaign"]) if (!s.includes(t)) throw new Error("missing "+t); if (s.includes("email address associated with your purchase")) throw new Error("old sentence")'`
- checkout-handling-words: `! grep -q "checkout handling" src/pages/privacy.astro`

## Feasibility
- none

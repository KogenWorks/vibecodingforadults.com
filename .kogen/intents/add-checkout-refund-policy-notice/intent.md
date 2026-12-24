# Add checkout refund policy notice

Slug: add-checkout-refund-policy-notice
Model: not applicable — static copy addition to the homepage checkout summary with no state transitions
Acceptance:
- .kogen/intents/add-checkout-refund-policy-notice/acceptance.feature
- features/steps/add-checkout-refund-policy-notice__site.js

Add a concise, plain-language no-refund notice to the course landing page (`KogenWorks/vibecodingforadults.com`, `src/pages/index.astro`) directly in `.offer-checkout .purchase-summary` below the `#bundle` Buy button: "All sales are final. No refunds once course access is granted." Use plain voice without em dashes or exclamation marks. Ensure `npm run build` reflects the notice in the generated homepage Markdown as well as `dist/index.html`. Leave the hero `.enroll .purchase-summary` unchanged so the hero layout stays uncrowded, keep both Buy forms in `.enroll` and `.offer-checkout` posting to `https://course.vibecodingforadults.com/buy` with `Buy the course for $49`, keep existing pricing copy in `.purchase-summary`, the lesson list, the interactive browser check, and `#bundle` details unchanged, and do not modify `package.json`.

## Decisions
- Add the plain-language no-refund notice "All sales are final. No refunds once course access is granted." directly inside .offer-checkout .purchase-summary below the Buy button in src/pages/index.astro without em dashes or exclamation marks (decision: D1, round 1) (constraint: Keep existing checkout form targets, pricing copy, lesson list, interactive browser check, and #bundle details unchanged) (constraint: Do not modify package.json) (evidence: src/pages/index.astro; src/styles/global.css; package.json) (source: request)
- Leave the hero .enroll .purchase-summary unchanged so the hero layout stays uncrowded while .offer-checkout .purchase-summary carries the full refund notice (decision: D2, round 1) (evidence: src/pages/index.astro; src/styles/global.css) (assumption: Confirm whether the optional short no-refund note in .enroll .purchase-summary should remain omitted to keep the hero layout uncrowded) (source: request)
- Rely on the existing npm run build pipeline (Astro build followed by scripts/build-agent-content.py) to propagate the visible .offer-checkout .purchase-summary text into the generated homepage Markdown (decision: D3, round 1) (evidence: package.json; scripts/build-agent-content.py) (source: request)

## Source comparison
- Refund notice copy and placement (`KogenWorks/vibecodingforadults.com`, `src/pages/index.astro`, `#bundle`, `.offer-checkout`, `.purchase-summary`, `.offer-checkout .purchase-summary`): Addressed in Decision D1 and Scenario 1 by placing "All sales are final. No refunds once course access is granted." visibly in `.offer-checkout .purchase-summary` directly below the Buy button without em dashes or exclamation marks.
- Optional hero note (`.enroll`, `.enroll .purchase-summary`): Addressed in Decision D2 by leaving `.enroll .purchase-summary` unchanged so the hero layout is not crowded.
- Generated Markdown representation: Addressed in Decision D3 and Scenario 2 by checking that `npm run build` outputs the no-refund notice in the generated homepage Markdown.
- Build and grep acceptance check (`npm run build`, `npm run build && grep -qi 'all sales are final' dist/index.html && grep -qi 'no refunds once course access is granted' dist/index.html`, failing on `main`): Addressed in Scenario 1 by running `npm run build` and verifying the visible no-refund text inside `.offer-checkout .purchase-summary` in `dist/index.html`.
- Unchanged checkout forms, page content, and protected file (`https://course.vibecodingforadults.com/buy`, `Buy the course for $49`, `package.json`): Addressed in Decision D1 and Scenario 1 by preserving both Buy forms, existing pricing copy, lesson list, interactive browser check, `#bundle` details, and leaving `package.json` unmodified.

## Tests
- Production site build succeeds and generates agent Markdown: configured build check runs the production build command (existing)
- Offer checkout purchase summary visibly states the no-refund notice directly below the Buy form without em dashes or exclamation marks: built homepage scenario inspects the offer checkout purchase summary markup and text (scenario)
- Generated homepage Markdown reflects the no-refund notice when rebuilt from the page: generated Markdown scenario verifies the rebuilt homepage Markdown files (scenario)
- Existing hero and bundle Buy forms, pricing copy, lesson list, interactive browser check, and bundle details remain unchanged: built homepage scenario verifies both checkout forms and preserved sections (scenario)

## Feasibility
- none

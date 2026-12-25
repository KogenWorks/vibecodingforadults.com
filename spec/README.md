# Living Specification

This directory holds the zero-dependency living behavioral specification for `vibecodingforadults.com`, executed offline with Node's built-in test runner.

## Structure

- `spec/README.md` — overview of the specification layout and modeling decision.
- `spec/prose/01-course-pages.md` — requirements `PAGE-1` through `PAGE-5` for the built public HTML pages and 404 page.
- `spec/prose/02-discovery-and-headers.md` — requirements `DISC-1` through `DISC-4` for metadata, structured data, crawl files, HTTP headers, routing exclusions, and analytics gating.
- `spec/prose/03-agent-markdown.md` — requirements `AGNT-1` through `AGNT-4` for generated Markdown twins, `llms.txt`, `Accept` negotiation, and middleware responses.
- `spec/features/01-course-pages.feature` — executable Gherkin scenarios covering `PAGE-1` through `PAGE-5`.
- `spec/features/02-discovery-and-headers.feature` — executable Gherkin scenarios covering `DISC-1` through `DISC-4`.
- `spec/features/03-agent-markdown.feature` — executable Gherkin scenarios covering `AGNT-1` through `AGNT-4`.
- `spec/check.sh` — executable entry point that ensures `dist/` is fresh and runs the specification suite.
- `spec/ensure-build.mjs` — rebuilds `dist/` when `dist/_routes.json` or `dist/index.html` is missing or older than build inputs.
- `spec/lib/gherkin.mjs` — zero-dependency Gherkin parser for feature files.
- `spec/steps.mjs` — executable step definitions backed by built `dist/` outputs and middleware imports.
- `spec/spec.test.mjs` — Node test runner suite verifying prose traceability, step coverage, and all 13 scenarios offline.

## Why there is no Quint model

There is no Quint model for this repository because `vibecodingforadults.com` is a five-page static site with stateless content negotiation and no server-side state machine or multi-step protocol.

## Running

```sh
sh spec/check.sh
```

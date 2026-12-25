# Agent-readable Markdown and content negotiation

Build-generated Markdown representations (`scripts/build-agent-content.py`) and Cloudflare Pages negotiation middleware (`functions/_middleware.js`, `lib/agent-response.js`).

**AGNT-1 — Generated Markdown twins and llms.txt.** For every public page (`/`, `/about/`, `/contact/`, `/privacy/`), the build emits identical Markdown files under `dist/agent-content/` and at root `dist/*.md`, preserving visible main content (including the no-refund policy and every built homepage lesson title on `/`), omitting `<script>`, `<style>`, `<nav>`, and `<footer>` markup and leaked text, and appending the canonical URL footer. No `404.md` is emitted. `dist/llms.txt` explains when to use the site and links `/index.md`, `/about/`, `/contact/`, `/privacy/`, and `/sitemap.xml`.

**AGNT-2 — Accept header negotiation.** `wantsMarkdown` returns true when `text/markdown` has positive quality at least as high as `text/html`, `text/*`, and `*/*`, and returns false when `text/markdown` is absent, has `q=0`, or has lower quality than HTML.

**AGNT-3 — Middleware serves negotiated Markdown and Link/Vary headers.** For `GET` and `HEAD` responses with HTML `Content-Type`, `functions/_middleware.js` adds `Vary: Accept`, `Cache-Control: private, no-cache`, and (on 200) `Link` headers for the `.md` alternate, `/llms.txt`, and `/sitemap.xml`. When Markdown is preferred, it strips `If-None-Match`, `If-Modified-Since`, `Range`, and `If-Range` downstream, serves the built `dist/agent-content/*.md` as `200 text/markdown; charset=utf-8` (with empty body on `HEAD` and without HTML `ETag`/`Content-Length`/`Content-Encoding`/`Last-Modified`), and leaves non-HTML assets and non-GET/HEAD requests untouched.

**AGNT-4 — Markdown 404 and 503 failure responses.** When a Markdown request hits an HTML 404, middleware returns `404 text/markdown; charset=utf-8` linking home, sitemap, and `llms.txt` (empty body on `HEAD`). When `ASSETS` fails or returns non-Markdown for a 200 HTML page, middleware returns `503 text/markdown; charset=utf-8` (`Representation unavailable`) instead of a false 200.

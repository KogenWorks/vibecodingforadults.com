# Agent Markdown

## AGNT-1: Generated Markdown twins, parity, cleanliness, and llms.txt
Each public page has matching root and `agent-content/` Markdown files ending with a canonical page footer. The homepage Markdown includes every lesson title from the built homepage and the no-refund policy. No Markdown file contains raw script, style, nav, or footer tags or leaked inline script, style, nav, or footer text. No `404.md` file is generated, and `llms.txt` links to the public resources and sitemap.

## AGNT-2: Accept header quality negotiation
`wantsMarkdown` prefers `text/markdown` when its quality value is positive and at least as high as `text/html`, `text/*`, and `*/*`, and returns false when HTML has a higher quality value, when Markdown has quality zero, or when Markdown is not requested.

## AGNT-3: Middleware Markdown serving, headers, HEAD, and passthrough
For `GET` requests to HTML pages that prefer `text/markdown`, the middleware returns HTTP 200 with `text/markdown; charset=utf-8`, the generated Markdown body, `Link` discovery headers, `Vary: Accept`, and `Cache-Control: private, no-cache`, while stripping downstream conditional/range headers and HTML validator headers. `HEAD` requests return the same headers with an empty body. Ordinary HTML requests receive `Vary`, `Link`, and `Cache-Control` headers, while non-`GET`/`HEAD` requests and non-HTML responses pass through unchanged.

## AGNT-4: Middleware Markdown failure responses
When a Markdown-preferring request hits a 404 HTML response, the middleware returns a 404 Markdown page with navigation links and stripped HTML validators. When the upstream HTML page returns 200 but the Markdown asset is missing or has a non-Markdown content type, the middleware returns HTTP 503 `text/markdown; charset=utf-8` rather than a false 200.

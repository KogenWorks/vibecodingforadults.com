# Discovery, headers, and privacy boundaries

Metadata, crawl surfaces, Cloudflare Pages headers, and analytics/ad-measurement gates in `dist/`.

**DISC-1 — Canonical, social, and structured metadata.** Every public page (`/`, `/about/`, `/contact/`, `/privacy/`) carries a canonical `https://vibecodingforadults.com/...` URL, Open Graph and Twitter card metadata with the social image, `<meta name="is-agentic-site-type" content="content">`, `<link rel="alternate" type="text/markdown">` pointing to its `.md` twin, and `<link rel="help" href="https://vibecodingforadults.com/llms.txt">`. The homepage embeds a JSON-LD `@graph` describing `WebPage`, `Person`, `Course` (with a positive numeric offer price and currency), `VideoObject`, and `Organization`.

**DISC-2 — Sitemap and crawler policy.** `dist/sitemap.xml` lists exactly `/`, `/about/`, `/contact/`, and `/privacy/` on `https://vibecodingforadults.com` and never lists `404.html`. `dist/robots.txt` allows crawling and points to `https://vibecodingforadults.com/sitemap.xml`.

**DISC-3 — Security, Markdown, and routing headers.** `dist/_headers` sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security`, and `Content-Security-Policy` with `frame-ancestors 'none'` and `form-action` permitting `https://course.vibecodingforadults.com/buy` and `https://checkout.stripe.com`. It also declares `text/markdown; charset=utf-8` and canonical `Link` rules for `/*.md` and `/index.md`, `X-Robots-Tag: noindex` for `/agent-content/*`, and `text/plain; charset=utf-8` for `/llms.txt`. `dist/_routes.json` excludes static assets from the Functions middleware while keeping `/*` included.

**DISC-4 — Analytics and default-off X ad measurement boundary.** Plausible initializes only on `/` when `location.hostname === 'vibecodingforadults.com'` with `formSubmissions: false`. Information pages (`/about/`, `/contact/`, `/privacy/`) and `404.html` never load Plausible. By default (`PUBLIC_X_AD_MEASUREMENT` unset), no built page loads `/x-consent.js` and `/privacy/` omits the X ad measurement section.

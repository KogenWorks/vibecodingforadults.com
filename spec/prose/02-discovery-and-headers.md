# Discovery and Headers

## DISC-1: Page metadata and homepage structured data
Every public page includes canonical, OpenGraph, Twitter, and agent discovery metadata (`is-agentic-site-type`, Markdown alternate link, and `llms.txt` help link). The homepage includes a JSON-LD `@graph` containing `WebPage`, `Person`, `Course`, `VideoObject`, and `Organization` entries, with a positive numeric `Course` offer price and currency.

## DISC-2: Sitemap and crawler policy
The built `sitemap.xml` lists all public pages without `404`, and `robots.txt` allows crawling and points to `https://vibecodingforadults.com/sitemap.xml`.

## DISC-3: Security headers, Markdown header rules, and routing exclusions
The built `_headers` file sets security headers and a `Content-Security-Policy` whose `form-action` permits `https://course.vibecodingforadults.com/buy` and `https://checkout.stripe.com`, plus Markdown MIME type, canonical `Link` rules for root `.md` files, and `X-Robots-Tag: noindex` for `/agent-content/*`. The built `_routes.json` excludes static assets and generated non-HTML files from the Pages Function.

## DISC-4: Analytics gating and default-off ad measurement
Homepage Plausible analytics is gated to the canonical apex hostname with automatic form tracking disabled. Information pages do not load Plausible. The default build omits the optional X ad-measurement script and privacy withdrawal controls.

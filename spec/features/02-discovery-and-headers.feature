Feature: Discovery, headers, and privacy boundaries
  Metadata, crawl discovery, Cloudflare Pages headers, and analytics gates.

  @DISC-1
  Scenario: Public pages expose canonical, social, and agent discovery metadata
    Given the built course site in "dist"
    Then every public page has canonical, social, and agent metadata:
      | file               | canonical                                | alternate                                    |
      | index.html         | https://vibecodingforadults.com/         | https://vibecodingforadults.com/index.md     |
      | about/index.html   | https://vibecodingforadults.com/about/   | https://vibecodingforadults.com/about.md     |
      | contact/index.html | https://vibecodingforadults.com/contact/ | https://vibecodingforadults.com/contact.md   |
      | privacy/index.html | https://vibecodingforadults.com/privacy/ | https://vibecodingforadults.com/privacy.md   |
    And the homepage JSON-LD graph includes types "WebPage,Person,Course,VideoObject,Organization" with a positive numeric Course offer price and currency

  @DISC-2
  Scenario: Sitemap and robots advertise public pages and exclude 404
    Given the built course site in "dist"
    Then "sitemap.xml" lists exactly these URLs:
      | url                                      |
      | https://vibecodingforadults.com/         |
      | https://vibecodingforadults.com/about/   |
      | https://vibecodingforadults.com/contact/ |
      | https://vibecodingforadults.com/privacy/ |
    And "robots.txt" allows crawling and names sitemap "https://vibecodingforadults.com/sitemap.xml"

  @DISC-3
  Scenario: Security, Markdown, and routing headers protect checkout and assets
    Given the built course site in "dist"
    Then "_headers" enforces security headers and checkout form-action policy
    And "_headers" declares Markdown MIME, canonical Link, noindex agent-content, and llms.txt rules
    And "_routes.json" includes "/*" and excludes static assets including "/_astro/*" and "/fonts/*"

  @DISC-4
  Scenario: Analytics stays production-apex homepage only and X consent stays off by default
    Given the built course site in "dist"
    Then the homepage gates Plausible on apex hostname "vibecodingforadults.com" with formSubmissions false
    And pages "about/index.html,contact/index.html,privacy/index.html,404.html" do not load Plausible
    And no built HTML page loads "x-consent.js" by default
    And page "privacy/index.html" omits X ad measurement controls by default

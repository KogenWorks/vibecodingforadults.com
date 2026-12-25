Feature: Discovery and headers

  @DISC-1
  Scenario: Public pages expose canonical, social, and agent metadata and homepage JSON-LD graph
    Given the built site output is loaded
    When I inspect the public pages
    Then every public page defines canonical, OpenGraph, Twitter, and agent discovery metadata
    And the homepage JSON-LD graph defines WebPage, Person, Course, VideoObject, and Organization with a positive numeric Course offer price and currency

  @DISC-2
  Scenario: Sitemap lists public pages without 404 and robots points to sitemap
    Given the built site output is loaded
    When I inspect the crawl discovery files
    Then the sitemap lists every public page and excludes 404
    And robots.txt allows crawling and declares the production sitemap URL

  @DISC-3
  Scenario: Security headers, Markdown header rules, and static route exclusions are configured
    Given the built site output is loaded
    When I inspect the deployment headers and routes configuration
    Then the deployment headers set security policies and allow checkout form actions
    And the deployment headers configure Markdown MIME types, canonical links, and noindex for agent-content
    And _routes.json excludes static assets and generated non-HTML files from the function route

  @DISC-4
  Scenario: Analytics is apex-gated on the homepage only and ad measurement stays off by default
    Given the built site output is loaded
    When I inspect the public pages
    Then homepage Plausible analytics is gated to the canonical apex hostname with automatic form tracking disabled
    And information pages do not load Plausible analytics
    And the default build omits the X ad-measurement script and privacy withdrawal controls

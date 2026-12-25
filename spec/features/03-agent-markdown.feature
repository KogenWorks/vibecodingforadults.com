Feature: Agent-readable Markdown and content negotiation
  Generated Markdown representations and Pages Functions Accept negotiation.

  @AGNT-1
  Scenario: Every public page has matching Markdown twins and llms.txt index
    Given the built course site in "dist"
    Then every public page has matching root and agent-content Markdown with canonical footer:
      | markdown   | canonical                                |
      | index.md   | https://vibecodingforadults.com/         |
      | about.md   | https://vibecodingforadults.com/about/   |
      | contact.md | https://vibecodingforadults.com/contact/ |
      | privacy.md | https://vibecodingforadults.com/privacy/ |
    And generated "index.md" matches built homepage lesson titles and includes the no-refund policy
    And generated public Markdown files omit script, style, nav, and footer markup and leaked text
    And no "404.md" file exists in dist or agent-content
    And "llms.txt" links "/index.md", "/about/", "/contact/", "/privacy/", and "/sitemap.xml"

  @AGNT-2
  Scenario: Accept negotiation chooses Markdown only when preferred or tied with HTML
    Then Accept negotiation yields:
      | accept                                   | markdown |
      | text/markdown                            | true     |
      | text/markdown, text/html                 | true     |
      | text/markdown;q=0.9, text/html;q=0.5     | true     |
      | text/markdown;q=0.5, text/html;q=0.9     | false    |
      | text/markdown;q=0, text/html             | false    |
      | text/html, application/xhtml+xml, */*    | false    |
      | */*                                      | false    |
      |                                          | false    |

  @AGNT-3
  Scenario: Middleware negotiates built Markdown, adds Link and Vary headers, and strips validators
    Given the built course site in "dist"
    When a "GET" request for "https://vibecodingforadults.com/" with Accept "text/html" hits middleware
    Then the response has status 200, Content-Type containing "text/html", Vary containing "Accept", and Cache-Control "private, no-cache"
    And the response Link header references "/index.md", "/llms.txt", and "/sitemap.xml"
    When a "GET" request for "https://vibecodingforadults.com/" with Accept "text/markdown" and conditional headers hits middleware
    Then downstream conditional headers are stripped
    And the response has status 200, Content-Type "text/markdown; charset=utf-8", and body equal to built "agent-content/index.md"
    And HTML validator headers are stripped from the Markdown response
    When a "HEAD" request for "https://vibecodingforadults.com/about/" with Accept "text/markdown" hits middleware
    Then the response has status 200, Content-Type "text/markdown; charset=utf-8", and an empty body
    When a "POST" request for "https://vibecodingforadults.com/" with Accept "text/markdown" hits middleware
    Then the response passes through unchanged with status 200 and Content-Type containing "text/html"
    When a "GET" request for "https://vibecodingforadults.com/robots.txt" with Accept "text/markdown" hits middleware for a non-HTML asset
    Then the response passes through unchanged with status 200 and Content-Type containing "text/plain"

  @AGNT-4
  Scenario: Middleware returns Markdown 404 and 503 on missing pages or missing Markdown assets
    Given the built course site in "dist"
    When a "GET" request for "https://vibecodingforadults.com/missing/" with Accept "text/markdown" hits a 404 HTML response
    Then the response has status 404, Content-Type "text/markdown; charset=utf-8", and links home, sitemap, and llms.txt
    When a "HEAD" request for "https://vibecodingforadults.com/missing/" with Accept "text/markdown" hits a 404 HTML response
    Then the response has status 404, Content-Type "text/markdown; charset=utf-8", and an empty body
    When a "GET" request for "https://vibecodingforadults.com/" with Accept "text/markdown" misses its Markdown asset
    Then the response has status 503, Content-Type "text/markdown; charset=utf-8", and mentions "Representation unavailable"

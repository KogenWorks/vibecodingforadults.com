Feature: Agent Markdown

  @AGNT-1
  Scenario: Generated Markdown twins match, stay clean, preserve homepage facts, and index in llms.txt
    Given the built site output is loaded
    When I inspect the generated Markdown outputs and llms.txt
    Then every public page has identical root and agent-content Markdown twins with a canonical page footer
    And the homepage Markdown includes every built lesson title and the no-refund policy
    And no generated Markdown file contains raw script, style, nav, or footer tags or leaked chrome text
    And no 404 Markdown file is generated
    And llms.txt links to the homepage Markdown, information pages, and sitemap

  @AGNT-2
  Scenario: Accept quality negotiation selects Markdown only when preferred or tied
    Given the agent response middleware module is loaded
    When I evaluate Accept header negotiation cases
    Then wantsMarkdown returns true only when text/markdown has positive quality at least as high as HTML and wildcards

  @AGNT-3
  Scenario: Middleware serves Markdown with discovery headers, strips validators, supports HEAD, and passes through non-HTML
    Given the built site output is loaded
    And the agent response middleware module is loaded
    When a Markdown-preferring client requests the homepage via GET and HEAD
    Then the middleware serves 200 Markdown with Link, Vary, and private no-cache headers
    And the middleware strips downstream conditional headers and upstream HTML validator headers
    And HEAD returns an empty body with the same Markdown headers
    And HTML, non-GET/HEAD, and non-HTML requests preserve their expected middleware behavior

  @AGNT-4
  Scenario: Middleware returns Markdown 404 and 503 failure responses cleanly
    Given the agent response middleware module is loaded
    When a Markdown-preferring client hits a missing page or unavailable Markdown representation
    Then a 404 HTML upstream returns a 404 Markdown page with navigation links and stripped HTML validators
    And a missing or non-Markdown asset for a 200 HTML upstream returns a 503 Markdown error response

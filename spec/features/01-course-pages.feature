Feature: Course pages

  @PAGE-1
  Scenario: Homepage exposes headline, navigation, checkout forms, and hidden checkout error
    Given the built site output is loaded
    When I inspect the built homepage HTML
    Then the homepage has a non-empty main heading
    And the header navigation links to Lessons and Sign in
    And both checkout forms post to "https://course.vibecodingforadults.com/buy" with non-empty submit labels
    And the checkout error element is present and hidden by default

  @PAGE-2
  Scenario: Offer checkout summary states payment, sign-in delivery, and no-refund terms cleanly
    Given the built site output is loaded
    When I inspect the built homepage HTML
    Then the offer checkout summary states one-time payment, email sign-in link delivery, and an all-sales-final no-refund policy
    And the offer checkout summary contains no em dash or exclamation mark

  @PAGE-3
  Scenario: Homepage includes ordered lessons, format list, browser exercise, and existing trailer media
    Given the built site output is loaded
    When I inspect the built homepage HTML
    Then the homepage lists ordered numbered lessons with titles and descriptions
    And the homepage lists the lesson format items
    And the browser exercise section contains the task form and a noscript fallback
    And every trailer video, poster, and captions asset referenced by the homepage exists and is non-empty in dist

  @PAGE-4
  Scenario: Information pages and shared footer links are present across public pages
    Given the built site output is loaded
    When I inspect the public pages
    Then the About, Contact, Privacy, and Terms pages each render a non-empty heading
    And every public page footer links to About, Contact, Privacy, Terms, the contact email, and the website source repository

  @PAGE-5
  Scenario: Missing page sets noindex and omits analytics
    Given the built site output is loaded
    When I inspect the built 404 page HTML
    Then the 404 page sets a noindex robots directive and links back to the homepage
    And the 404 page does not load Plausible analytics

  @PAGE-6
  Scenario: Terms page states seller, course scope, checkout access, no-refund policy, and contact links without analytics
    Given the built site output is loaded
    When I inspect the built Terms page HTML
    Then the Terms page renders its five sections with seller, course, payment, access, and no-refund details
    And the Terms page links to the Privacy page and contact email without loading Plausible analytics

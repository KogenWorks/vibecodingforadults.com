Feature: Course pages
  Public HTML pages built for Vibe Coding for Adults.

  @PAGE-1
  Scenario: Homepage offers checkout forms, sign-in link, and hidden checkout error
    Given the built course site in "dist"
    Then the homepage has a non-empty headline
    And the homepage navigation links "/#course" as "Lessons" and "https://course.vibecodingforadults.com/login" as "Sign in"
    And both Buy forms in ".enroll" and ".offer-checkout" post to "https://course.vibecodingforadults.com/buy" with non-empty submit labels
    And the homepage element "#checkout-error" is hidden by default

  @PAGE-2
  Scenario: Offer checkout summary states the no-refund policy plainly
    Given the built course site in "dist"
    Then the offer checkout summary states payment, email sign-in, and the no-refund policy
    And the offer checkout summary contains no em dash or exclamation mark

  @PAGE-3
  Scenario: Homepage lists ordered lessons, format, exercise, and trailer assets
    Given the built course site in "dist"
    Then the homepage lists ordered numbered lessons in ".lesson-list"
    And the homepage includes the "In each lesson" format list
    And the homepage includes the browser exercise "#lesson-example" with "#task-form" and a noscript fallback
    And every trailer video, poster, and captions file referenced by "index.html" exists non-empty in dist

  @PAGE-4
  Scenario: Information pages and shared footer publish required links
    Given the built course site in "dist"
    Then page "about/index.html" has heading "About" and links "/#course"
    And page "contact/index.html" has heading "Contact" and links "mailto:almir@optimum.ba" and "https://course.vibecodingforadults.com/login"
    And page "privacy/index.html" has heading "Privacy" and mentions "Plausible"
    And the shared footer on "index.html" links "/about/", "/contact/", "/privacy/", "mailto:almir@optimum.ba", and "https://github.com/KogenWorks/vibecodingforadults.com"

  @PAGE-5
  Scenario: Missing page renders a noindex 404 page without analytics
    Given the built course site in "dist"
    Then page "404.html" has heading "That page isn’t here." and links "/"
    And page "404.html" has robots meta "noindex"
    And page "404.html" does not load Plausible

Feature: Course processor disclosures on the privacy page

  This feature verifies that the built privacy page HTML and generated Markdown
  disclose the controller, course domain, checkout, analytics, streaming, account,
  email, and X ad measurement pixel processors while keeping X withdrawal controls
  and script loading gated on PUBLIC_X_AD_MEASUREMENT.

  Scenario: Default build discloses course processors and keeps X controls gated off
    Given update-privacy-course-processors: the default static site build completes
    When update-privacy-course-processors: I read the built privacy HTML and Markdown outputs
    Then update-privacy-course-processors: the privacy HTML and Markdown cover "vibecodingforadults.com" and "course.vibecodingforadults.com" with controller "Optimum Tech, LLC" and contact "almir@optimum.ba"
    And update-privacy-course-processors: the privacy HTML and Markdown disclose Stripe checkout with "Stripe", "IP", and "user-agent"
    And update-privacy-course-processors: the privacy HTML and Markdown disclose Plausible analytics including "Plausible" and "server-side"
    And update-privacy-course-processors: the privacy HTML and Markdown disclose course infrastructure "Mux", "Better Auth", "PostgreSQL", and "SMTP"
    And update-privacy-course-processors: the privacy HTML and Markdown always disclose X ad measurement pixels "rjojn" and "rjod3"
    And update-privacy-course-processors: the default privacy HTML uses the Information layout without Plausible, "x-consent.js", or "data-x-withdraw"

  Scenario: Opt-in X ad measurement build renders withdrawal controls alongside disclosures
    Given update-privacy-course-processors: a static site build completes with PUBLIC_X_AD_MEASUREMENT enabled in a temporary output directory
    When update-privacy-course-processors: I read the opt-in built privacy HTML output
    Then update-privacy-course-processors: the opt-in privacy HTML discloses "course.vibecodingforadults.com", "Optimum Tech, LLC", "rjojn", and "rjod3"
    And update-privacy-course-processors: the opt-in privacy HTML includes "x-consent.js" and "data-x-withdraw"

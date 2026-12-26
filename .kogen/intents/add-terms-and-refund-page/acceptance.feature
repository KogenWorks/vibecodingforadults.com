Feature: Add Terms and refund page
  This feature verifies that the static site builds the Terms page with exact verbatim copy,
  links, Markdown twins, navigation and discovery entries, no Plausible analytics on /terms/,
  and an updated living specification that passes without naming a price.

  Scenario: Terms page builds with exact verbatim text, structure, links, and no analytics
    Given add-terms-and-refund-page: the site is built with npm run build
    Then add-terms-and-refund-page: dist/terms/index.html renders title "Terms" with the five h2 headings and verbatim text only:
      """
      Seller
      Optimum Tech, LLC, 1207 Delaware Ave #2578, Wilmington, DE 19806, United States

      What you buy
      The Vibe Coding for Adults course. A video walkthrough and written notes. Guided practice with your own coding agent. Homework you can do on your own project.

      Price and access
      One payment of $49 through Stripe. Your sign-in link goes to the email you use at checkout. One payment gives you access to the available lessons and future lessons as they’re released.

      Refunds
      All sales are final. No refunds once course access is granted.

      Privacy and contact
      Privacy
      Questions about the course? Email me at almir@optimum.ba.
      """
    And add-terms-and-refund-page: the Terms page links "Privacy" to "/privacy/" and "almir@optimum.ba" via "mailto:almir@optimum.ba"
    And add-terms-and-refund-page: dist/terms/index.html loads no Plausible analytics

  Scenario: Terms Markdown twins are generated and match
    Given add-terms-and-refund-page: the site is built with npm run build
    Then add-terms-and-refund-page: dist/terms.md and dist/agent-content/terms.md exist and have identical content
    And add-terms-and-refund-page: dist/terms.md includes all required verbatim Terms details and no invented legal terms

  Scenario: Navigation, sitemap, and llms.txt include the Terms page
    Given add-terms-and-refund-page: the site is built with npm run build
    Then add-terms-and-refund-page: dist/index.html links to "/terms/" in the site information navigation
    And add-terms-and-refund-page: dist/sitemap.xml and dist/llms.txt list "https://vibecodingforadults.com/terms/"

  Scenario: Living specification covers /terms/ without naming a price and passes
    Given add-terms-and-refund-page: the site is built with npm run build
    Then add-terms-and-refund-page: spec files cover "/terms/" with updated counts and no price in spec/features/
    And add-terms-and-refund-page: sh spec/check.sh passes

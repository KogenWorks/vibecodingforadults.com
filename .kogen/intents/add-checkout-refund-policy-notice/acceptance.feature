Feature: Checkout purchase summary displays the no-refund policy
  This feature verifies that the built homepage shows the plain-language
  no-refund policy in the offer checkout purchase summary and in the
  generated homepage Markdown while keeping existing checkout forms and
  page sections unchanged.

  Scenario: Checkout purchase summary shows the no-refund policy and preserves Buy forms
    Given add-checkout-refund-policy-notice: the public site is built with npm run build
    Then add-checkout-refund-policy-notice: the offer checkout purchase summary directly below the Buy form visibly includes "All sales are final. No refunds once course access is granted."
    And add-checkout-refund-policy-notice: the offer checkout purchase summary keeps "One payment of $49 through Stripe. Your sign-in link goes to the email you use at checkout." without em dashes or exclamation marks
    And add-checkout-refund-policy-notice: both Buy forms in ".enroll" and ".offer-checkout" post to "https://course.vibecodingforadults.com/buy" with button text "Buy the course for $49"
    And add-checkout-refund-policy-notice: the built homepage preserves the hero summary, lesson list, interactive browser check, and bundle details

  Scenario: Generated homepage Markdown reflects the no-refund policy
    Given add-checkout-refund-policy-notice: the public site is built with npm run build
    Then add-checkout-refund-policy-notice: the generated homepage Markdown includes "All sales are final. No refunds once course access is granted."

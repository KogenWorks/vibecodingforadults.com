# Course Pages

## PAGE-1: Homepage headline, navigation, and checkout forms
The built homepage has a non-empty `<h1>`, main navigation links to Lessons and Sign in, two `POST` Buy forms targeting `https://course.vibecodingforadults.com/buy` with non-empty submit button labels, and a hidden `#checkout-error` status message.

## PAGE-2: Offer checkout summary and refund policy
The offer checkout summary states that purchase is a one-time payment, that the sign-in link is sent to the checkout email address, and that all sales are final with no refunds. It contains no em dash and no exclamation mark.

## PAGE-3: Curriculum, lesson format, browser exercise, and trailer media
The homepage lists ordered numbered lessons with non-empty titles and descriptions, a lesson format list, the `#lesson-example` browser exercise containing `#task-form` and a `<noscript>` fallback, and references trailer video, poster, and captions files that all exist and are non-empty in `dist/`.

## PAGE-4: Information pages and shared footer links
The About, Contact, Privacy, and Terms pages are built with non-empty `<h1>` headings, and the homepage and information pages share footer links to About, Contact, Privacy, Terms, the contact email address, and the public website source repository.

## PAGE-5: Missing page response
The built `404.html` page sets `noindex` robots metadata, displays a non-empty `<h1>` with a link back to the homepage, and does not load analytics.

## PAGE-6: Terms and refund policy page
The built Terms page renders the `Terms` main heading, the five section headings (`Seller`, `What you buy`, `Price and access`, `Refunds`, and `Privacy and contact`), the seller address, one-time Stripe checkout and sign-in link details, the all-sales-final no-refund policy, links to `/privacy/` and `mailto:almir@optimum.ba`, and omits Plausible analytics.

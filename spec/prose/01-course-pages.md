# Course pages

Public HTML pages rendered into `dist/` by `npm run build`.

**PAGE-1 — Homepage offer and checkout forms.** Built `dist/index.html` presents a non-empty `<h1>`, navigation links to `/#course` (`Lessons`) and `https://course.vibecodingforadults.com/login` (`Sign in`), two `POST` Buy forms (`.enroll` with `data-course-access="Buy Hero"` and `.offer-checkout` with `data-course-access="Buy Bundle"`) targeting `https://course.vibecodingforadults.com/buy` with non-empty submit labels, and a hidden `#checkout-error` status notice.

**PAGE-2 — Checkout purchase summary and no-refund policy.** Directly below the Buy form in `.offer-checkout`, the purchase summary states one-time payment through Stripe, sign-in link delivery to the checkout email, and the all-sales-final no-refund policy, without em dashes or exclamation marks.

**PAGE-3 — Curriculum, format, trailer, and browser exercise.** Built `dist/index.html` lists sequentially numbered lessons inside `.lesson-list`, includes the `In each lesson` format list and the `#lesson-example` browser exercise (`#task-form` and `<noscript>` fallback), and every trailer video, poster image, and English captions file referenced by `dist/index.html` exists non-empty in `dist/`.

**PAGE-4 — Information pages and shared footer.** Built `/about/`, `/contact/`, and `/privacy/` pages render their headings and essential links (`mailto:almir@optimum.ba`, sign-in link recovery on Contact, analytics/hosting disclosure on Privacy). The shared footer links About (`/about/`), Contact (`/contact/`), Privacy (`/privacy/`), Almir Sarajčić, `mailto:almir@optimum.ba`, and `https://github.com/KogenWorks/vibecodingforadults.com`.

**PAGE-5 — Real 404 page.** Built `dist/404.html` renders the missing-page message with a link back to `/`, sets `<meta name="robots" content="noindex">`, and omits analytics.

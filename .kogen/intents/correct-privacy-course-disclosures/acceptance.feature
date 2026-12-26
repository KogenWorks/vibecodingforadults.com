Feature: Privacy page course disclosures

  Scenario: The built privacy page states the course facts and keeps its other statements
    Given correct-privacy-course-disclosures: the site is built
    Then correct-privacy-course-disclosures: the built privacy page still carries each of these texts:
      | text |
      | This notice covers the public website at vibecodingforadults.com and the course application at course.vibecodingforadults.com. The data controller is Optimum Tech, LLC. If you have questions about privacy, email [almir@optimum.ba](mailto:almir@optimum.ba). |
      | ## Hosting and analytics |
      | Cloudflare Pages hosts the public website. |
      | Cloudflare receives the network information needed to deliver pages and protect the site. |
      | See the [Cloudflare privacy policy](https://www.cloudflare.com/privacypolicy/) for details. |
      | I use Plausible on vibecodingforadults.com for client-side page and interaction events, including how much of the trailer people watch, whether they start and finish the exercise, which sections they view and which Buy button they use. |
      | The practice task stays in your browser and disappears when you reload the page. |
      | The About, Contact and Privacy pages do not load Plausible analytics. |
      | The [Plausible data policy](https://plausible.io/data-policy) explains how it collects and handles analytics data. |
      | ## Checkout and payments |
      | Course purchases are processed by Stripe Checkout. |
      | Stripe processes your payment details under the [Stripe privacy policy](https://stripe.com/privacy). |
      | ## Course access, video and email |
      | On course.vibecodingforadults.com, Better Auth manages sign-in and sessions, and PostgreSQL stores your account, session and purchase records so you can access the lessons you bought. |
      | Course videos are streamed through Mux, which receives the connection and playback information needed to deliver video. |
      | See the [Mux privacy policy](https://www.mux.com/privacy) for details. |
      | Sign-in uses magic links delivered by email over SMTP |
      | ## X ad measurement and retargeting |
      | When optional X ad measurement is enabled and you follow an X ad and choose to allow sharing, this site and course.vibecodingforadults.com can share your visit, whether you start or finish the trailer or exercise, checkout start and completed purchase with X using X ad measurement pixels rjojn and rjod3. I use this to measure ads and to show course ads again on X. X receives information about your page, browser and connection, and purchase events include the amount, currency and a code for that purchase. |
      | When you opt in, the site remembers your choice and any X ad click ID in cookies for up to seven days. Measurement works in the browser you used to follow the ad, the purchase event is sent when you return from Stripe, and a separate browser record helps prevent counting the same purchase again. To turn off personalized ads on X, follow [X’s privacy instructions](https://help.x.com/en/safety-and-security/privacy-controls-for-tailored-ads). |
      | ## Email and external links |
      | When you email me, I use your email address and the details in your message to answer your question. |
      | External websites have their own privacy notices. If you have a question about privacy on vibecodingforadults.com or course.vibecodingforadults.com, email Optimum Tech, LLC at [almir@optimum.ba](mailto:almir@optimum.ba). |
      | server-side |
    And correct-privacy-course-disclosures: the wording outside those texts states the words of each fact:
      | fact              | words                                                                               |
      | browser analytics | Plausible; sign-in; lesson; success; page view; engagement; scroll depth            |
      | server events     | Plausible; checkout start; purchase; IP; user-agent; campaign                       |
      | checkout storage  | IP; user-agent; campaign; ad click ID; purchase measurement; whether or not         |
      | database records  | session; IP; user-agent; sign-in; rate-limit                                        |
      | video analytics   | video player; playback; Mux Data; cookie                                            |
      | sign-in link      | sign-in link; enter; account; purchase; checkout                                    |
      | hosting           | Hetzner; United States; access log; IP                                              |
      | email delivery    | Resend; sign-in; email                                                              |
      | backups           | Backblaze; encrypted; database; backup                                              |

# Vibe Coding for Adults

Public course home at <https://vibecodingforadults.com>.

A practical course with Almir Sarajčić for people learning to write, test and
improve their own skills, rules and workflows with coding agents. The page
presents the working curriculum, lesson format and founding beta plan.

The Buy buttons post to the course app, which opens Stripe Checkout. The Sign in
link opens the course app for returning learners. All lesson content requires
payment. Lesson targets are 10–15 minutes of video, 10 minutes of practice and
30 minutes of homework.

## Start here

- `src/pages/index.astro` — the complete public page
- `src/layouts/Site.astro` — metadata, analytics, header and footer
- `src/styles/global.css` — responsive Flow + intent typography and page layout
- `src/pages/404.astro` — actual missing-page response
- `public/` — brand assets, fonts, icons, social preview and crawler files
- [LICENSE](LICENSE) — Apache 2.0 for the website source

The Flow + intent assets are distribution copies of the identity maintained at
[optimumBA/design](https://github.com/optimumBA/design/tree/main/projects/vibe/identity).
Keep their SVG paths intact. Outfit is bundled under the SIL Open Font License
in `public/fonts/OFL.txt`.

## Work locally

Use Node.js 22 or newer, then run `npm ci` and `npm run dev`. Build the exact
static production output with `npm run build`; Cloudflare Pages publishes
`dist/`.

For the local checkout preview, run both `npm run build` and `npm run preview`
with `PUBLIC_COURSE_ORIGIN=http://localhost:3111`. This lets the preview server's
form policy match the local course app. The production headers in `dist/`
always target the public course app and Stripe.

Plausible loads only on the canonical apex hostname. Local and preview builds
must not send analytics. The canonical production hostname is the apex;
`www.vibecodingforadults.com` permanently redirects to it while preserving the
path and query string.

Optional X ad measurement is off by default. `PUBLIC_X_AD_MEASUREMENT=true` at build time enables the consent prompt for visits with an X click ID or the X paid campaign tags. Events omit the click ID when X supplies none. The paired course platform feature and privacy-page withdrawal use the same browser choice. No purchase depends on consent. The X visitor audience matches the landing URL only when the current consent explicitly allows retargeting. The browser adds `x_retarget=1` before loading X and strips it from incoming links before checking consent.

Set `PUBLIC_X_BUY_EVENT_ID` to the custom Buy Clicked event from Events Manager on pixel `rjojn` to count consented Buy submissions separately from Checkout Started. The Buy event stays off until a matching event ID is configured.

Both Buy forms emit the Plausible custom event `Course access click` on submit
plus one placement goal, `Buy Hero` or `Buy Bundle`. Use the aggregate for totals.
Automatic form tracking is off so practice submissions do not look like leads.

The first explicit demo button press records `Trailer Play Click`. Only playback
records `Trailer Started`. `Trailer Viewed` requires 50% visibility for one
second in the foreground. `Trailer Error` records a media error or a rejected
play attempt, excluding normal cancellation. These three diagnostic events
count once per page in Plausible only. Views and errors are non-interactive.

The homepage counts trailer starts, 25%, 50%, 75% and completion once per page
load. Completion requires reaching the end with at least 95% played. Exercise
start means a valid submission and completion means a successful retry. The
exercise link click is separate. Section views require half the lesson list
or bundle visible for one second in a foreground tab. Opening upcoming lessons
counts separately. Only starts and completions of the trailer and exercise
are also sent to X after opt-in, alongside existing ad funnel events. Never
send practice text. Verify these events by intercepting analytics and checkout
requests in a browser on the production hostname with consent on and off.
The matching custom-event goals belong to the private `vibecodingforadults.com`
Plausible property. This measures clicks toward paid access. A completed
purchase requires separate fulfillment evidence. Keep account identifiers and
personal data out of event properties. Goal setup/readback status is recorded
in the owning course workspace's publication receipt.

## Publication checks

Before replacing the long-lived production deployment, verify the build,
canonical and robots metadata, sitemap, social image and favicons, security
headers, the `www` redirect, a real 404, outbound links, keyboard and narrow
layouts, Plausible delivery, and live mobile/desktop performance.

## Deployment and ownership

KogenWorks owns this repository. Cloudflare account Optimum owns Pages project
`vibecodingforadults-com`, connected to `main` with `npm run build`, output
`dist`, and `NODE_VERSION=24.20.0`. A push to `main` publishes production.
Preview branch control is None: non-production branches do not deploy.
The site is unversioned: no package version, Git tags or GitHub releases.
Keep the single `Initial commit` history; amending published history requires
explicit user authorization. Issues, Projects, Wiki and pull requests are
disabled. Do not enable automated dependency PRs or security automation.
Almir owns domain renewal and the private Plausible property. The domain uses
Cloudflare DNS; retain its existing www-to-apex redirect.

Before publishing, run `npm ci` and `npm run build`, review desktop and mobile,
check all outgoing destinations, and inspect the production deployment for the
exact commit. Verify HTTPS, a real 404, metadata, assets, redirects and analytics.
If a build fails, fix the source and rebuild; never upload stale output. Roll
back through Cloudflare's prior successful deployment when available, or revert
the source and push through the same Git integration.

Review when course information, enrollment availability, brand masters or links
change. Contact: [almir@optimum.ba](mailto:almir@optimum.ba).

## Agent-readable pages

Authored Astro pages own public text; `agent-site.json` holds site identity. `npm run build` runs Astro and Python 3 `scripts/build-agent-content.py` to create page Markdown, root `.md` URLs, `llms.txt`, and sitemap entries in `dist/`. `functions/_middleware.js` serves Markdown when requested for HTML pages. Edit the sources; `dist/` is generated.

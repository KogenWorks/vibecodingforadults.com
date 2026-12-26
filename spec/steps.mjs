import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr',
]);
const RAW_TAGS = new Set(['script', 'style']);

const PUBLIC_PAGES = [
  { route: '/', htmlFile: 'index.html', mdFile: 'index.md', expectedHeading: null },
  { route: '/about/', htmlFile: 'about/index.html', mdFile: 'about.md', expectedHeading: 'About' },
  { route: '/contact/', htmlFile: 'contact/index.html', mdFile: 'contact.md', expectedHeading: 'Contact' },
  { route: '/privacy/', htmlFile: 'privacy/index.html', mdFile: 'privacy.md', expectedHeading: 'Privacy' },
  { route: '/terms/', htmlFile: 'terms/index.html', mdFile: 'terms.md', expectedHeading: 'Terms' },
];

const ORIGIN = 'https://vibecodingforadults.com';

function decodeEntities(text) {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&rsquo;/g, '’')
    .replace(/&ldquo;/g, '“')
    .replace(/&rdquo;/g, '”')
    .replace(/&mdash;/g, '—')
    .replace(/&nbsp;/g, ' ');
}

function parseAttributes(raw) {
  const attrs = {};
  let index = 0;
  const length = raw.length;
  while (index < length) {
    while (index < length && /\s/.test(raw[index])) index += 1;
    if (index >= length) break;
    const nameStart = index;
    while (index < length && !/[\s=/>]/.test(raw[index])) index += 1;
    const name = raw.slice(nameStart, index).toLowerCase();
    if (!name) {
      index += 1;
      continue;
    }
    while (index < length && /\s/.test(raw[index])) index += 1;
    if (raw[index] !== '=') {
      attrs[name] = '';
      continue;
    }
    index += 1;
    while (index < length && /\s/.test(raw[index])) index += 1;
    let value = '';
    if (raw[index] === '"' || raw[index] === "'") {
      const quote = raw[index];
      index += 1;
      const valStart = index;
      while (index < length && raw[index] !== quote) index += 1;
      value = raw.slice(valStart, index);
      if (raw[index] === quote) index += 1;
    } else {
      const valStart = index;
      while (index < length && !/[\s>]/.test(raw[index])) index += 1;
      value = raw.slice(valStart, index);
    }
    attrs[name] = decodeEntities(value);
  }
  return attrs;
}

function parseHtml(source) {
  const root = { tag: '#root', attrs: {}, children: [] };
  const stack = [root];
  let index = 0;
  const length = source.length;

  while (index < length) {
    const lt = source.indexOf('<', index);
    if (lt === -1) {
      stack[stack.length - 1].children.push(decodeEntities(source.slice(index)));
      break;
    }
    if (lt > index) {
      stack[stack.length - 1].children.push(decodeEntities(source.slice(index, lt)));
    }
    if (source.startsWith('<!--', lt)) {
      const endComment = source.indexOf('-->', lt + 4);
      index = endComment === -1 ? length : endComment + 3;
      continue;
    }
    if (source.startsWith('<!', lt)) {
      const gt = source.indexOf('>', lt + 2);
      index = gt === -1 ? length : gt + 1;
      continue;
    }
    if (source[lt + 1] === '/') {
      const gt = source.indexOf('>', lt + 2);
      const closeTag = source.slice(lt + 2, gt === -1 ? length : gt).trim().toLowerCase();
      for (let i = stack.length - 1; i > 0; i -= 1) {
        if (stack[i].tag === closeTag) {
          stack.length = i;
          break;
        }
      }
      index = gt === -1 ? length : gt + 1;
      continue;
    }

    let pos = lt + 1;
    let quote = null;
    while (pos < length) {
      const ch = source[pos];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '>') {
        break;
      }
      pos += 1;
    }
    const rawTag = source.slice(lt + 1, pos);
    const selfClosing = rawTag.trimEnd().endsWith('/');
    const cleaned = selfClosing ? rawTag.trimEnd().slice(0, -1) : rawTag;
    const spaceIndex = cleaned.search(/\s/);
    const tag = (spaceIndex === -1 ? cleaned : cleaned.slice(0, spaceIndex)).toLowerCase();
    const attrString = spaceIndex === -1 ? '' : cleaned.slice(spaceIndex + 1);
    const node = { tag, attrs: parseAttributes(attrString), children: [] };
    stack[stack.length - 1].children.push(node);
    index = pos + 1;

    if (RAW_TAGS.has(tag) && !selfClosing) {
      const closePattern = new RegExp(`</${tag}\\s*>`, 'i');
      const rest = source.slice(index);
      const match = closePattern.exec(rest);
      if (match) {
        node.children.push(rest.slice(0, match.index));
        index += match.index + match[0].length;
      } else {
        node.children.push(rest);
        index = length;
      }
      continue;
    }

    if (!selfClosing && !VOID_TAGS.has(tag)) {
      stack.push(node);
    }
  }

  return root;
}

function findAll(node, predicate, out = []) {
  if (!node || typeof node === 'string') return out;
  if (node.tag !== '#root' && predicate(node)) out.push(node);
  for (const child of node.children) {
    if (typeof child !== 'string') findAll(child, predicate, out);
  }
  return out;
}

function findOne(node, predicate) {
  if (!node || typeof node === 'string') return null;
  if (node.tag !== '#root' && predicate(node)) return node;
  for (const child of node.children) {
    if (typeof child !== 'string') {
      const found = findOne(child, predicate);
      if (found) return found;
    }
  }
  return null;
}

function hasClass(node, className) {
  return (node.attrs.class || '').split(/\s+/).includes(className);
}

function textOf(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  return node.children.map(textOf).join('');
}

function normalizedText(node) {
  return textOf(node).replace(/\s+/g, ' ').trim();
}

function parseHeadersFile(content) {
  const sections = new Map();
  let current = null;
  for (const rawLine of content.replace(/\r\n/g, '\n').split('\n')) {
    if (!rawLine.trim()) continue;
    if (!/^\s/.test(rawLine)) {
      current = rawLine.trim();
      if (!sections.has(current)) sections.set(current, []);
    } else if (current) {
      sections.get(current).push(rawLine.trim());
    }
  }
  return sections;
}

function readPage(distDir, relHtml) {
  const fullPath = path.join(distDir, relHtml);
  assert.equal(fs.existsSync(fullPath), true, `Expected built page ${relHtml} to exist`);
  const html = fs.readFileSync(fullPath, 'utf8');
  return { html, dom: parseHtml(html) };
}

export const steps = [
  {
    pattern: /^the built site output is loaded$/,
    fn: (ctx) => {
      ctx.distDir = path.join(ctx.root, 'dist');
      assert.equal(fs.existsSync(path.join(ctx.distDir, 'index.html')), true);
      assert.equal(fs.existsSync(path.join(ctx.distDir, '_routes.json')), true);
    },
  },
  {
    pattern: /^I inspect the built homepage HTML$/,
    fn: (ctx) => {
      ctx.home = readPage(ctx.distDir, 'index.html');
    },
  },
  {
    pattern: /^the homepage has a non-empty main heading$/,
    fn: (ctx) => {
      const h1 = findOne(ctx.home.dom, (node) => node.tag === 'h1');
      assert.ok(h1, 'Expected homepage <h1>');
      assert.ok(normalizedText(h1).length > 0, 'Expected non-empty homepage <h1>');
    },
  },
  {
    pattern: /^the header navigation links to Lessons and Sign in$/,
    fn: (ctx) => {
      const header = findOne(ctx.home.dom, (node) => node.tag === 'header');
      assert.ok(header, 'Expected <header> on homepage');
      const nav = findOne(header, (node) => node.tag === 'nav');
      assert.ok(nav, 'Expected <nav> inside <header>');
      const links = findAll(nav, (node) => node.tag === 'a');
      const lessons = links.find((a) => normalizedText(a) === 'Lessons');
      const signIn = links.find((a) => normalizedText(a) === 'Sign in');
      assert.ok(lessons, 'Expected Lessons navigation link');
      assert.equal(lessons.attrs.href, '/#course');
      assert.ok(signIn, 'Expected Sign in navigation link');
      assert.equal(signIn.attrs.href, 'https://course.vibecodingforadults.com/login');
    },
  },
  {
    pattern: /^both checkout forms post to "([^"]+)" with non-empty submit labels$/,
    fn: (ctx, actionUrl) => {
      const forms = findAll(
        ctx.home.dom,
        (node) => node.tag === 'form' && (node.attrs.method || '').toLowerCase() === 'post' && node.attrs.action === actionUrl,
      );
      assert.equal(forms.length, 2, `Expected 2 POST checkout forms targeting ${actionUrl}, found ${forms.length}`);
      for (const form of forms) {
        const button = findOne(form, (node) => node.tag === 'button' && (!node.attrs.type || node.attrs.type === 'submit'));
        assert.ok(button, 'Expected submit button in checkout form');
        assert.ok(normalizedText(button).length > 0, 'Expected non-empty checkout submit label');
      }
    },
  },
  {
    pattern: /^the checkout error element is present and hidden by default$/,
    fn: (ctx) => {
      const errorEl = findOne(ctx.home.dom, (node) => node.attrs.id === 'checkout-error');
      assert.ok(errorEl, 'Expected #checkout-error element');
      assert.equal('hidden' in errorEl.attrs, true, 'Expected #checkout-error to be hidden by default');
      assert.ok(normalizedText(errorEl).length > 0, 'Expected #checkout-error to have text');
    },
  },
  {
    pattern: /^the offer checkout summary states one-time payment, email sign-in link delivery, and an all-sales-final no-refund policy$/,
    fn: (ctx) => {
      const offerCheckout = findOne(ctx.home.dom, (node) => hasClass(node, 'offer-checkout'));
      assert.ok(offerCheckout, 'Expected .offer-checkout container');
      const summaryEl = findOne(offerCheckout, (node) => hasClass(node, 'purchase-summary'));
      assert.ok(summaryEl, 'Expected .purchase-summary inside .offer-checkout');
      const text = normalizedText(summaryEl);
      ctx.offerSummaryText = text;
      assert.match(text, /\bone(?:-time)?\s+payment\b/i);
      assert.match(text, /\bsign-in link\b/i);
      assert.match(text, /\bemail\b/i);
      assert.match(text, /\ball sales are final\b/i);
      assert.match(text, /\bno refunds\b/i);
    },
  },
  {
    pattern: /^the offer checkout summary contains no em dash or exclamation mark$/,
    fn: (ctx) => {
      assert.ok(ctx.offerSummaryText, 'Expected offer summary text');
      assert.equal(ctx.offerSummaryText.includes('—'), false, 'Offer summary must not contain an em dash');
      assert.equal(ctx.offerSummaryText.includes('!'), false, 'Offer summary must not contain an exclamation mark');
    },
  },
  {
    pattern: /^the homepage lists ordered numbered lessons with titles and descriptions$/,
    fn: (ctx) => {
      const list = findOne(ctx.home.dom, (node) => node.tag === 'ol' && hasClass(node, 'lesson-list'));
      assert.ok(list, 'Expected <ol class="lesson-list">');
      const items = list.children.filter((child) => typeof child !== 'string' && child.tag === 'li');
      assert.ok(items.length > 0, 'Expected at least one lesson item');
      items.forEach((item, idx) => {
        const numberEl = findOne(item, (node) => hasClass(node, 'lesson-number'));
        const headingEl = findOne(item, (node) => node.tag === 'h3');
        const descEl = findOne(item, (node) => node.tag === 'p');
        assert.ok(numberEl, `Expected lesson number on item ${idx + 1}`);
        assert.equal(normalizedText(numberEl), String(idx + 1).padStart(2, '0'));
        assert.ok(headingEl && normalizedText(headingEl).length > 0, `Expected non-empty title on lesson ${idx + 1}`);
        assert.ok(descEl && normalizedText(descEl).length > 0, `Expected non-empty description on lesson ${idx + 1}`);
      });
    },
  },
  {
    pattern: /^the homepage lists the lesson format items$/,
    fn: (ctx) => {
      const formatBox = findOne(ctx.home.dom, (node) => hasClass(node, 'lesson-format'));
      assert.ok(formatBox, 'Expected .lesson-format section');
      const list = findOne(formatBox, (node) => node.tag === 'ul');
      assert.ok(list, 'Expected <ul> inside .lesson-format');
      const items = findAll(list, (node) => node.tag === 'li');
      assert.ok(items.length >= 3, 'Expected at least 3 lesson format items');
      for (const item of items) {
        assert.ok(normalizedText(item).length > 0, 'Expected non-empty lesson format item');
      }
    },
  },
  {
    pattern: /^the browser exercise section contains the task form and a noscript fallback$/,
    fn: (ctx) => {
      const exercise = findOne(ctx.home.dom, (node) => node.attrs.id === 'lesson-example');
      assert.ok(exercise, 'Expected #lesson-example section');
      const taskForm = findOne(exercise, (node) => node.tag === 'form' && node.attrs.id === 'task-form');
      assert.ok(taskForm, 'Expected #task-form inside #lesson-example');
      const noscript = findOne(exercise, (node) => node.tag === 'noscript');
      assert.ok(noscript && normalizedText(noscript).length > 0, 'Expected non-empty <noscript> fallback');
    },
  },
  {
    pattern: /^every trailer video, poster, and captions asset referenced by the homepage exists and is non-empty in dist$/,
    fn: (ctx) => {
      const video = findOne(ctx.home.dom, (node) => node.tag === 'video');
      assert.ok(video, 'Expected <video> element on homepage');
      const track = findOne(video, (node) => node.tag === 'track' && node.attrs.kind === 'captions');
      assert.ok(track, 'Expected captions <track> inside <video>');
      const refs = [video.attrs.src, video.attrs.poster, track.attrs.src];
      for (const ref of refs) {
        assert.ok(ref && ref.startsWith('/'), `Expected root-relative trailer asset path, got ${ref}`);
        const assetPath = path.join(ctx.distDir, ref.slice(1));
        assert.equal(fs.existsSync(assetPath), true, `Expected trailer asset ${ref} in dist/`);
        assert.ok(fs.statSync(assetPath).size > 0, `Expected trailer asset ${ref} to be non-empty`);
      }
    },
  },
  {
    pattern: /^I inspect the public pages$/,
    fn: (ctx) => {
      ctx.publicPages = PUBLIC_PAGES.map((page) => ({
        ...page,
        ...readPage(ctx.distDir, page.htmlFile),
      }));
    },
  },
  {
    pattern: /^the About, Contact, Privacy, and Terms pages each render a non-empty heading$/,
    fn: (ctx) => {
      for (const page of ctx.publicPages.filter((entry) => entry.expectedHeading)) {
        const h1 = findOne(page.dom, (node) => node.tag === 'h1');
        assert.ok(h1, `Expected <h1> on ${page.route}`);
        assert.equal(normalizedText(h1), page.expectedHeading);
      }
    },
  },
  {
    pattern: /^every public page footer links to About, Contact, Privacy, Terms, the contact email, and the website source repository$/,
    fn: (ctx) => {
      const requiredHrefs = [
        '/about/',
        '/contact/',
        '/privacy/',
        '/terms/',
        'mailto:almir@optimum.ba',
        'https://github.com/KogenWorks/vibecodingforadults.com',
      ];
      for (const page of ctx.publicPages) {
        const footer = findOne(page.dom, (node) => node.tag === 'footer');
        assert.ok(footer, `Expected <footer> on ${page.route}`);
        const hrefs = new Set(findAll(footer, (node) => node.tag === 'a').map((a) => a.attrs.href));
        for (const required of requiredHrefs) {
          assert.equal(hrefs.has(required), true, `Expected footer link ${required} on ${page.route}`);
        }
      }
    },
  },
  {
    pattern: /^I inspect the built 404 page HTML$/,
    fn: (ctx) => {
      ctx.notFoundPage = readPage(ctx.distDir, '404.html');
    },
  },
  {
    pattern: /^the 404 page sets a noindex robots directive and links back to the homepage$/,
    fn: (ctx) => {
      const robots = findOne(ctx.notFoundPage.dom, (node) => node.tag === 'meta' && node.attrs.name === 'robots');
      assert.ok(robots, 'Expected robots meta tag on 404.html');
      assert.match(robots.attrs.content || '', /\bnoindex\b/i);
      const h1 = findOne(ctx.notFoundPage.dom, (node) => node.tag === 'h1');
      assert.ok(h1 && normalizedText(h1).length > 0, 'Expected non-empty <h1> on 404.html');
      const main = findOne(ctx.notFoundPage.dom, (node) => node.tag === 'main');
      assert.ok(main, 'Expected <main> on 404.html');
      const homeLink = findOne(main, (node) => node.tag === 'a' && node.attrs.href === '/');
      assert.ok(homeLink, 'Expected link back to / on 404.html');
    },
  },
  {
    pattern: /^the 404 page does not load Plausible analytics$/,
    fn: (ctx) => {
      const scripts = findAll(ctx.notFoundPage.dom, (node) => node.tag === 'script');
      for (const script of scripts) {
        assert.equal(textOf(script).includes('plausible.io'), false, '404.html must not load Plausible');
        assert.equal((script.attrs.src || '').includes('plausible.io'), false, '404.html must not load Plausible');
      }
    },
  },
  {
    pattern: /^I inspect the built Terms page HTML$/,
    fn: (ctx) => {
      ctx.termsPage = readPage(ctx.distDir, 'terms/index.html');
    },
  },
  {
    pattern: /^the Terms page renders its five sections with seller, course, payment, access, and no-refund details$/,
    fn: (ctx) => {
      const main = findOne(ctx.termsPage.dom, (node) => node.tag === 'main');
      assert.ok(main, 'Expected <main> on /terms/');
      const h1 = findOne(main, (node) => node.tag === 'h1');
      assert.ok(h1, 'Expected <h1> on /terms/');
      assert.equal(normalizedText(h1), 'Terms');
      const h2s = findAll(main, (node) => node.tag === 'h2').map((node) => normalizedText(node));
      assert.deepEqual(h2s, ['Seller', 'What you buy', 'Price and access', 'Refunds', 'Privacy and contact']);
      const body = normalizedText(main);
      for (const snippet of [
        'Optimum Tech, LLC, 1207 Delaware Ave #2578, Wilmington, DE 19806, United States',
        'The Vibe Coding for Adults course.',
        'through Stripe.',
        'Your sign-in link goes to the email you use at checkout.',
        'One payment gives you access to the available lessons and future lessons as they’re released.',
        'All sales are final. No refunds once course access is granted.',
      ]) {
        assert.equal(body.includes(snippet), true, `Expected "${snippet}" in /terms/ <main>`);
      }
    },
  },
  {
    pattern: /^the Terms page links to the Privacy page and contact email without loading Plausible analytics$/,
    fn: (ctx) => {
      const main = findOne(ctx.termsPage.dom, (node) => node.tag === 'main');
      assert.ok(main, 'Expected <main> on /terms/');
      const links = findAll(main, (node) => node.tag === 'a');
      const privacyLink = links.find((a) => normalizedText(a) === 'Privacy' && a.attrs.href === '/privacy/');
      assert.ok(privacyLink, 'Expected Privacy link to /privacy/ on /terms/');
      const emailLink = links.find((a) => normalizedText(a) === 'almir@optimum.ba' && a.attrs.href === 'mailto:almir@optimum.ba');
      assert.ok(emailLink, 'Expected mailto:almir@optimum.ba link on /terms/');
      const scripts = findAll(ctx.termsPage.dom, (node) => node.tag === 'script');
      for (const script of scripts) {
        assert.equal(textOf(script).includes('plausible.io'), false, '/terms/ must not load Plausible');
        assert.equal((script.attrs.src || '').includes('plausible.io'), false, '/terms/ must not load Plausible');
      }
    },
  },
  {
    pattern: /^every public page defines canonical, OpenGraph, Twitter, and agent discovery metadata$/,
    fn: (ctx) => {
      for (const page of ctx.publicPages) {
        const expectedCanonical = `${ORIGIN}${page.route}`;
        const canonical = findOne(page.dom, (node) => node.tag === 'link' && node.attrs.rel === 'canonical');
        assert.ok(canonical, `Missing canonical link on ${page.route}`);
        assert.equal(canonical.attrs.href, expectedCanonical);

        for (const prop of ['og:type', 'og:site_name', 'og:title', 'og:description', 'og:url', 'og:image']) {
          const meta = findOne(page.dom, (node) => node.tag === 'meta' && node.attrs.property === prop);
          assert.ok(meta && meta.attrs.content, `Missing ${prop} on ${page.route}`);
        }
        for (const name of ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image', 'is-agentic-site-type']) {
          const meta = findOne(page.dom, (node) => node.tag === 'meta' && node.attrs.name === name);
          assert.ok(meta && meta.attrs.content, `Missing ${name} on ${page.route}`);
        }
        const mdAlt = findOne(
          page.dom,
          (node) => node.tag === 'link' && node.attrs.rel === 'alternate' && node.attrs.type === 'text/markdown',
        );
        assert.ok(mdAlt && mdAlt.attrs.href === `${ORIGIN}/${page.mdFile}`, `Missing Markdown alternate link on ${page.route}`);

        const help = findOne(page.dom, (node) => node.tag === 'link' && node.attrs.rel === 'help');
        assert.ok(help && help.attrs.href === `${ORIGIN}/llms.txt`, `Missing llms.txt help link on ${page.route}`);
      }
    },
  },
  {
    pattern: /^the homepage JSON-LD graph defines WebPage, Person, Course, VideoObject, and Organization with a positive numeric Course offer price and currency$/,
    fn: (ctx) => {
      const home = ctx.publicPages.find((entry) => entry.route === '/');
      const ldScript = findOne(home.dom, (node) => node.tag === 'script' && node.attrs.type === 'application/ld+json');
      assert.ok(ldScript, 'Expected JSON-LD script on homepage');
      const payload = JSON.parse(textOf(ldScript));
      assert.equal(Array.isArray(payload['@graph']), true, 'Expected @graph array in JSON-LD');
      const types = new Set(payload['@graph'].map((entry) => entry['@type']));
      for (const requiredType of ['WebPage', 'Person', 'Course', 'VideoObject', 'Organization']) {
        assert.equal(types.has(requiredType), true, `Expected ${requiredType} in homepage JSON-LD @graph`);
      }
      const course = payload['@graph'].find((entry) => entry['@type'] === 'Course');
      assert.ok(course && course.offers, 'Expected Course offers in JSON-LD');
      const numericPrice = Number(course.offers.price);
      assert.equal(Number.isFinite(numericPrice) && numericPrice > 0, true, 'Expected positive numeric Course offer price');
      assert.match(course.offers.priceCurrency || '', /^[A-Z]{3}$/);
    },
  },
  {
    pattern: /^I inspect the crawl discovery files$/,
    fn: (ctx) => {
      ctx.sitemapXml = fs.readFileSync(path.join(ctx.distDir, 'sitemap.xml'), 'utf8');
      ctx.robotsTxt = fs.readFileSync(path.join(ctx.distDir, 'robots.txt'), 'utf8');
    },
  },
  {
    pattern: /^the sitemap lists every public page and excludes 404$/,
    fn: (ctx) => {
      const sitemapDom = parseHtml(ctx.sitemapXml);
      const locs = findAll(sitemapDom, (node) => node.tag === 'loc').map((node) => normalizedText(node));
      for (const page of PUBLIC_PAGES) {
        assert.equal(locs.includes(`${ORIGIN}${page.route}`), true, `Expected ${ORIGIN}${page.route} in sitemap.xml`);
      }
      assert.equal(locs.some((loc) => loc.includes('404')), false, 'sitemap.xml must not list 404');
    },
  },
  {
    pattern: /^robots\.txt allows crawling and declares the production sitemap URL$/,
    fn: (ctx) => {
      assert.match(ctx.robotsTxt, /^User-agent:\s*\*/m);
      assert.match(ctx.robotsTxt, /^Allow:\s*\//m);
      assert.match(ctx.robotsTxt, new RegExp(`^Sitemap:\\s*${ORIGIN}/sitemap\\.xml$`, 'm'));
    },
  },
  {
    pattern: /^I inspect the deployment headers and routes configuration$/,
    fn: (ctx) => {
      ctx.headerSections = parseHeadersFile(fs.readFileSync(path.join(ctx.distDir, '_headers'), 'utf8'));
      ctx.routes = JSON.parse(fs.readFileSync(path.join(ctx.distDir, '_routes.json'), 'utf8'));
    },
  },
  {
    pattern: /^the deployment headers set security policies and allow checkout form actions$/,
    fn: (ctx) => {
      const globalRules = ctx.headerSections.get('/*') || [];
      const hasRule = (prefix) => globalRules.some((line) => line.startsWith(prefix));
      assert.equal(hasRule('X-Content-Type-Options: nosniff'), true);
      assert.equal(hasRule('Referrer-Policy:'), true);
      assert.equal(hasRule('Permissions-Policy:'), true);
      assert.equal(hasRule('Strict-Transport-Security:'), true);
      const csp = globalRules.find((line) => line.startsWith('Content-Security-Policy:'));
      assert.ok(csp, 'Expected Content-Security-Policy header');
      const formAction = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('form-action '));
      assert.ok(formAction, 'Expected form-action directive in CSP');
      assert.equal(formAction.includes('https://course.vibecodingforadults.com/buy'), true);
      assert.equal(formAction.includes('https://checkout.stripe.com'), true);
    },
  },
  {
    pattern: /^the deployment headers configure Markdown MIME types, canonical links, and noindex for agent-content$/,
    fn: (ctx) => {
      const mdRules = ctx.headerSections.get('/*.md') || [];
      assert.equal(mdRules.includes('Content-Type: text/markdown; charset=utf-8'), true);
      assert.equal(mdRules.includes(`Link: <${ORIGIN}/:splat/>; rel="canonical"`), true);

      const indexMdRules = ctx.headerSections.get('/index.md') || [];
      assert.equal(indexMdRules.includes(`Link: <${ORIGIN}/>; rel="canonical"`), true);

      const agentContentRules = ctx.headerSections.get('/agent-content/*') || [];
      assert.equal(agentContentRules.includes('X-Robots-Tag: noindex'), true);
    },
  },
  {
    pattern: /^_routes\.json excludes static assets and generated non-HTML files from the function route$/,
    fn: (ctx) => {
      assert.equal(ctx.routes.version, 1);
      assert.equal(Array.isArray(ctx.routes.include) && ctx.routes.include.includes('/*'), true);
      assert.equal(Array.isArray(ctx.routes.exclude), true);
      for (const pattern of [
        '/_astro/*',
        '/agent-content/*',
        '/brand/*',
        '/fonts/*',
        '/*.md',
        '/*.txt',
        '/*.xml',
        '/*.js',
        '/*.css',
        '/*.png',
        '/*.svg',
        '/*.ico',
        '/*.woff2',
        '/*.json',
      ]) {
        assert.equal(ctx.routes.exclude.includes(pattern), true, `Expected ${pattern} in _routes.json exclude`);
      }
    },
  },
  {
    pattern: /^homepage Plausible analytics is gated to the canonical apex hostname with automatic form tracking disabled$/,
    fn: (ctx) => {
      const home = ctx.publicPages.find((entry) => entry.route === '/');
      const plausibleScript = findAll(home.dom, (node) => node.tag === 'script')
        .find((script) => textOf(script).includes('plausible.io'));
      assert.ok(plausibleScript, 'Expected Plausible loader script on homepage');
      const body = textOf(plausibleScript);
      assert.match(body, /location\.hostname\s*===\s*['"]vibecodingforadults\.com['"]/);
      assert.match(body, /formSubmissions\s*:\s*false/);
    },
  },
  {
    pattern: /^information pages do not load Plausible analytics$/,
    fn: (ctx) => {
      for (const page of ctx.publicPages.filter((entry) => entry.route !== '/')) {
        const scripts = findAll(page.dom, (node) => node.tag === 'script');
        for (const script of scripts) {
          assert.equal(textOf(script).includes('plausible.io'), false, `${page.route} must not load Plausible`);
          assert.equal((script.attrs.src || '').includes('plausible.io'), false, `${page.route} must not load Plausible`);
        }
      }
    },
  },
  {
    pattern: /^the default build omits the X ad-measurement script and privacy withdrawal controls$/,
    fn: (ctx) => {
      for (const page of ctx.publicPages) {
        const xScript = findOne(page.dom, (node) => node.tag === 'script' && (node.attrs.src || '').includes('x-consent.js'));
        assert.equal(xScript, null, `${page.route} must not include x-consent.js by default`);
      }
      const privacy = ctx.publicPages.find((entry) => entry.route === '/privacy/');
      const withdraw = findOne(privacy.dom, (node) => 'data-x-withdraw' in node.attrs);
      assert.equal(withdraw, null, 'Privacy page must not render X withdrawal controls by default');
    },
  },
  {
    pattern: /^I inspect the generated Markdown outputs and llms\.txt$/,
    fn: (ctx) => {
      ctx.home = readPage(ctx.distDir, 'index.html');
      ctx.llmsTxt = fs.readFileSync(path.join(ctx.distDir, 'llms.txt'), 'utf8');
      ctx.markdownPages = PUBLIC_PAGES.map((page) => {
        const rootPath = path.join(ctx.distDir, page.mdFile);
        const agentPath = path.join(ctx.distDir, 'agent-content', page.mdFile);
        return {
          ...page,
          rootExists: fs.existsSync(rootPath),
          agentExists: fs.existsSync(agentPath),
          rootContent: fs.existsSync(rootPath) ? fs.readFileSync(rootPath, 'utf8') : '',
          agentContent: fs.existsSync(agentPath) ? fs.readFileSync(agentPath, 'utf8') : '',
        };
      });
    },
  },
  {
    pattern: /^every public page has identical root and agent-content Markdown twins with a canonical page footer$/,
    fn: (ctx) => {
      for (const page of ctx.markdownPages) {
        assert.equal(page.rootExists, true, `Missing root Markdown ${page.mdFile}`);
        assert.equal(page.agentExists, true, `Missing agent-content Markdown ${page.mdFile}`);
        assert.equal(page.rootContent, page.agentContent, `Root and agent-content twins differ for ${page.mdFile}`);
        assert.equal(
          page.rootContent.trimEnd().endsWith(`Canonical page: ${ORIGIN}${page.route}`),
          true,
          `Expected canonical footer for ${page.mdFile}`,
        );
      }
    },
  },
  {
    pattern: /^the homepage Markdown includes every built lesson title and the no-refund policy$/,
    fn: (ctx) => {
      const homeMd = ctx.markdownPages.find((entry) => entry.route === '/').rootContent;
      const list = findOne(ctx.home.dom, (node) => node.tag === 'ol' && hasClass(node, 'lesson-list'));
      const titles = findAll(list, (node) => node.tag === 'h3').map((node) => normalizedText(node));
      assert.ok(titles.length > 0, 'Expected lesson titles on homepage');
      for (const title of titles) {
        assert.equal(homeMd.includes(title), true, `Expected lesson title "${title}" in index.md`);
      }
      assert.match(homeMd, /\ball sales are final\b/i);
      assert.match(homeMd, /\bno refunds\b/i);
    },
  },
  {
    pattern: /^no generated Markdown file contains raw script, style, nav, or footer tags or leaked chrome text$/,
    fn: (ctx) => {
      const forbiddenSnippets = ['window.plausible', 'IntersectionObserver', 'Website source', 'Skip to content'];
      for (const page of ctx.markdownPages) {
        assert.equal(/<(?:script|style|nav|footer)\b/i.test(page.rootContent), false, `Found raw HTML chrome tag in ${page.mdFile}`);
        for (const snippet of forbiddenSnippets) {
          assert.equal(page.rootContent.includes(snippet), false, `Found leaked chrome text "${snippet}" in ${page.mdFile}`);
        }
      }
    },
  },
  {
    pattern: /^no 404 Markdown file is generated$/,
    fn: (ctx) => {
      assert.equal(fs.existsSync(path.join(ctx.distDir, '404.md')), false);
      assert.equal(fs.existsSync(path.join(ctx.distDir, 'agent-content', '404.md')), false);
    },
  },
  {
    pattern: /^llms\.txt links to the homepage Markdown, information pages, and sitemap$/,
    fn: (ctx) => {
      for (const url of [
        `${ORIGIN}/index.md`,
        `${ORIGIN}/about/`,
        `${ORIGIN}/contact/`,
        `${ORIGIN}/privacy/`,
        `${ORIGIN}/terms/`,
        `${ORIGIN}/sitemap.xml`,
      ]) {
        assert.equal(ctx.llmsTxt.includes(url), true, `Expected ${url} in llms.txt`);
      }
    },
  },
  {
    pattern: /^the agent response middleware module is loaded$/,
    fn: async (ctx) => {
      const responseUrl = pathToFileURL(path.join(ctx.root, 'lib', 'agent-response.js')).href;
      const middlewareUrl = pathToFileURL(path.join(ctx.root, 'functions', '_middleware.js')).href;
      ctx.agentResponse = await import(responseUrl);
      ctx.middleware = await import(middlewareUrl);
    },
  },
  {
    pattern: /^I evaluate Accept header negotiation cases$/,
    fn: (ctx) => {
      ctx.negotiationCases = [
        { accept: 'text/markdown', expected: true },
        { accept: 'text/markdown, text/html;q=0.9', expected: true },
        { accept: 'text/markdown;q=0.5, text/html;q=0.5', expected: true },
        { accept: 'text/html, text/markdown;q=0.9', expected: false },
        { accept: 'text/markdown;q=0', expected: false },
        { accept: 'text/html, */*;q=0.8', expected: false },
        { accept: '', expected: false },
        { accept: undefined, expected: false },
      ];
    },
  },
  {
    pattern: /^wantsMarkdown returns true only when text\/markdown has positive quality at least as high as HTML and wildcards$/,
    fn: (ctx) => {
      for (const testCase of ctx.negotiationCases) {
        const actual = ctx.agentResponse.wantsMarkdown(testCase.accept);
        assert.equal(actual, testCase.expected, `Unexpected wantsMarkdown result for Accept=${String(testCase.accept)}`);
      }
    },
  },
  {
    pattern: /^a Markdown-preferring client requests the homepage via GET and HEAD$/,
    fn: async (ctx) => {
      const mdBody = fs.readFileSync(path.join(ctx.distDir, 'agent-content', 'index.md'), 'utf8');
      ctx.expectedHomeMd = mdBody;
      const assets = {
        fetch: async (req) => {
          const pathname = new URL(req.url).pathname;
          if (pathname === '/agent-content/index.md') {
            return new Response(mdBody, {
              status: 200,
              headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
            });
          }
          return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
        },
      };

      const makeHtmlResponse = () => new Response('<html><body><h1>Home</h1></body></html>', {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          ETag: '"html-etag"',
          'Last-Modified': 'Wed, 01 Jan 2026 00:00:00 GMT',
          'Content-Encoding': 'gzip',
          'Content-Length': '999',
        },
      });

      let capturedDownstreamHeaders = null;
      const getReq = new Request(`${ORIGIN}/`, {
        method: 'GET',
        headers: {
          Accept: 'text/markdown',
          'If-None-Match': '"abc"',
          'If-Modified-Since': 'Wed, 01 Jan 2026 00:00:00 GMT',
          Range: 'bytes=0-10',
          'If-Range': '"abc"',
        },
      });
      ctx.mdGetResponse = await ctx.middleware.onRequest({
        request: getReq,
        env: { ASSETS: assets },
        next: async (downstreamReq) => {
          capturedDownstreamHeaders = downstreamReq.headers;
          return makeHtmlResponse();
        },
      });
      ctx.mdGetBody = await ctx.mdGetResponse.text();
      ctx.capturedDownstreamHeaders = capturedDownstreamHeaders;

      const headReq = new Request(`${ORIGIN}/`, {
        method: 'HEAD',
        headers: { Accept: 'text/markdown' },
      });
      ctx.mdHeadResponse = await ctx.middleware.onRequest({
        request: headReq,
        env: { ASSETS: assets },
        next: async () => makeHtmlResponse(),
      });
      ctx.mdHeadBody = await ctx.mdHeadResponse.text();

      ctx.htmlGetResponse = await ctx.middleware.onRequest({
        request: new Request(`${ORIGIN}/`, { method: 'GET', headers: { Accept: 'text/html' } }),
        env: { ASSETS: assets },
        next: async () => makeHtmlResponse(),
      });

      ctx.postUpstream = makeHtmlResponse();
      ctx.postResponse = await ctx.middleware.onRequest({
        request: new Request(`${ORIGIN}/`, { method: 'POST', headers: { Accept: 'text/markdown' } }),
        env: { ASSETS: assets },
        next: async () => ctx.postUpstream,
      });

      ctx.nonHtmlUpstream = new Response('console.log(1);', {
        status: 200,
        headers: { 'Content-Type': 'application/javascript; charset=utf-8' },
      });
      ctx.nonHtmlResponse = await ctx.middleware.onRequest({
        request: new Request(`${ORIGIN}/x-consent.js`, { method: 'GET', headers: { Accept: 'text/markdown' } }),
        env: { ASSETS: assets },
        next: async () => ctx.nonHtmlUpstream,
      });
    },
  },
  {
    pattern: /^the middleware serves 200 Markdown with Link, Vary, and private no-cache headers$/,
    fn: (ctx) => {
      assert.equal(ctx.mdGetResponse.status, 200);
      assert.equal(ctx.mdGetResponse.headers.get('Content-Type'), 'text/markdown; charset=utf-8');
      assert.equal(ctx.mdGetBody, ctx.expectedHomeMd);
      assert.match(ctx.mdGetResponse.headers.get('Vary') || '', /\bAccept\b/i);
      assert.equal(ctx.mdGetResponse.headers.get('Cache-Control'), 'private, no-cache');
      const link = ctx.mdGetResponse.headers.get('Link') || '';
      assert.equal(link.includes(`<${ORIGIN}/index.md>; rel="alternate"; type="text/markdown"`), true);
      assert.equal(link.includes(`<${ORIGIN}/llms.txt>; rel="describedby"; type="text/plain"`), true);
      assert.equal(link.includes(`<${ORIGIN}/sitemap.xml>; rel="sitemap"; type="application/xml"`), true);
    },
  },
  {
    pattern: /^the middleware strips downstream conditional headers and upstream HTML validator headers$/,
    fn: (ctx) => {
      for (const name of ['If-None-Match', 'If-Modified-Since', 'Range', 'If-Range']) {
        assert.equal(ctx.capturedDownstreamHeaders.has(name), false, `Expected downstream ${name} to be stripped`);
      }
      for (const name of ['ETag', 'Last-Modified', 'Content-Encoding', 'Content-Length']) {
        assert.equal(ctx.mdGetResponse.headers.has(name), false, `Expected response ${name} to be stripped`);
      }
    },
  },
  {
    pattern: /^HEAD returns an empty body with the same Markdown headers$/,
    fn: (ctx) => {
      assert.equal(ctx.mdHeadResponse.status, 200);
      assert.equal(ctx.mdHeadResponse.headers.get('Content-Type'), 'text/markdown; charset=utf-8');
      assert.match(ctx.mdHeadResponse.headers.get('Vary') || '', /\bAccept\b/i);
      assert.equal(ctx.mdHeadResponse.headers.get('Cache-Control'), 'private, no-cache');
      assert.equal(Boolean(ctx.mdHeadResponse.headers.get('Link')), true);
      assert.equal(ctx.mdHeadBody, '');
    },
  },
  {
    pattern: /^HTML, non-GET\/HEAD, and non-HTML requests preserve their expected middleware behavior$/,
    fn: (ctx) => {
      assert.equal(ctx.htmlGetResponse.status, 200);
      assert.match(ctx.htmlGetResponse.headers.get('Content-Type') || '', /text\/html/);
      assert.match(ctx.htmlGetResponse.headers.get('Vary') || '', /\bAccept\b/i);
      assert.equal(ctx.htmlGetResponse.headers.get('Cache-Control'), 'private, no-cache');
      assert.equal(Boolean(ctx.htmlGetResponse.headers.get('Link')), true);
      assert.equal(ctx.postResponse, ctx.postUpstream);
      assert.equal(ctx.nonHtmlResponse, ctx.nonHtmlUpstream);
    },
  },
  {
    pattern: /^a Markdown-preferring client hits a missing page or unavailable Markdown representation$/,
    fn: async (ctx) => {
      const make404 = () => new Response('<html><body><h1>Not found</h1></body></html>', {
        status: 404,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          ETag: '"404-etag"',
          'Last-Modified': 'Wed, 01 Jan 2026 00:00:00 GMT',
        },
      });
      const make200 = () => new Response('<html><body><h1>Home</h1></body></html>', {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          ETag: '"200-etag"',
          'Last-Modified': 'Wed, 01 Jan 2026 00:00:00 GMT',
        },
      });

      ctx.notFoundGet = await ctx.middleware.onRequest({
        request: new Request(`${ORIGIN}/missing/`, { method: 'GET', headers: { Accept: 'text/markdown' } }),
        env: { ASSETS: { fetch: async () => new Response('', { status: 404 }) } },
        next: async () => make404(),
      });
      ctx.notFoundGetBody = await ctx.notFoundGet.text();

      ctx.notFoundHead = await ctx.middleware.onRequest({
        request: new Request(`${ORIGIN}/missing/`, { method: 'HEAD', headers: { Accept: 'text/markdown' } }),
        env: { ASSETS: { fetch: async () => new Response('', { status: 404 }) } },
        next: async () => make404(),
      });
      ctx.notFoundHeadBody = await ctx.notFoundHead.text();

      ctx.missingAssetGet = await ctx.middleware.onRequest({
        request: new Request(`${ORIGIN}/`, { method: 'GET', headers: { Accept: 'text/markdown' } }),
        env: { ASSETS: { fetch: async () => new Response('missing', { status: 404, headers: { 'Content-Type': 'text/plain' } }) } },
        next: async () => make200(),
      });
      ctx.missingAssetGetBody = await ctx.missingAssetGet.text();

      ctx.wrongMimeGet = await ctx.middleware.onRequest({
        request: new Request(`${ORIGIN}/`, { method: 'GET', headers: { Accept: 'text/markdown' } }),
        env: { ASSETS: { fetch: async () => new Response('<html>fallback</html>', { status: 200, headers: { 'Content-Type': 'text/html' } }) } },
        next: async () => make200(),
      });
      ctx.wrongMimeGetBody = await ctx.wrongMimeGet.text();

      ctx.missingAssetHead = await ctx.middleware.onRequest({
        request: new Request(`${ORIGIN}/`, { method: 'HEAD', headers: { Accept: 'text/markdown' } }),
        env: { ASSETS: { fetch: async () => new Response('missing', { status: 404, headers: { 'Content-Type': 'text/plain' } }) } },
        next: async () => make200(),
      });
      ctx.missingAssetHeadBody = await ctx.missingAssetHead.text();
    },
  },
  {
    pattern: /^a 404 HTML upstream returns a 404 Markdown page with navigation links and stripped HTML validators$/,
    fn: (ctx) => {
      assert.equal(ctx.notFoundGet.status, 404);
      assert.equal(ctx.notFoundGet.headers.get('Content-Type'), 'text/markdown; charset=utf-8');
      assert.equal(ctx.notFoundGetBody.includes('# Page not found'), true);
      assert.equal(ctx.notFoundGetBody.includes(`[Home](${ORIGIN}/)`), true);
      assert.equal(ctx.notFoundGetBody.includes(`[Sitemap](${ORIGIN}/sitemap.xml)`), true);
      assert.equal(ctx.notFoundGetBody.includes(`[Agent guide](${ORIGIN}/llms.txt)`), true);
      assert.equal(ctx.notFoundGet.headers.has('ETag'), false);
      assert.equal(ctx.notFoundGet.headers.has('Last-Modified'), false);
      assert.equal(ctx.notFoundHead.status, 404);
      assert.equal(ctx.notFoundHeadBody, '');
    },
  },
  {
    pattern: /^a missing or non-Markdown asset for a 200 HTML upstream returns a 503 Markdown error response$/,
    fn: (ctx) => {
      for (const [res, body] of [
        [ctx.missingAssetGet, ctx.missingAssetGetBody],
        [ctx.wrongMimeGet, ctx.wrongMimeGetBody],
      ]) {
        assert.equal(res.status, 503);
        assert.equal(res.headers.get('Content-Type'), 'text/markdown; charset=utf-8');
        assert.equal(body.includes('# Representation unavailable'), true);
        assert.equal(res.headers.has('ETag'), false);
        assert.equal(res.headers.has('Last-Modified'), false);
      }
      assert.equal(ctx.missingAssetHead.status, 503);
      assert.equal(ctx.missingAssetHeadBody, '');
    },
  },
];

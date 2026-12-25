import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tableObjects } from './lib/gherkin.mjs';
import { onRequest } from '../functions/_middleware.js';
import { wantsMarkdown } from '../lib/agent-response.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readDist = (world, rel) => fs.readFileSync(path.join(world.distDir, rel), 'utf8');
const stripTags = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

function extractBlock(html, startPattern, endPattern) {
  const start = html.search(startPattern);
  assert.notEqual(start, -1, `missing block matching ${startPattern}`);
  const tail = html.slice(start);
  const end = tail.search(endPattern);
  return end === -1 ? tail : tail.slice(0, end);
}

function walkHtml(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(full, out);
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

function extractLessons(html) {
  const listMatch = /<ol class="lesson-list"[^>]*>([\s\S]*?)<\/ol>/i.exec(html);
  assert.ok(listMatch, 'lesson-list exists');
  return [...listMatch[1].matchAll(/<li[^>]*>[\s\S]*?<span class="lesson-number"[^>]*>([^<]+)<\/span>[\s\S]*?<h3[^>]*>([\s\S]*?)<\/h3>[\s\S]*?<\/li>/gi)]
    .map((m) => ({ number: m[1].trim(), title: stripTags(m[2]) }));
}

function makeAssets(distDir, forceMiss = false) {
  return {
    async fetch(req) {
      if (forceMiss) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
      const pathname = new URL(req.url).pathname.replace(/^\/+/, '');
      const full = path.join(distDir, pathname);
      if (!fs.existsSync(full)) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
      const type = pathname.endsWith('.md') ? 'text/markdown; charset=utf-8' : 'text/plain; charset=utf-8';
      return new Response(fs.readFileSync(full, 'utf8'), { status: 200, headers: { 'Content-Type': type } });
    },
  };
}

export const steps = [
  {
    pattern: /^the built course site in "([^"]+)"$/,
    run(world, [dir]) {
      world.distDir = path.join(root, dir);
      assert.ok(fs.existsSync(path.join(world.distDir, 'index.html')), `missing ${dir}/index.html`);
    },
  },
  {
    pattern: /^the homepage has a non-empty headline$/,
    run(world) {
      const html = readDist(world, 'index.html');
      const match = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
      assert.ok(match, 'homepage has h1');
      assert.ok(stripTags(match[1]).length > 0, 'homepage h1 is non-empty');
    },
  },
  {
    pattern: /^the homepage navigation links "([^"]+)" as "([^"]+)" and "([^"]+)" as "([^"]+)"$/,
    run(world, [href1, label1, href2, label2]) {
      const html = readDist(world, 'index.html');
      const nav = /<nav[^>]*aria-label="Main navigation"[^>]*>([\s\S]*?)<\/nav>/i.exec(html);
      assert.ok(nav, 'main navigation exists');
      const links = [...nav[1].matchAll(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => [m[1], stripTags(m[2])]);
      assert.deepEqual(links, [[href1, label1], [href2, label2]]);
    },
  },
  {
    pattern: /^both Buy forms in "\.enroll" and "\.offer-checkout" post to "([^"]+)" with non-empty submit labels$/,
    run(world, [action]) {
      const html = readDist(world, 'index.html');
      const enroll = extractBlock(html, /<div class="enroll"/, /<aside class="lesson-sample"|<\/section>/);
      const offer = extractBlock(html, /<div class="offer-checkout"/, /<div class="bundle"|<\/section>/);
      for (const [name, block, marker] of [['enroll', enroll, 'Buy Hero'], ['offer-checkout', offer, 'Buy Bundle']]) {
        const form = /<form\b([^>]*)>([\s\S]*?)<\/form>/i.exec(block);
        assert.ok(form, `${name} contains Buy form`);
        assert.match(form[1], /\bmethod="post"/i, `${name} form uses POST`);
        assert.ok(form[1].includes(`action="${action}"`), `${name} form targets ${action}`);
        assert.ok(form[1].includes(`data-course-access="${marker}"`), `${name} form tracks ${marker}`);
        const button = /<button[^>]*type="submit"[^>]*>([\s\S]*?)<\/button>/i.exec(form[2]);
        assert.ok(button, `${name} form has submit button`);
        assert.ok(stripTags(button[1]).length > 0, `${name} form submit label is non-empty`);
      }
    },
  },
  {
    pattern: /^the homepage element "#checkout-error" is hidden by default$/,
    run(world) {
      const html = readDist(world, 'index.html');
      assert.match(html, /<p[^>]*id="checkout-error"[^>]*\bhidden\b/i);
    },
  },
  {
    pattern: /^the offer checkout summary states payment, email sign-in, and the no-refund policy$/,
    run(world) {
      const html = readDist(world, 'index.html');
      const offer = extractBlock(html, /<div class="offer-checkout"/, /<div class="bundle"|<\/section>/);
      const match = /<\/form>\s*<p class="purchase-summary"[^>]*>([\s\S]*?)<\/p>/i.exec(offer);
      assert.ok(match, 'purchase summary follows offer Buy form');
      world.offerSummary = stripTags(match[1]);
      assert.match(world.offerSummary, /\bone\s+payment\b/i);
      assert.match(world.offerSummary, /\bStripe\b/i);
      assert.match(world.offerSummary, /\bemail\b/i);
      assert.match(world.offerSummary, /All sales are final\.\s*No refunds/i);
    },
  },
  {
    pattern: /^the offer checkout summary contains no em dash or exclamation mark$/,
    run(world) {
      assert.ok(world.offerSummary, 'offer summary already checked');
      assert.doesNotMatch(world.offerSummary, /[—!]/);
    },
  },
  {
    pattern: /^the homepage lists ordered numbered lessons in "\.lesson-list"$/,
    run(world) {
      const lessons = extractLessons(readDist(world, 'index.html'));
      assert.ok(lessons.length > 0, 'homepage lists at least one lesson');
      lessons.forEach((lesson, idx) => {
        assert.equal(lesson.number, String(idx + 1).padStart(2, '0'), `lesson ${idx + 1} number`);
        assert.ok(lesson.title.length > 0, `lesson ${idx + 1} title`);
      });
    },
  },
  {
    pattern: /^the homepage includes the "([^"]+)" format list$/,
    run(world, [formatHeading]) {
      const html = readDist(world, 'index.html');
      const aside = /<aside class="lesson-format"[^>]*>([\s\S]*?)<\/aside>/i.exec(html);
      assert.ok(aside, 'lesson-format aside exists');
      assert.ok(aside[1].includes(formatHeading), `aside includes "${formatHeading}"`);
      const items = [...aside[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].filter((m) => stripTags(m[1]).length > 0);
      assert.ok(items.length >= 3, 'lesson format has at least 3 items');
    },
  },
  {
    pattern: /^the homepage includes the browser exercise "#lesson-example" with "#task-form" and a noscript fallback$/,
    run(world) {
      const html = readDist(world, 'index.html');
      const section = extractBlock(html, /id="lesson-example"/, /<\/aside>/);
      assert.ok(section.includes('id="task-form"'), 'exercise contains task-form');
      assert.match(section, /<noscript>[\s\S]+<\/noscript>/i, 'exercise contains noscript fallback');
    },
  },
  {
    pattern: /^every trailer video, poster, and captions file referenced by "index\.html" exists non-empty in dist$/,
    run(world) {
      const html = readDist(world, 'index.html');
      const videoMatch = /<video\b([^>]*\bclass="[^"]*\btrailer\b[^"]*"[^>]*)>([\s\S]*?)<\/video>/i.exec(html);
      assert.ok(videoMatch, 'trailer video element exists');
      const videoAttrs = videoMatch[1];
      const videoBody = videoMatch[2];
      const videoSrc = /\bsrc="([^"]+)"/i.exec(videoAttrs)?.[1];
      const posterSrc = /\bposter="([^"]+)"/i.exec(videoAttrs)?.[1];
      const captionsTrack = [...videoBody.matchAll(/<track\b([^>]*)>/gi)].find((m) => /\bkind="captions"/i.test(m[1]));
      const captionsSrc = captionsTrack ? /\bsrc="([^"]+)"/i.exec(captionsTrack[1])?.[1] : null;
      assert.ok(videoSrc && videoSrc.startsWith('/'), 'trailer video src is a local path');
      assert.ok(posterSrc && posterSrc.startsWith('/'), 'trailer poster is a local path');
      assert.ok(captionsSrc && captionsSrc.startsWith('/'), 'trailer captions track src is a local path');
      for (const ref of [videoSrc, posterSrc, captionsSrc]) {
        const rel = ref.replace(/^\/+/, '');
        const full = path.join(world.distDir, rel);
        assert.ok(fs.existsSync(full), `missing dist/${rel}`);
        assert.ok(fs.statSync(full).size > 0, `empty dist/${rel}`);
      }
    },
  },
  {
    pattern: /^page "([^"]+)" has heading "([^"]+)" and links "([^"]+)"$/,
    run(world, [file, heading, href]) {
      const html = readDist(world, file);
      const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
      assert.ok(h1, `${file} has h1`);
      assert.equal(stripTags(h1[1]), heading);
      assert.ok(html.includes(`href="${href}"`), `${file} links ${href}`);
    },
  },
  {
    pattern: /^page "([^"]+)" has heading "([^"]+)" and links "([^"]+)" and "([^"]+)"$/,
    run(world, [file, heading, href1, href2]) {
      const html = readDist(world, file);
      const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
      assert.ok(h1, `${file} has h1`);
      assert.equal(stripTags(h1[1]), heading);
      assert.ok(html.includes(`href="${href1}"`), `${file} links ${href1}`);
      assert.ok(html.includes(`href="${href2}"`), `${file} links ${href2}`);
    },
  },
  {
    pattern: /^page "([^"]+)" has heading "([^"]+)" and mentions "([^"]+)"$/,
    run(world, [file, heading, text]) {
      const html = readDist(world, file);
      const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
      assert.ok(h1, `${file} has h1`);
      assert.equal(stripTags(h1[1]), heading);
      assert.ok(html.includes(text), `${file} mentions ${text}`);
    },
  },
  {
    pattern: /^the shared footer on "([^"]+)" links "([^"]+)", "([^"]+)", "([^"]+)", "([^"]+)", and "([^"]+)"$/,
    run(world, [file, ...hrefs]) {
      const html = readDist(world, file);
      const footer = /<footer[^>]*>([\s\S]*?)<\/footer>/i.exec(html);
      assert.ok(footer, 'footer exists');
      for (const href of hrefs) {
        assert.ok(footer[1].includes(`href="${href}"`), `footer links ${href}`);
      }
    },
  },
  {
    pattern: /^page "([^"]+)" has robots meta "([^"]+)"$/,
    run(world, [file, content]) {
      const html = readDist(world, file);
      assert.ok(html.includes(`<meta name="robots" content="${content}"`), `${file} robots meta is ${content}`);
    },
  },
  {
    pattern: /^page "([^"]+)" does not load Plausible$/,
    run(world, [file]) {
      const html = readDist(world, file);
      assert.ok(!html.includes('https://plausible.io/js/'), `${file} does not load Plausible script`);
      assert.ok(!html.includes('window.plausible'), `${file} does not initialize window.plausible`);
    },
  },
  {
    pattern: /^every public page has canonical, social, and agent metadata:$/,
    run(world, _, { table }) {
      for (const { file, canonical, alternate } of tableObjects(table)) {
        const html = readDist(world, file);
        assert.ok(html.includes(`<link rel="canonical" href="${canonical}"`), `${file} canonical`);
        assert.ok(html.includes('<meta property="og:image" content="https://vibecodingforadults.com/'), `${file} og:image`);
        assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image"'), `${file} twitter:card`);
        assert.ok(html.includes('<meta name="is-agentic-site-type" content="content"'), `${file} agentic site type`);
        assert.ok(html.includes(`<link rel="alternate" type="text/markdown" href="${alternate}"`), `${file} markdown alternate`);
        assert.ok(html.includes('<link rel="help" href="https://vibecodingforadults.com/llms.txt"'), `${file} llms.txt help link`);
      }
    },
  },
  {
    pattern: /^the homepage JSON-LD graph includes types "([^"]+)" with a positive numeric Course offer price and currency$/,
    run(world, [typesList]) {
      const html = readDist(world, 'index.html');
      const match = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/i.exec(html);
      assert.ok(match, 'JSON-LD script exists');
      const data = JSON.parse(match[1]);
      const graph = data['@graph'];
      assert.ok(Array.isArray(graph), 'JSON-LD has @graph');
      const foundTypes = new Set(graph.map((node) => node['@type']));
      for (const type of typesList.split(',')) assert.ok(foundTypes.has(type), `JSON-LD has ${type}`);
      const course = graph.find((node) => node['@type'] === 'Course');
      const price = Number(course.offers?.price);
      assert.ok(Number.isFinite(price) && price > 0, `positive numeric Course offer price: ${course.offers?.price}`);
      assert.match(String(course.offers?.priceCurrency || ''), /^[A-Z]{3}$/, `ISO currency: ${course.offers?.priceCurrency}`);
    },
  },
  {
    pattern: /^"sitemap\.xml" lists exactly these URLs:$/,
    run(world, _, { table }) {
      const xml = readDist(world, 'sitemap.xml');
      const actual = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
      const expected = tableObjects(table).map((row) => row.url);
      assert.deepEqual(actual, expected);
    },
  },
  {
    pattern: /^"robots\.txt" allows crawling and names sitemap "([^"]+)"$/,
    run(world, [sitemapUrl]) {
      const txt = readDist(world, 'robots.txt');
      assert.match(txt, /^Allow:\s*\/$/m);
      assert.ok(txt.includes(`Sitemap: ${sitemapUrl}`));
    },
  },
  {
    pattern: /^"_headers" enforces security headers and checkout form-action policy$/,
    run(world) {
      const headers = readDist(world, '_headers');
      for (const token of [
        'X-Content-Type-Options: nosniff',
        'Referrer-Policy: strict-origin-when-cross-origin',
        'Permissions-Policy:',
        'Strict-Transport-Security:',
        "frame-ancestors 'none'",
        "form-action 'self' https://course.vibecodingforadults.com/buy https://checkout.stripe.com",
      ]) {
        assert.ok(headers.includes(token), `_headers includes ${token}`);
      }
    },
  },
  {
    pattern: /^"_headers" declares Markdown MIME, canonical Link, noindex agent-content, and llms\.txt rules$/,
    run(world) {
      const headers = readDist(world, '_headers');
      for (const token of [
        '/*.md\n  Content-Type: text/markdown; charset=utf-8\n  Link: <https://vibecodingforadults.com/:splat/>; rel="canonical"',
        '/index.md\n  ! Link\n  Link: <https://vibecodingforadults.com/>; rel="canonical"',
        '/agent-content/*\n  ! Link\n  X-Robots-Tag: noindex',
        '/llms.txt\n  Content-Type: text/plain; charset=utf-8',
      ]) {
        assert.ok(headers.includes(token), `_headers includes rule:\n${token}`);
      }
    },
  },
  {
    pattern: /^"_routes\.json" includes "([^"]+)" and excludes static assets including "([^"]+)" and "([^"]+)"$/,
    run(world, [inc, exc1, exc2]) {
      const routes = JSON.parse(readDist(world, '_routes.json'));
      assert.ok(routes.include.includes(inc));
      for (const exc of [exc1, exc2, '/agent-content/*', '/*.md']) {
        assert.ok(routes.exclude.includes(exc), `_routes.json excludes ${exc}`);
      }
    },
  },
  {
    pattern: /^the homepage gates Plausible on apex hostname "([^"]+)" with formSubmissions false$/,
    run(world, [hostname]) {
      const html = readDist(world, 'index.html');
      assert.ok(html.includes(`location.hostname === '${hostname}'`), 'Plausible checks apex hostname');
      assert.ok(html.includes('formSubmissions: false'), 'Plausible disables automatic formSubmissions');
      assert.ok(html.includes('https://plausible.io/js/'), 'Plausible script URL present');
    },
  },
  {
    pattern: /^pages "([^"]+)" do not load Plausible$/,
    run(world, [pagesList]) {
      for (const file of pagesList.split(',')) {
        const html = readDist(world, file);
        assert.ok(!html.includes('https://plausible.io/js/'), `${file} does not load Plausible script`);
        assert.ok(!html.includes('window.plausible'), `${file} does not initialize window.plausible`);
      }
    },
  },
  {
    pattern: /^no built HTML page loads "([^"]+)" by default$/,
    run(world, [scriptName]) {
      for (const file of walkHtml(world.distDir)) {
        const html = fs.readFileSync(file, 'utf8');
        assert.ok(!html.includes(scriptName), `${path.relative(world.distDir, file)} does not load ${scriptName}`);
      }
    },
  },
  {
    pattern: /^page "([^"]+)" omits X ad measurement controls by default$/,
    run(world, [file]) {
      const html = readDist(world, file);
      assert.ok(!html.includes('data-x-withdraw'));
      assert.ok(!html.includes('X ad measurement and retargeting'));
    },
  },
  {
    pattern: /^every public page has matching root and agent-content Markdown with canonical footer:$/,
    run(world, _, { table }) {
      for (const { markdown, canonical } of tableObjects(table)) {
        const rootMd = readDist(world, markdown);
        const agentMd = readDist(world, path.join('agent-content', markdown));
        assert.equal(rootMd, agentMd, `${markdown} matches agent-content/${markdown}`);
        assert.ok(rootMd.endsWith(`Canonical page: ${canonical}\n`), `${markdown} ends with canonical URL ${canonical}`);
      }
    },
  },
  {
    pattern: /^generated "index\.md" matches built homepage lesson titles and includes the no-refund policy$/,
    run(world) {
      const lessons = extractLessons(readDist(world, 'index.html'));
      assert.ok(lessons.length > 0, 'homepage lists at least one lesson');
      const md = readDist(world, 'index.md');
      assert.match(md, /All sales are final\.\s*No refunds/i, 'index.md includes no-refund policy');
      for (const { title } of lessons) {
        assert.ok(md.includes(title), `index.md includes lesson "${title}"`);
      }
    },
  },
  {
    pattern: /^generated public Markdown files omit script, style, nav, and footer markup and leaked text$/,
    run(world) {
      for (const file of ['index.md', 'about.md', 'contact.md', 'privacy.md']) {
        const md = readDist(world, file);
        assert.doesNotMatch(md, /<(script|style|nav|footer)\b/i, `${file} omits raw markup`);
        assert.doesNotMatch(md, /\b(addEventListener|IntersectionObserver|window\.plausible)\b|Skip to content|Website source|\bfont-family\s*:/, `${file} omits leaked script, style, nav, or footer text`);
      }
    },
  },
  {
    pattern: /^no "404\.md" file exists in dist or agent-content$/,
    run(world) {
      assert.equal(fs.existsSync(path.join(world.distDir, '404.md')), false);
      assert.equal(fs.existsSync(path.join(world.distDir, 'agent-content', '404.md')), false);
    },
  },
  {
    pattern: /^"llms\.txt" links "([^"]+)", "([^"]+)", "([^"]+)", "([^"]+)", and "([^"]+)"$/,
    run(world, paths) {
      const txt = readDist(world, 'llms.txt');
      for (const p of paths) assert.ok(txt.includes(p), `llms.txt includes ${p}`);
    },
  },
  {
    pattern: /^Accept negotiation yields:$/,
    run(_world, _, { table }) {
      for (const { accept, markdown } of tableObjects(table)) {
        assert.equal(wantsMarkdown(accept), markdown === 'true', `wantsMarkdown(${JSON.stringify(accept)})`);
      }
    },
  },
  {
    pattern: /^a "(GET|HEAD|POST)" request for "([^"]+)" with Accept "([^"]+)" hits middleware$/,
    async run(world, [method, url, accept]) {
      const request = new Request(url, { method, headers: { Accept: accept } });
      world.downstreamHeaders = null;
      world.response = await onRequest({
        request,
        async next(downstream) {
          world.downstreamHeaders = downstream.headers;
          return new Response('<html><body>ok</body></html>', {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8', ETag: '"html-1"', 'Content-Length': '28' },
          });
        },
        env: { ASSETS: makeAssets(world.distDir) },
      });
      world.body = await world.response.text();
    },
  },
  {
    pattern: /^a "(GET|HEAD)" request for "([^"]+)" with Accept "([^"]+)" and conditional headers hits middleware$/,
    async run(world, [method, url, accept]) {
      const request = new Request(url, {
        method,
        headers: {
          Accept: accept,
          'If-None-Match': '"abc"',
          'If-Modified-Since': 'Wed, 21 Oct 2026 07:28:00 GMT',
          Range: 'bytes=0-10',
          'If-Range': '"abc"',
        },
      });
      world.downstreamHeaders = null;
      world.response = await onRequest({
        request,
        async next(downstream) {
          world.downstreamHeaders = downstream.headers;
          return new Response('<html><body>ok</body></html>', {
            status: 200,
            headers: {
              'Content-Type': 'text/html; charset=utf-8',
              ETag: '"html-1"',
              'Content-Length': '28',
              'Content-Encoding': 'gzip',
              'Last-Modified': 'Wed, 21 Oct 2026 07:28:00 GMT',
            },
          });
        },
        env: { ASSETS: makeAssets(world.distDir) },
      });
      world.body = await world.response.text();
    },
  },
  {
    pattern: /^a "GET" request for "([^"]+)" with Accept "([^"]+)" hits middleware for a non-HTML asset$/,
    async run(world, [url, accept]) {
      const request = new Request(url, { method: 'GET', headers: { Accept: accept } });
      world.response = await onRequest({
        request,
        async next() {
          return new Response('User-agent: *\n', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
        },
        env: { ASSETS: makeAssets(world.distDir) },
      });
      world.body = await world.response.text();
    },
  },
  {
    pattern: /^a "(GET|HEAD)" request for "([^"]+)" with Accept "([^"]+)" hits a 404 HTML response$/,
    async run(world, [method, url, accept]) {
      const request = new Request(url, { method, headers: { Accept: accept } });
      world.response = await onRequest({
        request,
        async next() {
          return new Response('<html><body>404</body></html>', {
            status: 404,
            headers: { 'Content-Type': 'text/html; charset=utf-8', ETag: '"404"' },
          });
        },
        env: { ASSETS: makeAssets(world.distDir) },
      });
      world.body = await world.response.text();
    },
  },
  {
    pattern: /^a "GET" request for "([^"]+)" with Accept "([^"]+)" misses its Markdown asset$/,
    async run(world, [url, accept]) {
      const request = new Request(url, { method: 'GET', headers: { Accept: accept } });
      world.response = await onRequest({
        request,
        async next() {
          return new Response('<html><body>ok</body></html>', { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        },
        env: { ASSETS: makeAssets(world.distDir, true) },
      });
      world.body = await world.response.text();
    },
  },
  {
    pattern: /^the response has status (\d+), Content-Type containing "([^"]+)", Vary containing "([^"]+)", and Cache-Control "([^"]+)"$/,
    run(world, [status, ct, vary, cc]) {
      assert.equal(world.response.status, Number(status));
      assert.ok((world.response.headers.get('Content-Type') || '').includes(ct));
      assert.ok((world.response.headers.get('Vary') || '').toLowerCase().includes(vary.toLowerCase()));
      assert.equal(world.response.headers.get('Cache-Control'), cc);
    },
  },
  {
    pattern: /^the response Link header references "([^"]+)", "([^"]+)", and "([^"]+)"$/,
    run(world, refs) {
      const link = world.response.headers.get('Link') || '';
      for (const ref of refs) assert.ok(link.includes(ref), `Link header includes ${ref}`);
    },
  },
  {
    pattern: /^downstream conditional headers are stripped$/,
    run(world) {
      for (const name of ['If-None-Match', 'If-Modified-Since', 'Range', 'If-Range']) {
        assert.equal(world.downstreamHeaders.get(name), null, `downstream ${name} stripped`);
      }
    },
  },
  {
    pattern: /^the response has status (\d+), Content-Type "([^"]+)", and body equal to built "([^"]+)"$/,
    run(world, [status, ct, file]) {
      assert.equal(world.response.status, Number(status));
      assert.equal(world.response.headers.get('Content-Type'), ct);
      assert.equal(world.body, readDist(world, file));
    },
  },
  {
    pattern: /^HTML validator headers are stripped from the Markdown response$/,
    run(world) {
      for (const name of ['Content-Length', 'Content-Encoding', 'ETag', 'Last-Modified']) {
        assert.equal(world.response.headers.get(name), null, `${name} stripped`);
      }
    },
  },
  {
    pattern: /^the response has status (\d+), Content-Type "([^"]+)", and an empty body$/,
    run(world, [status, ct]) {
      assert.equal(world.response.status, Number(status));
      assert.equal(world.response.headers.get('Content-Type'), ct);
      assert.equal(world.body, '');
    },
  },
  {
    pattern: /^the response passes through unchanged with status (\d+) and Content-Type containing "([^"]+)"$/,
    run(world, [status, ct]) {
      assert.equal(world.response.status, Number(status));
      assert.ok((world.response.headers.get('Content-Type') || '').includes(ct));
      assert.equal(world.response.headers.get('Vary'), null);
    },
  },
  {
    pattern: /^the response has status (\d+), Content-Type "([^"]+)", and links home, sitemap, and llms\.txt$/,
    run(world, [status, ct]) {
      assert.equal(world.response.status, Number(status));
      assert.equal(world.response.headers.get('Content-Type'), ct);
      assert.ok(world.body.includes('https://vibecodingforadults.com/'));
      assert.ok(world.body.includes('/sitemap.xml'));
      assert.ok(world.body.includes('/llms.txt'));
    },
  },
  {
    pattern: /^the response has status (\d+), Content-Type "([^"]+)", and mentions "([^"]+)"$/,
    run(world, [status, ct, text]) {
      assert.equal(world.response.status, Number(status));
      assert.equal(world.response.headers.get('Content-Type'), ct);
      assert.ok(world.body.includes(text));
    },
  },
];

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { Given, Then } = require('@cucumber/cucumber');

const root = process.cwd();
const distDir = path.join(root, 'dist');

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr',
]);
const RAW_TAGS = new Set(['script', 'style']);

let siteBuilt = false;

function decodeEntities(text) {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&rsquo;/g, '’')
    .replace(/&#8217;/g, '’')
    .replace(/&#x2019;/gi, '’')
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
  const rootNode = { tag: '#root', attrs: {}, children: [] };
  const stack = [rootNode];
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

  return rootNode;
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

function textOf(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.tag === 'br') return ' ';
  if (node.tag === 'script' || node.tag === 'style') return '';
  const blockTags = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'div', 'article', 'section', 'li']);
  const inner = node.children.map(textOf).join('');
  return blockTags.has(node.tag) ? ` ${inner} ` : inner;
}

function rawTextOf(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  return node.children.map(rawTextOf).join('');
}

function normalizedText(node) {
  return textOf(node).replace(/\s+/g, ' ').trim();
}

function readBuiltHtml(relPath) {
  const fullPath = path.join(distDir, relPath);
  assert.equal(fs.existsSync(fullPath), true, `Expected built file dist/${relPath} to exist`);
  const html = fs.readFileSync(fullPath, 'utf8');
  return { html, dom: parseHtml(html) };
}

Given(/^add-terms-and-refund-page: the site is built with npm run build$/, () => {
  if (!siteBuilt) {
    execFileSync('npm', ['run', 'build'], { cwd: root, encoding: 'utf8', stdio: 'pipe' });
    siteBuilt = true;
  }
});

Then(
  /^add-terms-and-refund-page: dist\/terms\/index\.html renders title "([^"]+)" with the five h2 headings and verbatim text only:$/,
  (expectedTitle, expectedBody) => {
    const { dom } = readBuiltHtml('terms/index.html');
    const main = findOne(dom, (node) => node.tag === 'main');
    assert.ok(main, 'Expected <main> in dist/terms/index.html');

    const h1 = findOne(main, (node) => node.tag === 'h1');
    assert.ok(h1, 'Expected <h1> in dist/terms/index.html');
    assert.equal(normalizedText(h1), expectedTitle);

    const h2s = findAll(main, (node) => node.tag === 'h2').map((node) => normalizedText(node));
    assert.deepEqual(h2s, [
      'Seller',
      'What you buy',
      'Price and access',
      'Refunds',
      'Privacy and contact',
    ]);

    const actualMainText = normalizedText(main);
    const expectedMainText = `${expectedTitle} ${expectedBody}`.replace(/\s+/g, ' ').trim();
    assert.equal(actualMainText, expectedMainText, 'dist/terms/index.html <main> must contain only the title and verbatim Terms copy');
    assert.equal(
      /governing|jurisdiction|liabilit|warrant|withdraw|waiver|lifetime/i.test(actualMainText),
      false,
      'Terms page must not contain invented legal wording',
    );
  },
);

Then(
  /^add-terms-and-refund-page: the Terms page links "([^"]+)" to "([^"]+)" and "([^"]+)" via "([^"]+)"$/,
  (privacyLabel, privacyHref, emailLabel, emailHref) => {
    const { dom } = readBuiltHtml('terms/index.html');
    const main = findOne(dom, (node) => node.tag === 'main');
    assert.ok(main, 'Expected <main> in dist/terms/index.html');

    const links = findAll(main, (node) => node.tag === 'a');
    const privacyLink = links.find((a) => normalizedText(a) === privacyLabel && a.attrs.href === privacyHref);
    assert.ok(privacyLink, `Expected link "${privacyLabel}" -> "${privacyHref}" inside <main> on /terms/`);

    const emailLink = links.find((a) => normalizedText(a) === emailLabel && a.attrs.href === emailHref);
    assert.ok(emailLink, `Expected link "${emailLabel}" -> "${emailHref}" inside <main> on /terms/`);
  },
);

Then(/^add-terms-and-refund-page: dist\/terms\/index\.html loads no Plausible analytics$/, () => {
  const { dom } = readBuiltHtml('terms/index.html');
  const scripts = findAll(dom, (node) => node.tag === 'script');
  for (const script of scripts) {
    assert.equal(rawTextOf(script).includes('plausible.io'), false, 'dist/terms/index.html must not load Plausible');
    assert.equal((script.attrs.src || '').includes('plausible.io'), false, 'dist/terms/index.html must not load Plausible');
  }
});

Then(/^add-terms-and-refund-page: dist\/terms\.md and dist\/agent-content\/terms\.md exist and have identical content$/, () => {
  const rootMdPath = path.join(distDir, 'terms.md');
  const agentMdPath = path.join(distDir, 'agent-content', 'terms.md');
  assert.equal(fs.existsSync(rootMdPath), true, 'Expected dist/terms.md to exist');
  assert.equal(fs.existsSync(agentMdPath), true, 'Expected dist/agent-content/terms.md to exist');
  const rootMd = fs.readFileSync(rootMdPath, 'utf8');
  const agentMd = fs.readFileSync(agentMdPath, 'utf8');
  assert.equal(rootMd, agentMd, 'dist/terms.md and dist/agent-content/terms.md must match verbatim');
});

Then(/^add-terms-and-refund-page: dist\/terms\.md includes all required verbatim Terms details and no invented legal terms$/, () => {
  const html = fs.readFileSync(path.join(distDir, 'terms', 'index.html'), 'utf8');
  const md = fs.readFileSync(path.join(distDir, 'terms.md'), 'utf8');
  const requiredPhrases = [
    'All sales are final. No refunds once course access is granted.',
    'One payment of $49 through Stripe.',
    'Optimum Tech, LLC',
    '1207 Delaware Ave #2578',
    'Wilmington, DE 19806',
    'almir@optimum.ba',
  ];
  for (const phrase of requiredPhrases) {
    assert.equal(md.includes(phrase), true, `Expected dist/terms.md to include "${phrase}"`);
    assert.equal(html.includes(phrase), true, `Expected dist/terms/index.html to include "${phrase}"`);
  }
  assert.equal(
    /governing|jurisdiction|liabilit|warrant|withdraw|lifetime/i.test(md),
    false,
    'dist/terms.md must not include invented legal terms',
  );
});

Then(/^add-terms-and-refund-page: dist\/index\.html links to "([^"]+)" in the site information navigation$/, (href) => {
  const { dom } = readBuiltHtml('index.html');
  const nav = findOne(dom, (node) => node.tag === 'nav' && node.attrs['aria-label'] === 'Site information');
  assert.ok(nav, 'Expected <nav aria-label="Site information"> in dist/index.html');
  const link = findOne(nav, (node) => node.tag === 'a' && node.attrs.href === href);
  assert.ok(link, `Expected link to "${href}" in Site information navigation on dist/index.html`);
  assert.equal(normalizedText(link), 'Terms');
});

Then(/^add-terms-and-refund-page: dist\/sitemap\.xml and dist\/llms\.txt list "([^"]+)"$/, (expectedUrl) => {
  const sitemapPath = path.join(distDir, 'sitemap.xml');
  const llmsPath = path.join(distDir, 'llms.txt');
  assert.equal(fs.existsSync(sitemapPath), true, 'Expected dist/sitemap.xml to exist');
  assert.equal(fs.existsSync(llmsPath), true, 'Expected dist/llms.txt to exist');

  const sitemapDom = parseHtml(fs.readFileSync(sitemapPath, 'utf8'));
  const locs = findAll(sitemapDom, (node) => node.tag === 'loc').map((node) => normalizedText(node));
  assert.equal(locs.includes(expectedUrl), true, `Expected ${expectedUrl} in dist/sitemap.xml`);

  const llmsTxt = fs.readFileSync(llmsPath, 'utf8');
  assert.equal(llmsTxt.includes(expectedUrl), true, `Expected ${expectedUrl} in dist/llms.txt`);
});

Then(/^add-terms-and-refund-page: spec files cover "([^"]+)" with updated counts and no price in spec\/features\/$/, (route) => {
  const stepsText = fs.readFileSync(path.join(root, 'spec', 'steps.mjs'), 'utf8');
  assert.equal(stepsText.includes(route), true, `Expected spec/steps.mjs to cover ${route}`);

  const proseDir = path.join(root, 'spec', 'prose');
  const proseCombined = fs.readdirSync(proseDir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => fs.readFileSync(path.join(proseDir, f), 'utf8'))
    .join('\n');
  assert.match(proseCombined, /\bTerms\b/, 'Expected spec/prose/ to describe the Terms page');

  const featuresDir = path.join(root, 'spec', 'features');
  const featureFiles = fs.readdirSync(featuresDir).filter((f) => f.endsWith('.feature'));
  let scenarioCount = 0;
  let featuresCombined = '';
  for (const file of featureFiles) {
    const content = fs.readFileSync(path.join(featuresDir, file), 'utf8');
    featuresCombined += `\n${content}`;
    const matches = content.match(/^\s*Scenario:/gm);
    scenarioCount += matches ? matches.length : 0;
    assert.equal(/\$\d+/.test(content), false, `spec/features/${file} must not name a dollar price`);
    assert.equal(/\b49\b/.test(content), false, `spec/features/${file} must not name price 49`);
  }
  assert.match(featuresCombined, /\bTerms\b/, 'Expected spec/features/ to cover Terms');
  assert.ok(scenarioCount >= 14, `Expected at least 14 scenarios in spec/features/, found ${scenarioCount}`);

  const readme = fs.readFileSync(path.join(root, 'spec', 'README.md'), 'utf8');
  assert.equal(/\bfive-page\b/i.test(readme), false, 'spec/README.md must update page count from five-page');
  assert.match(readme, /\b(?:six|6)-page\b/i, 'spec/README.md must state the updated six-page count');
  assert.equal(/\b13 scenarios\b/.test(readme), false, 'spec/README.md must update scenario count from 13');
  assert.equal(readme.includes(`${scenarioCount} scenarios`), true, `spec/README.md must state ${scenarioCount} scenarios`);
  assert.equal(readme.includes('PAGE-5'), false, 'spec/README.md must update requirement range beyond PAGE-5');
});

Then(/^add-terms-and-refund-page: sh spec\/check\.sh passes$/, () => {
  const output = execFileSync('sh', ['spec/check.sh'], { cwd: root, encoding: 'utf8', stdio: 'pipe' });
  const testsMatch = /^[ℹ#]\s+tests\s+(\d+)$/m.exec(output);
  const passMatch = /^[ℹ#]\s+pass\s+(\d+)$/m.exec(output);
  const failMatch = /^[ℹ#]\s+fail\s+(\d+)$/m.exec(output);
  assert.ok(testsMatch && Number(testsMatch[1]) > 0, `Expected sh spec/check.sh to execute > 0 tests, got:\n${output}`);
  assert.ok(passMatch && Number(passMatch[1]) === Number(testsMatch[1]), `Expected all tests to pass in sh spec/check.sh:\n${output}`);
  assert.ok(failMatch && Number(failMatch[1]) === 0, `Expected 0 failures in sh spec/check.sh:\n${output}`);
});

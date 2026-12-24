import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { Given, Then } = require('@cucumber/cucumber');

const PREFIX = 'add-checkout-refund-policy-notice: ';
let built = false;

function root() {
  return process.cwd();
}

function buildSite() {
  if (built) return;
  try {
    execFileSync('npm', ['run', 'build'], {
      cwd: root(),
      stdio: 'pipe',
      timeout: 100000,
      encoding: 'utf8',
    });
  } catch (error) {
    const output = `${error.stdout || ''}${error.stderr || ''}`;
    assert.fail(`npm run build failed in ${root()}: ${error.message}\n${output}`);
  }
  built = true;
}

function distFile(relativePath) {
  return readFileSync(join(root(), 'dist', relativePath), 'utf8');
}

function extractDivByClass(html, className) {
  const openRe = /<div\b([^>]*)>/gi;
  let match;
  while ((match = openRe.exec(html)) !== null) {
    const classMatch = /\bclass=(?:"([^"]*)"|'([^']*)')/i.exec(match[1]);
    const classes = classMatch ? (classMatch[1] ?? classMatch[2] ?? '').split(/\s+/) : [];
    if (!classes.includes(className)) continue;

    const start = match.index + match[0].length;
    const tagRe = /<\/?div\b[^>]*>/gi;
    tagRe.lastIndex = start;
    let depth = 1;
    let tagMatch;
    while ((tagMatch = tagRe.exec(html)) !== null) {
      if (tagMatch[0].startsWith('</')) {
        depth -= 1;
        if (depth === 0) {
          return {
            attrs: match[1],
            innerHtml: html.slice(start, tagMatch.index),
          };
        }
      } else {
        depth += 1;
      }
    }
    assert.fail(`Unclosed <div class="${className}"> in dist/index.html`);
  }
  assert.fail(`Could not find <div class="${className}"> in dist/index.html`);
}

function isHiddenTag(attrs) {
  return /\bhidden(?:\s*=|\s|$)/i.test(attrs) || /\baria-hidden=(?:"true"|'true'|true)/i.test(attrs);
}

function normalizeText(html) {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function offerCheckoutSummary() {
  const html = distFile('index.html');
  const offerCheckout = extractDivByClass(html, 'offer-checkout');
  assert.ok(!isHiddenTag(offerCheckout.attrs), '.offer-checkout container must be visible');
  const match = /<form\b[^>]*>[\s\S]*?<\/form>\s*<p\b([^>]*)>([\s\S]*?)<\/p>/i.exec(offerCheckout.innerHtml);
  assert.ok(match, 'Expected a <p> summary directly below the Buy <form> inside .offer-checkout');
  const [, pAttrs, pInner] = match;
  const classMatch = /\bclass=(?:"([^"]*)"|'([^']*)')/i.exec(pAttrs);
  const classes = classMatch ? (classMatch[1] ?? classMatch[2] ?? '').split(/\s+/) : [];
  assert.ok(classes.includes('purchase-summary'), 'Expected .purchase-summary directly below the Buy <form> inside .offer-checkout');
  assert.ok(!isHiddenTag(pAttrs), '.offer-checkout .purchase-summary must not be hidden');
  assert.ok(
    !/<[^>]+\b(?:hidden(?:\s*=|\s|>)|aria-hidden=(?:"true"|'true'|true))/i.test(pInner),
    '.offer-checkout .purchase-summary must not hide its text with hidden or aria-hidden',
  );
  return normalizeText(pInner);
}

function readAttr(attrs, name) {
  const re = new RegExp(`\\b${name}=(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = re.exec(attrs);
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : '';
}

Given(PREFIX + 'the public site is built with npm run build', { timeout: 115000 }, function () {
  buildSite();
});

Then(
  PREFIX + 'the offer checkout purchase summary directly below the Buy form visibly includes {string}',
  function (expectedNotice) {
    const summary = offerCheckoutSummary();
    assert.ok(
      summary.includes(expectedNotice),
      `Expected .offer-checkout .purchase-summary to include "${expectedNotice}", got: "${summary}"`,
    );
  },
);

Then(
  PREFIX + 'the offer checkout purchase summary keeps {string} without em dashes or exclamation marks',
  function (existingCopy) {
    const summary = offerCheckoutSummary();
    assert.ok(
      summary.includes(existingCopy),
      `Expected .offer-checkout .purchase-summary to keep "${existingCopy}", got: "${summary}"`,
    );
    assert.ok(!summary.includes('\u2014'), `.offer-checkout .purchase-summary must not contain an em dash: "${summary}"`);
    assert.ok(!summary.includes('!'), `.offer-checkout .purchase-summary must not contain an exclamation mark: "${summary}"`);
  },
);

Then(
  PREFIX + 'both Buy forms in {string} and {string} post to {string} with button text {string}',
  function (firstSelector, secondSelector, expectedAction, expectedButtonText) {
    const html = distFile('index.html');
    for (const selector of [firstSelector, secondSelector]) {
      const className = selector.replace(/^\./, '');
      const section = extractDivByClass(html, className);
      const formMatch = /<form\b([^>]*)>([\s\S]*?)<\/form>/i.exec(section.innerHtml);
      assert.ok(formMatch, `Expected a Buy <form> inside ${selector}`);
      const [, formAttrs, formInner] = formMatch;
      assert.equal(readAttr(formAttrs, 'method').toLowerCase(), 'post', `${selector} Buy form method`);
      assert.equal(readAttr(formAttrs, 'action'), expectedAction, `${selector} Buy form action`);
      const buttonMatch = /<button\b([^>]*)>([\s\S]*?)<\/button>/i.exec(formInner);
      assert.ok(buttonMatch, `Expected a submit <button> inside ${selector} Buy form`);
      assert.equal(readAttr(buttonMatch[1], 'type').toLowerCase(), 'submit', `${selector} Buy button type`);
      assert.equal(normalizeText(buttonMatch[2]), expectedButtonText, `${selector} Buy button text`);
    }
  },
);

Then(
  PREFIX + 'the built homepage preserves the hero summary, lesson list, interactive browser check, and bundle details',
  function () {
    const html = distFile('index.html');
    const enroll = extractDivByClass(html, 'enroll');
    const heroSummaryMatch = /<p\b[^>]*\bclass="[^"]*\bpurchase-summary\b[^"]*"[^>]*>([\s\S]*?)<\/p>/i.exec(enroll.innerHtml);
    assert.ok(heroSummaryMatch, 'Expected .enroll .purchase-summary in dist/index.html');
    const heroSummary = normalizeText(heroSummaryMatch[1]);
    assert.ok(heroSummary.includes('5 of 6 lessons out now.'), `Hero purchase summary missing lesson count: "${heroSummary}"`);
    assert.ok(heroSummary.includes('Year-end bundle through Dec 31'), `Hero purchase summary missing bundle link: "${heroSummary}"`);

    const lessonMatches = [...html.matchAll(/<span class="lesson-number"[^>]*>(\d+)<\/span>/gi)];
    assert.equal(lessonMatches.length, 6, `Expected 6 lessons in .lesson-list, found ${lessonMatches.length}`);

    assert.ok(
      /id="lesson-example"/i.test(html) && /id="task-form"/i.test(html),
      'Expected interactive browser check (#lesson-example and #task-form) in dist/index.html',
    );

    const bundle = extractDivByClass(html, 'bundle');
    const bundleText = normalizeText(bundle.innerHtml);
    for (const expected of ['Year-end bundle', 'Companion ebook', 'Kogen Studio', 'Who Does AI?']) {
      assert.ok(bundleText.includes(expected), `Expected .bundle to preserve "${expected}", got: "${bundleText}"`);
    }
  },
);

Then(
  PREFIX + 'the generated homepage Markdown includes {string}',
  function (expectedNotice) {
    for (const mdPath of ['index.md', 'agent-content/index.md']) {
      const content = distFile(mdPath);
      assert.ok(
        content.includes(expectedNotice),
        `Expected dist/${mdPath} to include "${expectedNotice}"`,
      );
    }
  },
);

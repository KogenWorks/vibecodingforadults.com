import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { Given, When, Then } = require('@cucumber/cucumber');

const ROOT = process.cwd();

const HTML_PARSE_SCRIPT = `
import json, re, sys
from html.parser import HTMLParser

BLOCK_TAGS = {'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'div', 'br', 'article', 'section'}

class PrivacyHtmlParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.in_main = 0
        self.in_h1 = 0
        self.skip_depth = 0
        self.in_script = False
        self.current_script = []
        self.main_chunks = []
        self.h1_chunks = []
        self.has_information_prose = False
        self.has_data_x_withdraw = False
        self.script_srcs = []
        self.inline_scripts = []

    def handle_starttag(self, tag, attrs):
        attr_map = dict(attrs)
        if 'data-x-withdraw' in attr_map:
            self.has_data_x_withdraw = True
        if tag == 'main':
            self.in_main += 1
        elif tag == 'article' and self.in_main > 0:
            classes = (attr_map.get('class') or '').split()
            if 'information-prose' in classes:
                self.has_information_prose = True
        elif tag == 'h1' and self.in_main > 0:
            self.in_h1 += 1
        if self.in_main > 0 and self.skip_depth == 0 and tag in BLOCK_TAGS:
            self.main_chunks.append(' ')
        if tag == 'script':
            self.in_script = True
            self.current_script = []
            if attr_map.get('src'):
                self.script_srcs.append(attr_map['src'])
        if tag in ('script', 'style'):
            self.skip_depth += 1

    def handle_endtag(self, tag):
        if self.in_main > 0 and self.skip_depth == 0 and tag in BLOCK_TAGS:
            self.main_chunks.append(' ')
        if tag == 'main' and self.in_main > 0:
            self.in_main -= 1
        elif tag == 'h1' and self.in_h1 > 0:
            self.in_h1 -= 1
        if tag == 'script' and self.in_script:
            self.inline_scripts.append(''.join(self.current_script))
            self.in_script = False
            self.current_script = []
        if tag in ('script', 'style') and self.skip_depth > 0:
            self.skip_depth -= 1

    def handle_data(self, data):
        if self.in_script:
            self.current_script.append(data)
        if self.in_main > 0 and self.skip_depth == 0:
            self.main_chunks.append(data)
            if self.in_h1 > 0:
                self.h1_chunks.append(data)

p = PrivacyHtmlParser()
p.feed(sys.stdin.read())
print(json.dumps({
    'mainText': re.sub(r'\\s+', ' ', ''.join(p.main_chunks)).strip(),
    'h1Text': re.sub(r'\\s+', ' ', ''.join(p.h1_chunks)).strip(),
    'hasInformationProse': p.has_information_prose,
    'hasDataXWithdraw': p.has_data_x_withdraw,
    'scriptSrcs': p.script_srcs,
    'inlineScripts': p.inline_scripts,
}))
`;

function parsePrivacyHtml(html) {
  const out = execFileSync('python3', ['-c', HTML_PARSE_SCRIPT], {
    input: html,
    encoding: 'utf8',
  });
  return JSON.parse(out);
}

function assertTokensInOutputs(ctx, tokens) {
  for (const token of tokens) {
    assert.equal(
      ctx.privacyParsed.mainText.includes(token),
      true,
      `Expected dist/privacy/index.html main text to include "${token}"`,
    );
    assert.equal(
      ctx.privacyMd.includes(token),
      true,
      `Expected dist/privacy.md to include "${token}"`,
    );
  }
}

Given('update-privacy-course-processors: the default static site build completes', { timeout: 120000 }, function () {
  const env = { ...process.env };
  delete env.PUBLIC_X_AD_MEASUREMENT;
  delete env.PUBLIC_X_BUY_EVENT_ID;
  execFileSync('npm', ['run', 'build'], { cwd: ROOT, env, stdio: 'pipe' });
});

When('update-privacy-course-processors: I read the built privacy HTML and Markdown outputs', function () {
  const htmlPath = path.join(ROOT, 'dist', 'privacy', 'index.html');
  const mdPath = path.join(ROOT, 'dist', 'privacy.md');
  assert.equal(fs.existsSync(htmlPath), true, 'Expected dist/privacy/index.html to exist');
  assert.equal(fs.existsSync(mdPath), true, 'Expected dist/privacy.md to exist');
  this.privacyHtml = fs.readFileSync(htmlPath, 'utf8');
  this.privacyMd = fs.readFileSync(mdPath, 'utf8');
  this.privacyParsed = parsePrivacyHtml(this.privacyHtml);
});

Then(
  'update-privacy-course-processors: the privacy HTML and Markdown cover {string} and {string} with controller {string} and contact {string}',
  function (publicDomain, courseDomain, controller, contact) {
    assertTokensInOutputs(this, [publicDomain, courseDomain, controller, contact]);
  },
);

Then(
  'update-privacy-course-processors: the privacy HTML and Markdown disclose Stripe checkout with {string}, {string}, and {string}',
  function (stripe, ip, userAgent) {
    assertTokensInOutputs(this, [stripe, ip, userAgent]);
  },
);

Then(
  'update-privacy-course-processors: the privacy HTML and Markdown disclose Plausible analytics including {string} and {string}',
  function (plausible, serverSide) {
    assertTokensInOutputs(this, [plausible, serverSide]);
  },
);

Then(
  'update-privacy-course-processors: the privacy HTML and Markdown disclose course infrastructure {string}, {string}, {string}, and {string}',
  function (mux, betterAuth, postgres, smtp) {
    assertTokensInOutputs(this, [mux, betterAuth, postgres, smtp]);
  },
);

Then(
  'update-privacy-course-processors: the privacy HTML and Markdown always disclose X ad measurement pixels {string} and {string}',
  function (pixelOne, pixelTwo) {
    assertTokensInOutputs(this, [pixelOne, pixelTwo]);
  },
);

Then(
  'update-privacy-course-processors: the default privacy HTML uses the Information layout without Plausible, {string}, or {string}',
  function (xConsentScript, withdrawAttr) {
    assert.equal(this.privacyParsed.hasInformationProse, true, 'Expected Information layout article.information-prose');
    assert.equal(this.privacyParsed.h1Text, 'Privacy', 'Expected <h1>Privacy</h1> in dist/privacy/index.html');
    for (const src of this.privacyParsed.scriptSrcs) {
      assert.equal(src.includes('plausible.io'), false, `Default privacy HTML must not load Plausible (${src})`);
      assert.equal(src.includes(xConsentScript), false, `Default privacy HTML must not load ${xConsentScript}`);
    }
    for (const body of this.privacyParsed.inlineScripts) {
      assert.equal(body.includes('plausible.io'), false, 'Default privacy HTML must not include inline Plausible loader');
    }
    assert.equal(
      this.privacyParsed.hasDataXWithdraw,
      false,
      `Default privacy HTML must not render ${withdrawAttr}`,
    );
  },
);

Given(
  'update-privacy-course-processors: a static site build completes with PUBLIC_X_AD_MEASUREMENT enabled in a temporary output directory',
  { timeout: 120000 },
  function () {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vcfa-privacy-optin-'));
    try {
      const astroBin = path.join(ROOT, 'node_modules', '.bin', 'astro');
      execFileSync(astroBin, ['build', '--outDir', tmpDir], {
        cwd: ROOT,
        env: { ...process.env, PUBLIC_X_AD_MEASUREMENT: 'true' },
        stdio: 'pipe',
      });
      const optInPath = path.join(tmpDir, 'privacy', 'index.html');
      assert.equal(fs.existsSync(optInPath), true, 'Expected opt-in privacy/index.html to exist');
      this.optInHtmlRaw = fs.readFileSync(optInPath, 'utf8');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  },
);

When('update-privacy-course-processors: I read the opt-in built privacy HTML output', function () {
  assert.ok(this.optInHtmlRaw, 'Expected opt-in privacy HTML to have been built');
  this.optInParsed = parsePrivacyHtml(this.optInHtmlRaw);
});

Then(
  'update-privacy-course-processors: the opt-in privacy HTML discloses {string}, {string}, {string}, and {string}',
  function (courseDomain, controller, pixelOne, pixelTwo) {
    for (const token of [courseDomain, controller, pixelOne, pixelTwo]) {
      assert.equal(
        this.optInParsed.mainText.includes(token),
        true,
        `Expected opt-in privacy HTML main text to include "${token}"`,
      );
    }
  },
);

Then(
  'update-privacy-course-processors: the opt-in privacy HTML includes {string} and {string}',
  function (xConsentScript, withdrawAttr) {
    const hasScript = this.optInParsed.scriptSrcs.some((src) => src.includes(xConsentScript));
    assert.equal(hasScript, true, `Expected opt-in privacy HTML to load ${xConsentScript}`);
    assert.equal(
      this.optInParsed.hasDataXWithdraw,
      true,
      `Expected opt-in privacy HTML to render ${withdrawAttr}`,
    );
  },
);

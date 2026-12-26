import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// createRequire resolves Cucumber through NODE_PATH, which ESM imports ignore.
const { Given, Then } = createRequire(import.meta.url)('@cucumber/cucumber');

const page = () => readFileSync('dist/privacy.md', 'utf8');

const has = (content, word) =>
  new RegExp(`(?<![A-Za-z])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(content);

Given('correct-privacy-course-disclosures: the site is built', { timeout: 110000 }, () => {
  execFileSync('npm', ['run', 'build'], { stdio: 'pipe', timeout: 100000 });
});

Then('correct-privacy-course-disclosures: the built privacy page still carries each of these texts:', function (table) {
  this.keptTexts = table.hashes().map(({ text }) => text);
  const content = page();
  assert.deepEqual(this.keptTexts.filter((text) => !content.includes(text)), []);
});

Then('correct-privacy-course-disclosures: the wording outside those texts states the words of each fact:', function (table) {
  const added = this.keptTexts.reduce((content, text) => content.replaceAll(text, ' '), page());
  const problems = [];
  for (const { fact, words } of table.hashes()) {
    const missing = words.split(';').map((word) => word.trim()).filter((word) => !has(added, word));
    if (missing.length) problems.push(`${fact}: missing ${missing.join(', ')}`);
  }
  assert.deepEqual(problems, []);
});

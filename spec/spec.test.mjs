import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFeature } from './lib/gherkin.mjs';
import { steps } from './steps.mjs';

const specDir = path.dirname(fileURLToPath(import.meta.url));
const proseDir = path.join(specDir, 'prose');
const featuresDir = path.join(specDir, 'features');

const requirements = new Map();
const proseFiles = fs.readdirSync(proseDir).filter((f) => f.endsWith('.md')).sort();
for (const file of proseFiles) {
  const text = fs.readFileSync(path.join(proseDir, file), 'utf8');
  for (const match of text.matchAll(/\*\*([A-Z]+-\d+) — ([^*]+?)\*\*/g)) {
    assert.ok(!requirements.has(match[1]), `duplicate requirement ${match[1]} in ${file}`);
    requirements.set(match[1], { file, title: match[2].replace(/\.$/, '') });
  }
}

const featureFiles = fs.readdirSync(featuresDir).filter((f) => f.endsWith('.feature')).sort();
const features = featureFiles.map((file) => parseFeature(fs.readFileSync(path.join(featuresDir, file), 'utf8'), file));

test('spec integrity: prose IDs, feature tags, and step definitions match cleanly', () => {
  assert.ok(requirements.size > 0, 'spec defines prose requirements');
  assert.ok(features.length > 0, 'spec defines Gherkin features');

  const idPattern = /\b(?:PAGE|DISC|AGNT)-\d+\b/g;
  for (const file of ['README.md', ...proseFiles.map((f) => path.join('prose', f))]) {
    const text = fs.readFileSync(path.join(specDir, file), 'utf8');
    for (const id of new Set(text.match(idPattern) || [])) {
      assert.ok(requirements.has(id), `${file} references undefined requirement ${id}`);
    }
  }

  const covered = new Set();
  const usedSteps = new Map(steps.map((s) => [s.pattern, 0]));

  for (const feature of features) {
    assert.ok(feature.scenarios.length > 0, `${feature.file} defines scenarios`);
    for (const scenario of feature.scenarios) {
      const reqTags = scenario.tags.filter((t) => /^@[A-Z]+-\d+$/.test(t)).map((t) => t.slice(1));
      assert.ok(reqTags.length > 0, `${feature.file}:${scenario.line} "${scenario.name}" has no requirement tag`);
      for (const id of reqTags) {
        assert.ok(requirements.has(id), `${feature.file}:${scenario.line} references unknown @${id}`);
        covered.add(id);
      }
      assert.ok(scenario.ownSteps.some((s) => s.keyword === 'Then'), `${feature.file}:${scenario.line} has no Then step`);
      for (const step of scenario.steps) {
        const matches = steps.filter((def) => def.pattern.test(step.text));
        assert.equal(matches.length, 1, `${feature.file}:${step.line} step matched ${matches.length} definitions: ${step.text}`);
        usedSteps.set(matches[0].pattern, usedSteps.get(matches[0].pattern) + 1);
      }
    }
  }

  for (const id of requirements.keys()) {
    assert.ok(covered.has(id), `requirement ${id} has no scenario`);
  }
  for (const [pattern, count] of usedSteps) {
    assert.ok(count > 0, `unused step definition: ${pattern}`);
  }
});

for (const feature of features) {
  for (const scenario of feature.scenarios) {
    test(`${feature.file}: ${scenario.name}`, async () => {
      const world = {};
      for (const step of scenario.steps) {
        const def = steps.find((candidate) => candidate.pattern.test(step.text));
        assert.ok(def, `missing step definition for: ${step.text}`);
        const match = def.pattern.exec(step.text);
        await def.run(world, match.slice(1), step);
      }
    });
  }
}

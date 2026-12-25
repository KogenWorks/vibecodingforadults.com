import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseFeature } from './lib/gherkin.mjs';
import { steps } from './steps.mjs';

const specDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(specDir, '..');
const proseDir = path.join(specDir, 'prose');
const featuresDir = path.join(specDir, 'features');

const REQ_ID_PATTERN = /\b([A-Z]+-\d+)\b/g;

function collectProseRequirements() {
  const files = fs.readdirSync(proseDir).filter((name) => name.endsWith('.md')).sort();
  const seen = new Map();
  const duplicates = [];

  for (const file of files) {
    const content = fs.readFileSync(path.join(proseDir, file), 'utf8');
    const lines = content.replace(/\r\n/g, '\n').split('\n');
    for (let index = 0; index < lines.length; index += 1) {
      const headingMatch = /^##\s+([A-Z]+-\d+)\b/.exec(lines[index].trim());
      if (!headingMatch) continue;
      const id = headingMatch[1];
      const location = `${file}:${index + 1}`;
      if (seen.has(id)) {
        duplicates.push(`${id} (${seen.get(id)} and ${location})`);
      } else {
        seen.set(id, location);
      }
    }
  }

  return { ids: seen, duplicates };
}

function loadFeatures() {
  const files = fs.readdirSync(featuresDir).filter((name) => name.endsWith('.feature')).sort();
  return files.map((file) => {
    const fullPath = path.join(featuresDir, file);
    return parseFeature(fs.readFileSync(fullPath, 'utf8'), path.relative(root, fullPath));
  });
}

function resolveStep(text) {
  const matches = [];
  for (let index = 0; index < steps.length; index += 1) {
    const match = steps[index].pattern.exec(text);
    if (match) matches.push({ index, step: steps[index], args: match.slice(1) });
  }
  return matches;
}

const prose = collectProseRequirements();
const features = loadFeatures();
const usedStepIndices = new Set();

describe('Living specification traceability', () => {
  test('prose requirement IDs are unique and every requirement is covered by a tagged scenario', () => {
    assert.deepEqual(prose.duplicates, [], `Duplicate prose requirement IDs: ${prose.duplicates.join(', ')}`);
    assert.ok(prose.ids.size > 0, 'Expected at least one prose requirement ID');

    const covered = new Set();
    const unknownTags = [];
    const untaggedScenarios = [];
    for (const feature of features) {
      for (const scenario of feature.scenarios) {
        const reqTags = [];
        for (const tag of scenario.tags) {
          const id = tag.slice(1);
          if (!REQ_ID_PATTERN.test(id)) continue;
          REQ_ID_PATTERN.lastIndex = 0;
          reqTags.push(id);
          if (!prose.ids.has(id)) {
            unknownTags.push(`${tag} in ${feature.file}:${scenario.line}`);
          } else {
            covered.add(id);
          }
        }
        if (reqTags.length === 0) {
          untaggedScenarios.push(`${feature.file}:${scenario.line} "${scenario.name}"`);
        }
      }
    }

    assert.deepEqual(unknownTags, [], `Unknown requirement tags: ${unknownTags.join(', ')}`);
    assert.deepEqual(untaggedScenarios, [], `Scenarios missing requirement tags: ${untaggedScenarios.join(', ')}`);
    const uncovered = [...prose.ids.keys()].filter((id) => !covered.has(id));
    assert.deepEqual(uncovered, [], `Uncovered prose requirements: ${uncovered.join(', ')}`);
  });

  test('every Gherkin step matches a unique definition and zero step definitions are unused', () => {
    const undefinedSteps = [];
    const ambiguousSteps = [];

    for (const feature of features) {
      for (const scenario of feature.scenarios) {
        for (const step of scenario.steps) {
          const matches = resolveStep(step.text);
          if (matches.length === 0) {
            undefinedSteps.push(`${feature.file}:${step.line} "${step.text}"`);
          } else if (matches.length > 1) {
            ambiguousSteps.push(`${feature.file}:${step.line} "${step.text}"`);
          } else {
            usedStepIndices.add(matches[0].index);
          }
        }
      }
    }

    assert.deepEqual(undefinedSteps, [], `Undefined steps: ${undefinedSteps.join(', ')}`);
    assert.deepEqual(ambiguousSteps, [], `Ambiguous steps: ${ambiguousSteps.join(', ')}`);

    const unused = steps
      .map((entry, index) => (usedStepIndices.has(index) ? null : String(entry.pattern)))
      .filter(Boolean);
    assert.deepEqual(unused, [], `Unused step definitions: ${unused.join(', ')}`);
  });
});

for (const feature of features) {
  describe(feature.name, () => {
    for (const scenario of feature.scenarios) {
      const label = `${scenario.tags.join(' ')} ${scenario.name}`.trim();
      test(label, async () => {
        const ctx = { root };
        for (const step of scenario.steps) {
          const matches = resolveStep(step.text);
          assert.equal(matches.length, 1, `Expected unique step definition for "${step.text}" at ${feature.file}:${step.line}`);
          await matches[0].step.fn(ctx, ...matches[0].args);
        }
      });
    }
  });
}

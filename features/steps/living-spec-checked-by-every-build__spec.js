import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { Given, When, Then } = require('@cucumber/cucumber');

const EXPECTED_PROJECT_YAML = [
  'version: 1',
  'commands:',
  '  setup:',
  "    - 'npm ci --no-audit --no-fund'",
  '  fix: []            # deterministic fixers, run once after each builder round',
  '  checks:',
  '    - name: build',
  "      run: 'npm run build'",
  '    - name: spec',
  "      run: 'sh spec/check.sh'",
  '  acceptance:',
  '    run: \'NODE_PATH="$KOGEN_CUCUMBER" "$KOGEN_NODE" "$KOGEN_CUCUMBER/@cucumber/cucumber/bin/cucumber.js" --strict --require \'\'features/steps/*.js\'\' --format "message:$KOGEN_ACCEPTANCE_REPORT" "$KOGEN_ACCEPTANCE_FEATURES"\'',
  "    steps_dir: 'features/steps'",
  'protect:',
  "  - 'package.json'",
  '',
].join('\n');

const BASELINE_HASHES = {
  'package.json': 'e41ec5849a43495661d3c243866b750ac3654a77c4fc015e4ea54cc22cbb0d20',
  'package-lock.json': 'ed9e3313911cd0770305c035118876161f5bb07039304e4b27f83c6112be095c',
};

const REQUIRED_SPEC_FILES = [
  'spec/README.md',
  'spec/prose/01-course-pages.md',
  'spec/prose/02-discovery-and-headers.md',
  'spec/prose/03-agent-markdown.md',
  'spec/features/01-course-pages.feature',
  'spec/features/02-discovery-and-headers.feature',
  'spec/features/03-agent-markdown.feature',
  'spec/check.sh',
  'spec/ensure-build.mjs',
  'spec/lib/gherkin.mjs',
  'spec/steps.mjs',
  'spec/spec.test.mjs',
];

const CHAPTER_REQUIREMENTS = [
  {
    prose: 'spec/prose/01-course-pages.md',
    feature: 'spec/features/01-course-pages.feature',
    ids: ['PAGE-1', 'PAGE-2', 'PAGE-3', 'PAGE-4', 'PAGE-5'],
  },
  {
    prose: 'spec/prose/02-discovery-and-headers.md',
    feature: 'spec/features/02-discovery-and-headers.feature',
    ids: ['DISC-1', 'DISC-2', 'DISC-3', 'DISC-4'],
  },
  {
    prose: 'spec/prose/03-agent-markdown.md',
    feature: 'spec/features/03-agent-markdown.feature',
    ids: ['AGNT-1', 'AGNT-2', 'AGNT-3', 'AGNT-4'],
  },
];

const VOLATILE_PATTERNS = [
  { label: 'pinned dollar price', regex: /\$\s*\d+/ },
  { label: 'pinned price number', regex: /\b(?:49|99)\b/ },
  { label: 'launch-status copy (all lessons out now)', regex: /all \d+ lessons out now/i },
  { label: 'launch-status copy (coming soon)', regex: /coming soon/i },
  { label: 'launch-status copy (founding beta)', regex: /founding beta/i },
  { label: 'launch-status copy (lesson count)', regex: /\b6 lessons\b/i },
  { label: 'temporary seasonal bundle copy', regex: /year-end bundle/i },
  { label: 'temporary seasonal bundle end date', regex: /dec(?:ember)?\s*31|2026-12-31/i },
  { label: 'temporary seasonal bundle access date', regex: /feb(?:ruary)?\s*28|2027-02-28/i },
  { label: 'temporary seasonal bundle perk', regex: /who does ai/i },
  { label: 'content-hashed media filename', regex: /trailer-[0-9a-f]{6,}/i },
];

function sha256File(filePath) {
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function withTempRepoCopy(root, fn) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vcfa-living-spec-'));
  try {
    for (const rel of ['package.json', 'agent-site.json', 'astro.config.mjs']) {
      if (fs.existsSync(path.join(root, rel))) {
        fs.copyFileSync(path.join(root, rel), path.join(tmpDir, rel));
      }
    }
    for (const dir of ['spec', 'lib', 'functions', 'public', 'src', 'scripts']) {
      if (fs.existsSync(path.join(root, dir))) {
        fs.cpSync(path.join(root, dir), path.join(tmpDir, dir), { recursive: true });
      }
    }
    if (fs.existsSync(path.join(root, 'node_modules'))) {
      fs.symlinkSync(path.join(root, 'node_modules'), path.join(tmpDir, 'node_modules'), 'dir');
    }
    const srcDist = path.join(root, 'dist');
    const dstDist = path.join(tmpDir, 'dist');
    if (fs.existsSync(srcDist)) {
      fs.mkdirSync(dstDist, { recursive: true });
      for (const entry of fs.readdirSync(srcDist, { withFileTypes: true })) {
        const srcEntry = path.join(srcDist, entry.name);
        const dstEntry = path.join(dstDist, entry.name);
        if (entry.isFile() && entry.name.endsWith('.mp4')) {
          fs.symlinkSync(srcEntry, dstEntry);
        } else {
          fs.cpSync(srcEntry, dstEntry, { recursive: true });
        }
      }
    }
    const future = new Date(Date.now() + 5000);
    for (const rel of ['dist/_routes.json', 'dist/index.html']) {
      const target = path.join(tmpDir, rel);
      if (fs.existsSync(target)) fs.utimesSync(target, future, future);
    }
    return fn(tmpDir);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function runCommand(cmd, args, cwd) {
  const res = spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout: 60000 });
  return {
    status: res.status,
    output: `${res.stdout || ''}${res.stderr || ''}`,
  };
}

Given('living-spec-checked-by-every-build: the repository root is available', function () {
  this.root = process.cwd();
  assert.equal(fs.existsSync(path.join(this.root, '.kogen/project.yaml')), true);
  assert.equal(fs.existsSync(path.join(this.root, 'package.json')), true);
});

When('living-spec-checked-by-every-build: the living specification and project configuration are checked', function () {
  this.projectYaml = fs.readFileSync(path.join(this.root, '.kogen/project.yaml'), 'utf8');
});

Then('living-spec-checked-by-every-build: {string} registers the {string} check running {string} directly after {string}', function (configPath, checkName, checkCommand, previousCheckName) {
  const actual = fs.readFileSync(path.join(this.root, configPath), 'utf8');
  const expectedNeedle = `    - name: ${previousCheckName}\n      run: 'npm run build'\n    - name: ${checkName}\n      run: '${checkCommand}'\n`;
  assert.equal(actual.includes(expectedNeedle), true, `Expected ${configPath} to register ${checkName} (${checkCommand}) directly after ${previousCheckName}`);
  assert.equal(actual, EXPECTED_PROJECT_YAML, `Expected ${configPath} to preserve all existing lines byte for byte`);
});

Then('living-spec-checked-by-every-build: {string} is executable, passes all 13 scenarios offline, and fails when built outputs or middleware break', { timeout: 110000 }, function (scriptPath) {
  const fullPath = path.join(this.root, scriptPath);
  assert.equal(fs.existsSync(fullPath), true, `Expected ${scriptPath} to exist`);
  fs.accessSync(fullPath, fs.constants.X_OK);

  const baseline = runCommand('sh', [scriptPath], this.root);
  assert.equal(baseline.status, 0, `Expected sh ${scriptPath} to exit 0, got ${baseline.status}:\n${baseline.output}`);
  const passMatch = baseline.output.match(/\bpass\s+(\d+)\b/i);
  assert.ok(passMatch && Number(passMatch[1]) >= 13, `Expected at least 13 passing tests in sh ${scriptPath} output, got:\n${baseline.output}`);
  assert.equal(/\bfail\s+[1-9]/i.test(baseline.output), false, `Expected zero failures in sh ${scriptPath} output, got:\n${baseline.output}`);

  withTempRepoCopy(this.root, (tmpDir) => {
    const indexPath = path.join(tmpDir, 'dist/index.html');
    const brokenHtml = fs.readFileSync(indexPath, 'utf8').replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/i, '');
    fs.writeFileSync(indexPath, brokenHtml);
    const future = new Date(Date.now() + 10000);
    fs.utimesSync(path.join(tmpDir, 'dist/_routes.json'), future, future);
    const res = runCommand('sh', [scriptPath], tmpDir);
    assert.notEqual(res.status, 0, `Expected sh ${scriptPath} to fail when dist/index.html loses its <h1>`);
  });

  withTempRepoCopy(this.root, (tmpDir) => {
    const mwPath = path.join(tmpDir, 'lib/agent-response.js');
    const brokenMw = fs.readFileSync(mwPath, 'utf8').replace(
      /export function wantsMarkdown\([^)]*\)\s*\{/,
      'export function wantsMarkdown() { return false;\n',
    );
    fs.writeFileSync(mwPath, brokenMw);
    const future = new Date(Date.now() + 10000);
    fs.utimesSync(path.join(tmpDir, 'dist/_routes.json'), future, future);
    const res = runCommand('sh', [scriptPath], tmpDir);
    assert.notEqual(res.status, 0, `Expected sh ${scriptPath} to fail when lib/agent-response.js breaks wantsMarkdown`);
  });
});

Then('living-spec-checked-by-every-build: {string} rejects duplicate prose IDs, uncovered requirements, undefined steps, and unused steps', { timeout: 110000 }, function (testPath) {
  const fullTestPath = path.join(this.root, testPath);
  assert.equal(fs.existsSync(fullTestPath), true, `Expected ${testPath} to exist`);

  withTempRepoCopy(this.root, (tmpDir) => {
    const prosePath = path.join(tmpDir, 'spec/prose/01-course-pages.md');
    const lines = fs.readFileSync(prosePath, 'utf8').split('\n');
    const page1Line = lines.find((line) => /\bPAGE-1\b/.test(line));
    assert.ok(page1Line, 'Expected PAGE-1 line in spec/prose/01-course-pages.md');
    fs.writeFileSync(prosePath, `${lines.join('\n')}\n${page1Line}\n`);
    const res = runCommand(process.execPath, ['--test', testPath], tmpDir);
    assert.notEqual(res.status, 0, `Expected ${testPath} to fail on duplicate prose ID PAGE-1`);
  });

  withTempRepoCopy(this.root, (tmpDir) => {
    const prosePath = path.join(tmpDir, 'spec/prose/01-course-pages.md');
    const lines = fs.readFileSync(prosePath, 'utf8').split('\n');
    const page1Line = lines.find((line) => /\bPAGE-1\b/.test(line));
    assert.ok(page1Line, 'Expected PAGE-1 line in spec/prose/01-course-pages.md');
    fs.writeFileSync(prosePath, `${lines.join('\n')}\n${page1Line.replace(/\bPAGE-1\b/, 'PAGE-99')}\n`);
    const res = runCommand(process.execPath, ['--test', testPath], tmpDir);
    assert.notEqual(res.status, 0, `Expected ${testPath} to fail on uncovered prose requirement PAGE-99`);
  });

  withTempRepoCopy(this.root, (tmpDir) => {
    const featurePath = path.join(tmpDir, 'spec/features/01-course-pages.feature');
    const original = fs.readFileSync(featurePath, 'utf8');
    fs.writeFileSync(featurePath, `${original}\n    Then an undefined living spec step that does not exist\n`);
    const res = runCommand(process.execPath, ['--test', testPath], tmpDir);
    assert.notEqual(res.status, 0, `Expected ${testPath} to fail on an undefined Gherkin step`);
  });

  withTempRepoCopy(this.root, (tmpDir) => {
    const prosePath = path.join(tmpDir, 'spec/prose/01-course-pages.md');
    const proseWithoutPage5 = fs.readFileSync(prosePath, 'utf8')
      .split('\n')
      .filter((line) => !/\bPAGE-5\b/.test(line))
      .join('\n');
    fs.writeFileSync(prosePath, proseWithoutPage5);

    const featurePath = path.join(tmpDir, 'spec/features/01-course-pages.feature');
    const featureLines = fs.readFileSync(featurePath, 'utf8').split('\n');
    const pruned = [];
    let skipping = false;
    for (const line of featureLines) {
      if (/^\s*@PAGE-5\b/.test(line)) {
        skipping = true;
        continue;
      }
      if (skipping && /^\s*(?:@|Scenario(?:\s+Outline)?:)/.test(line)) {
        skipping = false;
      }
      if (!skipping) pruned.push(line);
    }
    assert.equal(pruned.length < featureLines.length, true, 'Expected @PAGE-5 scenario to be removed from 01-course-pages.feature');
    fs.writeFileSync(featurePath, pruned.join('\n'));

    const res = runCommand(process.execPath, ['--test', testPath], tmpDir);
    assert.notEqual(res.status, 0, `Expected ${testPath} to fail when steps from the removed PAGE-5 scenario become unused`);
  });
});

Then('living-spec-checked-by-every-build: the living specification features contain no pinned prices, launch-status copy, temporary seasonal bundle copy, or content-hashed media filenames', function () {
  for (const chapter of CHAPTER_REQUIREMENTS) {
    const featurePath = path.join(this.root, chapter.feature);
    assert.equal(fs.existsSync(featurePath), true, `Missing feature file: ${chapter.feature}`);
    const content = fs.readFileSync(featurePath, 'utf8');
    for (const { label, regex } of VOLATILE_PATTERNS) {
      assert.equal(regex.test(content), false, `Found ${label} (${regex}) in ${chapter.feature}`);
    }
  }
});

Then('living-spec-checked-by-every-build: {string} documents the structure and explains why there is no Quint model', function (readmePath) {
  const fullPath = path.join(this.root, readmePath);
  assert.equal(fs.existsSync(fullPath), true, `Expected ${readmePath} to exist`);
  const content = fs.readFileSync(fullPath, 'utf8');
  assert.equal(content.includes('no Quint model'), true, `Expected ${readmePath} to explain why there is no Quint model`);
});

Then('living-spec-checked-by-every-build: all living specification chapters, features, and runner files exist covering all 13 requirements', function () {
  for (const relPath of REQUIRED_SPEC_FILES) {
    assert.equal(fs.existsSync(path.join(this.root, relPath)), true, `Missing required spec file: ${relPath}`);
  }
  for (const chapter of CHAPTER_REQUIREMENTS) {
    const proseText = fs.readFileSync(path.join(this.root, chapter.prose), 'utf8');
    const featureText = fs.readFileSync(path.join(this.root, chapter.feature), 'utf8');
    for (const id of chapter.ids) {
      assert.equal(proseText.includes(id), true, `Expected ${chapter.prose} to define ${id}`);
      assert.equal(featureText.includes(id), true, `Expected ${chapter.feature} to cover ${id}`);
    }
  }
});

Then('living-spec-checked-by-every-build: {string} and {string} are unchanged from baseline', function (pkgPath, lockPath) {
  for (const relPath of [pkgPath, lockPath]) {
    const actualHash = sha256File(path.join(this.root, relPath));
    assert.equal(actualHash, BASELINE_HASHES[relPath], `Expected ${relPath} to remain unchanged from baseline`);
  }
});

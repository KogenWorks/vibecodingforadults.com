export function parseFeature(source, filename) {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  let feature = null;
  let pendingTags = [];
  let ruleTags = [];
  let container = null;
  let backgroundSteps = [];
  let current = null;
  let examples = null;
  let i = 0;

  const parseTags = (line) => line.trim().split(/\s+/).filter(Boolean);
  const parseRow = (line) => line.trim().slice(1, -1).split('|').map((cell) => cell.trim());

  const flushScenario = () => {
    if (!current) return;
    if (current.isBackground) {
      backgroundSteps = current.steps;
    } else if (current.isOutline) {
      if (!examples || examples.rows.length === 0) {
        throw new Error(`${filename}:${current.line}: Scenario Outline has no Examples rows`);
      }
      for (const row of examples.rows) {
        const sub = (text) => examples.headers.reduce((acc, h, idx) => acc.replaceAll(`<${h}>`, row[idx] ?? ''), text);
        const steps = [...backgroundSteps, ...current.steps.map((s) => ({
          ...s,
          text: sub(s.text),
          docString: s.docString === null ? null : sub(s.docString),
          table: s.table === null ? null : s.table.map((r) => r.map(sub)),
        }))];
        feature.scenarios.push({
          name: sub(current.name),
          line: current.line,
          tags: current.tags,
          ownSteps: current.steps,
          steps,
        });
      }
    } else {
      feature.scenarios.push({
        name: current.name,
        line: current.line,
        tags: current.tags,
        ownSteps: current.steps,
        steps: [...backgroundSteps, ...current.steps],
      });
    }
    current = null;
    examples = null;
  };

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();
    const lineNo = i + 1;
    i++;

    if (!trimmed || trimmed.startsWith('#')) continue;

    if (trimmed.startsWith('@')) {
      pendingTags.push(...parseTags(trimmed));
      continue;
    }

    if (trimmed.startsWith('Feature:')) {
      if (feature) throw new Error(`${filename}:${lineNo}: duplicate Feature`);
      feature = {
        file: filename,
        name: trimmed.slice('Feature:'.length).trim(),
        tags: pendingTags,
        scenarios: [],
      };
      pendingTags = [];
      container = 'feature';
      continue;
    }

    if (!feature) throw new Error(`${filename}:${lineNo}: expected Feature before "${trimmed}"`);

    if (trimmed.startsWith('Rule:')) {
      flushScenario();
      ruleTags = pendingTags;
      pendingTags = [];
      backgroundSteps = [];
      container = 'rule';
      continue;
    }

    if (trimmed.startsWith('Background:')) {
      flushScenario();
      current = { isBackground: true, isOutline: false, name: 'Background', line: lineNo, tags: [], steps: [] };
      pendingTags = [];
      container = 'steps';
      continue;
    }

    const outlineMatch = /^Scenario Outline:\s*(.*)$/.exec(trimmed);
    const scenarioMatch = /^Scenario:\s*(.*)$/.exec(trimmed);
    if (outlineMatch || scenarioMatch) {
      flushScenario();
      current = {
        isBackground: false,
        isOutline: Boolean(outlineMatch),
        name: (outlineMatch || scenarioMatch)[1].trim(),
        line: lineNo,
        tags: [...feature.tags, ...ruleTags, ...pendingTags],
        steps: [],
      };
      pendingTags = [];
      container = 'steps';
      continue;
    }

    if (trimmed.startsWith('Examples:')) {
      if (!current || !current.isOutline) throw new Error(`${filename}:${lineNo}: Examples outside Scenario Outline`);
      examples = { headers: null, rows: [] };
      container = 'examples';
      continue;
    }

    if (trimmed === '"""') {
      if (!current || current.steps.length === 0) throw new Error(`${filename}:${lineNo}: docstring without step`);
      const indent = raw.indexOf('"""');
      const docLines = [];
      let closed = false;
      while (i < lines.length) {
        const dl = lines[i];
        i++;
        if (dl.trim() === '"""') {
          closed = true;
          break;
        }
        docLines.push(dl.length >= indent && dl.slice(0, indent).trim() === '' ? dl.slice(indent) : dl);
      }
      if (!closed) throw new Error(`${filename}:${lineNo}: unterminated docstring`);
      current.steps[current.steps.length - 1].docString = docLines.join('\n');
      continue;
    }

    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const cells = parseRow(trimmed);
      if (container === 'examples' && examples) {
        if (!examples.headers) examples.headers = cells;
        else examples.rows.push(cells);
        continue;
      }
      if (!current || current.steps.length === 0) throw new Error(`${filename}:${lineNo}: table without step`);
      const step = current.steps[current.steps.length - 1];
      if (!step.table) step.table = [];
      step.table.push(cells);
      continue;
    }

    const stepMatch = /^(Given|When|Then|And|But)\s+(.+)$/.exec(trimmed);
    if (stepMatch && current) {
      current.steps.push({
        keyword: stepMatch[1],
        text: stepMatch[2].trim(),
        line: lineNo,
        docString: null,
        table: null,
      });
      continue;
    }

    if (container === 'feature' || container === 'rule') continue;
    throw new Error(`${filename}:${lineNo}: unexpected line "${trimmed}"`);
  }

  flushScenario();
  if (!feature) throw new Error(`${filename}: missing Feature`);
  return feature;
}

export function tableObjects(table) {
  if (!table || table.length < 2) throw new Error('Expected a data table with header and at least one row');
  const headers = table[0];
  return table.slice(1).map((row) => Object.fromEntries(headers.map((h, idx) => [h, row[idx] ?? ''])));
}

export function parseFeature(source, filePath) {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  let featureName = '';
  let featureTags = [];
  const scenarios = [];
  let pendingTags = [];
  let currentScenario = null;

  for (let index = 0; index < lines.length; index += 1) {
    const lineNumber = index + 1;
    const trimmed = lines[index].trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (trimmed.startsWith('@')) {
      const tags = trimmed.split(/\s+/).filter((token) => token.startsWith('@'));
      pendingTags.push(...tags);
      continue;
    }

    if (trimmed.startsWith('Feature:')) {
      featureName = trimmed.slice('Feature:'.length).trim();
      featureTags = pendingTags;
      pendingTags = [];
      continue;
    }

    if (trimmed.startsWith('Scenario:')) {
      currentScenario = {
        name: trimmed.slice('Scenario:'.length).trim(),
        tags: [...featureTags, ...pendingTags],
        line: lineNumber,
        steps: [],
      };
      pendingTags = [];
      scenarios.push(currentScenario);
      continue;
    }

    const stepMatch = /^(Given|When|Then|And|But)\s+(.+)$/.exec(trimmed);
    if (stepMatch) {
      if (!currentScenario) {
        throw new Error(`Step outside scenario at ${filePath}:${lineNumber}`);
      }
      currentScenario.steps.push({
        keyword: stepMatch[1],
        text: stepMatch[2].trim(),
        line: lineNumber,
      });
      continue;
    }

    if (currentScenario) {
      throw new Error(`Unrecognized Gherkin line at ${filePath}:${lineNumber}: ${trimmed}`);
    }
  }

  if (!featureName) {
    throw new Error(`Missing Feature declaration in ${filePath}`);
  }

  return {
    file: filePath,
    name: featureName,
    tags: featureTags,
    scenarios,
  };
}

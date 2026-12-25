import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const inputs = ['src', 'public', 'scripts', 'agent-site.json', 'astro.config.mjs', 'package.json'];
const sentinel = path.join(root, 'dist', '_routes.json');
const indexHtml = path.join(root, 'dist', 'index.html');

function newestMtime(target) {
  if (!fs.existsSync(target)) return 0;
  const stat = fs.statSync(target);
  let newest = stat.mtimeMs;
  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
      if (entry.name === '__pycache__') continue;
      const child = newestMtime(path.join(target, entry.name));
      if (child > newest) newest = child;
    }
  }
  return newest;
}

let needsBuild = process.env.SPEC_REBUILD === '1' || !fs.existsSync(sentinel) || !fs.existsSync(indexHtml);
if (!needsBuild) {
  const sentinelMtime = fs.statSync(sentinel).mtimeMs;
  for (const rel of inputs) {
    if (newestMtime(path.join(root, rel)) >= sentinelMtime) {
      needsBuild = true;
      break;
    }
  }
}

if (needsBuild) {
  fs.rmSync(sentinel, { force: true });
  execFileSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' });
  if (!fs.existsSync(sentinel) || !fs.existsSync(indexHtml)) {
    throw new Error('npm run build did not produce dist/_routes.json and dist/index.html');
  }
}

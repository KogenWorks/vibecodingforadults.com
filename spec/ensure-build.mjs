import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const routesPath = path.join(root, 'dist', '_routes.json');
const indexPath = path.join(root, 'dist', 'index.html');

function latestMtime(targetPath) {
  if (!fs.existsSync(targetPath)) return 0;
  const stat = fs.statSync(targetPath);
  if (!stat.isDirectory()) return stat.mtimeMs;
  let newest = stat.mtimeMs;
  for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
    const childMtime = latestMtime(path.join(targetPath, entry.name));
    if (childMtime > newest) newest = childMtime;
  }
  return newest;
}

const inputPaths = [
  'package.json',
  'astro.config.mjs',
  'agent-site.json',
  'src',
  'public',
  'scripts',
];

let needsBuild = !fs.existsSync(routesPath) || !fs.existsSync(indexPath);

if (!needsBuild) {
  const routesMtime = fs.statSync(routesPath).mtimeMs;
  for (const rel of inputPaths) {
    if (latestMtime(path.join(root, rel)) > routesMtime) {
      needsBuild = true;
      break;
    }
  }
}

if (needsBuild) {
  execFileSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' });
}

if (!fs.existsSync(routesPath) || !fs.existsSync(indexPath)) {
  throw new Error('Build did not produce both dist/_routes.json and dist/index.html');
}

import { readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';

const localPreview = process.env.PUBLIC_COURSE_ORIGIN === 'http://localhost:3111';
const productionPolicy = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8')
  .match(/^  Content-Security-Policy: (.+)$/m)[1];
const previewPolicy = localPreview
  ? productionPolicy.replace('https://course.vibecodingforadults.com/buy', 'http://localhost:3111/buy')
  : productionPolicy;

export default defineConfig({
  output: 'static',
  trailingSlash: 'always',
  build: { inlineStylesheets: 'always' },
  vite: { preview: { headers: { 'Content-Security-Policy': previewPolicy } } },
});

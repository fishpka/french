import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const configPath = path.join(repoRoot, 'src/data/seoPages.json');

export const repoPaths = {
  root: repoRoot,
  publicDir: path.join(repoRoot, 'public'),
  distDir: path.join(repoRoot, 'dist'),
  indexHtml: path.join(repoRoot, 'index.html'),
  seoAudit: path.join(repoRoot, 'docs/seo-audit.md'),
};

export function readSeoConfig() {
  return JSON.parse(fs.readFileSync(configPath, 'utf8'));
}

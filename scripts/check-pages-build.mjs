// Verifies that both pages only reference assets that resolve correctly
// when served from a GitHub Pages subpath. PAGES_BASE (a commit's folder, e.g.
// /pr-preview/pr-3/1edf3c2/ on last-stand.cc) is required for preview builds;
// production builds use relative ('./') paths.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const base = process.env.PAGES_BASE || './';
for (const page of ['index.html', 'play.html']) {
  const html = readFileSync(join(repositoryRoot, 'dist', page), 'utf8');
  const references = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1]);
  const local = references.filter((reference) => !/^(data:|https?:|#)/.test(reference));
  const invalid = local.filter((reference) => !reference.startsWith(base));

  if (local.length === 0) throw new Error(`${page} contains no local asset references.`);
  if (invalid.length) throw new Error(`${page} paths without ${base}: ${invalid.join(', ')}`);
  console.log(`GitHub Pages ${page}: PASS (${local.length} references, base ${base})`);
}

// Verifies that all pages only reference assets that resolve correctly
// when served from a GitHub Pages subpath. PAGES_BASE (a commit's folder, e.g.
// /pr-preview/pr-3/1edf3c2/ on last-stand.cc) is required for preview builds;
// production builds use relative ('./') paths.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const base = process.env.PAGES_BASE || './';
for (const page of ['index.html', 'heroes.html', 'pictures.html', 'play.html']) {
  const html = readFileSync(join(repositoryRoot, 'dist', page), 'utf8');
  const references = [...html.matchAll(/(?:src|href|data-full)="([^"]+)"/g)].map((match) => match[1]);
  const local = references.filter((reference) => !/^(data:|https?:|#)/.test(reference));
  const invalid = local.filter((reference) => !reference.startsWith(base));

  if (local.length === 0) throw new Error(`${page} contains no local asset references.`);
  if (invalid.length) throw new Error(`${page} paths without ${base}: ${invalid.join(', ')}`);
  console.log(`GitHub Pages ${page}: PASS (${local.length} references, base ${base})`);
}

// Every worker and the page import the same generated module, also available offline.
const dist = join(repositoryRoot, 'dist');
const assets = join(dist, 'assets');
const modules = readdirSync(assets).filter(file => file.endsWith('.js'));
const glue = readFileSync(join(repositoryRoot, 'src/engine/pkg/bulwark.js'), 'utf8');
const headers = [...glue.matchAll(/^const binary = '([A-Za-z0-9+/]{80})/gm)].map(match => match[1]);
if (headers.length !== 2 || new Set(headers).size !== 2) throw Error('Missing browser or simulation Wasm');
const holders = modules.filter(file => {
  const text = readFileSync(join(assets, file), 'utf8');
  const counts = headers.map(prefix => text.split(prefix).length - 1);
  if (counts.every(n => n === 0)) return false;
  if (counts.some(n => n !== 1)) throw Error('Missing or duplicate Wasm in ' + file);
  return true;
});
if (holders.length !== 1 || !holders[0].startsWith('bulwark-browser-')) {
  throw Error('Expected one shared Bulwark browser module, found ' + holders.join(', '));
}
if (!readFileSync(join(dist, 'sw.js'), 'utf8').includes('assets/' + holders[0])) {
  throw Error('The offline build is missing the shared browser module');
}

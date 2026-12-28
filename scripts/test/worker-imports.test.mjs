// The worker-imports gate (`scripts/worker-imports.mjs`) on a planted tree: a house's builder whose kit reaches
// the page's input (the canary it must catch), type-only imports it must pass over, and the ways a module names the
// page or hides that it doesn't (comments, strings, a property of the same name).
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { ENTRIES, policyOf, WITHOUT_A_PAGE } from '../workerImports/entries.mjs';
import { crossingLine, fails, judge, summary } from '../workerImports/gate.mjs';
import { entriesIn, globbed, moduleReader, resolveImport, walk } from '../workerImports/graph.mjs';
import { blanked, domNamesIn, globsOf, importsOf, typeOnly } from '../workerImports/source.mjs';

const ROOT = resolve('/planted');
const SRC = resolve(ROOT, 'src');

/** The planted tree: the inn's builder and what it loads, by path under `src`. */
const TREE = {
  'world/houses/inn.ts': [
    'import type { G } from \'../../state\';',
    'import { type Bus, type Topic } from \'../../events\';',
    'import { table } from \'./innKit\';',
    'export * from \'./innShapes\';',
    '// import { menu } from \'../../ui/menu\';',
    'const said = \'the window\';',
    'let engine: import(\'../../engine/index\').Engine | null = null;',
    'export async function later() { return (await import(\'./innLazy\')).ale; }',
  ].join('\n'),
  'world/houses/innKit.ts': 'import { lerp } from \'../../util\';\nexport const table = lerp;',
  'util.ts': 'import { keys } from \'./core/input\';\nexport const lerp = (a, b) => a + b + keys;',
  'world/houses/innShapes.ts': 'export const canvas = document.createElement(\'canvas\');',
  'world/houses/innLazy.ts': 'import { send } from \'../../net/link\';\nexport const ale = send;',
  'core/input.ts': 'import { after } from \'../fx/after\';\nexport const keys = after;',
  'fx/after.ts': 'export const after = window.innerWidth;',
  'net/link.ts': 'export const send = 1;',
  'state.ts': 'export const G = {};',
  'events.ts': 'export const bus = {};',
  'engine/index.ts': 'export const engine = 1;',
  'world/oven.worker.ts': 'import { keys } from \'../core/input\';\nexport const heat = keys;',
};

/** A disk of the planted tree, `changes` (path to text, or null to take a file away) over it. */
function plantedDisk(changes = {}) {
  const tree = { ...TREE, ...changes };
  const files = new Map(Object.entries(tree).filter(([, text]) => text !== null)
    .map(([path, text]) => [resolve(SRC, path), text]));
  return { read: (file) => files.get(file), isFile: (file) => files.has(file), files: [...files.keys()] };
}

/** The inn's verdict on the planted disk, with its policy. */
function innVerdict(changes = {}, policy = { held: true, allowed: {} }) {
  const reached = walk(resolve(SRC, 'world/houses/inn.ts'), moduleReader(SRC, plantedDisk(changes)));
  return judge('src/world/houses/inn.ts', reached, policy);
}

/** An entry's verdict on the planted disk under the policy its path gives it, named or not. */
function verdictByPath(entry) {
  const reached = walk(resolve(ROOT, entry), moduleReader(SRC, plantedDisk()));
  return judge(entry, reached, policyOf(entry));
}

const paths = (modules) => modules.map((module) => module.path).sort();

test('source: comments are blanked, lines kept; strings too when asked, never their quotes', () => {
  const text = 'a = \'//x\'; // gone\nb = `t ${ "in" } \\` //`; /* c\n d */ e';
  assert.equal(blanked(text), 'a = \'//x\';        \nb = `t ${ "in" } \\` //`;     \n      e');
  assert.equal(blanked(text, { strings: true }), 'a = \'   \';        \nb = `  ${ "  " }      `;     \n      e');
});

test('source: a type-only clause loads nothing; a clause with one value does', () => {
  assert.equal(typeOnly('type { A }'), true);
  assert.equal(typeOnly('{ type A, type B }'), true);
  assert.equal(typeOnly('{ type A, B }'), false);
  assert.equal(typeOnly('Default, { type A }'), false);
  assert.equal(typeOnly('* as all'), false);
});

test('source: imports, re-exports and dynamic imports load; types, comments and strings do not', () => {
  assert.deepEqual(importsOf(TREE['world/houses/inn.ts']), ['./innKit', './innShapes', './innLazy']);
  const multiLine = 'import {\n  a,\n  b,\n} from "./x";\nimport \'./effects\';\nimport(\'./y\').then(go);';
  assert.deepEqual(importsOf(multiLine), ['./x', './effects', './y']);
  assert.deepEqual(importsOf('type T = typeof import(\'./z\');\nconst s = "import x from \'./w\'";'), []);
});

test('source: the page\'s globals are named where code uses them, never as a property, comment or string', () => {
  assert.deepEqual(domNamesIn('const w = window.innerWidth; localStorage.getItem(k);'), ['window', 'localStorage']);
  assert.deepEqual(domNamesIn('opts.window = 1; const documents = x; // document\nsay(\'window\');'), []);
  assert.deepEqual(domNamesIn('const gore = { reach: 1.9,\n  window: 0.16, hurt: 0.75 };'), []);
  assert.deepEqual(domNamesIn('const w = wide ? window : frame;'), ['window']);
  assert.deepEqual(domNamesIn('fit(frame, window);'), ['window']);
  // (a class's field of the same name, first on its line: a foot's stride window)
  assert.deepEqual(domNamesIn('class Foot {\n  window = 0;\n  lift = 1;\n}'), []);
  assert.deepEqual(domNamesIn('if (x)\n  window === top;'), ['window']);
});

test('source: a glob\'s patterns are read, one or a list, past a type argument holding brackets of its own', () => {
  const text = [
    'const MODELS = import.meta.glob<Model>(\'./trophies/*.ts\', { eager: true });',
    'const LIVES = import.meta.glob<(t: Node) => Life>([\'./lives/*.ts\', \'!./lives/old.ts\'], { eager: true });',
    '// import.meta.glob(\'./commented/*.ts\')',
    'const said = "import.meta.glob(\'./quoted/*.ts\')";',
  ].join('\n');
  assert.deepEqual(globsOf(text), [['./trophies/*.ts'], ['./lives/*.ts', '!./lives/old.ts']]);
});

test('graph: a glob loads what it matches, a folder deep only by `**`, less what a `!` pattern matches', () => {
  const disk = plantedDisk({ 'a/one.ts': '', 'a/two.ts': '', 'a/deep/three.ts': '', 'a/old.ts': '' });
  const from = resolve(SRC, 'a/main.ts');
  const found = (patterns) => globbed(from, patterns, disk).map((file) => file.slice(SRC.length + 1).split('\\').join('/'));
  assert.deepEqual(found(['./*.ts', '!./old.ts']).sort(), ['a/one.ts', 'a/two.ts']);
  assert.deepEqual(found(['./**/*.ts']).sort(), ['a/deep/three.ts', 'a/old.ts', 'a/one.ts', 'a/two.ts']);
  assert.deepEqual(found(['@/a/*.ts']), []);
});

test('gate: a module a glob loads is walked, and its page import caught (the canary: a model reaching the page)', () => {
  const untangled = {
    'util.ts': 'export const lerp = (a, b) => a + b;',
    'world/houses/innShapes.ts': 'export const canvas = new OffscreenCanvas(1, 1);',
    'world/houses/innLazy.ts': 'export const ale = 1;',
    'world/houses/innKit.ts': 'export const table = 1;\nconst SIGNS = import.meta.glob(\'./signs/*.ts\', { eager: true });',
    'world/houses/signs/ale.ts': 'export const sign = document.title;',
  };
  const verdict = innVerdict(untangled);
  assert.deepEqual(verdict.crossings.map(crossingLine), ['world/houses/innKit.ts > world/houses/signs/ale.ts (document)']);
  assert.equal(fails(verdict), true);
});

test('graph: a specifier finds its file by the spellings TypeScript allows; a bundler\'s query is not followed', () => {
  const disk = plantedDisk({ 'a/b.ts': '', 'a/c/index.ts': '' });
  const from = resolve(SRC, 'a/main.ts');
  assert.equal(resolveImport(from, './b', disk), resolve(SRC, 'a/b.ts'));
  assert.equal(resolveImport(from, './b.js', disk), resolve(SRC, 'a/b.ts'));
  assert.equal(resolveImport(from, './c', disk), resolve(SRC, 'a/c/index.ts'));
  assert.equal(resolveImport(from, './b?worker', disk), null);
  assert.equal(resolveImport(from, 'meshoptimizer', disk), null);
});

test('gate: the canary, a kit reaching the page\'s input, is caught with the chain that reaches it', () => {
  const verdict = innVerdict();
  assert.deepEqual(paths(verdict.page), ['core/input.ts', 'fx/after.ts', 'net/link.ts', 'world/houses/innShapes.ts']);
  assert.deepEqual(verdict.crossings.map(crossingLine).sort(), [
    'world/houses/innKit.ts > util.ts > core/input.ts (core/input)',
    'world/houses/innLazy.ts > net/link.ts (net)',
    'world/houses/innShapes.ts (document)',
  ]);
  assert.equal(fails(verdict), true);
});

test('gate: what is behind a page module is counted, but is that module\'s to untangle, never a crossing', () => {
  const verdict = innVerdict();
  assert.ok(paths(verdict.page).includes('fx/after.ts'));
  assert.ok(!paths(verdict.crossings).includes('fx/after.ts'));
});

test('gate: the inn untangled (its canary, shapes and lazy part taken out) is clean and passes held', () => {
  const clean = innVerdict({
    'util.ts': 'export const lerp = (a, b) => a + b;',
    'world/houses/innShapes.ts': 'export const canvas = new OffscreenCanvas(1, 1);',
    'world/houses/innLazy.ts': 'export const ale = 1;',
  });
  assert.deepEqual(clean.page, []);
  assert.equal(fails(clean), false);
});

test('gate: an entry not held only warns; an allowed module passes, and one no longer reached is named', () => {
  const policy = { held: false, allowed: { 'net/link.ts': 'planted', 'ui/gone.ts': 'planted' } };
  const verdict = innVerdict({}, policy);
  assert.equal(fails(verdict), false);
  assert.ok(!paths(verdict.page).includes('net/link.ts'));
  assert.deepEqual(verdict.stale, ['ui/gone.ts']);
  assert.equal(fails({ ...verdict, held: true, page: [] }), true);
  assert.match(summary([verdict], { modules: 12, page: 4 }), /`ui\/gone\.ts` is allowed but no longer reached/);
});

test('gate: a module that does without the page is any worker\'s; what it loads is still held', () => {
  const [free] = Object.keys(WITHOUT_A_PAGE);
  const policy = { held: true, allowed: {} };
  const reached = (path) => ({ path, reasons: ['localStorage'], imports: [] });
  const entry = (imports) => ({ path: 'world/oven.worker.ts', reasons: [], imports });
  assert.equal(fails(judge('src/world/oven.worker.ts', [entry([free]), reached(free)], policy)), false);
  const other = 'core/cookies.ts';
  assert.equal(fails(judge('src/world/oven.worker.ts', [entry([other]), reached(other)], policy)), true);
});

test('entries: the houses\' builders and every worker, never a test; the policy names real paths, sorted', () => {
  const files = ['src/world/houses/inn.ts', 'src/world/houses/inn.test.ts', 'src/world/houses/kit/a.ts',
    'src/core/pbr.worker.ts', 'src/core/pbr.ts', 'tools/x.worker.ts'];
  assert.deepEqual(entriesIn(files), ['src/core/pbr.worker.ts', 'src/world/houses/inn.ts']);
  const named = Object.keys(ENTRIES);
  assert.deepEqual(named, [...named].sort());
  for (const policy of Object.values(ENTRIES)) {
    assert.equal(typeof policy.held, 'boolean');
    for (const why of Object.values(policy.allowed)) assert.ok(why.length > 10);
  }
});

test('entries: a worker no one named is held and fails on its first page import; a builder only warns', () => {
  const worker = verdictByPath('src/world/oven.worker.ts');
  assert.equal(worker.held, true);
  assert.deepEqual(worker.crossings.map(crossingLine), ['core/input.ts (core/input)']);
  assert.equal(fails(worker), true);
  const builder = verdictByPath('src/world/houses/inn.ts');
  assert.equal(builder.held, false);
  assert.ok(builder.page.length > 0);
  assert.equal(fails(builder), false);
});

test('entries: the list overrides an entry\'s kind; one it doesn\'t name gets its kind\'s, allowed nothing', () => {
  for (const [entry, policy] of Object.entries(ENTRIES)) assert.equal(policyOf(entry), policy);
  assert.deepEqual(policyOf('src/core/new.worker.ts'), { held: true, allowed: {} });
  assert.deepEqual(policyOf('src/world/houses/new.ts'), { held: false, allowed: {} });
});

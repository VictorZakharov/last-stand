// node/commits.mjs: the exported tree's stand-ins for the scene API (`apiStandIn`): a tree from before the API is
// handed three's under the API's names where sceneApi.ts asks, and a tree with the API, or another importer, isn't.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { OUT } from '../node/paths.mjs';
import { apiStandIn, exportedTreePaths } from '../node/commits.mjs';

/** A tree of its own under the lab's out folder, with the API's index or without; removed by `done`. */
function treeOf(hasApi) {
  mkdirSync(OUT, { recursive: true });
  const root = mkdtempSync(join(OUT, 'api-stand-in-'));
  if (hasApi) {
    mkdirSync(join(root, 'src/engine/api'), { recursive: true });
    writeFileSync(join(root, 'src/engine/api/index.ts'), '');
  }
  return { root, done: () => rmSync(root, { recursive: true, force: true }) };
}

test('a worker comparison reads only the archived build’s own renderer state', t => {
  const tree = treeOf(false);
  t.after(tree.done);
  const repo = join(OUT, 'working-copy');
  const pkg = join(tree.root, 'src/engine/pkg');
  const id = join(pkg, 'bulwark.js').replaceAll('\\', '/');
  const code = 'export class Engine {}';
  assert.equal(exportedTreePaths(tree.root, repo).transform(code, id), undefined);
  mkdirSync(join(pkg, 'runtime'), { recursive: true });
  writeFileSync(join(pkg, 'runtime/delivery.ts'), '');
  const old = exportedTreePaths(tree.root, repo);
  assert.equal(old.transform(code, id).code, code + "\nexport { delivery } from './runtime/delivery.ts';");
  assert.equal(old.transform(code, join(repo, 'src/engine/pkg/bulwark.js')), undefined);
  writeFileSync(join(pkg, 'runtime/webglBindings.ts'), '');
  const both = exportedTreePaths(tree.root, repo).transform(code, id).code;
  assert.equal(both, old.transform(code, id).code + "\nexport { webglBindings } from './runtime/webglBindings.ts';");
});

test('shared ez-tree sources use the exported revision’s Bulwark adapter only where present', t => {
  const tree = treeOf(false);
  t.after(tree.done);
  const repo = join(OUT, 'working-copy');
  const importer = join(repo, 'node_modules/@dgreenheck/ez-tree/src/lib/tree.js');
  const plugin = exportedTreePaths(tree.root, repo);
  assert.equal(plugin.resolveId('three', importer), null);
  const adapter = join(tree.root, 'src/world/ezTreeThree.ts');
  mkdirSync(join(tree.root, 'src/world'), { recursive: true });
  writeFileSync(adapter, '');
  assert.equal(plugin.resolveId('three', importer), adapter);
  assert.equal(plugin.resolveId('./textures', importer), join(tree.root, 'src/world/ezTreeTextures.ts'));
  assert.equal(plugin.resolveId('three', join(repo, 'src/main.ts')), null);
  assert.equal(plugin.resolveId('three/examples', importer), null);
});

test('an exported tree\'s workers find the shared ez-tree\'s adapter too, before their own plugins', t => {
  const tree = treeOf(false);
  t.after(tree.done);
  const repo = join(OUT, 'working-copy');
  const importer = join(repo, 'node_modules/@dgreenheck/ez-tree/src/lib/tree.js');
  const adapter = join(tree.root, 'src/world/ezTreeThree.ts');
  mkdirSync(join(tree.root, 'src/world'), { recursive: true });
  writeFileSync(adapter, '');
  const treesOwn = { name: 'bulwark-trees' };
  const config = { worker: { format: 'es', plugins: () => [treesOwn] } };
  exportedTreePaths(tree.root, repo).config(config);
  const [paths, own] = config.worker.plugins();
  assert.equal(paths.resolveId('three', importer), adapter);
  assert.equal(own, treesOwn);
  assert.equal(config.worker.format, 'es');
  // (a tree from before its workers had plugins)
  const older = {};
  exportedTreePaths(tree.root, repo).config(older);
  assert.equal(older.worker.plugins().length, 1);
});

test('a tree without the API is handed the stand-ins where sceneApi.ts asks', () => {
  const tree = treeOf(false);
  const importer = join(tree.root, 'tools/lab/page/sceneApi.ts');
  try {
    const index = apiStandIn(tree.root, '../../../src/engine/api/index.ts', importer);
    const shapes = apiStandIn(tree.root, '../../../src/engine/api/shapes/index.ts', importer);
    assert.equal(index, join(tree.root, 'tools/lab/page/threeAsApi.js'));
    assert.equal(shapes, join(tree.root, 'tools/lab/page/threeShapes.js'));
  } finally {
    tree.done();
  }
});

test('a tree with the API keeps its own, and another importer is left alone', () => {
  const withApi = treeOf(true);
  const without = treeOf(false);
  try {
    const sceneApi = join(withApi.root, 'tools/lab/page/sceneApi.ts');
    assert.equal(apiStandIn(withApi.root, '../../../src/engine/api/index.ts', sceneApi), null);
    const game = join(without.root, 'src/main.ts');
    assert.equal(apiStandIn(without.root, './engine/api/index.ts', game), null);
    const other = join(without.root, 'tools/lab/page/sceneApi.ts');
    assert.equal(apiStandIn(without.root, './lab.ts', other), null);
  } finally {
    withApi.done();
    without.done();
  }
});

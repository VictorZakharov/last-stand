// Names given up are gone from the tree: the Trial's boss was the Lantern Warden until round 19 (Kenneth: "rename the
// boss to The Deepstone Guardian"), and its foe id `warden`. The wall statues (the old builders' Wardens), the
// Bell-Warden and the Warden's Horn keep their names, so the bare word is never sought, only the boss's own forms.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

/** what a name given up was written as: its words, its kebab and camel cases, and its foe id in code */
const GIVEN_UP = [
  /lantern[ _-]?warden/i,
  /ENEMIES\.warden\b/,
  /foesOf\('warden'\)/,
  /model: 'warden'/,
];

/** this test itself names them */
const SELF = 'tools/lab/test/oldNames.test.mjs';

/** The lines of the tree's text files that write a name given up, as `path:line: text`. */
function oldNamesIn(files, read) {
  const found = [];
  for (const path of files) {
    let text;
    try {
      text = read(path);
    } catch {
      continue;
    }
    for (const [index, line] of text.split('\n').entries()) {
      if (GIVEN_UP.some((pattern) => pattern.test(line))) found.push(`${path}:${index + 1}: ${line.trim()}`);
    }
  }
  return found;
}

/** The repository's tracked text files, this test left out (scratch in `.tmp` isn't the tree's). */
function treeFiles() {
  const listed = execFileSync('git', ['ls-files'], { encoding: 'utf8' });
  const binary = /\.(png|jpe?g|webp|mp3|wav|woff2?|wasm|ico)$/;
  return listed.split('\n').filter((path) => path && path !== SELF && !binary.test(path));
}

test('no name given up is left in the tree', () => {
  assert.deepEqual(oldNamesIn(treeFiles(), (path) => readFileSync(path, 'utf8')), []);
});

test('canary: a name given up is found where it is written', () => {
  const files = { 'a.ts': "name: 'The Lantern Warden'", 'b.ts': 'ENEMIES.warden.name', 'c.ts': 'the Wardens carved' };
  const found = oldNamesIn(Object.keys(files), (path) => files[path]);
  assert.equal(found.length, 2, found.join('\n'));
});

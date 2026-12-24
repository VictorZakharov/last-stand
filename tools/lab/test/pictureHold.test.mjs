// A run's pictures held on disk (node/pictureHold.mjs): read as before while held, moved as they're written and read
// from there after, two of one name never read as each other, a report kept as JSON whole.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { textWithPictureFiles } from '../node/commandKit.mjs';
import { PictureHold, placePicture } from '../node/pictureHold.mjs';

const urlOf = (text) => `data:image/png;base64,${Buffer.from(text).toString('base64')}`;
const momentOf = (label, text) => ({ label, tiles: [{ view: 'screen', png: urlOf(text), width: 8 }], notes: ['n'] });

/** `run` given a folder of its own and a hold in it, both gone after. */
function withHold(run) {
  const root = mkdtempSync(join(tmpdir(), 'lab-hold-'));
  const hold = new PictureHold(join(root, 'tmp'));
  try {
    run(hold, root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('a held moment reads as it did, its picture on disk', () => {
  withHold((hold) => {
    const held = hold.take(momentOf('one', 'first'));
    assert.deepEqual(JSON.parse(JSON.stringify(held)), momentOf('one', 'first'));
    assert.equal(readdirSync(hold.dir).length, 1);
  });
});

test('a tile with no picture is left as it is, and nothing is made for it', () => {
  withHold((hold) => {
    const moment = { label: 'none', tiles: [{ view: 'screen' }], notes: [] };
    assert.deepEqual(hold.take(moment), moment);
    assert.equal(hold.dir, null);
  });
});

test('a picture written is moved, and read back from where it went once the hold lets go', () => {
  withHold((hold, root) => {
    const [tile] = hold.take(momentOf('one', 'first')).tiles;
    const file = join(root, 'one.png');
    placePicture(tile, file);
    assert.equal(readdirSync(hold.dir).length, 0);
    hold.release();
    assert.equal(readFileSync(file, 'utf8'), 'first');
    assert.equal(tile.png, urlOf('first'));
    // (one never held is written as it is)
    placePicture(momentOf('two', 'second').tiles[0], join(root, 'two.png'));
    assert.equal(readFileSync(join(root, 'two.png'), 'utf8'), 'second');
  });
});

test('two pictures of one name: the later is written, the earlier still reads as itself', () => {
  withHold((hold, root) => {
    const moments = [hold.take(momentOf('same', 'first')), hold.take(momentOf('same', 'second'))];
    const out = join(root, 'out');
    mkdirSync(out);
    textWithPictureFiles([[{ name: 'this tree', filePrefix: '' }, { text: 't', problems: [], moments }]], out);
    assert.equal(readFileSync(join(out, 'same.png'), 'utf8'), 'second');
    assert.equal(moments[0].tiles[0].png, urlOf('first'));
    assert.equal(moments[1].tiles[0].png, urlOf('second'));
  });
});

test('a process that exits midway leaves no picture behind', () => {
  withHold((hold, root) => {
    const module = new URL('../node/pictureHold.mjs', import.meta.url).href;
    const script = `const { PictureHold } = await import(${JSON.stringify(module)});
      const hold = new PictureHold(process.argv[1]);
      hold.take(${JSON.stringify(momentOf('one', 'first'))});
      console.log((await import('node:fs')).readdirSync(hold.dir).length);
      process.exit(0);`;
    const said = execFileSync(process.execPath, ['--input-type=module', '-e', script, root], { encoding: 'utf8' });
    assert.equal(said.trim(), '1');
    assert.deepEqual(readdirSync(root), []);
  });
});

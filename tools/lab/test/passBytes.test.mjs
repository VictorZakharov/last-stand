// What a frame's render passes move between memory and a tiled GPU's tiles (page/passBytes.ts, `lab passes --targets`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { movesLines, passMoves, targetBytes } from '../page/passBytes.ts';

const target = (more) => ({ label: '', width: 100, height: 10, format: 'bgra8unorm', samples: 1, ...more });

test('a target is its pixels by its format and its samples', () => {
  assert.equal(targetBytes(target({})), 4000);
  assert.equal(targetBytes(target({ format: 'rgba16float', samples: 4 })), 32000);
});

test('a pass cleared and stored moves its target once, one loaded and stored twice', () => {
  const cleared = { label: 'laid', colours: [target({ load: 'clear', store: 'store' })], depth: null };
  const loaded = { label: 'panels', colours: [target({ load: 'load', store: 'store' })], depth: null };
  assert.deepEqual(passMoves(cleared), { loaded: 0, stored: 4000 });
  assert.deepEqual(passMoves(loaded), { loaded: 4000, stored: 4000 });
});

test('samples resolved and let go move what they resolve into alone, a depth stored moves its own', () => {
  const into = target({ format: 'rgba16float' });
  const colour = target({ format: 'rgba16float', samples: 4, load: 'clear', store: 'discard', resolve: into });
  const depth = target({ format: 'depth32float', samples: 4, load: 'clear', store: 'store' });
  assert.deepEqual(passMoves({ label: 'scene', colours: [colour], depth }), { loaded: 0, stored: 8000 + 16000 });
  assert.deepEqual(passMoves({ label: 'scene', colours: [colour], depth: { ...depth, store: 'discard' } }),
    { loaded: 0, stored: 8000 });
});

test('the lines say the whole and put what moves the most first', () => {
  const small = { label: 'small', colours: [target({ load: 'clear', store: 'store' })], depth: null };
  const large = { label: 'large', colours: [target({ width: 1e6, load: 'load', store: 'store' })], depth: null };
  const lines = movesLines([small, large]);
  assert.match(lines[0], /2 render passes .* 80\.0 MB \(40\.0 loaded, 40\.0 stored\)/);
  assert.match(lines[1], /^ {2}large: 40\.0 MB loaded, 40\.0 stored/);
  assert.match(lines[2], /^ {2}small/);
});

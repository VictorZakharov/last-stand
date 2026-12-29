// The lobby logo's move as `lab wind` reads it (page/windCompare.ts): found over a village whose grass and stone stand
// still behind it, and the pixels apart counted on the logo alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APART, apartOf, moveOf, whereRested } from '../page/windCompare.ts';

const WIDTH = 96;
const HEIGHT = 48;

/** A picture painted by `lightAt`, grey, as wide and as tall as the patch. */
function painted(lightAt) {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) data.set([...Array(3).fill(lightAt(x, y)), 255], (y * WIDTH + x) * 4);
  }
  return { width: WIDTH, height: HEIGHT, data };
}

/** Grass and stone: a grain of its own at every pixel, as contrasty as the letters' own edges. */
const village = (x, y) => 20 + ((x * 37 + y * 91 + x * y * 13) % 90);

/** The village with letters over it, `down` px lower: bright bars of a few px, a gap between them. */
function lettered(down) {
  const inBar = (x, y) => x >= 24 && x < 72 && x % 12 < 5 && y >= 16 + down && y < 30 + down;
  return painted((x, y) => (inBar(x, y) ? 215 : village(x, y)));
}

const behind = painted(village);

test('a logo where the particles rested has not moved', () => {
  assert.deepEqual(moveOf(lettered(0), lettered(0), behind), { dx: 0, dy: 0 });
  assert.equal(apartOf(lettered(0), lettered(0), behind).apart, 0);
});

test('a logo a pixel lower is found a pixel lower, though the village behind it stands still', () => {
  const { dx, dy } = moveOf(lettered(0), lettered(1), behind);
  assert.ok(Math.abs(dy - 1) <= 0.25, `found ${dy} px down`);
  assert.ok(Math.abs(dx) <= 0.25, `found ${dx} px across`);
});

test('what changes round the logo is left out of a picture taken later', () => {
  // (the particles rest everywhere but at the first pixel, where the village alone changes)
  const particles = lettered(0);
  particles.data[3] = 0;
  const later = lettered(0);
  later.data.set([255, 255, 255, 255], 0);
  assert.equal(apartOf(lettered(0), later, behind).apart, 1);
  assert.equal(apartOf(lettered(0), whereRested(later, particles, behind), behind).apart, 0);
  assert.ok(255 - village(0, 0) > APART);
});

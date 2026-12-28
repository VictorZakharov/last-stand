// A picture's light evened out for a map (src/ui/evenLight.ts): a lamp's pool comes down to the rest, what's drawn on
// it still told from it, and what isn't drawn on stays black.
import assert from 'node:assert/strict';
import test from 'node:test';
import { evenLight } from '../../../src/ui/evenLight.ts';

const SIDE = 160;
const METRE = 10;

/** Boards in two tones lit by one lamp at the middle, a black band down the left where nothing is drawn. */
function litByALamp(): { data: Uint8ClampedArray; width: number; height: number } {
  const data = new Uint8ClampedArray(SIDE * SIDE * 4);
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const at = (y * SIDE + x) * 4;
      data[at + 3] = 255;
      if (x < 20) continue;
      const light = 0.08 + 0.9 * Math.exp(-((x - 90) ** 2 + (y - 80) ** 2) / 900);
      const board = Math.floor(y / 5) % 2 ? 1 : 0.7;
      [255, 190, 120].forEach((channel, nth) => { data[at + nth] = channel * light * board; });
    }
  }
  return { data, width: SIDE, height: SIDE };
}
/** The mean light of a box 10 px a side about (x, y). */
function lightAt({ data }: { data: Uint8ClampedArray }, x: number, y: number): number {
  let sum = 0;
  for (let row = y - 5; row < y + 5; row++) {
    for (let col = x - 5; col < x + 5; col++) {
      const at = (row * SIDE + col) * 4;
      sum += data[at] + data[at + 1] + data[at + 2];
    }
  }
  return sum / 300;
}

test("a lamp's pool comes down to the rest", () => {
  const picture = litByALamp();
  const before = lightAt(picture, 90, 80) / lightAt(picture, 145, 20);
  evenLight(picture, METRE);
  const after = lightAt(picture, 90, 80) / lightAt(picture, 145, 20);
  const said = `${before.toFixed(1)} times as light, then ${after.toFixed(1)}`;
  assert.ok(before > 8 && after < before / 3.5 && after > 1, said);
});

test("what's drawn is still told apart, and nothing is blown out", () => {
  const picture = litByALamp();
  evenLight(picture, METRE);
  const at = (y: number): number => picture.data[(y * SIDE + 90) * 4 + 1];
  assert.ok(at(77) / at(82) > 1.25 || at(82) / at(77) > 1.25, `boards ${at(77)} and ${at(82)}`);
  assert.ok(Math.max(...picture.data.filter((_, nth) => nth % 4 !== 3)) < 250);
});

test("what isn't drawn on stays black", () => {
  const picture = litByALamp();
  evenLight(picture, METRE);
  for (let y = 0; y < SIDE; y += 7) {
    const at = (y * SIDE + 10) * 4;
    assert.deepEqual([...picture.data.slice(at, at + 3)], [0, 0, 0]);
  }
});

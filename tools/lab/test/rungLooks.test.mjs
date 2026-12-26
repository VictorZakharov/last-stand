// A rung of the heroes' ladder keeps each face's own look at a hard edge (`simplifyIndex.ts`, `rungByLooks`): a strap's
// box drawn from fewer triangles is shaded and pictured as the whole one. Its corners joined by their place alone, each
// took the first point's normal and map place, and the nearest hero's straps, wraps and pouch were shaded as other
// faces (his pouch's flap bright orange) till a gear change drew him in his own pieces.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { LOOK_FLOATS, simplifiedIndex } from '../../../src/entities/models/simplifyIndex.ts';

/** how many squares a side of the box is cut into */
const CUTS = 6;
/** the box's sides (m): thick enough that the rung simplifies it (`partsBySize`) */
const SIDES = [0.3, 0.2, 0.15];
const RUNG = { share: 0, error: 0.004, sloppy: 0.004, rung: true };

/** A box with each face's points its own: its normal, its shade and the whole picture on it. */
function strapBox() {
  const positions = [];
  const looks = [];
  const index = [];
  for (let face = 0; face < 6; face++) {
    const axis = face % 3;
    const out = face < 3 ? 1 : -1;
    const [across, up] = [(axis + 1) % 3, (axis + 2) % 3];
    const first = positions.length / 3;
    for (let row = 0; row <= CUTS; row++) {
      for (let column = 0; column <= CUTS; column++) {
        const point = [0, 0, 0];
        point[axis] = (out * SIDES[axis]) / 2;
        point[across] = (column / CUTS - 0.5) * SIDES[across] * out;
        point[up] = (row / CUTS - 0.5) * SIDES[up];
        const normal = [0, 0, 0];
        normal[axis] = out;
        const shade = 0.4 + face * 0.1;
        positions.push(...point);
        looks.push(...normal, shade, shade, shade, column / CUTS, row / CUTS);
      }
    }
    for (let row = 0; row < CUTS; row++) {
      for (let column = 0; column < CUTS; column++) {
        const a = first + row * (CUTS + 1) + column;
        index.push(a, a + 1, a + CUTS + 2, a, a + CUTS + 2, a + CUTS + 1);
      }
    }
  }
  return { positions: Float32Array.from(positions), looks: Float32Array.from(looks), index: Uint32Array.from(index) };
}

/** `positions`' point `at`. */
const pointOf = (positions, at) => positions.subarray(at * 3, at * 3 + 3);

/** The way the triangle of corners `a`, `b`, `c` faces. */
function facing(positions, a, b, c) {
  const [from, one, two] = [a, b, c].map((at) => pointOf(positions, at));
  const across = one.map((value, axis) => value - from[axis]);
  const along = two.map((value, axis) => value - from[axis]);
  const way = [0, 1, 2].map((axis) => {
    const [next, last] = [(axis + 1) % 3, (axis + 2) % 3];
    return across[next] * along[last] - across[last] * along[next];
  });
  const length = Math.hypot(...way);
  return way.map((value) => value / length);
}

/** How many of `index`'s corners are shaded as another face than the one they're on. */
function shadedWrong({ positions, looks }, index) {
  let wrong = 0;
  for (let at = 0; at < index.length; at += 3) {
    const way = facing(positions, index[at], index[at + 1], index[at + 2]);
    for (let corner = 0; corner < 3; corner++) {
      const from = index[at + corner] * LOOK_FLOATS;
      const along = way[0] * looks[from] + way[1] * looks[from + 1] + way[2] * looks[from + 2];
      if (along < 0.99) wrong++;
    }
  }
  return wrong;
}

test('a rung of a box is shaded as its own faces', async () => {
  await MeshoptSimplifier.ready;
  const box = strapBox();
  assert.equal(shadedWrong(box, box.index), 0, 'the whole box');
  const fewer = simplifiedIndex(MeshoptSimplifier, box.index.slice(), box.positions, RUNG, box.looks);
  assert.ok(fewer, 'a rung made');
  assert.ok(fewer.length / box.index.length < 0.1, `kept ${fewer.length / 3} of ${box.index.length / 3} triangles`);
  assert.equal(shadedWrong(box, fewer), 0);
});

test('canary: a box joined by its places alone is shaded as other faces', () => {
  const box = strapBox();
  const firstAt = new Map();
  const joined = box.index.map((at) => {
    const place = [...pointOf(box.positions, at)].map((value) => Math.round(value * 1e5)).join();
    if (!firstAt.has(place)) firstAt.set(place, at);
    return firstAt.get(place);
  });
  assert.ok(shadedWrong(box, joined) > 0);
});

/** how many squares a side of the painted sheet has, and its side (m) */
const SHEET = { cuts: 24, side: 0.2 };
/** how much darker its painted middle is: a shade a rung lets go at the looks' own hold, as a jaw's beard on a face */
const PAINT = 0.1;

/** A flat sheet leaning half over (level, its box has no thickness and a rung leaves it whole), its middle third
 *  painted `PAINT` darker. */
function paintedSheet() {
  const positions = [];
  const looks = [];
  const index = [];
  for (let row = 0; row <= SHEET.cuts; row++) {
    for (let column = 0; column <= SHEET.cuts; column++) {
      const across = column / SHEET.cuts;
      const shade = across > 1 / 3 && across < 2 / 3 ? 1 - PAINT : 1;
      const up = (row / SHEET.cuts) * SHEET.side;
      positions.push(across * SHEET.side, up, up);
      looks.push(0, Math.SQRT1_2, -Math.SQRT1_2, shade, shade, shade, 0, 0);
    }
  }
  const wide = SHEET.cuts + 1;
  for (let row = 0; row < SHEET.cuts; row++) {
    for (let column = 0; column < SHEET.cuts; column++) {
      const a = row * wide + column;
      index.push(a, a + wide, a + 1, a + 1, a + wide, a + wide + 1);
    }
  }
  return { positions: Float32Array.from(positions), looks: Float32Array.from(looks), index: Uint32Array.from(index) };
}

/** Whether both of the painted sheet's shades are among `index`'s corners, side by side in it. */
function keepsThePaint({ looks }, index) {
  const shades = new Set([...index].map((at) => looks[at * LOOK_FLOATS + 3].toFixed(3)));
  return shades.size > 1;
}

test('a rung told to hold a piece\'s looks closer keeps its faint paint', () => {
  const sheet = paintedSheet();
  const rungAt = (looks) => simplifiedIndex(MeshoptSimplifier, sheet.index.slice(), sheet.positions,
    { ...RUNG, looks }, sheet.looks);
  assert.equal(keepsThePaint(sheet, rungAt(undefined)), false, 'let go at the looks\' own hold');
  assert.equal(keepsThePaint(sheet, rungAt(0.25)), true, 'kept at a quarter of it');
});

// The arena the headless runs stand on (`headless/seatStage.mjs`) answers what the game asks of a wall. A method the
// game took to calling and this one lacked stopped every `lab strides` run with an error, and no check said so.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { FAR_WALL } from '../headless/seatStage.mjs';

const SRC = new URL('../../../src/', import.meta.url);

/** Every member of `G.arena.wall` the game's code names. */
function askedOfWalls() {
  const asked = new Set();
  for (const path of readdirSync(SRC, { recursive: true })) {
    if (!path.endsWith('.ts')) continue;
    const code = readFileSync(new URL(path.replaceAll('\\', '/'), SRC), 'utf8');
    for (const [, member] of code.matchAll(/\barena\.wall\.(\w+)/g)) asked.add(member);
  }
  return [...asked].sort();
}

test('the headless wall answers all the game asks of one', () => {
  const asked = askedOfWalls();
  assert.ok(asked.includes('roomOut'), 'the search found none of what the game asks');
  assert.deepEqual(asked.filter((member) => !(member in FAR_WALL)), []);
});

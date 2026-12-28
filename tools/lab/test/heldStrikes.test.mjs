// Which strike a held press asks for (src/combat/heldStrikes.ts): the mouse's pull, the look over the horizon, a drag
// from above against the clicked point, and a step aside; and how long its pose and its strength take to come.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BRACE, bracing, draggedTo, gathered, heldPower, looksHigh, lowStrike, pairStrikes, paceOf, peaking, pullBy, pulledTo,
    settling, steppedTo, trailed,
} from '../../../src/combat/heldStrikes.ts';
import { onGround, onScreen } from '../../../src/core/screenWays.ts';

/** A pull of `length` px, `degrees` round from straight down towards the right. */
const pullAt = (degrees, length = BRACE.pull + 6) => ({
  x: Math.sin(degrees * Math.PI / 180) * length,
  y: Math.cos(degrees * Math.PI / 180) * length,
});

test('a pull picks its strike once it has gone far enough', () => {
  assert.equal(pulledTo(pullAt(0, BRACE.pull - 1)), undefined);
  assert.equal(pulledTo(pullAt(0)), 'poke');
  assert.equal(pulledTo(pullAt(90)), 'right');
  assert.equal(pulledTo(pullAt(-90)), 'left');
  assert.equal(pulledTo(pullAt(180)), 'overhead');
});

test('a hand pulling down askew still asks for the poke', () => {
  assert.equal(pulledTo(pullAt(50)), 'poke');
  assert.equal(pulledTo(pullAt(-50)), 'poke');
});

test('a pull on the line between two strikes keeps the one it is on', () => {
  const between = pullAt(BRACE.down);
  assert.equal(pulledTo(between, 'poke'), 'poke');
  assert.equal(pulledTo(between, 'right'), 'right');
});

test('a pull is held within its reach, so pulled back it is soon the other side', () => {
  const pull = { x: 0, y: 0 };
  pullBy(pull, 400, 0);
  assert.ok(Math.abs(Math.hypot(pull.x, pull.y) - BRACE.most) < 1e-9);
  pullBy(pull, -(BRACE.most + BRACE.pull + 1), 0);
  assert.equal(pulledTo(pull, 'right'), 'left');
});

test('an overhead comes of a look over 10 degrees up, and stays until the look is well under it', () => {
  assert.equal(looksHigh(9.9), false);
  assert.equal(looksHigh(10.1), true);
  assert.equal(looksHigh(8.5, true), true);
  assert.equal(looksHigh(7.9, true), false);
});

test('a drag from above goes on through the foe, across it either way, or back for an overhead', () => {
  const drag = pullAt(0);
  assert.equal(draggedTo(pullAt(0, BRACE.pull - 1), 0), undefined);
  assert.equal(draggedTo(drag, 0), 'poke');
  assert.equal(draggedTo(drag, Math.PI / 2), 'right');
  assert.equal(draggedTo(drag, -Math.PI / 2), 'left');
  assert.equal(draggedTo(drag, Math.PI), 'overhead');
  assert.equal(draggedTo(drag, Math.PI / 4 + 0.1, 'poke'), 'poke');
  assert.equal(draggedTo(drag, Math.PI / 4 + 0.1, 'right'), 'right');
});

test('a step aside cuts the way he steps, and none asks for nothing', () => {
  assert.equal(steppedTo(undefined), undefined);
  assert.equal(steppedTo(0), undefined);
  assert.equal(steppedTo(1.5), 'right');
  assert.equal(steppedTo(-1.5), 'left');
  assert.equal(steppedTo(Math.PI), undefined);
});

test('swords poke, axes and maces come up from under', () => {
  assert.deepEqual(['Sword', 'Greatsword'].map(weapon => lowStrike(weapon)), ['poke', 'poke']);
  assert.deepEqual(['Axe', 'Mace', 'Greataxe', 'Maul'].map(weapon => lowStrike(weapon)),
    ['under', 'under', 'under', 'under']);
});

test('a pair pokes with two swords, and strikes with the side a cut comes from or with both', () => {
  assert.equal(lowStrike('Sword', 'Sword'), 'poke');
  assert.equal(lowStrike('Sword', 'Axe'), 'under');
  assert.deepEqual(['right', 'left', 'overhead', 'poke', 'under'].map(strike => pairStrikes(strike)),
    [[0], [1], [0, 1], [0, 1], [0, 1]]);
});

test('a heavier weapon takes longer to come to its pose, and the overhead the longest', () => {
  assert.equal(settling(bracing('poke')), BRACE.settle);
  assert.ok(settling(bracing('overhead')) > settling(bracing('poke')));
  assert.ok(settling(bracing('right', paceOf('Maul'))) > settling(bracing('right', paceOf('Greatsword'))));
});

test('a strike hardly held gains nothing, and one held to its strongest hits half as hard again at most', () => {
  assert.equal(gathered(0.1), 0);
  assert.ok(Math.abs(BRACE.full - 2 / 3) < 0.01);
  assert.equal(heldPower(BRACE.full), 1 + BRACE.power);
  assert.equal(heldPower(5), 1 + BRACE.power);
});

test('a way over the screen from above and back is the same way', () => {
  const up = onGround(0, -1, 0.6);
  assert.ok(Math.abs(up.x + Math.sin(0.6)) < 1e-9 && Math.abs(up.z + Math.cos(0.6)) < 1e-9);
  const back = onScreen(up.x, up.z, 0.6);
  assert.ok(Math.abs(back.x) < 1e-9 && Math.abs(back.y + 1) < 1e-9);
});

test('from above the drag is read from behind the cursor, no further off than a stick is pulled', () => {
  const from = { x: 100, y: 100 };
  trailed(from, 100 + BRACE.most / 2, 100);
  assert.deepEqual(from, { x: 100, y: 100 });
  trailed(from, 500, 100);
  assert.deepEqual(from, { x: 500 - BRACE.most, y: 100 });
  // (a long drag taken back asks for the other side at once)
  trailed(from, 500 - BRACE.most - BRACE.pull, 100);
  assert.ok(from.x > 500 - BRACE.most - BRACE.pull);
});

test('a strike held on past its strongest gathers into a Power Strike', () => {
  assert.equal(peaking(BRACE.full), 0);
  assert.ok(Math.abs(BRACE.peak - BRACE.full - 0.5) < 1e-9);
  assert.ok(peaking((BRACE.full + BRACE.peak) / 2) > 0.4);
  assert.equal(peaking(BRACE.peak), 1);
  assert.equal(heldPower(BRACE.peak), heldPower(BRACE.full));
});

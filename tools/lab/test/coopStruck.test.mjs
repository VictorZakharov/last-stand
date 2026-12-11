// What a hero's own shots struck on its game's screen, as `lab coop`'s judge reads it (page/coopStruck.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StruckTally } from '../page/coopStruck.ts';

const foe = (id, standIn = false) => ({ id, standIn });

test('a foe a shot struck is counted once for that shot, again for another shot', () => {
  const tally = new StruckTally();
  const bolt = {}, split = {}, mossback = foe(4);
  tally.blow(bolt, mossback, 36);
  // (a second blow from the same flight, as a shot's own burst might deal)
  tally.blow(bolt, mossback, 10);
  tally.blow(split, mossback, 21.6);
  assert.deepEqual(tally.take(), [4, 4]);
  assert.deepEqual(tally.take(), [], 'a take empties it');
});

test('only blows dealt in a shot\'s flight count: a stand-in, no blow and no shot are no strike', () => {
  const tally = new StruckTally();
  const bolt = {};
  // (the host's stand-in in friendly fire, beside the foe chasing him: #302)
  tally.blow(bolt, foe(-1, true), 36);
  tally.blow(bolt, foe(4), 0);
  tally.blow(null, foe(4), 36);
  assert.deepEqual(tally.take(), []);
});

test('a shot that struck one foe counts each other foe it strikes', () => {
  const tally = new StruckTally();
  const arrow = {}, first = foe(1), second = foe(2);
  tally.blow(arrow, first, 30);
  tally.blow(arrow, second, 30);
  tally.blow(arrow, first, 30);
  assert.deepEqual(tally.take(), [1, 2]);
});

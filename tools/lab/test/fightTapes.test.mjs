// Two runs' tapes of an AI hero's fight laid side by side (node/fightTapes.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  besideRunBefore, columnName, describePartings, drawsPartingOf, partingOf, playedTwice,
} from '../node/fightTapes.mjs';
import { OUT } from '../node/paths.mjs';

const row = (x, life) => [60, x, 0, 100, 'mouse0', 3, 4, life, 5, 6, 50];
const tape = (...rows) => ({ fight: 'medium seed 7', rows });

test('a row\'s numbers are named: the game\'s time and the hero\'s four, then three a foe', () => {
  assert.equal(columnName(3), 'his Energy');
  assert.equal(columnName(7), "foe 1's life");
  assert.equal(columnName(8), "foe 2's x");
});

test('two tapes the same part nowhere; two that part say the first frame and what moved', () => {
  assert.equal(partingOf(tape(row(1, 9), row(2, 9)), tape(row(1, 9), row(2, 9))), null);
  const parted = partingOf(tape(row(1, 9), row(2, 8), row(3, 1)), tape(row(1, 9), row(2, 9), row(3, 9)));
  assert.deepEqual(parted, { frame: 1, moved: ["foe 1's life 8 against 9"] });
  assert.equal(partingOf(tape(row(1, 9)), tape(row(1, 9), row(2, 9))).frame, 1);
});

test('each fight has its line, one the other run lacks too', () => {
  const mine = [tape(row(1, 9)), { fight: 'hard seed 7', rows: [row(1, 9)] }];
  assert.deepEqual(describePartings(mine, [tape(row(1, 9))]),
    ['medium seed 7: the same, all 1 frames', 'hard seed 7: not in the other run']);
});

test('a draw one run made and the other did not is named by where it was drawn, at its first frame', () => {
  const sparks = 'at spark (http://lab/src/fx/sparks.ts?t=1:12:5)';
  const roll = 'at roll (http://lab/src/combat/damage.ts:50:9)';
  const drawn = (...by) => ({ by, last: 0.5 });
  // (the callers are numbered as each run met them, so the two tapes number them otherwise)
  const mine = { ...tape(row(1, 9), row(2, 9)), draws: [drawn(0), drawn(0, 1, 0)], callers: [roll, sparks] };
  const other = { ...tape(row(1, 9), row(2, 9)), draws: [drawn(1), drawn(1, 1)], callers: [sparks, roll] };
  const said = 'draw 2 by spark sparks.ts:12 against roll damage.ts:50';
  assert.deepEqual(drawsPartingOf(mine, other), { frame: 1, said });
  assert.equal(drawsPartingOf(mine, mine), null);
  assert.deepEqual(describePartings([mine], [other]),
    ['medium seed 7: the same, all 2 frames', `  the draws part first at frame 1: ${said}`]);
  const moved = { ...mine, draws: [drawn(0), { by: [0, 1, 0], last: 0.25 }] };
  assert.match(drawsPartingOf(mine, moved).said, /the same 3 draws, other numbers/);
});

test('fights played twice are held to each other, in what moved and in what was drawn', () => {
  const draws = [{ by: [0], last: 0.5 }];
  const first = { ...tape(row(1, 9)), draws, callers: ['at roll (http://lab/src/combat/damage.ts:50:9)'] };
  assert.equal(playedTwice([first], [first]).problem, null);
  assert.match(playedTwice([first], [{ ...first, rows: [row(2, 9)] }]).problem, /medium seed 7/);
  // (the same places all through, and a number more drawn: the next fight's rolls would tell)
  assert.match(playedTwice([first], [{ ...first, draws: [{ by: [0, 0], last: 0.1 }] }]).problem, /medium seed 7/);
  // (a prop worn by the fight before, which this one never touched: the next that strikes it would tell)
  const [whole, worn] = [{ ...first, props: ['urn 3 at 60 of 60'] }, { ...first, props: ['urn 3 at 22 of 60'] }];
  const again = playedTwice([whole], [worn]);
  assert.match(again.problem, /medium seed 7/);
  assert.match(again.lines.join('\n'), /as it began: urn 3 at 60 of 60 against urn 3 at 22 of 60/);
});

test('a kept tape of another form is written over, one of this form is laid beside', (context) => {
  mkdirSync(OUT, { recursive: true });
  const root = mkdtempSync(join(OUT, 'fight-tapes-'));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const file = join(root, 'deeper', 'mage.json');
  assert.equal(besideRunBefore(file, [tape(row(1, 9))]).length, 1);
  assert.deepEqual(besideRunBefore(file, [tape(row(1, 9))]),
    ['beside the run before:', 'medium seed 7: the same, all 1 frames']);
  writeFileSync(file, JSON.stringify([tape(row(1, 9))]));
  assert.equal(besideRunBefore(file, [tape(row(1, 9))]).length, 1);
});

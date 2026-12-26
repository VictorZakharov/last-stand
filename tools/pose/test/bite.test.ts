import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registerHooks } from 'node:module';

// (the game's modules name each other without their ending, as Vite reads them)
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (!specifier.startsWith('.')) throw error;
      return next(`${specifier}.ts`, context);
    }
  },
});
const { biteOf, bitten, checkedBeat, dragOf } = await import('../../../src/combat/bite.ts');

const CLOCK = { fireAt: 0.4, dur: 0.8 };
const HOLD = 0.08;

/** a cut's beats and its stroke's, `since` seconds after its weapon met a body */
function caught(since: number, weapon: string): { beat: number; stroke: { beat: number } } {
  const t = CLOCK.fireAt + since;
  const beat = 1 + since / (CLOCK.dur - CLOCK.fireAt);
  const cut = { beat, stroke: { beat } };
  const checked = checkedBeat({ t, ...CLOCK }, { at: CLOCK.fireAt, hold: HOLD }, 0, dragOf(true, false));
  bitten(cut, checked, biteOf(weapon));
  return cut;
}

test('the stroke his arm is posed by is checked in the body with the cut', () => {
  for (const weapon of ['Greatsword', 'Greataxe', 'Maul']) {
    const cut = caught(HOLD, weapon);
    assert.equal(cut.stroke.beat, cut.beat);
    assert.ok(cut.stroke.beat < 1.06, `${weapon} is at beat ${cut.stroke.beat} as it is let go`);
  }
});

test('a cut let go of ends with its clock', () => {
  assert.ok(Math.abs(caught(CLOCK.dur - CLOCK.fireAt, 'Maul').stroke.beat - 2) < 1e-9);
});

// The Warrior's strikes by their keys (src/entities/models/chainEyes.ts, swordChain.ts, pairChain.ts): through his own
// eyes and over his shoulder, his hand never turns over on the weapon, nor does the weapon leap, from one moment of a
// cut to the next; and a pair's last hand goes home no faster than it cut.
import { test } from 'node:test';
import assert from 'node:assert/strict';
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
const { CUT } = await import('../../../src/combat/chainLinks.ts');
const { eyesHeld, headSeen } = await import('../../../src/entities/models/chainEyes.ts');
const { PAIR_HOME, pairHome } = await import('../../../src/entities/models/pairChain.ts');
const { chainHeld } = await import('../../../src/entities/models/swordChain.ts');

/** a step of the beat: about half a frame of a cut */
const STEP = 0.02;
/** the most the hand turns on the weapon, or the weapon's way turns, in a step (degrees) */
const TURN_MOST = 25;
/** the frame a way home is read by (s), how far up the blade, and the fastest it may go there (m/s) */
const FRAME = 1 / 60;
const UP_BLADE = 0.8;
const HOME_MOST = 25;

const degrees = (one, other) => one.angleTo(other) * 180 / Math.PI;

/** The most `held` turns in a step over a cut, and at which beat. */
function sharpest(held) {
  let worst = { turned: 0, at: 0 };
  let last = held(0);
  for (let beat = STEP; beat <= 2; beat += STEP) {
    const now = held(beat);
    const turned = Math.max(degrees(last.palm, now.palm), degrees(last.blade, now.blade));
    if (turned > worst.turned) worst = { turned, at: beat };
    last = now;
  }
  return worst;
}

for (const [name, kind] of Object.entries(CUT)) {
  test(`${name}: the hand keeps its side of the weapon`, () => {
    const views = {
      'one-handed, his eyes': (beat) => eyesHeld(kind, beat, false),
      'two-handed, his eyes': (beat) => eyesHeld(kind, beat, true),
      'one-handed, seen': (beat) => chainHeld(kind, beat),
      'two-handed, seen': (beat) => chainHeld(kind + 6, beat),
    };
    const wrong = Object.entries(views).flatMap(([view, held]) => {
      const { turned, at } = sharpest(held);
      return turned > TURN_MOST ? [`${view}: ${turned.toFixed(0)} degrees at ${at.toFixed(2)}`] : [];
    });
    assert.deepEqual(wrong, []);
  });
}

test('a pair\'s last hand goes home at a hand\'s pace', () => {
  const tip = (share) => {
    const { at, blade } = pairHome(false, share);
    return at.clone().addScaledVector(blade, UP_BLADE);
  };
  let fastest = 0;
  for (let time = FRAME; time <= PAIR_HOME; time += FRAME) {
    const moved = tip(time / PAIR_HOME).distanceTo(tip((time - FRAME) / PAIR_HOME));
    fastest = Math.max(fastest, moved / FRAME);
  }
  assert.ok(fastest > 1, 'it moved');
  assert.ok(fastest < HOME_MOST, `${fastest.toFixed(1)} m/s`);
});

test('through his eyes a blow lands on a foe beside where he looks', () => {
  for (const kind of [CUT.open, CUT.back, CUT.drive]) {
    for (const aside of [-0.25, 0.25]) {
      const turned = headSeen(kind, 1, true, aside) - headSeen(kind, 1, true, 0);
      assert.ok(Math.abs(turned - aside) < 0.02, `cut ${kind} turned ${turned.toFixed(2)} for a foe ${aside} aside`);
    }
    assert.equal(headSeen(kind, 0.3, true, 0.25), headSeen(kind, 0.3, true, 0), 'and is raised where it always is');
  }
});

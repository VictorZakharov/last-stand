// The pieces a strike is made of, read alone: when an overhead lands (src/entities/models/swordChain.ts `downBy`), a
// pair's arms through his own eyes and as others see them (pairEyes.ts, pairChain.ts), and how fast a struck foe is
// driven round (src/entities/impact.ts), and how a weapon rolls from one held strike to another (swordReadyPose.ts).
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
const { downBy } = await import('../../../src/entities/models/swordChain.ts');
const { pairArm } = await import('../../../src/entities/models/pairEyes.ts');
const { pairHeld, PairLink } = await import('../../../src/entities/models/pairChain.ts');
const { READY, heldOver, struckHeld } = await import('../../../src/entities/models/swordReadyPose.ts');
const { Node, Quat } = await import('../../../src/engine/api/index.ts');
const { atDamage } = await import('../page/strikeContact.ts');
const { edgeTouch } = await import('../../../src/combat/edgeTouch.ts');
const { BIG_FOE_REELS, Recoil } = await import('../../../src/entities/impact.ts');

test('a later pass of the off-hand mace cannot cover its miss on the damage frame', () => {
  const root = new Node(), sway = new Node(), head = new Node();
  root.add(sway);
  sway.position.y = 0.16;
  sway.add(head);
  head.position.y = 1.66;
  const foe = { model: { root, head }, def: { dummy: true }, worldY: 0 };
  const swung = [-0.1, 0.72].map(x => {
    const hand = new Node(), mace = new Node(), to = new Node();
    hand.position.set(x, 1.2, 0);
    if (x > 0) hand.scale.x = -1;
    mace.name = 'Mace';
    hand.add(to, mace);
    return { to };
  });
  const hero = { gear: { weapon: 'Mace', offWeapon: 'Mace' }, model: { swung }, facing: 0 };
  const hit = atDamage(hero, foe, 2);
  assert.ok(hit[0].gap < 0);
  assert.ok(hit[1].gap > 0.4);
  assert.ok(atDamage(hero, foe, 1)[0].gap > 0.4);
  assert.ok(edgeTouch(foe, swung[1]).gap > 0.4);
  swung[1].to.parent.position.x = 0.1;
  assert.equal(atDamage(hero, foe, 2)[1].gap, hit[0].gap);
  assert.ok(atDamage(hero, foe, 2)[1].gap < 0);
  assert.ok(hit[1].gap > 0.4);
  sway.rotation.z = -0.44;
  assert.ok(edgeTouch(foe, swung[1]).gap > 0.2);
});

/** a step of the beat: about half a frame of a cut */
const STEP = 0.02;
/** a man's forearm and upper arm (m) */
const FORE = 0.27;
const UPPER = 0.31;
/** the most a hand goes in a step of the beat (m) */
const HAND_MOST = 0.09;
/** the most of a foe's whole reel that comes in one frame */
const REEL_MOST = 0.45;
const FRAME = 1 / 60;
/** the frames a held strike takes to turn into another, and the most the weapon rolls about itself in one (degrees) */
const CHANGE_FRAMES = 15;
const ROLL_MOST = 40;

const beats = () => Array.from({ length: Math.floor(2 / STEP) + 1 }, (_, index) => index * STEP);

test('an overhead comes down ahead of its beat, never back up, and ends where it did', () => {
  for (const great of [false, true]) {
    const down = beats().map(beat => downBy(beat, great));
    assert.equal(downBy(0, great), 0);
    assert.equal(downBy(2, great), 2);
    assert.ok(downBy(1, great) > 1);
    down.forEach((beat, index) => assert.ok(index === 0 || beat > down[index - 1], `goes back at ${index * STEP}`));
  }
});

test("a pair's left arm through his eyes is its right's mirror image, each bone its own length", () => {
  for (const beat of beats()) {
    const right = pairArm('cut', false, beat, 1, FORE, UPPER);
    const left = pairArm('cut', true, beat, 1, FORE, UPPER);
    assert.ok(Math.abs(right.at.x + left.at.x) < 1e-9 && Math.abs(right.at.y - left.at.y) < 1e-9);
    assert.ok(Math.abs(right.elbow.length() - UPPER) < 1e-6, `upper arm ${right.elbow.length()} at ${beat}`);
    const elbow = right.shoulder.clone().add(right.elbow);
    assert.ok(Math.abs(elbow.distanceTo(right.at) - FORE) < 1e-6, `forearm off at ${beat}`);
  }
});

test("a pair's hands never leap within a cut, through his eyes or to others", () => {
  const ways = [
    ...['cut', 'overhead', 'smite', 'poke', 'upswing'].map(move =>
      beat => pairArm(move, false, beat, 1, FORE, UPPER).at),
    ...[PairLink.Right, PairLink.Left].map(link => beat => pairHeld(link, link === PairLink.Left, beat, false).at),
  ];
  for (const [index, handAt] of ways.entries()) {
    let last = handAt(0).clone();
    for (const beat of beats()) {
      const now = handAt(beat).clone();
      assert.ok(now.distanceTo(last) < HAND_MOST, `way ${index}: ${now.distanceTo(last).toFixed(3)} m at ${beat}`);
      last = now;
    }
  }
});

test('however hard the blow, a foe is driven round over several frames, a big one over more', () => {
  const twists = slow => {
    const reel = new Recoil(slow);
    reel.add({ at: 0, hold: 0 }, 5.6, 1, 0, false);
    return Array.from({ length: 30 }, (_, frame) => Math.abs(reel.sample(frame * FRAME, 0).twist));
  };
  const peakAt = turned => turned.indexOf(Math.max(...turned));
  const man = twists(1);
  const big = twists(BIG_FOE_REELS);
  const most = Math.max(...big);
  big.forEach((turned, frame) =>
    assert.ok(frame === 0 || Math.abs(turned - big[frame - 1]) < REEL_MOST * most, `whole at ${frame}`));
  assert.ok(peakAt(big) > peakAt(man) && peakAt(big) >= 4, `peaks at ${peakAt(man)} and ${peakAt(big)}`);
});

/** The most the weapon rolls about itself in a frame, on its way from `from` held ready to `to`. */
function sharpestRoll(from, to, great) {
  const start = struckHeld(from, READY[from].beat, great);
  const end = struckHeld(to, READY[to].beat, great);
  let last;
  let worst = 0;
  for (let frame = 0; frame <= CHANGE_FRAMES; frame++) {
    const { blade, palm } = heldOver(start, end, to, from, frame / CHANGE_FRAMES, great);
    const flat = palm.clone().addScaledVector(blade, -palm.dot(blade)).normalize();
    if (last) {
      const carried = last.flat.clone().applyQuaternion(new Quat().setFromUnitVectors(last.blade, blade));
      worst = Math.max(worst, carried.angleTo(flat) * 180 / Math.PI);
    }
    last = { blade: blade.clone(), flat };
  }
  return worst;
}

test('a weapon held ready never rolls over in a frame as he changes his strike', () => {
  const strikes = Object.keys(READY);
  for (const great of [false, true]) {
    for (const from of strikes) {
      for (const to of strikes.filter(strike => strike !== from)) {
        const rolled = sharpestRoll(from, to, great);
        assert.ok(rolled < ROLL_MOST, `${great ? 'two-handed ' : ''}${from} to ${to}: ${rolled.toFixed(0)} degrees`);
      }
    }
  }
});

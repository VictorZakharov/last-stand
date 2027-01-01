import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QUICK, WEIGHTY, slide, stepVelocity } from '../entities/movement.ts';
import { HeroMotion, shownDelay, visualLead, Steering, type Intent } from './heroMotion.ts';
import { COMBAT_HZ, PartnerPlayout, ReportClock, Track } from './timeline.ts';

const frame = 1000 / 60;

test('the visual clock borrows a bounded share of the measured jitter reserve', () => {
  assert.ok(visualLead(21) < visualLead(37));
  assert.ok(visualLead(37) < visualLead(71));
  assert.ok(visualLead(250) <= 50);
});

test('preview cannot cross a stun or replay a cast, dash or shot twice', () => {
  const queue = new PartnerPlayout<string>();
  queue.push(100, 'stun');
  queue.push(120, 'cast');
  queue.push(200, 'fire');
  queue.push(240, 'dash');
  assert.equal(queue.upcoming(60, 35), undefined);
  assert.equal(queue.upcoming(97, 40)?.item, 'stun');
  assert.deepEqual(queue.due(100), ['stun']);
  for (const at of [101, 110, 119]) {
    assert.equal(queue.upcoming(at, 35)?.item, 'cast');
    assert.deepEqual(queue.due(at), []);
  }
  assert.deepEqual(queue.due(120), ['cast']);
  assert.deepEqual(queue.due(190), []);
  assert.equal(queue.upcoming(190, 40)?.item, 'fire');
  assert.deepEqual(queue.due(201), ['fire']);
  assert.equal(queue.upcoming(210, 40)?.item, 'dash');
  assert.deepEqual(queue.due(240), ['dash']);
  assert.deepEqual(queue.due(250), []);
});

const one = (mv?: Intent, vx = 0, x = 0) => {
  const track = new Track<{ f?: number; mv?: Intent; t: number; vx: number; vz: number; x: number; z: number }>();
  const report = { x, z: 0, vx, vz: 0, f: 0, t: 100, mv };
  track.add(report.t, report, report);
  return track;
};

test('movement age needs both round trips and subtracts only the lead in use', () => {
  assert.equal(shownDelay(80, 80, 40, 37), 83);
  assert.equal(shownDelay(60, 100, 40), 120);
  assert.equal(shownDelay(0, 0, 20, 30), 0);
  assert.equal(shownDelay(80, null, 40), null);
  assert.equal(shownDelay(null, 80, 40), null);
  assert.equal(shownDelay(80, 80, null), null);
});

test('received steering starts a stride before the next position, never through an action or gap', () => {
  const at = 100 - visualLead(40);
  for (const barrier of ['none', 'action', 'gap']) {
    const hero = new HeroMotion(), track = one([0, 0]);
    const combat = Object.freeze({ x: 0, z: 0, f: 0 });
    assert.equal(hero.sample(track, at, combat, 40), undefined);
    const start = { t: barrier === 'gap' ? 200 : 150, x: 3, z: 0, vx: 1, vz: 0, f: 0, mv: [600, 0] as Intent };
    if (barrier === 'action') {
      const cast = { ...start, t: 125, mv: undefined };
      track.add(cast.t, cast, cast);
    }
    track.add(start.t, start, start);
    const shown = hero.sample(track, at + frame, combat, 40);
    if (barrier === 'none') {
      assert.ok(shown && shown.x > 0 && shown.x < 0.02 && shown.vx > 0);
      assert.equal(shown.goalSpeed, 6);
    } else assert.equal(shown, undefined);
    assert.ok(Number.isNaN(track.carriedFrom));
  }
});

test('only a recent shallow turn carries the stick arc into the next step', () => {
  function lateral(previous: Intent, span = 40): number {
    const track = one(previous);
    const r = { ...track.dataAt(100)!, t: 100 + span, f: 0, mv: [600, 0] as Intent };
    track.add(r.t, r, r);
    const at = r.t + frame - visualLead(40);
    return new HeroMotion().sample(track, at, r, 40)!.vz;
  }
  assert.ok(lateral([599, -24]) > 0);
  assert.ok(lateral([599, 24]) < 0);
  assert.equal(lateral([599, -24], 100), 0);
  assert.equal(lateral([0, -600]), 0);
  assert.equal(lateral([-600, 0]), 0);
});

test('a stationary turn crosses the angle seam by the short arc', () => {
  const track = one([0, 0]);
  const r = track.dataAt(100)!;
  r.f = Math.PI - 0.1;
  const next = { ...r, t: 150, f: -r.f };
  track.add(next.t, next, next);
  const shown = new HeroMotion().sample(track, 125 - visualLead(40), r, 40);
  assert.ok(shown && Math.abs(shown.facing - Math.PI) < 1e-6);
  assert.equal(shown.x, 0);
  assert.equal(shown.vx, 0);
});

test('steering changes can go out between ordinary reports, repeated input and small stick noise wait', () => {
  const sender = new Steering();
  const right = { x: 5, z: 0 };
  assert.equal(sender.changed(null), false);
  assert.ok(sender.changed(right));
  assert.deepEqual(sender.sent(right, false), [500, 0]);
  assert.equal(sender.changed({ ...right, z: 0.01 }), false);
  assert.ok(sender.changed({ x: 0, z: 5 }));
  assert.ok(sender.changed({ x: -5, z: 0 }));
  assert.ok(sender.changed({ x: 0, z: 0 }));
  assert.deepEqual(sender.sent({ x: 0, z: 0 }, true), [0, 0, 1]);
  assert.equal(sender.changed({ x: 0.001, z: 0 }), false);
  assert.ok(sender.changed(null));
  assert.equal(sender.sent(null, false), undefined);
});

test('a 144 Hz client sends a press and release immediately without repeating them every frame', () => {
  const clock = new ReportClock(COMBAT_HZ), sender = new Steering(), sent = [];
  for (let i = 0; i < 144; i++) {
    const goal = { x: i >= 1 && i < 4 ? 6 : 0, z: 0 };
    if (clock.due(1 / 144) || sender.changed(goal)) {
      sender.sent(goal, false);
      sent.push(i);
    }
  }
  assert.deepEqual(sent.slice(0, 5), [0, 1, 3, 4, 5]);
  assert.equal(sent.length, 62);
});

test('starts, braking and reversals follow the sender physics without touching the combat track', () => {
  for (const footing of [QUICK, WEIGHTY]) for (const [vx, x] of [[0, 6], [4, 0], [3, -6]]) {
    const track = one(footing === QUICK ? [100 * x, 0] : [100 * x, 0, 1], vx);
    const combat = Object.freeze({ x: 0, z: 0 });
    const report = structuredClone(track.dataAt(100));
    const v = { x: vx, z: 0 };
    let expected = 0;
    for (let f = 0; f < 3; f++) {
      stepVelocity(v, { x, z: 0 }, frame / 1000, footing);
      expected += v.x * frame / 1000;
    }
    const display = new HeroMotion().sample(track, 100 + 3 * frame - visualLead(40), combat, 40)!;
    assert.ok(Math.abs(display.x - expected) < 1e-8);
    assert.deepEqual(track.dataAt(100), report);
    assert.ok(Number.isNaN(track.carriedFrom));
  }
});

test('corrections are eased, bounded and discarded on stale, incompatible or discontinuous reports', () => {
  const hero = new HeroMotion(), combat = { x: 0, z: 0 };
  assert.equal(hero.sample(one([0, 0]), 100, combat, 40), undefined);
  assert.equal(hero.sample(one([0, 0]), 100, { x: -0.01, z: 0 }, 40)!.x, 0);
  const moved = hero.sample(one([0, 0], 0, 0.12), 100 + frame, combat, 40)!.x;
  assert.ok(moved > 0 && moved < 0.04);
  for (const bad of [one(), one([NaN, 0]), one([0, 0], Infinity), one([0, 0], 0, 10)]) {
    assert.equal(hero.sample(bad, 75, combat, 40), undefined);
  }
  assert.ok(hero.sample(one([1500, 0], 15), 100, combat, 40)!.x <= 0.45);
  assert.equal(hero.sample(one([0, 0]), 250, combat, 40), undefined);
  assert.equal(hero.sample(one([0, 0]), 20, combat, 40), undefined);
  assert.equal(hero.sample(one([0, 0], 0, -0.2), 100, combat, 40)!.x, -0.2);
});

test('the same contact limits the step and its landing without taking away motion out of the corner', () => {
  const pos = { x: 2, z: 4 }, vel = { x: -5, z: 3 }, goal = { x: -4, z: 4 };
  slide(pos, vel, 0.1, 0, 0.18, 0.02, goal);
  assert.equal(vel.x, 0);
  assert.equal(goal.x, 0);
  assert.ok(Math.abs(vel.z - 2.1) < 1e-9);
  assert.ok(Math.abs(goal.z - 3.28) < 1e-9);
  assert.ok(Math.abs(pos.z - 3.982) < 1e-9);
  // The second face blocks the remaining tangent. A turn back out remains free.
  goal.z = -2;
  slide(pos, vel, 0, -0.1, 0, 0.02, goal);
  assert.equal(vel.z, 0);
  assert.equal(goal.z, -2);
  goal.x = -3;
  slide(pos, vel, 0.1, 0, 0, 0.02, goal);
  assert.equal(goal.x, 0);
});

test('a predicted partner leaves a prop from the corrected footfall, keeping the raw report for combat', () => {
  const track = one([600, 0, 1], 4), model = new HeroMotion();
  const combat = Object.freeze({ x: 0, z: 0 });
  const lead = visualLead(40);
  const shown = model.sample(track, 120 - lead, combat, 40)!;
  assert.deepEqual(shown.goal, { x: 6, z: 0, heavy: true });
  assert.ok(shown.x > 0.07);
  shown.point.x = 0;
  shown.vx = shown.goal.x = 0;
  const row = { x: 0, z: 0, vx: -1, vz: 0, f: 0, mv: [-600, 0] as Intent, t: 130 };
  track.add(row.t, row, row);
  const away = model.sample(track, row.t - lead, combat, 40, true)!;
  assert.ok(away.x < 0 && away.vx < 0);
  assert.equal(away.point.x, away.x);
  assert.deepEqual(away.goal, { x: -6, z: 0, heavy: false });
  assert.deepEqual(track.dataAt(100)?.mv, [600, 0, 1]);
});

test('the next step after a wall uses the reported slide and sheds more position error', () => {
  function nextStep(blocked: boolean) {
    const track = one([600, 0], 2), motion = new HeroMotion();
    const at = 100 - visualLead(40);
    const combat = Object.freeze({ x: 0, z: 0 });
    motion.sample(track, at, combat, 40);
    const row = { ...track.dataAt(100)!, t: 120, x: 0.01, f: 0 };
    track.add(row.t, row, row);
    return motion.sample(track, row.t - visualLead(40), combat, 40, blocked)!;
  }
  const free = nextStep(false), wall = nextStep(true);
  assert.ok(free.vx > wall.vx);
  assert.ok(Math.abs(wall.vx - 2) < 1e-8);
  assert.ok(wall.x >= 0.01 && wall.x < free.x);
});

test('a cast after a stop never revives the previous stride or heading', () => {
  const hero = new HeroMotion(), combat = { x: 0, z: 0, f: 1 };
  hero.sample(one([600, 0], 6), 100, combat, 40);
  hero.reset();
  const track = one([0, 0]);
  track.dataAt(100)!.f = combat.f;
  assert.equal(hero.sample(track, 100, combat, 40), undefined);
  const cast = { ...combat, t: 150, vx: 0, vz: 0 };
  track.add(cast.t, cast, cast);
  const held = hero.sample(track, 100 + frame, combat, 40)!;
  assert.equal(held.facing, combat.f);
  assert.equal(held.goalSpeed, 0);
  assert.equal(held.vx, 0);
});

test('a future cast must not make the model step backwards as combat catches up', () => {
  const hero = new HeroMotion(), track = one([600, 0], 6);
  const cast = { x: 0.3, z: 0, t: 150, f: 0, vx: 0, vz: 0 };
  track.add(cast.t, cast, cast);
  let last = 0;
  for (let i = 0; i <= 3; i++) {
    const combat = { x: i * 0.1, z: 0 };
    const x = (hero.sample(track, 100 + i * frame, combat, 40) ?? combat).x;
    assert.ok(x >= last, `stepped back from ${last} to ${x}`);
    last = x;
  }
  assert.equal(last, 3 * 0.1);
});

test('one missed packet at a sprint never removes the entire lead in one frame', () => {
  const hero = new HeroMotion(), track = one([600, 0], 6);
  let last = 0;
  for (let i = 0; i < 11; i++) {
    const combat = { x: i * 0.1, z: 0 };
    const x = (hero.sample(track, 100 + i * frame, combat, 40) ?? combat).x;
    if (i) assert.ok(Math.abs(x - last) <= 0.11, `jump at frame ${i}`);
    last = x;
  }
  assert.equal(last, 1);
});

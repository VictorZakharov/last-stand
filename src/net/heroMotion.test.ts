import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QUICK, WEIGHTY, stepVelocity } from '../entities/movement.ts';
import { HeroMotion, visualLead, Steering, type Intent } from './heroMotion.ts';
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
  const track = new Track<{ mv?: Intent; t: number; vx: number; vz: number; x: number; z: number }>();
  const report = { x, z: 0, vx, vz: 0, f: 0, t: 100, mv };
  track.add(report.t, report, report);
  return track;
};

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

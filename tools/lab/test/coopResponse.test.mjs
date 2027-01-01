import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeResponse, pressure, reactions, responses } from '../node/coopResponse.mjs';

test('input to draw counts the input frame, rejects wrong-way, missing and untriggered movement', () => {
  const side = (delay, sign = 1) => Array.from({ length: 16 }, (_, i) => ({
    self: [i >= 2 ? 1 : 0, 0],
    response: { pressed: i >= 2, root: [i >= 2 + delay ? sign : 0, 0] },
  }));
  assert.deepEqual(responses(side(0), side(4), 10), [50]);
  assert.deepEqual(responses(side(0), side(4, -1), 10), []);
  assert.deepEqual(responses(side(0), side(20), 10), []);
  assert.deepEqual(responses(side(0), side(-1), 10), []);
});

test('the combat position cannot stand in for the rendered root', () => {
  const local = [], remote = [];
  for (let i = 0; i < 16; i++) {
    local.push({ self: [i >= 2 ? 1 : 0, 0], response: { pressed: i >= 2 } });
    remote.push({ partner: [i >= 8 ? 1 : 0, 0], response: { root: [i >= 5 ? 1 : 0, 0] } });
  }
  assert.deepEqual(responses(local, remote, 10), [40]);
  assert.deepEqual(responses(local, remote, 10, s => s.partner), [70]);
});

test('a stride needs a completed pose from rest, and a previous stride is not an instant response', () => {
  const page = () => Array.from({ length: 20 * 60 }, (_, i) => {
    const frame = i % 60;
    const self = [frame >= 5 && frame < 40 ? 1 : 0, 0];
    const partner = [frame >= 10 && frame < 45 ? 1 : 0, 0];
    return {
      self, partner, roots: { self, partner },
      response: { pressed: frame >= 5 && frame < 15, root: partner, relay: true },
      acts: { partner: { applied: { move: frame >= 13 && frame < 30 ? 1 : 0 } } },
    };
  });
  const a = page(), b = page();
  const result = () => describeResponse(a, b, 1000 / 144);
  assert.equal(result().problem, null);
  assert.match(result().line, /40 starts, 0 already moving, 63 \/ 63 ms/);
  b[4].acts.partner.applied.move = 1;
  assert.match(result().line, /39 starts, 1 already moving, 63 \/ 63 ms/);
  b[4].acts.partner.applied = null;
  assert.match(result().problem, /missing a completed gait/);
  b[4].acts.partner.applied = { move: 0 };
  for (const s of b.slice(5, 65)) s.acts.partner.applied.move = 0;
  assert.match(result().problem, /missing a completed gait/);
});

test('a pose can lead a cast, but a missing or repeated shot must fail', () => {
  const own = [], other = [];
  for (let i = 0; i < 390; i++) {
    const at = (i - 30) % 90;
    const act = n => ({
      shown: n >= 0 && n <= 15 ? 'point' : null,
      casting: n >= 3 && n <= 15 ? 'bolt' : null,
      landed: n === 10 ? ['bolt'] : [],
    });
    own.push({ acts: { self: act(at) } });
    other.push({ acts: { partner: act(at - 4) }, roots: { partner: [i > 307 ? 1 : 0, 0] } });
  }
  const result = () => reactions('host', own, other, 10);
  assert.deepEqual(result().problems, []);
  assert.match(result().line, /50 \/ 80 \/ 150 ms/);
  for (const [i, s] of other.entries()) s.acts.partner.applied = { action: other[i - 2]?.acts.partner.shown };
  assert.match(result().line, /model applied 70 ms/);
  for (const s of other.slice(30, 120)) s.acts.partner.applied = null;
  assert.match(result().problems.join(), /missing applied point/);
  for (const s of other) delete s.acts.partner.applied;
  other[44].acts.partner.landed = [];
  assert.equal(result().problems.length, 1);
  other[44].acts.partner.landed = ['bolt', 'bolt'];
  assert.equal(result().problems.length, 1);
});

test('the dispatch timer requires the crowd and a completed player update', () => {
  const samples = Array.from({ length: 240 }, () => ({ foes: Array(72), dispatch: { input: 2, player: 0.5 } }));
  assert.equal(pressure('host', samples).problem, null);
  samples[0].dispatch.player = -0.1;
  assert.ok(pressure('host', samples).problem);
  assert.ok(pressure('host', samples.slice(1).map(s => ({ ...s, foes: [] }))).problem);
});

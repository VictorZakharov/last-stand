import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pressure, reactions, responses } from '../node/coopResponse.mjs';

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

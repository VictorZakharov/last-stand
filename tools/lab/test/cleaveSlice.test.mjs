import assert from 'node:assert/strict';
import { test } from 'node:test';
import { partsOf } from '../../../src/combat/cleaveProfile.ts';
import { SurfacePass, contactScale } from '../../../src/combat/cleaveSlice.ts';

const body = { x: 0, y: 0, z: 0, height: 2.4, r: 0.4 };
function pose(name, x, y, z = 0, mirror = 1) {
  const position = p => ({ x: x + p.x * mirror, y: y + p.y, z: z + p.z });
  return partsOf(name).map(p => ({ ...p, a: position(p.a), b: position(p.b) }));
}
function stroke(name, path, hz = 60) {
  const pass = new SurfacePass();
  let prev = path(0);
  for (let i = 1; i <= hz / 5; i++) {
    const next = path(i * 5 / hz);
    const hit = pass.trace(name, prev, next, body, body);
    if (hit) return hit;
    prev = next;
  }
}

test('a tap, a retreat and a series of separated touches do not buy a sword cut', () => {
  const edge = x => pose('Sword', x, 0.5);
  assert.equal(stroke('Sword', u => edge(-0.7 + 0.28 * u)), undefined);
  assert.equal(stroke('Sword', u => edge(-0.425 - 0.24 * u)), undefined);
  const pass = new SurfacePass();
  const p = pose('Sword', -0.43, 0.6), q = pose('Sword', -0.43, 0.64);
  for (let i = 0; i < 8; i++) {
    assert.equal(pass.trace('Sword', p, q, body, body), undefined);
    assert.equal(pass.trace('Sword', q, p, body, body), undefined);
    assert.equal(pass.trace('Sword', edge(-1), edge(-1), body, body), undefined);
  }
  const translated = { ...body, x: 0.35, y: 0.4 };
  assert.equal(pass.trace('Sword', p, pose('Sword', -0.08, 1), body, translated), undefined);
});

test('a short graze earns less than a full pass and a tap earns nothing', () => {
  const name = 'Sword', edge = (x, y) => pose(name, x, y);
  const p = new SurfacePass(), q = new SurfacePass();
  const a = edge(-0.43, 0.6), b = edge(-0.43, 0.68);
  assert.equal(p.trace(name, a, b, body, body), undefined);
  const graze = p.trace(name, b, edge(-0.8, 0.68), body, body);
  const cut = q.trace(name, a, edge(-0.43, 0.76), body, body);
  assert.ok(graze && cut);
  assert.ok(contactScale(name, graze, 1) < contactScale(name, cut, 1));
  assert.equal(contactScale(name, { slice: 0, impact: 0.5 }, 1), 0);
});

test('a single Sword needs a continuous draw along the edge as well as travel across the target', () => {
  const at = (y, z = 0) => pose('Sword', -0.43, y, z);
  const pass = new SurfacePass(true);
  const trace = (a, b) => pass.trace('Sword', a, b, body, body);
  // The edge moves across the target without sliding along its length.
  assert.equal(trace(at(0.5, -0.18), at(0.5, 0.18)), undefined);
  const clear = pose('Sword', -0.8, 0.5);
  assert.equal(trace(at(0.5, 0.18), clear), undefined);
  for (let i = 0; i < 4; i++) {
    assert.equal(trace(at(0.5), at(0.66)), undefined);
    assert.equal(trace(at(0.66), at(0.5)), undefined);
    assert.equal(trace(at(0.5), at(0.62)), undefined);
    assert.equal(trace(at(0.62), clear), undefined);
    assert.equal(trace(clear, at(0.5)), undefined);
  }
  // A pass can cover enough ground between frames but finish clear.
  assert.equal(trace(at(0.5), pose('Sword', -0.50, 0.95)), undefined);
  const hit = trace(at(0.5), at(0.8));
  assert.ok(hit && hit.draw >= 0.22 && hit.impact === 0);
});

for (const hz of [30, 60, 240]) {
  test('a single Sword can draw in either direction, ' + hz + ' Hz', () => {
    for (const sign of [-1, 1]) {
      const pass = new SurfacePass(true);
      const at = t => pose('Sword', -0.43, 0.65 + sign * t * 0.3, t * 0.07);
      let hit;
      for (let i = 0; i < hz / 5 && !hit; i++) {
        hit = pass.trace('Sword', at(i * 5 / hz), at((i + 1) * 5 / hz), body, body);
      }
      assert.ok(hit && hit.slice >= 0.22 && hit.draw > 0.2 && hit.impact === 0);
    }
  });

  test('signed surface travel in either direction at several heights, ' + hz + ' Hz', () => {
    for (const name of ['Sword', 'Greatsword']) for (const y of [0.1, 0.6, 1.2]) for (const side of [-1, 1]) {
      const hit = stroke(name, t => pose(name, -0.433, y + side * 0.21 * t), hz);
      assert.ok(hit && hit.slice >= 0.072 && hit.impact === 0);
      assert.equal(Math.sign(hit.direction.y), side);
      assert.ok(Math.abs(hit.point.x + body.r) < 1e-5);
      assert.ok(contactScale(name, hit, 1.1) > contactScale(name, hit, 0.9));
    }
  });

  test('a maul needs approach, surface travel alone pays zero, ' + hz + ' Hz', () => {
    const fall = stroke('Maul', t => pose('Maul', -1 + 0.39 * t, 0.4), hz);
    assert.ok(fall && fall.impact > 0 && !fall.slice);
    assert.equal(stroke('Maul', t => pose('Maul', -0.639, 0.2 + 0.65 * t), hz), undefined);
    assert.equal(contactScale('Maul', { impact: 0, slice: 0.4 }, 1.12), 0);
    assert.equal(contactScale('Sword', fall, 1), 0);
  });

  test('only the curved axe edge can score both channels, ' + hz + ' Hz', () => {
    for (const name of ['Axe', 'Greataxe']) {
      const x = Math.max(...partsOf(name).map(p => Math.max(p.a.x, p.b.x) + p.radius));
      const strokeAt = mirror => stroke(name, t => pose(name, -body.r - x - 0.1 * (1 - t), 0.2 + 0.34 * t, 0, mirror), hz);
      const front = strokeAt(1);
      assert.ok(front && front.slice && front.impact);
      const back = strokeAt(-1);
      if (name === 'Axe') assert.ok(!back?.slice);
      else assert.ok(back && back.slice && back.impact);
      assert.ok(contactScale(name, front, 1) > contactScale(name, { slice: 0, impact: 0.05 }, 1));
      assert.ok(contactScale(name, front, 1) <= 1.08);
    }
    const blunt = stroke('Axe', t => pose('Axe', -0.72 + 0.18 * t, 0.4, 0, -1), hz);
    assert.ok(blunt && blunt.impact && !blunt.slice);
  });
}

test('haft only and an inactive interval cannot deal damage', () => {
  const low = { ...body, r: 0.1, height: 0.25 };
  for (const name of ['Axe', 'Greataxe', 'Maul']) {
    const a = pose(name, -0.17, 0), b = pose(name, -0.1, 0);
    assert.equal(new SurfacePass().trace(name, a, b, low, low), undefined);
  }
  assert.equal(new SurfacePass().trace('Sword', pose('Sword', -0.43, 0.2), pose('Sword', -0.43, 0.8), body, body, 0, 0.03), undefined);
});

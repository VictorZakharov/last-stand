import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ShieldPassed, ShieldSeen } from '../shieldFaults.ts';

/** the shield's rim in the view: a round of `size` at `x`, `y` (1 the view's edge) */
const rim = (x: number, y: number, size: number): number[][] => Array.from({ length: 24 }, (_, k) => {
  const round = k / 24 * 2 * Math.PI;
  return [x + Math.cos(round) * size, y + Math.sin(round) * size, 0.5];
});
const seen = (held: 'idle' | 'raised', x: number, y: number, size: number): string => {
  const shield = new ShieldSeen();
  shield.step(0, rim(x, y, size), held);
  return shield.faults().map(({ said }) => said).join('; ');
};

test('a weapon through the shield is said once, until it is out and through again', () => {
  const passed = new ShieldPassed();
  const through = () => passed.step([0, 0.1, -0.3], [0, 0.1, 0.6]);
  assert.match(through()!, /through his shield, 23 cm in/);
  assert.equal(through(), undefined);
  assert.equal(passed.step([0, 0.1, 0.1], [0, 0.1, 0.9]), undefined);
  assert.match(through()!, /through his shield/);
});

test('a weapon past its rim, or along its face, is no fault', () => {
  const passed = new ShieldPassed();
  assert.equal(passed.step([0.4, 0, -0.3], [0.4, 0, 0.6]), undefined);
  assert.equal(passed.step([-0.5, 0, 0.1], [0.5, 0, 0.1]), undefined);
});

test('a shield low at the side is clear of the view; one before it is not', () => {
  assert.equal(seen('idle', -1, -1, 0.4), '');
  assert.match(seen('idle', -0.8, -0.7, 0.8), /idle covers/);
  assert.equal(seen('raised', -0.7, -0.7, 0.7), '');
  assert.match(seen('raised', 0, -0.3, 0.9), /raised covers \d+% of his view, \d+% off its middle/);
});

test('a shield behind the lens covers nothing', () => {
  const shield = new ShieldSeen();
  shield.step(0, rim(0, 0, 0.9).map(([x, y]) => [x, y, 1.2]), 'raised');
  assert.deepEqual(shield.faults(), []);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watchTurn } from '../../../src/world/castle/sentry.ts';

test('the sentry holds each glance and spends most of the watch looking ahead', () => {
  for (const offset of [0, 5.61, 29, 113]) {
    const turn = Array.from({ length: 40 * 60 }, (_, i) => watchTurn(i / 60, offset));
    assert.ok(turn.filter(a => a === 0).length > turn.length * 0.79);
    assert.ok(turn.filter(a => a === 0.31).length > 55);
    assert.ok(turn.filter(a => a === -0.25).length > 55);
    for (let i = 1; i < turn.length; i++) assert.ok(Math.abs(turn[i] - turn[i - 1]) < 0.015);
  }
});

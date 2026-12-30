import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFight } from './dist/server/fight.js';
import { sweepCrowd } from './played.mjs';
import { checkCrowd } from './saves.mjs';

checkCrowd('crypt');
checkCrowd('forest');

for (const biome of ['crypt', 'forest']) {
  test(biome + ': a crowd dies once and leaves no falling bodies in recovery', { timeout: 25_000 }, async t => {
    const { deaths, save, scope, cpu, peak } = await sweepCrowd(createFight, biome);
    assert.equal(deaths.length, 24, 'the sweep must actually kill a crowd');
    assert.equal(new Set(deaths.map(e => e.id)).size, deaths.length);
    // A checkpoint used to hold the full ragdolls for seconds after the kill.
    const bytes = Buffer.byteLength(save);
    assert.ok(bytes < 100_000, bytes + ' bytes');
    t.diagnostic(`${deaths.length} killed, ${bytes} bytes, ${cpu} ms ${scope} CPU, ${peak.toFixed(1)} ms peak`);
  });
}

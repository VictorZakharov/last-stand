import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFight } from './dist/server/fight.js';
import { Fight, PLAYERS, sweepCrowd } from './played.mjs';
import { checkCrowd } from './saves.mjs';

checkCrowd('crypt');
checkCrowd('forest');

for (const biome of ['crypt', 'forest']) {
  test(biome + ': distant walkers keep the pose a later combat read will need', async t => {
    const fight = await Fight.open(createFight, { wave: 39, biome });
    await fight.step(PLAYERS.map(id => ['ctl', { t: 'inrun' }, id]));
    while ((fight.snapshot?.e.length ?? 0) < 40 && fight.tick < 750) await fight.step([]);
    const { save, problems } = fight.peer.save();
    assert.deepEqual(problems, []);
    const [shapes, rows] = fight.peer.unpack(save);
    const enemies = rows.filter(([type]) => typeof type === 'number' && shapes[type].includes('ownModel'));
    const pending = enemies.filter(row => row[shapes[row[0]].indexOf('pendingPose')]?.length);
    t.diagnostic(`${pending.length} delayed out of ${enemies.length} foes`);
    assert.ok(pending.length >= 10);
  });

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

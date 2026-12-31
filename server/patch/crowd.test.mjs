import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFight } from './dist/server/fight.js';
import { Fight, PLAYERS, sweepCrowd } from './played.mjs';
import { checkCrowd } from './saves.mjs';

checkCrowd('crypt');
checkCrowd('forest');

for (const biome of ['crypt', 'forest']) {
  test(biome + ': a moving crowd saves no enemy animation state', async t => {
    const fight = await Fight.open(createFight, { wave: 39, biome });
    await fight.step(PLAYERS.map(id => ['ctl', { t: 'inrun' }, id]));
    while ((fight.snapshot?.e.length ?? 0) < 40 && fight.tick < 750) await fight.step([]);
    const { save, problems } = fight.peer.save();
    assert.deepEqual(problems, []);
    const [shapes, rows] = fight.peer.unpack(save);
    const enemies = rows.filter(([type]) => typeof type === 'number' && shapes[type].includes('ownModel'));
    assert.ok(enemies.length >= 40);
    let turned = 0;
    for (const enemy of enemies) {
      const shape = shapes[enemy[0]], [body] = enemy[shape.indexOf('ownModel')];
      assert.equal(shape.includes('pendingPose'), false);
      assert.equal(shape.includes('stubObj'), true);
      assert.deepEqual(enemy[shape.indexOf('stubObj')], [], 'an unused swarm node was allocated');
      assert.equal(enemy[shape.indexOf('look')], null);
      const row = rows[body];
      assert.equal(row[0], 'b');
      assert.equal(row.length, 5, 'a script snapshot reached the save');
      assert.ok(row[4].length <= 2, 'only the root may turn or scale');
      if (row[4].length) turned++;
    }
    t.diagnostic(`${turned} of ${enemies.length} bodies turned or scaled`);
    assert.ok(turned > 10);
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

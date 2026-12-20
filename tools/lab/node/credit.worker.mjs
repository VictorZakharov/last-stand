// lab ui --states furnitureCredit. The actual server peer clears a wave,
// counts out its own loot and banks. The lab keeps only the two best drops. Its hero's book is new, so the run
// starts at the first wave (begun further, the saves service gives it no credit: server/saves/odo.mjs) and climbs
// `WAVES` of them, so its two best drops pay for a ware, a curio and a design.
import { parentPort, workerData } from 'node:worker_threads';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { rewardReceipt } from '../../../server/fight/reward.mjs';

const { key, nonce, hero, bundle } = workerData;
/** the waves the run climbs before it banks */
const WAVES = 12;
const { openPeer } = await import(pathToFileURL(bundle).href);
const loot = new Set();
let paid;
const peer = openPeer({
  self: 'server',
  send(ch, data) {
    if (ch === 'w') for (const ev of data.x ?? []) if (ev.k === 'loot') loot.add(ev.item.id);
  },
  bank(to, challenge, cls, gear, run) {
    assert.equal(to, 'player');
    assert.equal(challenge, nonce);
    assert.equal(cls, hero);
    assert.ok(!paid && gear.length >= 2 && gear.every(it => loot.has(it.id)));
    assert.deepEqual(run, { biome: 'crypt', start: 1, wave: WAVES });
    paid = { receipt: rewardReceipt(key, challenge, cls, gear, run), pair: gear.slice(0, 2), now: Date.now() };
  },
});
const tell = message => peer.hear('ctl', message, 'player');
peer.joined('player');
tell({ t: 'fight', wave: 1, biome: 'crypt', seed: 145, training: false, party: [['player', 0, hero]] });
tell({ t: 'inrun', odo: nonce });
/** Steps the fight until `done`, a minute of its time at most. */
function stepUntil(done) {
  for (let tick = 0; tick < 1800 && !done(); tick++) peer.step(1 / 30);
  return done();
}
for (let wave = 1; wave <= WAVES; wave++) {
  if (wave > 1) tell({ t: 'vote' });
  assert.ok(stepUntil(() => peer.state().wave === wave), 'the run never came to wave ' + wave);
  peer.clearWave();
  assert.ok(stepUntil(() => peer.state().phase === 'cleared'), 'wave ' + wave + ' never cleared');
}
assert.ok(!paid);
tell({ t: 'bank' });
tell({ t: 'bank' });
assert.ok(paid, 'the dedicated server did not confirm a bank');
parentPort.postMessage(paid);

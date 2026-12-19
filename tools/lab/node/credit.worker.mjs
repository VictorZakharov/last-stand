// lab ui --states furnitureCredit. The actual server peer clears a wave,
// counts out its own loot and banks. The lab keeps only the two best drops.
import { parentPort, workerData } from 'node:worker_threads';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { rewardReceipt } from '../../../server/fight/reward.mjs';

const { key, nonce, hero, bundle } = workerData;
const { openPeer } = await import(pathToFileURL(bundle).href);
const loot = new Set();
let paid;
const peer = openPeer({
  self: 'server',
  send(ch, data) {
    if (ch === 'w') for (const ev of data.x ?? []) if (ev.k === 'loot') loot.add(ev.item.id);
  },
  bank(to, challenge, cls, gear) {
    assert.equal(to, 'player');
    assert.equal(challenge, nonce);
    assert.equal(cls, hero);
    assert.ok(!paid && gear.length >= 2 && gear.every(it => loot.has(it.id)));
    paid = { receipt: rewardReceipt(key, challenge, cls, gear), pair: gear.slice(0, 2), now: Date.now() };
  },
});
const tell = message => peer.hear('ctl', message, 'player');
peer.joined('player');
tell({ t: 'fight', wave: 99, biome: 'crypt', seed: 145, training: false, party: [['player', 0, hero]] });
tell({ t: 'inrun', odo: nonce });
peer.clearWave();
for (let tick = 0; tick < 270; tick++) peer.step(1 / 30);
assert.equal(peer.state().phase, 'cleared');
assert.ok(!paid);
tell({ t: 'bank' });
tell({ t: 'bank' });
assert.ok(paid, 'the dedicated server did not confirm a bank');
parentPort.postMessage(paid);

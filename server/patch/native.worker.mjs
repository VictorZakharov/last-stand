// Independent native worker for room.test.mjs. Keep the worker's page shim and module globals local.
import { parentPort, workerData } from 'node:worker_threads';
import { openPeer } from '../fight/dist/whole/fight.js';

const snapshots = [];
const peer = openPeer({
  self: 'fight',
  send(ch, data) { if (ch === 'w' && data.s) snapshots.push(structuredClone(data.s)); },
});
for (const [ch, data] of workerData.messages) peer.hear(ch, data, 'host');
for (let i = 0; i < 300; i++) peer.step(1 / 30);
for (const report of workerData.hits) {
  peer.hear('dmg', report, 'host');
  for (let i = 0; i < 30; i++) peer.step(1 / 30);
}
parentPort.postMessage(snapshots);

// The cold half of lab patch --recover. Start with only what survived JSON serialization.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import server from '../../../server/patch/dist/server/room.js';

const input = readFileSync(0, 'utf8');
const cpu = () => {
  const { user, system } = process.cpuUsage();
  return (user + system) / 1000;
};
const notices = [], snapshots = [];
let ticks = 0, peak = 0, worst = 0;
const epoch = Date.now();
performance.now = () => ticks * 1000 / 30;
Date.now = () => epoch + Math.floor(performance.now());
const times = [cpu()];
const memory = JSON.parse(input);
const { host, start } = memory.fight;
const room = {
  code: 'trial', host, memory, players: [...start.party, ...start.versus.mobs].map(([id]) => ({ id })),
  send({ ch, data }, options) {
    if (!notices.includes('fight-resumed')) {
      assert.equal(ch, 'ctl', 'recovery leaked historical combat events');
      assert.equal(options?.to, undefined);
      notices.push(data.t);
    } else if (ch === 'w' && data.s) snapshots.push(data.s);
  },
};
while (ticks < 300 && memory.running && !notices.includes('fight-resumed')) {
  ticks++;
  await server.tick(room);
  times.push(cpu());
  worst = Math.max(worst, Math.round(times[ticks] - times[ticks - 1]));
  peak = Math.max(peak, Math.round(times[ticks] - times[Math.max(0, ticks - 30)]));
}
assert.deepEqual(notices, ['fight-recovering', 'fight-resumed']);
for (let i = 0; i < 30; i++) await server.tick(room);
console.log(JSON.stringify({ ticks, peak, worst, snapshots }));

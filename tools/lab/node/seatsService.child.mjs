// The fight service (server/fight) in a process of its own for `lab seats` (seatsServers.mjs): a worker a room's
// fight, its CPU read apart. It says when it's on the relay, and answers each `cpu` with its CPU time, its memory and
// what it says of its rooms (server/fight/service.mjs `state`).
import { startService } from '../../../server/fight/service.mjs';

const [, , relay, token] = process.argv;
/** how long a room with no player is kept (s): the deploy's is 30 */
const EMPTY_S = 2;
const failed = [];
const log = (...words) => {
  if (words.includes('failed')) failed.push(words.join(' '));
};
// (its own refusal by headroom is lab fightservice's: here every room is taken, and the load read)
const service = await startService({ relay, token, emptyS: EMPTY_S, faults: { admitAll: true }, log });

process.on('message', async (message) => {
  if (message === 'cpu') {
    // (each room's last seconds as its worker told them: when, how long its steps took, their 90th percentile)
    const rooms = [...service.headroom.samples.values()];
    process.send({ cpu: process.cpuUsage(), rss: process.memoryUsage().rss, rooms, state: service.state(), failed });
  }
  if (message === 'stop') {
    await service.close();
    process.exit(0);
  }
});
process.send({ ready: true });

// The simulated pages get their own V8 heap. They still run in the room's one Docker CPU and memory quota.
import { Worker, parentPort, workerData } from 'node:worker_threads';
import { LoadGroup } from './patchLoad.mjs';

if (workerData?.patchClients) {
  const groups = workerData.patchClients.map((plan, index) => new LoadGroup(plan, index));
  parentPort.on('message', ({ index, tick, unseen, foes, held, targets }) => {
    const group = groups[index];
    group.held = held;
    group.targets = targets;
    group.worlds[0] = { e: foes.map(id => [id]) };
    const packets = [];
    const steered = group.prepare(tick, unseen, (slot, packet) => packets.push(slot, packet));
    parentPort.postMessage({ packets, steered });
  });
  parentPort.postMessage('ready');
}

/** Wait for one batch at a time. Never let a later tick steer from stale server replies. */
export async function startClients(plans) {
  const worker = new Worker(new URL(import.meta.url), { workerData: { patchClients: plans } });
  let failure, pending;
  const fail = error => {
    failure = error;
    pending?.reject(error);
  };
  worker.on('error', fail);
  worker.on('exit', code => fail(Error('Patch clients stopped with code ' + code)));
  worker.on('message', message => {
    pending.resolve(message);
    pending = undefined;
    worker.unref();
  });
  const receive = () => {
    if (failure) throw failure;
    if (pending) throw Error('Concurrent Patch client requests');
    worker.ref();
    return new Promise((resolve, reject) => { pending = { resolve, reject }; });
  };
  await receive();
  return {
    async report(index, group, tick, unseen, send) {
      const foes = group.worlds.at(-1)?.e.map(foe => foe[0]) ?? [];
      const reply = receive();
      worker.postMessage({ index, tick, unseen, foes, held: group.held, targets: group.targets });
      const { packets, steered } = await reply;
      for (let i = 0; i < packets.length; i += 2) send(packets[i], packets[i + 1]);
      return steered;
    },
    close: () => worker.terminate(),
  };
}

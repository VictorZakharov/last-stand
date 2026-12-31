// A local saves service and a virtual passkey, as in lab cloud. Only the lab's
// throwaway fight key signs the two pieces of gear the state banks.
import { randomBytes } from 'node:crypto';
import { Worker } from 'node:worker_threads';
import { buildFight, FIGHT_BUNDLE } from './fightRooms.mjs';
import { Device } from './cloudDevice.mjs';
import { startSavesService } from './savesService.mjs';

/** Use a worker as the fight seeds its own Math.random. */
async function bank(key, nonce, hero) {
  const worker = new Worker(new URL('./credit.worker.mjs', import.meta.url),
    { workerData: { key, nonce, hero, bundle: FIGHT_BUNDLE } });
  try {
    return await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('No fight receipt')), 8000);
      worker.once('message', resolve);
      worker.once('error', reject);
      worker.once('exit', () => clearTimeout(timer));
    });
  } finally { await worker.terminate(); }
}

/** Run a credit check with a local saves service and virtual passkey. */
export async function withCredit(side, check) {
  await buildFight();
  const key = randomBytes(32).toString('hex');
  const original = side.page.url();
  const service = await startSavesService(new URL(original).origin, {}, key);
  const device = new Device('Odo', side.page, side.context);
  try {
    await device.start(service.url);
    await side.page.exposeFunction('__labOdo', (nonce, hero) => bank(key, nonce, hero));
    return await check();
  } finally {
    await service.close();
    await device.devtools?.detach();
    await side.page.evaluate(url => history.replaceState(history.state, '', url), original);
  }
}

// A worker of `lab aifights`: jobs played as they're handed over, each on the built fights (aiFightsBuild.mjs) loaded
// afresh: played one after another on one load, a job's fights followed from the job before them, and the same
// question had another answer whenever the jobs were dealt otherwise.
import { pathToFileURL } from 'node:url';
import { parentPort, workerData } from 'node:worker_threads';

const fightsAt = pathToFileURL(workerData.file).href;
let loads = 0;

parentPort.on('message', async (job) => {
  try {
    const { playJob } = await import(`${fightsAt}?load=${loads++}`);
    parentPort.postMessage({ fights: await playJob(job) });
  } catch (error) {
    parentPort.postMessage({ failed: error.stack ?? String(error) });
  }
});
parentPort.postMessage({ ready: true });

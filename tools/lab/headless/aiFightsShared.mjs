// `lab aifights`' jobs shared out among worker threads, each with a game of its own (the fight's state is its
// module's, one fight to a thread).
import { Worker } from 'node:worker_threads';

const WORKER = new URL('./aiFightsWorker.mjs', import.meta.url);

/**
 * Every job of `jobs` played by `workers` threads at most, on the fights built at `file`: their fights in the jobs'
 * order.
 * @param {string} file
 * @param {import('./aiFights.ts').FightJob[]} jobs
 * @param {number} workers
 */
export async function playShared(file, jobs, workers) {
  const played = new Array(jobs.length);
  let next = 0;
  const work = () => new Promise((resolve, reject) => {
    const worker = new Worker(WORKER, { workerData: { file } });
    let index = -1;
    worker.on('error', reject);
    worker.on('message', (message) => {
      if (message.failed) {
        void worker.terminate();
        reject(new Error(`${JSON.stringify(jobs[index])}: ${message.failed}`));
        return;
      }
      if (message.fights) played[index] = message.fights;
      index = next++;
      if (index < jobs.length) worker.postMessage(jobs[index]);
      else void worker.terminate().then(() => resolve());
    });
  });
  await Promise.all(Array.from({ length: Math.min(workers, jobs.length) }, work));
  return played;
}

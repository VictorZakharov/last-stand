// What `lab pwa`'s parts share (pwa.mjs, pwaGone.mjs): a page's worker asked for and waited for.

/** how long a worker may take to take a page whose boot stands still, and one whose boot moves on (ms) */
const WORKER_WAIT = 60_000;
const BOOT_WAIT = 240_000;
/** how often a wait looks again (ms) */
export const POLL = 250;

/** Yield for the given milliseconds while the service worker runs. */
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The cache the page's worker serves (run in the page): its answer to 'cache', null with no worker. */
function workerCache() {
  const worker = navigator.serviceWorker.controller;
  if (!worker) return null;
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (event) => resolve(event.data);
    worker.postMessage('cache', [channel.port2]);
    setTimeout(() => resolve(null), 1000);
  });
}

/** How far the page's boot and its worker are (run in it): the loading screen's share done and its words, or no loading
 *  screen, and the states of the scope's workers (none: not asked for yet, or an install that failed). */
export async function bootProgress() {
  const loading = document.getElementById('loading');
  const boot = loading
    ? `${loading.style.getPropertyValue('--p')} ${loading.querySelector('.ld-sub')?.textContent}`
    : 'no loading screen';
  const registration = await navigator.serviceWorker.getRegistration();
  const workers = ['installing', 'waiting', 'active'].filter((state) => registration?.[state]);
  return `${boot}; workers: ${workers.join(', ') || 'none'}`;
}

/**
 * Waits until the page's worker is the one with `cache` (null: any worker at all). The game registers it late in its
 * boot, and a first one on a loaded PC took over 60 s: the wait goes on while the boot moves, and throws once it has
 * stood still for `WORKER_WAIT`.
 */
export async function waitForWorker(page, cache, what) {
  const started = Date.now();
  let boot = null;
  let moved = started;
  while (Date.now() - moved < WORKER_WAIT && Date.now() - started < BOOT_WAIT) {
    const now = await page.evaluate(workerCache);
    if (now && (cache === null || now === cache)) return;
    const reached = await page.evaluate(bootProgress);
    if (reached !== boot) moved = Date.now();
    boot = reached;
    await sleep(POLL);
  }
  const waited = ((Date.now() - started) / 1000).toFixed(0);
  throw new Error(`lab: pwa: ${what} never took the page in ${waited} s, its boot at "${boot}"`);
}

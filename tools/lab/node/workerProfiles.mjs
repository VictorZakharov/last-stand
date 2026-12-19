// The page's workers profiled with it (tools/lab, `--profile`): each dedicated worker the page has or starts while a
// command runs is attached to through the DevTools protocol (`Target.setAutoAttach`, messages through
// `Target.sendMessageToTarget`), its sampling profiler started as it's met and stopped with the page's. A worker's
// work is out of the page's profile: the pose workers' builds of the partners' mirrors took 3 to 7 s each, and the
// page's profile showed none of it (`lab perf --partners 7 --detail-worker --profile`).

/** the profiler's sampling interval in a worker, µs (the page's is 200: a worker's builds take seconds) */
const SAMPLING_US = 500;

/** One worker attached to: its address and its protocol session, and the profile it gave as it stopped. */
class WorkerTarget {
  constructor(cdp, sessionId, url) {
    this.cdp = cdp;
    this.sessionId = sessionId;
    this.url = url;
    this.nextId = 1;
    this.waiting = new Map();
    this.started = null;
  }

  /** `method` sent to the worker, resolved with its result (or null where the worker is gone). */
  send(method, params = {}) {
    const id = this.nextId++;
    const message = JSON.stringify({ id, method, params });
    return new Promise((resolve) => {
      this.waiting.set(id, resolve);
      this.cdp.send('Target.sendMessageToTarget', { sessionId: this.sessionId, message })
        .catch(() => this.answered(id, null));
    });
  }

  /** The answer to message `id` taken. */
  answered(id, result) {
    const resolve = this.waiting.get(id);
    this.waiting.delete(id);
    resolve?.(result);
  }

  /** Every answer still awaited given up (the worker went). */
  gone() {
    for (const id of [...this.waiting.keys()]) this.answered(id, null);
  }

  /** Its profiler on. */
  start() {
    this.started = this.send('Profiler.enable')
      .then(() => this.send('Profiler.setSamplingInterval', { interval: SAMPLING_US }))
      .then(() => this.send('Profiler.start'));
    return this.started;
  }

  /** Its profiler off: its profile, or null where it gave none. */
  async stop() {
    await this.started;
    const result = await this.send('Profiler.stop');
    return result?.profile ?? null;
  }
}

/** The answer a worker's message carries, taken to the target it came from. */
function takeAnswer(targets, { sessionId, message }) {
  const target = targets.get(sessionId);
  const parsed = JSON.parse(message);
  if (!target || parsed.id === undefined) return;
  target.answered(parsed.id, parsed.result ?? null);
}

/**
 * The page's workers profiled while `work` runs, on `cdp`, the page's protocol session: resolves with what `work`
 * returned and a profile a worker (`{ url, profile }`, in the order they were met).
 */
export async function workersProfiled(cdp, work) {
  const targets = new Map();
  cdp.on('Target.attachedToTarget', ({ sessionId, targetInfo }) => {
    if (targetInfo.type !== 'worker') return;
    const target = new WorkerTarget(cdp, sessionId, targetInfo.url);
    targets.set(sessionId, target);
    target.start();
  });
  cdp.on('Target.detachedFromTarget', ({ sessionId }) => targets.get(sessionId)?.gone());
  cdp.on('Target.receivedMessageFromTarget', (event) => takeAnswer(targets, event));
  await cdp.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: false });
  const result = await work();
  const profiles = [];
  for (const target of targets.values()) {
    const profile = await target.stop();
    if (profile) profiles.push({ url: target.url, profile });
  }
  await cdp.send('Target.setAutoAttach', { autoAttach: false, waitForDebuggerOnStart: false, flatten: false })
    .catch(() => {});
  return { result, profiles };
}

/** A worker's name from its address: its script's file name. */
export function workerName(url) {
  const path = url.split('?')[0];
  return path.slice(path.lastIndexOf('/') + 1) || url;
}

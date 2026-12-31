// Measure the emitted peer inside the real handlers. The optional wrapper lives only in the local lab process.
// Leave the server files and the room's memory as they were, including when comparing an older build.
import { registerHooks } from 'node:module';
import { GCProfiler, getHeapStatistics } from 'node:v8';

const cpu = () => {
  const { user, system } = (process.threadCpuUsage ?? process.cpuUsage)();
  return (user + system) / 1000;
};

/** Estimated JS heap allocated during a synchronous call. Credit collections, even when the final heap shrank.
 * This excludes external buffers, the VM's reserved space and the Docker process's resident memory. */
export function allocated(before, after, collections) {
  let bytes = after - before;
  for (const { beforeGC, afterGC } of collections) {
    bytes += beforeGC.heapStatistics.usedHeapSize - afterGC.heapStatistics.usedHeapSize;
  }
  return bytes;
}

function measure(samples, run) {
  const gc = new GCProfiler();
  gc.start();
  const before = getHeapStatistics().used_heap_size;
  const start = cpu();
  const value = run();
  const ms = cpu() - start;
  const after = getHeapStatistics().used_heap_size;
  const heap = allocated(before, after, gc.stop().statistics);
  samples.push({ ms, heap });
  return value;
}

/** Nearest-rank CPU distribution for one phase. Count the first invocation, including any cold work. */
export function costs(samples) {
  const sorted = samples.map(s => s.ms).sort((a, b) => a - b);
  const count = sorted.length;
  const at = q => sorted[Math.ceil(count * q) - 1] ?? 0;
  const total = sorted.reduce((a, b) => a + b, 0);
  const heap = samples.reduce((sum, s) => sum + (s.heap ?? 0), 0);
  return { count, total, heap, median: at(0.5), p99: at(0.99), peak: at(1) };
}

/** Keep every combat tick in the deadline count, including capture, publication and input handlers.
 * Limit only the diagnostic listing to the eight slowest ticks. */
export function timing(ticks, period) {
  const slow = ticks.slice().sort((a, b) => b.ms - a.ms);
  const missed = ticks.filter(tick => tick.ms > period);
  const lateCpu = missed.filter(tick => tick.input + tick.work > period).length;
  const lateWrites = missed.filter(tick => tick.wrote).length;
  const lateCaptures = missed.filter(tick => tick.phase === 'capture').length;
  return {
    late: missed.length, ticks: ticks.length, lateCpu, lateWrites, lateCaptures, slow: slow.slice(0, 8),
    p99: slow[Math.floor(ticks.length / 100)]?.ms ?? 0, most: slow[0]?.ms ?? 0,
  };
}

/** One save in units of the mean non-save work per tick of the very same fight. */
export function relativeCost(combat, save) {
  const other = combat.total - save.total;
  if (save.count && other > 0) return save.total / save.count / (other / combat.count);
}

const saves = [], captures = [], encodes = [], restores = [];
let factory;

/** Stand in for match.js's single factory import. The binding goes away when loading finishes. */
export function createFight(wire) {
  const peer = factory(wire);
  const { save, restore } = peer;
  if (peer.capture) {
    const { capture } = peer;
    peer.capture = () => {
      const { encode, problems } = measure(captures, () => capture.call(peer));
      const first = captures.at(-1);
      const finish = () => {
        const text = measure(encodes, encode);
        const last = encodes.at(-1);
        saves.push({ ms: first.ms + last.ms, heap: first.heap + last.heap });
        return text;
      };
      return { encode: finish, problems };
    };
  } else peer.save = () => measure(saves, () => save.call(peer));
  peer.restore = function* (text) {
    const steps = restore.call(peer, text);
    while (!measure(restores, () => steps.next()).done) yield;
  };
  return peer;
}

/** Import one room per worker. Only the local Docker comparison instruments the peer. */
export async function measuredRoom(entry, instrument) {
  if (!instrument) return { server: (await import(entry)).default };
  const fight = new URL('./fight.js', entry).href, match = new URL('./match.js', entry).href;
  factory = (await import(fight)).createFight;
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (context.parentURL === match && specifier === './fight.js') {
        return { shortCircuit: true, url: import.meta.url };
      }
      return next(specifier, context);
    },
  });
  try {
    return { server: (await import(entry)).default, saves, captures, encodes, restores };
  } finally {
    hooks.deregister();
  }
}

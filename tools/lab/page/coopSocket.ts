// Use the production WebSocket worker on each page. Preserve the sender's lab clock for
// repeatable link simulation. Wall times below are on the browsers' shared real epoch.
import type { FromSocket, ToSocket } from '../../../src/net/relaySocket';
import type { Sent } from './coop';

let worker: Worker | undefined;
let joined = false, sent = 0, received = 0;
let failed = '';
let wake: (() => void) | undefined;
const packets: (Sent & { workerAt: number; wireMs: number; pageMs: number })[] = [];

function waitFor(test: () => boolean): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      failed = 'relay timed out';
      wake?.();
    }, 8000);
    wake = () => {
      if (!failed && !test()) return;
      clearTimeout(timer);
      wake = undefined;
      if (failed) reject(new Error(failed));
      else resolve();
    };
    wake();
  });
}

const now = () => performance.timeOrigin + window.__labClock.realNow();

/** Wait for the local relay to acknowledge this page's worker. */
export async function connect(port: number, host: boolean): Promise<void> {
  joined = false;
  sent = received = 0;
  failed = '';
  packets.length = 0;
  worker = new Worker(new URL('../../../src/net/relaySocket.worker.ts', import.meta.url), { type: 'module' });
  worker.onerror = () => {
    failed = 'relay worker failed';
    wake?.();
  };
  worker.onmessage = (e: MessageEvent<FromSocket>) => {
    const reply = e.data;
    if (reply.k === 'close') failed = 'relay closed: ' + reply.code + ' ' + reply.reason;
    if (reply.k === 'msg' && typeof reply.text === 'string') {
      const m = JSON.parse(reply.text);
      if (m.t === 'hi') joined = true;
      if (m.ch) {
        if (m.d.seq !== ++received) failed = 'missing or reordered relay packet';
        packets.push({ ...m.d.packet, workerAt: reply.at, wireMs: reply.at - m.d.start, pageMs: now() - reply.at });
      }
    }
    wake?.();
  };
  const query = host ? 'id=LabHost&host=1&max=2' : 'id=LabGuest';
  const url = `ws://127.0.0.1:${port}/room/last-stand-coop-1/MOTION?${query}`;
  worker.postMessage({ k: 'open', url } satisfies ToSocket);
  await waitFor(() => joined);
}

/** Carry the lab timestamp alongside the wall time when this page hands off the packet. */
export function viaSocket(packet: Sent): void {
  if (!worker) return;
  const text = JSON.stringify({ ch: (packet.data as { ch?: string })?.ch ?? 'ctl',
    d: { start: now(), seq: ++sent, packet } });
  worker.postMessage({ k: 'send', text } satisfies ToSocket);
}

/** During a live walk the browser drains its own queue once per frame. */
export function drainRelay() {
  if (failed) throw new Error(failed);
  return packets.splice(0);
}

/** Wait for one turn's messages so the lab can play them out at their simulated arrivals. */
export async function takePackets(_lab: unknown, { count }: { count: number }) {
  await waitFor(() => packets.length >= count);
  return packets.splice(0, count);
}

/** End this test's worker and discard its receive queue. */
export function disconnect(): void {
  worker?.terminate();
  worker = undefined;
  packets.length = 0;
}

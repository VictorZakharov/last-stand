// The whole game booted in Node as the lab boots its page (`node/side.mjs`'s `openPageIn` and `boot`): `play.html`'s
// markup (`markup.mjs`), the lab's cookies and page scripts (its clock, its seeded random), `src/main.ts` loaded and
// its loading screen waited out, then the lab installed (`page/lab.ts`), so a measure written for the page runs here
// as it is. Each frame's tape is drawn by Bulwark's frame server on a thread of its own (`syncFrames.mjs`), and a
// read of the engine's canvas is that frame, read at once as the page reads it.
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { gameHost } from './host.mjs';
import { nullGpu } from './engine.mjs';
import { MemorySeries } from './memorySeries.mjs';
import { ENGINE_FRAMES } from './markup.mjs';
import { SyncFrames } from './syncFrames.mjs';
import { PAGE_SCRIPTS } from '../node/browser.mjs';

/** The lab's page scripts that run in Node as in the browser (the rest watch the browser's own devices or input). */
const NODE_SCRIPTS = ['labClock', 'heardFirst'];
/** The cookies every boot of the lab's starts with besides its hero's (`BOOT_COOKIES` in `node/side.mjs`). */
const BOOT_COOKIES = { 'last-stand-biome': 'forest', 'last-stand-quality': 'high', 'last-stand-village': '1' };
/** How many frames go between two collections of what the engine let go (`collectedNow`). */
const FRAMES_A_COLLECTION = 300;
/** A frame of the browser's while the game boots on its own clock (ms). */
const BROWSER_FRAME_MS = 16;
/** How long the loading screen may take (ms): a boot is some 30 s here, three times that with the PC loaded. */
const BOOT_MOST_MS = 300_000;

/** A page's timer by its number, as Node's own code holds a timer: `unref`, `refresh`... asked of it do nothing. */
class PageTimer {
  constructor(id) {
    this.id = id;
  }

  ref() {
    return this;
  }

  unref() {
    return this;
  }

  hasRef() {
    return true;
  }

  refresh() {
    return this;
  }

  [Symbol.toPrimitive]() {
    return this.id;
  }
}

/** The page's own timers where Node's code finds them too: a page that sets `setTimeout` (the boot's pace kept while
 *  hidden, `core/hiddenBoot.ts`) hands back numbers, and Node's `fetch` asked one for its clock and broke on it. */
function timersNodeCanHold() {
  for (const [set, clear] of [['setTimeout', 'clearTimeout'], ['setInterval', 'clearInterval']]) {
    // (each wrapper made once for the function it wraps: one read and set again over itself would call itself)
    const timerOf = (pageSet) => (...args) => {
      const timer = pageSet(...args);
      return typeof timer === 'number' ? new PageTimer(timer) : timer;
    };
    const clearOf = (pageClear) => (timer) => pageClear(timer instanceof PageTimer ? timer.id : timer);
    let setNow = timerOf(globalThis[set]);
    let clearNow = clearOf(globalThis[clear]);
    Object.defineProperty(globalThis, set, {
      configurable: true,
      get: () => setNow,
      set: (made) => {
        setNow = timerOf(made);
      },
    });
    Object.defineProperty(globalThis, clear, {
      configurable: true,
      get: () => clearNow,
      set: (made) => {
        clearNow = clearOf(made);
      },
    });
  }
}

/** `document.cookie` as the browser keeps it: each write sets one cookie, a read gives them all. */
function cookieJar(document, cookies) {
  const jar = new Map(Object.entries(cookies));
  Object.defineProperty(document, 'cookie', {
    configurable: true,
    get: () => [...jar].map(([name, value]) => `${name}=${value}`).join('; '),
    set: (written) => {
      const [pair, ...attributes] = String(written).split(';');
      const at = pair.indexOf('=');
      const name = pair.slice(0, at).trim();
      const gone = attributes.some((part) => /max-age=0|expires=thu, 01 jan 1970/i.test(part.trim()));
      if (gone) jar.delete(name);
      else jar.set(name, pair.slice(at + 1).trim());
    },
  });
}

/** Whether the loading screen has gone (`#loading` takes `done`). */
const loadingDone = () => Boolean(document.getElementById('loading')?.classList.contains('done'));

/** The browser's frames, a callback list run every `BROWSER_FRAME_MS` while the page runs on its own clock. The lab's
 *  clock goes manual at the first frame after the loading screen goes, as the page's observer has it (`labClock`):
 *  linkedom's observers hear no class written by `classList`. */
function browserFrames() {
  let callbacks = [];
  let id = 0;
  const timer = setInterval(() => {
    const clock = globalThis.__labClock;
    if (clock && clock.mode !== 'manual' && loadingDone()) clock.mode = 'manual';
    const due = callbacks;
    callbacks = [];
    const now = performance.now();
    for (const callback of due) callback(now);
  }, BROWSER_FRAME_MS);
  globalThis.requestAnimationFrame = (callback) => {
    callbacks.push(callback);
    id += 1;
    return id;
  };
  return { stop: () => clearInterval(timer) };
}

/** A tape's file as the bridge hands it on (`Tape.blob`): its parts, read in the task that made it, and a `Blob` of
 *  them made only if anything asks for one. Made each frame, the blob's
 * copy of every tape was 2.5 s of a village check. */
class TapeFile {
  constructor(parts) {
    this.parts = parts;
  }

  get blob() {
    this.made ??= new Blob(this.parts);
    return this.made;
  }

  get size() {
    return this.blob.size;
  }

  arrayBuffer() {
    return this.blob.arrayBuffer();
  }
}

/** Each tape handed on as its parts (`TapeFile`), by the game's own `Tape`. */
async function tapesAsParts(load) {
  const { Tape } = await load('/src/engine/tape.ts');
  Tape.prototype.blob = function blob() {
    return new TapeFile(this.parts);
  };
}

/**
 * V8's collector, called by hand: wgpu's web backend lets nothing go itself (each `Drop` a no-op), so a buffer the
 * engine drops is freed by the collector alone, and V8 counts none of Dawn's memory behind it. Never asked, it
 * collected too seldom, and `blendedOrderSteady` ran Node out of memory at frame 7475.
 */
function collectorByHand() {
  setFlagsFromString('--expose-gc');
  return runInNewContext('gc');
}

/** `frames` handed each tape, and the collector run every `FRAMES_A_COLLECTION` frames, what's left read into
 *  `series` where there's one. */
function handingAndCollecting(frames, series) {
  const collect = collectorByHand();
  return (tape) => {
    frames.hand(tape.parts);
    if (frames.handed % FRAMES_A_COLLECTION !== 0) return;
    collect();
    series?.read(frames.handed);
  };
}

/** The tapes streamed from the moment the bridge is made, as the page's boot makes it, into `frames`. */
function streamOnceMade(RUST, frames, width, height, series) {
  let bridge = null;
  const taken = handingAndCollecting(frames, series);
  Object.defineProperty(RUST, 'bridge', {
    configurable: true,
    get: () => bridge,
    set: (made) => {
      bridge = made;
      made?.streamTapes(width, height, taken);
    },
  });
}

/** Waits for the loading screen to go, as the page's `#loading` takes `done`. */
async function loadingGone(failed) {
  const began = Date.now();
  while (!loadingDone() || globalThis.__labClock?.mode !== 'manual') {
    if (failed.error) throw failed.error;
    if (Date.now() - began > BOOT_MOST_MS) throw new Error('lab: the game\'s loading screen never went in Node');
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

/** How long the warm-ups after the lobby may go with nothing of them moving (ms), as `WARM_STALL_MS` in Chrome's. */
const WARM_STALL_MS = 30_000;

/** What the warm-ups still wait on, as the page says it (`__dev.warmWaiting`). */
const warmWaiting = () => (globalThis.__dev?.warmWaiting?.() ?? ['allWarm']).join('; ');

/**
 * Everything the game warms after the lobby shows asked for at once and waited for, as the lab's boot in Chrome
 * waits for it (`warmAll` in `node/side.mjs`): the rooms, the fight, the other heroes, the bosses. Left cold, a door
 * waited on the rooms' warm-up and `sweepWithinBudgets` read "the chairs's door never opened" where Chrome walked
 * in. A frame of the lab's clock is run, then the page let go a task for what it set off, then the next.
 */
async function warmedAfterTheLobby() {
  const clock = globalThis.__labClock;
  const began = Date.now();
  let waiting = '';
  let movedAt = began;
  globalThis.__dev?.hurry?.();
  while (globalThis.__dev?.allWarm?.() === false) {
    const waitingThen = waiting;
    waiting = warmWaiting();
    if (waiting !== waitingThen) movedAt = Date.now();
    if (Date.now() - movedAt > WARM_STALL_MS) {
      throw new Error(`lab: the warm-ups after the lobby stood still in Node, waiting on ${waiting}`);
    }
    if (Date.now() - began > BOOT_MOST_MS) throw new Error(`lab: the warm-ups never ended, waiting on ${waiting}`);
    clock.t += clock.frame;
    for (const callback of clock.queue.splice(0)) callback(clock.t);
    await new Promise((resolve) => setTimeout(resolve));
  }
}

/**
 * The game booted in Node for `heroClass` on a screen of `screen` (css px and ratio), at `quality`, the lab installed.
 * `memory`, where given, reads what the run holds at each collection and says it every `memory.every` frames.
 * `cold` leaves the warm-ups after the lobby unasked, as a player's first visit (`--cold` in Chrome).
 * @param {{ heroClass: string, screen: { width: number, height: number, ratio?: number }, quality?: string,
 *   memory?: { every: number, say: (line: string) => void }, cold?: boolean }} how
 */
export async function bootGamePage({ heroClass, screen, quality, memory, cold = false }) {
  const ratio = screen.ratio ?? 1;
  const width = Math.round(screen.width * ratio);
  const height = Math.round(screen.height * ratio);
  const host = await gameHost({ ...screen, markup: true });
  const cookies = { ...BOOT_COOKIES, 'last-stand-class': heroClass };
  if (quality) cookies['last-stand-quality'] = quality;
  cookieJar(document, cookies);
  timersNodeCanHold();
  const browser = browserFrames();
  for (const script of PAGE_SCRIPTS.filter((each) => NODE_SCRIPTS.includes(each.name))) script();
  nullGpu();
  const frames = new SyncFrames(width, height);
  ENGINE_FRAMES.latest = () => frames.latest();
  // (the page's canvases first, as main.ts's first import sets them: a canvas made before is an `OffscreenCanvas`)
  await host.load('/src/core/pageCanvas.ts');
  await tapesAsParts(host.load);
  const { RUST } = await host.load('/src/engine/index.ts');
  const series = memory ? new MemorySeries(() => RUST.bridge, memory.say, memory.every) : null;
  streamOnceMade(RUST, frames, width, height, series);
  const failed = { error: null };
  host.load('/src/main.ts').catch((error) => {
    failed.error = error;
  });
  await loadingGone(failed);
  if (!cold) await warmedAfterTheLobby();
  if (failed.error) throw failed.error;
  const labModule = await host.load('/tools/lab/page/lab.ts');
  await labModule.mapsCome();
  const lab = labModule.install();
  const booted = lab.heroes();
  return {
    load: host.load,
    lab,
    booted,
    frames,
    series,
    async close() {
      browser.stop();
      ENGINE_FRAMES.latest = null;
      const said = await frames.close();
      await host.close();
      return said;
    },
  };
}

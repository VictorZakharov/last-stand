// One side of the lab (tools/lab): a tree of the game served by a Vite dev server of the lab's own and booted in a
// page of the lab's browser. This tree is one side; for an A/B another commit is exported (commits.mjs) and served
// as the other, the lab's page modules copied into it so both run the same measures.
//
// Every command runs on a page booted for it: a page a command has run on is left as that command left it (the
// game's clock on, the hero wherever it took him), and a set-up on it started from another moment than a fresh
// boot's, so the same command gave other numbers depending on what ran before it.
import { answerAvatars } from './avatars.mjs';
import { whyBootAgain } from './bootAgain.mjs';
import { BootSteps } from './bootSteps.mjs';
import { createServer } from 'vite';
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { lowerProcesses, PAGE_SCRIPTS, takeKeptContext } from './browser.mjs';
import { exportedTreePaths, packagesRoot } from './commits.mjs';
import { compileError, labError } from './errors.mjs';
import { isRefusedLine, ProductionGuard } from './production.mjs';
import { mapsCodeOf } from './mapsCode.mjs';
import { refuseOpus } from './opusRefused.mjs';
import { watchLayers } from './layers.mjs';
import { PageGone } from './pageGone.mjs';
import { probeFiles } from './probeFiles.mjs';
import { writeHeapSnapshot } from './pageHeap.mjs';
import { stampOf } from './sideCache.mjs';
import { decodeMappings, sourceOf } from './sourceMaps.mjs';
import { readPicturedReport } from './picturedReport.mjs';

const VIEWPORT = { width: 1920, height: 1080 };
/** the size every page of the lab's is given, in a context of its own or the browser's kept one, by a browser at
 *  `scale` pixels a CSS px (session.mjs `browserAt`): as many pixels at any (at 3 a boot would draw nine times them) */
export const contextOptionsAt = (scale) => ({
  viewport: { width: Math.round(VIEWPORT.width / scale), height: Math.round(VIEWPORT.height / scale) },
  deviceScaleFactor: scale,
});
// A short local budget can diagnose a blocked boot without loading a shared PC for three minutes.
const BOOT_TIMEOUT_MS = Number(process.env.LAB_BOOT_TIMEOUT_MS) || 180_000;
/** how often a booting page is asked whether the loading screen is gone, ms */
const BOOT_POLL_MS = 16;
/** how much of each is kept (a lost device's line names what the GPU was doing: gpuLost.mjs) */
const LINE_KEPT = 600;
/** the page's console lines kept, of every kind, for what a boot that failed says it last did */
const LAST_LINES_KEPT = 6;
/** what the page's GPU watch says (gpuLost.mjs) begins with, said by the lab as it comes */
const GPU_SAID = 'lab: the GPU';
/** and what a long measure's own progress begins with (`page/progressSaid.ts`) */
const LAB_SAID = 'lab: so far';
/** how long an expression `evaluate` runs may take to settle, ms: one waiting on a frame of the page's, which the lab's
 *  clock holds, never settled, and every command after it waited on it, `status` too, till the server was stopped */
const EVALUATE_TIMEOUT_MS = 60_000;
/** how long a command's work on its page may take, ms (`LAB_COMMAND_TIMEOUT_MS` sets another): the longest, a shard
 *  of the village's checks on the lent laptop, took 10 minutes. One whose page is held in a single task (a loop that
 *  never ends, a test that grew with the scene) never returns: `houses` sat with nothing on screen until it was
 *  stopped, on main too, its rays sent at the rooms' merged meshes whole. */
const COMMAND_TIMEOUT_MS = Number(process.env.LAB_COMMAND_TIMEOUT_MS) || 20 * 60_000;
/** what a failure says sets the limit, where `COMMAND_TIMEOUT_MS` is the one that applies */
const COMMAND_LIMIT_SET_BY = 'LAB_COMMAND_TIMEOUT_MS sets the limit';
const SHOWN = 'shown';

/**
 * The limit that applies to one call's work on its page (`command`'s `limit`: `ms`, `at` the part of the command it
 * runs, `setBy` what the failure says sets it): a shorter one than `COMMAND_TIMEOUT_MS` only, which applies otherwise
 * with its own words. A call of `ui` is one state (#386): a hung state held the server for the whole 20 minutes.
 */
export function commandLimitOf(limit = {}) {
  if (!(limit.ms < COMMAND_TIMEOUT_MS)) return { ms: COMMAND_TIMEOUT_MS, at: limit.at, setBy: COMMAND_LIMIT_SET_BY };
  return { ms: limit.ms, at: limit.at, setBy: limit.setBy ?? 'the command sets this call\'s limit' };
}

/**
 * What a command that never returned is told: where it ran (`limit.at`, as `commandLimitOf` gives it) and the last
 * step its page said it took (`progress`, `Side.commandProgress`, or null).
 */
function commandTimeoutText(fn, limit, progress) {
  const at = limit.at ? ` (${limit.at})` : '';
  const seconds = Math.round(limit.ms / 100) / 10;
  const ago = progress ? Math.round((Date.now() - progress.started) / 1000) : 0;
  const step = progress ? `; its last step said: ${progress.message} (${ago} s before)` : '';
  return `${fn}${at}: its work on the page hadn't returned after ${seconds} s (${limit.setBy})${step}: `
    + 'the page is likely held in one task; --profile on a shorter limit says where, or run its steps on lab live';
}

/** What an expression that never settled is told. */
function evaluateTimeoutText() {
  return `lab: eval: the expression hadn't settled after ${EVALUATE_TIMEOUT_MS / 1000} s (the page's `
    + 'requestAnimationFrame waits on the lab\'s frames, lab.step; the browser\'s next frame is '
    + 'window.__labClock.realFrame())';
}

/** In the page: whether its loading screen is gone (`SHOWN`), or what it says went wrong (src/ui/loading.ts
 *  `loadingFailed`); false while it's still loading. */
function loadingOutcome() {
  const loading = document.getElementById('loading');
  if (loading) return loading.classList.contains('failed') ? loading.textContent.trim() : false;
  return 'shown';
}

/**
 * In the page: everything the game warms after the lobby shows asked for at once and waited for (src/game/warm.ts;
 * a page from before it has no `allWarm`), for at most `mostMs` of the browser's own time: whether it all came.
 * The reveal parks the game's animation frames on the lab's clock, and the warm-ups step a frame at a time, so each
 * frame is run here, then the page let go a task for what the frame set off (a warm-up's step resumes in a timeout
 * after its frame), then the next. Run a frame a poll from Node (every 16 ms and a round trip each), the fight's,
 * the heroes', the rooms' and the bosses' warm-ups took 23 to 27 s of a 45 to 52 s boot, about 35 ms a frame.
 * Returns null once all came, else what it still waited on (`__dev.warmWaiting`: a tree from before it says only
 * "allWarm") and why it gave up: past `mostMs`, or nothing of it moved for `stallMs` (a partner's boot in
 * `lab coop --party 8` waited out the whole 180 s on a warm-up that had stopped, saying nothing of which).
 */
async function warmAll({ mostMs, stallMs }) {
  const clock = window.__labClock;
  const start = clock.realNow();
  const allWarm = () => window.__dev?.allWarm?.() !== false;
  const waitingNow = () => (window.__dev?.warmWaiting?.() ?? ['allWarm']).join('; ');
  let waiting = '';
  let movedAt = start;
  window.__dev?.hurry?.();
  while (!allWarm()) {
    const now = clock.realNow();
    const waitingThen = waiting;
    waiting = waitingNow();
    if (waiting !== waitingThen) movedAt = now;
    if (now - movedAt > stallMs) return { waiting, why: `nothing moved for ${Math.round((now - movedAt) / 1000)} s` };
    if (now - start > mostMs) return { waiting, why: `not done in ${Math.round(mostMs / 1000)} s` };
    if (clock.mode === 'manual') {
      clock.t += clock.frame;
      const callbacks = clock.queue.splice(0);
      for (const callback of callbacks) callback(clock.t);
    }
    await new Promise((resolve) => setTimeout(resolve));
  }
  return null;
}

/**
 * In the page: every house's room readied (`readyEveryRoom`, src/game/rooms.ts, imported by the address the game's
 * own modules import it by, so it's the game's), each frame run on the lab's clock and the page let go between, as
 * `warmAll` does, and nothing else the lab's boot warms: a boot `cold: 'rooms'` (`lab check`'s Trials' parts, whose
 * walk into the chamber needs its room ready and reads nothing of the fight's, the bosses' or the other heroes'
 * programs: those were 62 to 69 s of a 112 s boot with four booting at once). Returns null once they're ready, else
 * why it gave up.
 */
async function warmRooms({ mostMs, only }) {
  const clock = window.__labClock;
  const start = clock.realNow();
  const rooms = await import('/src/game/rooms.ts');
  // (no list: every room, as main's side of an A/B reads one, whose functions take none)
  const ids = only ?? undefined;
  void rooms.readyEveryRoom(ids);
  while (!rooms.everyRoomReady(ids)) {
    if (clock.realNow() - start > mostMs) return { waiting: 'the rooms', why: `not done in ${mostMs / 1000} s` };
    if (clock.mode === 'manual') {
      clock.t += clock.frame;
      const callbacks = clock.queue.splice(0);
      for (const callback of callbacks) callback(clock.t);
    }
    await new Promise((resolve) => setTimeout(resolve));
  }
  return null;
}

/** how long a boot's warm-ups may go with nothing of them moving before it gives up (a warm-up step is well under a
 *  second on the lent laptops; held up, every boot waited out its whole `BOOT_TIMEOUT_MS`) */
const WARM_STALL_MS = 30_000;

/**
 * How a page boots: at `quality` (`low@518400`, the pixels let go; null: the lab's own, High), `cold` or
 * not (`warmAll`), and as a `first` visit or not. The lab's own boot asks for everything the game warms after the
 * lobby shows and waits for it. A first visit has no saved hero (no class cookie): the game boots its default hero and
 * opens on the hero selection screen, its other heroes warmed after the loading screen leaves, and it's cold too.
 * `webgl2` chooses Bulwark's fallback by the player's cookie. `hdr` boots the page at `?hdr=1`,
 * its canvas made in extended range as the engine starts (src/core/hdr.ts: a canvas is configured once); and
 * `noOpus`, a browser whose decoder refuses Opus from the page's first script (`opusRefused.mjs`: Safari's before
 * 17.4), so the music meets it as it boots.
 */
export const LAB_BOOT = Object.freeze({
  quality: null,
  cold: false,
  first: false,
  hdr: false,
  noOpus: false,
  webgl2: false,
});

/** the cookie that chose the village while it was a beta a player opted into: the game reads none now, and it is set
 *  for an `--ab` side from before the village was the only lobby, whose page boots the village by it */
const VILLAGE_COOKIE = 'last-stand-beta-village';

/** The boot a command's `options` ask for. */
export function bootOf(options) {
  if (options['gpu-worker'] && (options.worker || options.webgl2 || options.hdr)) {
    throw labError('--gpu-worker needs WebGPU in SDR, without --worker, --webgl2 or --hdr');
  }
  const first = Boolean(options.first);
  return {
    quality: options.boot ?? null,
    // (`'rooms'`: the rooms alone warmed, `warmRooms`, `'rooms:trials,trialsDeep'` those alone; a check's option,
    // never the command line's)
    cold: first || (roomsBoot(options.cold) ? options.cold : Boolean(options.cold)),
    first,
    hdr: Boolean(options.hdr),
    noOpus: Boolean(options['no-opus']),
    webgl2: Boolean(options.webgl2 || options.worker),
    ...(options.worker || options['gpu-worker'] ? { renderWorker: true } : {}),
  };
}

/** Whether a boot's `cold` warms the rooms alone (`'rooms'`, or `'rooms:<id>,<id>'` those rooms). */
export function roomsBoot(cold) {
  return typeof cold === 'string' && /^rooms(:|$)/.test(cold);
}

/** The rooms a rooms' boot warms (`'rooms:trials,trialsDeep'`), or null for every room. */
export function roomsOfBoot(cold) {
  const listed = cold.split(':')[1];
  return listed ? listed.split(',') : null;
}

/** How `boot` is said after the hero it booted: ` at low@518400`, `, cold`, `, a first visit`, or nothing for the
 *  lab's own. */
export function bootText(boot) {
  const at = boot.quality ? ` at ${boot.quality}` : '';
  const cold = roomsBoot(boot.cold) ? `, ${roomsWarmed(boot.cold)} alone warmed` : ', cold';
  const kind = boot.first ? ', a first visit' : boot.cold ? cold : '';
  const hdr = boot.hdr ? ', in HDR' : '';
  const opus = boot.noOpus ? ', without Opus' : '';
  const backend = boot.webgl2 ? ', WebGL2' : boot.renderWorker ? ', WebGPU' : '';
  return `${at}${kind}${hdr}${opus}${backend}${boot.renderWorker ? ' worker' : ''}`;
}

/** The rooms a rooms' boot warms, as its line says them: `the rooms`, or `trials and trialsDeep`. */
function roomsWarmed(cold) {
  const only = roomsOfBoot(cold);
  return only ? only.join(' and ') : 'the rooms';
}

/** the boot under way in this process, which the next waits for (`inBootTurn`) */
let bootUnderWay = Promise.resolve();

/**
 * `boot` run once the boot before it in this process is done: a check's sessions boot one at a time and run their
 * parts side by side. A boot is the CPU's work (Vite serving the game's modules, the game's workers making its maps and
 * heads, each page as many as the machine has threads): four booting at once held all 24 of the 5900X's threads at
 * 100% for 80 s, and each took 100 to 107 s where one alone takes 25, so the first part began at 100 s. One at a time,
 * the first begins at 25 s and the last at about 100.
 */
export function inBootTurn(boot) {
  const turn = bootUnderWay.then(boot);
  bootUnderWay = turn.catch(() => {});
  return turn;
}

/** Whether two boots are the same. */
function sameBoot(a, b) {
  if (Boolean(a.webgl2) !== Boolean(b.webgl2)) return false;
  if (Boolean(a.renderWorker) !== Boolean(b.renderWorker)) return false;
  const alike = a.quality === b.quality && a.cold === b.cold;
  const sameKind = Boolean(a.first) === Boolean(b.first) && Boolean(a.hdr) === Boolean(b.hdr);
  return alike && sameKind && Boolean(a.noOpus) === Boolean(b.noOpus);
}
/** how much of a failed script's answer is said (Vite's message of what wouldn't compile, the start of it) */
const FAILED_ANSWER_CHARS = 600;
/** what a call of the engine's says that failed, or that was refused as one before it had */
const ENGINE_FAILED = /unreachable|recursive use of an object|memory access out of bounds/;
/** where Vite's answer for a module it couldn't compile says why: a page of its error overlay, the error in it */
const VITE_ERROR = /const error = (\{.*\})/;

/** what begins an error a probe logs on purpose, as a canary (the self-check's planted panic, page/rustFaults.ts):
 *  the page's own watch hears it, and it's no error of the page's */
const LAB_PLANTED = '[lab plant]';

/**
 * Whether a console message is the dev server's own client's: its socket to the server, which the lab never uses (it
 * serves with `hmr: false`, and boots a page afresh for a change). On a machine short of sockets the client failed to
 * connect, and its errors failed jobs whose game had passed (3 of `check`'s 155 jobs, on both sides). Told by its
 * text (`[vite] ...`), not its file alone: the client wraps `console.error` to forward the page's console to the
 * terminal, so every error in the page came from its file, and the engine's refused frames went uncounted.
 */
function fromDevClient(message) {
  return message.location().url.includes('/@vite/client') && message.text().startsWith('[vite]');
}

/** what begins Chrome's line for a sound device that stopped answering: the PC's own, on a lent laptop busy with
 *  other jobs */
const SOUND_DEVICE_LOST = 'The AudioContext encountered an error from the audio device';

/**
 * Whether a console message says the PC's sound device gave out under the page: no fault of the game's, whose check
 * had passed (`saverefused`, `coop`). It's said, never counted; a measure of sound fails on its own readings.
 */
export function isSoundDeviceLost(text) {
  return text.startsWith(SOUND_DEVICE_LOST);
}

/**
 * Whether `page` fails to load a script as it boots: `promise` settles with what its server answered for the first
 * script that failed (a module Vite couldn't compile never runs, so the loading screen never says it failed), or
 * with the error of a module that wouldn't link (one importing a name another doesn't export: each was served whole,
 * and the boot waited out its three minutes on a page that never ran), until `stop`.
 */
function scriptFailure(page) {
  let stop;
  const promise = new Promise((resolve) => {
    // (a renderer that died closes the page under every wait: said as what it is, not "Target page closed")
    const crashed = () => resolve('the page crashed: its renderer process died');
    const answered = async (response) => {
      if (response.request().resourceType() !== 'script' || response.status() < 400) return;
      resolve(`${response.url()} answered ${response.status()}:\n${await whyFailed(response)}`);
    };
    const thrown = (error) => {
      if (error.name === 'SyntaxError') resolve(`a module wouldn't load: ${error.message}`);
    };
    page.on('response', answered);
    page.on('pageerror', thrown);
    page.on('crash', crashed);
    stop = () => {
      page.off('response', answered);
      page.off('pageerror', thrown);
      page.off('crash', crashed);
    };
  });
  return { promise, stop };
}

/** What a failed script's answer says went wrong: Vite's message, or the start of the answer. (The page's copy of
 *  the answer comes back empty, so it's asked for again.) */
async function whyFailed(response) {
  const answer = await fetch(response.url())
    .then((again) => again.text())
    .catch(() => '');
  const error = VITE_ERROR.exec(answer);
  if (!error) return answer.slice(0, FAILED_ANSWER_CHARS);
  try {
    return JSON.parse(error[1]).message.slice(0, FAILED_ANSWER_CHARS);
  } catch {
    return error[1].slice(0, FAILED_ANSWER_CHARS);
  }
}

/** the ports the two sides' servers try first (another free one is taken if it's in use) */
const REPO_PORT = 5190;
const OTHER_PORT = 5191;
/** a change here boots this tree's page afresh before the next command */
const WATCHED = /[\\/](src|tools[\\/]lab[\\/]page)[\\/]|[\\/](index|play)\.html$/;
/** the dev server's own config and what it reads: a change here starts this tree's server afresh, then the page */
const SERVER_CONFIG = /[\\/](vite\.config\.ts|package(-lock)?\.json|scripts[\\/]pwa\.ts)$/;
/** What this tree's server never watches, from the tree's root: scratch, other checkouts and generated harness
 *  output. The stalls browser profiles alone can hold hundreds of thousands of files; traversing them delayed a lab
 *  boot for minutes. From the root, not anywhere on the path: as `**\/.claude/**`, a tree that is itself a worktree
 *  under `.claude/worktrees` had every file ignored, and its server ran a page booted before each edit. */
const UNWATCHED = ['.tmp', '.claude', 'tools/lab/out', 'tools/stalls/out', 'dist',
  // (the server's build of the fight, made again by `lab fight`, `fightservice` and `coop --scenarios server` as they
  // run: watched, its rebuild reloaded the command's page mid-run)
  'server/fight/dist'];

/** Whether `path` (absolute) is one of `root`'s `UNWATCHED` folders or in one. */
export function unwatched(root, path) {
  const relative = toSlashes(path).toLowerCase().slice(toSlashes(root).toLowerCase().length + 1);
  return UNWATCHED.some((folder) => relative === folder || relative.startsWith(`${folder}/`));
}
/** the cookies every boot starts with besides its hero's: the forest, the high quality preset */
const BOOT_COOKIES = { 'last-stand-biome': 'forest', 'last-stand-quality': 'high' };

/** each page's DevTools session, opened as it first needs one */
const DEVTOOLS = new WeakMap();

/** `page`'s DevTools session (the same one each time). */
async function devtoolsOf(page) {
  if (!DEVTOOLS.has(page)) DEVTOOLS.set(page, await page.context().newCDPSession(page));
  return DEVTOOLS.get(page);
}

/** what each page's going away is told by (pageGone.mjs) */
const GONE = new WeakMap();

/** the layers watched on a page while a command runs with `--layers` (layers.mjs), kept at each screen picture */
const LAYER_WATCHES = new WeakMap();

/**
 * The page pictured as it shows (within `clip`, css px, when one is given), as a PNG data URL at the screen's own
 * pixels: `lab.screen`'s, its layers kept as it's taken where they're watched (`layered`). Taken through the
 * DevTools protocol: Playwright's screenshot put the page back on the screen Playwright had given it, and on a
 * `--screen` every picture after the first showed the boot's 1920x1080.
 */
async function screenshotOf(page, clip) {
  const devtools = await devtoolsOf(page);
  const magnify = clip?.magnify ?? 1;
  const scale = await pictureScale(page, clip) * magnify;
  const whole = scale < 1 ? await page.evaluate(() => ({ x: 0, y: 0, width: innerWidth, height: innerHeight })) : null;
  const shown = clip ? { x: clip.x, y: clip.y, width: clip.width, height: clip.height } : whole;
  const region = shown ? { clip: { ...shown, scale } } : {};
  const { data } = await devtools.send('Page.captureScreenshot', { format: 'png', ...region });
  await LAYER_WATCHES.get(page)?.pictured();
  return `data:image/png;base64,${data}`;
}

/** the most pixels a screen's picture is taken at: an 8K screen's. A laptop's GPU played at 25 times its pixels
 *  (`--device laptop`, 14400 by 7310) made a picture over the 100 MB a DevTools message may be, and the browser
 *  closed the page under the command ("Target page, context or browser has been closed") */
const MOST_PICTURED_PIXELS = 7680 * 4320;

/** The share of the screen's own pixels each way a picture of `clip` (none: the whole screen) is taken at. */
async function pictureScale(page, clip) {
  const screen = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, ratio: devicePixelRatio }));
  const shown = clip ?? screen;
  const magnify = clip?.magnify ?? 1;
  const pixels = shown.width * shown.height * (screen.ratio * magnify) ** 2;
  return Math.min(1, Math.sqrt(MOST_PICTURED_PIXELS / pixels));
}

/**
 * Runs `work` with `page`'s layers kept at each of its screen pictures; resolves with what `work` returned and the
 * layers, a list of lines for each picture (layers.mjs `watchLayers`).
 */
export async function layered(page, work) {
  const watch = await watchLayers(await devtoolsOf(page));
  LAYER_WATCHES.set(page, watch);
  let result;
  let pictures = [];
  try {
    result = await work();
  } finally {
    LAYER_WATCHES.delete(page);
    pictures = await watch.stop();
  }
  return { result, pictures };
}

/** the pages whose touch input is on: a touch screen's, as a phone's or a tablet's */
const TOUCHING = new WeakSet();

/**
 * A finger's touch sent to the page as the browser gets one from a touch screen (`lab.touch`'s): `type` is
 * `touchStart`, `touchMove` or `touchEnd`, `points` the finger it puts down, moves or lifts, by its id (css px). The
 * page's own pointer events follow from it, with their pointer ids, so the game handles it as a player's.
 */
async function touchOf(page, type, points) {
  const devtools = await devtoolsOf(page);
  if (!TOUCHING.has(page)) {
    await devtools.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    TOUCHING.add(page);
  }
  await devtools.send('Input.dispatchTouchEvent', { type, touchPoints: points });
}

/**
 * The mouse sent to the page as the browser gets it from a mouse (`lab.click`'s): `type` is `mouseMoved`, or
 * `mousePressed` or `mouseReleased` for its left button, or `mouseWheel` turning its wheel `deltaY` px down, at `x`,
 * `y` (css px). The browser's own handling follows from it, as a player's click: its mouse and pointer events, and the
 * focus it moves.
 */
async function mouseOf(page, type, x, y, deltaY = 0, button = 'left', buttons = undefined, ctrl = false) {
  const devtools = await devtoolsOf(page);
  const wheel = type === 'mouseWheel' ? { deltaX: 0, deltaY, modifiers: ctrl ? 2 : 0 } : {};
  const fields = buttonFields(type, button, buttons);
  await devtools.send('Input.dispatchMouseEvent', { type, x, y, ...fields, ...wheel });
}

/** the buttons' mask bit of each (the DOM's `buttons`) */
const BUTTON_BITS = { left: 1, right: 2, middle: 4 };

/**
 * The button fields of a mouse event: `button` pressed or let go (left by default), `buttons` the mask of those held
 * after it (as the page counts them; by default the left one's alone as it's pressed, none otherwise).
 */
export function buttonFields(type, button = 'left', buttons = undefined) {
  const pressing = type === 'mousePressed' || type === 'mouseReleased';
  const held = buttons ?? (type === 'mousePressed' ? BUTTON_BITS[button] : 0);
  if (!pressing) return { button: 'none', buttons: held };
  return { button, buttons: held, clickCount: 1 };
}

/** The page's `prefers-reduced-motion` as the browser emulates it: `reduced`, or no preference. */
function motionOf(page, reduced) {
  return page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
}

/** The page's CPU slowed `rate` times (1: as it is), as the browser emulates a slower device's. */
async function throttleOf(page, rate) {
  const devtools = await devtoolsOf(page);
  await devtools.send('Emulation.setCPUThrottlingRate', { rate });
}

/**
 * The page's memory after a full garbage collection (two, as one leaves what a finaliser freed): its JavaScript heap
 * in use and in all (bytes), and the DOM's documents, nodes and event listeners, as DevTools' Memory panel counts
 * them. Collected by the browser, not the page (which has no `gc` without a flag every command would carry).
 */
async function memoryOf(page) {
  const devtools = await devtoolsOf(page);
  await devtools.send('HeapProfiler.collectGarbage');
  await devtools.send('HeapProfiler.collectGarbage');
  const heap = await devtools.send('Runtime.getHeapUsage');
  const dom = await devtools.send('Memory.getDOMCounters');
  return {
    heapUsed: heap.usedSize,
    heapTotal: heap.totalSize,
    documents: dom.documents,
    nodes: dom.nodes,
    listeners: dom.jsEventListeners,
  };
}

/** The page put on a screen of `screen`'s size (css px) and pixel ratio, as the browser emulates one. */
async function screenOf(page, screen) {
  const devtools = await devtoolsOf(page);
  await devtools.send('Emulation.setDeviceMetricsOverride', {
    width: screen.width,
    height: screen.height,
    deviceScaleFactor: screen.ratio,
    mobile: false,
  });
  if (screen.insets) await insetsOf(devtools, screen.insets);
}

/** The screen's safe-area insets (css px) as the browser emulates a phone's camera cutout: what the page's
 *  `env(safe-area-inset-*)` reads. */
async function insetsOf(devtools, insets) {
  try {
    await devtools.send('Emulation.setSafeAreaInsetsOverride', { insets });
  } catch (error) {
    throw new Error(`lab: --insets: this browser can't emulate a screen's safe area (${error.message})`);
  }
}

/**
 * A key sent to the page as the browser gets it from a keyboard (`lab.press`'s): `type` is `keyDown` or `keyUp`,
 * `key` the key's code (`KeyW`). The browser's own handling follows from it, as a player's key: what it does to the
 * focused element (a focus ring shown, a button pressed).
 */
async function keyOf(page, type, key) {
  const devtools = await devtoolsOf(page);
  // (`keyRepeat`: the keyboard's own repeat of a key held, a keydown the page sees with `repeat` set)
  if (type === 'keyRepeat')
    await devtools.send('Input.dispatchKeyEvent', { type: 'keyDown', autoRepeat: true, ...keyFields(key) });
  else await devtools.send('Input.dispatchKeyEvent', { type, ...keyFields(key) });
}

/** `text` put in the page's focused field by the browser, as a paste or a phone's keyboard commits it. */
async function textOf(page, text) {
  const devtools = await devtoolsOf(page);
  await devtools.send('Input.insertText', { text });
}

/**
 * `text` as the word a phone's keyboard (an IME) is making in the page's focused field: shown there, its caret at
 * its end, not yet committed (`compositionstart`, `compositionupdate`, the field's input events). `textOf` then
 * commits it, the word given in its place.
 */
async function composeOf(page, text) {
  const devtools = await devtoolsOf(page);
  await devtools.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
}

/** DevTools fields for a letter, a top-row digit or a named key. */
function keyFields(code) {
  const letter = /^Key([A-Z])$/.exec(code);
  if (letter) {
    const upper = letter[1];
    return { code, key: upper.toLowerCase(), windowsVirtualKeyCode: upper.charCodeAt(0) };
  }
  const digit = /^Digit([0-9])$/.exec(code);
  if (digit) return { code, key: digit[1], windowsVirtualKeyCode: digit[1].charCodeAt(0) };
  const named = NAMED_KEYS[code];
  if (!named) throw new Error(`lab: press: no key ${code} (KeyW, Digit1 or ${Object.keys(NAMED_KEYS)})`);
  return { code, ...named };
}

/** the keys besides the letters a measure may press: their key names and Windows key codes */
const NAMED_KEYS = {
  Space: { key: ' ', windowsVirtualKeyCode: 32 },
  Enter: { key: 'Enter', windowsVirtualKeyCode: 13 },
  Escape: { key: 'Escape', windowsVirtualKeyCode: 27 },
  Tab: { key: 'Tab', windowsVirtualKeyCode: 9 },
  ArrowDown: { key: 'ArrowDown', windowsVirtualKeyCode: 40 },
  ArrowLeft: { key: 'ArrowLeft', windowsVirtualKeyCode: 37 },
  ArrowRight: { key: 'ArrowRight', windowsVirtualKeyCode: 39 },
  ArrowUp: { key: 'ArrowUp', windowsVirtualKeyCode: 38 },
  AltLeft: { key: 'Alt', windowsVirtualKeyCode: 18, location: 1 },
  ControlLeft: { key: 'Control', windowsVirtualKeyCode: 17, location: 1 },
};

const toSlashes = (path) => path.split('\\').join('/');

/** the note an exported tree keeps of the lab page modules last copied into it */
const PAGE_STAMP = 'tools/lab/page/.lab-stamp';

/**
 * Copies the lab's page modules from `repo` into the exported tree `root`, unless the ones there are those already
 * (`PAGE_STAMP`): a check's sides side by side boot from one exported tree, and a copy under a page being served
 * could hand it a file half written.
 */
export function copyLabPage(repo, root) {
  const stamp = labPageStamp();
  const note = join(root, PAGE_STAMP);
  if (existsSync(note) && readFileSync(note, 'utf8') === stamp) return stamp;
  cpSync(join(repo, 'tools/lab/page'), join(root, 'tools/lab/page'), { recursive: true });
  writeFileSync(note, stamp);
  return stamp;
}

/** A stamp of the lab's page code as it is in this tree now (what `copyLabPage` copies). */
function labPageStamp() {
  return stampOf(['tools/lab/page']);
}

/** Serve and drive one checkout in a lab comparison. */
export class Side {
  /**
   * @param name what reports call it
   * @param root the tree it serves
   * @param repo the lab's own tree: its packages, and its page modules (copied into an exported tree)
   * @param outDir where the lab writes (this tree's Vite cache)
   * @param browser the lab's browser
   * @param scale its own pixels a CSS px
   * @param sha an exported commit's sha (null for this tree)
   * @param worker the session's (`LabSession.open`): a Vite cache of its own, for a server side by side with another
   * @param servedBy another side of the same tree whose Vite server serves this one's pages too (a check's sessions:
   *   each with a server of its own, eight transformed the whole game at once, and a boot took 45 s, not 10)
   */
  constructor({ name, root, repo, outDir, browser, scale = 1, sha = null, worker = 0, servedBy = null }) {
    this.name = name;
    this.worker = worker;
    this.servedBy = servedBy;
    /** its server starting, while it does: sides served by it ask at once */
    this.starting = null;
    /** what its page's boot waits for now, in words (a check's progress, `LabSession.phase`), or null */
    this.waitingFor = null;
    this.root = root;
    this.repo = repo;
    this.outDir = outDir;
    this.browser = browser;
    /** the browser's own pixels a CSS px, its pages booted at it */
    this.scale = scale;
    this.sha = sha;
    this.isRepo = root === repo;
    this.server = null;
    /** where its server serves the game, once it's up */
    this.url = null;
    this.context = null;
    this.page = null;
    /** the co-op partners' pages' contexts, while any is open (`coop`: a guest, and in a party of more, the others) */
    this.partnerContexts = [];
    /** the hero its page booted, null until one booted whole */
    this.heroClass = null;
    /** how its page booted (`LAB_BOOT`'s fields), null until one booted whole */
    this.bootedAs = null;
    /** the source changed since the page booted */
    this.stale = true;
    /** the dev server's config changed since it started */
    this.serverStale = false;
    /** a command has run on the page since it booted */
    this.used = false;
    /** an exported tree's: the stamp of the lab's page code copied into it as its page booted (`copyLabPage`) */
    this.pageStamp = null;
    /** its commands' set-ups build the hero afresh (session.mjs `afresh`) */
    this.afresh = false;
    /** the kind of page it has up, as the commands run on it (commands.mjs `pageKind`; null: none to keep) */
    this.pageKind = null;
    /** called with the file when this tree's source changes (the server boots the next page then) */
    this.onStale = null;
    /** what the page raised or logged as an error since they were last read */
    this.errors = [];
    /** what its pages asked of production, refused (production.mjs: all but the saves service's health) */
    this.production = new ProductionGuard();
  }

  /**
   * Starts its Vite server (HMR off: a probe never meets a stale copy of a module), afresh when its config changed (a
   * server made with `createServer` keeps the config it started with, and the pre-bundled packages made from it).
   */
  async serve() {
    if (this.servedBy) {
      await this.servedBy.serve();
      this.server = this.servedBy.server;
      this.url = this.servedBy.url;
      return;
    }
    this.starting ??= this.startServing().finally(() => {
      this.starting = null;
    });
    await this.starting;
  }

  /** `serve`'s work: the server started, or started again when its config changed. */
  async startServing() {
    if (this.server && this.serverStale) {
      await this.closePage();
      await this.server.close();
      this.server = null;
    }
    this.serverStale = false;
    if (this.server) return;
    // (an exported tree's build is its own commit: vite.config.ts asks git, which, from inside this tree, names its)
    const buildSha = process.env.BUILD_SHA;
    if (this.sha) process.env.BUILD_SHA = this.sha;
    try {
      this.server = await createServer(this.viteConfig());
    } finally {
      if (buildSha === undefined) delete process.env.BUILD_SHA;
      else process.env.BUILD_SHA = buildSha;
    }
    await this.server.listen();
    this.url = this.server.resolvedUrls.local[0] + (existsSync(join(this.root, 'play.html')) ? 'play' : '');
    if (this.isRepo) this.server.watcher.on('all', (_event, file) => this.sourceChanged(file));
  }

  /** Marks the page stale (and the server, for its config) when `file` is part of what they were made from. */
  sourceChanged(file) {
    const configChanged = SERVER_CONFIG.test(file);
    if (!configChanged && !WATCHED.test(file)) return;
    if (configChanged) this.serverStale = true;
    this.stale = true;
    this.onStale?.(file);
  }

  /** What this tree's watcher leaves alone (`UNWATCHED`), as Vite's `ignored` takes it. */
  unwatchedHere() {
    return (path) => unwatched(this.root, path);
  }

  /** This tree watched for changes; an exported one never changes, and finds its packages in this tree. */
  viteConfig() {
    // (the config loaded by Vite's module runner: bundled, it's written next to itself, imported and deleted, and
    // `node --watch` took that for a change to the lab's code and restarted the server mid-command)
    const common = { root: this.root, logLevel: 'error', configLoader: 'runner' };
    if (this.isRepo) {
      return {
        ...common,
        cacheDir: join(this.outDir, this.worker ? `vite-${this.worker}` : 'vite'),
        server: { port: REPO_PORT, strictPort: false, hmr: false, watch: { ignored: this.unwatchedHere() } },
      };
    }
    return {
      ...common,
      configFile: join(this.root, 'vite.config.ts'),
      // (a cache of its own per commit: commits may differ in their packages, and a cache shared between them kept a
      // bundle made before the paths above were right, ez-tree with a second copy of three in it)
      cacheDir: join(this.root, this.worker ? `.lab-vite-${this.worker}` : '.lab-vite'),
      plugins: [exportedTreePaths(this.root, this.repo)],
      server: {
        port: OTHER_PORT,
        strictPort: false,
        hmr: false,
        watch: null,
        fs: { allow: [this.root, join(packagesRoot(this.root, this.repo), 'node_modules')] },
      },
    };
  }

  /**
   * An exported tree's lab page code copied in as it is now (`copyLabPage`), and its server told to forget what it had
   * made of the old: it watches nothing (`watch: null`), so it served its first transform of a module copied over
   * again, and an A/B's main side ran a measure as it was written an edit or two before (`village --only
   * blendedOrderSteady --ab` read 94 places on main's side after a change to 112).
   */
  copyPageCode() {
    const stamp = copyLabPage(this.repo, this.root);
    if (stamp !== this.pageStamp) this.server?.moduleGraph.invalidateAll();
    this.pageStamp = stamp;
  }

  /** Whether its page is booted for `heroClass` as `how` asks (`LAB_BOOT`'s fields) from the current source, and no
   *  command has run on it yet. */
  isFresh(heroClass, how = LAB_BOOT) {
    return this.isBooted(heroClass, how) && !this.used;
  }

  /**
   * Whether its page is booted for `heroClass` as `how` asks from the current source, used or not. An exported
   * tree's page is booted from the lab's page code as it was copied in (`pageStamp`): a page the lab's server booted
   * ahead before a measure was written ran main's side of an A/B on the copy from before, and its new module wasn't
   * there (`lab seals --ab` threw on main's side alone, under `lab:serve`).
   */
  isBooted(heroClass, how = LAB_BOOT) {
    const alive = this.page && !this.page.isClosed();
    const booted = this.heroClass === heroClass && this.bootedAs !== null && sameBoot(this.bootedAs, how);
    const pageCode = this.isRepo || this.pageStamp === labPageStamp();
    return Boolean(alive && !this.stale && booted && pageCode);
  }

  /**
   * Boots a page for `heroClass` as `how` asks unless a fresh one is up already, or with `used`, one a command has run
   * on (a check's, `keepPages` in session.mjs): with `clean` too, only one that has compiled nothing since it loaded,
   * whose programs are the boot's alone as a fresh page's are (a command that counts the shaders compiled late: a
   * program an earlier command had compiled was there for the next, which counted none). Returns whether it booted.
   */
  async ready(heroClass, how = LAB_BOOT, { used = false, clean = false } = {}) {
    this.bootSteps = new BootSteps();
    await this.serve();
    this.bootSteps.done('the server');
    if (this.isFresh(heroClass, how)) return false;
    const kept = used && this.isBooted(heroClass, how);
    if (kept && !(clean && (await this.compiledSinceLoad()) > 0)) return false;
    await this.boot(heroClass, how);
    return true;
  }

  /** How many programs its page has compiled since it loaded (src/core/shaders.ts; 0 on a commit without the count). */
  compiledSinceLoad() {
    const count = async () => {
      const shaders = await import('/src/core/shaders.ts');
      return shaders.programsCompiledInGame?.() ?? 0;
    };
    return this.page.evaluate(count);
  }

  /**
   * Boots a page for `heroClass`: the game loaded with nothing kept from the last boot, the lab installed once the
   * loading screen is gone, and the hero checked, as `how` asks (`LAB_BOOT`'s fields). At its `quality`
   * (`low@518400`), it boots as a device that settled there: the boot's warm-ups run at that level, the
   * hero built at its detail; `cold`, it asks for nothing warmed after the lobby (`warmAll`). A boot that fails
   * leaves no page behind (none counts as fresh).
   */
  async boot(heroClass, how = LAB_BOOT) {
    if (!this.isRepo) this.copyPageCode();
    await this.closePage();
    this.heroClass = null;
    this.bootedAs = null;
    this.pageKind = null;
    try {
      const booted = await inBootTurn(() => this.bootPage(heroClass, how));
      if (booted.hero !== heroClass && how.first) {
        throw labError(`--first boots a first visit's hero, the ${booted.hero}: run it with --class ${booted.hero}`);
      }
      if (booted.hero !== heroClass) {
        throw labError(`--class ${heroClass}: no such hero (the heroes: ${booted.heroes.join(', ')})`);
      }
    } catch (error) {
      await this.closePage();
      throw error;
    }
    this.heroClass = heroClass;
    this.bootedAs = how;
  }

  /** `boot`'s page opened and the lab installed in it, the boots before it in this process done first: the boot's
   *  heroes. */
  async bootPage(heroClass, how) {
    this.bootSteps?.done('its turn to boot');
    await this.openPage(heroClass, how);
    const booted = await this.page.evaluate(async () => {
      const lab = await import('/tools/lab/page/lab.ts');
      await lab.mapsCome();
      return lab.install().heroes();
    });
    this.bootSteps?.done('the lab installed');
    return booted;
  }

  /** Opens a page on the game for `heroClass` (booted as `how` asks, as `boot` takes it) and waits out its loading
   *  screen. */
  async openPage(heroClass, how = LAB_BOOT) {
    this.shownScreen = null;
    this.context ??= await this.newContext({ kept: this.isRepo });
    this.errors = [];
    // (what the last page asked after its command is that page's: the asks of this one start with its boot)
    this.production.take();
    this.stale = false;
    this.used = false;
    try {
      this.page = await this.openPageIn(this.context, heroClass, '', how);
    } catch (error) {
      // (the GPU's process now and then gives a page no WebGL 2, or loses its context mid-boot, with eight browsers
      // booting at once, as a check's sessions do on a lent PC: one shard of eight failed so, run after run; the next
      // boot has it)
      const why = whyBootAgain(String(error.message));
      if (!why) throw error;
      console.log(`lab: a boot ${why}, booting again (${heroClass})`);
      this.errors = [];
      this.page = await this.openPageIn(this.context, heroClass, '', how);
    }
  }

  /**
   * Opens another page of this side's game in a context of its own, booted for `heroClass` and with the lab installed
   * as `boot` does: a co-op partner (`coop`; a party of more opens one for each). Its errors count as this side's,
   * said to be the partner's. Returns the page; `closePartner` closes every partner's. `how`: booted another way than
   * this side's page.
   */
  async openPartner(heroClass, how = this.bootedAs ?? LAB_BOOT) {
    const context = await this.newContext();
    this.partnerContexts.push(context);
    const page = await this.openPageIn(context, heroClass, 'partner: ', how);
    await this.installLab(page);
    return page;
  }

  /** The lab installed in `page` once its maps have come, as a command's page has it. */
  installLab(page) {
    return page.evaluate(async () => {
      const lab = await import('/tools/lab/page/lab.ts');
      await lab.mapsCome();
      lab.install();
    });
  }

  /** Closes the co-op partners' pages, if any is open. */
  async closePartner() {
    const contexts = this.partnerContexts.splice(0);
    await Promise.all(contexts.map((context) => context.close().catch(() => {})));
  }

  /**
   * A browser context as every page of the lab's has it: its viewport and the scripts run before the page's own. With
   * `kept`, the one the browser keeps on its profile where it has one (`takeKeptContext`): this tree's maps made once.
   */
  async newContext({ kept = false } = {}) {
    const keptContext = kept ? takeKeptContext(this.browser) : null;
    const context = keptContext ?? await this.browser.newContext(contextOptionsAt(this.scale));
    for (const script of PAGE_SCRIPTS) await context.addInitScript(script);
    await this.production.attach(context);
    await answerAvatars(context);
    return context;
  }

  /**
   * Opens a page on the game for `heroClass` in `context` and waits out its loading screen, its errors kept as this
   * side's (each after `prefix`), booted as `how` asks: at its `quality`, set as the player's setting.
   */
  async openPageIn(context, heroClass, prefix, how = LAB_BOOT) {
    const { quality, cold, first, hdr, noOpus } = how;
    // (nothing kept from the last boot: the game writes cookies of its own, the skill loadout's among them, and a boot
    // after them ended its set-up a frame apart from the first; storage is cleared as the page starts, browser.mjs)
    await context.clearCookies();
    // (the level as the player's setting, not Auto's: a boot of Auto's tries the level above the one it settled on,
    // and the lab's steady frames would keep it, src/core/quality.ts `bootAuto`; an older Auto's pixels let go)
    const settled = quality ? { 'last-stand-quality': quality.split('@')[0] } : {};
    // (a first visit's has no saved hero: the game boots its default one, and opens on the hero selection screen)
    const hero = first ? {} : { 'last-stand-class': heroClass };
    const cookies = { ...BOOT_COOKIES, [VILLAGE_COOKIE]: '1', ...settled, ...hero };
    if (how.webgl2) cookies['last-stand-renderer'] = 'webgl2';
    await context.addCookies(Object.entries(cookies).map(([name, value]) => ({ name, value, url: this.url })));
    const page = await context.newPage();
    // (the maps made once kept in the context's store, under a name for their code: src/core/kept.ts `keepAs`)
    await page.addInitScript((name) => {
      window.__labMapsAs = name;
    }, mapsCodeOf(this.root));
    if (noOpus) await page.addInitScript(refuseOpus);
    page.on('pageerror', (error) => this.errors.push(`${prefix}${error.stack || String(error)}`));
    // (a renderer that died under a command, said as the page's error: its page reloaded and the command said only
    // "Execution context was destroyed")
    page.on('crash', () => this.errors.push(`${prefix}the page crashed: its renderer process died`));
    const gone = new PageGone();
    await gone.watch(page, await devtoolsOf(page));
    GONE.set(page, gone);
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) this.lastLines = [...(this.lastLines ?? []), `(navigated to ${frame.url()})`];
    });
    this.lastLines = [];
    // (a worker whose module never came says only that it failed to load: what was lost names it)
    this.lostRequests = [];
    const lost = (request, why) => {
      if (request.resourceType() !== 'image') this.lostRequests.push(`${request.url()} (${why})`);
    };
    page.on('requestfailed', (request) => lost(request, request.failure()?.errorText));
    page.on('response', (response) => {
      if (response.status() >= 400) lost(response.request(), response.status());
    });
    page.on('console', (message) => {
      if ([GPU_SAID, LAB_SAID].some((said) => message.text().startsWith(said))) console.log(message.text());
      this.lastLines = [...this.lastLines, message.text().slice(0, LINE_KEPT)].slice(-LAST_LINES_KEPT);
      if (message.type() !== 'error' || fromDevClient(message)) return;
      if (message.text().startsWith(LAB_PLANTED)) return;
      if (isSoundDeviceLost(message.text())) {
        console.log(`lab: ${prefix}this PC's sound device gave out under the page (not the game's fault)`);
        return;
      }
      // (a request the guard refused is said as an ask of production's, which fails the command on its own)
      if (isRefusedLine(message.text(), message.location().url)) return;
      // (a resource that failed says which: the browser's line names none)
      const where = message.text().startsWith('Failed to load resource') ? ` (${message.location().url})` : '';
      this.errors.push(`${prefix}${message.text()}${where}`);
    });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // (a probe's `lab.screen`: the game with the page's UI over it, which the canvas views can't show)
    await page.exposeFunction('__labScreenshot', (clip) => screenshotOf(page, clip));
    // A progress message can reach the parent even while a check keeps the page busy.
    await page.exposeFunction('__labProgress', (message) => {
      if (page === this.page) this.commandProgress = { message, started: Date.now() };
    });
    // (a probe's `lab.touch`: a finger on the touch controls, which no scripted input reaches)
    await page.exposeFunction('__labTouch', (type, points) => touchOf(page, type, points));
    // (a probe's `lab.click` and `lab.press`: the browser's own handling of a click and a key, its focus with them)
    const mouse = (type, x, y, deltaY, button, buttons, ctrl) =>
      mouseOf(page, type, x, y, deltaY, button, buttons, ctrl);
    await page.exposeFunction('__labMouse', mouse);
    await page.exposeFunction('__labKey', (type, key) => keyOf(page, type, key));
    // (a probe's `lab.type`: text put in the focused field as a paste or a
    // phone's keyboard puts it, its input events too)
    await page.exposeFunction('__labText', (text) => textOf(page, text));
    // (a probe's `lab.compose`: a word a phone's keyboard is still making, shown in the field and not yet committed)
    await page.exposeFunction('__labCompose', (text) => composeOf(page, text));
    // (a probe's `lab.reduceMotion`: the motion asked for let back on, to measure a decorative animation)
    await page.exposeFunction('__labMotion', (reduced) => motionOf(page, reduced));
    // (a probe's `lab.throttle`: the CPU slowed as a low-end device's, for what the page's work costs one)
    await page.exposeFunction('__labThrottle', (rate) => throttleOf(page, rate));
    // (a probe's `lab.memory`: the page's memory after a garbage collection, which the page can't ask for itself)
    await page.exposeFunction('__labMemory', () => memoryOf(page));
    // (a probe's `lab.heapSnapshot`: the page's heap written down, for what a leak keeps)
    await page.exposeFunction('__labHeapSnapshot', async (name) => writeHeapSnapshot(await devtoolsOf(page), name));
    // (a probe's `lab.showOn`: the window resized as the command runs, as the player's is taken to full screen)
    await page.exposeFunction('__labScreen', (screen) => screenOf(page, screen));
    // (the boot's time for the page's load too: Playwright's own 30 s ran out on the first page after the server
    // started, a cold dev server sending every module on a machine busy with other agents)
    const loading = { timeout: BOOT_TIMEOUT_MS, waitUntil: 'domcontentloaded' };
    // (LAB_QUERY: a switch of the game's own that its address takes, `lightCache=0`, for what a boot alone shows)
    const asked = [hdr && 'hdr=1', how.renderWorker && 'renderWorker=1', process.env.LAB_QUERY]
      .filter(Boolean).join('&');
    const address = asked ? `${this.url}?${asked}` : this.url;
    await this.bootBy(page, () => page.goto(address, loading), prefix, cold);
    return page;
  }

  /**
   * `page` loaded by `load` (its first address gone to, or a control of the game's that loads it again:
   * `lobbystart`'s reload) and its loading screen waited out, `cold` or with all it warms; a boot that fails throws,
   * saying at which stage, and closes the page.
   */
  async bootBy(page, load, prefix, cold) {
    const failed = scriptFailure(page);
    // (polled on a timer: by default it polls by animation frame, and the lab's clock holds those once the game shows)
    const polling = { polling: BOOT_POLL_MS, timeout: BOOT_TIMEOUT_MS };
    // (a boot that threw says so on its loading screen, and a script that wouldn't load in its answer: waited for the
    // screen to go alone, either was waited out to the timeout, three minutes)
    try {
      // (the load within: a page that crashed loading said only "Target page, context or browser has been closed")
      const loaded = await Promise.race([load().then(() => SHOWN), failed.promise]);
      if (loaded !== SHOWN) throw labError(`${prefix}the game failed to boot: ${loaded}`);
      this.bootSteps?.done('the page loaded');
      // (Chrome raises a page's renderer to normal priority as it shows it: lowered again to the lab's)
      this.waitingFor = 'the processes of its browser lowered';
      await lowerProcesses(this.browser);
      this.waitingFor = 'the loading screen to go';
      const outcome = await Promise.race([
        page.waitForFunction(loadingOutcome, null, polling).then((shown) => shown.jsonValue()),
        failed.promise,
      ]);
      if (outcome !== SHOWN) throw labError(`${prefix}the game failed to boot: ${outcome}`);
      this.bootSteps?.done('the loading screen');
      // (a cold boot asks for nothing: over once the lobby shows, the fight's and the other heroes' programs left cold
      // as a first visit's)
      if (!cold || roomsBoot(cold)) {
        this.waitingFor = cold ? 'the rooms' : 'the warm-ups';
        const warm = cold ? warmRooms : warmAll;
        const only = cold ? roomsOfBoot(cold) : null;
        const unwarmed = await page.evaluate(warm, { mostMs: BOOT_TIMEOUT_MS, stallMs: WARM_STALL_MS, only });
        if (unwarmed) {
          const { why, waiting } = unwarmed;
          throw labError(`${prefix}the warm-ups after the lobby gave up (${why}), waiting on ${waiting}`);
        }
        this.bootSteps?.done(cold ? 'the rooms' : 'the warm-ups');
      }
    } catch (error) {
      const stage = await page.evaluate(() => {
        // (its text as shown: the loading screen holds a script of its own, whose source `textContent` read out as
        // the stage, so every boot that timed out said "the smoke drawn once..." and nothing of where it was)
        const loading = document.getElementById('loading');
        return loading?.innerText?.trim().replace(/\s+/g, ' ').slice(0, 600) ?? 'loading screen gone';
      }).catch(() => 'page not responding');
      const errors = this.errors.slice(-4).join(' | ');
      const lines = (this.lastLines ?? []).join(' | ');
      const lost = (this.lostRequests ?? []).slice(-6).join(' | ') || 'none';
      await page.close().catch(() => undefined);
      const said = `page errors: ${errors}; requests lost: ${lost}; its last lines: ${lines}`;
      throw labError(`${error.message}; boot stage: ${stage}; ${said}`);
    } finally {
      this.waitingFor = null;
      failed.stop();
    }
  }

  // A command runs in one task of the page, its modules imported first and the lab readied after them (`begin`: the
  // random numbers started again): while a module loads, whatever lands meanwhile (a texture made in a worker, each
  // three.js object drawing a random number for its id) runs, and a command readied before its imports started at
  // another point of the sequence one boot in four.

  /**
   * Calls the page function `fn` (page/commands/<fn>.ts) with the lab and `options`; returns its result, or fails once
   * it has run past `limit` (`commandLimitOf`: a shorter one than every command's, and where it stopped).
   */
  command(fn, options, limit = {}) {
    GONE.get(this.page)?.forget();
    const work = this.page.evaluate(async ([fn, options, afresh]) => {
      const command = await import(`/tools/lab/page/commands/${fn}.ts`);
      window.__lab.begin(afresh);
      return command[fn](window.__lab, options);
    }, [fn, options, this.afresh]);
    const answered = work.catch((error) => this.saidWhereItWent(error));
    return this.withinCommandLimit(fn, answered, limit).finally(() => {
      this.commandProgress = null;
    });
  }

  /**
   * `error`, with the engine's first failed call and its memory: a call refused after it says nothing of either. The
   * page is closed, as its engine answers nothing more: kept, a check's page that died failed every job after it (12
   * for the 2 that died, on a lent PC with eight browsers open).
   */
  async saidWhatFailed(error) {
    const first = await this.page?.evaluate(() => window.__lab?.engineFailed?.() ?? null).catch(() => null);
    await this.closePage();
    return first ? labError(`${error.message.split('\n')[0]}; the engine's first failed call, ${first}`) : error;
  }

  /**
   * `error` thrown again, saying where the page went and its last lines and errors where it navigated away under a
   * command: Playwright says only "Execution context was destroyed", and the profile's page going away after a
   * change to the engine said nothing of why.
   */
  async saidWhereItWent(error) {
    if (ENGINE_FAILED.test(String(error?.message))) throw await this.saidWhatFailed(error);
    if (!/Execution context was destroyed|navigation/.test(String(error?.message))) throw error;
    const why = await GONE.get(this.page)?.why();
    const address = this.page.isClosed() ? 'closed' : this.page.url();
    const errors = this.errors.slice(-4).join(' | ');
    const lines = (this.lastLines ?? []).join(' | ');
    const seen = `page errors: ${errors}; its last lines: ${lines}`;
    throw labError(`${error.message}; ${why}; the page now at ${address}; ${seen}`);
  }

  /**
   * `work`, command `fn`'s on the page, or a failure once it has run past `limit` (`commandLimitOf`: at most
   * `COMMAND_TIMEOUT_MS`), naming where it ran and the last step its page said: its page is closed then (one held in
   * a task answers nothing more, and the next command boots its own).
   */
  async withinCommandLimit(fn, work, limit = {}) {
    const applied = commandLimitOf(limit);
    // (no step of this call's said yet: its work was only sent, and the page is heard only once this awaits)
    this.commandProgress = null;
    let timer;
    const late = Symbol('late');
    const timedOut = new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(late), applied.ms);
    });
    // (left unheard once the limit wins: the closed page rejects it)
    work.catch(() => {});
    try {
      return await Promise.race([work, timedOut]);
    } catch (error) {
      if (error !== late) throw error;
      // (the page's last step and lines with it: a command that says where it stands says where it held, which the
      // time alone never did)
      const text = commandTimeoutText(fn, applied, this.commandProgress);
      const lines = (this.lastLines ?? []).join(' | ');
      await this.closePage();
      throw labError(`${text}; its last lines: ${lines}`);
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Calls the page function `fn` (page/commands/<fn>.ts) as `command` does, `limit` too, for a picture-heavy report:
   * run once, then each moment fetched over Playwright's pipe on its own, its pictures put in `hold` where one is
   * given (the session's `pictures`: pictureHold.mjs).
   */
  async picturedCommand(fn, options, limit = {}, hold = null) {
    const run = this.page.evaluateHandle(async ([fn, options, afresh]) => {
      const command = await import(`/tools/lab/page/commands/${fn}.ts`);
      window.__lab.begin(afresh);
      return command[fn](window.__lab, options);
    }, [fn, options, this.afresh]);
    const report = await this.withinCommandLimit(fn, run.catch((error) => this.saidWhereItWent(error)), limit);
    try {
      return await readPicturedReport(report, hold);
    } finally {
      await report.dispose();
    }
  }

  /**
   * Puts its page on a screen of `screen`'s size (css px) and pixel ratio (`--screen`), as a window moved onto another
   * monitor is: no resize may come with it, and the game fits its canvas to it on its next frame.
   */
  async showOn(screen, resetTouch = false) {
    this.shownScreen = screen;
    // A previous size's drag sets (hover: none). Start each repeat with the original mouse again.
    if (resetTouch && TOUCHING.has(this.page)) {
      const devtools = await devtoolsOf(this.page);
      await devtools.send('Emulation.setTouchEmulationEnabled', { enabled: false });
      TOUCHING.delete(this.page);
    }
    return screenOf(this.page, screen);
  }

  /**
   * Imports a probe module (a path under the tree, read afresh each time) and runs its default export, after setting
   * `fixture` up (none when null).
   */
  async probe(path, options, fixture) {
    this.forgetModulesUnder(dirname(join(this.root, path)));
    await this.checkCompiles(probeFiles(this.root, path));
    return this.page.evaluate(async ([path, options, fixture]) => {
      const { setup } = await import('/tools/lab/page/commands/setup.ts');
      const probe = await import(`/${path}?t=${Date.now()}`);
      if (typeof probe.default !== 'function') throw new Error(`lab: probe: ${path} has no default export to run`);
      window.__lab.begin();
      if (fixture) await setup(window.__lab, fixture);
      return probe.default(window.__lab, options);
    }, [path, options, fixture]);
  }

  /**
   * Throws, saying where and why, unless each module at `paths` (under the tree) compiles: imported in the page, one
   * that didn't said only "Failed to fetch dynamically imported module", whatever was wrong with it.
   */
  async checkCompiles(paths) {
    for (const path of paths) {
      try {
        await this.server.environments.client.transformRequest(`/${path}`);
      } catch (error) {
        const { reason, where } = compileError(error);
        throw labError(`${path}${where} doesn't compile: ${reason}`);
      }
    }
  }

  /**
   * Drops the modules from files under `dir` out of Vite's cache, so the next import compiles them afresh. Its watcher
   * leaves scratch folders alone (`UNWATCHED`), so it never saw a probe edited there, and went on serving the probe
   * as it was first compiled, whatever its import's query said.
   */
  forgetModulesUnder(dir) {
    const graph = this.server.environments.client.moduleGraph;
    const prefix = toSlashes(dir).toLowerCase() + '/';
    for (const [file, modules] of graph.fileToModulesMap) {
      if (!toSlashes(file).toLowerCase().startsWith(prefix)) continue;
      for (const module of modules) graph.invalidateModule(module);
    }
  }

  /**
   * Where the code this side's server compiled came from, for the scripts at `urls` (`--profile`): a function of a
   * script's address, line and column (from 0) to `{ file, line }` in the source, or null where it doesn't know.
   */
  async sourceLocator(urls) {
    const origin = new URL(this.url).origin;
    const maps = new Map();
    for (const url of urls) {
      if (!url.startsWith(`${origin}/`) || new URL(url).pathname.endsWith('.wasm')) continue;
      // (Vite keeps what it compiled, so this compiles nothing again)
      const compiled = await this.server.transformRequest(url.slice(origin.length)).catch(() => null);
      const map = compiled?.map;
      if (map?.mappings) maps.set(url, { sources: map.sources ?? [], lines: decodeMappings(map.mappings) });
    }
    return (url, line, column) => {
      const map = maps.get(url);
      const found = map && sourceOf(map.lines, line, column);
      if (!found) return null;
      return { file: map.sources[found.source] ?? url, line: found.line };
    };
  }

  /** Evaluates `expression` in the page, with the lab as `lab`, readied first. Throws if it hasn't settled within
   *  `EVALUATE_TIMEOUT_MS` (what it started runs on in the page). */
  async evaluate(expression) {
    let timer;
    GONE.get(this.page)?.forget();
    const evaluated = this.page.evaluate(`(async (lab) => { lab.begin(); return (${expression}); })(window.__lab)`)
      .catch((error) => this.saidWhereItWent(error));
    const timedOut = new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error(evaluateTimeoutText())), EVALUATE_TIMEOUT_MS);
    });
    try {
      return await Promise.race([evaluated, timedOut]);
    } finally {
      clearTimeout(timer);
    }
  }

  /** The page's errors and the lab's anatomy warnings since the last call. */
  async drainMessages() {
    const errors = [...new Set(this.errors)];
    this.errors = [];
    const readWarnings = () => window.__lab?.warnings.splice(0) ?? [];
    const warnings = this.page ? await this.page.evaluate(readWarnings).catch(() => []) : [];
    return { errors, warnings: [...new Set(warnings)] };
  }

  /** Serves its pages from `browser`, at `scale` pixels a CSS px, from now on (a new one, the last having closed):
   *  nothing of the old kept. */
  useBrowser(browser, scale) {
    this.browser = browser;
    this.scale = scale;
    this.context = null;
    this.partnerContexts = [];
    this.page = null;
    this.heroClass = null;
    this.bootedAs = null;
  }

  /** Closes its page (the server stays up). */
  async closePage() {
    if (!this.page) return;
    await this.page.close().catch(() => {});
    this.page = null;
  }

  async close() {
    await this.closePartner();
    await this.closePage();
    await this.context?.close().catch(() => {});
    if (!this.servedBy) await this.server?.close();
  }
}

// The Homestead's owned furniture built as its door is held (the review of #1463, #1502): nothing of it is built
// in the village, the door's hold of E builds pieces of it, and what the hold left is built under the house's
// Opening bar, so walking in builds nothing in one task and asks for no pipeline. Built in one task at the door, a
// save of 8 to 10 placed designs held it up; built behind the lobby from its first seconds, every owned design was
// held on the GPU for a house he might never walk into. Each design is built by the furniture's worker, and every
// frame of the hold is held to a budget (`HOLD_FRAME_MOST`): built on the page, one took 40 to 80 ms of a frame.
import { designs, type Design } from '../../../../src/furniture/data/joinery';
import { AHEAD, PIPELINES } from '../../../../src/engine/pipelinesAside';
import { queued } from '../../../../src/game/behind';
import {
  FURNITURE_AHEAD, FURNITURE_JOB, furnitureLeft, furnitureNear, furnitureWhileHeld, ownedUnbuilt, queueFurnitureAhead,
} from '../../../../src/furniture/game/furnitureAhead';
import { HOLD_TO_USE } from '../../../../src/game/village';
import type { Mesh, Node } from '../../../../src/engine/api/index.ts';
import { perfClock } from '../../../../src/core/perfClock';
import { G } from '../../../../src/state';
import { furnitureNode, unpacked } from '../../../../src/furniture/world/furniture';
import { FURNITURE_WORKER, WORKER_BUILT } from '../../../../src/furniture/world/furnitureWorker';
import type { Lab } from '../lab';
import { caught, type Found, type Planted, type Steps } from '../uiKit';

/** the designs planted as owned: three not built yet, the heaviest painted first where they're still unbuilt */
const PLANTED_MOST = 3;
const HEAVY_FIRST: readonly string[] = ['barnOwl', 'blueTit', 'oven'];
/** lobby frames stepped in the village, where nothing may be built */
const VILLAGE_FRAMES = 30;
/** frames a second the door's hold is stepped at */
const HOLD_FPS = 60;
/** frames he stands at the door before he presses E (s at `HOLD_FPS`: the worker loads its builders meanwhile) */
const AT_DOOR_FRAMES = 30;
const HELD_CANARY: Planted = {
  name: 'Nothing built while the door was held',
  what: 'the hold builds nothing (FURNITURE_AHEAD.on off): all of it left for the bar',
};
/** the most a frame of the hold may spend on the furniture (ms, the browser's clock): a pack made again on the
 *  page, or a few of its meshes handed over */
const HOLD_FRAME_MOST = 16;
const WORKER_CANARY: Planted = {
  name: 'A frame of the hold over its budget',
  what: 'the worker off (FURNITURE_WORKER.on): each design built on the page in a frame of the hold',
};
const VILLAGE_CANARY: Planted = {
  name: 'Built in the village',
  what: 'pieces built wherever he stands (FURNITURE_AHEAD.anywhere), as they first were',
};

/** The designs to plant: unbuilt ones, the heavy ones first. */
function toPlant(): Design[] {
  const unbuilt = designs.filter((id) => !unpacked(id));
  const heavy = unbuilt.filter((id) => HEAVY_FIRST.includes(id));
  return [...heavy, ...unbuilt.filter((id) => !heavy.includes(id))].slice(0, PLANTED_MOST);
}

/** The slot's receipts with `ids` collected, as a delivery leaves them. */
function own(ids: readonly Design[]): void {
  const orders = { ...G.profile.furnitureOrders };
  for (const id of ids) orders[id] = 0;
  G.profile.furnitureOrders = orders;
}

/** The pipelines `id`'s piece asks for handed over again: none where they were asked for ahead. */
function askedAgain(id: Design): number {
  const before = PIPELINES.made;
  const meshes: Node[] = [];
  furnitureNode(id).traverse((part) => { if ((part as Mesh).isMesh) meshes.push(part); });
  AHEAD.prepare?.(meshes);
  return PIPELINES.made - before;
}

/** Lobby frames in the village: nothing of the furniture may be queued or built. */
async function inVillage(found: Found, lab: Lab, planted: readonly Design[]): Promise<void> {
  for (let frame = 0; frame < VILLAGE_FRAMES; frame++) {
    queueFurnitureAhead();
    await lab.step(1);
  }
  const built = planted.filter((id) => unpacked(id));
  if (built.length || queued(FURNITURE_JOB)) found.problems.push(`Built in the village: ${built.join(', ')}`);
}

/** A frame stepped and then held till its time on a screen of `HOLD_FPS` comes (the lab's frames run faster: the
 *  hold was 565 ms where a player's is 900, and the worker builds in real time) */
async function frameAtPace(lab: Lab, since: number, frame: number): Promise<void> {
  await lab.step(1);
  do await window.__labClock.realFrame();
  while (window.__labClock.realNow() - since < ((frame + 1) * 1000) / HOLD_FPS);
}

/** the share of the hold a piece must be built in for a hold that built none to be the game's fault: a slower PC's
 *  worker (the lent 4080, hot: 840 ms a piece where this one takes 320) has nothing to send before the hold ends */
const BUILT_WITHIN = 0.6;

/** The Homestead's door held its whole hold, a frame at a time: what it built that wasn't built before, and how long
 *  the hold took (ms). */
async function holdDoor(found: Found, lab: Lab, planted: readonly Design[]): Promise<{ built: number; ms: number }> {
  const before = planted.filter((id) => !unpacked(id));
  const frames = Math.ceil(HOLD_TO_USE * HOLD_FPS);
  const sent = WORKER_BUILT.length;
  let longest = 0;
  const doorStart = window.__labClock.realNow();
  for (let frame = 0; frame < AT_DOOR_FRAMES; frame++) {
    furnitureNear('records');
    await frameAtPace(lab, doorStart, frame);
  }
  const holdStart = window.__labClock.realNow();
  for (let frame = 0; frame < frames; frame++) {
    const start = window.__labClock.realNow();
    furnitureWhileHeld('records');
    longest = Math.max(longest, window.__labClock.realNow() - start);
    await frameAtPace(lab, holdStart, frame);
  }
  const holdMs = window.__labClock.realNow() - holdStart;
  const built = before.filter(id => unpacked(id));
  const fromWorker = WORKER_BUILT.slice(sent).map(
    ({ id, ms, kept }) => `${id} ${ms.toFixed(0)} ms${kept ? ' kept' : ''}`
  );
  found.lines.push(
    `the door's hold of ${frames} frames built ${built.length} of ${planted.length} in ${holdMs.toFixed(0)} ms, ` +
      `its longest frame ${longest.toFixed(1)} ms (at most ${HOLD_FRAME_MOST})`
  );
  found.lines.push(`the worker sent ${fromWorker.join(', ') || 'none'}`);
  if (longest > HOLD_FRAME_MOST) {
    found.problems.push(`A frame of the hold over its budget: ${longest.toFixed(1)} ms`);
  }
  return { built: built.length, ms: holdMs };
}

/** A hold that built nothing: a problem, unless this PC's worker took `pieceMs` over its quickest piece, too long for
 *  any hold (said in a line). */
function nothingBuilt(found: Found, holdMs: number, pieceMs: number | undefined): void {
  if (pieceMs !== undefined && pieceMs > holdMs * BUILT_WITHIN) {
    found.lines.push(`the hold built nothing: this PC's worker takes ${pieceMs.toFixed(0)} ms over its quickest piece, `
      + 'so it says nothing of the game');
    return;
  }
  found.problems.push('Nothing built while the door was held');
}

/** What the hold left built as the Homestead opens, a slice a frame: how long the worker took over the quickest piece
 *  it sent (ms; none sent, none). */
async function underBar(found: Found, lab: Lab, planted: readonly Design[]): Promise<number | undefined> {
  const pause = async (): Promise<void> => {
    await lab.step(1);
    await window.__labClock.realFrame();
  };
  const start = window.__labClock.realNow();
  const sent = WORKER_BUILT.length;
  await furnitureLeft('records', pause);
  const waited = window.__labClock.realNow() - start;
  const fromWorker = WORKER_BUILT.slice(sent).map(({ id, ms, spent }) => `${id} ${ms.toFixed(0)} ms (` +
    Object.entries(spent).map(([part, took]) => `${part} ${took.toFixed(0)}`).join(' ') + ')').join(', ');
  found.lines.push(`under the bar ${waited.toFixed(0)} ms, the worker sent ${fromWorker || 'none'}`);
  const left = ownedUnbuilt().filter((id) => planted.includes(id));
  if (left.length) found.problems.push(`Unbuilt in the Homestead: ${left.join(', ')}`);
  for (const id of planted.filter((id) => unpacked(id))) {
    const asked = askedAgain(id);
    if (asked) found.problems.push(`${id}: ${asked} pipelines first asked for in the Homestead`);
  }
  const times = WORKER_BUILT.slice(sent).map((piece) => piece.ms);
  return times.length ? Math.min(...times) : undefined;
}

/** Plants owned designs, steps the village, the door's hold and the Homestead's opening. */
async function buildAhead(found: Found, lab: Lab, canary: boolean): Promise<void> {
  const planted = toPlant();
  if (!planted.length) throw new Error('furnitureAhead: every design is built already, so this tests nothing');
  const ordersBefore = G.profile.furnitureOrders;
  const clock = perfClock.now;
  // (each piece timed by the browser's clock: the lab's stands still within a frame)
  perfClock.now = () => window.__labClock.realNow();
  try {
    own(planted);
    found.lines.push(`planted ${planted.join(', ')}`);
    FURNITURE_AHEAD.anywhere = canary;
    await inVillage(found, lab, planted);
    FURNITURE_AHEAD.anywhere = false;
    FURNITURE_AHEAD.on = !canary;
    const hold = await holdDoor(found, lab, planted);
    FURNITURE_AHEAD.on = true;
    // (the worker's canary a second hold, the pieces built on the page)
    if (canary) {
      FURNITURE_WORKER.on = false;
      await holdDoor(found, lab, planted);
      FURNITURE_WORKER.on = true;
    }
    const quickest = await underBar(found, lab, planted);
    if (!hold.built) nothingBuilt(found, hold.ms, quickest);
  } finally {
    FURNITURE_WORKER.on = true;
    FURNITURE_AHEAD.on = true;
    FURNITURE_AHEAD.anywhere = false;
    perfClock.now = clock;
    G.profile.furnitureOrders = ordersBefore;
  }
}

const STATE: Steps = {
  order: 205,
  open() {},
  async check(canary, lab) {
    const found: Found = { lines: [], problems: [] };
    await buildAhead(found, lab, canary);
    return found;
  },
  close() {},
  canary: caught(VILLAGE_CANARY, HELD_CANARY, WORKER_CANARY),
};
export default STATE;

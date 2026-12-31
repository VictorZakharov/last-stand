// What the houses' rooms keep on the GPU (#1502): the ledger of every texture and buffer the page's devices hold
// (`gpuHeld.ts`) read in the village, away from every door, then in each house as it's walked into and back in the
// village once he has left it and walked off. Each house's geometry is said beside it, its vertices and indices as
// handed to the engine. Built at boot, every room was held there whether he ever walked in (155 MB of geometry on a
// player's boot); `--cold` reads a player's boot, the lab's own readies every room ahead. The numbers are the GPU's
// alone: what's let go of a room's mesh is the engine's to destroy, or the page's collector's to find.
import type { Mesh, Node } from '../../../../src/engine/api/index.ts';
import { doorHouse, HOUSES, outsideOf, ROOM_IDS, sceneOf, type RoomId } from '../../../../src/data/houses';
import { groundHeight } from '../../../../src/world/ground';
import { enterRoom, leaveRoom } from '../../../../src/game/rooms';
import * as roomsGame from '../../../../src/game/rooms';
import { HOLD_TO_USE, objectNear, setHoldToUse, villageObject } from '../../../../src/game/village';
import { isReadying } from '../../../../src/game/warm';
import { dialogOpen } from '../../../../src/ui/dialogs';
import { dayOf, holdShopClock, stockOf } from '../../../../src/game/decorShop';
import { RESTOCK_EVERY } from '../../../../src/data/decor';
import { PIPELINES, PIPELINES_ASKED } from '../../../../src/engine/pipelinesAside';
import { G } from '../../../../src/state';
import { perfClock } from '../../../../src/core/perfClock';
import * as houseBuilds from '../../../../src/world/houses';
import type { Room } from '../../../../src/world/rooms';
import { BuildingWait } from '../behindQueue';
import { heldNow, largestLines, ledgerKept, megabytes, sumLine, sumOf } from '../gpuHeld';
import { watchSlowMeshes } from '../heldMeshes';
import { type Lab } from '../lab';
import { slowestFrames, walkLine, walkUp } from '../walkUpFrames';
import { asked, type Found, type Steps } from '../uiKit';

/** the rooms built in a worker as last timed, where the commit builds them so (`APART_TIMED` in
 *  src/world/roomWorker.ts: read through a glob, as main hasn't the module) */
/** a room's build in its worker as timed (`APART_TIMED`'s, ms) */
interface ApartTime {
  fontsMs?: number; buildMs: number; packMs: number; receivedMs: number; waitedMs: number; unpackMs: number;
}
type ApartTimed = Partial<Record<RoomId, ApartTime>>;
const APART = Object.values(import.meta.glob<ApartTimed>('../../../../src/world/roomWorker.ts',
  { eager: true, import: 'APART_TIMED' }))[0] ?? {};

/** each phase of a scene's opening as last timed (`OPENING_TIMED` in src/game/rooms.ts: read through a glob, as
 *  main hasn't it), each phase's end in ms from the opening's start */
type OpeningTimed = Partial<Record<RoomId, { phase: string; at: number }[]>>;
const OPENING = Object.values(import.meta.glob<{ OPENING_TIMED?: OpeningTimed }>('../../../../src/game/rooms.ts',
  { eager: true }))[0]?.OPENING_TIMED;

/** the build's finish under the bar as last timed (`FINISH_TIMED` in src/world/houses.ts, where the commit has it) */
/** a build's finish as timed (ms): its waits on promises, each, its pieces, and the frames it paused for */
interface FinishTimed {
  waitedMs: number;
  waits: number;
  builtMs: number;
  pausedMs: number;
  pauses: number;
  each?: number[];
}
const FINISH = (houseBuilds as { FINISH_TIMED?: FinishTimed }).FINISH_TIMED;

/** House `id`'s opening by its phases, in a line (each phase's own time, the browser's clock), or none. */
function phasesLine(id: RoomId): string[] {
  const phases = OPENING?.[sceneOf(id)];
  if (!phases?.length) return [];
  let last = 0;
  const parts = phases.map(({ phase, at }) => {
    const took = at - last;
    last = at;
    return `${phase} ${Math.round(took)} ms`;
  });
  const lines = [`  its opening: ${parts.join(', ')}`];
  if (FINISH) {
    const ms = (value: number): string => `${Math.round(value)} ms`;
    const each = (FINISH.each ?? []).map(ms).join(', ');
    lines.push(`  its build's finish: waited ${ms(FINISH.waitedMs)} (${each}), built ${ms(FINISH.builtMs)}, `
      + `${FINISH.pauses} frames paused for (with the slices before them) ${ms(FINISH.pausedMs)}`);
  }
  return lines;
}

/** The page's long tasks (50 ms or more, by the browser's clock) from now till it's read: the longest, in ms. */
function watchLongTasks(): () => number {
  let longest = 0;
  // (by the browser's clock, the entries' own: an entry is told late, and one of a task before the hold came after it)
  const from = window.__labClock.realNow();
  const note = (tasks: PerformanceEntryList): void => {
    for (const task of tasks) if (task.startTime >= from) longest = Math.max(longest, task.duration);
  };
  const observer = new PerformanceObserver((list) => note(list.getEntries()));
  observer.observe({ type: 'longtask' });
  return () => {
    note(observer.takeRecords());
    observer.disconnect();
    return longest;
  };
}

/** A worker's build as timed: the page's wait for it, its build and packing, the page's read and unpacking. */
function apartParts(apart: ApartTime, ms: (value: number) => string): string {
  const parts = [
    `waited ${ms(apart.waitedMs)}`,
    ...(apart.fontsMs === undefined ? [] : [`its fonts ${ms(apart.fontsMs)}`]),
    `built ${ms(apart.buildMs)}`,
    `packed ${ms(apart.packMs)}`,
    `received here ${ms(apart.receivedMs)}`,
    `unpacked here ${ms(apart.unpackMs)}`,
  ];
  return parts.join(', ');
}

/** a piece of a 144 Hz frame's time (ms) or more, said by its stages (`slowPieces`) */
const PIECE_SAID_MS = 5;

/** The pieces of `PIECE_SAID_MS` or more, each by its time and the stages it ran in (`PIECES_NAMED`, where the
 *  commit keeps them), longest first. */
function slowPieces(pieces: readonly number[], named: readonly string[]): string[] {
  const slow = pieces.map((ms, at) => ({ ms, stage: named[at] ?? '(not named)' }))
    .filter((piece) => piece.ms >= PIECE_SAID_MS)
    .sort((one, other) => other.ms - one.ms);
  return slow.map((piece) => `    a piece of ${Math.round(piece.ms)} ms: ${piece.stage}`);
}

/** the kinds of thing an unpack made said by their slowest (`UNPACK_SLOWEST`, where the commit keeps it) */
const UNPACKED = Object.values(import.meta.glob<{ UNPACK_SLOWEST?: Map<string, number> }>(
  '../../../../src/world/roomPack/unpack.ts', { eager: true }))[0]?.UNPACK_SLOWEST;
/** how many kinds the slowest line names */
const UNPACKED_SAID = 3;

/** The slowest kinds of thing made in the house's unpacking, each its longest, in a line (none where none was
 *  timed). */
function unpackedLine(): string[] {
  if (!UNPACKED?.size) return [];
  const slowest = [...UNPACKED].sort((one, other) => other[1] - one[1]).slice(0, UNPACKED_SAID);
  return [`    its slowest things unpacked: ${slowest.map(([tag, ms]) => `${tag} ${ms.toFixed(1)} ms`).join(', ')}`];
}

/** A house's opening timed, in a line (the browser's clock: it differs from run to run, as `navfield`'s times do):
 *  the page's longest piece and all its pieces, the page's longest task and the door held till the room showed, and
 *  where it's built in a worker, the worker's build and packing and the page's unpacking. */
function timedLine(id: RoomId, pieces: readonly number[], longestTask: number, openMs: number): string {
  const ms = (value: number): string => `${Math.round(value)} ms`;
  const total = pieces.reduce((sum, piece) => sum + piece, 0);
  const apart = APART[sceneOf(id)];
  const worker = apart ? `; in its worker: ${apartParts(apart, ms)}` : '';
  return `  timed: longest piece ${ms(Math.max(0, ...pieces))}, all ${ms(total)}; longest task ${ms(longestTask)}; `
    + `held till shown ${ms(openMs)}${worker}`;
}

/** frames stepped in the village before it's read: what lets a room go acts as he walks */
const SETTLE_FRAMES = 30;
/** the most frames a house may take to open (its build and pipelines under its bar, on the browser's time) */
const OPEN_MOST = 1800;
/** frames a door is given to begin opening (a bar shown, or the room) before its way in is read as shut */
const SHUT_AFTER = 10;

/** Frames stepped, the browser let go after each, until `done` (its build and pipelines wait on the browser's time). */
async function stepUntil(lab: Lab, done: () => boolean, what: string): Promise<void> {
  for (let frame = 0; frame < OPEN_MOST; frame++) {
    if (done()) return;
    await lab.step(1);
    await window.__labClock.realFrame();
  }
  throw new Error(`lab: roomsHeld: ${what} (not within ${OPEN_MOST} frames)`);
}

/** The rooms built now, each scene once (a house of two rooms is one). */
function builtScenes(): Room[] {
  return [...new Set(Object.values(G.arena.rooms as Partial<Record<RoomId, Room>>))]
    .filter((room): room is Room => Boolean(room));
}

/** Bytes `group`'s geometry hands the engine: every attribute's and its indices', each geometry once. */
function geometryBytes(group: Node): number {
  const seen = new Set<object>();
  let bytes = 0;
  group.traverse((part) => {
    const geometry = (part as Mesh).isMesh ? (part as Mesh).geometry : null;
    if (!geometry || seen.has(geometry)) return;
    seen.add(geometry);
    for (const attribute of Object.values(geometry.attributes)) bytes += attribute.array.byteLength;
    bytes += geometry.index?.array.byteLength ?? 0;
  });
  return bytes;
}

/** The rooms built and those in the scene (held: handed to the engine as it walks the scene), in a line. */
function roomsLine(): string {
  const scenes = builtScenes();
  const held = scenes.filter((room) => room.group.parent);
  const named = (rooms: Room[]): string => rooms.map((room) => room.id).join(', ') || 'none';
  return `rooms built: ${named(scenes)}; in the scene: ${named(held)}`;
}

/** The ledger's whole now, in a line named `name`. */
const ledgerLine = (name: string): string => sumLine(name, sumOf(heldNow()));

/** how many of the largest textures made since a house was walked into and still held after are named */
const KEPT_SHOWN = 4;

/** The textures made since `since` (the page's own clock, as the ledger keeps it) and still held, the largest
 *  named: what a house's walk-in left on the GPU once he walked off (the Homestead's left 14 MB more than main's). */
function keptLines(since: number): string[] {
  const kept = heldNow().filter((held) => held.kind === 'texture' && held.at >= since);
  return largestLines(kept, KEPT_SHOWN).map((line) => `  ${line}`);
}

/** The hero at the village's spawn, away from every door, and the village's frames stepped. */
async function awayInVillage(lab: Lab): Promise<void> {
  G.player.walkTo = null;
  G.player.place(G.player.spawn, G.player.facing);
  await lab.step(SETTLE_FRAMES);
  // (a GPU buffer let go is freed only as the page's heap lets its object go: a collection first)
  await lab.memory();
}

/** House `id`'s door held by E as a player holds it, from the frame he reaches its E prompt: held the hold's time
 *  by the browser's clock (the lab's frames step a fixed clock, so its own fill is held off till then), its frames
 *  stepped meanwhile. Returns when the hold ended (ms by the browser's clock). Called with no hold, the opening read
 *  the build's whole time, the hold's share of it unseen (from the owner, of #1523's 0.14 s: "I'm seeing each
 *  house's progress bar for 0.5-1sec"). */
async function holdDoor(lab: Lab, id: RoomId): Promise<number> {
  const door = villageObject(`${doorHouse(id)}Door`);
  if (!door) throw new Error(`lab: roomsHeld: ${id} has no door in the village`);
  const [x, z] = door.stand;
  G.player.place(G.player.pos.clone().set(x, groundHeight(x, z), z), outsideOf(id).facing + Math.PI);
  await lab.step(1);
  if (objectNear() !== door) {
    const room = G.arena.room ?? 'the village';
    const state = `a dialog open ${dialogOpen()}, in ${room}, mode ${G.mode}, a menu ${G.menuOpen}`;
    throw new Error(`lab: roomsHeld: at ${door.id}'s stand E is ${objectNear()?.id ?? 'none'}'s (${state})`);
  }
  const heldE = () => ({ keys: ['e'] });
  setHoldToUse(Infinity);
  try {
    const pressed = window.__labClock.realNow();
    while (window.__labClock.realNow() - pressed < HOLD_TO_USE * 1000) {
      await lab.step(1, heldE);
      await window.__labClock.realFrame();
    }
    setHoldToUse(0);
    await lab.step(1, heldE);
    return window.__labClock.realNow();
  } finally {
    setHoldToUse(HOLD_TO_USE);
  }
}

/** the most frames what's queued behind the lobby is given before a hold (with `BuildingWait`'s own time) */
const BEHIND_MOST = 1500;

/** What's queued behind the lobby built first, the browser let go after each frame (`BuildingWait`): the other
 *  heroes, queued as he nears the hall (`want` in src/game/village.ts), build in what a frame leaves (`behindBudget`).
 *  A hold whose frames were long (its room built on the page) left them none, and one built in a worker leaves them
 *  most of each: built during the Homestead's hold, their pieces and pipelines were read as its own (#1506). */
async function behindBuilt(lab: Lab): Promise<void> {
  const wait = new BuildingWait(BEHIND_MOST, window.__labClock.realNow);
  for (let frames = 0; wait.more(frames); frames++) {
    await lab.step(1);
    await window.__labClock.realFrame();
  }
}

/** the longest a piece of a house's build may hold the page (ms, by the browser's clock): a section of a house,
 *  the Homestead's war table the longest (some 390 ms on the 4070 Ti), till the rooms are built in a worker */
const PIECE_MOST_MS = 600;

/** The scene pipelines asked for since `from` (`PIPELINES_ASKED`'s length then), each named by the mesh being made
 *  ready as it was asked for (a dev build's), else by what it is. */
function askedSince(from: number): string[] {
  return PIPELINES_ASKED.slice(from).map((asked) => `${asked.mesh || '(no mesh named)'}: ${asked.what}`);
}

/** Whether a room is opening now, its bar not up yet (`roomOpeningNow`, read through the module: main hasn't it, and a
 *  named import would stop the page loading on an A/B's other side). */
const openingNow = (): boolean => (roomsGame as { roomOpeningNow?: () => boolean }).roomOpeningNow?.() ?? false;

/** The houses walked into from the village: one door a scene. */
const houses = (): RoomId[] => [...new Set(ROOM_IDS.filter((id) => !HOUSES[id].later && !HOUSES[id].from)
  .filter((id) => !HOUSES[id].within && (asked.houses?.includes(id) ?? true)))];

/** Each house walked into, read, left and walked off from, and read again. */
async function walkHouses(found: Found, lab: Lab): Promise<void> {
  const timed = (houseBuilds as { PIECES_TIMED?: number[] }).PIECES_TIMED ?? [];
  const named = (houseBuilds as { PIECES_NAMED?: string[] }).PIECES_NAMED ?? [];
  for (const id of houses()) {
    timed.length = 0;
    named.length = 0;
    const walkMeshes = watchSlowMeshes();
    const approach = await walkUp(lab, id);
    const walkSlow = walkMeshes();
    // (the house's pieces built on the walk up, loaded near its door: each one's time a frame's)
    const walkPieces = slowPieces(timed, named);
    await behindBuilt(lab);
    timed.length = 0;
    named.length = 0;
    UNPACKED?.clear();
    const lateBefore = PIPELINES.late;
    const askedBefore = PIPELINES_ASKED.length;
    const longestTask = watchLongTasks();
    const slowFrames = watchSlowMeshes();
    const openFrom = window.__labClock.realNow();
    const madeFrom = performance.now();
    // (a door from the village held as a player holds it; a way in from another room, or a house with no door of
    // its own, entered as before)
    const byDoor = !HOUSES[id].from && !HOUSES[id].within && !!villageObject(`${doorHouse(id)}Door`);
    const heldTill = byDoor ? await holdDoor(lab, id) : openFrom;
    if (!byDoor) enterRoom(id);
    await lab.step(SHUT_AFTER);
    // (a way in still shut, the stone chamber's till Hollis's quest begins: nothing opens, and nothing is read)
    if (G.arena.room !== id && !isReadying() && !openingNow()) {
      found.lines.push(`${HOUSES[id].name}: its way in is shut`);
      continue;
    }
    // (when its room was built, read each frame: what's after it is its folk, its hand-over, its compiles and its bar)
    let builtMs = 0;
    const shownOrBuilt = (): boolean => {
      if (!builtMs && G.arena.roomIsBuilt(sceneOf(id))) builtMs = window.__labClock.realNow() - openFrom;
      return G.arena.room === id;
    };
    await stepUntil(lab, shownOrBuilt, `the ${id}'s room never showed`);
    const openMs = window.__labClock.realNow() - openFrom;
    found.lines.push(`  built at ${Math.round(builtMs)} ms, shown ${Math.round(openMs - builtMs)} ms after`);
    // (the browser's own time: said in a problem alone, as a line must read the same on every run)
    const afterHold = window.__labClock.realNow() - heldTill;
    const held = `its E held ${HOLD_TO_USE} s by the browser's clock`;
    if (byDoor) found.lines.push(`  ${held}; shown ${Math.round(afterHold)} ms after`);
    found.lines.push(walkLine(approach), ...slowestFrames(approach));
    found.lines.push(...walkPieces);
    for (const line of walkSlow) found.lines.push(`    on the walk up: ${line}`);
    found.lines.push(timedLine(id, timed, longestTask(), openMs));
    found.lines.push(...slowPieces(timed, named));
    found.lines.push(...unpackedLine());
    found.lines.push(...phasesLine(id));
    for (const line of slowFrames()) found.lines.push(`    ${line}`);
    await lab.step(2);
    const room = (G.arena.rooms as Partial<Record<RoomId, Room>>)[sceneOf(id)];
    const geometry = room ? megabytes(geometryBytes(room.group)) : '?';
    found.lines.push(`${ledgerLine(`in ${HOUSES[id].name}`)}; its geometry ${geometry} MB`);
    found.lines.push(`  its build: ${timed.length} pieces`);
    // (a pipeline first asked for in play compiles as he plays: the boot's warm-ups ask for every one a room draws)
    const late = PIPELINES.late - lateBefore;
    found.lines.push(`  pipelines first asked for in play as it opened: ${late}`);
    if (late) {
      for (const asked of askedSince(askedBefore)) found.lines.push(`    ${asked}`);
      found.problems.push(`${HOUSES[id].name}: ${late} pipelines first asked for in play as it opened`);
    }
    // (the browser's own time: said in a problem alone, a line must read the same on every run)
    const longest = Math.max(0, ...timed);
    if (longest > PIECE_MOST_MS)
      found.problems.push(`${HOUSES[id].name}: a piece of its build held the page ${Math.round(longest)} ms`);
    leaveRoom();
    const leftTo = G.arena.room;
    await awayInVillage(lab);
    // (a way in waited for, taken after he'd left: game/rooms.ts `stillAsked`)
    if (G.arena.room) {
      const at = `${G.player.pos.x.toFixed(1)}, ${G.player.pos.z.toFixed(1)}`;
      const left = `left ${id}, in ${leftTo ?? 'the village'}`;
      throw new Error(`lab: roomsHeld: ${left}, then in ${G.arena.room} (${at})`);
    }
    found.lines.push(`  ${ledgerLine('left and walked off')}`);
    found.lines.push('  its textures still held:', ...keptLines(madeFrom));
    found.lines.push(`  ${roomsLine()}`);
  }
}

/** the most days ahead looked through for one whose stock has the Marble Bust */
const DAYS_LOOKED = 400;

/** The first day from today whose stock in Odo's shop has the Marble Bust, the piece built on the page alone
 *  (`ON_PAGE`: as his room finishes, its head and stone made ahead), or null. */
function dayWithBust(): number | null {
  const today = dayOf(Date.now());
  for (let day = today; day < today + DAYS_LOOKED; day++) {
    if (stockOf(day).includes('bust')) return day;
  }
  return null;
}

const STATE: Steps = {
  order: 287,
  open() {},
  async check(_canary, lab) {
    const found: Found = { lines: [], problems: [] };
    if (!ledgerKept()) {
      found.problems.push('roomsHeld: the page keeps no GPU ledger (gpuHeld in node/gpuScripts.mjs)');
      return found;
    }
    await awayInVillage(lab);
    found.lines.push(ledgerLine('in the village, away from every door'));
    found.lines.push(`  ${roomsLine()}`);
    // (the game's slices timed by the browser's clock: on the lab's, standing still within a frame, none ended)
    const clock = perfClock.now;
    perfClock.now = window.__labClock.realNow;
    // (Odo's shop opened on a day that stocks the bust, the piece his room builds on the page: on another day his
    // room builds nothing there, and the bust's 113 ms in his room's first frame went unread, #1522)
    const bustDay = dayWithBust();
    if (bustDay === null) found.problems.push(`no day in ${DAYS_LOOKED} stocks the Marble Bust in Odo's shop`);
    else holdShopClock(bustDay * RESTOCK_EVERY + 1);
    found.lines.push(`Odo's shop stocked for a day with the Marble Bust: ${bustDay !== null}`);
    try {
      await walkHouses(found, lab);
    } finally {
      perfClock.now = clock;
      holdShopClock(null);
    }
    return found;
  },
  close() {},
};
export default STATE;

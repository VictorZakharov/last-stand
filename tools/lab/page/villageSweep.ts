// `lab village`'s sweep: the village's frame read from stands laid out from its data (the square looking every way,
// before each cottage's door, at each way out, in the hall of heroes and before it, in each house's room), over the
// shoulder and from above, at midnight and noon, at the boot's level and at Very low (switched live, as a player
// switches it, the heroes' detail held at the boot's: what's made at boot for a level stays the boot's). Each
// reading's draws, triangles and the materials and programs it switched between are held
// to a budget (`villageBudgets.ts`), and its pixels with every cull registered (`world/culls.ts`) to those with none.
// From the owner, after the hall's culls each had a check of their own: "every future change to the village will need
// to rework everything, its not sustainable". A change that adds draws anywhere, or a cull that hides what's seen,
// fails here wherever it shows, without a check of its own. `canary` reads the budgets with every cull held off (the
// hall's inside and outside drawn whole) and the culled frames with the hall leaving out all it may, seen or not:
// both must fail.
import type { Lab, Pictured, Tile } from './lab';
import { G } from '../../../src/state';
import { holdHour } from '../../../src/game/clock';
import * as renderer from '../../../src/core/renderer';
import { viewMode, type ViewMode } from '../../../src/core/renderer';
import { COTTAGES, ENTRANCES, HALL, TERRACE, exitPlace, portalPlace } from '../../../src/data/village';
import { setDoorCull } from '../../../src/world/doorways';
import { cullNames, holdCullsOff } from '../../../src/world/culls';
import * as culls from '../../../src/world/culls';
import { qualityLevel, useQuality } from '../../../src/core/quality';
import * as shadowDetail from '../../../src/entities/models/shadowDetail';
import { heroDetail, setHeroDetail } from '../../../src/entities/models/detail';
import { ROOM_IDS, insideOf, type RoomId } from '../../../src/data/houses';
import type { QualityLevel } from '../../../src/data/quality';
import { VILLAGE_SPOT } from './draws';
import { changedInBoth, changedShare, countedFrame, viewBy, type Counted } from './villageHallCull';
import { materialSwitches } from './materialSwitches';
import { programSwitches } from './programSwitches';
import { finishNow } from '../../../src/game/behind';
import { holdAnimalsHome } from '../../../src/game/villageAnimals';
import { BUDGETS, type Budget } from './villageBudgets';
import type { LightsChecked } from './villageLights';
import type { BiomeId } from '../../../src/data/biomes';
import { RUST } from '../../../src/engine';
import * as seeThrough from '../../../src/core/seeThrough';
import { drawnWhole } from './gpuTurns';
import { drawFrame } from './light';
import { apartPicture, pictureOf } from './canvasPicture';
import { MUG_COUNT } from '../../../src/data/tavern';
import { byPlace, heaviest } from './rustCensus';
import { drawnApart, drawnByMesh } from './drawnByMesh';
import { drawnMeshes, unseenLines } from './drawnUnseen';
import { holdShopClock } from '../../../src/game/decorShop';
import { SHOP_DAY } from './shopDay';
import { bladesListed, countSettled } from './grassCount';
import { goInto, placeAt } from './roomsEntered';

/** the hours read, and the frames given to settle after a move, a turn of the hour or the culls let run again (the
 *  heroes held still are merged a slice a frame) */
const HOURS = [0, 12];
const SETTLE = 20;
/** the levels read besides the boot's: the one most players with a slow device settle on */
const LOW_LEVEL: QualityLevel = 'verylow';
/** how many times a moment is read for one that stands still before the sweep gives up */
const STILL_TRIES = 5;
/** how many times a stand's fewer triangles are waited for (`detailMade`) */
const DETAIL_TRIES = 120;
/** a great place's own ladder (src/world/roomLadder.ts), where the tree has it */
const ROOM_LADDER = Object.values(import.meta.glob<{ ladderSettled?: (group: object | undefined) => boolean }>(
  '../../../src/world/roomLadder.ts', { eager: true }))[0];
/** how many times more the meadow's count is asked for while it says none of the blades listed (`fieldCounted`) */
const FIELD_TRIES = 5;
/** the square's headings, a turn split into this many */
const HEADINGS = 8;
/** how far before a cottage's door he stands (m, past its size), and how far in from the hall's door */
const BEFORE_DOOR = 5;
const IN_HALL = 7;
/** how far over its budget each count may read (draws, triangles, materials switched, programs switched): a share of
 *  it, and at least a few. The yard's foes and the wind move between boots, and a small count's 2% is under one (Very
 *  low's programs switched read 50 of 49 on a second boot); the switches move more with the night's lamps than the
 *  draws do (the square facing 0 at midnight read 55 to 58 programs switched from boot to boot); the triangles are
 *  the engine's, the meadow's blades among them, which its GPU counts a few frames late (`fieldKept`): the square
 *  facing 0 read 1.205M and 1.234M in two runs; and its draws, batched by what's alike, read 221 and 229 there at
 *  midnight */
const OVER = [0.05, 0.05, 0.05, 0.05];
const OVER_LEAST = [2, 2, 4, 4];
/** how far under its budget a count reads before the line says to lower it (a share) */
const UNDER = 0.1;
/** the most of the frame's pixels the culls may change: one of the dais's heroes culled whole is 0.013% */
export const MOST_CHANGED = 0.00002;

/** Where the hero stands for a reading: its name, the spot, the way he and the camera face (rad about y: 0 faces
 *  +z), whether it's read from above too (from above, the way he faces changes little), and the house whose room
 *  it's in (none: the village). */
export interface Stand { name: string; at: readonly [number, number]; facing: number; above: boolean; room?: RoomId }

/** The way from (x, z) to (tx, tz), as a facing. */
const toward = (x: number, z: number, tx: number, tz: number): number => Math.atan2(tx - x, tz - z);

/** The stands, laid out from the village's data: a cottage or a way out added to it is read without a word here. */
export function stands(): Stand[] {
  const list: Stand[] = [];
  for (let k = 0; k < HEADINGS; k++) {
    const degrees = Math.round((360 / HEADINGS) * k);
    list.push({
      name: `square facing ${degrees}`,
      at: VILLAGE_SPOT,
      facing: (k / HEADINGS) * Math.PI * 2,
      above: k === 0,
    });
  }
  COTTAGES.forEach((cottage, k) => {
    const out = BEFORE_DOOR + cottage.size * 3;
    const x = cottage.x + Math.sin(cottage.facing) * out;
    const z = cottage.z + Math.cos(cottage.facing) * out;
    list.push({ name: `before cottage ${k}`, at: [x, z], facing: toward(x, z, cottage.x, cottage.z), above: true });
  });
  for (const id of Object.keys(ENTRANCES) as BiomeId[]) {
    const exit = exitPlace(id);
    const portal = portalPlace(id);
    list.push({ name: `come back from the ${id}`, at: [exit.x, exit.z], facing: exit.facing, above: true });
    const out = toward(exit.x, exit.z, portal.x, portal.z);
    list.push({ name: `at the way out to the ${id}`, at: [exit.x, exit.z], facing: out, above: false });
  }
  const inHall: readonly [number, number] = [TERRACE.x, HALL.door - IN_HALL];
  list.push({ name: 'in the hall facing out', at: inHall, facing: 0, above: false });
  list.push({ name: 'in the hall facing the dais', at: inHall, facing: Math.PI, above: false });
  for (const room of ROOM_IDS) {
    if (NOT_SWEPT.has(room)) continue;
    const entry = insideOf(room);
    const at: readonly [number, number] = [entry.x, entry.z];
    list.push({ name: `in the ${room} facing in`, at, facing: entry.facing, above: true, room });
    list.push({ name: `in the ${room} facing its door`, at, facing: entry.facing + Math.PI, above: false, room });
  }
  return list;
}

/** Rooms the sweep leaves out: the chair field (#1537) is the engine's demonstration of its clustered path, reached
 *  by its address alone, its draws the GPU's cut of a billion triangles, measured by `lab chairfield`; swept, its 12
 *  readings had no budget and every sweep built its 10,000 chairs. */
const NOT_SWEPT: ReadonlySet<RoomId> = new Set<RoomId>(['chairs']);

/** One reading's counts, as its budget has them. */
const countsOf = (frame: Counted, materials: number, programs: number): Budget =>
  [frame.draws, frame.triangles, materials, programs];

/** the engine's own counts of a frame said beside a reading over its budget: which of them moves names what drew more
 *  (the cottages from above read 20 to 60 draws more on the lent 4080 laptop than here, their triangles the same) */
const ENGINE_COUNTS = ['records', 'objects', 'culled', 'solid', 'casters', 'fieldKept', 'newMeshes', 'arms'] as const;

/** Where the camera stands from the hero (m, x, y and z), in a few words. */
function cameraFromHim(): string {
  const from = G.camera.position.clone().sub(G.player.pos);
  return from.toArray().map((value) => value.toFixed(1)).join(' ');
}

/** The engine's counts of the frame drawn last, in a line (`ENGINE_COUNTS`). */
function engineCounts(): string {
  const stats = RUST.bridge?.stats;
  if (!stats) return 'no engine';
  // (what thins, where the tree has it said: an A/B copies this into a commit without it)
  const thinning = seeThrough.kindsThinning?.().join(' ') ?? 'unsaid';
  const zoom = renderer.cameraZoom?.().toFixed(2) ?? 'unsaid';
  return `${ENGINE_COUNTS.map((name) => `${name} ${stats[name]}`).join(', ')}, thinning: ${thinning || 'none'}, `
    + `zoom ${zoom}, camera ${cameraFromHim()}`;
}

/** The frame drawn now, counted: its draws and triangles, and the materials and programs switched in it, and the
 *  engine's other counts of it (`engineCounts`). */
function readFrame(lab: Lab): { frame: Counted; counts: Budget; engine: string } {
  const materialsBefore = materialSwitches();
  const programsBefore = programSwitches();
  const frame = countedFrame(lab);
  const counts = countsOf(frame, materialSwitches() - materialsBefore, programSwitches() - programsBefore);
  return { frame, counts, engine: engineCounts() };
}

/** The hero put on `stand`, the camera behind him, let settle. */
export async function standOn(lab: Lab, stand: Stand): Promise<void> {
  await goInto(lab, stand.room);
  placeAt(stand.at, stand.facing);
  await lab.step(SETTLE);
}

/**
 * The engine's count of the meadow's blades brought back for the frame as it stands now, before a stand is read.
 * The engine's triangles are those it planned less the blades its GPU last said it dropped (Bulwark's
 * `triangles_placed`), a count that comes back only once the browser is let go, which the lab's steps never do: so
 * every reading of the sweep read the boot's count (High over the shoulder said `fieldKept 12519` at every stand),
 * and the census's stand, stood on again after Very low's stands, read Very low's (none dropped) and counted the
 * whole meadow, 100 thousand triangles more than the same stand mid-sweep (#1316: it was never the census). Brought
 * back once the reading's pipelines are compiled: before them, the field isn't placed, and its count is none. None
 * for blades listed is asked again: the first stand from above read so in 2 of 8 runs, on main too, 120 thousand
 * triangles over its budget.
 */
async function fieldCounted(lab: Lab): Promise<void> {
  let count = await countSettled(lab);
  for (let tries = 0; tries < FIELD_TRIES && count.counted === 0 && bladesListed() > 0; tries++) {
    count = await countSettled(lab);
  }
}

/** the counts' names, in a budget's order */
const COUNTS = ['draws', 'triangles', 'materials switched', 'programs switched'];

/** What one reading found against its budget: the counts over it, and those well under it. */
function againstBudget(counts: Budget, budget: Budget | undefined): { over: string[]; under: string[] } {
  const over: string[] = [];
  const under: string[] = [];
  if (!budget) return { over, under };
  counts.forEach((count, k) => {
    if (count > budget[k] + Math.max(budget[k] * OVER[k], OVER_LEAST[k]))
      over.push(`${COUNTS[k]} ${count} of ${budget[k]}`);
    else if (count < budget[k] * (1 - UNDER)) under.push(`${COUNTS[k]} ${count} of ${budget[k]}`);
  });
  return { over, under };
}

/** The counts of `counts` further from `was` than a reading may stand over its budget, either way. */
function apartFrom(counts: Budget, was: Budget): string[] {
  return counts.flatMap((count, k) =>
    Math.abs(count - was[k]) > Math.max(was[k] * OVER[k], OVER_LEAST[k]) ? [`${COUNTS[k]} ${count} of ${was[k]}`] : []);
}

/** One reading: the frame culled and drawn whole (or, the canary, the budget read whole and the cull leaving out
 *  all it may), counted against its budget. */
interface Read {
  key: string;
  counts: Budget;
  changed: number;
  flicker: number;
  where?: string;
  /** a whole frame that differed once and not again (`Moment.oneOff`) */
  oneOff?: number;
  over: string[];
  under: string[];
  engine: string;
  /** the frame culled and drawn whole, where the culls changed it: which of them is wrong is seen at once */
  pictured?: Pictured;
  /** the frames drawn first while pipelines compiled (`compiledFirst`) */
  waited: number;
}

/** One moment's frames: culled twice, then drawn whole. The second culled frame is the one counted: a moment's first
 *  frame does what's owed of the moment before it as well (a shadow map drawn again, a light's uniforms set), which
 *  varies with what ran before (run after other checks in the suite, Very low's first stand read 60 programs switched
 *  where alone it read 45). `still`: whether the culled frames were alike, the one drawn after a whole frame that
 *  differs too: a frame may change once for good some frames after the hour is turned, culled or not (0.0116% of it at
 *  7:30 come back from the Thornwood), and between the two that read as the culls'. `changed`: the share of the frame
 *  the culls change. Past what they may, the pixels that differ in both culled frames alone are counted: what the culls
 *  leave out is missing each time, while two frames culled alike differ by up to 0.0012% themselves (`flicker`). */
export interface Moment {
  culled: ReturnType<typeof readFrame>;
  whole: ReturnType<typeof readFrame>;
  still: boolean;
  changed: number;
  /** the share that differs between the two culled frames */
  flicker: number;
  /** where those pixels are, once past what the culls may change */
  where?: string;
  /** the share that differed the first time it was drawn whole and not the second (`wholeAgain`) */
  oneOff?: number;
}

/** The frame drawn whole a second time, once the first differed. The first frame to hold more than any before it is
 *  drawn without its haze and its contact shade: the engine readies that pass, then makes its lists of rows larger,
 *  which lets the pass's bindings go (`ready_volume` before `fit_buffers` in Bulwark's gpu/draw.rs). The castle's
 *  first stand, the first to hold 4,655 rows, read 56% of its pixels changed by culls that change none. */
function wholeAgain(lab: Lab): ReturnType<typeof readFrame> {
  holdCullsOff(true);
  const again = readFrame(lab);
  holdCullsOff(false);
  return again;
}

/** Sample the village at the current sweep position. */
export function readMoment(lab: Lab, canary: boolean): Moment {
  if (canary) setDoorCull('all');
  const first = readFrame(lab);
  const culled = readFrame(lab);
  holdCullsOff(true);
  const whole = readFrame(lab);
  holdCullsOff(false);
  const apart = (one: typeof first, two: typeof first): number => changedShare(one.frame.canvas, two.frame.canvas);
  const flicker = apart(first, culled);
  const settled = canary || flicker <= MOST_CHANGED;
  const changed = apart(culled, whole);
  if (changed <= MOST_CHANGED) return { culled, whole, still: settled, changed, flicker };
  if (!canary && apart(culled, wholeAgain(lab)) <= MOST_CHANGED) {
    return { culled, whole, still: settled, changed: 0, flicker, oneOff: changed };
  }
  const again = readFrame(lab);
  const both = changedInBoth(culled.frame.canvas, whole.frame.canvas, again.frame.canvas);
  const still = settled && (canary || apart(culled, again) <= MOST_CHANGED);
  return { culled, whole, still, changed: both.share, flicker, where: both.where };
}

/**
 * The tavern's keeper and his mugs hidden, and a function that shows them as they were: he works on whether the
 * tavern is shown or not, his next task by chance, so where he and his mugs stand at a reading followed the checks
 * before it (the tavern facing its door at Very low read 153 draws alone and 192 after three other checks, 13
 * thousand triangles apart). What he costs is `lab tavern`'s (`keeperCost.ts`).
 */
function keeperHidden(): () => void {
  const tavern = G.arena.rooms.tavern?.tavern?.();
  const keeper = tavern?.keeper();
  if (!tavern || !keeper) return () => undefined;
  const parts = [keeper.root, ...Array.from({ length: MUG_COUNT }, (_, id) => tavern.mugMesh(id))];
  const shown = parts.map((part) => part.visible);
  for (const part of parts) part.visible = false;
  return () => parts.forEach((part, index) => {
    part.visible = shown[index];
  });
}

/**
 * The frame drawn on the browser's time until none of its pipelines is still compiling aside, and how many frames that
 * took (0: none was): a draw left out for a pipeline still compiling would read as fewer draws. It waited for the
 * rooms' pipelines too (`ROOMS.ready`), a guess at the cottages' 20 to 60 draws over budget (the fence's hole was
 * their cause, `towards` in core/heroHidden.ts): up to 1200 of the browser's frames a reading, and the sweep's shard
 * went past 12 minutes in `lab check` on the lent 4080 laptop, where alone it took 4.
 */
export async function compiledFirst(lab: Lab): Promise<number> {
  let draws = 0;
  await drawnWhole(() => {
    draws++;
    drawFrame(lab);
  });
  return draws - 1;
}

/** The share of the frame the culls change where the hero stands now, read once its moment stands still (`said`: where
 *  he stands, in words). */
export async function changedStill(lab: Lab, said: string, canary: boolean): Promise<number> {
  await compiledFirst(lab);
  let moment = readMoment(lab, canary);
  for (let tries = 1; tries < STILL_TRIES && !moment.still; tries++) {
    await lab.step(SETTLE);
    moment = readMoment(lab, canary);
  }
  if (!moment.still && !canary) throw new Error(`lab: village: ${said} never stood still`);
  return moment.changed;
}

/** One hour's reading, once its moment is still: a frame drawn twice the same, culled both times (by night, a lamp's
 *  shadow handed on as he's put on a stand draws a face a frame and fades in, and the first stand at Very low read
 *  0.33% changed between its culled frame and the whole one after it, with no cull to blame). */
async function readHour(lab: Lab, key: string, canary: boolean): Promise<Read> {
  const shown = keeperHidden();
  try {
    return await readStill(lab, key, canary);
  } finally {
    shown();
  }
}

/** The fewer triangles a stand's frames ask for made and drawn with (a chess set's from across its room, asked as it
 *  first comes on screen): read before, the room is counted with them whole. */
export async function detailMade(lab: Lab): Promise<void> {
  const detail = shadowDetail as { detailPending?: () => boolean; makeWaitingNow?: () => boolean };
  /** (a great place's pieces are handed over a few a frame, so theirs is waited for by itself) */
  const waiting = (): boolean => !!detail.detailPending?.()
    || ROOM_LADDER?.ladderSettled?.(G.arena.shownGroup()) === false;
  await lab.step(2);
  let left = waiting();
  for (let tries = 0; tries < DETAIL_TRIES && left; tries++) {
    detail.makeWaitingNow?.();
    await lab.step(2);
    left = waiting();
  }
  if (!left) return;
  const { x, y, z } = G.player.pos;
  throw new Error(`lab: fewer triangles never came (he's at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}; `
    + `${qualityLevel()}, ${viewMode()})`);
}

/** What each cull alone changes of the frame as it stands, and what drawing it twice does with none held. */
function changedByEach(lab: Lab): string {
  const together = readMoment(lab, false);
  const shares = [undefined, ...cullNames()].map((name) => {
    const before = readFrame(lab);
    if (name) (culls as { holdCullOff?: (name: string, off: boolean) => void }).holdCullOff?.(name, true);
    const held = readFrame(lab);
    if (name) (culls as { holdCullOff?: (name: string, off: boolean) => void }).holdCullOff?.(name, false);
    return `${name ?? 'none held'} ${percent(changedShare(before.frame.canvas, held.frame.canvas))}`;
  });
  return `all of them again: ${percent(together.changed)}; each alone: ${shares.join(', ')}`;
}

/** `moment`'s two frames side by side, and how they're apart. */
function picturesOf(key: string, { culled, whole }: Moment): Pictured {
  const tile = (view: string, { frame }: ReturnType<typeof readFrame>): Tile => pictureOf(view, frame.canvas);
  const apart = apartPicture(culled.frame.canvas, whole.frame.canvas);
  return { label: key, tiles: [tile('culled', culled), tile('whole', whole), apart], notes: [] };
}

/** `readHour`'s reading, the keeper hidden. */
async function readStill(lab: Lab, key: string, canary: boolean): Promise<Read> {
  await detailMade(lab);
  const waited = await compiledFirst(lab);
  await fieldCounted(lab);
  let moment = readMoment(lab, canary);
  for (let tries = 1; tries < STILL_TRIES && !moment.still; tries++) {
    await lab.step(SETTLE);
    // Count the meadow for the frame whose triangle total we actually compare with the budget.
    await fieldCounted(lab);
    moment = readMoment(lab, canary);
  }
  // (the canary's plant culls all it may, which the frames after it settle from: it never stands still, and is judged
  // by what it changed)
  if (!moment.still && !canary) {
    const reading = `flicker ${moment.flicker}, changed ${moment.changed}`;
    throw new Error(`lab: village: sweep: ${key} never stood still (${reading})`);
  }
  const counts = canary ? moment.whole.counts : moment.culled.counts;
  const engine = canary ? moment.whole.engine : moment.culled.engine;
  const { changed, flicker, where, oneOff } = moment;
  const wrong = changed > MOST_CHANGED && !canary;
  const pictured = wrong ? picturesOf(key, moment) : undefined;
  const said = wrong ? `${where}; ${changedByEach(lab)}; the whole frame's own ${moment.whole.engine}` : where;
  return {
    key, counts, changed, flicker, oneOff, where: said, engine, pictured, waited,
    ...againstBudget(counts, BUDGETS[key]),
  };
}

/** Every stand read in `view` at each hour, at the level drawn now. */
async function readView(lab: Lab, view: ViewMode, canary: boolean): Promise<Read[]> {
  const level = qualityLevel();
  await viewBy(lab, view);
  const reads: Read[] = [];
  for (const stand of stands()) {
    if (view === 'top' && !stand.above) continue;
    await standOn(lab, stand);
    for (const hour of HOURS) {
      holdHour(hour);
      await lab.step(SETTLE);
      reads.push(await readHour(lab, `${level} ${view} ${stand.name} ${hour}:00`, canary));
    }
  }
  return reads;
}

const percent = (share: number): string => `${(share * 100).toFixed(4)}%`;
/** A reading's line, and its budget's entry as `villageBudgets.ts` has it. */
const lineOf = (read: Read): string => `${read.key}: ${read.counts.join(', ')} (draws, triangles, materials, programs)`
  + `, ${percent(read.changed)} of pixels changed by the culls, ${percent(read.flicker)} between two frames culled`
  + ` alike; ${read.engine}`
  + (read.waited ? `, ${read.waited} frames drawn first while pipelines compiled` : '')
  + (read.oneOff ? `, ${percent(read.oneOff)} the first time it was drawn whole and none the second` : '')
  + (read.under.length ? `; under budget, lower it: ${read.under.join(', ')}` : '');
const entryOf = (read: Read): string => `  '${read.key}': [${read.counts.join(', ')}],`;
/** Readings in the order `npm run check:sorted` holds the budgets to: by their keys, case aside. */
const byKey = (a: Read, b: Read): number => {
  const left = a.key.toLowerCase();
  const right = b.key.toLowerCase();
  return left < right ? -1 : left > right ? 1 : 0;
};

/**
 * `census`: the stand whose frame is broken down by place (`byPlace` in rustCensus.ts) and by the heaviest meshes in
 * view, at the boot's level, at the first hour: a reading over budget names its count alone, and the places
 * it draws more of are what an A/B of it tells apart (`lab village --only sweepWithinBudgets --census n --ab`). Taken
 * once every stand is read, the stand stood on again: its frames hide each place in turn with the game's frame-time
 * code running, and taken at its stand mid-sweep, every High stand over the shoulder after it read 100 to 107
 * thousand triangles more and failed its budget (#1316), where the sweep without it passed. That was never the
 * census: its frames let the engine's count of the meadow's dropped blades come back, which the sweep's own never
 * did, so the stands after it read the meadow by another count (`fieldCounted`: each reading brings it back now,
 * and the stand read before and after the census agree, 755 thousand triangles both). The stand is read again
 * after it and held to its reading before it, as a reading is held to its budget: what the census left would be read
 * by whatever is measured after it on the page. Where it moved, the meshes the game holds to draw are read before and
 * after (`drawnByMesh.ts`) and those that changed named, or none: the engine draws otherwise of the same meshes.
 */
async function censusLast(lab: Lab, census: CensusStand): Promise<{ lines: string[]; problems: string[] }> {
  const { stand, view } = census;
  await viewBy(lab, view);
  const hour = HOURS[0];
  const key = `${qualityLevel()} ${view} ${stand.name} ${hour}:00`;
  const read = async (): Promise<Read> => {
    await standOn(lab, stand);
    holdHour(hour);
    await lab.step(SETTLE);
    return readHour(lab, key, false);
  };
  // A census skips the sweep that normally draws each room first. On a cold first visit the
  // Homestead drew the same 304,261 triangles in 405 draws, then 293. Prime it before comparing.
  if (stand.room) await read();
  const before = await read();
  const mask = G.camera.layers.mask;
  const heldBefore = drawnByMesh(G.scene, mask);
  const places = [...unseenLines(await drawnMeshes(lab)), ...byPlace(lab, G.scene),
    ...heaviest(G.scene, G.camera, CENSUS_MESHES)];
  const after = await read();
  const moved = apartFrom(after.counts, before.counts);
  // (what the game's side holds to draw that changed with it: none named, the change is the engine's own)
  const apart = moved.length ? drawnApart(heldBefore, drawnByMesh(G.scene, mask)) : [];
  const counts = (one: Read): string => `${one.counts.join(', ')} (draws, triangles, materials, programs)`;
  const lines = [
    `census of ${key}, its stand stood on again once the sweep was read: ${counts(before)}`,
    ...places,
    `  read again after the census: ${counts(after)}; ${after.engine}`,
  ];
  const problems = moved.length
    ? [`sweep: the census left ${key} drawing otherwise, read again after it: ${moved.join(', ')} (${after.engine}); `
      + (apart.length ? `the meshes that changed with it:\n${apart.join('\n')}`
        : 'no mesh the game holds to draw changed with it: the engine draws otherwise of the same meshes')]
    : [];
  // (what the culls change is said here too: a stand's fault is then looked for alone, in a minute)
  for (const one of [before, after]) {
    lines.push(`  ${percent(one.changed)} of the pixels changed by the culls`);
    if (one.changed <= MOST_CHANGED) continue;
    problems.push(`sweep: ${key}: the culls changed ${percent(one.changed)} (${one.where})`);
  }
  // A change to this view needs both budget entries. Keep the mesh breakdown
  // at the first hour and read the other hours at the same stand.
  for (const other of HOURS.slice(1)) {
    const name = `${qualityLevel()} ${view} ${stand.name} ${other}:00`;
    holdHour(other);
    await lab.step(SETTLE);
    lines.push(`  ${name}: ${counts(await readHour(lab, name, false))}`);
  }
  return { lines, problems };
}

/** One stand the census breaks down: where he stands, and the view it's read in. */
interface CensusStand { stand: Stand; view: ViewMode }

/** how many of the meshes in view a census lists by their triangles: a room is one place, and its rows say what in it
 *  one side of an A/B draws more of */
const CENSUS_MESHES = 60;

/** The stands `--census` asks for: each its place in `stands()`, over the shoulder, or from above with a `t` before it
 *  (`3,8,t8`). */
export function censusStands(asked: string): CensusStand[] {
  const all = stands();
  return asked.split(',').map((one) => {
    const [, above, place] = /^(t?)(\d+)$/.exec(one.trim()) ?? [];
    const stand = place === undefined ? undefined : all[Number(place)];
    if (!stand) {
      const names = all.map((each, k) => `${k} ${each.name}`).join(', ');
      throw new Error(`lab: village: sweep: --census ${one}: no such stand (${names}; t before a number: from above)`);
    }
    return { stand, view: above ? 'top' : 'third' };
  });
}

/** The village swept: every stand's counts held to its budget, and its culled frame to its frame drawn whole; then
 *  the frame at each stand of `census` by place, if asked (`censusStands`, `censusLast`). */
export async function sweepWithinBudgets(lab: Lab, canary: boolean, census?: string): Promise<LightsChecked> {
  const broken = census === undefined ? [] : censusStands(census);
  const view = viewMode();
  const booted = qualityLevel();
  const bootDetail = heroDetail();
  const levels = booted === LOW_LEVEL ? [booted] : [booted, LOW_LEVEL];
  const reads: Read[] = [];
  const taken: { lines: string[]; problems: string[] } = { lines: [], problems: [] };
  holdShopClock(SHOP_DAY);
  finishNow('far copies');
  finishNow('village animals');
  holdAnimalsHome(true);
  try {
    // (a census alone reads its one stand: every stand's reading first took 4 minutes for one stand's breakdown)
    for (const level of census === undefined ? levels : []) {
      useQuality(level);
      // (the heroes held at the boot's detail: switched, the hall's were built again on the lab's page, where the
      // game builds their pieces in its worker, and the next check's hero built whole in the suite took a frame of
      // 189 to 683 ms against 75; what the village draws is what's read here)
      setHeroDetail(bootDetail);
      for (const each of ['third', 'top'] as ViewMode[]) reads.push(...await readView(lab, each, canary));
    }
    if (broken.length) {
      useQuality(booted);
      setHeroDetail(bootDetail);
    }
    for (const one of broken) {
      const { lines, problems } = await censusLast(lab, one);
      taken.lines.push(...lines);
      taken.problems.push(...problems);
    }
  } finally {
    await goInto(lab, undefined);
    useQuality(booted);
    holdCullsOff(false);
    setDoorCull('door');
    holdHour(null);
    holdShopClock(null);
    holdAnimalsHome(false);
    await viewBy(lab, view);
  }
  const lines = [`culls: ${cullNames().join(', ')}`, ...reads.map(lineOf), ...taken.lines];
  const problems = [...taken.problems];
  const unbudgeted = reads.filter((read) => !BUDGETS[read.key]).map((read) => read.key);
  if (unbudgeted.length) problems.push(`sweep: ${unbudgeted.length} readings have no budget: ${unbudgeted[0]}...`);
  for (const read of reads) {
    if (read.over.length) problems.push(`sweep: ${read.key} over budget: ${read.over.join(', ')} (${read.engine})`);
    if (read.changed > MOST_CHANGED) {
      problems.push(`sweep: ${read.key}: the culls changed ${percent(read.changed)} of the frame (${read.where})`);
    }
  }
  // (what to write in `villageBudgets.ts`, sorted, wherever a budget is missing, over or well under)
  const off = reads.filter((read) => !BUDGETS[read.key] || read.over.length || read.under.length);
  if (!canary && off.length) {
    lines.push('budgets as read (villageBudgets.ts):', ...[...reads].sort(byKey).map(entryOf));
  }
  const caught = canary
    ? reads.some((read) => read.over.length > 0) && reads.some((read) => read.changed > MOST_CHANGED)
    : null;
  return { lines, problems, caught, moments: reads.flatMap((read) => read.pictured ?? []) };
}

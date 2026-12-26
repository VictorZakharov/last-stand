// A hero's meshes under fewer triangles: for his shadow, and for the frame seen from afar (`farDetail.ts`). A shadow
// map holds his outline alone, softened over a few texels, yet each of its draws sent every triangle of him: 134k a
// map on High, as many as the frame drew of him, and by night three maps (the sun's and two lamps'), whenever he moved
// (from play, the village's frame going from 400k to 900k triangles and back as he stood by the hall; `npm run lab --
// draws --village --moving`). So each geometry's triangles are simplified once (meshoptimizer's own build: the vertices
// kept as they are, an index of fewer triangles over them). A hero's take 45 to 55 ms of a desktop's CPU for each use,
// so they're made in a worker (`simplify.worker.ts`), every triangle drawn until they're ready: made a few ms a frame on
// the page, a piece's one call (up to 15 ms, the hair's) held the lobby's first frames 12 to 16 ms (`npm run lab --
// lobbystart`). A harness has them made on the page, a frame's slice at a time, which its fixed clock steps the same
// on every run (`detailWork`). `?shadowDetail=1` casts and draws every triangle, for A/B.
import { Attribute, Geometry } from '../../engine/api/index.ts';
import { perfClock } from '../../core/perfClock.ts';
import { FIRST_RUNG_ERROR, simplifiedIndex, type Detail, type Simplifier } from './simplifyIndex.ts';
import { lookBuffers, looksFrom, type LookPart, type LookParts } from './lookParts.ts';
import type { SimplifyAsked, SimplifyMade } from './simplify.worker.ts';
import { contentKey, SharedDetail } from './detailShared.ts';
import { finenessOf } from './fineRungs.ts';
import { tunable } from '../../core/tuning.ts';

/** `on` 0 makes each geometry's fewer triangles on its own, as before they were shared by content (for A/B) */
const DETAIL_SHARED = tunable('detailShared', { on: 1 });

/** a geometry asked for, and what for */
interface Ask {
  geometry: Geometry;
  use: Use;
}
/** what a geometry's fewer triangles are for: its shadow, or the frame from afar */
type Use = 'shadow' | 'far' | 'foe' | 'foeShadow' | 'swarm' | 'swarmFar' | 'rung0' | 'rung1' | 'rung2' | 'rung3'
  | 'shadow1' | 'shadow2' | 'shadow3' | 'small';
/** how far off its surface a small carved thing's fewer triangles may lie (m): a chess piece's (world/chessFar.ts) */
export const SMALL_ERROR = 0.001;
/** for each use: the share of its triangles a geometry keeps, how far from its surface a kept triangle may lie (m:
 *  as a share of a body's size, the shadow's own caster stood out of the mage's sleeves and staff through the eyes and
 *  shaded them, 23k pixels of the frame, `lab shadows --class mage`), and the same for the grid a piece falls back to */
const DETAIL: Record<Use, Detail> = {
  shadow: { share: 0.2, error: 0.006, sloppy: 0.012 },
  far: { share: 0.3, error: 0.004, sloppy: 0.008 },
  // (a foe's body from afar: a crowd is seen from the fight's camera, 18 m and more over it, where a centimetre is a
  // fraction of a pixel; at a hero's 4 mm its bodies gave up 7.5% of their triangles)
  foe: { share: 0.25, error: 0.02, sloppy: 0.04 },
  // (a foe's shadow caster: depth-only in the sun shadow map, softened over texels)
  foeShadow: { share: 0.2, error: 0.025, sloppy: 0.05 },
  // (GPU-instanced swarm mid LOD: nearby swarm foes right outside live rigs — preserves moss strands & fine silhouette)
  // (`most`: a copy is seen as small however finely its foe is sculpted. By the share alone a thousand husks of 34k
  // drew 5.5M triangles, 4.4 ms of the lent 4080's GPU, where the 16k ones before them drew 2.3M in 3.2)
  swarm: { share: 0.16, error: 0.02, sloppy: 0.035, most: 1400 },
  // (GPU-instanced swarm far LOD: clean 1-bone silhouette for distant crowds; tiny emissive accents stay crisp)
  swarmFar: { share: 0.05, error: 0.055, sloppy: 0.085, most: 450 },
  // (a hero's rungs, picked by how many pixels a centimetre of him covers: `heroLadder.ts`. The first at `far`'s
  // 4 mm, but by his looks as the rest are: made as `far` is, by his points alone and a grid where they gave up too
  // few, the nearest heroes lost what their colours and normals draw, a quiver's gold bands, an axe's lit edge, a
  // staff's rings, the same pixels in the ladder's pictures and the pool's: a review of #1590's; and on every rung
  // each part by no more than a share of its own size, `partsBySize`, as the staff's bands folded into its haft)
  rung0: { share: 0, error: FIRST_RUNG_ERROR, sloppy: FIRST_RUNG_ERROR, rung: true },
  rung1: { share: 0, error: 0.01, sloppy: 0.01, rung: true },
  rung2: { share: 0, error: 0.025, sloppy: 0.025, rung: true },
  rung3: { share: 0, error: 0.06, sloppy: 0.06, rung: true },
  // (a hero's shadow at the ladder's errors past the shadow's own, as the sun's map holds him: `sunRung`; by his
  // points alone, as the shadow's own, a rung's seams kept nothing a depth map draws)
  shadow1: { share: 0, error: 0.01, sloppy: 0.02 },
  shadow2: { share: 0, error: 0.025, sloppy: 0.05 },
  shadow3: { share: 0, error: 0.06, sloppy: 0.12 },
  // (a thing a few centimetres tall seen from across its room, as few triangles as a millimetre allows. Never the
  // grid: a chess set gives up 300 triangles more by it, and its cells are as big as a pawn's collar)
  small: { share: 0, error: SMALL_ERROR, sloppy: 0 },
};
/** The share of a rung's error the pieces whose features are millimetres are held to (`fineRungs.ts`): a head's, whose
 *  eyes, lids, brows' ridge and mouth are a few of them (at the nearest rung's 4 mm the face kept 484 of its 23,000
 *  triangles, and a hero stood close by with his eyes gone soft), and the mage's hood's, its gold cords 6 mm across
 *  laid along its cloth's edge: at 4 mm a cord is up to 4.6 mm off its own line, and the cloth as far off under it */
const FINE_SHARE = 0.25;
/** A face on the nearest rung: its error's share and its looks'. At `FINE_SHARE` alone its normals and its paint were
 *  still let be as far off as any piece's, and the Warrior's mouth was drawn crooked, its beard's edge in steps. Its
 *  triangles there 3,000 where they were 1,400, for the few heroes near enough to be on it */
const NEAR_FACE = { error: 0.125, looks: 0.25 };

/** What `geometry` keeps for `use`. */
function detailOf(geometry: Geometry, use: Use): Detail {
  const detail = DETAIL[use];
  const fine = finenessOf(geometry);
  if (!detail.rung || !fine) return detail;
  const near = fine === 'face' && use === 'rung0';
  const share = near ? NEAR_FACE.error : FINE_SHARE;
  const held = { ...detail, error: detail.error * share, sloppy: detail.sloppy * share };
  return near ? { ...held, looks: NEAR_FACE.looks } : held;
}

/** the fewest triangles worth simplifying */
const WORTH = 60;
const WORTH_SWARM = 24;
/** the fewest a rung simplifies: a rivet of 12 triangles is let go whole by one */
const WORTH_RUNG = 12;
/** The fewest triangles worth simplifying for `use`. */
const worthFor = (use: Use): number =>
  use === 'swarm' || use === 'swarmFar' ? WORTH_SWARM : DETAIL[use].rung ? WORTH_RUNG : WORTH;
/** the time a frame gives to simplifying on the page, or to handing it to the worker (ms), and the least between two
 *  turns at it (several heroes ask a frame) */
const SLICE_MS = 3;
const TURN_MS = 4;

/** Where the fewer triangles are made: in the worker (`inWorker`, the game's), or on the page a frame's slice at a time
 *  (a harness's, as its fixed clock steps them the same on every run; and the game's if the worker fails). */
export const detailWork = { inWorker: typeof Worker !== 'undefined' };
/** the simplifier, once it has loaded: null until then */
let simplifier: Simplifier | null = null;
/** whether a harness or the address has every triangle cast and drawn, as it was */
let whole = typeof location !== 'undefined' && /[?&]shadowDetail=1/.test(location.search);
/** counts up as what `coarseIndex` and `farIndex` give changes (the geometries asked for are ready, a harness's hold):
 *  what's made of the indices is made again when it has */
let version = 0;
/** What a geometry's fewer triangles are kept by: its index, which geometries of their own over one sculpt's buffers
 *  share (a fighter's bare hand, `ownShell` in `hands.ts`), else its points. Kept by the geometry, every warrior's
 *  hands were simplified again, 42 of them in a crowd of 63, and most never had theirs before the phase ended. */
const keyOf = (geometry: Geometry): object => geometry.index ?? geometry.attributes.position ?? geometry;
const kept: Record<Use, WeakMap<object, Uint32Array | null>> = {
  shadow: new WeakMap(), far: new WeakMap(), foe: new WeakMap(), foeShadow: new WeakMap(), swarm: new WeakMap(), swarmFar: new WeakMap(),
  rung0: new WeakMap(), rung1: new WeakMap(), rung2: new WeakMap(), rung3: new WeakMap(),
  shadow1: new WeakMap(), shadow2: new WeakMap(), shadow3: new WeakMap(), small: new WeakMap(),
};
/** the geometries asked for and not yet simplified, in the order asked */
const waiting: Ask[] = [];
/** what was made, by its use and content (`detailShared.ts`): a geometry holding what another made takes it */
const shared = new SharedDetail();
/** the asks being made, by their use and content: the first sent, those of the same content after it waiting on it */
const making = new Map<string, Ask[]>();
/** each geometry's content key, made once */
const contents = new WeakMap<Geometry, string>();
const asked: Record<Use, WeakSet<object>> = {
  shadow: new WeakSet(), far: new WeakSet(), foe: new WeakSet(), foeShadow: new WeakSet(), swarm: new WeakSet(), swarmFar: new WeakSet(),
  rung0: new WeakSet(), rung1: new WeakSet(), rung2: new WeakSet(), rung3: new WeakSet(),
  shadow1: new WeakSet(), shadow2: new WeakSet(), shadow3: new WeakSet(), small: new WeakSet(),
};
let lastTurn = -Infinity;
/** For a harness (tools/lab): every geometry asked for, as its name and use, counted (`lab perf`'s wait names what
 *  kept it asking), and how many took what a geometry of the same content made (`alike`) */
export const DETAIL_ASKED = { count: 0, by: new Map<string, number>(), alike: 0, workerMs: 0, made: 0 };

/** The numbers `geometry`'s fewer triangles are made of: its points, normals, colours, map coordinates and corners
 *  (an attribute read out where it isn't plain floats). */
function contentOf(geometry: Geometry): string {
  const known = contents.get(geometry);
  if (known) return known;
  const { normal, color, uv } = geometry.attributes;
  const count = geometry.attributes.position.count;
  const index = geometry.index;
  const key = contentKey([
    positionsOf(geometry),
    normal ? numbersOf(normal, 3, count) : null,
    color ? numbersOf(color, 3, count) : null,
    uv ? numbersOf(uv, 2, count) : null,
    index ? numbersOf(index, 1, index.count) : count,
  ]);
  contents.set(geometry, key);
  return key;
}

/** `attribute`'s numbers as they are (a view of its own array, no copy) where it's plain, else read out
 *  (`lookPartOf`): what a content key hashes. */
function numbersOf(attribute: Geometry['attributes'][string], width: number, count: number): ArrayBufferView {
  const own = attribute instanceof Attribute ? attribute.array : null;
  if (ArrayBuffer.isView(own) && !(own instanceof DataView)) return own.subarray(0, count * attribute.itemSize);
  return lookPartOf(attribute, width, count).array;
}

/** The geometries asked for and not yet made. */
export function detailWaiting(): number {
  let count = waiting.length;
  for (const asks of making.values()) count += asks.length;
  return count;
}
/** what the worker is making, by the id it was sent with: its use and content's key */
const sent = new Map<number, string>();
let lastId = 0;
/** each ask's own key while sharing is off */
let lastApart = 0;
let worker: Worker | null = null;

if (typeof location !== 'undefined') {
  void import('meshoptimizer/simplifier').then(async ({ MeshoptSimplifier }) => {
    await MeshoptSimplifier.ready;
    simplifier = MeshoptSimplifier;
    version++;
  });
}

/** What `coarseIndex` and `farIndex` give now, as a number that changes when it does. */
export const shadowDetailVersion = (): number => version;

/**
 * Whether what `coarseIndex` (`use` 'shadow') or `farIndex` ('far') gives for `geometry` is settled: made (fewer
 * triangles, or none worth it), or every triangle held whole. A hero made again of his indices at each
 * `shadowDetailVersion` asks it, and once all his are settled leaves the version be: it moves on as any hero's are made,
 * and every hero built behind the lobby had each one already built merge his shadow again, 14 ms a frame
 * (`npm run lab -- lobbystart`).
 */
export const detailSettled = (geometry: Geometry, use: Use): boolean =>
  whole || (simplifier !== null && kept[use].has(keyOf(geometry)));

/** Whether every triangle is cast and drawn (`holdShadowsWhole`, `?shadowDetail=1`). */
export const shadowsWhole = (): boolean => whole;

/** For a harness (tools/lab): every triangle cast and drawn, as it was. */
export function holdShadowsWhole(held: boolean): void {
  if (whole === held) return;
  whole = held;
  version++;
}

/** `geometry`'s positions as floats, three to a vertex (an interleaved or a normalized attribute read out). */
function positionsOf(geometry: Geometry): Float32Array {
  const position = geometry.attributes.position;
  const plain = position instanceof Attribute && position.array instanceof Float32Array
    && position.itemSize === 3;
  if (plain) return position.array as Float32Array;
  const positions = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    positions[i * 3] = position.getX(i);
    positions[i * 3 + 1] = position.getY(i);
    positions[i * 3 + 2] = position.getZ(i);
  }
  return positions;
}

/** `geometry`'s normals, colours and map coordinates, each a copy of its own (`lookParts.ts`), or null where it
 *  has no normals: what a rung keeps as it keeps the shape. */
function lookPartsOf(geometry: Geometry): LookParts | null {
  const normal = geometry.attributes.normal;
  if (!normal) return null;
  const count = geometry.attributes.position.count;
  const colour = geometry.attributes.color;
  const uv = geometry.attributes.uv;
  return {
    count,
    normal: lookPartOf(normal, 3, count),
    colour: colour ? lookPartOf(colour, 3, count) : null,
    uv: uv ? lookPartOf(uv, 2, count) : null,
  };
}

/** `attribute`'s first `width` numbers of each of `count` vertices: its array copied whole where it's plain floats (a
 *  hero's are), else read out item by item. */
function lookPartOf(attribute: Geometry['attributes'][string], width: number, count: number): LookPart {
  const own = attribute instanceof Attribute && !attribute.normalized && attribute.itemSize >= width
    ? attribute.array : null;
  if (own instanceof Float32Array) return { array: own.slice(0, count * attribute.itemSize), size: attribute.itemSize };
  const array = new Float32Array(count * width);
  for (let i = 0; i < count; i++) {
    array[i * width] = attribute.getX(i);
    array[i * width + 1] = attribute.getY(i);
    if (width > 2) array[i * width + 2] = attribute.getZ(i);
  }
  return { array, size: width };
}

/** `geometry`'s index as its own list of corners (one made of its vertices in order where it has none), or null where
 *  it has too few triangles to be worth simplifying. */
function indexOf(geometry: Geometry, minTris = WORTH): Uint32Array | null {
  const own = geometry.index;
  const count = own ? own.count : geometry.attributes.position.count;
  if (count < minTris * 3) return null;
  const index = new Uint32Array(count);
  // (an index is whole numbers in a plain array: copied at once, not read item by item)
  if (own && own.itemSize === 1) index.set(own.array.subarray(0, count));
  else for (let i = 0; i < count; i++) index[i] = own ? own.getX(i) : i;
  return index;
}

/** `geometry`'s triangles simplified for `use` on the page, or null where it has too few or gives up too few. */
function simplified(simplify: Simplifier, geometry: Geometry, use: Use): Uint32Array | null {
  const index = indexOf(geometry, worthFor(use));
  const parts = DETAIL[use].rung ? lookPartsOf(geometry) : null;
  const looks = parts ? looksFrom(parts) : null;
  return index && simplifiedIndex(simplify, index, positionsOf(geometry), detailOf(geometry, use), looks);
}

/** The worker, started once: a reply kept as its geometry's fewer triangles; one that fails hands what it was making
 *  back to the page. */
function theWorker(): Worker | null {
  if (worker) return worker;
  try {
    worker = new Worker(new URL('./simplify.worker.ts', import.meta.url), { type: 'module', name: 'simplify' });
  } catch {
    detailWork.inWorker = false;
    return null;
  }
  worker.onmessage = (event: MessageEvent<SimplifyMade>) => {
    const key = sent.get(event.data.id);
    if (key === undefined) return;
    sent.delete(event.data.id);
    DETAIL_ASKED.workerMs += event.data.ms;
    DETAIL_ASKED.made++;
    madeFor(key, event.data.fewer);
    if (!making.size && !waiting.length) version++;
  };
  worker.onerror = () => {
    detailWork.inWorker = false;
    askAgain();
  };
  return worker;
}

/** What was made for `key` (a use and a content) kept for every geometry that asked for it. */
function madeFor(key: string, fewer: Uint32Array | null): void {
  shared.set(key, fewer);
  for (const ask of making.get(key) ?? []) kept[ask.use].set(keyOf(ask.geometry), fewer);
  making.delete(key);
}

/** What the worker was making asked for again (its late replies passed over). */
function askAgain(): void {
  for (const key of sent.values()) {
    waiting.unshift(...(making.get(key) ?? []));
    making.delete(key);
  }
  sent.clear();
}

/** `ask` answered by what a geometry of the same content made, joined to one of its content being made, or made: sent
 *  to the worker (`to`), or on the page. */
function take(to: Worker | null, ask: Ask): void {
  const content = DETAIL_SHARED.on ? contentOf(ask.geometry) : `apart ${++lastApart}`;
  const key = `${ask.use}|${content}`;
  const made = shared.get(key);
  if (made !== undefined) {
    kept[ask.use].set(keyOf(ask.geometry), made);
    DETAIL_ASKED.alike++;
    return;
  }
  const alike = making.get(key);
  if (alike) {
    alike.push(ask);
    DETAIL_ASKED.alike++;
    return;
  }
  making.set(key, [ask]);
  if (to) sendOff(to, ask, key);
  else madeFor(key, simplified(simplifier!, ask.geometry, ask.use));
}

/** `ask` sent to the worker to simplify (copies of its index and positions, handed over), or kept as having none worth
 *  making. */
function sendOff(to: Worker, { geometry, use }: Ask, key: string): void {
  const index = indexOf(geometry, worthFor(use));
  if (!index) {
    madeFor(key, null);
    return;
  }
  const positions = positionsOf(geometry).slice();
  const id = ++lastId;
  sent.set(id, key);
  const looks = DETAIL[use].rung ? lookPartsOf(geometry) : null;
  const message: SimplifyAsked = { id, index, positions, detail: detailOf(geometry, use), looks };
  const handed = [index.buffer, positions.buffer, ...(looks ? lookBuffers(looks) : [])];
  to.postMessage(message, handed);
}

/** For a harness (tools/lab): the fewer triangles made on the page from now on, what the worker was making asked for
 *  again there (its late replies passed over), so a run steps the same work on its fixed clock every time; `false`
 *  hands them to the worker again (`lab lobbystart`, which times what a player's page does). */
export function detailOnPage(onPage: boolean): void {
  detailWork.inWorker = !onPage && typeof Worker !== 'undefined';
  if (!onPage) return;
  askAgain();
}

/** For a harness's untimed wait (tools/lab): every geometry asked for made on the page now, in one go, where a frame
 *  gives it `SLICE_MS`; false where they're the worker's to make or the simplifier hasn't loaded. With 63 partners some
 *  50,000 are asked, 3 ms a frame made about 1.8 s of them in `lab perf`'s 600 frames, and its wait gave up. */
export function makeWaitingNow(): boolean {
  if (detailWork.inWorker || !simplifier) return false;
  if (!waiting.length) return true;
  while (waiting.length) take(null, waiting.shift()!);
  if (!making.size) version++;
  return true;
}

/** Whether fewer triangles are still being made (asked for and not yet come). */
export const detailPending = (): boolean => waiting.length > 0 || making.size > 0;

/** `geometry`'s fewer triangles for `use` if they're made, or null for its own, asked for then. */
function indexFor(geometry: Geometry, use: Use): Uint32Array | null {
  if (whole || !simplifier) return null;
  const known = kept[use].get(keyOf(geometry));
  if (known !== undefined) return known;
  // (a geometry whose content is known, asked for a use a geometry of that content has had made: taken at once)
  const content = DETAIL_SHARED.on ? contents.get(geometry) : undefined;
  const made = content === undefined ? undefined : shared.get(`${use}|${content}`);
  if (made !== undefined) {
    kept[use].set(keyOf(geometry), made);
    return made;
  }
  if (!asked[use].has(keyOf(geometry))) {
    asked[use].add(keyOf(geometry));
    waiting.push({ geometry, use });
    const name = `${geometry.name || 'unnamed'} ${use}`;
    DETAIL_ASKED.count++;
    DETAIL_ASKED.by.set(name, (DETAIL_ASKED.by.get(name) ?? 0) + 1);
  }
  return null;
}

/**
 * The triangles `geometry`'s shadow is cast from, as an index over its own vertices, or null for its own (too few to
 * be worth it, not made yet, every triangle asked for).
 */
export const coarseIndex = (geometry: Geometry): Uint32Array | null => indexFor(geometry, 'shadow');

/** The triangles `geometry` is drawn from seen from afar (`farDetail.ts`), as `coarseIndex` gives a shadow's. */
export const farIndex = (geometry: Geometry): Uint32Array | null => indexFor(geometry, 'far');

/** The triangles a foe's body drawn as one is drawn from seen from afar, looser than a hero's (`DETAIL.foe`). */
export const farFoeIndex = (geometry: Geometry): Uint32Array | null => indexFor(geometry, 'foe');

/** The triangles a foe's shadow caster casts from (`DETAIL.foeShadow`). */
export const coarseFoeIndex = (geometry: Geometry): Uint32Array | null => indexFor(geometry, 'foeShadow');

/** The triangles a hero's piece is drawn from at rung `rung` (0 to 3) of the screen's ladder (`heroLadder.ts`'s
 *  rungs 1 to 4). */
export const rungIndex = (geometry: Geometry, rung: 0 | 1 | 2 | 3): Uint32Array | null =>
  indexFor(geometry, `rung${rung}`);

/** The triangles a hero's piece casts from at rung `rung` (1 to 3 past the shadow's own: `sunRung`). */
export const shadowRungIndex = (geometry: Geometry, rung: 1 | 2 | 3): Uint32Array | null =>
  indexFor(geometry, `shadow${rung}`);

/** The triangles a small carved thing is drawn from across its room (`DETAIL.small`: a chess piece's). */
export const smallIndex = (geometry: Geometry): Uint32Array | null => indexFor(geometry, 'small');

/** Aggressive crowd-LOD triangles for GPU-instanced swarm foes (`DETAIL.swarm`). */
export const swarmFoeIndex = (geometry: Geometry): Uint32Array | null => indexFor(geometry, 'swarm');

/** Ultra-coarse far-tier triangles for distant / dense GPU-instanced swarm hordes (`DETAIL.swarmFar`). */
export const swarmFarFoeIndex = (geometry: Geometry): Uint32Array | null => indexFor(geometry, 'swarmFar');

/**
 * A frame's turn at the geometries asked for: `SLICE_MS` of them sent to the worker, or made on the page
 * (`detailWork`), by `perfClock` (the lab's page clock stands still within a frame, and there a frame does all that's
 * asked: a harness timing the frames puts the browser's in its place, `lab lobbystart`). Once none waits or is being
 * made, `shadowDetailVersion` moves on, and what was made of whole geometries meanwhile is made again.
 */
export function tickDetail(): void {
  if (!waiting.length || !simplifier) return;
  const start = perfClock.now();
  if (start - lastTurn < TURN_MS && start !== lastTurn) return;
  lastTurn = start;
  const to = detailWork.inWorker ? theWorker() : null;
  do take(to, waiting.shift()!);
  while (waiting.length && perfClock.now() - start < SLICE_MS);
  if (!waiting.length && !making.size) version++;
}

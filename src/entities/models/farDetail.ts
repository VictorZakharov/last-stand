// A hero seen from afar drawn from fewer triangles. On High he is about 140k, made for the views that stand beside him;
// from above, or across the hall on his plinth, a triangle of his is a fraction of a pixel, and the frame drew every
// one (from play, in the hall, three heroes in view: "1.3m not expected either"). Past `FAR.out` from the camera each
// of his meshes draws a geometry of the same vertices under an index of fewer triangles (`farIndex`, three's
// meshoptimizer: no vertex moved, so his colours, normals and skin are as they were), and its own again within
// `FAR.back`. A swap of geometry: no program, no material. `?farDetail=0` draws every triangle at any distance, for
// A/B.
import { DetailResidency } from '../../engine/pkg/bulwark.js';
import { perfClock } from '../../core/perfClock';
import { registeredWhole, setWholeGeometry } from './wholeGeometry';
import { Attribute, Geometry, InstancedMesh, Material, Mesh, Node } from '../../engine/api/index.ts';
import { ownerName } from '../../engine/slowMeshes';
import { G } from '../../state';
import {
  coarseFoeIndex, coarseIndex, detailPending, detailSettled, farFoeIndex, shadowDetailVersion, shadowsWhole, tickDetail,
} from './shadowDetail';
import { pieceRung, rungAt, rungSettled, shadowPieceRung, sunRung, TOP_RUNG } from './heroLadder';

/** how far from the camera he goes coarse, and how near he comes back whole (m): apart, so he never flips on a line.
 *  The close views stand 3 to 5 m off him; the view from above 18 and more. */
export const FAR = { out: 11, back: 9 };

/**
 * How a coarse geometry reaches the engine before it's drawn: `prepare` (the engine's `AHEAD.prepare`, set as it
 * starts; none on a page with no engine), at most `vertices` a frame of every hero's and foe's together, his
 * shadow's casters of fewer triangles (`casterGeometry`) among them. Made over many frames as the
 * simplifier gets to each, a dais hero's were found all at once and swapped in together, and the engine met 146 new
 * meshes in one frame's draw: 80 ms with the CPU 4 times slower (`npm run stalls -- --scenario lobby --cpu-slowdown
 * 4 --read "window.__slowMeshes()"`). A mesh goes coarse only once its geometry is handed over.
 */
export const farHandOver = {
  prepare: null as ((objects: readonly Node[]) => void) | null,
  vertices: 40000,
};

/** Shadow casters already handed over. Body levels belong to DetailResidency. */
const handed = new WeakSet<Geometry>();

/** the frame the hand-over's budget was last begun in (the browser's frame time, the game's clock), and what's left
 *  of it (vertices) */
let budgetFrame = -1;
let budgetGame = -1;
let budgetLeft = 0;

/** What's left of this frame's hand-over budget, begun afresh in a new frame: the browser's (its time is every task's
 *  of it) or the game's (its clock moved). By the browser's alone, the lab's frames, all stepped in one of its tasks,
 *  shared one budget: a hero's casters stayed waiting and he cast every triangle (`lab rustcheck`). */
function frameBudget(): number {
  const now = typeof document === 'undefined' ? 0 : Number(document.timeline?.currentTime ?? 0);
  if (now !== budgetFrame || G.time !== budgetGame) {
    budgetFrame = now;
    budgetGame = G.time;
    budgetLeft = farHandOver.vertices;
    levels.begin(0.5, 4);
  }
  return budgetLeft;
}

/** whether heroes go coarse at all (`?farDetail=0`: never; a harness's hold) */
export const farDetailOn = { on: typeof location === 'undefined' || !/[?&]farDetail=0/.test(location.search) };

/** Capture the projection too. The hall camera can have a different zoom from the village. */
export function detailAt(distance: number) {
  return {
    own: farDetailOn.on ? rungAt(0, distance, 'own') : 0,
    hands: farDetailOn.on ? rungAt(0, distance, 'hand') : 0,
  };
}

/** One hero's far detail: told how far the camera is each frame. */
export interface FarDetail {
  /** whether he's drawn coarse now */
  readonly far: boolean;
  /** the meshes that have a coarse geometry */
  readonly meshes: number;
  /** A spare's first close view. While focused, keep taking late worker results until interrupted. */
  prepareClose(view?: ReturnType<typeof detailAt>, focused?: boolean): Generator<void, void, undefined>;
  /** Settle the offstage body at its actual distance without consuming the live scene's upload queue. */
  poseOffstage(poses: Generator<void, void, undefined>): Generator<void, void, undefined>;
  update(distance: number): void;
  dispose(): void;
}

/** Foe shadow-caster meshes, which simplify with `DETAIL.foeShadow` rather than the close-up hero `DETAIL.shadow`. */
const foeCaster = new WeakSet<Mesh>();
/** each geometry's caster of fewer triangles (`coarseIndex` / `coarseFoeIndex`, or a hero's at the sun's rung), made
 *  once a use */
const casterOf = new WeakMap<Geometry, Geometry>();
/** the casters at the sun's rungs (`sunRung`), by rung */
const casterAtRung = new Map<number, WeakMap<Geometry, Geometry>>();
/** How a piece casts: the foes' own fewer triangles, a hero's, or a hero's at a rung the sun's map holds (2 to 4). */
type CasterUse = 'shadow' | 'foeShadow' | 2 | 3 | 4;

/** The casters made for `use`. */
function castersFor(use: CasterUse): WeakMap<Geometry, Geometry> {
  if (typeof use !== 'number') return casterOf;
  let kept = casterAtRung.get(use);
  if (!kept) casterAtRung.set(use, kept = new WeakMap());
  return kept;
}

/** `whole`'s index of fewer triangles for `use`, null till it's made. */
function casterIndex(whole: Geometry, use: CasterUse): Uint32Array | null {
  if (use === 'foeShadow') return coarseFoeIndex(whole);
  if (use === 'shadow') return coarseIndex(whole);
  return shadowPieceRung(whole, use);
}

/** Whether `whole`'s index for `use` is settled (made, or none worth making). */
function casterSettled(whole: Geometry, use: CasterUse): boolean {
  return detailSettled(whole, typeof use === 'number' ? `shadow${use - 1}` as 'shadow1' : use);
}
/** Meshes that asked for a shadow caster while its simplified index was still pending; redrawn once ready. */
const castersBuilding = new Map<Geometry, { use: CasterUse; meshes: Set<Mesh> }>();
let castersBuildingVersion = -1;

/**
 * The geometry a hero's or foe's `mesh` casts its shadow from under the Rust engine: its own vertices under the
 * shadow's fewer triangles (`coarseIndex` / `coarseFoeIndex`), or null where it casts as it's drawn (not registered,
 * a card cut by its picture, or its fewer triangles not made yet).
 */
export function casterGeometry(mesh: Mesh): Geometry | null {
  const whole = registeredWhole(mesh);
  if (!whole || shadowsWhole() || (mesh.material as Material).alphaTest > 0) return null;
  // (a hero's piece casts from the rung the sun's map holds, as his merged slots do: at the shadow's own 6 mm his
  // hands and hems cast 0.52M of the sun's 1.13M triangles with 63 partners round him)
  const sun = foeCaster.has(mesh) ? 0 : sunRung(0);
  return casterFor(mesh, whole, foeCaster.has(mesh) ? 'foeShadow' : sun ? sun as 2 | 3 | 4 : 'shadow');
}

/** The geometry `mesh` casts from for `use`, `whole`'s own vertices under fewer triangles, or null till it's made and
 *  handed over (asked for here). */
function casterFor(mesh: Mesh, whole: Geometry, use: CasterUse): Geometry | null {
  const kept = castersFor(use);
  const known = kept.get(whole);
  if (known && handed.has(known)) return known;
  if (known) {
    castersAsked.get(known)?.add(mesh);
    return null;
  }
  const index = casterIndex(whole, use);
  if (!index) {
    if (!casterSettled(whole, use)) {
      let pending = castersBuilding.get(whole);
      if (!pending) {
        pending = { use, meshes: new Set() };
        castersBuilding.set(whole, pending);
      }
      pending.meshes.add(mesh);
    }
    return null;
  }
  const caster = new Geometry();
  for (const name of Object.keys(whole.attributes)) caster.setAttribute(name, whole.attributes[name]);
  caster.setIndex(new Attribute(index, 1));
  caster.boundingSphere = whole.boundingSphere;
  caster.boundingBox = whole.boundingBox;
  caster.userData.shared = true;
  kept.set(whole, caster);
  // (cast whole till it's handed over: made here in the draw, a hero's were met all at once there, `farHandOver`)
  castersWaiting.push({ mesh, caster, forget: () => kept.delete(whole) });
  castersAsked.set(caster, new Set([mesh]));
  return null;
}

/** `mesh`'s caster of fewer triangles where one is made (a harness's, naming what the shadow drew: nothing asked). */
export const casterKnown = (mesh: Mesh): Geometry | undefined => {
  const whole = registeredWhole(mesh);
  if (!whole) return undefined;
  for (const kept of casterAtRung.values()) {
    const caster = kept.get(whole);
    if (caster) return caster;
  }
  return casterOf.get(whole);
};

/** Which of `mesh`'s casters of fewer triangles is handed over (asked with nothing made), 0 none: what its records
 *  are written under (`Draws.underOf`), so they're written again as it comes. The shadow's own (1) or the sun's rung's
 *  (the rung): read as the shadow's own alone, a hero's piece cast every triangle for good where it cast from the sun's
 *  rung, its records written again only as its geometry swapped between rungs; a piece the pool draws never does. */
export function casterHanded(mesh: Mesh): number {
  if (shadowsWhole()) return 0;
  const whole = registeredWhole(mesh);
  if (!whole) return 0;
  const sun = foeCaster.has(mesh) ? 0 : sunRung(0);
  const caster = sun ? casterAtRung.get(sun)?.get(whole) : casterOf.get(whole);
  return caster && handed.has(caster) ? sun || 1 : 0;
}

/** each caster still to be handed over, and the meshes that asked for it: drawn again once it is, as their records
 *  were written casting every triangle and are written again only as their geometry, material or flags move (a
 *  hero cast his whole body into the sun's map for good, `lab rustcheck`) */
const castersAsked = new WeakMap<Geometry, Set<Mesh>>();

/** the casters made and still to be handed over, each with a mesh it casts for, and how it's forgotten (made again if it's
 *  asked for again) */
const castersWaiting: { mesh: Mesh; caster: Geometry; forget: () => void }[] = [];

/** What the heroes' and foes' detail has done since the page loaded, for a harness (`lab perf --partners`): shows
 *  (each mesh's geometry set again), the rungs and casters handed to the engine, the geometries the models swapped in
 *  themselves, and the meshes each was for, by name. */
export const FAR_SAID = {
  shows: 0,
  finds: 0,
  rungsHanded: 0,
  castersHanded: 0,
  swaps: 0,
  handedNames: {} as Record<string, number>,
  swapNames: {} as Record<string, number>,
};

/** `name` counted once more in `names`. */
function countName(names: Record<string, number>, name: string): void {
  names[name] = (names[name] ?? 0) + 1;
}

// The vertex limit alone admits dozens of tiny index buffers at once. Select the requested
// level across the row and keep drawing the nearest finer resident one until it fits.
const levels = new DetailResidency<Geometry, Mesh>(() => perfClock.now(), (mesh, fewer) => {
  const standIn = new Mesh(fewer, mesh.material);
  standIn.name = mesh.name + ' afar';
  farHandOver.prepare?.([standIn]);
  budgetLeft -= fewer.attributes.position.count;
  FAR_SAID.rungsHanded++;
  countName(FAR_SAID.handedNames, 'apart: ' + standIn.name);
});

/** Some of the casters waiting handed over, `left` vertices at most: what's left of it. */
function handCastersOver(left: number): number {
  const ver = shadowDetailVersion();
  if (castersBuilding.size > 0 && castersBuildingVersion !== ver) {
    castersBuildingVersion = ver;
    for (const [whole, pending] of castersBuilding) {
      if (!casterSettled(whole, pending.use)) continue;
      castersBuilding.delete(whole);
      const index = casterIndex(whole, pending.use);
      if (index) {
        for (const mesh of pending.meshes) mesh.redraw();
      }
    }
  }
  while (castersWaiting.length && left > 0) {
    const { mesh, caster, forget } = castersWaiting.shift()!;
    if (handed.has(caster)) continue;
    // (all that asked were taken off him since: a dressed hero's own clothes, 285 of them with ten in the village)
    if (![...castersAsked.get(caster) ?? [mesh]].some((asked) => asked.parent)) {
      castersAsked.delete(caster);
      forget();
      continue;
    }
    const standIn = new Mesh(caster, mesh.material);
    standIn.name = `${ownerName(mesh)} cast`;
    farHandOver.prepare?.([standIn]);
    handed.add(caster);
    FAR_SAID.castersHanded++;
    countName(FAR_SAID.handedNames, standIn.name || 'unnamed');
    for (const asked of castersAsked.get(caster) ?? []) asked.redraw();
    castersAsked.delete(caster);
    left -= caster.attributes.position.count;
  }
  return left;
}

/** each geometry's coarse ones by rung, made once: a shared geometry (a head's) is every hero's */
const coarseOf = new WeakMap<Geometry, (Geometry | undefined)[]>();

/** `geometry`'s vertices under fewer triangles at rung `rung` (`heroLadder.ts`), or null where it has none to spare;
 *  `cards`: cut by a picture; `foe`: a foe's body, at its own looser detail (its one rung). */
function coarseGeometry(geometry: Geometry, cards: boolean, foe: boolean, rung: number): Geometry | null {
  let known = coarseOf.get(geometry);
  const kept = known?.[rung];
  if (kept) return kept;
  // (none yet where its index is still being made: asked again once `shadowDetailVersion` has moved on)
  const index = foe && !cards ? farFoeIndex(geometry) : pieceRung(geometry, rung, cards);
  if (!index) return null;
  const coarse = new Geometry();
  for (const name of Object.keys(geometry.attributes)) coarse.setAttribute(name, geometry.attributes[name]);
  coarse.setIndex(new Attribute(index, 1));
  coarse.boundingSphere = geometry.boundingSphere;
  coarse.boundingBox = geometry.boundingBox;
  // (named and marked as its own: the lab finds a piece by them, and a hero seen from above, built afresh, drew his
  // hood's coarse one, where `lab hood` found no hood)
  coarse.name = geometry.name;
  // (kept with the geometry it's of: let go by nothing, as a shared geometry is)
  coarse.userData = { ...geometry.userData, shared: true, caster: undefined };
  if (!known) coarseOf.set(geometry, known = []);
  known[rung] = coarse;
  return coarse;
}

/** What the engine's pool says of a hero's piece drawn on its own (`heroClusters.ts`, which sets `piece` as it
 *  loads): 'pooled', drawn whole by its clusters, the pool picking its level; 'waiting' for its rungs or its clusters;
 *  'no', not one the pool draws. */
export type PieceInPool = 'pooled' | 'waiting' | 'no';

/** The pool's say of a hero's piece: its mesh, its own geometry, its rungs and whether they're settled. */
export const farPool = {
  piece: null as ((mesh: Mesh, whole: Geometry, rungs: readonly (Geometry | null)[], settled: boolean) =>
    PieceInPool) | null,
  /** whether a hero's mesh is drawn on its own (`heroAsOne.ts`, which sets it): a piece merged into his slots, or a
   *  slot's own mesh (pooled as a slot, and merged anew as his gear changes), is never pooled as a piece. Offered
   *  every mesh under him, the pool took 10,000 geometries in the hall, 17M vertices, past the GPU's 2 GB buffer. */
  drawnApart: null as ((mesh: Mesh) => boolean) | null,
  /** whether the pool takes pieces now (`heroClusters.pieces`, the engine's backend): a piece's kept answer holds only
   *  while it does, or `--tune heroClusters.on=0` left every piece pooled */
  takes: null as (() => boolean) | null,
  /** a geometry's clusters let go of the pool (its piece swapped it for another) */
  release: null as ((geometry: Geometry) => void) | null,
  /** a hero's piece the pool may take one day, told as he's built (`heroClusters.ts`: its pool's pipelines made
   *  then, never at its first pooled frame, far into a fight) */
  may: null as ((mesh: Mesh) => void) | null,
};

/** how many times each hero's piece had its geometry swapped by its model (a glove put on, a fist shut) */
const swapsOf = new WeakMap<Mesh, number>();
/** a piece swapped more often than this stays out of the pool: a fist shuts on a geometry made for it each time, and
 *  every one was added to the pool and kept (17M vertices in the hall with 63 partners, past the GPU's 2 GB buffer) */
const SWAPS_POOLED = 2;

/** Whether `mesh` is part of a hand as it's drawn (under its `drawnHand` node, hands.ts `buildHand`). */
function inHand(mesh: Mesh): boolean {
  for (let up: Node | null = mesh; up; up = up.parent) if (up.userData.drawnHand) return true;
  return false;
}

/** Whether `mesh` can draw from fewer triangles: one material, and no detail of its own (`userData.ownDetail`: a grown
 *  head's, whose hair taken for a hero's pieces was gone once his look or his gear was put on again). */
function goesCoarse(mesh: Mesh): boolean {
  if (!mesh.isMesh || (mesh as InstancedMesh).isInstancedMesh) return false;
  if (Array.isArray(mesh.material) || mesh.userData.ownDetail) return false;
  return true;
}

/** `root`'s meshes (a hero's model), or the meshes listed (a foe's body drawn as one: `foe`, at its own looser
 *  detail), drawn from fewer triangles: a hero's by the rung of the ladder his size on the screen puts him on
 *  (`heroLadder.ts`), a foe's from afar. `whole`: drawn from every triangle at any distance (a boss), its shadow alone
 *  cast from fewer. */
export function farDetail(root: Node | readonly Mesh[], foe = false, whole = false): FarDetail {
  /** each mesh that goes coarse, with its own geometry and its rungs' (none at 0) */
  let pairs: Pair[] = [];
  /** Foes share one coarse level, primed before they recede. Heroes select their own live level. */
  let waiting: [Mesh, Geometry][] = [];
  let found = -1;
  /** whether every mesh's fewer triangles were settled as they were found (`detailSettled`), and whether every
   *  triangle was held whole then: found again at a new `shadowDetailVersion` only if not, or if that's changed */
  let settled = false;
  let wasWhole = false;
  /** the rung drawn now, and whether he's past `FAR` (what the drape and the pose's pace read); his hands' */
  let rung = 0;
  let handRung = 0;
  let far = false;
  let offstage = false;
  /** whether any piece still waits for the pool (its rungs or its clusters): shown each frame till none does */
  let poolWaiting = !foe;
  /** whether any piece is drawn by the pool: shown each frame so the pool turned off lets it go */
  let poolHeld = false;

  const show = (want: number, wantHands = want): void => {
    FAR_SAID.shows++;
    // All pieces see the same pool switch and sun texel size for this pass.
    const pooling = !!farPool.takes?.();
    const sun = pooling && !foe ? sunRung(want) : 0;
    poolWaiting = false;
    poolHeld = false;
    for (const pair of pairs) {
      if (!apartNow(pair)) continue;
      // (its rungs made again of the geometry swapped in: each is kept by the geometry it's of, so a fist that shuts
      // and opens makes them once; left none, a warrior moving drew his 14k hands whole at every rung)
      // (those not made yet are found again as the simplifier moves on)
      const before = pair.whole;
      if (ownGeometry(pair)) {
        farPool.release?.(before);
        pair.pool = undefined;
        swapsOf.set(pair.mesh, (swapsOf.get(pair.mesh) ?? 0) + 1);
        FAR_SAID.swaps++;
        countName(FAR_SAID.swapNames, pair.mesh.name || 'unnamed');
        makeRungs(pair);
        if (!pair.cards && !rungsSettled(pair.whole, pair.rungs.length)) settled = false;
      }
      // (a piece the pool draws is drawn whole, the pool picking its level: heroClusters.ts)
      const inPool = inThePool(pair, pooling);
      if (inPool === 'waiting') poolWaiting = true;
      if (inPool === 'pooled') poolHeld = true;
      const geometry = inPool === 'pooled' ? pair.whole : rungGeometry(pair, pair.hand ? wantHands : want, !foe);
      if (pair.mesh.geometry !== geometry) pair.mesh.geometry = geometry;
      // The roof mutes the distant dais. The draw cannot use a caster there. Leave any shared
      // geometry's existing caster alone, and check the sun again when this piece can cast.
      if (inPool === 'pooled' && pair.mesh.castShadow) castFromSunRung(pair, sun);
    }
    rung = want;
    handRung = wantHands;
  };

  /** A loose piece can start drawing after a change of gear. Recheck its role when the layer moves. */
  const apartNow = (pair: Pair): boolean => {
    if (foe || !farPool.drawnApart) return true;
    // (taken off him, as his own clothes are once his dressed body's come: asked again if it comes back)
    if (!pair.mesh.parent) {
      pair.mask = undefined;
      return pair.apart = false;
    }
    const mask = pair.mesh.layers.mask;
    if (pair.mask !== mask || pair.apart === undefined) {
      pair.mask = mask;
      pair.apart = farPool.drawnApart(pair.mesh);
    }
    return pair.apart;
  };

  /** The rungs available from the simplifier. Only foes prime their coarse level unconditionally. */
  const makeRungs = (pair: Pair): boolean => {
    let made = false;
    for (let at = 1; at < pair.rungs.length; at++) {
      const fewer = coarseGeometry(pair.whole, pair.cards, foe, at);
      pair.rungs[at] = fewer;
      if (!fewer) continue;
      made = true;
      if (foe && !levels.resident(fewer)) waiting.push([pair.mesh, fewer]);
    }
    return made;
  };

  /** What the pool says of `pair`, a hero's piece ('no' for a foe's). */
  const inThePool = (pair: Pair, pooling: boolean): PieceInPool => {
    if (!pooling) {
      if (pair.pool === 'pooled') farPool.release?.(pair.whole);
      pair.pool = undefined;
      pair.whole.userData.caster = undefined;
      return 'no';
    }
    if (pair.pool) return pair.pool;
    const said = askThePool(pair);
    if (said !== 'waiting') pair.pool = said;
    return said;
  };

  /** What the pool says of `pair` now. */
  const askThePool = (pair: Pair): PieceInPool => {
    if (foe || !farPool.piece) return 'no';
    const apart = farPool.drawnApart?.(pair.mesh) ?? false;
    if (!apart || (swapsOf.get(pair.mesh) ?? 0) > SWAPS_POOLED) {
      farPool.release?.(pair.whole);
      pair.whole.userData.caster = undefined;
      return 'no';
    }
    const settled = pair.cards || rungsSettled(pair.whole, pair.rungs.length);
    return farPool.piece(pair.mesh, pair.whole, pair.rungs, settled);
  };

  /** Whether `geometry`'s fewer triangles are settled at every rung (made, or none worth it). */
  const rungsSettled = (geometry: Geometry, rungs: number): boolean => {
    if (foe) return rungs < 2 || detailSettled(geometry, 'foe');
    for (let at = 1; at < rungs; at++) if (!rungSettled(geometry, at)) return false;
    return true;
  };

  /** The meshes found again (the simplifier has loaded, a harness's hold): each whole meanwhile. */
  const beginFind = (): ((object: Node) => void) => {
    FAR_SAID.finds++;
    const wholeChanged = found >= 0 && wasWhole !== shadowsWhole();
    show(0);
    pairs = [];
    waiting = [];
    found = shadowDetailVersion();
    settled = true;
    wasWhole = shadowsWhole();
    const rungs = whole ? 1 : foe ? 2 : TOP_RUNG + 1;
    return (object: Node): void => {
      const mesh = object as Mesh;
      if (!goesCoarse(mesh)) return;
      const mat = mesh.material as Material;
      setWholeGeometry(mesh, mesh.geometry);
      if (foe && mat.colorWrite === false) foeCaster.add(mesh);
      if (mat.colorWrite === false) {
        const use = foe ? 'foeShadow' : 'shadow';
        if (wasWhole) {
          if (wholeChanged) mesh.redraw();
          return;
        }
        if (!detailSettled(mesh.geometry, use)) {
          settled = false;
          // Kick off simplification immediately so shadow casters don't wait for a later redraw.
          if (foe) coarseFoeIndex(mesh.geometry);
          else coarseIndex(mesh.geometry);
        } else if (!casterHanded(mesh) || wholeChanged) {
          // Index is ready (or whole-shadows toggled back off): prompt `Draws` to pick up the simplified caster.
          casterGeometry(mesh);
          mesh.redraw();
        }
        return;
      }
      const cards = mat.alphaTest > 0;
      if (!cards && !rungsSettled(mesh.geometry, rungs)) settled = false;
      const pair: Pair = {
        mesh, whole: mesh.geometry, cards, rungs: new Array<Geometry | null>(rungs).fill(null), hand: inHand(mesh),
      };
      if (!foe) farPool.may?.(mesh);
      if (makeRungs(pair)) pairs.push(pair);
    };
  };

  const find = (): void => {
    const visit = beginFind();
    if (Array.isArray(root)) root.forEach(visit);
    else (root as Node).traverse(visit);
  };

  /** Only a new, offstage build can pause discovery. A live update or a focus change must always
   *  see complete pairs. Keep the detail revision from the start so late worker replies get noticed. */
  function* findBehind(): Generator<void, void, undefined> {
    const visit = beginFind();
    const pieces: Mesh[] = [];
    const collect = (part: Node) => { if ((part as Mesh).isMesh) pieces.push(part as Mesh); };
    if (Array.isArray(root)) root.forEach(collect);
    else (root as Node).traverse(collect);
    let complete = false;
    try {
      for (let i = 0; i < pieces.length; i++) {
        if (i && i % 24 === 0) yield;
        visit(pieces[i]);
      }
      complete = true;
    } finally {
      if (!complete) { found = -1; settled = false; }
    }
  }

  return {
    get far() { return far; },
    get meshes() { return pairs.length; },
    *prepareClose(view, focused = false) {
      if (detailPending()) tickDetail();
      if (!focused && found < 0) yield* findBehind();
      else find();
      yield;
      // A display and a focused spare know their first view. Prime just its best available
      // level. An unfocused spare can use one allowance on nearby levels.
      let left = frameBudget();
      for (;;) {
        for (const pair of pairs) {
          if (!apartNow(pair)) continue;
          const limit = view ? (pair.hand ? view.hands : view.own) : TOP_RUNG;
          for (let i = 1; i <= limit; i++) {
            const level = pair.rungs[view ? limit + 1 - i : i];
            if (!level) continue;
            if (!levels.resident(level)) {
              const available = frameBudget();
              if (!focused && (available <= 0 || (!view && left <= 0))) break;
              if (focused && available <= 0) do { yield; } while (frameBudget() <= 0);
              levels.prepare(pair.mesh, level);
              left -= level.attributes.position.count;
              yield;
            }
            if (view) break;
          }
        }
        // The spare is already registered and hidden. Apply loose meshes here too so
        // their draw records can settle before Enter. update() checks the live view.
        if (focused && view) show(view.own, view.hands);
        else show(0);
        if (!focused || (settled && wasWhole === shadowsWhole())) return;
        while (found === shadowDetailVersion()) yield;
        find();
        yield;
      }
    },
    *poseOffstage(poses) {
      offstage = true;
      try { yield* poses; }
      finally { offstage = false; }
    },
    update(distance) {
      far = farDetailOn.on && distance > (far ? FAR.back : FAR.out);
      // The pose uses distance for cloth and animation. No view can draw a level yet.
      if (offstage) return;
      // (the Rust engine draws each part on its own: fewer triangles from afar)
      // (only tick simplifier or upload queues when work is actually pending: avoids 300+ DOM/budget checks per frame)
      if (detailPending()) tickDetail();
      const ver = shadowDetailVersion();
      if (found !== ver && (!settled || wasWhole !== shadowsWhole())) find();
      const want = !farDetailOn.on ? 0 : foe ? (far ? 1 : 0) : rungAt(rung, distance, 'own');
      const wantHands = !farDetailOn.on || foe ? want : rungAt(handRung, distance, 'hand');
      if (castersWaiting.length || (castersBuilding.size && castersBuildingVersion !== ver)) {
        budgetLeft = handCastersOver(frameBudget());
      }
      let changed = false;
      if (waiting.length) {
        frameBudget();
        while (waiting.length && budgetLeft > 0) {
          const [mesh, fewer] = waiting.shift()!;
          levels.prepare(mesh, fewer);
          changed = true;
        }
      }
      const active = !foe && (want || wantHands || poolWaiting || poolHeld);
      if (changed || want !== rung || wantHands !== handRung || active) {
        if (!foe && (want || wantHands)) frameBudget();
        show(want, wantHands);
      }
    },
    dispose() {
      show(0);
      pairs = [];
      waiting = [];
    },
  };
}

/** A mesh of a model that goes coarse: its own geometry, whether it's cards cut by a picture, and its rungs' geometries
 *  (null at 0, and where none has fewer). */
interface Pair {
  mesh: Mesh;
  whole: Geometry;
  cards: boolean;
  rungs: (Geometry | null)[];
  /** whether it's part of a hand as drawn (`drawnHand`), on the hands' rung */
  hand: boolean;
  /** whether it's drawn on its own (`farPool.drawnApart`), read as its layers were (`mask`): a piece merged away
   *  into his slots is never drawn, so neither shown nor handed over. In the hall with 63 partners its rungs were 80% of
   *  what was handed to the engine, 23 a frame long after every hero had settled, each made buffers of its own, and
   *  every hero's show walked them every frame */
  apart?: boolean;
  mask?: number;
  /** what the pool said of it, once settled ('pooled' or 'no'): asked again only as its geometry is swapped. Asked
   *  every frame, every hero's every piece built its levels' signature, and the hall's update went 8.8 ms to 14.5 */
  pool?: PieceInPool;
}

/** `pair`'s mesh's own geometry taken again where the model swapped it itself (a hand's skin for its tips as a glove is
 *  put on, `bare` in `hands.ts`): its rungs made of it, and a rung's points kept as the own geometry's now are (a fist
 *  shut lays its own points and colours, `shut` in `hands.ts`): whether it was swapped. */
function ownGeometry(pair: Pair): boolean {
  const drawn = pair.mesh.geometry;
  if (drawn === pair.whole || pair.rungs.includes(drawn)) return false;
  pair.whole = drawn;
  setWholeGeometry(pair.mesh, drawn);
  for (let at = 1; at < pair.rungs.length; at++) pair.rungs[at] = null;
  return true;
}

/** A pooled piece's shadow cast from the rung the sun's map holds (`sunRung`), of the shadow's own triangles there, as
 *  his merged caster's are, so it casts alike merged or on its own: the pool casts nothing, and the piece's own record
 *  cast its whole geometry. Named on the geometry (`userData.caster`, read by the engine's draws), its mesh written
 *  again as it changes. */
function castFromSunRung(pair: Pair, sun: number): void {
  const caster = sun ? casterFor(pair.mesh, pair.whole, sun as 2 | 3 | 4) ?? undefined : undefined;
  if (pair.whole.userData.caster === caster) return;
  pair.whole.userData.caster = caster;
  pair.mesh.redraw();
}

/** The geometry `pair` is drawn from at rung `want`: the nearest rung under it that's made and handed over, its points
 *  as its own geometry's now, or its own. */
function rungGeometry(pair: Pair, want: number, live: boolean): Geometry {
  const fewer = levels.select(pair.mesh, pair.rungs, want, live && budgetLeft > 0);
  if (!fewer) return pair.whole;
  matchAttributes(pair.whole, fewer);
  return fewer;
}

/** `fewer`'s attributes made `whole`'s where `whole`'s were swapped since it was made (it shares them). */
function matchAttributes(whole: Geometry, fewer: Geometry): void {
  for (const name in whole.attributes) {
    if (fewer.attributes[name] !== whole.attributes[name]) fewer.setAttribute(name, whole.attributes[name]);
  }
}

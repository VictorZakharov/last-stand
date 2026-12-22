// A geometry's triangles under fewer (meshoptimizer's own build: the vertices kept as they are, an index of fewer
// triangles over them), from its index and positions alone: made on the page or in a worker (`simplify.worker.ts`),
// the same either way. `shadowDetail.ts` says what for.

/** what to keep: the share of the triangles, how far from the surface a kept triangle may lie (m), and the same for the
 *  grid a piece falls back to */
export interface Detail {
  share: number;
  error: number;
  sloppy: number;
  /** the most triangles a geometry is aimed at, whatever its share */
  most?: number;
  /** a rung of the screen's ladder (`heroLadder.ts`): as few triangles as `error` allows, a piece smaller than it
   *  let go whole (meshoptimizer's `Prune`), the grid taken where it gives fewer */
  rung?: boolean;
}

/** the most of its triangles a simplified piece may keep to be worth keeping */
const WORTH_UNDER = 0.8;

export type Simplifier = typeof import('meshoptimizer/simplifier').MeshoptSimplifier;

/** `index`'s triangles over `positions` (three floats a vertex) simplified to `detail`, or null where they give up too
 *  few. */
/** A geometry's normals, colours and map coordinates, `LOOK_FLOATS` a vertex (a colour of none white, none 0), that
 *  a rung keeps as it keeps its shape: simplified by its shape alone the warrior's face went dark at 1 cm, its paint
 *  slid off its eyes, and his axe's edge and his belt's studs lost their maps (`lab ladder`'s pictures apart). */
export type Looks = Float32Array;

/** each of a vertex's looks' weight against its place (m of error a unit of it is worth), as a share of the rung's
 *  error: a normal turned a quarter or a colour a quarter off its own costs as much as the rung's error */
const LOOK_WEIGHTS = [10, 10, 10, 4, 4, 4, 1000, 1000];

/** the floats of a vertex's looks: its normal, its colour, its map's place */
export const LOOK_FLOATS = LOOK_WEIGHTS.length;

export function simplifiedIndex(simplify: Simplifier, index: Uint32Array, positions: Float32Array,
  detail: Detail, looks: Looks | null = null): Uint32Array | null {
  if (detail.rung) return rungIndex(simplify, index, positions, detail, looks);
  const count = index.length;
  const target = Math.max(3, Math.floor(Math.min((count / 3) * detail.share, detail.most ?? Infinity)) * 3);
  let [fewer] = simplify.simplify(index, positions, 3, target, detail.error, ['ErrorAbsolute']);
  // (a piece of faces that share no vertices, each its own normals', gives up few that way: by a grid of its points
  // then, which keeps its outline and its vertices' normals and nothing of its faces' edges)
  if (fewer.length > target * 1.6) {
    const scale = Math.max(simplify.getScale(positions, 3), 1e-6);
    const [sloppy] = simplify.simplifySloppy(index, positions, 3, null, target, detail.sloppy / scale);
    // (unless it gave up most of a small/thin piece: a thin one falls into a cell or two of the grid; large dense
    // meshes such as foliage canopies still keep >= 60 triangles so they aren't rejected back to 100% full detail;
    // far swarm silhouettes allow a looser floor so disconnected sub-parts like armor plates don't stall at ~70%)
    const floor = detail.sloppy >= 0.06 ? Math.min(target * 0.4, 36) : Math.min(target * 0.6, 180);
    // (and only where it is the fewer: held to its cell, the grid left the Barkhide Hulk's bark 11,200 triangles
    // where the first way had left it 3,800)
    if (sloppy.length >= floor && sloppy.length < fewer.length) fewer = sloppy;
  }
  return fewer.length <= count * WORTH_UNDER ? fewer.slice() : null;
}

/** a point's place and looks are taken as the same within this (m, and a colour's or a map place's unit) */
const WELD_WITHIN = 1e-5;

/** A piece's points welded by their place: its triangles over the welded points alone, those points' places and
 *  looks, and for each the point it stands for. */
export interface Welded {
  index: Uint32Array;
  positions: Float32Array;
  looks: Looks;
  /** each welded point's own point among the piece's */
  back: Uint32Array;
}

/** `index` over its points welded by their place, each place the first point there's looks, and the triangles left of
 *  no size dropped: a merged hero's pieces with no index of their own (each triangle its own three points) differ in
 *  their looks corner by corner, and welded only where those matched too, his heaviest gave up none. The welded points
 *  are a buffer of their own: left among their twins in the piece's, the simplifier took each place's twins for a seam
 *  and collapsed nothing. */
export function welded(index: Uint32Array, positions: Float32Array, looks: Looks): Welded {
  const points = positions.length / 3;
  // (keyed by a hash of the snapped place, each bucket's points compared: a string key a point was most of a
  // hero's rungs' time, on the page and in the worker)
  const byPlace = new Map<number, number[]>();
  const to = new Uint32Array(points);
  const back: number[] = [];
  const snapped = new Int32Array(points * 3);
  for (let at = 0; at < snapped.length; at++) snapped[at] = Math.round(positions[at] / WELD_WITHIN);
  const same = (one: number, point: number): boolean => {
    const first = back[one] * 3;
    const second = point * 3;
    return snapped[first] === snapped[second] && snapped[first + 1] === snapped[second + 1]
      && snapped[first + 2] === snapped[second + 2];
  };
  for (let point = 0; point < points; point++) {
    const key = Math.imul(snapped[point * 3], 73856093) ^ Math.imul(snapped[point * 3 + 1], 19349663)
      ^ Math.imul(snapped[point * 3 + 2], 83492791);
    const bucket = byPlace.get(key);
    let one = bucket?.find((earlier) => same(earlier, point));
    if (one === undefined) {
      one = back.length;
      back.push(point);
      if (bucket) bucket.push(one);
      else byPlace.set(key, [one]);
    }
    to[point] = one;
  }
  const kept: number[] = [];
  for (let at = 0; at < index.length; at += 3) {
    const [a, b, c] = [to[index[at]], to[index[at + 1]], to[index[at + 2]]];
    if (a !== b && b !== c && a !== c) kept.push(a, b, c);
  }
  const placed = new Float32Array(back.length * 3);
  const looked = new Float32Array(back.length * LOOK_FLOATS);
  back.forEach((point, one) => {
    placed.set(positions.subarray(point * 3, point * 3 + 3), one * 3);
    looked.set(looks.subarray(point * LOOK_FLOATS, (point + 1) * LOOK_FLOATS), one * LOOK_FLOATS);
  });
  return { index: Uint32Array.from(kept), positions: placed, looks: looked, back: Uint32Array.from(back) };
}

/** the most a connected part is simplified by: this share of its box's least side */
const PART_SHARE = 0.05;
/** how many times the first rung's error is halved for a part too small for it, before the part is kept whole */
const HALVINGS = 3;
/** the first rung's error (m): a part's halvings are counted against it on every rung (`partsBySize`) */
export const FIRST_RUNG_ERROR = 0.004;

/** A group of triangles and the error they're simplified by: 0 for none (kept whole). */
export interface PartGroup {
  index: Uint32Array;
  error: number;
}

/** Each point's part: the triangles joined through shared points, its root a point of it. */
function partRoots(index: Uint32Array, points: number): (point: number) => number {
  const parent = new Int32Array(points);
  for (let point = 0; point < points; point++) parent[point] = point;
  const rootOf = (point: number): number => {
    let root = point;
    while (parent[root] !== root) root = parent[root];
    while (parent[point] !== root) {
      const next = parent[point];
      parent[point] = root;
      point = next;
    }
    return root;
  };
  for (let at = 0; at < index.length; at += 3) {
    const first = rootOf(index[at]);
    for (let corner = 1; corner < 3; corner++) {
      const other = rootOf(index[at + corner]);
      if (other !== first) parent[other] = first;
    }
  }
  return rootOf;
}

/** Each part's box's least and most sides, by its root. */
function partSides(positions: Float32Array, rootOf: (point: number) => number): { least: Float32Array;
  most: Float32Array } {
  const points = positions.length / 3;
  const low = new Float32Array(points * 3).fill(Infinity);
  const high = new Float32Array(points * 3).fill(-Infinity);
  for (let point = 0; point < points; point++) {
    const root = rootOf(point) * 3;
    for (let axis = 0; axis < 3; axis++) {
      const value = positions[point * 3 + axis];
      if (value < low[root + axis]) low[root + axis] = value;
      if (value > high[root + axis]) high[root + axis] = value;
    }
  }
  const least = new Float32Array(points);
  const most = new Float32Array(points);
  for (let root = 0; root < points; root++) {
    const sides = [0, 1, 2].map((axis) => high[root * 3 + axis] - low[root * 3 + axis]);
    least[root] = Math.min(...sides);
    most[root] = Math.max(...sides);
  }
  return { least, most };
}

/** `index`'s triangles in groups by the connected parts they make, each part simplified by no more than
 *  `PART_SHARE` of its box's least side at the first rung: its `error`, or that halved as often as it takes
 *  (`HALVINGS` at most, past them kept whole, error 0), and every rung's error halved as often. A rung is picked
 *  where its error covers as many pixels as the first's where it's picked, so each part is drawn there as the first
 *  draws it: held to its share in metres on every rung, the 2.5 and 6 cm rungs simplified almost no part (few are
 *  50 cm thick), and the top rung held more of a hero than the first, the ranger's merged slots 29k on rung 1 and
 *  59k on rung 4, the warrior's hands whole. At 4 mm the staff's gold bands, open rings 8 cm across round a haft a few millimetres
 *  narrower, went from 16 sides to 8, their flats sank in the haft and the bands were gone; the quivers' rims and the
 *  axes' edges likewise, on the nearest heroes' first rung (#1589). A part smaller than the error every way stays with
 *  the rung's own, which lets it go (`Prune`). The groups come largest error first. */
export function partsBySize(index: Uint32Array, positions: Float32Array, error: number,
  first = FIRST_RUNG_ERROR): PartGroup[] {
  const points = positions.length / 3;
  const rootOf = partRoots(index, points);
  const { least, most } = partSides(positions, rootOf);
  const halvingsOf = (root: number): number => {
    if (most[root] < error) return 0;
    const allowed = least[root] * PART_SHARE;
    let halvings = 0;
    while (halvings <= HALVINGS && first / 2 ** halvings > allowed) halvings++;
    return halvings;
  };
  const byHalvings: number[][] = Array.from({ length: HALVINGS + 2 }, () => []);
  for (let at = 0; at < index.length; at += 3) {
    byHalvings[halvingsOf(rootOf(index[at]))].push(index[at], index[at + 1], index[at + 2]);
  }
  const groups: PartGroup[] = [];
  byHalvings.forEach((triangles, halvings) => {
    if (!triangles.length) return;
    const kept = halvings > HALVINGS ? 0 : error / 2 ** halvings;
    groups.push({ index: Uint32Array.from(triangles), error: kept });
  });
  return groups;
}

/** `index`'s triangles over `positions` as few as `detail.error` allows (a rung of the ladder), or null where they
 *  give up too few: by the surface (its pieces smaller than the error let go) or by a grid of its points, which a
 *  piece of faces that share no vertices needs, whichever keeps fewer. */
function rungIndex(simplify: Simplifier, index: Uint32Array, positions: Float32Array,
  detail: Detail, looks: Looks | null): Uint32Array | null {
  const count = index.length;
  const flags: ('ErrorAbsolute' | 'Prune')[] = ['ErrorAbsolute', 'Prune'];
  // (over its points welded by their place: a procedural piece's faces each have their own, and the simplifier
  // collapses no edge across such a split, so 6 cm of error kept 38% of a hero, 42 to 46k)
  const weights = LOOK_WEIGHTS.map((weight) => weight * detail.error);
  let fewer: Uint32Array;
  if (looks) {
    const joined = welded(index, positions, looks);
    const kept: Uint32Array[] = partsBySize(joined.index, joined.positions, detail.error).map((group) => {
      if (!group.error) return group.index;
      // (a group all of whose triangles weld to no size keeps none: the simplifier asserts on a target past them)
      const target = Math.min(3, group.index.length);
      const [over] = simplify.simplifyWithAttributes(group.index, joined.positions, 3, joined.looks,
        LOOK_FLOATS, weights, null, target, group.error, flags);
      return over;
    });
    const all = new Uint32Array(kept.reduce((sum, part) => sum + part.length, 0));
    let at = 0;
    for (const part of kept) {
      all.set(part, at);
      at += part.length;
    }
    fewer = all.map((one) => joined.back[one]);
  } else {
    [fewer] = simplify.simplify(index, positions, 3, 3, detail.error, flags);
  }
  // (by a grid only where the surface gave up little and has no looks of its own to lose: faces sharing no vertices)
  if (!looks && fewer.length > count * 0.5) {
    const scale = Math.max(simplify.getScale(positions, 3), 1e-6);
    const [sloppy] = simplify.simplifySloppy(index, positions, 3, null, 3, detail.sloppy / scale);
    if (sloppy.length < fewer.length) fewer = sloppy;
  }
  return fewer.length <= count * WORTH_UNDER ? fewer.slice() : null;
}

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
  /** a rung's hold on a piece's looks, as a share of what the rung lets them be off by (1 unset: `LOOK_WEIGHTS`) */
  looks?: number;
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

/** a point's place is taken as the same within this (m), and its looks within `LOOK_WITHIN` (their own units) */
const WELD_WITHIN = 1e-5;
const LOOK_WITHIN = 1e-3;

/** A piece's points joined where they're alike in place and looks: its triangles over the joined points alone, those
 *  points' places and looks, and for each the point it stands for. */
export interface Welded {
  index: Uint32Array;
  positions: Float32Array;
  looks: Looks;
  /** each joined point's own point among the piece's */
  back: Uint32Array;
  /** each joined point's place, as the first joined point standing there: twins across a hard edge or a map's seam
   *  share it */
  place: Uint32Array;
}

/** `rows`' distinct rows of `width` whole numbers: for each row the number of the first like it among the distinct,
 *  and each distinct row's own first row. Keyed by a hash, each bucket's rows compared: a string key a point was most
 *  of a hero's rungs' time, on the page and in the worker. */
function distinctRows(rows: Int32Array, width: number): { to: Uint32Array; firsts: number[] } {
  const count = rows.length / width;
  const byHash = new Map<number, number[]>();
  const to = new Uint32Array(count);
  const firsts: number[] = [];
  const alike = (one: number, row: number): boolean => {
    for (let at = 0; at < width; at++) if (rows[firsts[one] * width + at] !== rows[row * width + at]) return false;
    return true;
  };
  for (let row = 0; row < count; row++) {
    let hash = 0;
    for (let at = 0; at < width; at++) hash = Math.imul(hash ^ rows[row * width + at], 73856093) ^ (hash >>> 15);
    const bucket = byHash.get(hash);
    let one = bucket?.find((earlier) => alike(earlier, row));
    if (one === undefined) {
      one = firsts.length;
      firsts.push(row);
      if (bucket) bucket.push(one);
      else byHash.set(hash, [one]);
    }
    to[row] = one;
  }
  return { to, firsts };
}

/** `index` over its points joined where both their place and their looks are alike, and the triangles left of no size
 *  dropped. A merged hero's pieces with no index of their own (each triangle its own three points) are joined where
 *  their surface is smooth, and keep a point a look at a hard edge or a map's seam: joined there too, each place took
 *  its first point's looks, and a rung's straps lost their faces' own normals and their picture (40 to 70% of the
 *  warrior's leather shaded as another face, his wrists' wraps as cords, his pouch's flap bright orange, the nearest
 *  hero always). Twins at one place are given it to the last bit, as the simplifier finds them by it. The joined
 *  points are a buffer of their own: left among their twins in the piece's, it took each place's twins for a seam and
 *  collapsed nothing. */
export function welded(index: Uint32Array, positions: Float32Array, looks: Looks): Welded {
  const points = positions.length / 3;
  const width = 3 + LOOK_FLOATS;
  const snapped = new Int32Array(points * width);
  for (let point = 0; point < points; point++) {
    for (let axis = 0; axis < 3; axis++) {
      snapped[point * width + axis] = Math.round(positions[point * 3 + axis] / WELD_WITHIN);
    }
    for (let look = 0; look < LOOK_FLOATS; look++) {
      snapped[point * width + 3 + look] = Math.round(looks[point * LOOK_FLOATS + look] / LOOK_WITHIN);
    }
  }
  const { to, firsts: back } = distinctRows(snapped, width);
  const places = new Int32Array(back.length * 3);
  back.forEach((point, one) => places.set(snapped.subarray(point * width, point * width + 3), one * 3));
  const standing = distinctRows(places, 3);
  const place = standing.to.map((at) => standing.firsts[at]);
  const kept: number[] = [];
  for (let at = 0; at < index.length; at += 3) {
    const [a, b, c] = [to[index[at]], to[index[at + 1]], to[index[at + 2]]];
    if (place[a] !== place[b] && place[b] !== place[c] && place[a] !== place[c]) kept.push(a, b, c);
  }
  const placed = new Float32Array(back.length * 3);
  const looked = new Float32Array(back.length * LOOK_FLOATS);
  back.forEach((point, one) => {
    const stands = back[place[one]];
    placed.set(positions.subarray(stands * 3, stands * 3 + 3), one * 3);
    looked.set(looks.subarray(point * LOOK_FLOATS, (point + 1) * LOOK_FLOATS), one * LOOK_FLOATS);
  });
  return { index: Uint32Array.from(kept), positions: placed, looks: looked, back: Uint32Array.from(back), place };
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
 *  the rung's own, which lets it go (`Prune`). The groups come largest error first. `corners`: the same triangles by
 *  other corners, which the groups are given by (a piece's own, where `index` joins those at one place). */
export function partsBySize(index: Uint32Array, positions: Float32Array, error: number,
  corners = index): PartGroup[] {
  const points = positions.length / 3;
  const rootOf = partRoots(index, points);
  const { least, most } = partSides(positions, rootOf);
  const halvingsOf = (root: number): number => {
    if (most[root] < error) return 0;
    const allowed = least[root] * PART_SHARE;
    let halvings = 0;
    while (halvings <= HALVINGS && FIRST_RUNG_ERROR / 2 ** halvings > allowed) halvings++;
    return halvings;
  };
  const byHalvings: number[][] = Array.from({ length: HALVINGS + 2 }, () => []);
  for (let at = 0; at < index.length; at += 3) {
    byHalvings[halvingsOf(rootOf(index[at]))].push(corners[at], corners[at + 1], corners[at + 2]);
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
  const fewer = looks ? rungByLooks(simplify, index, positions, detail, looks)
    : rungByShape(simplify, index, positions, detail);
  return fewer.length <= index.length * WORTH_UNDER ? fewer : null;
}

/** A rung of a piece with looks: each of its parts simplified at its own error (`partsBySize`), over its points joined
 *  where they're alike (`welded`). Across a hard edge or a map's seam the simplifier collapses the twins together and
 *  each side keeps looks of its own (`Permissive`): without it no edge across such a split goes, and 6 cm of error
 *  kept 38% of a hero, 42 to 46k. */
function rungByLooks(simplify: Simplifier, index: Uint32Array, positions: Float32Array,
  { error, looks: held = 1 }: Detail, looks: Looks): Uint32Array {
  const weights = LOOK_WEIGHTS.map((weight) => (weight * error) / held);
  const joined = welded(index, positions, looks);
  const byPlace = joined.index.map((one) => joined.place[one]);
  const kept = partsBySize(byPlace, joined.positions, error, joined.index).map((group) => {
    if (!group.error) return group.index;
    // (a group all of whose triangles weld to no size keeps none: the simplifier asserts on a target past them)
    const target = Math.min(3, group.index.length);
    const [over] = simplify.simplifyWithAttributes(group.index, joined.positions, 3, joined.looks,
      LOOK_FLOATS, weights, null, target, group.error, ['ErrorAbsolute', 'Prune', 'Permissive']);
    return over;
  });
  const all = new Uint32Array(kept.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of kept) {
    all.set(part, at);
    at += part.length;
  }
  return all.map((one) => joined.back[one]);
}

/** A rung of a piece with no looks to lose: by its surface, or by a grid of its points where that gave up little
 *  (faces sharing no vertices). */
function rungByShape(simplify: Simplifier, index: Uint32Array, positions: Float32Array, detail: Detail): Uint32Array {
  const [fewer] = simplify.simplify(index, positions, 3, 3, detail.error, ['ErrorAbsolute', 'Prune']);
  if (fewer.length <= index.length * 0.5) return fewer.slice();
  const scale = Math.max(simplify.getScale(positions, 3), 1e-6);
  const [sloppy] = simplify.simplifySloppy(index, positions, 3, null, 3, detail.sloppy / scale);
  return (sloppy.length < fewer.length ? sloppy : fewer).slice();
}

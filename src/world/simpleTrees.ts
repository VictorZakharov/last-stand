// The simple tree (`simpleTrees` in data/quality.ts): a tree's model made anew of a few pieces, for the levels that
// draw it in place of the grown one. Its trunk is the grown trunk's own, a few rings of a few sides, its first limbs
// each a three-sided taper, its twigs gone; its crown a few leafy lumps where the grown tree's leaf cards stood, each a
// coarse ball with a few big cards round it for a ragged edge. Each is drawn in the grown tree's own bark and leaf
// materials (a lump's faces lie on the middle of the leaves' picture, where it's all leaves), so a quality switches it
// live by a swap of geometry, no program made, and the tree stands where it stood: its trunk, which a body and an arrow
// meet, is the grown one's.
import { Attribute, Geometry, mergeGeometries, Mesh, Quat, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../util';
import type { TreeKind } from './ezTrees';
import { lumpy } from './propKit';

/** the rings kept up a branch and the sides round it: the trunk's, a first limb's */
const TRUNK = { rings: 4, round: 5 };
const LIMB = { rings: 3, round: 3 };

/** a crown's lumps: how many, each ball's detail (an icosahedron's: 0 is 20 faces, 1 is 80) and how lumpy, the cards
 *  round each and their size against the lump's */
const CROWN = { lumps: 8, detail: 0, lumpy: 0.12, cards: 5, card: 1.5 };
/** a lump's size by its leaves' spread about its middle (their root mean square, across and up), and by a card's reach;
 *  taller than the spread (`up`, `flattest`) so a crown's underside comes down as far as the grown cards hang: at 1.6 and
 *  0.6 the lumps stopped short of them and sky showed under the crowns (#1156) */
const LUMP = { across: 1.3, up: 2.3, card: 0.3, flattest: 0.9 };
/** a lump's soft normals: out from its middle, steeper up and down (`up`), tipped up by `tip` of its width */
const SOFT = { up: 1.3, tip: 0.15 };
/** a crown's own shade, baked into its vertices' colour: the sky's light reaching a point through the lumps' leaves
 *  (`rays` ways up, each dimmed by `thick` of the way it goes through leaves, a lump's width taking 1/e of it at
 *  `thick` 1), over the `least` that reaches any leaf from under and around */
const SHADE = { rays: 24, thick: 1.2, least: 0.4 };
/** the rounds the leaves are sorted into lumps (k-means) */
const SORT_ROUNDS = 8;
/** how far from the middle of the leaves' picture a lump's face lies, and how far its own middle wanders: the
 *  picture is leaves all through about that far out (`paintCluster` in foliage.ts: a disc 0.37 of it) */
const FACE_UV = { reach: 0.24, wander: 0.05 };

/** `n` of `count` steps, evenly from the first to the last (fewer where there aren't as many). */
function spread(count: number, n: number): number[] {
  if (count <= n) return [...Array(count).keys()];
  return [...new Set(Array.from({ length: n }, (_, i) => Math.round((i * (count - 1)) / (n - 1))))];
}

/**
 * A kind's simple bark: its trunk and its first limbs alone, each of a few of its own rings and sides. The vertices
 * kept are the grown bark's, so the trunk stands as it was. Left as grown where the rings don't add up to its vertices
 * (an ez-tree laid out otherwise).
 */
export function simpleBark(kind: TreeKind): Geometry {
  const { bark, branches } = kind;
  if (branches.reduce((n, b) => n + b.rings * b.round, 0) !== bark.attributes.position.count) return bark;
  const kept: number[] = [], index: number[] = [];
  for (const b of branches) {
    if (b.level > 1) continue;
    const shape = b.level === 0 ? TRUNK : LIMB;
    const rings = spread(b.rings, shape.rings);
    const segments = b.round - 1, sides = Math.min(segments, shape.round);
    // (round each ring, and its first again at u = 1, as ez-tree lays it)
    const round = Array.from({ length: sides }, (_, k) => Math.floor((k * segments) / sides)).concat(segments);
    const first = kept.length, n = round.length;
    for (const i of rings) for (const j of round) kept.push(b.from + i * b.round + j);
    for (let i = 0; i + 1 < rings.length; i++) {
      for (let j = 0; j + 1 < n; j++) {
        // (wound as ez-tree winds its own: `generateBranchIndices`)
        const v1 = first + i * n + j, v2 = v1 + 1, v3 = v1 + n, v4 = v2 + n;
        index.push(v1, v3, v2, v2, v3, v4);
      }
    }
  }
  const geo = new Geometry();
  for (const [name, attribute] of Object.entries(bark.attributes)) {
    const size = attribute.itemSize, from = attribute.array as Float32Array, to = new Float32Array(kept.length * size);
    kept.forEach((v, at) => to.set(from.subarray(v * size, v * size + size), at * size));
    geo.setAttribute(name, new Attribute(to, size));
  }
  geo.setIndex(index);
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}

/** A leaf card's four corners. */
const CARD_CORNERS = 4;

/** a crown's lump: its middle, and how far it reaches across and up */
interface Lump { at: Vec3; across: number; up: number }

/** The lumps a kind's leaf cards stand in: the cards' middles sorted into a few heaps (k-means, begun from the cards
 *  furthest apart, so the same each time), each heap a lump as wide and as tall as its cards spread. */
function lumpsOf(leaves: Geometry): Lump[] {
  const p = leaves.attributes.position, cards = Math.floor(p.count / CARD_CORNERS);
  const middles: Vec3[] = [], corner = new Vec3();
  let reach = 0;
  for (let c = 0; c < cards; c++) {
    const middle = new Vec3();
    for (let k = 0; k < CARD_CORNERS; k++) middle.add(corner.fromBufferAttribute(p, c * CARD_CORNERS + k));
    middle.divideScalar(CARD_CORNERS);
    reach += corner.fromBufferAttribute(p, c * CARD_CORNERS).distanceTo(middle) / cards;
    middles.push(middle);
  }
  if (!cards) return [];
  const heaps = [middles[0].clone()];
  const nearest = (m: Vec3): number => heaps.reduce((best, h, i) => (m.distanceToSquared(h) < m.distanceToSquared(heaps[best]) ? i : best), 0);
  while (heaps.length < Math.min(CROWN.lumps, cards)) {
    let furthest = middles[0], most = -1;
    for (const m of middles) {
      const d = m.distanceToSquared(heaps[nearest(m)]);
      if (d > most) { most = d; furthest = m; }
    }
    heaps.push(furthest.clone());
  }
  let of: number[] = [];
  for (let round = 0; round < SORT_ROUNDS; round++) {
    of = middles.map(nearest);
    heaps.forEach((heap, h) => {
      const mine = middles.filter((_, i) => of[i] === h);
      if (mine.length) heap.set(0, 0, 0).add(mine.reduce((sum, m) => sum.add(m), new Vec3())).divideScalar(mine.length);
    });
  }
  const lumps: Lump[] = [];
  heaps.forEach((at, h) => {
    const mine = middles.filter((_, i) => of[i] === h);
    if (!mine.length) return;
    const across = Math.sqrt(mine.reduce((sum, m) => sum + (m.x - at.x) ** 2 + (m.z - at.z) ** 2, 0) / mine.length);
    const up = Math.sqrt(mine.reduce((sum, m) => sum + (m.y - at.y) ** 2, 0) / mine.length);
    const wide = across * LUMP.across + reach * LUMP.card;
    lumps.push({ at, across: wide, up: Math.max(wide * LUMP.flattest, up * LUMP.up + reach * LUMP.card) });
  });
  return lumps;
}

/** The ways up the sky's light comes down a crown by: `count` of them, more of them near straight up (as the light
 *  on a level leaf: by the cosine), the same each time. */
function waysUp(count: number): Vec3[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, i) => {
    const up = Math.sqrt((i + 0.5) / count), flat = Math.sqrt(1 - up * up);
    return new Vec3(Math.cos(i * golden) * flat, up, Math.sin(i * golden) * flat);
  });
}

/**
 * The shade of a crown's own leaves at each vertex of `part`, as its colour (a grey the leaf material multiplies its
 * picture by): the grown crown's cards shade each other through the sun's map and are lit each by its own facing, and
 * a lump is one closed ball lit as a soft mass, its underside and the hollows between two lumps as bright as its top.
 */
function shade(part: Geometry, lumps: Lump[], ways: Vec3[], width: number): void {
  const p = part.attributes.position, pArr = p.array, count = p.count;
  const nLumps = lumps.length, nWays = ways.length;
  const invWays = 1 / nWays, kThick = -SHADE.thick / width, least = SHADE.least, span = 1 - least;
  const lAx = new Float64Array(nLumps), lAy = new Float64Array(nLumps), lAz = new Float64Array(nLumps);
  const lInvAc = new Float64Array(nLumps), lInvUp = new Float64Array(nLumps);
  for (let l = 0; l < nLumps; l++) {
    const lump = lumps[l];
    lAx[l] = lump.at.x; lAy[l] = lump.at.y; lAz[l] = lump.at.z;
    lInvAc[l] = 1 / lump.across; lInvUp[l] = 1 / lump.up;
  }
  // Precompute (dx, dy, dz, a) per (way, lump) since rays are constant directions across all vertices.
  const totalWL = nWays * nLumps;
  const wDx = new Float64Array(totalWL), wDy = new Float64Array(totalWL), wDz = new Float64Array(totalWL);
  const wA = new Float64Array(totalWL), wInvA = new Float64Array(totalWL);
  for (let w = 0; w < nWays; w++) {
    const way = ways[w];
    for (let l = 0; l < nLumps; l++) {
      const idx = w * nLumps + l;
      const dx = way.x * lInvAc[l], dy = way.y * lInvUp[l], dz = way.z * lInvAc[l];
      const a = dx * dx + dy * dy + dz * dz;
      wDx[idx] = dx; wDy[idx] = dy; wDz[idx] = dz; wA[idx] = a; wInvA[idx] = 1 / a;
    }
  }
  const oxArr = new Float64Array(nLumps), oyArr = new Float64Array(nLumps), ozArr = new Float64Array(nLumps);
  const cArr = new Float64Array(nLumps);
  const colour = new Float32Array(count * 3);
  for (let k = 0; k < count; k++) {
    const b3 = k * 3;
    const fx = pArr[b3], fy = pArr[b3 + 1], fz = pArr[b3 + 2];
    for (let l = 0; l < nLumps; l++) {
      const ox = (fx - lAx[l]) * lInvAc[l], oy = (fy - lAy[l]) * lInvUp[l], oz = (fz - lAz[l]) * lInvAc[l];
      oxArr[l] = ox; oyArr[l] = oy; ozArr[l] = oz;
      cArr[l] = ox * ox + oy * oy + oz * oz - 1;
    }
    let seen = 0;
    for (let w = 0; w < nWays; w++) {
      let leaves = 0;
      const wOff = w * nLumps;
      for (let l = 0; l < nLumps; l++) {
        const idx = wOff + l;
        const b = oxArr[l] * wDx[idx] + oyArr[l] * wDy[idx] + ozArr[l] * wDz[idx];
        const inside = b * b - wA[idx] * cArr[l];
        if (inside > 0) {
          const root = Math.sqrt(inside), invA = wInvA[idx];
          const t1 = (-b + root) * invA, t0 = (-b - root) * invA;
          leaves += (t1 > 0 ? t1 : 0) - (t0 > 0 ? t0 : 0);
        }
      }
      seen += Math.exp(kThick * leaves) * invWays;
    }
    const v = least + span * seen;
    colour[b3] = v; colour[b3 + 1] = v; colour[b3 + 2] = v;
  }
  part.setAttribute('color', new Attribute(colour, 3));
}

/** a crown's shadow, a skirt under each lump: a level sheet of `round` triangles fanned round the lump's middle,
 *  `drop` of its height under it, its edge in rounded lobes: `lobes` of them round it (the fewest and the most),
 *  `deep` of the edge's reach in and out, over `swells` broader ones `swell` deep; the sheet sloped by up to `tilt`.
 *  As many triangles as the crown's own, 30 a lump (a ball's 20 and 5 cards of 2). How far out its edge lies is the
 *  kind's own (`skirtReach`) */
const CAST = { round: 30, drop: 0.6, lobes: [5, 6], deep: 0.16, swells: [2, 3], swell: 0.1, tilt: 0.12 };
/** how a crown's shade is weighed, to size its skirts: on a grid `cells` a side, as cast on level ground by a sun
 *  `slant` off overhead (the tangent of its angle: the Thornwood's sun's) from each of two sides; a grown card's
 *  leaves a disc of `leaf` of its side from its middle (`paintCluster` in foliage.ts), drawn onto the grid as the
 *  ellipse it casts; the skirts' reach, in lumps' widths, found between `least` and `most` in `rounds` halvings.
 *  Its cost is in the cells and the sides: from four sides on 64 cells it was 6 ms a kind, of the 9 a simple crown
 *  took without it */
const WEIGH = { cells: 48, slant: 0.57, leaf: 0.37, least: 0.5, most: 2, rounds: 7 };
/** the skirts' reach over what `skirtReach` weighs on level ground: the grown crown also shades what stands above it
 *  (a rock, a trunk, a wall) and the shade of the cards' real leaves reaches past the discs weighed; at 1.0 a sunlit patch
 *  lay where High's trees shaded the Thornwood's floor (#1156). The check (`light --shade`) holds the result to 1.5 */
const SHADOW_LEAN = 1.3;
/** the two sides a crown's shade is cast from, square to each other */
const SIDES = [[1, 0], [0, 1]];

/** A grid over a crown's shade on the ground: its corner, a cell's size, and which cells are in shade. */
interface Shade { x: number; z: number; cell: number; cells: Uint8Array }

/** How many cells of `shade` an ellipse at `x`, `z` newly puts in shade, its half-axes (`ax`, `az`) and (`bx`, `bz`)
 *  as they lie on the ground: a cell counted by its middle, so one seen edge on shades next to nothing. */
function shadeEllipse(shade: Shade, x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const n = WEIGH.cells, at = (v: number, from: number): number => (v - from) / shade.cell;
  const area = ax * bz - az * bx, reachX = Math.hypot(ax, bx), reachZ = Math.hypot(az, bz);
  if (Math.abs(area) < 1e-9) return 0;
  const fromI = Math.max(0, Math.floor(at(x - reachX, shade.x))), toI = Math.min(n - 1, Math.floor(at(x + reachX, shade.x)));
  const fromJ = Math.max(0, Math.floor(at(z - reachZ, shade.z))), toJ = Math.min(n - 1, Math.floor(at(z + reachZ, shade.z)));
  let added = 0;
  for (let i = fromI; i <= toI; i++) {
    for (let j = fromJ; j <= toJ; j++) {
      const dx = shade.x + (i + 0.5) * shade.cell - x, dz = shade.z + (j + 0.5) * shade.cell - z;
      const alongA = (dx * bz - dz * bx) / area, alongB = (ax * dz - az * dx) / area;
      if (alongA * alongA + alongB * alongB > 1 || shade.cells[i * n + j]) continue;
      shade.cells[i * n + j] = 1;
      added++;
    }
  }
  return added;
}

/**
 * How far out a crown's skirts reach, in its lumps' widths: as far as shades the ground the grown crown's leaves do.
 * Each kind's own, as one number for all of them shades a kind too much or too little: at 1.5 the village's small
 * oak cast 2.5 times its grown leaves' shade and the Thornwood's tall aspen its own (`lab light --shade`). Both shades are weighed
 * as cast on level ground by a slanted sun, from two sides (a tall crown casts a longer shadow than a flat one of its
 * width, and lumps at different heights overlap by where the sun stands), each shape drawn onto the grid and a cell
 * counted by its middle, as the check counts them: counted by sample points marking any cell they fell in, a card near
 * edge on to the sun counted a line of cells, and a small crown's skirts came out a third too wide. On the ground alone: a level sheet has no
 * height, so on a wall it shades a band as tall as the sheet is deep, less than the crown does.
 */
function skirtReach(leaves: Geometry, lumps: Lump[]): number {
  const p = leaves.attributes.position, cards = Math.floor(p.count / CARD_CORNERS);
  const corners = [new Vec3(), new Vec3(), new Vec3(), new Vec3()], middle = new Vec3(), along = new Vec3(), across = new Vec3();
  const widest = Math.max(...lumps.map((lump) => lump.across)) * WEIGH.most * (1 + CAST.deep + CAST.swell);
  // (a lobed edge's area over a round one's of its reach)
  const lobed = Math.sqrt(1 + (CAST.deep ** 2 + CAST.swell ** 2) / 2);
  let grown = 0;
  const skirts: ((reach: number) => number)[] = [];
  for (const [sideX, sideZ] of SIDES) {
    const fallX = (x: number, y: number): number => x - y * WEIGH.slant * sideX;
    const fallZ = (z: number, y: number): number => z - y * WEIGH.slant * sideZ;
    let leastX = Infinity, leastZ = Infinity, mostX = -Infinity, mostZ = -Infinity;
    for (const { at } of lumps) {
      leastX = Math.min(leastX, fallX(at.x, at.y) - widest); mostX = Math.max(mostX, fallX(at.x, at.y) + widest);
      leastZ = Math.min(leastZ, fallZ(at.z, at.y) - widest); mostZ = Math.max(mostZ, fallZ(at.z, at.y) + widest);
    }
    const cell = Math.max(mostX - leastX, mostZ - leastZ) / WEIGH.cells;
    const shade: Shade = { x: leastX, z: leastZ, cell, cells: new Uint8Array(WEIGH.cells ** 2) };
    for (let c = 0; c < cards; c++) {
      corners.forEach((corner, k) => corner.fromBufferAttribute(p, c * CARD_CORNERS + k));
      middle.copy(corners[0]).add(corners[1]).add(corners[2]).add(corners[3]).divideScalar(CARD_CORNERS);
      // (a card's two edges from its first corner: its second, and the nearer of the other two, the further its diagonal)
      const second = corners[2].distanceToSquared(corners[0]) < corners[3].distanceToSquared(corners[0]) ? corners[2] : corners[3];
      along.copy(corners[1]).sub(corners[0]).multiplyScalar(WEIGH.leaf);
      across.copy(second).sub(corners[0]).multiplyScalar(WEIGH.leaf);
      // (a fall is linear, so a disc's half-axes fall as its middle does: an ellipse on the ground)
      grown += shadeEllipse(shade, fallX(middle.x, middle.y), fallZ(middle.z, middle.y),
        fallX(along.x, along.y), fallZ(along.z, along.y), fallX(across.x, across.y), fallZ(across.z, across.y));
    }
    skirts.push((reach) => {
      shade.cells.fill(0);
      return lumps.reduce((sum, { at, across: wide, up }) => {
        const y = at.y - up * CAST.drop;
        const radius = wide * reach * lobed;
        return sum + shadeEllipse(shade, fallX(at.x, y), fallZ(at.z, y), radius, 0, 0, radius);
      }, 0);
    });
  }
  let least = WEIGH.least, most = WEIGH.most;
  for (let round = 0; round < WEIGH.rounds; round++) {
    const reach = (least + most) / 2;
    if (skirts.reduce((sum, shaded) => sum + shaded(reach), 0) < grown) least = reach; else most = reach;
  }
  return ((least + most) / 2) * SHADOW_LEAN;
}

/**
 * A crown's shadow, its triangles' corners: a level skirt under each of `lumps`, its edge lobed, `reach` of the
 * lump's width out. A level sheet's
 * shadow on the ground is its own shape wherever the sun stands, so the skirts' edges are the shadow's: rounded lobes
 * a grown leaf card's size, the lumps' running into each other as a crown's do. Under the lump's middle a skirt shades
 * the lump's underside and what is below, and leaves its sunlit sides lit. The shadow's pass draws no picture, so the
 * simple crown's big cards cast their whole squares: a giant's, ten metres across, lay on the ground as hard
 * rectangles. (A skirt rising to a peak inside its lump was cut by the sun's view where a giant's crown stands over
 * it, 40 m up, and cast rings.)
 */
function crownShadow(lumps: Lump[], reach: number, rng: () => number): number[] {
  const corners: number[] = [];
  const between = ([least, most]: number[]): number => least + Math.floor(rng() * (most - least + 1));
  for (const { at, across, up } of lumps) {
    const y = at.y - up * CAST.drop, slopeX = (rng() * 2 - 1) * CAST.tilt, slopeZ = (rng() * 2 - 1) * CAST.tilt;
    const lobes = between(CAST.lobes), swells = between(CAST.swells), lobeAt = rng() * TAU, swellAt = rng() * TAU;
    const rim = Array.from({ length: CAST.round }, (_, i) => {
      const angle = (i / CAST.round) * TAU;
      const lobed = 1 + CAST.deep * Math.cos(angle * lobes + lobeAt) + CAST.swell * Math.cos(angle * swells + swellAt);
      const x = Math.cos(angle) * across * reach * lobed, z = Math.sin(angle) * across * reach * lobed;
      return [at.x + x, y + x * slopeX + z * slopeZ, at.z + z];
    });
    rim.forEach((corner, i) => corners.push(at.x, y, at.z, ...corner, ...rim[(i + 1) % rim.length]));
  }
  return corners;
}

/** The shape a crown casts its shadow from (`Geometry.userData.caster`, which the engine's bridge reads: draws.ts):
 *  `corners`, its triangles' places, the shadow's pass reading no more of a vertex. */
function casterOf(corners: number[]): Geometry {
  const caster = new Geometry(), count = corners.length / 3;
  caster.setAttribute('position', new Attribute(new Float32Array(corners), 3));
  caster.setAttribute('normal', new Attribute(Float32Array.from({ length: count * 3 }, (_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  caster.setAttribute('uv', new Attribute(new Float32Array(count * 2), 2));
  caster.computeBoundingSphere();
  caster.computeBoundingBox();
  return caster;
}

/**
 * A kind's simple crown: a coarse ball for each lump of its leaves, and a few big leaf cards round each. Its normals
 * point out from its lump, tipped up a little (`SOFT`), so a lump is lit as one soft mass (as `canopyGeo`'s in
 * foliage.ts), and its vertices' colour is the crown's own shade (`shade`), which the leaf material reads; each face of
 * a ball takes a patch of its own from the middle of the leaves' picture. The grown leaves where it has none.
 * It casts its shadow from a shape of its own (`crownShadow`, `casterOf`): a lobed skirt a lump, as wide as shades the
 * ground the grown leaves do (`skirtReach`).
 */
export function simpleCrown(kind: TreeKind, seed: number): Geometry {
  const lumps = lumpsOf(kind.leaves);
  if (!lumps.length) return kind.leaves;
  const rng = mulberry(seed);
  const parts: Geometry[] = [];
  const n = new Vec3(), a = new Vec3(), b = new Vec3(), c = new Vec3();
  const soft = (g: Geometry, { at, across }: Lump): void => {
    const p = g.attributes.position, normal = g.attributes.normal;
    for (let k = 0; k < p.count; k++) {
      n.set(p.getX(k) - at.x, (p.getY(k) - at.y) * SOFT.up + across * SOFT.tip, p.getZ(k) - at.z).normalize();
      normal.setXYZ(k, n.x, n.y, n.z);
    }
  };
  const turn = new Quat(), roll = new Quat(), ahead = new Vec3(0, 0, 1);
  const ways = waysUp(SHADE.rays), width = lumps.reduce((sum, lump) => sum + lump.across * 2, 0) / lumps.length;
  lumps.forEach((lump, l) => {
    const ball = lumpy(shapes.icosahedron(1, CROWN.detail), CROWN.lumpy, seed * 13 + l * 7)
      .scale(lump.across, lump.up, lump.across).translate(lump.at.x, lump.at.y, lump.at.z);
    // each face a patch of the picture's middle, turned and moved its own way
    const p = ball.attributes.position, uv = ball.attributes.uv;
    for (let f = 0; f < p.count; f += 3) {
      a.fromBufferAttribute(p, f); b.fromBufferAttribute(p, f + 1); c.fromBufferAttribute(p, f + 2);
      const mid = n.copy(a).add(b).add(c).divideScalar(3).clone();
      const along = b.clone().sub(a).normalize(), across = c.clone().sub(a).cross(along).cross(along).normalize();
      const size = Math.max(a.distanceTo(mid), b.distanceTo(mid), c.distanceTo(mid));
      const angle = rng() * TAU, cos = Math.cos(angle), sin = Math.sin(angle);
      const u0 = 0.5 + (rng() - 0.5) * 2 * FACE_UV.wander, v0 = 0.5 + (rng() - 0.5) * 2 * FACE_UV.wander;
      [a, b, c].forEach((corner, k) => {
        const x = corner.clone().sub(mid).dot(along) / size, y = corner.clone().sub(mid).dot(across) / size;
        uv.setXY(f + k, u0 + (x * cos - y * sin) * FACE_UV.reach, v0 + (x * sin + y * cos) * FACE_UV.reach);
      });
    }
    soft(ball, lump);
    shade(ball, lumps, ways, width);
    parts.push(ball);
    for (let i = 0; i < CROWN.cards; i++) {
      // all round, a little more on top, where the light and the camera are
      const out = new Vec3(rng() * 2 - 1, rng() * 2 - 0.7, rng() * 2 - 1).normalize();
      const size = lump.across * CROWN.card * (0.85 + rng() * 0.3);
      const card = shapes.plane(size, size);
      turn.setFromUnitVectors(ahead, out);
      roll.setFromAxisAngle(out, rng() * TAU);
      card.applyQuaternion(turn.premultiply(roll));
      card.rotateX((rng() - 0.5) * 0.9).rotateZ((rng() - 0.5) * 0.9);
      card.translate(lump.at.x + out.x * lump.across * 0.75, lump.at.y + out.y * lump.up * 0.75, lump.at.z + out.z * lump.across * 0.75);
      soft(card, lump);
      shade(card, lumps, ways, width);
      parts.push(card.toNonIndexed());
    }
  });
  const crown = mergeGeometries(parts)!;
  crown.computeBoundingSphere();
  crown.computeBoundingBox();
  // (the shadow's shape from numbers of its own: the crown as drawn is what it was)
  crown.userData.caster = casterOf(crownShadow(lumps, skirtReach(kind.leaves, lumps), mulberry(seed * 31 + 5)));
  return crown;
}

/** a set of meshes drawing one geometry (a mesh and its shadow caster: `cullInCells`), its own and its simple one */
interface Swap { meshes: Mesh[]; full: Geometry; make: () => Geometry; simple?: Geometry }
const swaps: Swap[] = [];
let simple = false;

function put(swap: Swap): void {
  const geometry = simple ? (swap.simple ??= swap.make()) : swap.full;
  // The low-detail bark and crown are cached by tree kind across rooms too.
  if (simple) geometry.userData.shared = true;
  for (const mesh of swap.meshes) mesh.geometry = geometry;
}

/** Every shape `mesh` is drawn in at some level: its grown one and its simple one, or its own alone if it isn't a
 *  tree's (the meadow's grass is held under both, meadowSolids.ts: a simple trunk stands a little off the grown one). */
export function shapesOf(mesh: Mesh): Geometry[] {
  const swap = swaps.find((s) => s.meshes.includes(mesh));
  return swap ? [swap.full, swap.simple ??= swap.make()] : [mesh.geometry];
}

/** each kind's simple bark and crown, made the first time a level asks for them (the forest's kinds are the village's) */
const barks = new WeakMap<TreeKind, Geometry>();
const crowns = new WeakMap<TreeKind, Geometry>();

/** Seed prebuilt simple bark and crown geometries (from a boot worker) for `kind`. */
export function seedSimpleTree(kind: TreeKind, bark: Geometry, crown: Geometry): void {
  barks.set(kind, bark);
  crowns.set(kind, crown);
}

/**
 * A kind's trees as drawn, `bark` and `leaves` (each a mesh and what casts its shadow, all of one geometry: a list of
 * its own for each geometry the kind's leaves are drawn in), drawn as the simple tree where the level asks for it.
 */
export function simpleTree(kind: TreeKind, bark: Mesh[], ...leaves: Mesh[][]): void {
  const add = (meshes: Mesh[], make: () => Geometry): void => {
    if (!meshes.length) return;
    const swap: Swap = { meshes, full: meshes[0].geometry, make };
    swaps.push(swap);
    if (simple) put(swap);
  };
  add(bark, () => {
    let made = barks.get(kind);
    if (!made) barks.set(kind, made = simpleBark(kind));
    return made;
  });
  for (const meshes of leaves) {
    add(meshes, () => {
      let made = crowns.get(kind);
      if (!made) crowns.set(kind, made = simpleCrown(kind, 11));
      return made;
    });
  }
}

/** Whether the trees are drawn as simple ones (the quality level's), live: geometries swapped alone. */
export function setSimpleTrees(on: boolean): void {
  if (on === simple) return;
  simple = on;
  for (const swap of swaps) put(swap);
}

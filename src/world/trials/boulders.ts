// The chamber's fallen rock (world/houses/trials.ts lays it round the altar and over the island, trials/tunnel.ts jams
// it into the crack he came down): rock broken off the roof and the walls, each piece one of several kinds (a weathered
// boulder, a slab split off a stratum, a wedge, a block split square, a stone rounded by water), never one shape
// scaled. Uneven rings follow the shoulder and crown of each piece. Its sides are cut flat by
// a few fracture planes (sharp edges among the rounded ones), grooved along its strata, and displaced by noise at three
// scales (its lumps, its chips, its grain), its base flattened and sunk into the floor; then cracked through in dark
// seams, streaked down its sides where water ran, mossed on what faces up and darkened at its foot. Coloured in its
// vertices over the rock's relief and mapped in metres, so every piece merges into one mesh whatever its size,
// smooth-shaded (Kenneth's round 6: round 5's boulders were 80 to 180 flat facets, "like crumpled paper").
import { floats, Geometry, Vec3 } from '../../engine/api/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { mulberry, TAU } from '../../util';
import { boxUVs } from '../rockGeo';

/** The kinds of fallen rock. */
export type RockKind = 'boulder' | 'slab' | 'wedge' | 'block' | 'river';

/** What makes each kind its own: its proportions (x, y, z of its middle's reach), how square it is (a superellipse's
 *  power: 2 round, 6 near a box), how many fracture planes cut it and how far in, and its noise at three scales. */
interface KindForm {
  axes: readonly [number, number, number];
  square: number;
  /** fracture planes cut into it: the fewest and the most */
  cuts: readonly [number, number];
  /** how far out each plane stands, a share of the reach that way: the smaller, the more it takes off */
  cutAt: readonly [number, number];
  /** noise's strength at its lumps', chips' and grain's scale, a share of its size */
  noise: readonly [number, number, number];
  /** how deep its strata's grooves are, a share of its size */
  strata: number;
}

const KINDS: Record<RockKind, KindForm> = {
  boulder: { axes: [1, 0.78, 0.92], square: 3.35, cuts: [2, 3], cutAt: [0.62, 0.84], noise: [0.12, 0.07, 0.02], strata: 0.025 },
  slab: { axes: [1.25, 0.4, 1], square: 4.5, cuts: [2, 3], cutAt: [0.7, 0.9], noise: [0.06, 0.035, 0.012], strata: 0.03 },
  wedge: { axes: [1.1, 0.8, 0.8], square: 4, cuts: [2, 3], cutAt: [0.45, 0.7], noise: [0.06, 0.035, 0.013], strata: 0.02 },
  block: { axes: [1, 0.85, 0.9], square: 5.5, cuts: [2, 4], cutAt: [0.72, 0.9], noise: [0.05, 0.03, 0.012], strata: 0.03 },
  river: { axes: [1.15, 0.6, 0.9], square: 2.2, cuts: [0, 0], cutAt: [1, 1], noise: [0.05, 0.012, 0.004], strata: 0 },
};

/** the kinds in turn for a pick, the boulder and the block most often */
const MIX: readonly RockKind[] = ['boulder', 'block', 'slab', 'boulder', 'wedge', 'river', 'block', 'boulder'];
/** the rock's grey (linear), its seams' and its foot's */
const GREY = 0.24, SEAM = 0.06, FOOT = 0.5, DUST = 0.42;
/** a spire's flowstone over the rock's grey (rgb, times the grey painted): stalagmites are laid down by dripping
 *  water, pale calcite; in the boulders' grey, stood between the eye and the altar's glow, they read black */
const FLOWSTONE = [2.3, 2.15, 1.9] as const;
/** how far a piece's base is sunk under the floor, a share of its height */
const SINK = 0.14;
/** fresh-broken rock (`rockPiece`'s `fresh`): fracture planes added at its most, how much of its lumps it keeps,
 *  and how much paler its fracture faces are than its weathered skin (new-broken rock is lighter: in the tunnel's dark
 *  that edge is what shows a piece's shape, round 8) */
const FRESH = { cuts: 3, lumps: 0.45, pale: 0.9 } as const;
/** where faces meeting at a point are creased rather than smoothed (rad) */
const CREASE = 0.48;

/** Spend the vertices on the outline and the exposed shoulders. The buried base needs just a fan.
 *  Keep each column on the same bearing so the fracture faces run down the rock without zigzags. */
function stoneShell(seed: number, rows: number, size: number): Geometry {
  const rng = mulberry(seed * 11 + 17), sides = 6 + 2 * rows;
  // Latitudes in radians. The shoulder gets a close pair to round off the lip of the split.
  const profile = rows === 1 ? [-0.63, 0.26, 0.93] : rows === 2 ? [-0.69, 0.02, 0.6, 1.03]
    : rows === 3 ? [-0.72, -0.2, 0.33, 0.72, 1.1] : [-0.76, -0.32, 0.08, 0.49, 0.75, 0.92, 1.21];
  // Unroll the shoulder from the crown, using the original latitudes so even a sharp cut
  // carries the same seam across adjoining facets. The return fan is buried under the foot.
  const offset = mulberry(seed + 1787), u = offset(), v = offset();
  const uv = [u, v, u, v], points = [0, -1, 0, 0, 1, 0], index: number[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i + 0.4 * (rng() - 0.5)) * TAU / sides;
    const lean = (rng() - 0.5) * 0.26;
    const start = 2 + i * profile.length, next = 2 + ((i + 1) % sides) * profile.length;
    index.push(0, start, next);
    for (const [j, latitude] of profile.entries()) {
      const b = latitude + lean + (rng() - 0.5) * 0.09;
      points.push(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b));
      const arc = (Math.PI / 2 - b) * size * 0.36;
      uv.push(u + arc * Math.cos(a), v + arc * Math.sin(a));
      const l = start + j, r = next + j;
      if (j) index.push(l - 1, l, r - 1, r - 1, l, r);
      if (j === profile.length - 1) index.push(l, 1, r);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(points), 3));
  g.setAttribute('uv', floats(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
}

function rowsFor(size: number): number {
  return size >= 1.6 ? 4 : size >= 0.8 ? 3 : size >= 0.38 ? 2 : 1;
}

/** the kind a pick gives */
export const kindOf = (pick: number): RockKind => MIX[((pick % MIX.length) + MIX.length) % MIX.length];

/** A piece of fallen rock of `kind`, `size` m across its middle, its base sunk into the floor at the origin, turned
 *  `turn` about the vertical: its points, colours, uvs and normals, unindexed, creased where faces meet at more than
 *  `CREASE` (a fracture's edge, a chip) and smooth across the rest (its rounded, weathered faces). `dust`
 *  (0 to 1) settles pale dust on what faces up; `rows` divides it more or less than its size would; `fresh` (0 to 1)
 *  makes it new-broken: more fracture planes, its lumps worn less, its fracture faces paler (`FRESH`). */
export function rockPiece(seed: number, size: number, turn: number, kind: RockKind, dust = 0, rows = rowsFor(size),
  fresh = 0): Geometry {
  const form = KINDS[kind], rng = mulberry(seed * 7 + 13);
  const g = stoneShell(seed, rows, size);
  const stretch = form.axes.map((a) => a * (0.85 + rng() * 0.3));
  const cuts = planes(rng, form, Math.round(fresh * FRESH.cuts));
  const tilt = (rng() - 0.5) * 0.5, strataEvery = 0.22 + rng() * 0.2, s = seed * 0.71;
  const p = g.attributes.position, v = new Vec3(), cutFaces = new Float32Array(p.count);
  const worn = 1 - fresh * (1 - FRESH.lumps);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // (its kind's form: a superellipsoid of its own proportions, met along this direction)
    const ex = Math.abs(v.x / stretch[0]) ** form.square, ey = Math.abs(v.y / stretch[1]) ** form.square;
    const ez = Math.abs(v.z / stretch[2]) ** form.square;
    v.multiplyScalar(1 / (ex + ey + ez) ** (1 / form.square));
    // (the fracture planes: what stands past one is laid onto it, a sharp flat face)
    let onCut = 0;
    for (const c of cuts) {
      // Intersect along the ray. Projecting sideways can fold adjacent faces at a deep cut.
      const depth = v.dot(c.n);
      if (depth > c.at) {
        v.multiplyScalar(c.at / depth);
        onCut = 1;
      }
    }
    // (noise at three scales, out along the point's way from the middle; a fracture face keeps the fine grain alone)
    const lumps = valueNoise3(v.x * 1.3 + s, v.y * 1.3, v.z * 1.3, seed) - 0.5;
    const chips = valueNoise3(v.x * 3.6 + s, v.y * 3.6, v.z * 3.6, seed + 1) - 0.5;
    const grain = valueNoise3(v.x * 10 + s, v.y * 10, v.z * 10, seed + 2) - 0.5;
    // (strata: thin grooves along tilted beds, wandering a little)
    const bed = (v.y + v.x * tilt) / strataEvery + 0.6 * valueNoise3(v.x * 2 + s, v.y * 0.5, v.z * 2, seed + 3);
    const fromBed = (((bed % 1) + 1) % 1) - 0.5;
    const groove = Math.exp(-(fromBed * fromBed) / 0.004);
    const out = (1 - onCut * 0.85) * worn * (form.noise[0] * lumps + form.noise[1] * chips) + form.noise[2] * grain
      - form.strata * groove;
    // Layers split into short shelves. Preserve the flat cuts and round off only the river stones.
    cutFaces[i] = onCut * (0.28 + 0.72 * fresh);
    const len = v.length() || 1;
    v.multiplyScalar(1 + (out * 2) / len);
    // Split tops lean with the grain, breaking the level outlines of neighbouring stones.
    const slope = kind === 'river' ? 0 : tilt * (kind === 'wedge' ? 1.6 : 0.7);
    p.setXYZ(i, v.x, v.y + v.x * slope - form.strata * (1 - onCut) * Math.tanh(fromBed * 7), v.z);
  }
  g.scale(size / 2, size / 2, size / 2).rotateY(turn);
  // (its base flattened where it rests and sunk into the floor, so no edge stands off it)
  g.computeBoundingBox();
  const low = g.boundingBox!.min.y, high = g.boundingBox!.max.y - low, flat = low + high * 0.22;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y < flat) p.setY(i, flat + (y - flat) * 0.12);
  }
  g.translate(0, -(flat - (flat - low) * 0.12) - high * SINK, 0);
  paint(g, seed, high, dust, cutFaces);
  return creased(g, kind === 'river' ? 1.3 : kind === 'boulder' ? 0.79 : 0.61);
}

/** `g` (indexed) unindexed, with normals smooth across the faces meeting at a point within `angle` of each other
 *  and creased where they meet at more: a fracture's sharp edge kept sharp, a weathered face round (smooth across
 *  every face, round 6's first pieces read as soap; flat, round 5's as crumpled paper). The faces round each point
 *  are read off the index (by their places, keyed as strings, the chamber's pieces held its build up). */
export function creased(g: Geometry, angle: number): Geometry {
  const p = g.attributes.position, pArr = p.array, index = g.index!.array, iLen = index.length, faces = (iLen / 3) | 0;
  const fx = new Float32Array(faces), fy = new Float32Array(faces), fz = new Float32Array(faces);
  for (let f = 0; f < faces; f++) {
    const i0 = index[f * 3] * 3, i1 = index[f * 3 + 1] * 3, i2 = index[f * 3 + 2] * 3;
    const ax = pArr[i0], ay = pArr[i0 + 1], az = pArr[i0 + 2];
    const bx = pArr[i1] - ax, by = pArr[i1 + 1] - ay, bz = pArr[i1 + 2] - az;
    const cx = pArr[i2] - ax, cy = pArr[i2 + 1] - ay, cz = pArr[i2 + 2] - az;
    const nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = bx * cy - by * cx;
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    const inv = 1 / len;
    fx[f] = nx * inv;
    fy[f] = ny * inv;
    fz[f] = nz * inv;
  }
  // (each point's faces, packed: `start[v]` to `start[v + 1]` in `around`)
  const start = new Uint32Array(p.count + 1);
  for (let i = 0; i < iLen; i++) start[index[i] + 1]++;
  for (let v = 0; v < p.count; v++) start[v + 1] += start[v];
  const around = new Uint32Array(iLen), filled = start.slice(0, p.count);
  for (let i = 0; i < iLen; i++) around[filled[index[i]]++] = (i / 3) | 0;
  const normals = new Float32Array(iLen * 3), most = Math.cos(angle);
  for (let i = 0; i < iLen; i++) {
    const own = (i / 3) | 0, v = index[i];
    const ox = fx[own], oy = fy[own], oz = fz[own];
    let nx = 0, ny = 0, nz = 0;
    for (let k = start[v], end = start[v + 1]; k < end; k++) {
      const other = around[k];
      const ux = fx[other], uy = fy[other], uz = fz[other];
      if (ox * ux + oy * uy + oz * uz < most) continue;
      nx += ux;
      ny += uy;
      nz += uz;
    }
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    const inv = 1 / len;
    const o = i * 3;
    normals[o] = nx * inv;
    normals[o + 1] = ny * inv;
    normals[o + 2] = nz * inv;
  }
  const flat = g.toNonIndexed();
  flat.setAttribute('normal', floats(normals, 3));
  return flat;
}

/** Calcite built in rings. Pair a recessed ring with a lip on the long spires and carry the same ribs through
 * the profile. The root is open and buried. The broken ones have a wide, uneven cap. */
export function dripstone(seed: number, radius: number, high: number, tip: number, near: boolean): Geometry {
  const rng = mulberry(seed * 5 + 3), lean = (rng() - 0.5) * (near ? 0.18 : 0.06);
  const sides = near ? 12 : 8;
  const profile = near ? [0, 0.1, 0.23, 0.32, 0.37, 0.55, 0.71, 0.76, 0.9, 0.98] : [0, 0.31, 0.58, 0.8, 0.97];
  const points: number[] = [], index: number[] = [];
  for (let i = 0; i < sides; i++) {
    const a = TAU * (i + rng() * 0.26) / sides;
    const rib = 0.88 + (i % 2) * 0.24 + (rng() - 0.5) * 0.24;
    for (const [j, t] of profile.entries()) {
      const y = t + (t ? (rng() - 0.5) * 0.038 : 0);
      const lip = near && (j === 3 || j === 6) ? 1.16 : 1;
      const r = radius * (tip + (1 - tip) * (1 - t) ** 1.23) * rib * lip * (0.91 + rng() * 0.18);
      points.push(Math.sin(a) * r + lean * y * high, y * high, Math.cos(a) * r);
    }
  }
  const centre = points.length / 3, rows = profile.length;
  points.push(lean * high, high, 0);
  for (let i = 0; i < sides; i++) {
    const next = ((i + 1) % sides) * rows;
    for (let j = 0; j < rows - 1; j++) {
      const a = i * rows + j, b = next + j;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
    index.push((i + 1) * rows - 1, next + rows - 1, centre);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(points), 3));
  g.setIndex(index);
  return g;
}

/** a spire's girth as a share of its thickness, its height as a share of the one drawn, and its tip's of its foot's */
const STOUT = { girth: 0.78, high: 0.82, tip: 0.15 } as const;

/** Pale calcite on the island, creased along its ribs and sunk below the floor. */
export function rockSpire(seed: number, thick: number, high: number): Geometry {
  // (stout, its tip blunt: at half this girth, run to a point, they read as needles stood on the floor)
  const g = dripstone(seed, thick * STOUT.girth, high * STOUT.high, STOUT.tip, true);
  high *= STOUT.high;
  g.translate(0, -high * 0.04, 0);
  paint(g, seed, high, 0);
  const colour = g.attributes.color;
  for (let i = 0; i < colour.count; i++) {
    colour.setXYZ(i, colour.getX(i) * FLOWSTONE[0], colour.getY(i) * FLOWSTONE[1], colour.getZ(i) * FLOWSTONE[2]);
  }
  const out = creased(g, CREASE);
  out.setAttribute('uv', floats(new Float32Array(out.attributes.position.count * 2), 2));
  boxUVs(out);
  return out;
}

/** a fracture plane: its way out (unit) and how far out it stands from the middle (in the unit form) */
interface Cut { n: Vec3; at: number }

/** a piece's fracture planes: ways out mostly round its sides and over it, rarely under (its base is its own) */
function planes(rng: () => number, form: KindForm, more = 0): Cut[] {
  const most = form.cuts[1] + more;
  const count = form.cuts[0] + more + Math.floor(rng() * (most - form.cuts[0] - more + 1)), cuts: Cut[] = [];
  for (let k = 0; k < count; k++) {
    const a = rng() * TAU, up = (rng() - 0.25) * 1.3;
    const n = new Vec3(Math.sin(a), up, Math.cos(a)).normalize();
    // (the form's own reach that way, a superellipsoid met along n)
    const [ax, ay, az] = form.axes, q = form.square;
    const reach = 1 / (Math.abs(n.x / ax) ** q + Math.abs(n.y / ay) ** q + Math.abs(n.z / az) ** q) ** (1 / q);
    cuts.push({ n, at: reach * (form.cutAt[0] + rng() * (form.cutAt[1] - form.cutAt[0])) });
  }
  return cuts;
}

/** A piece's colours: blotched grey, its seams dark, streaks down its sides, moss on what faces up, its foot darker;
 *  where `fresh` gives a point (0 to 1), a new fracture face, paler and bare. */
function paint(g: Geometry, seed: number, high: number, dust: number, fresh?: Float32Array): void {
  g.computeVertexNormals();
  const p = g.attributes.position, pArr = p.array, nArr = g.attributes.normal.array, pCount = p.count;
  const colour = new Float32Array(pCount * 3), s = seed * 0.37;
  const invHigh3 = 1 / (high * 0.3), highSink = high * SINK, invHigh12 = 12 / high;
  for (let i = 0; i < pCount; i++) {
    const o = i * 3;
    const x = pArr[o], y = pArr[o + 1], z = pArr[o + 2], up = nArr[o + 1];
    const blotch = 0.51 + 0.84 * valueNoise3(x * 1.8 + s, y * 1.8, z * 1.8, 901);
    const speck = 0.92 + 0.16 * valueNoise3(x * 14 + s, y * 14, z * 14, 905);
    const upPos = up > 0 ? up : 0;
    // (streaks down its sides: noise long in y, where water ran)
    const st = valueNoise3(x * 6 + s, y * 0.6, z * 6, 902) - 0.55;
    const streak = st > 0 ? st * 1.8 * (1 - upPos) : 0;
    // (seams: a thin ridge of noise through it, dark)
    const sn = 1 - Math.abs(valueNoise3(x * 2.4 + s, y * 2.4, z * 2.4, 903) - 0.5) * 40;
    const seam = sn > 0 ? sn : 0;
    // (moss on what faces up, in patches)
    const bare = fresh ? fresh[i] : 0;
    let moss = 0;
    if (up > 0.45) {
      const mn = valueNoise3(x * 3 + s, y * 3, z * 3, 904) - 0.42;
      if (mn > 0) moss = (up - 0.45) * mn * 3.2 * (1 - bare);
    }
    const fT = 1 - (y + highSink) * invHigh3;
    const foot = 1 - (1 - FOOT) * (fT > 0 ? fT : 0);
    const bed = (y + 0.23 * x + 0.06 * z) * invHigh12 + blotch;
    const shelf = 0.82 + 0.18 * Math.sin(bed) + 0.28 * upPos;
    let k0 = GREY * shelf * blotch * speck * (1 - 0.45 * streak) * foot * (1 + FRESH.pale * bare);
    k0 = k0 * (1 - seam) + SEAM * seam;
    const m = (moss < 1 ? moss : 1) * (1 - dust);
    // (dust settled on what faces up, where rock fell and broke: its own pale fawn over the grey)
    if (dust > 0 && upPos > 0) {
      const d = dust * upPos ** 1.2 * (0.7 + 0.6 * valueNoise3(x * 5 + s, y * 5, z * 5, 906));
      k0 = k0 * (1 - d) + DUST * d;
    }
    colour[o] = k0 * (1 - 0.5 * m) + 0.04 * m;
    colour[o + 1] = k0 * (1 - 0.1 * m) + 0.09 * m;
    colour[o + 2] = k0 * (0.97 - 0.5 * m) + 0.03 * m;
  }
  g.setAttribute('color', floats(colour, 3));
  g.deleteAttribute('normal');
}

/** A weathered piece of fallen rock as the chamber lays them: its kind by `pick`, its division by its size or `rows`. */
export function weatheredBoulder(seed: number, size: number, turn: number, pick: number, rows?: number): Geometry {
  // (`size` here is its reach from its middle, as the chamber's boulders always took it: its width twice that)
  return rockPiece(seed, size * 2, turn, kindOf(pick), 0, rows);
}

/** a boulder's size, drawn: most small, a few large (m) */
export function boulderSize(rng: () => number, least: number, most: number): number {
  return least + (most - least) * rng() ** 2.2;
}

/** a turn about the vertical, drawn */
export const anyTurn = (rng: () => number): number => rng() * TAU;

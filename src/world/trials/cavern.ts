// The stone chamber's cavern round its island (world/trials/shape.ts its shape; world/houses/trials.ts the room): the
// island's rock, its broken rim and the cliffs under it dropping sheer to the water far below, crevices cut down them;
// the water, dark, glints of the cavern's light on it; stacks of rock standing up out of it; the cavern's walls far off
// and broken, in slices round the middle (each cut away on its own as the eye stands out past it, only ever the front's,
// near the way up); its roof high in the dark, no dome but rough rock: layered masses breaking in ledges and
// overhangs, deep recesses, clusters of stalactites long, short and broken, glowing crystals, and a cleft over the
// stone where the shaft of light comes down through a crack; the way up's steps rising into the rock at the front.
// Each surface's colour is its vertices' (strata, recesses darker, the cliffs going dark down to the water), over the
// rock map's relief alone, every face its own (flat-shaded, as broken rock).
import {
  AdditiveBlending, Color, DoubleSide, floats, Geometry, LitMaterial, Mesh, Node, UnlitMaterial, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { nearGlow } from '../../core/materials';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { mulberry, TAU } from '../../util';
import { dripstone } from './boulders';
import { boxUVs, boulderGeo, type Updater } from '../props';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import {
  bandReach, CAVERN, cavernReach, DROP, ease, frontOf, islandReach, MOUTH, OPENING, ROOF, WALLS_TO, wrap,
} from './shape';
import { buildWalls, carved, SEAM, seamCluster, sliceOf, wetAt } from './walls';
import { crystalCluster, crystalMaterial, crystalTip, crystalsAfresh, growingFrom, growsOn, CRYSTALS_GROWN, type CrystalParts, type Ground }
  from './crystals';
import { STONE } from '../../data/houses/trials';
import { gridGround } from './gridGround';

/** the cavern's slices round the middle, its columns and rows (the walls up to `WALLS_TO`, the roof over them) */
const SLICES = 16, AROUND = 160, WALL_ROWS = 80, ROOF_ROWS = 32;
/** the walls' and the cliffs' columns round the middle: finer than the roof's, for their buttresses and fissures */
const WALL_AROUND = 256, CLIFF_AROUND = 256;
/** the walls: their buttresses' depth (m), fissures' depth (m), strata's height and overhang (m), caves' depth (m) and
 *  the scree's reach out from their foot into the water (m) */
const WALL = { buttress: 6, fissure: 5, strata: 4.2, overhang: 1.5, cave: 18, scree: 10 };
/** the crystal veins in the walls, the roots hanging from the island's rim, and the natural columns in the water */
const VEINS = 16, ROOTS = 80, TOWER_BUNCHES = 7;
/** the towers' division (sides round, metres a row), how much paler their faces toward the island are and their
 *  edges as seen from it, their cold glow, and how far off the wall's face they stand at the least (m) */
const TOWER_DETAIL = { sides: 16, row: 1.85, spill: 1.9, rim: 1.4, glow: 0x08131b, off: 3 };
/** a tower's crystals (round 15, 332 "crystal towers need work": its veins were flat glowing strips, its rock pale
 *  blue plastic): the crown grown out of its broken top (its size, m, least and more), and the clusters up its face
 *  toward the island (how many, their size, how far up it from and to, a share of its height) */
const TOWER_CROWN = { size: [3.4, 2.8], at: 0.956, face: [3, 2], faceSize: [2.1, 1.7], up: [0.3, 0.88], faceSpread: 0.5 } as const;
/** the roof's layers: how tall each band of rock is (m), the share of a band its step takes, and how far a band's
 *  underside overhangs the one over it (m) */
const LAYER = { tall: 3.4, step: 0.3, overhang: 2.2 };
/** the roof's recesses: how much of it is hollowed (the noise's level past which it is, 0 to 1) and how deep (m) */
const RECESS = { from: 0.56, deep: 34 };
/** the stalactites: how many clusters, and the share of them broken off */
const DRIPS = { clusters: 46, broken: 0.22 };
/** the rock masses hanging from the roof, and the crystal clusters among them */
const MASSES = 22, ROOF_CRYSTALS = 7;
/** the island's floor's rings out to its rim, and the cliffs' rows down to the water */
const TOP_RINGS = 22, CLIFF_ROWS = 64;
/** how far past its own way round the eye may stand and a slice still be cut away (rad): a hair, for the slices'
 *  seams */
const SLICE_SLACK = 0.05;
/** the cavern's foot under the water, so no edge shows (m under the floor) */
const FOOT = DROP + 4;

/** A point of the cavern's rock: its place, and how far its lumps pushed it out (m: in, under 0) for its shade. */
interface RockPoint { p: Vec3; pushed: number }

/** How near the tunnel's mouth the way `a` and height `y` are (0 to 1): the front's rock round it held to its face,
 *  so the tunnel's own walls meet it where its hole is cut (`inMouth`). */
function mouthNear(a: number, y: number): number {
  // (an island with no way up cut into its front has none: the Trial's battleground)
  if (!MOUTH.open) return 0;
  return (1 - ease(0.15, 0.34, Math.abs(wrap(a)))) * (1 - ease(MOUTH.high + 1, MOUTH.high + 5, y));
}

/** Whether a face of the front's rock with its middle at (x, y, z) is in the tunnel's mouth: cut away, a ragged hole
 *  the tunnel's walls stand in. */
function inMouth(x: number, y: number, z: number): boolean {
  if (!MOUTH.open) return false;
  const ragged = valueNoise3(x * 1.3, y * 1.3, 0.5, 188) - 0.5;
  return z > CAVERN.front - 3 && y > -0.4 && Math.abs(x) < MOUTH.half + 0.35 * ragged && y < MOUTH.high + 0.4 * ragged;
}

/** `g` (flat, a triangle each three points) with its faces in the tunnel's mouth taken out. */
function holed(g: Geometry): Geometry {
  const p = g.attributes.position, keep: number[] = [];
  for (let i = 0; i + 2 < p.count; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    if (!inMouth(x, y, z)) keep.push(i, i + 1, i + 2);
  }
  if (keep.length === p.count) return g;
  const out = new Geometry();
  for (const name of Object.keys(g.attributes)) {
    const a = g.attributes[name], size = a.itemSize, data = new Float32Array(keep.length * size);
    keep.forEach((from, to) => { for (let c = 0; c < size; c++) data[to * size + c] = a.array[from * size + c]; });
    out.setAttribute(name, floats(data, size));
  }
  return out;
}

/** The cavern's rock at the way `a` and share `v` of the way round it from its foot under the water (0) to the roof's
 *  middle (1): its walls standing near sheer to `WALLS_TO`, the roof leaning over from there, both pushed in and out by
 *  great lumps, ridges and ledges; the front's rock never pushed in over the island, and the way up opened in it. */
function cavernAt(a: number, v: number, out: RockPoint): RockPoint {
  const reach = cavernReach(a), wallShare = 0.72;
  let r: number, y: number, nx: number, ny: number;
  if (v <= wallShare) {
    const t = v / wallShare;
    y = -FOOT + (WALLS_TO + FOOT) * t;
    // (bellied out a little below the island, leaning in a little as it rises)
    r = reach * (1 + 0.06 * Math.sin(t * Math.PI) - 0.08 * t * t);
    nx = 1;
    ny = 0;
  } else {
    const w = (v - wallShare) / (1 - wallShare), up = w * Math.PI / 2;
    r = reach * 0.92 * Math.cos(up);
    y = WALLS_TO + (ROOF - WALLS_TO) * Math.sin(up);
    nx = Math.cos(up);
    ny = Math.sin(up);
    // (in layers: each band of rock held near level, then stepping up to the next, its underside overhanging)
    const phase = valueNoise3(Math.sin(a) * 1.3, Math.cos(a) * 1.3, 4.1, 176) * 2.2;
    const q = (y - WALLS_TO) / LAYER.tall + phase, band = Math.floor(q), within = q - band;
    const stepped = band + ease(1 - LAYER.step, 1, within) - phase;
    // (eased in from the walls' top, so the roof meets them with no seam)
    const fromWalls = ease(0, 0.12, w);
    y = y * (1 - fromWalls) + (WALLS_TO + Math.max(0, stepped) * LAYER.tall) * fromWalls;
    r += ease(1 - LAYER.step, 1, within) * LAYER.overhang * w;
  }
  const x = Math.sin(a) * r, z = Math.cos(a) * r;
  const lump = valueNoise3(x * 0.055, y * 0.07, z * 0.055, 171) - 0.5;
  const ridge = valueNoise3(x * 0.16, y * 0.05, z * 0.16, 173) - 0.5;
  const chip = valueNoise3(x * 0.7, y * 0.7, z * 0.7, 172) - 0.5;
  // (ledges: the push held flat over bands of height, so the walls break in steps)
  const ledge = Math.round((valueNoise3(x * 0.09, y * 0.11, z * 0.09, 174) - 0.5) * 3) * 1.6;
  const front = frontOf(a), nearFloor = 1 - ease(10, 16, Math.abs(y - 3)), nearBody = 1 - ease(6, 12, Math.abs(y - 3));
  // (ribs and fissures running up the walls, sharp-edged, and a coarser chip: no smooth face anywhere)
  const rib = 1 - 2 * Math.abs(valueNoise3(x * 0.22, y * 0.025, z * 0.22, 179) - 0.5);
  const coarse = valueNoise3(x * 0.3, y * 0.3, z * 0.3, 180) - 0.5;
  let push = 9 * lump + 3.6 * ridge + 0.9 * chip + ledge + 3.2 * rib + 1.8 * coarse;
  const roof = ease(WALLS_TO - 6, WALLS_TO + 4, y), wall = 1 - roof;
  if (wall > 0) {
    // (the walls: buttresses standing in from the face, fissures running up into it, strata stepping in layers each
    // overhanging the one under, caves, and scree spreading from their foot into the water)
    const buttress = ease(0.55, 0.68, valueNoise3(Math.sin(a) * 7, y * 0.012, Math.cos(a) * 7, 181));
    const fissure = Math.max(0, 1 - Math.abs(valueNoise3(x * 0.35, y * 0.018, z * 0.35, 182) - 0.5) * 14);
    const layer = y / WALL.strata + valueNoise3(x * 0.03, 0.2, z * 0.03, 183) * 3;
    const strata = ease(0.72, 1, layer - Math.floor(layer));
    const cave = Math.max(0, valueNoise3(x * 0.05, y * 0.06, z * 0.05, 184) - 0.6) / 0.4;
    const scree = ease(-DROP + 18, -DROP - 2, y) * (0.7 + 0.6 * valueNoise3(x * 0.1, 0.4, z * 0.1, 185));
    push += wall * (-WALL.buttress * buttress + WALL.fissure * fissure - WALL.overhang * strata
      + WALL.cave * cave * cave - WALL.scree * scree);
  }
  if (roof > 0) {
    // (the roof rougher still: sharp ridges between its masses, deep recesses, the cleft over the stone)
    const sharp = 1 - 2 * Math.abs(valueNoise3(x * 0.07, y * 0.05, z * 0.07, 177) - 0.5);
    const hollow = Math.max(0, valueNoise3(x * 0.06, 0.7, z * 0.06, 178) - RECESS.from) / (1 - RECESS.from);
    const cleft = 1 - ease(OPENING.round * 0.9, OPENING.round * 2.4, Math.hypot(x - STONE.x, z - STONE.z));
    push += roof * (5 * lump + 6 * sharp - 3 + RECESS.deep * hollow * hollow + (OPENING.rise + 4) * cleft);
  }
  push *= (1 - 0.75 * front * Math.max(nearBody, roof * 0.5)) * (1 - 0.85 * mouthNear(a, y));
  // (the front's rock stands back from the island where a body is: pushed out only)
  if (front > 0.01) push = push * (1 - front * nearFloor) + Math.max(0, push) * front * nearFloor;
  // (the Wardens' niches and the fall's chute cut into it, `walls.ts`)
  if (v <= wallShare) {
    const cut = carved(a, y);
    if (cut) push += (cut.to - r - push) * cut.share;
  }
  out.pushed = push;
  const s = Math.sin(a), c = Math.cos(a);
  out.p.set(x + s * nx * push, y + ny * push, z + c * nx * push);
  return out;
}

/** The cavern's colour at `p`, pushed out by `pushed` (linear RGB into `out` at `i`): a cold grey in bands of strata,
 *  darker in its recesses and down toward the water, paler on what stands out. */
function cavernShade(p: Vec3, pushed: number, out: Float32Array, i: number): void {
  // (the roof keeps its paler grey and broad strata, which Kenneth liked; the walls darker, in finer layers)
  // (eased over 18 m: over 8, the walls' dark fine strata met the roof's pale broad ones in a band)
  const up = ease(WALLS_TO - 14, WALLS_TO + 4, p.y);
  const fine = 0.8 + 0.2 * Math.sin(p.y * 2.3 + valueNoise3(p.x * 0.06, p.y * 0.05, p.z * 0.06, 175) * 12);
  const broad = 0.68 + 0.32 * Math.sin(p.y * 0.9 + valueNoise3(p.x * 0.05, p.y * 0.04, p.z * 0.05, 175) * 9);
  const strata = fine * (1 - up) + broad * up;
  const stands = Math.min(1.5, Math.max(0.25, 1.05 - pushed * 0.07));
  const deep = 0.35 + 0.65 * ease(-DROP, 4, p.y);
  // (water seeping down it in dark streaks, and round the fall's chute: `walls.ts`)
  const seep = ease(0.6, 0.74, valueNoise3(p.x * 0.6, p.y * 0.015, p.z * 0.6, 186)) * (1 - ease(WALLS_TO - 4, WALLS_TO, p.y));
  const wet = Math.max(seep, 0.9 * wetAt(Math.atan2(p.x, p.z), p.y));
  // (its strata told apart by their own colours, some warm ochre, some a cold grey, a pale seam of quartz between two:
  // round 18, Kenneth's 367 "the walls around the cave look quite boring"; all one cold grey they read as one mass)
  const layer = p.y / BANDS.tall + valueNoise3(p.x * 0.02, 0.3, p.z * 0.02, 187) * 2.5;
  const warm = ease(0.45, 0.75, valueNoise3(Math.floor(layer) * 1.7, 0.4, 0.9, 188)) * (1 - up);
  const seam = (1 - ease(0, BANDS.seam, layer - Math.floor(layer))) * (1 - up) * (1 - wet);
  // (the front's rock darker: it stands nearest the stone's lights, and lit as the rest it read as pale plaster)
  const front = frontOf(Math.atan2(p.x, p.z)) * (1 - up);
  const k = (ROCK_GREY * (1 - up) + ROOF_GREY * up) * strata * stands * deep * (1 - 0.5 * wet) * (1 - 0.5 * front)
    * (1 + BANDS.seamPale * seam);
  const tint = [0.84 + 0.3 * warm, 0.92 + 0.04 * wet - 0.02 * warm, 1 + 0.1 * wet - 0.28 * warm];
  out.set([k * tint[0], k * tint[1], k * tint[2]], i * 3);
}

/** the walls' bands of colour: how tall each (m), the share of one its pale seam takes at its foot, and how much
 *  paler the seam is */
const BANDS = { tall: 5.5, seam: 0.07, seamPale: 0.9 };

/** the cavern's rock's grey (linear, before its strata and recesses): dark, so its light catches its edges alone */
const ROCK_GREY = 0.56, ROOF_GREY = 0.62;

/** `g` (flat-shaded) shaded by which way each face looks: a ledge's top paler (dust, light from above), an
 *  overhang's underside darker, so its layers read even in the dark; `keep(y)` how much of it at each height (the
 *  walls' let go toward the roof, which has none). */
export function byFacing(g: Geometry, keep: (y: number) => number = () => 1): Geometry {
  const n = g.attributes.normal, colour = g.attributes.color, p = g.attributes.position;
  for (let i = 0; i < n.count; i++) {
    const up = n.getY(i), facing = up > 0 ? 0.6 * ease(0.35, 0.9, up) : -0.45 * ease(0.2, 0.8, -up);
    const k = 1 + facing * keep(p.getY(i));
    colour.setXYZ(i, colour.getX(i) * k, colour.getY(i) * k, colour.getZ(i) * k);
  }
  return g;
}

/** A grid of points made by `point(i / cols, j / rows)`, coloured by `shade`, its UVs by `uvAt`: wound so a grid
 *  round the middle rising faces in to it, and one running down or out from it faces up and out (the island's floor,
 *  its cliffs). */
function grid(cols: number, rows: number, point: (u: number, v: number, at: Vec3) => number,
  shade: (p: Vec3, pushed: number, out: Float32Array, i: number) => void, uvAt: (u: number, p: Vec3) => [number, number]): Geometry {
  const pos = new Float32Array((cols + 1) * (rows + 1) * 3), uv = new Float32Array((cols + 1) * (rows + 1) * 2);
  const colour = new Float32Array(pos.length), p = new Vec3(), index: number[] = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const k = j * (cols + 1) + i, pushed = point(i / cols, j / rows, p);
      shade(p, pushed, colour, k);
      pos.set([p.x, p.y, p.z], k * 3);
      uv.set(uvAt(i / cols, p), k * 2);
    }
  }
  const row = cols + 1;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const k = j * row + i;
      index.push(k, k + row, k + 1, k + 1, k + row, k + row + 1);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(pos, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setAttribute('color', floats(colour, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** `g` coloured as the cavern's rock hanging from its roof (linear RGB, its vertices'): grey in strata, paler toward
 *  its tip (`tipPale`, as a stalactite's wet mineral), never darker than the walls round it. */
function hungRock(g: Geometry, seed: number, tipPale = 0): Geometry {
  const p = g.attributes.position, colour = new Float32Array(p.count * 3);
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < p.count; i++) {
    low = Math.min(low, p.getY(i));
    high = Math.max(high, p.getY(i));
  }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const strata = 0.75 + 0.25 * Math.sin(y * 3 + valueNoise3(x, y, z, seed) * 6);
    const tip = tipPale * (1 - (y - low) / Math.max(1e-6, high - low));
    const k = 0.42 * strata * (1 + tip);
    colour.set([k * 0.86, k * 0.93, k], i * 3);
  }
  g.setAttribute('color', floats(colour, 3));
  return g;
}

/** How near the middle `g`'s rock comes where a body or the camera is (m, across x and z, between the floor and 8 m
 *  up). */
function nearestRock(g: Geometry): number {
  const p = g.attributes.position;
  let near = Infinity;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y > -1 && y < 8) near = Math.min(near, Math.hypot(p.getX(i), p.getZ(i)));
  }
  return near;
}

/** `g` with every face its own, flat-shaded: broken rock. */
export function faceted(g: Geometry): Geometry {
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** The island's rock: a skin of it under the floor out to its broken rim, a lip rising there, then the cliffs dropping
 *  to the water, leaning in under it, broken in ledges, and spreading out in scree at their foot. */
function islandPoint(a: number, depth: number, out: Vec3): number {
  const rim = islandReach(a), x0 = Math.sin(a), z0 = Math.cos(a);
  if (depth <= 0) {
    // (the floor's skin: the share -depth of the way in from the rim; a broken lip at the rim, under the guard)
    const f = 1 + depth, r = rim * f;
    // (none at the front, under the rock, where the tunnel's floor runs out over it)
    const lip = ease(0.9, 0.985, f) * (0.12 + 0.3 * (valueNoise3(x0 * 9, z0 * 9, 2.1, 213) - 0.3)) * (1 - frontOf(a));
    const y = -0.05 + Math.max(-0.02, lip) - ease(0.985, 1, f) * 0.2;
    out.set(x0 * r, y, z0 * r);
    return 0;
  }
  const y = -depth * (DROP + 2);
  // (narrowing down into the dark, then spreading in scree at the water)
  const lean = 1 - 0.1 * ease(0, 24, -y) - 0.22 * ease(16, DROP, -y) + 0.45 * ease(DROP - 10, DROP + 2, -y) ** 2;
  const x = x0 * rim, z = z0 * rim;
  const lump = valueNoise3(x * 0.2, y * 0.06, z * 0.2, 215) - 0.5, chip = valueNoise3(x * 0.8, y * 0.5, z * 0.8, 216) - 0.5;
  const ledge = Math.round((valueNoise3(x * 0.12, y * 0.14, z * 0.12, 217) - 0.5) * 3) * 0.9;
  // (crags running down it, sharp-edged; cracks cut into it; each band of its strata jutting out at its top, a ledge
  // over the band under it)
  const crag = 1 - 2 * Math.abs(valueNoise3(x * 0.45, y * 0.035, z * 0.45, 219) - 0.5);
  const crack = Math.max(0, 1 - Math.abs(valueNoise3(x * 0.9, y * 0.03, z * 0.9, 220) - 0.5) * 12);
  const layer = -y / 3.2 + valueNoise3(x * 0.1, 0.3, z * 0.1, 221) * 2, jut = ease(0.7, 1, layer - Math.floor(layer));
  let push = (4 * lump + 2.4 * crag - 2.6 * crack + 0.8 * chip + 1.4 * jut + ledge) * ease(0, 1.5, -y);
  // (never jutting far out just under the rim, where it would hide the drop from the island)
  push = Math.min(push, 0.5 + 0.12 * -y);
  const r = rim * lean + push;
  out.set(x0 * r, y - 0.2, z0 * r);
  return push;
}

/** The island's colour at `p` (linear RGB into `out` at `i`): its floor a dark worn grey, the rim's lip paler, the
 *  cliffs cold grey in strata going dark down to the water. */
function islandShade(p: Vec3, pushed: number, out: Float32Array, i: number): void {
  const strata = 0.8 + 0.2 * Math.sin(p.y * 2.1 + valueNoise3(p.x * 0.15, p.y * 0.08, p.z * 0.15, 218) * 10);
  const down = p.y < -0.3 ? 0.3 + 0.7 * ease(-DROP * 0.7, -0.3, p.y) : 1;
  // (the floor's skin dark, seen only between the flagstones and where they're gone)
  const k = (p.y > -0.3 ? 0.11 + Math.max(0, p.y) * 0.9 : ROCK_GREY * strata) * down * Math.min(1.4, 1 + pushed * 0.08);
  out.set([k * 0.86, k * 0.92, k], i * 3);
}

/** A soft sliver of light (a glint on the water): bright along its middle, gone at its ends and sides. */
function softSliver(): ReturnType<typeof textureFromCanvas> {
  const w = 64, h = 16, c = canvasOf(w, h), cx = ctx2d(c), image = cx.createImageData(w, h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w * 2 - 1, v = (j + 0.5) / h * 2 - 1;
      const a = Math.max(0, 1 - u * u) ** 2 * Math.max(0, 1 - v * v) ** 2, k = (j * w + i) * 4;
      image.data[k] = image.data[k + 1] = image.data[k + 2] = Math.round(255 * a);
      image.data[k + 3] = 255;
    }
  }
  cx.putImageData(image, 0, 0);
  return textureFromCanvas(c);
}

/** the haze down the drop: the heights of its layers (m) and how bright they are */
const HAZE = { at: [-DROP * 0.45, -DROP * 0.75], opacity: 0.09 };
/** the mist lying on the water: its height over it (m) and how bright */
const MIST = { over: 2.5, opacity: 0.16 };

/** The haze's picture: soft drifts of it, thicker away from the middle (where the island stands over it), gone at
 *  its rim. */
function hazePicture(): ReturnType<typeof textureFromCanvas> {
  const n = 256, c = canvasOf(n), cx = ctx2d(c), image = cx.createImageData(n, n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n * 2 - 1, v = (j + 0.5) / n * 2 - 1, d = Math.hypot(u, v);
      const drift = valueNoise3(u * 3, v * 3, 0.5, 219) * 0.7 + valueNoise3(u * 9, v * 9, 1.5, 220) * 0.3;
      const a = Math.max(0, drift - 0.25) * 1.6 * ease(0.15, 0.4, d) * (1 - ease(0.75, 1, d)), k = (j * n + i) * 4;
      image.data[k] = image.data[k + 1] = image.data[k + 2] = Math.round(255 * Math.min(1, a));
      image.data[k + 3] = 255;
    }
  }
  cx.putImageData(image, 0, 0);
  return textureFromCanvas(c);
}

/** A tower of rock standing out of the water: a column of the cavern's own rock, fluted down its length where the
 *  water ran, stepping in at its strata, narrowing as it rises and broken off ragged at its top; its foot at 0, `long` m
 *  tall, `thick` m round at its foot. Flat-shaded, coloured as the hung rock is. Kenneth's round 6: at 11 sides and a row
 *  every 1.6 m they read as nothing, so they're divided finely (`TOWER_DETAIL`), chipped and grained at two finer
 *  scales over their flutes, and their faces toward the island paler, catching the stone's and the shaft's spill. */
function tower(seed: number, thick: number, long: number): Geometry {
  const sides = TOWER_DETAIL.sides, rows = Math.max(12, Math.round(long / TOWER_DETAIL.row));
  const points: number[] = [], index: number[] = [];
  const rng = mulberry(seed);
  const brokenAt = Array.from({ length: sides }, () => 1 - rng() * 0.12);
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    for (let i = 0; i <= sides; i++) {
      const a = (i % sides) / sides * TAU, y = brokenHeight(t, long, brokenAt[i % sides]);
      const r = towerRadius(seed, thick, t, a, y);
      points.push(Math.cos(a) * r, y, Math.sin(a) * r);
    }
  }
  const row = sides + 1;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < sides; i++) {
      const k = j * row + i;
      // The tower runs from +x toward +z. Face out and keep gridGround's diagonal.
      index.push(k, k + row, k + 1, k + 1, k + row, k + row + 1);
    }
  }
  // (its top: a broken face across it, uneven)
  const middle = points.length / 3, peak = long * (0.94 + rng() * 0.05);
  points.push(0, peak, 0);
  for (let i = 0; i < sides; i++) index.push(rows * row + i + 1, rows * row + i, middle);
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(points), 3));
  g.setAttribute('uv', floats(new Float32Array(points.length / 3 * 2), 2));
  g.setIndex(index);
  const flat = faceted(g);
  boxUVs(flat);
  return byFacing(hungRock(flat, seed));
}

/** how steeply a tower's break is eased in toward its top (a power of the way up: under 7, the rows only ever rise) */
const BREAK_EASE = 6;

/**
 * The height of a tower's row `t` of the way up (m), `long` m tall, its side broken off at `top` of that: eased in
 * over its top rows. Its rim alone stood at the break, below the row under it (0.88 to 1 of the way up, where that row
 * was at 0.98), so its skin folded back on itself round its top: a crystal grown out of it read as out of the rock and
 * inside the fold at once (Kenneth's round 17, "Some crystals appear to be floating still").
 */
function brokenHeight(t: number, long: number, top: number): number {
  return t * long * (1 - (1 - top) * t ** BREAK_EASE);
}

/** A tower's radius (m) at angle `a` (rad, local: its points at (cos a, sin a)) and height `y`, `t` of the way up. */
function towerRadius(seed: number, thick: number, t: number, a: number, y: number): number {
  const flute = valueNoise3(Math.cos(a) * 2.2, y * 0.04, Math.sin(a) * 2.2, seed) - 0.5;
  const strata = ease(0.48, 0.92, (y / 7.5 + valueNoise3(Math.cos(a), y * 0.04, Math.sin(a), seed + 1)) % 1);
  const lump = valueNoise3(Math.cos(a) * 0.8, y * 0.08, Math.sin(a) * 0.8, seed + 2) - 0.5;
  const chip = valueNoise3(Math.cos(a) * 5, y * 0.5, Math.sin(a) * 5, seed + 3) - 0.5;
  const grain = valueNoise3(Math.cos(a) * 14, y * 1.6, Math.sin(a) * 14, seed + 4) - 0.5;
  const buttress = 1.46 - 0.58 * t + 0.2 * (1 - t) ** 4;
  return thick / 2 * (buttress * (1 + 0.65 * flute + 0.42 * lump + 0.18 * chip + 0.06 * grain) + 0.38 * strata);
}

/** How far inside a tower a point is (m), the tower as `tower(seed, thick, long)` draws it (its facets between its
 *  nodes: `gridGround`) and the room lays it: turned `spin` about its axis, tilted `tilt` about z at its foot, stood
 *  at (x, -FOOT, z). What its crystals are rooted in (`Ground`). */
function towerGround(seed: number, thick: number, long: number, spin: number, tilt: number, x: number, z: number): Ground {
  const cs = Math.cos(spin), ss = Math.sin(spin), ct = Math.cos(tilt), st = Math.sin(tilt);
  const sides = TOWER_DETAIL.sides, rows = Math.max(12, Math.round(long / TOWER_DETAIL.row));
  // (its broken top's heights and its peak, drawn from its stream as `tower` draws them)
  const rng = mulberry(seed), brokenAt = Array.from({ length: sides }, () => 1 - rng() * 0.12);
  const peak = long * (0.94 + rng() * 0.05);
  const rimAt = (i: number): Vec3 => {
    const a = ((i % sides) / sides) * TAU, y = long * brokenAt[i % sides], r = towerRadius(seed, thick, 1, a, y);
    return new Vec3(r, y, 0);
  };
  const rim = Array.from({ length: sides + 1 }, (_, i) => rimAt(i));
  // (its top: a fan from its rim's points to its peak over its middle, read straight down)
  const rimOver = (q: Vec3): { r: number; y: number } => {
    const f = ((((Math.atan2(q.z, q.x) + TAU) % TAU) / TAU) * sides), i = Math.floor(f) % sides, w = f - Math.floor(f);
    // Intersect this ray with the actual chord between the two rim points. Interpolating by angle
    // alone lifts the cap above its triangle where the rock has a deep flute.
    const step = TAU / sides, left = Math.sin((1 - w) * step) / rim[i].x, right = Math.sin(w * step) / rim[i + 1].x;
    return { r: Math.sin(step) / (left + right), y: (rim[i].y * left + rim[i + 1].y * right) / (left + right) };
  };
  const cap = (q: Vec3): number => {
    const over = rimOver(q);
    return peak + (over.y - peak) * Math.min(1, Math.hypot(q.x, q.z) / over.r) - q.y;
  };
  const skin = gridGround({
    cols: sides, rows, wraps: true,
    node: (i, j, out) => {
      const a = (i / sides) * TAU, t = j / rows, y = brokenHeight(t, long, brokenAt[i]);
      const r = towerRadius(seed, thick, t, a, y);
      out.set(Math.cos(a) * r, y, Math.sin(a) * r);
    },
    cellOf: (q) => [(((Math.atan2(q.z, q.x) + TAU) % TAU) / TAU) * sides, (q.y / long) * rows],
    into: (q, out) => out.set(-q.x, 0, -q.z).normalize(),
  }, (q) => (q.y > 0 && Math.hypot(q.x, q.z) < rimOver(q).r ? cap(q) : -1));
  const local = new Vec3();
  return (p) => {
    const qx = p.x - x, qy = p.y + FOOT, qz = p.z - z;
    // (its tilt about z undone, then its spin about y: in its own frame, its points at (cos a, sin a) times its radius)
    const tx = qx * ct + qy * st;
    local.set(tx * cs - qz * ss, -qx * st + qy * ct, tx * ss + qz * cs);
    if (local.y < 0) return -1;
    const top = cap(local);
    return Math.hypot(local.x, local.z) < 1e-4 ? top : Math.min(skin(local), top);
  };
}

/** the heights a wall's face is read at for its nearest, from the water up past the towers' tops (m) */
const TOWER_SPAN = { from: -DROP + 4, to: 14, steps: 24 };

/** How near the middle the cavern's wall comes at angle `a` (rad) between the water and the towers' tops (m). */
function wallNearest(a: number): number {
  const wallShare = 0.72, point: RockPoint = { p: new Vec3(), pushed: 0 };
  let nearest = Infinity;
  for (let k = 0; k <= TOWER_SPAN.steps; k++) {
    const y = TOWER_SPAN.from + ((TOWER_SPAN.to - TOWER_SPAN.from) * k) / TOWER_SPAN.steps;
    cavernAt(a, ((y + FOOT) / (WALLS_TO + FOOT)) * wallShare, point);
    nearest = Math.min(nearest, Math.hypot(point.p.x, point.p.z));
  }
  return nearest;
}

/** A tower's faces toward the island made paler, as the stone's glow and the shaft's spill would light them from
 *  across the water, the more the higher they stand (its points as placed in the room: the island at the middle). */
function litFromIsland(g: Geometry): Geometry {
  const p = g.attributes.position, n = g.attributes.normal, colour = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), far = Math.hypot(x, z) || 1;
    const toward = -(n.getX(i) * x + n.getZ(i) * z) / far, facing = Math.max(0, toward);
    const high = ease(-DROP, 10, p.getY(i));
    // (its edges as seen from the island, where a face turns away from it, a cold rim: round 7, they still read dim)
    const rim = Math.max(0, 1 - Math.abs(toward) * 2.2) ** 2;
    const k = 1 + TOWER_DETAIL.spill * facing * (0.6 + 0.4 * high);
    const edge = TOWER_DETAIL.rim * rim * (0.4 + 0.6 * high);
    colour.setXYZ(i, colour.getX(i) * k + 0.05 * edge, colour.getY(i) * k + 0.08 * edge,
      colour.getZ(i) * k * 1.06 + 0.12 * edge);
  }
  return g;
}

/** Cool reflected light on rock, baked once into its existing vertices. Only test this tower or slice's own
 * shafts. Nearby shafts share a pool. */
function crystalSpill(g: Geometry, shafts: Geometry[]): void {
  if (!shafts.length) return;
  const centres: Vec3[] = [];
  for (const shaft of shafts) {
    const p = shaft.attributes.position, centre = new Vec3().fromBufferAttribute(p, 0);
    centre.lerp(crystalTip(shaft), 0.4);
    if (centres.every((other) => other.distanceToSquared(centre) > 4)) centres.push(centre);
  }
  const p = g.attributes.position, colour = g.attributes.color, at = new Vec3();
  for (let i = 0; i < p.count; i++) {
    at.fromBufferAttribute(p, i);
    let nearest = 16;
    for (const c of centres) nearest = Math.min(nearest, at.distanceToSquared(c));
    if (nearest === 16) continue;
    const glow = (1 - nearest / 16) ** 3;
    colour.setXYZ(i, colour.getX(i) + 0.14 * glow, colour.getY(i) + 0.73 * glow, colour.getZ(i) + 0.65 * glow);
  }
}

/** Wall and tower shafts grow straight from the parent mesh. Only island clusters need a separate stone bed. */
function addCrystals(node: Node, parts: CrystalParts, glass: LitMaterial, name: string): void {
  const shafts = new Mesh(mergeGeometries(parts.shafts), glass);
  shafts.name = name;
  node.add(shafts);
}

/** What the cavern gives the room. */
export interface Cavern {
  /** the walls' slices, each with whether the eye at `e` stands out past it */
  slices: { group: Node; name: string; outside: (e: Vec3) => boolean }[];
  /** the roof and what hangs from it */
  ceiling: Node;
  /** how far the way up's face stands (m along +z): its steps start just past it */
  front: number;
  /** the guard round the edge, never shown: what the room's wall keeps a body inside of */
  guard: Node;
}

/** The crack the shaft of light comes through, flat and facing down: a ragged hole and jagged slivers out from it. */
function lightCrack(rng: () => number): Geometry {
  const pos: number[] = [], index: number[] = [];
  const hole = 10;
  pos.push(0, 0, 0);
  for (let k = 0; k <= hole; k++) {
    const a = (k / hole) * TAU, r = 0.9 + rng() * 0.5;
    pos.push(Math.sin(a) * r, 0, Math.cos(a) * r);
    if (k > 0) index.push(0, k, k + 1);
  }
  for (let arm = 0; arm < 7; arm++) {
    let a = (arm / 7) * TAU + rng() * 0.5, x = Math.sin(a) * 1.0, z = Math.cos(a) * 1.0, wide = 0.3;
    for (let step = 0; step < 4; step++) {
      a += (rng() - 0.5) * 0.9;
      const long = 0.5 + rng() * 0.5, nx = x + Math.sin(a) * long, nz = z + Math.cos(a) * long;
      const sx = Math.cos(a) * wide, sz = -Math.sin(a) * wide, base = pos.length / 3;
      wide *= 0.75;
      pos.push(x - sx, 0, z - sz, x + sx, 0, z + sz, nx + Math.cos(a) * wide, 0, nz - Math.sin(a) * wide,
        nx - Math.cos(a) * wide, 0, nz + Math.sin(a) * wide);
      index.push(base, base + 1, base + 2, base, base + 2, base + 3);
      x = nx;
      z = nz;
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setIndex(index);
  return g;
}

/** The cavern, built into `group` (its moving glints into `updaters`). */
export function buildCavern(group: Node, updaters: Updater[],
  M: { rock: LitMaterial; loose: LitMaterial; stones: LitMaterial }): Cavern {
  const rng = mulberry(9157);
  if (import.meta.env.DEV) CRYSTALS_GROWN.length = 0;
  crystalsAfresh();
  // --- the island: its floor's skin out to the rim, the rim's lip, the cliffs under it to the water ---
  const islandUV = (u: number, p: Vec3): [number, number] => p.y > -0.4 ? [p.x / 4, p.z / 4] : [u * TAU * 14 / 4, p.y / 4];
  const top = new Mesh(grid(AROUND, TOP_RINGS, (u, v, at) => islandPoint(u * TAU, v - 1, at), islandShade, islandUV),
    M.rock);
  top.receiveShadow = true;
  top.name = 'island';
  group.add(top);
  const cliffFaces = grid(CLIFF_AROUND, CLIFF_ROWS, (u, v, at) => islandPoint(u * TAU, v, at), islandShade, islandUV);
  const cliffs = new Mesh(byFacing(faceted(cliffFaces)), M.rock);
  cliffs.receiveShadow = true;
  cliffs.name = 'cliffs';
  group.add(cliffs);
  // --- the cavern's walls: its slices round the middle ---
  const slices: Cavern['slices'] = [], sliceRock: Geometry[] = [], at: RockPoint = { p: new Vec3(), pushed: 0 };
  const cavernUV = (a: number) => (u: number, p: Vec3): [number, number] => [(a + u * TAU / SLICES) * 40 / 4, p.y / 4];
  const turnOf = (e: Vec3): number => Math.atan2(e.x, e.z);
  const wallShare = 0.72;
  for (let s = 0; s < SLICES; s++) {
    const a0 = (s / SLICES) * TAU - Math.PI / SLICES, mid = a0 + Math.PI / SLICES;
    const slice = new Node();
    slice.name = `rock ${s}`;
    group.add(slice);
    // (their facing let go over their top 12 m, as the roof has none: Kenneth's round 16, "texture transition from
    // ceiling to wall is too sudden")
    const g = holed(byFacing(faceted(grid(WALL_AROUND / SLICES, WALL_ROWS, (u, v, p) => {
      cavernAt(a0 + u * TAU / SLICES, v * wallShare, at);
      p.copy(at.p);
      return at.pushed;
    }, cavernShade, cavernUV(a0))), (y) => 1 - ease(WALLS_TO - 12, WALLS_TO, y)));
    const mesh = new Mesh(g, M.rock);
    mesh.receiveShadow = true;
    slice.add(mesh);
    sliceRock.push(g);
    // (cut away only while the eye stands within its own way round and out past its own nearest rock where a body is:
    // cut whenever the eye stood past the rock at the eye's own way, within 60° of it, every slice near the front went
    // as he stood by it, the far walls 30 m off among them, and the screen beside him went black: Kenneth's round 5)
    const inner = nearestRock(g);
    slices.push({
      group: slice, name: slice.name, outside: (e) => {
        const d = Math.abs(wrap(turnOf(e) - mid));
        return d < Math.PI / SLICES + SLICE_SLACK && Math.hypot(e.x, e.z) > inner - 0.3;
      },
    });
  }
  // --- what makes each wall its own: the Wardens in their niches, the fall, the columns, the seam (`walls.ts`) ---
  const wallFace = (a: number, y: number): Vec3 =>
    cavernAt(a, ((y + FOOT) / (WALLS_TO + FOOT)) * wallShare, { p: new Vec3(), pushed: 0 }).p;
  buildWalls(slices.map((slice) => slice.group), wallFace, { stones: M.stones, rock: M.rock, updaters });
  const front = cavernReach(0);
  // --- the roof: rough rock in layers and recesses, hung with stalactites, rock masses and crystals ---
  const ceiling = new Node();
  ceiling.name = 'ceiling';
  group.add(ceiling);
  const roof = new Mesh(faceted(grid(AROUND, ROOF_ROWS, (u, v, p) => {
    cavernAt(u * TAU - Math.PI, wallShare + v * (1 - wallShare), at);
    p.copy(at.p);
    return at.pushed;
  }, cavernShade, (_u, p) => [p.x / 4, p.z / 4])), M.rock);
  roof.name = 'roof';
  ceiling.add(roof);
  /** the roof's height over (x, z) (m): its rock where it's that far out the way it lies */
  const roofOver = (x: number, z: number): number => {
    const a = Math.atan2(x, z), f = Math.min(0.99, Math.hypot(x, z) / (cavernReach(a) * 0.92));
    cavernAt(a, wallShare + (1 - wallShare) * (Math.acos(f) / (Math.PI / 2)), at);
    return at.p.y;
  };
  /** a spot under the roof, `least` to `most` of the way out to the walls, `room` m clear of the cleft over the
   *  stone and the shaft under it */
  const roofSpot = (least: number, most: number, room = 0): [number, number] => {
    for (;;) {
      const a = rng() * TAU, r = cavernReach(a) * 0.92 * (least + rng() * (most - least));
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (Math.hypot(x - STONE.x, z - STONE.z) > OPENING.round * 2.4 + room) return [x, z];
    }
  };
  // Rooted clusters share a single pulsing atlas across all the rock faces.
  const glass = crystalMaterial(1.45);
  updaters.push((_dt, t) => { glass.emissiveIntensity = 1.45 + 0.19 * Math.sin(t * 0.83); });
  const roofCrystals: CrystalParts = { shafts: [], rock: [] };
  const cliffCrystals: CrystalParts = { shafts: [], rock: [] };
  const wallCrystals: CrystalParts[] = slices.map(() => ({ shafts: [], rock: [] }));
  /** a stalactite `long` m, `thick` round, its root `up` m into the rock over (x, z); broken off short if `broken` */
  const drip = (x: number, z: number, long: number, thick: number, broken: boolean, seed: number): void => {
    const g = faceted(dripstone(seed, thick, broken ? long * 0.45 : long, broken ? 0.45 : 0.04, false).rotateX(Math.PI));
    g.setAttribute('uv', floats(new Float32Array(g.attributes.position.count * 2), 2));
    boxUVs(g);
    const mesh = new Mesh(hungRock(g, seed, 0.6), M.rock);
    mesh.position.set(x, roofOver(x, z) + 1.2 + thick * 0.4, z);
    mesh.rotation.set((rng() - 0.5) * 0.08, rng() * TAU, (rng() - 0.5) * 0.08);
    ceiling.add(mesh);
  };
  // (in clusters: one long, the rest about it shorter, some broken off; the odd one alone)
  for (let k = 0; k < DRIPS.clusters; k++) {
    const [x, z] = roofSpot(0.1, 0.9);
    const lead = 3 + rng() * rng() * 15;
    drip(x, z, lead, 0.35 + lead * 0.07 + rng() * 0.4, rng() < DRIPS.broken, 900 + k * 7);
    const more = k % 5 === 4 ? 0 : 2 + Math.floor(rng() * 5);
    for (let n = 0; n < more; n++) {
      const a = rng() * TAU, d = 0.8 + rng() * 2.6, long = 0.8 + rng() * lead * 0.6;
      drip(x + Math.sin(a) * d, z + Math.cos(a) * d, long, 0.2 + long * 0.08 + rng() * 0.25, rng() < DRIPS.broken,
        901 + k * 7 + n);
    }
  }
  // (masses of rock hanging from it: slabs of its layers, broken, tilted, set into it)
  for (let k = 0; k < MASSES; k++) {
    // (coarse, so its faces break sharp: finer, a slab read as a smooth pillow stuck to the roof)
    const wide = 5 + rng() * 8, thick = 1.2 + rng() * 2;
    const [x, z] = roofSpot(0.15, 0.95, wide * 0.6);
    const slab = new Mesh(hungRock(faceted(boulderGeo(1500 + k, 1, 1)), 1500 + k), M.rock);
    slab.scale.set(wide, thick, wide * (0.45 + rng() * 0.4));
    slab.position.set(x, roofOver(x, z) + thick * 0.15, z);
    slab.rotation.set((rng() - 0.5) * 0.3, rng() * TAU, (rng() - 0.5) * 0.3);
    ceiling.add(slab);
  }
  // (clusters of crystal glowing up in the dark between them, each shaft rooted in the roof as drawn: how far over its
  // rock a point is)
  const roofGround = gridGround({
    cols: AROUND, rows: ROOF_ROWS, wraps: true,
    node: (i, j, out) => out.copy(cavernAt((i / AROUND) * TAU - Math.PI, wallShare + (j / ROOF_ROWS) * (1 - wallShare), at).p),
    cellOf: (p) => {
      const a = Math.atan2(p.x, p.z), f = Math.min(1, Math.hypot(p.x, p.z) / (cavernReach(a) * 0.92));
      return [((a + Math.PI) / TAU) * AROUND, (Math.acos(f) / (Math.PI / 2)) * ROOF_ROWS];
    },
    into: (_, out) => out.set(0, 1, 0),
  }, (p) => p.y - roofOver(p.x, p.z));
  growsOn('roof crystals', { geometries: [roof.geometry], shell: true });
  for (let k = 0; k < ROOF_CRYSTALS; k++) {
    const [x, z] = roofSpot(0.2, 0.8);
    // (growing down out of the roof, their rock sunk up into it)
    const down = new Vec3((rng() - 0.5) * 0.5, -1, (rng() - 0.5) * 0.5).normalize();
    const lay = growingFrom(new Vec3(x, roofOver(x, z) + 0.7, z), down, rng() * TAU);
    crystalCluster(2100 + k, 1.6 + rng() * 0.8, rng, roofCrystals, lay, 1, roofGround);
  }
  crystalSpill(roof.geometry, roofCrystals.shafts);
  addCrystals(ceiling, roofCrystals, glass, 'roof crystals');
  // (the crack at the cleft's head the shaft comes down through: jagged slivers of pale light, joined at a hole)
  const daylight = nearGlow(new UnlitMaterial({ color: new Color(0xd8ecff).multiplyScalar(2.4), side: DoubleSide }));
  const crack = new Mesh(lightCrack(rng), daylight);
  // (under the lowest of the cleft's rock round it, so none of the crack is inside the rock)
  let cleftLow = roofOver(STONE.x, STONE.z);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    cleftLow = Math.min(cleftLow, roofOver(STONE.x + Math.sin(a) * 2.6, STONE.z + Math.cos(a) * 2.6));
  }
  crack.position.set(STONE.x, Math.min(ROOF + OPENING.rise, cleftLow - 0.5), STONE.z);
  crack.name = 'light crack';
  ceiling.add(crack);
  // --- towers of rock standing out of the water against the far walls, in bunches, some half in the rock (Kenneth's
  // round 5: they stood alone out in the water as stacks of round blocks, "push them into the wall, add more, bunch them
  // against the wall") ---
  const towers: Geometry[] = [], towerRng = mulberry(4417), towerCrystals: CrystalParts = { shafts: [], rock: [] };
  for (let k = 0; k < TOWER_BUNCHES; k++) {
    const a = Math.PI * (0.36 + 1.28 * (k / (TOWER_BUNCHES - 1))) * (k % 2 ? 1 : -1) + (rng() - 0.5) * 0.15;
    // (the wall's face that way at its nearest from the water up to the towers' tops: the bunch stands against it.
    // Round 7: read at the water's height alone, the wall's strata overhanging above it swallowed each tower but its
    // top, a pale piece showing out of the rock: "invisible in every picture")
    const face = wallNearest(a), many = 2 + Math.floor(rng() * 3);
    for (let n = 0; n < many; n++) {
      // (round 7: stood 1.5 to 6 m off the wall's face, its buttresses and lumps swallowed most of each, a pale
      // piece showing here and there; out of them now, still bunched against it)
      const turn = a + (rng() - 0.5) * 0.12, r = face - TOWER_DETAIL.off - rng() * 5;
      const long = DROP - 14 + rng() * 30 - n * 6, thick = 2.2 + rng() * 2.2;
      const g = tower(1300 + k * 7 + n, thick, long);
      const spin = rng() * TAU, tilt = (rng() - 0.5) * 0.06, x = Math.sin(turn) * r, z = Math.cos(turn) * r;
      g.rotateY(spin).rotateZ(tilt).translate(x, -FOOT, z);
      towers.push(g);
      const first = towerCrystals.shafts.length;
      // (its crown: a great cluster of crystal grown out of its broken top (its own rock, no lump of its own: one read
      // as a mushroom cap over the tower), leaning a little toward the island, so the
      // tower reads as rock carrying crystal as quartz grows; round 15, its veins were glowing strips laid on it)
      // (the tower leans by its tilt about its foot, its top up to 2 m off its foot's line: the crown and the face's
      // clusters laid where it stands as drawn, sunk into its rock and spreading no wider than it, or they hung in the
      // air beside it, Kenneth's round 16 "some crystals are floating as well (the large ones)")
      growsOn('tower crystals', { geometries: [g], shell: false });
      const seed = 1300 + k * 7 + n, ground = towerGround(seed, thick, long, spin, tilt, x, z), axis = (up: number): Vec3 => new Vec3(x - long * up * Math.sin(tilt),
        -FOOT + long * up * Math.cos(tilt), z);
      const crown = TOWER_CROWN.size[0] + towerRng() * TOWER_CROWN.size[1], topR = towerRadius(seed, thick, TOWER_CROWN.at, 0, long * TOWER_CROWN.at);
      crystalCluster(3100 + k * 9 + n, crown, towerRng, towerCrystals, growingFrom(axis(TOWER_CROWN.at),
        new Vec3(-Math.sin(turn) * 0.25, 1, -Math.cos(turn) * 0.25).normalize(), towerRng() * TAU),
        Math.min(1, (topR * 0.8) / (crown * 0.55)), ground);
      // (crystals grown out of its face toward the island, glowing: what catches the eye across the water, Kenneth's
      // round 6 "invisible in every picture"; a stream of their own, so nothing placed after moves)
      for (let c = TOWER_CROWN.face[0] + Math.floor(towerRng() * TOWER_CROWN.face[1]); c > 0; c--) {
        const up = TOWER_CROWN.up[0] + towerRng() * (TOWER_CROWN.up[1] - TOWER_CROWN.up[0]);
        const toward = turn + (towerRng() - 0.5) * 1.1;
        // (its face that way as drawn: the tower's own angle there, its points at (cos a, sin a) turned by its spin,
        // the least of its radius about it, so the cluster's rock sits into the flutes, never over a hollow)
        const local = spin + Math.atan2(-Math.cos(toward), -Math.sin(toward));
        let reach = Infinity;
        for (const d of [-0.2, -0.1, 0, 0.1, 0.2]) reach = Math.min(reach, towerRadius(seed, thick, up, local + d, long * up));
        const at = axis(up), face = reach * 1.04;
        const out = new Vec3(-Math.sin(toward), 0.45, -Math.cos(toward)).normalize();
        // (spread no wider than the face it grows from: across a tower's curve its lesser shafts stood off the face, or
        // leant back into it, and were left out)
        const size = TOWER_CROWN.faceSize[0] + towerRng() * TOWER_CROWN.faceSize[1];
        crystalCluster(2600 + k * 9 + n * 3 + c, size, towerRng, towerCrystals,
          growingFrom(new Vec3(at.x - Math.sin(toward) * face, at.y, at.z - Math.cos(toward) * face), out, towerRng() * TAU),
          Math.min(1, (reach * TOWER_CROWN.faceSpread) / (size * 0.55)), ground);
      }
      crystalSpill(g, towerCrystals.shafts.slice(first));
    }
  }
  addCrystals(group, towerCrystals, glass, 'tower crystals');
  // (in the rock's own material with a faint cold glow of its own: out by the far walls no light of the pool reaches
  // them, and painted paler alone they stayed black; no pipeline of its own)
  const towerRock = M.rock.clone();
  towerRock.emissive = TOWER_DETAIL.glow;
  const towerMesh = new Mesh(litFromIsland(mergeGeometries(towers)), towerRock);
  towerMesh.name = 'towers';
  group.add(towerMesh);
  // --- crystals: clusters growing out of the cliffs under the rim, glowing in the dark (no light of their own) ---
  growsOn('cliff crystals', { geometries: [top.geometry, cliffs.geometry], shell: false });
  // (each shaft rooted in the cliffs as drawn: their grid's points pushed straight out from the middle)
  const cliffPoint = new Vec3();
  const cliffGround = gridGround({
    cols: CLIFF_AROUND, rows: CLIFF_ROWS, wraps: true,
    node: (i, j, out) => {
      islandPoint((i / CLIFF_AROUND) * TAU, j / CLIFF_ROWS, cliffPoint);
      out.copy(cliffPoint);
    },
    cellOf: (p) => [(((Math.atan2(p.x, p.z) + TAU) % TAU) / TAU) * CLIFF_AROUND, (-(p.y + 0.2) / (DROP + 2)) * CLIFF_ROWS],
    into: (p, out) => out.set(-p.x, 0, -p.z).normalize(),
  });
  for (let k = 0; k < 16; k++) {
    const a = rng() * TAU;
    if (frontOf(a) > 0.2) continue;
    // (its foot a little inside the cliff as drawn there, crags, ledges and all: set by the cliff's lean alone, most
    // stood metres inside its crags or out from its cracks, and their shafts were left out)
    const y = -3 - rng() * (DROP - 10);
    islandPoint(a, -y / (DROP + 2), cliffPoint);
    const r = Math.hypot(cliffPoint.x, cliffPoint.z) - 0.4;
    const out = new Vec3(Math.sin(a) * 0.8, 0.5, Math.cos(a) * 0.8).normalize();
    crystalCluster(2200 + k, 0.9 + rng() * 0.8, rng, cliffCrystals,
      growingFrom(new Vec3(Math.sin(a) * r, y, Math.cos(a) * r), out, rng() * TAU), 1, cliffGround);
  }
  crystalSpill(cliffs.geometry, cliffCrystals.shafts);
  addCrystals(group, cliffCrystals, glass, 'cliff crystals');
  // (how far past the walls' face a point is, as drawn: what their crystals are rooted in)
  const faceAt: RockPoint = { p: new Vec3(), pushed: 0 };
  const wallGround = gridGround({
    cols: WALL_AROUND, rows: WALL_ROWS, wraps: true,
    node: (i, j, out) => out.copy(cavernAt((i / WALL_AROUND) * TAU - Math.PI / SLICES, (j / WALL_ROWS) * wallShare, faceAt).p),
    cellOf: (p) => [((Math.atan2(p.x, p.z) + Math.PI / SLICES) / TAU) * WALL_AROUND,
      ((p.y + FOOT) / (WALLS_TO + FOOT)) * WALL_ROWS],
    into: (p, out) => out.set(p.x, 0, p.z).normalize(),
  }, roofGround);
  // --- clusters of crystal growing out of the walls, their rock sunk into it, a few together where a vein comes out
  // (they were lines of small shards held off the rock, which read as floating: Kenneth's round 5) ---
  for (let k = 0; k < VEINS; k++) {
    const a = Math.PI * (0.45 + rng() * 1.1) * (k % 2 ? 1 : -1), y0 = -30 + rng() * 48;
    const together = 1 + Math.floor(rng() * 3);
    for (let n = 0; n < together; n++) {
      const turn = a + (rng() - 0.5) * 0.04, y = y0 + (rng() - 0.5) * 5;
      cavernAt(turn, ((y + FOOT) / (WALLS_TO + FOOT)) * wallShare, at);
      const inward = new Vec3(-Math.sin(turn), 0.25 + rng() * 0.4, -Math.cos(turn)).normalize();
      // (sunk a little into the rock behind where its face is)
      const p = at.p.clone().addScaledVector(inward, -0.7);
      const slice = ((Math.round(turn / (TAU / SLICES)) % SLICES) + SLICES) % SLICES;
      growsOn('wall crystals', { geometries: [...sliceRock, roof.geometry], shell: true });
      crystalCluster(2300 + k * 3 + n, 1.4 + rng() * 1.2, rng, wallCrystals[slice], growingFrom(p, inward, rng() * TAU),
        1, wallGround);
    }
  }
  // (and along the west wall's seam, out of it: a stream of their own, so nothing placed after moves)
  const seamRng = mulberry(7601);
  for (let k = 0; k < SEAM.clusters; k++) {
    const [turn, y] = seamCluster(k);
    cavernAt(turn, ((y + FOOT) / (WALLS_TO + FOOT)) * wallShare, at);
    const inward = new Vec3(-Math.sin(turn), 0.3 + seamRng() * 0.3, -Math.cos(turn)).normalize();
    const p = at.p.clone().addScaledVector(inward, -0.7);
    growsOn('seam crystals', { geometries: [...sliceRock], shell: true });
    crystalCluster(7610 + k, 1.6 + seamRng() * 1.4, seamRng, wallCrystals[sliceOf(turn)], growingFrom(p, inward,
      seamRng() * TAU), 1, wallGround);
  }
  for (const [n, parts] of wallCrystals.entries()) {
    crystalSpill(sliceRock[n], parts.shafts);
    if (parts.shafts.length) addCrystals(slices[n].group, parts, glass, `wall crystals ${n}`);
  }
  // --- roots and hanging growth down from the island's rim, thin and dark ---
  const strands: Geometry[] = [];
  for (let k = 0; k < ROOTS; k++) {
    const a = rng() * TAU;
    if (frontOf(a) > 0.2) continue;
    const r = islandReach(a) - 0.1, long = 1.2 + rng() * rng() * 7;
    const strand = shapes.cylinder(0.05 + rng() * 0.04, 0.012, long, 4).translate(0, -long / 2, 0);
    strand.rotateZ((rng() - 0.5) * 0.25).translate(Math.sin(a) * r, -0.15, Math.cos(a) * r);
    strands.push(strand.toNonIndexed());
  }
  const roots = new Mesh(mergeGeometries(strands), new LitMaterial({ color: 0x252b1c, roughness: 0.95 }));
  roots.name = 'roots';
  group.add(roots);
  // --- rubble on the scree at the walls' foot, down into the water ---
  for (let k = 0; k < 36; k++) {
    const a = rng() * TAU;
    if (frontOf(a) > 0.3) continue;
    const y = -DROP + rng() * 9;
    cavernAt(a, ((y + FOOT) / (WALLS_TO + FOOT)) * wallShare, at);
    const round = 1 + rng() * 2.4, block = new Mesh(byFacing(hungRock(faceted(boulderGeo(1700 + k, 1, 1)), 1700 + k)), M.rock);
    block.scale.setScalar(round);
    block.position.copy(at.p).multiplyScalar(0.96);
    block.rotation.set(rng(), rng() * TAU, rng());
    group.add(block);
  }
  // (no lamps on the far walls: warm boxes with nothing holding them read as "random orange lights in distance",
  // Kenneth's round 5; the lanterns stand where someone hung them, on the rim's posts and in the tunnel)
  for (let k = 0; k < 14; k++) rng();
  // --- the water, far down: dark and still, glints of the cavern's light on it, coming and going slowly ---
  const water = new Mesh(shapes.plane(CAVERN.far * 2.6, CAVERN.far * 2.6).rotateX(-Math.PI / 2),
    new LitMaterial({ color: 0x02080e, roughness: 0.08, metalness: 0.2, emissive: 0x06192a, emissiveIntensity: 1 }));
  water.position.y = -DROP;
  water.name = 'water';
  group.add(water);
  const soft = softSliver();
  const glints = [0, 1, 2].map((n) => {
    const m = nearGlow(new UnlitMaterial({
      map: soft, color: new Color(0x8fd8ff), transparent: true, opacity: 0.4, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
    }));
    const pos: number[] = [], uv: number[] = [], index: number[] = [];
    for (let k = 0; k < 110; k++) {
      const a = rng() * TAU, r = 12 + rng() * 34, x = Math.sin(a) * r, z = Math.cos(a) * r;
      const w = 0.06 + rng() * 0.12, l = w * (6 + rng() * 10), turn = rng() * TAU, c = Math.cos(turn), s = Math.sin(turn);
      const base = pos.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        pos.push(x + (u * l * c - v * w * s), 0, z + (u * l * s + v * w * c));
        uv.push((u + 1) / 2, (v + 1) / 2);
      }
      index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const g = new Geometry();
    g.setAttribute('position', floats(new Float32Array(pos), 3));
    g.setAttribute('uv', floats(new Float32Array(uv), 2));
    g.setIndex(index);
    const mesh = new Mesh(g, m);
    mesh.position.y = -DROP + 0.05;
    mesh.userData.noBake = true;
    group.add(mesh);
    return { m, phase: n * 2.1 };
  });
  // (each set of glints comes and goes over 4 to 6 s: nothing flickers)
  updaters.push((_dt, t) => {
    for (const [n, g] of glints.entries()) g.m.opacity = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * TAU * (0.17 + n * 0.04) + g.phase));
  });
  // --- a cold haze hanging far down the drop, so what's under the rim reads deep ---
  const haze = nearGlow(new UnlitMaterial({
    map: hazePicture(), color: new Color(0x5f9ccc), transparent: true, opacity: HAZE.opacity,
    blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  for (const [k, y] of HAZE.at.entries()) {
    const layer = new Mesh(shapes.plane(CAVERN.far * 2.2, CAVERN.far * 2.2).rotateX(-Math.PI / 2), haze);
    layer.position.y = y;
    layer.rotation.y = k * 1.3;
    layer.userData.noBake = true;
    group.add(layer);
  }
  const mistLook = nearGlow(new UnlitMaterial({
    map: haze.map, color: new Color(0x6aa8d8), transparent: true, opacity: MIST.opacity,
    blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  const mist = new Mesh(shapes.plane(CAVERN.far * 2.2, CAVERN.far * 2.2).rotateX(-Math.PI / 2), mistLook);
  mist.position.y = -DROP + MIST.over;
  mist.rotation.y = 0.6;
  mist.userData.noBake = true;
  mist.name = 'mist';
  group.add(mist);
  // (the way up is the tunnel's, world/trials/tunnel.ts)
  // --- the guard round the edge: a band a body is kept inside of, never shown (never in the scene) ---
  const guard = new Node();
  const band = new Mesh(grid(AROUND * 8, 1, (u, v, p) => {
    const a = u * TAU, r = bandReach(a);
    p.set(Math.sin(a) * r, v * 2.6, Math.cos(a) * r);
    return 0;
  }, (_p, _pushed, out, i) => out.set([0, 0, 0], i * 3), (u, p) => [u, p.y]), new LitMaterial({ color: 0x000000 }));
  guard.add(band);
  return { slices, ceiling, front, guard };
}

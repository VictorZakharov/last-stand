// The stone chamber's cavern round its island (world/trials/shape.ts its shape; world/houses/trials.ts the room): the
// island's rock, its broken rim and the cliffs under it dropping sheer to the water far below, crevices cut down them;
// the water, dark, glints of the cavern's light on it; stacks of rock standing up out of it; the cavern's walls far off
// and broken, in slices round the middle (each cut away on its own as the eye stands out past it, only ever the front's,
// near the way up); its roof lost high in the dark, hung with long stalactites and shards of crystal; the way up's
// steps rising into the rock at the front. Each surface's colour is its vertices' (strata, recesses darker, the
// cliffs going dark down to the water), over the rock map's relief alone.
import {
  AdditiveBlending, Color, DoubleSide, floats, Geometry, LitMaterial, Mesh, Node, UnlitMaterial, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { nearGlow } from '../../core/materials';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { mulberry, TAU } from '../../util';
import { boulderGeo, type Updater } from '../props';
import {
  CAVERN, cavernReach, DROP, ease, frontOf, guardReach, islandReach, ROOF, WALLS_TO, WAY, wrap,
} from './shape';

/** the cavern's slices round the middle, its columns and rows (the walls up to `WALLS_TO`, the roof over them) */
const SLICES = 16, AROUND = 160, WALL_ROWS = 46, ROOF_ROWS = 14;
/** the island's floor's rings out to its rim, and the cliffs' rows down to the water */
const TOP_RINGS = 22, CLIFF_ROWS = 34;
/** the cavern's foot under the water, so no edge shows (m under the floor) */
const FOOT = DROP + 4;

/** A point of the cavern's rock: its place, and how far its lumps pushed it out (m: in, under 0) for its shade. */
interface RockPoint { p: Vec3; pushed: number }

/** How much of the way up's mouth is at the way `a` and height `y` (0 to 1). */
function wayAt(a: number, y: number): number {
  const d = Math.abs(wrap(a));
  const across = d >= WAY.half ? 0 : 1 - (d / WAY.half) ** 4;
  const up = y >= WAY.high || y < -0.5 ? 0 : 1 - (Math.max(0, y) / WAY.high) ** 3;
  return across * up;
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
  }
  const x = Math.sin(a) * r, z = Math.cos(a) * r;
  const lump = valueNoise3(x * 0.055, y * 0.07, z * 0.055, 171) - 0.5;
  const ridge = valueNoise3(x * 0.16, y * 0.05, z * 0.16, 173) - 0.5;
  const chip = valueNoise3(x * 0.7, y * 0.7, z * 0.7, 172) - 0.5;
  // (ledges: the push held flat over bands of height, so the walls break in steps)
  const ledge = Math.round((valueNoise3(x * 0.09, y * 0.11, z * 0.09, 174) - 0.5) * 3) * 1.6;
  const front = frontOf(a), nearFloor = 1 - ease(10, 16, Math.abs(y - 3));
  let push = 9 * lump + 3.6 * ridge + 0.9 * chip + ledge;
  push *= 1 - 0.75 * front;
  // (the front's rock stands back from the island where a body is: pushed out only)
  if (front > 0.01) push = push * (1 - front * nearFloor) + Math.max(0, push) * front * nearFloor;
  out.pushed = push;
  push += wayAt(a, y) * WAY.deep;
  const s = Math.sin(a), c = Math.cos(a);
  out.p.set(x + s * nx * push, y + ny * push, z + c * nx * push);
  return out;
}

/** The cavern's colour at `p`, pushed out by `pushed` (linear RGB into `out` at `i`): a cold grey in bands of strata,
 *  darker in its recesses and down toward the water, paler on what stands out. */
function cavernShade(p: Vec3, pushed: number, out: Float32Array, i: number): void {
  const strata = 0.68 + 0.32 * Math.sin(p.y * 0.9 + valueNoise3(p.x * 0.05, p.y * 0.04, p.z * 0.05, 175) * 9);
  const stands = Math.min(1.5, Math.max(0.3, 0.95 + pushed * 0.12));
  const deep = 0.35 + 0.65 * ease(-DROP, 4, p.y);
  const k = 0.5 * strata * stands * deep;
  out.set([k * 0.84, k * 0.92, k], i * 3);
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

/** The island's rock: a skin of it under the floor out to its broken rim, a lip rising there, then the cliffs dropping
 *  to the water, leaning in under it, broken in ledges, and spreading out in scree at their foot. */
function islandPoint(a: number, depth: number, out: Vec3): number {
  const rim = islandReach(a), x0 = Math.sin(a), z0 = Math.cos(a);
  if (depth <= 0) {
    // (the floor's skin: the share -depth of the way in from the rim; a broken lip at the rim, under the guard)
    const f = 1 + depth, r = rim * f;
    const lip = ease(0.9, 0.985, f) * (0.12 + 0.3 * (valueNoise3(x0 * 9, z0 * 9, 2.1, 213) - 0.3));
    const y = -0.05 + Math.max(-0.02, lip) - ease(0.985, 1, f) * 0.2;
    out.set(x0 * r, y, z0 * r);
    return 0;
  }
  const y = -depth * (DROP + 2);
  const lean = 1 - 0.1 * ease(0, 24, -y) + 0.35 * ease(DROP - 12, DROP + 2, -y) ** 2;
  const x = x0 * rim, z = z0 * rim;
  const lump = valueNoise3(x * 0.2, y * 0.08, z * 0.2, 215) - 0.5, chip = valueNoise3(x * 0.8, y * 0.5, z * 0.8, 216) - 0.5;
  const ledge = Math.round((valueNoise3(x * 0.12, y * 0.14, z * 0.12, 217) - 0.5) * 3) * 0.9;
  const push = (2.4 * lump + 0.6 * chip + ledge) * ease(0, 1.5, -y);
  const r = rim * lean + push;
  out.set(x0 * r, y - 0.2, z0 * r);
  return push;
}

/** The island's colour at `p` (linear RGB into `out` at `i`): its floor a dark worn grey, the rim's lip paler, the
 *  cliffs cold grey in strata going dark down to the water. */
function islandShade(p: Vec3, pushed: number, out: Float32Array, i: number): void {
  const strata = 0.72 + 0.28 * Math.sin(p.y * 1.3 + valueNoise3(p.x * 0.1, p.y * 0.08, p.z * 0.1, 218) * 6);
  const down = p.y < -0.3 ? 0.45 + 0.55 * ease(-DROP * 0.8, -0.3, p.y) : 1;
  // (the floor's skin dark, seen only between the flagstones and where they're gone)
  const k = (p.y > -0.3 ? 0.11 + Math.max(0, p.y) * 0.9 : 0.4 * strata) * down * Math.min(1.4, 1 + pushed * 0.08);
  out.set([k * 0.86, k * 0.92, k], i * 3);
}

/** A spire of rock (a stalagmite, a stack, or hung upside down a stalactite): a lumpy stone drawn up toward a point,
 *  its foot at 0 and its top `long` m up, `thick` m round at its foot, `point` of that round left at its top. */
export function spire(seed: number, thick: number, long: number, point = 0.04): Geometry {
  const g = boulderGeo(seed, 1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const up = Math.min(1, Math.max(0, (p.getY(i) + 0.3) / 1.6)), narrow = (1 - up) ** 1.4 * (1 - point) + point;
    p.setXYZ(i, p.getX(i) * thick * narrow, up * long, p.getZ(i) * thick * narrow);
  }
  g.computeVertexNormals();
  return g;
}

/** A stack of rock standing up out of the water: a lumpy column narrowing a little as it rises, broken off ragged at
 *  its top; its foot at 0, `long` m tall, `thick` m round at its foot. */
function stack(seed: number, thick: number, long: number): Geometry {
  const g = shapes.cylinder(thick * 0.55, thick, long, 10, 14).translate(0, long / 2, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z);
    const lump = valueNoise3(Math.sin(a) * 1.5, y * 0.12, Math.cos(a) * 1.5, seed) - 0.5;
    const k = 1 + 0.45 * lump;
    // (its top broken: the rim's points dropped by their own amounts, its middle sunk)
    const top = y > long - 0.01 ? -(valueNoise3(Math.sin(a) * 3, 0.5, Math.cos(a) * 3, seed + 1)) * thick * 0.9 : 0;
    p.setXYZ(i, x * k, y + top, z * k);
  }
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** A shard of crystal: a six-sided prism coming to a point, its foot at 0 and its tip `long` m up. */
export function crystalShard(thick: number, long: number): Geometry {
  return shapes.cylinder(thick * 0.12, thick, long, 6).translate(0, long / 2, 0);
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

/** The cavern, built into `group` (its moving glints into `updaters`). */
export function buildCavern(group: Node, updaters: Updater[], M: { rock: LitMaterial; loose: LitMaterial }): Cavern {
  const rng = mulberry(9157);
  // --- the island: its floor's skin out to the rim, the rim's lip, the cliffs under it to the water ---
  const islandUV = (u: number, p: Vec3): [number, number] => p.y > -0.4 ? [p.x / 4, p.z / 4] : [u * TAU * 14 / 4, p.y / 4];
  const top = new Mesh(grid(AROUND, TOP_RINGS, (u, v, at) => islandPoint(u * TAU, v - 1, at), islandShade, islandUV), M.rock);
  top.receiveShadow = true;
  top.name = 'island';
  group.add(top);
  const cliffs = new Mesh(grid(AROUND, CLIFF_ROWS, (u, v, at) => islandPoint(u * TAU, v, at), islandShade, islandUV), M.rock);
  cliffs.receiveShadow = true;
  cliffs.name = 'cliffs';
  group.add(cliffs);
  // --- the cavern's walls: its slices round the middle ---
  const slices: Cavern['slices'] = [], at: RockPoint = { p: new Vec3(), pushed: 0 };
  const cavernUV = (a: number) => (u: number, p: Vec3): [number, number] => [(a + u * TAU / SLICES) * 40 / 4, p.y / 4];
  const turnOf = (e: Vec3): number => Math.atan2(e.x, e.z);
  const wallShare = 0.72;
  for (let s = 0; s < SLICES; s++) {
    const a0 = (s / SLICES) * TAU - Math.PI / SLICES, mid = a0 + Math.PI / SLICES;
    const slice = new Node();
    slice.name = `rock ${s}`;
    group.add(slice);
    const g = grid(AROUND / SLICES, WALL_ROWS, (u, v, p) => {
      cavernAt(a0 + u * TAU / SLICES, v * wallShare, at);
      p.copy(at.p);
      return at.pushed;
    }, cavernShade, cavernUV(a0));
    const mesh = new Mesh(g, M.rock);
    mesh.receiveShadow = true;
    slice.add(mesh);
    // (cut away while the eye stands out past its rock within 60° of its middle: only ever the front's)
    slices.push({
      group: slice, name: slice.name, outside: (e) => {
        const d = Math.abs(wrap(turnOf(e) - mid));
        return d < 1.05 && Math.hypot(e.x, e.z) > cavernReach(turnOf(e)) * 0.86;
      },
    });
  }
  const front = cavernReach(0);
  // --- the roof: lost in the dark, hung with long stalactites and shards of crystal ---
  const ceiling = new Node();
  ceiling.name = 'ceiling';
  group.add(ceiling);
  const roof = new Mesh(grid(AROUND, ROOF_ROWS, (u, v, p) => {
    cavernAt(u * TAU - Math.PI, wallShare + v * (1 - wallShare), at);
    p.copy(at.p);
    return at.pushed;
  }, cavernShade, cavernUV(-Math.PI)), M.rock);
  ceiling.add(roof);
  /** the roof's height over (x, z) (m): its rock where it's that far out the way it lies */
  const roofOver = (x: number, z: number): number => {
    const a = Math.atan2(x, z), f = Math.min(0.99, Math.hypot(x, z) / (cavernReach(a) * 0.92));
    cavernAt(a, wallShare + (1 - wallShare) * (Math.acos(f) / (Math.PI / 2)), at);
    return at.p.y;
  };
  const glass = nearGlow(new LitMaterial({ color: 0x14303c, roughness: 0.25, metalness: 0.1, emissive: 0x6fd8ff, emissiveIntensity: 1.1 }));
  for (let k = 0; k < 84; k++) {
    const a = rng() * TAU, f = 0.12 + rng() * 0.75, r = cavernReach(a) * 0.92 * f, x = Math.sin(a) * r, z = Math.cos(a) * r;
    const hang = roofOver(x, z) + 1.5;
    if (k % 6 === 5) {
      const long = 2 + rng() * 4, shard = new Mesh(crystalShard(0.3 + rng() * 0.4, long).rotateX(Math.PI), glass);
      shard.position.set(x, hang, z);
      shard.rotation.set((rng() - 0.5) * 0.4, rng() * TAU, (rng() - 0.5) * 0.4);
      ceiling.add(shard);
      continue;
    }
    const long = 4 + rng() * rng() * 16, thick = 0.4 + long * 0.08 + rng() * 0.5;
    const drip = new Mesh(spire(900 + k, thick, long).rotateX(Math.PI), M.loose);
    drip.position.set(x, hang, z);
    drip.rotation.y = rng() * TAU;
    ceiling.add(drip);
  }
  // --- stacks of rock standing up out of the water between the island and the far walls, broken off at their tops ---
  for (let k = 0; k < 7; k++) {
    const a = Math.PI * (0.32 + 1.36 * (k / 6)) * (k % 2 ? 1 : -1) + (rng() - 0.5) * 0.2;
    const r = 24 + rng() * 12, x = Math.sin(a) * r, z = Math.cos(a) * r;
    const long = DROP - 6 + rng() * 22, thick = 3 + rng() * 3;
    const column = new Mesh(stack(1300 + k, thick, long), M.loose);
    column.position.set(x, -FOOT, z);
    column.rotation.set((rng() - 0.5) * 0.08, rng() * TAU, (rng() - 0.5) * 0.08);
    group.add(column);
  }
  // --- crystals: clusters down the cliffs, glowing in the dark (no light of their own) ---
  for (let k = 0; k < 16; k++) {
    const a = rng() * TAU, onCliff = true;
    if (onCliff && frontOf(a) > 0.2) continue;
    const cluster = new Node();
    if (onCliff) {
      const y = -3 - rng() * (DROP - 10), r = islandReach(a) * (1 - 0.1 * ease(0, 24, -y)) - 0.2;
      cluster.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
    } else {
      cavernAt(a, 0.72 * (0.25 + rng() * 0.7), at);
      cluster.position.copy(at.p).multiplyScalar(0.985);
    }
    cluster.rotation.set(0, Math.atan2(cluster.position.x, cluster.position.z) + (onCliff ? 0 : Math.PI), onCliff ? 1.0 : -0.9);
    group.add(cluster);
    const size = onCliff ? 1 : 1.8;
    for (let n = 0; n < 5; n++) {
      const shard = new Mesh(crystalShard((0.14 + rng() * 0.14) * size, (0.5 + rng() * 1.2) * size), glass);
      shard.position.set((rng() - 0.5) * 0.6 * size, 0, (rng() - 0.5) * 0.6 * size);
      shard.rotation.set((rng() - 0.5) * 0.9, rng() * TAU, (rng() - 0.5) * 0.9);
      cluster.add(shard);
    }
  }
  // --- lamps far off on the walls' ledges, a warm point each against the cold (no light of their own) ---
  const ember = nearGlow(new UnlitMaterial({ color: new Color(0xffb35a).multiplyScalar(2.2) }));
  for (let k = 0; k < 7; k++) {
    const a = Math.PI * (0.55 + 1.0 * rng()) * (k % 2 ? 1 : -1);
    cavernAt(a, 0.72 * (0.5 + rng() * 0.3), at);
    const lamp = new Mesh(shapes.box(0.5, 0.7, 0.5), ember);
    lamp.position.copy(at.p).multiplyScalar(0.97);
    group.add(lamp);
  }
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
    for (let k = 0; k < 70; k++) {
      const a = rng() * TAU, r = 12 + rng() * 30, x = Math.sin(a) * r, z = Math.cos(a) * r;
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
  // --- the way up: steps of rough stone rising into the dark of the rock at the front, the dark beyond them ---
  const way = new Node();
  way.name = 'the way up';
  group.add(way);
  for (let k = 0; k < 8; k++) {
    const step = new Mesh(boulderGeo(300 + k, 1, 1), M.loose);
    step.scale.set(2.0 - k * 0.06, 0.28, 0.55);
    step.position.set((rng() - 0.5) * 0.25, 0.06 + k * 0.32, front + 0.4 + k * 0.44);
    step.castShadow = step.receiveShadow = true;
    way.add(step);
  }
  const deep = new Mesh(shapes.plane(4.4, 6), new UnlitMaterial({ color: 0x000000 }));
  deep.position.set(0, 3, front + WAY.deep - 0.2);
  deep.rotation.y = Math.PI;
  way.add(deep);
  // --- the guard round the edge: a band a body is kept inside of, never shown (never in the scene) ---
  const guard = new Node();
  const band = new Mesh(grid(AROUND * 2, 1, (u, v, p) => {
    const a = u * TAU, r = guardReach(a);
    p.set(Math.sin(a) * r, v * 2.6, Math.cos(a) * r);
    return 0;
  }, (_p, _pushed, out, i) => out.set([0, 0, 0], i * 3), (u, p) => [u, p.y]), new LitMaterial({ color: 0x000000 }));
  guard.add(band);
  return { slices, ceiling, front, guard };
}

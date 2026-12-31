// The village as it was the night the wall fell: ten cottages up the way to the Hall, the old dry wall with its gate,
// and the wood the Tollmen came out of. Its frame: the wall along x at z = 0, the wood beyond it (-z), the way up to the
// Hall behind (+z). Everything still is merged by its material; what moves is named and handed over (`OldVillage`).
import { Box3, Color, DoubleSide, floats, Geometry, LitMaterial, Mesh, Node, Quat, UnlitMaterial, Vec2, Vec3, Euler, Mat4 }
  from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { burlap, forestFloor, limestone, limewash, pbrMaterialMaps, steel, wood } from '../../core/textures';
import { mulberry } from '../../util';
import { keepApart } from '../rooms';
import { daub, endWalls, gateIron, grass, lawn, pebbles, puddles, straw, wallKept, wattle, wreckage, yard, type Built } from './dressing';
import { block, Gather, grained, hewn, put, type Rng, type Stuff } from './gather';

/** a cottage: where, which way it faces (rad, 0 to +z), how wide */
const HOMES: readonly (readonly [x: number, z: number, facing: number])[] = [
  [-7.5, 11, 1.78], [7.8, 10, -1.83], [-9, 19, 1.66], [9.5, 18.5, -1.6], [-8, 28, 1.4], [9, 27.5, -1.4],
  [-19, 14, 1.57], [20, 15, -1.57], [-19, 24, 1.57], [19, 26, -1.57],
];
export const DOORS = HOMES.map(([x, z, facing]) => ({ x: x + Math.sin(facing) * 2.7, z: z + Math.cos(facing) * 2.7, facing }));
/** the wall: a stone's size, how many courses, and which of its columns fall (west of the gate) */
const WALL = { from: 2.4, columns: 15, courses: 5, high: 0.62, falls: [1, 5] as const };
const STONES = [0x8a8a90, 0x77787f, 0x96949a, 0x6b6d75, 0x827f7a];

/** wattle fences, from and to (x, z), clear of where anybody runs */
const FENCES: readonly (readonly [readonly [number, number], readonly [number, number]])[] = [[[-11, 2.6], [-11, 7.6]], [[8.6, 2.4], [8.6, 6.4]], [[-13.5, 16], [-10.2, 16]], [[11.4, 14.4], [8.2, 14.4]]];

/** One of the wall's stones that falls: where it stood and how, and where it comes to lie. */
interface Falling { mesh: Mesh; from: Vec3; to: Vec3; turned: Quat; at: number; /** the ground it covers */ ground: Box3 }

export interface OldVillage {
  /** the windows and the doors standing open, by cottage: 0 dark, 1 lit; the Hall's round window last */
  light(home: number, share: number): void;
  /** the breach: 0 the wall whole, 1 its stones on the grass */
  fall(share: number): void;
  /** the gate's leaves there or thrown open */
  gate(shut: boolean): void;
  /** the wood beyond the wall drawn or left out (behind the camera, or in the way) */
  readonly wood: Node; readonly wall: Node; readonly homes: Node;
}

/** The last of the stones laid to rest, near flat as a block comes to lie: its lowest corner a little into the grass, or
 *  up on one that lies under that corner (by the height of its foot alone, a stone tipped on a corner hung over its own
 *  shadow; by how near the other lay, one hung beside it). */
function settle(stones: readonly Falling[]): void {
  const f = stones[stones.length - 1], corners = f.mesh.geometry.getAttribute('position'), at = new Vec3(), foot = new Vec3(0, Infinity, 0);
  for (let i = 0; i < corners.count; i++) {
    at.fromBufferAttribute(corners, i).applyQuaternion(f.turned);
    f.ground.expandByPoint(at);
    if (at.y < foot.y) foot.copy(at);
  }
  f.ground.translate(at.set(f.to.x, 0, f.to.z));
  const x = foot.x + f.to.x, z = foot.z + f.to.z;
  let up = 0;
  for (const { ground, to } of stones.slice(0, -1)) {
    if (x > ground.min.x && x < ground.max.x && z > ground.min.z && z < ground.max.z) up = Math.max(up, 0.34 * (1 - Math.hypot(to.x - f.to.x, to.z - f.to.z) / 0.8));
  }
  f.to.y = up - 0.05 - foot.y;
}

/** A length of a course: one stone, two side by side or two laid flat, and what's wedged between them. */
function course(g: Gather, at: Vec3, turn: number, hex: number, seed: number, rng: Rng, near: boolean): void {
  const fine = near ? 0.15 : 0.28, kind = rng(), { high } = WALL, own = STONES[seed % 5];
  const lay = (x: number, y: number, w: number, h: number, tone: number, n: number): void =>
    g.add(hewn(w, h, 0.86, tone, seed * 3 + n, fine), 'stone', 0, put(new Mat4(), at.x + x, at.y + y, at.z, turn));
  if (kind < 0.4) lay(0, 0, 1.02, high + 0.01, hex, 0);
  else if (kind < 0.75) { const w = 0.36 + 0.28 * rng(); lay(w / 2 - 0.5, 0, w + 0.02, high + 0.01, hex, 1); lay(w / 2, 0, 1.02 - w, high + 0.01, own, 2); }
  else { const h = high * (0.4 + 0.2 * rng()); lay(0, 0, 1.02, h + 0.01, hex, 3); lay(0, h, 1.02, high - h + 0.01, own, 4); }
  if (near) for (const s of [-1, 1]) if (rng() < 0.7) g.add(hewn(0.2 + 0.1 * rng(), 0.12, 0.16, own, seed + 50 + s, 0.08), 'stone', 0,
    put(new Mat4(), at.x + 0.5, at.y + rng() * 0.5, at.z + s * 0.4, rng() * 3));
}

/** A gable's triangle, `half` wide each side and `deep` through (+z). */
const gableOf = (half: number, high: number, deep: number): Geometry =>
  shapes.extrude(new shapes.Outline([new Vec2(-half, 0), new Vec2(half, 0), new Vec2(0, high)]), { depth: deep, bevelEnabled: false });

function materials(): Record<Stuff, LitMaterial> {
  const made = (maps: Parameters<typeof pbrMaterialMaps>[0], roughness = 0.95, relief = 1): LitMaterial =>
    new LitMaterial({ ...pbrMaterialMaps(maps, 1, relief), color: 0xffffff, vertexColors: true, roughness });
  // (the wood's own litter, trodden pale: as it is, it was nearly black by the dawn's light)
  const ground = made(forestFloor(), 0.95, 1.6);
  ground.color.setRGB(1.9, 1.8, 1.7);
  return {
    stone: made(limestone(3), 0.95, 1.7), plaster: made(limewash(), 0.95, 1.5), timber: made(wood(), 0.9, 0.9), thatch: made(burlap()), ground,
    leaves: new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 1 }),
    grass: new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.9, side: DoubleSide }),
    straw: new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.95, side: DoubleSide }),
    iron: new LitMaterial({ ...pbrMaterialMaps(steel(), 1, 0.8), color: 0xffffff, vertexColors: true, metalness: 0.7, roughness: 0.55 }),
    cloth: made(burlap(), 0.95),
  };
}

/** a pane or an open door's light: dark till it's lit */
const paneOf = (): UnlitMaterial => new UnlitMaterial({ color: 0x0b0d14 });
const DARK_PANE = new Color(0x0b0d14), LIT_PANE = new Color(0xffb054).multiplyScalar(2.1);

function* cottage(g: Gather, parent: Node, k: number, pane: UnlitMaterial, rng: Rng): Generator<void> {
  const [x, z, facing] = HOMES[k];
  const at = new Mat4().compose(new Vec3(x, 0, z), new Quat().setFromEuler(new Euler(0, facing, 0)), new Vec3(1, 1, 1));
  const wide = 5.4 + (k % 3) * 0.6, deep = 4.6, high = 2.5, head = 2.5;
  // walls on a stone footing, a jointed frame proud of them
  const built: Built = { at, k, wide, deep, high, head }, near = k < 4;
  g.add(block(wide + 0.02, 0.4, deep + 0.02), 'stone', 0x4a4a4e, at.clone());
  for (const s of [-1, 1]) for (const along of [wide, deep]) for (let n = 0, count = Math.round(along / 0.62); n < count; n++) {
    const u = (n + 0.5) * along / count - along / 2, off = s * ((along === wide ? deep : wide) / 2 - 0.06), size = along / count + 0.03;
    g.add(hewn(size, 0.44, 0.34, STONES[(n * 3 + k) % 5], k * 50 + n + (along === wide ? 0 : 20) + s, near ? 0.18 : 0.6), 'stone', 0,
      along === wide ? put(at, u, -0.03, off) : put(at, off, -0.03, u, Math.PI / 2));
  }
  g.add(daub(wide, high, deep, [0xa89c86, 0xb0a48c, 0x9c917d][k % 3], k, near ? 0.3 : 0.6), 'plaster', 0, at.clone());
  const beam = (w: number, h: number, d: number, bx: number, by: number, bz: number, lean = 0): void =>
    g.add(block(w, h, d, near ? 0.02 : 0), 'timber', 0x5c4330, put(at, bx, by, bz, 0, 0, lean));
  for (const side of [1, -1]) {
    const face = side * (deep / 2 + 0.02);
    for (const bx of [-wide / 2 + 0.09, -wide / 6, wide / 6, wide / 2 - 0.09]) beam(0.17, high, 0.12, bx, 0, face);
    beam(wide, 0.18, 0.13, 0, high - 0.17, face);
    beam(wide, 0.14, 0.11, 0, 0.98, face);
    for (const s of [-1, 1]) beam(0.12, 1.12, 0.1, s * (wide / 2 - 0.75), 0.05, face, s * 0.62);
  }
  endWalls(g, built, rng);
  yield;
  // the gables' dark, and the thatch in ragged coats down each slope
  const run = deep / 2 + 0.55, slope = Math.hypot(run, head), pitch = Math.atan2(head, run);
  for (const s of [-1, 1]) {
    const gable = gableOf(deep / 2, head - 0.35, 0.12);
    g.add(gable.rotateY(Math.PI / 2), 'timber', 0x241a13, put(at, s * (wide / 2 - 0.06) - 0.06, high, 0));
  }
  for (const s of [-1, 1]) for (let row = 0; row < 6; row++) {
    const long = slope / 6 + 0.16, hanks = 7;
    for (let n = 0; n < hanks; n++) {
      const w = (wide + 0.9) / hanks, down = (row + 0.5) * (slope / 6) + (rng() - 0.5) * 0.09;
      const bx = (n + 0.5) * w - (wide + 0.9) / 2;
      const y = high - 0.12 + head - down * Math.sin(pitch) + 0.1 + (rng() - 0.5) * 0.03, bz = s * down * Math.cos(pitch);
      g.add(block(w + 0.05, 0.22, long, 0), 'thatch', row === 0 ? 0x5e5238 : 0x7d6b49, put(at, bx, y, bz, 0, s * (pitch + 0.05), 0));
    }
  }
  for (let n = 0; n < 9; n++) g.add(block((wide + 0.9) / 9 + 0.03, 0.2, 0.62, near ? 0.09 : 0), 'thatch', 0x54482f,
    put(at, (n + 0.5) * (wide + 0.9) / 9 - (wide + 0.9) / 2, high + head - 0.04 + 0.03 * Math.sin(n * 2.1), 0));
  straw(g, built, rng, near ? 1 : 0.2);
  if (k < 6) yard(g, built, rng, k === 0);
  yield;
  // the chimney
  for (let row = 0; row < 13; row++) for (const s of [-1, 1]) g.add(hewn(row % 2 ? 0.42 : 0.8, 0.255, row % 2 ? 0.76 : 0.4, STONES[(row + k + (s > 0 ? 2 : 0)) % 5], k * 40 + row * 2 + s, near ? 0.2 : 0.4),
    'stone', 0, put(at, wide / 2 - 0.95 + (row % 2 ? s * 0.19 : 0), high + 0.7 + row * 0.235, -0.9 + (row % 2 ? 0 : s * 0.18), (rng() - 0.5) * 0.06));
  g.add(hewn(0.92, 0.14, 0.88, 0x55555a, k + 60, 0.12), 'stone', 0, put(at, wide / 2 - 0.95, high + 3.72, -0.9));
  // the door in its frame, and two windows with their shutters thrown back
  const face = deep / 2 + 0.05;
  const glow = (w: number, h: number, px: number, py: number): void => {
    parent.add(new Mesh(shapes.plane(w, h).applyMatrix4(put(at, px, py + h / 2, face + 0.012)), pane));
  };
  glow(0.96, 1.95, 0, 0.06);
  for (const s of [-1, 1]) {
    beam(0.15, 2.12, 0.16, s * 0.56, 0, face);
    const wx = s * wide / 3;
    glow(0.78, 0.78, wx, 1.14);
    beam(0.05, 0.8, 0.05, wx, 1.13, face + 0.01); beam(0.8, 0.05, 0.05, wx, 1.5, face + 0.01);
    beam(0.94, 0.09, 0.13, wx, 1.06, face + 0.02); beam(0.94, 0.08, 0.1, wx, 1.92, face + 0.01);
    for (const e of [-1, 1]) g.add(block(0.42, 0.82, 0.05, 0.015), 'timber', [0x44564e, 0x5a3a32, 0x4a4a5e][k % 3], put(at, wx + e * 0.62, 1.12, face + 0.05, e * 0.14));
  }
  beam(1.3, 0.16, 0.18, 0, 2.04, face);
  g.add(hewn(1.3, 0.12, 0.7, 0x66645f, k + 70, 0.12), 'stone', 0, put(at, 0, 0, face + 0.34));
}

function hall(g: Gather, parent: Node, pane: UnlitMaterial): void {
  const at = new Mat4().makeTranslation(0, 0, 41);
  for (let row = 0; row < 12; row++) {
    const inset = row ? 0 : 0.12;
    for (let n = 0; n < 13; n++) g.add(hewn(1.02, 0.56, 0.5, STONES[(n * 3 + row) % 5], n * 13 + row, 0.3), 'stone', 0, put(at, -6 + n + (row % 2 ? 0.25 : -0.25), row * 0.55, -4.5 - inset));
  }
  g.add(block(13.4, 6.6, 9, 0.02), 'stone', STONES[1], put(at, 0, 0, 0.15));
  const roof = gableOf(7.5, 4.3, 10.2);
  g.add(roof, 'timber', 0x3c383c, put(at, 0, 6.5, -5.2));
  parent.add(new Mesh(shapes.circle(0.95, 36).applyMatrix4(put(at, 0, 8.1, -5.23, Math.PI)), pane));
  for (const turn of [0, Math.PI / 2]) g.add(block(0.09, 1.96, 0.08, 0.01), 'timber', 0x33261c, put(at, turn ? 0.98 : 0, turn ? 8.1 : 7.12, -5.27, 0, 0, turn));
  g.add(shapes.torus(1, 0.13, 8, 36), 'stone', STONES[2], put(at, 0, 8.1, -5.25));
  g.add(block(2.6, 3.7, 0.3), 'timber', 0x33261c, put(at, 0, 0, -4.75));
  for (const s of [-1, 1]) g.add(block(0.4, 4, 0.5), 'stone', STONES[4], put(at, s * 1.55, 0, -4.85));
}

/** A fir: tiers of boughs, each a ragged skirt drooping to its points. */
function fir(rng: () => number, high: number): Geometry {
  const at: number[] = [], tones: number[] = [], c = new Color();
  const tiers = 9, around = 11;
  for (let t = 0; t < tiers; t++) {
    const k = t / tiers, y = high * (0.16 + 0.8 * k), reach = high * 0.2 * (1 - k) ** 0.8 + 0.12, turn = rng() * 6;
    for (let n = 0; n < around; n++) {
      const a0 = turn + n * Math.PI * 2 / around, a1 = turn + (n + 1) * Math.PI * 2 / around, mid = (a0 + a1) / 2;
      const far = reach * (0.78 + 0.44 * rng()), droop = high * 0.07 * (0.7 + 0.6 * rng());
      const point = (a: number, r: number, h: number, light: number): void => {
        at.push(Math.sin(a) * r, h, Math.cos(a) * r);
        c.setHex(0x243a30).multiplyScalar(light);
        tones.push(c.r, c.g, c.b);
      };
      const top = y + high * 0.13, inner = reach * 0.42;
      point(mid, 0.02, top, 0.5); point(a0, inner, y + high * 0.02, 0.55); point(mid, far, y - droop, 1.5);
      point(mid, 0.02, top, 0.5); point(mid, far, y - droop, 1.5); point(a1, inner, y + high * 0.02, 0.55);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(at, 3));
  g.setAttribute('color', floats(tones, 3));
  g.computeVertexNormals();
  return g;
}

/** The old village built into `group`, a piece a step. */
export function* oldVillageSteps(group: Node): Generator<void, OldVillage, undefined> {
  const mats = materials();
  mats.leaves.side = 2;
  const rng = mulberry(1396);
  const part = (name: string): Node => { const n = new Node(); n.name = name; group.add(n); return n; };
  const homes = part('old homes'), wall = part('old wall'), wood = part('old wood'), floor = part('old ground');

  // the ground: grass, rising a little either side of the trodden way, rutted, wet in its hollows
  const land = new Gather(rng);
  land.add(lawn(), 'ground', 0xffffff);
  yield;
  grass(land, rng, HOMES);
  pebbles(land, rng);
  for (const [from, to] of FENCES) wattle(land, from, to, rng);
  land.build(floor, mats);
  floor.add(puddles());
  yield;

  const panes: UnlitMaterial[] = [];
  const built = new Gather(rng);
  for (let k = 0; k < HOMES.length; k++) {
    panes.push(paneOf());
    yield* cottage(built, homes, k, panes[k], rng);
    yield;
  }
  panes.push(paneOf());
  hall(built, homes, panes[HOMES.length]);
  yield;
  built.build(homes, mats);
  yield;

  // the wall: coursed boulders, a walk of boards behind it, the gate's piers and lintel
  const laid = new Gather(rng), falling: Falling[] = [];
  const loose = mats.stone;
  // (dark behind its joints: laid rough, the wood's light came through them)
  for (const side of [-1, 1]) laid.add(shapes.box(side < 0 ? WALL.columns - WALL.falls[1] - 1 : WALL.columns, WALL.courses * WALL.high - 0.1, 0.5), 'timber', 0x15120f,
    put(new Mat4(), side * (WALL.from + (side < 0 ? (WALL.columns + WALL.falls[1]) / 2 : (WALL.columns - 1) / 2)), WALL.courses * WALL.high / 2, 0));
  // (their fall by dice of its own, and none past where the cart's shot is taken from: thrown by the village's, a barrel
  // more by a door laid one of them over the camera)
  const tumble = mulberry(1397);
  for (const side of [-1, 1]) for (let i = 0; i < WALL.columns; i++) for (let row = 0; row < WALL.courses; row++) {
    const x = side * (WALL.from + i + (row % 2 ? 0.5 : 0)), y = row * WALL.high, seed = i * 17 + row * 5 + (side < 0 ? 300 : 0);
    const stands = new Vec3(x, y, (rng() - 0.5) * 0.12), turn = (rng() - 0.5) * 0.1, hex = STONES[(i * 3 + row) % 5];
    const falls = side < 0 && i >= WALL.falls[0] && i <= WALL.falls[1] && row > 0;
    if (!falls) { course(laid, stands, turn, hex, seed, rng, i < 9); continue; }
    const mesh = new Mesh(grained(hewn(0.9 + 0.14 * tumble(), 0.6, 0.86, hex, seed, 0.09)), loose);
    mesh.name = 'fallen stone';
    mesh.position.copy(stands);
    mesh.castShadow = mesh.receiveShadow = true;
    wall.add(mesh);
    keepApart(mesh);
    falling.push({
      mesh, ground: new Box3(), from: stands, to: new Vec3(x + (tumble() - 0.5) * 1.7, 0.02 + (row === 1 ? 0 : 0.16 * tumble()), 0.9 + row * (x > -5.6 ? 0.55 : 0.72) + tumble() * 0.45),
      turned: new Quat().setFromEuler(new Euler((tumble() - 0.5) * 0.44, (tumble() - 0.5) * 2.6, (tumble() - 0.5) * 0.4)), at: (WALL.courses - 1 - row) * 0.09 + tumble() * 0.16,
    });
    settle(falling);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < WALL.columns; i += 2) {
      if (side < 0 && i >= WALL.falls[0] && i <= WALL.falls[1] + 1) continue;
      laid.add(hewn(0.92, 0.62, 0.4, STONES[i % 5], i + 700, 0.14), 'stone', 0, put(new Mat4(), side * (WALL.from + i + 0.2), WALL.courses * WALL.high, -0.26));
    }
    // (a pier's courses, one stone across and then two)
    for (let row = 0; row < 10; row++) for (const s of row % 2 ? [-1, 1] : [0])
      laid.add(hewn(1.04, 0.43, s ? 0.7 : 1.38, STONES[(row * 2 + s + 1) % 5], row * 3 + s + (side < 0 ? 800 : 840), 0.13), 'stone', 0, put(new Mat4(), side * 1.88, row * 0.42, s * 0.35, (rng() - 0.5) * 0.06));
    // (the walk: its boards and posts, broken off where the wall comes down)
    for (let i = side < 0 ? 8 : 0; i < 30; i++) laid.add(block(0.48, 0.08, 1.15, 0.02), 'timber', 0x6a5038, put(new Mat4(), side * (2.5 + i * 0.5), 2.42, 1.0, 0, (rng() - 0.5) * 0.02));
    for (let i = side < 0 ? 5 : 0; i < 15; i += 2) laid.add(block(0.16, 2.42, 0.16, 0.02), 'timber', 0x4e3a29, put(new Mat4(), side * (2.8 + i), 0, 1.45));
  }
  for (const z of [-0.36, 0.36]) laid.add(block(5, 0.46, 0.42, 0.05), 'timber', 0x5c4330, put(new Mat4(), 0, 4.1, z));
  for (const x of [-1.9, 1.9]) for (const z of [-0.36, 0.36]) laid.add(shapes.box(0.12, 0.5, 0.46), 'iron', 0x34343a, put(new Mat4(), x, 4.33, z));
  wallKept(laid, rng, WALL.from + 1);
  laid.build(wall, mats);
  yield;
  const wreck = new Node();
  wreck.name = 'old wreckage';
  const thrown = new Gather(rng);
  wreckage(thrown, rng);
  thrown.build(wreck, mats);
  wall.add(wreck);
  keepApart(wreck, true);
  const leaves = new Node();
  leaves.name = 'old gate';
  const doors = new Gather(rng);
  for (let i = 0; i < 8; i++) doors.add(block(0.325, 3.5 - 0.05 * rng(), 0.12, 0.02), 'timber', [0x4a3829, 0x3a2b20, 0x55412f][i % 3], put(new Mat4(), -1.19 + i * 0.34, 0.05, -0.12));
  for (const y of [0.7, 2.7]) doors.add(block(2.7, 0.2, 0.08, 0.02), 'timber', 0x33261c, put(new Mat4(), 0, y, 0));
  gateIron(doors);
  doors.build(leaves, mats);
  wall.add(leaves);
  keepApart(leaves, true);
  yield;

  // the wood
  const trees = new Gather(rng);
  for (let n = 0; n < 95; n++) {
    const x = (rng() - 0.5) * 130, z = -30 - rng() * 46;
    if (Math.abs(x) < 4) continue;
    const high = 8 + rng() * 8, at = new Mat4().makeTranslation(x, -0.1, z);
    trees.add(fir(rng, high), 'leaves', 0x243a30, at);
    trees.add(shapes.cylinder(high * 0.012, high * 0.024, high * 0.6, 7).translate(0, high * 0.3, 0), 'timber', 0x3a2c22, at);
  }
  trees.build(wood, mats);
  keepApart(wood, true);

  const _to = new Quat(), still = new Quat();
  return {
    homes, wall, wood,
    light(home, share) { panes[home].color.copy(DARK_PANE).lerp(LIT_PANE, share); },
    fall(share) {
      wreck.visible = share > 0.4;
      for (const f of falling) {
        const k = Math.min(1, Math.max(0, (share * 1.6 - f.at) / 0.75));
        // (thrown in, then down: a stone falls, it isn't lowered)
        f.mesh.position.lerpVectors(f.from, f.to, k);
        f.mesh.position.y = f.from.y + (f.to.y - f.from.y) * k * k + 0.25 * Math.sin(Math.PI * k) * (1 - k);
        f.mesh.quaternion.copy(still).slerp(_to.copy(f.turned), k);
      }
    },
    gate(shut) { leaves.visible = shut; },
  };
}

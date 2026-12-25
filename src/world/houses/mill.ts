// The windmill's inside (data/houses/mill.ts): its works, all of them turning as they're geared. The sails' shaft comes
// in over the door and carries the brake wheel; that turns the lantern gear at the head of the upright shaft; the great
// wheel lower on the shaft turns the little gear on the runner stone's spindle, some eight times the sails' own pace;
// grain runs from the hopper into the stones and meal down a spout into its bin. Built of the rooms' kit (world/rooms.ts)
// and the houses' coloured grain (world/houseKit.ts), each turning part one mesh. Found by world/houses.ts.
import { Color, LitMaterial, Mat4, Mesh, Node, PointLight, Vec2, Vec3, mergeGeometries, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { HOUSES, type RoomId } from '../../data/houses';
import { SAILS } from '../../data/windmill';
import { grunge, pbrMaterialMaps, wood } from '../../core/textures';
import { mulberry } from '../../util';
import { BOARDS, boarded, sagging, slatted } from '../farmKit';
import { Blocks, shaded, tinted, type HouseMats } from '../houseKit';
import { boxWithUV, staticShadow } from '../propKit';
import { begin, box, CANDLE, candle, drum, keepApart, lantern, LANTERN, built, type Built, type WallSide } from '../rooms';
import { chordAt, onRound, roundAt } from '../roundRoom';
import { piece, standing } from '../solids';
import { cask } from '../yardKit';

const OAK = 0x7d5b3a, DARK = 0x513a26, PALE = 0xa8845a, IRON = 0x34302d, STONE = 0x9a9384, GRAIN = 0xc99b4c, MEAL = 0xe6dcc4;
/** The works' plan (m): the upright shaft's middle; the sails' shaft's height, and the brake wheel on it (its middle's z,
 *  its reach to its cogs' tips); the gears on the upright shaft (each its height and reach); the stones (their middle, the
 *  runner's top and reach). Each gear's cogs, whose counts are the gears' ratios. */
export const WORKS = {
  shaft: { x: -0.1, z: -0.56, r: 0.15 },
  sails: { y: 4.25, r: 0.17 },
  brake: { z: 0.02, r: 0.98, cogs: 44 },
  head: { r: 0.4, cogs: 18 },
  great: { y: 2.62, r: 0.92, cogs: 42 },
  nut: { r: 0.25, cogs: 11 },
  stones: { bed: 0.98, runner: 1.24, r: 0.6 },
} as const;
const nutAt = { x: WORKS.shaft.x + WORKS.great.r + WORKS.nut.r - 0.05, z: WORKS.shaft.z };
/** how fast each turns (rad/s): the sails' own pace geared up twice */
export const PACE = {
  sails: SAILS.speed,
  shaft: SAILS.speed * WORKS.brake.cogs / WORKS.head.cogs,
  stone: SAILS.speed * WORKS.brake.cogs / WORKS.head.cogs * WORKS.great.cogs / WORKS.nut.cogs,
};

/** `g` lit by its faces: a sawn rim's edges stay edges. */
function faceted(g: Geometry): Geometry {
  const flat = g.index ? g.toNonIndexed() : g;
  flat.computeVertexNormals();
  return flat;
}

/** `g` turned about its own +y, the wood's grain running up it. */
function upGrain(g: Geometry, r: number, high: number): Geometry {
  const { uv } = g.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * Math.PI * 2 * r * 0.5, uv.getY(k) * high * 0.5);
  return g;
}
const sawn = (w: number, h: number, d: number): Geometry => boxWithUV(w, h, d, 0.5, true);

/** Pieces of one turning part, laid round its own axis (+y), its wood drawn as one and its stone and iron as another. */
class Turned {
  private readonly parts: Record<'wood' | 'other', Geometry[]> = { wood: [], other: [] };
  private readonly at = new Mat4();
  add(g: Geometry, tone: Parameters<typeof tinted>[1], x = 0, y = 0, z = 0, turn = 0, of: 'wood' | 'other' = 'wood'): void {
    this.at.makeRotationY(turn);
    this.parts[of].push(tinted(g.translate(x, y, z).applyMatrix4(this.at), tone));
  }
  /** A cogged wheel round the axis at `y`: rim, `arms` across it, cogs out of its edge, or up off its face (`crown`, m). */
  wheel(y: number, r: number, cogs: number, thick: number, arms: number, crown = 0): void {
    const cog = 0.085, rim = crown ? r : r - cog, deep = Math.min(0.2, r * 0.3), pitch = Math.PI * 2 / cogs;
    const ring: [number, number][] = [[rim - deep, -thick / 2], [rim, -thick / 2], [rim, thick / 2], [rim - deep, thick / 2], [rim - deep, -thick / 2]];
    // (felloes: six lengths of oak, their joints seen)
    for (let k = 0; k < 6; k++) {
      const felloe = shapes.lathe(ring.map(([x, up]) => new Vec2(x, up)), 7, k * Math.PI / 3 + 0.01, Math.PI / 3 - 0.02), { uv } = felloe.attributes;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 0.4 + k * 0.17, uv.getX(i) * rim * 0.52);
      this.add(faceted(felloe), new Color(OAK).multiplyScalar(0.9 + (k % 3) * 0.08).getHex(), 0, y);
    }
    for (let k = 0; k < arms; k++) this.add(sawn(rim * 2 - deep, thick * 0.72, 0.11), k % 2 ? DARK : 0x6a4c30, 0, y + (k - (arms - 1) / 2) * 0.004, 0, k * Math.PI / arms);
    for (let k = 0; k < cogs; k++) {
      if (crown) this.add(sawn(pitch * r * 0.46, crown, 0.09), PALE, 0, y + thick / 2 + crown / 2 - 0.01, r - 0.09, k * pitch);
      else this.add(sawn(pitch * r * 0.46, thick * 0.8, cog + 0.03), PALE, 0, y, rim + cog / 2 - 0.015, k * pitch);
    }
  }
  /** A lantern gear: staves between two discs. */
  staved(y: number, r: number, staves: number, high: number): void {
    for (const s of [-1, 1]) this.add(shapes.cylinder(r, r, 0.05, 24), DARK, 0, y + s * high / 2);
    for (let k = 0; k < staves; k++) this.add(upGrain(shapes.cylinder(0.028, 0.028, high, 7), 0.028, high), PALE, 0, y, r - 0.045, k * Math.PI * 2 / staves);
  }
  post(from: number, to: number, r: number, sides: number, bands: readonly number[]): void {
    this.add(upGrain(shapes.cylinder(r, r, to - from, sides), r, to - from), OAK, 0, (from + to) / 2);
    for (const y of bands) this.add(shapes.cylinder(r + 0.012, r + 0.012, 0.055, sides * 2), IRON, 0, y, 0, 0, 'other');
  }
  mesh({ wood, other }: { wood: LitMaterial; other: LitMaterial }, name: string): Mesh {
    const mesh = new Mesh(mergeGeometries(this.parts.wood), wood);
    mesh.name = name;
    mesh.receiveShadow = true;
    if (this.parts.other.length) {
      const rest = new Mesh(mergeGeometries(this.parts.other), other);
      rest.name = `${name}'s iron and stone`;
      rest.receiveShadow = true;
      mesh.add(rest);
    }
    keepApart(mesh);
    return mesh;
  }
}

/** The windmill's room: its works, turned by an updater of the room's own, and the miller's things round its walls. */
export function* build(group: Node): Generator<void, Built, undefined> {
  const id: RoomId = 'mill', b = begin(id, group, 1187), { g, M, obstacles, updaters } = b;
  const [r] = HOUSES[id].half, high = HOUSES[id].high, rng = mulberry(77);
  const grain = new LitMaterial({ ...pbrMaterialMaps(grunge(), 1, 0.6), color: 0xffffff, vertexColors: true });
  // (sawn oak, its grain down each piece: over the grunge alone the shaft and its gears read as clay)
  const wooden = new LitMaterial({ ...pbrMaterialMaps(wood(), 1, 1), color: 0xffffff, vertexColors: true }), skins = { wood: wooden, other: grain };
  const H = { dressed: grain, render: grain, tiles: grain, gable: grain, metal: M.pewter, oak: M.oak, pane: M.glass } as HouseMats;
  M.floor.color.setHex(0xa08a70);
  // (the tower's own field stone inside too, over the kit's lime)
  for (const map of ['map', 'normalMap', 'roughnessMap'] as const) M.plaster[map] = M.stone[map];
  M.plaster.color.setHex(0xb0a595);
  const { shaft, sails, brake, head, great, nut, stones } = WORKS;

  // --- the shaft the sails turn, in over the door, and the brake wheel on it: its axis laid along z, its cogs inward ---
  const crown = new Turned();
  crown.post(-r + 0.05, 0.14 - brake.z, sails.r, 10, [-brake.z - 0.32, -1.6, 0.5 - r]);
  crown.wheel(-brake.z, brake.r, brake.cogs, 0.13, 2, 0.15);
  const over = crown.mesh(skins, 'mill brake wheel'), axle = new Node();
  // (its own +y turned to face the back wall, where the upright shaft stands)
  axle.position.set(shaft.x, sails.y, 0);
  axle.rotation.x = -Math.PI / 2;
  axle.add(over);
  keepApart(axle);
  g.add(axle);
  yield;

  // --- the upright shaft: the lantern gear at its head under the brake wheel's foot, the great wheel below ---
  const upright = new Turned(), headAt = sails.y - brake.r + 0.05;
  upright.post(0.42, headAt + 0.35, shaft.r, 8, [0.6, 1.5, great.y - 0.3, great.y + 0.3, headAt - 0.26]);
  upright.staved(headAt, head.r, head.cogs, 0.24);
  upright.wheel(great.y, great.r, great.cogs, 0.14, 2);
  const turning = upright.mesh(skins, 'mill upright shaft');
  turning.position.set(shaft.x, 0, shaft.z);
  g.add(turning);
  const spindle = new Turned();
  spindle.post(stones.runner - 0.05, great.y + 0.22, 0.04, 8, [great.y - 0.16]);
  spindle.staved(great.y, nut.r, nut.cogs, 0.2);
  // (the runner stone, furrowed and bound in iron, its eye open for the grain)
  spindle.add(shapes.lathe([[0.09, 0], [stones.r - 0.02, 0], [stones.r, 0.03], [stones.r, 0.2], [stones.r - 0.03, 0.235], [0.12, 0.25], [0.09, 0.23], [0.09, 0]].map(([x, y]) => new Vec2(x, y)), 34),
    (x, _y, z, into) => into.set(STONE).multiplyScalar(0.86 + 0.14 * Math.sign(Math.sin(Math.atan2(x, z) * 9 + Math.hypot(x, z) * 5))), 0, stones.runner - 0.25, 0, 0, 'other');
  spindle.add(shapes.cylinder(stones.r + 0.008, stones.r + 0.008, 0.05, 34, 1, true), IRON, 0, stones.runner - 0.13, 0, 0, 'other');
  for (const a of [0, Math.PI / 2]) spindle.add(shapes.box(0.24, 0.03, 0.05), IRON, 0, stones.runner - 0.03, 0, a, 'other');
  const runner = spindle.mesh(skins, 'mill runner stone');
  runner.position.set(nutAt.x, 0, nutAt.z);
  g.add(runner);
  updaters.push((_dt, t) => {
    over.rotation.y = t * PACE.sails;
    turning.rotation.y = -t * PACE.shaft;
    runner.rotation.y = t * PACE.stone;
  });
  yield;

  // --- what holds them: the shaft's foot in its block, the beams its head and the sails' shaft run in ---
  const foot = piece(g, 'shaft foot'), f = new Blocks(foot);
  foot.position.set(shaft.x, 0, shaft.z);
  f.box(0.62, 0.3, 0.62, 0, 0, 0, grain, shaded(OAK, -0.15, 0.1, 0.35));
  f.box(0.3, 0.14, 0.3, 0, 0.3, 0, grain, DARK);
  standing(foot, g, obstacles);
  // (each across the tower, its ends in the wall)
  const across = (y: number, z: number): number => chordAt(r, y + 0.13, Math.abs(z) - 0.13) * 2 + 0.1;
  box(g, across(great.y + 0.42, shaft.z - 0.33), 0.24, 0.24, 0, great.y + 0.42, shaft.z - 0.33, M.timber);
  for (const s of [-1, 1]) box(g, 0.16, 0.2, 0.42, shaft.x + s * 0.25, great.y + 0.44, shaft.z - 0.06, M.oak);
  box(g, across(sails.y - sails.r - 0.26, 1.7), 0.26, 0.26, 0, sails.y - sails.r - 0.26, 1.7, M.timber);
  for (const s of [-1, 1]) box(g, 0.2, 0.3, 0.3, shaft.x + s * 0.3, sails.y - sails.r - 0.03, 1.7, M.oak);
  box(g, 0.7, 0.26, 0.24, shaft.x, sails.y - sails.r - 0.26, roundAt(r, sails.y) - 0.08, M.timber);

  // --- the stones on their frame: the bed stone, the tun round the runner, its hopper on a horse over it ---
  const mill = piece(g, 'mill stones'), m = new Blocks(mill), bed = stones.bed;
  mill.position.set(nutAt.x, 0, nutAt.z);
  for (const x of [-0.62, 0.62]) for (const z of [-0.62, 0.62]) m.box(0.17, bed - 0.24, 0.17, x, 0, z, M.oak);
  for (const s of [-1, 1]) {
    m.box(1.5, 0.16, 0.18, 0, bed - 0.32, s * 0.62, M.oak);
    m.box(0.18, 0.16, 1.5, s * 0.62, bed - 0.32, 0, M.oak);
  }
  for (let k = 0; k < 7; k++) m.box(1.5, 0.05, 0.205, 0, bed - 0.16, -0.64 + k * 0.213, grain, BOARDS[k % 4]);
  m.mesh(shapes.cylinder(0.64, 0.64, 0.13, 34), grain, shaded(STONE, -0.1, 0.05, 0.3)).position.y = bed - 0.05;
  // (the tun, open to the front so the runner's seen turning in it)
  const staves = 26;
  for (let k = 0; k < staves; k++) {
    const a = k / staves * Math.PI * 2, front = Math.cos(a) > 0.35;
    const stave = m.box(0.165, front ? 0.08 : 0.36, 0.03, Math.sin(a) * 0.7, bed, Math.cos(a) * 0.7, grain, new Color(PALE).multiplyScalar(0.85 + (k % 3) * 0.09).getHex());
    stave.rotation.y = a;
  }
  // (the upper hoop round the tall staves alone, from one side of the opening to the other)
  for (const y of [bed + 0.05, bed + 0.3]) {
    const hoop = m.mesh(shapes.torus(0.722, 0.012, 5, 40, y > bed + 0.1 ? 3.6 : Math.PI * 2).rotateX(Math.PI / 2).rotateY(y > bed + 0.1 ? 3.37 : 0), grain, IRON);
    hoop.position.y = y;
    hoop.castShadow = false;
  }
  // (the hopper: four boards leaning to its throat, full of grain, held up by its horse behind the spindle)
  const hopper = m.at(0, bed + 0.52, 0.02);
  for (let k = 0; k < 4; k++) {
    const side = hopper.at(0, 0, 0, k * Math.PI / 2), board = side.box(0.62, 0.42, 0.025, 0, 0, 0.21, grain, BOARDS[k % 4]);
    board.position.y = 0.17;
    board.rotation.x = 0.56;
  }
  hopper.mesh(shapes.cylinder(0.27, 0.2, 0.06, 4).rotateY(Math.PI / 4), grain, (x, _y, z, into) => into.set(GRAIN).multiplyScalar(0.85 + 0.2 * Math.sin(x * 90) * Math.sin(z * 80))).position.y = 0.26;
  for (const x of [-0.52, 0.52]) for (const z of [-0.3, 0.3]) m.box(0.06, 0.62, 0.06, x, bed, z, grain, DARK).rotation.z = -x * 0.12;
  for (const z of [-0.3, 0.3]) m.box(1.06, 0.06, 0.06, 0, bed + 0.6, z, grain, DARK);
  // (its spout and its bin, meal heaped in it)
  const spout = m.box(0.2, 0.05, 0.62, 0, 0, 0, grain, PALE);
  spout.position.set(0, bed - 0.24, 0.92);
  spout.rotation.x = 0.7;
  const bin = m.at(0, 0, 1.28);
  bin.box(0.78, 0.4, 0.5, 0, 0, 0, grain, 0x3a2a1c);
  for (const s of [-1, 1]) boarded(bin.at(0, 0, 0, s > 0 ? 0 : Math.PI), H, 0.82, 0, 0.27, 5, () => 0.46, rng);
  for (const s of [-1, 1]) boarded(bin.at(0, 0, 0, s * Math.PI / 2), H, 0.54, 0, 0.41, 4, () => 0.46, rng);
  bin.mesh(shapes.sphere(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.36, 0.2, 0.22), grain, MEAL).position.y = 0.34;
  standing(mill, g, obstacles);
  yield;

  // --- the miller's things round the walls ---
  // (each stood `off` the middle, its back to the wall, `turn` round from the back of the room toward the east, rad)
  const store = (name: string, turn: number, off: number, make: (b: Blocks) => void): void => {
    const node = piece(g, name);
    node.position.set(Math.sin(turn) * off, 0, -Math.cos(turn) * off);
    node.rotation.y = -turn;
    make(new Blocks(node));
    standing(node, g, obstacles);
  };
  const on = (side: WallSide, x: number, y: number): Node => onRound(g, id, side, x, y);
  store('grain sacks', -1.2, 2.86, (s) => {
    for (const [x, z, tall] of [[0, 0, 0.82], [0.53, 0.11, 0.74], [-1.05, 0.28, 0.78], [-0.54, 0.1, 0.7]]) sagging(s.at(x, 0, z, x * 5 + z), H, tall, Math.round(tall * 40 + x * 9));
  });
  store('meal crates', 1.93, 2.72, (s) => {
    slatted(s.at(0, 0, 0, 0.06), H, 0.66, 31);
    slatted(s.at(0.04, 0.63, 0, -0.2), H, 0.5, 32, [PALE, 0xa67f52, 0xbd9666]);
    cask(s.at(-0.72, 0, 0.12), H, 0.27, 0.72, 41);
  });
  store('miller\'s bench', -1.97, 2.76, (s) => {
    s.box(1.5, 0.06, 0.52, 0, 0.78, 0, M.oak);
    for (const x of [-0.66, 0.66]) for (const z of [-0.18, 0.18]) s.box(0.08, 0.78, 0.08, x, 0, z, M.oak);
    s.box(1.36, 0.05, 0.4, 0, 0.22, 0, grain, OAK);
    // (his measures, a scoop in a tray of meal, the mill-bills he dresses the stones with)
    for (const [x, r] of [[-0.55, 0.13], [-0.27, 0.1], [-0.05, 0.075]]) {
      s.mesh(shapes.cylinder(r, r, r * 1.5, 16), grain, PALE).position.set(x, 0.84 + r * 0.75, -0.05);
      s.mesh(shapes.cylinder(r - 0.012, r - 0.012, 0.01, 16), grain, x < -0.2 ? GRAIN : MEAL).position.set(x, 0.84 + r * 1.5, -0.05);
    }
    s.box(0.42, 0.05, 0.3, 0.35, 0.84, 0.02, grain, DARK);
    s.mesh(shapes.sphere(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.17, 0.07, 0.11), grain, MEAL).position.set(0.35, 0.88, 0.02);
    // A copper scoop in the meal, with the handle leaning on the tray's lip.
    const scoop = s.at(0.39, 0.935, 0.045, 0.67);
    scoop.mesh(shapes.sphere(1, 14, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.064, 0.036, 0.082), grain, 0xb67541);
    scoop.box(0.03, 0.028, 0.22, 0, -0.012, 0.16, grain, OAK).rotation.x = -0.16;
    for (const x of [-0.55, -0.27, -0.05]) {
      const r = x < -0.4 ? 0.13 : x < -0.1 ? 0.1 : 0.075;
      for (const h of [0.2, 1.27]) s.mesh(shapes.torus(r, 0.007, 5, 18).rotateX(Math.PI / 2), grain, IRON).position.set(x, 0.84 + r * h, -0.05);
    }
    // Three nesting flour sieves on the lower shelf. The open rims catch the lantern light.
    for (let i = 0; i < 3; i++) {
      const r = 0.18 - i * 0.012, y = 0.31 + i * 0.063;
      s.mesh(shapes.cylinder(r, r - 0.014, 0.08, 24, 1, true), grain, BOARDS[i]).position.set(-0.35, y, 0);
      s.mesh(shapes.torus(r, 0.009, 5, 24).rotateX(Math.PI / 2), grain, PALE).position.set(-0.35, y + 0.04, 0);
      s.mesh(shapes.cylinder(r - 0.014, r - 0.014, 0.006, 24), grain, 0x82715c).position.set(-0.35, y - 0.038, 0);
    }
    sagging(s.at(0.3, 0.25, 0, 0.4), H, 0.4, 5);
  });
  // (a ladder up to the cap's beams, and the sack hoist's rope over its pulley)
  const ladder = new Blocks(on('back', -0.85, 0)).at(0, 0, 0.62);
  ladder.g.rotation.x = -0.14;
  for (const s of [-1, 1]) ladder.box(0.07, 4.6, 0.07, s * 0.25, 0, 0, grain, OAK);
  for (let k = 0; k < 14; k++) ladder.trim(0.5, 0.045, 0.045, 0, 0.3 + k * 0.31, 0, grain, PALE);
  const footed = new Vec3(0, 0, 0.6).applyMatrix4(ladder.g.parent!.matrixWorld);
  obstacles.push({ x: footed.x, z: footed.z, r: 0.33, h: 2 });
  const hoist = new Blocks(on('back', 2.05, 4.4)).at(0, 0, 0.75);
  hoist.box(0.14, 0.16, 0.9, 0, 4.4, -0.35, M.oak);
  hoist.mesh(shapes.cylinder(0.15, 0.15, 0.07, 18).rotateZ(Math.PI / 2), grain, DARK).position.y = 4.28;
  for (const s of [-1, 1]) hoist.mesh(shapes.cylinder(0.014, 0.014, s > 0 ? 2.2 : 3.3, 6), grain, 0xb79c6a).position.set(0, s > 0 ? 3.15 : 2.6, s * 0.145);
  sagging(hoist.at(0, 1.35, 0.145), H, 0.72, 9);
  // A sheaf drying above the grain sacks, cinched midway with twine.
  const sheaf = new Blocks(on('west', -0.45, 1.65)).at(0, 1.42, 0.16);
  for (let i = -6; i <= 6; i++) {
    const stalk = sheaf.at(0, 0, 0.025 * Math.cos(3 * i));
    stalk.g.rotation.z = i * 0.062;
    const h = 0.4 + 0.075 * Math.cos(i * 5);
    stalk.box(0.012, h + 0.22, 0.012, 0, -0.22, 0, grain, 0xb68b41);
    stalk.mesh(shapes.sphere(1, 7, 6).scale(0.022, 0.085, 0.024), grain, i % 2 ? 0xe8bb62 : 0xc99642).position.set(0, h, 0);
  }
  for (const y of [-0.025, 0, 0.025]) sheaf.mesh(shapes.torus(0.05, 0.012, 5, 14).rotateX(Math.PI / 2), grain, DARK).position.y = y;
  // (his tools on the wall)
  const rack = new Blocks(on('east', -0.55, 1.95)).at(0, 1.35, 0.05);
  rack.box(1.0, 0.09, 0.04, 0, 0.6, 0, M.oak);
  for (const [x, long] of [[-0.36, 0.7], [-0.08, 0.55], [0.2, 0.62]]) {
    rack.mesh(shapes.cylinder(0.014, 0.014, long, 7), grain, PALE).position.set(x, 0.62 - long / 2, 0.05);
    rack.box(0.17, 0.05, 0.04, x, 0.6 - long, 0.05, grain, IRON);
  }
  yield;

  // --- its light: ten, as every room's: two hung lanterns that cast, six on the walls, two candles ---
  for (const [x, y, z, power] of [[-1.7, 3.0, 1.0, 26], [1.75, 3.15, 0.75, 24]]) {
    drum(g, 0.012, 0.012, high - y - 0.35, x, y + 0.3, z, M.iron, 5).castShadow = false;
    box(g, 0.24, 0.04, 0.24, x, y + 0.28, z, M.iron).castShadow = false;
    box(g, 0.22, 0.03, 0.22, x, y - 0.03, z, M.iron).castShadow = false;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(g, 0.02, 0.28, 0.02, x + sx * 0.1, y, z + sz * 0.1, M.iron).castShadow = false;
    const flame = candle(g, M, x, y, z, 0.12), light = new PointLight(0xffd2a0, power, 9, 2.4);
    light.position.set(x, y - 0.1, z);
    flame.userData.light = light;
    staticShadow(light);
    g.add(light);
  }
  for (const [side, x, y, dim] of [['back', 0.25, 2.15], ['back', 1.15, 2.1], ['west', 1.2, 2.2], ['west', -1.7, 2.2], ['east', 0.5, 2.2], ['east', 2.1, 2.2, true]] as const) {
    lantern(on(side, x, y), M, 0, y, 0, 0, 1, dim ? { ...LANTERN, intensity: 8 } : LANTERN);
  }
  candle(g, M, Math.sin(-1.97) * 2.7 - 0.42 * Math.cos(1.97), 0.84, -Math.cos(1.97) * 2.7 - 0.42 * Math.sin(1.97), 0.15, CANDLE);
  candle(g, M, Math.sin(1.93) * 2.72, 1.13, -Math.cos(1.93) * 2.72, 0.13, CANDLE);
  yield;
  return built(id, b, {}, undefined);
}

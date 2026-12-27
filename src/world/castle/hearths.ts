// The keep's fireplaces: a carved stone surround with its mantel, the iron before it and the logs on it, the hood over it
// (on the wall's own node, cut away with the wall) and the fire itself (world/fire.ts).
import { valueNoise3 } from '../../core/patterns';
import { Node, Vec3, type PointLight } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { buildFire } from '../fire';
import { standing } from '../solids';
import { Laid } from './eased';
import { crock } from './food';
import { board, boss, crest, fine, framed, frieze, relief, SECTIONS, trim, turned, type Paint } from './joinery';
import { add, at, block, drum, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { bent, candle, casket, chamberstick, jug, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** the mantel's top, which the hood stands behind (m) */
const MANTEL = 1.79;

/** A log from `from` to `to`, its bark on (or peeled, `skin`) and both its ends sawn. */
export function log(node: Node, mats: CastleMats, from: Vec3, to: Vec3, r: number, skin: Paint = mats.bark): void {
  const along = to.clone().sub(from);
  const long = along.length();
  const one = framed(node, (from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
  one.quaternion.setFromUnitVectors(V(0, 0, 1), along.normalize());
  add(one, shapes.cylinder(r * 0.94, r, long, 9, 1, true).rotateX(Math.PI / 2), skin);
  for (const end of [-1, 1]) {
    const face = fine(add(one, shapes.circle(r, 9), mats.planks, 0, 0, (end * long) / 2));
    if (end < 0) face.rotation.y = Math.PI;
  }
}

/** What's behind the fire's black iron, in the wall's own thickness: from above, the wall cut away over it, the iron's bare
 *  back was a black slit along the mantel. */
function stoneBack(node: Node, mats: CastleMats, wide: number): void {
  block(node, wide + 0.72, MANTEL - 0.17, 0.03, 0, 0.12, -0.045, mats.trim);
}

/** The kitchen's hearth: jambs of laid stones, an oak beam over them blacked by the smoke, a shelf on it. Carved as the
 *  hall's is, it read as a parlour's with a pot in it. */
function plainSurround(node: Node, mats: CastleMats, wide: number): void {
  stoneBack(node, mats, wide);
  board(node, wide + 0.9, 0.12, 1.25, 0, 0, 0.55, mats.trim, { ease: 0.014 });
  block(node, wide, 1.3, 0.1, 0, 0.1, 0.03, mats.dark);
  board(node, wide - 0.06, 0.012, 0.62, 0, 0.12, 0.38, mats.dark);
  // (its back in brick with the fire on it: the black alone was a hole in the wall)
  fine(add(node, shapes.plane(wide, 1.28), mats.firebrick, 0, 0.76, 0.083));
  for (const side of [-1, 1]) {
    const x = side * (wide / 2 + 0.14);
    for (let k = 0; k < 5; k++) {
      const [across, deep] = k % 2 ? [0.4, 0.7] : [0.46, 0.76];
      board(node, across, 0.252, deep, x + side * (k % 2 ? 0 : 0.02), 0.12 + k * 0.256, deep / 2 - 0.02, mats.trim, { ease: 0.022 });
    }
  }
  const across = wide + 0.76;
  board(node, across, 0.3, 0.6, 0, 1.4, 0.42, mats.timber, { ease: 0.03 });
  for (const side of [-1, 1]) board(node, 0.44, 0.3, 0.16, side * (across / 2 - 0.22), 1.4, 0.06, mats.trim, { ease: 0.012 });
  board(node, across + 0.1, 0.05, 0.86, 0, MANTEL - 0.05, 0.4, mats.planks, { ease: 0.01 });
  for (const share of [-0.36, -0.12, 0.12, 0.36]) {
    fine(bent(node, [V(share * across, 1.52, 0.72), V(share * across, 1.5, 0.76), V(share * across, 1.45, 0.77), V(share * across, 1.44, 0.735)], 0.007, mats.iron, 6, 5));
  }
}

/** The stone round the fire: a hearth, two jambs of a carved pilaster between shafts, a lintel and a mantel. */
function surround(node: Node, mats: CastleMats, wide: number): void {
  const cut = { material: mats.carvedStone };
  stoneBack(node, mats, wide);
  board(node, wide + 0.9, 0.12, 1.25, 0, 0, 0.55, mats.trim, { ease: 0.014 });
  block(node, wide, 1.3, 0.1, 0, 0.1, 0.03, mats.dark);
  board(node, wide - 0.06, 0.012, 0.62, 0, 0.12, 0.38, mats.dark);
  crest(node, wide * 0.56, 0.84, 0.03, 0, 0.12, 0.1, mats.cast);
  board(node, wide * 0.5, 0.03, 0.016, 0, 0.2, 0.12, mats.cast);
  fine(add(node, shapes.torus(wide * 0.13, 0.014, 5, 24), mats.cast, 0, 0.5, 0.116));
  fine(add(node, shapes.sphere(wide * 0.055, 12, 8), mats.cast, 0, 0.5, 0.112)).scale.z = 0.35;
  for (const side of [-1, 1]) {
    const x = side * (wide / 2 + 0.12);
    board(node, 0.38, 0.17, 0.82, x, 0.12, 0.4, mats.trim, { ease: 0.012 });
    board(node, 0.27, 0.86, 0.7, x, 0.29, 0.36, mats.trim, { ease: 0.01 });
    const carved = frieze(node, mats, 'vine', 0.8, 0.19, x, 0.72, 0.71, cut);
    carved.rotation.z = Math.PI / 2;
    for (const by of [-1, 1]) turned(node, 'post', 0.048, 0.86, x + by * 0.142, 0.29, 0.715, mats.trim, 10);
    board(node, 0.4, 0.1, 0.84, x, 1.15, 0.41, mats.trim, { ease: 0.012 });
    frieze(node, mats, 'pearls', 0.36, 0.05, x, 1.2, 0.83, cut);
    board(node, 0.33, 0.1, 0.78, x, 1.25, 0.39, mats.trim, { ease: 0.02 });
  }
  const [across, deep] = [wide + 0.72, 0.84];
  board(node, across, 0.32, deep, 0, 1.35, deep / 2 - 0.02, mats.trim, { ease: 0.012 });
  frieze(node, mats, 'palmette', across - 0.1, 0.22, 0, 1.51, deep - 0.02, cut);
  for (const side of [-1, 1]) frieze(node, mats, 'palmette', deep - 0.1, 0.22, (side * across) / 2, 1.51, deep / 2, { ...cut, turn: (side * Math.PI) / 2 });
  board(node, 0.34, 0.38, 0.05, 0, 1.31, deep, mats.trim, { ease: 0.01 });
  boss(node, mats, 'star', 0.13, 0, 1.5, deep + 0.025);
  trim(node, SECTIONS.cornice, across, deep, 0.09, 0.1, 0, 1.66, -0.02, mats.trim);
  board(node, across + 0.2, 0.034, deep + 0.11, 0, MANTEL - 0.036, deep / 2 + 0.03, mats.trim, { ease: 0.012 });
}

/** The two firedogs, the bar across them, and the tools hung by the jamb. */
function irons(node: Node, mats: CastleMats, wide: number): void {
  for (const side of [-1, 1]) {
    const x = side * wide * 0.3;
    pole(node, V(x, 0.24, 0.14), V(x, 0.24, 0.8), 0.022, mats.iron);
    for (const by of [-1, 1]) bent(node, [V(x, 0.26, 0.8), V(x + by * 0.05, 0.22, 0.82), V(x + by * 0.09, 0.14, 0.84), V(x + by * 0.125, 0.128, 0.85)], 0.014,
      mats.iron, 7, 6);
    turned(node, 'post', 0.026, 0.34, x, 0.22, 0.8, mats.iron, 9);
    turned(node, 'finial', 0.036, 0.1, x, 0.56, 0.8, mats.gold, 9);
  }
  pole(node, V(-wide * 0.3, 0.4, 0.79), V(wide * 0.3, 0.4, 0.79), 0.011, mats.iron, 6);
  const [sx, sz] = [wide / 2 + 0.36, 0.98];
  drum(node, 0.03, 0.085, 0.03, sx, 0.12, sz, mats.iron, 12);
  turned(node, 'post', 0.017, 0.66, sx, 0.14, sz, mats.iron, 8);
  turned(node, 'finial', 0.024, 0.07, sx, 0.8, sz, mats.gold, 8);
  for (let k = 0; k < 3; k++) {
    const [dx, dz] = [Math.cos(k * 2.1 + 0.4) * 0.05, Math.sin(k * 2.1 + 0.4) * 0.05];
    pole(node, V(sx + dx, 0.2, sz + dz), V(sx + dx, 0.76, sz + dz), 0.007, mats.iron, 5);
    fine(add(node, shapes.sphere(0.013, 7, 5), mats.gold, sx + dx, 0.77, sz + dz));
    if (k === 0) board(node, 0.07, 0.1, 0.012, sx + dx, 0.15, sz + dz, mats.iron);
    if (k === 1) drum(node, 0.018, 0.036, 0.09, sx + dx, 0.15, sz + dz, mats.straw, 8);
  }
}

/** What a day's burning leaves under the logs, `wide` along x: a drift of ash on the hearth, and coals in it, alight in
 *  the middle and dead at the edges. */
function coalBed(node: Node, mats: CastleMats, wide: number, y: number, z: number, seed: number): void {
  const rng = mulberry(seed);
  const drift = shapes.sphere(1, 22, 7, 0, TAU, 0, Math.PI / 2);
  const { position } = drift.attributes;
  for (let k = 0; k < position.count; k++) {
    const rough = 1 + (valueNoise3(position.getX(k) * 4, 0, position.getZ(k) * 4, seed) - 0.5) * 0.34;
    position.setXYZ(k, position.getX(k) * rough * wide * 0.42, position.getY(k) * 0.085 * rough, position.getZ(k) * rough * 0.27);
  }
  drift.computeVertexNormals();
  add(node, drift, mats.ash, 0, y, z);
  for (let k = 0; k < 44; k++) {
    const [angle, out] = [k * 2.4, Math.sqrt((k + 0.5) / 44)];
    const [x, deep] = [Math.cos(angle) * out * wide * 0.36, Math.sin(angle) * out * 0.22];
    const r = 0.022 + rng() * 0.022;
    const alight = rng() > out * 1.05;
    const coal = fine(add(node, shapes.dodecahedron(r), alight ? mats.ember : mats.char, x, y + 0.085 * Math.sqrt(1 - out * out * 0.92) + r * 0.3, z + deep));
    coal.rotation.set(rng() * TAU, rng() * TAU, 0);
    coal.scale.y = 0.7;
  }
}

/** The coals heaped in a bowl, `r` across its middle at y: alight in the midst, grey at its rim. */
export function bowlOfCoals(node: Node, mats: CastleMats, r: number, y: number, seed: number): void {
  const rng = mulberry(seed);
  fine(add(node, shapes.sphere(1, 16, 5, 0, TAU, 0, Math.PI / 2).scale(r, r * 0.3, r), mats.char, 0, y - 0.01, 0));
  for (let k = 0; k < 34; k++) {
    const [angle, out] = [k * 2.4, Math.sqrt((k + 0.5) / 34)];
    const size = r * (0.13 + rng() * 0.1);
    const coal = add(node, shapes.dodecahedron(size), rng() > out * 1.1 - 0.15 ? mats.ember : rng() > 0.5 ? mats.ash : mats.char,
      Math.cos(angle) * out * r * 0.76, y + r * (0.08 + 0.3 * Math.sqrt(1 - out * out * 0.92)), Math.sin(angle) * out * r * 0.76);
    fine(coal).rotation.set(rng() * TAU, rng() * TAU, 0);
  }
}

/** What stands on a mantel: the hall's plate and tall lights, the kitchen's crocks and mortar, or the Marshal's own things. */
export type Mantel = 'plate' | 'crocks' | 'hers';

function onMantel(node: Node, mats: CastleMats, wide: number, what: Mantel): void {
  const half = wide / 2;
  if (what === 'hers') {
    for (const side of [-1, 1]) chamberstick(node, mats, side * (half + 0.18), MANTEL, 0.75, side < 0 ? 0.17 : 0.12);
    casket(node, mats, 0.24, 0.13, 0.15, -wide * 0.2, MANTEL, 0.76, 0.1);
    jug(node, wide * 0.23, MANTEL, 0.75, mats.pewter, -0.7, 0.8);
    return;
  }
  if (what === 'plate') {
    for (const side of [-1, 1]) {
      const [x, z] = [side * (half + 0.12), 0.76];
      vessel(node, [[0.075, 0], [0.078, 0.012], [0.05, 0.028], [0.018, 0.045], [0.014, 0.09], [0.026, 0.11], [0.014, 0.13], [0.013, 0.2], [0.03, 0.225],
        [0.046, 0.235], [0.046, 0.243], [0, 0.243]],
        x, MANTEL, z, mats.steel, 16);
      candle(node, mats, x, MANTEL + 0.243, z, side < 0 ? 0.19 : 0.13);
      // (a dish of the hall's plate stood up against the hood)
      const dish = framed(node, side * half * 0.56, MANTEL + 0.168, 0.665);
      dish.rotation.x = Math.PI / 2 - 0.2;
      vessel(dish, [[0, -0.014], [0.1, -0.014], [0.118, -0.002], [0.165, 0.006], [0.168, 0.01], [0.16, 0.013], [0.115, 0.006], [0.1, -0.006], [0, -0.006]], 0,
        0, 0, side < 0 ? mats.steel : mats.pewter, 28);
      fine(add(dish, shapes.torus(0.163, 0.0045, 5, 32).rotateX(Math.PI / 2), mats.gold, 0, 0.011, 0));
    }
    // (the founder's cup between them, its lid on)
    vessel(node, [[0.062, 0], [0.065, 0.014], [0.03, 0.03], [0.014, 0.05], [0.028, 0.075], [0.014, 0.095], [0.05, 0.13], [0.078, 0.18], [0.08, 0.235],
      [0.086, 0.24], [0.086, 0.25], [0.05, 0.285], [0.014, 0.3], [0, 0.302]],
      0, MANTEL, 0.76, mats.gold, 22);
    turned(node, 'finial', 0.02, 0.06, 0, MANTEL + 0.3, 0.76, mats.gold, 10);
    return;
  }
  crock(node, mats, -half * 0.96, MANTEL, 0.76, 0.075, 0.17, mats.glazed, 'cloth');
  crock(node, mats, -half * 0.74, MANTEL, 0.77, 0.058, 0.12, mats.clay, 'lid');
  crock(node, mats, half * 0.98, MANTEL, 0.76, 0.07, 0.2, mats.clay, 'cloth');
  crock(node, mats, half * 0.78, MANTEL, 0.78, 0.05, 0.1, mats.glazed, 'open');
  // (the mortar with its pestle, and the salt in its box with a sloping lid)
  vessel(node, [[0.05, 0], [0.054, 0.012], [0.042, 0.03], [0.066, 0.1], [0.072, 0.104], [0.062, 0.1], [0.036, 0.034], [0, 0.03]], half * 0.3, MANTEL, 0.77,
    mats.gold, 18);
  pole(node, V(half * 0.3 - 0.012, MANTEL + 0.04, 0.77), V(half * 0.3 + 0.06, MANTEL + 0.19, 0.75), 0.011, mats.planks, 8);
  board(node, 0.2, 0.15, 0.12, -half * 0.3, MANTEL, 0.75, mats.planks);
  const lid = framed(node, -half * 0.3, MANTEL + 0.152, 0.685);
  lid.rotation.x = 0.16;
  board(lid, 0.215, 0.014, 0.15, 0, 0, 0.07, mats.timber);
  chamberstick(node, mats, half * 0.02, MANTEL, 0.76, 0.1);
}

/** A fireplace in a wall's face (its frame: the face at z = 0, the room to +z), lit. */
export function fireplace(yard: Yard, name: string, x: number, z: number, turn: number, wide: number, lit: PointLight, bright: number, what: Mantel): Node {
  const { mats, group, updaters } = yard;
  const node = at(yard, name, x, z, turn);
  if (what === 'crocks') plainSurround(node, mats, wide);
  else surround(node, mats, wide);
  irons(node, mats, wide);
  const laid = [[-0.32, 0.31, 0.34, 0.3, 0.33, 0.5], [-0.3, 0.33, 0.6, 0.34, 0.31, 0.42], [-0.22, 0.45, 0.46, 0.26, 0.45, 0.52]];
  for (const [ax, ay, az, bx, by, bz] of laid) log(node, mats, V(ax * wide, ay, az), V(bx * wide, by, bz), 0.068);
  coalBed(node, mats, wide, 0.131, 0.44, Math.round(Math.abs(x * 13 + z * 7)) + 3);
  onMantel(node, mats, wide, what);
  node.updateMatrix();
  standing(node, group, yard.obstacles);
  buildFire(group, {
    at: V(0, 0.26, 0.46).applyMatrix4(node.matrix), radius: 0.36, height: 0.8, dish: 0.04, clearance: 1.05, light: lit,
    intensity: bright, smoke: 0.3, smokeColour: 0x4a443e, embers: 2.5, glow: 0.8,
  }, updaters);
  return node;
}

/** A chimney's hood over a fireplace, on the wall's own node, its room's floor at `floor` and its ceiling `high` over that:
 *  battered stone, ribbed at its edges, the Marshal's device cut in it. */
export function breast(wall: Node, along: number, wide: number, high: number, mats: CastleMats, { floor = 0, bare = false } = {}): void {
  const node = framed(wall, along, floor, 0);
  const [foot, head] = [MANTEL, 3.05];
  const [low, far] = [wide / 2 + 0.3, 0.6];
  const [slim, near] = [wide * 0.34, 0.4];
  const laid = new Laid();
  const face = (corners: readonly Vec3[], out: Vec3): void => {
    const way = out.normalize();
    const [a, b, c, d] = corners.map((point) => laid.corner(point, way, (Math.abs(way.x) > 0.5 ? point.z : point.x) * 0.5, point.y * 0.5));
    laid.quad(a, b, c, d, way);
  };
  face([V(-low, foot, far), V(low, foot, far), V(slim, head, near), V(-slim, head, near)], V(0, far - near, head - foot));
  for (const side of [-1, 1]) {
    face([V(side * low, foot, 0), V(side * low, foot, far), V(side * slim, head, near), V(side * slim, head, 0)], V(side * (head - foot), low - slim, 0));
    pole(node, V(side * low, foot, far), V(side * slim, head, near), 0.034, mats.trim, 8);
  }
  add(node, laid.geometry(), mats.trim);
  trim(node, SECTIONS.rail, low * 2, far, 0.045, 0.09, 0, foot, 0, mats.trim);
  trim(node, SECTIONS.rail, slim * 2, near, 0.05, 0.11, 0, head - 0.05, 0, mats.trim);
  block(node, slim * 2, high - head - 0.04, near - 0.02, 0, head + 0.03, near / 2 - 0.01, mats.trim);
  trim(node, SECTIONS.cornice, slim * 2, near - 0.02, 0.1, 0.18, 0, high - 0.2, 0, mats.trim);
  if (bare) return;
  const shown = framed(node, 0, (foot + head) / 2 + 0.02, (far + near) / 2);
  shown.rotation.x = -Math.atan2(far - near, head - foot);
  relief(shown, mats, 'device', 0.5, 0.735, 0, 0, 0.004);
  for (const side of [-1, 1]) {
    fine(board(shown, 0.035, 0.8, 0.03, side * 0.27, -0.4, 0.008, mats.trim));
    fine(board(shown, 0.585, 0.035, 0.036, 0, side < 0 ? -0.405 : 0.37, 0.008, mats.trim));
  }
}

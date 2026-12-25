// Before Odo's shop (`merchantHouse.ts`): a counter of the arms he sells under each awning, a cask of
// spears, a grindstone, crates and sacks by the corner, the cart
// being loaded from the hoist, and his sign on a post by the path, a pair of scales. In the cottage's own frame, clear
// of its door and the path from it (`yardKit.ts`).
import { Color, Node, Vec2, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import type { Cottage } from '../data/village';
import type { Obstacle } from '../types';
import { ArmsOutside } from './armsOutside';
import { planks, rod, spokedWheel } from './cartKit';
import { sagging, slatted } from './farmKit';
import { shaded, type Blocks, type HouseMats, type OutsideMats } from './houseKit';
import { AWNING, HOIST } from './merchantHouse';
import type { Seat } from './seats';
import { COTTAGE } from './villagePlan';
import { Yard, cask, type Worn } from './yardKit';

const COUNTER = { z: 2.95, wide: 1.8, deep: 0.62, high: 0.78 };
const SIGN = { x: -3.15, z: 4.35, turn: 0.25, high: 2.35, r: 0.44 };
const CART = { x: COTTAGE.w / 2 + HOIST.out + 0.05, z: 0.1, turn: 0 };
const OAK = 0x7a5432, DARK = 0x54381f, GOLD = 0xe0ad45;

/** the ground trodden bare before the counters, round the sign, and where the cart is loaded */
export const MERCHANT_WORN: readonly Worn[] = [
  [-AWNING.x, 3.4, 1.15], [AWNING.x, 3.4, 1.15], [0, 3.4, 1.0], [SIGN.x, SIGN.z, 0.45], [CART.x, 0.3, 1.0],
];

/** The shop's front built into `scene` before cottage `c`; it seats nobody. */
export function merchantYard(scene: Node, c: Cottage, M: OutsideMats, obstacles: Obstacle[]): Seat[] {
  const yard = new Yard(scene, c, obstacles), H = M.house, arms = new ArmsOutside(H);
  yard.stand('shop counter', { x: -AWNING.x, z: COUNTER.z, turn: 0 }, (b) => { counter(b, H); blades(b, H, arms); });
  yard.stand('shop counter', { x: AWNING.x, z: COUNTER.z, turn: 0 }, (b) => { counter(b, H); axes(b, H, arms); });
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    yard.stand('awning post', { x: s * AWNING.x + e * (AWNING.wide / 2 - 0.05), z: COTTAGE.d / 2 + AWNING.out - 0.05, turn: 0 },
      (b) => b.box(0.07, AWNING.foot - 0.03, 0.07, 0, 0, 0, H.dressed, DARK));
  }
  yard.stand('shop crates', { x: 3.5, z: 2.3, turn: 0.2 }, (b) => {
    slatted(b, H, 0.6, 21);
    slatted(b.at(0.03, 0.57, -0.02, 0.35), H, 0.44, 22);
    sagging(b.at(-0.02, 0, 0.56), H, 0.6, 1);
  });
  yard.stand('shop cask', { x: -3.45, z: 2.45, turn: 0.4 }, (b) => armsCask(b, H, arms));
  yard.stand('shop grindstone', { x: 3.55, z: 3.5, turn: -0.5 }, (b) => grindstone(b, H));
  yard.stand('shop sign', SIGN, (b) => scales(b, M));
  yard.stand('shop cart', CART, (b) => cart(b, M));
  return [];
}

/** A counter: boards sloped to the front on four braced legs, a cloth hung before it in folds under a gilt braid. */
function counter(b: Blocks, H: HouseMats): void {
  const { wide, deep, high } = COUNTER, top = b.at(0, high - 0.05, 0);
  top.g.rotation.x = 0.1;
  planks(top, H, wide, deep, 0.045, 0, 5);
  for (const s of [-1, 1]) for (const e of [-1, 1]) b.trim(0.07, high - 0.05, 0.07, s * (wide / 2 - 0.08), 0, e * (deep / 2 - 0.07), H.dressed, DARK);
  for (const s of [-1, 1]) b.trim(0.05, 0.05, deep - 0.14, s * (wide / 2 - 0.08), 0.16, 0, H.dressed, DARK);
  const across = wide - 0.04, drop = 0.44, cols = 72, folds = shapes.plane(across, drop, cols, 4), at = folds.attributes.position;
  const fold = (x: number, y: number): number => (0.5 - y / drop) * (0.018 * Math.sin(x * 34) + 0.009 * Math.sin(x * 13 + 1));
  for (let k = 0; k < at.count; k++) at.setZ(k, fold(at.getX(k), at.getY(k)));
  folds.computeVertexNormals();
  const cloth = new Color(0x2c6a6c);
  b.mesh(folds, H.dressed, (x, y, z, into) => into.copy(cloth)
    .multiplyScalar(0.82 + z * 9 + 0.12 * (y / drop + 0.5))).position.set(0, high - 0.06 - drop / 2, deep / 2 + 0.012);
  for (const y of [0.09, 0.045]) {
    const band = shapes.plane(across, 0.016, cols, 1), on = band.attributes.position, up = y - drop / 2;
    for (let k = 0; k < on.count; k++) on.setZ(k, fold(on.getX(k), up) + 0.004);
    const mesh = b.mesh(band, H.dressed, GOLD);
    mesh.position.set(0, high - 0.06 - drop + y, deep / 2 + 0.012);
    mesh.castShadow = false;
  }
}

/** What `build` makes laid on the counter's sloped top at (x, z), its length turned along the counter, its flat up. */
function laid(b: Blocks, thing: Node, x: number, z: number, turn: number, thick: number): void {
  const on = b.at(0, COUNTER.high + 0.002, 0);
  on.g.rotation.x = 0.1;
  const flat = new Node();
  flat.position.set(x, thick, z);
  flat.rotation.set(-Math.PI / 2, 0, turn);
  thing.rotation.z = -Math.PI / 2;
  flat.add(thing);
  on.g.add(flat);
}

/** The blades' side: three swords on a dark cloth, a helm on its stand, a shield leant before the counter. */
function blades(b: Blocks, H: HouseMats, arms: ArmsOutside): void {
  cloth(b, H, -0.27, 1.2, 0x3a2a4a);
  for (const [z, turn] of [[-0.19, 0.03], [0.0, -0.02], [0.19, 0.04]]) laid(b, arms.sword(), -0.7, z, turn, 0.03);
  stood(b, arms.helm(), 0.62, -0.08, 0.35, 1.25);
  leant(b, arms.shield({ r: 0.33, paint: 'quarters', colours: [0x8c2f28, 0xd8c49a] }, 7), 0.42);
}

/** The axes' side: two axes, the whetstone they're kept keen on, a helm, a shield leant before the counter. */
function axes(b: Blocks, H: HouseMats, arms: ArmsOutside): void {
  cloth(b, H, 0.28, 1.14, 0x5a2620);
  laid(b, arms.axe(), -0.02, -0.15, 0.05, 0.03);
  laid(b, arms.axe(), 0.06, 0.16, -0.04, 0.03);
  stood(b, arms.helm(), -0.62, -0.08, -0.3, 1.25);
  const stone = b.trim(0.24, 0.05, 0.08, -0.4, COUNTER.high - 0.015, 0.17, H.dressed, shaded(0x7d8288, 0, 0.05, 0.25));
  stone.rotation.y = 0.35;
  leant(b, arms.shield({ r: 0.33, paint: 'stripes', colours: [0x2c5a78, 0xd8c49a], brassBoss: true }, 9), -0.4);
}

/** A cloth spread on the counter's top, its middle at x, `wide` across. */
function cloth(b: Blocks, H: HouseMats, x: number, wide: number, tone: number): void {
  const spread = b.trim(wide, 0.006, COUNTER.deep - 0.08, x, COUNTER.high, 0, H.dressed, tone);
  spread.rotation.x = 0.1;
}

/** `thing` stood on the counter at (x, z), turned, `size` times as big (what's looked at from over a road). */
function stood(b: Blocks, thing: Node, x: number, z: number, turn: number, size: number): void {
  thing.position.set(x, COUNTER.high - z * 0.1 - 0.004, z);
  thing.rotation.y = turn;
  thing.scale.setScalar(size);
  b.g.add(thing);
}

/** A shield stood on the ground, leant back on the counter's front. */
function leant(b: Blocks, shield: Node, x: number): void {
  shield.position.set(x, 0.33, COUNTER.deep / 2 + 0.14);
  shield.rotation.set(-0.22, 0, 0.2);
  b.g.add(shield);
}

/** Spears and axes stood in an open cask, leaning every way. */
function armsCask(b: Blocks, H: HouseMats, arms: ArmsOutside): void {
  const high = 0.7, leans: [number, number][] = [[0.13, 0.4], [0.1, 1.9], [0.15, 3.4], [0.11, 5.0]];
  cask(b, H, 0.27, high, 21, { inside: 0.3 });
  leans.forEach(([lean, way], k) => {
    const spot = b.at(Math.sin(way) * 0.05, high - 0.03, Math.cos(way) * 0.05, way);
    const thing = k === 1 ? arms.axe() : arms.spear(k === 3 ? 1.05 : 1.25);
    // (an axe head up, its haft down among the spears')
    if (k === 1) thing.position.y = 0.16;
    spot.g.rotation.set(lean, way, 0, 'YXZ');
    spot.g.add(thing);
  });
}

/** A grindstone on its frame: a wheel of sandstone on an iron axle, its crank, a trough under it. */
function grindstone(b: Blocks, H: HouseMats): void {
  const axle = 0.62, r = 0.3;
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    const leg = b.box(0.07, axle + 0.08, 0.06, s * 0.17, 0, e * 0.2, H.dressed, DARK);
    leg.rotation.x = e * -0.28;
  }
  for (const s of [-1, 1]) b.trim(0.07, 0.07, 0.34, s * 0.17, axle - 0.06, 0, H.dressed, OAK);
  const wheel = b.mesh(shapes.lathe([[0.03, -0.055], [r - 0.012, -0.055], [r, -0.043], [r, 0.043], [r - 0.012, 0.055], [0.03, 0.055]]
    .map(([a, y]) => new Vec2(a, y)), 28).rotateZ(Math.PI / 2), H.dressed, 0xa39a86);
  wheel.position.y = axle;
  const iron = (long: number, x: number, y: number, along: boolean): void => {
    const bar = b.mesh(shapes.cylinder(0.014, 0.014, long, 8), H.metal, 0x55565c);
    if (along) bar.rotation.z = Math.PI / 2;
    bar.position.set(x, y, 0);
    bar.castShadow = false;
  };
  iron(0.56, 0.04, axle, true);
  iron(0.2, 0.31, axle - 0.1, false);
  iron(0.14, 0.37, axle - 0.2, true);
  b.trim(0.2, 0.12, 0.5, 0, 0.2, 0, H.dressed, OAK);
  b.trim(0.16, 0.01, 0.46, 0, 0.317, 0, H.dressed, 0x2b3a40);
}

/** The sign: a pair of gilt scales on a teal board, hung from a post's arm. */
function scales(b: Blocks, M: OutsideMats): void {
  const H = M.house, { high, r } = SIGN, y = high - 0.72, x = 0.56;
  b.box(0.11, high, 0.11, 0, 0, 0, H.dressed, DARK);
  b.trim(0.17, 0.05, 0.17, 0, high, 0, H.dressed, OAK);
  b.box(1.0, 0.09, 0.09, 0.42, high - 0.22, 0, H.dressed, DARK);
  const brace = b.trim(0.06, 0.5, 0.06, 0, 0, 0, H.dressed, DARK);
  brace.position.set(0.2, high - 0.36, 0);
  brace.rotation.z = -0.8;
  for (const s of [-1, 1]) b.trim(0.02, 0.1, 0.02, x + s * 0.2, high - 0.32, 0, M.doorIron);
  const disc = (radius: number, thick: number, tone: number): void => {
    const mesh = b.mesh(shapes.cylinder(radius, radius, thick, 24).rotateX(Math.PI / 2), H.dressed, tone);
    mesh.position.set(x, y, 0);
    if (radius < r) mesh.castShadow = false;
  };
  disc(r, 0.05, GOLD);
  disc(r - 0.05, 0.062, 0x1f4f52);
  for (const face of [0, Math.PI]) {
    const on = b.at(x, y, 0, face), z = 0.037;
    on.trim(0.035, 0.5, 0.02, 0, -0.25, z, H.dressed, GOLD);
    on.trim(0.26, 0.035, 0.02, 0, -0.27, z, H.dressed, GOLD);
    on.trim(0.52, 0.035, 0.02, 0, 0.16, z, H.dressed, GOLD);
    for (const s of [-1, 1]) {
      for (const e of [-1, 1]) {
        const chain = on.trim(0.014, 0.24, 0.012, 0, 0, z, H.dressed, GOLD);
        chain.position.set(s * 0.235 + e * 0.038, 0.05, z);
        chain.rotation.z = e * 0.32;
      }
      const pan = on.mesh(shapes.circle(0.09, 14, Math.PI, Math.PI), H.dressed, GOLD);
      pan.position.set(s * 0.235, -0.06, z + 0.004);
      pan.castShadow = false;
    }
  }
}

/** A handcart on two spoked wheels: a boarded bed, sides of two rails each on iron staples, shafts out toward the front
 *  with a foot under each, sacks aboard. */
function cart(b: Blocks, M: OutsideMats): void {
  const H = M.house, bed = 0.52, wide = 0.86, long = 1.35, TEAL = [0x2c6a6c, 0x327476, 0x285f62];
  planks(b.at(0, 0, 0, Math.PI / 2), H, long, wide, 0.04, bed, 6);
  for (const s of [-1, 1]) {
    for (const [k, y] of [0.05, 0.175].entries()) b.box(0.026, 0.11, long, s * wide / 2, bed + y, 0, H.dressed, TEAL[k + (s > 0 ? 1 : 0)]);
    for (const z of [-0.6, 0, 0.6]) b.box(0.04, 0.3, 0.045, s * (wide / 2 - 0.03), bed, z, H.dressed, DARK);
    b.box(0.05, 0.06, long, s * (wide / 2 - 0.12), bed - 0.06, 0, H.dressed, DARK);
    rod(b, H, new Vec3(s * (wide / 2 - 0.1), bed - 0.03, long / 2 - 0.1), new Vec3(s * (wide / 2 - 0.12), bed + 0.05, long / 2 + 0.92), 0.028, OAK);
    rod(b, H, new Vec3(s * (wide / 2 - 0.12), bed, long / 2 - 0.05), new Vec3(s * (wide / 2 - 0.12), 0, long / 2 + 0.02), 0.024, DARK);
    spokedWheel(b.at(s * (wide / 2 + 0.1), 0.41, -0.12, s * Math.PI / 2), H, 0.41);
  }
  for (const [k, y] of [0.05, 0.175].entries()) b.box(wide, 0.11, 0.026, 0, bed + y, -long / 2, H.dressed, TEAL[k]);
  rod(b, H, new Vec3(-wide / 2 - 0.14, 0.41, -0.12), new Vec3(wide / 2 + 0.14, 0.41, -0.12), 0.026, 0x3a3733);
  sagging(b.at(-0.18, bed + 0.04, -0.4), H, 0.52, 2);
  sagging(b.at(0.2, bed + 0.04, -0.36, 1), H, 0.55, 4);
}

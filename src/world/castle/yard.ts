// What stands in Highwarden's ward (data/castle.ts `PLACES`): the watch-fire before the keep, the well, Maud's smithy
// against the west wall, the stable against the east, the recruits' sand with its pells and its rack, the kitchen's
// cauldron and herb beds, Wren's mews, Isolde's table, the banners and the lamps. Each piece is a node of its own,
// stood round by what's drawn of it (world/solids.ts), so a body walks between them.
import {
  InstancedMesh, Node, Vec2, Vec3, type Material, type PointLight,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { KEEP, PLACES, SAND_R, STALL_WIDE, STALLS, WARD } from '../../data/castle';
import { mulberry, TAU } from '../../util';
import { buildFire } from '../fire';
import { boxWithUV, setInstance } from '../propKit';
import { keepApart } from '../rooms';
import { piece, standing, walkedPast } from '../solids';
import type { CastleMats } from './mats';
import { add, at, banner, barrel, block, cage, crate, drum, light, pole, sack, bucket, type Yard } from './kit';
import { betweenBays, type Ward } from './ward';

/** the fires' light, and the lamps' (a place has ten lights, two casting: arena.ts' `checkLights`) */
const FIRE_LIGHT = { color: 0xff9a4a, intensity: 26, reach: 13 };
const FORGE_LIGHT = { color: 0xff7a30, intensity: 15, reach: 8 };
export const LAMP = { color: 0xffb35f, intensity: 7, reach: 7.5 };
const COOK_LIGHT = { color: 0xff8a40, intensity: 2.2, reach: 5 };

/** the lean-tos' roofs: their eaves' height and how much higher they meet the wall (m) */
const EAVES = { high: 2.55, rise: 1.25 };

/** The watch-fire: a stepped plinth, a wide iron bowl on it, its logs, and the split wood stacked for the night. */
function watchFire(yard: Yard): void {
  const { mats, updaters, group } = yard;
  const [x, z] = PLACES.fire;
  const node = at(yard, 'watch-fire', x, z);
  drum(node, 1.15, 1.2, 0.2, 0, 0, 0, mats.stone, 8);
  drum(node, 0.62, 0.78, 0.5, 0, 0.2, 0, mats.stone, 8);
  const bowl = shapes.lathe([new Vec2(0.05, 0.68), new Vec2(0.5, 0.74), new Vec2(0.86, 1.0), new Vec2(0.92, 1.12),
    new Vec2(0.84, 1.1), new Vec2(0.46, 0.88), new Vec2(0, 0.86)], 28);
  add(node, bowl, mats.iron);
  for (let k = 0; k < 4; k++) {
    const angle = (TAU * k) / 4 + Math.PI / 4;
    pole(node, new Vec3(Math.cos(angle) * 0.9, 0.15, Math.sin(angle) * 0.9),
      new Vec3(Math.cos(angle) * 0.84, 1.3, Math.sin(angle) * 0.84), 0.035, mats.iron);
  }
  // The watch fire has been kept since the nine left. One riveted sun for each of them.
  for (let i = 0; i < 9; i++) {
    const a = TAU * i / 9;
    const disc = add(node, shapes.cylinder(0.069, 0.069, 0.02, 8).rotateX(Math.PI / 2), mats.gold,
      Math.sin(a) * 0.891, 1.04, Math.cos(a) * 0.891);
    disc.rotation.y = a;
    add(node, shapes.sphere(0.028, 7, 5), mats.iron, Math.sin(a) * 0.906, 1.04, Math.cos(a) * 0.906);
  }
  for (const y of [0.28, 0.585]) add(node, shapes.torus(0.83 - 0.32 * y, 0.032, 6, 8).rotateX(Math.PI / 2), mats.iron, 0, y, 0);
  add(node, shapes.torus(0.913, 0.023, 6, 32).rotateX(Math.PI / 2), mats.gold, 0, 1.11, 0);
  standing(node, group, yard.obstacles, { h: 1.3, one: true });
  buildFire(group, {
    at: new Vec3(x, 0.98, z), radius: 0.62, height: 1.7, dish: 0.1, light: light(yard, FIRE_LIGHT, x, 2.5, z + 0.3, true),
    intensity: FIRE_LIGHT.intensity, smoke: 1.6, smokeColour: 0x5a544e, embers: 6,
    bowl: [[-0.3, 0.1], [0, 0.8], [0.12, 0.9]],
  }, updaters);
  const stack = at(yard, 'firewood', x + 3.1, z - 2.2, 0.5);
  const cut = shapes.cylinder(0.09, 0.09, 0.8, 7).rotateX(Math.PI / 2);
  for (let row = 0; row < 4; row++) {
    for (let k = 0; k < 7 - row; k++) add(stack, cut, mats.timber, (k - (6 - row) / 2) * 0.19, 0.09 + row * 0.165, 0);
  }
  standing(stack, group, yard.obstacles);
}

/** The well: its ring of stones, its water, a windlass under a little slate roof, and its bucket on the rope. */
function well(yard: Yard): void {
  const { mats } = yard;
  const node = at(yard, 'well', ...PLACES.well, 0);
  const stones = 14;
  for (let row = 0; row < 3; row++) {
    for (let k = 0; k < stones; k++) {
      const angle = (TAU * (k + row * 0.5)) / stones;
      const stone = add(node, shapes.roundedBox(0.36, 0.27, 0.27, 2, 0.05), mats.stone, Math.sin(angle) * 0.86,
        0.14 + row * 0.28, Math.cos(angle) * 0.86);
      stone.rotation.y = angle;
    }
  }
  add(node, shapes.circle(0.78, 24).rotateX(-Math.PI / 2), mats.water, 0, 0.5, 0);
  for (const s of [-1, 1]) block(node, 0.13, 2.15, 0.13, 0, 0, s * 1.02, mats.timber);
  pole(node, new Vec3(0, 1.5, -1.02), new Vec3(0, 1.5, 1.02), 0.09, mats.timber);
  pole(node, new Vec3(0, 1.5, 1.02), new Vec3(0, 1.5, 1.2), 0.025, mats.iron);
  pole(node, new Vec3(0, 1.5, 1.2), new Vec3(0.26, 1.34, 1.2), 0.025, mats.iron);
  pole(node, new Vec3(0.09, 0.95, 0), new Vec3(0.09, 1.5, 0), 0.014, mats.sack);
  for (let k = -8; k < 9; k++) add(node, shapes.torus(0.1, 0.012, 5, 14), mats.sack, 0, 1.5, k * 0.024);
  for (const sign of [-1, 1]) {
    for (const y of [0.22, 1.42, 1.965]) block(node, 0.16, 0.064, 0.16, 0, y, sign * 1.02, mats.iron);
    for (const x of [-1, 1]) {
      pole(node, new Vec3(0, 1.73, sign * 1.02), new Vec3(x * 0.49, 2.18, sign * 1.02), 0.043, mats.timber);
    }
  }
  pole(node, new Vec3(0.26, 1.34, 1.2), new Vec3(0.26, 1.34, 1.41), 0.036, mats.planks);
  bucket(node, mats, 0.09, 0.62, 0);
  for (const s of [-1, 1]) {
    const leaf = add(node, boxWithUV(0.95, 0.06, 2.5 + s * 0.02, 0.7), mats.slate, s * 0.36, 2.28, 0);
    leaf.rotation.z = -s * 0.62;
  }
  standing(node, yard.group, yard.obstacles, { h: 1.0, one: true });
}

/** A lean-to against a wall: posts along its open front, a sloping roof back to the wall. Its frame: the wall at z = 0,
 *  its front at +deep, `wide` across. */
function leanTo(node: Node, mats: CastleMats, wide: number, deep: number, roof: Material, posts: number): void {
  const { high, rise } = EAVES;
  for (let k = 0; k < posts; k++) {
    const x = (k / (posts - 1) - 0.5) * (wide - 0.3);
    for (const y of [0.15, 1.83, 2.27]) {
      block(node, 0.218, 0.072, 0.22, x, y, deep - 0.15, mats.iron);
      add(node, shapes.sphere(0.018, 6, 4), mats.gold, x, y + 0.036, deep - 0.037);
    }
    block(node, 0.2, high, 0.2, x, 0, deep - 0.15, mats.timber);
    pole(node, new Vec3(x, high - 0.55, deep - 0.15), new Vec3(x, high + 0.12, deep - 0.75), 0.055, mats.timber);
    pole(node, new Vec3(x, high + 0.02, deep + 0.35), new Vec3(x, high + rise - 0.1, 0.05), 0.07, mats.timber);
  }
  block(node, wide, 0.2, 0.18, 0, high - 0.1, deep - 0.15, mats.timber);
  const slope = Math.atan2(rise, deep);
  const long = Math.hypot(rise, deep) + 0.6;
  const sheet = add(node, boxWithUV(wide + 0.5, 0.13, long, 0.6), roof, 0, high + rise / 2 + 0.13, deep / 2 + 0.2);
  sheet.rotation.x = slope;
  const lip = deep / 2 + 0.2 + Math.cos(slope) * long / 2;
  const edge = high + rise / 2 + 0.13 - Math.sin(slope) * long / 2;
  block(node, wide + 0.545, 0.144, 0.088, 0, edge - 0.094, lip, mats.timber);
  const count = Math.round(wide / 0.38);
  for (let k = 0; k < count; k++) {
    const x = (k - (count - 1) / 2) * wide / count;
    block(node, 0.094, 0.12, 0.12, x, edge - 0.18, lip - 0.059, mats.planks);
    if (roof === mats.thatch) {
      for (let i = -1; i <= 1; i++) {
        const straw = add(node, shapes.cylinder(0.048, 0.079, 0.27 + 0.076 * Math.sin(k * 7 + i), 6), mats.thatch,
          x + 0.124 * i, edge - 0.037, lip + 0.032);
        straw.rotation.set(2.02 + 0.096 * Math.sin(k * 4 + i), i * 0.11, 0.01 * k);
        straw.scale.z = 0.52;
      }
    }
  }
}

/** Maud's smithy: the forge and its hood, bellows, the quenching trough, her bench and tools; the anvil out in front. */
function smithy(yard: Yard): void {
  const { mats, group, updaters } = yard;
  const z = PLACES.smithy[1];
  const roof = at(yard, 'smithy', -WARD.half, z, Math.PI / 2);
  leanTo(roof, mats, 7.4, 4.1, mats.slate, 4);
  walkedPast(roof);
  for (const post of [-3.55, -1.18, 1.18, 3.55]) {
    yard.obstacles.push({ x: -WARD.half + 3.95, z: z - post, r: 0.17, h: 2.5 });
  }
  const [fx, fz] = PLACES.forge;
  const forge = at(yard, 'forge', fx, fz);
  block(forge, 1.7, 0.85, 1.5, 0, 0, 0, mats.stone);
  block(forge, 1.8, 0.1, 1.6, 0, 0.85, 0, mats.trim);
  drum(forge, 0.35, 0.95, 1.3, -0.35, 1.95, 0, mats.stone, 4).rotation.y = Math.PI / 4;
  block(forge, 0.25, 1.05, 1.3, -0.82, 0.95, 0, mats.stone);
  drum(forge, 0.33, 0.33, 3.4, -0.5, 3.2, 0, mats.stone, 10);
  // Firebrick cheeks support the hood on either side. Open to the smith at +X.
  for (const sign of [-1, 1]) {
    for (let row = 0; row < 6; row++) {
      const n = 3 + row % 2;
      for (let i = 0; i < n; i++) {
        const wide = 1.04 / n;
        block(forge, wide - 0.009, 0.158, 0.193, -0.687 + (i + 0.5) * wide,
          0.953 + row * 0.166, sign * 0.526, (row + i) % 3 ? mats.clay : mats.stone);
      }
    }
    if (sign === 1) for (const y of [0.11, 0.674, 1.888]) block(forge, 0.037, 0.062, 1.517, y > 1 ? 0.355 : 0.846, y, 0, mats.iron);
    for (const y of [0.131, 0.705]) add(forge, shapes.sphere(0.025, 8, 5), mats.steel, 0.868, y, sign * 0.682);
  }
  for (const y of [3.25, 3.56, 6.18, 6.52]) drum(forge, 0.365, 0.36, 0.084, -0.5, y, 0, mats.iron, 10);
  for (let i = 0; i < 19; i++) {
    const a = i * 2.4;
    add(forge, shapes.sphere(0.084, 6, 4), i % 5 ? mats.dark : mats.hot,
      0.17 + 0.364 * Math.sin(a), 0.986, 0.342 * Math.cos(a)).scale.y = i % 3 ? 0.45 : 0.85;
  }
  standing(forge, group, yard.obstacles, { h: 1.8 });
  buildFire(group, {
    at: new Vec3(fx + 0.2, 0.95, fz), radius: 0.42, height: 0.6, dish: 0.05, clearance: 0.95,
    light: light(yard, FORGE_LIGHT, fx + 1.0, 1.65, fz, true), intensity: FORGE_LIGHT.intensity, smoke: 0.4,
    smokeColour: 0x3a3634, embers: 2.5, glow: 0.8,
  }, updaters);
  const bellows = at(yard, 'bellows', fx - 0.2, fz - 1.6, 0.1);
  block(bellows, 0.8, 0.5, 0.12, 0, 0, 0, mats.timber);
  const lung = add(bellows, shapes.sphere(0.4, 14, 10), mats.leather, 0, 0.72, 0.1);
  lung.scale.set(0.85, 0.5, 1.3);
  for (const y of [0.569, 0.866]) {
    add(bellows, shapes.cylinder(0.36, 0.36, 0.051, 16), mats.planks, 0, y, 0.099).scale.z = 1.45;
    block(bellows, 0.083, 0.057, 0.5, 0, y - 0.004, -0.58, mats.timber);
    for (let k = -3; k <= 3; k++) add(bellows, shapes.sphere(0.014, 7, 5), mats.iron,
      0.36 * Math.cos(k * 0.39), y + 0.025, 0.099 + 0.517 * Math.sin(k * 0.39));
  }
  pole(bellows, new Vec3(0, 0.72, 0.43), new Vec3(0.12, 0.99, 0.97), 0.063, mats.iron);
  standing(bellows, group, yard.obstacles);
  // --- the anvil on its block, a shoe on its face still hot ---
  const [ax, az] = PLACES.anvil;
  const anvil = at(yard, 'anvil', ax, az);
  drum(anvil, 0.3, 0.33, 0.52, 0, 0, 0, mats.timber, 14);
  for (const y of [0.082, 0.42]) {
    add(anvil, shapes.torus(0.332 - 0.058 * y, 0.019, 5, 14).rotateX(Math.PI / 2), mats.iron, 0, y, 0);
    for (let k = 0; k < 6; k++) {
      const a = k * TAU / 6, r = 0.34 - 0.058 * y;
      add(anvil, shapes.sphere(0.021, 6, 5), mats.steel, r * Math.sin(a), y, r * Math.cos(a));
    }
  }
  block(anvil, 0.24, 0.08, 0.36, 0, 0.52, 0, mats.steel);
  block(anvil, 0.13, 0.12, 0.2, 0, 0.6, 0, mats.steel);
  block(anvil, 0.19, 0.12, 0.5, 0, 0.72, 0, mats.steel);
  add(anvil, shapes.cone(0.085, 0.32, 12).rotateX(Math.PI / 2), mats.steel, 0, 0.78, 0.4);
  const shoe = add(anvil, shapes.torus(0.065, 0.016, 6, 16, Math.PI * 1.4).rotateX(Math.PI / 2), mats.hot, 0, 0.855, 0.02);
  shoe.castShadow = false;
  standing(anvil, group, yard.obstacles, { h: 0.84, one: true });
  const trough = at(yard, 'quenching trough', ax - 1.2, az + 2.0, 0.15);
  block(trough, 1.2, 0.49, 0.5, 0, 0, 0, mats.planks);
  for (const sign of [-1, 1]) {
    block(trough, 1.2, 0.073, 0.068, 0, 0.487, sign * 0.216, mats.timber);
    block(trough, 0.068, 0.077, 0.367, sign * 0.566, 0.485, 0, mats.timber);
    for (const face of [-1, 1]) block(trough, 0.056, 0.54, 0.022, face * 0.416, 0.018, sign * 0.251, mats.iron);
  }
  add(trough, shapes.plane(1.08, 0.38).rotateX(-Math.PI / 2), mats.water, 0, 0.51, 0);
  standing(trough, group, yard.obstacles);
  // --- the bench along the wall, and what hangs over it ---
  const bench = at(yard, 'smith bench', -WARD.half + 0.55, z + 2.2, Math.PI / 2);
  block(bench, 2.6, 0.1, 0.75, 0, 0.82, 0, mats.planks);
  for (const s of [-1, 1]) block(bench, 0.12, 0.82, 0.6, s * 1.1, 0, 0, mats.timber);
  for (let k = 0; k < 5; k++) {
    add(bench, shapes.torus(0.07, 0.014, 5, 14, Math.PI * 1.4).rotateX(Math.PI / 2), mats.iron, -1 + k * 0.2, 0.935, 0.1 * (k % 2));
  }
  block(bench, 2.6, 0.12, 0.05, 0, 1.75, -0.24, mats.timber);
  for (let k = 0; k < 6; k++) {
    const hang = -1.1 + k * 0.44;
    block(bench, 0.03, 0.5, 0.03, hang, 1.25, -0.18, k % 2 ? mats.iron : mats.timber);
    if (k % 2 === 0) block(bench, 0.16, 0.09, 0.08, hang, 1.22, -0.18, mats.steel);
    else add(bench, shapes.torus(0.05, 0.012, 5, 12), mats.iron, hang, 1.22, -0.18);
  }
  standing(bench, group, yard.obstacles, { h: 0.95 });
}

/** The stable: a thatched lean-to over its stalls, each with its half doors, manger and straw. */
function stable(yard: Yard): void {
  const { mats, group } = yard;
  const [x, z] = PLACES.stable;
  const deep = WARD.half - x;
  const wide = STALLS.length * STALL_WIDE;
  const node = at(yard, 'stable', WARD.half, z, -Math.PI / 2);
  leanTo(node, mats, wide + 0.4, deep, mats.thatch, STALLS.length + 1);
  // (its frame: the wall at z = 0, its front at +deep; along x, the stalls from north to south)
  STALLS.forEach((stall, k) => {
    const mid = stall.z - z;
    for (const s of [-1, 1]) {
      block(node, STALL_WIDE / 2 - 0.12, 1.05, 0.07, mid + s * STALL_WIDE / 4, 0.12, deep - 0.12, mats.boards);
      for (const y of [0.22, 0.95]) block(node, STALL_WIDE / 2 - 0.14, 0.1, 0.05, mid + s * STALL_WIDE / 4, y, deep - 0.07, mats.timber);
    }
    if (k) block(node, 0.09, 1.65, deep - 0.3, mid - STALL_WIDE / 2, 0, deep / 2, mats.boards);
    const straw = add(node, shapes.circle(1.25, 18).rotateX(-Math.PI / 2), mats.straw, mid, 0.03, deep / 2);
    straw.scale.z = 1.7;
    straw.castShadow = false;
    // Keep the opening clear of the ears. A shoe over each latch, a bare hook for Lantern.
    for (const side of [-1, 1]) {
      const edge = mid + side * 1.24;
      pole(node, new Vec3(edge, 0.32, deep - 0.048), new Vec3(mid + side * 0.18, 0.94, deep - 0.048),
        0.05, mats.timber, 4);
      for (const y of [0.27, 1]) {
        block(node, 0.38, 0.064, 0.022, edge - side * 0.115, y - 0.032, deep - 0.034, mats.iron);
        for (const offset of [0, 0.24]) {
          add(node, shapes.sphere(0.022, 7, 5), mats.steel, edge - side * offset, y, deep - 0.021);
        }
      }
    }
    block(node, 0.39, 0.07, 0.045, mid, 0.968, deep - 0.019, mats.iron);
    const peg = mid + 0.82;
    block(node, 0.48, 0.29, 0.055, peg, EAVES.high - 0.49, deep - 0.04, mats.timber);
    if (stall.coat) add(node, shapes.torus(0.095, 0.019, 6, 18, 4.75).rotateZ(2.34), mats.gold,
      peg, EAVES.high - 0.335, deep - 0.005);
    for (const side of [-1, 1]) {
      add(node, shapes.sphere(0.019, 7, 5), mats.iron, peg + side * 0.19, EAVES.high - 0.33, deep - 0.01);
    }
    const rack = mid - 0.88;
    block(node, 0.74, 0.12, 0.46, rack, 1.21, 0.38, mats.timber);
    add(node, shapes.sphere(0.31, 9, 6), mats.straw, rack, 1.45, 0.39).scale.set(1.2, 0.9, 0.82);
    for (let i = -3; i <= 3; i++) {
      pole(node, new Vec3(rack + i * 0.11, 1.27, 0.58), new Vec3(rack + i * 0.11, 1.8, 0.8), 0.018, mats.timber);
    }
    block(node, 0.75, 0.05, 0.055, rack, 1.78, 0.8, mats.timber);
  });
  for (const s of [-1, 1]) block(node, 0.06, 2.2, deep - 0.2, s * (wide / 2 + 0.1), 0, deep / 2, mats.boards);
  walkedPast(node);
  // (its front as a body meets it: a row of circles, as its whole footprint is shut)
  const steps = Math.ceil((wide + 0.4) / 0.5);
  for (let k = 0; k <= steps; k++) {
    yard.obstacles.push({ x: x + 0.45, z: z + (k / steps - 0.5) * (wide + 0.2), r: 0.45, h: 2.3 });
  }
  for (const end of [-1, 1]) {
    for (let k = 1; k <= 5; k++) yard.obstacles.push({ x: x + 0.45 + k, z: z + end * (wide / 2 - 0.2), r: 0.45, h: 2.3 });
  }
  // --- hay for them, and a barrow ---
  const hay = at(yard, 'hay', x - 0.2, z + wide / 2 + 1.35, 0.3);
  for (const [bx, by, bz] of [[-0.6, 0, 0], [0.62, 0, 0.1], [0, 0.565, 0.05]]) {
    block(hay, 1.15, 0.54, 0.75, bx, by, bz, mats.straw);
    for (const s of [-0.3, 0.3]) block(hay, 0.03, 0.56, 0.77, bx + s, by - 0.005, bz, mats.leather);
  }
  standing(hay, group, yard.obstacles);
  const trough = at(yard, 'water trough', x - 0.75, z - wide / 2 - 1.1, 0);
  block(trough, 0.6, 0.55, 1.7, 0, 0, 0, mats.stone);
  add(trough, shapes.plane(0.42, 1.5).rotateX(-Math.PI / 2), mats.water, 0, 0.56, 0);
  standing(trough, group, yard.obstacles);
}

/** The training ground: a low kerb of logs round the sand, pells to strike at, an archery butt and the arms rack. */
function training(yard: Yard): void {
  const { mats, group } = yard;
  const [x, z] = PLACES.sand;
  const kerb = piece(group, 'sand kerb');
  kerb.position.set(x, 0, z);
  const logs = 18;
  for (let k = 0; k < logs; k++) {
    const angle = (TAU * k) / logs;
    // (open towards the ward's middle)
    if (Math.abs(Math.atan2(Math.sin(angle - 2.0), Math.cos(angle - 2.0))) < 0.55) continue;
    const log = add(kerb, shapes.cylinder(0.09, 0.09, (TAU * (SAND_R + 0.35)) / logs - 0.06, 8).rotateZ(Math.PI / 2),
      mats.timber, Math.sin(angle) * (SAND_R + 0.35), 0.07, Math.cos(angle) * (SAND_R + 0.35));
    log.rotation.y = angle;
  }
  for (const [px, pz, turn] of [[-3.1, -2.3, 0.7], [-3.7, 0.9, 1.4]]) {
    const pell = at(yard, 'pell', x + px, z + pz, turn);
    drum(pell, 0.11, 0.13, 1.75, 0, 0, 0, mats.timber, 10);
    drum(pell, 0.2, 0.2, 0.75, 0, 0.8, 0, mats.sack, 12);
    for (const y of [0.88, 1.18, 1.46]) add(pell, shapes.torus(0.2, 0.018, 5, 16).rotateX(Math.PI / 2), mats.leather, 0, y, 0);
    pole(pell, new Vec3(-0.55, 1.32, 0), new Vec3(0.55, 1.32, 0), 0.05, mats.timber);
    const shield = add(pell, shapes.cylinder(0.27, 0.27, 0.05, 18).rotateX(Math.PI / 2), mats.boards, 0.42, 1.2, 0.12);
    shield.rotation.y = 0.2;
    drum(pell, 0.14, 0.12, 0.25, 0, 1.75, 0, mats.sack, 10);
    standing(pell, group, yard.obstacles, { h: 1.9, one: true });
  }
  const butt = at(yard, 'archery butt', x + 1.2, WARD.half - 1.2, Math.PI);
  const target = add(butt, shapes.cylinder(0.72, 0.72, 0.3, 26).rotateX(Math.PI / 2), mats.straw, 0, 1.05, 0);
  target.rotation.x = -0.12;
  for (const [r, material] of [[0.6, mats.canvas], [0.42, mats.blue], [0.2, mats.red]] as const) {
    const ring = add(butt, shapes.circle(r, 24), material, 0, 1.05 + 0.02, 0.165 - r * 0.012);
    ring.rotation.x = -0.12;
    ring.castShadow = false;
  }
  for (const s of [-1, 1]) pole(butt, new Vec3(s * 0.75, 0, 0.2), new Vec3(s * 0.2, 1.75, -0.18), 0.05, mats.timber);
  pole(butt, new Vec3(0, 0, -0.75), new Vec3(0, 1.75, -0.18), 0.05, mats.timber);
  for (const [ax, ay] of [[0.1, 1.15], [-0.18, 0.92], [0.05, 0.98]]) {
    pole(butt, new Vec3(ax, ay, 0.1), new Vec3(ax + 0.03, ay + 0.06, 0.72), 0.009, mats.timber, 5);
    block(butt, 0.05, 0.05, 0.12, ax + 0.03, ay + 0.03, 0.66, mats.canvas);
  }
  standing(butt, group, yard.obstacles);
  // --- the rack of blunts and spears against the west wall ---
  const rack = at(yard, 'arms rack', -WARD.half + 0.75, z + 1.4, Math.PI / 2);
  for (const s of [-1, 1]) block(rack, 0.12, 1.5, 0.12, s * 1.15, 0, 0, mats.timber);
  for (const y of [0.35, 1.3]) block(rack, 2.4, 0.1, 0.09, 0, y, 0.02, mats.timber);
  for (let k = 0; k < 7; k++) {
    const sx = -0.96 + k * 0.32;
    if (k % 3 === 2) {
      pole(rack, new Vec3(sx, 0.02, 0.26), new Vec3(sx, 2.15, -0.02), 0.022, mats.timber, 6);
      add(rack, shapes.cone(0.045, 0.24, 4), mats.steel, sx, 2.25, -0.035).rotation.x = -0.13;
    } else {
      const sword = new Node();
      sword.position.set(sx, 0.36, 0.14);
      sword.rotation.x = -0.09;
      rack.add(sword);
      block(sword, 0.05, 0.86, 0.018, 0, 0, 0, mats.steel);
      block(sword, 0.22, 0.03, 0.035, 0, 0.86, 0, mats.iron);
      block(sword, 0.03, 0.17, 0.03, 0, 0.89, 0, mats.leather);
      add(sword, shapes.sphere(0.03, 8, 6), mats.iron, 0, 1.08, 0);
    }
  }
  standing(rack, group, yard.obstacles);
}

/** The bakehouse's dome and peel beside the kitchen garden. */
function breadOven(yard: Yard): void {
  const { mats, group, obstacles } = yard;
  const oven = at(yard, 'bread oven', 16.8, 8.98);
  block(oven, 1.67, 0.86, 1.37, 0, 0, 0, mats.wall);
  block(oven, 1.82, 0.105, 1.55, 0, 0.86, 0.067, mats.trim);
  // A clay dome over a brick arch. Stack the split billets in the recess underneath.
  add(oven, shapes.sphere(0.819, 28, 14, 0, TAU, 0, Math.PI / 2), mats.clay, 0, 0.96, -0.033).scale.set(1, 1.18, 0.88);
  block(oven, 0.91, 0.575, 0.012, 0, 0.113, 0.689, mats.dark);
  for (let k = 0; k < 11; k++) {
    const x = (k % 4 - 1.5) * 0.201, y = 0.206 + Math.floor(k / 4) * 0.184;
    const z = 0.712 + (k % 3) * 0.036;
    add(oven, shapes.cylinder(0.088, 0.092, 0.218, 8).rotateX(Math.PI / 2), mats.timber, x, y, z - 0.083);
    add(oven, shapes.circle(0.071, 8), mats.planks, x, y, z + 0.027);
  }
  block(oven, 0.817, 0.252, 0.217, 0, 0.965, 0.628, mats.dark);
  // Carry the same brick courses from the fire grate into the arched throat.
  for (const face of [shapes.plane(0.817, 0.252).translate(0, -0.126, 0), shapes.circle(0.413, 26, 0, Math.PI)]) {
    const { position, uv } = face.attributes;
    for (let i = 0; i < position.count; i++) {
      uv.setXY(i, 0.5 + position.getX(i) / 0.84, (position.getY(i) + 0.26) / 0.68);
    }
    add(oven, face, mats.firebrick, 0, 1.217, 0.739);
  }
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.067;
    add(oven, shapes.sphere(1, 8, 5).scale(0.045, 0.023, 0.016), i % 3 ? mats.hot : mats.iron, x, 1.102 + 0.013 * Math.cos(i * 4), 0.747);
  }
  for (const y of [1.145, 1.214]) block(oven, 0.816, 0.016, 0.017, 0, y, 0.757, mats.iron);
  for (const side of [-1, 1]) block(oven, 0.019, 0.27, 0.018, side * 0.319, 1.055, 0.771, mats.iron);
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
    block(oven, 0.154, 0.119, 0.4, s * 0.479, 0.969 + k * 0.124, 0.577, k ? mats.clay : mats.stone);
  }
  for (let i = 0; i < 13; i++) {
    const a = Math.PI * (i + 0.5) / 13;
    add(oven, shapes.box(i === 6 ? 0.224 : 0.167, 0.109, 0.405).rotateZ(a), i % 3 ? mats.clay : mats.trim,
      0.483 * Math.cos(a), 1.216 + 0.483 * Math.sin(a), 0.576);
  }
  block(oven, 0.365, 0.68, 0.366, -0.24, 1.73, -0.18, mats.wall);
  for (const y of [1.917, 2.368]) block(oven, 0.435, 0.075, 0.436, -0.24, y, -0.18, mats.trim);
  block(oven, 0.292, 0.018, 0.29, -0.24, 2.44, -0.18, mats.dark);
  for (const x of [-0.205, 0.185]) {
    add(oven, shapes.sphere(1, 14, 9).scale(0.157, 0.099, 0.133), mats.bread, x, 1.007, 0.723);
    for (const dx of [-0.053, 0, 0.053]) {
      add(oven, shapes.sphere(1, 8, 5).scale(0.012, 0.012, 0.079).rotateY(-0.42), mats.straw, x + dx, 1.098 - Math.abs(dx) * 0.14, 0.733);
    }
  }
  // A floured peel and fire rake propped against the low stone shelf.
  for (const s of [-1, 1]) {
    const x = s * 0.813;
    pole(oven, new Vec3(x, 0.19, 0.924), new Vec3(x, 1.594, 0.743), 0.023, mats.planks);
    add(oven, shapes.torus(0.036, 0.009, 5, 12), mats.iron, x, 1.615, 0.74);
    if (s < 0) add(oven, shapes.roundedBox(0.29, 0.39, 0.035, 2, 0.014).rotateX(-0.226), mats.planks, x, 0.199, 0.937);
    else {
      block(oven, 0.25, 0.041, 0.036, x, 0.201, 0.923, mats.iron);
      for (let i = -2; i <= 2; i++) block(oven, 0.02, 0.212, 0.025, x + i * 0.055, 0.001, 0.925, mats.iron);
    }
  }
  standing(oven, group, obstacles);
}

function kitchen(yard: Yard): void {
  const { mats, group, updaters } = yard;
  breadOven(yard);
  const [x, z] = PLACES.cauldron;
  const pot = at(yard, 'cauldron', x, z);
  for (let k = 0; k < 3; k++) {
    const angle = (TAU * k) / 3 + 0.6;
    pole(pot, new Vec3(Math.cos(angle) * 0.62, 0, Math.sin(angle) * 0.62), new Vec3(0, 1.75, 0), 0.028, mats.iron, 6);
  }
  add(pot, shapes.lathe([new Vec2(0, 0.36), new Vec2(0.24, 0.38), new Vec2(0.38, 0.55), new Vec2(0.34, 0.8),
    new Vec2(0.38, 0.86), new Vec2(0.32, 0.84), new Vec2(0.3, 0.74)], 22), mats.iron);
  add(pot, shapes.circle(0.32, 20).rotateX(-Math.PI / 2), mats.leather, 0, 0.77, 0);
  // Pivot the bail on both ears so it actually meets the chain.
  add(pot, shapes.torus(0.365, 0.016, 5, 20, Math.PI), mats.iron, 0, 0.795, 0);
  for (let i = 0; i < 7; i++) {
    const link = add(pot, shapes.torus(0.032, 0.008, 5, 10), mats.iron, 0, 1.167 + i * 0.087, 0);
    link.scale.y = 1.56;
    link.rotation.y = i % 2 ? 0 : Math.PI / 2;
  }
  for (let i = 0; i < 13; i++) {
    const angle = i * 2.4;
    const r = 0.072 + (i % 4) * 0.055;
    add(pot, shapes.sphere(0.03, 6, 4), i % 2 ? mats.leaf : mats.bread, r * Math.sin(angle), 0.769, r * Math.cos(angle)).scale.y = 0.4;
  }
  standing(pot, group, yard.obstacles, { h: 0.95, one: true });
  buildFire(group, {
    at: new Vec3(x, 0.05, z), radius: 0.3, height: 0.4, dish: 0.02, clearance: 0.36,
    light: light(yard, COOK_LIGHT, x, 1.9, z - 0.5), intensity: COOK_LIGHT.intensity, smoke: 1.1, smokeColour: 0xb8b2aa, embers: 0.8,
  }, updaters);
  const table = at(yard, 'kitchen table', x + 2.4, z + 0.4, Math.PI / 2);
  block(table, 2.3, 0.09, 0.95, 0, 0.78, 0, mats.planks);
  for (const s of [-1, 1]) for (const d of [-1, 1]) block(table, 0.1, 0.78, 0.1, s * 1.0, 0, d * 0.36, mats.timber);
  for (const [lx, lz] of [[-0.75, 0.1], [-0.45, -0.15], [-0.6, 0.02]] as const) {
    add(table, shapes.sphere(0.14, 14, 10), mats.straw, lx, lz === 0.02 ? 1.0 : 0.91, lz).scale.set(1.35, 0.72, 0.95);
  }
  for (let k = 0; k < 7; k++) {
    add(table, shapes.sphere(0.055, 10, 8), k % 3 ? mats.leaf : mats.red, 0.3 + (k % 4) * 0.13, 0.87, (k % 2) * 0.13 - 0.05 + (k > 3 ? 0.26 : 0));
  }
  drum(table, 0.13, 0.1, 0.12, 0.88, 0.87, 0.2, mats.planks, 14);
  standing(table, group, yard.obstacles);
  const stores = at(yard, 'stores', WARD.half - 1.1, z + 1.2);
  barrel(stores, mats, 0.2, -0.5);
  barrel(stores, mats, 0.35, 0.3, 0.92);
  barrel(stores, mats, -0.4, -0.05, 0.85);
  sack(stores, mats, -0.45, 0, 0.85, 0.95);
  sack(stores, mats, 0.15, 0, 1.1, 1.1);
  standing(stores, group, yard.obstacles);
  // --- the herb beds, rows of leaves in boarded earth ---
  const [gx, gz] = PLACES.garden;
  const rng = mulberry(41);
  const leaf = shapes.sphere(1, 6, 4).scale(0.047, 0.112, 0.017);
  const leaves = new InstancedMesh(leaf, mats.leaf, 3 * 60);
  let n = 0;
  for (let bed = 0; bed < 3; bed++) {
    const node = at(yard, 'herb bed', gx, gz - 1.5 + bed * 1.55);
    for (const s of [-1, 1]) block(node, 4.2, 0.3, 0.07, 0, 0, s * 0.5, mats.boards);
    for (const s of [-1, 1]) block(node, 0.07, 0.28, 1.0, s * 2.1, 0, 0, mats.boards);
    block(node, 4.1, 0.24, 0.95, 0, 0, 0, mats.earth);
    for (let k = 0; k < 60; k++) {
      const size = (0.8 + rng() * 1.1) * (1 + bed * 0.25);
      setInstance(leaves, n++, gx - 1.95 + ((k % 20) / 19) * 3.9, 0.24 + size * 0.08, gz - 1.5 + bed * 1.55 + (Math.floor(k / 20) - 1) * 0.28
        + (rng() - 0.5) * 0.1, (rng() - 0.5) * 0.7, rng() * TAU, (rng() - 0.5) * 0.7, size);
    }
    yard.obstacles.push(...[-1.6, -0.55, 0.55, 1.6].map((off) => ({ x: gx + off, z: gz - 1.5 + bed * 1.55, r: 0.55, h: 0.35 })));
    walkedPast(node);
  }
  leaves.castShadow = leaves.receiveShadow = true;
  group.add(leaves);
}

/** Wren's mews: a shingled frame open to the yard, its perches, and the block Needle sits on (birds.ts puts her there). */
function mews(yard: Yard): void {
  const { mats, group } = yard;
  const [x, z] = PLACES.mews;
  const frame = at(yard, 'mews', x + 2.6, z - 2.9);
  const posts = at(yard, 'mews posts', x + 2.6, z - 2.9);
  for (const px of [-1.7, 1.7]) for (const pz of [-0.8, 0.8]) {
    block(posts, 0.13, 2.4, 0.13, px, 0, pz, mats.timber);
    yard.obstacles.push({ x: x + 2.6 + px, z: z - 2.9 + pz, r: 0.1, h: 2.4 });
  }
  walkedPast(posts);
  block(frame, 3.5, 1.9, 0.07, 0, 0.2, -0.82, mats.boards);
  const lid = add(frame, boxWithUV(4, 0.1, 2.3, 0.6), mats.slate, 0, 2.52, 0.05);
  lid.rotation.x = 0.14;
  for (const y of [1.05, 1.6]) pole(frame, new Vec3(-1.65, y, -0.25), new Vec3(1.65, y, -0.25), 0.045, mats.timber);
  const box = at(yard, 'mews box', x + 3.7, z - 2.55);
  block(box, 0.7, 0.4, 0.5, 0, 0, 0, mats.boards);
  for (const s of [-1, 1]) {
    block(box, 0.06, 0.406, 0.526, s * 0.235, 0, 0, mats.iron);
    block(frame, 0.15, 0.12, 1.45, s * 1.42, 2.295, 0, mats.timber);
    for (const y of [1.05, 1.6]) {
      pole(frame, new Vec3(s * 1.42, y, -0.84), new Vec3(s * 1.42, y, -0.19), 0.034, mats.iron);
    }
  }
  for (let k = -2; k <= 2; k++) {
    const px = k * 0.59;
    block(frame, 0.53, 0.43, 0.32, px, 1.73, -0.62, mats.timber);
    block(frame, 0.59, 0.05, 0.42, px, 2.155, -0.617, mats.planks);
    add(frame, shapes.circle(0.118, 12), mats.dark, px, 1.95, -0.454);
    block(frame, 0.41, 0.048, 0.26, px, 1.746, -0.359, mats.straw);
    for (let n = 0; n < 5; n++) add(frame, shapes.torus(0.052, 0.011, 5, 10), mats.sack, px + 0.024 * n, 1.05, -0.25);
  }
  standing(box, group, yard.obstacles);
  standing(frame, group, yard.obstacles);
  const perch = at(yard, 'falcon block', x, z);
  drum(perch, 0.05, 0.07, 0.95, 0, 0, 0, mats.timber, 10);
  drum(perch, 0.17, 0.11, 0.17, 0, 0.93, 0, mats.leather, 14);
  drum(perch, 0.3, 0.34, 0.07, 0, 0, 0, mats.stone, 12);
  yard.obstacles.push({ x, z, r: 0.24, h: 1.1 });
  walkedPast(perch);
}

/** Isolde's table under its awning: the ledger, the ward's keys, the map weighted at its corners, and her
 *  chair. */
function castellansTable(yard: Yard): void {
  const { mats, group } = yard;
  const [x, z] = PLACES.table;
  const table = at(yard, 'castellan table', x, z - 0.1);
  block(table, 2.5, 0.1, 1.05, 0, 0.8, 0, mats.planks);
  for (const s of [-1, 1]) {
    block(table, 0.12, 0.8, 0.85, s * 0.95, 0, 0, mats.timber);
    block(table, 0.3, 0.08, 0.95, s * 0.95, 0, 0, mats.timber);
  }
  block(table, 1.9, 0.1, 0.08, 0, 0.3, 0, mats.timber);
  const map = add(table, shapes.box(0.95, 0.006, 0.7), mats.chart, -0.55, 0.905, 0);
  map.rotation.y = 0.08;
  for (const [mx, mz] of [[-0.95, -0.28], [-0.12, -0.3], [-0.98, 0.3], [-0.16, 0.32]]) {
    add(table, shapes.sphere(0.04, 8, 6), mats.stone, mx, 0.93, mz);
  }
  // The pass road in ink, and the red seals at either end.
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const x = -0.92 + 0.72 * t, z = 0.19 * Math.cos(t * 4);
    if (!i || i === 9) drum(table, 0.028, 0.029, 0.009, x, 0.909, z, mats.red, 8);
    else add(table, shapes.box(0.058, 0.002, 0.009), mats.timber, x, 0.909, z).rotation.y = Math.sin(t * 4) * 0.82;
  }
  // (the ledger, open)
  for (const s of [-1, 1]) {
    const page = add(table, shapes.box(0.25, 0.03, 0.36), mats.ledger, 0.38 + s * 0.128, 0.925, 0.2);
    page.rotation.z = s * -0.08;
  }
  block(table, 0.56, 0.02, 0.4, 0.38, 0.9, 0.2, mats.leather);
  drum(table, 0.035, 0.045, 0.07, 0.85, 0.9, 0.1, mats.iron, 10);
  add(table, shapes.torus(0.07, 0.008, 5, 16).rotateX(Math.PI / 2), mats.iron, 0.86, 0.91, 0.36);
  standing(table, group, yard.obstacles);
  // (her chair behind it)
  const chair = at(yard, 'castellan chair', x - 0.1, z - 1.25);
  block(chair, 0.6, 0.08, 0.52, 0, 0.46, 0, mats.timber);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) block(chair, 0.08, sz < 0 ? 1.35 : 0.72, 0.08, sx * 0.27, 0, sz * 0.23, mats.timber);
  block(chair, 0.52, 0.62, 0.05, 0, 0.66, -0.23, mats.blue);
  for (const s of [-1, 1]) block(chair, 0.07, 0.06, 0.5, s * 0.27, 0.72, 0, mats.timber);
  block(chair, 0.52, 0.05, 0.46, 0, 0.54, 0, mats.blue);
  standing(chair, group, yard.obstacles, { one: true });
  const awning = at(yard, 'awning', x, z - 0.5);
  for (const sx of [-1, 1]) {
    pole(awning, new Vec3(sx * 1.8, 0, -1.35), new Vec3(sx * 1.8, 2.7, -1.35), 0.05, mats.timber);
    pole(awning, new Vec3(sx * 1.8, 0, 0.95), new Vec3(sx * 1.8, 2.25, 0.95), 0.05, mats.timber);
    yard.obstacles.push({ x: x + sx * 1.8, z: z - 1.85, r: 0.1, h: 2.5 }, { x: x + sx * 1.8, z: z + 0.45, r: 0.1, h: 2.2 });
  }
  const cover = shapes.plane(3.9, 2.55, 10, 8).rotateX(-Math.PI / 2);
  const { position } = cover.attributes;
  for (let i = 0; i < position.count; i++) {
    const px = position.getX(i) / 1.95, pz = position.getZ(i) / 1.27;
    position.setY(i, 2.48 - pz * 0.22 - 0.2 * (1 - px * px) * (1 - pz * pz));
  }
  cover.computeVertexNormals();
  add(awning, cover, mats.blue, 0, 0, -0.2);
  for (let k = -6; k <= 6; k++) {
    const x = k * 0.3;
    block(awning, 0.3, 0.15, 0.024, x, 2.11, 1.075, mats.blue);
    block(awning, 0.302, 0.016, 0.028, x, 2.118, 1.076, mats.straw);
    add(awning, shapes.circle(0.15, 8, Math.PI, Math.PI), mats.blue, x, 2.112, 1.081);
    add(awning, shapes.sphere(0.022, 7, 4), mats.gold, x, 1.965, 1.081);
  }
  walkedPast(awning);
  const goods = at(yard, 'supplies', x - 5.0, z + 1.7, 0.2);
  crate(goods, mats, 0, 0, 0, 0.85);
  crate(goods, mats, 0.95, 0, 0.15, 0.72, 0.3);
  crate(goods, mats, 0.35, 0.85, 0.05, 0.62, -0.25);
  sack(goods, mats, 0.2, 0, 0.95, 1.05);
  barrel(goods, mats, -0.75, 0.6, 0.95);
  standing(goods, group, yard.obstacles);
}

/** The banners on the keep and the walls, and the pennants on the turrets. */
function banners(yard: Yard, ward: Ward): void {
  const { mats, updaters } = yard;
  for (const s of [-1, 1]) banner(ward.sides.north, s * 3.25, 6.0, KEEP.out + 0.3, 1.2, 2.3, mats, updaters);
  for (const side of [ward.sides.west, ward.sides.east]) {
    // (between two buttresses: hung before one, it went into its cap as it stirred)
    for (const s of [-1, 1]) banner(side, s * betweenBays(WARD.half * 2, 1.5), WARD.high - 0.75, 0.24, 1.0, 2.3, mats, updaters);
  }
  for (const s of [-1, 1]) {
    const pennant = new Node();
    pennant.position.set(s * (KEEP.half + 0.2), KEEP.high + 7.55, KEEP.out - 0.7);
    ward.sides.north.add(pennant);
    const cloth = shapes.plane(1.7, 0.7, 12, 2).translate(0.86, 0, 0);
    const { position } = cloth.attributes;
    for (let i = 0; i < position.count; i++) {
      const along = position.getX(i) / 1.7;
      position.setY(i, position.getY(i) * (1 - along * 0.85));
      position.setZ(i, Math.sin(along * 7) * 0.12 * along);
    }
    cloth.computeVertexNormals();
    add(pennant, cloth, mats.blue);
    keepApart(pennant);
    updaters.push((_dt, t) => { pennant.rotation.y = 0.5 + 0.35 * Math.sin(t * 1.3 + s) + 0.14 * Math.sin(t * 3.1 + s * 2); });
  }
}

/** The ward's six lamps: two by the keep's door, two inside the gate, one by the stable, one by the castellan's table. */
function lamps(yard: Yard): PointLight[] {
  const { mats, obstacles } = yard;
  const posts: readonly [number, number][] = [
    [-3.6, -12.6], [3.6, -12.6], [-3.4, 12.4], [6.2, 14.9], [9.6, -5.2], [-8.4, -13.6],
  ];
  return posts.map(([x, z]) => {
    const node = at(yard, 'ward lamp', x, z);
    drum(node, 0.14, 0.2, 0.3, 0, 0, 0, mats.stone, 8);
    drum(node, 0.045, 0.06, 2.1, 0, 0.3, 0, mats.timber, 8);
    block(node, 0.5, 0.05, 0.05, 0.2, 2.33, 0, mats.iron);
    cage(node, mats, 0.4, 2.02, 0);
    obstacles.push({ x, z, r: 0.18, h: 2.4 });
    walkedPast(node);
    return light(yard, LAMP, x + 0.4, 1.5, z + 0.45);
  });
}

/** Everything that stands in the ward built into `group`: nine of its ten lights (the arch's is room.ts'). Its lamps, to be lit by the hour. */
export function buildYard(yard: Yard, ward: Ward): PointLight[] {
  watchFire(yard);
  well(yard);
  smithy(yard);
  stable(yard);
  training(yard);
  kitchen(yard);
  mews(yard);
  castellansTable(yard);
  banners(yard, ward);
  return lamps(yard);
}

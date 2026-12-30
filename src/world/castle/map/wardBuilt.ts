// What stands in the ward as its map shows it from above, each where data/castle.ts puts it: the lean-to roofs against the
// walls, the traders' stalls, the fires, the well, the kitchen's yard, the orchard's trees and the way back's arch.
import { ARCH, ARCH_FLAGS, ORCHARD, PLACES, STABLE_DEEP } from '../../../data/castle';
import { fromWalls, type Frame, type Spot } from '../../../data/castlePlan';
import { crown, disc, dome, flame, glow, shine, tone } from '../../../ui/minimapPropKit';
import { looseStamp } from '../../../ui/minimapStamps';
import { mulberry } from '../../../util';
import { SMITHY_ROOF } from '../smithy';
import { STABLE_ROOF } from '../stable';
import { boxed, circle, INK, inPlace, lined, outlined, slope, standing, stonesOf, type Ctx, type Metre } from './ink';

/** A lean-to's roof in its own frame: its head against the wall, its eave out in the yard. */
const leanTo = (c: Ctx, metre: Metre, wide: number, deep: number, hex: string, seed: number): void =>
  slope(c, metre, -wide / 2, -0.1, wide / 2, deep, hex, 3, seed);

/** A trader's stall: its counter's goods before it, its awning striped. */
function stall(c: Ctx, metre: Metre, hex: string, seed: number): void {
  const [wide, deep] = [1.75, 1.25], rng = mulberry(seed);
  standing(c, metre, boxed(-wide + 0.1, deep - 0.1, wide - 0.1, deep + 0.65), INK.oak, 0.9);
  for (let x = -wide + 0.4; x < wide - 0.2; x += 0.42) disc(c, x, deep + 0.32, 0.15, tone(['#b4552f', '#c9a24a', '#6f8a3c', '#d9cbb0'][Math.floor(rng() * 4)], 1));
  const awning = boxed(-wide, -deep, wide, deep, 0.12);
  standing(c, metre, awning, INK.linen, 2.4);
  c.save();
  c.clip(awning);
  for (let k = 0; k < 7; k += 2) { c.fillStyle = hex; c.fillRect(-wide + (k * wide * 2) / 7, -deep, (wide * 2) / 7, deep * 2); }
  const fall = c.createLinearGradient(0, -deep, 0, deep);
  fall.addColorStop(0, 'rgba(255,255,255,.2)');
  fall.addColorStop(0.5, 'rgba(0,0,0,0)');
  fall.addColorStop(1, 'rgba(0,0,0,.34)');
  c.fillStyle = fall;
  c.fillRect(-wide, -deep, wide * 2, deep * 2);
  c.restore();
  outlined(c, metre, awning);
}

/** The castellan's awning over her desk: a blue cloth sagging between its four posts, scalloped round and roped to its pegs, the
 *  desk's edge and its papers before it. A plain rectangle with a line across it read as a pool, or a table for a game. */
function deskAwning(c: Ctx, metre: Metre): void {
  const [half, back, front] = [1.95, -1.97, 0.57], lap = 0.17;
  standing(c, metre, boxed(-1.25, 0, 1.25, 1.1, 0.05), INK.oak, 0.8);
  for (const [x, z] of [[-0.7, 0.8], [0.05, 0.84], [0.72, 0.78]] as const) {
    c.fillStyle = INK.linen;
    c.fillRect(x - 0.2, z - 0.13, 0.4, 0.28);
  }
  for (const side of [-1, 1]) for (const [z, peg] of [[back, back - 0.65], [front, front + 0.45]] as const) {
    lined(c, [[side * (half - 0.1), z], [side * (half + 0.6), peg]], Math.max(0.05, 0.8 / metre), '#cdb98a');
    disc(c, side * (half + 0.6), peg, 0.1, INK.oakDark);
  }
  const cloth = new Path2D();
  const scallop = (count: number, at: (share: number) => Spot, out: Spot): void => {
    for (let k = 1; k <= count; k++) {
      const [[midX, midZ], [x, z]] = [at((k - 0.5) / count), at(k / count)];
      cloth.quadraticCurveTo(midX + out[0] * lap * 2, midZ + out[1] * lap * 2, x, z);
    }
  };
  cloth.moveTo(-half, back);
  scallop(7, (share) => [-half + share * half * 2, back], [0, -1]);
  scallop(5, (share) => [half, back + share * (front - back)], [1, 0]);
  scallop(7, (share) => [half - share * half * 2, front], [0, 1]);
  scallop(5, (share) => [-half, front - share * (front - back)], [-1, 0]);
  cloth.closePath();
  standing(c, metre, cloth, INK.blue, 2.4);
  c.save();
  c.clip(cloth);
  // (its sag, dark down the middle and light at its edges, and the seams sewn along it)
  const sag = c.createRadialGradient(0, (back + front) / 2, 0.1, 0, (back + front) / 2, half);
  sag.addColorStop(0, 'rgba(8,16,40,.5)');
  sag.addColorStop(0.7, 'rgba(8,16,40,.08)');
  sag.addColorStop(1, 'rgba(190,212,255,.24)');
  c.fillStyle = sag;
  c.fillRect(-half - lap, back - lap, (half + lap) * 2, front - back + lap * 2);
  for (const x of [-1.3, -0.65, 0, 0.65, 1.3]) lined(c, [[x, back - lap], [x * 0.9, (back + front) / 2], [x, front + lap]], 0.06, 'rgba(216,194,122,.75)');
  c.restore();
  outlined(c, metre, cloth);
  for (const side of [-1, 1]) for (const z of [back + 0.12, front - 0.12]) disc(c, side * (half - 0.15), z, 0.13, '#d8b45a');
}

/** Crates, sacks and casks by a wall. */
function goods(c: Ctx, metre: Metre, spots: readonly Spot[], seed: number): void {
  const rng = mulberry(seed);
  for (const [x, z] of spots) {
    if (rng() < 0.5) {
      standing(c, metre, circle(0.42, x, z), dome(c, INK.oak, 0.42, x, z), 1);
      outlined(c, metre, circle(0.3, x, z), 0.05, INK.oakDark);
    } else {
      standing(c, metre, boxed(x - 0.42, z - 0.36, x + 0.42, z + 0.36), tone(INK.oak, 1.1), 0.8);
      lined(c, [[x - 0.4, z], [x + 0.4, z]], 0.05, INK.oakDark);
    }
  }
}

/** A fire in its ring of stones. */
function fireAt(c: Ctx, metre: Metre, r: number, seed: number): void {
  c.fillStyle = 'rgba(20,14,8,.55)';
  c.fill(circle(r * 1.9));
  standing(c, metre, circle(r * 1.25), INK.stone, 0.6);
  c.fillStyle = '#241a12';
  c.fill(circle(r * 0.95));
  shine(c, r * 2.6, '#ff9a42', 0.5);
  flame(c, r * 0.85, '#ff9a38', mulberry(seed));
}

/** The kitchen's yard: the well, the cauldron and its table, the oven, the herbs, the wagon. */
function kitchenYard(c: Ctx, metre: Metre): void {
  inPlace(c, PLACES.well, () => {
    standing(c, metre, circle(1.15), stonesOf(c, metre, INK.stone, 0.3), 0.9);
    c.fillStyle = '#16262e';
    c.fill(circle(0.72));
    disc(c, 0.12, 0.14, 0.4, tone(INK.water, 0.8));
    slope(c, metre, -1.1, -0.02, 1.1, -0.72, INK.slate, 2.4, 3, 0.8);
    slope(c, metre, -1.1, -0.02, 1.1, 0.24, INK.slate, 0, 4, 1.2);
  });
  inPlace(c, PLACES.cauldron, () => {
    fireAt(c, metre, 0.75, 12);
    disc(c, 0, 0, 0.5, INK.iron);
    disc(c, 0, 0, 0.38, '#9a6a32');
    standing(c, metre, boxed(-1.25, 1.6, 1.25, 2.35), tone(INK.oak, 1.15), 0.9);
    for (const [x, hex] of [[-0.8, '#d9c79a'], [-0.2, '#8a9a4a'], [0.45, '#b4552f']] as const) disc(c, x, 1.98, 0.2, hex);
  });
  // (the beds before the oven: one's corner reaches under its dome)
  inPlace(c, PLACES.herbs, () => {
    for (const x of [-1.5, 0, 1.5]) {
      standing(c, metre, boxed(x - 0.55, -1.7, x + 0.55, 1.7), '#4a3520', 0.3);
      for (let z = -1.4; z < 1.6; z += 0.55) for (const side of [-0.26, 0.26]) disc(c, x + side, z, 0.21, x ? '#6f9440' : '#8a7ab0');
    }
  });
  inPlace(c, PLACES.oven, () => {
    standing(c, metre, circle(1.35), dome(c, '#b98a5e', 1.35), 1.6);
    c.fillStyle = '#2a1810';
    c.fill(boxed(-0.42, 1, 0.42, 1.5));
    glow(c, 0.7, '#ff8a3a', 0.8, 0, 1.2);
    disc(c, 0, -0.5, 0.24, INK.iron);
  });
  inPlace(c, PLACES.stores, () => slope(c, metre, -2.9, 0, 2.9, 2.2, INK.slate, 2.4, 6));
  inPlace(c, PLACES.wagon, () => {
    for (const z of [-1, 1]) for (const x of [-0.98, 0.98]) c.fillStyle = INK.oakDark, c.fill(boxed(x - 0.12, z - 0.5, x + 0.12, z + 0.5));
    standing(c, metre, boxed(-0.85, -1.7, 0.85, 1.7), INK.oak, 1.2);
    for (const [x, z] of [[-0.35, -1], [0.35, -0.3], [-0.3, 0.5]]) standing(c, metre, circle(0.36, x, z), dome(c, '#c9b184', 0.36, x, z), 0.5);
  });
}

/** The way back to the village: its pale flags, the arch across them, its blue glass alight. */
function arch(c: Ctx, metre: Metre): void {
  inPlace(c, ARCH, () => {
    const flags = boxed(-ARCH_FLAGS.half, -ARCH_FLAGS.back, ARCH_FLAGS.half, ARCH_FLAGS.out);
    c.fillStyle = stonesOf(c, metre, INK.paleFlag, 0.6, { seed: 33 });
    c.fill(flags);
    outlined(c, metre, flags, 0.12, INK.kerb);
    shine(c, 2.6, INK.portal, 0.75, 0, 0.5);
    lined(c, [[-1.2, 0], [1.2, 0]], 0.42, '#dcebff');
    for (const x of [-1.35, 1.35]) standing(c, metre, boxed(x - 0.28, -0.34, x + 0.28, 0.34), INK.oak, 2.5);
  });
}

/** Trees of a kind at `spots`: one crown, painted once and laid at each (`of`: what its picture is kept by). */
export function treesOf(c: Ctx, metre: Metre, spots: readonly Spot[], r: number, leaf: string, of: object): void {
  const stamp = looseStamp(of, metre, r * 1.5, (own) => crown(own, r, 1 / metre, mulberry(Math.round(r * 100)), leaf));
  for (const [x, z] of spots) c.drawImage(stamp, x - r * 1.5, z - r * 1.5, r * 3, r * 3);
}

/** All that stands in the ward. */
export function* paintBuilt(c: Ctx, metre: Metre): Generator<void> {
  inPlace(c, PLACES.smithy, () => {
    goods(c, metre, [[-4.2, 1], [-4.3, 2.1], [4.3, 1.1]], 3);
    leanTo(c, metre, SMITHY_ROOF[0], SMITHY_ROOF[1], INK.slate, 11);
    standing(c, metre, boxed(0.6, 1.4, 1.9, 2.6), INK.stone, 2);
    disc(c, 1.25, 2, 0.4, '#1d1512');
    glow(c, 1, '#ff7a2e', 0.9, 1.25, 2);
    // (the anvil out before it)
    standing(c, metre, circle(0.42, -0.6, 5.7), INK.oakDark, 0.6);
    standing(c, metre, boxed(-1.05, 5.55, -0.15, 5.85), INK.iron, 0.9);
  });
  inPlace(c, PLACES.stable, () => {
    leanTo(c, metre, STABLE_ROOF[0], STABLE_ROOF[1], INK.thatch, 12);
    goods(c, metre, [[-5.2, STABLE_DEEP + 0.7], [5.1, STABLE_DEEP + 0.7]], 5);
  });
  inPlace(c, PLACES.barracks, () => leanTo(c, metre, 11, 4.4, INK.slate, 13));
  inPlace(c, PLACES.mews, () => leanTo(c, metre, 3.6, 1.75, INK.slate, 14));
  yield;
  const stalls: readonly (readonly [Frame, string])[] = [[PLACES.provisions, INK.red], [PLACES.dyer, INK.blue], [PLACES.bowyer, '#4f7a4a']];
  stalls.forEach(([frame, hex], k) => inPlace(c, frame, () => stall(c, metre, hex, 50 + k)));
  inPlace(c, PLACES.orders, () => standing(c, metre, boxed(-0.95, -0.2, 0.95, 0.2), INK.oak, 1.8));
  inPlace(c, PLACES.arms, () => {
    standing(c, metre, boxed(-1.4, 0.1, 1.4, 0.55), INK.oak, 1.5);
    for (let x = -1.1; x < 1.2; x += 0.44) lined(c, [[x, -0.05], [x + 0.1, 0.75]], 0.07, '#c4c8cc');
  });
  inPlace(c, PLACES.table, () => deskAwning(c, metre));
  yield;
  kitchenYard(c, metre);
  inPlace(c, PLACES.fire, () => fireAt(c, metre, 1.35, 31));
  inPlace(c, PLACES.range, () => {
    // (the butts at its far end, shot at from the west)
    for (const x of [-2, 0, 2]) {
      standing(c, metre, boxed(x - 0.65, 2.2, x + 0.65, 2.75), INK.thatch, 1.6);
      disc(c, x, 2.46, 0.2, INK.red);
    }
  });
  yield;
  arch(c, metre);
  treesOf(c, metre, ORCHARD.filter(([x, z]) => fromWalls(x, z) > 0), 1.9, '#7a8a3a', ORCHARD);
  yield;
}

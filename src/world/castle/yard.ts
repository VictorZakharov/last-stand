// What stands in Highwarden's two courts (data/castle.ts `PLACES`): on the upper one the watch-fire before the keep, Isolde's
// table, the well, the kitchen's cauldron and herb beds, and Wren's mews; on the lower one Maud's smithy, the stable and the
// recruits' sand with its pells and its rack; the banners and pennants on the walls, and the lamps. Each piece is a node of its own,
// stood round by what's drawn of it (world/solids.ts), so a body walks between them.
import { ARCH, PLACES } from '../../data/castle';
import { COURT, inFrame, KEEP, WALLS } from '../../data/castlePlan';
import { Node, Vec3, type Geometry, type PointLight } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { buildFire } from '../fire';
import { keepApart } from '../rooms';
import { walkedPast } from '../solids';
import { castellansTable } from './castellan';
import { newOutline, sawnOut } from './eased';
import { banner, lampPost } from './fittings';
import { board, fine, framed, frieze, lifted, turned, type Paint } from './joinery';
import { add, at, drum, light, nook, pole, stand, type Yard } from './kit';
import { kitchen } from './kitchenYard';
import type { CastleMats } from './mats';
import { mews } from './mews';
import { slates, SMALL_SLATE } from './roofing';
import { training } from './sand';
import type { Scenery } from './scenery';
import { FORGE, smithy } from './smithy';
import { stable } from './stable';
import { bucket } from './stores';
import { bareX, type Ward } from './ward';
import { bent, logs, vessel } from './wares';

/** the fires' light, and the lamps' (a place has ten lights, two casting: arena.ts' `checkLights`) */
const FIRE_LIGHT = { color: 0xff9a4a, intensity: 26, reach: 13 };
export const LAMP = { color: 0xffb35f, intensity: 7, reach: 7.5 };

/** A sun beaten out of brass: a star of sixteen points about a disc. */
function sun(r: number): Geometry {
  const outline = newOutline();
  for (let k = 0; k <= 32; k++) {
    const angle = (TAU * k) / 32, out = k % 2 ? r : r * 0.68;
    if (k) outline.lineTo(Math.sin(angle) * out, Math.cos(angle) * out);
    else outline.moveTo(0, r * 0.68);
  }
  return sawnOut(outline, 0.012, 1, 0.003);
}

/** The watch-fire: a stepped plinth of dressed stones, a wide iron bowl on four scrolled feet, and the wood for the night. */
function watchFire(yard: Yard): void {
  const { mats, updaters, group } = yard;
  const here = nook(yard, PLACES.fire);
  const node = here.at('watch-fire', 0, 0);
  const eighth = TAU / 8;
  /** a course of an eight-sided step: a block a side, mitred by standing a little into its neighbours */
  const course = (r: number, y: number, high: number, deep: number, joint: number): void => {
    const side = 2 * r * Math.tan(eighth / 2);
    for (let k = 0; k < 8; k++) {
      const face = framed(node, 0, 0, 0, eighth * (k + 0.5));
      const split = joint * side * (k % 2 ? 0.5 : -0.5);
      for (const [from, to] of [[-side / 2 + 0.004, split - 0.004], [split + 0.004, side / 2 - 0.004]]) {
        board(face, to - from, high - 0.006, deep, (from + to) / 2, y + lifted(k, 8), r - deep / 2, mats.trim, { ease: 0.022 });
      }
    }
  };
  course(1.12, 0, 0.12, 0.42, 0.3);
  course(0.98, 0.12, 0.11, 0.42, -0.2);
  course(0.7, 0.23, 0.2, 0.3, 0.3);
  course(0.67, 0.43, 0.2, 0.3, -0.3);
  course(0.75, 0.63, 0.09, 0.4, 0);
  drum(node, 0.62, 0.62, 0.69, 0, 0, 0, mats.stone, 8);
  for (let k = 0; k < 8; k++) {
    frieze(framed(node, 0, 0, 0, eighth * (k + 0.5)), mats, 'braid', 0.5, 0.13, 0, 0.43, 0.701, { material: mats.carvedStone });
  }
  vessel(node, [[0.05, 0.71], [0.3, 0.72], [0.52, 0.76], [0.74, 0.88], [0.87, 1.0], [0.905, 1.085], [0.93, 1.1], [0.925, 1.125], [0.87, 1.12], [0.82, 1.08],
    [0.46, 0.88], [0, 0.86]], 0, 0, 0, mats.iron, 32);
  for (const [r, y] of [[0.62, 0.81], [0.8, 0.935]]) fine(add(node, shapes.torus(r, 0.012, 5, 40).rotateX(Math.PI / 2), mats.iron, 0, y, 0));
  for (let k = 0; k < 4; k++) {
    const angle = (TAU * k) / 4 + Math.PI / 4;
    const on = (r: number, y: number): Vec3 => new Vec3(Math.cos(angle) * r, y, Math.sin(angle) * r);
    bent(node, [on(0.98, 1.32), on(0.9, 1.3), on(0.87, 1.18), on(0.96, 1.02), on(0.97, 0.8), on(0.82, 0.62), on(0.8, 0.44), on(0.89, 0.33), on(0.94, 0.262),
      on(0.88, 0.25)], 0.026, mats.iron, 22, 7);
    fine(add(node, shapes.sphere(0.042, 9, 7), mats.gold, on(0.99, 1.325).x, 1.325, on(0.99, 1.325).z));
    fine(add(framed(node, on(0.94, 1.0).x, 1.0, on(0.94, 1.0).z, -angle), shapes.torus(0.05, 0.012, 5, 12), mats.iron, 0, 0, 0));
  }
  // The watch fire has been kept since the nine left. One riveted sun for each of them.
  const beaten = sun(0.088);
  for (let k = 0; k < 9; k++) {
    const angle = (TAU * k) / 9;
    const face = framed(node, Math.sin(angle) * 0.886, 1.02, Math.cos(angle) * 0.886, angle);
    face.rotation.order = 'YXZ';
    face.rotation.x = 0.32;
    fine(add(face, beaten, mats.gold));
    fine(add(face, shapes.sphere(0.034, 9, 6).scale(1, 1, 0.5), mats.gold, 0, 0, 0.012));
    fine(add(face, shapes.torus(0.046, 0.005, 5, 14), mats.iron, 0, 0, 0.008));
  }
  fine(add(node, shapes.torus(0.93, 0.017, 6, 44).rotateX(Math.PI / 2), mats.gold, 0, 1.113, 0));
  stand(yard, node, { h: 1.3, one: true });
  buildFire(group, {
    at: here.spot(0, 0.98, 0), radius: 0.62, height: 1.7, dish: 0.1, light: here.light(FIRE_LIGHT, 0, 2.5, 0.3, true),
    intensity: FIRE_LIGHT.intensity, smoke: 1.6, smokeColour: 0x5a544e, embers: 6,
    bowl: [[-0.3, 0.1], [0, 0.8], [0.12, 0.9]],
  }, updaters);
  const wood = [4.7, 3.3, 0.94] as const;
  const stack = here.at('firewood', ...wood);
  woodpile(stack, mats);
  stand(yard, stack);
  const stump = here.at('chopping block', ...wood);
  choppingBlock(stump, mats);
  stand(yard, stump, { one: true });
  // (what's just been split, still on the ground: stepped over)
  const fallen = here.at('split logs', ...wood);
  splits(fallen, mats);
  walkedPast(fallen);
}

/** The night's wood stacked between stakes. */
export function woodpile(node: Node, mats: CastleMats): void {
  const wood = framed(node, 0, 0.08, -0.36);
  logs(wood, mats, 1.45, 5);
  for (const z of [-0.2, 0.18]) board(node, 1.6, 0.08, 0.09, 0, 0, z, mats.timber);
  for (const side of [-1, 1]) for (const z of [-0.2, 0.18]) pole(node, new Vec3(side * 0.8, 0, z), new Vec3(side * 0.84, 0.98, z), 0.032, mats.timber, 7);
}

/** The stump it's split on, the axe left in it, chips about it. */
function choppingBlock(node: Node, mats: CastleMats): void {
  const block = framed(node, 0.35, 0, 0.92);
  vessel(block, [[0, 0], [0.3, 0], [0.285, 0.05], [0.262, 0.2], [0.265, 0.42], [0.25, 0.45]], 0, 0, 0, mats.bark, 14);
  fine(add(block, shapes.circle(0.252, 14).rotateX(-Math.PI / 2), mats.planks, 0, 0.451, 0));
  const axe = framed(block, 0.03, 0.45, 0.02, 0.6);
  axe.rotation.order = 'YXZ';
  axe.rotation.z = 0.62;
  const head = newOutline();
  head.moveTo(-0.03, 0.12);
  head.lineTo(0.03, 0.12);
  head.quadraticCurveTo(0.03, 0.05, 0.075, -0.03);
  head.quadraticCurveTo(0, -0.055, -0.075, -0.03);
  head.quadraticCurveTo(-0.03, 0.05, -0.03, 0.12);
  add(axe, sawnOut(head, 0.024, 5, 0.006), mats.steel);
  bent(axe, [new Vec3(0, 0.09, -0.05), new Vec3(0, 0.085, 0.2), new Vec3(0, 0.115, 0.42), new Vec3(0, 0.09, 0.62)], 0.015, mats.planks, 9, 7);
  for (let k = 0; k < 9; k++) {
    const angle = k * 2.4 + 0.5, r = 0.34 + (k % 4) * 0.07;
    const chip = fine(board(block, 0.09, 0.014, 0.03, Math.cos(angle) * r, 0.008 + (k % 3) * 0.004, Math.sin(angle) * r, mats.planks, { ease: 0 }));
    chip.rotation.y = k * 1.3;
  }
}

/** Three logs just split, lying round the stump. */
function splits(node: Node, mats: CastleMats): void {
  for (const [px, pz, turn] of [[-0.35, 0.78, 0.4], [-0.2, 1.05, 1.5], [0.85, 0.75, -0.6]]) {
    const split = framed(node, px, 0.07 + Math.abs(turn) * 0.004, pz, turn);
    fine(add(split, shapes.cylinder(0.085, 0.085, 0.5, 6, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), mats.bark));
    fine(board(split, 0.165, 0.008, 0.494, 0, -0.001, 0, mats.planks, { ease: 0 }));
  }
}

/** The well: its ring of dressed stones under a coping, its water, a windlass under a slated gable, its bucket on the rope. */
function well(yard: Yard): void {
  const { mats } = yard;
  const here = nook(yard, PLACES.well);
  const node = here.at('well', 0, 0);
  const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
  const rng = mulberry(77);
  const stones = 13;
  for (let row = 0; row < 3; row++) {
    for (let k = 0; k < stones; k++) {
      const face = framed(node, 0, 0, 0, (TAU * (k + row * 0.5)) / stones);
      board(face, 0.462 - rng() * 0.012, 0.256, 0.27, 0, row * 0.264 + lifted(k, stones), 0.86 + rng() * 0.018, mats.trim, { ease: 0.03 });
    }
  }
  vessel(node, [[0.75, 0], [0.75, 0.8]], 0, 0, 0, mats.dark, 26);
  for (let k = 0; k < 11; k++) board(framed(node, 0, 0, 0, (TAU * k) / 11), 0.57, 0.1, 0.4, 0, 0.79 + lifted(k, 11), 0.85, mats.trim, { ease: 0.03 });
  add(node, shapes.circle(0.75, 26).rotateX(-Math.PI / 2), mats.pool, 0, 0.5, 0);
  // --- the windlass, its rope wound on it ---
  for (const s of [-1, 1]) {
    board(node, 0.15, 1.42, 0.14, 0, 0.88, s * 1.0, mats.timber, { ease: 0.016 });
    board(node, 0.36, 0.09, 0.17, 0, 0.885, s * 1.0, mats.timber, { ease: 0.012 });
    for (const y of [0.98, 1.4, 2.1]) board(node, 0.164, 0.05, 0.154, 0, y, s * 1.0, mats.iron, { ease: 0.005 });
    for (const x of [-1, 1]) bent(node, [V(x * 0.06, 1.72, s), V(x * 0.16, 1.98, s), V(x * 0.52, 2.16, s)], 0.034, mats.timber, 6, 7);
    board(node, 1.16, 0.1, 0.1, 0, 2.12, s, mats.timber, { ease: 0.012 });
  }
  const spun = (outline: [number, number][], material: Paint, sides: number): void => {
    vessel(node, outline, 0, 1.5, 0, material, sides).rotation.x = Math.PI / 2;
  };
  spun([[0, -1.03], [0.04, -1.03], [0.04, -0.9], [0.1, -0.88], [0.11, -0.83], [0.088, -0.78], [0.088, 0.78], [0.11, 0.83], [0.1, 0.88], [0.04, 0.9],
    [0.04, 1.03], [0, 1.03]], mats.planks, 14);
  const rope: [number, number][] = [[0.086, -0.29]];
  for (let k = 0; k < 20; k++) for (const [r, on] of [[0.092, 0], [0.106, 0.006], [0.112, 0.014], [0.106, 0.022]]) rope.push([r, -0.285 + k * 0.028 + on]);
  rope.push([0.086, 0.29]);
  spun(rope, mats.sack, 12);
  pole(node, V(0, 1.5, 1.0), V(0, 1.5, 1.2), 0.022, mats.iron, 8);
  bent(node, [V(0, 1.5, 1.2), V(0.14, 1.43, 1.22), V(0.26, 1.34, 1.2)], 0.02, mats.iron, 6, 7);
  const grip = turned(node, 'short', 0.034, 0.21, 0.26, 1.34, 1.2, mats.planks, 9);
  grip.rotation.x = Math.PI / 2;
  // (made fast round its bail)
  pole(node, V(0.1, 1.035, 0), V(0.1, 1.5, 0), 0.013, mats.sack, 6);
  fine(add(node, shapes.torus(0.026, 0.011, 6, 12), mats.sack, 0.1, 1.017, 0)).rotation.y = Math.PI / 2;
  for (const k of [0, 1]) fine(add(node, shapes.torus(0.015, 0.009, 5, 10).rotateX(Math.PI / 2), mats.sack, 0.1, 1.056 + k * 0.016, 0));
  bucket(node, mats, 0.1, 0.62, 0);
  // --- its roof ---
  const pitch = 0.66;
  const ridge = 2.72;
  for (const s of [-1, 1]) {
    // (turned about, then tipped in its own frame: a node each)
    const slope = framed(framed(node, 0, ridge, 0, (s * Math.PI) / 2), 0, 0, 0);
    slope.rotation.x = pitch;
    for (const x of [-1.12, -0.37, 0.37, 1.12]) board(slope, 0.07, 0.09, 0.94, x + 0.002, -0.11, 0.48, mats.timber);
    board(slope, 2.6, 0.024, 0.96, 0, -0.022, 0.48, mats.boards, { ease: 0 });
    slates(slope, mats, 2.66, 1.0, 44 + s, SMALL_SLATE);
    for (const end of [-1, 1]) board(slope, 0.035, 0.153, 1.0, end * 1.32 + 0.002, -0.12, 0.49, mats.timber);
  }
  for (let k = 0; k < 7; k++) {
    const cap = add(node, shapes.cylinder(0.075 + (k & 1) * 0.004, 0.075 + (k & 1) * 0.004, 0.4, 7, 1, false, 0,
      Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), mats.lead, 0, ridge + 0.018, (k - 3) * 0.385);
    cap.rotation.z = -Math.PI / 2;
  }
  for (const s of [-1, 1]) turned(node, 'finial', 0.06, 0.24, 0, ridge + 0.03, s * 1.3, mats.gold, 10);
  stand(yard, node, { h: 1.0, one: true });
  // (the ground about it, flagged and worn)
  const flags = here.at('well apron', 0, 0, 0.1);
  for (let k = 0; k < 15; k++) board(framed(flags, 0, 0, 0, (TAU * k) / 15), 0.5 - rng() * 0.05, 0.03, 0.5 + rng() * 0.12, 0, -0.016 - rng() * 0.004, 1.3,
    mats.stone, { ease: 0.012 });
  walkedPast(flags);
}

/** the stretches a banner hangs on, inside: how far along, and how long it is (m) */
const HUNG: readonly (readonly [nth: number, share: number, long: number])[] = [[7, 0.5, 2.3], [9, 0.3, 2.3], [4, 0.8, 1.9],
  [8, 0.3, 2.3], [0, 0.35, 2.3], [1, 0.4, 2.3]];
/** the ring's open towers a pennant flies from, and the keep's turrets that have one (which side of its middle, x and z) */
const FLOWN = [0, 3, 5, 8], KEEP_FLOWN = [[-1, 1], [1, -1]] as const;

/** A pennant on a pole `high`, its foot at (x, y, z) of `parent`, turning in the wind. */
function pennant(parent: Node, { mats, updaters }: Yard, x: number, y: number, z: number, high: number): void {
  pole(parent, new Vec3(x, y, z), new Vec3(x, y + high, z), 0.045, mats.timber, 8);
  fine(add(parent, shapes.sphere(0.09, 10, 8), mats.gold, x, y + high + 0.05, z));
  const flown = new Node();
  flown.position.set(x, y + high - 0.42, z);
  parent.add(flown);
  const cloth = shapes.plane(1.7, 0.7, 12, 2).translate(0.86, 0, 0);
  const { position } = cloth.attributes;
  for (let i = 0; i < position.count; i++) {
    const along = position.getX(i) / 1.7;
    position.setY(i, position.getY(i) * (1 - along * 0.85));
    position.setZ(i, Math.sin(along * 7) * 0.12 * along);
  }
  cloth.computeVertexNormals();
  add(flown, cloth, mats.blue);
  keepApart(flown);
  updaters.push((_dt, t) => { flown.rotation.y = 0.5 + 0.35 * Math.sin(t * 1.3 + x) + 0.14 * Math.sin(t * 3.1 + x * 2); });
}

/** The banners on the walls, and the pennants on the towers and the keep's turrets. */
function banners(yard: Yard, ward: Ward): void {
  const { mats, updaters } = yard;
  // (between two buttresses: hung before one, it went into its cap as it stirred)
  for (const [nth, share, long] of HUNG) banner(ward.stretches[nth].node, bareX(nth, share), WALLS.walk - 0.85, 0.24, 1.0, long, mats, updaters);
  for (const nth of FLOWN) {
    const tower = ward.cuts.find(({ name }) => name === `castle tower ${nth}`)!.node;
    pennant(tower, yard, Math.sin(nth) * 1.4, WALLS.top, Math.cos(nth) * 1.4, 4.2);
  }
  for (const [x, z] of KEEP_FLOWN) pennant(ward.keep, yard, x * KEEP.turret.x, COURT + KEEP.floor + KEEP.roof + 1.4, z * KEEP.turret.z, 5.2);
}

/** where the ward's lamps stand: two at the foot of the keep's steps, two on the way in from the gate, one beside the arch's
 *  path and one on the way to the kitchens */
const POSTS = [[-4.9, -10.2], [4.9, -10.2], [4.2, 18.2], [-1.6, 4.2], inFrame(ARCH, -1.95, 2.9), [-15.2, -9.2]] as const;

function lamps(yard: Yard): PointLight[] {
  const { mats, obstacles, floorAt } = yard;
  return POSTS.map(([x, z]) => {
    const node = at(yard, 'ward lamp', x, z);
    lampPost(node, mats);
    obstacles.push({ x, z, r: 0.18, h: 2.4 });
    walkedPast(node);
    return light(yard, LAMP, x + 0.4, (floorAt?.(x, z) ?? 0) + 1.5, z + 0.45);
  });
}

/** The independent yard furnishings, while the ring is being raised. */
export function* furnishYard(yard: Yard, scenery?: Scenery): Generator<void | PromiseLike<unknown>> {
  watchFire(yard);
  yield;
  well(yard);
  yield;
  const { group, mats, updaters } = yard;
  const court = scenery && (yield* scenery('court', group, mats));
  if (court) yard.obstacles.push(...court.obstacles);
  else {
    smithy(yard);
    yield;
    stable(yard);
    yield;
    training(yard);
  }
  // Keep the live light and smoke on the page, in the original updater order.
  const here = nook(yard, PLACES.smithy);
  const { left, out } = FORGE;
  const FORGE_LIGHT = { color: 0xff7a30, intensity: 12, reach: 6.5 };
  buildFire(group, {
    at: here.spot(left, 0.95, out + 0.2), radius: 0.42, height: 0.6, dish: 0.05, clearance: 0.95,
    light: here.light(FORGE_LIGHT, left - 0.95, 1.5, out + 1.3, true), intensity: FORGE_LIGHT.intensity, smoke: 0.4,
    smokeColour: 0x3a3634, embers: 2.5, glow: 0.8,
  }, updaters);
  yield;
  kitchen(yard);
  yield;
  const birds = scenery && (yield* scenery('mews', group, mats));
  if (birds) yard.obstacles.push(...birds.obstacles);
  else mews(yard);
  yield;
  castellansTable(yard);
  yield;
}

/** Banners need the wall nodes. The lamps follow them as in the studio. */
export function* lightYard(yard: Yard, ward: Ward): Generator<void, PointLight[], undefined> {
  banners(yard, ward);
  yield;
  return lamps(yard);
}

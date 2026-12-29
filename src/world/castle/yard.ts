// What stands in Highwarden's two courts (data/castle.ts `PLACES`): on the upper one the watch-fire before the keep, Isolde's
// table, the well, the kitchen's cauldron and herb beds, and Wren's mews; on the lower one Maud's smithy, the stable and the
// recruits' sand with its pells and its rack; the banners and pennants on the walls, and the lamps. Each piece is a node of its own,
// stood round by what's drawn of it (world/solids.ts), so a body walks between them.
import { ARCH, PLACES } from '../../data/castle';
import { COURT, inFrame, KEEP, WALLS } from '../../data/castlePlan';
import { OPEN_TOPS, topOver } from '../../data/castleRoof';
import { Node, Vec3, type PointLight } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { buildFire } from '../fire';
import { keepApart } from '../rooms';
import { walkedPast } from '../solids';
import { tableSteps } from './castellan';
import { banner, lampPost } from './fittings';
import { fine } from './joinery';
import { add, at, drum, light, nook, pole, type Yard } from './kit';
import { kitchen } from './kitchenYard';
import { kitchenStores } from './kitchenStores';
import { mews } from './mews';
import { training } from './sand';
import type { Scenery } from './scenery';
import { FORGE, smithy } from './smithy';
import { stable } from './stable';
import { bareX, type Ward } from './ward';
import { watchFire, well } from './courtFixtures';

/** the fires' light, and the lamps' (a place has ten lights, two casting: arena.ts' `checkLights`) */
const FIRE_LIGHT = { color: 0xff9a4a, intensity: 26, reach: 13 };
export const LAMP = { color: 0xffb35f, intensity: 7, reach: 7.5 };

/** the stretches a banner hangs on, inside: how far along, and how long it is (m) */
const HUNG: readonly (readonly [nth: number, share: number, long: number])[] = [[7, 0.5, 2.3], [9, 0.3, 2.3], [4, 0.8, 1.9],
  [8, 0.3, 2.3], [0, 0.35, 2.3], [1, 0.4, 2.3]];
/** the ring's open towers a pennant flies from (the keep's open turrets have one each) */
const FLOWN = [0, 3, 5, 8];

/** A pennant on a pole `high`, its foot at (x, y, z) of `parent`, turning in the wind. */
function pennant(parent: Node, { mats, updaters }: Yard, x: number, y: number, z: number, high: number): void {
  pole(parent, new Vec3(x, y, z), new Vec3(x, y + high, z), 0.045, mats.timber, 8);
  // (the stone it's stepped in, and its iron collar)
  drum(parent, 0.12, 0.16, 0.18, x, y, z, mats.trim, 12);
  fine(drum(parent, 0.065, 0.065, 0.09, x, y + 0.17, z, mats.iron, 10));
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
  for (const top of OPEN_TOPS) {
    const { turret: { x, z }, floor, roof } = KEEP;
    pennant(ward.keep, yard, top.sx * (x - 0.5), COURT + floor + roof + topOver(top), top.sz * (z + 2.25), 5.2);
  }
}

/** where the ward's lamps stand: two at the foot of the keep's steps, two on the way in from the gate, one beside the arch's
 *  path and one on the way to the kitchens */
export const POSTS = [[-4.9, -10.2], [4.9, -10.2], [4.2, 18.2], [-1.6, 4.2], inFrame(ARCH, -1.95, 2.9), [-15.2, -9.2]] as const;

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
  const { group, mats, updaters } = yard;
  const court = scenery && (yield* scenery('court', group, mats));
  if (court) yard.obstacles.push(...court.obstacles);
  else {
    watchFire(yard);
    yield;
    well(yard);
    yield;
    smithy(yard);
    yield;
    stable(yard);
    yield;
    training(yard);
  }
  // Keep the live light and smoke on the page, in the original updater order.
  const blaze = nook(yard, PLACES.fire);
  buildFire(group, {
    at: blaze.spot(0, 0.98, 0), radius: 0.62, height: 1.7, dish: 0.1, light: blaze.light(FIRE_LIGHT, 0, 2.5, 0.3, true),
    intensity: FIRE_LIGHT.intensity, smoke: 1.6, smokeColour: 0x5a544e, embers: 6,
    bowl: [[-0.3, 0.1], [0, 0.8], [0.12, 0.9]],
  }, updaters);
  yield;
  const here = nook(yard, PLACES.smithy);
  const { left, out } = FORGE;
  const FORGE_LIGHT = { color: 0xff7a30, intensity: 12, reach: 6.5 };
  buildFire(group, {
    at: here.spot(left, 0.95, out + 0.2), radius: 0.42, height: 0.6, dish: 0.05, clearance: 0.95,
    light: here.light(FORGE_LIGHT, left - 0.95, 1.5, out + 1.3, true), intensity: FORGE_LIGHT.intensity, smoke: 0.4,
    smokeColour: 0x3a3634, embers: 2.5, glow: 0.8,
  }, updaters);
  yield;
  yield* kitchen(yard);
  yield;
  const birds = scenery && (yield* scenery('mews', group, mats));
  if (birds) yard.obstacles.push(...birds.obstacles);
  else {
    yield* kitchenStores(yard);
    yield;
    mews(yard);
  }
  yield;
  yield* tableSteps(yard);
  yield;
}

/** Banners need the wall nodes. The lamps follow them as in the studio. */
export function* lightYard(yard: Yard, ward: Ward): Generator<void, PointLight[], undefined> {
  banners(yard, ward);
  yield;
  return lamps(yard);
}

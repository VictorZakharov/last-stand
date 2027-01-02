// The smith's own walk to Odo's shop as the donkey's led there (world/smithTrip.ts): about it and round it, at his own
// pace, never at a place held to it (from Kenneth: "he can walk around the other side ... slow down speed up a bit ...
// They are walking like robots together"). A stretch at a time: behind the cart with an eye on the crate, up its off
// side, on ahead, stood a moment to look about and caught up again. He comes to its tail as it stops, where he's needed.
import { Vec3 } from '../engine/api/index.ts';
import { TUGS } from '../entities/models/donkeyTack';
import { clamp } from '../util';
import { CART } from './donkeyCart';
import type { Work } from './errands';
import type { SmithLife } from './smithLife';
import type { Man, SwordPickup } from './swordPickup';

type Seen = 'crate' | 'odo' | 'donkey' | 'fountain' | 'houses';
/** a stretch of it: till this share of the way, where he'd be by the donkey's way (m ahead of its saddle, m to its left),
 *  what he looks at, and how long he stands first where he is (s) */
interface Stretch { till: number; ahead: number; aside: number; looks?: Seen; stands?: number }

/** behind the cart's tail, where he sets to work on it as it stops */
const TAIL = { ahead: CART.tail - TUGS.z - 0.62, aside: 0 };
/** his ways there, a different one each time (on the donkey's off side no further than 1.3 m: lamps stand by the road) */
const WAYS: readonly (readonly Stretch[])[] = [
  [
    { till: 0.12, ahead: -3.2, aside: 0.3, looks: 'crate' }, { till: 0.34, ahead: -0.9, aside: -1.28 }, { till: 0.5, ahead: 1.9, aside: -1.2, looks: 'fountain' },
    { till: 0.7, ahead: -1.4, aside: -1.3, looks: 'fountain', stands: 3.2 }, { till: 0.86, ahead: -3.5, aside: -0.5, looks: 'crate' }, { till: 1, ...TAIL },
  ],
  [
    { till: 0.3, ahead: 0.6, aside: -1.25, looks: 'donkey' }, { till: 0.46, ahead: 3.3, aside: -0.9, looks: 'houses' }, { till: 0.62, ahead: 0.9, aside: -1.3, looks: 'odo', stands: 2 },
    // Fall behind before the shop lane doubles back. The axle cuts across the inside of this bend.
    { till: 0.86, ahead: -4.4, aside: -0.5, looks: 'fountain' }, { till: 1, ...TAIL, looks: 'crate' },
  ],
  [
    { till: 0.2, ahead: -3.4, aside: -0.4, looks: 'houses' }, { till: 0.42, ahead: -1.6, aside: 1.45, looks: 'crate' }, { till: 0.6, ahead: -0.3, aside: 1.5, looks: 'odo' },
    { till: 0.74, ahead: -3.3, aside: 0.5, looks: 'houses', stands: 2.6 }, { till: 0.88, ahead: -2.0, aside: -1.3, looks: 'donkey' }, { till: 1, ...TAIL },
  ],
];
/** how fast the place he's making for shifts by the cart (m/s along it, across it), and how fast he goes at most (m/s) */
const SHIFTS = { along: 0.55, across: 0.6 }, HURRIES = 1.6;
/** the cart and the donkey: how far either side of them he keeps (m) while he's between these of the saddle (m) */
const CLEAR = { side: 1.12, from: CART.tail - TUGS.z - 0.3, to: 1.7 };

/** Invert team.track at the end of a pause. On a bend the saddle's new heading can put the stationary
 *  smith on the opposite side of its tangent, even though he never crossed the road. */
function byRoad(team: SwordPickup['team'], x: number, z: number, ahead: number) {
  let closest = Infinity, along = ahead, across = 0;
  for (let i = -24; i <= 24; i++) {
    const at = ahead + i * 0.2, p = team.track(at, 0);
    const dx = x - p.x, dz = z - p.z, d = dx * dx + dz * dz;
    if (d >= closest) continue;
    closest = d;
    along = at;
    across = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw);
  }
  return { ahead: along, aside: across };
}

/** Till `done`, the `nth` of his ways there. */
export function* strolls(man: Man & { life: SmithLife }, pickup: SwordPickup, nth: number, done: () => boolean): Work {
  const { life } = man, { team } = pickup, way = WAYS[nth % WAYS.length], at = team.relative(life.stands.x, life.stands.z);
  let k = -1, stood = 0, ahead = at.ahead, aside = at.aside, t = 0;
  life.keepsNew();
  const eyes: Record<Seen, () => Vec3> = {
    crate: () => pickup.box.point(0, 0.3, 0), donkey: () => team.spot(0, 1.5).clone().setY(1.35),
    odo: () => { const p = team.track(1.0, 0.62); return new Vec3(p.x, 1.6, p.z); }, fountain: () => new Vec3(0, 1.6, 0), houses: () => new Vec3(-9, 2.6, 21.9),
  };
  while (!done()) {
    const dt: number = yield;
    t += dt;
    const next = way.findIndex((s) => team.share < s.till), now = next < 0 ? way.length - 1 : next, stretch = way[now];
    if (now !== k) { k = now; stood = stretch.stands ?? 0; t = 0; }
    // (a look at it for a while, his eyes on his way between)
    const seen = stretch.looks && t > 0.8 && t % 7.5 < 3.6 ? pickup.seen(man, eyes[stretch.looks]()) : null;
    life.look = seen;
    life.settle(stood > 0 ? 0.01 : 0.05, 0, 0.012);
    if (stood > 0) {
      // (stood by the way, turned to what he's looking at, till it's gone on past him)
      stood -= dt;
      life.turnTo(seen ? Math.atan2(seen.x - life.at.x, seen.z - life.at.z) : life.at.yaw);
      if (stood <= 0) ({ ahead, aside } = byRoad(team, life.stands.x, life.stands.z, ahead));
      life.keepsNew();
      continue;
    }
    // (out from its side before he goes along it, and round behind the cart from one side to the other: never through it)
    const { from, to, side } = CLEAR, off = Math.sign(aside) || 1, out = Math.max(side, Math.abs(stretch.aside)), wide = Math.abs(aside) > side - 0.03;
    const beside = ahead > from && ahead < to, going = stretch.ahead > from && stretch.ahead < to, crosses = stretch.ahead > from && stretch.aside * off < 0;
    const along = crosses ? from - 0.25 : going && !beside && !wide ? ahead : stretch.ahead;
    const across = beside ? off * out : going ? Math.sign(stretch.aside) * out : stretch.aside;
    ahead += clamp(along - ahead, -SHIFTS.along * dt, SHIFTS.along * dt);
    aside += clamp(across - aside, -SHIFTS.across * dt, SHIFTS.across * dt);
    const p = team.track(ahead, aside);
    life.keepsUp(pickup.mark(man, p), HURRIES);
  }
  life.look = null;
}

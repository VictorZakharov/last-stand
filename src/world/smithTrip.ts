// The men carry the order by its ropes along the lane. At the door they set it down and
// switch to the ends to fit through in single file. The smith walks back for the next crate.
import { CARRIED_IN, GOODBYE, ODO_COMES, OUT_AGAIN, TRESTLES } from '../data/swordPickup';
import { byEnds, byRopes, takesEnd, takesRope } from './crateCarry';
import type { Spot } from './donkeyTeam';
import type { Work } from './errands';
import { shutsDoor } from './shopDoorway';
import { byShop, inShop } from './shopWay';
import type { SmithLife } from './smithLife';
import { nextCrate } from './smithPacks';
import type { Man, SwordPickup } from './swordPickup';
import { farewell } from './swordTalk';

const at = ({ x, z }: { x: number; z: number }): Spot => [x, z];
/** where the crate's set down before the door (m) */
const BEFORE = 1.98;

export function* smithTrip(man: Man & { life: SmithLife }, life: SmithLife, pickup: SwordPickup): Work {
  const there = (p: { x: number; z: number; yaw: number }) => pickup.mark(man, p), by = (p: { x: number; z: number }): Spot => pickup.spot(man, at(p));
  const { box } = pickup, front = byShop(0, BEFORE);
  life.doing = 'carry';
  // Clear the trestles before turning, pass the parked team on the left, then join Odo's approach.
  const way: Spot[] = [[11.85, -17.25], [11.1, -15.6], [11.06, -13.3], [11.5, -11.75],
    ...ODO_COMES.slice(1, -1).reverse(), at(byShop(0, 3.3)), at(front)];
  pickup.moves(byRopes(pickup, box, 'street', way));
  yield* takesRope(man, 'smith', pickup, box, 'street', 1);
  pickup.trips++;
  pickup.say('at the shop');
  pickup.moves(byEnds(pickup, box, 'in', [at(front), at(byShop(0, 1.2)), at(byShop(0, 0)),
    ...CARRIED_IN.map(([x, z]) => at(inShop(x, z)))], 1));
  yield* takesEnd(man, 'smith', pickup, box, 'in', -1);

  // goodbye, and out by himself
  life.doing = 'goodbye';
  yield* life.walk(there(inShop(GOODBYE.smith.x, GOODBYE.smith.z, GOODBYE.smith.yaw)));
  pickup.say('smith is by');
  yield* farewell(man, 'smith', pickup);
  life.doing = 'leave';
  yield* life.walk({ ...there(byShop(0, 1.9)), yaw: there(byShop(0, 0)).yaw }, ...OUT_AGAIN.map(([x, z]) => by(inShop(x, z))), by(byShop(0, 0.3)));
  yield* shutsDoor(man, pickup);
  life.doing = 'walk';
  yield* life.walk(there({ x: 14, z: -14.6, yaw: -2.6 }), ...ODO_COMES.slice(1).map(p => pickup.spot(man, p)));
  yield* nextCrate(man, life, pickup, { ...TRESTLES });
}

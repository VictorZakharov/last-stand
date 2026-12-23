// The smith's way to Odo's shop with the swords and home again (from Kenneth: "have the blacksmith walk with Odo to his
// shop, then say bye, and then take donkey back"), after smithPacks.ts: beside Odo as he leads the donkey, the crate off
// the cart and in at the door between them, a goodbye in the shop, and the donkey led home and tied up; then the next
// crate put on its trestles. In the forge's frame.
import { CARRIED_IN, GOODBYE, OUT_AGAIN, TRESTLES } from '../data/swordPickup';
import { tailboard } from './cartTailboard';
import { byEnds, byRopes, takesEnd, takesRope } from './crateCarry';
import type { Spot } from './donkeyTeam';
import type { Work } from './errands';
import { keepsBy, leadsDonkey } from './leadsDonkey';
import { shutsDoor } from './shopDoorway';
import { byShop, groundThere, inShop } from './shopWay';
import type { SmithLife } from './smithLife';
import { nextCrate } from './smithPacks';
import type { Man, SwordPickup } from './swordPickup';
import { farewell } from './swordTalk';

const at = ({ x, z }: { x: number; z: number }): Spot => [x, z];
/** where he walks by the donkey, off Odo's outer side (its frame, m); and where the crate's set down before the door */
const WALKS = { x: 1.38, z: 0.86 }, BEFORE = 1.98;

export function* smithTrip(man: Man & { life: SmithLife }, life: SmithLife, pickup: SwordPickup): Work {
  const { team } = pickup, there = (p: { x: number; z: number; yaw: number }) => pickup.mark(man, p), by = (p: { x: number; z: number }): Spot => pickup.spot(man, at(p));
  // out of Odo's way, and his eyes on it till it's in
  life.doing = 'watch';
  const aside = pickup.byTail(1.3, 0.35, -Math.PI / 2 - 0.35);
  yield* life.walk(there(aside));
  yield* pickup.wait(life, 'crate is on', () => { life.look = pickup.seen(man, pickup.box.point(0, 0.3, 0)); life.settle(0.03, 0, 0.008); });
  yield* life.act(0.7, (s) => { life.settle(0.02, 0, 0.008); life.nod = 0.16 * Math.sin(Math.min(1, s * 1.4) * Math.PI); });
  life.nod = 0;
  life.look = null;
  yield* life.walk(there(pickup.byDonkey(WALKS.x, WALKS.z)), by(pickup.byDonkey(1.5, -0.6)));
  yield* pickup.wait(life, 'off');
  life.doing = 'walk';
  yield* pickup.wait(life, 'at the shop', (t) => {
    keepsBy(man, pickup, WALKS.x, WALKS.z);
    // (a look over at Odo now and then, as he says something)
    const [odo, talks] = [pickup.byDonkey(0.62, 1.05), t % 9];
    life.look = talks > 2 && talks < 5.2 ? pickup.seen(man, team.spot(0, 0).clone().set(odo.x, 1.6, odo.z)) : null;
    life.nod = talks > 4 && talks < 4.8 ? 0.12 * Math.sin((talks - 4) / 0.8 * Math.PI) : 0;
    life.settle(0.05, 0, 0.012);
  });
  life.nod = 0;
  life.look = null;

  // the crate off the cart while Odo sees to his door, over before it and in
  life.doing = 'unload';
  const { box } = pickup;
  yield* life.walk(there(pickup.byTail(0, 1.05)), by(pickup.byDonkey(1.3, -1.5)), by(pickup.byTail(0.75, 0.9)));
  yield* tailboard(man, pickup, true);
  yield* pickup.pushes(man, true);
  pickup.say('crate is drawn out');
  const front = byShop(0, BEFORE);
  pickup.moves(byRopes(pickup, box, 'off', { ...front, y: groundThere(front.x, front.z) }, true, () => { box.on = 'floor'; }));
  yield* life.walk(there(box.beside(-1, 0.06, true)), by(box.point(0, 0, -1.15)), by(box.point(-0.75, 0, -0.75)));
  yield* takesRope(man, 'smith', pickup, box, 'off', -1, true);
  life.doing = 'carry';
  pickup.moves(byEnds(pickup, box, 'in', [at(front), at(byShop(0, 1.2)), at(byShop(0, 0)), ...CARRIED_IN.map(([x, z]) => at(inShop(x, z)))], -1));
  yield* takesEnd(man, 'smith', pickup, box, 'in', 1);

  // goodbye, and out by himself
  life.doing = 'goodbye';
  yield* life.walk(there(inShop(GOODBYE.smith.x, GOODBYE.smith.z, GOODBYE.smith.yaw)));
  pickup.say('smith is by');
  yield* farewell(man, 'smith', pickup);
  life.doing = 'leave';
  yield* life.walk({ ...there(byShop(0, 1.9)), yaw: there(byShop(0, 0)).yaw }, ...OUT_AGAIN.map(([x, z]) => by(inShop(x, z))), by(byShop(0, 0.3)));
  yield* shutsDoor(man, pickup);
  yield* life.walk(there(pickup.byTail(0, 1.15)), by(byShop(-0.35, 1.75)));
  yield* tailboard(man, pickup, false);

  // the donkey home, he at its head all the way and as it backs into its place
  life.doing = 'lead';
  let set = false;
  yield* leadsDonkey(man, pickup, [by(pickup.byTail(0.8, 0.7)), by(pickup.byDonkey(1.1, -1.4)), by(pickup.byDonkey(1.1, -0.4))], () => { pickup.sendHome(); set = true; }, () => set && pickup.waits);
  pickup.tell.say('smith', 'Good lass.', 1.6);
  yield* life.act(0.9, (s) => { life.settle(0.05, 0.1 * Math.sin(s * Math.PI), 0.01); });
  yield* nextCrate(man, life, pickup, { ...TRESTLES });
}

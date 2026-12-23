// The donkey led by one of the men (world/swordPickup.ts), its lead in his hand and he by its cheek: Odo to his shop with
// the full crate, the smith home again. It goes nowhere by itself (from Kenneth: "it would never").
import { Vec3 } from '../engine/api/index.ts';
import type { Work } from './errands';
import type { Man, SwordPickup } from './swordPickup';
import type { Villager } from './villager';

const V = (x = 0, y = 0, z = 0): Vec3 => new Vec3(x, y, z);

/** The lead untied from the saddle by `man`, come to it `by`, the donkey led till `done`, and tied up again. `off` is told as it sets off. */
export function* leadsDonkey(man: Man & { life: Villager }, pickup: SwordPickup, by: readonly (readonly [number, number])[], off: () => void, done: () => boolean): Work {
  const { life } = man, { team, rope } = pickup, fist = V(), knot = V(), along = V();
  pickup.tended = true;
  team.mood.graze = 0;
  yield* life.walk(pickup.mark(man, pickup.byDonkey(0.66, 0.2, -Math.PI / 2)), ...by);
  const ties = (): void => {
    rope.knot(team.donkey, knot);
    pickup.hand(man, 1, 'lead', knot, along.set(0, 0.4, 1).transformDirection(team.donkey.root.matrixWorld), 0.011, 0.45);
    life.look = pickup.seen(man, knot);
  };
  yield* life.act(0.75, () => { ties(); life.settle(0.14, 0.1, 0.02); });
  // (his fist takes the rope with it, wherever it goes)
  const taken: [Vec3, Vec3] = [V(), V()];
  life.after = () => { life.held(taken); rope.hand = pickup.stage.node.worldToLocal(fist.copy(taken[1])); };
  const holds = (): void => { life.right = { key: 'led', at: life.mine(-0.3, 1.02, 0.2), dir: life.mineWay(-0.75, 0.35, 0.35).normalize(), r: 0.011, elbow: 0.25 }; };
  life.look = null;
  life.bring = holds;
  yield* life.walk(pickup.mark(man, pickup.byDonkey(0.62, 0.98)));
  off();
  let led = 0;
  yield* pickup.wait(life, done, (t) => {
    led = Math.min(1, t / 1.2);
    team.mood.led = led;
    // (by its cheek, a hand's breadth ahead round a bend)
    keepsBy(man, pickup, 0.62, 1.0 + 0.1 * led);
    life.settle(0.05, 0, 0.012);
    holds();
  });
  team.mood.led = 0;
  yield* life.walk(pickup.mark(man, pickup.byDonkey(0.66, 0.2, -Math.PI / 2)));
  life.bring = null;
  yield* life.act(0.7, () => { ties(); life.settle(0.14, 0.1, 0.02); });
  life.after = null;
  rope.hand = null;
  yield* life.act(0.3, () => { ties(); life.settle(0.12, 0.1, 0.02); });
  life.right = life.look = null;
  pickup.tended = false;
}

/** `man` a frame on beside the donkey as it goes: at (x, z) of its frame, facing its way. */
export function keepsBy(man: Man, pickup: SwordPickup, x: number, z: number): void {
  const { life } = man, p = pickup.mark(man, pickup.byDonkey(x, z)), k = 1 - Math.exp(-7 * life.dt);
  life.at.x += (p.x - life.at.x) * k;
  life.at.z += (p.z - life.at.z) * k;
  life.at.yaw += Math.atan2(Math.sin(p.yaw - life.at.yaw), Math.cos(p.yaw - life.at.yaw)) * (1 - Math.exp(-4 * life.dt));
}

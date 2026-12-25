// Odo's shop's door opened and drawn to by one of the men (world/swordPickup.ts `door`), from the foot of its steps.
import type { Place } from '../data/swordPickup';
import { Vec3 } from '../engine/api/index.ts';
import { smooth } from '../util';
import type { Work } from './errands';
import { byShop, DOOR } from './shopWay';
import type { Man, SwordPickup } from './swordPickup';

/** where the door's leaf is, `along` it from its hinges (the village's frame) */
export function leafAt(pickup: SwordPickup, along = DOOR.wide): Vec3 {
  const a = pickup.door * DOOR.opens, p = byShop(-0.49 + Math.cos(a) * along, 0.06 + Math.sin(a) * along);
  return new Vec3(p.x, DOOR.sill + DOOR.hand, p.z);
}
function onLeaf(man: Man, pickup: SwordPickup): void {
  pickup.hand(man, 1, 'door', leafAt(pickup), new Vec3(0, 1, 0), 0.02, 0.4);
  man.life.look = pickup.seen(man, leafAt(pickup, 0.6));
}

/** Drawn to after him. */
export function* shutsDoor(man: Man, pickup: SwordPickup): Work {
  const { life } = man;
  yield* life.walk(pickup.mark(man, byShop(0.12, 1.15, Math.PI)));
  yield* life.act(0.45, () => { onLeaf(man, pickup); life.settle(0.16, -0.1, 0.02); });
  yield* life.act(1.0, (s) => {
    pickup.door = 1 - smooth(s) * (0.55 + 0.45 * s);
    // (let go as it swings past him, home by itself)
    if (s < 0.62) onLeaf(man, pickup); else life.right = null;
    life.settle(0.16 + 0.1 * s, -0.1 + 0.25 * s, 0.02);
  });
  pickup.door = 0;
  pickup.tell.knock(leafAt(pickup, 0.5), 0.9);
  life.look = null;
  yield* life.act(0.25, () => life.settle(0.05));
}

/** And opened. */
export function* opensDoor(man: Man, pickup: SwordPickup, ...by: readonly Place[]): Work {
  const { life } = man;
  yield* life.walk(pickup.mark(man, byShop(0.42, 1.0, Math.PI + 0.25)), ...by.map((p) => pickup.spot(man, [p.x, p.z])));
  yield* life.act(0.4, () => { onLeaf(man, pickup); life.settle(0.2, 0.1, 0.02); });
  yield* life.act(0.95, (s) => {
    pickup.door = smooth(s);
    if (s < 0.6) onLeaf(man, pickup); else life.right = null;
    life.settle(0.2 - 0.1 * s, 0.1 - 0.3 * s, 0.02);
  });
  life.look = null;
}

// Follow one order from the last sword at the forge through the shop door and back to the yard.
import { SWORD_RACK } from '../../../src/data/forge';
import { WAITS } from '../../../src/data/swordPickup';
import { smithNow, stepForge } from '../../../src/game/smith';
import { pickupNow } from '../../../src/game/swordPickup';
import { fromShop } from '../../../src/world/shopWay';
import { LOAD } from '../../../src/world/swordPickup';
import type { Lab } from './lab';
import { untilInRealTime } from './villageWaits';

/** Run the shared round in its usual steps. A misplaced unloading point must fail even if the crate gets in. */
export async function forgeDelivery(lab: Lab, canary: boolean) {
  await untilInRealTime(lab, () => !!pickupNow.pickup && !!smithNow.afresh, 1200);
  const { pickup, odo, rack } = pickupNow;
  const smith = smithNow.life;
  if (!pickup || !odo || !rack || !smith || !smithNow.afresh) throw new Error('The forge crew never arrived');
  smithNow.afresh(SWORD_RACK.slots - 1);
  let met = false, loaded = false, delivered = false, away = false, shared = false;
  let dock = Infinity, most = 0, elapsed = 0;
  const team = pickup.team;
  const closed = (hand: typeof smith.right) => !!hand && 'clasp' in hand && (hand.clasp?.share ?? 0) > 0.9;
  for (let i = 0; i < 600 * 20; i++) {
    stepForge(0.05);
    elapsed = (i + 1) / 20;
    away ||= odo.out && odo.shut;
    met ||= pickup.heard('odo is here') && pickup.heard('smith is here')
      && closed(odo.right) && closed(smith.right);
    loaded ||= pickup.box.on === 'cart' && pickup.box.full === LOAD && team.going;
    if (!delivered && pickup.heard('at the shop')) {
      delivered = true;
      const tail = pickup.byTail(0, 0);
      const spot = fromShop(tail.x, tail.z);
      dock = Math.hypot(spot.x + (canary ? 10 : 0), spot.out - 3);
    }
    shared ||= delivered && pickup.box.on === 'hands' && pickup.door > 0;
    most = Math.max(most, rack.hung);
    if (delivered && pickup.waits && !odo.out && most === LOAD) break;
  }
  const back = Math.hypot(team.x - WAITS.x, team.z - WAITS.z);
  const problems: string[] = [];
  if (!met || !away || !loaded) problems.push('Missing meeting, shop closure or loaded cart');
  if (!delivered || !shared || most !== LOAD) problems.push('The two did not carry and rack the full order');
  if (!pickup.waits || !(back < 0.05) || odo.out || odo.shut) problems.push('Shop or donkey did not reset');
  const missed = !(dock < 2);
  if (missed) problems.push('Cart tail missed the unloading space');
  const lines = [`Forge after ${elapsed.toFixed(1)} s: met ${met}, loaded ${loaded}, carried ${shared}, `
    + `rack ${most}/${LOAD}, cart miss ${dock.toFixed(2)} m, donkey return ${back.toFixed(2)} m`];
  return { lines, problems, caught: canary ? delivered && missed && problems.length === 1 : null };
}

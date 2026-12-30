// The smith bringing the donkey its hay (from Kenneth), a job of his between two swords (smithLife.ts `feed`): over to the
// crib by the forge, an armful of it out in both arms, round to the donkey's head, set down before it, a word and a
// look at it, and back to his fire. In the forge's frame.
import { HAY } from '../data/swordPickup';
import { Vec3 } from '../engine/api/index.ts';
import { smooth } from '../util';
import type { DonkeyHay } from './donkeyHay';
import type { Work } from './errands';
import type { SmithLife } from './smithLife';
import { FORGE_GROUND, type Man, type SwordPickup } from './swordPickup';

const V = (x = 0, y = 0, z = 0): Vec3 => new Vec3(x, y, z);

export function* smithFeeds(life: SmithLife, pickup: SwordPickup, hay: DonkeyHay, due: number): Work {
  const man: Man = { life, ground: FORGE_GROUND }, { armful } = hay, at = V(), { crib } = HAY;
  if (!pickup.waits) return;
  const out = HAY.way.map((p) => pickup.spot(man, p)), along = HAY.along.map((p) => pickup.spot(man, p));
  life.doing = 'hay';
  yield* life.walk(pickup.mark(man, HAY.stands), ...out);
  /** both arms round it, `down` from his chest toward what it lies on (0 to 1), `far` out from him */
  const holds = (high: number, far: number): void => {
    life.mine(0, high, far, at);
    armful.position.copy(at);
    armful.rotation.set(0, life.at.yaw, 0);
    for (const i of [0, 1] as const) {
      const s = i ? -1 : 1, hand = { key: 'hay', at: life.mine(s * 0.155, high - 0.085, far + 0.03), dir: life.mineWay(s * 0.55, -0.85, 0.1).normalize(), r: 0.01, elbow: 0.35, flat: life.mineWay(-s * 0.55, -0.1, 0.8).normalize(), curl: 0.55 };
      if (i) life.right = hand; else life.left = hand;
    }
  };
  life.look = pickup.seen(man, V(crib.x, crib.high, crib.z));
  yield* life.act(0.75, (s) => { holds(0.98 - 0.34 * smooth(s), 0.44 + 0.06 * smooth(s)); life.settle(0.12 + 0.5 * smooth(s), 0, 0.02 + 0.08 * smooth(s)); });
  yield* life.act(0.35, (s) => { holds(0.64, 0.5); life.settle(0.62, 0.06 * Math.sin(s * 9), 0.1); });
  armful.visible = true;
  yield* life.act(0.8, (s) => { holds(0.64 + 0.42 * smooth(s), 0.5 - 0.1 * smooth(s)); life.settle(0.62 - 0.56 * smooth(s), 0, 0.1 - 0.08 * smooth(s)); });
  life.look = null;
  life.bring = () => holds(1.06 + 0.006 * Math.sin((life.at.x + life.at.z) * 8), 0.4);
  // round to its head, which comes up at him
  const by = pickup.byDonkey(-HAY.off, HAY.ahead, Math.PI / 2);
  yield* life.walk(pickup.mark(man, by), ...along);
  life.bring = null;
  const place = pickup.byDonkey(-HAY.off + 0.5, HAY.ahead);
  pickup.tended = true;
  const head = (): void => { life.look = pickup.seen(man, pickup.team.donkey.bone('head').getWorldPosition(V())); };
  const eyes = pickup.byDonkey(-HAY.off, HAY.ahead);
  pickup.team.mood.graze = 0;
  pickup.team.mood.look = V(eyes.x, 1.45, eyes.z);
  head();
  yield* life.act(0.5, () => { holds(1.06, 0.4); life.settle(0.05, 0, 0.012); });
  life.look = pickup.seen(man, V(place.x, 0.1, place.z));
  yield* life.act(1.05, (s) => { const k = smooth(s); holds(1.06 - 0.92 * k, 0.4 + 0.1 * k); life.body.kneel = k > 0.05 ? 1 : 0; life.settle(0.05 + 0.85 * k, 0, 0.02 + 0.1 * k); });
  armful.visible = false;
  hay.set(place.x, place.z, place.yaw, due);
  yield* life.act(0.35, () => { holds(0.14, 0.5); life.settle(0.9, 0, 0.1); });
  life.left = life.right = null;
  life.body.kneel = 0;
  yield* life.act(0.9, (s) => { life.settle(0.9 - 0.85 * smooth(s), 0, 0.03); });
  pickup.tell.say('smith', HAY.says[pickup.trips % HAY.says.length], 1.8);
  head();
  pickup.tended = false;
  pickup.team.mood.look = null;
  yield* life.act(1.5, (s) => { head(); life.nod = 0.1 * Math.sin(s * Math.PI * 2); life.settle(0.05, 0.05, 0.012); });
  life.nod = 0;
  life.look = null;
  yield* life.walk(pickup.mark(man, HAY.back), ...[...along].reverse(), ...[...out].reverse());
}

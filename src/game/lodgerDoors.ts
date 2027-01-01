// The doors of the Ember & Oak's lodgings opened and shut (their leaves swung by world/tavernDoorsLive.ts): each an object
// by its doorway, used from either side. They stand as the party left them: in co-op the host's game has them, a guest
// asks it for one to be opened or shut, and it tells every game; a guest hears them all as it comes in, or joins inside.
import { HOUSE_OBJECTS } from '../data/houses';
import { LODGER_DOOR } from '../data/houses/tavern';
import type { VillageObject } from '../data/village';
import { onMessages } from '../net/messages';
import { isGuest, isHost } from '../net/role';
import { hostOf, sendControl, sendTavern } from '../net/session';
import { lodgerDoors } from '../world/tavernDoorsLive';
import { villageUse } from './villageUses';

const DOORS: readonly VillageObject[] = HOUSE_OBJECTS.filter((o) => o.use === 'lodgerDoor');

/** The doors stand as `open` says, each object named for what using it does now. */
function stand(open: readonly boolean[]): void {
  lodgerDoors.open = [...open];
  DOORS.forEach((o, k) => { o.verb = open[k] ? LODGER_DOOR.shut : LODGER_DOOR.open; });
}

const told = (): Record<string, unknown> => ({ t: 'ldoors', open: lodgerDoors.open });

/** Door `k` put `open` for everyone: by the host's game, or alone, this one. */
function put(k: number, open: boolean): void {
  stand(lodgerDoors.open.map((was, n) => (n === k ? open : was)));
  if (isHost()) sendTavern(told());
}

lodgerDoors.ask = (k, open) => {
  if (lodgerDoors.open[k] === open) return;
  lodgerDoors.asked = k;
  if (isGuest()) sendControl({ t: 'ldoor', k, open });
  else put(k, open);
};
/** the host last asked how the doors stand ('' none): asked as he comes in, and as he joins a party already inside, where
 *  he stays and keeps the doors he had alone */
let askedOf = '';
lodgerDoors.heed = (entered) => {
  const host = isGuest() ? hostOf() : '';
  if (host === askedOf && !entered) return;
  askedOf = host;
  if (host) sendControl({ t: 'ldoors?' });
};

villageUse('lodgerDoor', {
  use(o) {
    const k = DOORS.indexOf(o);
    lodgerDoors.ask(k, !lodgerDoors.open[k]);
  },
  shows: () => false,
});

onMessages(['ldoor', 'ldoors?'], (m, from) => {
  if (!isHost()) return;
  const { t, k, open } = m;
  if (t === 'ldoors?') sendTavern(told(), from);
  else if (typeof k === 'number' && k in lodgerDoors.open && typeof open === 'boolean') put(k, open);
});
onMessages(['ldoors'], (m, from) => {
  const { open } = m;
  if (!isGuest() || from !== hostOf() || !Array.isArray(open) || open.length !== DOORS.length) return;
  if (open.every((one) => typeof one === 'boolean')) stand(open);
});

// A through street should never claim a button, including on the first frame in the next area.
import { atGate } from '../../../src/data/villageGrown';
import { gateOffset, town } from '../../../src/game/highroad';
import { roomOpeningNow } from '../../../src/game/rooms';
import { holdShare, objectNear, objectsNamed } from '../../../src/game/village';
import { wagonTrip } from '../../../src/game/wagon';
import { G } from '../../../src/state';
import type { Lab } from './lab';
import { untilInRealTime } from './villageWaits';

/** Stand at the arch before calling. Walk past it, without E, while measuring both sides in the same frame. */
export async function takePublicRoad(lab: Lab): Promise<void> {
  const gate = (id: string) => id === 'castleArch' || id === 'wagonOut';
  function check() {
    if (gate(objectNear()?.id ?? '') || objectsNamed().some(o => gate(o.id)) || holdShare() || roomOpeningNow()) {
      throw Error('The open road offered a door or started a room load');
    }
  }
  check();
  if (!await untilInRealTime(lab, () => !!G.arena.rooms.wagon?.group.visible, 1400, check)) {
    throw Error('Road did not load beside the village');
  }
  const [x, z] = atGate(0, -4);
  const hero = G.player;
  hero.walkTo = hero.pos.clone().set(x, 0, z);
  for (let frame = 0; frame < 120; frame++) {
    const before = hero.pos.clone();
    await lab.step(1);
    check();
    if (G.arena.room !== 'wagon') continue;
    const vx = hero.pos.x + town.x, vz = hero.pos.z + town.z;
    const distance = Math.hypot(vx - before.x, vz - before.z);
    const { inside } = gateOffset(vx, vz);
    const trip = wagonTrip();
    if (distance > 0.4 || inside >= 0 || inside < -0.6 || !trip || trip.escort || !hero.walkTo) {
      throw Error('Discontinuous walk at the sill ' + JSON.stringify({ distance, inside, mode: trip?.phase }));
    }
    await lab.step(2);
    check();
    checkPublicCard();
    return;
  }
  throw Error('No passage through the village gate');
}

/** An ordinary visit must leave other quest cards alone. */
export function checkPublicCard(): void {
  const card = document.querySelector('#quest:not(.hidden)');
  if (card && /Highwarden Road|The Last Wagon/.test(card.textContent ?? '')) {
    throw Error('Public travel displayed a quest card');
  }
}

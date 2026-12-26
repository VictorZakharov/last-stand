// The three shopkeepers live above their rooms. A knock wakes them for the whole visit, with a little time
// to come back for a forgotten purchase. No interruption to a game, a handover or a conversation.
import { HOSTS, resting, type HostRoom } from '../data/farmLife';
import type { VillageObject } from '../data/village';
import { on } from '../events';
import { G } from '../state';
import { floatText } from '../ui/floaters';
import { hourNow } from './clock';

const awakeUntil: Record<HostRoom, number> = { library: 0, merchant: 0, tavern: 0 };
const hosts = (id: string): id is HostRoom => Object.hasOwn(HOSTS, id);

export function hostAsleep(id: HostRoom, hour = hourNow()): boolean {
  return G.arena.room !== id && resting(id, hour) && G.time >= awakeUntil[id];
}

on('roomEntered', (id) => {
  if (!hosts(id) || !resting(id, hourNow()) || G.time < awakeUntil[id]) return;
  const { x, z } = G.player.pos;
  floatText(x, 2.35, z, HOSTS[id].name + ' wakes up', 'info', '#ffe5b3');
});

on('roomLeft', (id) => {
  if (hosts(id)) awakeUntil[id] = G.time + 90;
});

/** A knock uses the same hold as Enter, including on a touch screen. */
export function nightDoors(doors: readonly VillageObject[]): void {
  const hour = hourNow();
  for (const door of doors) {
    const id = door.into;
    if (door.room || !id || !hosts(id)) continue;
    const asleep = hostAsleep(id, hour);
    door.verb = asleep ? 'Wake ' + HOSTS[id].name : 'Enter';
    door.verbOnly = asleep;
  }
}

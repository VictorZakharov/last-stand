// The places a player goes before a run, each walked into and read (`lab bosswave --visits`): every house by its door
// and out again, the village's map unfolded, the hall of heroes and each hero picked there, the first one last. What
// is made, drawn and let go of on the way is what gives a run's own maps and materials their numbers (mapsHeld.ts).
import { G } from '../../../src/state';
import { ROOM_IDS, HOUSES, type RoomId } from '../../../src/data/houses';
import { enterRoom, leaveRoom, roomHere } from '../../../src/game/rooms';
import { closeHeroSelect, openHeroSelect } from '../../../src/ui/heroSelect';
import { hallOpen, hallReady } from '../../../src/game/hall';
import { loadProfile } from '../../../src/loot/profile';
import { setVillageMap } from '../../../src/ui/villageMap';
import { openRuinsForPage, wakeChamberForPage } from '../../../src/game/trialsQuest';
import type { Lab } from './lab';

/** frames a place is drawn for before it's read, and after he leaves it */
const SEEN_FRAMES = 12;
/** frames the map is unfolded for, and folded away */
const MAP_FRAMES = 120;
/** the most frames a place is waited for: its bar's own waits run on the browser's clock */
const PLACE_FRAMES = 3000;
const HEROES = ['mage', 'warrior', 'ranger'];

/** What a visit takes in: every house, the village's map unfolded, the hall and each hero picked in it. */
export type Visit = 'houses' | 'map' | 'hall';

/** What reads the scene after each step, by where he is. */
export type Reads = (when: string) => void;

/** Frames until `done`, the browser let go after each (a room's build and a hero's wait for its tasks). */
async function untilThere(lab: Lab, done: () => boolean, what: string): Promise<void> {
  for (let frame = 0; frame < PLACE_FRAMES; frame++) {
    await lab.step(1);
    if (done()) return;
    await window.__labClock.realFrame();
  }
  throw new Error(`lab: visits: ${what} never came in ${PLACE_FRAMES} frames`);
}

/** The house `id` walked into by its door, read, and left. */
async function visitHouse(lab: Lab, id: RoomId, reads: Reads): Promise<void> {
  enterRoom(id);
  await untilThere(lab, () => roomHere() === id, HOUSES[id].name);
  await lab.step(SEEN_FRAMES);
  reads(HOUSES[id].name);
  leaveRoom();
  if (roomHere()) leaveRoom(true, true);
  await untilThere(lab, () => !roomHere(), `the village from ${HOUSES[id].name}`);
  await lab.step(SEEN_FRAMES);
}

/** The hall opened and hero `id` picked in it, as a player picks him. */
async function pick(lab: Lab, id: string): Promise<void> {
  openHeroSelect(id);
  await untilThere(lab, () => hallOpen() && hallReady(), `the hall on the ${id}`);
  await lab.step(SEEN_FRAMES);
  closeHeroSelect({ id, profile: loadProfile(id) });
  await untilThere(lab, () => G.player.cls.id === id && !hallOpen(), `the ${id} in the village`);
  await lab.step(SEEN_FRAMES);
}

/** The hall opened, read and left with each other hero in turn, the hero he came as last; `when` it's visited. */
export async function visitHall(lab: Lab, reads: Reads, when = 'before the run'): Promise<void> {
  const first = G.player.cls.id;
  openHeroSelect(first);
  await untilThere(lab, () => hallOpen() && hallReady(), 'the hall');
  await lab.step(SEEN_FRAMES);
  reads(`the hall ${when}`);
  closeHeroSelect({ id: first, profile: loadProfile(first) });
  await untilThere(lab, () => !hallOpen(), 'the village from the hall');
  for (const id of [...HEROES.filter((hero) => hero !== first), first]) {
    await pick(lab, id);
    reads(`the ${id} picked ${when}`);
  }
}

/** Every house walked into and out of, the Stone Chamber's way opened as its page opens it. */
async function visitHouses(lab: Lab, reads: Reads): Promise<void> {
  openRuinsForPage();
  wakeChamberForPage();
  const outdoors = ROOM_IDS.filter((id) => !HOUSES[id].within && !HOUSES[id].from);
  for (const id of outdoors) await visitHouse(lab, id, reads);
}

/** The village's map unfolded in his hands and folded away. */
async function unfoldMap(lab: Lab, reads: Reads): Promise<void> {
  setVillageMap(true);
  await lab.step(MAP_FRAMES);
  reads('the map unfolded');
  setVillageMap(false);
  await lab.step(MAP_FRAMES);
}

const VISITS: Record<Visit, (lab: Lab, reads: Reads) => Promise<void>> = {
  houses: visitHouses, map: unfoldMap, hall: visitHall,
};

/** Each of `visits` in turn, the scene read at each step. */
export async function visitAll(lab: Lab, visits: readonly Visit[], reads: Reads): Promise<void> {
  for (const visit of visits) await VISITS[visit](lab, reads);
}

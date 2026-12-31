// `lab decor`'s player's house and what moved with it (from Victor's review of #1076): the stash's chest in the house
// and none left out of doors, the tutorial's marker over the house's door while the hero is outside it; a save from
// before the house (its curios arranged in the House of Records) keeps every curio it owns, all of them in the house's
// storage; each player alone in his own (a partner in his never followed in, never shown, never named over a door); the
// preview's seed given only on PR 1076's host; and in the close views E takes the curio the view looks at, not a
// nearer one beside it. Each with its canary under `--canary`.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { DECOR_IDS, type DecorId } from '../../../src/data/decor';
import { HOUSE_OBJECTS } from '../../../src/data/houses';
import { VILLAGE_OBJECTS } from '../../../src/data/village';
import { arrangementOf, slotDecor } from '../../../src/loot/decor';
import { objectNear, villageObject } from '../../../src/game/village';
import { followedInto, inOwnHouse } from '../../../src/game/home';
import { ROOM_IDS, type RoomId } from '../../../src/data/houses';
import { onPr1076, seedPr1076Curios } from '../../../src/loot/pr1076Curios';
import type { Profile } from '../../../src/types';
import { goInto, standAt, type Findings } from './decorStand';

/** the one stash out of doors: its second chest on the hall's porch (data/places/hallstash.ts; from Kenneth, a stash
 *  chest in front of the hall of heroes, so it's reached without the walk back to the house) */
const PORCH_STASH = 'hallchest';

/** The stash's chest in the house: its object's room the house's, no stash out of doors but the hall porch's.
 *  `canary` takes the house's chest out of doors with it. */
function stashMoved(f: Findings, canary: boolean): void {
  const chest = villageObject('chest');
  const outdoors = VILLAGE_OBJECTS.filter((o) => o.use === 'stash' && o.id !== PORCH_STASH).map((o) => o.id);
  if (canary) outdoors.push('chest');
  const inside = HOUSE_OBJECTS.filter((o) => o.use === 'stash').map((o) => `${o.id} in ${o.room}`);
  f.lines.push(`the stash: ${inside.join(', ') || 'in no house'}; out of doors: ${outdoors.join(', ') || 'none'}`);
  if (chest?.room !== 'home')
    f.problems.push(`the stash's chest stands in ${chest?.room ?? 'the village'}, not the house`);
  if (outdoors.length) f.problems.push(`a stash still stands out of doors (${outdoors.join(', ')})`);
}

/** A slot's arrangement from the House of Records (no version) read: nothing out, every curio still owned. `canary`
 *  reads it as the house's. */
function oldSaveMigrated(f: Findings, canary: boolean): void {
  const kept = { decor: G.profile.decor, decorShown: G.profile.decorShown };
  const owned: DecorId[] = [DECOR_IDS[1], DECOR_IDS[2], DECOR_IDS[5]];
  G.profile.decor = [...owned];
  G.profile.decorShown = { spots: { 'mantel-1': owned[0], desk: owned[1] }, at: 1, ...(canary ? { v: 2 } : {}) };
  const shown = arrangementOf(G.profile);
  const stillOwned = owned.filter((id) => slotDecor(G.profile).has(id)).length;
  G.profile.decor = kept.decor;
  G.profile.decorShown = kept.decorShown;
  f.lines.push(`a save arranged in the House of Records: ${shown.size} set out in the house, ${stillOwned} of `
    + `${owned.length} curios still owned`);
  if (shown.size) f.problems.push(`an old save's curios stood out in the house (${shown.size}), not in its storage`);
  if (stillOwned !== owned.length) f.problems.push(`an old save lost ${owned.length - stillOwned} curios`);
}

/** Each player alone in his own house, both its rooms (the records room and the living room behind it): each room's
 *  number read as his own, a guest never following the host into either, and every other house followed as before.
 *  `canary` leaves the records room open to a guest, as it was before it was the player's house. */
function aloneInHouse(f: Findings, canary: boolean): void {
  const own: RoomId[] = ['records', 'home'];
  const numberOf = (id: RoomId): number => ROOM_IDS.indexOf(id) + 1;
  const followed = own.map((id) => (canary && id === 'records' ? id : followedInto(id))).filter((id) => id);
  const notOwn = own.filter((id) => !inOwnHouse(numberOf(id)));
  const other = ROOM_IDS.find((id) => !own.includes(id));
  const otherFollowed = other ? followedInto(other) : null;
  f.lines.push(`a joining guest, the host in his house's rooms: follows into ${followed.join(', ') || 'none'}; `
    + `the host in ${other}: ${otherFollowed ?? 'none'}; rooms read as one's own: `
    + `${own.filter((id) => !notOwn.includes(id)).join(', ') || 'none'}`);
  if (followed.length) f.problems.push(`a joining guest followed the host into his own house (${followed.join(', ')})`);
  if (other && otherFollowed !== other) f.problems.push(`a joining guest no longer follows the host into ${other}`);
  if (notOwn.length) f.problems.push(`a partner in his house isn't read as in his own (${notOwn.join(', ')})`);
}

/** The preview's seed given nowhere but PR 1076's host: here (the lab's own) none, the profile untouched. `canary`
 *  asks the page to act as the preview. */
function seedHostOnly(f: Findings, canary: boolean): void {
  const before = location.search;
  if (canary) history.replaceState(null, '', `${location.pathname}?pr1076Curios`);
  const profile: Profile = JSON.parse(JSON.stringify(G.profile));
  const held = profile.inventory.length + profile.stash.length;
  const given = seedPr1076Curios(profile, true);
  const preview = onPr1076();
  if (canary) history.replaceState(null, '', `${location.pathname}${before}`);
  f.lines.push(`the preview's seed on ${location.hostname}: ${preview ? 'taken as the preview' : 'not the preview'}, `
    + `${given ? `given (${profile.inventory.length + profile.stash.length - held} pieces)` : 'not given'}`);
  if (preview || given) f.problems.push(`the preview's seed was given on ${location.hostname}`);
}

/** In the close views, E takes the curio looked at: stood before one spot of the mantel, nearer it, looking at another
 *  along it, the one near is the one looked at. (Odo's shop has each curio in a place of its own, none side by side.)
 *  `canary` reads it from above, where the nearest is taken. */
async function lookedAtTaken(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  await goInto(lab, 'home');
  const looked = villageObject('curioSpot-mantel-2');
  const beside = villageObject('curioSpot-mantel-5');
  if (!looked || !beside) {
    f.problems.push('the look-at check had no two spots side by side');
    return;
  }
  // (stood at the second's place, a step toward the first, turned to the first's middle)
  const x = beside.stand[0] + (looked.stand[0] - beside.stand[0]) * 0.25;
  const z = beside.stand[1] + (looked.stand[1] - beside.stand[1]) * 0.25;
  const facing = Math.atan2(looked.at[0] - x, looked.at[1] - z);
  await standAt(lab, x, z, facing, canary ? 'top' : 'first');
  const near = objectNear();
  const toLooked = Math.hypot(looked.at[0] - x, looked.at[1] - z);
  const toBeside = Math.hypot(beside.at[0] - x, beside.at[1] - z);
  f.lines.push(`through the eyes, looking at one spot of the mantel (${toLooked.toFixed(2)} m) beside a nearer `
    + `(${toBeside.toFixed(2)} m): E takes ${near?.id ?? 'nothing'}`);
  if (near !== looked) f.problems.push(`E took ${near?.id ?? 'nothing'}, not the curio looked at`);
}

/** The house and what moved with it read. */
export async function homeRead(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  stashMoved(f, canary);
  oldSaveMigrated(f, canary);
  aloneInHouse(f, canary);
  seedHostOnly(f, canary);
  await lookedAtTaken(lab, f, canary);
}

/** Whether every planted fault of the house's checks was caught. */
export function homeCanaries(f: Findings): Record<string, boolean> {
  return {
    'a stash out of doors': f.problems.some((p) => p.includes('still stands out of doors')),
    'an old save shown as the house\'s': f.problems.some((p) => p.includes('stood out in the house')),
    'a guest following into a house of his own': f.problems.some((p) => p.includes('followed the host into his own')),
    'the seed given off its host': f.problems.some((p) => p.includes('seed was given')),
    'the nearest taken over the one looked at': f.problems.some((p) => p.includes('not the curio looked at')),
  };
}

// `lab discovery`: the Trials' discovery scenes played once for the player, not once a hero (round 25, Kenneth: "you
// can only see it once, even if you switch characters"; src/game/discovered.ts). As a player meets them:
// - the first hero holds E at the sunken door with the Sunken Key: the ruins' waking begins, and E held skips it;
// - another hero picked on the hero selection screen inherits the key and open door. Then simulate a
//   fresh quest with the same discoveries to check the sealed message and scene suppression.
// - after a reload (what's kept in memory let go, read again from storage as a reload reads it): no cutscene again;
// - the discovery forgotten (`G.trialsQuest.forgetDiscovered`, the owner's reset): it plays again;
// - the chamber woken by one hero shows awake to the next, his own `woke` inherited, so its cutscene never begins;
// - a browser with no list yet takes it from every hero's quest in every slot (a door opened, a chamber woken).
// Its canary keeps the flag a hero's own (`DISCOVERY_CANARY.perHero`): the second hero's E must begin the cutscene.
import { holdToSkip } from './sceneSkip';
import type { Lab, Report } from './lab';
import { stand } from './houses';
import { G } from '../../../src/state';
import { CLASS_IDS } from '../../../src/data/classes/index';
import { CRACK } from '../../../src/data/sunkenTrials';
import { villageObject } from '../../../src/game/village';
import { leaveRoom } from '../../../src/game/rooms';
import { holdWake, wakingNow } from '../../../src/game/ruinsWake';
import { RUINS_WAKE } from '../../../src/world/trials/stairWake';
import { RUINS_KEY } from '../../../src/data/sunkenTrials';
import { sealedDoorSay } from '../../../src/ui/sealedDoorMark';
import { chamberAwake, trialsOf, wakeChamber, type TrialsQuestApi } from '../../../src/game/trialsQuest';
import {
  DISCOVERED_KEY, DISCOVERY_CANARY, discovered, forgetDiscovered, readDiscoveredAgain,
} from '../../../src/game/discovered';
import { closeHeroSelect, openHeroSelect } from '../../../src/ui/heroSelect';
import { loadProfile, peekProfile, saveProfile } from '../../../src/loot/profile';
import { saveSlot } from '../../../src/loot/saveSlots';

/** What `lab discovery` is asked. */
export interface DiscoveryOptions { canary: boolean }

/** frames a stand settles for, E is held for (its whole hold and more) and the cutscene runs before it's skipped */
const SETTLE = 30, HOLD_E = 75, BEGIN = 40;
/** frames the lab waits on a step of the game's (a hero's pick, the way down) */
const WAIT = 900;

/** the quest's API where the game sets it */
function quest(): TrialsQuestApi {
  const api = (G as unknown as { trialsQuest?: TrialsQuestApi }).trialsQuest;
  if (!api?.forgetDiscovered) throw new Error('lab: discovery: this tree keeps no discoveries (G.trialsQuest)');
  return api;
}

/** Hero `id` picked on the selection screen, as a player picks him. */
async function pickHero(lab: Lab, id: string): Promise<void> {
  openHeroSelect(id);
  await lab.step(SETTLE);
  closeHeroSelect({ id, profile: peekProfile(id, saveSlot()) ?? loadProfile(id) });
  await lab.until(() => G.profile.classId === id, WAIT, `discovery: the ${id} never came to be played`);
}

/** What E held at the stair with the key did. */
interface Turned { began: boolean; open: boolean; down: boolean }

/** The hero back in the village if he went down, then given his key with the door shut, and E held at the stair. */
async function turnKey(lab: Lab): Promise<Turned> {
  if (G.arena.room) {
    leaveRoom();
    await lab.until(() => !G.arena.room, WAIT, 'discovery: he never came back up');
  }
  quest().setRuins('key');
  const crack = villageObject('crack');
  if (!crack) throw new Error('lab: discovery: the village has no stair object');
  await stand(lab, crack.stand, CRACK.facing + Math.PI);
  await lab.step(SETTLE);
  await lab.step(HOLD_E, () => ({ keys: ['e'] }));
  const began = wakingNow();
  if (began) {
    await lab.step(BEGIN);
    await holdToSkip(lab, wakingNow);
    await lab.step(SETTLE);
  } else {
    await lab.until(() => G.arena.room === 'trials', SETTLE * 4, 'never').catch(() => undefined);
  }
  return { began, open: quest().open(), down: G.arena.room === 'trials' };
}

/** What a hero without the quest meets at the stair once the ruins are discovered. */
interface Unkeyed { lanternsLit: number; doorShut: boolean; name: string; says: string }

/** The hero's quest not taken up, stood at the stair: the ruins as drawn, the stair's name and what E says. */
async function withoutQuest(lab: Lab): Promise<Unkeyed> {
  quest().setRuins('dormant');
  const crack = villageObject('crack');
  const stair = RUINS_WAKE.stair;
  if (!crack || !stair) throw new Error('lab: discovery: the village has no stair');
  await stand(lab, crack.stand, CRACK.facing + Math.PI);
  await lab.step(SETTLE);
  const lanternsLit = stair.glass.filter((glass) => glass.material === glass.userData.lit).length;
  const doorShut = stair.wake.leaves.some((leaf) => leaf.visible);
  await lab.step(HOLD_E, () => ({ keys: ['e'] }));
  await lab.step(2);
  return { lanternsLit, doorShut, name: crack.name, says: sealedDoorSay()?.says ?? 'nothing' };
}

/** A turn said in a line. */
const turnSaid = (turned: Turned): string =>
  `the cutscene ${turned.began ? 'began' : 'never began'}, the door ${turned.open ? 'open' : 'shut'}, `
  + `${turned.down ? 'he went down' : 'he stayed in the village'}`;

/** The discovery scenes played once for the player: each step above, its line and any problem. */
export async function discovery(lab: Lab, options: DiscoveryOptions): Promise<Report> {
  const lines: string[] = [], problems: string[] = [];
  holdWake(null);
  forgetDiscovered();
  const first = G.profile.classId, second = CLASS_IDS.find((id) => id !== first)!;
  // --- the first hero: it plays ---
  const firstTurn = await turnKey(lab);
  lines.push(`the ${first}, the key turned: ${turnSaid(firstTurn)}`);
  if (!firstTurn.began) problems.push(`the ${first}'s first turn of the key began no cutscene`);
  if (!discovered('ruins')) problems.push('the ruins not kept as discovered after their cutscene');
  // --- another hero inherits the route, before the separate sealed-door fixture below ---
  if (options.canary) DISCOVERY_CANARY.perHero = true;
  await pickHero(lab, second);
  const own = trialsOf();
  lines.push(`the ${second} picked: key ${!!own.key}, door ${own.open ? 'open' : 'shut'}`);
  if (!own.started || !own.key || !own.open || trialsOf().done)
    problems.push('changing heroes lost the shared key or door, or granted an unearned Trial win');
  const unkeyed = await withoutQuest(lab);
  lines.push(
    `the ${second} without the quest: ${unkeyed.lanternsLit}/2 lanterns lit, the door ` +
      `${unkeyed.doorShut ? 'shut' : 'open'}, the stair "${unkeyed.name}", E says "` +
      `${unkeyed.says.replace(/\n/g, ' / ')}"`
  );
  if (!options.canary) {
    if (unkeyed.lanternsLit < 2 || unkeyed.doorShut) problems.push(`the ruins show asleep to the ${second}`);
    if (unkeyed.name !== RUINS_KEY.way) problems.push(`the open-looking stair is named "${unkeyed.name}"`);
    if (!unkeyed.says.includes(RUINS_KEY.sealedToYou) || unkeyed.says.includes(RUINS_KEY.door)) {
      problems.push(`E at the open-looking door says "${unkeyed.says}"`);
    }
  }
  const secondTurn = await turnKey(lab);
  lines.push(`the ${second}, his key turned: ${turnSaid(secondTurn)}`);
  if (options.canary) {
    DISCOVERY_CANARY.perHero = false;
    lines.push(`canary: the flag kept a hero's own: ${secondTurn.began ? 'caught, it played again' : 'missed'}`);
    if (!secondTurn.began) problems.push('canary: a flag kept per hero went unseen');
    return { text: lines.join('\n'), problems };
  }
  if (secondTurn.began) problems.push(`the ${second}'s turn of the key played the cutscene again`);
  if (!secondTurn.open || !secondTurn.down) problems.push(`the ${second}'s turn of the key left him out of the way`);
  // --- a reload: still seen ---
  readDiscoveredAgain();
  const reloaded = await turnKey(lab);
  lines.push(`read again from storage (a reload), the key turned: ${turnSaid(reloaded)}`);
  if (reloaded.began) problems.push('after a reload the cutscene played again');
  // --- forgotten: plays again ---
  quest().forgetDiscovered('ruins');
  const forgotten = await turnKey(lab);
  lines.push(`forgotten (G.trialsQuest.forgetDiscovered('ruins')), the key turned: ${turnSaid(forgotten)}`);
  if (!forgotten.began) problems.push('forgotten, the cutscene never played again');
  // --- the chamber: woken by one hero, awake for the next ---
  if (G.arena.room) leaveRoom();
  await lab.step(SETTLE);
  forgetDiscovered('chamber');
  wakeChamber();
  await pickHero(lab, first);
  const woke = trialsOf().woke === true;
  if (!woke) problems.push('changing back lost the chamber awakening');
  lines.push(`the chamber woken by the ${second}: the ${first} sees it ${chamberAwake() ? 'awake' : 'asleep'} `
    + `(his own woke ${woke ? 'set' : 'unset'})`);
  if (!chamberAwake()) problems.push(`the chamber woken by the ${second} still sleeps for the ${first}`);
  // --- a browser with no list: made from the heroes' quests ---
  Object.assign(trialsOf(), { open: true, woke: false });
  saveProfile(G.profile);
  localStorage.removeItem(DISCOVERED_KEY);
  readDiscoveredAgain();
  const made = { ruins: discovered('ruins'), chamber: discovered('chamber') };
  lines.push(`no list kept, a hero's door open: ruins ${made.ruins ? 'seen' : 'unseen'}, `
    + `chamber ${made.chamber ? 'seen' : 'unseen'}; stored ${localStorage.getItem(DISCOVERED_KEY)}`);
  if (!made.ruins) problems.push('a hero\'s opened door was not taken as the ruins seen');
  if (!made.chamber) problems.push(`the ${second}'s woken chamber was not taken as seen`);
  return { text: lines.join('\n'), problems };
}

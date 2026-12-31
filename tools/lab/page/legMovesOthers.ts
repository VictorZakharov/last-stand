// The moves of other bodies than the hero's that `lab legturns` follows when asked by name: each one whose pose has its
// legs for a while and hands them to the leg IK (`models/ik.ts`'s part blend) as a hero's does. A Stone Sentinel, on
// the Deepstone Guardian's own model and wake, rises off its knee (`wake`); Bertram and Odo walk to their boards, sit
// down to play and go back to work (`chessBertram`, `chessOdo`: `world/chessVisit.ts`). Brother Hollis's day is
// `lab scholarday`'s.
import type { Fixture, Lab } from './lab';
import { PLAYERS, type Villager } from '../../../src/chess/villagers';
import { SENTINEL } from '../../../src/data/foes/sentinel';
import type { Spot } from '../../../src/data/tavern';
import { villageObject } from '../../../src/game/village';
import { G } from '../../../src/state';
import { finishVisit, requestGame } from '../../../src/ui/screens/chess/visit';
import { visiting } from '../../../src/world/chessVisit';
import { goInto, standAt } from './decorStand';
import { EASED, type Begun, type LegMove } from './legMoves';
import { legBodyOf } from './legShares';
import { builtRoom } from './roomFrame';
import { Vec3 } from './sceneApi.ts';
import { toVillage } from './village';

/** frames a second of the lab's clock */
const RATE = 60;
/** where the hero stands as the Sentinel wakes, the way he faces, and where it kneels: far enough off that it only
 *  walks at him once it's up */
const HERO_AT: [number, number] = [-11, -12];
const HERO_FACING = Math.PI / 2;
const KNEELS_AT = new Vec3(1, 0, -12);
/** how long it kneels before it's woken: its rise into the arena done, and its kneel settled (frames) */
const RISE_MOST = 300;
const KNEELS_FOR = 60;
/** the longest a villager may take to the board and back to work, and how long he's left sat there (frames) */
const VISIT_MOST = 60 * RATE;
const SEATED_FOR = 60;
/** the open floor Bertram's visit begins on (room m), clear of the hero stood at his board, and the longest he may take
 *  to it (frames) */
const START: Spot = { x: 1.8, z: 2.2, facing: 0 };
const START_MOST = 20 * RATE;

/** A Sentinel put to sleep on its knee and woken, followed from its wake till its legs are the solver's whole. */
async function beginWake(lab: Lab, fixture: Fixture): Promise<Begun> {
  await lab.setup({ ...fixture, at: HERO_AT, facing: HERO_FACING, fresh: true });
  const foe = lab.spawnFoe('sentinel', KNEELS_AT.clone());
  foe.brain.dormant = 1;
  foe.brain.wakeAt = Infinity;
  await lab.until(() => foe.spawning <= 0, RISE_MOST, 'the Sentinel never rose');
  await lab.step(KNEELS_FOR);
  if (!foe.model.joints) throw new Error('lab: legturns: the Sentinel has no joints');
  const asleep = foe.action?.name === 'dormant';
  foe.brain.wakeAt = 0;
  let woke = false;
  return {
    frames: Math.ceil(SENTINEL.wake * RATE) + EASED,
    input: () => {
      woke ||= foe.action?.name === 'wake';
      return {};
    },
    over: () => false,
    partOf: () => true,
    missed: () => (!asleep ? 'the Sentinel never slept' : woke ? null : 'the Sentinel never woke'),
    body: legBodyOf(foe.model.joints),
  };
}

/** Bertram brought from his work to the floor before his board, before the hero stands at it: his day begins at another
 *  task each boot, so asked from it the two sides of an A/B filmed two different walks. */
async function beforeHisBoard(lab: Lab): Promise<void> {
  const tavern = builtRoom('tavern').tavern!();
  tavern.dropTasks();
  tavern.hop(START);
  for (let f = 0; tavern.doing().step !== 'hop wait'; f++) {
    if (f === START_MOST) throw new Error(`lab: Bertram never came before his board (${tavern.doing().where})`);
    await lab.step(1);
  }
}

/** A villager asked to his board: he walks there, sits, is left there a moment and goes back to work. */
async function beginVisit(lab: Lab, id: Villager): Promise<Begun> {
  await toVillage(lab);
  await goInto(lab, PLAYERS[id].home);
  if (id === 'bertram') await beforeHisBoard(lab);
  const board = villageObject(id === 'bertram' ? 'chessTable' : `${PLAYERS[id].home}Chess`)!;
  await standAt(lab, ...board.stand, Math.PI);
  requestGame(id);
  const visit = visiting();
  if (!visit) throw new Error(`lab: legturns: ${id} never set off to his board`);
  let seated = 0;
  let done = false;
  return {
    frames: VISIT_MOST,
    input: () => {
      if (visit.seated && ++seated === SEATED_FOR) finishVisit();
      done ||= !visiting();
      return {};
    },
    over: () => done,
    partOf: () => !done,
    missed: () => (seated === 0 ? `${id} never sat` : done ? null : `${id} never went back to work`),
    body: legBodyOf(actorOf(id)),
  };
}

/** The joints of the villager himself: the visit moves him, no copy of him. */
function actorOf(id: Villager) {
  const { rooms } = G.arena;
  const folk = id === 'bertram' ? rooms.tavern?.keeper?.() : rooms.merchant?.odo?.();
  if (!folk) throw new Error(`lab: legturns: ${id} isn't in his house`);
  return folk.joints;
}

/** Movements used to check leg turns on characters other than the hero. */
export const OTHERS: LegMove[] = [
  { name: 'wake', begin: beginWake },
  { name: 'chessBertram', begin: (lab) => beginVisit(lab, 'bertram') },
  { name: 'chessOdo', begin: (lab) => beginVisit(lab, 'odo') },
];

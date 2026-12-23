// Down the sunken stair into the Trials' chamber as a player goes, the quest taken up for it: the way in of every
// measure of the chamber, the Guardian's Deep and their fights.
import type { Lab } from './lab';
import { stand, DOOR_FRAMES } from './houses';
import { holdThroughDoor } from './housesDoor';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { acceptTrials, openRuins, trialsOf, wakeChamber } from '../../../src/game/trialsQuest';
import { leaveRoom } from '../../../src/game/rooms';
import { CRACK, TRIALS_WAVE } from '../../../src/data/sunkenTrials';

/**
 * The hero taken down the stair, its door opened with no cutscene (`lab ruinswake`'s) and the chamber awake, or still
 * asleep (its waking is `lab chamberwake`'s).
 */
export async function intoChamber(lab: Lab, { awake = true }: { awake?: boolean } = {}): Promise<void> {
  // (out of it first where a part before this one on a check's kept page left him there: the village's way out of a
  // run leaves him in his room, and the stair was never near)
  if (G.arena.room === 'trials') {
    leaveRoom();
    await lab.until(() => G.arena.room !== 'trials', DOOR_FRAMES, 'he never left the chamber');
  }
  G.profile.records.bestWave = TRIALS_WAVE;
  Object.assign(trialsOf(), { started: false, found: false, touched: false, done: false, key: false, open: false });
  acceptTrials();
  openRuins();
  if (awake) wakeChamber();
  // (a frame for the stones that choke the stair to lift: put on its landing among them, he was pushed out through the
  // back wall and stood behind the door, out of its reach)
  await lab.step(1);
  const crack = villageObject('crack');
  if (!crack) throw new Error('lab: the village has no sunken stair');
  await stand(lab, crack.stand, CRACK.facing + Math.PI);
  await holdThroughDoor(lab, crack, [], null);
  await lab.until(() => G.arena.room === 'trials', DOOR_FRAMES, 'the stair never took him down');
}

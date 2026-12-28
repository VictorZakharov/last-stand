// `lab perf --village --tavern` times the Ember & Oak at the entrance, crossing the hall,
// and where the tavern has an upper floor (a commit without one says so), standing on the landing looking along the
// corridor, walked along it and turned about in the last room. From Kenneth's pictures of 24 December: the slow-game
// report's prompt was up in three of them, all upstairs.
import type { Frame, Lab } from './lab';
import { G } from '../../../src/state';
import { enterRoom } from '../../../src/game/rooms';
import { reliefNow, setAloft } from '../../../src/world/ground';
import { lookingAt } from './houses';

/** frames given to a floor's lamps and pipelines before a phase is timed */
const SETTLE = 90;
/** how long he walks one way along the corridor, and then back (frames) */
const WALK = 60;
/** the landing, looking east along the corridor, and the last room's floor (the room's frame) */
const LANDING: [number, number] = [-3.2, 0.3];
const LAST_ROOM: [number, number] = [2.5, 2.3];

/** Time the approach, hall and upstairs visits on the same page. */
export async function tavernPhases<P>(lab: Lab, time: (name: string, input: (f: number) => Frame) => Promise<P>,
  lines: string[]): Promise<P[]> {
  enterRoom('tavern');
  await lab.until(() => G.arena.room === 'tavern', 3000, 'the tavern never opened');
  await lab.step(SETTLE);
  const pace = (f: number): Frame => ({ keys: f % (WALK * 2) < WALK ? ['w'] : ['s'] });
  await lookingAt(lab, [0.2, 2.6], Math.PI);
  await lab.step(SETTLE);
  const phases = [
    await time('tavern, its hall from the door', () => ({})),
    await time('tavern, walking its hall', pace),
  ];
  if (!reliefNow()?.upper) {
    lines.push('this tavern has one floor: nothing timed upstairs');
    return phases;
  }
  setAloft(true);
  await lookingAt(lab, LANDING, Math.PI / 2);
  await lab.step(SETTLE);
  phases.push(await time('tavern upstairs, along the corridor', () => ({})));
  phases.push(await time('tavern upstairs, walking the corridor', pace));
  setAloft(true);
  await lookingAt(lab, LAST_ROOM, 0);
  await lab.step(SETTLE);
  phases.push(await time('tavern upstairs, in the last room', () => ({ look: [12, 0] })));
  return phases;
}

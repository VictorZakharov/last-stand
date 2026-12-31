// `lab perf --village --attic` times Odo's quest where it draws the most: the hall's attic down its length with the
// shutters open and walked, then the set of his memory (a room of its own, with a village and its people in it) held at
// its fullest shots. Beside `--tavern`, the heaviest room before it.
import type { Frame, Lab } from './lab';
import { G } from '../../../src/state';
import { HORN_SHOTS, SHOT_STARTS, type HornShot } from '../../../src/data/hornFilm';
import { ATTIC } from '../../../src/game/atticQuest';
import { endHornFilm, holdHornFilm, playHornFilm } from '../../../src/game/hornFilm';
import { intoRoomNow, readyEveryRoom } from '../../../src/game/rooms';

/** frames given to a place's lamps and pipelines before it's timed, and how long he walks one way (frames) */
const SETTLE = 90, WALK = 60;
/** the shots timed, and at what share of each: the village's windows lighting, the fight in the breach, the morning */
const HELD: [HornShot['id'], number][] = [['windows', 0.7], ['charge', 0.5], ['dawn', 0.5]];

/** The attic and the memory's shots, each timed by `time`. */
export async function atticPhases<P>(
  lab: Lab, time: (name: string, input: (f: number) => Frame) => Promise<P>,
): Promise<P[]> {
  G.profile.questAttic = ATTIC.done;
  await readyEveryRoom(['attic', 'oldWall']);
  intoRoomNow('attic');
  await lab.step(SETTLE);
  const phases = [
    await time('the attic, down its length', () => ({})),
    await time('the attic, walked', (f) => ({ keys: f % (WALK * 2) < WALK ? ['w'] : ['s'] })),
  ];
  playHornFilm(() => undefined);
  for (const [id, share] of HELD) {
    const k = HORN_SHOTS.findIndex((shot) => shot.id === id);
    holdHornFilm(SHOT_STARTS[k] + share * HORN_SHOTS[k].for);
    await lab.step(SETTLE);
    phases.push(await time(`the memory, ${id}`, () => ({})));
  }
  endHornFilm();
  return phases;
}

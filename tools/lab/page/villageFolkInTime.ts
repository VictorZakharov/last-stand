// `lab village --only folkInTime`: the village's animals and the archers on its towers stand there within seconds of
// the lobby, on a PC with no time to spare (from Victor's play: "animals sometimes not there on load, but on lower
// load, its there"). They and the hall's heroes are let go and queued afresh, the queue held to its least share of a
// frame as a busy PC leaves it, and the frames counted until all of them stand. `canary` leaves them to the queue, as
// they were, behind the heroes.
import { realWait, type Lab } from './lab';
import { G } from '../../../src/state';
import { SLACK, BEHIND } from '../../../src/game/behind';
import { dropHeroesBuilt } from '../../../src/game/hall';
import { animalsNow, forgetAnimals } from '../../../src/game/villageAnimals';
import { forgetSkins } from '../../../src/world/beasts/skinsAhead';
import { FOLK_SOON, folkFrame } from '../../../src/game/villageFolk';
import { forgetWatchmen, WATCHMEN, watchmenPosted } from '../../../src/game/watchtowers';
import { ANIMALS } from '../../../src/data/villageAnimals';
import { perfClock } from '../../../src/ui/perfHud';
import { toLobby } from './hallMoves';
import type { LightsChecked } from './villageLights';

/** the frames they may take: 10 s at the 30 frames a second of a busy PC */
const MOST_FRAMES = 300;
/** a frame as long as a busy PC's (ms): the worker's time is the browser's own */
const FRAME_MS = 33;
/** the most a frame's building of them may take (ms), as `hallBuiltBehind` holds the heroes' */
const MOST_MS = 30;

/** The browser's own clock (the page's `performance.now` is the lab's, which stands still within a frame). */
function realNow(): number {
  return (window as unknown as { __labClock: { realNow: () => number } }).__labClock.realNow();
}

/** What the frames until they stood took. */
interface Wait {
  /** the frame the last animal, and the last archer, stood in; none if they never did */
  animals: number | null;
  archers: number | null;
  /** the frames' building times (ms), the longest first */
  times: number[];
}

/** Frames run until all of them stand, `MOST_FRAMES` at most. */
async function untilTheyStand(lab: Lab): Promise<Wait> {
  const wait: Wait = { animals: null, archers: null, times: [] };
  for (let frame = 1; frame <= MOST_FRAMES; frame++) {
    await lab.step(1);
    await realWait(FRAME_MS);
    wait.times.push(folkFrame.ms);
    if (animalsNow().length === ANIMALS.length) wait.animals ??= frame;
    if (watchmenPosted() === WATCHMEN.length) wait.archers ??= frame;
    if (wait.animals && wait.archers) break;
  }
  wait.times.sort((a, b) => b - a);
  return wait;
}

/** Everyone let go and waited for, the queue given its least share. */
async function gatherAgain(lab: Lab, canary: boolean): Promise<Wait> {
  const { now } = perfClock;
  const { ms } = BEHIND;
  forgetAnimals();
  forgetSkins();
  forgetWatchmen();
  dropHeroesBuilt();
  perfClock.now = realNow;
  BEHIND.ms = SLACK.least;
  FOLK_SOON.on = !canary;
  try {
    return await untilTheyStand(lab);
  } finally {
    perfClock.now = now;
    BEHIND.ms = ms;
    FOLK_SOON.on = true;
  }
}

const said = (frame: number | null): string => (frame ? `all there by frame ${frame}` : 'not all there');

/** The animals and the archers stand within `MOST_FRAMES`, no frame's building of them past `MOST_MS`. */
export async function folkInTime(lab: Lab, canary: boolean): Promise<LightsChecked> {
  await toLobby(lab);
  // (the run left by the pause menu leaves the lobby paused: nothing of the game's frame runs till it's closed)
  if (G.paused) await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(2);
  if (G.paused) throw new Error('lab: village: the lobby stayed paused');
  const wait = await gatherAgain(lab, canary);
  const slowest = wait.times.slice(0, 3).map((ms) => ms.toFixed(1)).join(', ');
  const late = !wait.animals || !wait.archers;
  const lines = [
    `on a busy PC, of ${MOST_FRAMES} frames: ${ANIMALS.length} animals ${said(wait.animals)}, `
      + `${WATCHMEN.length} archers ${said(wait.archers)}`,
    `their longest frames' building: ${slowest} ms (at most ${MOST_MS})`,
  ];
  // (whoever is missing is waited for, so the next check finds the village as it was)
  if (late) await untilTheyStand(lab);
  if (canary) return { lines, problems: [], caught: late, moments: [] };
  const problems: string[] = [];
  if (late) problems.push(lines[0]);
  if (wait.times[0] > MOST_MS) problems.push(`a frame's building of the animals or archers took ${slowest} ms`);
  return { lines, problems, caught: null, moments: [] };
}

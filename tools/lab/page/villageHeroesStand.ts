// `lab village`'s heroes stood on the dais without a held frame: the hall's heroes let go, as a game has them before
// they're built behind the lobby, and the hero stood inside the hall at once, where they're wanted. From play, "FPS is
// not stable, even on high end hardware": a hero wanted before his build was done was finished in that frame, 47 ms of
// the village's stage on a 4070 Ti (trace 0BAM-GTXN), 100 to 200 ms on a phone (PFQA-FY0M). Now he's built next, a
// piece a frame, his plinth empty meanwhile. Each frame's update is timed by the browser's own clock, against a hero
// built whole on the same machine in the same run (a lent PC builds one 2.5 times slower than the owner's). `canary`
// builds a hero whole in one of the frames, as it was.
import { Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { browserFrame } from './gpuTurns';
import { G } from '../../../src/state';
import { Player } from '../../../src/entities/player';
import * as hall from '../../../src/game/hall';
import { behindFrame, priorityWork } from '../../../src/game/behind';
import { perfClock } from '../../../src/core/perfClock';
import { lastFrameParts } from '../../../src/perf/frameParts';
import { CLASS_IDS } from '../../../src/data/classes/index';
import { HALL, TERRACE } from '../../../src/data/village';
import { groundHeight } from '../../../src/world/ground';
import type { LightsChecked } from './villageLights';

/** the frames given for the place to settle, and the most the heroes may take to stand */
const SETTLE = 30;
const STOOD_WITHIN = 900;
/** the longest a frame's update may take while they're built, as a share of a hero built whole (100 to 250 ms on the
 *  owner's PC: finished at once, a frame was one or more) */
const MOST_OF_WHOLE = 0.5;
/** how far inside the hall's door he's stood (m) */
const INSIDE = 4;
/** the frame the canary builds a hero whole in */
const CANARY_FRAME = 3;

/** The browser's own clock (the page's `performance.now` is the lab's). */
function realNow(): number {
  const clock = (window as unknown as { __labClock: { realNow: () => number } }).__labClock;
  return clock.realNow();
}

/** The visibility checks need built displays. A cold boot can have warm programs while the workers are still
 *  assembling the row. Let those workers answer, without waiting for the entire village or forcing a build. */
export async function readyDais(lab: Lab): Promise<void> {
  if (!hall.daisBuilding()) return;
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    for (let i = 0; hall.daisBuilding() && i < STOOD_WITHIN; i++) {
      await lab.step(1);
      await browserFrame();
    }
    if (hall.daisBuilding()) throw new Error('lab: the displays were still building before the visibility check');
  } finally {
    lab.drawing = drawing;
  }
}

/** The last frame's parts of 2 ms or more, as the game timed them. */
function partsSaid(): string {
  return lastFrameParts().filter((part) => part.ms >= 2).map((part) => `${part.name} ${part.ms.toFixed(0)}`).join(', ');
}

/** The hero stood at (x, z). */
function standAt(x: number, z: number): void {
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), Math.PI);
}

/** A hero of another class built whole now and let go (the canary's held frame, and what a frame is held to):
 *  how long it took (ms). */
function buildOneWhole(): number {
  const id = CLASS_IDS.find((other) => other !== G.player.cls.id)!;
  const started = realNow();
  new Player(id, {}, false).dispose();
  return realNow() - started;
}

/** The hall's heroes let go and wanted at once: they stand within `STOOD_WITHIN` frames, no frame held as long as
 *  `MOST_OF_WHOLE` of a hero built whole. */
export async function heroesStandInPieces(lab: Lab, canary: boolean): Promise<LightsChecked> {
  if (G.paused) await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(SETTLE);
  // (stood down and let go, each queued again behind the lobby at its next frame)
  hall.dropHeroesBuilt();
  const wanted = CLASS_IDS.length - 1;
  const built = Player.built;
  standAt(TERRACE.x, HALL.door - INSIDE);
  let longest = 0;
  let slowest = '';
  let frames = 0;
  // (the building behind the lobby timed by the browser's clock, as a player's is: by the lab's, standing still in a
  // frame, every frame built its most pieces, `BEHIND.most`, where a player's stops at `BEHIND.ms`, and no piece was
  // ever named the slowest)
  const clock = perfClock.now;
  perfClock.now = realNow;
  let slowestParts = '';
  let piece = '', pieceMs = 0;
  priorityWork.read = (key, index, ms) => {
    if (ms > pieceMs) {
      pieceMs = ms;
      piece = `${key} #${index}`;
    }
  };
  try {
    while (hall.heroesStanding().length < wanted && frames < STOOD_WITHIN) {
      pieceMs = 0;
      piece = '';
      const started = realNow();
      if (canary && frames === CANARY_FRAME) buildOneWhole();
      // Read at the end of the game callback. Lab.step can then wait for a browser refresh on WebGL2.
      const [took] = await lab.step(1, undefined, () => realNow() - started);
      if (took > longest) {
        longest = took;
        slowest = piece ? `${piece} ${pieceMs.toFixed(1)} ms` : behindFrame.slowest;
        slowestParts = `frame ${frames}: ${partsSaid()}`;
      }
      frames++;
      // Let the browser present this frame before submitting another. The whole game
      // callback, including any synchronous build and the canary, is inside the timing.
      await browserFrame();
    }
  } finally {
    priorityWork.read = null;
    perfClock.now = clock;
  }
  const stood = hall.heroesStanding().length;
  const extra = canary ? 1 : 0;
  // (two, the quicker: the first builds what the heroes share)
  const whole = Math.min(buildOneWhole(), buildOneWhole());
  const line = `the hall's heroes let go and wanted at once: ${stood} of ${wanted} stood within ${STOOD_WITHIN} frames, `
    + `${Player.built - built - extra - 2} heroes built for it, no frame's update over ${MOST_OF_WHOLE} of a hero `
    + 'built whole';
  const held = longest > whole * MOST_OF_WHOLE;
  // (a line of its own, the times differing from run to run: an S25 held a frame of 520 ms here, trace AT6X-8WER)
  const timed = `the longest frame ${longest.toFixed(0)} ms, ${stood} stood after ${frames} frames, a hero whole `
    + `${whole.toFixed(0)} ms (${slowest || 'no piece'}; ${slowestParts})`;
  if (canary) return { lines: [line, timed], problems: [], caught: held, moments: [] };
  const problems: string[] = [];
  if (stood < wanted) problems.push(`${line}: they never stood`);
  if (Player.built - built - 2 <= 0) problems.push(`${line}: none was built (the measure's own: they weren't let go)`);
  if (held) {
    const piece = slowest || 'no piece built behind';
    problems.push(`${line}: a frame took ${longest.toFixed(0)} ms (${piece}; ${slowestParts}), `
      + `a hero whole ${whole.toFixed(0)}`);
  }
  return { lines: [line, timed], problems, caught: null, moments: [] };
}

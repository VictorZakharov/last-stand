// How the fight's loading bar moves and what its line says (readyingSheet.ts draws both): kept free of the page and the
// engine, so Node tests it (`npm run stalls:test`).
//
// The bar never stands still while something is waited for (from play: "main issue is that progress bar froze up for a
// couple of sec in the middle, it should not happen"). A wait on the GPU's process tells how many shaders are done, but
// those that share a compile are done together, seconds apart (a cold portal's bar on the 4070 Ti stood at 52% for 2.4
// s of its 3.6, 4.1 of 5.5): between them the bar creeps on, slower the fuller it is, and never to its end.

/** how fast the bar creeps with nothing told: this long (s) at its first pace would fill it, half of what's left gone
 *  in 5.5 s. A share of what's left, not of its square: near its end, told 90%, the bar crept too slowly to be seen */
const CREEP_S = 8;
/** how much of what's left of a glide goes in its time (`1 - e^-3` of it, as it was drawn before) */
const GLIDE_RATE = 3;
/** the glide of a bar told it's done (s): a room opens two frames after, and at the usual glide its bar was last seen
 *  at 87% (from 71%) or 84% (from 64%), a wait that ended before its bar did */
const DONE_GLIDE = 0.075;
/** nearer its told share than this, the bar is there */
const THERE = 0.001;

/** How the bar goes to its told share: over how long (s), and whether it creeps on while nothing more is told. */
export interface Pace { glide: number; creeps: boolean }

/** How full the bar is `seconds` after it stood `drawn` full, told it's `told` of the way: never less than it was. */
export function barPaced(drawn: number, told: number, seconds: number, { glide, creeps }: Pace): number {
  const over = told < 1 ? glide : Math.min(glide, DONE_GLIDE);
  const glided = drawn + (told - drawn) * Math.min(1, (seconds / over) * GLIDE_RATE);
  const there = told - glided < THERE ? told : glided;
  if (!creeps) return Math.max(drawn, there);
  // (the same however the time is cut into frames)
  const crept = 1 - (1 - drawn) * Math.exp(-seconds / CREEP_S);
  return Math.max(drawn, there, crept);
}

/** a bar told this much less than it's drawn, under another label, is another wait's */
const ANOTHERS = 0.25;

/** Whether a bar `drawn` full begins again at empty: newly up, or its label changed (`relabelled`) to a wait that's
 *  only begun. A label that changes along one wait, the fight's to its battleground's, goes on where it was. */
export const beginsAgain = (drawn: number, told: number, newlyUp: boolean, relabelled: boolean): boolean =>
  newlyUp || (relabelled && told < drawn - ANOTHERS);

/** the least a step's words stay up before another's take their place (ms): shorter, they can't be read */
const READ_MS = 450;

/** the words with their counts left out: a count that goes up is the same step's */
const stepOf = (words: string): string => words.replace(/\d+/g, '#');

/** The words under the bar, each step's held long enough to be read. */
export class StepLine {
  /** what the line says now */
  words = '';
  private since = -Infinity;

  /** The step under way says `words` ('' none: the last stay) at `now` (ms): how long till this is asked again (ms, 0
   *  no need), where the words before haven't been up long enough. */
  say(words: string, now: number): number {
    if (!words || words === this.words) return 0;
    if (stepOf(words) !== stepOf(this.words)) {
      const left = this.words ? this.since + READ_MS - now : 0;
      if (left > 0) return left;
      this.since = now;
    }
    this.words = words;
    return 0;
  }

  /** The bar taken down: its next one begins with no words. */
  clear(): void {
    this.words = '';
    this.since = -Infinity;
  }
}

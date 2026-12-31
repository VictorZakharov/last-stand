// Auto quality's pace, its pure parts (core/quality.ts runs them; tools/lab/test/autoPace.test.mjs tests them): how
// long a level is judged over, when a level a step down left is tried again, and when a smaller screen asks for the
// levels above at once. Read only `AUTO_QUALITY`, so a harness's pace (`lab auto`'s canaries) is theirs too.
import { AUTO_QUALITY, QUALITY_ORDER, type QualityLevel } from '../data/quality.ts';

/** The pace's figures these read (`AUTO_QUALITY` in data/quality.ts, each documented there). */
export type AutoPace = Pick<typeof AUTO_QUALITY, 'window' | 'keepWindow' | 'retry' | 'retryMost' | 'screenDrop'>;

/** The window a level is judged over (s): a trial of the level above kept once `keepWindow` holds the target (it is
 *  left at its first quick window under it), a step down judged over `window`. */
export const judgedOver = (trying: boolean, pace: AutoPace = AUTO_QUALITY): number =>
  trying ? pace.keepWindow : pace.window;

/** A warm-up may cost the CPU several frames. Only sustained GPU pressure merits a temporary lower preset. */
export function warmGpuOverload(shownMs: number, gpuMs: number, readings: number): boolean {
  return readings >= AUTO_QUALITY.gpuFrames && shownMs > 1000 / 25
    && gpuMs > 1000 / 30 && gpuMs > shownMs * AUTO_QUALITY.gpuRoom;
}

/** The play (s) before the level a step down left is tried again, the `tries`-th time this visit (0: the first):
 *  `retry`, twice that each time after, and no more (Infinity) once that passes `retryMost`. A device that can't hold
 *  the level spends a trial's settle and quick window there a few times, fewer and fewer; one that can comes back
 *  within seconds, a second dip's too. */
export function retryWait(tries: number, pace: AutoPace = AUTO_QUALITY): number {
  const wait = pace.retry * 2 ** Math.max(0, tries);
  return wait <= pace.retryMost ? wait : Infinity;
}

/** Whether a step down from a level held `heldFor` s of play is a fresh dip, its tries counted again from none: held
 *  as long as the longest wait, the level held, and its drop is the play's, not the device's edge. */
export const freshDip = (heldFor: number, pace: AutoPace = AUTO_QUALITY): boolean => heldFor >= pace.retryMost;

/** Whether a screen of `now` pixels is `screenDrop` fewer than the `judged` ones its level was judged on (a window
 *  made smaller, moved to a screen of fewer pixels): the levels above are tried at once. None known: no. */
export const screenShrank = (judged: number, now: number, pace: AutoPace = AUTO_QUALITY): boolean =>
  judged > 0 && now > 0 && now < judged * (1 - pace.screenDrop);

/** The level a climb comes back to after a step down left `left`: the higher of it and `before`, the one a climb was
 *  already coming back to (null: none). */
export function comeBackTo(left: QualityLevel, before: QualityLevel | null): QualityLevel {
  if (!before) return left;
  return QUALITY_ORDER.indexOf(before) < QUALITY_ORDER.indexOf(left) ? before : left;
}

/** Whether `level` is at or above `target` (the climb back to it done). */
export const reached = (level: QualityLevel, target: QualityLevel): boolean =>
  QUALITY_ORDER.indexOf(level) <= QUALITY_ORDER.indexOf(target);

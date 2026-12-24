// The developer panel's parts taken out all at once, and the note under them after Profile this spot (panel.ts): what
// they take together and the rest of the frame. Their own times can't be added up for it, as some overlap: a tree's
// leaves go with Trees and with Leaves (marked.ts), and Full resolution is pixels of every other part (#922, from play:
// "on profiling here, the numbers dont add up"). Imports types alone, so `lab:test` runs it in Node.
import type { ScenePart } from '../perf/sceneParts';

/** the name the parts all at once are timed under (no checkbox's) */
export const TOGETHER = 'the parts all at once';

/** `parts` as one part, each put back as it found it (`restore`): what two of them hold is taken out once. */
export function allAtOnce(name: string, parts: ScenePart[]): ScenePart {
  return {
    name,
    change: (on) => {
      for (const part of parts) part.change(on);
    },
    restore: () => {
      for (const part of parts) (part.restore ?? (() => part.change(true)))();
    },
  };
}

/** A time as it was measured (ms), and how far it's known. */
export interface Measured { ms: number; error: number }

/** What the note says (ms): `together`, what the parts take all at once, and `rest`, the frame's time without them,
 *  neither under 0 (both undefined where that wasn't timed: the GPU's clock stopped); `added`, their own times
 *  summed. */
export interface PartsSum { together?: Measured; rest?: number; added: number }

/** The note's figures, of the frame, each part's own time and the parts' time all at once (ms). */
export function partsSum(frame: number, takes: number[], measured?: Measured): PartsSum {
  const added = takes.reduce((sum, one) => sum + one, 0);
  if (!measured) return { added };
  const together = { ms: Math.max(0, measured.ms), error: measured.error };
  return { together, rest: Math.max(0, frame - together.ms), added };
}

/** The panel's note under its parts: the frame and the clock it's by, what the parts take together, the rest, and
 *  why their own times come to another figure. */
export function partsNote(frame: number, { together, rest, added }: PartsSum): string {
  const all = !together || rest === undefined
    ? 'All of them but Full resolution at once weren\'t timed, so the rest of the frame isn\'t known.'
    : 'All of them but Full resolution taken out at once: '
      + `${together.ms.toFixed(1)} ±${together.error.toFixed(1)} ms; the rest, ${rest.toFixed(1)} ms, is what no checkbox `
      + 'takes out.';
  return `The frame here: ${frame.toFixed(1)} ms, drawn again and again with its GPU's work waited out (not the live `
    + 'CPU and GPU above). Beside each part, the frame with it less without; ≈0 where it can\'t be told apart from '
    + `nothing (its ± in its tooltip). ${all} One by one they add up to ${added.toFixed(1)} ms, as some overlap: a `
    + 'tree\'s leaves count in Trees and in Leaves, and Full resolution in every part.';
}

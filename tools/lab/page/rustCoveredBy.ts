// `lab houserule`: what covers the ground he sees where a view breaks the rule, named by its kind of see-through.
// Each kind of a house's parts drawn in the frame as played is hidden in turn, and the blocks still covered that
// then show the ground are its. A picture says where; this names the drawn thing, so a fix starts from it.
import type { seeValue } from '../../../src/core/seeThrough';

/** a kind of see-through, as `seeValue` names one */
export type SeeKind = Parameters<typeof seeValue>[0];

/** What the view's measure lends this one: its frame read, and how it hides a kind and reads a block. */
export interface CoverTools {
  /** the frame as played, its blocks' colours */
  played: Float32Array;
  /** with nothing thinned, and with the houses hidden */
  whole: Float32Array;
  bare: Float32Array;
  /** the blocks still covered over ground he sees */
  covered: readonly number[];
  /** the cover left at a block, 0 to 1, or null where nothing covers it */
  coverLeft: (played: Float32Array, whole: Float32Array, bare: Float32Array, at: number) => number | null;
  /** the frame pictured now, its blocks' colours */
  shoot: (label: string) => Promise<Float32Array>;
  /** a kind's standing meshes hidden, or shown again */
  showKind: (kind: SeeKind, shown: boolean) => void;
}

/** how much less of the cover a block must keep with a kind hidden for that kind to count as covering it */
const DROPS = 0.3;

/** The kinds that cover the blocks still covered, the most first, each with its count: "roof 14 of 16". */
export async function coveredBy(kinds: readonly SeeKind[], tools: CoverTools): Promise<string> {
  const counts: [SeeKind, number][] = [];
  for (const kind of kinds) {
    tools.showKind(kind, false);
    const without = await tools.shoot(`without ${kind}`);
    tools.showKind(kind, true);
    const count = tools.covered.filter((block) => dropsWithout(tools, without, block * 3)).length;
    if (count > 0) counts.push([kind, count]);
  }
  if (!counts.length) return ' (covered by none of a house\'s kinds alone)';
  counts.sort((one, other) => other[1] - one[1]);
  const named = counts.map(([kind, count]) => `${kind} ${count} of ${tools.covered.length}`);
  return ` (covered by ${named.join(', ')})`;
}

/** Whether the cover left at a block falls by `DROPS` or more with a kind hidden. */
function dropsWithout(tools: CoverTools, without: Float32Array, at: number): boolean {
  const before = tools.coverLeft(tools.played, tools.whole, tools.bare, at) ?? 0;
  const after = tools.coverLeft(without, tools.whole, tools.bare, at) ?? 0;
  return before - after >= DROPS;
}

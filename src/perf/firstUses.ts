// What play made at its first use: a thing the game readies ahead (a number's digits painted for the labels, a
// readout's fonts) and that a frame had to make after all. Each is noted here as it's made, whoever asks, so a
// harness tells one made under the loading screen or in a quiet frame from one made in the middle of a fight
// (`npm run lab -- perf --require-hit`), as `PIPELINES.late` does for the engine's pipelines.

/** each thing made at its first use so far, oldest first */
const made: string[] = [];

/** `what` is made now, for the first time in this look. */
export function noteFirstUse(what: string): void { made.push(what); }

/** How many first uses there have been. */
export const firstUses = (): number => made.length;

/** The first uses since there were `count` of them. */
export const firstUsesSince = (count: number): string[] => made.slice(count);

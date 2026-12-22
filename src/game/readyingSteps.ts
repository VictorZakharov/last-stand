// What a loading bar before a fight waited on, step by step: each step of the way in (its foes built, their pipelines,
// the battleground's build...) timed as the page's own `ready <step>` measure, for the stall harness
// (`npm run stalls -- --scenario boot`) and, as the bar comes down, for the performance trace's mark.

/** what every step's measure is named after */
const NAMED = 'ready ';

/** `work` done as the step `name` of a readying. */
export async function readyStep<T>(name: string, work: () => T | Promise<T>): Promise<T> {
  const start = performance.now();
  try {
    return await work();
  } finally {
    performance.measure(NAMED + name, { start });
  }
}

/** `work` done in one go as the step `name` of a readying: a foe's build among the fight's. */
export function readyNow<T>(name: string, work: () => T): T {
  const start = performance.now();
  const made = work();
  performance.measure(NAMED + name, { start });
  return made;
}

/** a step shorter than this (ms) is left out of a mark */
const SAID_FROM_MS = 50;

/** The longer steps done since `from` (the page's clock), each with how long it took, as a mark says them: `fight built
 *  520 ms, crypt built 410 ms`. */
export function readyStepsSince(from: number): string {
  return performance.getEntriesByType('measure')
    .filter((entry) => entry.name.startsWith(NAMED) && entry.startTime >= from && entry.duration >= SAID_FROM_MS)
    .map((entry) => `${entry.name.slice(NAMED.length)} ${Math.round(entry.duration)} ms`)
    .join(', ');
}

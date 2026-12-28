// What a loading bar before a fight waited on, step by step: each step of the way in (its foes built, their pipelines,
// the battleground's build...) timed as the page's own `ready <step>` measure, for the stall harness
// (`npm run stalls -- --scenario boot`) and, as the bar comes down, for the performance trace's mark. A step may say
// what it does, in the words the bar shows under it (from play: "maybe lets display in text what its doing, so people
// have some idea of progress"; `ui/readying.ts`).

/** what every step's measure is named after */
const NAMED = 'ready ';

/** What a step says it does, read again each time the bar is painted: words, or what makes them (a count going up). */
export type StepSays = string | (() => string);

/** the steps under way that say what they do, the latest begun last */
const saying: { says: StepSays }[] = [];
const listeners: (() => void)[] = [];
const changed = (): void => { for (const fn of listeners) fn(); };

/** `fn` called as a step that says something begins or ends. */
export function onStep(fn: () => void): void { listeners.push(fn); }

/** What the latest step under way says it does, '' with none. */
export function stepSaid(): string {
  const says = saying[saying.length - 1]?.says ?? '';
  return typeof says === 'string' ? says : says();
}

/** `work` done while the bar says `says`, untimed: a step of a kind timed on its own. */
export async function sayingStep<T>(says: StepSays, work: () => T | Promise<T>): Promise<T> {
  const step = { says };
  saying.push(step);
  changed();
  try {
    return await work();
  } finally {
    saying.splice(saying.indexOf(step), 1);
    changed();
  }
}

/** `work` done as the step `name` of a readying, the bar saying `says` meanwhile. */
export async function readyStep<T>(name: string, work: () => T | Promise<T>, says: StepSays = ''): Promise<T> {
  const start = performance.now();
  try {
    return await (says ? sayingStep(says, work) : work());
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
  const steps = performance.getEntriesByType('measure')
    .filter((entry) => entry.name.startsWith(NAMED) && entry.startTime >= from && entry.duration >= SAID_FROM_MS)
    .map((entry) => `${entry.name.slice(NAMED.length)} ${Math.round(entry.duration)} ms`);
  // The door hold can start a build before the bar. Record only the milestones reached under it,
  // relative to when it appeared, so concurrent work is never counted twice.
  const prefix = 'room castle: ';
  for (const entry of performance.getEntriesByType('mark')) {
    if (entry.startTime < from || !entry.name.startsWith(prefix)) continue;
    const phase = entry.name.slice(prefix.length);
    if (phase.endsWith('%')) continue;
    steps.push(`${phase} +${Math.round(entry.startTime - from)} ms`);
  }
  return steps.join(', ');
}

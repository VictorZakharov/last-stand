// Approximate milliseconds of work in order, measured from the loading screen
// with stalls --scenario boot --cold-return --stay. A zero skips that step.
// Columns are WebGPU first and saved, then WebGL2 first and saved.
// WebGL2 can spend much longer linking during the lamps, hero and fight.
const steps = {
  'Forging the arena':          [1000, 1000, 1000, 1000],
  'Raising the walls':          [2500, 2200, 2500, 2500],
  'Kindling the lamps':         [1200, 1100, 5500, 5500],
  'Summoning the hero':         [1800,  900, 5500, 5500],
  'Conjuring spells':           [ 170,  170,  200,  200],
  'Readying the hall':          [ 300,    0, 1200,    0],
  'Warming the hearth':         [   0, 1000,    0, 1200],
  'Raising the hall of heroes': [  20,    0,  800,    0],
  'Mustering the foes':         [   0,    0, 1500, 1500],
  'Readying the fight':         [   0,    0, 1500, 1500],
  'Setting the square':         [  20,   20,   30,   30],
  'Lighting the lobby':         [1200,  550, 1200, 1200],
} as const;

export type LoadingStep = keyof typeof steps;

/** Estimate the visible fraction at the end of the next short CSS transition.
 *  Account for the logo in the midpoint, then finish the bar before it blows. */
export function loadingFraction(step: LoadingStep, returning: boolean, linking: boolean,
  elapsed: number, inStep: number, completed: number, exitMs: number, heroPending = false): number {
  const path = (linking ? 2 : 0) + (returning ? 1 : 0);
  let before = 0, after = 0, reached = false;
  for (const [label, costs] of Object.entries(steps)) {
    if (label === step) { reached = true; continue; }
    if (reached) after += costs[path];
    else before += costs[path];
  }
  // Use this boot's speed so far, smoothing out a single fast or slow
  // device request with 1.5 seconds at the reference speed.
  const pace = Math.max(0.5, Math.min(4, (elapsed - inStep + 1500) / (before + 1500)));
  const duration = steps[step][path] * pace;
  // Keep a little time for a step running over its estimate. A real
  // pipeline completion can reduce the time left sooner.
  const left = Math.min(duration * (1 - completed), Math.max(duration * 0.15, duration - inStep));
  // If the model workers outlast village construction, a first visit's
  // hero step can take 6–8 s. Drop the allowance as soon as the parts arrive.
  const waiting = heroPending && !linking ? (returning ? 900 : 3000) * pace : 0;
  const work = elapsed + left + after * pace + waiting;
  const halfway = (work + exitMs) / 2;
  const share = elapsed <= halfway ? elapsed / (work + exitMs)
    : 0.5 + 0.5 * (elapsed - halfway) / (work - halfway);
  return Math.min(0.96, share);
}

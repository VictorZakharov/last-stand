// Approximate milliseconds of work in order, measured from the loading screen
// with stalls --scenario boot --cold-return --stay. A zero skips that step.
// Columns are a first visit and a saved one, on either backend: WebGL2 takes
// WebGPU's path, its programs linked aside (engine/webglAside.ts).
const steps = {
  'Forging the arena':          [1000, 1000],
  'Raising the walls':          [2500, 2200],
  'Kindling the lamps':         [1200, 1100],
  'Summoning the hero':         [1800,  900],
  'Conjuring spells':           [ 170,  170],
  'Readying the hall':          [ 300,    0],
  'Warming the hearth':         [   0, 1000],
  'Raising the hall of heroes': [  20,    0],
  'Setting the square':         [  20,   20],
  'Lighting the lobby':         [1500, 1100],
} as const;

export type LoadingStep = keyof typeof steps;

/** Estimate the visible fraction at the end of the next short CSS transition.
 *  Account for the logo in the midpoint, then finish the bar before it blows. */
export function loadingFraction(step: LoadingStep, returning: boolean,
  elapsed: number, inStep: number, completed: number, exitMs: number, heroPending = false): number {
  const path = returning ? 1 : 0;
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
  const waiting = heroPending ? (returning ? 900 : 3000) * pace : 0;
  const work = elapsed + left + after * pace + waiting;
  const halfway = (work + exitMs) / 2;
  const share = elapsed <= halfway ? elapsed / (work + exitMs)
    : 0.5 + 0.5 * (elapsed - halfway) / (work - halfway);
  return Math.min(1, share);
}

// Each uninterrupted glide gets a little travel even when a slower step moves the
// estimate back. Spend at most a fraction of the remaining track so a completed
// batch of shaders can't leave the bar parked while the lobby is still loading.
export const TRAVEL_MS = 400;
export function loadingTarget(previous: number, estimate: number): number {
  const remaining = 1 - previous;
  const least = Math.min(0.006, remaining * 0.05);
  const most = Math.min(0.08, remaining * 0.14);
  return previous + Math.max(least, Math.min(most, estimate - previous));
}

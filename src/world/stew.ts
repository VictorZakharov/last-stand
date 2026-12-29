// All distances in the supper table's frame are in metres. The stirring end
// describes an oval beneath the surface, carried round by the hand above it.
export const SOUP_Y = 0.951;
export const SOUP_X = -0.07;
export const soupZ = (child: boolean) => child ? 0.512 : 0.612;
export const TAKE_SPOON = 0.86;
export const HANDLE = 0.19;
const TURN = 2 * Math.PI;
const PERIOD = TURN / 3.5;

function ease(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export function stirring(t: number, duration: number) {
  const strength = ease((Math.min(t, duration - t) - TAKE_SPOON) / 0.64);
  if (!strength) return { across: 0, away: 0, strength };
  const phase = 3.5 * (t - TAKE_SPOON);
  return { across: strength * Math.sin(phase), away: strength * Math.cos(phase), strength };
}

/** At rest the head sits at the bottom and the shaft leans on the near
 * lip. Lift clear of the rim before circling. The grip stays on one spot. */
export function spoonPath(t: number, duration: number, child: boolean) {
  const { across, away, strength } = stirring(t, duration);
  const lift = ease((Math.min(t, duration - t) - TAKE_SPOON) / 0.48);
  return {
    x: 0.052 * across,
    y: 0.8775 + 0.054 * lift + 0.007 * strength,
    z: -0.016 - (child ? 0.001 : 0.013) * lift + 0.029 * away,
    pitch: -0.945 + (child ? 0.064 : 0.385) * lift - 0.135 * away,
    roll: -0.107 * across,
  };
}

/** The broth trails the wood. Leave it still at the edges of the motion,
 * even if a guest enters the room in the middle of a turn. */
export function current(t: number, duration: number) {
  const run = duration - 2 * TAKE_SPOON - 0.22;
  const clock = t - TAKE_SPOON - 0.22;
  if (clock <= 0 || clock >= run) return 0;
  const u = clock / run;
  const turns = Math.max(1, Math.round(run / 4.8));
  // Smooth spin-up and drag at the end. A whole number of turns returns
  // each leaf to the resting layout, without resetting it on the last frame.
  return TURN * turns * (u - Math.sin(TURN * u) / TURN);
}

/** Push liquid on the far stroke. Stop before the hand sets the handle down. */
export function stirCues(before: number, now: number, duration: number, play: (at: number) => void) {
  const stop = duration - TAKE_SPOON - 0.54;
  for (let i = 0; ; i++) {
    const at = TAKE_SPOON + (i + 0.375) * PERIOD;
    if (at > stop || at > now) break;
    if (at > before) play(at);
  }
}

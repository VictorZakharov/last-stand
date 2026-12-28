// A dash that goes through the foes' own bodies (Bloodrush): how far a frame may push the hero and a foe out of each other,
// as it runs and just after. Of numbers alone, as the fight server's copy of a hero (headless/heroCopy.ts) goes by it too.

/** the push-off before Bloodrush goes (s) */
export const RUSH_BRACE = 0.1;
/** how long after such a dash (s), and how fast (m/s), he and those he stopped in are eased apart */
const PARTED = { eases: 0.5, speed: 5 };

/** How long a Bloodrush takes from its push-off to its stop (s). */
export const rushTime = (def: { range?: number; speed?: number }): number => RUSH_BRACE + (def.range ?? 0) / (def.speed || 1);

/** The most a frame of `dt` s may push them apart (m): nothing as the dash runs, only so fast for a moment past its end (one he
 *  stopped in was flung out of him in a frame), then all it takes. `past`: how long ago it ended (s, under 0 as it runs). */
export function pushMost(past: number, dt: number): number {
  if (past < 0) return 0;
  return past < PARTED.eases ? PARTED.speed * dt : Infinity;
}

/** The terrace the hall of heroes stands on: its middle across (x), its front edge (z), its back (z), its half width
 *  (x), how high it is; the stair up its middle (half width, and where its foot is, z) */
export const TERRACE = { x: -1.5, front: -11, back: -22, half: 10.5, high: 1.6, stairHalf: 2.4, stairFoot: -7.8 };
/** the steps of a stair: how high each rises (m), the same for every stair (a man's step) */
export const STEP_RISE = 0.16;
export const HALL_STEPS = Math.round(TERRACE.high / STEP_RISE);
export const HALL_RUN = (TERRACE.stairFoot - TERRACE.front) / HALL_STEPS;

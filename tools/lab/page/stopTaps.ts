// A foot tapping on the spot once the body has stopped: put down where and as it already stood, more than once running.
// A standing step moves a foot to where it should stand, or turns it there as he turns on the spot, so one that did
// neither has nothing left to do; taken again and again, its landing and the spot it is held to are not the same place
// (`LegIK`'s `tendPlantedFoot`).

/** a step that lands this near where it left moved the foot nowhere (m) */
const NOWHERE = 0.02;
/** and one that turned it less than this turned it nowhere (rad: turning on the spot to aim, a foot turns 25 to 30
 *  degrees a step) */
const TURNED_NOWHERE = 0.1;

/** A step as this reads it: its foot, where its ankle left the ground and came down (m), and how far the foot turned
 *  over it (rad). */
export interface TapStep {
  foot: number;
  from: { x: number; z: number };
  to: { x: number; z: number };
  turned: number;
}

/** The most steps running, of those taken once the body was still, in which one foot came down where and as it
 *  already stood. One is a stance settled; two are a tap. */
export function tapsRunning(steps: readonly TapStep[]): number {
  let most = 0;
  const running = [0, 0];
  for (const step of steps) {
    const moved = Math.hypot(step.to.x - step.from.x, step.to.z - step.from.z);
    const nowhere = moved < NOWHERE && Math.abs(step.turned) < TURNED_NOWHERE;
    running[step.foot] = nowhere ? running[step.foot] + 1 : 0;
    most = Math.max(most, running[step.foot]);
  }
  return most;
}

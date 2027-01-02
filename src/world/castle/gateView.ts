import { GATE } from '../../data/castlePlan.ts';
import { DELIVERY } from './freightRoute.ts';

/** The gate lane must still work when both patrols take shelter. */
export const GATE_POSTS = {
  bridge: { x: 8.91, z: 30.95 },
  sergeant: [GATE.x + 1.25, GATE.z - GATE.deep + 0.8],
  patrol: [GATE.x - 1.25, GATE.z - GATE.deep + 0.92],
} as const;

/** A sentry and both drum archers stand on one cuttable gatehouse mesh. */
export function onGatehouse(x: number, z: number) {
  return Math.abs(x - GATE.x) < GATE.half && Math.abs(z - GATE.z) <= GATE.deep
    || Math.hypot(Math.abs(x - GATE.x) - GATE.drum.apart, z - GATE.drum.z) < GATE.drum.r;
}

// Pick up an escort waiting in the open lane on the donkey's right.
// Someone still out on the bridge keeps control and can follow on foot.
export function besideGate(x: number, z: number) {
  return x > GATE.x + 0.68 && x < GATE.x + 2.1 && z > GATE.z + GATE.deep + 2.5 && z < GATE.z + 10;
}

/** The first view follows the grille up. Cut under the arch only once
 * the bars are fully clear, then track backwards towards the ward. */
export function gateView(time: number, axle: number) {
  const behind = time < DELIVERY.admitted + 2.6;
  return {
    behind, x: GATE.x + (behind ? 0.28 : 0.12), y: behind ? 2.15 : 1.68,
    z: axle + (behind ? 3.6 : -5.85),
    lookZ: axle - 1.55,
  };
}

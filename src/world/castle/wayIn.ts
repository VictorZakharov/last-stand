// The road the merchant's cart comes in by, from behind the ridge to the bridge: the cart's route (`freightRoute.ts`) and the
// land it lies on (`pass/lie.ts`, level under its wheels) read the same points. Plain numbers, for a worker.
import { GATE, type Spot } from '../../data/castlePlan.ts';

/** the gate's sill, under the bars */
export const SILL: Spot = [GATE.x, 33.2];
/** From behind the ridge to the bridge, clear of its rails before turning. */
export const PASS_ROAD: Spot[] = [[25.1, 62], [21, 62], [15, 61], [9, 56], [7, 50], [7, 44], [7, 37], SILL];

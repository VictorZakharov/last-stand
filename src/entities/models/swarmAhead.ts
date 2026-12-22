// A foe kind's swarm (swarmBank.ts) baked a step at a time ahead of its need, as rigPool.ts builds the kind's first
// rig. A module of its own, filled by swarmBank.ts as it loads: a fight with nothing drawn has no swarm, and swaps
// that module for a stub (server/patch) which has no steps to offer.
import type { CrowdBody } from './crowd';

/** the kind's swarm baked from its first body, a few of its poses or a few thousand of its vertices a step */
export const SWARM_AHEAD: {
  steps: ((type: string, body: CrowdBody) => Generator<void, unknown, undefined>) | null;
} = { steps: null };

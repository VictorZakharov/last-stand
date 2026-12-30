// The sizes of what stands on the village's square, apart from what builds it (fountainStone.ts, fireRing.ts): the
// minimap draws by them, in a worker too, which has none of the engine.

/** the fountain's basin: its outer radius, its rim's width, how high the rim, the water and the floor stand (m) */
export const FOUNTAIN = { r: 2.75, rim: 0.36, high: 0.72, water: 0.57, floor: 0.08 };
/** the campfire's ring: how many stones, how far out their middles lie from the fire's (m), and how much either varies */
export const FIRE_RING = { count: 13, radius: 0.8, wander: 0.06 };

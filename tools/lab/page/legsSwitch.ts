// How long his legs take to ease between two stands (`LEGS_EASE`, src/entities/models/legsEase.ts) where the commit has
// it, and one of its own where it hasn't: an A/B copies the lab's page code into the other commit's tree, and a module
// imported by name that the tree hasn't got stops every command loading there (`coop --ab` too, by `sit.ts`).
type LegsModule = typeof import('../../../src/entities/models/legsEase');

const found = Object.values(import.meta.glob<LegsModule>('../../../src/entities/models/legsEase.ts', { eager: true }))[0];

/** The ease a canary lets go of: the game's, or none read where the commit has none. */
export const LEGS_EASE: { takes: number } = found?.LEGS_EASE ?? { takes: 0 };

// The village's birds: which there are, where each feeds and where it flies up to (game/villageBirds.ts flies them,
// world/birds/model.ts makes them). From Kenneth: "add birds that fly around, if you come to they they fly away to
// branch house or other part of map, then fly back and do what they were doing before".
import type { BirdKind } from '../world/birds/model';
import type { PerchLimb } from '../world/perchLimbs';

/** A place a bird comes down at: a spot of ground; what's highest there, a roof's ridge (`ridge` the way it runs, rad, 0
 *  along z); or the bare limb a tree has there for it (`limb`: world/perchLimbs.ts grows it). */
export interface BirdPlace { x: number; z: number; ridge?: number; limb?: PerchLimb }
const ridge = (x: number, z: number, runs: number): BirdPlace => ({ x, z, ridge: runs });
/** A limb on the tree at (x, z), `high` up it, out along `way` (m, rad). */
const limb = (x: number, z: number, high: number, way: number, long = 1.25): BirdPlace => ({ x, z, limb: { x, z, high, way, long } });
/** A company of birds of one kind: where they feed, the ground they go on to, and what they fly up to. */
export interface Flock { kind: Exclude<BirdKind, 'swallow'>; n: number; feeds: BirdPlace; also: BirdPlace; perches: readonly BirdPlace[] }

export const FLOCKS: readonly Flock[] = [
  { kind: 'dove', n: 3, feeds: { x: -3.5, z: 4 }, also: { x: 4.5, z: 4 }, perches: [ridge(-18.15, -3.1, 1.79), ridge(-18, -7.61, 1.79), ridge(20.55, 2.62, 4.61)] },
  { kind: 'robin', n: 1, feeds: { x: -12, z: 2.5 }, also: { x: -11, z: -16 }, perches: [limb(-12.1, 11.9, 2.6, 3.14), limb(-11.7, -8.9, 2.9, 0.6)] },
  { kind: 'robin', n: 1, feeds: { x: 18, z: 18 }, also: { x: 13, z: 21 }, perches: [limb(21.7, 23.3, 2.9, 3.85), limb(11.7, 29.1, 2.9, 2.75)] },
  { kind: 'finch', n: 3, feeds: { x: -45, z: -19 }, also: { x: -28, z: 7 }, perches: [limb(-29.8, -10.6, 2.7, 0.2, 1.35), limb(-53.1, -20.6, 2.9, 1.37, 1.4), ridge(-50.15, -11.6, 2.77)] },
  { kind: 'blackbird', n: 1, feeds: { x: -12, z: 17 }, also: { x: -21, z: 7.5 }, perches: [ridge(-13.11, 23.4, 4.18), limb(-17.6, 14.7, 2.8, 1.4)] },
  { kind: 'blackbird', n: 1, feeds: { x: 22, z: -9.5 }, also: { x: 18.5, z: -6.5 }, perches: [limb(16.6, -14.6, 2.7, 0.88), ridge(19.08, -21.95, 1.22)] },
  { kind: 'magpie', n: 2, feeds: { x: -42, z: -31 }, also: { x: 8, z: -21 }, perches: [limb(-40.2, -36.2, 3.1, -0.35, 1.5), ridge(-27.68, -28.16, 1.87), ridge(18.07, -22.32, 1.22)] },
];
/** how many swallows hawk over the roofs, never coming down */
export const SWALLOWS = 4;

/** How a kind goes: over the ground in the air (m/s), how often it beats its wings (a second), how near a hero walking
 *  up to it may come, and one stood still (m), and whether it walks where the others hop. */
export interface BirdHabits { flies: number; beats: number; shy: number; still: number; walks?: true }
export const BIRD_HABITS: Record<Flock['kind'], BirdHabits> = {
  robin: { flies: 6.4, beats: 9.5, shy: 2.7, still: 1.1 },
  finch: { flies: 6.6, beats: 10, shy: 3.4, still: 1.7 },
  blackbird: { flies: 7.2, beats: 7, shy: 3.6, still: 1.8 },
  dove: { flies: 8.2, beats: 5.6, shy: 2.6, still: 1.2, walks: true },
  magpie: { flies: 7, beats: 5.2, shy: 4.4, still: 2.4, walks: true },
};

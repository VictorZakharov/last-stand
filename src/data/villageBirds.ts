// The village's birds: which there are, where each feeds and where it flies up to (game/villageBirds.ts flies them,
// world/birds/model.ts makes them). From Kenneth: "add birds that fly around, if you come to they they fly away to
// branch house or other part of map, then fly back and do what they were doing before".
import type { BirdKind } from '../world/birds/model';

/** A place a bird comes down at: the ground (`up` none), or whatever the village has highest there, a roof's ridge or
 *  a tree's fork. */
export interface BirdPlace { x: number; z: number; up?: true }
/** A company of birds of one kind: where they feed, the ground they go on to, and what they fly up to. */
export interface Flock { kind: Exclude<BirdKind, 'swallow'>; n: number; feeds: BirdPlace; also: BirdPlace; perches: readonly BirdPlace[] }

export const FLOCKS: readonly Flock[] = [
  { kind: 'dove', n: 3, feeds: { x: -5, z: 6 }, also: { x: 7, z: 6 }, perches: [{ x: -18.15, z: -3.1, up: true }, { x: -18, z: -7.61, up: true }, { x: 20.55, z: 2.62, up: true }] },
  { kind: 'robin', n: 1, feeds: { x: -12, z: 2 }, also: { x: -11, z: -16 }, perches: [{ x: -12.1, z: 11.9, up: true }, { x: -11.7, z: -8.9, up: true }] },
  { kind: 'robin', n: 1, feeds: { x: 18, z: 18 }, also: { x: 13, z: 21 }, perches: [{ x: 21.7, z: 23.3, up: true }, { x: 11.7, z: 29.1, up: true }] },
  { kind: 'finch', n: 3, feeds: { x: -45, z: -19 }, also: { x: -28, z: 7 }, perches: [{ x: -29.8, z: -10.6, up: true }, { x: -53.1, z: -20.6, up: true }, { x: -50.15, z: -11.6, up: true }] },
  { kind: 'blackbird', n: 1, feeds: { x: -12, z: 17 }, also: { x: -21, z: 7 }, perches: [{ x: -13.11, z: 23.4, up: true }, { x: -17.6, z: 14.7, up: true }] },
  { kind: 'blackbird', n: 1, feeds: { x: 22, z: -10 }, also: { x: 18, z: -7 }, perches: [{ x: 16.6, z: -14.6, up: true }, { x: 19.08, z: -21.95, up: true }] },
  { kind: 'magpie', n: 2, feeds: { x: -42, z: -31 }, also: { x: 8, z: -21 }, perches: [{ x: -40.2, z: -36.2, up: true }, { x: -27.68, z: -28.16, up: true }, { x: 18.07, z: -22.32, up: true }] },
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

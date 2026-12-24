// The village's kitchen garden and its potting shed: where they stand and how they're laid out (built in
// world/places/garden.ts). From review: "Garden patch need to be more thought out logistically. Maybe a greenhouse
// nearby (we can make it pretty)"; and from Kenneth: "Greenhouse might be too modern for the time", a shed since. Its gate faces the henhouse's green, so the hens' ground is outside the fence and
// their muck a few steps from the compost; every bed is reached from a path on two sides; the shed's trough fills
// the water butt by the gate, and its door opens on the middle path.

/** Its middle (m), and half its fence's length and depth: laid square to the village's axes, x across it, z away from
 *  the green. Between the training yard's fence, whose far corner is half a metre off, and the palisade. */
export const GARDEN = { x: 23.5, z: 26.5, halfX: 4.95, halfZ: 2.65 };
/** The gate in the green's side of the fence: its middle (x of the garden's own) and half its width (m). */
export const GATE = { x: 0.72, half: 0.62 };
/** The raised beds, each a middle, a length and a depth (m, the garden's own), and what's grown in it. */
export type Crop = 'beans' | 'cabbages' | 'pumpkins' | 'roots';
export interface Bed { x: number; z: number; long: number; deep: number; crop: Crop }
export const BEDS: readonly Bed[] = [
  { x: -3.7, z: -1.55, long: 1.9, deep: 1.7, crop: 'cabbages' },
  { x: -1.0, z: -1.55, long: 1.9, deep: 1.7, crop: 'roots' },
  { x: -3.7, z: 1.55, long: 1.9, deep: 1.7, crop: 'beans' },
  { x: -1.0, z: 1.55, long: 1.9, deep: 1.7, crop: 'pumpkins' },
];
/** The potting shed: its middle, half its length (along x, its door in the end toward the beds) and depth, its stone foot's
 *  height, the rail its sides are open over, its eaves and its ridge (m), and half its doorway. */
export const SHED = { x: 3.05, z: 0, halfX: 1.75, halfZ: 1.45, foot: 0.26, sill: 1.12, eaves: 2.0, ridge: 2.95, door: 0.55 };

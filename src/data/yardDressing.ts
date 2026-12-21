// What the training yard is dressed with, and where: each side of it one class's practice ground, all along its fence, so
// the middle stays open for fighting. In the yard's own frame (x across, z from its gate's side to its back:
// `yardToWorld`). Built by world/places/yard.ts, its ground worn by world/village.ts `meadowMask`, drawn from above by
// ui/villageMinimap.ts.
import type { Spot } from './village';

export interface YardPiece {
  /** where its middle stands */
  at: Spot;
  /** which way its face looks (rad, about y: 0 to the yard's back) */
  facing: number;
}

const EAST = Math.PI / 2, WEST = -Math.PI / 2, SOUTH = Math.PI;

export const YARD_DRESSING = {
  /** the archers' straw targets on their easels, and the board their toes stand to */
  butts: [{ at: [8.95, -2.9], facing: WEST }, { at: [8.95, -0.7], facing: WEST }] as readonly YardPiece[],
  toeBoard: { at: [2.9, -1.8] as Spot, long: 3.6 },
  /** the mages' standing stone, burnt and split by what's thrown at it */
  stone: { at: [-9.0, -0.9], facing: EAST } as YardPiece,
  /** the warriors' posts: the quintain (a shield and a sandbag on a swinging arm) across the back corner, a pell by it */
  quintain: { at: [-8.3, 6.05], facing: SOUTH - Math.PI / 4 } as YardPiece,
  pell: { at: [-6.35, 6.6], facing: SOUTH } as YardPiece,
  /** straw bales in the other back corner */
  bales: [
    { at: [8.75, 6.85], facing: 0.03 }, { at: [8.72, 6.2], facing: -0.05 }, { at: [8.8, 5.52], facing: 0.1 },
    { at: [7.5, 6.9], facing: 1.42 },
  ] as readonly YardPiece[],
  /** the mending table and the water barrel, inside the gate's fence */
  table: { at: [1.5, -6.95], facing: 0 } as YardPiece,
  water: [3.1, -6.95] as Spot,
  /** the tally board, and the barrel of wooden weapons beside it */
  tally: { at: [-8.35, -7.05], facing: 0 } as YardPiece,
  wasters: [-9.2, -6.0] as Spot,
  /** the sparring ring's stones, set flush in the ground */
  ring: { at: [0, -1.5] as Spot, r: 2.2, stones: 30 },
  /** each class's banner, on its side of the fence */
  banners: [
    { id: 'ranger', at: [9.62, -4.6], facing: WEST + 0.35 }, { id: 'mage', at: [-9.62, -2.9], facing: EAST - 0.35 },
    { id: 'warrior', at: [-9.62, 4.0], facing: EAST + 0.35 },
  ] as readonly (YardPiece & { id: 'ranger' | 'mage' | 'warrior' })[],
  /** the shields hung on the back fence, by class */
  shields: [{ id: 'warrior', x: -2.45 }, { id: 'mage', x: 2.4 }, { id: 'ranger', x: 5.65 }] as const,
  /** two lamps as the streets', outside the fence, each hung over it into the yard (two of the 24 the lit shaders have:
   *  the yard's far half was black by night) */
  lamps: [{ at: [10.35, 2.4], into: -1 }, { at: [-10.35, 2.0], into: 1 }] as readonly { at: Spot; into: number }[],
};

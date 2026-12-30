// The ladder in the Hall of Heroes, up to its attic's hatch: two poles leaned off the front wall's side, a rung every
// 33 cm where the climb's hands and feet meet them (data/ladders.ts), hooks over the hatch's edge and the hatch's frame.
import { HALL_LADDER } from '../../data/ladders';
import { ladder } from '../ladder';
import type { PlaceKit } from '../placeKit';

export function build({ scene, M, obstacles }: PlaceKit): void {
  ladder(scene, HALL_LADDER, { pole: M.freeTimber, rung: M.freePlanks, iron: M.iron }, 0, HALL_LADDER.top - 0.05);
  const { x, y, z, rail, lean } = HALL_LADDER;
  // (what a hero walking the hall meets of it: as high as he is, no further)
  for (const side of [-1, 1]) for (const up of [0.1, 0.9, 1.7]) {
    obstacles.push({ x: x + side * rail, z: z - Math.sin(lean) * up, r: 0.1, h: y + up + 0.5 });
  }
}

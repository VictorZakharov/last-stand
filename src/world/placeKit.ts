// What a place of the village is built with (world/places/<id>.ts `build`, world/places.ts): the village's scene, its
// wall, its materials, what stands (circles) and its updaters, each a place adds to as the village's own builder does.
// Types alone, so a place's module imports nothing of the village's builder.
import type { Node, Vec3 } from '../engine/api/index.ts';
import type { Mats } from './village';
import type { Wall } from './wall';
import type { Updater } from './props';
import type { Obstacle } from '../types';

/** The village as a place is built into it. */
export interface PlaceKit {
  scene: Node;
  wall: Wall;
  /** the village's materials (shared: a place in them is thinned and lit as everything round it) */
  M: Mats;
  /** what stands, as circles: a place's own pushed here, before the lamps keep off them */
  obstacles: Obstacle[];
  /** each frame's work of what moves (a flame, a flag) */
  updaters: Updater[];
  /** a floor raised over the ground: the box (x0, z0, x1, z1) and its height at each point of it, 0 where it isn't */
  raise: (x0: number, z0: number, x1: number, z1: number, height: (x: number, z: number) => number) => void;
  /** where a chimney of its own smokes (world space), smoking with the cottages' */
  chimneys: Vec3[];
  /** told each hour the village is lit for: `day` 0 (night) to 1 (day), and how far its lamps are lit (0 to 1) */
  hours: ((day: number, lamps: number) => void)[];
  /** A moving part drawn over the village's static shadows. */
  movesInShadows?: (part: Node) => void;
}

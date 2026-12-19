// What a material thins by, as it's marked where it's built and read where it's merged (world/stillMerge.ts,
// world/wall.ts): the marks alone, apart from core/seeThrough.ts, which thins by them and is tuned as the game runs. A
// room's builder loads this, and a worker may build a room (#1506): it names nothing of the page.
import { Attribute, type Material, type Mesh, Vec3, type Vec2, type Vec4 } from '../engine/api/index.ts';

/** a reach under this is something's own, placed by its middle (`seeFade`'s `seeOn`) */
export const PLACED_BY_MIDDLE = 1e4;
/** the attribute that keeps each part's middle (its object's place in the world) through a merge into one mesh: the
 *  village's still meshes are drawn merged (`mergeStill` in world/stillMerge.ts), each at the origin */
export const MIDDLE_ATTRIBUTE = 'seeAt';

/** Whether what's drawn in `material` thins by its own middle, read from `MIDDLE_ATTRIBUTE` (a kind with a reach). */
export function thinsByMiddle(material: Material | Material[]): boolean {
  if (Array.isArray(material)) return false;
  const see = (material as { seeThrough?: SeeThrough }).seeThrough;
  return see?.reach !== undefined;
}

/** `mesh` given its place in the world as every vertex's middle (`MIDDLE_ATTRIBUTE`), on a copy of its geometry of
 *  its own (a geometry is shared by every column). */
export function keepMiddle(mesh: Mesh): void {
  const at = new Vec3().setFromMatrixPosition(mesh.matrixWorld);
  const geometry = mesh.geometry.clone();
  const count = geometry.attributes.position.count;
  const middles = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) at.toArray(middles, i * 3);
  geometry.setAttribute(MIDDLE_ATTRIBUTE, new Attribute(middles, 3));
  mesh.geometry = geometry;
}

/** What a material dissolves by, as the engine reads it off the material (`SeeThrough`): the followed character,
 *  and its kind's hole and floor. */
export interface SeeThrough {
  focus: { value: Vec3 };
  k: { value: Vec4 };
  minY: { value: number };
  across: { value: number };
  whole: { value: number };
  ramp: { value: number };
  reach?: { value: Vec2 };
  /** of a cover with a `reach`: how high it stands over its floor (m). Where it stands between the camera and him
   *  all of it is a ghost, foot to top, by that height */
  high?: number;
  /** of a cover with `walls`: never gone whole. Where its wall would be (he stands in its room, or before its door
   *  seeing in), all of it is the rule's ghost instead: what keeps him out of where it stands, a door's leaves */
  stays?: boolean;
  room?: { value: Vec4 };
  door?: { value: Vec4 };
  doorOn?: { value: number };
  blended?: boolean;
  cover?: boolean;
  floor?: number;
  floorBoxes?: readonly (readonly [number, number, number, number])[];
  /** of a cover: its floor read off the sight's floors map (`Kind.floorMap`) */
  floorMap?: boolean;
  roofs?: readonly [number, number, number, number];
  walls?: readonly [number, number, number, number];
  porch?: readonly [number, number, number, number];
  nearGone?: boolean;
  pale?: boolean;
  oneLayer?: boolean;
  sight?: boolean;
  sightShare?: number;
  sightOn?: { value: number };
  /** draws only what's left whole of it, for its depth (`depthOfWhatStaysWhole`) */
  wholeOnly?: boolean;
  /** of `wholeOnly`: thinned past this it writes no depth (a uniform's for the hall's columns, `COLUMN_STILL`) */
  stillWhole?: number | { value: number };
}

/** Whether `material` thins by blending: drawn blended, it's as solid as what's opaque, to a body or a shot. */
export const thinsByBlending = (material: Material): boolean =>
  (material as { seeThrough?: SeeThrough }).seeThrough?.blended === true;

// How far a hero still has to walk along a way planned for him, by which a walk to a seat is told to be getting on
// (`sitting.ts`). Straight to the seat won't do: a bed in the next room is 2 m off through the wall and 9 m round by
// the doors, and he comes no nearer to it for most of the walk.

/** The way left (m) from (`x`, `z`) through `corners`, in turn, to `end`. */
export function wayLeft(x: number, z: number, corners: readonly (readonly [number, number])[], end: { x: number; z: number }): number {
  let left = 0, atX = x, atZ = z;
  for (const [cornerX, cornerZ] of corners) {
    left += Math.hypot(cornerX - atX, cornerZ - atZ);
    atX = cornerX;
    atZ = cornerZ;
  }
  return left + Math.hypot(end.x - atX, end.z - atZ);
}

// Clip a practice blade's edge to the circular outline of the opposing shield in shield coordinates.
interface Point { x: number; y: number; z: number }

/** Lowest height over the shield plane along the part of the segment inside the rim. */
export function clearance(start: Point, end: Point, radius: number): number {
  const dx = end.x - start.x, dy = end.y - start.y;
  const lengthSq = dx * dx + dy * dy;
  const outside = start.x * start.x + start.y * start.y - radius * radius;
  if (!lengthSq) return outside <= 0 ? Math.min(start.z, end.z) : Infinity;
  const along = -(start.x * dx + start.y * dy);
  const squared = along * along - lengthSq * outside;
  if (squared < 0) return Infinity;
  const span = Math.sqrt(squared);
  const enter = Math.max(0, (along - span) / lengthSq);
  const leave = Math.min(1, (along + span) / lengthSq);
  if (enter > leave) return Infinity;
  return start.z + (end.z - start.z) * (end.z < start.z ? leave : enter);
}

// What a grown head's neck is tucked into (realHead.ts `tuck`), read as points close enough that no way round his neck
// goes without: a neckcloth of 40 corners a turn left ways between them with no edge at all, and holes in the neck.
import { Vec3, type Mesh } from '../../../engine/api/index.ts';

/** how far apart its points are at most (m) */
const APART = 0.004;

/** Points along every edge of `cloths`' triangles, in the frame they hang in. */
export function collarOf(cloths: readonly Mesh[]): Float32Array {
  const points: number[] = [], from = new Vec3(), to = new Vec3(), at = new Vec3();
  for (const { geometry: { attributes: { position }, index } } of cloths) {
    const corner = (n: number): number => (index ? index.getX(n) : n);
    const corners = index?.count ?? position.count;
    for (let first = 0; first < corners; first += 3) {
      for (let side = 0; side < 3; side++) {
        from.fromBufferAttribute(position, corner(first + side));
        to.fromBufferAttribute(position, corner(first + (side + 1) % 3));
        const steps = Math.ceil(from.distanceTo(to) / APART);
        for (let step = 0; step < steps; step++) points.push(...at.copy(from).lerp(to, step / steps).toArray());
      }
    }
  }
  return Float32Array.from(points);
}

// The eight sculpts use their own fixed seeds. The build can measure them once for every room.
// Movement and hostile projectiles read the rolled circle. If something needs the actual triangles
// (a ray or a top grid), materialize the exact same position attribute as the native worker on demand.
import { Attribute, Geometry } from '../../src/engine/api/index.ts';
import { sculptStump } from '../../src/world/stump';
import type { Sculpt } from '../../src/world/stumpPool';

declare const __STUMP_SIZES__: Omit<Sculpt, 'geometry'>[];

export function stumpPool(): Sculpt[] {
  return __STUMP_SIZES__.map(({ girth, height }, k) => {
    const geometry = new Geometry();
    let position: Attribute | undefined;
    Object.defineProperty(geometry.attributes, 'position', {
      enumerable: true,
      get: () => position ??= new Attribute(sculptStump(k).positions, 3),
    });
    return { geometry, girth, height };
  });
}

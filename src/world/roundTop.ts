// A round table's turned top and the mouldings of its post, as rows (`propRows.ts`): the tavern's two and the Homestead's.
import { Vec2, type Geometry } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import type { Row } from './propRows.ts';

const SIDES = 96;

/** The marquetry cut into the surface, a wood a strip. Each strip starts on the exact boundary of
 * its neighbour, even at the tips of the diamonds. No decals competing with the wood. */
function marquetry(high: number, inner: number, outer: number): Row[] {
  const mid = (inner + outer) / 2;
  const half = (outer - inner) / 2;
  const lines = [
    () => inner, () => inner + 0.004,
    (i: number) => mid - (i % 2 ? half * 0.65 : 0),
    (i: number) => mid + (i % 2 ? half * 0.65 : 0),
    () => outer - 0.004, () => outer,
  ];
  return ['brass', 'timber', 'top', 'timber', 'brass'].map((wood, strip) => ({ role: 'rail', casts: false, wood, made: () => {
    const face = shapes.ring(inner, outer, SIDES);
    const pos = face.getAttribute('position');
    for (let k = 0; k < pos.count; k++) {
      const i = k % (SIDES + 1), a = 2 * Math.PI * i / SIDES;
      const r = lines[strip + Math.floor(k / (SIDES + 1))](i);
      pos.setXYZ(k, r * Math.cos(a), r * Math.sin(a), 0);
    }
    return face.rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(0, high, 0);
  } }));
}

/** A round table's turned top `radius` across its half, its face at `high`, on its foot. Both of the tavern's have the
 * chess table's rolled edge; the larger one has room for a border of contrasting woods between two brass strings. */
export function roundTopRows(high: number, radius: number, inlaid = false): Row[] {
  const join = radius - (inlaid ? 0.078 : 0.05);
  const end = inlaid ? radius - 0.033 : join;
  const profile = [
    [0, -0.072], [radius - 0.01, -0.072], [radius - 0.003, -0.069], [radius, -0.063],
    [radius, -0.009], [radius - 0.002, -0.004], [radius - 0.006, -0.001], [radius - 0.01, 0], [end, 0],
  ] as const;
  const edge = (): Geometry => {
    const rolled = shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), SIDES), uv = rolled.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      const [r, dy] = profile[i % profile.length];
      uv.setXY(i, (radius - r + dy) * 2, uv.getX(i) * (inlaid ? 6 : 4));
    }
    return rolled.translate(0, high, 0);
  };
  return [
    { made: () => shapes.circle(join, SIDES).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(0, high, 0), role: 'rail', casts: false, wood: 'top' },
    ...inlaid ? marquetry(high, join, end) : [],
    { made: edge, role: 'rail', casts: false, wood: 'band' },
    // Neck and foot of the central post, inside the original foot's footprint.
    ...[[-0.214, 0.088], [-0.7, 0.107]].flatMap(([base, w]): Row[] => [
      { turned: [[w, 0], [w + 0.025, 0.018], [w + 0.025, 0.034], [w, 0.06], [w, 0.078], [w + 0.044, 0.112],
        [w + 0.044, 0.128], [w - 0.01, 0.14], [0.065, 0.142]], at: [0, high + base, 0], sides: 20, role: 'leg', wood: 'band' },
      { turned: [[w + 0.002, 0.061], [w + 0.002, 0.076]], at: [0, high + base, 0], sides: 20, role: 'rail', wood: 'brass' },
    ]),
  ];
}

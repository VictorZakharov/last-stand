// A small flame standing still (a candle's, a tine's): a drop of light, pale at its heart and orange to its tip, leaning
// a little. Its uv's v runs from its foot to its tip, for a material lit by `flameRamp`.
import { mergeGeometries, Vec3, type CanvasTexture, type Geometry, type Vec3Tuple } from '../../../engine/api/index.ts';
import { canvasOf, toTexture } from '../../../core/textures';
import { lathe } from '../shapes';

/** its outline from its foot up: [how far out, how high], shares of its height */
const DROP: [number, number][] = [
  [0.001, -0.03], [0.09, 0.0], [0.17, 0.1], [0.2, 0.22], [0.165, 0.38], [0.1, 0.56], [0.045, 0.76], [0.001, 1],
];

let ramp: CanvasTexture | null = null;

/** What lights a flame by how far up it a point is: pale gold at its heart, orange over that, red at its tip. */
export function flameRamp(): CanvasTexture {
  if (ramp) return ramp;
  const canvas = canvasOf(4, 64);
  const g = canvas.getContext('2d')!;
  const light = g.createLinearGradient(0, 64, 0, 0);
  for (const [at, colour] of [[0, '#ff9a30'], [0.12, '#ffd070'], [0.3, '#ffb040'], [0.52, '#ff7a18'], [1, '#e83c06']] as const) {
    light.addColorStop(at, colour);
  }
  g.fillStyle = light;
  g.fillRect(0, 0, 4, 64);
  return (ramp = toTexture(canvas, true, 1));
}

/** A fire of tongues `high` m tall at `at`: a tall one, and two lower licking up round it. */
export function tongues(high: number, at: Vec3Tuple, lean: [number, number], turn: number): Geometry {
  const [side, ahead] = [Math.sin(turn), Math.cos(turn)];
  const lick = (share: number, way: 1 | -1): Geometry => {
    const off = 0.1 * high * way;
    const foot: Vec3Tuple = [at[0] + side * off, at[1] + 0.015 * high, at[2] + ahead * off];
    return flame(high * share, foot, [lean[0] * share + side * off * 1.1, lean[1] * share + ahead * off * 1.1]);
  };
  return mergeGeometries([flame(high, at, lean), lick(0.62, 1), lick(0.47, -1)])!;
}

/** A flame `high` m tall standing at `at`, its tip carried `lean` (x, z) off. */
export function flame(high: number, at: Vec3Tuple, lean: [number, number]): Geometry {
  const geometry = lathe(DROP.map(([r, y]) => [r * high, y * high]), 7);
  const { position, uv } = geometry.attributes;
  const point = new Vec3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    const up = Math.max(0, point.y / high);
    uv.setXY(i, 0.5, 0.02 + 0.96 * Math.min(1, up));
    // (its tip drawn over one way and back the other: a tongue, not a cone)
    const over = up * up;
    position.setXYZ(i, point.x + lean[0] * over + 0.05 * high * Math.sin(up * 5) * up, point.y, point.z + lean[1] * over);
  }
  return geometry.translate(...at);
}

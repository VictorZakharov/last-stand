import { mulberry, TAU } from '../../util';

/** the leaves' picture: its side (px), how much hedge it covers (m), and its leaves, the undermost first: how many, how
 *  long (px) and how light */
export const CLIPPED = { side: 512, metres: 1.05 };
const LAYERS = [
  { count: 520, long: 33, light: 0.3 }, { count: 460, long: 36, light: 0.52 }, { count: 330, long: 37, light: 0.8 }, { count: 130, long: 33, light: 1.04 },
];

type Brush = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function hedgePaint(g: Brush, n: Brush): void {
  const { side } = CLIPPED;
  const rng = mulberry(23);
  g.fillStyle = 'rgb(17,25,11)';
  g.fillRect(0, 0, side, side);
  n.fillStyle = 'rgb(128,128,255)';
  n.fillRect(0, 0, side, side);
  /** the outline of a leaf from its stalk at 0 to its tip at `long`, one side of its rib or both */
  const outline = (brush: Brush, long: number, wide: number, half: boolean): void => {
    brush.beginPath();
    brush.moveTo(0, 0);
    brush.bezierCurveTo(long * 0.22, -wide, long * 0.72, -wide * 0.9, long, 0);
    if (!half) brush.bezierCurveTo(long * 0.72, wide * 0.9, long * 0.22, wide, 0, 0);
    brush.closePath();
  };
  for (const { count, long: usual, light: layer } of LAYERS) {
    for (let k = 0; k < count; k++) {
      const [x, y, turn] = [rng() * side, rng() * side, rng() * TAU];
      const long = usual * (0.75 + rng() * 0.5), wide = long * (0.42 + rng() * 0.1);
      const light = layer * (0.8 + rng() * 0.36), warm = rng();
      const green = [(104 + warm * 46) * light, (152 + warm * 14) * light, (62 + rng() * 20) * light];
      const ink = (by: number): string => `rgb(${green.map((share) => Math.min(255, Math.round(share * by))).join(',')})`;
      const [tipX, tipY] = [(rng() - 0.5) * 0.8, (rng() - 0.5) * 0.8];
      const up = 1 / Math.hypot(tipX, tipY, 1);
      const face = `rgb(${[tipX * up, tipY * up, up].map((share) => Math.round(127.5 + share * 127.5)).join(',')})`;
      for (const dx of [-side, 0, side]) {
        for (const dy of [-side, 0, side]) {
          if (x + dx < -40 || x + dx > side + 40 || y + dy < -40 || y + dy > side + 40) continue;
          for (const brush of [g, n]) {
            brush.save();
            brush.translate(x + dx, y + dy);
            brush.rotate(turn);
          }
          // (its shade on those under it)
          g.save();
          g.translate(1.5, 2.5);
          outline(g, long * 1.06, wide * 1.25, false);
          g.fillStyle = 'rgba(6,12,3,0.42)';
          g.fill();
          g.restore();
          outline(g, long, wide, false);
          g.fillStyle = ink(0.86);
          g.fill();
          outline(g, long, wide, true);
          g.fillStyle = ink(1.08);
          g.fill();
          g.strokeStyle = ink(1.32);
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(long * 0.92, 0);
          g.stroke();
          outline(n, long, wide, false);
          n.fillStyle = face;
          n.fill();
          for (const brush of [g, n]) brush.restore();
        }
      }
    }
  }
}

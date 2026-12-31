// An oil painter's hand, for the library's two paintings (libraryLake.ts, libraryVale.ts; #1798: "add greater detail to
// existing drawings and pictures... visually appealing when viewed up close"). A picture is laid in strokes of a brush, the
// broad ones first, each stroke the colour and the run of what it's on (`Scene`), a ridge of light along it where the
// paint stands up; then what's near is drawn over it with a finer brush.
import { valueNoise3 } from '../core/patterns';

export type Rgb = readonly [number, number, number];
export type Rng = () => number;
export type Pen = CanvasRenderingContext2D;
/** What a stroke at a point of a picture (u across, v down, 0..1) is: its colour and which way it runs (rad). */
export type Scene = (u: number, v: number) => { tone: Rgb; turn: number };

/** a painting's picture (px) */
export const CANVAS = { w: 640, h: 500 };
export const { w: W, h: H } = CANVAS, TAU = Math.PI * 2;

export const rgb = (hex: string): Rgb => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as unknown as Rgb;
export const clamp = (t: number): number => Math.max(0, Math.min(1, t));
export const rise = (from: number, to: number, x: number): number => { const t = clamp((x - from) / (to - from)); return t * t * (3 - 2 * t); };
export const blend = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const css = ([r, g, b]: Rgb, alpha = 1): string => `rgba(${r | 0},${g | 0},${b | 0},${alpha})`;
/** A ramp through `stops`, each its place and its colour. */
export function ramp(...stops: readonly (readonly [number, string])[]): (t: number) => Rgb {
  const at = stops.map(([place, hex]) => [place, rgb(hex)] as const);
  return (t) => {
    const next = at.findIndex(([place]) => place >= t);
    if (next < 0) return at[at.length - 1][1];
    if (!next) return at[0][1];
    const [from, to] = [at[next - 1], at[next]];
    return blend(from[1], to[1], (t - from[0]) / (to[0] - from[0]));
  };
}
/** Three octaves of noise, 0..1. */
export const cloudy = (x: number, y: number, salt: number): number =>
  valueNoise3(x, y, 0.5, salt) * 0.55 + valueNoise3(x * 2.1, y * 2.1, 3.5, salt) * 0.29 + valueNoise3(x * 4.3, y * 4.3, 7.5, salt) * 0.16;

/** A brush's pass over the canvas: how wide and long its strokes are, how far apart they start (px). */
interface Pass { wide: number; long: number; apart: number }
const PASSES: readonly Pass[] = [{ wide: 15, long: 34, apart: 11 }, { wide: 6, long: 19, apart: 6.4 }];

export function stroke(cx: Pen, x0: number, y0: number, x1: number, y1: number, wide: number, tone: string): void {
  cx.strokeStyle = tone;
  cx.lineWidth = wide;
  cx.beginPath();
  cx.moveTo(x0, y0);
  cx.lineTo(x1, y1);
  cx.stroke();
}

/** `scene` laid over the canvas in strokes. */
export function lay(cx: Pen, rng: Rng, scene: Scene): void {
  cx.lineCap = 'round';
  for (const { wide, long, apart } of PASSES) {
    for (let row = -apart; row < H + apart; row += apart) for (let along = -apart; along < W + apart; along += apart) {
      const x = along + rng() * apart, y = row + rng() * apart, { tone, turn } = scene(clamp(x / W), clamp(y / H));
      const way = turn + (rng() - 0.5) * 0.3, reach = (long / 2) * (0.6 + rng() * 0.6), [dx, dy] = [Math.cos(way) * reach, Math.sin(way) * reach];
      const shade = 0.94 + rng() * 0.12, own: Rgb = [tone[0] * shade, tone[1] * shade, tone[2] * (shade + (rng() - 0.5) * 0.05)];
      stroke(cx, x - dx, y - dy, x + dx, y + dy, wide * (0.75 + rng() * 0.45), css(own));
      // (the paint's ridge, lit from over the picture)
      const [sx, sy] = [Math.sin(way) * wide * 0.3, -Math.abs(Math.cos(way)) * wide * 0.3];
      stroke(cx, x - dx + sx, y - dy + sy, x + dx + sx, y + dy + sy, wide * 0.16, css(blend(own, [255, 246, 220], 0.4), 0.3));
    }
  }
}

export function filled(cx: Pen, points: readonly (readonly [number, number])[], tone: string | CanvasGradient): void {
  cx.fillStyle = tone;
  cx.beginPath();
  points.forEach(([x, y], k) => (k ? cx.lineTo(x, y) : cx.moveTo(x, y)));
  cx.fill();
}
/** A soft round light. */
export function glow(cx: Pen, x: number, y: number, r: number, tone: Rgb, strength: number): void {
  const light = cx.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, css(tone, strength));
  light.addColorStop(0.4, css(tone, strength * 0.35));
  light.addColorStop(1, css(tone, 0));
  cx.fillStyle = light;
  cx.fillRect(x - r, y - r, r * 2, r * 2);
}
/** Dark toward the corners, and the old varnish's warmth over it all. */
export function varnished(cx: Pen): void {
  const dim = cx.createRadialGradient(W * 0.52, H * 0.48, H * 0.35, W / 2, H / 2, W * 0.66);
  dim.addColorStop(0, 'rgba(40,20,6,0)');
  dim.addColorStop(1, 'rgba(24,12,6,0.5)');
  cx.fillStyle = dim;
  cx.fillRect(0, 0, W, H);
  cx.fillStyle = 'rgba(150,96,30,0.07)';
  cx.fillRect(0, 0, W, H);
}

/** How a building is lit: its walls in shade and in light, its roofs the same, its windows and its stone's joints. */
interface Lit { wall: string; bright: string; roof: string; roofBright: string; pane: string; joint: string }

/** An abbey behind its wall, (0, 0) the middle of its foot, some 130 px wide: its church with a spired tower, a round
 *  tower, its gate. Lit from +x. */
export function abbey(cx: Pen, { wall, bright, roof, roofBright, pane, joint }: Lit): void {
  const block = (x: number, y: number, w: number, h: number): void => {
    cx.fillStyle = wall;
    cx.fillRect(x, y - h, w, h);
    const light = cx.createLinearGradient(x + w * 0.45, 0, x + w, 0);
    light.addColorStop(0, css(rgb(bright), 0));
    light.addColorStop(1, bright);
    cx.fillStyle = light;
    cx.fillRect(x + w * 0.45, y - h, w * 0.55, h);
    cx.strokeStyle = joint;
    cx.lineWidth = 0.5;
    for (let row = 4; row < h; row += 4.5) {
      cx.beginPath();
      cx.moveTo(x, y - row);
      cx.lineTo(x + w, y - row);
      cx.stroke();
    }
  };
  const spire = (x: number, y: number, w: number, h: number): void => {
    filled(cx, [[x - 2, y], [x + w / 2, y - h], [x + w + 2, y]], roof);
    filled(cx, [[x + w * 0.55, y], [x + w / 2, y - h], [x + w + 2, y]], roofBright);
    stroke(cx, x + w / 2, y - h + 1, x + w / 2, y - h - 7, 0.9, roof);
    stroke(cx, x + w / 2 - 2, y - h - 4.5, x + w / 2 + 2, y - h - 4.5, 0.9, roof);
  };
  const lancet = (x: number, y: number, w: number, h: number): void => {
    cx.fillStyle = pane;
    cx.beginPath();
    cx.moveTo(x - w / 2, y);
    cx.lineTo(x - w / 2, y - h * 0.6);
    cx.quadraticCurveTo(x - w / 2, y - h * 0.85, x, y - h);
    cx.quadraticCurveTo(x + w / 2, y - h * 0.85, x + w / 2, y - h * 0.6);
    cx.lineTo(x + w / 2, y);
    cx.fill();
  };
  block(-56, 0, 15, 60);
  spire(-56, -60, 15, 25);
  lancet(-48.5, -40, 3, 8);
  block(-42, 0, 14, 30);
  filled(cx, [[-44, -30], [-35, -40], [-26, -30]], roof);
  block(-28, 0, 52, 44);
  filled(cx, [[-32, -44], [-24, -66], [20, -66], [28, -44]], roof);
  filled(cx, [[4, -44], [8, -66], [20, -66], [28, -44]], roofBright);
  for (let k = 0; k < 5; k++) {
    lancet(-22 + k * 10, -18, 4, 17);
    if (k) stroke(cx, -27 + k * 10, 0, -27 + k * 10, -40, 1.4, joint);
  }
  block(24, 0, 22, 90);
  spire(24, -90, 22, 46);
  lancet(32, -66, 4, 14);
  lancet(39, -66, 4, 14);
  lancet(35.5, -34, 5, 16);
  for (const y of [-50, -86]) stroke(cx, 23, y, 47, y, 1.6, bright);
  block(-70, 0, 134, 15);
  for (let x = -70; x < 62; x += 7) block(x, -15, 4, 3.5);
  lancet(-6, 0, 9, 12);
}

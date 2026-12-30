// Where a hero of the guide stands (`heroes.ts`): the light of his colours behind the whole page, and the gilt ring he
// stands before with its embers and the pool of light at his feet. Painted with the canvas, in px of the page's own
// layout: nothing here is a picture downloaded.
import { mulberry } from '../../util';
import { metal } from '../bookArt';

type Brush = CanvasRenderingContext2D;

/** The colours of a scene: his banner's (`ClassDef.hall`), and the light round him (his accent, or his staff's
 *  crystal's). */
export interface SceneColours { banner: readonly number[]; accent: string }

const TURN = Math.PI * 2;
const rgba = ([r, g, b]: readonly number[], a: number): string => `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`;
/** `#rrggbb` as its three parts */
const parts = (hex: string): [number, number, number] =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as [number, number, number];
const brighter = (rgb: readonly number[], by: number): number[] => rgb.map((v) => Math.min(255, v * by));

/** A soft round light. */
function light(c: Brush, x: number, y: number, r: number, rgb: readonly number[], a: number, squash = 1): void {
  c.save();
  c.translate(x, y);
  c.scale(1, squash);
  const fill = c.createRadialGradient(0, 0, 0, 0, 0, r);
  fill.addColorStop(0, rgba(rgb, a));
  fill.addColorStop(0.35, rgba(rgb, a * 0.55));
  fill.addColorStop(1, rgba(rgb, 0));
  c.fillStyle = fill;
  c.fillRect(-r, -r, 2 * r, 2 * r);
  c.restore();
}

/** The page's whole ground, `w` by `h`, `share` of its size: near black, his colours burning behind him at `at` px
 *  across and thinning over the rest, with smoke through them. Soft all over, so it's painted small and stretched, and
 *  blurred by a pixel first: a gradient is dithered as it's filled, and stretched, its dots showed as a grid. */
export function paintGround(c: Brush, w: number, h: number, share: number, at: number, colours: SceneColours): void {
  const small = document.createElement('canvas');
  small.width = Math.ceil(w * share);
  small.height = Math.ceil(h * share);
  // (in the page's own memory, as the atlas's rows are: on the GPU, the frame waited for it to be handed back)
  const brush = small.getContext('2d', { willReadFrequently: true });
  if (!brush) return;
  brush.scale(share, share);
  groundPainted(brush, w, h, at, colours);
  c.save();
  c.filter = 'blur(2px)';
  // (past its edges, which the blur would let the dark in at)
  c.drawImage(small, -4, -4, small.width + 8, small.height + 8);
  c.restore();
}

/** The ground at its own size. */
function groundPainted(c: Brush, w: number, h: number, at: number, colours: SceneColours): void {
  const random = mulberry(41);
  const deep = brighter(colours.banner, 1.7);
  const glow = parts(colours.accent);
  const ground = c.createLinearGradient(0, 0, 0, h);
  ground.addColorStop(0, '#100c0a');
  ground.addColorStop(1, '#050404');
  c.fillStyle = ground;
  c.fillRect(0, 0, w, h);
  c.save();
  c.globalCompositeOperation = 'lighter';
  light(c, at, h * 0.42, h * 0.8, deep, 0.36);
  light(c, at, h * 0.36, h * 0.4, glow, 0.13);
  light(c, w * 0.94, 0, h * 0.8, deep, 0.2);
  light(c, w * 0.66, h * 1.05, h * 0.6, deep, 0.16, 0.6);
  // shafts let down through the smoke
  for (const [x, wide, a] of [[-0.24, 0.1, 0.07], [0.02, 0.07, 0.09], [0.2, 0.14, 0.055], [0.52, 0.08, 0.05]] as const) {
    const shaft = c.createLinearGradient(0, 0, 0, h * 0.9);
    shaft.addColorStop(0, rgba(brighter(glow, 1.1), a));
    shaft.addColorStop(1, rgba(glow, 0));
    c.fillStyle = shaft;
    c.beginPath();
    c.moveTo(at + x * h, -4);
    c.lineTo(at + (x + wide) * h, -4);
    c.lineTo(at + (x + wide * 2.6 + 0.16) * h, h * 0.9);
    c.lineTo(at + (x + 0.1) * h, h * 0.9);
    c.fill();
  }
  for (let n = 0; n < 90; n++) {
    const near = n < 54;
    const x = near ? at + (random() - 0.5) * h * 0.95 : random() * w;
    const y = near ? h * (0.1 + random() * 0.85) : h * (0.2 + random() * 0.9);
    light(c, x, y, h * (0.05 + random() * 0.15), n % 3 ? deep : glow, 0.018 + random() * 0.05, 0.45 + random() * 0.5);
  }
  c.restore();
  for (let n = 0; n < 34; n++) {
    light(c, random() * w, h * (0.3 + random() * 0.8), h * (0.08 + random() * 0.2), [4, 3, 3], 0.1 + random() * 0.18, 0.5);
  }
}

/** The ring's marks: a gilt lozenge every sixth, a tick at the rest. */
function dial(c: Brush, r: number): void {
  for (let n = 0; n < 72; n++) {
    c.save();
    c.rotate((n / 72) * TURN);
    c.translate(0, -r);
    if (n % 9 === 0) c.fill(new Path2D('M0 -15L4 -3L0 11L-4 -3Z'));
    else c.fillRect(-0.6, n % 3 ? 2 : -1, 1.2, n % 3 ? 4 : 8);
    c.restore();
  }
}

/** An eight-pointed star of two squares, thin, inside the ring. */
function star(c: Brush, r: number): void {
  for (const by of [0, 1]) {
    c.beginPath();
    for (let k = 0; k <= 4; k++) {
      const a = ((k * 2 + by) / 8) * TURN + TURN / 16;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.stroke();
  }
}

/** What stands about him, `w` by `h`, over the ground: the ring round `x` across and `y` down, its glow, embers, the light at his
 *  feet. */
export function paintStage(c: Brush, w: number, h: number, x: number, y: number, colours: SceneColours): void {
  const random = mulberry(7);
  const glow = parts(colours.accent);
  const r = Math.min(w * 0.455, h * 0.34);
  c.save();
  c.globalCompositeOperation = 'lighter';
  light(c, x, y, r * 1.1, glow, 0.13);
  c.translate(x, y);
  // the ring's own light, wide and soft under its gilt
  for (const [wide, a] of [[26, 0.05], [12, 0.09], [5, 0.16]] as const) {
    c.strokeStyle = rgba(glow, a);
    c.lineWidth = wide;
    c.beginPath();
    c.arc(0, 0, r, 0, TURN);
    c.stroke();
  }
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 0.85;
  c.save();
  c.translate(-r, -r);
  const gilt = metal(c, 2 * r, 2 * r);
  c.restore();
  c.strokeStyle = c.fillStyle = gilt;
  for (const [at, wide] of [[1, 2.4], [0.955, 0.8], [0.84, 1], [0.6, 0.7]] as const) {
    c.lineWidth = wide;
    c.beginPath();
    c.arc(0, 0, r * at, 0, TURN);
    c.stroke();
  }
  dial(c, r * 0.9);
  c.globalAlpha = 0.4;
  c.lineWidth = 0.9;
  star(c, r * 0.84);
  star(c, r * 0.6);
  c.restore();
  c.save();
  // the pool he stands in
  c.globalCompositeOperation = 'lighter';
  light(c, x, h * 0.79, w * 0.46, brighter(glow, 1.05), 0.34, 0.2);
  light(c, x, h * 0.79, w * 0.24, [255, 236, 196], 0.22, 0.16);
  for (let n = 0; n < 70; n++) {
    const side = random() < 0.5 ? -1 : 1;
    const from = x + side * w * (0.1 + random() * 0.42), up = h * (0.04 + random() * 0.78);
    const size = 0.5 + random() * random() * 2.2;
    const warm = random() < 0.55 ? [255, 176, 84] : glow;
    light(c, from, up, size * 5, warm, 0.34);
    light(c, from, up, size * 1.5, [255, 238, 206], 0.9);
  }
  c.restore();
}

/** The shade over the foot of a scene `w` by `h`, `tall` px of it, that his figures stand on. */
export function paintFoot(c: Brush, w: number, h: number, tall: number): void {
  const shade = c.createLinearGradient(0, h - tall, 0, h);
  shade.addColorStop(0, 'rgba(6,4,3,0)');
  shade.addColorStop(0.36, 'rgba(6,4,3,.86)');
  shade.addColorStop(1, 'rgba(6,4,3,.97)');
  c.fillStyle = shade;
  c.fillRect(0, h - tall, w, tall);
}

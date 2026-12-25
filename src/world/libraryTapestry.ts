// The heavens over the library's door, an embroidered tapestry (#1797, #1798; from the owner, of the flat one before it:
// "we need to uplift this too"): a sun in splendour with a face, the planets on their rings, a dial of hours, the moon
// through its phases on the outer ring and six constellations drawn as what they're named for, in a scrolled border.
// Everything gold or silver on it is laid in stitches (`satin`), each thread its own tone, over a twill ground.
import { floats, type Geometry, type LitMaterial, Mesh, type Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { mulberry } from '../util';
import { dyed, dyeOf, tassel } from './libraryCloth';
import { box, type Mats } from './rooms';
import { turned } from './tavernThings';

type Pen = CanvasRenderingContext2D;
type Rng = () => number;
type Spot = readonly [number, number];
/** A thread's tones: in shade, plain, and where the light runs along it. */
type Thread = readonly [string, string, string];

/** the tapestry's picture (px): some 2.4 mm each on the wall */
const W = 1024, H = 720;
const TAU = Math.PI * 2;
const GOLD: Thread = ['#8a5c22', '#c9983f', '#f2d48a'];
const PALE_GOLD: Thread = ['#a87c36', '#dcb765', '#fbe8b4'];
const DEEP_GOLD: Thread = ['#5e3b14', '#93662a', '#c79a4c'];
const IVORY: Thread = ['#b3a684', '#e6dbbb', '#fffbe8'];
const NIGHT: Thread = ['#0e1530', '#18224a', '#243264'];
const CRIMSON: Thread = ['#3a0b16', '#5e1524', '#7a2233'];
/** the border: its band's outer and inner edges, in from the cloth's own (px) */
const BAND = { out: 12, in: 54 };
/** the heavens' middle and their rings, out from it (px) */
const SUN = { x: W / 2, y: H / 2, face: 56, rays: 108 };
const RING = { inner: 128, outer: 160, hours: [186, 222], moons: 263 } as const;

const pick = (thread: Thread, rng: Rng): string => thread[rng() < 0.24 ? 0 : rng() < 0.72 ? 1 : 2];

/** The closed run of `points` as the pen's path; `soft`: in one curve through all of them. */
function traced(cx: Pen, points: readonly Spot[], { soft = false, open = false } = {}): void {
  cx.beginPath();
  if (!soft) {
    points.forEach(([x, y], k) => (k ? cx.lineTo(x, y) : cx.moveTo(x, y)));
    if (!open) cx.closePath();
    return;
  }
  const near = (k: number): Spot => points[(k + points.length) % points.length], lean = 0.15;
  cx.moveTo(...points[0]);
  points.forEach(([x, y], k) => {
    const [before, to, after] = [near(k - 1), near(k + 1), near(k + 2)];
    cx.bezierCurveTo(x + (to[0] - before[0]) * lean, y + (to[1] - before[1]) * lean, to[0] - (after[0] - x) * lean, to[1] - (after[1] - y) * lean, ...to);
  });
  cx.closePath();
}

/** A leaf from its stem to its tip, `wide` px across its middle. */
function leaf(cx: Pen, [x0, y0]: Spot, [x1, y1]: Spot, wide: number): void {
  const long = Math.hypot(x1 - x0, y1 - y0), [nx, ny] = [-(y1 - y0) / long * wide, (x1 - x0) / long * wide], [mx, my] = [x0 + (x1 - x0) * 0.4, y0 + (y1 - y0) * 0.4];
  cx.beginPath();
  cx.moveTo(x0, y0);
  cx.quadraticCurveTo(mx + nx, my + ny, x1, y1);
  cx.quadraticCurveTo(mx - nx, my - ny, x0, y0);
  cx.closePath();
}

/** What `path` traces filled with stitches of `thread` laid side by side along `turn` (rad), each its own tone. */
function satin(cx: Pen, rng: Rng, path: () => void, [x, y]: Spot, reach: number, turn: number, thread: Thread, edge = 'rgba(20,12,8,0.55)'): void {
  cx.save();
  path();
  cx.fillStyle = thread[1];
  cx.fill();
  cx.clip();
  cx.lineWidth = 1.7;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  for (let off = -reach; off <= reach; off += 1.5) {
    cx.strokeStyle = pick(thread, rng);
    cx.globalAlpha = 0.75;
    cx.beginPath();
    cx.moveTo(x - c * reach - s * off, y - s * reach + c * off);
    cx.lineTo(x + c * reach - s * off, y + s * reach + c * off);
    cx.stroke();
  }
  cx.restore();
  path();
  cx.strokeStyle = edge;
  cx.lineWidth = 1.1;
  cx.stroke();
}

/** A cord couched along `path`, `wide` px: its shadow on the cloth, its body, and its twist. */
function cord(cx: Pen, path: () => void, wide: number, thread: Thread): void {
  cx.save();
  cx.translate(0.8, 1.4);
  path();
  cx.strokeStyle = 'rgba(4,6,16,0.5)';
  cx.lineWidth = wide + 1.2;
  cx.stroke();
  cx.restore();
  path();
  cx.strokeStyle = thread[1];
  cx.lineWidth = wide;
  cx.stroke();
  cx.save();
  for (const [tone, at] of [[thread[2], 0], [thread[0], wide * 0.8]] as const) {
    cx.setLineDash([wide * 0.55, wide * 1.05]);
    cx.lineDashOffset = -at;
    cx.lineWidth = wide * 0.72;
    cx.strokeStyle = tone;
    path();
    cx.stroke();
  }
  cx.restore();
}
const circle = (cx: Pen, x: number, y: number, r: number) => (): void => {
  cx.beginPath();
  cx.arc(x, y, r, 0, TAU);
};
const about = (turn: number, r: number): Spot => [SUN.x + Math.cos(turn) * r, SUN.y + Math.sin(turn) * r];

/** A star of `points` points, `r` px to a long one, each point half light and half shade as a compass rose is drawn. */
function star(cx: Pen, x: number, y: number, r: number, points: number, [shade, , light]: Thread, notch = 0.34): void {
  for (let k = 0; k < points * 2; k++) {
    const tip = Math.floor(k / 2) * 2 + (k % 2 ? 2 : 0), dent = Math.floor(k / 2) * 2 + 1;
    const at = (step: number, out: number): Spot => [x + Math.sin((step / points) * Math.PI) * out, y - Math.cos((step / points) * Math.PI) * out];
    traced(cx, [[x, y], at(tip, r), at(dent, r * notch)]);
    cx.fillStyle = k % 2 ? shade : light;
    cx.fill();
  }
}

/** The ground: a deep blue twill, lighter round the sun, the milky way across it in small stitches, stars all over. */
function ground(cx: Pen, rng: Rng): void {
  const deep = cx.createRadialGradient(SUN.x, SUN.y, 40, SUN.x, SUN.y, W * 0.6);
  deep.addColorStop(0, '#2d4a92');
  deep.addColorStop(0.45, '#1d2f68');
  deep.addColorStop(1, '#0f183a');
  cx.fillStyle = deep;
  cx.fillRect(0, 0, W, H);
  cx.lineCap = 'round';
  const milky = ['#5674b8', '#7f98d0', '#48609f', '#a9b9de'];
  for (let k = 0; k < 5200; k++) {
    const along = rng() * 1.3 - 0.15, off = (rng() + rng() + rng() - 1.5) * 0.3;
    const x = along * W + off * 190, y = H * (1.05 - along * 1.1) + off * 430 + Math.sin(along * 9) * 26, turn = -0.7 + Math.sin(along * 7 + off * 5) * 0.5;
    cx.strokeStyle = milky[Math.floor(rng() * milky.length)];
    cx.globalAlpha = 0.1 + 0.26 * (1 - Math.min(1, Math.abs(off) * 3.4));
    cx.lineWidth = 1.5;
    cx.beginPath();
    cx.moveTo(x, y);
    cx.lineTo(x + Math.cos(turn) * 9, y + Math.sin(turn) * 9);
    cx.stroke();
  }
  cx.globalAlpha = 1;
  for (let k = 0; k < 210; k++) {
    const [x, y] = [BAND.in + 12 + rng() * (W - 2 * BAND.in - 24), BAND.in + 12 + rng() * (H - 2 * BAND.in - 24)];
    star(cx, x, y, 2.4 + rng() ** 3 * 5.5, 4, rng() < 0.4 ? PALE_GOLD : IVORY, 0.3);
  }
}

/** The border: a crimson band between two gold cords, a vine winding along it with three leaves in each bend and a flower
 *  in every other, a rose of eight points in a square of night at each corner. */
function border(cx: Pen, rng: Rng): void {
  const wide = BAND.in - BAND.out, middle = (BAND.in + BAND.out) / 2;
  const sides: readonly (readonly [number, number, number, number])[] = [[0, 0, W, BAND.in], [0, H - BAND.in, W, BAND.in], [0, 0, BAND.in, H], [W - BAND.in, 0, BAND.in, H]];
  for (const [x, y, w, h] of sides) {
    satin(cx, rng, () => { cx.beginPath(); cx.rect(x, y, w, h); }, [x + w / 2, y + h / 2], Math.max(w, h) / 2 + 4, w > h ? Math.PI / 2 : 0, CRIMSON);
  }
  const vine = (long: number, place: (along: number, off: number) => Spot): void => {
    const from = BAND.in + 8, to = long - BAND.in - 8, bends = Math.round((to - from) / 44), each = (to - from) / bends;
    const wave = (along: number): number => Math.sin(((along - from) / each) * Math.PI) * wide * 0.23;
    const run = Array.from({ length: bends * 8 + 1 }, (_, k): Spot => {
      const along = from + (k / 8) * each;
      return place(along, wave(along));
    });
    cord(cx, () => traced(cx, run, { open: true }), 2.6, GOLD);
    for (let k = 0; k < bends; k++) {
      const along = from + (k + 0.5) * each, side = k % 2 ? -1 : 1, stem = place(along, side * wide * 0.2), heart = place(along, -side * wide * 0.13);
      for (const [aside, up, broad] of [[-0.42, -0.2, 7], [0.42, -0.2, 7], [0, -0.36, 8]]) {
        const tip = place(along + aside * each, side * wide * up), way = Math.atan2(tip[1] - stem[1], tip[0] - stem[0]);
        satin(cx, rng, () => leaf(cx, stem, tip, broad), [(stem[0] + tip[0]) / 2, (stem[1] + tip[1]) / 2], 14, way + 0.5, aside ? GOLD : PALE_GOLD);
      }
      if (k % 2) continue;
      for (let petal = 0; petal < 5; petal++) {
        const turn = (petal / 5) * TAU + 0.3, at: Spot = [heart[0] + Math.cos(turn) * 4.6, heart[1] + Math.sin(turn) * 4.6];
        satin(cx, rng, circle(cx, ...at, 3.7), at, 4, turn, IVORY);
      }
      satin(cx, rng, circle(cx, ...heart, 2.8), heart, 3, 0, GOLD);
    }
  };
  vine(W, (along, off) => [along, middle + off]);
  vine(W, (along, off) => [along, H - middle - off]);
  vine(H, (along, off) => [middle + off, along]);
  vine(H, (along, off) => [W - middle - off, along]);
  for (const x of [BAND.in / 2, W - BAND.in / 2]) for (const y of [BAND.in / 2, H - BAND.in / 2]) {
    const half = BAND.in / 2;
    satin(cx, rng, () => { cx.beginPath(); cx.rect(x - half, y - half, half * 2, half * 2); }, [x, y], half * 1.5, Math.PI / 4, NIGHT);
    star(cx, x + (x < half + 1 ? 3 : -3), y + (y < half + 1 ? 3 : -3), 17, 8, GOLD, 0.42);
  }
  for (const [inset, line] of [[BAND.out / 2 + 1, 7], [BAND.in, 5]]) {
    cord(cx, () => { cx.beginPath(); cx.rect(inset, inset, W - inset * 2, H - inset * 2); }, line, GOLD);
  }
}

/** The sun in splendour: sixteen rays, straight and waving in turn, about a face. */
function sun(cx: Pen, rng: Rng): void {
  const { x, y, face, rays } = SUN;
  const light = cx.createRadialGradient(x, y, face * 0.8, x, y, rays * 1.5);
  light.addColorStop(0, 'rgba(255,214,130,0.42)');
  light.addColorStop(1, 'rgba(255,214,130,0)');
  cx.fillStyle = light;
  circle(cx, x, y, rays * 1.5)();
  cx.fill();
  for (let k = 0; k < 16; k++) {
    const turn = (k / 16) * TAU - Math.PI / 2, long = k % 2 ? rays * 0.88 : rays, half = 0.165;
    for (const side of [-1, 1]) {
      const edge = Array.from({ length: 9 }, (_, i): Spot => {
        const t = i / 8, sway = k % 2 ? Math.sin(t * Math.PI * 2) * 0.075 : 0;
        return about(turn + side * half * (1 - t) + sway, face - 3 + (long - face + 3) * t);
      });
      const spine = Array.from({ length: 9 }, (_, i): Spot => {
        const t = i / 8, sway = k % 2 ? Math.sin(t * Math.PI * 2) * 0.075 : 0;
        return about(turn + sway, face - 3 + (long - face + 3) * t);
      });
      satin(cx, rng, () => traced(cx, [...edge, ...spine.reverse()]), about(turn, (face + long) / 2), rays / 2, turn + side * 0.55, side < 0 ? PALE_GOLD : DEEP_GOLD);
    }
  }
  // (its disc in stitches out from its middle, lit from over its left shoulder)
  cx.lineWidth = 2.1;
  for (let k = 0; k < 300; k++) {
    const turn = (k / 300) * TAU, lit = 0.5 + 0.5 * Math.cos(turn + 2.3), from = about(turn, 3 + rng() * 14), to = about(turn, face);
    cx.strokeStyle = (lit + (rng() - 0.5) * 0.5 > 0.66 ? PALE_GOLD : lit + (rng() - 0.5) * 0.4 > 0.25 ? GOLD : DEEP_GOLD)[rng() < 0.5 ? 1 : 2];
    cx.beginPath();
    cx.moveTo(...from);
    cx.lineTo(...to);
    cx.stroke();
  }
  circle(cx, x, y, 18)();
  cx.fillStyle = '#e4bd68';
  cx.fill();
  visage(cx);
  cord(cx, circle(cx, x, y, face), 4, GOLD);
}

/** The sun's face, drawn in brown thread: brows run down into the nose, heavy lids, a closed and quiet mouth. */
function visage(cx: Pen): void {
  const { x, y } = SUN, line = (wide: number, draw: () => void): void => {
    cx.lineWidth = wide;
    cx.beginPath();
    draw();
    cx.stroke();
  };
  for (const s of [-1, 1]) {
    const blush = cx.createRadialGradient(x + s * 25, y + 14, 0, x + s * 25, y + 14, 14);
    blush.addColorStop(0, 'rgba(190,84,40,0.5)');
    blush.addColorStop(1, 'rgba(190,84,40,0)');
    cx.fillStyle = blush;
    circle(cx, x + s * 25, y + 14, 14)();
    cx.fill();
    // (the eye: white under a heavy lid, looking out)
    cx.fillStyle = '#f7ecd0';
    cx.beginPath();
    cx.moveTo(x + s * 9, y - 8);
    cx.quadraticCurveTo(x + s * 19, y - 18, x + s * 31, y - 7);
    cx.quadraticCurveTo(x + s * 19, y - 1, x + s * 9, y - 8);
    cx.fill();
    cx.fillStyle = '#4a2a10';
    circle(cx, x + s * 20, y - 9, 4.2)();
    cx.fill();
    cx.strokeStyle = '#5a3412';
    line(2.6, () => { cx.moveTo(x + s * 8, y - 8); cx.quadraticCurveTo(x + s * 19, y - 19, x + s * 32, y - 7); });
    line(1.3, () => { cx.moveTo(x + s * 11, y - 5); cx.quadraticCurveTo(x + s * 19, y, x + s * 29, y - 5); });
    line(2.4, () => { cx.moveTo(x + s * 36, y - 17); cx.quadraticCurveTo(x + s * 20, y - 32, x + s * 7, y - 19); cx.quadraticCurveTo(x + s * 4, y - 4, x + s * 6, y + 9); });
    line(1.6, () => { cx.moveTo(x + s * 6, y + 9); cx.quadraticCurveTo(x + s * 10, y + 13, x + s * 4, y + 15); });
  }
  line(1.8, () => { cx.moveTo(x - 4, y + 15); cx.quadraticCurveTo(x, y + 18, x + 4, y + 15); });
  cx.fillStyle = '#a4452a';
  traced(cx, [[x - 15, y + 26], [x - 5, y + 22.5], [x, y + 24.5], [x + 5, y + 22.5], [x + 15, y + 26], [x + 6, y + 32], [x - 6, y + 32]]);
  cx.fill();
  line(1.7, () => { cx.moveTo(x - 17, y + 25); cx.quadraticCurveTo(x, y + 30, x + 17, y + 25); });
  line(1.4, () => { cx.moveTo(x - 7, y + 39); cx.quadraticCurveTo(x, y + 42, x + 7, y + 39); });
}

/** The planets on their two rings, each a ball of thread lit by the sun, one with a ring of its own. */
function planets(cx: Pen, rng: Rng): void {
  for (const r of [RING.inner, RING.outer]) cord(cx, circle(cx, SUN.x, SUN.y, r), 2.2, DEEP_GOLD);
  const balls: readonly (readonly [number, number, number, Thread, boolean?])[] = [
    [RING.inner, 0.6, 8, ['#7b8794', '#b3bdc6', '#e8eef2']], [RING.inner, 2.75, 10, ['#a5824a', '#e2c78a', '#fff0c4']], [RING.inner, 4.55, 9, ['#5f241c', '#a9452f', '#dc7d56']],
    [RING.outer, 1.75, 13, ['#7a4a2a', '#bf8a58', '#ecc795']], [RING.outer, 3.7, 11, ['#6d5a33', '#b89c5e', '#ead9a2'], true], [RING.outer, 5.65, 11, ['#1e4a52', '#3f8790', '#9ad2cf']],
  ];
  for (const [r, turn, size, thread, ringed] of balls) {
    const [x, y] = about(turn, r);
    circle(cx, x + 1, y + 1.6, size + 1.4)();
    cx.fillStyle = 'rgba(4,6,16,0.55)';
    cx.fill();
    satin(cx, rng, circle(cx, x, y, size), [x, y], size, turn + 1.1, thread);
    // (its far side from the sun in shade)
    const shade = cx.createLinearGradient(x - Math.cos(turn) * size, y - Math.sin(turn) * size, x + Math.cos(turn) * size, y + Math.sin(turn) * size);
    shade.addColorStop(0.35, 'rgba(8,10,28,0)');
    shade.addColorStop(1, 'rgba(8,10,28,0.72)');
    cx.fillStyle = shade;
    circle(cx, x, y, size)();
    cx.fill();
    if (ringed) cord(cx, () => { cx.beginPath(); cx.ellipse(x, y, size * 1.8, size * 0.55, -0.45, -0.35, Math.PI + 0.35); }, 2.2, PALE_GOLD);
  }
}

/** A numeral's strokes (x across, y down, -1..1 of its half height), its letters side by side. */
function numeral(value: number): { strokes: Spot[][]; wide: number } {
  const text = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][value];
  const widths = { I: 0.62, V: 1.3, X: 1.3 }, strokes: Spot[][] = [];
  let at = 0;
  for (const letter of text as Iterable<'I' | 'V' | 'X'>) {
    const [l, r, m] = [at + 0.12, at + widths[letter] - 0.12, at + widths[letter] / 2];
    if (letter === 'I') strokes.push([[m, -1], [m, 1]]);
    if (letter === 'V') strokes.push([[l, -1], [m, 1]], [[m, 1], [r, -1]]);
    if (letter === 'X') strokes.push([[l, -1], [r, 1]], [[r, -1], [l, 1]]);
    at += widths[letter];
  }
  return { strokes, wide: at };
}

/** The dial of hours: a band of night between two cords, its twelve numerals in gold, the hour's quarters ticked. */
function hours(cx: Pen, rng: Rng): void {
  const [near, far] = RING.hours, middle = (near + far) / 2, high = (far - near) * 0.27;
  cx.strokeStyle = '#0f1736';
  cx.lineWidth = far - near;
  circle(cx, SUN.x, SUN.y, middle)();
  cx.stroke();
  cx.lineWidth = 1.5;
  for (let k = 0; k < 720; k++) {
    const turn = (k / 720) * TAU;
    cx.strokeStyle = pick(NIGHT, rng);
    cx.beginPath();
    cx.moveTo(...about(turn, near));
    cx.lineTo(...about(turn, far));
    cx.stroke();
  }
  for (let k = 0; k < 144; k++) {
    const turn = (k / 144) * TAU, long = k % 12 === 6 ? 9 : k % 3 ? 3.5 : 6;
    cx.strokeStyle = PALE_GOLD[1];
    cx.lineWidth = k % 3 ? 1 : 1.7;
    cx.beginPath();
    cx.moveTo(...about(turn, far - 3));
    cx.lineTo(...about(turn, far - 3 - long));
    cx.stroke();
    if (k % 12 === 6) star(cx, ...about(turn, middle - 2), 6.5, 4, PALE_GOLD, 0.3);
  }
  for (let hour = 0; hour < 12; hour++) {
    const { strokes, wide } = numeral(hour), turn = (hour / 12) * TAU;
    cx.save();
    cx.translate(...about(turn - Math.PI / 2, middle - 1.5));
    cx.rotate(turn);
    for (const [[ax, ay], [bx, by]] of strokes) {
      cord(cx, () => traced(cx, [[(ax - wide / 2) * high, ay * high], [(bx - wide / 2) * high, by * high]], { open: true }), 2.7, PALE_GOLD);
    }
    cx.restore();
  }
  for (const r of RING.hours) cord(cx, circle(cx, SUN.x, SUN.y, r), 3.2, GOLD);
}

/** The moon through its month on the outer ring: full over the sun, new under it, waxing up the left side. */
function moons(cx: Pen, rng: Rng): void {
  const size = 21;
  cord(cx, circle(cx, SUN.x, SUN.y, RING.moons), 3, GOLD);
  for (let k = 0; k < 24; k++) if (k % 3) star(cx, ...about((k / 24) * TAU - Math.PI / 2, RING.moons), k % 3 === 1 ? 7 : 7, 4, PALE_GOLD, 0.3);
  for (let k = 0; k < 8; k++) {
    const [x, y] = about((k / 8) * TAU - Math.PI / 2, RING.moons), lit = Math.abs(1 - k / 4), waning = k > 0 && k < 4;
    satin(cx, rng, circle(cx, x, y, size + 7), [x, y], size + 7, 0.4, NIGHT);
    satin(cx, rng, circle(cx, x, y, size), [x, y], size, 0.4, ['#1c274e', '#2a3768', '#384880'], 'rgba(150,170,220,0.5)');
    // (the lit side out to the limb, in to a line that is half an ellipse: as the month has it, never a second disc)
    if (lit > 0) {
      const side = waning ? -1 : 1, bulge = lit * 2 - 1;
      const limb = Array.from({ length: 25 }, (_, i): Spot => {
        const turn = -Math.PI / 2 + (i / 24) * Math.PI;
        return [x + side * Math.cos(turn) * size, y + Math.sin(turn) * size];
      });
      const line = Array.from({ length: 25 }, (_, i): Spot => {
        const turn = Math.PI / 2 - (i / 24) * Math.PI;
        return [x - side * Math.cos(turn) * size * bulge, y + Math.sin(turn) * size];
      });
      const path = (): void => traced(cx, [...limb, ...line]);
      satin(cx, rng, path, [x, y], size, 0.4, IVORY, 'rgba(80,70,50,0.6)');
      cx.save();
      path();
      cx.clip();
      cx.fillStyle = 'rgba(150,136,104,0.42)';
      for (const [dx, dy, r] of [[-6, -7, 5], [5, -2, 6.5], [-3, 7, 4.5], [9, 9, 3.5], [-12, 2, 3]]) {
        circle(cx, x + dx, y + dy, r)();
        cx.fill();
      }
      cx.restore();
    }
    cord(cx, circle(cx, x, y, size + 7), 3, GOLD);
  }
}

/** A constellation: what it's drawn as, its outline and its inner lines (-1..1 of its half width and height), and its
 *  stars, joined in turn, the first the brightest. */
interface Figure { at: Spot; size: Spot; soft?: boolean; outline: readonly Spot[]; lines?: readonly (readonly Spot[])[]; stars: readonly Spot[] }
const FIGURES: readonly Figure[] = [
  // a ship under sail
  { at: [172, 146], size: [82, 66],
    outline: [[-0.98, 0.3], [-0.72, 0.38], [0.6, 0.38], [0.98, 0.12], [0.62, 0.86], [-0.62, 0.86]],
    lines: [[[0, 0.38], [0, -0.98]], [[-0.5, -0.74], [-0.62, -0.3], [-0.52, 0.12], [0.5, 0.12], [0.66, -0.3], [0.5, -0.74], [-0.5, -0.74]], [[0, -0.98], [0.34, -0.88], [0, -0.78]], [[-0.8, 0.6], [0.72, 0.6]]],
    stars: [[0, -0.98], [0.5, -0.74], [0.5, 0.12], [0.98, 0.12], [0.62, 0.86], [-0.62, 0.86], [-0.98, 0.3], [-0.52, 0.12], [-0.5, -0.74]] },
  // a swan on the wing
  { at: [852, 148], size: [88, 66], soft: true,
    outline: [[-1, 0.2], [-0.84, 0.04], [-0.68, 0.06], [-0.56, 0.2], [-0.34, 0.16], [-0.1, 0], [-0.08, -0.34], [0.12, -0.78], [0.46, -1], [0.44, -0.8], [0.62, -0.78], [0.52, -0.6], [0.66, -0.52], [0.5, -0.36], [0.44, -0.06],
      [0.8, -0.04], [1, 0.1], [0.84, 0.16], [0.94, 0.28], [0.56, 0.26], [0.62, 0.5], [0.76, 0.6], [0.6, 0.66], [0.62, 0.84], [0.44, 0.8], [0.32, 0.98], [0.06, 0.66], [-0.04, 0.32], [-0.36, 0.34], [-0.62, 0.36], [-0.72, 0.22], [-0.82, 0.2]],
    lines: [[[0.02, -0.06], [0.14, -0.46], [0.38, -0.8]], [[0.18, -0.08], [0.28, -0.42], [0.52, -0.66]], [[0.32, -0.06], [0.38, -0.3], [0.54, -0.46]], [[0.06, 0.34], [0.16, 0.6], [0.32, 0.84]], [[0.22, 0.32], [0.34, 0.54], [0.5, 0.7]], [[-0.8, 0.1], [-0.77, 0.12]]],
    stars: [[0.2, 0.12], [0.1, -0.44], [0.42, -0.94], [0.1, -0.44], [0.2, 0.12], [0.14, 0.56], [0.36, 0.92], [0.14, 0.56], [0.2, 0.12], [0.94, 0.1], [0.2, 0.12], [-0.34, 0.25], [-0.96, 0.18]] },
  // a hart's head
  { at: [168, 572], size: [80, 72], soft: true,
    outline: [[0, 1.02], [0.16, 0.86], [0.18, 0.5], [0.24, 0.26], [0.62, 0.12], [0.34, -0.06], [0.14, -0.08], [-0.14, -0.08], [-0.34, -0.06], [-0.62, 0.12], [-0.24, 0.26], [-0.18, 0.5], [-0.16, 0.86]],
    lines: [[[0.1, -0.04], [0.26, -0.36], [0.58, -0.5], [0.76, -0.96]], [[0.26, -0.36], [0.24, -0.84]], [[0.58, -0.5], [0.98, -0.54]], [[-0.1, -0.04], [-0.26, -0.36], [-0.58, -0.5], [-0.76, -0.96]], [[-0.26, -0.36], [-0.24, -0.84]], [[-0.58, -0.5], [-0.98, -0.54]], [[-0.13, 0.26], [-0.07, 0.32]], [[0.13, 0.26], [0.07, 0.32]], [[-0.06, 0.82], [0, 0.88], [0.06, 0.82]]],
    stars: [[0, 0.92], [0.18, 0.3], [0.26, -0.36], [0.58, -0.5], [0.76, -0.96], [0.58, -0.5], [0.26, -0.36], [0, -0.02], [-0.26, -0.36], [-0.58, -0.5], [-0.76, -0.96], [-0.58, -0.5], [-0.26, -0.36], [-0.18, 0.3], [0, 0.92]] },
  // a harp
  { at: [856, 570], size: [66, 74],
    outline: [[-0.62, -0.86], [-0.34, -0.98], [0.02, -0.66], [0.5, -0.72], [0.86, -0.98], [0.98, -0.78], [0.3, 0.98], [-0.1, 0.98], [-0.62, -0.5]],
    lines: [[[-0.46, -0.7], [0, -0.44], [0.5, -0.5], [0.76, -0.7], [0.18, 0.8], [0.04, 0.8], [-0.46, -0.7]], [[-0.2, -0.56], [0.06, 0.74]], [[0.06, -0.44], [0.1, 0.74]], [[0.3, -0.46], [0.14, 0.74]], [[0.52, -0.52], [0.18, 0.7]]],
    stars: [[-0.34, -0.96], [0.02, -0.66], [0.5, -0.72], [0.92, -0.88], [0.3, 0.96], [-0.1, 0.96], [-0.62, -0.6], [-0.34, -0.96]] },
  // a cup
  { at: [132, 360], size: [46, 62],
    outline: [[-0.9, -0.9], [0.9, -0.9], [0.9, -0.5], [0.76, -0.16], [0.46, 0.08], [0.13, 0.18], [0.13, 0.34], [0.26, 0.42], [0.13, 0.5], [0.13, 0.7], [0.34, 0.8], [0.62, 0.86], [0.62, 0.98],
      [-0.62, 0.98], [-0.62, 0.86], [-0.34, 0.8], [-0.13, 0.7], [-0.13, 0.5], [-0.26, 0.42], [-0.13, 0.34], [-0.13, 0.18], [-0.46, 0.08], [-0.76, -0.16], [-0.9, -0.5]],
    lines: [[[-0.9, -0.9], [-0.5, -0.8], [0, -0.77], [0.5, -0.8], [0.9, -0.9]], [[-0.9, -0.9], [-0.5, -0.98], [0, -1], [0.5, -0.98], [0.9, -0.9]], [[-0.84, -0.44], [0, -0.36], [0.84, -0.44]]],
    stars: [[-0.9, -0.9], [0.9, -0.9], [0.76, -0.16], [0, 0.42], [0.62, 0.94], [-0.62, 0.94], [0, 0.42], [-0.76, -0.16], [-0.9, -0.9]] },
  // an hourglass
  { at: [892, 360], size: [42, 62],
    outline: [[-0.86, -0.96], [0.86, -0.96], [0.72, -0.46], [0.1, 0], [0.72, 0.46], [0.86, 0.96], [-0.86, 0.96], [-0.72, 0.46], [-0.1, 0], [-0.72, -0.46]],
    lines: [[[-0.8, -0.78], [0.8, -0.78]], [[-0.8, 0.78], [0.8, 0.78]], [[-0.5, -0.36], [0.5, -0.36]], [[-0.5, 0.76], [0, 0.42], [0.5, 0.76]]],
    stars: [[0, 0], [0.72, -0.46], [0.86, -0.96], [-0.86, -0.96], [-0.72, -0.46], [0, 0], [0.72, 0.46], [0.86, 0.96], [-0.86, 0.96], [-0.72, 0.46], [0, 0]] },
];

/** The constellations: each one's figure in pale blue thread, its stars in ivory, joined by a fine gold one. */
function constellations(cx: Pen, rng: Rng): void {
  for (const { at: [x, y], size: [w, h], soft, outline, lines = [], stars } of FIGURES) {
    const placed = (points: readonly Spot[]): Spot[] => points.map(([u, v]) => [x + u * w, y + v * h]);
    const shape = placed(outline), path = (): void => traced(cx, shape, { soft });
    cx.save();
    path();
    cx.fillStyle = 'rgba(16,26,62,0.62)';
    cx.fill();
    cx.clip();
    cx.lineWidth = 1.4;
    for (let off = -w * 2; off < w * 2; off += 3.4) {
      cx.strokeStyle = `rgba(136,164,222,${0.16 + rng() * 0.2})`;
      cx.beginPath();
      cx.moveTo(x + off - h, y - h * 1.2);
      cx.lineTo(x + off + h, y + h * 1.2);
      cx.stroke();
    }
    cx.restore();
    cx.strokeStyle = '#8ea9e0';
    cx.lineWidth = 2;
    cx.setLineDash([7, 1.8]);
    path();
    cx.stroke();
    cx.lineWidth = 1.5;
    for (const line of lines) {
      traced(cx, placed(line), { open: true });
      cx.stroke();
    }
    cx.setLineDash([]);
    const lights = placed(stars);
    cx.strokeStyle = 'rgba(236,200,116,0.85)';
    cx.lineWidth = 1.3;
    traced(cx, lights, { open: true });
    cx.stroke();
    lights.forEach(([sx, sy], k) => star(cx, sx, sy, k ? 6.5 : 10.5, k ? 4 : 8, k ? IVORY : PALE_GOLD, 0.36));
  }
}

/** The weave over all of it: a twill's light and dark threads, and a slub here and there. */
function twill(cx: Pen, rng: Rng): void {
  const tile = canvasOf(4, 4), on = ctx2d(tile);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const step = (x + y) % 4;
    on.fillStyle = step === 0 ? 'rgba(0,0,10,0.17)' : step === 2 ? 'rgba(255,240,210,0.075)' : 'rgba(0,0,0,0)';
    on.fillRect(x, y, 1, 1);
  }
  cx.fillStyle = cx.createPattern(tile, 'repeat')!;
  cx.fillRect(0, 0, W, H);
  for (let k = 0; k < 260; k++) {
    cx.fillStyle = rng() < 0.5 ? 'rgba(255,236,200,0.05)' : 'rgba(0,0,12,0.08)';
    cx.fillRect(rng() * W, Math.floor(rng() * H), 60 + rng() * 260, 1);
  }
}

/** The whole picture of the tapestry. */
export function paintTapestry(cx: Pen): void {
  const rng = mulberry(1212);
  cx.lineJoin = 'round';
  ground(cx, rng);
  cx.lineCap = 'butt';
  constellations(cx, rng);
  planets(cx, rng);
  hours(cx, rng);
  moons(cx, rng);
  sun(cx, rng);
  border(cx, rng);
  twill(cx, rng);
}

/** its folds, over its width, and how deep they hang at its hem (m) */
const FOLDS = { count: 7, deep: 0.02 };
/** the pole's middle off the wall and its thickness, the loops it hangs by, its fringe (m) */
const POLE = { out: 0.07, r: 0.016 }, LOOP = { count: 11, wide: 0.075, r: 0.022 }, FRINGE = { count: 84, long: 0.075 };

/** The tapestry `w` by `h` m hung by its loops from a pole on wall frame `g`, its middle at (0, y); its loops, fringe and
 *  tassels of `thread` (`libraryCloth`). */
export function tapestry(g: Node, M: Mats, thread: LitMaterial, w: number, h: number, y: number): void {
  const canvas = canvasOf(W, H);
  paintTapestry(ctx2d(canvas));
  const map = textureFromCanvas(canvas), cloth = M.rug.clone(), pole = y + h / 2 + LOOP.r;
  map.anisotropy = 4;
  Object.assign(cloth, { name: 'library tapestry', map, vertexColors: true });
  // (its threads keep some of their own colour under the room's amber lamps, as the paintings beside it do)
  cloth.emissiveMap = map;
  cloth.emissive.set(0xffffff);
  cloth.emissiveIntensity = 0.12;
  const fold = (x: number): number => Math.sin((x / w) * Math.PI * FOLDS.count);
  const hangs = (x: number, down: number): number => fold(x) * FOLDS.deep * (0.25 + 0.75 * down);
  const sheet = shapes.plane(w, h, 42, 8), at = sheet.attributes.position, light: number[] = [];
  for (let k = 0; k < at.count; k++) {
    const [x, down] = [at.getX(k), 0.5 - at.getY(k) / h], lit = 0.9 + 0.12 * fold(x) * (0.25 + 0.75 * down);
    at.setZ(k, hangs(x, down));
    light.push(lit, lit, lit);
  }
  sheet.setAttribute('color', floats(light, 3));
  sheet.computeVertexNormals();
  const put = (geometry: Geometry, material: LitMaterial, px: number, py: number, pz: number, casts = true): void => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(px, py, pz);
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    g.add(mesh);
  };
  put(sheet, cloth, 0, y, POLE.out);
  put(shapes.cylinder(POLE.r, POLE.r, w + 0.26, 12).rotateZ(Math.PI / 2), M.brass, 0, pole, POLE.out);
  const gold = dyeOf('#c8963e'), deep = dyeOf('#8a5e20'), red = dyeOf('#5e1524');
  for (let k = 0; k < LOOP.count; k++) {
    const x = (k / (LOOP.count - 1) - 0.5) * (w - LOOP.wide);
    put(dyed(shapes.cylinder(LOOP.r, LOOP.r, LOOP.wide, 12, 1, true).rotateZ(Math.PI / 2), k % 2 ? gold : red), thread, x, pole, POLE.out);
  }
  for (const s of [-1, 1]) {
    const end = s * (w / 2 + 0.13), knob = turned(g, [[0, 0], [0.024, 0.004], [0.014, 0.016], [0.032, 0.036], [0.034, 0.05], [0.022, 0.07], [0.01, 0.078], [0.014, 0.088], [0, 0.1]], end, pole, POLE.out, M.brass, 14);
    knob.rotation.z = -s * Math.PI / 2;
    const arm = s * (w / 2 + 0.07);
    box(g, 0.022, 0.022, POLE.out - 0.004, arm, pole - POLE.r - 0.022, POLE.out / 2 + 0.002, M.iron);
    box(g, 0.05, 0.14, 0.012, arm, pole - 0.1, 0.0075, M.iron);
    tassel(g, thread, s * (w / 2 + 0.105), pole - POLE.r + 0.004, POLE.out, 0.2);
  }
  // (its fringe off its hem, which hangs in the cloth's folds)
  for (let k = 0; k <= FRINGE.count; k++) {
    const x = (k / FRINGE.count - 0.5) * (w - 0.02), long = FRINGE.long * (k % 2 ? 1 : 0.86);
    put(dyed(shapes.cylinder(0.0085, 0.0105, long, 5, 1, true), k % 2 ? gold : deep), thread, x, y - h / 2 - long / 2 + 0.006, POLE.out + hangs(x, 1), false);
  }
}

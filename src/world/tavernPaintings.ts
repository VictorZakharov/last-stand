// The Ember & Oak's paintings as canvases (world/tavernPictures.ts hangs them): each first laid in as a scene with its
// own light (skies and hills worked a pixel at a time, what stands in them drawn over), then painted over in oils:
// strokes of three brushes laid along the forms, broad first, a finer one only where the broad one missed (after
// Hertzmann's painterly rendering). The sampler is stitched and the chart inked, neither brushed.
import { mulberry } from '../util';

/** a picture's side on the sheet (px) */
export const CELL = 320;
type Cx = CanvasRenderingContext2D;
type Rgb = readonly [number, number, number];
type Rng = () => number;

const clamp = (v: number): number => Math.max(0, Math.min(1, v));
const ease = (from: number, to: number, v: number): number => {
  const u = clamp((v - from) / (to - from));
  return u * u * (3 - 2 * u);
};
const mix = (a: Rgb, b: Rgb, t: number): [number, number, number] =>
  [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: Rgb, alpha = 1): string => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;

/** Value noise over a small repeating lattice, summed over four octaves (0..1). */
function clouds(seed: number): (x: number, y: number) => number {
  const rng = mulberry(seed), n = 64, lattice = Float32Array.from({ length: n * n }, rng);
  const at = (x: number, y: number): number => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
    const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), m = n - 1;
    const [p, q, r, s] = [lattice[(j & m) * n + (i & m)], lattice[(j & m) * n + ((i + 1) & m)],
      lattice[((j + 1) & m) * n + (i & m)], lattice[((j + 1) & m) * n + ((i + 1) & m)]];
    return (p + (q - p) * a) * (1 - b) + (r + (s - r) * a) * b;
  };
  return (x, y) => at(x, y) * 0.53 + at(x * 2.1 + 7, y * 2.1) * 0.27 + at(x * 4.3, y * 4.3 + 3) * 0.13 + at(x * 8.7, y * 8.7) * 0.07;
}

/** The whole picture coloured a pixel at a time from (u, v), each 0..1 from its top left. */
function wash(cx: Cx, colour: (u: number, v: number) => Rgb): void {
  const image = cx.createImageData(CELL, CELL), { data } = image;
  for (let y = 0, k = 0; y < CELL; y++) for (let x = 0; x < CELL; x++, k += 4) {
    const c = colour(x / CELL, y / CELL);
    data[k] = c[0]; data[k + 1] = c[1]; data[k + 2] = c[2]; data[k + 3] = 255;
  }
  cx.putImageData(image, 0, 0);
}

/** A closed shape through `points` (0..1 of the picture), curved through their middles unless `sharp`. */
function shape(cx: Cx, points: readonly (readonly [number, number])[], fill: string | CanvasGradient, sharp = false): void {
  const p = points.map(([x, y]) => [x * CELL, y * CELL]), n = p.length;
  cx.beginPath();
  if (sharp) p.forEach(([x, y], k) => (k ? cx.lineTo(x, y) : cx.moveTo(x, y)));
  else {
    const mid = (k: number): [number, number] => [(p[k % n][0] + p[(k + 1) % n][0]) / 2, (p[k % n][1] + p[(k + 1) % n][1]) / 2];
    cx.moveTo(...mid(n - 1));
    for (let k = 0; k < n; k++) cx.quadraticCurveTo(p[k][0], p[k][1], ...mid(k));
  }
  cx.closePath();
  cx.fillStyle = fill;
  cx.fill();
}

/** A round lit from `(lx, ly)` of its radius: its light, its own colour and its shade. */
function ball(cx: Cx, x: number, y: number, rx: number, ry: number, light: Rgb, own: Rgb, shade: Rgb, lx = -0.35, ly = -0.4): void {
  cx.save();
  cx.translate(x * CELL, y * CELL);
  cx.scale(rx * CELL, ry * CELL);
  const g = cx.createRadialGradient(lx, ly, 0.05, lx * 0.3, ly * 0.3, 1.15);
  g.addColorStop(0, css(light)); g.addColorStop(0.4, css(own)); g.addColorStop(1, css(shade));
  cx.fillStyle = g;
  cx.beginPath();
  cx.arc(0, 0, 1, 0, 7);
  cx.fill();
  cx.restore();
}

/** A soft glow added round (x, y). */
function glow(cx: Cx, x: number, y: number, r: number, c: Rgb, alpha: number): void {
  const g = cx.createRadialGradient(x * CELL, y * CELL, 0, x * CELL, y * CELL, r * CELL);
  g.addColorStop(0, css(c, alpha)); g.addColorStop(0.4, css(c, alpha * 0.35)); g.addColorStop(1, css(c, 0));
  cx.fillStyle = g;
  cx.fillRect(0, 0, CELL, CELL);
}

/** Dabs of leaf heaped in a crown at (x, y), dark under and bright toward the light. */
function crown(cx: Cx, rng: Rng, x: number, y: number, rx: number, ry: number, dark: Rgb, bright: Rgb, dabs: number, toLight = -1): void {
  for (let k = 0; k < dabs; k++) {
    const t = k / dabs, a = rng() * 6.283, r = Math.sqrt(rng());
    const dx = Math.cos(a) * r, dy = Math.sin(a) * r, lit = clamp(0.45 + dx * toLight * 0.3 - dy * 0.45 + (rng() - 0.5) * 0.5) * t;
    cx.fillStyle = css(mix(dark, bright, lit), 0.9);
    cx.beginPath();
    cx.ellipse((x + dx * rx) * CELL, (y + dy * ry) * CELL, (2 + rng() * 5) * (1.2 - t * 0.6), (1.5 + rng() * 3) * (1.2 - t * 0.6), rng() * 3, 0, 7);
    cx.fill();
  }
}

/** A pine from its foot at (x, foot), its boughs drooping, lit from one side. */
function pine(cx: Cx, rng: Rng, x: number, foot: number, high: number, dark: Rgb, bright: Rgb, toLight = 1): void {
  cx.fillStyle = css(mix(dark, [0, 0, 0], 0.3));
  cx.fillRect((x - 0.004) * CELL, (foot - high * 0.2) * CELL, 0.008 * CELL, high * 0.2 * CELL);
  const tiers = 9;
  for (let k = 0; k < tiers; k++) {
    const t = k / (tiers - 1), y = foot - high * (0.12 + t * 0.8), half = high * 0.2 * (1 - t * 0.9);
    for (let n = 0; n < 11; n++) {
      const s = (n / 10) * 2 - 1, reach = half * (0.8 + rng() * 0.35);
      cx.strokeStyle = css(mix(dark, bright, clamp(0.25 + s * toLight * 0.5 + rng() * 0.3)), 0.95);
      cx.lineWidth = 1.2 + high * 7 * (1 - t * 0.6);
      cx.beginPath();
      cx.moveTo(x * CELL, (y - high * 0.05) * CELL);
      cx.lineTo((x + s * reach) * CELL, (y + high * 0.045 * (0.5 + Math.abs(s))) * CELL);
      cx.stroke();
    }
  }
}

/** A ridge's height at u (0..1 down the picture) round `base`. */
const ridge = (noise: (x: number, y: number) => number, base: number, tall: number, often: number, row: number) =>
  (u: number): number => base - (noise(u * often, row) - 0.5) * tall * 2;

type Paint = (cx: Cx, rng: Rng) => void;

/** the valley at dawn: snow peaks, hills in haze, a river catching the sky, pines before it */
const valley: Paint = (cx, rng) => {
  const n = clouds(5), peaks = ridge(n, 0.38, 0.22, 5, 1.3), far = ridge(n, 0.52, 0.09, 4, 7.7), near = ridge(n, 0.66, 0.1, 3, 13.2);
  const river = (v: number): number => 0.52 + Math.sin((v - 0.55) * 13) * 0.13 * (1.1 - v);
  wash(cx, (u, v) => {
    const c = n(u * 5 + v * 2, v * 11), sun = Math.exp(-((u - 0.7) ** 2 * 7 + (v - 0.36) ** 2 * 30));
    if (v < peaks(u)) {
      const sky = mix(mix([70, 104, 146], [238, 196, 142], ease(0.02, 0.42, v)), [255, 236, 196], sun);
      return mix(sky, mix([224, 150, 120], [255, 224, 184], sun), ease(0.5, 0.7, c) * 0.75);
    }
    if (v < far(u)) {
      const deep = v - peaks(u), face = n(u * 22 + deep * 30, v * 16) - 0.5 + (peaks(u + 0.012) - peaks(u)) * 14;
      const rock = mix([88, 96, 128], [212, 160, 140], clamp(0.5 + face * 1.6));
      const snow = mix([150, 164, 196], [255, 228, 206], clamp(0.5 + face * 1.8));
      return mix(mix(rock, snow, ease(0.1, 0.0, deep + (c - 0.5) * 0.16)), [206, 186, 178], ease(0.02, 0.2, deep) * 0.7);
    }
    if (v < near(u)) {
      const lit = clamp(n(u * 14, v * 20) * 1.6 - 0.35 + (far(u + 0.02) - far(u)) * 8);
      return mix(mix([72, 98, 84], [170, 164, 96], lit), [206, 190, 170], ease(0.14, 0, v - far(u)) * 0.6);
    }
    const lit = clamp(n(u * 12, v * 26) * 1.8 - 0.4), bank = Math.abs(u - river(v)) - 0.012 - (v - 0.6) * 0.16;
    const field = mix(mix([40, 66, 38], [150, 148, 62], lit), [28, 42, 26], ease(0.8, 1, v));
    return bank < 0 ? mix([120, 146, 164], [250, 218, 172], clamp(n(u * 6, v * 50) * 1.5 - 0.2)) : mix([74, 62, 40], field, ease(0, 0.02, bank));
  });
  for (let k = 0; k < 26; k++) pine(cx, rng, rng(), 0.64 + rng() * 0.05, 0.05 + rng() * 0.03, [38, 58, 50], [110, 120, 74]);
  for (const [x, foot, high] of [[0.06, 0.94, 0.5], [0.17, 0.98, 0.36], [0.27, 0.95, 0.24], [0.95, 0.97, 0.44], [0.86, 0.99, 0.28]]) {
    pine(cx, rng, x, foot, high, [18, 32, 24], [116, 118, 56]);
  }
};

/** the tavern itself by night under a moon, its windows lit on the snow of its yard */
const tavern: Paint = (cx, rng) => {
  const n = clouds(17), hill = ridge(n, 0.56, 0.12, 4, 3.1);
  wash(cx, (u, v) => {
    const moon = Math.hypot(u - 0.8, v - 0.17), c = n(u * 4 + 1, v * 9);
    if (v < hill(u)) {
      const sky = mix([12, 20, 44], [58, 78, 112], ease(0, 0.6, v) + Math.exp(-moon * 7) * 0.7);
      return mix(sky, [116, 130, 152], ease(0.52, 0.72, c) * (0.25 + Math.exp(-moon * 4) * 0.7));
    }
    if (v < 0.7) return mix([18, 28, 44], [40, 54, 70], n(u * 20, v * 24));
    const warm = Math.exp(-((u - 0.45) ** 2 * 14 + (v - 0.74) ** 2 * 55));
    return mix(mix([52, 66, 96], [128, 146, 176], clamp(n(u * 5, v * 24) * 1.4 - 0.2)), [250, 176, 88], warm * 0.75);
  });
  for (let k = 0; k < 42; k++) {
    cx.fillStyle = css([240, 240, 255], 0.35 + rng() * 0.6);
    cx.fillRect(rng() * CELL, rng() * 0.4 * CELL, 1 + rng(), 1 + rng());
  }
  glow(cx, 0.8, 0.17, 0.16, [220, 226, 240], 0.7);
  ball(cx, 0.8, 0.17, 0.045, 0.045, [255, 252, 236], [240, 236, 214], [206, 206, 196]);
  for (let k = 0; k < 13; k++) pine(cx, rng, k / 12 + (rng() - 0.5) * 0.05, 0.68 + rng() * 0.03, 0.16 + rng() * 0.16, [10, 18, 28], [52, 72, 92]);
  // (its stone foot, its framed upper storey, a wing, each with a snowy roof)
  const wall = (x0: number, x1: number, y0: number, y1: number, a: Rgb, b: Rgb): void => {
    const g = cx.createLinearGradient(x0 * CELL, 0, x1 * CELL, 0);
    g.addColorStop(0, css(a)); g.addColorStop(1, css(b));
    shape(cx, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], g, true);
  };
  wall(0.62, 0.84, 0.52, 0.76, [86, 70, 60], [52, 46, 50]);
  shape(cx, [[0.58, 0.53], [0.66, 0.4], [0.82, 0.4], [0.88, 0.53]], '#aeb9d0', true);
  wall(0.24, 0.66, 0.6, 0.79, [96, 86, 80], [70, 62, 62]);
  for (let k = 0; k < 60; k++) {
    cx.fillStyle = css(mix([60, 54, 56], [142, 124, 106], rng()), 0.7);
    cx.fillRect((0.245 + rng() * 0.39) * CELL, (0.605 + Math.floor(rng() * 7) * 0.026) * CELL, 6 + rng() * 9, 6);
  }
  wall(0.24, 0.66, 0.42, 0.6, [178, 148, 112], [116, 98, 88]);
  shape(cx, [[0.24, 0.42], [0.45, 0.2], [0.66, 0.42]], '#8d765f', true);
  shape(cx, [[0.18, 0.45], [0.45, 0.155], [0.72, 0.45], [0.66, 0.45], [0.45, 0.225], [0.24, 0.45]], '#c3cde0', true);
  cx.strokeStyle = '#33221a'; cx.lineWidth = 4;
  for (const [x0, y0, x1, y1] of [[0.24, 0.42, 0.24, 0.6], [0.38, 0.42, 0.38, 0.6], [0.52, 0.42, 0.52, 0.6], [0.66, 0.42, 0.66, 0.6],
    [0.24, 0.425, 0.66, 0.425], [0.23, 0.6, 0.67, 0.6], [0.45, 0.23, 0.45, 0.42], [0.24, 0.6, 0.38, 0.43], [0.66, 0.6, 0.52, 0.43]]) {
    cx.beginPath(); cx.moveTo(x0 * CELL, y0 * CELL); cx.lineTo(x1 * CELL, y1 * CELL); cx.stroke();
  }
  shape(cx, [[0.545, 0.16], [0.6, 0.16], [0.6, 0.33], [0.545, 0.29]], '#6d625f', true);
  for (let k = 0; k < 12; k++) glow(cx, 0.575 + k * 0.012 + Math.sin(k) * 0.01, 0.14 - k * 0.012, 0.035 + k * 0.004, [170, 176, 196], 0.24);
  for (const [x, y, w, h] of [[0.28, 0.46, 0.06, 0.09], [0.42, 0.45, 0.065, 0.1], [0.56, 0.46, 0.06, 0.09], [0.29, 0.645, 0.075, 0.08],
    [0.54, 0.645, 0.075, 0.08], [0.425, 0.3, 0.05, 0.06], [0.7, 0.58, 0.07, 0.08]]) {
    glow(cx, x + w / 2, y + h / 2, 0.11, [255, 170, 70], 0.42);
    const g = cx.createLinearGradient(0, y * CELL, 0, (y + h) * CELL);
    g.addColorStop(0, '#ffe9a8'); g.addColorStop(1, '#f39b3c');
    cx.fillStyle = g; cx.fillRect(x * CELL, y * CELL, w * CELL, h * CELL);
    cx.strokeStyle = '#4a2c18'; cx.lineWidth = 2;
    cx.strokeRect(x * CELL, y * CELL, w * CELL, h * CELL);
    cx.beginPath(); cx.moveTo((x + w / 2) * CELL, y * CELL); cx.lineTo((x + w / 2) * CELL, (y + h) * CELL);
    cx.moveTo(x * CELL, (y + h / 2) * CELL); cx.lineTo((x + w) * CELL, (y + h / 2) * CELL); cx.stroke();
  }
  shape(cx, [[0.41, 0.79], [0.41, 0.67], [0.45, 0.645], [0.49, 0.67], [0.49, 0.79]], '#5f2f18', true);
  glow(cx, 0.45, 0.69, 0.12, [255, 176, 80], 0.5);
};

/** a glazed jug of poppies and corn on a table's edge */
const poppies: Paint = (cx, rng) => {
  const n = clouds(29);
  wash(cx, (u, v) => (v < 0.76
    ? mix(mix([34, 26, 24], [122, 88, 58], Math.exp(-((u - 0.3) ** 2 * 6 + (v - 0.4) ** 2 * 5))), [20, 16, 18], n(u * 4, v * 4) * 0.5)
    : mix(mix([146, 92, 48], [70, 40, 22], clamp((v - 0.76) * 4)), [44, 24, 14], n(u * 3, v * 40) * 0.55)));
  cx.save(); cx.filter = 'none';
  shape(cx, [[0.5, 0.8], [0.72, 0.8], [0.93, 0.85], [0.8, 0.88], [0.5, 0.86]], 'rgba(20,10,6,0.55)');
  cx.restore();
  // (the jug: a belly, a neck, a lip and an ear)
  cx.strokeStyle = '#5b6f74'; cx.lineWidth = 9;
  cx.beginPath(); cx.ellipse(0.635 * CELL, 0.64 * CELL, 0.075 * CELL, 0.085 * CELL, 0.2, -1.7, 1.6); cx.stroke();
  ball(cx, 0.49, 0.7, 0.15, 0.145, [236, 238, 224], [142, 166, 168], [42, 54, 66]);
  const neck = cx.createLinearGradient(0.4 * CELL, 0, 0.59 * CELL, 0);
  neck.addColorStop(0, '#bccbc8'); neck.addColorStop(0.35, '#e8ebdc'); neck.addColorStop(1, '#46586a');
  shape(cx, [[0.41, 0.6], [0.42, 0.52], [0.39, 0.485], [0.6, 0.485], [0.57, 0.52], [0.58, 0.6]], neck, true);
  cx.strokeStyle = 'rgba(38,72,122,0.8)'; cx.lineWidth = 2.5;
  for (const [y, half] of [[0.62, 0.115], [0.78, 0.115]]) { cx.beginPath(); cx.ellipse(0.49 * CELL, y * CELL, half * CELL, 0.018 * CELL, 0, 0, 3.14); cx.stroke(); }
  for (let k = 0; k < 5; k++) { cx.beginPath(); cx.arc((0.4 + k * 0.045) * CELL, (0.7 + Math.sin(k * 1.5) * 0.01) * CELL, 5, 0, 5); cx.stroke(); }
  // (stalks, corn and leaves, then the poppies, the far ones first)
  const blooms = [[0.3, 0.3, 0.062], [0.68, 0.27, 0.06], [0.52, 0.16, 0.058], [0.2, 0.44, 0.055], [0.77, 0.42, 0.058],
    [0.4, 0.24, 0.075], [0.61, 0.38, 0.08], [0.37, 0.41, 0.082], [0.5, 0.31, 0.078]];
  const stalk = (x: number, y: number, tone: string, wide: number): void => {
    cx.strokeStyle = tone; cx.lineWidth = wide;
    cx.beginPath(); cx.moveTo((0.47 + (x - 0.5) * 0.12) * CELL, 0.5 * CELL); cx.quadraticCurveTo((x * 0.6 + 0.2) * CELL, (y + 0.17) * CELL, x * CELL, y * CELL); cx.stroke();
  };
  for (let k = 0; k < 9; k++) {
    const x = 0.14 + k * 0.09 + rng() * 0.03, y = 0.1 + rng() * 0.18;
    stalk(x, y, '#8c7a3c', 1.6);
    for (let g = 0; g < 9; g++) ball(cx, x + (g % 2 ? 0.007 : -0.007), y + g * 0.011 - 0.04, 0.008, 0.009, [250, 220, 130], [204, 154, 66], [104, 70, 30]);
  }
  for (let k = 0; k < 24; k++) {
    const x = 0.2 + rng() * 0.6, y = 0.26 + rng() * 0.24;
    cx.save(); cx.translate(x * CELL, y * CELL); cx.rotate(rng() * 6);
    cx.fillStyle = css(mix([34, 54, 30], [128, 146, 76], rng()));
    cx.beginPath(); cx.ellipse(0, 0, 15 + rng() * 9, 4 + rng() * 3, 0, 0, 7); cx.fill(); cx.restore();
  }
  for (const [x, y] of blooms) stalk(x, y, '#4c6236', 2.4);
  for (const [x, y, r] of blooms) {
    for (const [a, light, own, shade] of [[-1.7, [226, 74, 44], [168, 28, 20], [84, 10, 14]], [1.5, [238, 96, 52], [196, 40, 24], [104, 14, 14]],
      [3.0, [250, 122, 66], [214, 52, 28], [122, 18, 16]], [0.2, [255, 138, 76], [222, 60, 30], [120, 18, 16]]] as [number, Rgb, Rgb, Rgb][]) {
      ball(cx, x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.34, r * 0.72, r * 0.6, light, own, shade);
    }
    ball(cx, x, y + r * 0.05, r * 0.25, r * 0.2, [92, 88, 60], [34, 26, 26], [12, 8, 10]);
    for (let k = 0; k < 12; k++) { cx.fillStyle = 'rgba(24,14,18,0.85)'; cx.fillRect((x + Math.cos(k * 0.53) * r * 0.36) * CELL, (y + Math.sin(k * 0.53) * r * 0.3) * CELL, 1.8, 1.8); }
  }
  for (const [x, y] of [[0.25, 0.86], [0.32, 0.89], [0.71, 0.9]]) ball(cx, x, y, 0.035, 0.016, [246, 110, 60], [196, 40, 24], [90, 14, 12]);
};

/** a stag at the wood's edge in autumn mist */
const stag: Paint = (cx, rng) => {
  const n = clouds(41);
  wash(cx, (u, v) => {
    const sun = Math.exp(-((u - 0.62) ** 2 * 6 + (v - 0.32) ** 2 * 9)), c = n(u * 5, v * 7);
    if (v < 0.7) return mix(mix([120, 98, 74], [248, 214, 150], sun + c * 0.15), [92, 82, 74], ease(0.55, 0.15, v) * (1 - sun) * 0.5);
    return mix(mix([104, 78, 40], [206, 156, 72], clamp(n(u * 8, v * 34) * 1.7 - 0.4 + sun * 0.4)), [42, 32, 22], ease(0.78, 1, v) * 0.8);
  });
  const trunk = (x: number, wide: number, dark: Rgb, bright: Rgb, foot: number): void => {
    const g = cx.createLinearGradient((x - wide) * CELL, 0, (x + wide) * CELL, 0);
    g.addColorStop(0, css(dark)); g.addColorStop(0.75, css(mix(dark, bright, 0.5))); g.addColorStop(1, css(bright));
    shape(cx, [[x - wide * 0.7, 0], [x + wide * 0.6, 0], [x + wide * 0.8, foot - 0.1], [x + wide * 1.5, foot], [x - wide * 1.6, foot], [x - wide, foot - 0.12]], g, true);
  };
  for (let k = 0; k < 12; k++) trunk(rng(), 0.008 + rng() * 0.008, [148, 124, 94], [196, 166, 120], 0.68 + rng() * 0.03);
  for (const [x, w] of [[0.33, 0.017], [0.9, 0.02], [0.78, 0.014]]) trunk(x, w, [88, 68, 50], [182, 136, 82], 0.74);
  for (let k = 0; k < 7; k++) crown(cx, rng, 0.1 + k * 0.14, 0.06 + rng() * 0.08, 0.14, 0.08, [110, 66, 34], [240, 172, 74], 90, 1);
  // (the stag: haunch to chest, neck, head turned to us, four legs, its light on its back)
  const hide = cx.createLinearGradient(0, 0.42 * CELL, 0, 0.72 * CELL);
  hide.addColorStop(0, '#c98a4c'); hide.addColorStop(0.4, '#8c5128'); hide.addColorStop(1, '#3c2114');
  const leg = (x: number, knee: number, foot: number, tone: string): void => shape(cx, [[x - 0.024, 0.6], [x + 0.026, 0.6], [x + 0.012 + knee, 0.72],
    [x + 0.009 + foot, 0.85], [x + 0.014 + foot, 0.872], [x - 0.012 + foot, 0.872], [x - 0.008 + knee, 0.72]], tone, true);
  leg(0.425, -0.012, -0.004, '#2f1a10'); leg(0.655, 0.02, 0.006, '#2f1a10');
  shape(cx, [[0.385, 0.5], [0.42, 0.45], [0.52, 0.462], [0.62, 0.452], [0.7, 0.47], [0.725, 0.55], [0.7, 0.63], [0.62, 0.635], [0.52, 0.655], [0.42, 0.64], [0.375, 0.58]], hide);
  shape(cx, [[0.375, 0.56], [0.345, 0.4], [0.33, 0.33], [0.385, 0.31], [0.43, 0.38], [0.48, 0.47], [0.45, 0.6]], hide);
  shape(cx, [[0.35, 0.5], [0.36, 0.42], [0.4, 0.46], [0.41, 0.58], [0.385, 0.62]], 'rgba(222,176,120,0.55)');
  leg(0.45, 0.004, 0.0, '#5f351d'); leg(0.695, 0.024, 0.012, '#5f351d');
  shape(cx, [[0.33, 0.27], [0.385, 0.265], [0.4, 0.31], [0.375, 0.35], [0.365, 0.4], [0.345, 0.405], [0.334, 0.35], [0.315, 0.31]], '#9c6032');
  shape(cx, [[0.35, 0.37], [0.37, 0.37], [0.368, 0.408], [0.345, 0.408]], '#e2c8a0');
  for (const s of [-1, 1]) {
    shape(cx, [[0.357 + s * 0.03, 0.29], [0.357 + s * 0.085, 0.262], [0.357 + s * 0.075, 0.3]], '#7d4a28');
    ball(cx, 0.357 + s * 0.021, 0.315, 0.007, 0.008, [120, 90, 70], [22, 14, 12], [8, 6, 6]);
    cx.lineCap = 'round';
    const beam = [[0.357 + s * 0.015, 0.27], [0.357 + s * 0.05, 0.22], [0.357 + s * 0.11, 0.18], [0.357 + s * 0.115, 0.1], [0.357 + s * 0.085, 0.045]];
    const tines = [[1, 0.045, 0.17], [2, 0.15, 0.13], [2, 0.075, 0.115], [3, 0.155, 0.05]];
    for (const [tone, wide, off] of [['#4e341e', 6, 0], ['#d9b27c', 2.4, -1]] as const) {
      cx.strokeStyle = tone; cx.lineWidth = wide;
      cx.beginPath();
      beam.forEach(([x, y], k) => (k ? cx.lineTo(x * CELL, y * CELL + off) : cx.moveTo(x * CELL, y * CELL + off)));
      for (const [k, x, y] of tines) { cx.moveTo(beam[k][0] * CELL, beam[k][1] * CELL + off); cx.lineTo((0.357 + s * x) * CELL, y * CELL + off); }
      cx.stroke();
    }
  }
  cx.fillStyle = '#20120c'; cx.fillRect(0.349 * CELL, 0.392 * CELL, 5, 3);
  cx.strokeStyle = 'rgba(255,220,160,0.8)'; cx.lineWidth = 2.5;
  cx.beginPath(); cx.moveTo(0.44 * CELL, 0.452 * CELL); cx.quadraticCurveTo(0.56 * CELL, 0.468 * CELL, 0.7 * CELL, 0.474 * CELL); cx.stroke();
  for (const [x, w, foot] of [[0.05, 0.05, 1.0], [0.97, 0.045, 0.98]]) trunk(x, w, [30, 22, 18], [126, 84, 46], foot);
  for (let k = 0; k < 150; k++) {
    const x = rng(), y = 0.8 + rng() * 0.2, high = 6 + rng() * 26 * (y - 0.7);
    cx.strokeStyle = css(mix([50, 40, 22], [222, 172, 84], rng() * 0.9), 0.85); cx.lineWidth = 1.4;
    cx.beginPath(); cx.moveTo(x * CELL, y * CELL); cx.quadraticCurveTo(x * CELL + 2, y * CELL - high, x * CELL + (rng() - 0.5) * 16, y * CELL - high * 1.6); cx.stroke();
  }
};

/** a head and shoulders lit from the left out of the dark: `hair`, coat, and what's particular to the sitter */
function sitter(cx: Cx, rng: Rng, look: { coat: Rgb; hair: Rgb; beard: boolean; cap: Rgb | null; lady: boolean }): void {
  const n = clouds(look.lady ? 71 : 59), { coat, hair, beard, cap, lady } = look, face = lady ? 0.092 : 0.105;
  wash(cx, (u, v) => mix(mix([26, 20, 18], [104, 80, 52], Math.exp(-((u - 0.28) ** 2 * 5 + (v - 0.35) ** 2 * 4))), [18, 14, 14], n(u * 5, v * 5) * 0.6));
  const light = (c: Rgb, k: number): Rgb => mix(c, [255, 236, 200], k), dark = (c: Rgb, k: number): Rgb => mix(c, [14, 8, 8], k);
  // (nearer than laid out: the head a third of the picture)
  cx.save();
  cx.translate(0.5 * CELL, 0.44 * CELL); cx.scale(1.34, 1.34); cx.translate(-0.5 * CELL, -0.42 * CELL);
  if (lady) ball(cx, 0.51, 0.42, 0.155, 0.2, light(hair, 0.35), hair, dark(hair, 0.75));
  // (shoulders, the coat's folds and its collar)
  const cloth = cx.createLinearGradient(0.1 * CELL, 0, 0.92 * CELL, 0);
  cloth.addColorStop(0, css(light(coat, 0.18))); cloth.addColorStop(0.45, css(coat)); cloth.addColorStop(1, css(dark(coat, 0.8)));
  shape(cx, [[0.04, 1.05], [0.1, 0.8], [0.26, 0.7], [0.42, 0.63], [0.6, 0.63], [0.76, 0.7], [0.92, 0.8], [0.99, 1.05]], cloth);
  for (let k = 0; k < 16; k++) {
    const x = 0.12 + rng() * 0.76;
    cx.strokeStyle = css(rng() > 0.5 ? light(coat, 0.28) : dark(coat, 0.55), 0.5); cx.lineWidth = 3 + rng() * 5;
    cx.beginPath(); cx.moveTo(x * CELL, (0.76 + rng() * 0.06) * CELL); cx.quadraticCurveTo((x + 0.03) * CELL, 0.88 * CELL, (x + (x - 0.5) * 0.2) * CELL, CELL); cx.stroke();
  }
  const skin: [Rgb, Rgb, Rgb] = lady ? [[255, 226, 196], [220, 166, 132], [104, 58, 46]] : [[250, 212, 172], [204, 142, 104], [84, 44, 34]];
  shape(cx, [[0.43, 0.52], [0.57, 0.52], [0.585, 0.68], [0.5, 0.74], [0.415, 0.68]], css(dark(skin[1], 0.35)));
  const linen = cx.createLinearGradient(0.36 * CELL, 0, 0.64 * CELL, 0);
  linen.addColorStop(0, '#f4ead2'); linen.addColorStop(1, '#6a5c50');
  if (lady) {
    shape(cx, [[0.3, 0.7], [0.4, 0.655], [0.5, 0.75], [0.6, 0.655], [0.7, 0.71], [0.6, 0.8], [0.5, 0.845], [0.39, 0.8]], linen);
    for (let k = 0; k < 9; k++) ball(cx, 0.425 + k * 0.0188, 0.658 + Math.sin((k / 8) * 3.14) * 0.05, 0.0095, 0.0095, [255, 255, 246], [222, 212, 198], [92, 78, 74]);
  } else shape(cx, [[0.4, 0.64], [0.44, 0.62], [0.5, 0.74], [0.56, 0.62], [0.61, 0.65], [0.57, 0.8], [0.5, 0.86], [0.42, 0.79]], linen);
  // (the head: jaw and skull, an ear, the far side in shade)
  ball(cx, 0.6, 0.42, 0.018, 0.034, dark(skin[1], 0.1), dark(skin[1], 0.4), dark(skin[2], 0.4));
  ball(cx, 0.495, 0.4, face, 0.145, skin[0], skin[1], skin[2], -0.5, -0.25);
  ball(cx, 0.49, 0.47, face * 0.82, 0.095, mix(skin[0], skin[1], 0.35), skin[1], skin[2], -0.6, -0.2);
  for (const [x, y, r] of [[0.605, 0.42, 0.075], [0.585, 0.5, 0.07]]) glow(cx, x, y, r, skin[2], 0.55);
  // (sockets, eyes, brows, the nose by its shade, the mouth)
  for (const [x, wide] of [[0.446, 0.027], [0.54, 0.025]]) {
    glow(cx, x, 0.39, 0.036, css3(skin[1], 0.75), x < 0.5 ? 0.6 : 0.8);
    ball(cx, x, 0.396, wide * 0.72, 0.0105, x < 0.5 ? [246, 236, 220] : [206, 184, 164], x < 0.5 ? [214, 198, 180] : [164, 136, 118], [104, 74, 62]);
    ball(cx, x + 0.001, 0.396, 0.0092, 0.0105, [120, 92, 62], [58, 38, 26], [18, 10, 8]);
    cx.fillStyle = '#fffaf0'; cx.fillRect((x - 0.004) * CELL, 0.39 * CELL, 1.6, 1.6);
    cx.strokeStyle = 'rgba(52,26,20,0.9)'; cx.lineWidth = lady ? 2 : 1.7;
    cx.beginPath(); cx.ellipse(x * CELL, 0.399 * CELL, wide * 0.78 * CELL, 0.0145 * CELL, 0, 3.4, 6.05); cx.stroke();
    cx.strokeStyle = css(dark(hair, 0.35), 0.9); cx.lineWidth = lady ? 2.2 : 4.5;
    cx.beginPath(); cx.ellipse(x * CELL, 0.378 * CELL, wide * 1.05 * CELL, 0.02 * CELL, x < 0.5 ? -0.05 : 0.1, 3.5, 5.95); cx.stroke();
  }
  shape(cx, [[0.497, 0.39], [0.507, 0.41], [0.518, 0.462], [0.5, 0.474], [0.503, 0.44]], css(skin[2], 0.55));
  ball(cx, 0.488, 0.457, 0.0165, 0.014, skin[0], mix(skin[0], skin[1], 0.8), mix(skin[1], skin[2], 0.5));
  for (const x of [0.424, 0.545]) glow(cx, x, 0.455, 0.045, [206, 84, 62], 0.3);
  const lip: Rgb = lady ? [176, 62, 56] : [150, 78, 64];
  shape(cx, [[0.458, 0.506], [0.48, 0.499], [0.493, 0.503], [0.507, 0.499], [0.53, 0.506], [0.495, 0.514]], css(dark(lip, 0.25)));
  shape(cx, [[0.462, 0.508], [0.495, 0.511], [0.526, 0.508], [0.51, 0.524], [0.48, 0.524]], css(light(lip, 0.18)));
  const strands = (count: number, from: (t: number) => [number, number], to: (t: number) => [number, number], bend: number): void => {
    for (let k = 0; k < count; k++) {
      const t = rng(), [x0, y0] = from(t), [x1, y1] = to(t);
      cx.strokeStyle = css(mix(dark(hair, 0.55), light(hair, 0.45), clamp(1.05 - x0 * 1.5 + rng() * 0.6)), 0.85); cx.lineWidth = 1.2 + rng() * 1.8;
      cx.beginPath(); cx.moveTo(x0 * CELL, y0 * CELL);
      cx.quadraticCurveTo(((x0 + x1) / 2 + bend * (x0 - 0.5)) * CELL, (y0 + y1) / 2 * CELL, x1 * CELL, y1 * CELL); cx.stroke();
    }
  };
  if (beard) {
    strands(420, (t) => [0.4 + t * 0.19, 0.475 + Math.abs(t - 0.5) * -0.06 + 0.045 + rng() * 0.02], (t) => [0.43 + t * 0.13, 0.58 + rng() * 0.075 - Math.abs(t - 0.5) * 0.06], 0.25);
    strands(110, (t) => [0.49 + (t - 0.5) * 0.01, 0.488], (t) => [0.495 + (t - 0.5) * 0.14, 0.512 + rng() * 0.012], 0.1);
    strands(70, () => [0.402 + rng() * 0.008, 0.37 + rng() * 0.05], () => [0.404, 0.51], 0.05);
    strands(70, () => [0.588 + rng() * 0.008, 0.37 + rng() * 0.05], () => [0.586, 0.51], 0.05);
  }
  if (lady) {
    // (parted over the brow, swept back over each temple, and down behind the shoulders)
    for (let k = 0; k < 460; k++) {
      const s = k % 2 ? 1 : -1, t = rng(), lit = clamp((s < 0 ? 0.75 : 0.3) + (rng() - 0.5) * 0.7 - Math.abs(t - 0.4) * 0.5);
      const [x0, y0] = [0.495 + s * t * 0.02, 0.248 + t * 0.026], x1 = 0.5 + s * (0.142 - t * 0.04), low = 0.4 + rng() * 0.24;
      cx.strokeStyle = css(mix(dark(hair, 0.6), light(hair, 0.42), lit), 0.85); cx.lineWidth = 1.2 + rng() * 1.6;
      cx.beginPath(); cx.moveTo(x0 * CELL, y0 * CELL);
      cx.bezierCurveTo((0.5 + s * (0.1 - t * 0.02)) * CELL, (0.235 + t * 0.045) * CELL, (x1 + s * 0.014) * CELL, 0.36 * CELL, (x1 + s * Math.sin(low * 24) * 0.008) * CELL, low * CELL); cx.stroke();
    }
  } else strands(260, (t) => [0.4 + t * 0.2, 0.31 - Math.sin(t * 3.14) * 0.055], (t) => [t < 0.6 ? 0.392 : 0.602, 0.345 + rng() * 0.03], 0.8);
  if (cap) {
    ball(cx, 0.51, 0.275, 0.15, 0.062, light(cap, 0.3), cap, dark(cap, 0.75), -0.5, -0.3);
    shape(cx, [[0.375, 0.3], [0.49, 0.282], [0.62, 0.3], [0.61, 0.325], [0.49, 0.306], [0.385, 0.325]], css(dark(cap, 0.45)));
  }
  cx.restore();
}
const css3 = (c: Rgb, k: number): Rgb => mix(c, [70, 30, 24], k);

/** a boat coming in over the lake at sunset */
const lake: Paint = (cx, rng) => {
  const n = clouds(83), shore = ridge(n, 0.44, 0.08, 5, 2.2), sunAt = 0.66;
  const sky = (u: number, v: number): Rgb => {
    const sun = Math.exp(-((u - sunAt) ** 2 * 9 + (v - 0.4) ** 2 * 26)), c = n(u * 3.4 + v * 3, v * 13);
    const air = mix(mix([48, 58, 104], [236, 134, 78], ease(0.02, 0.42, v)), [255, 222, 140], sun);
    return mix(air, mix([112, 62, 92], [255, 176, 104], sun + ease(0.1, 0.45, v) * 0.6), ease(0.48, 0.66, c) * 0.85);
  };
  wash(cx, (u, v) => {
    if (v < shore(u)) return sky(u, v);
    if (v < 0.47) return mix([62, 48, 74], [130, 84, 82], n(u * 20, v * 30));
    const wave = n(u * 7, v * 60 / (0.4 + v)) - 0.5, under = sky(u + wave * 0.05, clamp(0.94 - v + wave * 0.13));
    const path = Math.exp(-((u - sunAt + wave * 0.12) ** 2) * 260 / (0.4 + v)) * (wave > -0.06 ? 0.8 : 0.1);
    return mix(mix(under, [22, 30, 56], 0.28 + ease(0.55, 1, v) * 0.45), [255, 226, 150], path);
  });
  ball(cx, sunAt, 0.385, 0.036, 0.036, [255, 252, 220], [255, 232, 160], [255, 206, 118]);
  // (her hull, her lug sail with the light through it, a man at the oar, all under her again in the water)
  shape(cx, [[0.2, 0.735], [0.46, 0.735], [0.43, 0.85], [0.31, 0.93], [0.24, 0.84]], 'rgba(20,14,22,0.4)');
  const sail = cx.createLinearGradient(0.28 * CELL, 0, 0.47 * CELL, 0);
  sail.addColorStop(0, '#8a4a34'); sail.addColorStop(0.7, '#e8a460'); sail.addColorStop(1, '#ffd894');
  shape(cx, [[0.3, 0.36], [0.4, 0.315], [0.465, 0.62], [0.36, 0.655], [0.302, 0.62]], sail, true);
  cx.strokeStyle = 'rgba(92,44,28,0.55)'; cx.lineWidth = 1.5;
  for (let k = 1; k < 4; k++) { cx.beginPath(); cx.moveTo((0.301 + k * 0.004) * CELL, (0.36 + k * 0.065) * CELL); cx.lineTo((0.4 + k * 0.016) * CELL, (0.33 + k * 0.07) * CELL); cx.stroke(); }
  cx.strokeStyle = '#2c1a14'; cx.lineWidth = 4;
  cx.beginPath(); cx.moveTo(0.335 * CELL, 0.71 * CELL); cx.lineTo(0.338 * CELL, 0.3 * CELL); cx.stroke();
  cx.lineWidth = 2.5; cx.beginPath(); cx.moveTo(0.205 * CELL, 0.6 * CELL); cx.lineTo(0.12 * CELL, 0.77 * CELL); cx.stroke();
  shape(cx, [[0.215, 0.7], [0.22, 0.6], [0.243, 0.585], [0.262, 0.61], [0.268, 0.7]], '#2a1c22');
  ball(cx, 0.243, 0.567, 0.015, 0.019, [226, 150, 100], [110, 62, 50], [44, 24, 26], 0.5, -0.1);
  shape(cx, [[0.16, 0.672], [0.3, 0.692], [0.49, 0.668], [0.455, 0.735], [0.24, 0.742]], '#3a2018');
  shape(cx, [[0.165, 0.676], [0.3, 0.697], [0.485, 0.672], [0.482, 0.684], [0.3, 0.709], [0.17, 0.69]], '#b96f3c');
  for (let k = 0; k < 34; k++) {
    const x = rng() * 0.22 - 0.02, foot = 1.02;
    cx.strokeStyle = css(mix([16, 16, 22], [96, 62, 44], rng())); cx.lineWidth = 2;
    cx.beginPath(); cx.moveTo(x * CELL, foot * CELL); cx.quadraticCurveTo((x + 0.01) * CELL, 0.86 * CELL, (x + 0.03 + rng() * 0.04) * CELL, (0.72 + rng() * 0.12) * CELL); cx.stroke();
  }
};

/** bread, cheese, a pewter tankard and grapes by a candle */
const supper: Paint = (cx, rng) => {
  const n = clouds(97);
  wash(cx, (u, v) => (v < 0.66
    ? mix([20, 16, 16], [112, 76, 42], Math.exp(-((u - 0.22) ** 2 * 7 + (v - 0.36) ** 2 * 6)) + n(u * 5, v * 5) * 0.08)
    : mix(mix([152, 96, 50], [48, 28, 18], clamp(u * 0.8 + (v - 0.66) * 1.4)), [36, 20, 12], n(u * 3, v * 46) * 0.6)));
  for (const [x, y, w] of [[0.55, 0.8, 0.3], [0.8, 0.77, 0.2], [0.28, 0.86, 0.16]]) ball(cx, x, y, w, 0.035, [24, 12, 8], [28, 14, 10], [70, 40, 24]);
  // (the candle in its dish, its light on all of it)
  ball(cx, 0.2, 0.74, 0.1, 0.026, [255, 226, 160], [168, 116, 56], [66, 38, 20]);
  const wax = cx.createLinearGradient(0.17 * CELL, 0, 0.23 * CELL, 0);
  wax.addColorStop(0, '#fff2cc'); wax.addColorStop(1, '#a8804c');
  shape(cx, [[0.172, 0.4], [0.228, 0.4], [0.23, 0.735], [0.17, 0.735]], wax, true);
  glow(cx, 0.2, 0.33, 0.34, [255, 180, 84], 0.55);
  shape(cx, [[0.2, 0.25], [0.216, 0.33], [0.212, 0.37], [0.2, 0.385], [0.188, 0.37], [0.184, 0.33]], '#fff4c4');
  // (the tankard)
  cx.strokeStyle = '#6e7476'; cx.lineWidth = 9;
  cx.beginPath(); cx.ellipse(0.865 * CELL, 0.56 * CELL, 0.05 * CELL, 0.075 * CELL, 0, -1.6, 1.6); cx.stroke();
  const pewter = cx.createLinearGradient(0.67 * CELL, 0, 0.88 * CELL, 0);
  pewter.addColorStop(0, '#8d8a82'); pewter.addColorStop(0.16, '#f8ecd0'); pewter.addColorStop(0.34, '#9a9a96'); pewter.addColorStop(0.8, '#3c4044'); pewter.addColorStop(1, '#6a6a66');
  shape(cx, [[0.69, 0.44], [0.855, 0.44], [0.875, 0.77], [0.67, 0.77]], pewter, true);
  ball(cx, 0.7725, 0.77, 0.102, 0.022, [190, 180, 160], [92, 92, 92], [40, 40, 44]);
  ball(cx, 0.7725, 0.44, 0.083, 0.02, [92, 60, 34], [60, 36, 22], [214, 206, 186]);
  cx.strokeStyle = '#d8d2c0'; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(0.7725 * CELL, 0.44 * CELL, 0.083 * CELL, 0.02 * CELL, 0, 0, 7); cx.stroke();
  for (const y of [0.52, 0.68]) { cx.strokeStyle = 'rgba(30,32,36,0.55)'; cx.beginPath(); cx.ellipse(0.7725 * CELL, y * CELL, 0.094 * CELL, 0.02 * CELL, 0, 0.1, 3.05); cx.stroke(); }
  // (the loaf, scored and floured, a slice off it)
  ball(cx, 0.49, 0.68, 0.17, 0.105, [246, 194, 116], [184, 112, 52], [66, 32, 16], -0.6, -0.5);
  for (let k = 0; k < 4; k++) {
    cx.strokeStyle = '#f6dca6'; cx.lineWidth = 6;
    cx.beginPath(); cx.moveTo((0.39 + k * 0.06) * CELL, (0.612 + k * 0.004) * CELL); cx.quadraticCurveTo((0.425 + k * 0.06) * CELL, 0.64 * CELL, (0.42 + k * 0.06) * CELL, 0.7 * CELL); cx.stroke();
    cx.strokeStyle = '#7a4420'; cx.lineWidth = 2; cx.stroke();
  }
  // (the cheese: a wedge, holed)
  shape(cx, [[0.28, 0.83], [0.44, 0.775], [0.6, 0.815], [0.46, 0.855]], '#f6d27a', true);
  shape(cx, [[0.28, 0.83], [0.46, 0.855], [0.46, 0.93], [0.28, 0.895]], '#e4aa48', true);
  shape(cx, [[0.46, 0.855], [0.6, 0.815], [0.6, 0.88], [0.46, 0.93]], '#96602a', true);
  for (const [x, y, r] of [[0.33, 0.865, 0.013], [0.4, 0.89, 0.016], [0.37, 0.85, 0.008], [0.52, 0.875, 0.011]]) ball(cx, x, y, r, r * 0.8, [120, 72, 26], [168, 108, 44], [226, 168, 84]);
  for (let k = 0; k < 26; k++) {
    const row = Math.floor(k / 6);
    ball(cx, 0.67 + (k % 6) * 0.036 + (row % 2) * 0.018 + rng() * 0.006, 0.9 - row * 0.026 + Math.abs((k % 6) - 2.5) * 0.007, 0.0215, 0.0225, [214, 170, 190], [92, 40, 78], [30, 12, 34]);
  }
  cx.strokeStyle = '#6a5426'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(0.76 * CELL, 0.81 * CELL); cx.quadraticCurveTo(0.78 * CELL, 0.76 * CELL, 0.84 * CELL, 0.785 * CELL); cx.stroke();
};

/** a windmill over a harvest field, a road up to it */
const mill: Paint = (cx, rng) => {
  const n = clouds(113), hill = ridge(n, 0.62, 0.07, 2.4, 5.5);
  const road = (v: number): number => 0.42 + (v - 0.6) * 0.5 - Math.sin((v - 0.6) * 9) * 0.07;
  wash(cx, (u, v) => {
    if (v < hill(u)) {
      const c = n(u * 3.2, v * 5.5), top = n(u * 3.2 - 0.12, v * 5.5 - 0.2);
      return mix(mix([82, 132, 172], [224, 218, 186], ease(0, 0.62, v)), mix([148, 150, 164], [255, 246, 222], clamp(0.55 + (c - top) * 5)), ease(0.5, 0.63, c) * 0.95);
    }
    const lit = clamp(n(u * 26, v * 34) * 1.7 - 0.35), off = Math.abs(u - road(v)) - (v - 0.58) * 0.13;
    const corn = mix(mix([158, 104, 36], [246, 202, 96], lit), [92, 98, 46], ease(0.5, 0.66, n(u * 3 + 4, v * 6)) * 0.8);
    return off < 0 ? mix([150, 116, 78], [226, 196, 146], lit) : mix([86, 92, 44], corn, ease(0, 0.03, off));
  });
  crown(cx, rng, 0.16, 0.5, 0.13, 0.13, [34, 50, 26], [152, 156, 66], 260); crown(cx, rng, 0.3, 0.57, 0.07, 0.06, [40, 56, 30], [164, 160, 76], 120);
  const tower = cx.createLinearGradient(0.56 * CELL, 0, 0.77 * CELL, 0);
  tower.addColorStop(0, '#f2e4c6'); tower.addColorStop(0.45, '#c4ac88'); tower.addColorStop(1, '#6a584a');
  shape(cx, [[0.6, 0.33], [0.72, 0.33], [0.77, 0.65], [0.55, 0.65]], tower, true);
  shape(cx, [[0.585, 0.34], [0.61, 0.26], [0.66, 0.22], [0.71, 0.26], [0.735, 0.34]], '#6c4028');
  shape(cx, [[0.63, 0.65], [0.63, 0.575], [0.66, 0.56], [0.69, 0.575], [0.69, 0.65]], '#3c2418', true);
  for (const [x, y] of [[0.64, 0.42], [0.665, 0.5]]) { cx.fillStyle = '#38302c'; cx.fillRect(x * CELL, y * CELL, 9, 12); }
  for (let k = 0; k < 4; k++) {
    cx.save(); cx.translate(0.645 * CELL, 0.31 * CELL); cx.rotate(0.45 + k * Math.PI / 2);
    cx.fillStyle = k % 2 ? 'rgba(238,224,192,0.95)' : 'rgba(196,172,136,0.95)'; cx.fillRect(4, 14, 17, 74);
    cx.strokeStyle = '#4a3020'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(3, 92); cx.stroke();
    cx.lineWidth = 1.3;
    for (let r = 0; r < 9; r++) { cx.beginPath(); cx.moveTo(3, 15 + r * 9); cx.lineTo(21, 15 + r * 9); cx.stroke(); }
    cx.restore();
  }
  for (const [x, y, s] of [[0.14, 0.82, 1.2], [0.27, 0.76, 0.85], [0.84, 0.84, 1.3], [0.93, 0.74, 0.8], [0.76, 0.74, 0.7]]) {
    for (let k = 0; k < 60; k++) {
      const t = rng() - 0.5;
      cx.strokeStyle = css(mix([122, 76, 26], [252, 212, 116], clamp(0.6 - t + (rng() - 0.5) * 0.6))); cx.lineWidth = 2;
      cx.beginPath(); cx.moveTo((x + t * 0.09 * s) * CELL, (y + 0.03 * s) * CELL); cx.lineTo((x + t * 0.02 * s) * CELL, (y - 0.035 * s) * CELL); cx.lineTo((x + t * 0.07 * s) * CELL, (y - 0.08 * s) * CELL); cx.stroke();
    }
  }
};

/** a ship close-hauled in a following sea */
const ship: Paint = (cx, rng) => {
  const n = clouds(131);
  wash(cx, (u, v) => {
    const c = n(u * 3 + v * 2, v * 6), gap = Math.exp(-((u - 0.3) ** 2 * 8 + (v - 0.3) ** 2 * 12));
    if (v < 0.6) return mix(mix([74, 88, 104], [236, 222, 184], gap + ease(0.35, 0.6, v) * 0.35), [44, 52, 68], ease(0.5, 0.7, c) * 0.75 * (1 - gap));
    const swell = Math.sin(u * 9 + v * 24 + n(u * 4, v * 9) * 7), crest = ease(0.72, 1, swell + n(u * 24, v * 40) * 0.35);
    return mix(mix([20, 54, 66], [84, 138, 132], clamp(0.5 + swell * 0.45)), [234, 240, 226], crest * 0.85);
  });
  cx.save();
  cx.translate(0.55 * CELL, 0.66 * CELL); cx.rotate(-0.09); cx.translate(-0.55 * CELL, -0.66 * CELL);
  cx.strokeStyle = '#2e1e16'; cx.lineCap = 'round';
  for (const [x, top, w] of [[0.4, 0.22, 4], [0.56, 0.12, 5], [0.71, 0.24, 4]]) { cx.lineWidth = w; cx.beginPath(); cx.moveTo(x * CELL, 0.64 * CELL); cx.lineTo(x * CELL, top * CELL); cx.stroke(); }
  cx.lineWidth = 3; cx.beginPath(); cx.moveTo(0.29 * CELL, 0.6 * CELL); cx.lineTo(0.15 * CELL, 0.53 * CELL); cx.stroke();
  const sheet = (x: number, y0: number, y1: number, half: number): void => {
    const g = cx.createLinearGradient((x - half) * CELL, 0, (x + half) * CELL, 0);
    g.addColorStop(0, '#fff6dc'); g.addColorStop(0.55, '#dcc8a0'); g.addColorStop(1, '#85745e');
    shape(cx, [[x - half * 0.86, y0], [x + half * 0.86, y0], [x + half * 0.92, (y0 + y1) / 2], [x + half, y1], [x, y1 - 0.024], [x - half, y1], [x - half * 1.18, (y0 + y1) / 2]], g);
  };
  sheet(0.4, 0.26, 0.38, 0.058); sheet(0.4, 0.39, 0.56, 0.078); sheet(0.56, 0.16, 0.28, 0.062); sheet(0.56, 0.29, 0.42, 0.08); sheet(0.56, 0.43, 0.58, 0.09);
  sheet(0.71, 0.28, 0.39, 0.052); sheet(0.71, 0.4, 0.55, 0.066);
  shape(cx, [[0.385, 0.3], [0.3, 0.56], [0.17, 0.53]], '#cdb88e', true);
  shape(cx, [[0.26, 0.6], [0.4, 0.635], [0.7, 0.635], [0.79, 0.565], [0.83, 0.57], [0.8, 0.7], [0.74, 0.76], [0.36, 0.76], [0.29, 0.7]], '#4a2a1a', true);
  shape(cx, [[0.265, 0.61], [0.4, 0.647], [0.7, 0.647], [0.8, 0.585], [0.797, 0.61], [0.705, 0.672], [0.4, 0.672], [0.275, 0.638]], '#d0a052', true);
  for (let k = 0; k < 7; k++) { cx.fillStyle = '#1c100c'; cx.fillRect((0.4 + k * 0.045) * CELL, 0.685 * CELL, 7, 6); }
  shape(cx, [[0.56, 0.12], [0.63, 0.1], [0.68, 0.125], [0.61, 0.135]], '#a83224');
  cx.restore();
  for (let k = 0; k < 170; k++) {
    const x = 0.24 + rng() * 0.6, y = 0.735 + rng() * 0.07;
    ball(cx, x, y, 0.006 + rng() * 0.02, 0.004 + rng() * 0.008, [255, 255, 246], [206, 224, 214], [110, 156, 150]);
  }
  for (const [x, y] of [[0.17, 0.2], [0.24, 0.26], [0.83, 0.16]]) {
    cx.strokeStyle = '#f6f2e6'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo((x - 0.025) * CELL, (y - 0.01) * CELL);
    cx.quadraticCurveTo((x - 0.01) * CELL, (y - 0.016) * CELL, x * CELL, y * CELL); cx.quadraticCurveTo((x + 0.01) * CELL, (y - 0.016) * CELL, (x + 0.025) * CELL, (y - 0.008) * CELL); cx.stroke();
  }
};

/** a sampler in cross-stitch on linen: a border, a tree, two birds, a house and a line of letters' marks */
const sampler: Paint = (cx, rng) => {
  wash(cx, (u, v) => {
    const thread = (Math.sin(u * CELL * 1.9) + Math.sin(v * CELL * 1.9)) * 5 + (rng() - 0.5) * 12;
    return [222 + thread, 208 + thread, 176 + thread];
  });
  const n = 40, step = CELL / n;
  const stitch = (x: number, y: number, c: Rgb): void => {
    const [px, py, tone] = [x * step, y * step, mix(c, [255, 255, 255], rng() * 0.16)];
    cx.lineCap = 'round';
    for (const [x0, y0, x1, y1, shade] of [[0.14, 0.14, 0.86, 0.86, 0.35], [0.86, 0.14, 0.14, 0.86, 0]]) {
      for (const [tint, wide, off] of [[mix(tone, [30, 14, 8], 0.6), 3.4, 0.7], [mix(tone, [30, 14, 8], shade), 2.6, 0], [mix(tone, [255, 255, 240], 0.3), 0.8, -0.6]] as [Rgb, number, number][]) {
        cx.strokeStyle = css(tint, wide < 1 ? 0.6 : 1); cx.lineWidth = wide;
        cx.beginPath(); cx.moveTo(px + x0 * step, py + y0 * step + off); cx.lineTo(px + x1 * step, py + y1 * step + off); cx.stroke();
      }
    }
  };
  const red: Rgb = [158, 44, 34], blue: Rgb = [44, 78, 118], green: Rgb = [72, 108, 56], gold: Rgb = [200, 146, 54], brown: Rgb = [104, 66, 40];
  for (let k = 2; k < n - 2; k++) for (const [x, y] of [[k, 2], [k, n - 3], [2, k], [n - 3, k]]) stitch(x, y, k % 4 < 2 ? red : gold);
  for (let k = 4; k < n - 4; k++) for (const [x, y] of [[k, 4 + (k % 4 === 1 ? 1 : 0)], [k, n - 5 - (k % 4 === 1 ? 1 : 0)]]) stitch(x, y, k % 4 === 1 ? red : green);
  for (let y = 8; y < 24; y++) {
    const half = [1, 2, 3, 2, 3, 4, 5, 4, 5, 6, 7, 6, 7, 8, 7, 5][y - 8];
    for (let x = 20 - half; x <= 19 + half; x++) stitch(x, y, (x * 3 + y * 5) % 11 === 0 ? red : (x + y) % 3 ? green : [104, 138, 70]);
  }
  for (let y = 24; y < 29; y++) for (const x of [19, 20]) stitch(x, y, brown);
  for (const [x0, s] of [[7, 1], [32, -1]]) for (const [dx, dy, c] of [[0, 14, blue], [1, 14, blue], [1, 13, blue], [2, 13, blue], [2, 14, blue], [3, 13, red], [1, 15, blue], [0, 15, blue],
    [-1, 13, blue], [-2, 12, blue], [1, 16, gold], [2, 15, blue]] as [number, number, Rgb][]) stitch(x0 + s * dx, dy, c);
  for (const x0 of [6, 28]) {
    for (let y = 26; y < 31; y++) for (let x = 0; x < 6; x++) stitch(x0 + x, y, y > 28 && (x === 2 || x === 3) ? brown : y === 27 && (x === 1 || x === 4) ? gold : red);
    for (let y = 0; y < 3; y++) for (let x = y; x < 6 - y; x++) stitch(x0 + x, 25 - y, blue);
  }
  for (let x = 7; x < 33; x++) if (x % 5 !== 1) for (const y of [32, 33]) if ((x * 7 + y * 3) % 5) stitch(x, y, blue);
};

/** the roads round the village, inked and tinted on old parchment */
const chart: Paint = (cx, rng) => {
  const n = clouds(151);
  wash(cx, (u, v) => {
    const edge = Math.min(u, v, 1 - u, 1 - v), age = n(u * 6, v * 6), speck = (rng() - 0.5) * 10;
    const c = mix(mix([226, 204, 154], [190, 156, 104], age * 0.9), [104, 68, 36], ease(0.12, 0, edge + (age - 0.5) * 0.09) * 0.8);
    return [c[0] + speck, c[1] + speck, c[2] + speck];
  });
  const ink = (alpha: number): string => `rgba(66,38,20,${alpha})`;
  const line = (points: readonly (readonly [number, number])[], wide: number, tone: string, dash: number[] = []): void => {
    cx.strokeStyle = tone; cx.lineWidth = wide; cx.lineCap = cx.lineJoin = 'round'; cx.setLineDash(dash);
    cx.beginPath();
    points.forEach(([x, y], k) => {
      if (!k) cx.moveTo(x * CELL, y * CELL);
      else cx.quadraticCurveTo(points[k - 1][0] * CELL, points[k - 1][1] * CELL, (points[k - 1][0] + x) / 2 * CELL, (points[k - 1][1] + y) / 2 * CELL);
    });
    cx.stroke(); cx.setLineDash([]);
  };
  const river = [[0.0, 0.33], [0.12, 0.3], [0.24, 0.4], [0.35, 0.36], [0.45, 0.5], [0.6, 0.55], [0.7, 0.7], [0.86, 0.74], [1.02, 0.86]] as const;
  line(river, 13, 'rgba(66,38,20,0.75)'); line(river, 10, '#9db4b0'); line(river, 4, '#b9cac0');
  line([[0.14, 0.86], [0.26, 0.76], [0.3, 0.62], [0.45, 0.58], [0.55, 0.42], [0.62, 0.3], [0.78, 0.2], [0.84, 0.18]], 3, '#94301c', [7, 5]);
  line([[0.46, 0.57], [0.6, 0.66], [0.62, 0.8], [0.8, 0.88]], 2.4, ink(0.85), [4, 5]);
  for (let k = 0; k < 16; k++) {
    // (mountains, each its ridge and its shaded side hatched)
    const x = 0.62 + (k % 5) * 0.075 + rng() * 0.02, y = 0.34 + Math.floor(k / 5) * 0.065 + rng() * 0.01, h = 0.055 + rng() * 0.02;
    shape(cx, [[x - 0.04, y], [x - 0.004, y - h], [x + 0.04, y]], '#d8bd86', true);
    shape(cx, [[x - 0.004, y - h], [x + 0.04, y], [x + 0.004, y]], 'rgba(120,80,44,0.55)', true);
    line([[x - 0.04, y], [x - 0.015, y - h * 0.6], [x - 0.004, y - h]], 1.6, ink(0.9)); line([[x - 0.004, y - h], [x + 0.02, y - h * 0.5], [x + 0.042, y + 0.004]], 2.2, ink(0.95));
  }
  for (let k = 0; k < 34; k++) {
    const x = 0.08 + rng() * 0.26, y = 0.5 + rng() * 0.2;
    if (Math.hypot(x - 0.28, y - 0.68) < 0.05) continue;
    ball(cx, x, y - 0.018, 0.013, 0.017, [168, 172, 104], [116, 132, 74], [62, 72, 40]);
    cx.strokeStyle = ink(0.8); cx.lineWidth = 1; cx.beginPath(); cx.arc(x * CELL, (y - 0.018) * CELL, 5, 0, 7); cx.moveTo(x * CELL, y * CELL); cx.lineTo(x * CELL, (y + 0.012) * CELL); cx.stroke();
  }
  const place = (x: number, y: number, houses: number): void => {
    for (let k = 0; k < houses; k++) {
      const px = x + (k - (houses - 1) / 2) * 0.034, py = y + (k % 2) * 0.012;
      shape(cx, [[px - 0.014, py], [px + 0.014, py], [px + 0.014, py - 0.02], [px - 0.014, py - 0.02]], '#e8d6ac', true);
      shape(cx, [[px - 0.019, py - 0.019], [px, py - 0.042], [px + 0.019, py - 0.019]], '#a03a22', true);
      cx.strokeStyle = ink(0.9); cx.lineWidth = 1.2; cx.strokeRect((px - 0.014) * CELL, (py - 0.02) * CELL, 0.028 * CELL, 0.02 * CELL);
    }
  };
  place(0.14, 0.88, 4); place(0.47, 0.6, 2); place(0.85, 0.2, 3); place(0.82, 0.9, 2);
  // (names, as a hand too small to read; a rose, a ruled border)
  for (const [x, y, w] of [[0.07, 0.93, 0.15], [0.4, 0.645, 0.13], [0.77, 0.235, 0.15], [0.74, 0.945, 0.15], [0.66, 0.14, 0.18], [0.09, 0.45, 0.13]]) {
    cx.strokeStyle = ink(0.9); cx.lineWidth = 1.5; cx.beginPath();
    for (let t = 0; t <= 1; t += 0.02) cx.lineTo((x + w * t) * CELL, y * CELL + Math.sin(t * 60 + x * 9) * (2 + 2.4 * Math.abs(Math.sin(t * 23))));
    cx.stroke();
  }
  cx.save(); cx.translate(0.24 * CELL, 0.17 * CELL);
  cx.strokeStyle = ink(0.9); cx.lineWidth = 1.4; for (const r of [27, 23]) { cx.beginPath(); cx.arc(0, 0, r, 0, 7); cx.stroke(); }
  for (let k = 0; k < 8; k++) {
    cx.save(); cx.rotate(k * Math.PI / 4); const long = k % 2 ? 18 : 33;
    for (const [s, tone] of [[-1, '#94301c'], [1, '#e8d6ac']] as const) { cx.fillStyle = tone; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(s * 5, -7); cx.lineTo(0, -long); cx.fill(); cx.stroke(); }
    cx.restore();
  }
  cx.restore();
  cx.strokeStyle = ink(0.85); cx.lineWidth = 3; cx.strokeRect(11, 11, CELL - 22, CELL - 22); cx.lineWidth = 1; cx.strokeRect(17, 17, CELL - 34, CELL - 34);
};

/** Painted over in oils: three brushes, broad to fine, each stroke along the form it lies on, its colour the scene's. */
function inOils(cx: Cx, rng: Rng, finest: number): void {
  const n = CELL, scene = cx.getImageData(0, 0, n, n).data, light = new Float32Array(n * n);
  for (let k = 0; k < n * n; k++) light[k] = scene[k * 4] * 0.3 + scene[k * 4 + 1] * 0.59 + scene[k * 4 + 2] * 0.11;
  cx.lineCap = 'round';
  for (const [wide, apart, long, miss] of [[8, 5.5, 24, 0], [4, 3, 13, 26], [finest, 1.6, 6, 34]]) {
    const so = miss ? cx.getImageData(0, 0, n, n).data : null;
    for (let gy = 0; gy < n; gy += apart) for (let gx = 0; gx < n; gx += apart) {
      const x = Math.min(n - 3, Math.max(2, gx + (rng() - 0.5) * apart)) | 0, y = Math.min(n - 3, Math.max(2, gy + (rng() - 0.5) * apart)) | 0, at = y * n + x;
      const dx = light[at + 2] - light[at - 2], dy = light[at + 2 * n] - light[at - 2 * n], steep = Math.hypot(dx, dy);
      const k = at * 4;
      if (so && Math.abs(so[k] - scene[k]) + Math.abs(so[k + 1] - scene[k + 1]) + Math.abs(so[k + 2] - scene[k + 2]) < miss) continue;
      const turn = steep > 3 ? Math.atan2(dx, -dy) : 0.35 + Math.sin(x * 0.02 + y * 0.03) * 0.5;
      const reach = long * (0.5 + rng() * 0.6) * (steep > 24 ? 0.55 : 1) / 2, tone = (rng() - 0.5) * (wide < 3 ? 6 : 16);
      const [r, g, b] = [scene[k] + tone, scene[k + 1] + tone, scene[k + 2] + tone * 0.8];
      const [ux, uy] = [Math.cos(turn) * reach, Math.sin(turn) * reach], w = wide * (0.7 + rng() * 0.5);
      cx.lineWidth = w;
      cx.strokeStyle = `rgba(${r | 0},${g | 0},${b | 0},0.88)`;
      cx.beginPath(); cx.moveTo(x - ux, y - uy); cx.lineTo(x + ux, y + uy); cx.stroke();
      if (wide < 3 || rng() > 0.25) continue;
      // (the paint's own ridge, caught by the light along one edge)
      cx.lineWidth = 0.8;
      cx.strokeStyle = `rgba(${r + 34 | 0},${g + 32 | 0},${b + 26 | 0},0.5)`;
      cx.beginPath(); cx.moveTo(x - ux - uy / reach * w * 0.4, y - uy + ux / reach * w * -0.4); cx.lineTo(x + ux - uy / reach * w * 0.4, y + uy + ux / reach * w * -0.4); cx.stroke();
    }
  }
  // (an old varnish: warmer, darker to the corners)
  const varnish = cx.createRadialGradient(n / 2, n / 2, n * 0.3, n / 2, n / 2, n * 0.75);
  varnish.addColorStop(0, 'rgba(120,80,20,0.05)'); varnish.addColorStop(1, 'rgba(34,18,6,0.34)');
  cx.fillStyle = varnish; cx.fillRect(0, 0, n, n);
}

const oils = (paint: Paint, finest = 2): Paint => (cx, rng) => { paint(cx, rng); inOils(cx, rng, finest); };

/** every picture by its name, in the order they lie on the sheet; each painted on a canvas `CELL` px a side */
export const PAINTINGS: Readonly<Record<string, Paint>> = {
  valley: oils(valley), tavern: oils(tavern), poppies: oils(poppies), stag: oils(stag),
  keeper: oils((cx, rng) => sitter(cx, rng, { coat: [116, 40, 32], hair: [150, 134, 114], beard: true, cap: [58, 70, 56], lady: false }), 1.6),
  lady: oils((cx, rng) => sitter(cx, rng, { coat: [34, 74, 74], hair: [122, 62, 32], beard: false, cap: null, lady: true }), 1.6),
  lake: oils(lake), supper: oils(supper), mill: oils(mill), ship: oils(ship), sampler, chart,
};

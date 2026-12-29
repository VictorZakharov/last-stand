// How the library's tapestry is embroidered (libraryTapestry.ts): its threads, laid side by side in satin stitch, twisted
// into couched cords, or cut as a star's points. Each draws on a canvas in px, its randomness from the picture's own.
export type Pen = CanvasRenderingContext2D;
export type Rng = () => number;
export type Spot = readonly [number, number];
/** A thread's tones: in shade, plain, and where the light runs along it. */
export type Thread = readonly [string, string, string];


/** the tapestry's picture (px): some 2.4 mm each on the wall */
export const W = 1024, H = 720;
export const TAU = Math.PI * 2;
export const GOLD: Thread = ['#8a5c22', '#c9983f', '#f2d48a'];
export const PALE_GOLD: Thread = ['#a87c36', '#dcb765', '#fbe8b4'];
export const DEEP_GOLD: Thread = ['#5e3b14', '#93662a', '#c79a4c'];
export const IVORY: Thread = ['#b3a684', '#e6dbbb', '#fffbe8'];
export const NIGHT: Thread = ['#0e1530', '#18224a', '#243264'];
export const CRIMSON: Thread = ['#3a0b16', '#5e1524', '#7a2233'];

export const pick = (thread: Thread, rng: Rng): string => thread[rng() < 0.24 ? 0 : rng() < 0.72 ? 1 : 2];

/** The closed run of `points` as the pen's path; `soft`: in one curve through all of them. */
export function traced(cx: Pen, points: readonly Spot[], { soft = false, open = false } = {}): void {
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
export function leaf(cx: Pen, [x0, y0]: Spot, [x1, y1]: Spot, wide: number): void {
  const long = Math.hypot(x1 - x0, y1 - y0), [nx, ny] = [-(y1 - y0) / long * wide, (x1 - x0) / long * wide], [mx, my] = [x0 + (x1 - x0) * 0.4, y0 + (y1 - y0) * 0.4];
  cx.beginPath();
  cx.moveTo(x0, y0);
  cx.quadraticCurveTo(mx + nx, my + ny, x1, y1);
  cx.quadraticCurveTo(mx - nx, my - ny, x0, y0);
  cx.closePath();
}

/** What `path` traces filled with stitches of `thread` laid side by side along `turn` (rad), each its own tone. */
export function satin(cx: Pen, rng: Rng, path: () => void, [x, y]: Spot, reach: number, turn: number, thread: Thread, edge = 'rgba(20,12,8,0.55)'): void {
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
export function cord(cx: Pen, path: () => void, wide: number, thread: Thread): void {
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
export const circle = (cx: Pen, x: number, y: number, r: number) => (): void => {
  cx.beginPath();
  cx.arc(x, y, r, 0, TAU);
};

/** A star of `points` points, `r` px to a long one, each point half light and half shade as a compass rose is drawn. */
export function star(cx: Pen, x: number, y: number, r: number, points: number, [shade, , light]: Thread, notch = 0.34): void {
  for (let k = 0; k < points * 2; k++) {
    const tip = Math.floor(k / 2) * 2 + (k % 2 ? 2 : 0), dent = Math.floor(k / 2) * 2 + 1;
    const at = (step: number, out: number): Spot => [x + Math.sin((step / points) * Math.PI) * out, y - Math.cos((step / points) * Math.PI) * out];
    traced(cx, [[x, y], at(tip, r), at(dent, r * notch)]);
    cx.fillStyle = k % 2 ? shade : light;
    cx.fill();
  }
}

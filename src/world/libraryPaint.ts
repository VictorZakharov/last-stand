// The library's two oil paintings (#1798: "add greater detail to existing drawings and pictures... visually appealing
// when viewed up close"): the same two subjects as the Ember & Oak's small ones they took the place of, a boat on a
// lake at sunset and a valley at dawn, painted as a painter would. Each is laid in strokes of a brush, the broad ones
// first, each stroke the colour and the run of what it's on (`Scene`), a ridge of light along it where the paint
// stands up; then what's near is drawn over it with a finer brush.
import { valueNoise3 } from '../core/patterns';
import { mulberry } from '../util';

type Rgb = readonly [number, number, number];
type Rng = () => number;
type Pen = CanvasRenderingContext2D;
/** What a stroke at a point of a picture (u across, v down, 0..1) is: its colour and which way it runs (rad). */
type Scene = (u: number, v: number) => { tone: Rgb; turn: number };

/** a painting's picture (px) */
export const CANVAS = { w: 640, h: 500 };
const { w: W, h: H } = CANVAS, TAU = Math.PI * 2;

const rgb = (hex: string): Rgb => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as unknown as Rgb;
const clamp = (t: number): number => Math.max(0, Math.min(1, t));
const rise = (from: number, to: number, x: number): number => { const t = clamp((x - from) / (to - from)); return t * t * (3 - 2 * t); };
const blend = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = ([r, g, b]: Rgb, alpha = 1): string => `rgba(${r | 0},${g | 0},${b | 0},${alpha})`;
/** A ramp through `stops`, each its place and its colour. */
function ramp(...stops: readonly (readonly [number, string])[]): (t: number) => Rgb {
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
const cloudy = (x: number, y: number, salt: number): number =>
  valueNoise3(x, y, 0.5, salt) * 0.55 + valueNoise3(x * 2.1, y * 2.1, 3.5, salt) * 0.29 + valueNoise3(x * 4.3, y * 4.3, 7.5, salt) * 0.16;

/** A brush's pass over the canvas: how wide and long its strokes are, how far apart they start (px). */
interface Pass { wide: number; long: number; apart: number }
const PASSES: readonly Pass[] = [{ wide: 15, long: 34, apart: 11 }, { wide: 6, long: 19, apart: 6.4 }];

function stroke(cx: Pen, x0: number, y0: number, x1: number, y1: number, wide: number, tone: string): void {
  cx.strokeStyle = tone;
  cx.lineWidth = wide;
  cx.beginPath();
  cx.moveTo(x0, y0);
  cx.lineTo(x1, y1);
  cx.stroke();
}

/** `scene` laid over the canvas in strokes. */
function lay(cx: Pen, rng: Rng, scene: Scene): void {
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

function filled(cx: Pen, points: readonly (readonly [number, number])[], tone: string | CanvasGradient): void {
  cx.fillStyle = tone;
  cx.beginPath();
  points.forEach(([x, y], k) => (k ? cx.lineTo(x, y) : cx.moveTo(x, y)));
  cx.fill();
}
/** A soft round light. */
function glow(cx: Pen, x: number, y: number, r: number, tone: Rgb, strength: number): void {
  const light = cx.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, css(tone, strength));
  light.addColorStop(0.4, css(tone, strength * 0.35));
  light.addColorStop(1, css(tone, 0));
  cx.fillStyle = light;
  cx.fillRect(x - r, y - r, r * 2, r * 2);
}
/** Dark toward the corners, and the old varnish's warmth over it all. */
function varnished(cx: Pen): void {
  const dim = cx.createRadialGradient(W * 0.52, H * 0.48, H * 0.35, W / 2, H / 2, W * 0.66);
  dim.addColorStop(0, 'rgba(40,20,6,0)');
  dim.addColorStop(1, 'rgba(24,12,6,0.5)');
  cx.fillStyle = dim;
  cx.fillRect(0, 0, W, H);
  cx.fillStyle = 'rgba(150,96,30,0.07)';
  cx.fillRect(0, 0, W, H);
}

/** How a building is lit: its walls in shade and in light, its roofs the same, its windows and its stone's joints. */
interface Lit { wall: string; bright: string; roof: string; roofBright: string; window: string; joint: string }

/** An abbey behind its wall, (0, 0) the middle of its foot, some 130 px wide: its church with a spired tower, a round
 *  tower, its gate. Lit from +x. */
function abbey(cx: Pen, { wall, bright, roof, roofBright, window, joint }: Lit): void {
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
    cx.fillStyle = window;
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

/** A sailing boat with its ferryman and a lantern at its prow, (0, 0) the middle of its waterline, some 110 px long. */
function boat(cx: Pen): void {
  stroke(cx, 2, -10, 2, -112, 2.6, '#38231a');
  // (its sail, bellied by the wind, its seams following it)
  const cloth = cx.createLinearGradient(2, 0, 58, 0);
  cloth.addColorStop(0, '#a88a72');
  cloth.addColorStop(0.55, '#ecd2a6');
  cloth.addColorStop(1, '#ffe9bd');
  cx.fillStyle = cloth;
  cx.beginPath();
  cx.moveTo(4, -110);
  cx.quadraticCurveTo(44, -76, 56, -26);
  cx.quadraticCurveTo(30, -16, 4, -22);
  cx.fill();
  cx.strokeStyle = 'rgba(110,74,52,0.55)';
  cx.lineWidth = 0.9;
  for (const share of [0.25, 0.46, 0.66, 0.84]) {
    cx.beginPath();
    cx.moveTo(4, -110 + 88 * share);
    cx.quadraticCurveTo(26 * share + 8, -112 + 92 * share, 4 + 50 * share ** 0.8, -110 + 82 * share);
    cx.stroke();
  }
  stroke(cx, 3, -111, 58, -25, 1.4, '#4a3022');
  filled(cx, [[2, -112], [2, -120], [-15, -115]], '#a8322a');
  // (a foresail in shade)
  cx.fillStyle = '#8f7566';
  cx.beginPath();
  cx.moveTo(0, -98);
  cx.quadraticCurveTo(-16, -50, -44, -18);
  cx.quadraticCurveTo(-20, -20, 0, -26);
  cx.fill();
  // (the ferryman at the stern in his hood, his hand on the oar)
  cx.fillStyle = '#2c2530';
  cx.beginPath();
  cx.moveTo(34, -8);
  cx.quadraticCurveTo(34, -30, 40, -36);
  cx.quadraticCurveTo(46, -42, 50, -34);
  cx.quadraticCurveTo(54, -24, 53, -8);
  cx.fill();
  stroke(cx, 51, -31, 53, -12, 1.6, '#c4764c');
  cx.fillStyle = '#c89470';
  cx.beginPath();
  cx.ellipse(41.6, -33, 2.4, 3, 0, 0, TAU);
  cx.fill();
  stroke(cx, 44, -22, 66, 6, 1.6, '#4a3022');
  // (its hull, a strake at a time)
  for (const [k, tone] of ['#5e3826', '#4a2b1e', '#352018', '#241612'].entries()) {
    cx.fillStyle = tone;
    cx.beginPath();
    cx.moveTo(-54 + k * 3.4, -15 + k * 3.6);
    cx.quadraticCurveTo(0, -4 + k * 2.4, 56 - k * 2.6, -13 + k * 3.4);
    cx.quadraticCurveTo(48, 3, 30, 3);
    cx.lineTo(-30, 3);
    cx.quadraticCurveTo(-46, 1, -54 + k * 3.4, -15 + k * 3.6);
    cx.fill();
  }
  cx.strokeStyle = '#d28a58';
  cx.lineWidth = 1.6;
  cx.beginPath();
  cx.moveTo(-54, -15.5);
  cx.quadraticCurveTo(0, -4.5, 56, -13.5);
  cx.stroke();
  stroke(cx, -50, -15, -53, -31, 1.5, '#38231a');
  cx.fillStyle = '#ffe2a0';
  cx.fillRect(-55.4, -31, 4.6, 6);
}

const LAKE = { horizon: 0.565, sun: [0.725, 0.49] as const };
const EVENING = ramp([0, '#202c54'], [0.3, '#4c4c7c'], [0.56, '#a0647a'], [0.8, '#e28a58'], [1, '#f6bf70']);

/** The sky and the far shores over the lake at (u, v). */
function overLake(u: number, v: number): { tone: Rgb; turn: number } {
  const { horizon, sun } = LAKE, off = Math.hypot((u - sun[0]) * 1.28, v - sun[1]);
  let tone = blend(EVENING(v / horizon), rgb('#ffe9ae'), clamp(1 - off / 0.34) ** 2 * 0.85), turn = -0.08 + (cloudy(u * 3, v * 5, 5) - 0.5) * 1.2;
  // (long clouds, lit from under where the sun is near)
  const cloud = rise(0.46, 0.66, cloudy(u * 2.4 + 2, v * 10, 11));
  const under = clamp(cloudy(u * 2.4 + 2, (v + 0.02) * 10, 11) < cloudy(u * 2.4 + 2, v * 10, 11) ? 1 : 0.35);
  tone = blend(tone, blend(rgb('#4e4670'), rgb('#ff9c66'), under * clamp(1.15 - off / 0.62)), cloud * 0.8);
  // (the hills behind the far shore, each nearer line of them darker and less in the haze)
  const lines: readonly [number, number, number, string, string][] = [
    [0.2, 2.1, 21, '#8a6d8c', '#d99a7c'], [0.12, 3.6, 22, '#5a5274', '#a87870'], [0.05, 9, 23, '#2f3148', '#4c4458'],
  ];
  for (const [tall, often, salt, dark, hazed] of lines) {
    const crest = horizon - tall * (0.25 + 0.95 * cloudy(u * often, 0.3, salt) * (1 - 0.45 * clamp(1 - Math.abs(u - sun[0]) / 0.25)));
    if (v < crest) continue;
    const down = (v - crest) / Math.max(0.01, horizon - crest), lit = cloudy(u * 16, v * 22, salt + 4);
    tone = blend(blend(rgb(dark), rgb(hazed), down * 0.75 + (lit - 0.5) * 0.35), rgb('#f7b070'), clamp(1 - off / 0.24) * 0.5);
    turn = 0.75 * (cloudy(u * often + 0.05, 0.3, salt) > cloudy(u * often - 0.05, 0.3, salt) ? -1 : 1);
  }
  return { tone, turn };
}

const lakeScene: Scene = (u, v) => {
  const { horizon, sun } = LAKE;
  if (v < horizon) return overLake(u, v);
  const down = (v - horizon) / (1 - horizon), ripple = valueNoise3(u * 9, v * 80, 0, 31) - 0.5;
  const mirrored = overLake(clamp(u + ripple * 0.05 * (0.3 + down)), clamp(horizon - (v - horizon) * 0.92 + ripple * 0.03)).tone;
  let tone = blend(mirrored, rgb('#16233f'), 0.24 + 0.46 * down + ripple * 0.25);
  // (the sun's road over the water, broken by the ripples)
  const road = clamp(1 - Math.abs(u - sun[0] + ripple * 0.05) / (0.022 + 0.085 * down));
  if (valueNoise3(u * 13, v * 74, 5, 33) > 0.62 - road * 0.3) tone = blend(tone, rgb('#ffd994'), road ** 0.7 * (0.95 - 0.35 * down));
  return { tone, turn: (ripple * 0.3) };
};

/** `draw` at (x, y) `size` times its own, over its likeness in the water. */
function onWater(cx: Pen, rng: Rng, x: number, y: number, size: number, tall: number, wide: number, draw: () => void): void {
  cx.save();
  cx.translate(x, y + 2);
  cx.scale(size, -size * 0.8);
  cx.globalAlpha = 0.5;
  draw();
  cx.restore();
  // (broken by the water before it)
  for (let k = 0; k < 90; k++) {
    const at = y + 3 + rng() * tall * size * 0.8, u = x + (rng() - 0.5) * wide * size, { tone } = lakeScene(clamp(u / W), clamp(at / H));
    const reach = (6 + rng() * 14) * size;
    stroke(cx, u - reach, at, u + reach, at + (rng() - 0.5) * 1.5, 1 + rng() * 1.6, css(tone, 0.75));
  }
  cx.save();
  cx.translate(x, y);
  cx.scale(size, size);
  draw();
  cx.restore();
}

/** Reeds and bulrushes standing from `from` to `to` along the picture's foot, the tallest at `peak`. */
function reeds(cx: Pen, rng: Rng, from: number, to: number, peak: number, count: number, tones: readonly string[]): void {
  for (let k = 0; k < count; k++) {
    const x = from + rng() * (to - from), near = 1 - Math.abs(x - peak) / (to - from), tall = (40 + rng() * 90) * (0.35 + near * 0.8), lean = (rng() - 0.4) * 34;
    cx.strokeStyle = tones[Math.floor(rng() * tones.length)];
    cx.lineWidth = 1.2 + rng() * 1.8;
    cx.beginPath();
    cx.moveTo(x, H + 4);
    cx.quadraticCurveTo(x + lean * 0.1, H - tall * 0.6, x + lean, H - tall);
    cx.stroke();
    if (k % 6 === 0) stroke(cx, x + lean * 0.86, H - tall * 0.9, x + lean * 1.02, H - tall * 1.06, 4.4, '#4a2a1a');
  }
}

/** Vespers: the ferry coming home over the lake to its abbey. */
export function paintLake(cx: Pen): void {
  const rng = mulberry(1798);
  lay(cx, rng, lakeScene);
  const [sunX, sunY] = [LAKE.sun[0] * W, LAKE.sun[1] * H];
  glow(cx, sunX, sunY, 120, [255, 214, 140], 0.7);
  cx.fillStyle = '#fff3cf';
  cx.beginPath();
  cx.arc(sunX, sunY, 15, 0, TAU);
  cx.fill();
  for (let k = 0; k < 9; k++) {
    const y = sunY + 9 + k * 1.4 - 8;
    stroke(cx, sunX - 26 + rng() * 14, y, sunX + 8 + rng() * 22, y, 1.1, 'rgba(236,150,96,0.35)');
  }
  // (the abbey on its rock)
  const rockY = LAKE.horizon * H + 15;
  onWater(cx, rng, 148, rockY, 1.06, 150, 170, () => {
    abbey(cx, { wall: '#4d4058', bright: '#d98d62', roof: '#332c44', roofBright: '#8a5a58', window: '#ffd684', joint: 'rgba(34,24,44,0.3)' });
    filled(cx, [[-92, 5], [-78, -3], [-58, -1], [-30, -2], [6, 0], [40, -2], [66, -1], [82, 1], [96, 5]], '#2b2536');
    for (let k = 0; k < 16; k++) stroke(cx, -70 + k * 9, 1 + (k % 3), -64 + k * 9, 0 + (k % 3), 1.6, k > 9 ? '#8a5a50' : '#40364a');
  });
  for (const [x, y] of [[126, 249], [136, 249], [147, 249], [158, 249], [189, 215]]) glow(cx, x + 1, y + 22, 16, [255, 200, 110], 0.3);
  // (birds going to roost)
  cx.strokeStyle = '#2c2a44';
  for (let k = 0; k < 11; k++) {
    const [x, y, s] = [252 + k * 14 + rng() * 9, 92 + Math.abs(k - 4) * 8 + rng() * 6, 3 + rng() * 2.5];
    cx.lineWidth = 1.2;
    cx.beginPath();
    cx.moveTo(x - s, y - s * 0.5);
    cx.quadraticCurveTo(x - s * 0.4, y - s * 0.7, x, y);
    cx.quadraticCurveTo(x + s * 0.4, y - s * 0.7, x + s, y - s * 0.4);
    cx.stroke();
  }
  onWater(cx, rng, 344, 372, 1.18, 118, 130, () => boat(cx));
  glow(cx, 344 - 53 * 1.18, 372 - 28 * 1.18, 34, [255, 206, 120], 0.75);
  // (its wake)
  for (let k = 0; k < 26; k++) {
    const t = rng(), x = 408 + t * 118, y = 374 + (rng() - 0.3) * (6 + t * 26);
    stroke(cx, x, y, x + 8 + rng() * 22, y + 0.6, 1 + rng(), css(rgb(k % 3 ? '#e8b487' : '#2a3354'), 0.5));
  }
  // (the near bank, its reeds, a heron)
  filled(cx, [[0, H], [0, 446], [38, 440], [88, 452], [130, 470], [190, 486], [230, H]], '#1a1c22');
  filled(cx, [[W, H], [W, 462], [604, 468], [560, 484], [520, H]], '#1a1c22');
  reeds(cx, rng, -10, 200, 30, 130, ['#1c211e', '#2c3226', '#4a4430', '#7d5a38']);
  reeds(cx, rng, 520, 650, 630, 80, ['#1c211e', '#2c3226', '#574a32', '#93683e']);
  cx.fillStyle = '#9aa0ac';
  cx.beginPath();
  cx.ellipse(534, 436, 15, 7.5, -0.35, 0, TAU);
  cx.fill();
  cx.strokeStyle = '#b8bcc4';
  cx.lineWidth = 3;
  cx.beginPath();
  cx.moveTo(522, 432);
  cx.bezierCurveTo(508, 424, 524, 412, 514, 400);
  cx.stroke();
  stroke(cx, 514, 400, 500, 404, 1.8, '#c98a48');
  stroke(cx, 516, 399, 526, 402, 1.4, '#20232c');
  for (const x of [533, 539]) stroke(cx, x, 442, x - 1, 476, 1.4, '#4a3a30');
  varnished(cx);
}

const VALE = { horizon: 0.5 };
const MORNING = ramp([0, '#4f74a0'], [0.4, '#8ba6bb'], [0.75, '#e2cfa8'], [1, '#f8dca0']);
/** the river's middle and half its width at `v`, down from the town */
const river = (v: number): [number, number] => {
  const t = clamp((v - 0.6) / 0.4);
  return [0.6 - 0.34 * t + 0.1 * Math.sin(t * 7.5) * (0.35 + t * 0.65), 0.004 + 0.05 * t * t + 0.006 * t];
};
/** the road's, from the foreground up to the town's gate */
const road = (v: number): [number, number] => {
  const t = clamp((v - 0.6) / 0.4);
  return [0.7 - 0.07 * t + 0.05 * Math.sin(t * 6 + 2) * (0.3 + t), 0.003 + 0.032 * t * t + 0.004 * t];
};

/** A range of mountains: each peak's middle, its top and how far it reaches either side at the range's foot (shares of
 *  the picture), the foot itself, the noise it's broken by, how far down its snow lies, its rock in shade and in light,
 *  and how much of the morning's haze lies before it. */
interface Range {
  peaks: readonly (readonly [number, number, number])[]; foot: number; salt: number; snow: number; dark: string; bright: string; haze: number;
}
const ALPS: Range = {
  peaks: [[0.05, 0.27, 0.2], [0.2, 0.19, 0.2], [0.41, 0.1, 0.25], [0.57, 0.24, 0.14], [0.76, 0.16, 0.21], [0.95, 0.25, 0.2]],
  foot: 0.54, salt: 51, snow: 0.17, dark: '#4a5676', bright: '#b9a08e', haze: 0.26,
};
const FELLS: Range = {
  peaks: [[0.02, 0.4, 0.24], [0.27, 0.43, 0.25], [0.52, 0.455, 0.2], [0.7, 0.45, 0.2], [0.93, 0.4, 0.26]],
  foot: 0.56, salt: 55, snow: 0, dark: '#2c4038', bright: '#66804e', haze: 0.2,
};

/** What `range` shows at (u, v), if it stands there: its faces to the morning lit, each peak's ridge winding down
 *  between its light side and its dark, its snow lying in the gullies past its line. */
function mountain({ peaks, foot, salt, snow, dark, bright, haze }: Range, u: number, v: number): { tone: Rgb; turn: number } | undefined {
  const jagged = (valueNoise3(u * 17, 0, 0, salt) - 0.5) * 0.034 + (valueNoise3(u * 52, 0, 0, salt) - 0.5) * 0.018;
  const heights = peaks.map(([x, top, half]) => top + (Math.abs(u - x) / half) * (foot - top)), crest = Math.min(...heights);
  if (v < crest + jagged || v > foot) return undefined;
  const [x, top, half] = peaks[heights.indexOf(crest)], down = v - top;
  const ridge = x + down * 0.18 + (cloudy(v * 11, x * 9, salt + 1) - 0.5) * 0.12 * clamp(down * 8), left = u < ridge ? 1 : -1;
  // (the spurs down each side, running the way it falls)
  const spur = cloudy((u - x) * 21 - left * down * -13, down * 5, salt + 2), lit = clamp((left > 0 ? 0.82 : 0.12) + (spur - 0.5) * 1.5);
  const line = snow * (0.1 + 1.9 * cloudy(u * 24, v * 5, salt + 3)), white = snow ? rise(line + 0.012, line - 0.012, down - (spur - 0.5) * 0.24) : 0;
  const rock = blend(rgb(dark), rgb(bright), lit), ice = blend(rgb('#8fa3c8'), rgb('#fff4e0'), lit);
  const low = clamp((v - top) / (foot - top));
  return { tone: blend(blend(rock, ice, white), rgb('#e0cfa8'), haze * (0.25 + 1.5 * low * low)), turn: -left * Math.atan2(H * (foot - top), W * half) };
}

const valeScene: Scene = (u, v) => {
  const { horizon } = VALE;
  let tone = MORNING(v / horizon), turn = (cloudy(u * 3, v * 5, 6) - 0.5) * 2;
  tone = blend(tone, rgb('#fff0c4'), clamp(1 - Math.hypot((u - 0.08) * 1.28, v - 0.42) / 0.5) ** 2 * 0.8);
  const cloud = rise(0.5, 0.68, cloudy(u * 2.7 + 5, v * 6.5, 41)), topped = cloudy(u * 2.7 + 5, (v - 0.035) * 6.5, 41) < 0.55;
  tone = blend(tone, topped ? rgb('#fff1d6') : rgb('#a8a4b4'), cloud * 0.85);
  for (const range of [ALPS, FELLS]) {
    const face = mountain(range, u, v);
    if (face) ({ tone, turn } = face);
  }
  // (hills one before another, their fields and hedges)
  const hills: readonly [number, number, number, string, string, number][] = [
    [0.5, 2.3, 61, '#74866a', '#c9bd80', 0.35], [0.575, 2.9, 62, '#58743f', '#b3ae58', 0.16], [0.69, 2.2, 63, '#3f5c2e', '#8f983f', 0], [0.86, 1.9, 64, '#26391f', '#5f6f2c', 0],
  ];
  hills.forEach(([base, often, salt, dark, light, haze], k) => {
    const over = (x: number): number => base - 0.1 * (cloudy(x * often, 0.2, salt) - 0.35);
    if (v < over(u)) return;
    const slope = over(u + 0.02) - over(u - 0.02), field = cloudy(u * 9 + v * 6, v * 20, salt + 2), ploughed = Math.floor(field * 9) % 3 === 0;
    const lit = clamp(0.45 - slope * 14 + (field - 0.5) * 1.5 - (v - over(u)) * 1.4);
    tone = blend(blend(rgb(dark), rgb(light), lit), rgb(ploughed && k < 3 ? '#b8924e' : dark), ploughed ? 0.35 : 0);
    tone = blend(tone, rgb('#e6d3a4'), haze);
    turn = Math.atan(slope * 14) + (ploughed ? 0.5 : 0);
  });
  if (v > 0.605) {
    const [way, half] = road(v), [mid, wide] = river(v), wet = Math.abs(u - mid) / wide, dry = Math.abs(u - way) / half;
    if (dry < 1) return { tone: blend(rgb('#d9bb84'), rgb('#8d7048'), rise(0.4, 1, dry) + (cloudy(u * 40, v * 60, 71) - 0.5) * 0.5), turn: 1.3 };
    if (wet < 1) return { tone: blend(rgb('#f4e6c0'), rgb('#5f8aa0'), clamp(rise(0.1, 1, wet) * 0.6 + valueNoise3(u * 20, v * 90, 0, 72) * 0.5)), turn: 0.05 };
    if (wet < 1.35) tone = blend(tone, rgb('#3a3a22'), 0.5);
  }
  return { tone, turn };
};

/** A pine `high` tall, its foot at (x, y): its boughs drooping tier under tier, lit from the left. */
function pine(cx: Pen, rng: Rng, x: number, y: number, high: number, far: number): void {
  const away = rgb('#8c9a6c'), tones = ['#16261a', '#22381f', '#36502a', '#7d8a45'].map((hex) => css(blend(rgb(hex), away, far)));
  stroke(cx, x, y + 2, x, y - high * 0.9, high * 0.028, css(blend(rgb('#3c2718'), away, far)));
  const tiers = Math.round(10 + high / 9);
  for (let k = tiers; k >= 0; k--) {
    const t = k / tiers, at = y - high * (0.1 + 0.88 * (1 - t) ** 0.92 * 1), reach = high * 0.23 * (0.06 + t ** 0.85) * (0.8 + rng() * 0.35);
    for (const s of [-1, 1]) for (let bough = 0; bough < 4; bough++) {
      const out = s * reach * (0.45 + bough * 0.2), sag = reach * (0.3 + 0.12 * bough);
      cx.strokeStyle = tones[s < 0 && bough > 1 ? (rng() > 0.45 ? 3 : 2) : bough < 2 ? 0 : 1];
      cx.lineWidth = Math.max(0.8, high * 0.022 * (1.1 - bough * 0.16));
      cx.beginPath();
      cx.moveTo(x, at - reach * 0.25);
      cx.quadraticCurveTo(x + out * 0.6, at - reach * 0.08, x + out, at + sag * 0.6 - bough * 1.2);
      cx.stroke();
    }
  }
}

/** A stone bridge of three arches, (0, 0) its middle at the water. */
function bridge(cx: Pen): void {
  filled(cx, [[-34, -8], [-16, -14], [0, -16], [16, -14], [34, -8], [34, 3], [-34, 3]], '#8f8068');
  filled(cx, [[-34, -8], [-16, -14], [0, -16], [16, -14], [34, -8], [34, -6], [16, -12], [0, -14], [-16, -12], [-34, -6]], '#e6cf9e');
  for (const [x, r] of [[-17, 5.5], [0, 7.5], [17, 5.5]]) {
    cx.fillStyle = '#3c4a50';
    cx.beginPath();
    cx.arc(x, 3, r, Math.PI, 0);
    cx.fill();
  }
}

/** A scholar on the road with his staff and his books on a mule, (0, 0) at his feet, some 40 px tall. */
function scholar(cx: Pen): void {
  cx.fillStyle = 'rgba(30,26,14,0.4)';
  cx.beginPath();
  cx.ellipse(34, 1, 46, 3.6, 0.05, 0, TAU);
  cx.fill();
  // (his mule behind him)
  for (const [x, tone] of [[24, '#4a392c'], [29, '#5e4836'], [44, '#4a392c'], [49, '#5e4836']] as const) stroke(cx, x, -13, x + 0.6, 0, 2.4, tone);
  cx.fillStyle = '#6e5642';
  cx.beginPath();
  cx.ellipse(37, -17, 16, 7.4, 0, 0, TAU);
  cx.fill();
  filled(cx, [[24, -20], [14, -31], [18, -34], [30, -23]], '#6e5642');
  filled(cx, [[7, -29], [15, -35], [20, -32], [10, -25]], '#7d6450');
  for (const x of [15, 18]) stroke(cx, x, -34, x + 1.4, -41, 1.8, '#5a4434');
  stroke(cx, 52, -19, 56, -8, 1.4, '#3a2c22');
  for (const [k, tone] of ['#7a2a22', '#c8a45a', '#2f4a5e', '#8a6a3a'].entries()) {
    cx.fillStyle = tone;
    cx.fillRect(30 + (k % 2), -27 - k * 3.2, 15 - k, 3);
  }
  stroke(cx, 37, -39, 38, -13, 1.1, '#3a2614');
  stroke(cx, 3, -20, 9, -28, 0.9, '#3a2614');
  // (him, his robe lit on its left)
  filled(cx, [[-9, 0], [-6, -24], [-3, -32], [4, -32], [6, -22], [9, 0]], '#6a2620');
  filled(cx, [[-9, 0], [-6, -24], [-3, -32], [-1, -31], [-3, -16], [-5, 0]], '#b8553c');
  cx.fillStyle = '#4e1d1a';
  cx.beginPath();
  cx.ellipse(0.6, -35.5, 5, 5.6, 0, 0, TAU);
  cx.fill();
  cx.fillStyle = '#d8a27a';
  cx.beginPath();
  cx.ellipse(-2.6, -35.4, 2.4, 3.4, 0, 0, TAU);
  cx.fill();
  stroke(cx, -3, -26, -13, -22, 3, '#9a4532');
  stroke(cx, -14, 1, -12.4, -44, 1.5, '#4a3018');
  stroke(cx, -6, -16, 6, -17, 1.2, '#d8b060');
}

/** Dawn: a scholar's road down the vale to a walled town under the mountains. */
export function paintVale(cx: Pen): void {
  const rng = mulberry(1797);
  lay(cx, rng, valeScene);
  // (mist lying along the valley's foot)
  for (let k = 0; k < 60; k++) {
    const x = rng() * W, y = H * (0.545 + rng() * 0.06), reach = 20 + rng() * 60;
    stroke(cx, x - reach, y, x + reach, y + (rng() - 0.5) * 3, 3 + rng() * 5, 'rgba(250,232,196,0.10)');
  }
  // (woods on the hills' shoulders)
  for (let k = 0; k < 46; k++) {
    const x = rng() * W, y = H * (0.6 + rng() * 0.07) + Math.sin(x * 0.02) * 6;
    if (Math.abs(x - 0.66 * W) < 92 || Math.abs(x / W - river(y / H)[0]) < 0.05) continue;
    pine(cx, rng, x, y, 13 + rng() * 13, 0.3);
  }
  cx.save();
  cx.translate(0.665 * W, 0.612 * H);
  cx.scale(-0.72, 0.72);
  abbey(cx, { wall: '#8d8378', bright: '#f2dcae', roof: '#7a4636', roofBright: '#c98058', window: '#3e4456', joint: 'rgba(70,54,40,0.35)' });
  cx.restore();
  // (the town's roofs under its wall, their smoke going up)
  for (let k = 0; k < 9; k++) {
    const x = 0.665 * W - 52 + k * 12 + rng() * 5, y = 0.622 * H + rng() * 7, s = 5 + rng() * 3;
    cx.fillStyle = k % 2 ? '#d8c49a' : '#b8a484';
    cx.fillRect(x - s * 0.8, y - s * 0.5, s * 1.6, s);
    filled(cx, [[x - s, y - s * 0.4], [x, y - s * 1.4], [x + s, y - s * 0.4]], k % 3 ? '#8a4a34' : '#a8623c');
    if (k % 3) continue;
    cx.strokeStyle = 'rgba(240,232,220,0.3)';
    cx.lineWidth = 2.2;
    cx.beginPath();
    cx.moveTo(x, y - s * 1.4);
    cx.bezierCurveTo(x + 5, y - 20, x - 4, y - 32, x + 8, y - 48);
    cx.stroke();
  }
  const bridgeAt = 0.735;
  cx.save();
  cx.translate(river(bridgeAt)[0] * W, bridgeAt * H);
  cx.scale(0.95, 0.95);
  bridge(cx);
  cx.restore();
  // (the great pines either side, and flowers in the grass)
  for (const [x, y, high] of [[596, 440, 190], [560, 452, 146], [632, 470, 236], [20, 452, 268], [66, 466, 206], [104, 474, 148], [136, 480, 104], [530, 470, 98]]) pine(cx, rng, x, y, high, 0.02);
  for (let k = 0; k < 420; k++) {
    const x = rng() * W, y = H * (0.86 + rng() * 0.15);
    if (Math.abs(x / W - road(y / H)[0]) < 0.04 || Math.abs(x / W - river(y / H)[0]) < 0.07) continue;
    const tall = 5 + rng() * 11, tone = ['#1e2f18', '#3f5a26', '#7d8a3c', '#a8a24c'][Math.floor(rng() * 4)];
    stroke(cx, x, y, x + (rng() - 0.4) * 6, y - tall, 1.1, tone);
    if (k % 7) continue;
    cx.fillStyle = ['#e8d8f0', '#e8b83e', '#c8483a'][k % 3];
    cx.beginPath();
    cx.arc(x, y - tall, 1.9, 0, TAU);
    cx.fill();
  }
  const at = 0.9;
  cx.save();
  cx.translate(road(at)[0] * W, at * H);
  cx.scale(1.25, 1.25);
  scholar(cx);
  cx.restore();
  // (light coming in low over it all from the left)
  const beam = cx.createLinearGradient(0, H * 0.3, W * 0.8, H * 0.7);
  beam.addColorStop(0, 'rgba(255,226,160,0.32)');
  beam.addColorStop(1, 'rgba(255,226,160,0)');
  cx.fillStyle = beam;
  cx.fillRect(0, 0, W, H);
  varnished(cx);
}

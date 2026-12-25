// A boat on a lake at sunset, an abbey on its island: one of the library's two oil paintings (oilBrush.ts), the subject
// of the Ember & Oak's small one it took the place of.
import { valueNoise3 } from '../core/patterns';
import { mulberry } from '../util';
import { W, H, TAU, abbey, type Rgb, type Rng, type Pen, type Scene, rgb, clamp, rise, blend, css, ramp, cloudy, stroke, lay, filled, glow, varnished } from './oilBrush';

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
    abbey(cx, { wall: '#4d4058', bright: '#d98d62', roof: '#332c44', roofBright: '#8a5a58', pane: '#ffd684', joint: 'rgba(34,24,44,0.3)' });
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

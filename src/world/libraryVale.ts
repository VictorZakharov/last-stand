// A valley at dawn, a scholar on the road down into it: one of the library's two oil paintings (oilBrush.ts), the subject
// of the Ember & Oak's small one it took the place of.
import { valueNoise3 } from '../core/patterns';
import { mulberry } from '../util';
import { W, H, TAU, abbey, type Rgb, type Rng, type Pen, type Scene, rgb, clamp, rise, blend, css, ramp, cloudy, stroke, lay, filled, varnished } from './oilBrush';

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
  abbey(cx, { wall: '#8d8378', bright: '#f2dcae', roof: '#7a4636', roofBright: '#c98058', pane: '#3e4456', joint: 'rgba(70,54,40,0.35)' });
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

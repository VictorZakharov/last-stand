// The living things and the ways in the library's two oil paintings (libraryLake.ts, libraryVale.ts), modelled in paint:
// a form is a line with a girth along it (a neck, a leg, a barrel of a body), laid in strokes that run along it from its
// shaded side to its lit one, so it has a round to it. Drawn as filled outlines they were cut paper on brushed ground
// (the review of #1798: a swan of an ellipse and a line, a donkey of an oval on sticks).
import { W, H, blend, clamp, css, rgb, stroke, type Pen, type Rgb, type Rng } from './oilBrush';

/** A point on a form's line and its half width there. */
type Girth = readonly [number, number, number];
/** A form's paint: its shaded side, its lit one, and which way its light comes from (rad, up is -PI / 2). */
interface Paint { dark: string; bright: string; light?: number }

/** The point `t` (0..1) along `line`, eased through its points, with its half width and its heading. */
function along(line: readonly Girth[], t: number): { x: number; y: number; r: number; way: number } {
  const at = clamp(t) * (line.length - 1), k = Math.min(line.length - 2, Math.floor(at)), f = at - k;
  const p = [line[Math.max(0, k - 1)], line[k], line[k + 1], line[Math.min(line.length - 1, k + 2)]];
  const spline = (c: number): number => {
    const [a, b, d, e] = p.map((point) => point[c]);
    return b + 0.5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a)));
  };
  const slope = (c: number): number => {
    const [a, b, d, e] = p.map((point) => point[c]);
    return 0.5 * (d - a) + f * (2 * a - 5 * b + 4 * d - e) + 1.5 * f * f * (3 * (b - d) + e - a);
  };
  return { x: spline(0), y: spline(1), r: Math.max(0.3, spline(2)), way: Math.atan2(slope(1), slope(0)) };
}

/** A form along `line` in `paint`, by strokes some `fine` wide. */
function form(cx: Pen, rng: Rng, line: readonly Girth[], { dark, bright, light = -2.2 }: Paint, fine = 1.5): void {
  const [shade, lit] = [rgb(dark), rgb(bright)];
  let long = 0;
  for (let k = 1; k < line.length; k++) long += Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]);
  const rows = Math.max(3, Math.ceil(long / (fine * 0.9)));
  for (let row = 0; row <= rows; row++) {
    const { x, y, r, way } = along(line, row / rows), lanes = Math.max(1, Math.ceil((r * 2) / (fine * 0.7)));
    for (let lane = 0; lane <= lanes; lane++) {
      const side = (lane / lanes) * 2 - 1, out = side * Math.max(0, r - fine * 0.45), across = way + Math.PI / 2;
      const [px, py] = [x + Math.cos(across) * out, y + Math.sin(across) * out];
      // (how far this side of it is turned to the light, a round form's edges darkest)
      const facing = side * Math.cos(across - light), glow = clamp(0.42 + facing * 0.62 - side * side * 0.12 + (rng() - 0.5) * 0.2);
      const reach = fine * (1.1 + rng() * 0.8), turn = way + (rng() - 0.5) * 0.35;
      stroke(cx, px - Math.cos(turn) * reach, py - Math.sin(turn) * reach, px + Math.cos(turn) * reach, py + Math.sin(turn) * reach,
        fine * (0.8 + rng() * 0.4), css(blend(shade, lit, glow)));
    }
  }
}

/** A way (a road, a river) laid whole down the picture from `top` to its foot, by strokes that run with it: `middle(v)`
 *  its middle and half its width there (shares of the picture), `tone(v, side)` its colour from its left edge (-1) to
 *  its right. In the ground's own strokes its far end was a row of blots. */
export function wayDown(cx: Pen, rng: Rng, top: number, middle: (v: number) => readonly [number, number],
  tone: (v: number, side: number) => Rgb): void {
  for (let v = top; v < 1.01;) {
    const [mid, half] = middle(v), [next] = middle(v + 0.004), way = Math.atan2(0.004 * H, (next - mid) * W);
    const wide = Math.max(0.9, half * W), brush = Math.max(1.3, Math.min(5, wide * 0.55)), lanes = Math.max(1, Math.round((wide * 2) / (brush * 0.75)));
    for (let lane = 0; lane <= lanes; lane++) {
      const side = (lane / lanes) * 2 - 1, x = mid * W + side * (wide - brush * 0.3) + (rng() - 0.5) * brush * 0.5, y = v * H;
      const reach = brush * (1.1 + rng() * 0.9), turn = way + (rng() - 0.5) * 0.3;
      stroke(cx, x - Math.cos(turn) * reach, y - Math.sin(turn) * reach, x + Math.cos(turn) * reach, y + Math.sin(turn) * reach, brush * (0.8 + rng() * 0.4), css(tone(v, side)));
    }
    v += (brush * 0.8) / H;
  }
}

/** A swan on the water facing left, (0, 0) under its middle at the waterline, some 60 px from breast to tail. */
export function swan(cx: Pen, rng: Rng): void {
  const down: Paint = { dark: '#6f6886', bright: '#fff0d8', light: -0.5 };
  // (its body low in the water, its tail up behind)
  form(cx, rng, [[-23, -7, 5], [-15, -7, 8.5], [0, -7, 9.5], [15, -8, 8], [25, -13, 3.4], [31, -18, 0.6]], down, 2);
  // (its wings folded over its back, feather over feather)
  for (let k = 0; k < 9; k++) {
    const t = k / 8, y = -17.5 + t * 9;
    form(cx, rng, [[-12 + t * 6, y + 2, 1.5], [6 + t * 3, y - 1.5 + t, 2], [27 - t * 5, y - 2.5 + t * 2.5, 0.6]], { dark: t > 0.6 ? '#857c98' : '#a99cab', bright: '#fff6e4', light: -1.2 }, 1.3);
  }
  // (its neck up from its breast and over, its head bowed, its bill with its black knob)
  form(cx, rng, [[-20, -9, 5], [-27, -15, 3.6], [-27, -25, 2.6], [-21, -34, 2.3], [-21, -42, 2.2], [-26, -46.5, 2.3], [-31, -45, 2.4]], down, 1.4);
  form(cx, rng, [[-28, -46.4, 2.6], [-31.5, -45.6, 2.7], [-34.5, -43.4, 1.6]], down, 1.2);
  form(cx, rng, [[-34, -43.6, 1.5], [-38, -40.6, 1.1], [-41, -38.6, 0.5]], { dark: '#9a4a22', bright: '#f0903e' }, 0.9);
  stroke(cx, -33.4, -45.4, -35.6, -42.6, 1.5, '#241c26');
  stroke(cx, -31.6, -46, -31.2, -45.8, 1, '#1a141c');
}

/** The ferryman stood at his oar in the stern, hooded, (0, 0) between his feet, some 38 px tall, the sunset behind him. */
export function ferryman(cx: Pen, rng: Rng): void {
  const cloak: Paint = { dark: '#1f1a28', bright: '#8a5a50', light: 0 };
  form(cx, rng, [[-3, 0, 4.6], [-2.6, -8, 5.4], [-1.6, -17, 5.4], [0, -25, 4.6], [0.6, -29, 2.6]], cloak, 1.5);
  // (his cloak's folds, its hem blown a little)
  for (const x of [-4.4, -1.6, 1.4]) stroke(cx, x, -1, x + 1.6, -19, 0.8, '#17131f');
  form(cx, rng, [[2, -2, 2], [6, -3, 1.5], [9, -1.6, 0.5]], cloak, 1.2);
  // (his head in his hood, his face to the abbey)
  form(cx, rng, [[2.6, -28, 2.6], [1.6, -32, 3.9], [-0.6, -35, 3.2], [-2.4, -35.8, 1.4]], { dark: '#2a2030', bright: '#a86a52', light: 0 }, 1.2);
  form(cx, rng, [[-2, -33.6, 1.5], [-2.4, -31, 1.5], [-1.6, -29, 1.1]], { dark: '#7a4c3c', bright: '#e0a478', light: Math.PI }, 0.9);
  // (both hands to the oar, over the stern)
  stroke(cx, -9, -26, 25, 12, 1.5, '#4a3022');
  stroke(cx, -9, -26.6, 24, 11, 0.5, '#c4865a');
  form(cx, rng, [[2, -24, 2.2], [0, -19.6, 1.9], [-5, -20.6, 1.4]], cloak, 1.1);
  form(cx, rng, [[1.6, -22, 2.2], [3.6, -16.4, 1.9], [0.6, -15, 1.4]], cloak, 1.1);
  for (const [x, y] of [[-5.4, -21.4], [0.8, -15]]) stroke(cx, x, y, x + 0.6, y + 0.6, 1.9, '#d89a72');
}

/** A mule with a scholar's books on its back, walking left, (0, 0) under its shoulder, some 34 px at its back. */
export function mule(cx: Pen, rng: Rng): void {
  const hide: Paint = { dark: '#3a2c24', bright: '#a88460' }, far: Paint = { dark: '#2c211c', bright: '#5c4636' }, hoof = '#1e1614';
  /** a leg from its top through its knee to its hoof */
  const leg = (points: readonly Girth[], paint: Paint): void => {
    form(cx, rng, points, paint, 1.1);
    const [x, y] = points[points.length - 1];
    stroke(cx, x - 1, y, x + 0.6, y, 1.8, hoof);
  };
  leg([[3, -14, 2.4], [5, -8, 1.4], [4, -4, 1], [5.4, 0, 1]], far);
  leg([[31, -15, 3.2], [35, -9, 1.6], [33.4, -4, 1], [35.6, 0, 1]], far);
  form(cx, rng, [[-3, -22, 5.6], [5, -20.5, 7], [16, -19.5, 7.4], [27, -21, 7], [33.6, -22, 4.6]], hide, 1.6);
  leg([[-1, -15, 2.8], [-3.6, -8.6, 1.5], [-3, -4, 1], [-5.4, 0, 1.1]], hide);
  leg([[30, -17, 4.2], [30.6, -9.4, 1.8], [28, -4.6, 1.1], [28.6, 0, 1.1]], hide);
  // (its neck, its head down the road, its long ears)
  form(cx, rng, [[1, -23, 5], [-5, -29, 3.8], [-9.6, -35, 3]], hide, 1.4);
  form(cx, rng, [[-9, -36, 3.1], [-13.4, -33.4, 2.6], [-18, -29, 1.8], [-19.6, -27.4, 1.7]], hide, 1.2);
  stroke(cx, -19.8, -27.6, -18.6, -26.4, 2, '#cbb090');
  stroke(cx, -12.4, -34.6, -12, -34.4, 1.2, '#140e0c');
  form(cx, rng, [[-8.6, -38, 1.2], [-8.2, -43, 1.5], [-9.8, -47, 0.4]], hide, 0.9);
  form(cx, rng, [[-6.6, -37.6, 1.2], [-4.6, -42.4, 1.5], [-5, -46.6, 0.4]], far, 0.9);
  for (let k = 0; k < 8; k++) stroke(cx, -7.4 + k * 1.15, -37.4 + k * 1.5, -5.4 + k * 1.15, -38.8 + k * 1.6, 1.1, '#2a1e1a');
  form(cx, rng, [[35.6, -23, 1.1], [39, -17, 0.9], [38.6, -10, 1.5], [38, -7, 0.4]], far, 0.9);
  // (its blanket, and over it two bundles of books strapped together, a rolled map across them)
  form(cx, rng, [[8, -26.5, 1.6], [16, -26.4, 2], [25, -27, 1.6]], { dark: '#5a1e1c', bright: '#c05a3a' }, 1.3);
  form(cx, rng, [[11, -24, 1.4], [11.4, -17, 1.4]], { dark: '#5a1e1c', bright: '#b04c34' }, 1.2);
  form(cx, rng, [[21.6, -24, 1.4], [21.4, -17, 1.4]], { dark: '#5a1e1c', bright: '#b04c34' }, 1.2);
  const spines = [['#4a1c1a', '#b0503a'], ['#6a4e20', '#e0ba6a'], ['#1c3040', '#5c86a0'], ['#33401e', '#8c9c54']] as const;
  spines.forEach(([dark, bright], k) => {
    const y = -29.6 - k * 3.1, in0 = (k % 2) * 1.2;
    form(cx, rng, [[9.6 + in0, y, 1.5], [16, y, 1.6], [23.4 - in0, y + 0.2, 1.5]], { dark, bright }, 1);
    stroke(cx, 23.8 - in0, y - 0.5, 23.8 - in0, y + 0.6, 1, '#efe0ba');
  });
  for (const x of [13, 20]) stroke(cx, x, -40.6, x + 0.4, -17.6, 0.9, '#2e1c10');
  form(cx, rng, [[6.4, -43, 1.5], [16, -42.6, 1.7], [26.6, -43.4, 1.5]], { dark: '#a08050', bright: '#fbeec8' }, 1);
}

/** A scholar walking up the road away from us with his staff, his mule's rein in his hand, (0, 0) between his feet, some
 *  50 px tall. */
export function wayfarer(cx: Pen, rng: Rng): void {
  const cloak: Paint = { dark: '#4a1a1a', bright: '#cc6a44' }, boots: Paint = { dark: '#20160f', bright: '#6a4a30' };
  form(cx, rng, [[-3.4, -10, 1.9], [-4, -4, 1.7], [-4.8, 0, 1.5]], boots, 1.1);
  form(cx, rng, [[2.8, -10, 1.9], [3.6, -5, 1.7], [3.4, -1.6, 1.4]], boots, 1.1);
  // (his cloak from his shoulders to his calves, swinging as he steps)
  form(cx, rng, [[0, -38, 3.6], [-0.4, -33, 6], [-0.4, -24, 6.6], [-0.2, -14, 8], [0.4, -5.6, 9]], cloak, 1.7);
  for (const [x, lean, tone] of [[-5.6, -2, '#e08a58'], [-2.4, -1, '#5a201e'], [1, 0.4, '#a84c38'], [4, 1.6, '#3c1416'], [6, 2.6, '#7a2c26']] as const) {
    stroke(cx, x * 0.6, -31, x + lean, -5, 0.9, tone);
  }
  // (his hood, turned a little to the town)
  form(cx, rng, [[0.6, -37, 5], [0.2, -42, 4.9], [-0.8, -46.4, 3.2], [-1.6, -48.6, 0.8]], cloak, 1.4);
  stroke(cx, -3.6, -38.4, 4.4, -38, 1, '#3c1416');
  // (his satchel at his hip on its strap)
  stroke(cx, -4.6, -35, 5.6, -20, 1.2, '#3a2616');
  form(cx, rng, [[3.4, -18, 2.6], [8.2, -17.4, 2.8]], { dark: '#3e2816', bright: '#a87a48' }, 1.1);
  // (his staff out before him on the left, his hand on it; his other to the rein)
  stroke(cx, -13.6, 1, -11.6, -47, 1.7, '#3a2414');
  stroke(cx, -14, 0, -12, -46, 0.6, '#b88a54');
  form(cx, rng, [[-4.6, -32, 2.6], [-9, -28.4, 2.2], [-12, -29.6, 1.6]], cloak, 1.2);
  stroke(cx, -12.8, -30, -11.8, -29.4, 2.1, '#dba57c');
  form(cx, rng, [[5, -32, 2.6], [9, -27.6, 2.2], [12.4, -26.4, 1.5]], cloak, 1.2);
  stroke(cx, 12.8, -26.4, 13.6, -26, 1.9, '#dba57c');
}

/** The shade under what stands at (0, 0) of the picture's ground, `reach` wide, thrown to the right by a low sun. */
export function shadeUnder(cx: Pen, rng: Rng, reach: number): void {
  for (let k = 0; k < 26; k++) {
    const x = rng() * reach, y = (rng() - 0.35) * 5 + x * 0.05;
    stroke(cx, x - 6, y, x + 8, y + 0.8, 1.6, 'rgba(26,28,14,0.28)');
  }
}

/** What `draw` drew inside `box` of the picture (px) gone over with a fine brush: each stroke the colour under it, run
 *  the way its edges run, so a building ruled in straight lines sits in the paint round it. */
export function goneOver(cx: Pen, rng: Rng, [left, top, wide, high]: readonly [number, number, number, number], fine: number): void {
  // (read where the picture lies on its sheet: a canvas is read by its own pixels, whatever its pen is moved by)
  const { e, f } = cx.getTransform(), { data } = cx.getImageData(e + left, f + top, wide, high);
  const at = (x: number, y: number): number => (clamp(y / (high - 1)) * (high - 1) | 0) * wide * 4 + (clamp(x / (wide - 1)) * (wide - 1) | 0) * 4;
  const light = (x: number, y: number): number => { const i = at(x, y); return data[i] * 0.4 + data[i + 1] * 0.45 + data[i + 2] * 0.15; };
  for (let y = 0; y < high; y += fine * 0.95) for (let x = 0; x < wide; x += fine * 0.95) {
    const px = x + (rng() - 0.5) * fine, py = y + (rng() - 0.5) * fine, i = at(px, py);
    const across = light(px + 1.5, py) - light(px - 1.5, py), down = light(px, py + 1.5) - light(px, py - 1.5), edge = Math.hypot(across, down);
    const way = (edge > 14 ? Math.atan2(across, -down) : 1.2) + (rng() - 0.5) * (edge > 14 ? 0.25 : 1), reach = fine * (0.5 + rng() * 0.8), shade = 0.93 + rng() * 0.14;
    stroke(cx, left + px - Math.cos(way) * reach, top + py - Math.sin(way) * reach, left + px + Math.cos(way) * reach, top + py + Math.sin(way) * reach,
      fine * (0.75 + rng() * 0.4), css([Math.min(255, data[i] * shade), Math.min(255, data[i + 1] * shade), Math.min(255, data[i + 2] * shade)], 0.9));
  }
}

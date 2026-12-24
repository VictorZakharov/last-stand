// The Ember & Oak's cloth: its dyed wools and linen, one material a colour, a woven check for its blankets and cloaks;
// curtains gathered at a tie on a pole that stands clear of the window's ledge, a pelmet over them; a towel's folds.
import { DoubleSide, type LitMaterial, Node, RepeatWrapping } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { box, WINDOW, type Mats } from './rooms';
import { cord, paintsOf, type Point, shade, skin, stand, thrown, tone } from './tavernSculpt';

/** The dyed cloths and linen of the house, one material a colour, plain or woven in a check. */
export class Cloths {
  private readonly made = new Map<string, LitMaterial>();
  private check: ReturnType<typeof textureFromCanvas> | null = null;
  constructor(private readonly M: Mats) {}
  of(colour: string, checked = false): LitMaterial {
    const key = checked ? `${colour} check` : colour;
    let cloth = this.made.get(key);
    if (!cloth) {
      cloth = this.M.rug.clone();
      cloth.map = checked ? (this.check ??= weave()) : null;
      cloth.side = DoubleSide;
      cloth.color.set(colour);
      this.made.set(key, cloth);
    }
    return cloth;
  }
}

/** A woven check in greys, tinted by the cloth's colour: broad bands crossed, a pale thread down each. */
function weave(): ReturnType<typeof textureFromCanvas> {
  const n = 64, c = canvasOf(n, n), cx = ctx2d(c);
  cx.fillStyle = '#e4e4e4';
  cx.fillRect(0, 0, n, n);
  for (const across of [false, true]) {
    const band = (from: number, wide: number, tone: string): void => {
      cx.fillStyle = tone;
      if (across) cx.fillRect(0, from, n, wide);
      else cx.fillRect(from, 0, wide, n);
    };
    band(6, 20, 'rgba(40,40,40,0.34)');
    band(15, 2, 'rgba(255,255,255,0.7)');
    band(44, 4, 'rgba(255,255,255,0.45)');
  }
  // (the threads themselves)
  for (let k = 0; k < n; k += 2) {
    cx.fillStyle = 'rgba(0,0,0,0.07)';
    cx.fillRect(k, 0, 1, n);
    cx.fillRect(0, k, n, 1);
  }
  const texture = textureFromCanvas(c);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

/** A cloth hung from its top edge at y 0, `wide` by `long`, in soft folds `deep` m each way. */
export function wavy(wide: number, long: number, deep: number) {
  const geometry = shapes.plane(wide, long, 20, 8).translate(0, -long / 2, 0), at = geometry.attributes.position;
  for (let k = 0; k < at.count; k++) {
    const down = -at.getY(k) / long;
    at.setZ(k, Math.sin((at.getX(k) / wide) * Math.PI * 7) * deep * (0.45 + 0.55 * down));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** how far off the wall the curtains' pole stands (m): the ledge reaches 0.18, the folds 0.035 either way of the pole */
const POLE_OUT = 0.235;
/** a curtain's width at its pole, its tie's height down it (its share), how much of its width is left at the tie, how
 *  deep its folds are (m) and how many */
const CURTAIN = { wide: 0.3, tie: 0.6, waist: 0.36, folds: 0.03, pleats: 7 };

/** A curtain's fold at `across` it (0..1): full rounded pleats with narrow valleys, no two the same breadth, -1..1. */
function pleat(across: number): number {
  const t = (across + 0.014 * Math.sin(across * 17) + 0.011 * Math.sin(across * 41 + 1)) * CURTAIN.pleats * Math.PI * 2, c = Math.cos(t);
  return Math.sign(c) * Math.pow(Math.abs(c), c > 0 ? 0.55 : 0.95);
}

/** One curtain, its outer edge at x 0 reaching in along `s`: pinched in pleats at its pole, falling full, drawn back by
 *  its tie with the cloth slack over it, and hanging free under it to its hem. */
function gathered(s: number, long: number) {
  const { wide, tie, waist, folds } = CURTAIN, nu = 12, nv = 56;
  const geometry = skin(nu, nv, (u, v) => {
    const down = u, at = down < tie ? down / tie : 1 - (down - tie) / (1 - tie);
    // (drawn in late and quickly over the tie, let out under it to a skirt narrower than it was)
    const drawn = down < tie ? Math.pow(at, 3.2) : 0.42 + 0.58 * Math.pow(Math.max(0, at), 2.2), across = s > 0 ? v : 1 - v;
    const width = wide * (1 - (1 - waist) * drawn), slack = down < tie ? Math.sin(Math.PI * Math.pow(at, 2.6)) : 0;
    const deep = folds * (0.42 + 0.58 * Math.min(1, down * 5)) * (1 - 0.42 * drawn);
    // (the inner edge hangs lowest over the tie, and each fold wanders a little as it falls)
    const wander = 0.006 * Math.sin(down * 7 + across * 9) * (1 - drawn);
    return [s * (across * width + wander), -long * down - 0.035 * slack * across, pleat(across) * deep + 0.022 * slack + 0.006 * Math.sin(down * 11 + across * 4)];
  }, () => [1, 1, 1]), { uv } = geometry.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 3.4, uv.getY(k) * long * 3.4);
  return geometry;
}

/** The cord that ties a curtain back at `edge`: twisted round its gather, up to a hook on the wall, a tassel under it. */
function tieback(wall: Node, M: Mats, edge: number, s: number, y: number): void {
  const { matt, glaze } = paintsOf(M), gold = tone('#b98f4a'), half = (CURTAIN.wide * CURTAIN.waist) / 2 + 0.012, mid = edge - s * (half - 0.006);
  const hooked: Point = [edge + s * 0.012, y + 0.05, 0.05];
  // (round the front of the gather low in its middle, its two ends up and back to the hook)
  const round = [hooked, [mid + s * half, y + 0.022, POLE_OUT - 0.03], [mid + s * half * 0.72, y, POLE_OUT + 0.028], [mid, y - 0.012, POLE_OUT + 0.04], [mid - s * half * 0.72, y - 0.006, POLE_OUT + 0.026],
    [mid - s * half, y + 0.012, POLE_OUT - 0.004], [mid - s * half * 0.6, y + 0.02, POLE_OUT - 0.04], [mid + s * half * 0.5, y + 0.035, 0.12], hooked] as Point[];
  for (const lay of [0, 1, 2]) {
    const strand = round.flatMap((p, k): Point[] => {
      const next = round[Math.min(round.length - 1, k + 1)];
      return [0, 0.25, 0.5, 0.75].slice(0, k === round.length - 1 ? 1 : 4).map((t, j): Point => {
        const a = (k * 4 + j) * 1.15 + lay * 2.09, mix = (i: 0 | 1 | 2): number => p[i] + (next[i] - p[i]) * t;
        return [mix(0), mix(1) + Math.sin(a) * 0.0052, mix(2) + Math.cos(a) * 0.0052];
      });
    });
    stand(wall, cord(strand, 0.0056, shade(gold, 0.82 + lay * 0.14), 4, 1), matt);
  }
  // (the hook, brass, on its rose)
  const rose = stand(wall, thrown([[0, 0.012], [0.012, 0.011], [0.021, 0.006], [0.024, 0], [0, 0]].reverse() as [number, number][], 18, () => tone('#a8843e')), glaze, hooked[0], hooked[1], 0.002);
  rose.rotation.x = Math.PI / 2;
  stand(wall, cord([[hooked[0], hooked[1], 0.008], [hooked[0], hooked[1] - 0.008, 0.045], [hooked[0], hooked[1] - 0.004, 0.066], [hooked[0], hooked[1] + 0.012, 0.07]], 0.0042, tone('#a8843e'), 6, 3), glaze);
  // (the tassel off the front: its cord, its bound head, its skirt of threads)
  const [tx, ty, tz] = [mid + s * half * 0.35, y - 0.03, POLE_OUT + 0.048];
  stand(wall, cord([[tx, y - 0.004, POLE_OUT + 0.042], [tx, ty - 0.012, tz]], 0.003, gold, 5), matt);
  stand(wall, thrown([[0, 0.012], [0.009, 0.008], [0.012, 0], [0.008, -0.009], [0.0095, -0.012], [0.008, -0.015], [0.0125, -0.04], [0.0145, -0.078], [0, -0.076]].reverse() as [number, number][], 14,
    (up, turn) => shade(up > -0.012 && up < -0.008 ? tone('#7a2a20') : gold, up < -0.015 ? 0.7 + 0.35 * Math.abs(Math.sin(turn * 3.5)) : 1.05)), matt, tx, ty - 0.018, tz);
}

/** A pair of curtains tied back either side of the window at `x` of a wall's frame, their pole over it on two brackets
 *  and a pelmet along it; `below` how far under the ledge they reach, `glass` half the window's width, `spread` how far
 *  past it they hang (m). */
export function curtains(wall: Node, M: Mats, cloth: LitMaterial, x: number, low: number, high: number, below: number,
  glass: number = WINDOW.half, spread = 0.31): void {
  const y = high + 0.17, long = y - low + below, half = glass + spread, { glaze } = paintsOf(M), iron = tone('#35302c');
  stand(wall, cord([[x - half, y, POLE_OUT], [x, y, POLE_OUT], [x + half, y, POLE_OUT]], 0.0125, iron, 12, 1), glaze);
  for (const s of [-1, 1]) {
    const edge = x + s * (half - 0.03);
    stand(wall, gathered(-s, long), cloth, edge, y - 0.012, POLE_OUT);
    tieback(wall, M, edge, s, y - 0.012 - long * CURTAIN.tie);
    // (its rings on the pole, a pleat apart)
    for (let k = 0; k < CURTAIN.pleats; k++) {
      const at = edge - s * ((k + 0.5) / CURTAIN.pleats) * CURTAIN.wide;
      const ring = Array.from({ length: 10 }, (_, j): Point => [at, y - 0.002 + Math.cos((j / 9) * Math.PI * 2) * 0.0195, POLE_OUT + Math.sin((j / 9) * Math.PI * 2) * 0.0195]);
      stand(wall, cord(ring, 0.0026, tone('#a8843e'), 3, 1), glaze, 0, 0, 0, false);
    }
    // (the pole's turned end, its bracket and the plate it's nailed by)
    const finial = stand(wall, thrown([[0.0125, 0], [0.019, 0.004], [0.013, 0.01], [0.022, 0.024], [0.024, 0.036], [0.016, 0.05], [0.005, 0.058], [0, 0.063]], 18, () => iron), glaze, x + s * half, y, POLE_OUT);
    finial.rotation.z = -s * Math.PI / 2;
    const b = x + s * (half - 0.012);
    stand(wall, cord([[b, y - 0.085, 0.012], [b, y - 0.075, 0.09], [b, y - 0.03, POLE_OUT - 0.02], [b, y - 0.017, POLE_OUT], [b, y - 0.004, POLE_OUT + 0.018]], 0.0065, iron, 8, 4), glaze);
    box(wall, 0.045, 0.13, 0.01, b, y - 0.12, 0.007, M.iron);
  }
  // (the pelmet: a deep frill over the pole, its foot scalloped, clear of the folds behind it)
  const frill = skin(3, Math.round(half * 100), (u, v) => {
    const along = (v - 0.5) * 2, drop = 0.155 * u * (0.8 + 0.2 * Math.abs(Math.sin(v * Math.PI * Math.round(half * 7))));
    return [along * (half - 0.03), 0.03 - drop, 0.066 + pleat(v * half * 3.1) * 0.011 * (0.55 + 0.75 * u) - 0.05 * (1 - Math.min(1, u * 5))];
  }, () => [1, 1, 1]), { uv } = frill.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * half * 7, uv.getY(k) * 0.55);
  stand(wall, frill, cloth, x, y, POLE_OUT);
}

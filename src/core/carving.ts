// A joiner's carvings on one sheet: linenfold, gothic tracery, the Marshal's device, a running vine, a braid, a blind
// arcade, palmettes, a diaper of lozenges, a rosette, a star and a row of pearls, in dark walnut with its high lines
// gilt. A board shows a part of it on its face (`CARVED`, `world/castle/eased.ts`), so a carved panel costs a board's
// triangles. Read as its relief alone it's stone (`castleMats`). Pure maths, for core/pbr.ts's workers.
import { clamp, TAU } from '../util';
import { fract, latticeNoise, mix, smoothstep } from './patterns';
import type { PBRSample } from './pbr';

/** the sheet's size (px) */
export const CARVING = { wide: 1024, tall: 512 } as const;

/** each carving's place on the sheet, from its top left (px) */
export const CARVED = {
  vine: [0, 0, 512, 64], braid: [512, 0, 512, 64],
  arcade: [0, 64, 512, 96], palmette: [512, 64, 512, 96],
  tracery: [0, 160, 240, 352], linen: [240, 160, 160, 352], device: [400, 160, 240, 352],
  lozenge: [640, 160, 224, 224], rosette: [864, 160, 160, 160], star: [864, 320, 160, 160],
  plain: [640, 384, 224, 128], pearls: [864, 480, 160, 32],
} as const;
export type Carved = keyof typeof CARVED;
/** the ones that run on along a rail, each its repeats across its width */
export const RUNNING: Partial<Record<Carved, number>> = { vine: 4, braid: 8, arcade: 8, palmette: 8, pearls: 10 };

/** walnut, its darker late wood, and gilt (sRGB 0..1) */
const WALNUT = [0.44, 0.27, 0.165] as const;
const WALNUT_LATE = [0.33, 0.19, 0.11] as const;
const GILT = [0.86, 0.64, 0.33] as const;

/** a carving's height at a point, 0 its ground, 0.5 the board's face, 1 its highest; how gilt it is there, 0 to 1 */
interface Relief { high: number; gilt: number }
/** (x, y): from the carving's lower left (px) */
type Carver = (x: number, y: number, w: number, h: number, out: Relief) => void;

/** a round bead `r` across its half, `d` from its middle */
const bead = (d: number, r: number): number => Math.sqrt(Math.max(0, 1 - (d / r) ** 2));
/** 1 inside a shape by `soft` or more, 0 outside it (`d`: the distance out of it) */
const inside = (d: number, soft = 2): number => 1 - smoothstep(-soft, soft, d);

/** how far (x, y) is out of a pointed arch `half` wide, from `foot`, sprung at `spring`: its two sides are arcs struck
 *  from each other's foot */
function outOfArch(x: number, y: number, half: number, foot: number, spring: number): number {
  const side = Math.abs(x);
  if (y <= spring) return Math.max(side - half, foot - y);
  return Math.hypot(side + half, y - spring) - half * 2;
}
/** how far out of a shape of `lobes` round lobes about (0, 0), `r` to their tips */
function outOfLobes(x: number, y: number, r: number, lobes: number, turn = 0, deep = 0.24): number {
  const far = Math.hypot(x, y);
  const angle = Math.atan2(y, x + 1e-6) - turn;
  return far - r * (1 - deep + deep * Math.abs(Math.cos((angle * lobes) / 2)) ** 0.7);
}
/** how far out of a star of `points` */
function outOfStar(x: number, y: number, r: number, points: number, inner = 0.45): number {
  const far = Math.hypot(x, y);
  const part = Math.abs(fract((Math.atan2(x, y + 1e-6) / TAU) * points + 0.5) - 0.5) * 2;
  return (far - r * mix(1, inner, part ** 0.8)) * 0.72;
}
/** how far out of a leaf: two arcs, `long` from end to end along x, `wide` at its middle */
function outOfLeaf(x: number, y: number, long: number, wide: number): number {
  const share = clamp(1 - (x / (long / 2)) ** 2, 0, 1);
  return Math.max(Math.abs(y) - (wide / 2) * share, Math.abs(x) - long / 2);
}

/** A panel's frame: its face, a gilt line, and a moulding down to the ground `deep` within it. Gives how far in the
 *  ground is reached. */
function framed(x: number, y: number, w: number, h: number, out: Relief, wide = 14): boolean {
  const edge = Math.min(x, w - x, y, h - y);
  out.high = 0.5;
  out.gilt = 0;
  if (edge >= wide) return true;
  const line = bead(edge - wide * 0.52, 2.6);
  out.high = mix(0.5, 0.1, smoothstep(wide * 0.62, wide, edge)) + line * 0.22;
  out.gilt = smoothstep(0.2, 0.7, line);
  return false;
}

/** the two lines along a rail's edges, over what runs between them */
function edged(y: number, h: number, out: Relief): void {
  const edge = Math.min(y, h - y);
  const line = bead(edge - 5, 3);
  out.high = Math.max(out.high, smoothstep(8, 4, edge) * 0.42 + line * 0.3);
  out.gilt = Math.max(out.gilt, smoothstep(0.3, 0.8, line));
}

const CARVERS: Record<Carved, Carver> = {
  plain(_x, _y, _w, _h, out) {
    out.high = 0.5;
    out.gilt = 0;
  },
  // --- a stem winding along, a flower in each of its bends and a leaf off each crest ---
  vine(x, y, w, h, out) {
    const period = w / RUNNING.vine!;
    const up = y - h / 2;
    const angle = (TAU * x) / period;
    const swing = h * 0.2;
    const slope = (swing * TAU * Math.cos(angle)) / period;
    const stem = Math.abs(up - swing * Math.sin(angle)) / Math.hypot(1, slope);
    out.high = 0.06 + 0.5 * bead(stem, 3.6);
    out.gilt = 0;
    const half = period / 2;
    const bend = Math.floor(x / half);
    const sign = bend % 2 ? 1 : -1;
    const [fx, fy] = [x - (bend + 0.5) * half, up - sign * h * 0.12];
    const flower = outOfLobes(fx, fy, h * 0.19, 5, 0.3);
    const petal = inside(flower, 1.6) * (0.55 + 0.4 * (1 - Math.hypot(fx, fy) / (h * 0.2)));
    if (petal > out.high) out.high = petal;
    const heart = bead(Math.hypot(fx, fy), 4);
    if (heart > 0) {
      out.high = 0.6 + 0.4 * heart;
      out.gilt = smoothstep(0.1, 0.5, heart);
    }
    for (const lean of [-1, 1]) {
      const [lx, ly] = [fx - lean * half * 0.36, fy + sign * h * 0.04];
      const turn = lean * sign * 0.7;
      const [ax, ay] = [lx * Math.cos(turn) - ly * Math.sin(turn), lx * Math.sin(turn) + ly * Math.cos(turn)];
      const leaf = outOfLeaf(ax, ay, h * 0.42, h * 0.2);
      const rib = 0.14 * bead(ay, 1.4);
      out.high = Math.max(out.high, inside(leaf, 1.4) * (0.62 - Math.abs(ay) * 0.02 + rib));
    }
    edged(y, h, out);
  },
  // --- two strands plaited, a pearl in each eye ---
  braid(x, y, w, h, out) {
    const period = (w / RUNNING.braid!) * 2;
    const angle = (TAU * x) / period;
    const up = y - h / 2;
    const swing = h * 0.23;
    const slope = Math.hypot(1, (swing * TAU * Math.cos(angle)) / period);
    const one = Math.abs(up - swing * Math.sin(angle)) / slope;
    const other = Math.abs(up + swing * Math.sin(angle)) / slope;
    const over = Math.cos(angle) > 0;
    const strand = (d: number): number => {
      const round = bead(d, 7.5);
      return round ? 0.35 + 0.4 * round - 0.22 * bead(d, 1.6) : 0;
    };
    const [top, under] = over ? [one, other] : [other, one];
    out.high = Math.max(0.05, strand(top) || strand(under) * 0.8);
    out.gilt = 0;
    const eye = x - (Math.floor(x / (period / 2)) + 0.5) * (period / 2);
    const pearl = bead(Math.hypot(eye, up), 5.5);
    if (pearl > 0) {
      out.high = 0.3 + 0.55 * pearl;
      out.gilt = smoothstep(0.1, 0.6, pearl);
    }
    edged(y, h, out);
  },
  // --- a row of little pointed arches ---
  arcade(x, y, w, h, out) {
    const step = w / RUNNING.arcade!;
    const across = x - (Math.floor(x / step) + 0.5) * step;
    const arch = outOfArch(across, y, step * 0.36, h * 0.14, h * 0.42);
    out.high = 0.5 - 0.42 * inside(arch + 3, 2.5);
    const line = bead(arch, 2.6);
    out.high += 0.3 * line;
    out.gilt = smoothstep(0.3, 0.8, line);
    const eye = outOfLobes(across, y - h * 0.47, step * 0.15, 4, Math.PI / 4);
    out.high = Math.max(out.high, 0.55 * inside(eye, 1.5));
    const corner = outOfLobes(Math.abs(across) - step / 2, y - h * 0.78, step * 0.12, 4);
    out.high -= 0.32 * inside(corner, 1.5);
    edged(y, h, out);
  },
  // --- a fan of seven lobes between pointed buds ---
  palmette(x, y, w, h, out) {
    const step = w / RUNNING.palmette!;
    const across = x - (Math.floor(x / step) + 0.5) * step;
    const up = y - h * 0.18;
    const far = Math.hypot(across, up);
    const angle = Math.atan2(across, up + 1e-6);
    const lobe = Math.abs(Math.cos(angle * 3.9));
    const tip = step * 0.62 * (1 - 0.28 * Math.abs(angle)) * (0.74 + 0.26 * lobe);
    const fan = Math.abs(angle) < 1.7 ? far - tip : far;
    out.high = 0.06 + inside(fan, 1.6) * (0.3 + 0.42 * lobe ** 0.6 * smoothstep(2, 12, far));
    const heart = bead(Math.hypot(across, up - 3), 6.5);
    out.gilt = 0;
    if (heart > 0) {
      out.high = 0.45 + 0.5 * heart;
      out.gilt = smoothstep(0.1, 0.5, heart);
    }
    const bud = outOfLeaf(y - h * 0.5, Math.abs(across) - step / 2, h * 0.5, step * 0.24);
    out.high = Math.max(out.high, inside(bud, 1.4) * 0.6);
    edged(y, h, out);
  },
  // --- two lancets under one arch, a quatrefoil in its head, four more along its foot ---
  tracery(x, y, w, h, out) {
    if (!framed(x, y, w, h, out)) return;
    const across = x - w / 2;
    const sill = h * 0.24;
    const great = outOfArch(across, y, w * 0.4, sill, h * 0.5);
    out.high = 0.34;
    out.gilt = 0;
    if (great < 7) {
      out.high = 0.5 - 0.14 * inside(great + 6, 2);
      const light = Math.abs(across) - w * 0.185;
      const lancet = outOfArch(light, y, w * 0.15, sill + 8, h * 0.48);
      const eye = outOfLobes(across, y - h * 0.735, w * 0.115, 4, Math.PI / 4, 0.3);
      const hole = Math.min(lancet, eye);
      out.high = mix(out.high, 0.03, inside(hole + 4, 2.4));
      const line = bead(hole, 2.8);
      out.high += 0.2 * line;
      const rim = bead(great, 4);
      if (rim > 0) out.high = 0.42 + 0.42 * rim;
      out.gilt = Math.max(smoothstep(0.35, 0.8, line), smoothstep(0.7, 0.95, rim));
      // (a cusped head and a tall bud in each lancet)
      const cusp = outOfLobes(light, y - h * 0.52, w * 0.085, 3, Math.PI / 2, 0.3);
      if (lancet < -5) out.high = Math.max(out.high, 0.3 * inside(cusp, 2));
      const stalk = outOfLeaf(y - h * 0.37, light, h * 0.17, w * 0.09);
      if (lancet < -5) out.high = Math.max(out.high, inside(stalk, 1.8) * (0.42 + 0.1 * bead(light, 2)));
    } else {
      for (const side of [-1, 1]) {
        const spandrel = outOfLobes(across - side * w * 0.31, y - h * 0.87, w * 0.07, 3, Math.PI / 2);
        out.high -= 0.24 * inside(spandrel, 1.8);
      }
    }
    const step = (w - 28) / 4;
    const square = (x - 14) - (Math.floor((x - 14) / step) + 0.5) * step;
    if (y < sill - 6) {
      const leaf = outOfLobes(square, y - h * 0.13, step * 0.38, 4, Math.PI / 4, 0.3);
      out.high = 0.44 - 0.36 * inside(leaf + 2, 2) + 0.24 * bead(leaf, 2.4);
      out.high = Math.max(out.high, 0.5 * bead(Math.hypot(square, y - h * 0.13), 6));
      out.gilt = smoothstep(0.35, 0.8, bead(leaf, 2.4));
    }
  },
  // --- a cloth laid in folds, its hems turned over at top and foot ---
  linen(x, y, w, h, out) {
    if (!framed(x, y, w, h, out, 12)) return;
    const across = (x - w / 2) / (w / 2 - 12);
    const folds = Math.abs(across) * 3.5;
    const fold = fract(folds);
    const [end, scallop] = [Math.min(y, h - y) - 12, 15 * Math.abs(Math.sin(folds * Math.PI)) ** 0.7];
    out.gilt = 0;
    const hem = end - 13 - scallop;
    const cloth = smoothstep(-1.2, 1.2, hem);
    const round = Math.sin(fold * Math.PI) ** 0.75;
    const crease = 0.2 * bead(fold - 0.5, 0.13);
    const lap = 0.66 + 0.24 * (1 - Math.floor(folds) / 4);
    out.high = mix(0.12, (0.08 + 0.86 * round - crease) * lap, cloth);
    // (the hem's own turned edge)
    out.high += 0.16 * bead(hem - 3.4, 2.4);
  },
  // --- the Marshal's shield: a blade down through a ring and a crescent, a star over it, between two sprays ---
  device(x, y, w, h, out) {
    if (!framed(x, y, w, h, out)) return;
    const across = x - w / 2;
    const middle = h * 0.52;
    const up = y - middle;
    const [half, low] = [w * 0.34, up + h * 0.05];
    const taper = low > 0 ? half : half * Math.sqrt(Math.max(0, 1 - (low / (h * 0.27)) ** 2));
    const shield = Math.max(Math.abs(across) - taper, up - h * 0.24, -low - h * 0.27);
    out.gilt = 0;
    out.high = 0.12;
    // the sprays under and over it
    for (const end of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const root = up - end * h * (end < 0 ? 0.36 : 0.335);
        const turn = end * (0.16 + k * 0.34);
        const side = Math.abs(across) - 6;
        const [ax, ay] = [side * Math.cos(turn) + root * Math.sin(turn), -side * Math.sin(turn) + root * Math.cos(turn)];
        const long = w * (0.4 - k * 0.055);
        const leaf = outOfLeaf(ax - long / 2, ay, long, h * 0.034);
        out.high = Math.max(out.high, inside(leaf, 1.6) * (0.5 + 0.12 * bead(ay, 1.6)));
      }
      const knot = bead(Math.hypot(across, up - end * h * (end < 0 ? 0.36 : 0.335)), 8);
      if (knot > 0) {
        out.high = 0.4 + 0.5 * knot;
        out.gilt = smoothstep(0.1, 0.5, knot);
      }
    }
    if (shield < 5) {
      const rim = bead(shield + 1, 5);
      out.high = Math.max(0.42, 0.42 + 0.4 * rim);
      out.gilt = smoothstep(0.55, 0.85, rim);
      if (shield < -9) {
        const [dx, dy] = [across, up - h * 0.03];
        const r = w * 0.17;
        const ring = bead(Math.hypot(dx, dy) - r, 3.8);
        const moon = Math.max(Math.hypot(dx, dy + r * 0.06) - r * 0.7, r * 0.52 - Math.hypot(dx, dy - r * 0.26));
        const blade = Math.max(Math.abs(dx) - 3.4 * clamp((dy + r * 1.75) / 14, 0, 1), dy - r * 1.05, -dy - r * 1.75);
        const guard = Math.max(Math.abs(dx) - r * 0.44, Math.abs(dy - r * 1.05) - 2.6);
        const star = outOfStar(dx, dy - r * 1.32, r * 0.34, 4, 0.34);
        const charge = Math.max(ring, inside(moon, 1.5) * 0.8, inside(blade, 1.2), inside(guard, 1.2), inside(star, 1.5));
        out.high = Math.max(out.high, 0.44 + 0.42 * charge);
        out.gilt = Math.max(out.gilt, smoothstep(0.35, 0.8, charge));
      }
    }
  },
  // --- a diaper: lozenges, a flower in each (it runs on both ways) ---
  lozenge(x, y, w, h, out) {
    const step = w / 4;
    const [a, b] = [(x / w + y / h) * 4, (x / w - y / h) * 4];
    const edge = Math.min(Math.abs(fract(a) - 0.5), Math.abs(fract(b) - 0.5));
    const line = bead((0.5 - Math.max(Math.abs(fract(a) - 0.5), Math.abs(fract(b) - 0.5))) * step, 3);
    out.high = 0.1 + 0.25 * smoothstep(0, 0.2, 0.5 - edge) + 0.4 * line;
    out.gilt = smoothstep(0.3, 0.8, line);
    const [ca, cb] = [Math.floor(a) + 0.5, Math.floor(b) + 0.5];
    const [fx, fy] = [x - ((ca + cb) / 8) * w, y - ((ca - cb) / 8) * h];
    const flower = outOfLobes(fx, fy, step * 0.26, 4, 0, 0.42);
    const petal = inside(flower, 1.5) * (0.72 - Math.hypot(fx, fy) * 0.012);
    if (petal > out.high) out.high = petal;
    const heart = bead(Math.hypot(fx, fy), 3.6);
    if (heart > 0) {
      out.high = 0.6 + 0.35 * heart;
      out.gilt = 1;
    }
  },
  // --- a flower of eight petals in a ring ---
  rosette(x, y, w, h, out) {
    const [dx, dy] = [x - w / 2, y - h / 2];
    const far = Math.hypot(dx, dy);
    const ring = bead(far - w * 0.43, 5);
    out.high = far > w * 0.43 ? 0.5 : 0.1;
    out.high = Math.max(out.high, 0.4 + 0.42 * ring);
    out.gilt = smoothstep(0.6, 0.9, ring);
    for (const [r, turn, lift] of [[w * 0.37, TAU / 16, 0], [w * 0.29, 0, 0.18]] as const) {
      const petals = outOfLobes(dx, dy, r, 8, turn, 0.3);
      const angle = fract(((Math.atan2(dy, dx + 1e-6) - turn) / TAU) * 8 + 0.5) - 0.5;
      const petal = inside(petals, 1.6) * (0.12 + lift + 0.5 * Math.cos(angle * Math.PI) - 0.12 * bead(angle, 0.06));
      out.high = Math.max(out.high, petal);
    }
    const heart = bead(far, w * 0.095);
    if (heart > 0) {
      out.high = 0.62 + 0.38 * heart;
      out.gilt = 1;
    }
  },
  // --- a star of eight in a ring, its points faceted ---
  star(x, y, w, h, out) {
    const [dx, dy] = [x - w / 2, y - h / 2];
    const far = Math.hypot(dx, dy);
    const ring = bead(far - w * 0.43, 5);
    out.high = far > w * 0.43 ? 0.5 : 0.12;
    out.high = Math.max(out.high, 0.4 + 0.42 * ring);
    out.gilt = smoothstep(0.6, 0.9, ring);
    const points = outOfStar(dx, dy, w * 0.37, 8, 0.52);
    const part = Math.abs(fract((Math.atan2(dx, dy + 1e-6) / TAU) * 8 + 0.5) - 0.5) * 2;
    const facet = inside(points, 1.2) * (0.92 - 0.4 * part - far * 0.0022);
    if (facet > out.high) {
      out.high = facet;
      out.gilt = Math.max(out.gilt, inside(points, 1.2));
    }
  },
  pearls(x, y, w, h, out) {
    const step = w / RUNNING.pearls!;
    const across = x - (Math.floor(x / step) + 0.5) * step;
    const pearl = bead(Math.hypot(across, y - h / 2), step * 0.44);
    out.high = 0.14 + 0.7 * pearl;
    out.gilt = smoothstep(0.1, 0.5, pearl);
    if (Math.abs(y - h / 2) > h * 0.36) out.high = 0.5;
  },
};
/** the ones whose grain runs along their length, not up them */
const LAID = new Set<Carved>(['vine', 'braid', 'arcade', 'palmette', 'pearls']);

/** The sheet's sampler, one a worker's job. */
export function carvingSurface(): (u: number, v: number, out: PBRSample) => void {
  const upright = [latticeNoise(300, 9, 611), latticeNoise(90, 5, 613)];
  const laid = [latticeNoise(18, 220, 617), latticeNoise(10, 66, 619)];
  const places = Object.entries(CARVED) as [Carved, readonly [number, number, number, number]][];
  const relief: Relief = { high: 0, gilt: 0 };
  let last = places[0];
  return (u, v, out) => {
    const [x, y] = [u * CARVING.wide, v * CARVING.tall];
    const holds = ([, [left, top, w, h]]: typeof last): boolean => x >= left && x < left + w && y >= top && y < top + h;
    if (!holds(last)) last = places.find(holds) ?? places[0];
    const [name, [left, top, w, h]] = last;
    CARVERS[name](x - left + 0.5, h - (y - top) - 0.5, w, h, relief);
    const [fine, broad] = LAID.has(name) ? laid : upright;
    const grain = 0.6 * fine(u, v) + 0.4 * broad(u, v);
    const high = clamp(relief.high, 0, 1);
    const late = smoothstep(0.42, 0.8, grain);
    // (what's cut deep is dark with what no cloth has reached, and what stands highest is worn a little pale)
    const deep = 0.34 + 0.66 * smoothstep(0, 0.52, high) + 0.14 * smoothstep(0.6, 1, high);
    const gilt = relief.gilt * (0.86 + 0.14 * smoothstep(0.2, 0.6, grain));
    const tone = (channel: 0 | 1 | 2): number =>
      mix(mix(WALNUT[channel], WALNUT_LATE[channel], late) * deep, GILT[channel] * (0.55 + 0.45 * smoothstep(0.2, 0.8, high)), gilt);
    out.r = tone(0);
    out.g = tone(1);
    out.b = tone(2);
    out.h = high - 0.03 * late * (1 - gilt);
    out.rough = mix(0.55 + 0.12 * late + 0.2 * (1 - smoothstep(0, 0.4, high)), 0.36, gilt);
  };
}

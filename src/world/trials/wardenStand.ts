// The Wardens over the ground: the hooded figures carved into the cavern's far wall (`wardenStatue.ts`), at a man's
// size and more, standing on a moulded pedestal of the order's stone either side of the way down, so who waits below
// is told above it; and one thrown down, his feet still on his pedestal and the rest of him lying in the grass on his
// back. The same carving at another scale: his folds, his hood's dark and his sword are the giants' own.
import { floats, type Geometry } from '../../engine/api/index.ts';
import { weatheredBoulder } from './boulders';
import { aged, baseLines, capitalLines, emblem, joinStone, moulded, thinned } from './orderStone';
import { WARDEN_POSES, wardenParts } from './wardenStatue';

/** the carving's own foot, over its plinth (its units: some 34 to his hood's peak) */
const FOOT = 4;
/** how much larger his eyes are drawn than the giants' */
const EYES = 1.9;
/** the finest his carving is kept, at his size (m) */
const FINE = 0.02;
/** the pedestal under him: its die's side, its whole height, its base's and its cap's heights (m) */
export const PEDESTAL_STONE = { side: 0.86, high: 0.62, base: 0.2, cap: 0.13 } as const;

/** A part of him as the order's stone is: unindexed, its folds' shades kept as shares. */
function carved(g: Geometry, scale: number, seed: number, tone: number): Geometry {
  if (!g.attributes.normal) g.computeVertexNormals();
  const flat = g.index ? g.toNonIndexed() : g, count = flat.attributes.position.count;
  if (!flat.attributes.color) flat.setAttribute('color', floats(new Float32Array(count * 3).fill(1), 3));
  // (the giants' shades run from a tenth to over twice the stone: drawn in, as the sun does that work up here)
  const c = flat.attributes.color;
  for (let i = 0; i < count; i++) {
    const k = 0.34 + 0.62 * Math.min(1.35, c.getX(i));
    c.setXYZ(i, k, k, k);
  }
  flat.translate(0, -FOOT, 0).scale(scale, scale, scale);
  return aged(thinned(flat, FINE), { seed, tone, moss: 0.35, foot: 0.25 });
}

/** Warden `k` (0 whole, 1 bowed over his broken blade) at `scale` of the carving, his feet at 0, facing +z; his eyes
 *  apart, for a glow. */
export function standingWarden(k: number, scale: number, seed: number, tone = 1): { stone: Geometry; eyes: Geometry } {
  const { parts, dark, eyes } = wardenParts(seed, WARDEN_POSES[k], k === 1), stone: Geometry[] = [];
  for (const [name, list] of Object.entries(parts)) {
    if (name === 'plinth' || name === 'plinth runes') continue;
    for (const g of list) stone.push(carved(g, scale, seed, tone));
  }
  const inside = carved(dark, scale, seed, 1);
  inside.setAttribute('color', floats(new Float32Array(inside.attributes.position.count * 3).fill(0.05), 3));
  stone.push(inside);
  const lit = eyes.index ? eyes.toNonIndexed() : eyes;
  // (each half again and more about its own middle: at a man's size the giants' slits of light are a pixel from the court)
  const p = lit.attributes.position;
  for (const side of [-1, 1]) {
    const own = Array.from({ length: p.count }, (_, i) => i).filter((i) => Math.sign(p.getX(i)) === side), n = own.length || 1;
    const mid = [0, 1, 2].map((c) => own.reduce((sum, i) => sum + p.array[i * 3 + c], 0) / n);
    for (const i of own) p.setXYZ(i, mid[0] + (p.getX(i) - mid[0]) * EYES, mid[1] + (p.getY(i) - mid[1]) * EYES, mid[2] + (p.getZ(i) - mid[2]) * EYES + 0.05);
  }
  lit.translate(0, -FOOT, 0).scale(scale, scale, scale);
  for (const name of Object.keys(lit.attributes)) if (name !== 'position') lit.deleteAttribute(name);
  lit.setAttribute('color', floats(new Float32Array(lit.attributes.position.count * 3).fill(1), 3));
  return { stone: joinStone(stone), eyes: lit };
}

/** The triangles of `g` (unindexed) on one side of the height `at(x, z)`, those across it cut to it. */
function halfOf(g: Geometry, at: (x: number, z: number) => number, under: boolean): Geometry {
  const names = Object.keys(g.attributes), sizes = names.map((n) => g.attributes[n].itemSize);
  const out: number[][] = names.map(() => []), p = g.attributes.position;
  type Corner = number[][];
  const over = (c: Corner): number => (c[names.indexOf('position')][1] - at(c[names.indexOf('position')][0], c[names.indexOf('position')][2])) * (under ? 1 : -1);
  for (let t = 0; t < p.count; t += 3) {
    const poly: Corner[] = [0, 1, 2].map((k) => names.map((n, a) => Array.from({ length: sizes[a] }, (_, i) => g.attributes[n].array[(t + k) * sizes[a] + i])));
    const kept: Corner[] = [];
    for (let i = 0; i < 3; i++) {
      const a = poly[i], b = poly[(i + 1) % 3], oa = over(a), ob = over(b);
      if (oa <= 0) kept.push(a);
      if ((oa < 0) !== (ob < 0) && oa !== ob) {
        const f = oa / (oa - ob);
        kept.push(a.map((v, n) => v.map((x, i2) => x + (b[n][i2] - x) * f)));
      }
    }
    for (let i = 2; i < kept.length; i++) {
      for (const c of [kept[0], kept[i - 1], kept[i]]) c.forEach((v, n) => out[n].push(...v));
    }
  }
  const half = g.clone();
  names.forEach((n, a) => half.setAttribute(n, floats(new Float32Array(out[a]), sizes[a])));
  return half;
}

/** A Warden broken across at `height` m over his feet: what stands of him, and what lies on its back (its break at
 *  z 0, his hood toward -z, his face up, his back on the ground at 0), and his eyes there. */
export function brokenWarden(scale: number, height: number, seed: number, tone = 1, pose = 0): { feet: Geometry; fallen: Geometry; eyes: Geometry } {
  const { stone, eyes } = standingWarden(pose, scale, seed, tone);
  const line = (x: number, z: number): number => height + 0.22 * x - 0.16 * z + 0.03 * Math.sin(x * 23) + 0.025 * Math.cos(z * 31 + x * 9);
  const core = (k: number): Geometry => {
    // (the break's rough heart, filling the folds' hollow)
    const g = weatheredBoulder(seed + k, 0.36 * (scale / 0.09), k, 3, 3);
    g.deleteAttribute('color');
    if (!g.attributes.normal) g.computeVertexNormals();
    return aged(g, { seed: seed + k, tone: tone * 1.12, moss: 0.1, foot: 0.01 }).scale(1.05, 0.55, 0.86);
  };
  const feet = joinStone([halfOf(stone, line, true), core(1).translate(0, height - 0.19, 0)]);
  const fallen = joinStone([halfOf(stone, line, false), core(2).translate(0, height + 0.02, 0)])
    .translate(0, -height, 0).rotateX(-Math.PI / 2);
  fallen.computeBoundingBox();
  // (his back sunk a little in the ground he fell on)
  const sunk = -fallen.boundingBox!.min.y - 0.07;
  return { feet, fallen: fallen.translate(0, sunk, 0), eyes: eyes.translate(0, -height, 0).rotateX(-Math.PI / 2).translate(0, sunk, 0) };
}

/** A pedestal of the order's: a moulded base, a square die with its emblem on its +z face, a moulded cap, `k` times
 *  `PEDESTAL_STONE`, its foot at 0. */
export function pedestal(seed: number, k = 1, tone = 1): Geometry {
  const { side, high, base, cap } = PEDESTAL_STONE, s = side * k, die = (high - base - cap) * k;
  return joinStone([
    moulded(s, s, baseLines(base * k, 0.1 * k), { seed, tone, moss: 0.9 }),
    moulded(s, s, [[0, 0, 0.8], [0, die * 0.35], [0, die * 0.7], [0, die, 0.7]], { seed: seed + 1, tone, moss: 0.3, foot: 0.05 }, 0.5)
      .translate(0, base * k, 0),
    emblem(0.085 * k, tone).translate(0, (base + (high - base - cap) / 2) * k, s / 2 - 0.004),
    moulded(s, s, capitalLines(cap * k, 0.07 * k), { seed: seed + 2, tone, moss: 0.7, foot: 0.01 }).translate(0, (high - cap) * k, 0),
  ]);
}

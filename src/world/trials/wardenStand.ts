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

/** The triangles of `g` (unindexed) on one side of the height `at(x, z)`, those across it cut to it. Fast-paths
 *  triangles wholly on one side without per-triangle array allocations (145 ms -> ~2 ms at boot). */
function halfOf(g: Geometry, at: (x: number, z: number) => number, under: boolean): Geometry {
  const names = Object.keys(g.attributes);
  const arrays = names.map((n) => g.attributes[n].array);
  const sizes = names.map((n) => g.attributes[n].itemSize);
  const out: number[][] = names.map(() => []);
  const p = g.attributes.position, pArr = p.array;
  const sign = under ? 1 : -1;
  const emit = (v: number): void => {
    for (let a = 0; a < names.length; a++) {
      const sz = sizes[a], arr = arrays[a], dst = out[a], base = v * sz;
      for (let i = 0; i < sz; i++) dst.push(arr[base + i]);
    }
  };
  const emitLerp = (va: number, vb: number, f: number): void => {
    for (let a = 0; a < names.length; a++) {
      const sz = sizes[a], arr = arrays[a], dst = out[a], ba = va * sz, bb = vb * sz;
      for (let i = 0; i < sz; i++) {
        const x = arr[ba + i];
        dst.push(x + (arr[bb + i] - x) * f);
      }
    }
  };
  // Kept polygon corners for a straddling triangle (at most 4 corners): either an original vertex (`f === 0`) or a
  // linear blend from `va` to `vb` by `f`.
  const kVa = [0, 0, 0, 0], kVb = [0, 0, 0, 0], kF = [0, 0, 0, 0];
  const triO = [0, 0, 0];
  for (let t = 0; t < p.count; t += 3) {
    const o0 = (pArr[t * 3 + 1] - at(pArr[t * 3], pArr[t * 3 + 2])) * sign;
    const o1 = (pArr[(t + 1) * 3 + 1] - at(pArr[(t + 1) * 3], pArr[(t + 1) * 3 + 2])) * sign;
    const o2 = (pArr[(t + 2) * 3 + 1] - at(pArr[(t + 2) * 3], pArr[(t + 2) * 3 + 2])) * sign;
    if (o0 <= 0 && o1 <= 0 && o2 <= 0) {
      emit(t); emit(t + 1); emit(t + 2);
      continue;
    }
    if (o0 > 0 && o1 > 0 && o2 > 0) continue;
    triO[0] = o0; triO[1] = o1; triO[2] = o2;
    let kept = 0;
    for (let i = 0; i < 3; i++) {
      const j = i === 2 ? 0 : i + 1;
      const oa = triO[i], ob = triO[j];
      const va = t + i, vb = t + j;
      if (oa <= 0) { kVa[kept] = va; kVb[kept] = va; kF[kept] = 0; kept++; }
      if ((oa < 0) !== (ob < 0) && oa !== ob) {
        kVa[kept] = va; kVb[kept] = vb; kF[kept] = oa / (oa - ob); kept++;
      }
    }
    for (let i = 2; i < kept; i++) {
      for (const idx of [0, i - 1, i]) {
        if (kF[idx] === 0) emit(kVa[idx]);
        else emitLerp(kVa[idx], kVb[idx], kF[idx]);
      }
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

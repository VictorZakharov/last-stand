// Old cut stone as the ruins behind the hall have it (world/places/ruins.ts, world/trials/stair.ts): a mason's block
// left out in the weather for centuries, weathered in its vertices as all the order's stone is (`aged`, orderStone.ts:
// shares of its material's colour, where dressed.ts, the chamber's, paints its own grey). Its edges rounded and worn back, chipped where it was
// knocked, a corner broken off now and then, its faces dented, and a long block now and then cracked clean through,
// its two halves a finger apart and a little askew (Kenneth's round 16: "Blocks/ruins too blocky, more detail, look
// like perfect bricks, have some dents, cracks etc"; they were plain boxes).
import { type Geometry, mergeVertices, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { mulberry } from '../../util';
import { creased } from './boulders';
import { aged, soup } from './orderStone';

/** a face's division: a row every so many metres, between these counts (coarser than the chamber's dressed stone:
 *  the ruins have some 200 blocks) */
const ROW = { every: 0.15, least: 1, most: 7 };
/** the edges: their rounding (m at the most), how far in their wear reaches (m), and the crease between faces */
const EDGE = { round: 0.02, reach: 0.075, crease: 0.5 };
/** the wear along an edge, and what a knock takes off it at the most (m): at 7 cm over a 12 cm reach every block read
 *  as a cushion */
const WEAR = { all: 0.005, knock: 0.055 } as const;
/** the dents in its faces: how many at the most, their reach and depth (m, least and most) */
const DENT = { most: 4, reach: [0.05, 0.14], deep: [0.006, 0.022] } as const;
/** a corner broken off: how often, and how far in along its edges at the most (m) */
const BROKEN = { share: 0.45, most: 0.14 };
/** a long block cracked through: how often, the least length that cracks (m), the gap (m) and how askew (rad) */
const CRACKED = { share: 0.3, from: 0.6, gap: 0.018, askew: 0.03 };

/** A face dressed flat for an inscription (a rune): its rectangle on the +z face, about the face's middle (m), kept
 *  flat out to `PANEL.flat` past it and eased into the worn face over `PANEL.ease`; a block with one is cut finer
 *  (`PANEL.row`), is never cracked through and breaks no corner of that face. */
export interface WornOptions {
  /** the dressed panel's width and height on the +z face */
  panel?: { w: number; h: number };
  /** each point placed after it's worn, before it's creased (a voussoir tapered round its ring) */
  lay?: (v: Vec3) => void;
  /** never cracked through: a stone held up by its neighbours, whose halves would fall */
  whole?: boolean;
  /** its tone, a share of the stone's colour, and how mossy it is (0 to 1) */
  tone?: number;
  moss?: number;
  /** how worn it is (1 a block left lying; less, one still in its place) */
  wear?: number;
  /** how round its edges are (m; `EDGE.round` otherwise): a pier's drums out in the weather */
  round?: number;
  /** how much of a dressed panel's border the weather has taken (0 none, 1 most of it) */
  lost?: number;
}
/** a dressed panel's flat margin past its rectangle, the ease into the worn face, and the finer rows (m: a triangle
 *  of the face must lie flat whole under the rune, so the flat margin is wider than a row) */
const PANEL = { flat: 0.1, ease: 0.06, row: 0.09, most: 10 };
/** the raised border carved round a dressed panel: how far off the panel it runs, how wide and how proud it is (m) */
const BORDER = { off: 0.026, wide: 0.034, proud: 0.013 } as const;

/** How near a point is to a face, by how far in from it (1 on it, 0 past `EDGE.reach`). */
const nearFace = (half: number, at: number): number => 1 - Math.min(1, (half - Math.abs(at)) / EDGE.reach);

/** An old block `w` by `h` by `d` (m) about its middle, from `seed`, its UVs `texel` a metre (as `boxWithUV`'s),
 *  unindexed, creased where its faces meet; one long enough cracked through now and then. */
export function wornBox(w: number, h: number, d: number, seed: number, texel = 0.5, opts: WornOptions = {}): Geometry {
  const rng = mulberry(seed * 7919 + 13);
  const long = Math.max(w, d);
  if (!opts.panel && !opts.lay && !opts.whole && long >= CRACKED.from && Math.min(w, d) > 0.2 && h > 0.15 && rng() < CRACKED.share) {
    // (cracked across its length, the crack wandering a little from its middle, its halves drawn apart)
    const alongX = w >= d, cut = long * (0.35 + rng() * 0.3), gap = CRACKED.gap;
    const a = cut - gap / 2, b = long - cut - gap / 2;
    const one = block(alongX ? a : w, h, alongX ? d : a, seed * 2 + 1, texel, opts);
    const two = block(alongX ? b : w, h, alongX ? d : b, seed * 2 + 2, texel, opts);
    const at = (size: number, from: number): number => -long / 2 + from + size / 2;
    if (alongX) {
      one.translate(at(a, 0), 0, 0);
      two.rotateY((rng() - 0.5) * CRACKED.askew).rotateZ((rng() - 0.5) * CRACKED.askew).translate(at(b, cut + gap / 2), -0.004, 0);
    } else {
      one.translate(0, 0, at(a, 0));
      two.rotateY((rng() - 0.5) * CRACKED.askew).rotateX((rng() - 0.5) * CRACKED.askew).translate(0, -0.004, at(b, cut + gap / 2));
    }
    return mergeGeometries([one, two]);
  }
  return block(w, h, d, seed, texel, opts);
}

/** How much of a worn face's wear is kept at (x, y) on a +z face dressed with `panel` (0 on the panel and its flat
 *  margin, eased up to 1 past it). */
function wearKept(panel: { w: number; h: number }, x: number, y: number): number {
  const out = Math.max(Math.abs(x) - panel.w / 2, Math.abs(y) - panel.h / 2, 0) - PANEL.flat;
  const t = Math.max(0, Math.min(1, out / PANEL.ease));
  return t * t * (3 - 2 * t);
}

/** One block, whole: rounded, worn, chipped, dented and maybe a corner broken off. */
function block(w: number, h: number, d: number, seed: number, texel: number, opts: WornOptions = {}): Geometry {
  const rng = mulberry(seed * 104729 + 7);
  const panel = opts.panel;
  // (finer across a dressed panel's face alone, not through its depth)
  const rows = (size: number, fine: boolean): number =>
    Math.max(ROW.least, Math.min(fine ? PANEL.most : ROW.most, Math.round(size / (fine ? PANEL.row : ROW.every))));
  let g = shapes.box(w, h, d, rows(w, !!panel), rows(h, !!panel), rows(d, false));
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g);
  const half = [w / 2, h / 2, d / 2], round = Math.min(opts.round ?? EDGE.round, w * 0.12, h * 0.12, d * 0.12);
  const inner = half.map((v) => v - round);
  // (its dents: each on a face, at a spot on it, its reach and depth)
  const dents: { axis: number; sign: number; at: Vec3; reach: number; deep: number }[] = [];
  for (let k = Math.floor(rng() * (DENT.most + 1)); k > 0; k--) {
    const axis = Math.floor(rng() * 3), sign = rng() < 0.5 ? -1 : 1, at = new Vec3();
    at.set((rng() - 0.5) * w, (rng() - 0.5) * h, (rng() - 0.5) * d);
    at.setComponent(axis, sign * half[axis]);
    dents.push({ axis, sign, at, reach: DENT.reach[0] + rng() * (DENT.reach[1] - DENT.reach[0]),
      deep: DENT.deep[0] + rng() * (DENT.deep[1] - DENT.deep[0]) });
  }
  // (a corner broken off: the plane cutting it, by its normal out through the corner and how far in it stands)
  const corner = rng() < BROKEN.share ? new Vec3(rng() < 0.5 ? -1 : 1, rng() < 0.6 ? 1 : -1, rng() < 0.5 ? -1 : 1) : null;
  // (a dressed face breaks none of its corners: the corner off its back instead)
  if (corner && panel) corner.z = -1;
  const into = BROKEN.most * (0.4 + rng() * 0.6) * (opts.wear ?? 1);
  const cornerAt = corner ? corner.clone().multiply(new Vec3(half[0], half[1], half[2])) : null;
  const cutN = corner ? corner.clone().multiply(new Vec3(1 + rng() * 0.6, 1 + rng() * 0.6, 1 + rng() * 0.6)).normalize() : null;
  const p = g.attributes.position, v = new Vec3(), out = new Vec3(), s = seed * 0.71;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // (its edges rounded: the point laid onto a rounded box)
    const qx = Math.max(-inner[0], Math.min(inner[0], v.x)), qy = Math.max(-inner[1], Math.min(inner[1], v.y));
    const qz = Math.max(-inner[2], Math.min(inner[2], v.z));
    out.set(v.x - qx, v.y - qy, v.z - qz);
    const len = out.length();
    if (len > 1e-6) v.set(qx, qy, qz).addScaledVector(out, round / len);
    // (worn back along its edges and chipped where it was knocked, deepest at a corner; grained all over)
    const fx = nearFace(half[0], v.x), fy = nearFace(half[1], v.y), fz = nearFace(half[2], v.z);
    const edge = Math.min(1, fx * fy + fy * fz + fz * fx);
    const chip = Math.max(0, valueNoise3(v.x * 4.4 + s, v.y * 4.4, v.z * 4.4, seed) - 0.5) * 2.4;
    const lump = valueNoise3(v.x * 2.2 + s, v.y * 2.2, v.z * 2.2, seed + 3) - 0.5;
    let push = (edge * (WEAR.all + WEAR.knock * chip) + 0.005 * lump) * (opts.wear ?? 1);
    // (its dents, each a soft pit in its face)
    for (const dent of dents) {
      const off = Math.hypot(v.x - dent.at.x, v.y - dent.at.y, v.z - dent.at.z) / dent.reach;
      if (off < 1) push += dent.deep * (opts.wear ?? 1) * (1 - off * off) ** 2 * (Math.sign(v.getComponent(dent.axis)) === dent.sign ? 1 : 0);
    }
    // (a dressed face kept flat under its panel: its wear eased out of it)
    if (panel && v.z > half[2] - 1e-4) push *= wearKept(panel, v.x, v.y);
    out.set(Math.sign(v.x) * fx, Math.sign(v.y) * fy, Math.sign(v.z) * fz);
    if (out.lengthSq() < 1e-6) out.set(Math.sign(v.x) * 0.3, Math.sign(v.y), Math.sign(v.z) * 0.3);
    v.addScaledVector(out.normalize(), -push);
    // (the corner broken off: what stands past its plane laid back onto it, roughened)
    if (cornerAt && cutN) {
      const past = out.subVectors(v, cornerAt).dot(cutN) + into;
      if (past > 0) v.addScaledVector(cutN, -past + 0.008 * (valueNoise3(v.x * 9, v.y * 9, v.z * 9, seed + 5) - 0.5));
    }
    opts.lay?.(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  const flat = aged(creased(g, EDGE.crease), { seed, tone: opts.tone, moss: opts.moss ?? 0.55, foot: 0.02 }, texel);
  return panel ? mergeGeometries([flat, raisedBorder(panel, d / 2, opts.tone ?? 1, opts.lost, seed)]) : flat;
}

/** how many lengths each side of a worn border is cut in, so the weather takes it a hand at a time */
const LENGTHS = 5;

/** The raised border round a dressed panel on the face at z `face`: four mitred bars, each up, over and down; `lost`
 *  of it weathered away in places (0 whole), by `seed`. */
export function raisedBorder(panel: { w: number; h: number }, face: number, tone: number, lost = 0, seed = 0): Geometry {
  const pos: number[] = [], colour: number[] = [], corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  // (from the outside in: how far off the panel, how proud, its shade; the last line dark, the panel's sunk edge)
  const lines = [[BORDER.off + BORDER.wide, 0, 0.7], [BORDER.off + BORDER.wide * 0.7, 1, 1.12], [BORDER.off + BORDER.wide * 0.3, 1, 1.05],
    [BORDER.off, 0.12, 0.5], [BORDER.off - 0.012, 0.09, 0.72]] as const;
  const cuts = lost ? LENGTHS : 1;
  /** how much of the border still stands `k` sides and lengths round it */
  const kept = (k: number): number => {
    if (!lost) return 1;
    const n = valueNoise3((k % (4 * cuts)) * 0.61 + seed * 0.37, 0.5, seed * 0.13, 97);
    return Math.max(0.03, Math.min(1, (n - 0.62 * lost) * 5 + 0.2));
  };
  const at = (line: number, k: number): void => {
    const [out, up, shade] = lines[line], side = Math.floor(k / cuts), t = (k % cuts) / cuts, stands = kept(k);
    const [u0, v0] = corners[side % 4], [u1, v1] = corners[(side + 1) % 4], u = u0 + (u1 - u0) * t, v = v0 + (v1 - v0) * t;
    pos.push(u * (panel.w / 2 + out), v * (panel.h / 2 + out), face + up * BORDER.proud * stands + (lost ? 0.0006 : 0));
    const k2 = (1 + (shade - 1) * stands) * tone;
    colour.push(k2, k2, k2);
  };
  for (let l = 0; l + 1 < lines.length; l++) {
    for (let k = 0; k < 4 * cuts; k++) for (const [line, c] of [[l, k], [l, k + 1], [l + 1, k], [l + 1, k], [l, k + 1], [l + 1, k + 1]]) at(line, c);
  }
  return soup(pos, colour);
}

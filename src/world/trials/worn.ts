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
  const hx = w * 0.5, hy = h * 0.5, hz = d * 0.5;
  const round = Math.min(opts.round ?? EDGE.round, w * 0.12, h * 0.12, d * 0.12);
  const ix = hx - round, iy = hy - round, iz = hz - round;
  const wear = opts.wear ?? 1;
  // (its dents: each on a face, at a spot on it, its reach and depth)
  const dentCount = Math.floor(rng() * (DENT.most + 1));
  const dAxis = new Int8Array(dentCount), dSign = new Int8Array(dentCount);
  const dX = new Float64Array(dentCount), dY = new Float64Array(dentCount), dZ = new Float64Array(dentCount);
  const dInvReach = new Float64Array(dentCount), dDeep = new Float64Array(dentCount);
  for (let k = 0; k < dentCount; k++) {
    const axis = Math.floor(rng() * 3), sign = rng() < 0.5 ? -1 : 1;
    let ax = (rng() - 0.5) * w, ay = (rng() - 0.5) * h, az = (rng() - 0.5) * d;
    if (axis === 0) ax = sign * hx; else if (axis === 1) ay = sign * hy; else az = sign * hz;
    dAxis[k] = axis; dSign[k] = sign;
    dX[k] = ax; dY[k] = ay; dZ[k] = az;
    dInvReach[k] = 1 / (DENT.reach[0] + rng() * (DENT.reach[1] - DENT.reach[0]));
    dDeep[k] = (DENT.deep[0] + rng() * (DENT.deep[1] - DENT.deep[0])) * wear;
  }
  // (a corner broken off: the plane cutting it, by its normal out through the corner and how far in it stands)
  const hasCorner = rng() < BROKEN.share;
  let cx = 0, cy = 0, cz = 0;
  if (hasCorner) {
    cx = rng() < 0.5 ? -1 : 1;
    cy = rng() < 0.6 ? 1 : -1;
    cz = rng() < 0.5 ? -1 : 1;
    if (panel) cz = -1;
  }
  const into = BROKEN.most * (0.4 + rng() * 0.6) * wear;
  let catX = 0, catY = 0, catZ = 0, cnx = 0, cny = 0, cnz = 0;
  if (hasCorner) {
    catX = cx * hx; catY = cy * hy; catZ = cz * hz;
    const rx = cx * (1 + rng() * 0.6), ry = cy * (1 + rng() * 0.6), rz = cz * (1 + rng() * 0.6);
    const invN = 1 / Math.sqrt(rx * rx + ry * ry + rz * rz);
    cnx = rx * invN; cny = ry * invN; cnz = rz * invN;
  }
  const p = g.attributes.position, pArr = p.array, pCount = p.count;
  const lay = opts.lay, v = lay ? new Vec3() : null;
  const s = seed * 0.71, invReach = 1 / EDGE.reach;
  for (let i = 0; i < pCount; i++) {
    const o = i * 3;
    let vx = pArr[o], vy = pArr[o + 1], vz = pArr[o + 2];
    // (its edges rounded: the point laid onto a rounded box)
    const qx = vx < -ix ? -ix : vx > ix ? ix : vx;
    const qy = vy < -iy ? -iy : vy > iy ? iy : vy;
    const qz = vz < -iz ? -iz : vz > iz ? iz : vz;
    const dx = vx - qx, dy = vy - qy, dz = vz - qz;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len > 1e-6) {
      const k = round / len;
      vx = qx + dx * k; vy = qy + dy * k; vz = qz + dz * k;
    }
    // (worn back along its edges and chipped where it was knocked, deepest at a corner; grained all over)
    const tx = (hx - Math.abs(vx)) * invReach; const fx = 1 - (tx < 1 ? tx : 1);
    const ty = (hy - Math.abs(vy)) * invReach; const fy = 1 - (ty < 1 ? ty : 1);
    const tz = (hz - Math.abs(vz)) * invReach; const fz = 1 - (tz < 1 ? tz : 1);
    const eSum = fx * fy + fy * fz + fz * fx;
    const edge = eSum < 1 ? eSum : 1;
    const nChip = valueNoise3(vx * 4.4 + s, vy * 4.4, vz * 4.4, seed) - 0.5;
    const chip = nChip > 0 ? nChip * 2.4 : 0;
    const lump = valueNoise3(vx * 2.2 + s, vy * 2.2, vz * 2.2, seed + 3) - 0.5;
    let push = (edge * (WEAR.all + WEAR.knock * chip) + 0.005 * lump) * wear;
    // (its dents, each a soft pit in its face)
    for (let k = 0; k < dentCount; k++) {
      const axis = dAxis[k];
      const coord = axis === 0 ? vx : axis === 1 ? vy : vz;
      if ((coord > 0 ? 1 : coord < 0 ? -1 : 0) !== dSign[k]) continue;
      const ddx = vx - dX[k], ddy = vy - dY[k], ddz = vz - dZ[k];
      const offSq = (ddx * ddx + ddy * ddy + ddz * ddz) * dInvReach[k] * dInvReach[k];
      if (offSq < 1) {
        const u = 1 - offSq;
        push += dDeep[k] * u * u;
      }
    }
    // (a dressed face kept flat under its panel: its wear eased out of it)
    if (panel && vz > hz - 1e-4) push *= wearKept(panel, vx, vy);
    const sx = vx > 0 ? 1 : vx < 0 ? -1 : 0;
    const sy = vy > 0 ? 1 : vy < 0 ? -1 : 0;
    const sz = vz > 0 ? 1 : vz < 0 ? -1 : 0;
    let ox = sx * fx, oy = sy * fy, oz = sz * fz;
    let oLenSq = ox * ox + oy * oy + oz * oz;
    if (oLenSq < 1e-6) {
      ox = sx * 0.3; oy = sy; oz = sz * 0.3;
      oLenSq = ox * ox + oy * oy + oz * oz;
    }
    if (oLenSq > 0) {
      const k = -push / Math.sqrt(oLenSq);
      vx += ox * k; vy += oy * k; vz += oz * k;
    }
    // (the corner broken off: what stands past its plane laid back onto it, roughened)
    if (hasCorner) {
      const past = (vx - catX) * cnx + (vy - catY) * cny + (vz - catZ) * cnz + into;
      if (past > 0) {
        const shift = -past + 0.008 * (valueNoise3(vx * 9, vy * 9, vz * 9, seed + 5) - 0.5);
        vx += cnx * shift; vy += cny * shift; vz += cnz * shift;
      }
    }
    if (lay && v) {
      v.set(vx, vy, vz);
      lay(v);
      vx = v.x; vy = v.y; vz = v.z;
    }
    pArr[o] = vx; pArr[o + 1] = vy; pArr[o + 2] = vz;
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

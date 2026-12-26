// Dressed stone for the chamber's old builders' work (the portal at the tunnel's mouth, the kerb round the island's
// floor, the tunnel's broken stair where he came down): a block cut square by a mason, its edges a little rounded and
// worn back by age, chipped where it was knocked, its faces grained; coloured in its vertices as the fallen rock is
// (`boulders.ts`): a cold grey, blotched, its worn edges paler, moss in patches on what faces up, its foot darker. So
// it merges into the one mesh with the rock in `M.stones`, its attributes the rock's (place, normal, colour, uv).
import { floats, Geometry, mergeVertices, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { boxUVs } from '../rockGeo';
import { creased } from './boulders';

/** the dressed stone's grey (linear): a little paler than the fallen rock's 0.24, as cut stone is against weathered
 *  rock (at 0.33 the portal read as clean plaster blocks under the chamber's light from above it) */
const GREY = 0.26;
/** how far in from a face its edge's wear reaches (m), the edge's rounding (m at the most), and the crease */
const EDGE = { reach: 0.14, round: 0.045, crease: 0.55 };
/** a face's division: a row every so many metres, between these counts */
const ROW = { every: 0.11, least: 2, most: 12 };

/** Where a block's point goes once cut: moved in place from about its middle to where it's laid (a voussoir's taper,
 *  a spandrel's face cut to the arch), before it's painted and its normals made. */
export type Lay = (v: Vec3) => void;

/** A dressed block `w` by `h` by `d` (m) about its middle, worn by `wear` (0 fresh from the mason, 1 old and knocked
 *  about), coloured by `tint` (times its grey), from `seed`, laid by `lay` (none: about its middle), its edges
 *  rounded by `edge` m at the most (`EDGE.round`). Use wider row spacing (m) on distant courses; pass `skipPaint` when
 *  the caller replaces vertex colours (e.g. `aged` in `ruinWall.ts`). */
export function dressedBlock(seed: number, w: number, h: number, d: number, wear = 0.5, tint = 1, lay?: Lay,
  edge: number = EDGE.round, spacing = ROW.every, skipPaint = false): Geometry {
  const rows = (long: number): number => Math.max(ROW.least, Math.min(ROW.most, Math.round(long / spacing)));
  let g = shapes.box(w, h, d, rows(w), rows(h), rows(d));
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g);
  const hx = w * 0.5, hy = h * 0.5, hz = d * 0.5;
  const round = Math.min(edge, w * 0.12, h * 0.12, d * 0.12);
  const ix = hx - round, iy = hy - round, iz = hz - round;
  const p = g.attributes.position, pArr = p.array, pCount = p.count;
  const v = lay ? new Vec3() : null;
  const s = seed * 0.53;
  const edgeOf = skipPaint ? null : new Float32Array(pCount);
  const up = skipPaint ? null : new Float32Array(pCount);
  const invReach = 1 / EDGE.reach;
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
    // (worn back along its edges, chipped where it was knocked: deeper where two faces meet, deepest at a corner)
    const tx = (hx - Math.abs(vx)) * invReach; const fx = 1 - (tx < 1 ? tx : 1);
    const ty = (hy - Math.abs(vy)) * invReach; const fy = 1 - (ty < 1 ? ty : 1);
    const tz = (hz - Math.abs(vz)) * invReach; const fz = 1 - (tz < 1 ? tz : 1);
    const eSum = fx * fy + fy * fz + fz * fx;
    const edgeW = eSum < 1 ? eSum : 1;
    const nChip = valueNoise3(vx * 4.2 + s, vy * 4.2, vz * 4.2, seed) - 0.48;
    const chip = nChip > 0 ? nChip * 2.2 : 0;
    const grain = valueNoise3(vx * 13 + s, vy * 13, vz * 13, seed + 1) - 0.5;
    const into = wear * edgeW * (0.012 + 0.07 * chip) + 0.004 * grain;
    const ox = (vx > 0 ? 1 : vx < 0 ? -1 : 0) * fx;
    const oy = (vy > 0 ? 1 : vy < 0 ? -1 : 0) * fy;
    const oz = (vz > 0 ? 1 : vz < 0 ? -1 : 0) * fz;
    const oLenSq = ox * ox + oy * oy + oz * oz;
    if (oLenSq > 1e-6) {
      const k = -into / Math.sqrt(oLenSq);
      vx += ox * k; vy += oy * k; vz += oz * k;
    }
    if (edgeOf) edgeOf[i] = edgeW * (0.4 + 0.6 * chip);
    if (up) up[i] = vy + hy;
    if (lay && v) {
      v.set(vx, vy, vz);
      lay(v);
      vx = v.x; vy = v.y; vz = v.z;
    }
    pArr[o] = vx; pArr[o + 1] = vy; pArr[o + 2] = vz;
  }
  if (!skipPaint) paintDressed(g, seed, h, wear, tint, edgeOf!, up!);
  const flat = creased(g, EDGE.crease);
  flat.setAttribute('uv', floats(new Float32Array(flat.attributes.position.count * 2), 2));
  boxUVs(flat);
  return flat;
}

/** A dressed block's colours: its grey blotched and specked, its worn edges paler, moss in patches on what faces up,
 *  water's streaks down its faces, its foot darker (`up`: each point's height over the block's foot as cut). */
function paintDressed(g: Geometry, seed: number, h: number, wear: number, tint: number, edgeOf: Float32Array,
  up: Float32Array): void {
  g.computeVertexNormals();
  const p = g.attributes.position, pArr = p.array, nArr = g.attributes.normal.array, pCount = p.count;
  const colour = new Float32Array(pCount * 3);
  const s = seed * 0.29;
  const footDiv = 1 / Math.max(0.2, h * 0.4);
  for (let i = 0; i < pCount; i++) {
    const o = i * 3;
    const x = pArr[o], y = pArr[o + 1], z = pArr[o + 2], faceUp = nArr[o + 1];
    const blotch = 0.78 + 0.4 * valueNoise3(x * 1.6 + s, y * 1.6, z * 1.6, 911);
    const speck = 0.9 + 0.2 * valueNoise3(x * 17 + s, y * 17, z * 17, 912);
    const st = valueNoise3(x * 5 + s, y * 0.5, z * 5, 913) - 0.58;
    const streak = st > 0 ? st * 1.6 * (1 - (faceUp > 0 ? faceUp : 0)) : 0;
    const upM = faceUp - 0.5;
    let moss = 0;
    if (upM > 0) {
      const mn = valueNoise3(x * 3.4 + s, y * 3.4, z * 3.4, 914) - 0.5;
      if (mn > 0) moss = upM * mn * 3 * wear;
    }
    const fRatio = up[i] * footDiv;
    const foot = 0.72 + 0.28 * (fRatio < 1 ? fRatio : 1);
    const k = GREY * tint * blotch * speck * (1 + 0.35 * edgeOf[i]) * (1 - 0.4 * streak) * foot;
    const m = moss < 1 ? moss : 1;
    colour[o] = k * (1 - 0.5 * m) + 0.035 * m;
    colour[o + 1] = k * (1 - 0.15 * m) + 0.08 * m;
    colour[o + 2] = k * (1.04 - 0.5 * m) + 0.03 * m;
  }
  g.setAttribute('color', floats(colour, 3));
  g.deleteAttribute('normal');
}

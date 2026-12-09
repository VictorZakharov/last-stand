// Dressed stone for the chamber's old builders' work (the portal at the tunnel's mouth, the kerb round the island's
// floor, the tunnel's broken stair where he came down): a block cut square by a mason, its edges a little rounded and
// worn back by age, chipped where it was knocked, its faces grained; coloured in its vertices as the fallen rock is
// (`boulders.ts`): a cold grey, blotched, its worn edges paler, moss in patches on what faces up, its foot darker. So
// it merges into the one mesh with the rock in `M.stones`, its attributes the rock's (place, normal, colour, uv).
import { floats, Geometry, mergeVertices, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { boxUVs } from '../props';
import { creased } from './boulders';

/** the dressed stone's grey (linear): a little paler than the fallen rock's 0.24, as cut stone is against weathered
 *  rock (at 0.33 the portal read as clean plaster blocks under the chamber's light from above it) */
const GREY = 0.26;
/** how far in from a face its edge's wear reaches (m), the edge's rounding (m at the most), and the crease */
const EDGE = { reach: 0.14, round: 0.045, crease: 0.55 };
/** a face's division: a row every so many metres, between these counts */
const ROW = { every: 0.11, least: 2, most: 12 };

/** How near a point is to a face, by how far in from it (1 on it, 0 past `EDGE.reach`). */
const nearFace = (half: number, at: number): number => 1 - Math.min(1, (half - Math.abs(at)) / EDGE.reach);

/** Where a block's point goes once cut: moved in place from about its middle to where it's laid (a voussoir's taper,
 *  a spandrel's face cut to the arch), before it's painted and its normals made. */
export type Lay = (v: Vec3) => void;

/** A dressed block `w` by `h` by `d` (m) about its middle, worn by `wear` (0 fresh from the mason, 1 old and knocked
 *  about), coloured by `tint` (times its grey), from `seed`, laid by `lay` (none: about its middle), its edges
 *  rounded by `edge` m at the most (`EDGE.round`): unindexed, creased where its faces meet. */
export function dressedBlock(seed: number, w: number, h: number, d: number, wear = 0.5, tint = 1, lay?: Lay,
  edge: number = EDGE.round): Geometry {
  const rows = (long: number): number => Math.max(ROW.least, Math.min(ROW.most, Math.round(long / ROW.every)));
  let g = shapes.box(w, h, d, rows(w), rows(h), rows(d));
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g);
  const half = [w / 2, h / 2, d / 2], round = Math.min(edge, w * 0.12, h * 0.12, d * 0.12);
  const inner = half.map((v) => v - round);
  const p = g.attributes.position, v = new Vec3(), out = new Vec3(), s = seed * 0.53;
  const edgeOf = new Float32Array(p.count), up = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // (its edges rounded: the point laid onto a rounded box)
    const qx = Math.max(-inner[0], Math.min(inner[0], v.x)), qy = Math.max(-inner[1], Math.min(inner[1], v.y));
    const qz = Math.max(-inner[2], Math.min(inner[2], v.z));
    out.set(v.x - qx, v.y - qy, v.z - qz);
    const len = out.length();
    if (len > 1e-6) v.set(qx, qy, qz).addScaledVector(out, round / len);
    // (worn back along its edges, chipped where it was knocked: deeper where two faces meet, deepest at a corner)
    const fx = nearFace(half[0], v.x), fy = nearFace(half[1], v.y), fz = nearFace(half[2], v.z);
    const edge = Math.min(1, fx * fy + fy * fz + fz * fx);
    const chip = Math.max(0, valueNoise3(v.x * 4.2 + s, v.y * 4.2, v.z * 4.2, seed) - 0.48) * 2.2;
    const grain = valueNoise3(v.x * 13 + s, v.y * 13, v.z * 13, seed + 1) - 0.5;
    const into = wear * edge * (0.012 + 0.07 * chip) + 0.004 * grain;
    out.set(Math.sign(v.x) * fx, Math.sign(v.y) * fy, Math.sign(v.z) * fz);
    if (out.lengthSq() > 1e-6) v.addScaledVector(out.normalize(), -into);
    edgeOf[i] = edge * (0.4 + 0.6 * chip);
    up[i] = v.y + half[1];
    lay?.(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  paintDressed(g, seed, h, wear, tint, edgeOf, up);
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
  const p = g.attributes.position, normal = g.attributes.normal, colour = new Float32Array(p.count * 3);
  const s = seed * 0.29;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), faceUp = normal.getY(i);
    const blotch = 0.78 + 0.4 * valueNoise3(x * 1.6 + s, y * 1.6, z * 1.6, 911);
    const speck = 0.9 + 0.2 * valueNoise3(x * 17 + s, y * 17, z * 17, 912);
    const streak = Math.max(0, valueNoise3(x * 5 + s, y * 0.5, z * 5, 913) - 0.58) * 1.6 * (1 - Math.max(0, faceUp));
    const moss = Math.max(0, faceUp - 0.5) * Math.max(0, valueNoise3(x * 3.4 + s, y * 3.4, z * 3.4, 914) - 0.5) * 3 * wear;
    const foot = 0.72 + 0.28 * Math.min(1, up[i] / Math.max(0.2, h * 0.4));
    const k = GREY * tint * blotch * speck * (1 + 0.35 * edgeOf[i]) * (1 - 0.4 * streak) * foot;
    const m = Math.min(1, moss);
    colour.set([k * (1 - 0.5 * m) + 0.035 * m, k * (1 - 0.15 * m) + 0.08 * m, k * (1.04 - 0.5 * m) + 0.03 * m], i * 3);
  }
  g.setAttribute('color', floats(colour, 3));
  g.deleteAttribute('normal');
}

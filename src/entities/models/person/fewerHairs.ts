// A grown hair again with fewer hairs, each as much wider: what he's drawn with from further off and what casts his hair's
// shadow. The module's own coarsest is a head's at arm's length on a slow device, 100,000 to 230,000 triangles: on a head
// 45 pixels tall that was 60 for each of its pixels. Runs in the grower's worker: no page, no engine.
//
// A hair is a strip of points in pairs, both at its middle, their normals its direction and their colours' fourth number half
// its width, one to either side (Bulwark's people/strips.rs; the look turns it to the eye); a lash is a tube of threes.
import { pieces } from './pieces';
import type { GrownPart, PartMesh } from './growing';

/** a hair is wider by the count it stands for to this: they lie over one another, and as wide as all it was a solid cap */
const WIDER = 0.8;
/** (a beard's and a brow's lie on skin that shows between them: as wide as all, or his moustache and his brows went thin; a
 *  brow's a little over, for what its skin hides of it) */
const FACE_WIDER = 1, BROWS_WIDE = 1.3;
/** how far off its line a hair may be drawn (m), for one of every one: a wider one is drawn from further off */
const BEND = 0.0025;
/** and a brow's: it lies along the bone of his brow a millimetre off his skin, and drawn straighter it went under */
const BROWS_BEND = 0.0001;
/** lashes: no wider for being fewer, so never fewer than one in so many, or his eyes paled */
const LASHES_MOST = 6;
/** the most tubes of a mesh that are the lines his lids meet his eyes in, one an eye, not lashes: each is kept, or one eye's
 *  outer corner went pale */
const LID_LINES = 4;
/** his brows keep so many times the share the rest does: a few hairs over bare skin, thinned as his hair is they were gone */
const BROWS_KEEP = 3;

/** Where each hair of `mesh` begins in its corners, and the end: its triangles share points with the one before, a next
 *  hair's none. */
function hairsOf({ indices }: PartMesh): number[] {
  const starts: number[] = [];
  let last = -1;
  for (let corner = 0; corner < indices.length; corner += 3) {
    if (Math.min(indices[corner], indices[corner + 1], indices[corner + 2]) > last) starts.push(corner);
    last = Math.max(last, indices[corner], indices[corner + 1], indices[corner + 2]);
  }
  starts.push(indices.length);
  return starts;
}

/** The pairs of a hair from `first` to `end` that are drawn: those between lie within `bend` of the line past them. */
function pairsKept({ positions }: PartMesh, first: number, end: number, bend: number): number[] {
  const kept = [first], off = (at: number, a: number, b: number): number => {
    const t = (at - a) / (b - a);
    return Math.hypot(...[0, 1, 2].map((c) => positions[3 * at + c] - (1 - t) * positions[3 * a + c] - t * positions[3 * b + c]));
  };
  for (let from = first; from < end;) {
    let to = from + 2;
    for (let next = to + 2; next <= end; next += 2) {
      let most = 0;
      for (let at = from + 2; at < next; at += 2) most = Math.max(most, off(at, from, next));
      if (most > bend) break;
      to = next;
    }
    kept.push(to);
    from = to;
  }
  return kept;
}

/** A hair's meshes, how many of it one stands for, how far off its line one may be drawn (m), and how much wider. */
interface Thinned { meshes: readonly PartMesh[]; every: number; bent: number; wider: number }

/** One hair in `every` of each of `parts`, standing for them all, in one mesh. */
function fewerOf(parts: readonly Thinned[]): PartMesh[] {
  const points = parts.reduce((sum, { meshes }) => sum + meshes.reduce((of, { uv }) => of + uv.length / 2, 0), 0), indices: number[] = [];
  const to = { positions: new Float32Array(3 * points), normals: new Float32Array(3 * points), colors: new Float32Array(4 * points), uv: new Float32Array(2 * points) };
  let made = 0;
  for (const { mesh, every, bent, wider } of parts.flatMap(({ meshes, ...as }) => meshes.map((mesh) => ({ mesh, ...as })))) {
    const bend = bent * Math.sqrt(every);
    const starts = hairsOf(mesh), lines = starts.length - 1 <= LID_LINES;
    const take = (point: number, wide: number): number => {
      for (let n = 0; n < 3; n++) {
        to.positions[3 * made + n] = mesh.positions[3 * point + n];
        to.normals[3 * made + n] = mesh.normals[3 * point + n];
        to.colors[4 * made + n] = mesh.colors[4 * point + n];
      }
      to.colors[4 * made + 3] = mesh.colors[4 * point + 3] * wide;
      to.uv[2 * made] = mesh.uv[2 * point];
      to.uv[2 * made + 1] = mesh.uv[2 * point + 1];
      return made++;
    };
    for (let hair = 0; hair + 1 < starts.length; hair++) {
      const corners = mesh.indices.subarray(starts[hair], starts[hair + 1]), first = Math.min(...corners.subarray(0, 3));
      let last = first;
      for (const point of corners) last = Math.max(last, point);
      const lash = mesh.colors[4 * first + 3] === 0;
      if (hair % (!lash ? every : lines ? 1 : Math.min(every, LASHES_MOST))) continue;
      if (lash) {
        const root = take(first, 1);
        for (let point = first + 1; point <= last; point++) take(point, 1);
        for (const point of corners) indices.push(root + point - first);
        continue;
      }
      let before = -1;
      for (const pair of pairsKept(mesh, first, last - 1, bend)) {
        const at = take(pair, wider);
        take(pair + 1, wider);
        if (before >= 0) indices.push(before, before + 1, at, at, before + 1, at + 1);
        before = at;
      }
    }
  }
  return pieces({
    positions: to.positions.slice(0, 3 * made), normals: to.normals.slice(0, 3 * made),
    colors: to.colors.slice(0, 4 * made), uv: to.uv.slice(0, 2 * made), indices: Uint32Array.from(indices),
  });
}

/** which of a head's hairs are his brows: the last before his lashes and the lines his lids meet his eyes in, tubes with no
 *  half width. (Taken for the last but one, the brows were the lashes, and his own went thin and pale from 2.5 m.) */
const browsOf = (grown: readonly GrownPart[]): number => grown.findIndex(({ meshes: [{ colors }] }) => colors[3] === 0) - 1;
const lightOf = (colors: Float32Array, at: number): number => 0.21 * colors[at] + 0.72 * colors[at + 1] + 0.07 * colors[at + 2];
/** what's lighter than this many times his beard's own light is brought down to it, but for `LEFT` of it */
const LIGHTEST = 1.8, LEFT = 0.12;

/** His beard's lightest hairs brought nearer the rest: a hair is a tenth of a pixel wide where he's talked to, so a pale one
 *  isn't mixed with those about it as an eye mixes them but takes a whole pixel, and a brown beard was sprinkled with dots. */
export function beardEvened(parts: readonly GrownPart[], hair: number): void {
  const grown = parts.filter(({ kind }) => kind === hair);
  for (const { meshes } of grown.slice(1, Math.max(1, browsOf(grown)))) {
    let sum = 0, points = 0;
    for (const { colors } of meshes) for (let at = 0; at < colors.length; at += 4, points++) sum += lightOf(colors, at);
    const most = LIGHTEST * sum / points;
    for (const { colors } of meshes) {
      for (let at = 0; at < colors.length; at += 4) {
        const light = lightOf(colors, at), to = light > most ? (most + LEFT * (light - most)) / light : 1;
        for (let n = 0; n < 3; n++) colors[at + n] *= to;
      }
    }
  }
}

/** Hair as one in `every` is drawn: his scalp's, which a hat holds, and all the rest as one part. */
export interface FewerHairs { every: number; parts: GrownPart[] }

/** The hair among `parts` with one in each of `counts`: his scalp's, his beard if he has one, his brows, his lashes. */
export function fewerHairs(parts: readonly GrownPart[], hair: number, counts: readonly number[]): FewerHairs[] {
  const grown = parts.filter(({ kind }) => kind === hair), brows = browsOf(grown);
  const countOf = (every: number, at: number): number => (at === brows ? Math.max(1, Math.round(every / BROWS_KEEP)) : every);
  return counts.map((every) => {
    const thinned = grown.map(({ meshes }, at): Thinned => {
      const count = countOf(every, at), own = at === brows;
      return { meshes, every: count, bent: own ? BROWS_BEND : BEND, wider: own ? BROWS_WIDE * count : count ** (at ? FACE_WIDER : WIDER) };
    });
    return { every, parts: [
      { ...grown[0], meshes: fewerOf(thinned.slice(0, 1)) }, { ...grown[brows], meshes: fewerOf(thinned.slice(1)) },
    ] };
  });
}

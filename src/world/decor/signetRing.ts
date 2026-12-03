// The Signet Ring (data/decor.ts): a heavy gold signet ring standing upright in a slit in the velvet top of a small
// square walnut plinth, tipped back toward the room so its seal shows, a folded letter leaning on the plinth's side
// sealed in red wax with the ring's crest, a stick of sealing wax lying before it. (On a round velvet cushion it read
// with the sapphire ring's and the watch's as round things on cushions alike, from Victor's review of #1076.) The band is a hoop, thin at the back and swelling up
// its shoulders to the seal; the seal a flat oval set on the band's top, its sides flaring down into the shoulders; a
// crest cut into its face as an engraver cuts one (a border, a shield and a chevron), grooves in the gold that the light
// shades. Worn gold, about three times a real ring's size as the curios' rings are.
// (a flat disc with a painted X stood upright against a tall cone, its band coiled round the cone, read as no ring at
// all: from play, Kenneth's "Redo entire ring, looks terrible")
import { Attribute, Geometry, LitMaterial, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, slab, turned } from '../decorKit';
import { hoopOf } from '../jewelKit';
import type { Mats } from '../rooms';

/** the ring (m): its inside radius, the band's thickness and width at the back and under the seal */
const BAND = { inside: 0.025, thinBack: 0.0042, thickTop: 0.0078, wideBack: 0.0062, wideTop: 0.016 };
/** the seal: its half widths across the ring (x) and along the finger (z), its height over the band's top, how far its
 *  sides flare down into the shoulders */
const SEAL = { across: 0.0128, along: 0.0102, high: 0.0032, skirt: 0.0042 };
/** the engraving: its grooves' half width and depth (m) */
const CUT = { half: 0.0007, deep: 0.00035 };
/** the seal's face grid: cells across, each about half a groove wide (fewer and the grooves broke into steps) */
const FACE_CELLS = 40;
/** how far the ring is tipped back toward the room (rad), and how deep its foot sits in the cushion's slit */
const TIP = 0.42;
const SUNK = 0.009;
/** the plinth: its side, its height, its velvet top's thickness (m) */
const PLINTH = { side: 0.07, high: 0.075, velvet: 0.006 };
/** the letter leaning on the plinth: its breadth, height, its lean toward it from upright (rad) */
const LETTER = { w: 0.085, high: 0.11, lean: 0.24 };

// --- the crest, in the seal's face (x across, v up the crest: away from the room, the ring tipped toward it)

/** the shield's outline and the chevron in it, in the seal's half widths along it */
const SHIELD: readonly (readonly [number, number])[] = [[-0.46, 0.5], [0.46, 0.5], [0.46, 0.02], [0, -0.58], [-0.46, 0.02]];
const CHEVRON: readonly (readonly [number, number])[] = [[-0.34, -0.12], [0, 0.24], [0.34, -0.12]];
/** where the border runs, as a share of the way to the seal's edge */
const BORDER = 0.84;

/** The distance from (x, y) to the segment a to b. */
function toSegment(x: number, y: number, a: readonly [number, number], b: readonly [number, number]): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.min(Math.max(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0), 1);
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
}

/** How deep the engraving is at (x, z) in the seal's face (m): a rounded groove along each of the crest's lines. */
function cutAt(x: number, z: number): number {
  const u = x / SEAL.along, v = -z / SEAL.along;
  let near = Infinity;
  for (let i = 0; i < SHIELD.length; i++) near = Math.min(near, toSegment(u, v, SHIELD[i], SHIELD[(i + 1) % SHIELD.length]));
  for (let i = 0; i < CHEVRON.length - 1; i++) near = Math.min(near, toSegment(u, v, CHEVRON[i], CHEVRON[i + 1]));
  const out = Math.hypot(x / SEAL.across, z / SEAL.along);
  const distance = Math.min(near * SEAL.along, Math.abs(out - BORDER) * SEAL.along);
  return CUT.deep * Math.max(0, 1 - (distance / CUT.half) ** 2);
}

/** The seal, its face at `high` over its foot: a flat oval face with the crest cut in, its rim rounded over and its
 *  sides flaring down `skirt` to tuck into the shoulders, closed under. Its face an even grid (a square's grid laid
 *  into the oval, Shirley and Chiu's mapping), each cell about the grooves' half width: rings round its middle crowded
 *  the middle and needed 240 round to cut the grooves at the border, 27k triangles where this is under 4k. */
function sealGeometry(): Geometry {
  const n = FACE_CELLS;
  const positions: number[] = [];
  const index: number[] = [];
  /** a point of the face from the square's (a, b), each -1 to 1 */
  const facePoint = (a: number, b: number): void => {
    let r = 0, phi = 0;
    if (a !== 0 || b !== 0) {
      if (Math.abs(a) > Math.abs(b)) { r = a; phi = (Math.PI / 4) * (b / a); }
      else { r = b; phi = Math.PI / 2 - (Math.PI / 4) * (a / b); }
    }
    const x = r * Math.cos(phi) * SEAL.across * 0.97, z = r * Math.sin(phi) * SEAL.along * 0.97;
    positions.push(x, SEAL.high - cutAt(x, z), z);
  };
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) facePoint((2 * i) / n - 1, (2 * j) / n - 1);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
      index.push(a, b, d, a, d, c);
    }
  }
  // (the face's edge, the square's rim, in order round: each its angle)
  const edge: number[] = [];
  for (let i = 0; i < n; i++) edge.push(i);
  for (let j = 0; j < n; j++) edge.push(j * (n + 1) + n);
  for (let i = n; i > 0; i--) edge.push(n * (n + 1) + i);
  for (let j = n; j > 0; j--) edge.push(j * (n + 1));
  const angles = edge.map((v) => Math.atan2(positions[v * 3 + 2] / SEAL.along, positions[v * 3] / SEAL.across));
  // (the rim and the skirt, rows at the edge's own angles)
  let last = edge;
  for (const [out, y] of [[0.995, SEAL.high - 0.0003], [1.02, SEAL.high - 0.0011], [1.03, 0], [0.92, -SEAL.skirt]]) {
    const row = angles.map((a) => {
      positions.push(Math.cos(a) * SEAL.across * out, y, Math.sin(a) * SEAL.along * out);
      return positions.length / 3 - 1;
    });
    for (let k = 0; k < row.length; k++) {
      const k1 = (k + 1) % row.length;
      index.push(last[k], last[k1], row[k], last[k1], row[k1], row[k]);
    }
    last = row;
  }
  // (closed under: a fan to a middle below the skirt)
  const under = positions.length / 3;
  positions.push(0, -SEAL.skirt, 0);
  for (let k = 0; k < last.length; k++) index.push(under, last[(k + 1) % last.length], last[k]);
  return outward(positions, index, n * n * 6, [0, (SEAL.high - SEAL.skirt) / 2, 0]);
}

/** A mesh of `positions` and `index`, each triangle turned to face out (the face's grid and its rim's rows are wound
 *  each its own way): the first `up` indices, the face, up (its grooves' walls lean out to the border, which a test
 *  against the middle turned in), the rest away from `middle` */
function outward(positions: number[], index: number[], up: number, middle: [number, number, number]): Geometry {
  const p = (v: number, k: number): number => positions[v * 3 + k];
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]];
    const u = [p(b, 0) - p(a, 0), p(b, 1) - p(a, 1), p(b, 2) - p(a, 2)];
    const w = [p(c, 0) - p(a, 0), p(c, 1) - p(a, 1), p(c, 2) - p(a, 2)];
    const nx = u[1] * w[2] - u[2] * w[1], ny = u[2] * w[0] - u[0] * w[2], nz = u[0] * w[1] - u[1] * w[0];
    const ox = (p(a, 0) + p(b, 0) + p(c, 0)) / 3 - middle[0];
    const oy = (p(a, 1) + p(b, 1) + p(c, 1)) / 3 - middle[1];
    const oz = (p(a, 2) + p(b, 2) + p(c, 2)) / 3 - middle[2];
    if ((t < up ? ny : nx * ox + ny * oy + nz * oz) < 0) [index[t + 1], index[t + 2]] = [c, b];
  }
  const geo = new Geometry();
  geo.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** The band: a hoop round the z axis, a D in section (round outside, flatter in), thin at the back and swelling in
 *  thickness and width up its shoulders to the seal at its top. */
function bandGeometry(): Geometry {
  return hoopOf(BAND.inside, 56, 12, (at, around) => {
    // (how near the top: 1 under the seal, 0 at the back)
    const top = ((1 + Math.cos(at)) / 2) ** 2.2;
    const thick = BAND.thinBack + (BAND.thickTop - BAND.thinBack) * top;
    const wide = BAND.wideBack + (BAND.wideTop - BAND.wideBack) * top;
    const across = Math.cos(around);
    const out = (thick / 2) * (1 + across * (across > 0 ? 1 : 0.6));
    return [out, (wide / 2) * Math.sin(around)];
  });
}

let oldGold: LitMaterial | null = null;
/** Its gold: worn, rougher than the satin gold of the fine work, its band thick enough that the satin's edges caught
 *  the hearth's fire as a ring of orange light round it */
function wornGold(): LitMaterial {
  return (oldGold ??= new LitMaterial({ color: 0xd2a24a, metalness: 1, roughness: 0.58, envMapIntensity: 0.85 }));
}

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const gold = wornGold();
  // (the plinth: walnut, a moulded foot and cap, a green velvet top with a slit across it)
  const x0 = 0.03;
  slab(g, PLINTH.side + 0.01, 0.008, PLINTH.side + 0.01, [x0, 0, 0], F.walnut);
  slab(g, PLINTH.side, PLINTH.high - 0.016, PLINTH.side, [x0, 0.008, 0], F.walnut);
  slab(g, PLINTH.side + 0.008, 0.008, PLINTH.side + 0.008, [x0, PLINTH.high - 0.008, 0], F.walnut);
  slab(g, PLINTH.side - 0.004, PLINTH.velvet, PLINTH.side - 0.004, [x0, PLINTH.high, 0], F.velvetGreen);
  const top = PLINTH.high + PLINTH.velvet;
  slab(g, 0.04, 0.0008, 0.0026, [x0, top, 0], F.ebony);
  // (the letter: folded parchment standing on its near corner and leaning sideways on the plinth's left side, its far
  // top corner on the plinth, a red wax seal on its face over a ribbon)
  const letter = new Node();
  letter.position.set(x0 - PLINTH.side / 2 - LETTER.high * Math.sin(LETTER.lean), 0, -0.012);
  letter.rotation.z = -LETTER.lean;
  g.add(letter);
  const mid = -LETTER.w / 2;
  slab(letter, LETTER.w, LETTER.high, 0.004, [mid, 0, 0], F.parchment);
  part(letter, shapes.box(LETTER.w - 0.006, 0.0012, 0.0006), F.slate, [mid, LETTER.high * 0.62, 0.0023]);
  part(letter, shapes.box(0.008, LETTER.high * 0.5, 0.001), F.velvetRed, [mid, LETTER.high * 0.28, 0.0025]);
  part(letter, shapes.cylinder(0.014, 0.0145, 0.004, 18).rotateX(Math.PI / 2), F.ruby, [mid, LETTER.high * 0.46, 0.0045]);
  part(letter, shapes.cylinder(0.008, 0.008, 0.001, 14).rotateX(Math.PI / 2), F.garnet, [mid, LETTER.high * 0.46, 0.0068]);
  // (a stick of red sealing wax lying on the shelf before them, its wick end blackened)
  part(g, shapes.cylinder(0.005, 0.005, 0.07, 6).rotateZ(Math.PI / 2), F.garnet, [-0.03, 0.005, 0.05], [0, 0.3, 0]);
  part(g, shapes.sphere(0.0045, 6, 4), F.ebony, [-0.063, 0.005, 0.0605]);
  // (the ring in the slit, tipped back toward the room: its seal up and facing the room, its band whole below it)
  const ring = new Node();
  const foot = BAND.inside + BAND.thinBack;
  ring.position.set(x0, top - SUNK + foot * Math.cos(TIP), foot * Math.sin(TIP));
  ring.rotation.x = TIP;
  g.add(ring);
  part(ring, bandGeometry(), gold);
  part(ring, sealGeometry(), gold, [0, BAND.inside + BAND.thickTop - 0.0006, 0]);
}

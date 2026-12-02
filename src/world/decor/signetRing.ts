// The Signet Ring (data/decor.ts): a heavy gold signet ring standing upright in the slit of a small velvet cushion on a
// turned walnut dish, tipped back toward the room so its seal shows. The band is a hoop, thin at the back and swelling up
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
const CUT = { half: 0.00055, deep: 0.0005 };
/** how far the ring is tipped back toward the room (rad), and how deep its foot sits in the cushion's slit */
const TIP = 0.42;
const SUNK = 0.009;
/** the dish and the cushion on it (m) */
const DISH = { r: 0.062, high: 0.012 };
const CUSHION = { across: 0.048, high: 0.026, deep: 0.042 };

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
 *  sides flaring down `skirt` to tuck into the shoulders, closed under. A grid of rings round its middle. */
function sealGeometry(): Geometry {
  const rings = 52, round = 240;
  // (each row: its share of the way out, its height; the face's rows, then the rim and the skirt)
  const rows: [number, number][] = [];
  // (its first ring a point, the face's middle)
  for (let i = 0; i <= rings; i++) rows.push([i / rings * 0.97, SEAL.high]);
  rows.push([0.995, SEAL.high - 0.0003], [1.02, SEAL.high - 0.0011], [1.03, 0], [0.92, -SEAL.skirt]);
  const positions: number[] = [];
  for (const [out, y] of rows) {
    for (let j = 0; j < round; j++) {
      const a = (j / round) * Math.PI * 2;
      const x = Math.cos(a) * SEAL.across * out, z = Math.sin(a) * SEAL.along * out;
      positions.push(x, y === SEAL.high ? y - cutAt(x, z) : y, z);
    }
  }
  const index: number[] = [];
  for (let r = 0; r < rows.length - 1; r++) {
    for (let j = 0; j < round; j++) {
      const a = r * round + j, b = r * round + (j + 1) % round;
      index.push(a, b, a + round, b, b + round, a + round);
    }
  }
  // (closed under: a fan to a middle below the skirt)
  const under = positions.length / 3;
  positions.push(0, -SEAL.skirt, 0);
  const last = (rows.length - 1) * round;
  for (let j = 0; j < round; j++) index.push(under, last + (j + 1) % round, last + j);
  return outward(positions, index);
}

/** A mesh of `positions` and `index`, its triangles turned to face out if they were wound in. */
function outward(positions: number[], index: number[]): Geometry {
  let volume = 0;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
    volume += positions[a] * (positions[b + 1] * positions[c + 2] - positions[b + 2] * positions[c + 1])
      - positions[a + 1] * (positions[b] * positions[c + 2] - positions[b + 2] * positions[c])
      + positions[a + 2] * (positions[b] * positions[c + 1] - positions[b + 1] * positions[c]);
  }
  if (volume < 0) {
    for (let t = 0; t < index.length; t += 3) [index[t + 1], index[t + 2]] = [index[t + 2], index[t + 1]];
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
  return hoopOf(BAND.inside, 96, 18, (at, around) => {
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
  // (the dish: a turned walnut round with a moulded lip; the cushion domed on it, a slit along its top)
  part(g, turned([[0, 0], [DISH.r, 0], [DISH.r + 0.002, 0.004], [DISH.r - 0.002, 0.01], [DISH.r - 0.008, DISH.high],
    [0, DISH.high]], 40), F.walnut);
  const cushionY = DISH.high + CUSHION.high * 0.55;
  part(g, shapes.sphere(1, 32, 16).scale(CUSHION.across, CUSHION.high, CUSHION.deep), F.velvetGreen, [0, cushionY, 0]);
  const top = cushionY + CUSHION.high;
  slab(g, CUSHION.across * 1.1, 0.002, 0.0026, [0, top - 0.0012, 0], F.ebony);
  // (the ring in the slit, tipped back toward the room: its seal up and facing the room, its band whole below it)
  const ring = new Node();
  const foot = BAND.inside + BAND.thinBack;
  ring.position.set(0, top - SUNK + foot * Math.cos(TIP), foot * Math.sin(TIP));
  ring.rotation.x = TIP;
  g.add(ring);
  part(ring, bandGeometry(), gold);
  part(ring, sealGeometry(), gold, [0, BAND.inside + BAND.thickTop - 0.0006, 0]);
}

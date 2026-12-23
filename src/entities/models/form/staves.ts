// Splinters of split timber laid side by side as hair or feathers would lie (the Stag of Ash's mane): each a stave four
// faces round, broken off short and square at its end, that end alight where it says so. Its faces are flat and its
// edges sharp. Its uv lies along it, a map drawn out some three times its length as grain is; past `EMBERS_FROM` its v
// is an end alight, for a material lit by `emberRamp`.
import { Attribute, floats, Geometry, Vec3, type CanvasTexture, type Vec3Tuple } from '../../../engine/api/index.ts';
import { canvasOf, toTexture } from '../../../core/textures';
import type { Tone } from './bodyForm';

export interface Stave {
  /** its root, the way it runs and the way its broad face looks (made square to its run) */
  at: Vec3;
  way: Vec3;
  face: Vec3;
  long: number;
  /** half its width and half its thickness (m); its end's share of them */
  wide: number;
  thick: number;
  taper?: number;
  /** how far its end is carried towards its face (m) */
  lift?: number;
  tone: Tone;
  /** how alight its end is (0 dead, 1 all ember) */
  lit: number;
  /** how unevenly it's broken: each corner's end this much of its length short or long, four numbers -1 to 1 */
  broken: [number, number, number, number];
}

/** how long a stave's ember is (m, at a big creature's size), and how uneven its break is (a share of its length) */
const EMBER = 0.13;
const RAGGED = 0.035;
/** the uv's v where the embers begin, the most a dead stave comes to; how much of a map lies across a face */
export const EMBERS_FROM = 0.6;
const ACROSS = 0.3;
/** the corners round a stave: across its face, and out of it */
const CORNERS: [number, number][] = [[-0.86, 1], [0.86, 1], [1, -1], [-1, -1]];

let ramp: CanvasTexture | null = null;

/** where a stave's root and all that never glows lies on the ramp (at 0 the map's own repeat brought its top in) */
export const DEAD = 0.05;
/** an ember from where it begins to its end: a dull red, orange, and gold where it's hottest */
const HEATS: [number, Vec3Tuple][] = [
  [0, [0, 0, 0]], [0.25, [70, 8, 0]], [0.55, [200, 48, 4]], [0.85, [255, 112, 14]], [1, [255, 176, 52]],
];

/** What lights a stave by its uv's v: nothing up to `EMBERS_FROM`, then hotter and hotter to its end. */
export function emberRamp(): CanvasTexture {
  if (ramp) return ramp;
  const high = 64;
  const canvas = canvasOf(4, high);
  const pen = canvas.getContext('2d')!;
  for (let y = 0; y < high; y++) {
    const past = Math.max(0, (1 - y / (high - 1) - EMBERS_FROM) / (1 - EMBERS_FROM));
    const next = Math.max(1, HEATS.findIndex(([at]) => at >= past));
    const [[from, cooler], [to, hotter]] = [HEATS[next - 1], HEATS[next]];
    const colour = cooler.map((c, i) => Math.round(c + (hotter[i] - c) * ((past - from) / (to - from))));
    pen.fillStyle = `rgb(${colour.join(',')})`;
    pen.fillRect(0, y, 4, 1);
  }
  return (ramp = toTexture(canvas, true, 1));
}

/** Every stave as one geometry. */
export function staves(list: Stave[], ember: Tone): Geometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colours: number[] = [];
  const uvs: number[] = [];
  const quad: Quad = (corners, tones, lit, from) => {
    const [a, b, , d] = corners;
    const normal = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
    for (const k of [0, 1, 2, 0, 2, 3]) {
      positions.push(...corners[k].toArray());
      normals.push(...normal.toArray());
      colours.push(...tones[k]);
      uvs.push(from + (k === 1 || k === 2 ? ACROSS : 0), lit[k]);
    }
  };
  list.forEach((stave, i) => lay(stave, ember, quad, i));
  const geometry = new Geometry();
  geometry.setAttribute('position', floats(positions, 3));
  geometry.setAttribute('normal', floats(normals, 3));
  geometry.setAttribute('color', floats(colours, 3));
  geometry.setAttribute('uv', floats(uvs, 2));
  geometry.setIndex(new Attribute(Uint32Array.from({ length: positions.length / 3 }, (_, i) => i), 1));
  return geometry;
}

/** A face of it: its corners, their colours, how alight each is (the uv's v) and where across the map it begins. */
type Quad = (
  corners: [Vec3, Vec3, Vec3, Vec3], tones: [Tone, Tone, Tone, Tone], lit: [number, number, number, number],
  from: number,
) => void;

function lay(stave: Stave, ember: Tone, quad: Quad, i: number): void {
  const { at, way, face, long, wide, thick, taper = 0.7, lift = 0, tone, lit, broken } = stave;
  const run = way.clone().normalize();
  const out = face.clone().addScaledVector(run, -face.dot(run)).normalize();
  // (this way round: the other wound every face in, and a mane was drawn by its staves' insides)
  const side = new Vec3().crossVectors(run, out).normalize();
  const corner = (t: number, k: number, past = 0): Vec3 => {
    const by = 1 - (1 - taper) * t;
    const [across, off] = CORNERS[k];
    return at.clone().addScaledVector(run, (t + past) * long)
      .addScaledVector(side, across * wide * by).addScaledVector(out, off * thick * by + lift * t * t);
  };
  const dim = (by: number): Tone => tone.map((c) => c * by) as Vec3Tuple;
  const emberFrom = Math.max(0.5, 1 - EMBER / long);
  const glowing = tone.map((c, i) => c + (ember[i] - c) * lit) as Vec3Tuple;
  const alight = EMBERS_FROM + (0.98 - EMBERS_FROM) * lit;
  const ends = [0, 1, 2, 3].map((k) => corner(1, k, broken[k] * RAGGED));
  // (dark at its root, under the ones over it, and lighter to its end: each is read apart from the next)
  const rings: [number, Tone, number][] = [
    [0, dim(0.25), DEAD], [0.4, dim(0.85), 0.4 * EMBERS_FROM], [emberFrom, dim(1.3), 0.95 * EMBERS_FROM],
  ];
  for (let k = 0; k < 4; k++) {
    const next = (k + 1) % 4;
    // (its thin sides a little darker than its faces, for its edges to be read)
    const shade = [1, 0.7, 0.5, 0.7][k];
    const from = ((i * 4 + k) * 0.618) % 1;
    const shaded = (by: Tone): Tone => by.map((c) => c * shade) as Vec3Tuple;
    rings.forEach(([t, near, open], row) => {
      const last = row === rings.length - 1;
      const [far, then] = last ? [glowing, alight] : [rings[row + 1][1], rings[row + 1][2]];
      const [low, high] = [corner(t, k), corner(t, next)];
      const upTo = last ? 1 : rings[row + 1][0];
      const [farHigh, farLow] = last ? [ends[next], ends[k]] : [corner(upTo, next), corner(upTo, k)];
      const tones: Parameters<Quad>[1] = [shaded(near), shaded(near), shaded(far), shaded(far)];
      quad([low, high, farHigh, farLow], tones, [open, open, then, then], from);
    });
  }
  quad([ends[0], ends[1], ends[2], ends[3]], [glowing, glowing, glowing, glowing], [alight, alight, alight - 0.04, alight - 0.04], (i * 0.618) % 1);
}

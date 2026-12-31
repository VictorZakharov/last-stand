// Shared indexed meshes for the castle scrub and road thickets.
import { Attribute, Geometry, Vec3 } from '../../../engine/api/index.ts';
import { mulberry, TAU } from '../../../util';

type Tone = readonly [red: number, green: number, blue: number];
/** a bush: how high its dome is to its width, its cards and how wide each is (its width 1), its leaves' colour at its foot and its
 *  crown, and the colour and share of the cards in flower */
interface Bush { rise: number; cards: number; card: number; foot: Tone; crown: Tone; flower: Tone; flowers: number }
const BUSHES: readonly Bush[] = [
  { rise: 0.66, cards: 40, card: 0.36, foot: [0.04, 0.06, 0.018], crown: [0.13, 0.2, 0.055], flower: [0.86, 0.58, 0.04], flowers: 0.46 },
  { rise: 0.36, cards: 32, card: 0.32, foot: [0.05, 0.045, 0.026], crown: [0.15, 0.13, 0.075], flower: [0.46, 0.19, 0.36], flowers: 0.62 },
  { rise: 0.5, cards: 30, card: 0.42, foot: [0.05, 0.06, 0.018], crown: [0.25, 0.27, 0.075], flower: [0.45, 0.28, 0.09], flowers: 0.35 },
];
/** how much of the spray's picture is solid, from its middle (its whole width 1) */
export const SOLID = 0.27;

/** A bush a metre wide, its foot at the origin. */
function grown({ rise, cards, card, foot, crown, flower, flowers }: Bush, seed: number): Geometry {
  const rng = mulberry(seed);
  const at: number[] = [], ways: number[] = [], uvs: number[] = [], tones: number[] = [];
  const tone = (y: number, light: number, bloom: number): void => {
    const high = Math.min(1, Math.max(0, y / rise)) ** 0.8, inBloom = bloom * Math.min(1, high * 1.8) * 0.85;
    for (let n = 0; n < 3; n++) tones.push(Math.min(1, ((foot[n] + (crown[n] - foot[n]) * high) * (1 - inBloom) + flower[n] * inBloom) * light));
  };
  // --- the dome: lumped, its picture the spray's solid middle ---
  const [round, rows] = [11, 4];
  const lumps = Array.from({ length: 5 }, () => ({ way: rng() * TAU, up: rng() * 1.1, by: 0.1 + rng() * 0.14 }));
  const dome = (k: number, row: number): void => {
    const turn = (TAU * (k % round)) / round, tilt = (row / rows) * 1.5, flat = Math.cos(tilt), up = Math.sin(tilt);
    let big = 0.29;
    for (const lump of lumps) big += lump.by * Math.max(0, flat * Math.cos(lump.up) * Math.cos(turn - lump.way) + up * Math.sin(lump.up)) ** 6;
    const [x, y, z] = [Math.sin(turn) * flat * big, up * big * rise * 2, Math.cos(turn) * flat * big];
    at.push(x, row ? y : -0.08, z);
    const length = Math.hypot(x, y + 0.12, z);
    ways.push(x / length, (y + 0.12) / length, z / length);
    // (there and back round it, so its picture has no seam)
    const over = Math.abs(((k / round) * 4) % 2 - 1);
    uvs.push(0.5 + (over - 0.5) * SOLID * 1.2, 0.5 + (row / rows - 0.5) * SOLID * 1.2);
    tone(y * 0.8, 0.8, flowers * 0.4);
  };
  const faces: number[] = [];
  // Keep the seam's own UVs and the original diagonal and winding of every face.
  for (let row = 0; row <= rows; row++) for (let k = 0; k <= round; k++) dome(k, row);
  for (let row = 0; row < rows; row++) for (let k = 0; k < round; k++) {
    const a = row * (round + 1) + k, b = a + round + 1;
    faces.push(a, a + 1, b + 1, a, b + 1, b);
  }
  const out = new Vec3(), across = new Vec3(), up = new Vec3(), middle = new Vec3(), corner = new Vec3(), way = new Vec3();
  for (let k = 0; k < cards; k++) {
    // (spread evenly over the dome, its foot's cards the most)
    const lift = ((k + 0.5) / cards) ** 1.15, turn = k * 2.39996 + rng() * 0.5, flat = Math.sqrt(1 - lift * lift);
    out.set(Math.sin(turn) * flat, lift, Math.cos(turn) * flat);
    middle.set(out.x * 0.38, Math.max(0.07, lift * rise * 0.8), out.z * 0.38);
    // (a card leans out from the dome: laid on it, its outline was an egg's)
    across.set(Math.cos(turn), (rng() - 0.5) * 0.9, -Math.sin(turn)).normalize();
    up.crossVectors(across, out).normalize().lerp(out, 0.2 + rng() * 0.45).normalize();
    const size = card * (0.8 + rng() * 0.45), bloom = lift > 0.22 && rng() < flowers ? 1 : 0;
    const light = 0.75 + rng() * 0.5;
    const place = (right: number, top: number): void => {
      corner.copy(middle).addScaledVector(across, (right - 0.5) * size).addScaledVector(up, (top - 0.35) * size);
      corner.y = Math.max(-0.05, corner.y);
      at.push(corner.x, corner.y, corner.z);
      way.set(corner.x * 1.4, corner.y * 1.5 + 0.35, corner.z * 1.4).normalize();
      ways.push(way.x, way.y, way.z);
      uvs.push(right, top);
      tone(corner.y, light, bloom);
    };
    // (laid from both sides: a sheet of two sides turns its normal, and every other one was black)
    const a = at.length / 3;
    place(0, 0); place(1, 0); place(1, 1); place(0, 1);
    faces.push(a, a + 1, a + 2, a, a + 2, a + 3,
      a, a + 2, a + 1, a, a + 3, a + 2);
  }
  const made = new Geometry();
  made.setIndex(faces);
  for (const [name, numbers, each] of [['position', at, 3], ['normal', ways, 3], ['uv', uvs, 2], ['color', tones, 3]] as const) {
    made.setAttribute(name, new Attribute(new Float32Array(numbers), each));
  }
  return made;
}

/** The meshes without the painted texture, also usable on the headless host. */
export const scrubShapes = () => BUSHES.map((bush, kind) => grown(bush, 811 + kind));

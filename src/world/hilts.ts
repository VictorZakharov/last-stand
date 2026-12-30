// The hilts of the forge's swords (from Kenneth: "add more variety for diffrent sword handles"): six of them, a guard, a
// grip and a pommel each of its own metal and binding, so no two swords in a rack are the same. A sword keeps its hilt
// wherever it goes: `HILTS[k]` is the one that hangs in the forge's slot `k`, and in the slot `k` of Odo's shop. Each is
// laid as a sword's is (forgeTools.ts): its guard's middle at the origin, its point down, a grip as thick as his fist
// is posed for, its guard level enough to hang by from a pair of pegs.
import * as shapes from '../engine/api/shapes/index.ts';
import type { Batch } from './forgeKit';

/** how long a grip is, and how far out a guard may reach (m: the crate's swords lie side by side) */
const GRIP = 0.125, OUT = 0.081;
const FLAT: [number, number, number] = [Math.PI / 2, 0, 0];
const METAL = { gold: 0xb8903f, brass: 0xb08a45, bronze: 0x8f6237, steel: 0x9299a2, black: 0x34363b, silver: 0xb4bac2 };
const BOUND = { brown: 0x4e3020, red: 0x7a1f1b, ash: 0xa9845a, green: 0x2f4a35, blue: 0x24385c, bone: 0xcdbb95 };

type P3 = readonly [number, number, number];
/** a bar bent through `line`, as thick at each place as `r` says */
function bar(b: Batch, line: readonly P3[], r: (u: number) => number, tint: number): void {
  for (let i = 0; i + 1 < line.length; i++) b.rod(line[i], line[i + 1], r(i / (line.length - 1)), tint, r((i + 1) / (line.length - 1)), 8);
}
/** both arms of a guard, out along `y(u)` and, for an S, over `z(u)` */
function arms(b: Batch, tint: number, r: (u: number) => number, y: (u: number) => number, z: (u: number) => number = () => 0): void {
  const n = 7;
  for (const s of [-1, 1]) bar(b, Array.from({ length: n + 1 }, (_, i): P3 => { const u = i / n; return [s * OUT * u, y(u), s * z(u)]; }), r, tint);
}
/** a grip swelling at its middle, bound in `rings` turns of wire or cord */
function grip(b: Batch, tint: number, wire: number, rings: number, sides = 9, thick = 0.0022): void {
  b.turned([[0.0125, 0.006], [0.0155, 0.052], [0.0143, 0.09], [0.0125, GRIP]], 0, 0, 0, tint, sides);
  for (let k = 0; k < rings; k++) { const y = 0.016 + (k / Math.max(1, rings - 1)) * (GRIP - 0.028); b.put(shapes.torus(0.0149, thick, 5, 10), 0, y, 0, wire, FLAT); }
}

export const HILTS: readonly ((b: Batch) => void)[] = [
  // brass, dark leather, a round disc: the smith's plain one
  (b) => {
    b.hewn(OUT * 2, 0.02, 0.026, 0, 0, 0, { edge: 0.005, tint: METAL.brass });
    for (const s of [-1, 1]) b.put(shapes.sphere(0.014, 8, 6), s * (OUT - 0.004), 0.003, 0, METAL.brass);
    grip(b, BOUND.brown, METAL.brass, 3);
    b.put(shapes.cylinder(0.024, 0.024, 0.018, 14), 0, GRIP + 0.02, 0, METAL.brass, FLAT);
    b.put(shapes.cylinder(0.013, 0.013, 0.022, 12), 0, GRIP + 0.02, 0, 0x6d5226, FLAT);
  },
  // steel, its arms turned down past the pegs to the blade, red leather in steel wire, a ball
  (b) => {
    b.hewn(0.05, 0.024, 0.03, 0, 0.001, 0, { edge: 0.006, tint: METAL.steel });
    arms(b, METAL.steel, (u) => 0.0098 - 0.002 * u, (u) => 0.001 - 0.034 * Math.max(0, (u - 0.7) / 0.3) ** 1.6);
    for (const s of [-1, 1]) b.put(shapes.sphere(0.0115, 8, 6), s * OUT, -0.035, 0, METAL.silver);
    grip(b, BOUND.red, METAL.silver, 8, 9, 0.0016);
    b.put(shapes.sphere(0.0215, 12, 9), 0, GRIP + 0.018, 0, METAL.steel);
    b.put(shapes.sphere(0.007, 8, 6), 0, GRIP + 0.041, 0, METAL.silver);
  },
  // black iron, plain and square, an ash grip with its rivets, an eight-sided pommel
  (b) => {
    b.hewn(OUT * 2, 0.017, 0.021, 0, 0.001, 0, { edge: 0.003, tint: METAL.black });
    for (const s of [-1, 1]) b.hewn(0.02, 0.028, 0.027, s * (OUT - 0.009), 0.004, 0, { edge: 0.004, tint: METAL.black });
    b.hewn(0.04, 0.012, 0.03, 0, 0.012, 0, { edge: 0.004, tint: METAL.black });
    b.turned([[0.013, 0.012], [0.0158, 0.045], [0.0145, 0.09], [0.0138, GRIP]], 0, 0, 0, BOUND.ash, 8);
    for (const y of [0.038, 0.098]) for (const s of [-1, 1]) b.put(shapes.sphere(0.0045, 7, 5), 0, y, s * 0.0135, METAL.brass, [0, 0, 0], [1, 1, 0.6]);
    b.turned([[0.012, GRIP - 0.003], [0.0215, GRIP + 0.01], [0.0215, GRIP + 0.026], [0.012, GRIP + 0.038], [0.001, GRIP + 0.039]], 0, 0, 0, METAL.black, 8);
  },
  // bronze, its arms swept up toward his hand, green leather in bronze wire, a pear of a pommel
  (b) => {
    b.hewn(0.044, 0.022, 0.028, 0, 0.001, 0, { edge: 0.006, tint: METAL.bronze });
    arms(b, METAL.bronze, (u) => 0.0095 - 0.0035 * u * u, (u) => 0.001 + 0.036 * u ** 2.6);
    for (const s of [-1, 1]) b.put(shapes.sphere(0.0095, 8, 6), s * OUT, 0.038, 0, METAL.gold);
    grip(b, BOUND.green, METAL.bronze, 5);
    b.turned([[0.0125, GRIP - 0.002], [0.0145, GRIP + 0.006], [0.0225, GRIP + 0.024], [0.018, GRIP + 0.038], [0.006, GRIP + 0.046], [0.001, GRIP + 0.0465]], 0, 0, 0, METAL.bronze, 14);
  },
  // bright steel bent in an S, blue cord, a fishtail
  (b) => {
    b.hewn(0.046, 0.02, 0.03, 0, 0.001, 0, { edge: 0.006, tint: METAL.silver });
    arms(b, METAL.silver, (u) => 0.0092 - 0.0015 * u, (u) => 0.001 + 0.004 * u, (u) => 0.021 * Math.max(0, (u - 0.35) / 0.65) ** 1.5);
    for (const s of [-1, 1]) b.put(shapes.torus(0.0085, 0.004, 6, 12), s * (OUT - 0.003), 0.005, s * 0.0265, METAL.silver, FLAT);
    b.turned([[0.0125, 0.006], [0.0152, 0.052], [0.0143, 0.09], [0.0125, GRIP]], 0, 0, 0, BOUND.blue, 10);
    for (let k = 0; k < 11; k++) b.put(shapes.torus(0.0147, 0.0026, 5, 10), 0, 0.012 + k * 0.0105, 0, k % 2 ? BOUND.blue : 0x31497a, [Math.PI / 2 + 0.32, 0, 0]);
    b.hewn(0.026, 0.02, 0.02, 0, GRIP + 0.006, 0, { edge: 0.005, tint: METAL.silver });
    for (const s of [-1, 1]) b.hewn(0.021, 0.034, 0.018, s * 0.0135, GRIP + 0.026, 0, { edge: 0.005, tint: METAL.silver, turn: [0, 0, -s * 0.42] });
  },
  // gold and bone: a disc at each arm's end, three lobes over the hand, the one somebody pays for
  (b) => {
    b.hewn(OUT * 2 - 0.022, 0.0165, 0.022, 0, 0.001, 0, { edge: 0.004, tint: METAL.gold });
    b.put(shapes.cylinder(0.0185, 0.0185, 0.0295, 14), 0, 0.002, 0, METAL.gold, FLAT);
    b.put(shapes.sphere(0.0095, 9, 7), 0, 0.002, 0.0135, 0x7c1420, [0, 0, 0], [1, 1, 0.6]);
    b.put(shapes.sphere(0.0095, 9, 7), 0, 0.002, -0.0135, 0x7c1420, [0, 0, 0], [1, 1, 0.6]);
    for (const s of [-1, 1]) b.put(shapes.cylinder(0.0135, 0.0135, 0.016, 12), s * (OUT - 0.012), 0.003, 0, METAL.gold, FLAT);
    b.turned([[0.013, 0.008], [0.0156, 0.034], [0.0142, 0.062], [0.0157, 0.09], [0.0135, GRIP]], 0, 0, 0, BOUND.bone, 10);
    for (const y of [0.014, 0.062, 0.118]) b.put(shapes.torus(0.0148, 0.0028, 6, 12), 0, y, 0, METAL.gold, FLAT);
    for (const [x, y] of [[-0.0165, 0.01], [0.0165, 0.01], [0, 0.029]] as const) b.put(shapes.cylinder(0.0138, 0.0138, 0.017, 12), x, GRIP + y, 0, METAL.gold, FLAT);
  },
];
/** the hilt of design `k`, round and round them */
export const hiltOf = (k: number): ((b: Batch) => void) => HILTS[((k % HILTS.length) + HILTS.length) % HILTS.length];

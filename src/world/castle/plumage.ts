// The castle's birds as they're made (birds.ts moves them): Needle, a peregrine, and the ravens. Each is one body run from
// breast to tail and painted feather by feather, with the wings she folds down her flanks and the ones she spreads.
import { Color, DoubleSide, floats, LitMaterial, Node, Vec3, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { rowsSurface } from '../../entities/models/merchant';
import { Sculpt, taperTube } from '../../entities/models/shapes';
import { TAU } from '../../util';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A bird's body and wings: the joints it's posed by, and the wings as they lie folded, shown instead of the spread ones. */
export interface Bird {
  root: Node; body: Node; head: Node; tail: Node; feet: Node;
  wings: { near: Node; far: Node; folded: Node; side: number }[];
}

/** what a bird's coloured in, how big it is (m from beak to tail, near enough), and what tells a raven from a falcon: how
 *  long its bill, its tail and its shank are, and how stout its bill */
interface Plumage {
  falcon: boolean; back: number; sheen: number; breast: number; crown: number; beak: number; feet: number; long: number;
  bill: number; stout: number; tail: number; shank: number;
}

export const PEREGRINE: Plumage = {
  falcon: true, back: 0x4a5564, sheen: 0x7d8a9d, breast: 0xe2d8c6, crown: 0x252b35, beak: 0x3a3a3c, feet: 0xd9a92e, long: 0.44,
  bill: 0.088, stout: 1, tail: 1, shank: 0.8,
};
export const RAVEN: Plumage = {
  falcon: false, back: 0x14151b, sheen: 0x2a3650, breast: 0x181920, crown: 0x131419, beak: 0x111116, feet: 0x101013, long: 0.56,
  bill: 0.128, stout: 1.45, tail: 1.32, shank: 1,
};

/** the body from its rump to its neck: how far along, how wide and how deep (m) */
const TRUNK = [[-0.16, 0.012, 0.01], [-0.13, 0.03, 0.026], [-0.085, 0.05, 0.047], [-0.035, 0.068, 0.064], [0.02, 0.078, 0.073],
  [0.065, 0.077, 0.072], [0.105, 0.065, 0.063], [0.14, 0.049, 0.05], [0.17, 0.04, 0.041]] as const;

/** The body's width and depth at `z` along it. */
function girth(z: number): [number, number] {
  const next = Math.min(TRUNK.length - 1, Math.max(1, TRUNK.findIndex(([along]) => along > z)));
  if (z <= TRUNK[0][0]) return [TRUNK[0][1], TRUNK[0][2]];
  if (z >= TRUNK[TRUNK.length - 1][0]) return [TRUNK[TRUNK.length - 1][1], TRUNK[TRUNK.length - 1][2]];
  const [from, to] = [TRUNK[next - 1], TRUNK[next]];
  const share = (z - from[0]) / (to[0] - from[0]), at = share * share * (3 - 2 * share);
  return [from[1] + (to[1] - from[1]) * at, from[2] + (to[2] - from[2]) * at];
}

type Tone = (at: Vec3) => Color;

/** `geometry` given a colour a corner. */
function painted(geometry: Geometry, tone: Tone): Geometry {
  const { position } = geometry.attributes;
  const at = new Vec3(), colours: number[] = [];
  for (let k = 0; k < position.count; k++) {
    const { r, g, b } = tone(at.fromBufferAttribute(position, k));
    colours.push(r, g, b);
  }
  geometry.setAttribute('color', floats(colours, 3));
  return geometry;
}

/** The body, its feathers' marks painted: a falcon's breast barred and its throat pale, a raven black with a sheen. */
function trunk({ falcon, back, sheen, breast, crown }: Plumage): Geometry {
  const [around, along] = falcon ? [40, 72] : [22, 24];
  const rows = Array.from({ length: along + 1 }, (_, row) => {
    const z = TRUNK[0][0] + (TRUNK[TRUNK.length - 1][0] - TRUNK[0][0]) * (row / along);
    const [wide, deep] = girth(z);
    return Array.from({ length: around + 1 }, (_corner, k) => {
      const angle = -(TAU * k) / around;
      return V(wide * Math.sin(angle), deep * Math.cos(angle), z);
    });
  });
  const [above, below, dark, light] = [back, breast, crown, sheen].map((colour) => new Color(colour));
  const tone = new Color();
  return painted(rowsSurface(rows), ({ x, y, z }) => {
    const under = Math.min(1, Math.max(0, 0.5 - (y / 0.07) * 1.3 + 0.12 * Math.sin(z * 160)));
    const [row, across] = [(z + 0.16) / 0.0195 + 0.1 * Math.sin(Math.atan2(x, -y) * 9), Math.atan2(x, -y) * 7];
    tone.copy(above).lerp(light, 0.32 * Math.max(0, Math.sin(row * TAU + across * 1.5)));
    if (!falcon) return tone.lerp(light, 0.35 * under * Math.max(0, Math.sin(across * 2 + row * 2)));
    tone.lerp(below, under);
    // (bars across her belly, thinning to drops at her breast, none at her throat)
    const barred = Math.max(0, Math.sin(row * TAU)) * under * Math.min(1, Math.max(0, (0.125 - z) / 0.04)) ** 0.8;
    return tone.lerp(dark, 0.8 * barred * (z > 0.03 ? Math.max(0, Math.sin(across * 2.4)) : 1));
  });
}

/** A wing folded down her flank, from her shoulder to its tip laid over her tail. */
function foldedWing({ falcon, back, sheen, crown, tail }: Plumage, side: number): Geometry {
  const [across, along] = [18, falcon ? 52 : 30];
  const reach = falcon ? 0.35 : 0.33 + (tail - 1) * 0.12;
  const rows = Array.from({ length: along + 1 }, (_, row) => {
    const v = row / along, z = 0.118 - reach * v;
    const [wide, deep] = girth(Math.max(-0.13, z));
    // (from near her spine round to low on her flank, narrowing to the tip)
    const from = 0.62 - 0.42 * v, to = from + (1.42 - 0.95 * v ** 1.6) * Math.min(1, 0.35 + v * 6);
    const drop = Math.max(0, -0.13 - z);
    return Array.from({ length: across + 1 }, (_corner, k) => {
      const u = k / across, angle = from + (to - from) * u;
      const off = 0.005 + 0.007 * Math.sin(Math.PI * Math.min(1, u * 1.1)) + 0.003 * Math.sin(u * 40 + v * 3) * v;
      return V(side * (wide + off) * Math.sin(angle), (deep + off) * Math.cos(angle) + drop * 0.12, z);
    });
  });
  if (side > 0) rows.forEach((row) => row.reverse());
  const [slate, light, dark] = [back, sheen, crown].map((colour) => new Color(colour));
  const tone = new Color();
  return painted(rowsSurface(rows), ({ y, z }) => {
    const v = (0.118 - z) / reach;
    // (small feathers in rows over the shoulder, then the long ones' edges, darker to the tip)
    const small = Math.max(0, Math.sin(v * 62 + Math.sin(y * 210) * 1.4)), long = Math.max(0, Math.sin(y * 340 + v * 5));
    return tone.copy(slate).lerp(dark, Math.min(0.85, v * 0.95)).lerp(light, v < 0.42 ? small * 0.62 : long * 0.42);
  });
}

/** The head: a falcon's dark hood and the dark tear down her cheek, a raven's all black. */
function skull({ falcon, back, breast, crown }: Plumage): Geometry {
  const [above, below, dark] = [back, breast, crown].map((colour) => new Color(colour));
  const tone = new Color();
  return painted(shapes.sphere(0.047, falcon ? 28 : 16, falcon ? 20 : 12).scale(0.92, 0.88, 1.1), ({ x, y, z }) => {
    if (!falcon) return tone.copy(dark).lerp(above, 0.5);
    const tear = Math.exp(-(((Math.abs(x) - 0.034) / 0.01) ** 2)) * Math.exp(-(((z - 0.024) / 0.011) ** 2)) * (y < 0.01 ? 1 : 0);
    const cheek = Math.min(1, Math.max(0, (-0.001 - y - Math.max(0, -z - 0.006) * 0.4) / 0.006));
    return tone.copy(dark).lerp(below, cheek).lerp(dark, Math.min(1, tear * 1.6));
  });
}

/** One bird, its feet at its root, looking along +z. */
export function* birdSteps(plumage: Plumage): Generator<void, Bird> {
  const { falcon, bill, stout } = plumage;
  const material = (color: number, roughness = 0.6): LitMaterial => new LitMaterial({ color, roughness, side: DoubleSide });
  const feather = new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: falcon ? 0.7 : 0.42, side: DoubleSide });
  const M = { back: material(plumage.back), breast: material(plumage.breast), crown: material(plumage.crown), sheen: material(plumage.sheen, 0.4),
    beak: material(plumage.beak, 0.35), feet: material(plumage.feet), eye: material(0x050403, 0.1), glint: material(0xf1e2c8, 0.4) };
  const root = new Node(), body = new Node(), head = new Node(), tail = new Node(), feet = new Node();
  body.add(tail, head);
  tail.position.set(0, 0.008, -0.13);
  feet.position.y = 0.107;
  body.position.y = 0.17;
  body.rotation.x = -0.75;
  root.add(feet, body);
  head.position.set(0, 0.018, 0.168);
  const sculpt = new Sculpt().shareCorners();
  sculpt.add(trunk(plumage), feather, body);
  for (let k = -3; k <= 3; k++) {
    // (a raven's tail comes to a wedge, a falcon's is cut nearly square)
    const long = (0.092 - (falcon ? 0.003 : 0.01) * Math.abs(k)) * plumage.tail;
    sculpt.add(shapes.sphere(1, 8, 5).scale(0.0135, 0.004, long), k % 2 ? M.crown : M.back, tail, [k * 0.011, 0.003 - Math.abs(k) * 0.0012, 0.03 - long],
      [0.02, -k * 0.045, 0]);
  }
  yield;
  sculpt.add(skull(plumage), feather, head, [0, 0.008, 0.006]);
  // --- her bill: the cere at its root, the upper hooked over the lower ---
  sculpt.add(shapes.sphere(1, 10, 7).scale(0.017 * stout, 0.0125 * stout, 0.02), falcon ? M.feet : M.crown, head, [0, 0.002, 0.05]);
  sculpt.add(taperTube([V(0, 0.005, 0.05), V(0, 0.008, 0.063), V(0, 0.001, bill - 0.006), V(0, falcon ? -0.018 : -0.012, bill)],
    (t) => 0.0135 * stout * (1 - t ** 2 * 0.94), 10, 8), M.beak, head);
  sculpt.add(shapes.sphere(1, 9, 6).scale(0.012 * stout, 0.006 * stout, (bill - 0.045) * 0.45), M.beak, head, [0, -0.008 * stout, (0.038 + bill) / 2], [0.046, 0, 0]);
  if (!falcon) {
    // (the shaggy feathers of a raven's throat)
    for (let k = 0; k < 9; k++) {
      const across = (k % 3) - 1;
      sculpt.add(shapes.sphere(1, 6, 4).scale(0.006, 0.004, 0.022), k % 2 ? M.sheen : M.crown, head, [across * 0.015, -0.034 - Math.floor(k / 3) * 0.006,
        0.022 - Math.floor(k / 3) * 0.018], [0.9, across * 0.2, 0]);
    }
  }
  const wings: Bird['wings'] = [];
  for (const side of [-1, 1]) {
    yield;
    const near = new Node(), far = new Node(), folded = new Node();
    near.position.set(side * 0.055, 0.035, 0.07);
    far.position.set(side * 0.2, 0, 0);
    near.add(far);
    body.add(near, folded);
    sculpt.add(foldedWing(plumage, side), feather, folded);
    sculpt.add(shapes.sphere(0.1, 14, 8).scale(1.15, 0.1, 0.85), M.back, near, [side * 0.1, 0, -0.035]);
    sculpt.add(shapes.sphere(0.1, 14, 8).scale(1.6, 0.07, 0.6), M.back, far, [side * 0.13, 0, -0.045], [0, side * 0.22, 0]);
    for (let k = 0; k < 8; k++) {
      const v = k / 7;
      sculpt.add(shapes.sphere(1, 8, 4).scale(0.017, 0.006, 0.072 - 0.025 * v), k % 3 ? M.back : M.sheen, near, [side * (0.035 + k * 0.022), 0.004, -0.067],
        [0, -side * 0.22, 0.16]);
      sculpt.add(shapes.sphere(1, 8, 4).scale(0.038, 0.006, 0.019), k % 2 ? M.sheen : M.crown, near, [side * (0.026 + k * 0.023), 0.01, -0.039 + 0.022 * v],
        [0, side * 0.62, 0]);
    }
    for (let k = 0; k < (falcon ? 6 : 8); k++) {
      const length = falcon ? 0.132 - k * 0.009 : 0.136 - 0.0018 * (k - 1.6) ** 2;
      sculpt.add(shapes.sphere(1, 8, 4).scale(length, 0.004, 0.013), k % 2 ? M.back : M.crown, far, [side * (length + 0.04), -0.002, -0.026 - 0.018 * k],
        [0, side * (0.09 + k * (falcon ? 0.063 : 0.079)), 0]);
    }
    // --- her eye under its brow ---
    sculpt.add(shapes.sphere(0.0078, 10, 7), M.eye, head, [side * 0.0335, 0.012, 0.034]);
    sculpt.add(shapes.sphere(0.0016, 6, 4), M.glint, head, [side * 0.0392, 0.0155, 0.039]);
    if (!falcon) {
      // Bristles at the bill base and the pale seam between mandibles.
      sculpt.add(shapes.sphere(1, 8, 4).scale(0.003, 0.0011, 0.031), M.sheen, head,
        [side * 0.011, -0.006, 0.083], [0.03, -side * 0.15, 0]);
      sculpt.add(shapes.sphere(1, 8, 4).scale(0.007, 0.006, 0.017), M.crown, head,
        [side * 0.014, 0.014, 0.054], [0.21, -side * 0.24, 0]);
    }
    if (falcon) sculpt.add(shapes.torus(0.0078, 0.0011, 5, 14), M.feet, head, [side * 0.0365, 0.012, 0.036], [0, side * 0.87, 0]);
    sculpt.add(shapes.sphere(1, 8, 5).scale(0.011, 0.005, 0.022), M.crown, head, [side * 0.0335, 0.0205, 0.028], [0.12, -side * 0.52, 0]);
    // --- her thigh in its feathers, her shank and her toes, a talon to each ---
    const thigh = [[0.05, 0.026, 0.034], [0.02, 0.03, 0.038], [-0.012, 0.024, 0.03], [-0.04, 0.014, 0.017], [-0.053, 0.009, 0.01]].map(([y, wide, deep]) => (
      Array.from({ length: 13 }, (_, k) => V(wide * Math.sin((TAU * k) / 12), y, deep * Math.cos((TAU * k) / 12) - 0.012))));
    const [pale, dark] = [new Color(plumage.breast), new Color(plumage.crown)], tone = new Color();
    sculpt.add(painted(rowsSurface(thigh.reverse()), ({ y }) => tone.copy(pale).lerp(dark, falcon ? 0.55 * Math.max(0, Math.sin(y * 420)) : 0.4)), feather,
      feet, [side * 0.033, 0, 0]);
    const stoutness = falcon ? 0.0085 : 0.0068;
    sculpt.add(shapes.cylinder(stoutness, stoutness * 0.86, 0.062, 8), M.feet, feet, [side * 0.033, -0.07, -0.008]);
    if (falcon) sculpt.add(shapes.cylinder(0.0115, 0.0115, 0.014, 9), M.beak, feet, [side * 0.033, -0.072, -0.008]);
    for (const [turn, long] of [[-0.5, 0.03], [0, 0.038], [0.5, 0.03], [Math.PI, 0.024]]) {
      const [s, c] = [Math.sin(turn), Math.cos(turn)];
      const reach = (out: number, y: number): Vec3 => V(side * 0.033 + s * out, y, c * out - 0.008);
      sculpt.add(taperTube([reach(0, -0.094), reach(long * 0.5, -0.094), reach(long, -0.101)], () => stoutness * 0.66, 5, 6), M.feet, feet);
      sculpt.add(taperTube([reach(long, -0.1), reach(long + 0.01, -0.0985), reach(long + 0.015, -0.107)], (t) => stoutness * 0.42 * (1 - t * 0.9), 4, 5), M.eye, feet);
    }
    wings.push({ near, far, folded, side });
  }
  yield;
  sculpt.build();
  root.scale.setScalar(plumage.long / 0.44);
  return { root, body, head, wings, tail, feet };
}

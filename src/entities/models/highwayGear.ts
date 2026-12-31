import { floats, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Joints } from './rig';
import { type Sculpt, lathe } from './shapes';
import { panel, type Point, type RoadKit, tailoring } from './highwayCloth';

const { sin, cos, max, PI } = Math;

/** The raider scavenges armour in pieces. His sword arm gets a spaulder,
 * his leading shin a splint. The bowman's legs are bound in softer puttees. */
export function roadLimbs(s: Sculpt, j: Joints, m: RoadKit, bow: boolean, side: number) {
  const { upper, knee, fore } = side > 0
    ? { upper: j.shoulderL, knee: j.kneeL, fore: j.elbowL }
    : { upper: j.shoulderR, knee: j.kneeR, fore: j.elbowR };
  const { stud, cord } = tailoring(s, upper);
  if (!bow && side < 0) {
    // Overlapping lames keep a dark undercut between the polished rims.
    for (const [y, r] of [[-0.174, 0.095], [-0.122, 0.108], [-0.075, 0.12]]) {
      const height = r === 0.12 ? 0.163 : 0.079;
      s.add(lathe([[0.071, y + 0.01], [r, y], [r, y + 0.015], [r * 0.87, y + 0.069],
        [r * 0.62, y + height * 0.91], [0, y + height]]), m.iron, upper);
      s.add(lathe([[r - 0.009, y], [r + 0.002, y], [r + 0.002, y + 0.009], [r - 0.009, y + 0.01]]),
        m.brass, upper);
      for (const a of [-2.75, -2.12, -1.57, -1, -0.4, 0]) {
        stud(m.brass, [r * sin(a), y + 0.023, r * cos(a)], 0.0054);
      }
    }
  } else {
    // The matching knot is the only colour the two share.
    s.add(lathe([[0.065, -0.186], [0.083, -0.182], [0.084, -0.166], [0.082, -0.156],
      [0.088, -0.136], [0.071, -0.133]]), bow ? m.shade : m.kerchief, upper);
    cord(m.kerchief, 0.006, [side * 0.079, -0.142, -0.027], [side * 0.087, -0.163, 0],
      [side * 0.066, -0.174, 0.049]);
    stud(m.kerchief, [side * 0.084, -0.157, 0], 0.014, [0.7, 1.34, 1]);
  }
  // The shaped splint covers the outer arm and leaves the wrist free.
  if (!bow || side > 0) {
    const cuff = (u: number, v: number): Point => {
      const a = (u - 0.5) * 2.19 + 1.04 * side, radius = 0.054 + 0.015 * v;
      return [radius * sin(a), -0.238 + (0.112 + 0.024 * sin(u * PI)) * v, radius * cos(a)];
    };
    s.add(panel(10, 4, cuff, false), bow ? m.boot : m.iron, fore);
    const onArm = tailoring(s, fore);
    for (const u of [0.12, 0.88]) for (const v of [0.09, 0.9]) onArm.stud(m.brass, cuff(u, v), 0.0047);
  }
  const onBoot = tailoring(s, knee);
  // The archer has a sewn repair
  // on the outside of his right thigh, the swordsman a strapped poleyn.
  const thigh = side > 0 ? j.thighL : j.thighR;
  if (side < 0) {
    const patch = (u: number, v: number): Point => {
      const a = -1.22 + (u - 0.5) * 1.15 + 0.18 * v, r = 0.099 + 0.013 * v;
      return [r * sin(a), -0.322 + v * 0.123 + 0.024 * u, r * cos(a)];
    };
    s.add(panel(8, 4, patch, false), bow ? m.shade : m.boot, thigh);
    const seam = tailoring(s, thigh);
    for (let i = 0; i < 6; i++) {
      const u = 0.07 + i * 0.15;
      seam.cord(m.thread, 0.0017, patch(u, 0.09), patch(u + 0.057, 0.1));
    }
  }
  if (!bow && side > 0) {
    onBoot.stud(m.iron, [0.009, 0.001, 0.053], 0.088, [1.01, 0.91, 0.54]);
    onBoot.stud(m.edge, [0.009, 0.002, 0.068], 0.067, [1, 0.89, 0.57]);
    for (const x of [-0.061, 0.076]) onBoot.stud(m.brass, [x, 0, 0.085], 0.006);
  }
  if (bow) {
    // A helical binding runs from the ankle to the cuff.
    s.add(panel(48, 3, (u, v) => {
      const a = u * 8 * PI, r = 0.064 + 0.022 * u + 0.002 * sin(v * PI);
      return [r * sin(a), -0.383 + 0.176 * u + 0.036 * v, r * cos(a)];
    }, false), m.leather, knee);
  } else if (side > 0) {
    const guard = (u: number, v: number): Point => {
      const a = (u - 0.5) * (1.64 + v * 0.75), r = 0.069 + 0.025 * v;
      return [sin(a) * r, -0.359 + v * (0.23 + 0.083 * sin(u * PI)), r * cos(a) + 0.008 * sin(u * PI)];
    };
    s.add(panel(12, 6, guard, false), m.iron, knee);
    onBoot.cord(m.brass, 0.003, ...Array.from({ length: 9 }, (_, i) => guard(i / 8, 1)));
    for (const u of [0.1, 0.9]) for (const v of [0.09, 0.89]) onBoot.stud(m.brass, guard(u, v), 0.005);
  }
  for (const [h, r] of [[-0.358, 0.072], [-0.189, 0.091]]) {
    s.add(lathe([[r - 0.012, h], [r, h], [r, h + 0.022], [r - 0.013, h + 0.022]]), m.boot, knee);
    onBoot.stud(m.brass, [side * r * 0.78, h + 0.011, r * 0.622], 0.009);
  }
}

// A short shoulder mantle for the woodsman and the raider's knotted
// neckerchief. Leave the upper arms free to draw or lift the cleaver.
function mantle(s: Sculpt, chest: Node, m: RoadKit, bow: boolean) {
  const { stud, cord } = tailoring(s, chest);
  const fold = (u: number, v: number, over = 0): Point => {
    const a = 2 * PI * (u - 0.5), x = sin(a), z = cos(a);
    const front = max(0, z), back = max(0, -z);
    const hang = bow ? 0.109 + 0.247 * back ** 3 + 0.056 * front ** 4
      : 0.063 + 0.112 * front ** 7 + 0.072 * back + 0.04 * max(0, x);
    const ridge = 0.007 * sin(11 * a + 1.2 * v) * (1 - v) + 0.012 * sin(14 * v + 2 * x) * v;
    const t = 1 - v ** 2.1;
    return [x * (0.119 + (bow ? 0.145 : 0.089) * t + ridge + over),
      0.327 - (1 - v) * (hang + 0.036 + x * 0.022 + 0.009 * cos(7 * a)),
      z * (0.106 + 0.072 * t + ridge + over + 0.015 * back * t) + 0.006];
  };
  s.add(panel(48, 14, fold), m.kerchief, chest);
  s.add(panel(48, 3, (u, v) => fold(u, 0.098 * v, 0.003)), m.shade, chest);
  s.add(panel(48, 2, (u, v) => fold(u, 0.101 + v * 0.023, 0.003)), bow ? m.thread : m.boot, chest);
  // Short interrupted stitches follow the cut edge instead of a painted stripe.
  for (let i = 0; i < 30; i++) {
    s.add(panel(2, 1, (u, v) => fold((i + u * 0.53) / 30, 0.046 + v * 0.022, 0.004), false), m.thread, chest);
  }
  // Turn the underside of the hanging hem back into the coat.
  s.add(panel(48, 2, (u, v) => fold(u, 0.06 * (1 - v), -0.045 * (1 - v))), m.shade, chest);
  const pin = fold(0.556, 0.39, 0.008);
  stud(m.brass, pin, 0.027, [1, 1, 0.36], [0, 0.29, 0]);
  stud(m.shade, [pin[0] + 0.002, pin[1], pin[2] + 0.006], 0.019, [1, 1, 0.34], [0, 0.29, 0]);
  cord(m.brass, 0.0028, [pin[0] - 0.012, pin[1] - 0.011, pin[2] + 0.016],
    [pin[0], pin[1], pin[2] + 0.014], [pin[0] + 0.013, pin[1] + 0.014, pin[2] + 0.01]);
}

function waist(s: Sculpt, j: Joints, m: RoadKit, bow: boolean) {
  const { hips } = j;
  const { stud, cord } = tailoring(s, hips);
  // Divided skirts. The upper edges move with the belt, the lower
  // edges turn with each thigh so a raised knee carries its own panel.
  for (const side of [-1, 1]) {
    const leg = side < 0 ? j.thighR : j.thighL;
    const tail = (u: number, v: number, over = 0): Point => {
      const a = PI * (u + (side < 0 ? 1 : 0)), t = 1 - v;
      // The tucked shirt clears the thigh even on the outside of the stride.
      const r = 0.2 + 0.042 * t + 0.013 * sin(PI * t) + over + 0.004 * sin(14 * a + t * 2);
      const split = 0.026 * t ** 2;
      return [sin(a) * (r - split) + side * split,
        0.076 - t * ((bow ? 0.31 : 0.238) + 0.039 * sin(a) + 0.049 * sin(a) ** 2 + 0.009 * cos(a * 8)),
        cos(a) * (r * 0.72 - 0.006 * t)];
    };
    const hang = (geo: ReturnType<typeof panel>, mat: typeof m.shirt) =>
      s.skin(geo, mat, hips, leg, 0, 1);
    const piece = (start: number, end: number, over: number) => {
      const geo = panel(24, 6, (u, v) => tail(u, start + v * (end - start), over), false);
      // Both legs swing from off-centre pivots. Use height instead of
      // distance along the angled hip-to-thigh vector.
      const pos = geo.attributes.position;
      if (pos) {
        const weights = new Float32Array(pos.count);
        for (let i = 0; i < pos.count; i++) weights[i] = Math.min(1, max(0, (0.06 - pos.getY(i)) / 0.19));
        geo.setAttribute('skinK', floats(weights, 1));
      }
      return geo;
    };
    hang(piece(0, 1, 0), bow ? m.shade : m.leather);
    hang(piece(0, 0.092, 0.004), m.boot);
    hang(piece(0.105, 0.127, 0.003), m.kerchief);
  }
  // The belt sits outside the coat and the gathered top of the skirt.
  s.add(lathe([[0.165, 0.035], [0.212, 0.037], [0.202, 0.11], [0.161, 0.116]], 32),
    m.boot, hips, undefined, undefined, [1, 1, 0.76]);
  for (const y of [0.039, 0.103]) {
    const r = y < 0.06 ? 0.213 : 0.205;
    s.add(lathe([[r - 0.009, y], [r, y], [r, y + 0.006], [r - 0.009, y + 0.006]], 32),
      m.leather, hips, undefined, undefined, [1, 1, 0.76]);
  }
  for (let i = 1; i < 16; i++) {
    const a = i * PI / 8;
    stud(m.brass, [0.208 * sin(a), 0.074, 0.159 * cos(a)], 0.005);
  }
  for (const side of [-1, 1]) {
    s.add(shapes.box(0.009, 0.062, 0.013), m.brass, hips, [side * 0.045, 0.074, 0.164]);
    s.add(shapes.box(0.089, 0.008, 0.013), m.brass, hips, [0, 0.074 + 0.027 * side, 0.164]);
  }
  s.add(shapes.box(0.061, 0.007, 0.009), m.brass, hips, [-0.017, 0.074, 0.172]);
  // Soft wallet with its flap folded over the strap and secured by a stud.
  stud(m.boot, [0.146, 0.011, 0.127], 0.079, [1, 1.12, 0.55], [0, 0.46, 0.06]);
  stud(m.leather, [0.154, 0.043, 0.145], 0.075, [1, 0.73, 0.44], [0, 0.46, 0.06]);
  cord(m.boot, 0.011, [0.143, 0.081, 0.114], [0.17, 0.042, 0.174], [0.168, 0.001, 0.169]);
  stud(m.brass, [0.171, 0.01, 0.179], 0.008);
}

export function roadCoat(s: Sculpt, j: Joints, m: RoadKit, bow: boolean) {
  const { chest, spine } = j;
  const { stud } = tailoring(s, chest);
  // Overlapping riveted leather scales cover the brigand's flanks.
  // Bind each row to the same two joints and weights as the jerkin.
  if (!bow) for (const side of [-1, 1]) {
    for (let row = 0; row < 4; row++) {
      const scale = (u: number, v: number): Point => {
        const a = (u - 0.5) * 1.02 + side * 1.04;
        const y = 0.111 + row * 0.05 + v * 0.064 - 0.013 * sin(u * PI);
        const r = 0.184 + 0.104 * y + 0.015 * (1 - v);
        return [sin(a) * r, y, cos(a) * 0.71 * r];
      };
      s.skin(panel(9, 4, scale, false), row % 2 ? m.leather : m.boot, spine, chest, 0.12, 0.31);
      s.skin(panel(9, 1, (u, v) => scale(u, v * 0.055 - 0.05), false), m.brass, spine, chest, 0.12, 0.31);
    }
  }
  // Broad leather baldric over the breast and around the back.
  for (const side of [-1, 1]) {
    const strap = (u: number, v: number, lift: number): Point => {
      const x = (v - 0.5) * 0.333 + (u - 0.5) * 0.068 * side;
      const y = 0.017 + 0.412 * v;
      const radius = 0.176 + 0.047 * v;
      const tuck = side < 0 ? 0.02 * max(0, (v - 0.74) / 0.26) : 0;
      return [x, y, side * (0.69 * Math.sqrt(max(0, radius * radius - x * x)) + 0.009 + lift - tuck)];
    };
    const lay = (g: ReturnType<typeof panel>, mat: typeof m.boot) => s.skin(g, mat, spine, chest, 0.12, 0.31);
    lay(panel(5, 18, (u, v) => strap(u, v, 0), false), m.boot);
    for (const k of [0.045, 0.906]) {
      lay(panel(1, 18, (u, v) => strap(k + u * 0.046, v, 0.002), false), m.leather);
    }
    for (let i = 0; i < 4; i++) {
      const a = side * (0.38 + 0.167 * i);
      for (const y of [-0.052, 0.007, 0.066]) {
        const r = 0.192 + (y + 0.052) * 0.14;
        stud(m.brass, [r * sin(a), y, r * 0.7 * cos(a)], 0.0046);
      }
    }
  }
  s.add(shapes.torus(0.031, 0.005, 6, 14), m.brass, chest, [0.072, 0.081, 0.151], [0, 0.24, -0.7], [1.1, 0.8, 1]);
  waist(s, j, m, bow);
  mantle(s, chest, m, bow);
}

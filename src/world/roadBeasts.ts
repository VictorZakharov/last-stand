// Small articulated animals for the forest margins. Merge the coat, eyes and
// markings per joint so a twitch doesn't require rebuilding a skin.
import { Color, floats, LitMaterial, Node, Vec3, type Geometry } from '../engine/api/index';
import { sphere } from '../engine/api/shapes/index';
import { rowsSurface } from '../entities/models/rowSurface';
import { Sculpt, taperTube } from '../entities/models/shapes';

type Point = [number, number, number];
const cream = 0xe9dfcc, eye = 0x211811;

function coat() {
  const sculpt = new Sculpt().shareCorners();
  const mat = new LitMaterial({ vertexColors: true, roughness: 0.91 });
  function dyed(g: Geometry, hue: number) {
    const tone = new Color(hue), normals = g.attributes.normal;
    const colors = new Float32Array(normals.count * 3);
    for (let i = 0; i < normals.count; i++) {
      const light = 0.88 + 0.12 * normals.getY(i);
      colors[i * 3] = tone.r * light;
      colors[i * 3 + 1] = tone.g * light;
      colors[i * 3 + 2] = tone.b * light;
    }
    g.setAttribute('color', floats(colors, 3));
    return g;
  }
  function egg(j: Node, hue: number, at: Point, size: Point, tilt = 0, lean = 0) {
    const small = Math.max(...size) < 0.022;
    sculpt.add(dyed(sphere(1, small ? 7 : 10, small ? 5 : 7), hue), mat, j, at, [tilt, 0, lean], size);
  }
  function limb(j: Node, hue: number, line: Point[], widths: number[]) {
    sculpt.add(dyed(taperTube(line.map(p => new Vec3(...p)), t => {
      const u = t * (widths.length - 1), i = Math.min(widths.length - 2, Math.floor(u));
      return widths[i] + (u - i) * (widths[i + 1] - widths[i]);
    }, line.length * 3, 8), hue), mat, j);
  }
  // Cross sections run from tail to nose. Keep the spine, rib cage and
  // tucked belly on one continuous surface with a darker dorsal stripe.
  function mantle(j: Node, sections: [number, number, number, number][], colors: Point) {
    const [back, side, underside] = colors.map(hue => new Color(hue));
    const steps = 20, tone = new Color();
    const geometry = rowsSurface(sections.map(([z, y, width, depth]) =>
      Array.from({ length: steps + 1 }, (_, i) => {
        const a = -Math.PI * 2 * i / steps, c = Math.cos(a);
        return new Vec3(Math.sin(a) * width * (1 - 0.1 * c), y + c * depth, z);
      })));
    const rgb = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < rgb.length / 3; i++) {
      const a = Math.PI * 2 * (i % (steps + 1)) / steps;
      const c = Math.cos(a), row = Math.floor(i / (steps + 1));
      const grain = Math.sin(row * 13.5 + Math.cos(a * 9) * 8);
      tone.copy(side).lerp(back, Math.max(0, c) ** 2)
        .lerp(underside, Math.min(1, Math.max(0, (-c - 0.47 + grain * 0.055) * 2.4)));
      const v = (0.93 + c * 0.07) * (1 + 0.07 * grain);
      rgb.set([tone.r * v, tone.g * v, tone.b * v], i * 3);
    }
    geometry.setAttribute('color', floats(rgb, 3));
    sculpt.add(geometry, mat, j);
  }
  return { egg, limb, mantle, build: () => sculpt.build() };
}

// Village Life's rabbit (world/beasts/rabbit.ts), using its crouching
// landmarks and coat without the full pet sculpt and fur worker.
export function woodRabbit() {
  const { egg, limb, mantle, build } = coat();
  const root = new Node(), body = new Node(), head = new Node(), hind = new Node(), fore = new Node();
  root.name = 'Wood rabbit';
  root.scale.setScalar(1.3);
  root.add(body, hind, fore);
  body.add(head);
  const back = 0x7a5c3f, flank = 0x9a8062, nape = 0xa8683a;
  mantle(body, [
    [-0.146, 0.085, 0, 0], [-0.13, 0.09, 0.036, 0.041], [-0.095, 0.096, 0.056, 0.065],
    [-0.058, 0.099, 0.059, 0.07], [-0.018, 0.096, 0.052, 0.063], [0.023, 0.093, 0.044, 0.055],
    [0.052, 0.096, 0.041, 0.052], [0.078, 0.113, 0.032, 0.04], [0.108, 0.127, 0, 0],
  ], [0x563e30, 0x96704d, 0xe5d4b9]);
  egg(body, 0xfbf7ee, [0, 0.099, -0.149], [0.021, 0.024, 0.021]);
  limb(body, nape, [[0, 0.098, 0.072], [0, 0.14, 0.106]], [0.034, 0.0255]);
  head.position.set(0, 0.146, 0.108);
  egg(head, back, [0, 0.014, 0.016], [0.0262, 0.0272, 0.0335]);
  egg(head, cream, [0, -0.0035, 0.038], [0.0165, 0.013, 0.02]);
  const nose = new Node();
  head.add(nose);
  nose.position.set(0, 0.004, 0.054);
  egg(nose, 0x764639, [0, 0, 0.0055], [0.0056, 0.0036, 0.0036]);
  const ears = [1, -1].map(s => {
    const ear = new Node();
    head.add(ear);
    ear.position.set(s * 0.0125, 0.038, 0.004);
    egg(ear, 0x4e3729, [0, 0.053, 0], [0.013, 0.056, 0.006]);
    egg(ear, flank, [0, 0.045, 0], [0.0135, 0.055, 0.0068]);
    egg(ear, 0xbd7a69, [0, 0.049, 0.004], [0.009, 0.045, 0.004]);
    egg(head, 0xc7ac85, [s * 0.022, 0.019, 0.03], [0.0075, 0.011, 0.012]);
    egg(nose, cream, [s * 0.007, -0.004, 0], [0.008, 0.007, 0.007]);
    for (let k = 0; k < 3; k++) {
      limb(nose, 0xdbc59f, [[s * 0.01, -0.003, 0.002], [s * 0.027, k * 0.004 - 0.006, 0.004],
        [s * 0.044, k * 0.009 - 0.012, -0.001]], [0.00055, 0.00038, 0.00008]);
    }
    egg(head, flank, [s * 0.0155, 0.0065, 0.026], [0.015, 0.017, 0.02]);
    egg(head, eye, [s * 0.024, 0.0205, 0.029], [0.0072, 0.0076, 0.008]);
    egg(head, cream, [s * 0.0296, 0.023, 0.032], [0.0016, 0.0016, 0.0016]);
    egg(body, flank, [s * 0.044, 0.079, -0.048], [0.027, 0.052, 0.055]);
    limb(hind, back, [[s * 0.044, 0.067, -0.038], [s * 0.046, 0.017, -0.079]], [0.017, 0.0095]);
    egg(hind, flank, [s * 0.046, 0.011, -0.034], [0.012, 0.011, 0.056]);
    limb(fore, flank, [[s * 0.026, 0.088, 0.066], [s * 0.03, 0.05, 0.05], [s * 0.024, 0.011, 0.079]],
      [0.017, 0.012, 0.009]);
    egg(fore, cream, [s * 0.024, 0.009, 0.087], [0.01, 0.009, 0.018]);
    return ear;
  });
  build();
  return { root, body, head, ears, nose, fore, hind };
}

export function roeDoe() {
  const { egg, limb, mantle, build } = coat();
  const root = new Node(), neck = new Node(), head = new Node();
  root.name = 'Roe doe';
  const russet = 0x8d502f, ochre = 0xa76b41, hoof = 0x32261e;
  mantle(root, [
    [-0.46, 0.641, 0, 0], [-0.437, 0.655, 0.067, 0.096], [-0.38, 0.657, 0.13, 0.155],
    [-0.29, 0.663, 0.164, 0.183], [-0.21, 0.665, 0.153, 0.172], [-0.12, 0.647, 0.148, 0.175],
    [0.01, 0.625, 0.162, 0.193], [0.122, 0.613, 0.17, 0.204], [0.215, 0.616, 0.16, 0.215],
    [0.282, 0.62, 0.147, 0.217], [0.36, 0.627, 0.119, 0.178], [0.405, 0.646, 0.085, 0.111],
    [0.443, 0.671, 0, 0],
  ], [0x623521, 0xa95f35, 0xdbc5a7]);
  egg(root, 0xe5d3b7, [0, 0.644, -0.413], [0.093, 0.117, 0.058], 0.16);
  const tail = new Node();
  root.add(neck);
  neck.position.set(0, 0.661, 0.304);
  limb(neck, ochre, [[0, -0.035, -0.043], [0, 0.068, 0.036], [0, 0.195, 0.113],
    [0, 0.302, 0.163], [0, 0.41, 0.18]], [0.133, 0.124, 0.088, 0.066, 0.061]);
  limb(neck, 0x71402a, [[0, 0.084, -0.073], [0, 0.22, 0.037], [0, 0.33, 0.11],
    [0, 0.414, 0.119]], [0.02, 0.028, 0.017, 0.024]);
  limb(neck, 0xe3c89f, [[0, 0.208, 0.193], [0, 0.278, 0.211], [0, 0.36, 0.231]],
    [0.01, 0.033, 0.017]);
  neck.add(head);
  head.position.set(0, 0.397, 0.179);
  mantle(head, [
    [-0.071, 0.042, 0, 0], [-0.048, 0.036, 0.058, 0.07], [-0.005, 0.03, 0.077, 0.099],
    [0.036, 0.02, 0.084, 0.106], [0.083, 0.017, 0.082, 0.089], [0.12, 0.008, 0.064, 0.068],
    [0.164, -0.008, 0.046, 0.05], [0.203, -0.021, 0.043, 0.041], [0.236, -0.022, 0.032, 0.029],
    [0.245, -0.025, 0, 0],
  ], [0x67452f, 0x9b643e, 0xe7d6bc]);
  const jaw = new Node(), ears: Node[] = [];
  head.add(jaw);
  jaw.position.set(0, -0.055, 0.077);
  egg(jaw, 0xf2e3ca, [0, -0.009, 0.073], [0.039, 0.018, 0.086], 0.07);
  egg(head, 0x281f1a, [0, -0.018, 0.232], [0.041, 0.028, 0.026]);
  root.add(tail);
  tail.position.set(0, 0.731, -0.431);
  egg(tail, 0xe6d3b2, [0, -0.042, -0.02], [0.021, 0.058, 0.017], 0.39);
  for (const s of [-1, 1]) {
    const ear = new Node();
    ear.position.set(s * 0.054, 0.084, 0);
    head.add(ear);
    ears.push(ear);
    egg(ear, 0x553427, [0, 0.09, 0], [0.041, 0.098, 0.022]);
    egg(ear, ochre, [0, 0.078, 0], [0.043, 0.093, 0.023]);
    egg(ear, 0xdbc1a3, [0, 0.087, 0.011], [0.033, 0.078, 0.015]);
    egg(ear, 0x865545, [0, 0.071, 0.019], [0.022, 0.056, 0.009]);
    egg(head, 0x100f0e, [s * 0.024, -0.014, 0.25], [0.009, 0.006, 0.006]);
    egg(head, 0xdcb98d, [s * 0.068, 0.044, 0.09], [0.016, 0.024, 0.031], 0.1);
    egg(head, 0x311f17, [s * 0.073, 0.046, 0.094], [0.016, 0.018, 0.024]);
    egg(head, 0x15110e, [s * 0.082, 0.046, 0.099], [0.009, 0.012, 0.016]);
    egg(head, cream, [s * 0.089, 0.052, 0.104], [0.003, 0.003, 0.003]);
    egg(head, 0x70422b, [s * 0.064, 0.068, 0.084], [0.014, 0.009, 0.033], 0.16);
    for (const rear of [true, false]) {
      const x = s * 0.091, z = (rear ? -0.28 : 0.27) + s * 0.04;
      egg(root, russet, [x, rear ? 0.591 : 0.551, z], [0.074, 0.207, rear ? 0.119 : 0.081], rear ? -0.25 : 0.09);
      limb(root, ochre, [[x, 0.531, z], [x, 0.39, z + (rear ? 0.065 : -0.025)],
        [x, 0.25, z + (rear ? -0.069 : 0.01)], [x, 0.09, z - 0.021], [x, 0.048, z]],
        [0.062, rear ? 0.045 : 0.033, 0.028, 0.016, 0.021]);
      for (const toe of [-1, 1]) {
        egg(root, hoof, [x + toe * 0.012, 0.025, z + 0.014], [0.013, 0.024, 0.038], 0.19);
      }
    }
  }
  build();
  return { root, neck, head, ears, jaw, tail };
}

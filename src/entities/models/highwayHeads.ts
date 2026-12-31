import type { Node } from '../../engine/api/index.ts';
import { lathe, type Sculpt } from './shapes';
import { panel, type Point, type RoadKit, tailoring } from './highwayCloth';

const { cos, sin, max, PI } = Math;

// The hood is cut around the face. The brow projects over the eyes and
// the back sags away from the skull, finishing in a folded point.
function hood(s: Sculpt, head: Node, m: RoadKit) {
  const { cord } = tailoring(s, head);
  const shell = (u: number, v: number, trim = 0): Point => {
    const a = (u - 0.5) * 2 * PI, x = sin(a), y = cos(a);
    const crown = max(0, y);
    const r = (1 - 0.99 * v ** 4) * (1 + 0.17 * sin(PI * v) + 0.024 * cos(9 * a + v * 5));
    const front = 0.049 + 0.112 * crown ** 2 + 0.039 * crown ** 24;
    return [x * (0.124 * r + trim) + 0.04 * v ** 3,
      0.012 + y * ((0.152 - 0.071 * crown * (1 - v) ** 5) * r + trim) - 0.067 * v ** 4,
      front * (1 - v) - 0.247 * v + 0.005 * sin(4 * a) * (1 - v)];
  };
  s.add(panel(40, 16, shell), m.kerchief, head);
  // Turned lining below the brim. Both edges close onto the hood.
  s.add(panel(40, 3, (u, v) => shell(u, 0.12 * v, 0.003 + 0.004 * sin(v * PI))), m.shade, head);
  s.add(panel(40, 2, (u, v) => shell(u, 0.125 + 0.017 * v, 0.003)), m.thread, head);
  s.add(panel(40, 4, (u, v) => shell(u, 0.3 * (1 - v), -0.018 + v * 0.022)), m.shade, head);
  for (const u of [0.395, 0.605]) {
    cord(m.shade, 0.0028, ...Array.from({ length: 12 }, (_, i) => shell(u, 0.15 + 0.074 * i, 0.001)));
  }
}

// A scavenged iron cap with a beaten crown, intersecting straps and
// separate cheek pieces hung from the brow band on leather hinges.
function helmet(s: Sculpt, head: Node, m: RoadKit) {
  const { stud, cord } = tailoring(s, head);
  const dome = (u: number, v: number, extra = 0): Point => {
    const a = 2 * PI * u, r = cos(v * 1.565) + extra;
    return [0.128 * r * sin(a), 0.061 + 0.127 * sin(v * 1.565) - 0.035 * (1 - v) ** 4 * (1 - cos(a)),
      0.144 * r * cos(a) - 0.009];
  };
  s.add(panel(32, 10, dome), m.iron, head);
  s.add(panel(40, 4, (u, v) => dome(u, v * 0.146, 0.044)), m.boot, head);
  for (const h of [0, 0.139]) s.add(panel(40, 2, (u, v) => dome(u, h + v * 0.02, 0.057)), m.brass, head);
  for (let k = 0; k < 16; k++) {
    stud(m.brass, dome(k / 16, 0.078, 0.055), 0.005);
    if (k % 4) continue;
    s.add(panel(4, 10, (u, v) => dome(k / 16 + (u - 0.5) * (0.029 + 0.045 * v ** 4), v, 0.063 - 0.045 * v), false),
      m.edge, head, [0, 0.004, 0]);
  }
  stud(m.brass, [0, 0.189, -0.009], 0.017, [1, 0.52, 1]);
  for (const side of [-1, 1]) {
    const edge = (u: number, v: number): Point => {
      const a = side * 1.34 + (u - 0.5) * (0.71 + 0.48 * v);
      return [sin(a) * (0.118 + v * 0.008), -0.063 + 0.125 * v + 0.024 * (2 * u - 1) ** 2,
        cos(a) * 0.133 + 0.022 * (1 - v)];
    };
    s.add(panel(10, 5, edge, false), m.iron, head);
    cord(m.brass, 0.0035, ...[0, 0.25, 0.5, 0.75, 1].map(u => edge(u, 0)));
    for (const u of [0.16, 0.84]) stud(m.edge, edge(u, 0.19), 0.0046);
  }
}

export function highwayHead(s: Sculpt, head: Node, m: RoadKit, archer: boolean) {
  const { stud, cord } = tailoring(s, head);
  s.add(lathe([[0, -0.122], [0.075, -0.089], [0.097, -0.036], [0.105, 0.014], [0.101, 0.042],
    [0.107, 0.068], [0.099, 0.106], [0.07, 0.143], [0, 0.164]], 32), m.skin, head, undefined, undefined, [1, 1, 1.055]);
  stud(m.skin, [0, 0.02, 0.104], 0.016, [1, 2.4, 1.48]);
  for (const a of [-1, 1]) {
    const roll = a * (archer ? 0.12 : 0.21), rot: Point = [0, a * 0.36, roll];
    const eye: Point = [a * 0.039, 0.036, 0.098];
    stud(m.shade, eye, 0.025, [1.07, 0.47, 0.37], rot);
    stud(m.thread, [eye[0], 0.036, 0.1], 0.019, [1, 0.31, 0.39], rot);
    stud(m.dark, [a * 0.039, 0.036, 0.108], 0.007, [1, 1.04, 0.47], rot);
    stud(m.edge, [a * 0.039 - 0.002, 0.038, 0.111], 0.00165);
    cord(m.dark, 0.0031, [a * 0.017, 0.036, 0.107], [a * 0.04, 0.043, 0.105], [a * 0.064, 0.04, 0.089]);
    cord(m.dark, 0.007, [a * 0.014, 0.048, 0.105], [a * 0.047, 0.058, 0.099], [a * 0.079, 0.052, 0.063]);
    stud(m.skin, [a * 0.048, 0.014, 0.079], 0.032, [1.17, 0.47, 0.42], rot);
    stud(m.dark, [a * 0.092, 0.033, 0.028], 0.025, [0.66, 2.4, 1.47]);
  }
  // Bias-cut wrap. Pinch it across the nose and gather at the nape.
  const wrap = (u: number, v: number, over = 0): Point => {
    const a = (u - 0.5) * 2 * PI, nose = max(0, cos(a)) ** 20;
    const r = 0.114 - 0.019 * (1 - v) ** 3 + 0.004 * sin(14 * v + 2 * sin(a)) + over;
    return [r * sin(a), -0.115 + 0.125 * v + 0.018 * nose * v - 0.014 * sin(2 * a) * (1 - v),
      (r + 0.012 + 0.013 * nose - 0.013 * v ** 7) * cos(a) + 0.005];
  };
  s.add(panel(40, 12, wrap), archer ? m.boot : m.kerchief, head);
  s.add(panel(40, 2, (u, v) => wrap(u, 0.945 + 0.055 * v, 0.002)), m.shade, head);
  // A folded edge crosses below the nose and tucks beneath one cheek.
  for (const h of [0.35, 0.61]) {
    s.add(panel(20, 4, (u, v) => wrap(0.27 + 0.46 * u,
      h + 0.18 * (u - 0.5) - 0.09 * sin(u * PI) + 0.085 * v, 0.006 * sin(v * PI)), false),
      archer ? m.leather : m.shade, head);
  }
  if (archer) hood(s, head, m);
  else helmet(s, head, m);
}

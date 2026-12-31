// Lunaveil, the Thornwood's queen of moths: a pale furred mantle, a banded abdomen, a small ivory mask between great
// faceted eyes, a crescent for a crown. Everything here is made in the boss sculpt workers.
import { Color, floats, Quat, Vec3, type Geometry, type Node, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { together } from '../../../form/forged';
import { tinted, type Pieces } from '../../../form/pieces';
import { EYES } from '../../../../../core/moonWing';
import { taperTube } from '../../../shapes';
import { Fur } from './fur';
import { HOVER, mothRig, type MothRig } from './rig';
import { eyeOn, forewing, hindwing } from './wings';

const ink = 0x171128, night = 0x1d1c48, marine = 0x125a66, dusk = 0x4b3676;
const gold = 0xe0a24a, pale = 0xffe0a6, ivory = 0xf6ecd6, pearl = 0xe3dcf2, lilac = 0x9c86c8;
const pi = Math.PI;
const colour = new Color();
/** an even share of 0..1 for tuft `i`, the same at every build */
const share = (i: number, salt = 1): number => {
  const x = Math.sin(i * 127.1 * salt + 311.7) * 43758.5;
  return x - Math.floor(x);
};

function dye(g: Geometry, hex: number): Geometry {
  colour.setHex(hex);
  return tinted(g, [colour.r, colour.g, colour.b]);
}

function oval(hex: number, at: Vec3Tuple, size: Vec3Tuple, tilt = 0): Geometry {
  return dye(shapes.sphere(1, 16, 11).scale(...size).rotateZ(tilt).translate(...at), hex);
}

/** A limb or a horn along `line`, `r` thick at its root and `end` of that at its tip. */
function stem(hex: number, r: number, end: number, line: Vec3Tuple[], radial = 6): Geometry {
  return dye(taperTube(line.map(p => new Vec3(...p)), t => r * (1 - (1 - end) * t), (line.length - 1) * 4, radial), hex);
}

/** thick in its middle, a point at both ends */
function crescent(hex: number, r: number, line: Vec3Tuple[]): Geometry {
  return dye(taperTube(line.map(p => new Vec3(...p)), t => 0.004 + r * Math.sin(pi * t) ** 0.8, 18, 7), hex);
}

/** The coat over her back and shoulders, down to the waist, parted before the heart. */
function mantle(): Geometry {
  const fur = new Fur();
  fur.coat(900, new Vec3(0, -0.03, -0.03), new Vec3(0.37, 0.52, 0.37), (at, out, i) => {
    if (at.z > 0.12 && Math.abs(at.x) < 0.21 && at.y < 0.12 && at.y > -0.42) return null;
    const own = share(i), back = Math.max(0, -out.z);
    const way = out.clone().add(new Vec3(0, -0.85, -0.25 - 0.3 * back)).normalize();
    // (a pale stripe down her spine between two dusky ones, as a sphinx moth's)
    const spine = Math.abs(at.x) < 0.1 && back > 0.3;
    const dark = Math.abs(at.x) < 0.22 && back > 0.3;
    return {
      way, long: 0.19 + 0.13 * own, wide: 0.034, droop: 0.24,
      root: spine ? lilac : dark ? ink : dusk, tip: spine ? ivory : dark ? dusk : own > 0.5 ? pearl : lilac,
    };
  });
  return fur.geometry();
}

/** The ruff: three tiers of long tufts all the way round her neck, the outer ones lying over her shoulders. */
function ruff(): Geometry {
  const fur = new Fur();
  for (let tier = 0; tier < 3; tier++) {
    const count = 62 + 14 * tier;
    for (let i = 0; i < count; i++) {
      const own = share(i, tier + 2), a = (i + 0.5 * tier + 0.3 * own) / count * pi * 2;
      const x = Math.cos(a), z = Math.sin(a), front = Math.max(0, z);
      const at = new Vec3((0.2 + 0.07 * tier) * x, 0.34 - 0.075 * tier, -0.01 + (0.19 + 0.06 * tier) * z);
      const way = new Vec3(x, 0.42 - 0.42 * tier - 0.5 * front, z * 0.95);
      const long = (0.24 + 0.075 * tier + 0.08 * own) * (1 - 0.25 * front);
      fur.add({ at, way, long, wide: 0.036, droop: 0.42, root: tier === 2 ? gold : pale, tip: ivory });
    }
  }
  return fur.geometry();
}

/** where her abdomen's middle runs at `t` of its length, from its first joint, and how thick it is there */
const waist = (t: number): Vec3 => new Vec3(0, -1.12 * t, -0.3 * t - 0.34 * t * t);
const girth = (t: number): number => 0.31 * (1 - 0.86 * t ** 1.7) * (0.78 + 0.22 * Math.min(1, t * 5)) + 0.02;
const SEGMENTS = 9, ON_FIRST = 4;

/** Her abdomen's plates, the first ones or the rest: each a dark ring overlapping the next, edged in gold. */
function plates(last: boolean, from: Vec3): Geometry {
  const parts: Geometry[] = [];
  for (let i = last ? ON_FIRST : 0; i < (last ? SEGMENTS : ON_FIRST); i++) {
    const t = i / SEGMENTS, at = waist(t).sub(from), next = waist(t + 1 / SEGMENTS).sub(from), r = girth(t);
    const lean = Math.atan2(at.z - next.z, at.y - next.y);
    const seat = (g: Geometry): Geometry => g.rotateX(lean).translate(at.x, at.y, at.z);
    parts.push(dye(seat(shapes.sphere(1, 18, 9).scale(r, 0.115, r)), i % 2 ? night : marine));
    parts.push(dye(seat(shapes.torus(r * 0.93, 0.013, 5, 22).rotateX(pi / 2).translate(0, -0.052, 0)), gold));
  }
  return together(parts);
}

/** ...and the band of fur in each seam, lying back over the next plate. */
function bands(last: boolean, from: Vec3): Geometry {
  const fur = new Fur();
  for (let i = last ? ON_FIRST : 0; i < (last ? SEGMENTS : ON_FIRST); i++) {
    const t = (i + 0.35) / SEGMENTS, middle = waist(t).sub(from), r = girth(t) * 0.93;
    const count = Math.round(16 + 84 * r);
    for (let k = 0; k < count; k++) {
      const a = (k + 0.5 * (i % 2)) / count * pi * 2, own = share(k, i + 5);
      const out = new Vec3(Math.cos(a), 0, Math.sin(a));
      fur.add({
        at: middle.clone().addScaledVector(out, r), way: out.clone().add(new Vec3(0, -1.25, -0.5 - t)), out,
        long: 0.13 + 0.06 * own, wide: 0.025, droop: 0.1, root: i % 2 ? dusk : lilac, tip: i % 2 ? lilac : ivory,
      });
    }
  }
  return fur.geometry();
}

/** A leg along `line`: its thigh, shin and foot each slimmer than the last, a gold cuff at each bend, spurs down it. */
function leg(line: Vec3Tuple[], r: number): Geometry[] {
  const [hip, knee, ankle, toe, tip] = line;
  const parts = [
    stem(ink, r, 0.72, [hip, knee]), stem(marine, r * 0.74, 0.55, [knee, ankle]),
    stem(ivory, r * 0.44, 0.3, [ankle, toe, tip], 5),
    oval(gold, knee, [r * 0.95, r * 0.95, r * 0.95]), oval(gold, ankle, [r * 0.58, r * 0.58, r * 0.58]),
  ];
  for (let i = 0; i < 3; i++) {
    const t = 0.35 + 0.22 * i;
    const [x, y, z] = [0, 1, 2].map(k => knee[k] + (ankle[k] - knee[k]) * t);
    parts.push(stem(pale, r * 0.24, 0.1, [[x, y, z], [x + 0.05, y - 0.05, z - 0.07]], 4));
  }
  return parts;
}

const FORELEG: Vec3Tuple[] = [[0, 0, 0], [0.27, -0.06, 0.2], [0.34, -0.42, 0.34], [0.2, -0.7, 0.4], [0.12, -0.78, 0.5]];
const MIDLEG: Vec3Tuple[] = [[0, 0, 0], [0.32, -0.06, 0.05], [0.44, -0.46, 0.02], [0.36, -0.84, 0.06], [0.33, -0.94, 0.16]];
const HINDLEG: Vec3Tuple[] = [
  [-0.03, -0.08, -0.12], [0.25, -0.17, -0.24], [0.4, -0.58, -0.4], [0.38, -1.02, -0.48], [0.4, -1.14, -0.4],
];

/** A feathered antenna: a gold spine arching up and out, and a comb of fine barbs either side of it. */
const FEELER = (t: number): Vec3 => new Vec3(0.92 * t, 1.02 * t - 0.42 * t * t, 0.24 * t - 0.42 * t * t);
function comb(): Geometry {
  const fur = new Fur();
  const count = 24;
  for (let i = 0; i < count; i++) {
    const t = 0.07 + 0.9 * i / (count - 1), at = FEELER(t);
    const along = FEELER(t + 0.02).sub(FEELER(t - 0.02)).normalize();
    const across = along.clone().cross(new Vec3(0, 0, 1)).normalize();
    const long = 0.3 * Math.sin(pi * Math.min(1, 0.12 + 0.86 * t)) ** 0.7;
    for (const s of [-1, 1]) {
      const way = across.clone().multiplyScalar(s).addScaledVector(along, 0.55).add(new Vec3(0, 0, 0.18));
      fur.add({ at, way, out: new Vec3(0, 0.3, 1), long, wide: 0.017, droop: 0.12, root: gold, tip: ivory });
    }
  }
  return fur.geometry();
}

/** A moth's eye: a jewel of many small faces, teal at its rim and lit in its depths. */
function eye(): Geometry {
  const g = shapes.icosahedron(1, 4);
  const round = g.index ? g.toNonIndexed() : g;
  round.scale(0.118, 0.182, 0.13).rotateZ(-0.46).translate(0.186, 0.045, 0.155);
  round.computeVertexNormals();
  const p = round.attributes.position, tones = new Float32Array(p.count * 3);
  const rim = new Color(0x061626), deep = new Color(0x1fae9f), glint = new Color(0xb6ffe6), tone = new Color();
  for (let i = 0; i < p.count; i += 3) {
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    const low = Math.max(0, Math.min(1, (0.17 - y) / 0.3)), front = Math.max(0, Math.min(1, (z - 0.12) / 0.18));
    tone.copy(rim).lerp(deep, low ** 1.5 * front).lerp(glint, 0.6 * low ** 5 * front);
    tone.multiplyScalar(0.86 + 0.28 * share(i / 3));
    for (let k = 0; k < 3; k++) tone.toArray(tones, (i + k) * 3);
  }
  round.setAttribute('color', floats(tones, 3));
  return round;
}

function mask(): Geometry {
  const curl: Vec3Tuple[] = [];
  // (her tongue, coiled under her chin as a moth's is)
  for (let i = 0; i <= 22; i++) {
    const t = i / 22, a = 1.9 - t * pi * 4.4, r = 0.105 * (1 - 0.8 * t);
    curl.push([0, -0.3 + r * Math.sin(a), 0.3 + r * Math.cos(a)]);
  }
  return together([
    oval(ink, [0, 0.03, 0], [0.27, 0.27, 0.25]),
    oval(ivory, [0, -0.03, 0.135], [0.125, 0.27, 0.165]),
    oval(ivory, [0, 0.15, 0.14], [0.17, 0.12, 0.12]),
    stem(gold, 0.03, 0.25, [[0, 0.27, 0.23], [0, 0.1, 0.305], [0, -0.13, 0.3], [0, -0.26, 0.2]], 6),
    dye(taperTube(curl.map(p => new Vec3(...p)), t => 0.02 * (1 - 0.6 * t), 40, 5), gold),
    // the crown: a crescent moon standing on a band over her brow
    crescent(gold, 0.046, Array.from({ length: 13 }, (_, i): Vec3Tuple => {
      const a = pi * (0.8 + 1.4 * i / 12);
      return [0.2 * Math.cos(a), 0.53 + 0.2 * Math.sin(a), 0.16];
    })),
    crescent(gold, 0.026, [[-0.27, 0.12, 0.1], [-0.16, 0.265, 0.2], [0, 0.3, 0.24], [0.16, 0.265, 0.2], [0.27, 0.12, 0.1]]),
  ]);
}

/** ...the lids over each eye, a stroke of gold under it, and the crown's rays, on one side. */
const brow = (): Geometry => together([
  crescent(ink, 0.036, [[0.07, 0.13, 0.28], [0.17, 0.25, 0.25], [0.29, 0.22, 0.13], [0.32, 0.1, 0.03]]),
  crescent(gold, 0.018, [[0.075, 0.0, 0.29], [0.14, -0.14, 0.25], [0.25, -0.12, 0.14], [0.31, 0.0, 0.05]]),
  stem(gold, 0.027, 0.1, [[0.13, 0.26, 0.17], [0.2, 0.42, 0.13], [0.3, 0.56, 0.05]], 5),
  stem(pale, 0.021, 0.1, [[0.2, 0.2, 0.14], [0.31, 0.32, 0.06], [0.44, 0.4, -0.05]], 5),
]);

/** Down over the crown of her head and her cheeks. */
function hood(): Geometry {
  const fur = new Fur();
  fur.coat(240, new Vec3(0, 0.03, -0.01), new Vec3(0.24, 0.25, 0.23), (at, out, i) => {
    if (at.z > 0.08) return null;
    const own = share(i, 3);
    return {
      way: out.clone().add(new Vec3(0, -0.25, -0.75)), long: 0.13 + 0.09 * own, wide: 0.028, droop: 0.25,
      root: dusk, tip: own > 0.45 ? pearl : ivory,
    };
  });
  for (let i = 0; i < 14; i++) {
    const s = i % 2 ? 1 : -1, t = Math.floor(i / 2) / 6;
    fur.add({
      at: new Vec3(s * (0.08 + 0.12 * t), -0.2 + 0.09 * t, 0.17 - 0.1 * t), way: new Vec3(s * (0.4 + t), -0.75, 0.5 - 0.5 * t),
      out: new Vec3(s, 0, 0.6), long: 0.17 + 0.05 * share(i, 7), wide: 0.036, root: pale, tip: ivory,
    });
  }
  return fur.geometry();
}

/** The ribs that close over her heart from one side, hooked together before it. */
const cage = (): Geometry => together([0, 1, 2, 3].flatMap((i): Geometry[] => {
  const y = 0.12 - 0.135 * i;
  return [
    crescent(i % 2 ? marine : gold, 0.034 - 0.003 * i, [[0.05, y + 0.02, -0.1], [-0.05, y + 0.03, 0.12], [-0.19, y - 0.02, 0.23], [-0.31, y - 0.11, 0.2]]),
  ];
}));

/** The eye that lights in the painted one on a wing: two rings and a pupil, lying on the wing and a little proud of it. */
function litEye(side: 'fore' | 'hind'): Geometry {
  const { out } = eyeOn(side), r = EYES[side].radius;
  const parts = [
    shapes.torus(r * 0.86, r * 0.085, 6, 34), shapes.torus(r * 0.52, r * 0.06, 6, 26),
    shapes.sphere(1, 14, 8).scale(r * 0.24, r * 0.24, r * 0.1),
  ].map(g => (g.index ? g.toNonIndexed() : g));
  return together(parts).applyQuaternion(new Quat().setFromUnitVectors(new Vec3(0, 0, 1), out))
    .translate(out.x * 0.045, out.y * 0.045, out.z * 0.045);
}

/** Her cocoon, its middle at her own: a husk of silk wound over and over, its loose ends standing off it. */
const HUSK = { wide: 0.92, high: 1.5, middle: -0.1 };
function husk(): Geometry {
  const shell = shapes.sphere(1, 30, 22), p = shell.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
    // (narrowed towards its foot, and ridged where one winding lies over the last)
    const wide = (1 - 0.2 * Math.max(0, -y)) * (1 + 0.025 * Math.sin(y * 26 + a * 2) + 0.02 * Math.sin(y * 17 - a * 3));
    p.setXYZ(i, x * HUSK.wide * wide, y * HUSK.high + HUSK.middle, z * HUSK.wide * wide);
  }
  shell.computeVertexNormals();
  const parts = [dye(shell.index ? shell.toNonIndexed() : shell, pearl)];
  for (let i = 0; i < 9; i++) {
    const tilt = 0.5 * Math.sin(i * 2.4), from = i * 1.7, base = -0.75 + 1.5 * i / 8;
    const line = Array.from({ length: 15 }, (_, k): Vec3Tuple => {
      const a = from + k / 14 * pi * 2.3, y = Math.max(-0.95, Math.min(0.95, base + tilt * Math.sin(a)));
      const r = Math.sqrt(1 - y * y) * (1 - 0.2 * Math.max(0, -y)) * HUSK.wide * 1.02;
      return [Math.cos(a) * r, y * HUSK.high + HUSK.middle, Math.sin(a) * r];
    });
    parts.push(dye(taperTube(line.map(at => new Vec3(...at)), () => 0.028, 42, 5), i % 3 ? ivory : lilac));
  }
  return together(parts);
}

/** ...and the floss round it. */
function floss(): Geometry {
  const fur = new Fur();
  fur.coat(420, new Vec3(0, HUSK.middle, 0), new Vec3(HUSK.wide * 0.97, HUSK.high * 0.98, HUSK.wide * 0.97), (at, out, i) => ({
    way: out.clone().add(new Vec3(-out.z * 1.6, 0.3 - share(i), out.x * 1.6)), long: 0.2 + 0.2 * share(i, 4), wide: 0.02,
    droop: 0.2, root: pearl, tip: ivory,
  }));
  return fur.geometry();
}

export function sculpt(rig: MothRig = mothRig()): Pieces {
  const { body, head, tail, tailEnd, heart, cocoon, sides: [l, r] } = rig;
  const piece = (on: Node, make: () => Geometry, mat = 'shell', twin?: Node) => ({ on, make, in: mat, twin });
  const shoulder = (joint: Node): Vec3 => joint.position.clone().add(new Vec3(0, HOVER, 0));
  const first = new Vec3(), second = tailEnd.position.clone();
  return {
    foreLeft: { on: [l.upper, l.upperTip], in: 'silk', make: () => forewing(1, shoulder(l.upper)) },
    foreRight: { on: [r.upper, r.upperTip], in: 'silk', make: () => forewing(-1, shoulder(r.upper)) },
    hindLeft: {
      on: [l.lower, l.lowerTip, l.trail, l.trailEnd], in: 'silk', make: () => hindwing(1, shoulder(l.lower)),
    },
    hindRight: {
      on: [r.lower, r.lowerTip, r.trail, r.trailEnd], in: 'silk', make: () => hindwing(-1, shoulder(r.lower)),
    },
    thorax: piece(body, () => oval(ink, [0, -0.03, -0.03], [0.375, 0.53, 0.37])),
    mantle: piece(body, mantle, 'down'),
    ruff: piece(body, ruff, 'down'),
    abdomen: piece(tail, () => plates(false, first)),
    abdomenEnd: piece(tailEnd, () => plates(true, second)),
    bands: piece(tail, () => bands(false, first), 'down'),
    bandsEnd: piece(tailEnd, () => bands(true, second), 'down'),
    claws: piece(l.claws, () => together(leg(FORELEG, 0.05)), 'shell', r.claws),
    legs: piece(l.legs, () => together([...leg(MIDLEG, 0.05), ...leg(HINDLEG, 0.054)]), 'shell', r.legs),
    mask: piece(head, mask),
    brow: piece(head, brow, 'shell', head),
    hood: piece(head, hood, 'down'),
    eye: piece(head, eye, 'gem', head),
    crown: piece(head, () => shapes.octahedron(0.062, 3).translate(0, 0.53, 0.16), 'ember'),
    comb: piece(l.feeler, comb, 'down', r.feeler),
    spine: piece(l.feeler, () => stem(gold, 0.026, 0.3, [0, 0.25, 0.5, 0.75, 1].map((t): Vec3Tuple => {
      const { x, y, z } = FEELER(t);
      return [x, y, z];
    }), 5), 'shell', r.feeler),
    cage: piece(l.plate, cage, 'shell', r.plate),
    heart: piece(heart, () => together([
      shapes.octahedron(0.2, 0).scale(0.9, 1.4, 0.8),
      ...[0, 1, 2, 3].map(i => shapes.octahedron(0.045, 0).scale(0.7, 1.7, 0.7)
        .translate(0.21 * Math.cos(i * pi / 2 + 0.6), 0.09 * (i % 2 ? 1 : -1), 0.21 * Math.sin(i * pi / 2 + 0.6))),
    ]), 'ember'),
    foreEye: piece(l.foreEye, () => litEye('fore'), 'ember', r.foreEye),
    hindEye: piece(l.hindEye, () => litEye('hind'), 'ember', r.hindEye),
    husk: piece(cocoon, husk),
    floss: piece(cocoon, floss, 'down'),
  };
}

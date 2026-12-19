// A ridged sun repeated at three scales, hammered trim and the alternate
// armour fittings. All parts use the hero's kit and existing dye/glow slots.
import { DoubleSide, floats, Geometry, type Material, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Gear, MaterialKit, Slot } from '../../types';
import { lerp, mulberry, TAU } from '../../util';
import { disc, lod, plate, stud, type SurfaceFn } from './armor';
import type { Hand } from './hands';
import { EYE } from './face';
import { hairCard, strandMap, toGroup } from './head';
import { rings, necklaces } from './mageJewelry';
import { joint, type Joints } from './rig';
import { Sculpt } from './shapes';
import { onTunic } from './tunic';

type Finish = { brass: Material; steel: Material; dark: Material; leather: Material; cloth: Material };

/** Two planes per ray give a bright and a dark facet as the hero turns.
 * The rays on the back follow the curve of the breastplate. */
export function sun(r: number, inner: number, count: number, bend = 0): Geometry {
  const xyz: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = i * TAU / count, w = Math.PI / count * 0.87;
    const vertex = (angle: number, radius: number, z: number) => {
      const x = Math.sin(angle) * radius;
      xyz.push(x, Math.cos(angle) * radius, z - bend * x * x);
    };
    const end = i % 2 ? 0.67 * r : r;
    for (const side of [-1, 1]) {
      if (side < 0) vertex(a + side * w, inner, 0);
      vertex(a, inner, r * 0.062);
      if (side > 0) vertex(a + side * w, inner, 0);
      vertex(a, end, 0);
    }
  }
  const geo = new Geometry();
  geo.setAttribute('position', floats(xyz, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Sparse tapered guard hairs over a solid undercoat. One cutout mesh,
 * sharing the cached strand map. Keep the base attached to the shoulders. */
export function* guardHairs(kit: MaterialKit, s: Sculpt, chest: Node) {
  const rng = mulberry(661), n = lod(230, 72);
  const fur = kit.std({ map: strandMap(false), color: 0xb8a592, side: DoubleSide,
    alphaTest: 0.41, alphaToCoverage: true, vertexColors: true, roughness: 0.94 });
  s.glow(fur);
  const centre = new Vec3(0, 0.19, -0.025);
  for (let i = 0; i < n; i++) {
    if (i > 0 && i % 16 === 0) yield;
    const a = (i + rng()) * TAU / n;
    const side = Math.sin(a), z = Math.cos(a);
    const p = new Vec3();
    onTunic(a, 0.29 - 0.036 * rng(), 0.004, p);
    const reach = 0.047 + rng() * 0.052;
    const sweep = Math.sign(side) * (0.02 + 0.032 * rng());
    const tip = p.clone().add(new Vec3(side * reach + sweep, -0.014 - rng() * 0.051, z * reach));
    const mid = p.clone().lerp(tip, 0.54);
    mid.y += 0.032 + rng() * 0.032;
    const tone = 0.56 + rng() * 0.68;
    const width = (0.024 + 0.017 * rng()) * Math.sqrt(230 / n);
    s.add(hairCard([p, mid, tip], t => width * (0.38 + Math.sin(t * Math.PI) * 0.69 - 0.32 * t), centre, 4, rng() - 0.5,
      t => tone * (0.35 + 0.8 * t)), fur, chest);
  }
}

/** A pointed dyed back panel, inset border and raised sun. */
export function backcloth(s: Sculpt, chest: Node, back: SurfaceFn, m: Finish): void {
  const panel = (from: number, to: number, lift: number): SurfaceFn => (u, v, out) => {
    const x = lerp(from, to, u);
    const h = v + Math.abs(x) * 0.15 * (1 - v);
    back(0.5 + x * (0.185 + 0.08 * h), h, out);
    out.z -= lift;
    return out;
  };
  s.add(plate(panel(-1, 1, 0.006), 12, 6, 0), m.cloth, chest);
  for (const sign of [-1, 1]) {
    s.add(plate(panel(0.9 * sign, sign, 0.008), 1, 6, 0), m.brass, chest);
    s.add(plate(panel(0.845 * sign, 0.865 * sign, 0.008), 1, 6, 0), m.steel, chest);
  }
  const at: [number, number, number] = [0, 0.09, -0.165];
  s.add(sun(0.091, 0.026, 16, 1.8), m.brass, chest, at, [0, Math.PI, 0]);
  s.add(disc(0.032, 0.012, 16), m.dark, chest, at, [0, Math.PI, 0]);
  s.add(stud(0.025), m.brass, chest, [0, 0.09, -0.171], [0, Math.PI, 0], [1, 1, 0.45]);
}

/** Pickable equipment. Keep the articulated arms, face and existing plinth poses. */
export function* fittings(j: Joints, kit: MaterialKit, left: Hand, helm: Node, shield: Node, m: Finish) {
  const s = new Sculpt();
  const slots = new Map<Slot, Node[]>();
  const mount = (slot: Slot, base: string, parent: Node) => {
    const node = joint(parent);
    node.name = base;
    node.visible = false;
    const group = slots.get(slot) ?? [];
    group.push(node);
    slots.set(slot, group);
    return node;
  };
  const metals = { gold: m.brass, silver: m.steel, steel: m.dark, leather: m.leather,
    crimson: kit.std({ color: 0x5d1923 }), amber: kit.std({ color: 0xff8129, roughness: 0.18, metalness: 0.42 }),
    stone: kit.std({ color: 0xb92328, roughness: 0.18, metalness: 0.32 }) };
  rings(s, left, (base, parent) => mount('ring', base, parent), metals);
  yield;
  necklaces(s, j.chest, (base, parent) => mount('amulet', base, parent), metals);
  yield;
  // A real opening in the visor. The two edges are offsets from the
  // face's eye plane, in the very same space as the dome and the eyes.
  const great = mount('head', 'Greathelm', helm);
  const eye = toGroup(0, EYE.y, 0).y;
  const rim = (a: number, upper: boolean) => {
    const x = Math.abs(a);
    const rise = 0.002 * Math.sin(3 * x);
    return eye + rise + (upper ? 0.011 : -0.0115);
  };
  const shell = (a: number, y: number, p: Vec3, lift = 0) => {
    const h = y / 0.17;
    const keel = 0.009 * Math.exp(-((a / 0.21) ** 2));
    const flute = 0.002 * Math.cos(8 * a) * (1 - h);
    // Clear the open helmet's rolled brow at the temples. Keep the return
    // shallow along the jaw where the underlying cheek guards meet it.
    const roll = Math.max(0, Math.min(1, (y - eye) / 0.032));
    const flare = roll * 0.01 * Math.sin(2 * a) ** 2;
    return p.set(Math.sin(a) * (0.098 + 0.005 * h + flare + lift), y,
      Math.cos(a) * (0.125 - 0.005 * h + keel + flute + flare + lift));
  };
  const angle = (u: number) => (u - 0.5) * 2.88;
  const bottom = (a: number) => -0.009 + 0.036 * a * a;
  const brow = (a: number) => 0.177 - 0.014 * a * a;
  for (const upper of [false, true]) {
    const panel: SurfaceFn = (u, v, p) => {
      const a = angle(u), edge = rim(a, upper);
      return shell(a, upper ? lerp(edge, brow(a), v) : lerp(bottom(a), edge, v), p);
    };
    s.add(plate(panel, 24, 2, 0.004), m.steel, great);
    for (const outer of [false, true]) {
      const piping: SurfaceFn = (u, v, p) => {
        const a = angle(u), edge = outer ? (upper ? brow(a) : bottom(a)) : rim(a, upper);
        return shell(a, edge + (upper !== outer ? 1 : -1) * v * (outer ? 0.007 : 0.004), p, 0.0035);
      };
      s.add(plate(piping, 24, 1, 0), outer ? m.brass : m.dark, great);
    }
  }
  for (const side of [-1, 1]) {
    const hinge: SurfaceFn = (u, v, p) => {
      const a = side * lerp(0.87 - 0.08 * (2 * v - 1) ** 2, 1.44, u);
      return shell(a, lerp(rim(a, false) - 0.005, rim(a, true) + 0.005, v), p, 0.003);
    };
    s.add(plate(hinge, 4, 2, 0.004), m.steel, great);
    const bolt = shell(1.09 * side, eye, new Vec3(), 0.004);
    s.add(shapes.sphere(0.007, 6, 4), m.brass, great, bolt.toArray());
    for (let k = 1; k <= 4; k++) {
      const a = side * (0.18 + k * 0.116);
      const vent: SurfaceFn = (u, v, p) => shell(a + 0.052 * (u - 0.5), 0.03 + 0.011 * a * a + v * (0.04 - k * 0.004), p, 0.0025);
      s.add(plate(vent, 1, 1, 0), m.dark, great);
    }
  }
  const bridge: SurfaceFn = (u, v, p) => {
    const y = lerp(bottom(0), brow(0), v);
    const half = 0.054 + 0.044 * (2 * v - 1) ** 4;
    return shell((2 * u - 1) * half, y, p, 0.005 + 0.004 * (1 - Math.abs(2 * u - 1)));
  };
  s.add(plate(bridge, 2, 5, 0.004), m.brass, great);
  yield;
  for (const [side, elbow] of [[1, j.elbowL], [-1, j.elbowR]] as const) {
    for (const base of ['Gauntlets', 'Handguards', 'Grips']) {
      const part = mount('hands', base, elbow);
      const rows = base === 'Gauntlets' ? 3 : base === 'Grips' ? 1 : 2;
      for (let k = 0; k < rows; k++) {
        const top = -0.068 - k * 0.055;
        const shell: SurfaceFn = (u, v, out) => {
          const a = (u - 0.5) * (base === 'Grips' ? 5.6 : 3.36);
          const r = 0.078 + 0.005 * (1 - v) - k * 0.003;
          return out.set(side * Math.cos(a) * r, top - (1 - v) * (0.057 + 0.012 * Math.cos(a)), Math.sin(a) * r);
        };
        s.add(plate(shell, 12, 2, 0.003), base === 'Grips' ? m.leather : k % 2 ? m.dark : m.steel, part);
        s.add(plate((u, v, o) => shell(u, v * 0.09, o).multiplyScalar(1.009), 12, 1, 0), m.brass, part);
      }
    }
    yield;
  }
  const boss = mount('offhand', 'Buckler', shield);
  s.add(shapes.torus(0.19, 0.014, 5, 26), m.brass, boss, [0, 0, 0.032]);
  s.add(stud(0.18), m.steel, boss, [0, 0, 0.027], [0, 0, 0], [1, 1, 0.46]);
  yield;
  s.build();
  return {
    parts: (slot: Slot) => slots.get(slot) ?? [],
    set(gear: Gear) {
      for (const [slot, nodes] of slots) for (const node of nodes) {
        node.visible = (gear.bases?.[slot] ?? (slot === 'hands' && gear.hands ? 'Gauntlets' : '')) === node.name;
        if (slot === 'ring') node.scale.setScalar(gear.hands ? 1.08 : 1);
        if (slot === 'amulet' && node.name !== 'Choker') node.scale.z = gear.chest ? 1.15 : 1.04;
      }
      shield.scale.setScalar(gear.bases?.offhand === 'Buckler' ? 0.73 : 1);
    },
  };
}

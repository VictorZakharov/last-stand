// The Sunscour's edges: what lies in its ring of cliffs, between its rocks and behind them. Tombs cut into the rock,
// each with a stair, a glyph alight over its door and a seated guardian either side; broken colonnades, two giants'
// heads sunk in the sand and stepped tombs standing behind; palms where the rock gives shade; jars, sherds and drifts
// of sand at the rocks' feet. Past where anyone walks (WALL_R) but for the clutter, which nobody bumps into.
import {
  Color, DoubleSide, floats, Geometry, InstancedMesh, LitMaterial, Material, mergeGeometries, Mesh, Node, Vec2, Vec3,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { seeThrough } from '../core/seeThrough';
import { TAU } from '../util';
import { taperTube } from '../entities/models/shapes';
import { asClutter, cullInCells, ringSector } from './culling';
import { battered } from './desertGate';
import { cliffGeo } from './desertProps';
import { boxUVs, setInstance, WALL_R } from './props';
import type { Wall } from './wall';

const flat = (parts: Geometry[]): Geometry => mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)));
const block = (w: number, h: number, d: number, x = 0, y = 0, z = 0): Geometry => {
  const g = shapes.box(w, h, d);
  boxUVs(g);
  return g.translate(x, y + h / 2, z);
};
const ball = (x: number, y: number, z: number, rx: number, ry: number, rz: number): Geometry =>
  shapes.sphere(1, 18, 14).scale(rx, ry, rz).translate(x, y, z);

/** the tombs cut into the cliffs (their angles), each in the middle of a stretch between two gates */
const TOMBS = [0.42, 2.36, 3.52, 5.5];
/** how far along the ring a tomb's front reaches either side (m) */
const TOMB_HALF = 3.1;
const awayFrom = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** Whether a rock `size` m across at `angle` in the cliffs' front rank would stand in a tomb's front. */
export const inTomb = (angle: number, size: number): boolean => TOMBS.some((a) => awayFrom(angle, a) < (TOMB_HALF + size * 0.55) / WALL_R);

/** the colonnades behind the cliffs: where each begins and ends (its angles), how far out (m), its columns, and which
 *  stand whole under a lintel */
const COLONNADES = [
  { from: 0.98, to: 1.24, out: 35.5, high: [6.4, 6.4, 6.4, 3.1], lintels: [0, 1] },
  { from: 4.12, to: 4.44, out: 35.5, high: [2.4, 6.6, 6.6, 6.6, 4.2], lintels: [1, 2] },
];
/** the giants' heads (m out, angle, size, how it's turned from facing the middle, how it leans) */
const HEADS = [[38.5, 2.0, 2.15, 0.3, 0.16], [39, 5.16, 2.4, -0.35, -0.13]];
/** the stepped tombs (m out, angle, how high) */
const STEPPED = [[47, 0.78, 9], [54, 2.78, 12], [46, 4.0, 8], [52, 5.86, 11]];
/** the palms (m out, angle, how high) */
const PALMS = [
  [33.5, 0.62, 7.6], [35, 0.7, 6.2], [34.2, 1.32, 6.8], [33.4, 2.14, 6.4], [35.6, 2.22, 8.2], [34, 2.62, 7], [33.6, 3.32, 7.4],
  [35.2, 3.7, 6.2], [34, 4.02, 7.2], [33.6, 4.94, 6.6], [35, 5.3, 8], [33.8, 5.7, 6.8], [35.4, 5.78, 7.8],
];
/** the heaps of jars, just inside the rocks' feet (their angles) */
const JARS = [0.3, 0.56, 1.02, 1.9, 2.22, 2.5, 3.4, 3.66, 4.3, 5.06, 5.37, 5.64];

/** A giant's head some 4 m tall from its chin, calm, its eyes shut, a band and a sun on its brow, its headcloth hanging
 *  either side; facing +z, its chin at 0. */
function headGeo(): Geometry {
  const parts = [
    ball(0, 2.15, 0, 1.18, 1.75, 1.2), ball(0, 1.05, 0.25, 0.85, 0.9, 0.86), ball(0, 0.5, 0.72, 0.4, 0.32, 0.3),
    // its nose, brows, shut lids and lips
    battered([0.32, 0.34], [0.13, 0.2], 1.0).rotateX(-0.12).translate(0, 1.45, 1.18),
    ball(0, 0.95, 1.06, 0.42, 0.1, 0.16), ball(0, 0.8, 1.02, 0.36, 0.11, 0.17),
    // the headcloth: a band round the brow, a cap over it, a fall of folds either side
    shapes.cylinder(1.3, 1.26, 0.42, 28).translate(0, 2.98, -0.06), ball(0, 3.1, -0.12, 1.32, 0.95, 1.32),
    shapes.cylinder(0.3, 0.3, 0.2, 18).rotateX(Math.PI / 2).translate(0, 3.05, 1.3), shapes.torus(0.42, 0.06, 6, 20).translate(0, 3.05, 1.3),
  ];
  for (const s of [-1, 1]) {
    parts.push(ball(s * 0.48, 2.42, 0.98, 0.46, 0.1, 0.2).rotateZ(s * -0.06), ball(s * 0.48, 2.12, 0.98, 0.32, 0.14, 0.18), ball(s * 0.66, 1.4, 0.72, 0.36, 0.34, 0.34));
    for (let k = 0; k < 6; k++) {
      // (each fold a slab, the next a little out and back from it)
      parts.push(battered([0.12, 0.26], [0.11, 0.3], 3.1 - k * 0.12).rotateZ(s * (0.06 + k * 0.03)).translate(s * (1.22 + k * 0.16), -0.2, 0.42 - k * 0.2));
    }
  }
  return flat(parts);
}

/** A guardian seated on its block, 3 m tall, its hands on its knees; facing +z. */
function guardianGeo(head: Geometry): Geometry {
  const parts = [
    block(1.3, 0.25, 1.7), block(1.1, 0.95, 0.95, 0, 0.25, -0.35), block(1.1, 1.1, 0.24, 0, 1.0, -0.72),
    battered([0.42, 0.28], [0.56, 0.32], 1.1).translate(0, 1.2, -0.3), head.clone().scale(0.24, 0.24, 0.24).translate(0, 2.3, -0.24),
  ];
  for (const s of [-1, 1]) {
    parts.push(block(0.4, 0.36, 1.05, s * 0.27, 1.0, 0.2), battered([0.19, 0.2], [0.2, 0.2], 0.95).translate(s * 0.27, 0.25, 0.55));
    parts.push(block(0.38, 0.14, 0.34, s * 0.27, 0.25, 0.78));
    parts.push(block(0.2, 0.75, 0.26, s * 0.66, 1.42, -0.28), block(0.19, 0.17, 0.95, s * 0.5, 1.36, 0.16));
  }
  return flat(parts);
}

/** A tomb's front, 5 m wide and 4.4 high: two leaning jambs, a lintel under a flared cornice, two half columns, a stair up
 *  to its door; facing +z, its door 0.7 m deep. */
function tombGeo(): Geometry {
  const parts = [
    battered([2.7, 0.9], [2.4, 0.8], 0.9).translate(0, 3.0, -0.6), block(5.5, 0.18, 1.9, 0, 4.42, -0.45),
    battered([2.45, 0.86], [2.72, 1.05], 0.52).translate(0, 3.9, -0.5), block(3.2, 0.12, 0.12, 0, 3.08, 0.28),
  ];
  for (const s of [-1, 1]) {
    parts.push(battered([0.86, 0.95], [0.72, 0.82], 3.1).translate(s * 1.8, 0, -0.6));
    parts.push(shapes.cylinder(0.2, 0.24, 2.5, 14).translate(s * 1.04, 1.65, 0.24), block(0.56, 0.22, 0.5, s * 1.04, 2.88, 0.22), block(0.56, 0.4, 0.5, s * 1.04, 0, 0.22));
  }
  for (let k = 0; k < 3; k++) parts.push(block(2.3 + k * 0.5, 0.15, 0.4 + k * 0.36, 0, 0.3 - k * 0.15, 0.3 + k * 0.18));
  return flat(parts);
}

/** The glyphs alight over a tomb's door: a sun between two wings of bars. */
function tombGlyphs(): Geometry {
  const parts = [shapes.torus(0.2, 0.035, 6, 22), shapes.cylinder(0.09, 0.09, 0.06, 14).rotateX(Math.PI / 2)];
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) parts.push(shapes.box(0.95 - k * 0.2, 0.045, 0.05).translate(s * (0.86 - k * 0.1), 0.15 - k * 0.1, 0));
  return flat(parts);
}

/** A stepped tomb 1 m high, five courses, a stair up its front. */
function steppedGeo(): Geometry {
  const parts: Geometry[] = [];
  for (let k = 0; k < 5; k++) parts.push(battered([0.82 - k * 0.145, 0.82 - k * 0.145], [0.76 - k * 0.145, 0.76 - k * 0.145], 0.2).translate(0, k * 0.2, 0));
  for (let k = 0; k < 12; k++) parts.push(block(0.16, 0.083, 0.12, 0, k * 0.083, 0.9 - k * 0.061));
  const g = flat(parts), uv = g.attributes.uv;
  // (drawn some 10 times this size: a tile 2 m of it)
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 5);
  return g;
}

/** A column 1 m high with its spreading capital, stood as tall as it's drawn. */
function pillarGeo(high: number, whole: boolean): Geometry {
  const parts = [shapes.cylinder(0.78, 0.86, 0.35, 18).translate(0, 0.17, 0), shapes.cylinder(0.5, 0.6, high, 18, 5).translate(0, high / 2, 0)];
  for (let y = 1.1; y < high - 0.4; y += 1.25) parts.push(shapes.torus(0.56, 0.035, 5, 18).rotateX(Math.PI / 2).translate(0, y, 0));
  if (whole) parts.push(shapes.cylinder(0.95, 0.5, 0.8, 18).translate(0, high - 0.3, 0), block(1.5, 0.28, 1.5, 0, high + 0.1, 0));
  const g = flat(parts);
  boxUVs(g);
  if (whole) return g;
  // (broken off aslant)
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > high - 0.05) p.setY(i, high + p.getX(i) * 0.55 + p.getZ(i) * 0.3);
  g.computeVertexNormals();
  return g;
}

/** A palm 1 m tall, its trunk ringed and bowed. */
function palmTrunk(): Geometry {
  return taperTube([new Vec3(0, -0.03, 0), new Vec3(0.02, 0.3, 0), new Vec3(0.07, 0.65, 0.01), new Vec3(0.16, 1, 0.02)],
    (t) => (0.034 - 0.014 * t + (t < 0.08 ? 0.016 * (1 - t / 0.08) : 0)) * (1 + 0.1 * (((t * 22) % 1) - 0.5)), 44, 9);
}

/** Its crown, about a point: fronds arching out and down, each a spine with a comb of leaflets either side. */
function palmCrown(rng: () => number): Geometry {
  const at: number[] = [], colour: number[] = [];
  const p = new Vec3(), q = new Vec3(), side = new Vec3(), tone = new Color();
  const spine = (long: number, a: number, rise: number, t: number, out: Vec3): Vec3 =>
    out.set(Math.cos(a) * long * t * (1 - 0.12 * t), long * (rise * t - (0.55 + rise * 0.7) * t * t), Math.sin(a) * long * t * (1 - 0.12 * t));
  for (let k = 0; k < 15; k++) {
    // (the last few dead, hanging brown against the trunk)
    const dead = k >= 12, a = k * 2.4 + rng() * 0.5, long = (dead ? 0.24 : 0.36) * (0.9 + rng() * 0.25), rise = dead ? -0.5 : 0.25 + rng() * 0.75;
    side.set(-Math.sin(a), 0, Math.cos(a));
    for (let i = 0; i < 14; i++) {
      spine(long, a, rise, i / 14, p);
      spine(long, a, rise, (i + 1) / 14, q);
      const leaf = long * 0.3 * Math.sin(((i + 0.8) / 15) * Math.PI) ** 0.6;
      for (const s of [-1, 1]) {
        const tip = q.clone().addScaledVector(side, s * leaf);
        tip.x += Math.cos(a) * leaf * 0.45; tip.z += Math.sin(a) * leaf * 0.45; tip.y -= leaf * 0.42;
        at.push(p.x, p.y, p.z, q.x, q.y, q.z, tip.x, tip.y, tip.z);
        for (let c = 0; c < 3; c++) {
          const lit = (c === 2 ? 1.35 : 0.75) * (0.85 + rng() * 0.3);
          if (dead) tone.setRGB(0.32 * lit, 0.2 * lit, 0.08 * lit);
          else tone.setRGB(0.13 * lit, 0.25 * lit, 0.055 * lit);
          colour.push(tone.r, tone.g, tone.b);
        }
      }
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(at, 3));
  g.setAttribute('color', floats(colour, 3));
  g.setAttribute('uv', floats(new Array((at.length / 3) * 2).fill(0), 2));
  g.computeVertexNormals();
  return g;
}

/** A jar 1 m tall, thrown on a wheel; `broken`: its top half gone, its rim ragged. */
function jarGeo(broken: boolean): Geometry {
  const profile = [[0.001, 0], [0.16, 0], [0.24, 0.12], [0.33, 0.36], [0.34, 0.52], [0.27, 0.72], [0.15, 0.83], [0.13, 0.9], [0.18, 0.98], [0.19, 1], [0.14, 0.98], [0.1, 0.88]];
  const g = shapes.lathe((broken ? [...profile.slice(0, 5), [0.31, 0.5], [0.3, 0.3], [0.1, 0.08]] : profile).map(([x, y]) => new Vec2(x, y)), 16);
  if (!broken) return g;
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.44) p.setY(i, 0.46 + 0.13 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 3 + 1));
  g.computeVertexNormals();
  return g;
}

/** What the edges are built in. */
export interface EdgeMats { carved: Material; beds: Material; glyph: Material; sand: Material }

/** The desert's edges built into `scene`, a piece a step; what stands in the cliffs is their wall's. */
export function* buildDesertEdge(scene: Node, wall: Wall, mats: EdgeMats, rng: () => number): Generator<void, void, undefined> {
  const r = (a: number, b: number): number => a + rng() * (b - a);
  const polar = (out: number, a: number): [number, number] => [Math.cos(a) * out, Math.sin(a) * out];
  /** the turn that faces the middle from `a` */
  const inward = (a: number): number => Math.atan2(-Math.cos(a), -Math.sin(a));
  const still = (mesh: Mesh, name: string, how: 'wall' | 'beyond' | null): void => {
    mesh.name = name;
    mesh.castShadow = how === 'wall';
    mesh.receiveShadow = true;
    if (how) wall.add(mesh, true, how, true);
  };
  const head = headGeo();

  // --- Tombs cut into the cliffs, the rock closing over them ---
  const front = tombGeo(), guardian = guardianGeo(head), glyphs = tombGlyphs();
  const dark = seeThrough(new LitMaterial({ color: 0x120b06, roughness: 1 }), 'prop');
  const fronts = new InstancedMesh(front, mats.carved, TOMBS.length), doors = new InstancedMesh(shapes.box(2.4, 3.1, 0.2), dark, TOMBS.length);
  const signs = new InstancedMesh(glyphs, mats.glyph, TOMBS.length), guards = new InstancedMesh(guardian, mats.carved, TOMBS.length * 2);
  const roof = new InstancedMesh(cliffGeo(53, 0.8), mats.beds, TOMBS.length * 3);
  TOMBS.forEach((a, i) => {
    const turn = inward(a), out: [number, number] = [Math.cos(a), Math.sin(a)], along: [number, number] = [-Math.sin(a), Math.cos(a)];
    const at = (ahead: number, aside: number): [number, number] => {
      const d = WALL_R + 1.5 + ahead;
      return [out[0] * d + along[0] * aside, out[1] * d + along[1] * aside];
    };
    const [x, z] = at(0, 0), [dx, dz] = at(0.75, 0), [sx, sz] = at(-0.28, 0);
    setInstance(fronts, i, x, 0, z, 0, turn, 0, 1);
    setInstance(doors, i, dx, 1.55, dz, 0, turn, 0, 1);
    setInstance(signs, i, sx, 3.46, sz, 0, turn, 0, 1);
    // (a guardian here and there has lost its place and sunk)
    [-1, 1].forEach((s, k) => {
      const sunk = (i + k) % 3 === 0, [gx, gz] = at(0.1, s * 3.35);
      setInstance(guards, i * 2 + k, gx, sunk ? -0.55 : 0, gz, sunk ? 0.1 : 0, turn + (sunk ? s * 0.12 : 0), sunk ? s * 0.09 : 0, 1);
    });
    [[0.75, -2.1, 1.75], [1.1, 0.3, 2.0], [0.8, 2.3, 1.8]].forEach(([ahead, aside, s], k) => {
      const [rx, rz] = at(ahead + 0.6, aside);
      setInstance(roof, i * 3 + k, rx, 4.35 + (k === 1 ? 0.35 : 0), rz, r(-0.1, 0.1), r(0, TAU), 0, s, s * 0.7, s);
    });
  });
  still(fronts, 'tombs', 'wall');
  still(doors, 'tomb doors', null);
  still(guards, 'tomb guardians', 'wall');
  still(roof, 'tomb rocks', 'wall');
  signs.name = 'tomb glyphs';
  scene.add(fronts, doors, signs, guards, roof);
  yield;

  // --- Behind the rocks: colonnades, giants' heads, stepped tombs ---
  for (const { from, to, out, high, lintels } of COLONNADES) {
    const spots = high.map((_, k) => polar(out, from + ((to - from) * k) / (high.length - 1)));
    const parts = high.map((tall, k) => pillarGeo(tall, tall > 6).rotateY(k * 1.3).translate(spots[k][0], 0, spots[k][1]));
    for (const k of lintels) {
      const [[ax, az], [bx, bz]] = [spots[k], spots[k + 1]], long = Math.hypot(bx - ax, bz - az);
      parts.push(block(long, 0.75, 1.15).rotateY(-Math.atan2(bz - az, bx - ax)).translate((ax + bx) / 2, high[k] + 0.38, (az + bz) / 2));
    }
    // (the lintel that fell, one end still up against its column)
    const [fx, fz] = spots[lintels[lintels.length - 1] + 1];
    parts.push(block(3.4, 0.7, 1.1).rotateZ(0.42).rotateY(from * 2).translate(fx * 1.05, 0.4, fz * 1.05));
    const ruin = new Mesh(flat(parts), mats.carved);
    still(ruin, 'colonnade', 'beyond');
    scene.add(ruin);
  }
  const heads = new InstancedMesh(head, mats.carved, HEADS.length);
  HEADS.forEach(([out, a, size, turned, lean], i) => {
    const [x, z] = polar(out, a);
    setInstance(heads, i, x, -0.3, z, -0.16, inward(a) + turned, lean, size);
  });
  still(heads, 'sunken giants', 'beyond');
  const stepped = new InstancedMesh(steppedGeo(), mats.carved, STEPPED.length);
  STEPPED.forEach(([out, a, high], i) => {
    const [x, z] = polar(out, a);
    setInstance(stepped, i, x, -0.4, z, 0, inward(a) + 0.3 * (i % 2 ? 1 : -1), 0, high);
  });
  still(stepped, 'stepped tombs', 'beyond');
  scene.add(heads, stepped);
  yield;

  // --- Palms in the lee of the rocks ---
  const trunks = new InstancedMesh(palmTrunk(), new LitMaterial({ color: 0x9a7448, roughness: 0.95 }), PALMS.length);
  const leaf = new LitMaterial({ vertexColors: true, roughness: 0.75, side: DoubleSide });
  const crowns = [0, 1].map(() => new InstancedMesh(palmCrown(rng), leaf, PALMS.length));
  const counts = [0, 0];
  PALMS.forEach(([out, a, high], i) => {
    const [x, z] = polar(out, a), turn = r(0, TAU), k = i % 2, c = Math.cos(turn), s = Math.sin(turn);
    setInstance(trunks, i, x, 0, z, 0, turn, 0, high);
    // (on the trunk's bowed tip)
    setInstance(crowns[k], counts[k]++, x + (0.16 * c + 0.02 * s) * high, high * 0.995, z + (0.02 * c - 0.16 * s) * high, 0, r(0, TAU), 0, high * r(0.95, 1.1));
  });
  crowns.forEach((crown, k) => { crown.count = counts[k]; still(crown, `palm crowns ${k + 1}`, null); });
  still(trunks, 'palm trunks', 'beyond');
  scene.add(trunks, ...crowns);
  yield;

  // --- At the rocks' feet: jars, whole and broken, and sand blown up against the stone ---
  const clay = new LitMaterial({ color: 0xb0623a, roughness: 0.85 });
  const jars = [false, true].map((broken) => new InstancedMesh(jarGeo(broken), clay, JARS.length * 3)), laid = [0, 0];
  for (const a of JARS) {
    for (let n = 0; n < 5; n++) {
      const kind = rng() < 0.62 ? 0 : 1;
      if (laid[kind] >= JARS.length * 3) continue;
      const size = r(0.55, 1.05), lying = kind === 0 && rng() < 0.25, [x, z] = polar(WALL_R + r(-0.75, 0.15), a + r(-0.045, 0.045));
      setInstance(jars[kind], laid[kind]++, x, lying ? size * 0.3 : -0.03, z, lying ? Math.PI / 2 : r(-0.08, 0.08), r(0, TAU), 0, size);
    }
  }
  jars.forEach((mesh, k) => {
    mesh.count = laid[k];
    mesh.name = k ? 'broken jars' : 'jars';
    mesh.castShadow = mesh.receiveShadow = true;
    asClutter(mesh);
  });
  scene.add(...jars);
  const drift = shapes.sphere(1, 20, 6, 0, TAU, 0, Math.PI / 2), uv = drift.attributes.uv, dp = drift.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, dp.getX(i) * 0.012, dp.getZ(i) * 0.012);
  const drifts = new InstancedMesh(drift, mats.sand, 46);
  for (let i = 0; i < drifts.count; i++) {
    const a = (i / drifts.count) * TAU + r(-0.05, 0.05), wide = r(1.6, 3.2), [x, z] = polar(WALL_R + r(0.5, 1.4), a);
    // (none across a tomb's stair or a gate's way)
    const shut = inTomb(a, 1) || [0, 1, 2, 3].some((k) => awayFrom(a, (k / 4) * TAU) < 0.15);
    setInstance(drifts, i, x, -0.05, z, 0, inward(a), 0, shut ? 0 : wide, shut ? 0 : r(0.3, 0.6), shut ? 0 : r(1.1, 1.8));
  }
  drifts.name = 'blown sand';
  drifts.receiveShadow = true;
  scene.add(...cullInCells(drifts, ringSector(16)));
}

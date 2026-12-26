// The bakehouse's oven by the kitchen's fire: a clay dome over a stone base, its mouth arched in firebrick with the coals
// behind, billets stacked in the recess under it, a flue, and the peel and the rake leant either side.
import { Attribute, Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { standing } from '../solids';
import { Laid } from './eased';
import { loaf } from './food';
import { log } from './hearths';
import { board, fine, framed, SECTIONS, trim } from './joinery';
import { add, at, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { bent } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** where it stands in the ward (m) */
const AT = [16.8, 8.98] as const;
/** its base's top, the arch's spring over it and the arch's radius (m) */
const TOP = 0.965, SPRING = 1.216, ARCH = 0.483;

/** its dome: its radius, how tall and how deep it's drawn, and where its middle is (m) */
const DOME = { r: 0.819, tall: 1.18, deep: 0.88, z: -0.033 };

/** how high over the sill the clay round the flue comes up (m): level, over the dome's crown */
const SHOULDER = 1.02;

/** The clay built up round the flue (`half` out from its middle each way): a level lip against its bricks, and from it a
 *  shoulder easing down onto the dome all round, as it was smoothed on by hand. */
function shoulder(oven: Node, mats: CastleMats, x: number, z: number, half: number): void {
  const [round, rings] = [40, 9];
  const domeAt = (px: number, pz: number): number => (
    TOP + DOME.tall * Math.sqrt(Math.max(0, DOME.r ** 2 - px ** 2 - ((pz - DOME.z) / DOME.deep) ** 2))
  );
  const laid = new Laid();
  const colours: number[] = [];
  let before: number[] = [];
  for (let ring = 0; ring <= rings; ring++) {
    // (the lip's inside and its top first, then out and down)
    const share = Math.max(0, (ring - 2) / (rings - 2));
    const line = Array.from({ length: round + 1 }, (_, k) => {
      const angle = (TAU * k) / round, [c, s] = [Math.cos(angle), Math.sin(angle)];
      const square = 1 / Math.max(Math.abs(c), Math.abs(s)) ** (0.85 * (1 - share));
      const out = ring === 0 ? half - 0.02 : half + 0.035 + 0.15 * share;
      const [px, pz] = [x + c * out * square, z + s * out * square];
      const top = TOP + SHOULDER + (ring === 0 ? 0.012 : ring === 1 ? 0.012 : -0.01);
      const y = domeAt(px, pz) + 0.004 + (top - domeAt(px, pz)) * (1 - share) ** 2.2 - (ring === rings ? 0.03 : 0);
      const light = 0.86 + 0.07 * Math.sin(angle * 3 + share * 5) - (ring === 2 ? 0.1 : 0) - 0.1 * share * (1 - share);
      colours.push(light, light, light);
      return laid.corner(V(px, y, pz), V(c, 0.6, s).normalize(), (angle * half) / 0.6, y / 0.6);
    });
    if (before.length) for (let k = 1; k <= round; k++) laid.quad(before[k - 1], before[k], line[k], line[k - 1], V(0, 1, 0));
    before = line;
  }
  const made = laid.geometry();
  made.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  made.computeVertexNormals();
  add(oven, made, mats.daub, 0, 0, 0);
}

/** The oven, and its keep-off circles. */
export function breadOven(yard: Yard): void {
  const { mats, group, obstacles } = yard;
  const oven = at(yard, 'bread oven', AT[0], AT[1]);
  const rng = mulberry(71);
  // --- its base: two piers of dressed stone and a back, a lintel over the recess the billets are in ---
  for (const side of [-1, 1]) {
    board(oven, 0.38, 0.86, 1.37, side * 0.645, 0, 0, mats.wall, { ease: 0.02 });
    for (let k = 0; k < 4; k++) board(oven, k % 2 ? 0.17 : 0.27, 0.205, 0.05, side * (0.835 - (k % 2 ? 0.085 : 0.135) + 0.012), 0.006 + k * 0.212, 0.685,
      mats.trim, { ease: 0.012 });
  }
  board(oven, 0.94, 0.86, 0.6, 0, 0, -0.379, mats.wall, { ease: 0.01 });
  board(oven, 0.96, 0.17, 1.36, 0, 0.69, 0.004, mats.trim, { ease: 0.014 });
  board(oven, 1.82, 0.105, 1.55, 0, 0.86, 0.067, mats.trim, { ease: 0.02 });
  trim(oven, SECTIONS.rail, 1.67, 1.37, 0.05, 0.08, 0, 0.785, -0.685, mats.trim);
  for (let row = 0; row < 4; row++) for (let k = 0; k < 5 - (row % 2); k++) {
    const x = (k - (4 - (row % 2)) / 2) * 0.172;
    const y = 0.086 + row * 0.15;
    log(oven, mats, V(x + (rng() - 0.5) * 0.012, y, -0.06), V(x, y, 0.62 + rng() * 0.07), 0.074 + rng() * 0.009);
  }
  // --- its dome, clay smoothed on by hand and blackened over the mouth, with a course of brick round its foot ---
  const dome = shapes.sphere(DOME.r, 40, 22, 0, TAU, 0, Math.PI / 2);
  const { position } = dome.attributes;
  const daubed = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    // (laid on in lifts, a hand's palm at a time, the smoke up the front of it from the mouth, the foot splashed)
    const lift = Math.sin(y * 21 + Math.sin(x * 4 + z * 3) * 0.8);
    const by = 1 + 0.009 * Math.sin(x * 9 + z * 5) * Math.cos(z * 8 - y * 6) + 0.006 * lift;
    position.setXYZ(i, x * by, y * by, z * by);
    const smoke = Math.max(0, z / 0.8) ** 1.5 * Math.max(0, 1 - Math.abs(x) / (0.62 - y * 0.25)) * Math.min(1, y * 2.4);
    const light = (0.84 + 0.08 * lift + 0.08 * Math.sin(x * 5 - z * 7 + y * 3)) * (1 - 0.82 * Math.min(1, smoke * 1.5)) * (y < 0.16 ? 0.82 : 1);
    daubed.set([light, light, light * (1 + 0.12 * smoke)], i * 3);
  }
  dome.setAttribute('color', new Attribute(daubed, 3));
  dome.computeVertexNormals();
  add(oven, dome, mats.daub, 0, TOP - 0.005, DOME.z).scale.set(1, DOME.tall, DOME.deep);
  for (let k = 0; k < 22; k++) {
    const a = (TAU * k) / 22;
    if (Math.sin(a) > 0.72) continue;
    const brick = framed(oven, Math.cos(a) * 0.822, 0, -0.033 + Math.sin(a) * 0.724, Math.PI / 2 - a);
    board(brick, 0.2, 0.082, 0.06, 0, TOP, 0, mats.clay, { ease: 0.012 });
  }
  // --- its mouth: the brick back of it lit by the coals (surfaces.ts `firebrick`), the arch, the bars ---
  board(oven, 0.817, 0.252, 0.217, 0, TOP, 0.628, mats.dark);
  for (const face of [shapes.plane(0.817, 0.252).translate(0, -0.126, 0), shapes.circle(0.413, 26, 0, Math.PI)]) {
    const { position: at, uv } = face.attributes;
    for (let i = 0; i < at.count; i++) uv.setXY(i, 0.5 + at.getX(i) / 0.84, (at.getY(i) + 0.26) / 0.68);
    fine(add(oven, face, mats.firebrick, 0, SPRING + 0.001, 0.739));
  }
  for (let k = -5; k <= 5; k++) {
    fine(add(oven, shapes.sphere(1, 8, 5).scale(0.045, 0.023, 0.016), k % 3 ? mats.hot : mats.iron, k * 0.067, 1.102 + 0.013 * Math.cos(k * 4), 0.747));
  }
  for (const y of [1.145, 1.214]) fine(board(oven, 0.816, 0.016, 0.017, 0, y, 0.757, mats.iron));
  for (const side of [-1, 1]) {
    fine(board(oven, 0.019, 0.27, 0.018, side * 0.319, 1.055, 0.771, mats.iron));
    for (let k = 0; k < 2; k++) board(oven, 0.154, 0.12, 0.4, side * 0.479, TOP + 0.002 + k * 0.124, 0.577, mats.clay, { ease: 0.014 });
  }
  for (let k = 0; k < 13; k++) {
    const a = (Math.PI * (k + 0.5)) / 13;
    const stone = framed(oven, ARCH * Math.cos(a), SPRING + ARCH * Math.sin(a), 0.576);
    stone.rotation.z = a - Math.PI / 2;
    board(stone, 0.105, k === 6 ? 0.2 : 0.16, k === 6 ? 0.44 : 0.405, 0, -0.08, 0, k === 6 ? mats.trim : mats.clay, { ease: 0.012 });
  }
  // --- its flue: a stack through the dome's shoulder, a cap on two slates over it ---
  // (of tile, as its arch is: in the wall's own stone it read as an empty frame before the wall)
  for (let row = 0; row < 9; row++) board(oven, 0.36 + (row % 2) * 0.012, 0.0815, 0.361 + (row % 2) * 0.012, -0.24, 1.59 + row * 0.0845, -0.18, mats.clay, { ease: 0.012 });
  shoulder(oven, mats, -0.24, -0.18, 0.19);
  for (const y of [2.05, 2.33]) board(oven, 0.435, 0.075, 0.436, -0.24, y, -0.18, mats.trim, { ease: 0.015 });
  board(oven, 0.27, 0.018, 0.27, -0.24, 2.4, -0.18, mats.dark);
  for (const side of [-1, 1]) board(oven, 0.06, 0.13, 0.4, -0.24 + side * 0.16, 2.405, -0.18, mats.trim, { ease: 0.01 });
  board(oven, 0.5, 0.045, 0.5, -0.24, 2.535, -0.18, mats.trim, { ease: 0.012 });
  // --- two loaves cooling on its sill, and one behind them ---
  loaf(oven, mats, -0.215, TOP, 0.79, 0.5, 0.86);
  loaf(oven, mats, 0.2, TOP, 0.785, -0.35, 0.8);
  // --- the peel, floured, and the rake, their heads on the ground and their shafts leant on the sill ---
  for (const side of [-1, 1]) {
    const x = side * 0.79;
    pole(oven, V(x, 0.19, 1.08), V(x, 1.594, 0.8), 0.019, mats.planks);
    fine(add(oven, shapes.torus(0.033, 0.006, 5, 12), mats.iron, x, 1.622, 0.795));
    if (side < 0) {
      const head = framed(oven, x, 0.02, 1.114);
      head.rotation.x = -0.197;
      board(head, 0.29, 0.39, 0.022, 0, 0, 0, mats.planks, { ease: 0.009 });
      fine(add(head, shapes.circle(0.1, 16), mats.crumb, 0, 0.17, 0.0135)).scale.set(1, 1.35, 1);
    } else {
      const rake = framed(oven, x, 0.16, 1.086);
      rake.rotation.x = -0.197;
      board(rake, 0.27, 0.04, 0.03, 0, 0, 0, mats.iron, { ease: 0.006 });
      for (let k = -2; k <= 2; k++) fine(bent(rake, [V(k * 0.056, 0.01, 0), V(k * 0.056, -0.07, 0.012), V(k * 0.056, -0.135, 0.055)], 0.008, mats.iron, 5, 5));
    }
  }
  standing(oven, group, obstacles);
}

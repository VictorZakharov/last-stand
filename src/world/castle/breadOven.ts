// The bakehouse's oven by the kitchen's fire: a clay dome over a stone base, its mouth arched in firebrick with the coals
// behind, billets stacked in the recess under it, a flue, and the peel and the rake leant either side.
import { Attribute, Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { Laid } from './eased';
import { loaf } from './food';
import { log } from './coals';
import { board, fine, framed, SECTIONS, trim } from './joinery';
import { PLACES } from '../../data/castle';
import { add, nook, pole, stand, type Yard } from './kit';
import type { CastleMats } from './mats';
import { block } from './wallwork';
import { bent } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** its base's top, the arch's spring over it and the arch's radius (m) */
const TOP = 0.965, SPRING = 1.216, ARCH = 0.483;

/** its dome: its radius, how tall and how deep it's drawn, and where its middle is (m) */
const DOME = { r: 0.819, tall: 1.18, deep: 0.88, z: -0.033 };

/** how high over the sill the clay round the flue comes up (m): level, over the dome's crown */
const SHOULDER = 1.02;

/** its flue: its middle, and half its width (m) */
const FLUE = { x: -0.24, z: -0.18, half: 0.19 };

/** how the clay is laid: spokes round the flue, rings from its lip to the dome's foot, how far the shoulder eases out over the
 *  dome (m), how many times the clay's picture goes round, and how far round it's swept on its way down (in pictures) */
const CLAY = { round: 48, rings: 26, eases: 0.36, tiles: 5, swept: 0.8 };

/** The oven's clay in one skin, from a level lip against the flue's bricks (at (x, z), `half` out from its middle each way)
 *  down a shoulder smoothed by hand onto the dome, to the dome's foot. The shoulder was a piece of its own let into the dome
 *  once: its picture was at another scale, and where the two met was a hard edge all round. */
function clay(oven: Node, mats: CastleMats, x: number, z: number, half: number): void {
  const domeAt = (px: number, pz: number): number => (
    TOP + DOME.tall * Math.sqrt(Math.max(0, DOME.r ** 2 - px ** 2 - ((pz - DOME.z) / DOME.deep) ** 2))
  );
  const spokes = Array.from({ length: CLAY.round + 1 }, (_, k) => {
    const angle = (TAU * k) / CLAY.round, [c, s] = [Math.cos(angle), Math.sin(angle)];
    // (the lip is near round, clear of the bricks' corners: square as they are, a ridge ran down the dome from each corner;
    //  the foot is where the spoke leaves the dome's oval)
    const square = 1 / Math.max(Math.abs(c), Math.abs(s)), lip = square ** 0.35;
    const [a, b, d] = [c ** 2 + (s / DOME.deep) ** 2, x * c + ((z - DOME.z) * s) / DOME.deep ** 2, x ** 2 + ((z - DOME.z) / DOME.deep) ** 2 - DOME.r ** 2];
    return { c, s, square, lip, foot: (-b + Math.sqrt(b ** 2 - a * d)) / a };
  });
  const laid = new Laid();
  const colours: number[] = [];
  let along = 0;
  let last: Vec3[] = [], before: number[] = [];
  for (let ring = 0; ring < CLAY.rings + 3; ring++) {
    const share = Math.max(0, (ring - 2) / CLAY.rings);
    const spots = spokes.map(({ c, s, square, lip, foot }) => {
      const edge = (half + 0.075) * lip;
      // (drawn up against the bricks, a finger's width)
      if (ring < 2) {
        const out = ring ? (edge + half * square) / 2 : (half - 0.012) * square;
        return V(x + c * out, TOP + SHOULDER + (ring ? 0.012 : 0.044), z + s * out);
      }
      const out = edge + (foot - edge) * Math.sin((share * Math.PI) / 2);
      const [px, pz] = [x + c * out, z + s * out];
      const up = Math.max(0, 1 - (out - edge) / Math.min(CLAY.eases, (foot - edge) * 0.85)) ** 2.5;
      const y = domeAt(px, pz) + (TOP + SHOULDER - domeAt(px, pz)) * up;
      // (laid on in lifts, a hand's palm at a time: about the dome's own middle, none of it at the lip)
      const [sx, sy, sz] = [px, (y - TOP) / DOME.tall, (pz - DOME.z) / DOME.deep];
      const by = (0.009 * Math.sin(sx * 9 + sz * 5) * Math.cos(sz * 8 - sy * 6) + 0.006 * liftAt(sx, sy, sz)) * Math.min(1, (out - edge) / 0.1);
      return V(px * (1 + by), y - 0.005 + (y - TOP) * by, DOME.z + (pz - DOME.z) * (1 + by));
    });
    // (its picture grows with the skin's girth, both ways alike: neither squeezed at the flue nor drawn out at the foot; and a ring
    //  at a time: by each spoke's own length it lagged down the steep side, its cracks and blotches meeting there in a V)
    const girthOf = (spot: Vec3): number => TAU * Math.max(0.12, Math.hypot(spot.x - x, spot.z - z));
    if (last.length) along += (spots.reduce((sum, spot, k) => sum + spot.distanceTo(last[k]) / girthOf(spot), 0) / spots.length) * CLAY.tiles;
    const line = spots.map((spot, k) => {
      const [sx, sy, sz] = [spot.x, (spot.y - TOP) / DOME.tall, (spot.z - DOME.z) / DOME.deep];
      // (the smoke up the front of it from the mouth, the foot splashed, the crease under the bricks dark)
      const smoke = Math.max(0, sz / 0.8) ** 1.5 * Math.max(0, 1 - Math.abs(sx) / (0.62 - Math.min(0.8, sy) * 0.25)) * Math.min(1, Math.max(0, sy) * 2.4);
      const light = (0.84 + 0.08 * liftAt(sx, sy, sz) + 0.08 * Math.sin(sx * 5 - sz * 7 + sy * 3)) * (1 - 0.82 * Math.min(1, smoke * 1.5))
        * (sy < 0.16 ? 0.82 : 1) * (ring === 0 ? 0.6 : 1);
      colours.push(light, light, light * (1 + 0.12 * smoke));
      return laid.corner(spot, V(0, 1, 0), (k / CLAY.round) * CLAY.tiles + share * CLAY.swept, along);
    });
    if (before.length) for (let k = 1; k <= CLAY.round; k++) laid.quad(before[k - 1], before[k], line[k], line[k - 1], V(spokes[k].c, 1, spokes[k].s));
    [last, before] = [spots, line];
  }
  const made = laid.geometry();
  made.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  made.computeVertexNormals();
  // (its first spoke and its last are one line: one way out for both, or a crease runs down it)
  const { normal } = made.attributes;
  for (let first = 0; first < normal.count; first += CLAY.round + 1) {
    const other = first + CLAY.round;
    const way = V(normal.getX(first) + normal.getX(other), normal.getY(first) + normal.getY(other), normal.getZ(first) + normal.getZ(other)).normalize();
    for (const k of [first, other]) normal.setXYZ(k, way.x, way.y, way.z);
  }
  add(oven, made, mats.daub, 0, 0, 0);
}

/** Where a hand's lift of clay stands proud on the dome, -1 to 1 (in the dome's own round, before it's drawn tall). */
const liftAt = (sx: number, sy: number, sz: number): number => Math.sin(sy * 21 + Math.sin(sx * 4 + sz * 3) * 0.8);

/** The ward's oven, and its keep-off circles. */
export function breadOven(yard: Yard): void {
  const oven = nook(yard, PLACES.oven).at('bread oven', 0, 0);
  ovenOf(oven, yard.mats);
  stand(yard, oven);
}

/** An oven, its back to -z: under a cap of its own, or indoors its flue carried up to a ceiling `ceiling` high. */
export function ovenOf(oven: Node, mats: CastleMats, ceiling?: number): void {
  const rng = mulberry(71);
  // --- its base: two piers of dressed stone and a back, a lintel over the recess the billets are in ---
  for (const side of [-1, 1]) {
    block(oven, 0.38, 0.86, 1.37, side * 0.645, 0, 0, mats.wall);
    for (let k = 0; k < 4; k++) board(oven, k % 2 ? 0.17 : 0.27, 0.205, 0.05, side * (0.835 - (k % 2 ? 0.085 : 0.135) + 0.012), 0.006 + k * 0.212, 0.685,
      mats.trim, { ease: 0.012 });
  }
  block(oven, 0.94, 0.86, 0.6, 0, 0, -0.379, mats.wall);
  board(oven, 0.96, 0.17, 1.36, 0, 0.69, 0.004, mats.trim, { ease: 0.014 });
  board(oven, 1.82, 0.105, 1.55, 0, 0.86, 0.067, mats.trim, { ease: 0.02 });
  trim(oven, SECTIONS.rail, 1.67, 1.37, 0.05, 0.08, 0, 0.785, -0.685, mats.trim);
  for (let row = 0; row < 4; row++) for (let k = 0; k < 5 - (row % 2); k++) {
    const x = (k - (4 - (row % 2)) / 2) * 0.172;
    const y = 0.086 + row * 0.15;
    log(oven, mats, V(x + (rng() - 0.5) * 0.012, y, -0.06), V(x, y, 0.62 + rng() * 0.07), 0.074 + rng() * 0.009);
  }
  // --- its dome, clay smoothed on by hand and blackened over the mouth, with a course of brick round its foot ---
  clay(oven, mats, FLUE.x, FLUE.z, FLUE.half);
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
  const [first, course] = [1.59, 0.0845];
  const rows = ceiling ? Math.floor((ceiling - first) / course) : 9;
  for (let row = 0; row < rows; row++) board(oven, 0.36 + (row % 2) * 0.012, 0.0815, 0.361 + (row % 2) * 0.012, -0.24, first + row * course, -0.18, mats.clay, { ease: 0.012 });
  for (const y of ceiling ? [2.05, ceiling - 0.2] : [2.05, 2.33]) board(oven, 0.435, 0.075, 0.436, -0.24, y, -0.18, mats.trim, { ease: 0.015 });
  if (!ceiling) {
    board(oven, 0.27, 0.018, 0.27, -0.24, 2.4, -0.18, mats.dark);
    for (const side of [-1, 1]) board(oven, 0.06, 0.13, 0.4, -0.24 + side * 0.16, 2.405, -0.18, mats.trim, { ease: 0.01 });
    board(oven, 0.5, 0.045, 0.5, -0.24, 2.535, -0.18, mats.trim, { ease: 0.012 });
  }
  // --- two loaves cooling on its sill, and one behind them ---
  loaf(oven, mats, -0.215, TOP, 0.79, 0.5, 0.86);
  loaf(oven, mats, 0.2, TOP, 0.785, -0.35, 0.8);
  // --- the peel, floured, and the rake, their heads on the ground and their shafts leant on the sill ---
  for (const side of [-1, 1]) {
    const x = side * 0.79;
    // Keep the shaft and head on one lean, the shaft touching the
    // front of the stone sill and the teeth just biting the ground.
    const depth = (height: number) => 1.052 - height * 0.2;
    const bottom = side < 0 ? 0.19 : 0.145;
    pole(oven, V(x, bottom, depth(bottom)), V(x, 1.594, depth(1.594)), 0.019, mats.planks);
    fine(add(oven, shapes.torus(0.033, 0.006, 5, 12), mats.iron, x, 1.622, depth(1.622)));
    if (side < 0) {
      const head = framed(oven, x, 0.001, depth(0.001));
      head.rotation.x = -0.197;
      board(head, 0.29, 0.39, 0.022, 0, 0, 0, mats.planks, { ease: 0.009 });
      fine(add(head, shapes.circle(0.1, 16), mats.crumb, 0, 0.17, 0.0135)).scale.set(1, 1.35, 1);
    } else {
      const rake = framed(oven, x, 0.126, depth(0.126));
      rake.rotation.x = -0.197;
      board(rake, 0.27, 0.04, 0.03, 0, 0, 0, mats.iron, { ease: 0.006 });
      for (let k = -2; k <= 2; k++) fine(bent(rake, [V(k * 0.056, 0.01, 0), V(k * 0.056, -0.07, 0.012), V(k * 0.056, -0.135, 0.055)], 0.008, mats.iron, 5, 5));
    }
  }
}

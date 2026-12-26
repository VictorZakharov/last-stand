// The keep's front over the ward: its splayed plinth, strings and pilasters, its leaded windows in carved cases, the
// portal's gable with the Marshal's arms over the great door, and a crown on its corbels with the great tower behind.
import { KEEP } from '../../data/castle';
import { LitMaterial, Mesh, Node, Vec2, Vec3, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { arms } from './arms';
import { Laid, newOutline, sawnOut } from './eased';
import { cage } from './fittings';
import { leadedWindow } from './glazing';
import { board, boss, fine, framed, frieze, relief, SECTIONS, stud, trim, turned } from './joinery';
import { pole } from './kit';
import type { CastleMats } from './mats';
import { archLine, doorCase, moulded } from './stonework';
import { tower } from './towers';
import { battlement, block, corbelTable, put, TEXEL } from './wallwork';
import { bent } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** the keep's door: its half width and its height to the spring (m) */
const DOOR = { half: 1.25, spring: 2.3 };
/** the portal it stands in: how far out of the wall, its half width, its eaves and its gable's top (m) */
const PORTAL = { out: 0.54, half: 2.62, eaves: 4.05, top: 6.0 };

/** One of the great door's leaves, hung at its outer edge (`side` of the middle), its foot at y = 0 and its face to +z. */
function leaf(node: Node, mats: CastleMats, side: number): void {
  const { half, spring } = DOOR;
  /** how high the opening is at x */
  const head = (x: number): number => spring + Math.sqrt(Math.max(0, half * half - x * x));
  const planks = 5, gap = 0.012;
  for (let k = 0; k < planks; k++) {
    const [from, to] = [gap + (k / planks) * (half - gap), gap + ((k + 1) / planks) * (half - gap) - 0.007];
    const outline = newOutline();
    outline.moveTo(side * from, 0.02);
    outline.lineTo(side * to, 0.02);
    for (let step = 0; step <= 4; step++) {
      const x = to + ((from - to) * step) / 4;
      outline.lineTo(side * x, head(Math.min(x, half - 0.02)));
    }
    outline.lineTo(side * from, 0.02);
    // (sawn out of a board: its grain up it)
    put(node, uprightGrain(sawnOut(outline, 0.07, 2, 0.007)), mats.planks, 0, 0, 0);
  }
  // --- its frame: a stile by the middle, one at its hinges, three rails and a rib round its head ---
  const mid = side * (half / 2);
  board(node, 0.11, head(0.07) - 0.07, 0.045, side * 0.068, 0.04, 0.055, mats.timber);
  board(node, 0.11, spring - 0.05, 0.045, side * (half - 0.07), 0.04, 0.055, mats.timber);
  for (const y of [0.05, 1.12, 2.24]) board(node, half - 0.24, y > 1 ? 0.14 : 0.2, 0.04, mid, y, 0.053, mats.timber);
  // (iron: long straps from its hinges, studs in rows between them, a ring on its rose, a lock)
  for (const y of [0.62, 1.74, 2.7]) {
    const long = y > spring ? 0.72 : 1.02;
    const out = y > spring ? Math.sqrt(half ** 2 - (y - spring) ** 2) - 0.04 : half - 0.02;
    hinge(framed(node, side * out, y, 0.035), mats, long, -side);
  }
  for (const y of [0.36, 0.9, 1.44, 2.02]) for (let k = 0; k < 5; k++) stud(node, side * (0.2 + k * 0.2), y, 0.036, 0.019, mats.iron);
  for (const y of [0.15, 1.19, 2.31]) for (let k = 0; k < 6; k++) stud(node, side * (0.17 + k * 0.18), y, 0.074, 0.014, mats.iron);
  boss(node, mats, 'rosette', 0.085, side * 0.21, 1.19, 0.079, { material: mats.iron as LitMaterial });
  const ring = fine(put(node, shapes.torus(0.095, 0.015, 7, 20), mats.iron, side * 0.21, 1.1, 0.105));
  ring.rotation.x = -0.1;
  if (side > 0) {
    board(node, 0.13, 0.19, 0.012, 0.11, 0.86, 0.079, mats.iron, { ease: 0.003 });
    fine(put(node, shapes.cylinder(0.014, 0.014, 0.006, 8).rotateX(Math.PI / 2), mats.dark, 0.11, 0.98, 0.088));
    fine(board(node, 0.012, 0.045, 0.006, 0.11, 0.928, 0.086, mats.dark, { ease: 0 }));
  }
}

/** A sawn board's picture turned so its grain runs up it. */
function uprightGrain(geometry: Geometry): Geometry {
  const { position, uv } = geometry.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, position.getX(k) * 1.4, position.getY(k) * 0.7);
  return geometry;
}

/** A strap hinge from its pin at the node's middle, `long` toward `way`: a tapering band that splits into three curling leaves. */
function hinge(node: Node, mats: CastleMats, long: number, way: number): void {
  const outline = newOutline();
  outline.moveTo(0, -0.045);
  outline.lineTo(0, 0.045);
  outline.lineTo(way * long * 0.72, 0.026);
  outline.quadraticCurveTo(way * long * 0.8, 0.07, way * long * 0.9, 0.032);
  outline.quadraticCurveTo(way * long * 0.92, 0.012, way * long, 0);
  outline.quadraticCurveTo(way * long * 0.92, -0.012, way * long * 0.9, -0.032);
  outline.quadraticCurveTo(way * long * 0.8, -0.07, way * long * 0.72, -0.026);
  outline.lineTo(0, -0.045);
  put(node, sawnOut(outline, 0.014, 4, 0.003), mats.iron, 0, 0, 0.007).castShadow = false;
  for (const s of [-1, 1]) {
    fine(bent(node, [V(way * long * 0.36, 0, 0.012), V(way * long * 0.46, s * 0.07, 0.012), V(way * long * 0.6, s * 0.14, 0.012),
      V(way * long * 0.66, s * 0.1, 0.012), V(way * long * 0.58, s * 0.085, 0.012)], 0.009, mats.iron, 12, 5));
  }
  for (const share of [0.08, 0.28, 0.5, 0.68]) stud(node, way * long * share, 0, 0.014, 0.014, mats.iron);
  fine(put(node, shapes.cylinder(0.022, 0.022, 0.15, 8), mats.iron, 0, 0, 0.01));
}

/** A clustered pier before the portal at x: a base, three shafts bound at their middle, a carved capital, a pinnacle. */
function pier(node: Node, mats: CastleMats, x: number, z: number): void {
  const one = framed(node, x, 0, z);
  board(one, 0.66, 0.3, 0.6, 0, 0, 0, mats.trim, { ease: 0.03, texel: TEXEL });
  board(one, 0.56, 0.12, 0.5, 0, 0.3, 0, mats.trim, { ease: 0.04, texel: TEXEL });
  board(one, 0.3, 3.1, 0.3, 0, 0.42, -0.04, mats.trim, { ease: 0.02, texel: TEXEL });
  for (const [px, pz] of [[-0.17, 0.06], [0.17, 0.06], [0, 0.16]]) {
    const profile = [[0.1, 0], [0.1, 0.04], [0.075, 0.07], [0.085, 0.1], [0.064, 0.13], [0.064, 1.48], [0.088, 1.51], [0.088, 1.59], [0.064, 1.62],
      [0.064, 2.86], [0.085, 2.88], [0.07, 2.92], [0.08, 3.02], [0.125, 3.1]];
    put(one, shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), 10), mats.trim, px, 0.42, pz);
  }
  for (const [y, wide, deep, high] of [[3.5, 0.6, 0.54, 0.07], [3.57, 0.68, 0.62, 0.1]]) board(one, wide, high, deep, 0, y, 0, mats.trim, { ease: 0.02, texel: TEXEL });
  // (its pinnacle: a little gabled block, a spire of eight sides crocketed at its corners)
  board(one, 0.42, 0.62, 0.42, 0, 3.67, 0, mats.trim, { ease: 0.016, texel: TEXEL });
  relief(one, mats, 'tracery', 0.32, 0.48, 0, 3.97, 0.21, { material: mats.carvedStone });
  board(one, 0.52, 0.08, 0.52, 0, 4.29, 0, mats.trim, { ease: 0.02, texel: TEXEL });
  put(one, shapes.cone(0.27, 1.05, 4).rotateY(Math.PI / 4), mats.trim, 0, 4.89, 0);
  for (let k = 0; k < 3; k++) {
    for (let corner = 0; corner < 4; corner++) {
      const angle = Math.PI / 4 + (corner * Math.PI) / 2, r = 0.27 * (1 - (k + 0.6) / 3.6) + 0.012;
      fine(put(one, shapes.sphere(0.036 - k * 0.006, 6, 4), mats.trim, Math.sin(angle) * r, 4.37 + ((k + 0.6) / 3.6) * 1.05, Math.cos(angle) * r));
    }
  }
  turned(one, 'finial', 0.075, 0.26, 0, 5.33, 0, mats.trim, 8);
}

/** The portal: a gabled block of dressed stone out of the wall, the door's moulded arch in it, her arms over that. */
function portal(node: Node, mats: CastleMats): void {
  const { half, spring } = DOOR;
  const { out, half: wide, eaves, top } = PORTAL;
  const face = framed(node, 0, 0, out);
  const outline = newOutline();
  outline.moveTo(-wide, 0);
  outline.lineTo(-half - 0.03, 0);
  outline.lineTo(-half - 0.03, spring);
  outline.absarc(0, spring, half + 0.03, Math.PI, 0, true);
  outline.lineTo(half + 0.03, 0);
  outline.lineTo(wide, 0);
  outline.lineTo(wide, eaves);
  outline.lineTo(0, top);
  outline.lineTo(-wide, eaves);
  outline.lineTo(-wide, 0);
  const block = shapes.extrude(outline, { depth: out + 0.02, bevelEnabled: false, curveSegments: 16 });
  const { uv } = block.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * TEXEL, uv.getY(k) * TEXEL);
  put(face, block, mats.keep, 0, 0, -out - 0.02);
  doorCase(face, mats, half, spring);
  put(face, moulded(archLine(half + 0.44, spring), [[0, 0], [0, 0.05], [0.05, 0.09], [0.1, 0.05], [0.11, 0]], 20), mats.trim, 0, 0, 0);
  // --- its gable: a coping up each slope with leaves along it, a cross over all ---
  const slope = Math.atan2(top - eaves, wide), long = Math.hypot(top - eaves, wide);
  for (const side of [-1, 1]) {
    const rake = framed(face, side * wide, eaves, -out / 2);
    rake.rotation.z = side > 0 ? Math.PI - slope : slope;
    const up = side > 0 ? -1 : 1;
    board(rake, long + 0.1, 0.12, out + 0.2, long / 2 - 0.03, up > 0 ? 0 : -0.12, 0.06, mats.trim, { ease: 0.025, texel: TEXEL });
    board(rake, long - 0.06, 0.1, 0.1, long / 2, up > 0 ? -0.1 : 0, out / 2 + 0.03, mats.trim, { ease: 0.03, texel: TEXEL });
    for (let k = 1; k < 7; k++) {
      const crocket = framed(rake, (k / 7) * long, up * 0.13, out / 2 + 0.06);
      fine(put(crocket, shapes.sphere(0.07, 7, 5).scale(1, 0.9, 0.8), mats.trim, 0, up * 0.03, 0));
      fine(put(crocket, shapes.sphere(0.045, 6, 4), mats.trim, 0.06, up * 0.08, 0));
    }
  }
  board(face, 0.3, 0.28, out + 0.12, 0, top - 0.06, -out / 2 + 0.03, mats.trim, { ease: 0.03, texel: TEXEL });
  turned(face, 'finial', 0.15, 0.62, 0, top + 0.2, -0.1, mats.trim, 10);
  // (her arms, a rosette either side)
  arms(face, mats, 0, 4.72, 0, 0.43);
  for (const side of [-1, 1]) {
    put(face, shapes.cylinder(0.27, 0.29, 0.06, 20).rotateX(Math.PI / 2), mats.trim, side * 1.02, 4.32, 0.02);
    boss(face, mats, 'rosette', 0.23, side * 1.02, 4.32, 0.051, { material: mats.carvedStone });
  }
  // --- the door in it, its step, the piers before it and a lantern on each ---
  const hung = framed(face, 0, 0, -0.16);
  for (const side of [-1, 1]) leaf(hung, mats, side);
  // (a threshold in the doorway, two broad worn steps before it)
  board(face, half * 2 + 0.05, 0.05, out, 0, 0, -out / 2, mats.trim, { ease: 0.012, texel: TEXEL });
  board(face, 3.3, 0.035, 0.95, 0, 0, 0.3, mats.trim, { ease: 0.02, texel: TEXEL });
  for (const side of [-1, 1]) {
    pier(face, mats, side * 2.27, 0.2);
    const arm = framed(face, side * 1.88, 2.62, 0.4);
    fine(bent(arm, [V(side * 0.2, 0.1, -0.1), V(side * 0.12, 0.22, 0.02), V(0, 0.3, 0.12), V(-side * 0.02, 0.24, 0.2), V(0, 0.16, 0.18)], 0.014, mats.iron, 12, 6));
    cage(arm, mats, 0, -0.26, 0.18);
  }
}

/** the lancets' emblems the front shows, by their place on the glass's sheet (glass.ts) */
const EMBLEM = { tower: 0, blades: 1, sheaf: 3, horseshoe: 5, crown: 7, star: 8 };

/** The keep's front (its frame: x across, its face at z = 0, the ward to +z), `glass` in its windows. */
export function keepFront(parent: Node, mats: CastleMats, glass: LitMaterial): void {
  const { half, high, out } = KEEP;
  const deep = out + 4;
  const wide = half * 2;
  // (its foot, open at the portal: run across the doorway it walled the door up to its hinges)
  block(parent, PORTAL.half * 2, 1.1, deep, 0, 0, -deep / 2, mats.keep);
  for (const side of [-1, 1]) {
    const [from, to] = [PORTAL.half - 0.2, half];
    const [middle, long] = [side * (from + to) / 2, to - from];
    // (its back just short of the wall's over it and of the portal's)
    block(parent, long, 1.1, deep + 0.49, middle, 0, -deep / 2 + 0.255, mats.wall);
    trim(parent, SECTIONS.cornice, long, 0.42, 0.1, 0.24, middle, 1.08, 0.1, mats.trim);
  }
  block(parent, wide, high - 1.1, deep, 0, 1.1, -deep / 2, mats.keep);
  // --- a string over the lower windows with a vine cut along it, another under the upper ones ---
  for (const side of [-1, 1]) {
    const [from, to] = [PORTAL.half * 0.42, half - 1.4];
    const [mid, long] = [side * (from + to) / 2, to - from];
    board(parent, long, 0.42, 0.06, mid, 4.86, 0.02, mats.trim, { ease: 0.012, texel: TEXEL });
    frieze(parent, mats, 'vine', long - 0.06, 0.32, mid, 5.05, 0.05, { material: mats.carvedStone });
  }
  trim(parent, SECTIONS.cornice, wide - 0.2, 0.08, 0.13, 0.22, 0, 5.28, 0, mats.trim);
  // (pilasters between the windows, each set back as it goes up)
  for (const x of [-5.15, 5.15]) {
    for (const [foot, top, w, d] of [[1.3, 4.84, 0.52, 0.2], [5.5, 8.3, 0.48, 0.16], [8.42, high - 0.9, 0.42, 0.11]]) {
      board(parent, w, top - foot, d, x, foot, d / 2 - 0.02, mats.keep, { ease: 0.02, texel: TEXEL });
      const cap = board(parent, w + 0.06, 0.1, d + 0.06, x, top, d / 2 - 0.02, mats.trim, { ease: 0.03, texel: TEXEL });
      cap.castShadow = false;
    }
  }
  // --- its crown ---
  corbelTable(parent, mats, wide - 3.0, high + 0.02, 0, 0.32);
  block(parent, wide + 0.1, 0.5, deep + 0.4, 0, high, -deep / 2 + 0.16, mats.keep);
  battlement(parent, -half, half, high + 0.5, 0.16, mats, mats.keep);
  for (const x of [-4.4, -1.5, 1.5, 4.4]) spout(framed(parent, x, high + 0.3, 0.34), mats);
  // (a great tower rising behind)
  block(parent, 7, 7.5, 5, 0, high, -4.6, mats.keep);
  corbelTable(framed(parent, 0, high + 7.5, -2.1), mats, 7, 0, 0, 0.26);
  for (const side of [-1, 1]) corbelTable(framed(parent, side * 3.5, high + 7.497, -4.6, (side * Math.PI) / 2), mats, 5, 0, 0, 0.26);
  block(parent, 7.6, 0.3, 5.6, 0, high + 7.5, -4.6, mats.trim);
  battlement(parent, -3.6, 3.6, high + 7.8, -2.05, mats, mats.keep);
  trim(parent, SECTIONS.cornice, 7, 0.08, 0.1, 0.18, 0, high + 2.1, -2.1, mats.trim);
  // (the emblems of all her house over the ward, a pair of each either side of the tower's: one the same in every light)
  for (const [x, emblem] of [[-1.7, EMBLEM.star], [0, EMBLEM.tower], [1.7, EMBLEM.star]]) leadedWindow(framed(parent, x, 0, -2.1), mats, 0, high + 2.6, 0.36,
    1.8, glass, emblem);
  // --- its windows and its door ---
  for (const side of [-1, 1]) {
    for (const [x, emblem] of [[6.1, EMBLEM.sheaf], [4.2, EMBLEM.blades]]) leadedWindow(framed(parent, side * x, 0, 0), mats, 0, 2.5, 0.36, 1.45, glass, emblem);
    for (const [x, emblem] of [[6.1, EMBLEM.crown], [3.2, EMBLEM.horseshoe]]) leadedWindow(framed(parent, side * x, 0, 0), mats, 0, 6.65, 0.46, 2.1, glass, emblem);
  }
  leadedWindow(framed(parent, 0, 0, 0), mats, 0, 7.05, 0.52, 2.3, glass, EMBLEM.tower);
  portal(parent, mats);
  // --- a turret at each of its front corners ---
  for (const side of [-1, 1]) tower(framed(parent, side * (half + 0.2), 0, -0.7), 1.75, high + 1.2, mats, true);
}

/** a spout's wing from its shoulder (0, 0), out and up: its long finger, and the scallops between its bones back to the body */
const WING = [[0.05, 0.3], [0.2, 0.52], [0.24, 0.36], [0.36, 0.34], [0.33, 0.2], [0.42, 0.1], [0.26, 0.05], [0.22, -0.08]] as const;

/** A dragon stretched out from the crown, its wings half open, the rain off the roof let go at its jaws (its frame: out along +z). */
function spout(node: Node, mats: CastleMats): void {
  const stone = (geometry: Geometry, x: number, y: number, z: number): Mesh => put(node, geometry, mats.trim, x, y, z);
  // (its body and its neck, thick at the wall and slim behind the jaws)
  const spine = [[-0.1, 0.17, -0.05], [-0.06, 0.18, 0.16], [0.0, 0.14, 0.36], [0.07, 0.095, 0.55], [0.1, 0.08, 0.7]] as const;
  const laid = new Laid();
  let before: number[] = [];
  spine.forEach(([y, r, z], row) => {
    const ring = Array.from({ length: 11 }, (_, k) => {
      const angle = (TAU * k) / 10;
      return laid.corner(V(Math.sin(angle) * r, y + Math.cos(angle) * r * 1.1, z), V(Math.sin(angle), Math.cos(angle), 0.1), k / 10, row / 4);
    });
    if (row) for (let k = 1; k <= 10; k++) laid.quad(before[k - 1], before[k], ring[k], ring[k - 1], V(Math.sin((TAU * (k - 0.5)) / 10),
      Math.cos((TAU * (k - 0.5)) / 10), 0));
    before = ring;
  });
  stone(laid.geometry(), 0, 0, 0);
  // (its head: the brow, a jaw above and one dropped below, the dark between them)
  stone(shapes.sphere(1, 10, 7).scale(0.092, 0.085, 0.12), 0, 0.12, 0.76);
  fine(stone(shapes.cylinder(0.035, 0.078, 0.2, 7).scale(1, 1, 0.62).rotateX(Math.PI / 2 - 0.02), 0, 0.125, 0.9));
  fine(stone(shapes.cylinder(0.026, 0.06, 0.18, 7).scale(1, 1, 0.42).rotateX(Math.PI / 2 + 0.4), 0, 0.025, 0.86));
  fine(put(node, shapes.sphere(1, 7, 5).scale(0.045, 0.03, 0.08), mats.dark, 0, 0.068, 0.87));
  for (const side of [-1, 1]) {
    fine(stone(shapes.cone(0.032, 0.3, 6).rotateX(-0.95).rotateY(side * 0.3), side * 0.085, 0.26, 0.64));
    fine(put(node, shapes.sphere(0.014, 6, 4), mats.dark, side * 0.075, 0.15, 0.82));
    // (a wing held up and back, its bones standing out of it)
    const wing = framed(node, side * 0.13, 0.03, 0.24, side * 0.5);
    wing.rotation.z = -side * 0.32;
    wing.scale.setScalar(1.55);
    const outline = newOutline();
    outline.moveTo(0, 0);
    for (const [out, up] of WING) outline.lineTo(side * out, up);
    outline.lineTo(0, 0);
    put(wing, shapes.extrude(outline, { depth: 0.022, bevelEnabled: false }), mats.trim, 0, 0, 0);
    [WING[1], WING[3], WING[5]].forEach(([out, up], k) => fine(pole(wing, V(0, 0, 0.011), V(side * out, up, 0.011), 0.0155 + k * 0.0018, mats.trim, 5)));
    // (a haunch, and the foot it grips the corbel with)
    stone(shapes.sphere(1, 8, 6).scale(0.065, 0.12, 0.1), side * 0.15, -0.14, 0.2);
    fine(stone(shapes.sphere(1, 7, 5).scale(0.045, 0.035, 0.09), side * 0.15, -0.25, 0.27));
  }
  for (let k = 0; k < 5; k++) fine(stone(shapes.cone(0.022, 0.075 - k * 0.006, 4), 0, 0.12 + k * 0.012, 0.1 + k * 0.125));
}

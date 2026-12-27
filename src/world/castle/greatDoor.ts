// The keep's great door: its two leaves strapped in iron, and the portal it stands in, a gabled block of dressed stone between
// clustered piers, the Marshal's arms over the arch.
import { LitMaterial, Node, Vec2, Vec3, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { keepApart } from '../rooms';
import { arms } from './arms';
import { newOutline, sawnOut } from './eased';
import { cage } from './fittings';
import { board, boss, fine, framed, relief, stud, turned } from './joinery';
import type { CastleMats } from './mats';
import { archLine, doorCase, moulded } from './stonework';
import { put, TEXEL } from './wallwork';
import { bent } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** the keep's door: its half width and its height to the spring (m) */
const DOOR = { half: 1.25, spring: 2.3 };
/** The portal it stands in: how far out of the wall, its half width, its eaves and its gable's top (m) */
export const PORTAL = { out: 0.54, half: 2.62, eaves: 4.05, top: 6.0 };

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
export function* portal(node: Node, mats: CastleMats): Generator<void, (open: number) => void> {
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
  yield;
  doorCase(face, mats, half, spring);
  put(face, moulded(archLine(half + 0.44, spring), [[0, 0], [0, 0.05], [0.05, 0.09], [0.1, 0.05], [0.11, 0]], 20), mats.trim, 0, 0, 0);
  // --- its gable: a coping up each slope with leaves along it, a cross over all ---
  const slope = Math.atan2(top - eaves, wide), long = Math.hypot(top - eaves, wide);
  for (const side of [-1, 1]) {
    yield;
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
  const hinges: Node[] = [];
  for (const side of [-1, 1]) {
    yield;
    const pivot = framed(hung, side * half, 0, 0);
    pivot.name = side < 0 ? 'keep west hinge' : 'keep east hinge';
    leaf(framed(pivot, -side * half, 0, 0), mats, side);
    keepApart(pivot, true);
    hinges.push(pivot);
  }
  yield;
  // (a threshold in the doorway, two broad worn steps before it)
  board(face, half * 2 + 0.05, 0.05, out, 0, 0, -out / 2, mats.trim, { ease: 0.012, texel: TEXEL });
  board(face, 3.3, 0.035, 0.95, 0, 0, 0.3, mats.trim, { ease: 0.02, texel: TEXEL });
  for (const side of [-1, 1]) {
    yield;
    pier(face, mats, side * 2.27, 0.2);
    const arm = framed(face, side * 1.88, 2.62, 0.4);
    fine(bent(arm, [V(side * 0.2, 0.1, -0.1), V(side * 0.12, 0.22, 0.02), V(0, 0.3, 0.12), V(-side * 0.02, 0.24, 0.2), V(0, 0.16, 0.18)], 0.014, mats.iron, 12, 6));
    cage(arm, mats, 0, -0.26, 0.18);
  }
  return open => {
    const angle = 1.34 * open * open * (3 - 2 * open);
    hinges[0].rotation.y = angle;
    hinges[1].rotation.y = -angle;
  };
}

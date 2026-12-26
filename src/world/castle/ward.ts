// Highwarden's walls (data/castle.ts: its plan) put together: its curtain walls with their wall-walk and battlements, the
// postern, and what stands along them: the ground (groundwork.ts), a tower at each corner (towers.ts), the gatehouse
// (gate.ts) and the keep's front (keepFront.ts), laid with wallwork.ts. Each side is a group of its own, so the one the camera stands outside
// of is left out (`cutAway` in room.ts), its lowest courses staying as a stump.
import { KEEP, TOWERS, WARD } from '../../data/castle';
import { POSTERN } from '../../data/castleGarden';
import { LitMaterial, Mat4, Node, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { newOutline, sawnOut } from './eased';
import { gatehouse, PASSAGE, slide } from './gate';
import { leadedGlass } from './glazing';
import { Planting, type GreenMats } from './greenery';
import { ground, ivy } from './groundwork';
import { board, fine, framed } from './joinery';
import { keepFront } from './keepFront';
import type { CastleMats } from './mats';
import { tower } from './towers';
import { battlement, block, MERLON, put, surround, TEXEL, vaulted } from './wallwork';

/** a side of the ward */
export type Side = 'north' | 'south' | 'west' | 'east';
export const SIDES: readonly Side[] = ['north', 'south', 'west', 'east'];

/** how high the courses left of a cut wall stand (m) */
const STUMP = 0.45;

/** the lamps behind the keep's windows */
const GLASS_LIT = 0xffb060;

/** The ward as built: its sides, their towers, and what's cut with which side. */
export interface Ward {
  sides: Record<Side, Node>;
  /** each corner's tower, cut away with either side it stands on */
  corners: { node: Node; sides: readonly [Side, Side] }[];
  /** what a body and an arrow meet: a plain box or drum for each part of the walls */
  solids: { geometry: Geometry; at: Mat4; name: string }[];
  /** the keep's leaded windows, lit by the hour */
  glass: LitMaterial;
}

/** how many buttressed bays a curtain wall `long` from end to end has */
const baysOf = (long: number): number => Math.round(long / 6.4);
/** How far along such a wall from its middle it's bare between two buttresses, about `bays` of them out (m). */
export const betweenBays = (long: number, bays: number): number =>
  (Math.round(bays - (baysOf(long) % 2) / 2) + (baysOf(long) % 2) / 2) * (long / baysOf(long));

/** A wall `long` by `high` and `thick` about z = 0, standing on the stump's courses, with the postern's round-topped way
 *  through it at x = `POSTERN.z` (the east wall's own x). */
function pierced(long: number, high: number, thick: number): Geometry {
  const { z: at, half, spring } = POSTERN;
  const outline = new shapes.Outline();
  outline.moveTo(-long / 2, STUMP);
  outline.lineTo(at - half, STUMP);
  outline.lineTo(at - half, spring);
  outline.absarc(at, spring, half, Math.PI, 0, true);
  outline.lineTo(at + half, STUMP);
  outline.lineTo(long / 2, STUMP);
  outline.lineTo(long / 2, high);
  outline.lineTo(-long / 2, high);
  const geometry = shapes.extrude(outline, { depth: thick, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -thick / 2);
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * TEXEL, uv.getY(i) * TEXEL);
  return vaulted(geometry, at, half, spring);
}

/** The postern's dressed stones on both faces of the east wall, and its iron gate stood open into the garden. */
function postern(parent: Node, mats: CastleMats): void {
  const { half, spring, z } = POSTERN;
  for (const [face, turn] of [[0.02, 0], [-WARD.thick - 0.02, Math.PI]]) {
    const frame = new Node();
    frame.position.set(z, 0, face);
    frame.rotation.y = turn;
    parent.add(frame);
    surround(frame, half, spring, 0.05, mats);
  }
  for (const side of [-1, 1]) {
    const leaf = new Node();
    leaf.position.set(z + side * (half + 0.03), 0, -WARD.thick - 0.26);
    leaf.rotation.y = Math.PI / 2 - side * 0.35;
    parent.add(leaf);
    for (let k = 0; k <= 6; k++) {
      const x = 0.05 + k * 0.17;
      block(leaf, 0.026, spring + 0.1 + 0.55 * Math.sqrt(1 - (k / 6.5) ** 2), 0.026, x, 0.06, 0, mats.iron);
    }
    for (const y of [0.2, 1.0, spring]) block(leaf, 1.1, 0.045, 0.034, 0.55, y, 0, mats.iron);
    put(leaf, shapes.torus(0.17, 0.014, 6, 20), mats.gold, 0.55, 1.42, 0.02).castShadow = false;
  }
}

/** A curtain wall along x, its inner face at z = 0 and its outside to -z, `long` from end to end. */
function curtain(parent: Node, long: number, mats: CastleMats, open = false): void {
  const { high, thick } = WARD;
  if (open) put(parent, pierced(long, high, thick), mats.wall, 0, 0, -thick / 2);
  else block(parent, long, high - STUMP, thick, 0, STUMP, -thick / 2, mats.wall);
  // (a splayed foot, a string course on its corbels under the walk, the walk's flags, its kerb and the battlement outside)
  if (!open) board(parent, long, 0.42, 0.16, 0, 0, 0.0, mats.wall, { ease: 0.06, texel: TEXEL });
  const corbels = Math.round(long / 0.74);
  for (let k = 0; k < corbels; k++) {
    const x = ((k + 0.5) / corbels - 0.5) * (long - 0.4);
    for (const [y, high, out] of [[0.63, 0.13, 0.12], [0.75, 0.12, 0.06]]) fine(board(parent, 0.2, high, out + 0.04, x, WARD.high - y, out / 2 - 0.02,
      mats.trim, { ease: 0, texel: TEXEL }));
  }
  board(parent, long - 0.28, 0.18, 0.2, 0, high - 0.5, 0.06, mats.trim, { ease: 0.035, texel: TEXEL });
  board(parent, long - 0.12, 0.1, thick + 0.12, 0, high - 0.02, -thick / 2, mats.trim, { ease: 0.02, texel: TEXEL });
  battlement(parent, -long / 2, long / 2, high, -thick + MERLON.thick / 2, mats, mats.wall);
  // (buttresses, so a long wall isn't a sheet: each on a broader foot, set back under a sloped cap halfway and again at its top)
  const bays = baysOf(long);
  for (let k = 0; k < bays; k++) {
    const x = ((k + 0.5) / bays - 0.5) * long;
    board(parent, 1.04, 0.52, 0.42, x, 0, 0.21, mats.trim, { ease: 0.05, texel: TEXEL });
    dressed(parent, mats, x, 0.52, 2.38, 0.9, 0.34, k);
    sloped(parent, mats, x, 2.38, 0.9, 0.34, 0.24);
    dressed(parent, mats, x, 2.465, high - 1.5, 0.78, 0.24, k + 1);
    sloped(parent, mats, x, high - 1.5, 0.78, 0.24, 0);
  }
}

/** A buttress's shaft from `from` to `to`: courses of its own dressed stone, each two blocks, the joint now left, now right. */
function dressed(parent: Node, mats: CastleMats, x: number, from: number, to: number, wide: number, deep: number, seed: number): void {
  const courses = Math.max(2, Math.round((to - from) / 0.31));
  const step = (to - from) / courses, joint = 0.012;
  block(parent, wide - 0.03, to - from, deep - 0.015, x, from, (deep - 0.015) / 2, mats.wall);
  for (let k = 0; k < courses; k++) {
    const share = [0.36, 0.62, 0.44, 0.7][(k + seed) % 4];
    const proud = ((k * 5 + seed * 3) % 3) * 0.004;
    for (const [left, right] of [[0, share], [share, 1]]) {
      const long = (right - left) * wide - joint;
      fine(board(parent, long, step - joint, 0.16 + proud, x + ((left + right) / 2 - 0.5) * wide, from + k * step + joint / 2, deep - 0.08 + proud / 2, mats.trim,
        { ease: 0.011, texel: TEXEL }));
    }
  }
}

/** The weathered cap where a buttress `wide` and `deep` is set back to `rest`, its foot at y: a drip along its front, and
 *  a slope from there up to what stands behind it, solid under. */
function sloped(parent: Node, mats: CastleMats, x: number, y: number, wide: number, deep: number, rest: number): void {
  // (each let into the wall by its own depth: their backs lay in one plane)
  board(parent, wide + 0.1, 0.07, deep + 0.058, x, y, (deep + 0.042) / 2, mats.trim, { ease: 0.02, texel: TEXEL });
  const outline = newOutline();
  const [out, rise] = [deep + 0.02, (deep + 0.02 - rest) * 1.15];
  outline.moveTo(-0.004, 0);
  outline.lineTo(out, 0);
  outline.lineTo(out, 0.03);
  outline.lineTo(rest, 0.03 + rise);
  outline.lineTo(-0.004, 0.03 + rise);
  outline.lineTo(-0.004, 0);
  // (drawn from the wall out, then turned so its length lies along the wall)
  const cap = put(parent, sawnOut(outline, wide + 0.05, 1), mats.trim, x, y + 0.07, 0, -Math.PI / 2);
  cap.castShadow = true;
}

/** Ivy on the walls' inner faces, each growth on its own side's node so it goes with it. */
export function climbing({ sides, corners }: Ward, green: GreenMats): void {
  const grown = (parent: Node, growths: readonly (readonly [x: number, high: number, wide: number])[], z = 0.02): void => {
    const planting = new Planting(growths.length * 17 + Math.round(growths[0][0] * 10));
    growths.forEach(([x, high, wide], k) => ivy(planting, x, high, wide, 900 + k * 7 + Math.round(high * 100), () => z));
    planting.build(parent, green);
  };
  grown(sides.west, [[15.4, 3.9, 1.5], [-6.7, 3.0, 1.0]]);
  grown(sides.east, [[-9.0, 4.2, 1.3], [16.4, 3.6, 1.2]]);
  grown(sides.south, [[-13.4, 4.3, 1.5], [7.7, 3.4, 1.0]]);
  grown(sides.north, [[-14.4, 3.7, 1.3], [12.0, 4.4, 1.4]]);
  // (and round the foot of the tower by the kitchen, on the side it shows the ward)
  const [, , , corner] = corners;
  const face = framed(corner.node, 0, 0, 0, Math.PI * 1.25);
  const planting = new Planting(77);
  const r = TOWERS.r;
  ivy(planting, 0, 4.6, 1.6, 41, (x) => Math.sqrt(r * r - x * x) + 0.04);
  planting.build(face, green);
}

/** Highwarden's walls and ground built under `group`. */
export function buildWard(group: Node, mats: CastleMats): Ward {
  const { half, thick, high } = WARD;
  ground(group, mats);
  const solids: Ward['solids'] = [];
  const glass = leadedGlass();
  glass.emissive.set(GLASS_LIT);
  const side = (name: Side, x: number, z: number, turn: number): Node => {
    const node = new Node();
    node.name = `castle ${name}`;
    node.position.set(x, 0, z);
    node.rotation.y = turn;
    group.add(node);
    // (the courses left of it when it's cut away)
    const stump = new Node();
    stump.position.copy(node.position);
    stump.rotation.y = turn;
    group.add(stump);
    if (name === 'south') {
      // (open at the gate)
      const open = PASSAGE.half + 0.05;
      for (const s of [-1, 1]) block(stump, half - open, STUMP, thick, s * (open + half) / 2, 0, -thick / 2, mats.wall);
    } else if (name === 'east') {
      // (and at the postern)
      for (const [from, to] of [[-half, POSTERN.z - POSTERN.half], [POSTERN.z + POSTERN.half, half]]) {
        block(stump, to - from, STUMP, thick, (from + to) / 2, 0, -thick / 2, mats.wall);
      }
    } else block(stump, half * 2, STUMP, thick, 0, 0, -thick / 2, mats.wall);
    const at = new Mat4().makeRotationY(turn).setPosition(x, 0, z);
    // (a box each side of the postern in the east wall, and one over it)
    const out = half + thick, { z: way, half: wide, spring } = POSTERN;
    const parts = name === 'east' ? [[-out, way - wide, 0], [way + wide, out, 0], [way - wide, way + wide, spring + wide]] : [[-out, out, 0]];
    for (const [from, to, foot] of parts) {
      solids.push({
        geometry: shapes.box(to - from, high - foot, thick).translate((from + to) / 2, (high + foot) / 2, -thick / 2), at, name: `castle ${name}`,
      });
    }
    return node;
  };
  const sides: Ward['sides'] = {
    north: side('north', 0, -half, 0),
    south: side('south', 0, half, Math.PI),
    west: side('west', -half, 0, Math.PI / 2),
    east: side('east', half, 0, -Math.PI / 2),
  };
  curtain(sides.west, half * 2, mats);
  curtain(sides.east, half * 2, mats, true);
  postern(sides.east, mats);
  for (const s of [-1, 1]) {
    // (the gate's wall and the keep's: a length either side of what stands in their middle)
    const gateSide = new Node();
    const gateLong = half - TOWERS.gateApart;
    gateSide.position.x = s * (TOWERS.gateApart + gateLong / 2);
    sides.south.add(gateSide);
    curtain(gateSide, gateLong, mats);
    const keepSide = new Node();
    const keepLong = half - KEEP.half;
    keepSide.position.x = s * (KEEP.half + keepLong / 2);
    sides.north.add(keepSide);
    curtain(keepSide, keepLong, mats);
  }
  gatehouse(sides.south, mats);
  slide(sides.south, mats);
  const keep = new Node();
  keep.position.z = KEEP.out;
  sides.north.add(keep);
  keepFront(keep, mats, glass);
  // (its foot, its door's pillars and its turrets as a body meets them)
  const keepAt = new Mat4().makeTranslation(0, 0, -half);
  solids.push({ geometry: shapes.box(KEEP.half * 2, 6, KEEP.out + 0.5).translate(0, 3, (KEEP.out + 0.5) / 2), at: keepAt, name: 'keep' });
  for (const s of [-1, 1]) {
    solids.push(
      { geometry: shapes.cylinder(2, 2.1, 6, 20).translate(s * (KEEP.half + 0.2), 3, KEEP.out - 0.7), at: keepAt, name: 'keep turret' },
      { geometry: shapes.box(1.3, 4, 0.9).translate(s * 2.05, 2, KEEP.out + 0.62), at: keepAt, name: 'keep pillar' },
      { geometry: shapes.cylinder(TOWERS.gateR, TOWERS.gateR + 0.35, 6, 20)
        .translate(s * TOWERS.gateApart, 3, half + thick / 2), at: new Mat4(), name: 'gate tower' },
    );
  }
  const corners = ([['north', 'west', -1, -1], ['north', 'east', 1, -1], ['south', 'west', -1, 1], ['south', 'east', 1, 1]] as const)
    .map(([a, b, x, z]) => {
      const node = new Node();
      node.name = `castle tower ${a} ${b}`;
      node.position.set(x * (half + 0.5), 0, z * (half + 0.5));
      group.add(node);
      tower(node, TOWERS.r, TOWERS.high, mats, a === 'north', Math.atan2(-x, -z));
      solids.push({ geometry: shapes.cylinder(TOWERS.r, TOWERS.r + 0.35, 6, 24).translate(node.position.x, 3, node.position.z),
        at: new Mat4(), name: 'castle tower' });
      return { node, sides: [a, b] as const };
    });
  return { sides, corners, solids, glass };
}

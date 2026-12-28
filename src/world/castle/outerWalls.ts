// The keep's outer walls from inside, on any of its floors: each a node with its inner face at z = 0 and the room to +z,
// left out from above as the camera stands past it (`cutAway`); its windows, leaded and curtained; and its corners cut
// across where a turret's stair opens (turretStair.ts).
import { INSIDE } from '../../data/castleKeep';
import { CUT, signsOf, type Corner, type TurretDoor } from '../../data/castleStairs';
import { LitMaterial, Mat4, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { boxWithUV } from '../propKit';
import { windowCurtains } from './curtains';
import { leadedWindow } from './glazing';
import { courses, LEFT, pierced, put, TEXEL, type Solid } from './innerWalls';
import type { Paint } from './joinery';
import type { CastleMats } from './mats';
import { turretArch } from './turretStair';

/** the keep's outer walls */
export const SIDES = ['north', 'south', 'west', 'east'] as const;
export type Side = (typeof SIDES)[number];

/** A window: its wall, where along it (x or z), its sill, half its width and how high its straight part is (m); its
 *  emblem (glass.ts, its place in the wall says unless given); barred; curtained in a wool. */
export interface WindowAt { side: Side; at: number; sill: number; half: number; high: number; barred?: true; of?: number; wool?: Paint }

/** A floor of the outer walls: from `low` to `high` (y), its floor at `floor`, its corners' arches, what they stand under. */
export interface Band { low: number; high: number; floor: number; arches: readonly TurretDoor[]; under: Node; aloft?: boolean }

/** A corner's arch and turret, left out with either wall it stands across, its lowest course (`stump`) kept; `up`: on its place's
 *  upper floor. */
export interface CornerNode { corner: Corner; node: Node; stump: Node; sides: readonly [Side, Side]; up: boolean }

export interface OuterBuild {
  group: Node; mats: CastleMats; bands: readonly Band[]; windows: readonly WindowAt[]; glass: LitMaterial; solids: Solid[]; stone?: LitMaterial;
  /** The hall's south doorway. The hero and camera still stop at the wall and use the existing exit. */
  entrance?: { half: number; spring: number };
}

/** Iron bars over a window, stood into its sill and its arch. */
function bars(wall: Node, mats: CastleMats, x: number, sill: number, half: number, high: number): void {
  for (const share of [-0.55, 0, 0.55]) {
    const top = high + half * Math.sqrt(1 - share ** 2);
    put(wall, shapes.cylinder(0.014, 0.014, top, 7), mats.iron, x + share * half, sill + top / 2, 0.075);
  }
}

/** A side's corners: the one at its frame's -x and the one at its +x. */
const ENDS: Record<Side, readonly [Corner, Corner]> = {
  north: ['northwest', 'northeast'], south: ['southeast', 'southwest'], west: ['southwest', 'northwest'], east: ['northeast', 'southeast'],
};

/** The walls, their windows and their corners, the floors one over the other in `bands`. */
export function* outerWalls({ group, mats, bands, windows, glass, solids, entrance, stone = mats.plaster }: OuterBuild): Generator<void, { sides: Record<Side, Node>; corners: CornerNode[] }> {
  const { x: halfX, z: halfZ, thick } = INSIDE;
  const top = bands[bands.length - 1].high;
  const wall = (side: Side, x: number, z: number, turn: number): Node => {
    const node = new Node();
    node.name = `keep ${side}`;
    node.position.set(x, 0, z);
    node.rotation.y = turn;
    group.add(node);
    const left = new Node();
    left.position.copy(node.position);
    left.rotation.y = turn;
    group.add(left);
    const along = side === 'north' || side === 'south' ? halfX : halfZ;
    const past = along === halfX ? thick : 0;
    bands.forEach(({ low, high, arches }, nth) => {
      // (a cut corner's arch stands before the wall's end, which goes on a little behind it)
      const [from, to] = ENDS[side].map((corner) => (arches.some((arch) => arch.corner === corner) ? along - CUT + 0.3 : along + past));
      const foot = nth ? low : LEFT.outer;
      if (!nth && side === 'south' && entrance) {
        put(left, courses(-from, -entrance.half, low, foot, thick), stone, 0, 0, -thick / 2);
        put(left, courses(entrance.half, to, low, foot, thick), stone, 0, 0, -thick / 2);
        put(node, pierced(-from, to, foot, high, thick, [0], low, entrance), stone, 0, 0, -thick / 2);
        return;
      }
      if (!nth) put(left, courses(-from, to, low, foot, thick), stone, 0, 0, -thick / 2);
      put(node, courses(-from, to, foot, high, thick), stone, 0, 0, -thick / 2);
    });
    const at = new Mat4().makeRotationY(turn).setPosition(x, 0, z);
    solids.push({ geometry: boxWithUV((along + thick) * 2, top, thick, TEXEL).translate(0, top / 2, -thick / 2), at, name: `keep ${side}` });
    return node;
  };
  const sides = {
    north: wall('north', 0, -halfZ, 0), south: wall('south', 0, halfZ, Math.PI),
    west: wall('west', -halfX, 0, Math.PI / 2), east: wall('east', halfX, 0, -Math.PI / 2),
  };
  for (const { side, at, sill, half, high, barred, of, wool } of windows) {
    yield;
    const [node, x] = [sides[side], side === 'north' || side === 'east' ? at : -at];
    leadedWindow(node, mats, x, sill, half, high, glass, of);
    if (barred) bars(node, mats, x, sill, half, high);
    if (wool) windowCurtains(node, mats, x, sill + high + half + 0.23, wool);
  }
  const corners: CornerNode[] = [];
  for (const { floor, high, arches, under, aloft } of bands) for (const arch of arches) {
    yield;
    const { sx, sz } = signsOf(arch.corner);
    const [node, stump] = ['arch', "arch's foot"].map((part) => {
      const one = new Node();
      one.name = `keep ${arch.corner} ${part}`;
      one.userData.mergeApart = true;
      under.add(one);
      return one;
    });
    // (a hair under the walls' own top, which it stands across the ends of)
    turretArch(arch, floor, high - floor - 0.004, { node, stump }, mats, solids, aloft);
    corners.push({ corner: arch.corner, node, stump, up: !!aloft, sides: [sz < 0 ? 'north' : 'south', sx < 0 ? 'west' : 'east'] });
  }
  return { sides, corners };
}

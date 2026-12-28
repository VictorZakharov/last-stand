// The keep's inside as a shell (data/castleKeep.ts: its plan): its floors, its outer walls with their
// lancets, the walls between the hall and the rooms off it with their round-topped doorways, and its ceilings. From above
// the ceilings and the inner walls over their lowest courses are left out, and an outer wall the camera stands outside of
// (`cutAway` in keepRoom.ts), so every room is seen into. The upper floor's own, its floors, galleries and stairs, are
// storey.ts'.
import { HALL, INSIDE, UPPER } from '../../data/castleKeep';
import { KEEP_PLAN, KEEP_ROOMS } from '../../data/castleRooms';
import { ARCHES, CUT } from '../../data/castleStairs';
import { Color, LitMaterial, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Obstacle } from '../../types';
import { keepApart } from '../rooms';
import type { KeepOff } from './balustrade';
import { leadedGlass, roseWindow } from './glass';
import { ceilings } from './hallRoof';
import { innerWalls, put, type InnerNodes, type Solid } from './innerWalls';
import { board, framed, panel, pull, SECTIONS, strap, trim } from './joinery';
import { block } from './kit';
import type { CastleMats } from './mats';
import { outerWalls, SIDES, type CornerNode, type Side, type WindowAt } from './outerWalls';
import { rose } from './roseGlass';
import { doorCase } from './stonework';
import { buildStorey } from './storey';
import { opening } from './wallwork';

/** the way out's door: its half width and its spring (m) */
const DOOR = { half: 1.25, spring: 2.3 };

/** A floor's shell as built. */
export interface FloorShell {
  sides: Record<Side, Node>;
  /** what's over the inner walls' lowest courses under the upper floor: `west` and `east` of the hall, each with what
   *  hangs on it, and between the rooms */
  inner: InnerNodes;
  /** the turrets' arches across its corners */
  corners: CornerNode[];
  ceiling: Node;
  /** the windows' glass, lit by the day outside (keepRoom.ts sets it by the hour): each its colour by day */
  glass: { material: LitMaterial; day: Color }[];
  solids: Solid[];
}
/** The keep's two lower floors' shell. */
export interface Shell extends FloorShell {
  /** The ground floor's way out, from shut (0) to both leaves clear (1). */
  swing: (open: number) => void;
  /** the upper floor with all that stands on it, and its own inner walls over their lowest courses, as `inner` */
  storey: Node;
  above: InnerNodes;
  /** what keeps a body alone from the upper floor's edges */
  offs: KeepOff[];
}

/** The floors: the hall's and the west rooms' slabs, the east rooms' boards. */
function floors(group: Node, mats: CastleMats): void {
  const wide = INSIDE.x - HALL.half;
  const slab = (w: number, d: number, x: number, z: number, material: LitMaterial): void => {
    block(group, w, 0.2, d, x, -0.2, z, material).castShadow = false;
  };
  slab(HALL.half * 2, INSIDE.z * 2, 0, 0, mats.flags);
  slab(wide, INSIDE.z * 2, -(HALL.half + wide / 2), 0, mats.flags);
  slab(wide, INSIDE.z * 2, HALL.half + wide / 2, 0, mats.floor);
}

/** Between the hall and the outer doors. In the south wall's frame the hall lies towards +z. */
function vestibule(face: Node, mats: CastleMats): void {
  const { half, spring } = DOOR;
  const depth = 2.9, high = spring + half, thick = INSIDE.thick;
  block(face, half * 2, 0.2, depth, 0, -0.2, -depth / 2, mats.flags);
  block(face, half * 2, 0.2, depth - thick, 0, high, -(depth + thick) / 2, mats.plaster);
  block(face, half * 2, high, 0.2, 0, 0, -depth - 0.1, mats.plaster);
  for (const side of [-1, 1]) {
    block(face, 0.2, high, depth - thick, side * (half + 0.1), 0, -(depth + thick) / 2, mats.plaster);
    const x = side * half / 2;
    board(face, half - 0.01, 2.65, 0.08, x, 0, -depth + 0.04, mats.planks);
    board(face, 0.12, 2.65, 0.06, side * 0.07, 0, -depth + 0.11, mats.timber);
    for (const y of [0.32, 1.17, 2.24]) {
      board(face, half - 0.15, 0.12, 0.04, x + side * 0.06, y, -depth + 0.1, mats.timber);
      strap(face, 1, side * (half - 0.02), y + 0.06, -depth + 0.12, -side, mats.iron);
    }
  }
}

/** A fixed arched head over the two carved leaves. The rectangular leaves can swing through the whole depth of the reveal. */
function wayOut(face: Node, mats: CastleMats): Shell['swing'] {
  const { half, spring } = DOOR;
  const width = 1.175, height = 2.55, front = 0.054;
  vestibule(face, mats);
  doorCase(face, mats, half, spring);
  const head = new shapes.Outline();
  const angle = Math.asin((height - spring) / half), chord = half * Math.cos(angle);
  head.moveTo(-chord, height);
  head.lineTo(chord, height);
  head.absarc(0, spring, half, angle, Math.PI - angle, false);
  put(face, shapes.flat(head, 20), mats.planks, 0, 0, front);
  board(face, 0.09, spring + half - height - 0.01, 0.06, 0, height, front + 0.03, mats.timber);
  board(face, chord * 2, 0.07, 0.11, 0, height, 0.02, mats.timber);
  const hinges: Node[] = [];
  for (const side of [-1, 1]) {
    board(face, 0.09, height, 0.04, side * (half - 0.04), 0, 0.086, mats.timber);
    const hinge = framed(face, side * width, 0, front);
    hinge.name = side > 0 ? 'hall west leaf' : 'hall east leaf';
    const leaf = framed(hinge, -side * width, 0, -front);
    board(leaf, width, height - 0.015, 0.04, side * width / 2, 0.01, front - 0.02, mats.planks);
    board(leaf, 0.043, height - 0.03, 0.06, side * 0.024, 0.02, front + 0.03, mats.timber);
    for (const [name, y0, high] of [['lozenge', 0.1, 0.52], ['linen', 0.68, 0.86], ['tracery', 1.6, 0.86]] as const) {
      for (const column of [0, 1]) panel(leaf, mats, name, 0.54, high, side * (0.33 + column * 0.55), y0, front, { wide: 0.05 });
    }
    for (const y of [0.65, 1.57, 2.49]) {
      put(face, shapes.cylinder(0.018, 0.018, 0.1, 8), mats.iron, side * width, y, front);
      strap(leaf, 1.03, side * width, y, front, -side, mats.iron);
    }
    // Lay the backplate over the carving and its 22 mm stile.
    board(leaf, 0.14, 0.15, 0.012, side * 0.14, 1.125, front + 0.028, mats.iron);
    pull(leaf, mats, side * 0.14, 1.2, front + 0.034, 0.075);
    keepApart(hinge, true);
    hinges.push(hinge);
  }
  return open => {
    const turn = 1.34 * open * open * (3 - 2 * open);
    hinges[0].rotation.y = turn;
    hinges[1].rotation.y = -turn;
  };
}

/** The windows, of the ground floor and then of the first. The bakery and the guard room are inside rooms and have none. */
const LANCET = { sill: 1.75, half: 0.34, high: 1.2 };
/** the kitchen's emblem (glass.ts), the pantry's too: by its place in the wall it would have the armoury's */
const KITCHENS = 3;
/** upstairs, and the emblems there: a moon for who sleeps, the riders' horseshoe, a crown */
const TALL = { sill: UPPER.top + 1.05, half: 0.38, high: 1.4 };
const MOON = 2, HORSESHOE = 5, CROWN = 6, HARP = 7, STAR = 8;
const windowsOf = (mats: CastleMats): WindowAt[] => [
  // (the hall's great ones over the seat; the lower ones either side of the way out, under the musicians' gallery)
  ...[-1, 1].flatMap((s): WindowAt[] => [
    { side: 'north', at: s * 3.7, sill: 2.7, half: 0.42, high: 2.4 }, { side: 'south', at: s * 3.6, sill: 1.8, half: 0.42, high: 1.55 },
  ]),
  // the armoury, the pantry, the kitchen
  { side: 'north', at: -11, ...LANCET }, { side: 'west', at: -8.6, ...LANCET }, { side: 'west', at: -1.4, ...LANCET, of: KITCHENS },
  { side: 'west', at: 3.85, ...LANCET }, { side: 'south', at: -12.1, ...LANCET }, { side: 'south', at: -7.4, ...LANCET },
  // the council's chamber
  { side: 'north', at: 11.3, ...LANCET }, { side: 'east', at: -6.6, ...LANCET },
  // (the treasury's, high and barred)
  { side: 'east', at: -0.4, sill: 2.6, half: 0.22, high: 0.5, barred: true },
  // the muniment room (the first over its shelves, its arch under the plate the joists rest on)
  { side: 'east', at: 8.07, sill: 2.72, half: 0.34, high: 0.48 }, { side: 'south', at: 12.2, ...LANCET },
  // --- upstairs: the riders' room and their beds, the pages, the linen ---
  { side: 'north', at: -9.3, ...TALL, of: HORSESHOE, wool: mats.crimson }, { side: 'west', at: -5.4, ...TALL, of: HORSESHOE, wool: mats.crimson },
  { side: 'west', at: -0.9, ...TALL, of: HORSESHOE, wool: mats.velvet }, { side: 'west', at: 3.6, ...TALL, of: HORSESHOE, wool: mats.velvet },
  { side: 'west', at: 7.4, ...TALL, of: MOON, wool: mats.crimson }, { side: 'south', at: -9.6, ...TALL, of: MOON },
  // the musicians' gallery, either side of the rose
  ...[-1, 1].map((s): WindowAt => ({ side: 'south', at: s * 3.6, ...TALL, of: HARP })),
  // the chapel, the castellan's chamber, the guests'
  { side: 'north', at: 8.6, ...TALL, of: STAR }, { side: 'north', at: 11.6, ...TALL, of: STAR },
  { side: 'east', at: -7.6, sill: UPPER.top + 1.25, half: 0.62, high: 1.35, of: STAR },
  { side: 'east', at: -1.2, ...TALL, of: CROWN, wool: mats.velvet }, { side: 'east', at: 4.2, ...TALL, of: CROWN, wool: mats.velvet },
  { side: 'east', at: 8.0, ...TALL, of: MOON, wool: mats.crimson }, { side: 'south', at: 10.6, ...TALL, of: MOON, wool: mats.crimson },
];

/** The kitchen's own door in the west wall, shut and barred: what's carried in comes up the stair outside it (keepOutside.ts). */
const SIDE_DOOR = { z: 9.2, half: 0.6, spring: 1.75 };
function kitchenDoor(face: Node, mats: CastleMats): void {
  const { z, half, spring } = SIDE_DOOR;
  const door = new Node();
  door.position.x = -z;
  face.add(door);
  put(door, opening(half, spring), mats.planks, 0, 0.02, 0.04);
  doorCase(door, mats, half, spring);
  for (const x of [-0.3, 0, 0.3]) board(door, 0.02, spring + half * 0.8, 0.012, x, 0.02, 0.042, mats.timber);
  for (const y of [0.42, 1.5]) strap(door, half * 1.7, half - 0.03, y, 0.056, -1, mats.iron);
  // (its bar in two brackets)
  board(door, half * 2 - 0.02, 0.11, 0.07, 0, 0.98, 0.09, mats.timber, { ease: 0.01 });
  for (const side of [-1, 1]) board(door, 0.05, 0.2, 0.11, side * (half - 0.14), 0.93, 0.05, mats.iron, { ease: 0.006 });
}

/** The outer walls with what's theirs alone: the string course round the kitchen, the two doors and the rose. */
function* keepsWalls(group: Node, storey: Node, mats: CastleMats, glass: LitMaterial, stained: LitMaterial, solids: Solid[]): Generator<void, Pick<Shell, 'sides' | 'corners' | 'swing'>> {
  const { x: halfX, thick } = INSIDE;
  const { sides, corners } = yield* outerWalls({
    group, mats, glass, solids, windows: windowsOf(mats), entrance: DOOR,
    bands: [
      { low: 0, high: HALL.sideHigh, floor: 0, arches: ARCHES.ground, under: group, aloft: false },
      { low: HALL.sideHigh, high: HALL.high, floor: UPPER.top, arches: ARCHES.first, under: storey, aloft: true },
    ],
  });
  // (the other rooms are panelled or boarded: roomWalls.ts)
  const past = SIDE_DOOR.half + 0.44;
  for (const [side, from, to] of [['west', KEEP_ROOMS.kitchen.north, SIDE_DOOR.z - past], ['south', HALL.half + thick, halfX - CUT]] as const) {
    trim(sides[side], SECTIONS.rail, to - from, 0.02, 0.05, 0.13, (side === 'west' ? -1 : 1) * (from + to) / 2, 0.9, 0, mats.trim);
  }
  yield;
  kitchenDoor(sides.west, mats);
  yield;
  const swing = wayOut(sides.south, mats);
  yield;
  rose(sides.south, 6.75, mats, stained);
  return { sides, corners, swing };
}

/** The nodes of a floor's inner walls: the hall's west and east ones, and what's between the rooms. */
function besideHall(group: Node, name: string): InnerNodes {
  const nodeOf = (which: string): Node => {
    const node = new Node();
    node.name = `keep ${name} ${which}`;
    group.add(node);
    return node;
  };
  const nodes = { west: nodeOf('west'), east: nodeOf('east'), between: nodeOf('between') };
  for (const [node, side] of [[nodes.west, -1], [nodes.east, 1]] as const) {
    node.position.set(side * HALL.half, 0, 0);
    node.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    node.updateMatrix();
  }
  return nodes;
}

/** The keep's shell built under `group`; what stands on its floor told in `obstacles`. */
export function* buildShell(group: Node, mats: CastleMats, obstacles: Obstacle[]): Generator<void, Shell> {
  // (more glass than the lancets have about it, and dyed deeper: at theirs it was dim)
  const stained: Shell['glass'][number] = { material: roseWindow(), day: new Color(0xfff4e1).multiplyScalar(1.6) };
  yield;
  const clear: Shell['glass'][number] = { material: leadedGlass(), day: new Color(0xfff4e1) };
  yield;
  const solids: Shell['solids'] = [];
  floors(group, mats);
  const storey = new Node();
  storey.name = 'keep upper floor';
  group.add(storey);
  yield;
  const { sides, corners, swing } = yield* keepsWalls(group, storey, mats, clear.material, stained.material, solids);
  const layers: InnerNodes[] = [];
  for (const up of [false, true]) {
    yield;
    const nodes = besideHall(group, up ? 'above' : 'inner');
    const [stump, floor, high] = up ? [storey, UPPER.top, HALL.high] : [group, 0, HALL.sideHigh];
    yield* innerWalls(KEEP_PLAN, up, { nodes, stump, floor, high, stone: mats.plaster, solids });
    layers.push(nodes);
  }
  const [inner, above] = layers;
  yield;
  const offs = yield* buildStorey(group, storey, mats, obstacles);
  yield;
  const ceiling = yield* ceilings(group, mats);
  for (const node of [...SIDES.map((side) => sides[side]), ...Object.values(inner), ...Object.values(above), storey, ceiling]) {
    node.userData.mergeApart = true;
  }
  const shell: Shell = { sides, corners, swing, inner, above, storey, ceiling, glass: [clear, stained], solids, offs };
  yield;
  return shell;
}

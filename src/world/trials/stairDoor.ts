// The sunken stair's back wall round its door, laid as masonry (round 25, Kenneth: "There are some spots around the
// arch where the portal is, on left and right, where some rocks are missing"). The wall was coursed blocks with
// whole blocks left out wherever a block's middle fell inside the door's frame: the holes ran down both sides between
// the jambs' rune stones and the courses, and at the arch's lower corners, where its ring stands wider than the jambs,
// with the hill's dark behind them. Laid now as the tunnel's portal is (`masonry.ts`): each course a row of cells on
// the wall's face meeting edge to edge, the stone nearest the door cut along the jambs and round the ring's back half
// a joint off, mortar behind every joint, so `lab masonry` reads it as it reads the portal: no hole wider than a
// joint, and every ray over its face meeting a stone or the mortar. The jambs' rune stones and the arch's voussoirs
// are the stair's own (`stair.ts`), laid against this wall's cells.
import { Mesh, type Geometry, type Material } from '../../engine/api/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { STAIR } from '../../data/sunkenTrials';
import { mulberry } from '../../util';
import {
  boxSides, coverShape, laidStone, MASONRY_CANARY, mortarSheet, outlineOf, type FacePoint, type LaidBlock,
  type LaidWall, type Sides,
} from './masonry';

/** the door into the hill: its half width, how high its jambs stand over the landing, and its arch's ring (m) */
export const DOOR = { half: 0.95, jamb: 1.55, ring: 0.42 } as const;
/** how wide a jamb's rune stone stands beside the opening (m) */
export const JAMB_WIDE = 0.3;
/** how far out the ring's voussoirs reach from the arch's middle (m: their middle's radius and half their depth, as
 *  `stair.ts` cuts them), and the keystone's reach out and half width, larger (it's scaled up there) */
const RING_OUT = DOOR.half + DOOR.ring / 2 + (DOOR.ring - 0.03) / 2;
const KEY = { out: RING_OUT + 0.045, half: 0.3 } as const;
/** a course's height (m: as the stair's coursed walls), a mortar joint, how far back the mortar in it stands */
const COURSE = 0.42;
const JOINT = 0.02, HALF = JOINT / 2;
const MORTAR = { joint: JOINT, back: 0.04, grey: 0.2 } as const;
/** the stones' wear and their edges' rounding (a dressed face, a little worn, as the portal's) */
const LOOK = { wear: 0.25, round: 0.018 } as const;
/** a course's stones: the first's length beside the door in turn long and short, the rest's, the least a stone is
 *  left (a shorter end is laid into the one before) (m) */
const STONE = { long: 0.8, short: 0.5, least: 0.28 } as const;
/** what brings the dressed stone's painted grey up to a share of the ruins' stone's colour */
const SHADES = 3.3;
/** points up a stone's end cut along the ring */
const ALONG = 10;

/** Where the door wall stands in the stair's frame: its face (z), the landing's height (its foot), and how far out
 *  its courses run either side (m: past the stair's sides, under the side walls, so the corners are its own). */
export interface DoorWallAt { face: number; foot: number; ends: number }

/** How far out from the door's middle the jambs' and the ring's stones reach at height `y` (m): the jambs' outer
 *  edge up to the springing, then the ring's back, and the keystone's side near its head. */
function reachAt(y: number, foot: number): number {
  const springing = foot + DOOR.jamb;
  if (y <= springing) return DOOR.half + JAMB_WIDE;
  const dy = y - springing;
  const circle = dy < RING_OUT ? Math.sqrt(RING_OUT * RING_OUT - dy * dy) : 0;
  return Math.max(circle, dy < KEY.out ? KEY.half : 0);
}

/** The heights a stone's end along the door is laid at, from `y0` to `y1`: evenly, and either side of where the
 *  reach steps (the springing, the keystone's side and head), so its end follows each step. */
function heightsAlong(y0: number, y1: number, foot: number): number[] {
  const springing = foot + DOOR.jamb;
  const steps = [springing, springing + Math.sqrt(RING_OUT * RING_OUT - KEY.half * KEY.half), springing + KEY.out];
  const ys = Array.from({ length: ALONG }, (_, i) => y0 + ((y1 - y0) * i) / (ALONG - 1));
  for (const step of steps) {
    if (step - 0.001 > y0 && step + 0.001 < y1) ys.push(step - 0.001, step + 0.001);
  }
  return ys.sort((p, q) => p - q);
}

/** The stone of a course nearest the door, on side `side` (-1 west, 1 east), from `y0` to `y1`: its end cut along
 *  the jambs and the ring half a joint off, its other end straight at `x1`. */
function doorSides(side: number, y0: number, y1: number, x1: number, foot: number): Sides {
  const ys = heightsAlong(y0 + HALF, y1 - HALF, foot);
  const inner: FacePoint[] = ys.map((y) => [side * (reachAt(y, foot) + HALF), y]);
  const outer: FacePoint[] = ys.map((y) => [side * (x1 - HALF), y]);
  return side > 0 ? { a: inner, b: outer } : { a: outer, b: inner };
}

/** The wall's face as laid: over the landing, inside the side walls, outside the jambs and the ring, each past the
 *  joint along it (where it meets its neighbours, which `lab masonry` read as breaking through its edges: the jambs'
 *  stones stand 2 cm proud, the landing's flags lie a centimetre into its foot, the side walls' worn blocks bulge
 *  into its ends). */
function covered(x: number, y: number, foot: number): boolean {
  if (Math.abs(x) > STAIR.half - JOINT || y < foot + JOINT || y > 0) return false;
  return Math.abs(x) >= reachAt(y, foot) + JOINT;
}

/** the door wall's face as a wall's covers, from its foot (`covered`) */
const doorFace = coverShape('stair door wall', ([foot], x, y) => covered(x, y, foot));

/** The door wall's stones and mortar in one mesh of `stone`, laid at `at` in the stair's frame, its layout kept on it
 *  (`userData.masonry`) for `lab masonry`. */
export function buildDoorWall(stone: Material, at: DoorWallAt): Mesh {
  const rng = mulberry(6271), parts: Geometry[] = [], blocks: LaidBlock[] = [];
  const deep = STAIR.wall;
  let seed = 6400;
  // (a stone laid on its sides: drawn, its mortar behind it, and its outline kept; the canary's stone left out as
  // drawn alone, its cell still laid)
  const lay = (name: string, sides: Sides): void => {
    const look = { seed: seed++, deep, wear: LOOK.wear, tint: 0.9 + rng() * 0.16, round: LOOK.round };
    if (!(MASONRY_CANARY.leaveOut && name === MASONRY_CANARY.leftOut)) parts.push(laidStone(sides, look, at.face, -1));
    blocks.push({ outline: outlineOf(sides), proud: 0, name });
    parts.push(mortarSheet(sides, at.face, -1, MORTAR));
  };
  const courses = Math.round(-at.foot / COURSE), high = -at.foot / courses;
  for (let k = 0; k < courses; k++) {
    const y0 = at.foot + k * high, y1 = y0 + high;
    for (const side of [-1, 1]) {
      const which = side < 0 ? 'west' : 'east';
      // (the course's cuts out from the door: the first long or short in turn, joint over joint, then stones of
      // their length, a short end laid into the stone before)
      const from = Math.max(...heightsAlong(y0, y1, at.foot).map((y) => reachAt(y, at.foot)));
      const cuts: number[] = [];
      let x = from + (k % 2 ? STONE.short : STONE.long) * (0.85 + rng() * 0.3);
      while (x < at.ends - STONE.least) {
        // (no joint just inside the side walls' face: the stone past it showed as a sliver, its worn edge all of it)
        if (Math.abs(x - STAIR.half) < STONE.least) x = STAIR.half + STONE.least;
        if (x >= at.ends - STONE.least) break;
        cuts.push(x);
        x += STONE.long * (0.85 + rng() * 0.3);
      }
      const ends = [...cuts, at.ends];
      lay(`door ${which} course ${k} stone 0`, doorSides(side, y0, y1, ends[0], at.foot));
      for (let i = 1; i < ends.length; i++) {
        const x0 = side * ends[i - 1], x1 = side * ends[i];
        lay(`door ${which} course ${k} stone ${i}`, boxSides(Math.min(x0, x1), y0, Math.max(x0, x1), y1, HALF));
      }
    }
  }
  // (painted in the chamber's grey, `dressedBlock`: brought up to shares of the ruins' stone, orderStone.ts)
  const laid = mergeGeometries(parts), shades = laid.attributes.color.array as Float32Array;
  for (let i = 0; i < shades.length; i++) shades[i] *= SHADES;
  const mesh = new Mesh(laid, stone);
  mesh.name = 'sunken stair door';
  mesh.castShadow = mesh.receiveShadow = true;
  // (kept a mesh of its own, its layout on it for `lab masonry`)
  mesh.userData.noMerge = true;
  const wall: LaidWall = {
    name: 'sunken stair door', origin: [0, 0, at.face], across: [1, 0, 0], up: [0, 1, 0], out: [0, 0, 1],
    joint: JOINT, mortarBack: MORTAR.back, blocks, covers: doorFace(at.foot),
  };
  mesh.userData.masonry = [wall];
  return mesh;
}

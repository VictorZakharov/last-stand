// The player's house's loft (data/houses/home.ts `LOFT`, its furniture data/decor.ts `HOME_LOFT`; from Kenneth, of the
// house as every other: "looks like the interior of all the other village houses", "Let's do a loft, but exterior has
// to reflect it too"): a timber floor along the back wall on a beam and posts, a stair down from its front edge into
// the room with a rail either side, a railing round what's open, and on it a bedroom: a bed against the back wall (a
// straw mattress in ticking, a wool blanket, a pillow), a blanket chest at its foot and a stand at its head (the chest's
// lid and the stand's top each a curio's spot), a clothes press, a washstand under the back wall's window, a peg rail
// with a cloak and a hat. The room's walls are framed over the loft's height (a girt, studs, knee braces under the
// plate: from Victor's review, the loft's walls were "a blank orange haze"). Under it, walked into (from Victor's: "should
// be possible to walk under too"), the nook the stash's chest stands at the front of: a settle against the back wall
// with a cushion and a banner over it, a shelf of pewter, a rug.
//
// The room has two floors (`Relief.upper`, world/ground.ts): the room's, the stair's steps on it, and the loft's over
// it, the stair's both. A body stands on the one his feet are at (`standAt`, each frame), and what stands on the other
// is passed by: each piece of furniture is a tight footprint for the floor it stands on (`cabinet`), the loft's edges
// kept off up there alone, the stair's sides on both, its head from under the loft. Seen from above with the hero under
// it, what of the loft stands between the eye and him thins, as the village's props do (`thinnedForHim`); over his
// shoulder up there the camera stays under the ceiling's ridge beam, so no beam crosses between it and him (Victor's:
// "no AI slop", the camera among the rafters cutting his head off). Nothing of it is a light: the room keeps its ten.
import { DoubleSide, LitMaterial, Material, Mesh, Node, Outline, Vec2, Vec3, Vec4 } from '../engine/api/index.ts';
import { AHEAD } from '../engine/pipelinesAside';
import * as shapes from '../engine/api/shapes/index.ts';
import { G } from '../state';
import { HOUSES } from '../data/houses';
import { HOME_LOFT } from '../data/decor';
import { furnishing, type FurnitureId } from '../data/furniture';
import { cabinet, movable } from './furniture';
import { bedTrim, footChest, legRings, pressDoors, pull, raisedPanel, washTrim } from './homeCarving';
import { group, paint, soft } from './joineryKit';
import { LOFT } from '../data/houses/home';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { seeThrough, seeValue, type SeeThrough } from '../core/seeThrough';
import { showUpper, standAt, standsAloft, type Relief } from './ground';
import { keepApart, banner, box, drum, onWall, openingOf, RIDGE_UNDER, rug, tankard, type Build, type Mats, type WallSide } from './rooms';
import { Wall, type WallUse } from './wall';
import { mulberry } from '../util';

/** the relief's grid (m): a 5 cm cell over the room, so a step's edge is sharp under a foot (a tread is 20 cm) */
const RELIEF = { half: 5, cell: 0.05 };
/** a step's rise and run (m) */
const RISE = LOFT.top / LOFT.stair.steps;
const RUN = (LOFT.stair.foot - LOFT.front) / LOFT.stair.steps;
/** the loft's floor: its boards' thickness, the beam along its front and west edges (deep, tall), the joists under it
 *  (wide, tall, apart), the posts under its front beam (side) */
const FLOOR = { boards: 0.05, beam: [0.18, 0.26], joist: [0.09, 0.18, 0.55], post: 0.14 };
/** where the posts under the front beam stand (x: by the stair's east side, two along the nook clear of the stash's
 *  chest, one by the east wall), and the one at its west corner by the stair's head (the west beam spans from it to
 *  the back wall: the space under the loft open to the room's west side). The two along the nook 2 m apart, before the
 *  window seat: the way in under the loft from the room, a body through it with the walk planner's margin and a cell
 *  of its grid to spare (1.75 apart, its grid found the way some times and not others) */
const POSTS = [LOFT.stair.x1 + 0.08, 1.25, 3.25, 4.48];
const WEST_POST = LOFT.stair.x0 + 0.07;
/** A solid of the loft's frame that stands in the room, a box in the room's frame (m): what `lab loft` holds the stash's
 *  chest, lid open, off (`stashClear`). The posts under the front beam, the stair's east cheek and its rail. */
export interface LoftSolid { name: string; x0: number; x1: number; z0: number; z1: number; y0: number; y1: number }
export function loftSolids(): LoftSolid[] {
  const [bd, bh] = FLOOR.beam, postZ = LOFT.front - bd / 2 + 0.02, top = LOFT.top, beamFoot = top - 0.012 - bh;
  const solids: LoftSolid[] = [...POSTS, WEST_POST].map((x, k) => ({
    name: `post ${k}`, x0: x - FLOOR.post / 2, x1: x + FLOOR.post / 2, z0: postZ - FLOOR.post / 2, z1: postZ + FLOOR.post / 2,
    y0: 0, y1: beamFoot,
  }));
  const x1 = LOFT.stair.x1;
  solids.push({ name: 'stair east cheek', x0: x1 - 0.05, x1, z0: LOFT.front, z1: LOFT.stair.foot, y0: 0, y1: top + 0.08 });
  solids.push({ name: 'stair east rail', x0: x1 - 0.025 - 0.05, x1: x1 - 0.025 + 0.05, z0: LOFT.front, z1: LOFT.stair.foot, y0: 0.85, y1: top + 0.9 });
  return solids;
}

/** how far past a railing's line its keep-off for a staged flight reaches either side (m): the near plane's 0.3 and a
 *  little, so the camera passes it clear */
const FLIGHT_OFF = 0.35;
/** how far over a railing's top its keep-off reaches (m): the camera passing over it looks ahead, not down at it */
const FLIGHT_UP = 0.15;

/** What a staged camera's flight keeps off besides the room's walls (`Room.flight`, a wall drawn nowhere, in the room's
 *  frame as `b.g` places it): the loft's railing along its west edge (not its front's, over which the loft's spots'
 *  shots stand looking back in), the posts under its front beam and
 *  the stair's cheeks and rails (`loftSolids`, its east ones), each a box. Met by nothing else: the boom passes the railings and a
 *  body is kept off them as a line. The flight from the reading shelf up to the loft's chest rose over the deck's west
 *  corner and through its railing (`lab decor --ease`). */
function flightWall(b: Build): Wall {
  const hz = HOUSES.home.half[1], { top, front, rail } = LOFT, { x0 } = LOFT.stair;
  const high = rail + 0.06;
  const solids: LoftSolid[] = [
    { name: 'west railing', x0: x0 + 0.04 - FLIGHT_OFF, x1: x0 + 0.04 + FLIGHT_OFF, z0: -hz, z1: front + FLIGHT_OFF,
      y0: top - FLIGHT_OFF, y1: top + high + FLIGHT_UP },
    // (the stair's west cheek and rail too, which `loftSolids` leaves out: the step from the ledger stack up to the
    // trophies' bookcase went through it)
    { name: 'stair west cheek', x0, x1: x0 + 0.1, z0: front, z1: LOFT.stair.foot, y0: 0, y1: top + 0.08 },
    { name: 'stair west rail', x0: x0 + 0.025 - 0.05, x1: x0 + 0.025 + 0.05, z0: front, z1: LOFT.stair.foot, y0: 0.85,
      y1: top + 0.9 },
    ...loftSolids(),
  ];
  const holder = new Node();
  holder.position.copy(b.g.position);
  holder.rotation.copy(b.g.rotation);
  holder.scale.copy(b.g.scale);
  for (const solid of solids) {
    const mesh = new Mesh(shapes.box(solid.x1 - solid.x0, solid.y1 - solid.y0, solid.z1 - solid.z0), b.M.panel);
    mesh.name = solid.name;
    mesh.position.set((solid.x0 + solid.x1) / 2, (solid.y0 + solid.y1) / 2, (solid.z0 + solid.z1) / 2);
    holder.add(mesh);
  }
  const wall = new Wall('village');
  wall.add(holder, false);
  wall.seal();
  return wall;
}

/** the railings: a post's side and how far apart they stand at most, the rails' and the balusters' sides (m) */
const RAIL = { post: 0.08, apart: 1.25, rail: [0.07, 0.06], baluster: 0.032, gap: 0.13 };
/** how high a keep-off stands (m): from the floor past the railing (a body's circle is kept off its outline at a knee,
 *  a hip and a head, world/wall.ts) */
const KEEP_HIGH = LOFT.top + LOFT.rail;
/** the name of the stair's sides in the wall (tools/lab `loft` finds them) */
export const STAIR_SIDE = "the stair's side";
/** the height of the feet a body is on the loft's floor at or over (m: halfway up the stair, where both floors are
 *  the stair's) */
const ALOFT_FROM = LOFT.top / 2;
/** the walk planner's way up the stair (m): before its foot on the room's floor, on its first step, on its last, and
 *  past its head on the loft, each off its end (each passed within a stride, so he comes onto it square: from a point
 *  by its foot alone he cut its newel's corner and stuck there) */
const STAIR_WAY = { before: 1.1, first: -0.3, last: 0.3, past: -0.9 };
/** the walls' framing over the loft's height: the girt's foot over the floor and its height (just over the west
 *  bookcases' tops), its and the studs' depths off the wall, a stud's width, how far apart they stand, and a knee
 *  brace's reach along and down from the plate */
const FRAME = { girt: 2.62, girtH: 0.16, girtD: 0.07, studD: 0.06, stud: 0.12, apart: 1.15, brace: [0.6, 0.62] };
/** where each wall's framing leaves room (the wall's own x, from its middle): its window, a lantern hung on it, the
 *  painting over the bed, the hearth's breast */
const FRAME_CLEAR: Record<WallSide, readonly (readonly [number, number])[]> = {
  back: [[-0.65, 0.45], [2.75, 3.95]],
  front: [],
  west: [[-0.4, 0.2], [2.4, 3.5]],
  east: [[-0.85, 1.35], [-3.5, -2.4]],
};

/** The height of the floor at (x, z): on the loft's floor (`up`) or the room's under it, the stair's steps on both. */
export function loftFloorAt(x: number, z: number, up = true): number {
  const [hx, hz] = HOUSES.home.half, { x0, x1, foot } = LOFT.stair, e = 1e-6;
  if (up && x >= x0 - e && x <= hx + e && z >= -hz - e && z <= LOFT.front + e) return LOFT.top;
  if (x >= x0 - e && x <= x1 + e && z > LOFT.front && z <= foot + e) {
    return Math.min(LOFT.top, Math.max(0, Math.ceil((foot - z) / RUN - 1e-6)) * RISE);
  }
  return 0;
}

/** The room's relief: the room's floor and the stair (`loftFloorAt` under the loft) over its grid, the loft's over
 *  it its upper floor. */
function loftRelief(): Relief {
  const { half, cell } = RELIEF, n = Math.round((2 * half) / cell) + 1;
  const heights = new Float32Array(n * n), upper = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      heights[j * n + i] = loftFloorAt(i * cell - half, j * cell - half, false);
      upper[j * n + i] = loftFloorAt(i * cell - half, j * cell - half, true);
    }
  }
  const { x0, x1, foot } = LOFT.stair, mid = (x0 + x1) / 2;
  return {
    half, cell, n, heights, dais: false,
    upper: {
      heights: upper, from: ALOFT_FROM, top: LOFT.top,
      stair: [[mid, foot + STAIR_WAY.before], [mid, foot + STAIR_WAY.first], [mid, LOFT.front + STAIR_WAY.last],
        [mid, LOFT.front + STAIR_WAY.past]],
    },
  };
}

/** A box of side `w` by `h` along the line from `a` to `b` (its length), added to `g`. */
function beam(g: Node, a: Vec3, b: Vec3, w: number, h: number, m: LitMaterial): Mesh {
  const along = b.clone().sub(a), mesh = new Mesh(shapes.box(w, h, along.length()), m);
  mesh.position.copy(a).addScaledVector(along, 0.5);
  mesh.quaternion.setFromUnitVectors(new Vec3(0, 0, 1), along.normalize());
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** `mesh` into the room's wall alone, drawn nowhere, placed as the room's group is (hulled: a body is kept off its
 *  outline), `use` what it is to what moves, `aloft` the floor it's on of the two (unset, both). */
function intoWall(b: Build, mesh: Mesh, use: WallUse, aloft?: boolean): void {
  const holder = new Node();
  holder.position.copy(b.g.position);
  holder.rotation.copy(b.g.rotation);
  holder.scale.copy(b.g.scale);
  holder.add(mesh);
  b.wall.add(holder, false, use, true, aloft);
}

/**
 * A line a body is kept off from (x0, z0) to (x1, z1), from the floor to `KEEP_HIGH` (world/wall.ts outlines it: the
 * same both sides): on floor `aloft` of the two alone (unset, both), and met by the camera's boom as a wall (`use`
 * 'wall') or by nothing but a body ('keep': the stair's sides, the loft's edges, the stair's head from under it).
 */
function keepOff(b: Build, x0: number, z0: number, x1: number, z1: number, use: WallUse, aloft?: boolean,
  name = 'keep-off'): void {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const mesh = new Mesh(shapes.box(len, KEEP_HIGH, 0.08), b.M.panel);
  mesh.name = name;
  mesh.position.set((x0 + x1) / 2, KEEP_HIGH / 2, (z0 + z1) / 2);
  mesh.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
  intoWall(b, mesh, use, aloft);
}

/** A piece of furniture's footprint a body is kept off, from x0 to x1 and z0 to z1 (the room's frame), on floor
 *  `aloft` of the two (unset, both): tight to what's drawn, where a circle round a long piece blocked the floor beside
 *  it (Victor's review: "this area should be walkable"). Met by nothing but a body. */
export function keepBox(b: Build, x0: number, z0: number, x1: number, z1: number, aloft?: boolean): void {
  const y = aloft ? LOFT.top : 0, high = Math.max(KEEP_HIGH, y + 2);
  const mesh = new Mesh(shapes.box(x1 - x0, high, z1 - z0), b.M.panel);
  mesh.position.set((x0 + x1) / 2, high / 2, (z0 + z1) / 2);
  intoWall(b, mesh, 'keep', aloft);
}

// Each flight and gallery has its own batches so it follows the loft cutaway.
// Keep the original handrails, posts, stair rise, walking surface and wall.
function balusters(parent: Node, M: Mats, alongX: boolean) {
  const styles = [0, 1, 2].map(index => {
    const g = new Node();
    g.userData.railStyle = index;
    g.visible = !index;
    parent.add(g);
    return g;
  });
  const black = new LitMaterial({ color: 0x352f30, roughness: .39, metalness: .52 });
  const brass = new LitMaterial({ color: 0xc78a45, roughness: .34, metalness: .69 });
  const at = (x: number, y: number, z: number, h: number) => {
    box(styles[0], RAIL.baluster, h, RAIL.baluster, x, y, z, M.timber);
    const stem = styles[1], diamond = styles[2];
    drum(stem, .016, .016, h, x, y, z, M.oak, 8);
    for (const s of [-1, 1]) {
      const low = y + (s < 0 ? .01 : h - .145);
      box(stem, .049, .135, .049, x, low, z, M.timber);
      drum(stem, .032, .032, .025, x, y + h * .5 + s * .091, z, brass, 10);
      drum(stem, s < 0 ? .036 : .018, s < 0 ? .018 : .036, .09, x, y + h * .5 + Math.min(s, 0) * .09, z, M.oak, 10);
      const tip = new Vec3(x, y + h * .5 + s * .158, z);
      beam(diamond, tip, new Vec3(x, y + (s < 0 ? 0 : h), z), .019, .019, black);
      drum(diamond, .024, .024, .033, x, tip.y - .016, z, brass, 8);
      for (const side of [-1, 1]) {
        const off = side * .049;
        beam(diamond, tip, new Vec3(x + (alongX ? off : 0), y + h * .5, z + (alongX ? 0 : off)), .014, .014, black);
      }
    }
  };
  const finish = () => {
    for (const g of styles) {
      keepApart(g, true);
      g.traverse(part => { part.userData.noBake = true; });
    }
  };
  return { at, finish };
}

/** A railing on the loft's floor from (x0, z0) to (x1, z1): posts at its ends and between, a handrail and a foot rail,
 *  balusters between them. */
function railing(g: Node, M: Mats, x0: number, z0: number, x1: number, z1: number): void {
  const y = LOFT.top, len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
  const at = (t: number, up: number): Vec3 => new Vec3(x0 + ux * t, y + up, z0 + uz * t);
  const posts = Math.max(1, Math.ceil(len / RAIL.apart));
  for (let k = 0; k <= posts; k++) {
    const p = at((k / posts) * len, 0);
    box(g, RAIL.post, LOFT.rail + 0.04, RAIL.post, p.x, y, p.z, M.timber);
  }
  beam(g, at(0, LOFT.rail), at(len, LOFT.rail), RAIL.rail[0], RAIL.rail[1], M.oak);
  beam(g, at(0, 0.09), at(len, 0.09), 0.05, 0.05, M.timber);
  const spindles = balusters(g, M, !!ux);
  const n = Math.floor(len / RAIL.gap);
  for (let k = 1; k < n; k++) {
    const t = (k / n) * len;
    if (Math.abs(((t / len) * posts) % 1) < 0.08 || Math.abs(((t / len) * posts) % 1) > 0.92) continue;
    const p = at(t, 0.115);
    spindles.at(p.x, p.y, p.z, LOFT.rail - .145);
  }
  spindles.finish();
}

/** A canvas material of the room's cloth (`M.rug`'s, matte), its picture drawn by `draw` on `w` by `h` px. */
function cloth(M: Mats, w: number, h: number, draw: (cx: CanvasRenderingContext2D) => void): LitMaterial {
  const c = canvasOf(w, h);
  draw(ctx2d(c));
  const m = M.rug.clone();
  m.map = textureFromCanvas(c);
  return m;
}

/** The bedding's cloths, made once: the mattress's ticking (a coarse linen striped in faded blue, its straw showing
 *  through in lumps), the blanket's wool (a russet check, worn), the pillow's linen the ticking's, and the cloak's
 *  felted wool (a dark green, its weave and wear). */
let bedding: { ticking: LitMaterial; wool: LitMaterial; felt: LitMaterial } | null = null;
function beddingOf(M: Mats): { ticking: LitMaterial; wool: LitMaterial; felt: LitMaterial } {
  if (bedding) return bedding;
  const rng = mulberry(1076);
  const ticking = cloth(M, 256, 256, (cx) => {
    cx.fillStyle = '#d8ccb0'; cx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 32) {
      cx.fillStyle = '#5a6a80'; cx.fillRect(x + 4, 0, 6, 256);
      cx.fillStyle = '#8a96a6'; cx.fillRect(x + 14, 0, 2, 256);
    }
    for (let k = 0; k < 2400; k++) {
      cx.fillStyle = rng() < 0.5 ? 'rgba(60,40,20,0.10)' : 'rgba(255,248,230,0.10)';
      cx.fillRect(rng() * 256, rng() * 256, 1 + rng() * 3, 1);
    }
  });
  const wool = cloth(M, 256, 256, (cx) => {
    cx.fillStyle = '#eeeeee'; cx.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 256; k += 64) {
      cx.fillStyle = 'rgba(40,24,16,0.55)'; cx.fillRect(k, 0, 22, 256); cx.fillRect(0, k, 256, 22);
      for (const i of [3, 18, 39, 43]) {
        cx.fillStyle = i < 22 ? '#9f8279' : '#fff4b6';
        cx.fillRect(k + i, 0, 1, 256); cx.fillRect(0, k + i, 256, 1);
      }
    }
    for (const x of [8, 248]) {
      cx.fillStyle = '#37262a'; cx.fillRect(x - 7, 0, 14, 256);
      cx.fillStyle = '#ffe2ab';
      for (const dx of [-6, 5]) cx.fillRect(x + dx, 0, 1, 256);
      for (let i = 0; i < 256; i += 12) {
        cx.save(); cx.translate(x, i); cx.rotate(Math.PI / 4);
        cx.fillStyle = '#ffe2ab'; cx.fillRect(-2.6, -2.6, 5.2, 5.2); cx.fillStyle = '#422421'; cx.fillRect(-.8, -.8, 1.6, 1.6); cx.restore();
      }
    }
    for (let k = 0; k < 3000; k++) {
      cx.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,220,180,0.07)';
      cx.fillRect(rng() * 256, rng() * 256, 2, 2);
    }
  });
  const felt = cloth(M, 128, 128, (cx) => {
    cx.fillStyle = '#2e3a26'; cx.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 1600; k++) {
      cx.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(200,210,160,0.06)';
      cx.fillRect(rng() * 128, rng() * 128, 1 + rng() * 2, 1 + rng() * 2);
    }
  });
  wool.name = 'Home plaid';
  wool.color.setHex(0x812e1e);
  bedding = { ticking, wool, felt };
  return bedding;
}

/** `geometry`'s points moved by `move` (its normals made again). */
function shaped(geometry: ReturnType<typeof shapes.box>, move: (p: Vec3) => void): ReturnType<typeof shapes.box> {
  const position = geometry.attributes.position, p = new Vec3();
  for (let k = 0; k < position.count; k++) {
    p.set(position.getX(k), position.getY(k), position.getZ(k));
    move(p);
    position.setXYZ(k, p.x, p.y, p.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** The bed along the back wall, its head at the east wall: an oak frame (posts, a headboard of planks, rails on a
 *  slatted base), its straw mattress, a pillow and the blanket thrown over it, falling over its front side. */
function bed(g: Node, M: Mats): void {
  const { x0, x1, z0, z1 } = HOME_LOFT.bed, y = LOFT.top, W = x1 - x0, D = z1 - z0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  const { ticking, wool } = beddingOf(M);
  bedTrim(group(g, mx, y, mz), W, D);
  // (its frame: four posts, the head's taller with a headboard of three planks between, rails round a slatted base)
  for (const [px, tall] of [[x0 + 0.04, 0.62], [x1 - 0.04, 0.95]] as const) {
    for (const pz of [z0 + 0.04, z1 - 0.04]) {
      box(g, 0.08, tall, 0.08, px, y, pz, M.oak);
      drum(g, 0.035, 0.045, 0.05, px, y + tall, pz, M.oak, 10);
    }
  }
  for (let k = 0; k < 3; k++) box(g, 0.035, 0.16, D - 0.1, x1 - 0.04, y + 0.38 + k * 0.18, mz, M.oak);
  box(g, 0.035, 0.12, D - 0.1, x0 + 0.04, y + 0.34, mz, M.oak);
  for (const pz of [z0 + 0.04, z1 - 0.04]) box(g, W - 0.08, 0.14, 0.05, mx, y + 0.2, pz, M.oak);
  for (let x = x0 + 0.18; x < x1 - 0.1; x += 0.22) box(g, 0.08, 0.025, D - 0.1, x, y + 0.3, mz, M.timber);
  // (the mattress: a ticking sack of straw, its top lumpy and sagging a little in its middle)
  const lump = mulberry(31);
  const bumps = Array.from({ length: 9 }, () => [lump() - 0.5, lump() - 0.5, 0.008 + lump() * 0.012]);
  // (its top's rise over the flat at (u, v), each -0.5..0.5 of its length and width: the blanket follows it)
  const rise = (u: number, v: number): number => {
    let up = -0.02 * Math.cos(u * Math.PI) * Math.cos(v * Math.PI);
    for (const [bu, bv, s] of bumps) up += s * Math.exp(-((u - bu) ** 2 + (v - bv) ** 2) * 40);
    return up;
  };
  const mattress = new Mesh(shaped(shapes.roundedBox(W - 0.12, 0.17, D - 0.08, 3, 0.06), (p) => {
    if (p.y > 0) p.y += rise(p.x / (W - 0.12), p.z / (D - 0.08)) * (p.y / 0.085);
  }), ticking);
  mattress.position.set(mx, y + 0.315 + 0.085, mz);
  mattress.castShadow = mattress.receiveShadow = true;
  g.add(mattress);
  const top = y + 0.315 + 0.17;
  // (the pillow at the head, pressed in where a head lay)
  const pillow = new Mesh(shaped(shapes.roundedBox(0.36, 0.12, D - 0.26, 3, 0.05), (p) => {
    if (p.y > 0) p.y -= 0.03 * Math.exp(-(p.x * p.x * 40 + p.z * p.z * 12));
  }), ticking);
  pillow.position.set(x1 - 0.3, top + 0.05, mz);
  pillow.rotation.z = 0.12;
  pillow.castShadow = pillow.receiveShadow = true;
  g.add(pillow);
  // (the blanket over the lower two thirds, its top edge turned back, falling over the front side to near the floor
  // and a little over the back's toward the wall, rumpled)
  const bx0 = x0 + 0.06, bx1 = x1 - 0.58, over = 0.36, sx = 38, sz = 24;
  const blanket = new Mesh(shaped(shapes.plane(1, 1, sx, sz).rotateX(-Math.PI / 2), (p) => {
    const u = p.x + 0.5, v = p.z + 0.5;
    const x = bx0 + u * (bx1 - bx0);
    // (across: back overhang, the top, the front overhang falling)
    const across = -0.06 + v * (D + 0.06 + over);
    // (a wool's thickness over the mattress, its lumps under it: the mattress's flat top has few points, so its sag
    // is the blanket's alone, and a blanket sunk into the sag showed the ticking through)
    const onTop = top + 0.02 + Math.max(0, rise((x - mx) / (W - 0.12), Math.min(0.5, Math.max(-0.5, (across - D / 2) / (D - 0.08)))));
    let z = z0 + across, yy = onTop;
    if (across > D) {
      const fall = across - D;
      z = z1 + .03 + fall * (.07 + .043 * Math.sin(37 * u) + .026 * Math.sin(23 * u));
      yy = top + .018 - fall * (.97 + .04 * Math.sin(u * 14));
    }
    if (across < 0) { z = z0 + 0.01; yy = top + 0.018 + across * 1.2; }
    yy += 0.008 * Math.abs(Math.sin(u * 9.1 + v * 3.3) * Math.sin(v * 7.7));
    p.set(x, yy, z);
  }), wool);
  blanket.castShadow = blanket.receiveShadow = true;
  g.add(blanket);
  (blanket.material as LitMaterial).side = DoubleSide;
  // (its edge turned back over the mattress at the top, a roll of the wool)
  const fold = new Mesh(shapes.cylinder(0.022, 0.022, D + 0.02, 10).rotateX(Math.PI / 2), wool);
  fold.position.set(bx1, top + 0.024, mz);
  fold.castShadow = true;
  g.add(fold);
}

/** The blanket chest at the bed's foot: a box of boards strapped in iron, its lid (a curio's spot) a hair over. */
function blanketChest(g: Node, M: Mats): void {
  const { x, z, w, d, high } = HOME_LOFT.chest, y = LOFT.top;
  box(g, w, high - 0.05, d, x, y, z, M.panel);
  box(g, w + 0.03, 0.05, d + 0.03, x, y + high - 0.05, z, M.oak);
  box(g, w + 0.02, 0.05, d + 0.02, x, y, z, M.timber);
  // (two straps over its lid and down its front, toward the stair; a lock plate between)
  for (const sz of [-1, 1]) {
    box(g, w + 0.05, 0.006, 0.05, x, y + high - 0.002, z + sz * d * 0.3, M.iron);
  }
  footChest(group(g, x, y, z), w, d, high);
}

/** The stand at the bed's head: four legs, a shelf and its top (a curio's spot). */
function bedsideStand(g: Node, M: Mats): void {
  const { x, z, side, high } = HOME_LOFT.stand, y = LOFT.top, leg = side / 2 - 0.03;
  const stand = group(g, x, y, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(stand, .04, high - .03, .04, sx * leg, 0, sz * leg, M.oak);
    legRings(stand, sx * leg, sz * leg, high);
  }
  box(stand, .334, .117, .332, 0, .431, 0, paint().walnut);
  raisedPanel(stand, 0, .488, .169, .298, .11);
  pull(stand, 0, .502, .191, .68);
  box(stand, side, .008, side, 0, high - .037, 0, M.brass);
  box(g, side, 0.03, side, x, y + high - 0.03, z, M.oak);
  box(g, side - 0.04, 0.02, side - 0.04, x, y + 0.16, z, M.oak);
  // (a folded shirt on its shelf)
  soft(stand, beddingOf(M).ticking, 0, .21, 0, .253, .06, .215, .024);
  soft(stand, beddingOf(M).felt, 0, .262, 0, .23, .044, .206, .016).rotation.y = -.1;
}

/** what stands against the back wall up in the loft west of the bed (the room's frame: each one's middle along the
 *  wall, its width, depth and height; the press and the washstand stand off the wall by a hand, clear of its framing) */
const UP_THERE = {
  press: { w: 0.9, d: 0.5, high: 1.85 },
  wash: { w: 0.6, d: 0.42, high: 0.76 },
  pegs: { x: 1.0, w: 0.9, at: 1.5, cloak: 1.0 },
};

/** The clothes press against the back wall (into `g`): a tall cupboard of oak on a plinth, two panelled doors with
 *  iron hinges and a ring each, a cornice; and its footprint. */
function clothesPress(b: Build, g: Node): void {
  const { M } = b, { w, d, high } = UP_THERE.press, y = LOFT.top;
  const { x, z } = furnishing('press'), front = z + d / 2;
  box(g, w, 0.1, d - 0.02, x, y, z, M.timber);
  box(g, w, high - 0.18, d, x, y + 0.1, z, M.panel);
  box(g, w + 0.06, 0.08, d + 0.05, x, y + high - 0.08, z + 0.01, M.oak);
  for (const sx of [-1, 1]) {
    const dx = x + sx * (w / 4);
    // (each door's frame and its sunk panel, its hinges at the press's side, its ring by the meeting stiles)
    box(g, w / 2 - 0.03, high - 0.32, 0.02, dx, y + 0.18, front + 0.01, M.oak);
  }
  pressDoors(g, x, y, z, w, d, high);
}

/** The washstand under the back wall's window (into `g`): four turned legs, a shelf, a top with a bowl in it and a
 *  jug on its shelf, a towel over its rail; and its footprint. */
function washstand(b: Build, g: Node): void {
  const { M } = b, { w, d, high } = UP_THERE.wash, y = LOFT.top;
  const { x, z } = furnishing('wash');
  const stand = group(g, x, y, z);
  washTrim(stand, w, d, high);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    legRings(stand, sx * (w / 2 - .04), sz * (d / 2 - .04), high);
    drum(g, 0.018, 0.022, high - 0.03, x + sx * (w / 2 - 0.04), y, z + sz * (d / 2 - 0.04), M.oak, 8);
  }
  box(g, w, 0.03, d, x, y + high - 0.03, z, M.oak);
  box(g, w - 0.06, 0.02, d - 0.06, x, y + 0.2, z, M.oak);
  // (a rail across its front for the towel, a linen towel hung over it)
  box(g, w - 0.04, 0.025, 0.025, x, y + high - 0.12, z + d / 2 + 0.02, M.oak);
  box(g, 0.3, 0.32, 0.008, x + 0.1, y + high - 0.43, z + d / 2 + 0.04, beddingOf(M).ticking);
  // (the bowl in its top and the jug on the shelf, earthenware: the room's pewter's for the lip, the panel's for the clay)
  const bowl = new Mesh(shapes.lathe([[0.05, 0], [0.1, 0.03], [0.14, 0.08], [0.15, 0.09], [0.14, 0.09], [0.13, 0.08],
    [0.09, 0.035], [0.0, 0.03]].map(([r, h]) => new Vec2(r, h)), 32), paint().porcelain);
  bowl.position.set(x, y + high, z);
  bowl.castShadow = bowl.receiveShadow = true;
  g.add(bowl);
  const jug = new Mesh(shapes.lathe([[0.06, 0], [0.085, 0.06], [0.09, 0.14], [0.06, 0.22], [0.05, 0.26], [0.065, 0.29],
    [0.06, 0.295], [0.0, 0.29]].map(([r, h]) => new Vec2(r, h)), 20), paint().porcelain);
  jug.position.set(x - 0.12, y + 0.22, z);
  jug.castShadow = jug.receiveShadow = true;
  g.add(jug);
}

/** A peg rail on the back wall, a cloak hung from one peg and a hat on the next; and the cloak's footprint. */
function pegRail(b: Build): void {
  const { g, M } = b, { x, w, at, cloak } = UP_THERE.pegs, [, hz] = HOUSES.home.half, y = LOFT.top + at;
  const back = onWall(g, 'home', 'back');
  box(back, w, 0.09, 0.03, x, y, 0.075, M.oak);
  for (const k of [-1, 0, 1]) {
    const peg = drum(back, 0.014, 0.018, 0.1, x + k * 0.3, y + 0.03, 0.14, M.timber, 8);
    peg.rotation.x = Math.PI / 2 - 0.25;
  }
  // (the cloak: a hood gathered at the peg, falling in folds wider at the hem, a hand off the wall)
  const { felt } = beddingOf(M);
  const fall = new Mesh(shaped(shapes.cylinder(0.12, 0.26, cloak, 14, 6, true), (p) => {
    const down = (cloak / 2 - p.y) / cloak;
    p.z *= 0.45;
    p.x += Math.sin(p.z * 30 + down * 3) * 0.015 * down;
    p.z += Math.sin(Math.atan2(p.z, p.x) * 7) * 0.02 * down;
  }), felt);
  (fall.material as LitMaterial).side = DoubleSide;
  fall.position.set(x - 0.3, y + 0.05 - cloak / 2, 0.19);
  fall.castShadow = fall.receiveShadow = true;
  back.add(fall);
  const hood = new Mesh(shapes.sphere(0.12, 12, 8), felt);
  hood.scale.set(1, 0.8, 0.6);
  hood.position.set(x - 0.3, y + 0.05, 0.2);
  back.add(hood);
  // (a felt hat on the middle peg: a crown and a brim)
  drum(back, 0.08, 0.1, 0.11, x, y + 0.02, 0.24, felt, 14);
  drum(back, 0.17, 0.17, 0.01, x, y + 0.02, 0.24, felt, 18);
  keepBox(b, x - 0.62, -hz, x + 0.02, -hz + 0.34, true);
}

/** The nook under the loft, behind the stash's chest: a settle against the back wall with a wool cushion and a banner
 *  over it, a shelf of pewter beside it, a rag rug before it; the settle's footprint. */
function nook(b: Build, hz: number): void {
  const { g, M } = b, x0 = 1.95, x1 = 3.35, mx = (x0 + x1) / 2, back = -hz;
  box(g, x1 - x0, 0.05, 0.42, mx, 0.4, back + 0.25, M.oak);
  box(g, x1 - x0, 0.42, 0.42, mx, 0, back + 0.25, M.panel);
  box(g, x1 - x0, 0.72, 0.05, mx, 0.45, back + 0.06, M.panel);
  for (const sx of [x0, x1]) box(g, 0.05, 0.62, 0.44, sx, 0.4, back + 0.25, M.oak);
  const cushion = new Mesh(shapes.roundedBox(x1 - x0 - 0.14, 0.07, 0.36, 2, 0.03), beddingOf(M).wool);
  cushion.position.set(mx, 0.485, back + 0.26);
  cushion.castShadow = cushion.receiveShadow = true;
  g.add(cushion);
  keepBox(b, x0 - 0.03, back, x1 + 0.03, back + 0.48, false);
  // (a window over it, the back wall's, `HOUSES.home.windows`: from Kenneth, "Just have those windows in the back
  // instead"; the banner that hung here is on the wall shared with the Hall of Records, `sharedWall`)
  sharedWall(b);
  // (a shelf on two brackets west of it, pewter on it)
  const sx0 = 0.55, sx1 = 1.6;
  box(g, sx1 - sx0, 0.035, 0.2, (sx0 + sx1) / 2, 1.5, back + 0.1, M.oak);
  for (const sx of [sx0 + 0.15, sx1 - 0.15]) box(g, 0.04, 0.18, 0.15, sx, 1.32, back + 0.08, M.timber);
  for (const [k, metal] of [[0, true], [1, false], [2, true]] as const) tankard(g, M, sx0 + 0.22 + k * 0.3, 1.535, back + 0.1, metal);
  const floor = new Node();
  g.add(floor);
  rug(floor, M, mx, back + 0.95, 1.5, 0.8, ['#4a3a2a', '#a07a4a', '#3a4a3a'], 77);
}

/** Wall `side`'s framing over the loft's height: a girt along it, studs from it to the plate every `FRAME.apart`
 *  but where the wall's posts or what hangs on it stand, a knee brace either way under the plate from each of its
 *  posts (`shell`'s, at its ends and on a long wall its quarters). In the wall's frame, so it goes with it as the camera
 *  cuts it away. */
function framing(g: Node, M: Mats, side: WallSide, high: number): void {
  const [hx, hz] = HOUSES.home.half, length = side === 'back' || side === 'front' ? hx * 2 : hz * 2;
  const wall = onWall(g, 'home', side), clear = FRAME_CLEAR[side];
  // (the wall's posts where `shell` builds them: none by its door or a window)
  // (the front's opening to the Hall of Records runs wall to wall: no post by it, no girt across it, the studs from
  // its head)
  const opening = side === 'front' ? openingOf('home') : null;
  const holes = opening
    ? [{ x: 0, half: opening.half }]
    : (HOUSES.home.windows ?? []).filter((w) => w.side === side).map((w) => ({ x: w.x, half: 0.45 }));
  const posts = [-length / 2 + 0.1, length / 2 - 0.1, ...(length > 8 ? [-length / 4, length / 4] : [])]
    .filter((x) => !holes.some((h) => Math.abs(h.x - x) < h.half + 0.2));
  const free = (x: number, room: number): boolean => clear.every(([a, b]) => x + room < a || x - room > b);
  // (the girt, in runs between what it leaves room for: the side walls stop short of the front's and back's faces)
  const end = length / 2 - (side === 'west' || side === 'east' ? 0.07 : 0);
  let from = -end;
  for (const [a, b] of opening ? [] : [...clear].sort((p, q) => p[0] - q[0])) {
    if (a > from) box(wall, a - from, FRAME.girtH, FRAME.girtD, (from + a) / 2, FRAME.girt, FRAME.girtD / 2, M.timber);
    from = Math.max(from, b);
  }
  if (!opening && end > from) box(wall, end - from, FRAME.girtH, FRAME.girtD, (from + end) / 2, FRAME.girt, FRAME.girtD / 2, M.timber);
  const plate = high - 0.2, up = opening ? opening.high : FRAME.girt + FRAME.girtH;
  // (from the wall's middle out each way, a stud every `apart` short of its ends)
  for (let k = -Math.floor(length / 2 / FRAME.apart); k * FRAME.apart < length / 2 - 0.3; k++) {
    const x = k * FRAME.apart;
    if (Math.abs(x) > length / 2 - 0.3 || posts.some((p) => Math.abs(p - x) < 0.35) || !free(x, FRAME.stud / 2 + 0.02)) continue;
    box(wall, FRAME.stud, plate - up, FRAME.studD, x, up, FRAME.studD / 2, M.timber);
  }
  const [along, down] = FRAME.brace;
  for (const p of posts) {
    for (const s of [-1, 1]) {
      const to = p + s * (along + 0.1);
      if (Math.abs(to) > length / 2 - 0.1 || !free(p + s * 0.4, along / 2)) continue;
      beam(wall, new Vec3(p + s * 0.1, plate - down, FRAME.studD / 2), new Vec3(to, plate + 0.01, FRAME.studD / 2), 0.1, FRAME.studD, M.timber);
    }
  }
}

/** how far over the opening's head the living room's banners' rods hang on its front (m) */
const BANNERS_OVER = 1.5;

/** The wall the living room shares with the Hall of Records (its front), open from side to side (world/rooms.ts
 *  `openingOf`): no windows, as it looks into the other room (from Kenneth's review of #1076, "why are there
 *  windows... its facing the wall of the house of records"), a banner either side on the plaster over the opening,
 *  where they hung beside the doorway before it was opened (from Kenneth: "should be just 1 room"). */
function sharedWall(b: Build): void {
  const wall = onWall(b.g, 'home', 'front'), x = HOUSES.home.half[0] * 0.55;
  const top = openingOf('home')!.high + BANNERS_OVER;
  banner(wall, b.M, -x, top, [0.36, 0.2, 0.08], mulberry(1077), 0.5);
  banner(wall, b.M, x, top, [0.16, 0.22, 0.3], mulberry(1078), 0.5);
}

/** how far the camera's ceiling reaches past the room's back and side walls (m): past any boom */
const CEILING_PAST = 6;
/** The camera's ceiling up there: a plane in the camera's own wall (drawn nowhere) at the ridge beam's underside, so
 *  the boom over his shoulder in the loft stays under every beam of the ceiling and none crosses between it and him
 *  (from Victor's review, the camera among the beams with his head cut off). The camera's alone: it passes the
 *  room's walls (`Room.camera`). */
function cameraCeiling(b: Build, high: number): Wall {
  const [hx, hz] = HOUSES.home.half;
  // (out past its back and sides too: the camera passes the room's walls, and a boom rising out past the back
  // wall went over the plane's edge into the beams' height, `lab loft`; not past its front, over the Hall of
  // Records, whose own ceiling is lower)
  const mesh = new Mesh(shapes.box(hx * 2 + CEILING_PAST * 2, 0.02, hz * 2 + CEILING_PAST), b.M.panel);
  mesh.position.set(0, high - RIDGE_UNDER - 0.01, -CEILING_PAST / 2);
  const holder = new Node();
  holder.position.copy(b.g.position);
  holder.rotation.copy(b.g.rotation);
  holder.scale.copy(b.g.scale);
  holder.add(mesh);
  const camera = new Wall('village');
  camera.add(holder, false);
  camera.seal();
  return camera;
}

/** The eye over the loft while the hero stands under it, said to the floor's picking (`showUpper`: a click then goes to
 *  the floor under it). The loft stays drawn (it was cut away whole, a side of the room's own): what hides him of it
 *  thins (`thinnedForHim`). */
/** how far under the loft's floor its underside is (m: its boards and joists, its beams a little lower): an eye over
 *  it, the hero under the loft, picks the floor under it */
const UNDERSIDE = 0.3;
const _him = new Vec3();
/** whether the hero stands under the loft (on the room's floor within its footprint and a hand), set by cutFromAbove */
let heroUnder = (): boolean => false;
/** whether the eye stands over the loft's underside with the hero under it: the loft over him goes whole then */
let eyeOverHim = false;
function cutFromAbove(b: Build, loft: Node): void {
  const _eye = new Vec3();
  let was = false;
  heroUnder = () => {
    const p = G.player?.obj.position;
    if (!p || standsAloft()) return false;
    const [hx, hz] = HOUSES.home.half, { front } = LOFT, { x0 } = LOFT.stair, him = b.g.worldToLocal(_him.copy(p));
    return him.x > x0 - 0.4 && him.x < hx && him.z > -hz && him.z < front + 0.4;
  };
  b.sides.push({
    group: loft,
    outside: (eye) => {
      b.g.worldToLocal(_eye.copy(eye));
      const cut = heroUnder() && _eye.y > LOFT.top - UNDERSIDE;
      if (cut !== was) showUpper(!cut);
      was = cut;
      eyeOverHim = cut;
      // (never cut away at once: it fades out whole and back, `thinnedForHim`)
      return false;
    },
  });
}

/** how long the loft takes to thin as he walks under it, and to come back whole as he leaves (s): thinned at once it
 *  read as a bug (from Victor's review of #1076: "not instantly, that looks like a bug") */
export const LOFT_FADE = 0.4;
/** how much of the loft goes from above while he stands under it: all of it, everywhere, eased in and out, as the
 *  hall of heroes' roof goes while he's inside (from Victor's review of #1076: "2nd floor is not thinning properly, it
 *  should disappear like we have for hall of heroes' roof"). A ghost of 0.65 where it stood between the eye and him
 *  laid the loft's rug and bed over the floor's under it; a hole round him cut its deck in a ring ("top being made
 *  100% transparent partially, we should not be doing that") */
export const LOFT_GHOST = 1;
// Bulwark's see_kept cubes each layer's opacity and composites three of them
// for oneLayer. Invert both steps to keep the requested opacity over the ground floor.
const thinning = (opacity: number) => 1 - Math.cbrt(1 - Math.cbrt(1 - opacity));
const GROUND_DECK_OPACITY = .3;
let loftProgress = 0;
let moving: { kind: SeeThrough; restore: () => void } | undefined;

// Use the camera's eased progress, including on a reversal. Only the deck
// leaves a faint outline. Borrow the upper pieces for the flight and return
// their exact materials afterwards, without affecting matching wood below.
export function blendLoft(share: number, pieces?: () => Node[]): void {
  loftProgress = share;
  if (!loftKind || !pieces || share <= 0 || share >= 1) {
    moving?.restore();
    moving = undefined;
    return;
  }
  if (!moving) {
    const kind: SeeThrough = { ...loftKind, oneLayer: true, whole: { value: 1 },
      k: { value: new Vec4(0, 0, 0, EVERYWHERE) } };
    const originals = new Map<Mesh, Mesh['material']>(), copies = new Map<Material, Material>();
    const fade = (m: Material) => {
      let copy = copies.get(m);
      if (!copy) {
        copy = seeThrough(m.clone(), 'built');
        Object.defineProperty(copy, 'seeThrough', { value: kind, configurable: true });
        copies.set(m, copy);
      }
      return copy;
    };
    const roots = pieces();
    for (const root of roots) {
      root.userData.fadingLoft = true;
      root.traverse(node => {
        if (!(node instanceof Mesh) || originals.has(node)) return;
        const material = node.material;
        originals.set(node, material);
        node.material = Array.isArray(material) ? material.map(fade) : fade(material);
      });
    }
    moving = { kind, restore() {
      for (const root of roots) delete root.userData.fadingLoft;
      for (const [mesh, original] of originals) mesh.material = original;
      for (const copy of copies.values()) copy.dispose();
    } };
  }
  moving.kind.whole.value = thinning(share);
}
/** a kind's `k.w` thinning all of it wherever it stands (`GONE_REACH` in engine/seeKinds.ts: under -100) */
const EVERYWHERE = -1000;
const LOFT_GHOST_RAMP = 0.5;
/** the loft's own kind of see-through: blended, all alike, no hole and no house's rule (`cover`), its share eased by
 *  `loftThinned` */
let loftKind: SeeThrough | null = null;
/** how far the loft is thinned for him (0..1, at an even pace over `LOFT_FADE`; drawn eased at its ends) */
let loftShare = 0;
/** For a harness (tools/lab): how far the loft is thinned for him now (0..1), and the kind it's thinned by. */
export const loftThinned = (): { share: number; kind: SeeThrough | null } => ({ share: loftShare, kind: loftKind });
/** For a harness (tools/lab): the loft thinned at once, as it was (its canary). */
export const LOFT_FADE_HELD = { atOnce: false };

/** The loft's kind's numbers for this frame: its ghost's share by how far he's under it, eased. */
function easeLoft(dt: number): void {
  if (!loftKind) return;
  const arranging = G.arena?.rooms.home?.arranging;
  const toward = !arranging && heroUnder() && eyeOverHim ? 1 : 0;
  const step = LOFT_FADE_HELD.atOnce ? 1 : dt / LOFT_FADE;
  loftShare += Math.max(-step, Math.min(step, toward - loftShare));
  const eased = loftShare * loftShare * (3 - 2 * loftShare);
  // Keep the deck and railings as a guide downstairs. Blend just the nearest
  // surface so boards, beams and joists don't stack their opacities.
  const deckOpacity = GROUND_DECK_OPACITY + (1 - GROUND_DECK_OPACITY) * loftProgress;
  loftKind.oneLayer = !!arranging && loftProgress < 1;
  loftKind.whole.value = arranging ? thinning(deckOpacity) : LOFT_GHOST * eased;
  loftKind.k.value.w = loftKind.whole.value > 0 ? EVERYWHERE : 0;
}

/** The loft's materials made its own, each thinned where it stands between the eye and the hero as the village's
 *  props are (core/seeThrough.ts, `prop`): cut away whole while he stood under it, the loft was gone with the camera
 *  pulled out a little, its posts and braces left floating ("Loft should not just disappear like that", from Kenneth's
 *  review of #1076). The room's own materials stay whole: a copy each, made once. They carry a kind of their own,
 *  what's built's with its strength eased in and out as he goes under the loft and out (`easeLoft`): inside a room
 *  what's built is always open round him, so the loft thinned the frame he stepped under it. */
function thinnedForHim(loft: Node, b: Build): void {
  const built = seeValue('built');
  loftKind = {
    focus: built.focus, k: { value: new Vec4() }, minY: built.minY, across: built.across,
    whole: { value: 0 }, ramp: { value: LOFT_GHOST_RAMP }, blended: true,
  };
  loftShare = 0;
  const kind = loftKind;
  const own = new Map<Material, Material>();
  const thinned = (m: Material): Material => {
    let copy = own.get(m);
    if (!copy) {
      own.set(m, copy = seeThrough(m.clone(), 'built'));
      Object.defineProperty(copy, 'seeThrough', { value: kind, configurable: true });
    }
    return copy;
  };
  b.updaters.push((dt) => easeLoft(dt));
  loft.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(thinned) : thinned(mesh.material);
  });
}

/** The loft built into the room (its group `b.g`, `high` its ceiling's height): what it's made of, its keep-offs and
 *  footprints in the room's wall, the bedroom up there, the nook under it, the walls' framing over it. Returns the
 *  room's floors as relief, and the ceiling the camera stays under (`cameraCeiling`). */
export function buildLoft(b: Build, high: number): { relief: Relief; camera: Wall; flight: Wall } {
  const { g, M } = b, [hx, hz] = HOUSES.home.half, { top, front } = LOFT, { x0, x1, foot } = LOFT.stair;
  // (what's cut away from above as he goes under it: its floor and all that's on it)
  const loft = new Node();
  loft.name = 'loft';
  g.add(loft);
  // --- its floor: boards on joists, a beam along its front and west edges on posts ---
  const deck = new Mesh(shapes.plane(hx - x0, hz + front).rotateX(-Math.PI / 2), M.floor);
  const uv = deck.geometry.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (hx - x0) * 0.5, uv.getY(k) * (hz + front) * 0.5);
  deck.position.set((x0 + hx) / 2, top, (front - hz) / 2);
  deck.receiveShadow = true;
  loft.add(deck);
  const under = box(loft, hx - x0, FLOOR.boards, hz + front, (x0 + hx) / 2, top - 0.01 - FLOOR.boards, (front - hz) / 2, M.panel);
  const [bd, bh] = FLOOR.beam, beamFoot = top - 0.012 - bh;
  const frontBeam = box(loft, hx - x0 + 0.02, bh, bd, (x0 + hx) / 2, beamFoot, front + 0.02 - bd / 2, M.timber);
  const westBeam = box(loft, bd, bh, hz + front - bd, x0 - 0.02 + bd / 2, beamFoot, (front - bd - hz) / 2, M.timber);
  const joists: Mesh[] = [];
  for (let x = x0 + 0.4; x < hx - 0.2; x += FLOOR.joist[2]) {
    joists.push(box(loft, FLOOR.joist[0], FLOOR.joist[1], hz + front - bd, x, top - 0.01 - FLOOR.boards - FLOOR.joist[1],
      (front - bd - hz) / 2, M.timber));
  }
  // (its nosing along the front, a lip over the boards' edge)
  box(loft, hx - x1, 0.045, 0.035, (x1 + hx) / 2, top - 0.04, front + 0.0375, M.oak);
  for (const x of [...POSTS, WEST_POST]) {
    box(g, FLOOR.post, beamFoot, FLOOR.post, x, 0, front - bd / 2 + 0.02, M.timber);
    b.obstacles.push({ x, z: front - bd / 2 + 0.02, r: FLOOR.post * 0.75, h: beamFoot, aloft: false });
    // (a knee brace either side into the beam, but at the ends: high enough to walk under beside the post)
    if (x > x1 + 0.5 && x < hx - 0.3) {
      for (const s of [-1, 1]) {
        beam(g, new Vec3(x + s * 0.06, beamFoot - 0.3, front - bd / 2 + 0.02), new Vec3(x + s * 0.34, beamFoot + 0.02,
          front - bd / 2 + 0.02), 0.08, 0.08, M.timber);
      }
    }
  }
  // the boom over the shoulder meets its floor and what's under it, from the room and from under it
  // (passed while he stands under it: the camera rises through, the loft cut away, cutFromAbove)
  for (const part of [deck, under, frontBeam, westBeam, ...joists]) b.wall.add(part, false, 'wall', false, undefined, () => heroUnder());
  // --- the stair: boarded cheeks either side, treads and risers, a rail on each cheek ---
  const cheek = new Outline();
  const toTop = (z: number): number => RISE + ((foot - z) * (top - RISE)) / (foot - front - RUN);
  cheek.moveTo(foot, 0); cheek.lineTo(foot, toTop(foot) + 0.08); cheek.lineTo(front, toTop(front) + 0.08);
  cheek.lineTo(front, 0); cheek.lineTo(foot, 0);
  for (const x of [x0 + 0.05, x1]) {
    const geo = shapes.extrude(cheek, { depth: 0.05, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x, 0, 0);
    const side = new Mesh(geo, M.panel);
    side.castShadow = side.receiveShadow = true;
    g.add(side);
  }
  const inside = x1 - x0 - 0.1, mid = (x0 + x1) / 2;
  for (let k = 1; k <= LOFT.stair.steps; k++) {
    box(g, inside, 0.04, RUN + 0.03, mid, k * RISE - 0.04, foot - (k - 0.5) * RUN + 0.015, M.oak);
    box(g, inside, RISE - 0.04, 0.02, mid, (k - 1) * RISE, foot - (k - 1) * RUN - 0.01, M.panel);
  }
  // (the space under the stair boarded shut at its head, as seen from under the loft)
  box(g, inside, beamFoot - 0.02, 0.03, mid, 0, front + 0.035, M.panel);
  // (a newel at the foot of each rail, the rail along the cheek's top 0.85 over the treads' nosings to the loft's posts,
  // a baluster from each tread up to it)
  const spindles = balusters(g, M, false);
  for (const x of [x0 + 0.025, x1 - 0.025]) {
    box(g, 0.1, 1.08, 0.1, x, 0, foot - 0.06, M.timber);
    drum(g, 0.04, 0.05, 0.06, x, 1.08, foot - 0.06, M.timber, 10);
    const railAt = (z: number): number => toTop(z) + 0.85;
    beam(g, new Vec3(x, railAt(foot - 0.06), foot - 0.06), new Vec3(x, railAt(front), front), RAIL.rail[0], RAIL.rail[1], M.oak);
    for (let k = 2; k <= LOFT.stair.steps; k++) {
      const z = foot - (k - 0.5) * RUN, from = toTop(z) + 0.08;
      spindles.at(x, from, z, railAt(z) - from);
    }
  }
  spindles.finish();
  // --- the railings round what's open: along its front from the stair's top to the east wall, along its west edge ---
  const rails = new Node();
  rails.name = 'loft railings';
  loft.add(rails);
  railing(rails, M, x1, front, hx - 0.02, front);
  railing(rails, M, x0 + 0.04, -hz + 0.02, x0 + 0.04, front);
  // The lamp maps ignore the loft fade. Keep the rails out of the fixed caster
  // so their bars don't stripe the plaster when only the downstairs guide remains.
  keepApart(rails, true);
  rails.traverse(part => { part.userData.noBake = true; });
  let casting = true;
  b.updaters.push(() => {
    const cast = !G.arena?.rooms.home?.arranging || loftProgress >= .5;
    if (cast === casting) return;
    casting = cast;
    // Include the other styles in case the player switches finishes downstairs.
    rails.traverse(part => { if (part instanceof Mesh) part.castShadow = cast; });
    AHEAD.propsRev++;
  });
  // --- what keeps a body off where the floor drops: the stair's sides on both floors, the loft's front and west edges
  // up there alone, the stair's head from under the loft, each met by a body alone (the stair's sides were walls to the
  // boom, sheets to the loft's railing's height: the camera over his shoulder was pulled in between them as he stepped
  // onto the stair and jerked across the view, from Victor's review of #1076, "also when walking up the stairs camera
  // jerks left/right"; the steps themselves are a raised floor the boom keeps over, `cameraFloorAt`) ---
  keepOff(b, x0, front, x0, foot, 'keep', undefined, STAIR_SIDE);
  keepOff(b, x1, front, x1, foot, 'keep', undefined, STAIR_SIDE);
  keepOff(b, x0, -hz, x0, front, 'keep', true);
  keepOff(b, x1, front, hx, front, 'keep', true);
  keepOff(b, x0, front, x1, front, 'keep', false);
  // --- up there: the bed, the blanket chest at its foot, the stand at its head, a rag rug before it, the press, the
  // washstand and the pegs, each one's footprint on the loft's floor ---
  // Keep the movable models out of the deck's batch. A piece moved downstairs stays visible under the cutaway.
  const piece = (id: FurnitureId, build: (g: Node) => void) => movable(b, 'home', id, node => {
    build(node);
    if (!furnishing(id).rug) cabinet(b, id);
  });
  piece('bed', node => bed(node, M));
  piece('blanket', node => blanketChest(node, M));
  piece('bedside', node => bedsideStand(node, M));
  piece('runner', node => {
    const { x, z, w, d } = furnishing('runner');
    const mat = new Node();
    mat.position.y = top;
    node.add(mat);
    rug(mat, M, x, z, w, d, ['#3a2a40', '#c09858', '#6a2a1a'], 91);
  });
  piece('press', node => clothesPress(b, node));
  piece('wash', node => washstand(b, node));
  pegRail(b);
  // --- under it: the nook ---
  nook(b, hz);
  // --- the walls framed over the loft's height, the camera's ceiling up there, and the loft cut from above as he
  // walks under it ---
  for (const side of ['back', 'front', 'west', 'east'] as const) framing(g, M, side, high);
  const camera = cameraCeiling(b, high);
  cutFromAbove(b, loft);
  thinnedForHim(loft, b);
  // (the floor he stands on, as his feet are: on the loft's at the stair's middle or over)
  b.updaters.push(() => { if (G.player) standAt(G.player.obj.position.y); });
  return { relief: loftRelief(), camera, flight: flightWall(b) };
}

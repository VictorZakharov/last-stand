// The player's house's loft (data/houses/home.ts `LOFT`, its furniture data/decor.ts `HOME_LOFT`; from Kenneth, of the
// house as every other: "looks like the interior of all the other village houses", "Let's do a loft, but exterior has
// to reflect it too"): a timber floor along the back wall on a beam and posts, a stair down from its front edge into
// the room with a rail either side, a railing round what's open, and under the eaves' slope a bed (a straw mattress in
// ticking, a wool blanket, a pillow), a blanket chest at its foot and a stand at its head, the chest's lid and the
// stand's top each a curio's spot. Under it, the nook the stash's chest stands at the front of: a settle with a cushion
// against the back wall, a shelf of pewter over it. The room's floor is its relief (world/ground.ts): the loft's floor
// at its height, the stair a step a tread, so feet climb it as the village's stairs; a body is kept off every edge a
// floor drops at by an outline from the floor to over the railing (world/wall.ts), so the stair is the only way up and
// the nook is seen and never walked into. Nothing of it is a light: the room keeps its ten.
import { DoubleSide, LitMaterial, Mesh, Node, Outline, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { HOUSES } from '../data/houses';
import { HOME_LOFT } from '../data/decor';
import { LOFT } from '../data/houses/home';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import type { Relief } from './ground';
import { banner, box, drum, rug, tankard, type Build, type Mats } from './rooms';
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
 *  chest, one by the east wall) */
const POSTS = [LOFT.stair.x1 + 0.08, 1.35, 3.1, 4.48];
/** the railings: a post's side and how far apart they stand at most, the rails' and the balusters' sides (m) */
const RAIL = { post: 0.08, apart: 1.25, rail: [0.07, 0.06], baluster: 0.032, gap: 0.13 };
/** how far the keep-offs stand over the loft's floor (m): past the railing, so the boom over his shoulder meets them
 *  from the room below, never from up there over it */
const KEEP_HIGH = LOFT.top + LOFT.rail;

/** The height of the floor at (x, z): the loft's floor, the stair's steps, the room's floor (0). */
export function loftFloorAt(x: number, z: number): number {
  const [hx, hz] = HOUSES.home.half, { x0, x1, foot } = LOFT.stair, e = 1e-6;
  if (x >= x0 - e && x <= hx + e && z >= -hz - e && z <= LOFT.front + e) return LOFT.top;
  if (x >= x0 - e && x <= x1 + e && z > LOFT.front && z <= foot + e) {
    return Math.min(LOFT.top, Math.max(0, Math.ceil((foot - z) / RUN - 1e-6)) * RISE);
  }
  return 0;
}

/** The room's relief: `loftFloorAt` over its grid. */
function loftRelief(): Relief {
  const { half, cell } = RELIEF, n = Math.round((2 * half) / cell) + 1, heights = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) heights[j * n + i] = loftFloorAt(i * cell - half, j * cell - half);
  return { half, cell, n, heights, dais: false };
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

/**
 * A line a body is kept off from (x0, z0) to (x1, z1), from the floor to `KEEP_HIGH` (world/wall.ts outlines it: the
 * same both sides, however high he stands): drawn nowhere, in the room's wall alone, placed as the room's group is.
 */
function keepOff(b: Build, x0: number, z0: number, x1: number, z1: number): void {
  const holder = new Node();
  holder.position.copy(b.g.position);
  holder.rotation.copy(b.g.rotation);
  holder.scale.copy(b.g.scale);
  const len = Math.hypot(x1 - x0, z1 - z0);
  const mesh = new Mesh(shapes.box(len, KEEP_HIGH, 0.08), b.M.panel);
  mesh.position.set((x0 + x1) / 2, KEEP_HIGH / 2, (z0 + z1) / 2);
  mesh.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
  holder.add(mesh);
  b.wall.add(holder, false, 'wall', true);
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
  const n = Math.floor(len / RAIL.gap);
  for (let k = 1; k < n; k++) {
    const t = (k / n) * len;
    if (Math.abs(((t / len) * posts) % 1) < 0.08 || Math.abs(((t / len) * posts) % 1) > 0.92) continue;
    const p = at(t, 0.115);
    box(g, RAIL.baluster, LOFT.rail - 0.145, RAIL.baluster, p.x, p.y, p.z, M.timber);
  }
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
 *  through in lumps) and the blanket's wool (a russet check, worn), the pillow's linen the ticking's. */
let bedding: { ticking: LitMaterial; wool: LitMaterial } | null = null;
function beddingOf(M: Mats): { ticking: LitMaterial; wool: LitMaterial } {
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
    cx.fillStyle = '#7a2c1c'; cx.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 256; k += 64) {
      cx.fillStyle = 'rgba(40,24,16,0.55)'; cx.fillRect(k, 0, 22, 256); cx.fillRect(0, k, 256, 22);
      cx.fillStyle = 'rgba(214,170,90,0.6)'; cx.fillRect(k + 40, 0, 3, 256); cx.fillRect(0, k + 40, 256, 3);
    }
    for (let k = 0; k < 3000; k++) {
      cx.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,220,180,0.07)';
      cx.fillRect(rng() * 256, rng() * 256, 2, 2);
    }
  });
  bedding = { ticking, wool };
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

/** The bed under the eaves along the back wall, its head at the east wall: an oak frame (posts, a headboard of
 *  planks, rails on a slatted base), its straw mattress, a pillow and the blanket thrown over it, falling over its
 *  front side. */
function bed(g: Node, M: Mats): void {
  const { x0, x1, z0, z1 } = HOME_LOFT.bed, y = LOFT.top, W = x1 - x0, D = z1 - z0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  const { ticking, wool } = beddingOf(M);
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
  const bx0 = x0 + 0.06, bx1 = x1 - 0.58, over = 0.36, sx = 16, sz = 14;
  const blanket = new Mesh(shaped(shapes.plane(1, 1, sx, sz).rotateX(-Math.PI / 2), (p) => {
    const u = p.x + 0.5, v = p.z + 0.5;
    const x = bx0 + u * (bx1 - bx0);
    // (across: back overhang, the top, the front overhang falling)
    const across = -0.06 + v * (D + 0.06 + over);
    // (a wool's thickness over the mattress, its lumps under it: the mattress's flat top has few points, so its sag
    // is the blanket's alone, and a blanket sunk into the sag showed the ticking through)
    const onTop = top + 0.02 + Math.max(0, rise((x - mx) / (W - 0.12), Math.min(0.5, Math.max(-0.5, (across - D / 2) / (D - 0.08)))));
    let z = z0 + across, yy = onTop;
    if (across > D) { const fall = across - D; z = z1 + 0.03 + fall * 0.08; yy = top + 0.018 - fall; }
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
    box(g, 0.006, high - 0.02, 0.05, x - w / 2 - 0.018, y + 0.01, z + sz * d * 0.3, M.iron);
  }
  box(g, 0.01, 0.1, 0.08, x - w / 2 - 0.02, y + high - 0.16, z, M.brass);
}

/** The stand at the bed's head: four legs, a shelf and its top (a curio's spot). */
function bedsideStand(g: Node, M: Mats): void {
  const { x, z, side, high } = HOME_LOFT.stand, y = LOFT.top, leg = side / 2 - 0.03;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.04, high - 0.03, 0.04, x + sx * leg, y, z + sz * leg, M.oak);
  box(g, side, 0.03, side, x, y + high - 0.03, z, M.oak);
  box(g, side - 0.04, 0.02, side - 0.04, x, y + 0.16, z, M.oak);
  // (a folded shirt on its shelf)
  box(g, 0.24, 0.05, 0.2, x, y + 0.18, z, beddingOf(M).ticking);
}

/** The nook under the loft, behind the stash's chest: a settle against the back wall with a wool cushion, a shelf of
 *  pewter over it, a rag rug on its floor. */
function nook(g: Node, M: Mats, hz: number): void {
  const x0 = 1.95, x1 = 3.35, mx = (x0 + x1) / 2, back = -hz;
  box(g, x1 - x0, 0.05, 0.42, mx, 0.4, back + 0.25, M.oak);
  box(g, x1 - x0, 0.42, 0.42, mx, 0, back + 0.25, M.panel);
  box(g, x1 - x0, 0.72, 0.05, mx, 0.45, back + 0.06, M.panel);
  for (const sx of [x0, x1]) box(g, 0.05, 0.62, 0.44, sx, 0.4, back + 0.25, M.oak);
  const cushion = new Mesh(shapes.roundedBox(x1 - x0 - 0.14, 0.07, 0.36, 2, 0.03), beddingOf(M).wool);
  cushion.position.set(mx, 0.485, back + 0.26);
  cushion.castShadow = cushion.receiveShadow = true;
  g.add(cushion);
  // (a shelf over it on two brackets, pewter on it)
  box(g, x1 - x0, 0.035, 0.2, mx, 1.5, back + 0.1, M.oak);
  for (const sx of [x0 + 0.2, x1 - 0.2]) box(g, 0.04, 0.18, 0.15, sx, 1.32, back + 0.08, M.timber);
  for (const [k, metal] of [[0, true], [1, false], [2, true]] as const) tankard(g, M, x0 + 0.35 + k * 0.35, 1.535, back + 0.1, metal);
  const floor = new Node();
  g.add(floor);
  rug(floor, M, mx, back + 0.95, 1.5, 0.8, ['#4a3a2a', '#a07a4a', '#3a4a3a'], 77);
}

/** The eaves' slope over the loft: rafters and boards from the back wall up to under the ceiling's beams, a board
 *  closing it to the ceiling there; in the ceiling's group (cut away with it from above), and cut away itself while the
 *  camera is over it (a side of the room's own, `eaves`). It's kept out of the room's wall: the boom met it, and on the
 *  loft facing the room the camera, its way back under the slope's 1.5 m of headroom, stood in the hero's head. */
function eaves(b: Build, high: number): void {
  const [hx, hz] = HOUSES.home.half, { low, out } = LOFT.eaves;
  const ceiling = b.g.getObjectByName('ceiling');
  if (!ceiling) throw new Error('the loft finds no ceiling in the room');
  const slope = new Node();
  slope.name = 'eaves';
  ceiling.add(slope);
  // (its top under the cross beams' undersides, `RIDGE_UNDER`'s neighbour 0.26 under the ceiling, a hair clear)
  const topY = high - 0.3, a = new Vec3(0, low, -hz), z1 = -hz + out, c = new Vec3(0, topY, z1);
  const along = c.clone().sub(a), len = along.length(), n = along.clone().normalize();
  // (its boards over the rafters: their underside the room sees, between)
  const boards = new Mesh(shapes.box(hx * 2, 0.04, len), b.M.panel);
  boards.position.copy(a).addScaledVector(along, 0.5).add(new Vec3(0, 0.07, 0));
  boards.quaternion.setFromUnitVectors(new Vec3(0, 0, 1), n);
  boards.castShadow = boards.receiveShadow = true;
  slope.add(boards);
  for (let x = -hx + 0.25; x < hx; x += 0.8) beam(slope, new Vec3(x, a.y, a.z), new Vec3(x, c.y, c.z), 0.08, 0.12, b.M.timber);
  // (a plate under it along the back wall, and the board closing it up to the ceiling's planks)
  box(slope, hx * 2, 0.12, 0.14, 0, low - 0.1, -hz + 0.07, b.M.timber);
  box(slope, hx * 2, high - topY - 0.09, 0.04, 0, topY + 0.09, z1 + 0.02, b.M.panel);
  b.sides.push({ group: slope, outside: (e) => e.z < z1 + 0.05 && e.y > eavesUnder(e.z) - 0.1 });
}

/** The eaves' slope's underside over z (m: from the back wall, `LOFT.eaves.low`, to its top under the ceiling's beams). */
export function eavesUnder(z: number): number {
  const [, hz] = HOUSES.home.half, { low, out } = LOFT.eaves, topY = HOUSES.home.high - 0.3;
  return low + Math.min(1, Math.max(0, (z + hz) / out)) * (topY - low);
}

/** The loft built into the room (its group `b.g`, `high` its ceiling's height): what it's made of, its keep-offs in
 *  the room's wall, the beds and spots up there and the nook under it. Returns the room's floor as relief. */
export function buildLoft(b: Build, high: number): Relief {
  const { g, M } = b, [hx, hz] = HOUSES.home.half, { top, front } = LOFT, { x0, x1, foot } = LOFT.stair;
  // --- its floor: boards on joists, a beam along its front and west edges on posts ---
  const deck = new Mesh(shapes.plane(hx - x0, hz + front).rotateX(-Math.PI / 2), M.floor);
  const uv = deck.geometry.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (hx - x0) * 0.5, uv.getY(k) * (hz + front) * 0.5);
  deck.position.set((x0 + hx) / 2, top, (front - hz) / 2);
  deck.receiveShadow = true;
  g.add(deck);
  const under = box(g, hx - x0, FLOOR.boards, hz + front, (x0 + hx) / 2, top - 0.01 - FLOOR.boards, (front - hz) / 2, M.panel);
  const [bd, bh] = FLOOR.beam, beamFoot = top - 0.012 - bh;
  const frontBeam = box(g, hx - x0 + 0.02, bh, bd, (x0 + hx) / 2, beamFoot, front + 0.02 - bd / 2, M.timber);
  const westBeam = box(g, bd, bh, hz + front - bd, x0 - 0.02 + bd / 2, beamFoot, (front - bd - hz) / 2, M.timber);
  for (let x = x0 + 0.4; x < hx - 0.2; x += FLOOR.joist[2]) {
    box(g, FLOOR.joist[0], FLOOR.joist[1], hz + front - bd, x, top - 0.01 - FLOOR.boards - FLOOR.joist[1], (front - bd - hz) / 2, M.timber);
  }
  // (its nosing along the front, a lip over the boards' edge)
  box(g, hx - x1, 0.045, 0.035, (x1 + hx) / 2, top - 0.04, front + 0.0375, M.oak);
  for (const x of POSTS) {
    box(g, FLOOR.post, beamFoot, FLOOR.post, x, 0, front - bd / 2 + 0.02, M.timber);
    // (a knee brace either side into the beam, but at the ends)
    if (x > x1 + 0.5 && x < hx - 0.3) {
      for (const s of [-1, 1]) {
        beam(g, new Vec3(x + s * 0.06, beamFoot - 0.42, front - bd / 2 + 0.02), new Vec3(x + s * 0.44, beamFoot + 0.02,
          front - bd / 2 + 0.02), 0.08, 0.08, M.timber);
      }
    }
  }
  // (under its west edge, boards from the floor to the beam: the space behind the stair shut in)
  box(g, 0.03, beamFoot, hz + front, x0 + 0.03, 0, (front - hz) / 2, M.panel);
  // the boom over the shoulder meets its floor from the room below (never under it)
  for (const part of [deck, under, frontBeam, westBeam]) b.wall.add(part, false);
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
  // (a newel at the foot of each rail, the rail along the cheek's top 0.85 over the treads' nosings to the loft's posts,
  // a baluster from each tread up to it)
  for (const x of [x0 + 0.025, x1 - 0.025]) {
    box(g, 0.1, 1.08, 0.1, x, 0, foot - 0.06, M.timber);
    drum(g, 0.04, 0.05, 0.06, x, 1.08, foot - 0.06, M.timber, 10);
    const railAt = (z: number): number => toTop(z) + 0.85;
    beam(g, new Vec3(x, railAt(foot - 0.06), foot - 0.06), new Vec3(x, railAt(front), front), RAIL.rail[0], RAIL.rail[1], M.oak);
    for (let k = 2; k <= LOFT.stair.steps; k++) {
      const z = foot - (k - 0.5) * RUN, from = toTop(z) + 0.08;
      box(g, RAIL.baluster, railAt(z) - from, RAIL.baluster, x, from, z, M.timber);
    }
  }
  // --- the railings round what's open: along its front from the stair's top to the east wall, along its west edge ---
  railing(g, M, x1, front, hx - 0.02, front);
  railing(g, M, x0 + 0.04, -hz + 0.02, x0 + 0.04, front);
  // --- what keeps a body off its edges (the floor drops at each): the stair's sides (the west's runs on along the
  // loft's west edge to the back wall) and the loft's front, east of the stair ---
  keepOff(b, x0, -hz, x0, foot);
  keepOff(b, x1, front, x1, foot);
  keepOff(b, x1, front, hx, front);
  // --- up there: the bed, the blanket chest at its foot, the stand at its head, a rag rug before it; and the bed's
  // circles, the chest's and the stand's (each blocks the nook's floor under it too, which nothing walks) ---
  bed(g, M);
  blanketChest(g, M);
  bedsideStand(g, M);
  const loftFloor = new Node();
  loftFloor.position.y = top;
  g.add(loftFloor);
  rug(loftFloor, M, (HOME_LOFT.bed.x0 + HOME_LOFT.bed.x1) / 2 - 0.1, HOME_LOFT.bed.z1 + 0.32, 1.7, 0.6,
    ['#3a2a40', '#c09858', '#6a2a1a'], 91);
  for (const x of [2.85, 3.45, 4.05]) b.obstacles.push({ x, z: -3.0, r: 0.5, h: top + 0.5 });
  b.obstacles.push({ x: HOME_LOFT.chest.x, z: HOME_LOFT.chest.z, r: 0.38, h: top + HOME_LOFT.chest.high });
  b.obstacles.push({ x: HOME_LOFT.stand.x, z: HOME_LOFT.stand.z, r: 0.28, h: top + HOME_LOFT.stand.high });
  // --- under it: the nook; two banners hung from the front beam over it, either side of the stash's chest ---
  nook(g, M, hz);
  const hung = new Node();
  hung.position.set(0, 0, front + 0.04);
  g.add(hung);
  const rng = mulberry(1077);
  banner(hung, M, -0.95, beamFoot - 0.02, [0.2, 0.3, 0.16], rng, 0.55);
  banner(hung, M, 2.25, beamFoot - 0.02, [0.36, 0.2, 0.08], rng, 0.55);
  // --- the eaves' slope over it all ---
  eaves(b, high);
  return loftRelief();
}

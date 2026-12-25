// The winding stair in the library's tower (libraryTower.ts): a stone post, a solid step of dressed stone a rise with a
// nosed oak tread worn on it, a landing of boards at its head, the closet boarded in under it, a rope up the wall on
// iron rings and a rail at the landing's edge. Every step and the landing run into the tower's walls, which are flat
// faces: cut to a circle, they left a dark gap along the wall, widest in its corners (#1795).
import { CatmullRom3, LitMaterial, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { pbrMaterialMaps, wood } from '../core/textures';
import { HOUSES } from '../data/houses';
import { LIBRARY_GALLERY } from '../data/houses/library';
import { mulberry } from '../util';
import { dressedStone, Mason, mortared, type Section } from './dressedStone';
import { beam, intoWall, keepOff, railing } from './homeLoft';
import { outlineOf } from './houseRoof';
import { LANDING, RISE, spot, STEP, T, TURN, wallAt, WINDING } from './libraryTowerPlan';
import { box, keepApart, type Build, type Mats } from './rooms';

const { top } = LIBRARY_GALLERY;
/** a body is kept off the post and the rail this high (m) */
const KEEPS = top + 0.95;
/** how far into the walls a step's end runs, a tread's thickness and its nose over the riser under it (m) */
const INTO = 0.03, TREAD = { thick: 0.05, nose: 0.03, round: 0.008 };
/** the landing's boards: how thick, and how thick with what they lie on (m) */
const BOARDS = { thick: 0.04, deep: 0.16 };

type Flat = [number, number];

/** The stretch of the stair from turn `a` to `c`, seen from above about the tower's middle: from inside the post out to
 *  the walls, round any corner of theirs between. */
function stretch(a: number, c: number): Flat[] {
  const at = (turn: number, out: number): Flat => [Math.cos(turn) * out, Math.sin(turn) * out];
  const inner = WINDING.post * 0.8, outline = [at(a, inner), at(a, wallAt(a) + INTO)];
  for (let corner = (Math.floor(a / STEP - 0.5) + 1.5) * STEP; corner < c; corner += STEP) outline.push(at(corner, wallAt(corner) + INTO));
  outline.push(at(c, wallAt(c) + INTO), at(c, inner));
  return outline;
}

/** `outline` stood from `y0` to `y1` about the tower's middle, its arrises rounded by `round`; the wood's grain along
 *  `grain` (rad, the way it runs seen from above), its own piece of it. */
function plate(g: Node, outline: readonly Flat[], y0: number, y1: number, material: LitMaterial, grain: number, rng: () => number, round = 0): Mesh {
  const geometry = shapes.extrude(outlineOf([...outline, outline[0]]), {
    depth: y1 - y0 - round * 2, bevelEnabled: round > 0, bevelThickness: round, bevelSize: round, bevelOffset: -round, bevelSegments: 1,
  }).translate(0, 0, round).rotateX(Math.PI / 2);
  const { position, normal, uv } = geometry.attributes, [c, s] = [Math.cos(grain), Math.sin(grain)], [u, v] = [rng() * 3, rng() * 3];
  for (let k = 0; k < uv.count; k++) {
    const [x, y, z] = [position.getX(k), position.getY(k), position.getZ(k)], along = x * c + z * s, across = -x * s + z * c;
    uv.setXY(k, (Math.abs(normal.getY(k)) > 0.5 ? across : y) * 0.5 + u, along * 0.5 + v);
  }
  const mesh = new Mesh(geometry, material);
  mesh.position.set(T.x, y1, T.z);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** The oak the stair and its closet are made of: the rooms' wood cut finer (three tiles where a beam has one: on a tread
 *  the beams' grain read as corrugated), worn smoother. */
function stairWood(color: number, name: string): LitMaterial {
  return new LitMaterial({ ...pbrMaterialMaps(wood(), 3, 0.5), color, name });
}

/** The stair's steps: each a wedge of dressed stone from the post into the wall, its foot a hand under the step before
 *  it, an oak tread on it. */
function steps(g: Node, M: Mats, oak: LitMaterial): void {
  const mason = new Mason(5150, [0.66, 0.86]), rng = mulberry(611);
  for (let k = 0; k < WINDING.steps; k++) {
    const a = WINDING.from + k * TURN, y = (k + 1) * RISE, foot = Math.max(0, y - RISE - 0.16), head = y - TREAD.thick;
    // (the last of them ends where the landing begins, their tops in one)
    const last = k === WINDING.steps - 1, on = last ? -0.003 : 0.03;
    mason.solid(stretch(a, a + TURN + (last ? -0.004 : 0.05)).map(([x, z]) => [T.x + x, T.z + z]), foot, head);
    // (its nose out over the riser, evenly along it)
    const way = a + TURN / 2, nosed = stretch(a, a + TURN + on).map(([x, z], i, all): Flat =>
      (i < 2 ? [x + Math.sin(a) * TREAD.nose, z - Math.cos(a) * TREAD.nose] : all[i]));
    plate(g, nosed, head, y, oak, way, rng, TREAD.round);
  }
  mason.lay(g, dressedStone(M));
}

/** The landing: the gallery's floorboards run on in to the last step, over a floor of timber. */
function landing(g: Node, M: Mats): void {
  // (its end a hair within the way out's stone, cut at the same corner)
  const outline = stretch(WINDING.to, LANDING - 0.003), rng = mulberry(77), [hx, hz] = HOUSES.library.half;
  // (short of the way out's stones, whose foot it lay in one plane with)
  plate(g, outline, top - BOARDS.deep + 0.004, top - BOARDS.thick, M.timber, 0, rng);
  const boards = plate(g, outline, top - BOARDS.thick + 0.001, top, M.floor, 0, rng), { position, uv } = mortared(boards.geometry, 1).attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (position.getX(k) + T.x + hx) * 0.5, -(position.getZ(k) + T.z + hz) * 0.5);
}

/** The closet under the landing boarded in from the post to the tower's corner: planks between a post at each end, two
 *  ledges across them, a rail under the landing. */
function closet(g: Node, planked: LitMaterial, framed: LitMaterial): void {
  const end = LANDING, long = wallAt(end) - WINDING.post, boards = new Node(), high = top - BOARDS.deep;
  const middle = spot(end, WINDING.post + long / 2);
  boards.position.set(middle.x, 0, middle.z);
  boards.rotation.y = -end;
  g.add(boards);
  // (each end run into the stone it meets, no light between)
  const planks = 9, from = -long / 2 - 0.02, wide = (long + 0.06) / planks;
  for (let k = 0; k < planks; k++) {
    const x = from + (k + 0.5) * wide;
    box(boards, wide - 0.0005, high - 0.006, 0.034, x, 0, 0, planked);
    // (each plank's face a little narrower and proud of it: the joint a groove in shadow, as the doors' are)
    box(boards, wide - 0.012, high - 0.01, 0.052 + (k % 3) * 0.003, x, 0.002, 0, planked);
  }
  for (const y of [0.32, high * 0.52]) box(boards, long, 0.13, 0.092, 0, y, 0, framed);
  box(boards, long + 0.02, 0.12, 0.11, 0, high - 0.121, 0, framed);
  box(boards, long + 0.02, 0.1, 0.1, 0, 0, 0, framed);
  for (const x of [-long / 2 + 0.03, long / 2 - 0.03]) box(boards, 0.09, high - 0.004, 0.12, x, 0.002, 0, framed);
}

/** The rope up the wall: one line from ring to ring on its way up, each ring's staple into the stone behind it. */
function rope(g: Node, M: Mats): void {
  // (as near the wall at its corners as along its faces: on a circle it hung 35 cm off each corner, and was walked through)
  const { from, steps: count } = WINDING, reach = (turn: number): number => wallAt(turn) - 0.12, points: Vec3[] = [];
  for (let k = 0; k <= count; k++) {
    // (level at the landing, its last step's rise eased out)
    const turn = from + (k + 0.4) * TURN, y = Math.min((k + 0.9) * RISE, top + RISE * 0.1) + 0.93;
    points.push(spot(turn, reach(turn), y));
  }
  // (hemp: the wood's grain laid aslant round it, as its strands are)
  const twisted = shapes.tube(new CatmullRom3(points), count * 4, 0.019, 7), { uv } = twisted.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getY(k) * 0.16 + uv.getX(k) * 9, uv.getX(k) * 2.2);
  const line = new Mesh(twisted, new LitMaterial({ ...pbrMaterialMaps(wood(), 1, 0.9), color: 0xc0a06a, name: 'library stair rope' }));
  line.castShadow = true;
  g.add(line);
  points.forEach((p, k) => {
    if (k % 3 !== 0) return;
    const turn = from + (k + 0.4) * TURN;
    beam(g, spot(turn, reach(turn) + 0.02, p.y), spot(turn, wallAt(turn) + 0.01, p.y), 0.02, 0.02, M.iron);
    const ring = new Mesh(shapes.torus(0.028, 0.007, 6, 14), M.iron);
    ring.position.copy(p);
    // (round the rope, across its way up)
    ring.rotation.y = -turn;
    g.add(ring);
    const plate = spot(turn, wallAt(turn) - 0.006, p.y - 0.05), rose = box(g, 0.075, 0.1, 0.014, plate.x, plate.y, plate.z, M.iron);
    rose.rotation.y = Math.PI / 2 - Math.round(turn / STEP) * STEP;
  });
}

/** The stair built into the tower, its rail, and what a body is kept off by round it. */
export function windingStair(b: Build, g: Node): void {
  const { M } = b, { post } = WINDING;
  const oak = stairWood(0x8a6440, 'library stair oak'), framed = stairWood(0x54392a, 'library stair timber');
  // (its post laid in drums, its moulded foot)
  const round: Section = Array.from({ length: 20 }, (_, k) => [Math.cos((k / 20) * Math.PI * 2) * post, Math.sin((k / 20) * Math.PI * 2) * post]);
  const drums = new Mason(21, [0.72, 0.9]), core = new Mason(22, [0.2, 0.2]);
  // (a dark core a hair within its joints: the lantern on it shone out of them on its far side, and deeper in, the
  // edges they left lay in the candles' light as a bright ring round a post in shade)
  core.block(round.map(([x, z]): [number, number] => [x * 0.996, z * 0.996]), [(x, z) => [T.x + x, 0, T.z + z], (x, z) => [T.x + x, T.high - 0.03, T.z + z]], true);
  core.lay(g, dressedStone(M));
  drums.run(round, 0, T.high, 0.62, (y) => (x, z) => [T.x + x, y, T.z + z], true);
  drums.lay(g, dressedStone(M));
  const foot: Section = [[0, -0.02], [0, 0.1], [0.09, 0.1], [0.12, 0.07], [0.16, 0.03], [0.16, -0.02]], base = new Mason(20);
  base.ring(foot, T.x, T.z, post, 6);
  base.lay(g, dressedStone(M));
  steps(g, M, oak);
  landing(g, M);
  closet(g, stairWood(0x6e4a2e, 'library stair panel'), framed);
  rope(g, M);
  const inner = spot(LANDING, post), outer = spot(LANDING, wallAt(LANDING));
  const rails = new Node();
  rails.name = 'library stair rails';
  g.add(rails);
  railing(rails, M, inner.x, inner.z, outer.x, outer.z, top);
  keepApart(rails, true);
  rails.traverse((part) => { part.userData.noBake = true; });
  keepOff(b, inner.x, inner.z, outer.x, outer.z, 'keep', undefined, undefined, KEEPS);
  // (from the closed side of the closet a body is kept off too: the landing's underside comes low there)
  const tall = new Mesh(shapes.cylinder(post + 0.02, post + 0.02, KEEPS, 12), M.panel);
  tall.position.set(T.x, KEEPS / 2, T.z);
  intoWall(b, tall, 'keep');
}

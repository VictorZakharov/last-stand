// Glimpses off the cart road: a croft in use, a wayhouse left to the
// bracken, a split ash and a boulder garden. All four can be approached.
import { seeThrough } from '../core/seeThrough';
import { brokenBay, CROFT, HALT, HALT_BENCH, PORCH, SCREE, SNAG, STUMP, type RoadSite } from '../data/wagonStops';
import { DoubleSide, LitMaterial, type Node, PointLight, Vec3 } from '../engine/api/index.ts';
import { cylinder, sphere, torus } from '../engine/api/shapes/index.ts';
import { mulberry } from '../util';
import { bloomClump } from './castle/blooms';
import { Laid, newOutline, sawnOut } from './castle/eased';
import { board, framed } from './castle/joinery';
import { drum, pole } from './castle/kit';
import { block, put } from './castle/wallwork';
import { boulderGeo } from './rockGeo';
import { roadLight } from './wagonGates';
import type { RoadMats } from './wagonRoad';

type Paint = RoadMats & { sage: LitMaterial; cut: LitMaterial; wild: LitMaterial };
const v = (x: number, y: number, z: number) => new Vec3(x, y, z);
const sides = [-1, 1];

function site(parent: Node, { x, z, s }: RoadSite, name: string) {
  const group = framed(parent, x, 0, z, s * Math.PI / 2);
  group.name = name;
  group.userData.mergeApart = true;
  return group;
}

/** Front and back gables, including the oak frame and the pair of braces. */
function gable(group: Node, m: Paint) {
  const wall = new Laid(), out = v(0, 0, 1);
  wall.triangle(wall.corner(v(-3, 2.67, 0), out, 0, 0), wall.corner(v(3, 2.67, 0), out, 3, 0),
    wall.corner(v(0, 4.58, 0), out, 1.5, 1), out);
  put(group, wall.geometry(), m.plaster, 0, 0, 0);
  block(group, 0.19, 1.86, 0.16, 0, 2.69, 0.022, m.timber);
  for (const s of sides) {
    const rake = block(group, 4, 0.16, 0.19, s * 1.61, 3.49, 0.414, m.timber);
    rake.rotation.z = -s * 0.565;
    pole(group, v(s * 0.03, 3.7, 0.034), v(s * 1.46, 2.69, 0.034), 0.083, m.timber, 4);
    block(group, 0.1, 0.77, 0.14, s * 1.72, 2.68, 0.02, m.timber);
    block(group, 0.14, 0.21, 0.56, s * 2.9, 2.61, 0.195, m.timber);
  }
}

function windowFrame(group: Node, m: Paint, x: number, z: number, yaw: number) {
  const frame = framed(group, x, 0, z, yaw);
  const spill = new PointLight(0xffac57, 1.35, 2.8, 2);
  spill.position.set(0, 1.54, 0.4);
  frame.add(spill);
  block(frame, 0.94, 1.1, 0.057, 0, 0.99, 0.032, m.iron);
  for (const s of sides) {
    for (let i = 0; i < 3; i++) block(frame, 0.356, 0.29, 0.06, 0.202 * s, 1.06 + i * 0.337, 0.04, m.lamp);
    block(frame, 0.075, 1.17, 0.14, s * 0.463, 0.959, 0.053, m.timber);
    const shutter = framed(frame, s * 0.508, 0, 0.046, -s * 0.28);
    for (let i = 0; i < 4; i++) block(shutter, 0.102, 1.05, 0.051, s * (0.063 + 0.108 * i), 1.02, 0, m.sage);
    for (const y of [1.14, 1.89]) block(shutter, 0.41, 0.051, 0.043, s * 0.215, y, 0.038, m.iron);
  }
  block(frame, 1.15, 0.122, 0.244, 0, 0.89, 0.086, m.trim);
  block(frame, 1.11, 0.126, 0.19, 0, 2.07, 0.069, m.timber);
}

/** A lean-to over the doorway, with lapped courses and braces taking its weight. */
function porch(group: Node, m: Paint) {
  const { post, front, high } = PORCH;
  for (const s of sides) {
    const x = post * s;
    board(group, 0.27, 0.27, 0.27, x, -0.03, front, m.stone);
    board(group, 0.17, high - 0.21, 0.17, x, 0.22, front, m.timber);
    for (const y of [0.24, high - 0.13]) board(group, 0.224, 0.085, 0.224, x, y, front, m.cut);
    for (const y of [0.46, 1.62]) board(group, 0.19, 0.046, 0.19, x, y, front, m.iron);
    pole(group, v(x, 1.83, front), v(x - s * 0.54, high, front), 0.075, m.timber, 4);
    pole(group, v(x, 1.84, front), v(x, high + 0.27, front - 0.72), 0.077, m.timber, 4);
  }
  board(group, 3.36, 0.15, 0.21, 0, high - 0.04, front, m.timber);
  const rafters = framed(group, 0, high + 0.13, front);
  rafters.rotation.x = 0.36;
  for (const x of [-post, -0.72, 0, 0.72, post]) board(rafters, 0.108, 0.13, 1.89, x, -0.058, -0.51, m.timber);
  board(rafters, 3.46, 0.067, 1.89, 0, 0.069, -0.51, m.timber);
  for (let i = 0; i < 6; i++) {
    const slate = board(rafters, 3.54, 0.059, 0.369, 0, 0.136, 0.335 - i * 0.318, m.roof);
    slate.rotation.x = 0.095;
  }
  board(rafters, 3.57, 0.103, 0.077, 0, 0.035, 0.449, m.cut);
  // The lantern hangs from the central rafter well clear of the door.
  roadLight(group, m, 0, 2.065, 2.68, 'cast');
}

function windowBox(group: Node, m: Paint, x: number) {
  const box = framed(group, x, 0.705, 2.378);
  for (const s of sides) {
    board(box, 0.063, 0.28, 0.34, s * 0.604, -0.031, 0, m.timber);
    board(box, 1.18, 0.24, 0.042, 0, -0.009, s * 0.145, m.cut);
    pole(box, v(s * 0.41, -0.23, -0.22), v(s * 0.41, -0.014, 0.12), 0.043, m.iron, 5);
    board(box, 0.052, 0.235, 0.043, s * 0.412, -0.007, 0.167, m.iron);
  }
  board(box, 1.158, 0.21, 0.26, 0, -0.023, 0, m.timber);
  for (let i = -2; i <= 2; i++) {
    const dye = { foot: 0xb1472d, lip: i % 2 ? 0xff9952 : 0xffe29e, heart: 0x8f4624 };
    const bloom = put(box, bloomClump('marigold', dye, 82 + i, true), m.wild, i * 0.227, 0.171, 0.04, i);
    bloom.scale.setScalar(0.54 + i * i * 0.02);
    bloom.castShadow = false;
  }
}

function choppingBlock(group: Node, m: Paint, bark: LitMaterial) {
  const { u, v: out, r } = STUMP;
  const stump = framed(group, u, 0, out);
  drum(stump, r - 0.05, r, 0.54, 0, -0.036, 0, bark, 13);
  drum(stump, r - 0.084, r - 0.084, 0.017, 0, 0.49, 0, m.cut, 13);
  // Set the edge into the wood, the haft tipped clear of the window box.
  const head = newOutline();
  head.moveTo(-0.045, 0.015);
  head.quadraticCurveTo(-0.04, -0.063, -0.092, -0.152);
  head.quadraticCurveTo(0.012, -0.202, 0.132, -0.127);
  head.lineTo(0.037, 0.038);
  const axe = framed(stump, 0, 0.632, 0);
  put(axe, sawnOut(head, 0.034, 5), m.iron, 0, 0, 0);
  board(axe, 0.106, 0.124, 0.073, 0, -0.032, 0, m.iron);
  pole(axe, v(0.074, -0.012, 0), v(-0.627, 0.444, 0), 0.024, m.cut, 9);
  pole(axe, v(-0.452, 0.33, 0), v(-0.628, 0.445, 0), 0.032, m.timber, 9);
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4, d = 0.405 + 0.125 * Math.sin(i * 5) ** 2;
    board(stump, 0.088, 0.012, 0.038, d * Math.cos(a), -0.003, d * Math.sin(a), m.cut).rotation.y = a;
  }
}

function gardenBed(group: Node, m: Paint) {
  const bed = framed(group, 2.835, 0, 3.495);
  for (const side of sides) {
    board(bed, 1.676, 0.229, 0.062, 0, -0.021, side * 0.49, m.timber);
    board(bed, 0.062, 0.232, 0.982, side * 0.79, -0.018, 0, m.timber);
  }
  board(bed, 1.54, 0.19, 0.934, 0, -0.014, 0, m.timber);
  const rng = mulberry(8277);
  for (let i = 0; i < 15; i++) {
    const x = 0.299 * ((i % 5) - 2), z = 0.298 * (Math.floor(i / 5) - 1);
    const near = i > 9;
    const dye = near ? { foot: 0x644e8a, lip: 0xb7a5ef, heart: 0 } : { foot: 0xe56926, lip: 0xfabb5a, heart: 0xc28619 };
    const herbs = bloomClump(near ? 'lavender' : 'marigold', dye, 550 + i, true);
    const plant = put(bed, herbs, m.wild, x, 0.17, z, i);
    plant.scale.set(1, 0.89 + 0.48 * rng(), 1);
    plant.castShadow = false;
  }
}

function croft(group: Node, m: Paint, bark: LitMaterial) {
  block(group, 6, 2.56, 4.2, 0, 0.16, 0, m.plaster);
  block(group, 6.16, 0.57, 4.35, 0, -0.16, 0, m.stone);
  block(group, 6.19, 0.13, 4.38, 0, 0.408, 0, m.trim);
  block(group, 6.21, 0.19, 4.4, 0, 2.541, 0, m.timber);
  for (const s of sides) {
    gable(framed(group, 0, 0, s * 2.102, s < 0 ? Math.PI : 0), m);
    for (const u of [-2.94, -0.82, 0.82, 2.94]) block(group, 0.162, 2.22, 0.14, u, 0.42, s * 2.125, m.timber);
    const slope = framed(group, s * 1.697, 3.535, 0);
    slope.rotation.z = -s * 0.565;
    board(slope, 4.13, 0.122, 5.02, 0, -0.095, 0, m.timber);
    for (let course = 0; course < 11; course++) {
      const slate = board(slope, 0.413, 0.071, 5.08, s * (1.9 - course * 0.38), 0.022, 0, m.roof);
      slate.rotation.z = s * 0.099;
    }
    block(group, 0.146, 0.185, 5.11, s * 3.38, 2.26, 0, m.timber);
    windowFrame(group, m, s * 1.88, 2.1, 0);
    windowBox(group, m, s * 1.88);
    windowFrame(group, m, s * 3, 0, s * Math.PI / 2);
    for (const i of sides) block(group, 0.14, 2.12, 0.142, s * 3, 0.5, i * 1.26, m.timber);
    // No break in the fence where its rails meet the corner post.
    for (const x of [1.96, 2.91, 3.86]) block(group, 0.137, 1.05, 0.137, s * x, -0.05, 4.53, m.timber);
    block(group, 0.137, 1.02, 0.137, s * 3.86, -0.05, 2.77, m.timber);
    for (const y of [0.29, 0.71]) {
      block(group, 1.91, 0.13, 0.08, s * 2.91, y, 4.46, m.timber);
      block(group, 0.08, 0.13, 1.78, s * 3.786, y, 3.65, m.timber);
    }
  }
  block(group, 0.32, 0.18, 5.18, 0, 4.506, 0, m.trim);
  block(group, 0.64, 2.38, 0.66, 1.92, 2.95, -1.13, m.stone);
  for (const y of [4.91, 5.21]) block(group, 0.78, 0.125, 0.77, 1.92, y, -1.13, m.trim);
  // An open stone flue like the cottages in Wardenhollow.
  const mortar = cylinder(0.336, 0.482, 0.096, 4).rotateY(Math.PI / 4);
  put(group, mortar, m.trim, 1.92, 5.38, -1.13).castShadow = false;
  board(group, 0.36, 0.014, 0.36, 1.92, 5.419, -1.13, m.iron).castShadow = false;

  porch(group, m);
  choppingBlock(group, m, bark);
  gardenBed(group, m);
  // A glazed loft light sits in the oak gable, proud of the king post.
  const loft = framed(group, 0, 3.604, 2.247);
  put(loft, cylinder(0.35, 0.35, 0.141, 16).rotateX(Math.PI / 2), m.timber, 0, 0, 0);
  put(loft, cylinder(0.263, 0.263, 0.034, 16).rotateX(Math.PI / 2), m.lamp, 0, 0, 0.067);
  put(loft, torus(0.284, 0.028, 6, 16), m.cut, 0, 0, 0.081);
  for (const s of sides) pole(loft, v(-0.207, s * 0.207, 0.092), v(0.207, -s * 0.207, 0.092), 0.022, m.iron);

  // A ledged door on iron straps, with its latch on the free edge.
  block(group, 1.52, 2.26, 0.144, 0, 0, 2.179, m.timber);
  for (let i = -3; i <= 3; i++) block(group, 0.172, 2.08, 0.041, 0.178 * i, 0.034, 2.27, m.sage);
  for (const y of [0.31, 1.74]) {
    block(group, 0.69, 0.072, 0.026, -0.354, y, 2.295, m.iron);
    for (const x of [-0.562, -0.082]) put(group, sphere(0.023, 6, 4), m.bronze, x, y + 0.036, 2.307);
  }
  block(group, 0.105, 0.214, 0.042, 0.45, 0.93, 2.3, m.iron);
  put(group, torus(0.057, 0.012, 5, 12), m.bronze, 0.45, 1, 2.338);
  put(group, sphere(0.037, 7, 5), m.bronze, 0.45, 1.058, 2.322);
  block(group, 1.8, 0.11, 0.38, 0, 2.226, 2.245, m.timber);
  // Stacked billets in a rack, bark around the freshly sawn ends.
  for (const s of sides) block(group, 0.71, 0.86, 0.098, -3.4, -0.02, -0.29 + s * 1.19, m.timber);
  for (let row = 0; row < 4; row++) for (let i = 0; i < 9 - row; i++) {
    const z = -0.29 + (i - 4 + row * 0.5) * 0.247, y = 0.126 + row * 0.213;
    put(group, cylinder(0.125, 0.125, 0.76, 9).rotateZ(Math.PI / 2), m.timber, -3.4, y, z);
    put(group, cylinder(0.101, 0.101, 0.012, 9).rotateZ(Math.PI / 2), m.cut, -3.78, y, z);
  }
}

/** Walk in from the missing front to the cold fireplace. One bay's
 * rafters still sit on the corner post; the rest have fallen away. */
function abandoned(group: Node, m: Paint) {
  const { stones, boards, rng } = brokenBay();
  let stone = 0;
  for (let i = -5; i <= 5; i++) {
    const { rough, turn } = stones[stone++];
    const h = 1.22 + 1.38 * Math.max(0, (i + 5) / 10) + 0.41 * rough;
    block(group, 0.52, h, 0.422, i * 0.51, -0.053, -1.81, m.stone);
    block(group, 0.47, 0.179, 0.4, i * 0.51, h - 0.094, -1.81, m.crag, turn);
  }
  for (const s of sides) for (let i = 0; i < 7; i++) {
    const { rough, turn } = stones[stone++];
    const h = 0.48 + 0.83 * rough + s * 0.24;
    block(group, 0.42, h, 0.508, s * 2.65, -0.041, -1.37 + i * 0.498, m.stone);
    block(group, 0.39, 0.17, 0.44, s * 2.65, h - 0.09, -1.37 + i * 0.498, m.crag, turn);
  }
  for (const s of sides) block(group, 0.317, 1.06, 0.754, s * 0.72, -0.05, -1.32, m.crag);
  block(group, 1.12, 0.98, 0.15, 0, 0, -1.54, m.iron);
  block(group, 1.93, 0.24, 0.94, 0, 0.97, -1.286, m.trim);
  block(group, 1.49, 1.62, 0.72, 0, 1.206, -1.544, m.stone);
  block(group, 0.96, 1.08, 0.69, -0.08, 2.81, -1.56, m.stone);
  block(group, 0.49, 0.17, 0.66, 0.091, 3.84, -1.56, m.crag, 0.18);
  for (const end of [-1.81, 1.78]) {
    block(group, 0.212, 2.71, 0.197, 2.64, -0.02, end, m.timber);
    pole(group, v(2.64, 2.48, end), v(0.45, 3.4, end), 0.145, m.timber, 4);
    pole(group, v(2.64, 1.96, end), v(1.75, 2.88, end), 0.132, m.timber, 4);
  }
  block(group, 0.213, 0.23, 3.96, 2.64, 2.48, 0, m.timber);
  block(group, 0.18, 0.19, 3.87, 1.97, 2.635, 0, m.timber);
  for (const { length, width, thick, pitch, u, v, base } of boards) {
    block(group, length, thick, width, u, base, v, m.timber).rotation.z = -pitch;
  }
  for (const z of [-0.8, 0.94]) block(group, 0.51, 0.43, 0.114, HALT_BENCH, -0.015, z, m.timber);
  block(group, 0.56, 0.095, 2.24, HALT_BENCH, 0.41, 0.05, m.timber);
  for (let i = 0; i < 11; i++) {
    const r = 0.085 + rng() * 0.145;
    const z = -1.21 + rng() * 2.84;
    put(group, boulderGeo(82 + i, r, 0), m.crag, -2.21 + rng() * 0.19, r * 0.2, z);
    const dye = { foot: 0x946a49, lip: 0xfff5cd, heart: 0xedaa2c };
    put(group, bloomClump('daisy', dye, i, true), m.wild, -1.82 - rng() * 0.31, -0.02, z + 0.13, i);
  }
  for (let i = 0; i < 5; i++) {
    const z = -1.01 - 0.079 * i;
    pole(group, v(-0.407 + 0.02 * i, 0.059, z), v(0.413, 0.048, z - 0.073), 0.056, m.iron);
  }
}

function splitAsh(snag: Node, m: Paint, bark: LitMaterial) {
  const rng = mulberry(883);
  const stem = cylinder(0.34, 0.65, 3.03, 14, 3);
  const p = stem.attributes.position;
  // All copies of an end vertex, including the end grain and the bark
  // seam, have to split on the same irregular line.
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
    const a = Math.atan2(x, z), bend = 0.075 * Math.sin(y * 2.7);
    const split = y > 1.4 && Math.hypot(x, z) > 0.1 ? 0.24 * Math.sin(a * 5) + x : 0;
    p.setXYZ(k, x + bend, y + split, z);
  }
  stem.computeVertexNormals();
  put(snag, stem, bark, 1.32, 1.395, 0);
  for (let i = 0; i < 7; i++) {
    const a = 2 * Math.PI * rng(), x = Math.sin(a) * 0.176;
    const splinter = drum(snag, 0.012, 0.082, 0.61 + 0.53 * rng(), 1.32 + x, 2.47, Math.cos(a) * 0.2, m.cut, 4);
    splinter.rotation.z = -x;
    pole(snag, v(1.32 + Math.sin(a) * 0.411, 0.54, Math.cos(a) * 0.411),
      v(1.32 + Math.sin(a) * 0.91, -0.111, Math.cos(a) * 0.91), 0.137, bark);
  }
  pole(snag, v(1.32, 2.1, 0), v(1.96, 2.76, -0.21), 0.166, bark);
  pole(snag, v(1.91, 2.7, -0.21), v(2.36, 2.84, -0.29), 0.097, bark);
  pole(snag, v(-2.63, 0.31, 0), v(0.92, 0.4, 0), 0.364, bark, 11);
  put(snag, cylinder(0.293, 0.293, 0.044, 10).rotateZ(Math.PI / 2), m.cut, -2.65, 0.311, 0);
  for (let i = 0; i < 8; i++) {
    const r = 0.071 + rng() * 0.087, y = 0.72 + 0.123 * i;
    const fungus = put(snag, sphere(r, 8, 5), m.cut, 1.32 + 0.18 * Math.sin(i), y, 0.57 - 0.1 * y);
    fungus.scale.y = 0.38;
  }
}

export function wagonStops(parent: Node, mats: RoadMats, bark = mats.timber) {
  const sage = new LitMaterial({ color: 0x405941, roughness: 0.92 });
  const cut = new LitMaterial({ color: 0xbb8651, roughness: 0.85 });
  const wild = new LitMaterial({ vertexColors: true, side: DoubleSide, roughness: 1 });
  for (const mat of [sage, cut, wild]) seeThrough(mat, 'prop');
  const m = { ...mats, sage, cut, wild };
  croft(site(parent, CROFT, 'Woodcutter’s croft'), m, bark);
  abandoned(site(parent, HALT, 'Abandoned road shelter'), m);
  splitAsh(site(parent, SNAG, 'Split ash'), m, bark);
  const glen = site(parent, SCREE, 'Blue irises in the scree');
  for (const [u, d, r] of [[0, -0.24, 1.16], [-1.41, 0.15, 0.69], [1.34, 0.18, 0.57]]) {
    const rock = put(glen, boulderGeo(Math.round(r * 95), r, 2), m.crag, u, r * 0.22, d);
    if (u === 0) rock.scale.y = 1.36;
  }
  for (let k = 0; k < 9; k++) {
    const dye = { foot: 0x34487c, lip: 0xacbbee, heart: 0xffb022 };
    const plant = bloomClump('iris', dye, 21 + k, true);
    put(glen, plant, m.wild, 0.46 * k - 1.85, -0.019, 1.09 + 0.23 * Math.sin(k * 2.4), k);
  }
}

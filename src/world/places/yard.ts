// The training yard's dressing (its layout data/yardDressing.ts, its painted sheet world/yardPicture.ts; from Kenneth:
// "lets update the training grounds, add some more details around, be creative"): a place heroes really train in. The
// archers' two straw targets; the warriors' quintain and a hacked pell with an axe left in it; a mending table, a water
// barrel, a barrel of wooden weapons and a tally board of who hit what; straw bales, the classes' flags in the wind and
// their spare shields. The middle is left bare, and nothing here but what stands along the fence is met by a body. (A
// burnt standing stone, a ring of stones to spar in and a table of nine things went after his play: "a bit overwhelming".)
//
// One group merged among itself (`mergeApart`): three materials, so a handful of draws, culled with the yard. Every part's
// colour is its vertices'. Only what's large casts a shadow.
import {
  Attribute, Color, DoubleSide, Geometry, LitMaterial, Material, Mesh, Node, Outline, Vec2, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { YARD, yardToWorld } from '../../data/village';
import { YARD_DRESSING as PLAN, type YardPiece } from '../../data/yardDressing';
import { valueNoise3 } from '../../core/patterns';
import { seeThrough } from '../../core/seeThrough';
import { pbrMaterialMaps, wood } from '../../core/textures';
import { rustLook } from '../../engine/custom';
import { flagLook } from '../../engine/looks/flag';
import { mulberry, TAU } from '../../util';
import { boxWithUV } from '../props';
import type { PlaceKit } from '../placeKit';
import type { WallUse } from '../wall';
import { keepFenceWood } from '../yardFence';
import { BOARDS, FLAGS_AT, inCell, yardPicture } from '../yardPicture';

/** The dressing's group's name: `lab yardlook` counts it and takes it out by it. */
export const DRESSING = 'yard dressing';

/** how wide the cells its still parts are merged in (m), each drawn only where it's in the view, and the fewest
 *  triangles worth a cell's draw: every cell drawn apart, the yard was 31 draws for 5 */
const DRESSING_CELL = { size: 9, least: 1500 };

const OAK = 0xd8b488, PALE = 0xf6dcb0, DARK_OAK = 0x94704e, FRESH = 0xc09a64;
/** peeled ash, on the sheet's cloth: the wooden weapons, lost against a table of the fence's dark oak */
const ASH = 0xc4a070;
const IRON = 0x34322f, ROPE = 0xb09468, STRAW = 0xdccba2, LINEN = 0xd8ceb8, LEATHER = 0x5e3820;
/** the classes' cloth, brighter than their hall banners' as it hangs in the open */
const CLASS_CLOTH = { ranger: 0x5f8a34, mage: 0x3a78b4, warrior: 0xb03428 } as const;

/** the flags: how high their cloths hang from and how long they are (m) */
const FLAG = { top: 3.29, long: 1.45, wide: 0.58 };

interface Looks { wood: Material; painted: Material; flag: Material }

function looks(): Looks {
  const map = yardPicture();
  return {
    wood: seeThrough(new LitMaterial({ ...pbrMaterialMaps(wood(), 1, 1), vertexColors: true }), 'prop'),
    painted: seeThrough(new LitMaterial({ map, vertexColors: true, roughness: 0.92 }), 'prop'),
    flag: rustLook(seeThrough(new LitMaterial({ map, vertexColors: true, roughness: 0.9, side: DoubleSide }), 'prop'), flagLook({ ...FLAGS_AT, long: FLAG.long, wide: FLAG.wide })),
  };
}

/** What a builder below works with: its materials, its own numbers, and what bodies and arrows meet. */
interface Yard {
  look: Looks;
  rng: () => number;
  /** the group, in the yard's frame */
  root: Node;
  /** a box bodies and arrows meet, unseen; `stone`: arrows glance off it, else they stick */
  solid(on: Node, size: [number, number, number], at: [number, number, number], stone: boolean): void;
  /** a shape of `on`'s, unseen: a body and an arrow meet it (`wall`), or a body alone (`keep`) */
  block(on: Node, shape: Geometry, use: WallUse): void;
  /** a post's circle at (x, z) of the yard, `h` m high; what an arrow, and a bow's aim, meet there is what `of` draws */
  post(x: number, z: number, r: number, h: number, of: Node): void;
}

type At = [number, number, number];

/** A part of `on`, its vertices tinted `colour` (each a little its own shade), at `at`, turned by `turn`. */
function part(on: Node, g: Geometry, look: Material, colour: number, at: At = [0, 0, 0], turn: At = [0, 0, 0], casts = false): Mesh {
  const flat = g.index ? g.toNonIndexed() : g;
  if (!flat.attributes.color) {
    const tint = new Color(colour), p = flat.attributes.position, out = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const by = 0.8 + 0.4 * valueNoise3(p.getX(i) * 5 + at[0], p.getY(i) * 5 + at[1], p.getZ(i) * 5 + at[2], 61);
      out.set([tint.r * by, tint.g * by, tint.b * by], i * 3);
    }
    flat.setAttribute('color', new Attribute(out, 3));
  }
  const mesh = new Mesh(flat, look);
  mesh.position.set(...at);
  mesh.rotation.set(...turn);
  mesh.castShadow = casts;
  mesh.receiveShadow = true;
  on.add(mesh);
  return mesh;
}

/** A sawn timber (w, h, d), its middle at `at`. */
const timber = (y: Yard, on: Node, [w, h, d]: At, at: At, turn: At = [0, 0, 0], colour = OAK, casts = false): Mesh =>
  part(on, boxWithUV(w, h, d, 0.85, true), y.look.wood, colour, at, turn, casts);

/** A round pole standing on the origin, `r0` at its top, its grain along it. */
function pole(r0: number, r1: number, long: number, sides = 8): Geometry {
  const g = shapes.cylinder(r0, r1, long, sides).translate(0, long / 2, 0), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r1 * TAU * 0.85, uv.getY(i) * long * 0.85);
  return g;
}

/** plain colour, on the sheet's cloth */
const plain = (g: Geometry): Geometry => inCell(g, 'cloth');

/** A piece's own node at its place, its face to +z of it. */
function station(y: Yard, { at, facing }: YardPiece): Node {
  const node = new Node();
  node.position.set(at[0], 0, at[1]);
  node.rotation.y = facing;
  y.root.add(node);
  node.updateWorldMatrix(true, false);
  return node;
}

/** One of the sheet's boards, `long` along x, its grain along it, its middle at `at`. */
function board(y: Yard, on: Node, [long, thick, wide]: At, at: At, turn: At = [0, 0, 0], tint = 0xffffff, casts = false): Mesh {
  const g = shapes.box(long, thick, wide).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  // (its edges and ends off the board's own shaded edge, its face the whole board's width; a long one's whole grain)
  for (let i = 0; i < p.count; i++) {
    const along = p.getX(i) / long + 0.5, across = p.getZ(i) / wide + 0.5, up = p.getY(i) / thick + 0.5;
    if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, 0.2 + across * 0.6, up * 0.06);
    else uv.setXY(i, Math.abs(n.getY(i)) > 0.5 ? across : 0.12 + up * 0.2, along * Math.min(1, long / 1.2));
  }
  return part(on, inCell(g, 'boards', Math.floor(y.rng() * BOARDS), BOARDS), y.look.painted, tint, at, turn, casts);
}

/** An arrow stuck in what's at `at`, its shaft standing out along +z before it's turned: its hole dark round it, three
 *  feathers swept back to its nock. */
function arrow(y: Yard, on: Node, at: At, turn: At, fletch: number): void {
  const g = new Node(), long = 0.46;
  g.position.set(...at);
  g.rotation.set(...turn);
  on.add(g);
  part(g, plain(shapes.cylinder(0.0055, 0.0055, long + 0.04, 6).rotateX(Math.PI / 2)), y.look.painted, 0x9a7244, [0, 0, long / 2 - 0.02]);
  part(g, plain(shapes.cylinder(0.0075, 0.0075, 0.022, 6).rotateX(Math.PI / 2)), y.look.painted, 0x2a1c12, [0, 0, long]);
  part(g, plain(shapes.cylinder(0.011, 0.017, 0.006, 8).rotateX(Math.PI / 2)), y.look.painted, 0x3a2512, [0, 0, 0.003]);
  for (let k = 0; k < 3; k++) {
    const feather = shapes.box(0.002, 0.026, 0.105, 1, 1, 3).translate(0, 0.0175, 0), p = feather.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const back = p.getZ(i) / 0.105 + 0.5;
      p.setY(i, 0.0045 + (p.getY(i) - 0.0045) * Math.min(1, 0.12 + back * 1.5) * (back > 0.99 ? 0.72 : 1));
    }
    part(g, plain(feather), y.look.painted, k ? fletch : 0xcfc6b2, [0, 0, long - 0.075], [0, 0, (k / 3) * TAU]);
  }
}

/** Loose straw on the ground round (x, z). */
function litter(y: Yard, x: number, z: number, reach: number, n: number): void {
  for (let k = 0; k < n; k++) {
    const a = y.rng() * TAU, r = Math.sqrt(y.rng()) * reach;
    const stalk = shapes.box(0.12 + y.rng() * 0.16, 0.004, 0.008);
    part(y.root, plain(stalk), y.look.painted, y.rng() < 0.5 ? 0xd8b866 : 0xa88440, [x + Math.cos(a) * r, 0.012 + y.rng() * 0.012, z + Math.sin(a) * r], [0, y.rng() * TAU, 0]);
  }
}

// --- the archers' side ----------------------------------------------------------------------------------------------

/** A round straw target on a three-legged easel, arrows left in it. */
function butt(y: Yard, piece: YardPiece, k: number): void {
  const g = station(y, piece), R = 0.6, high = 1.12, back = -0.13;
  // the easel: two legs before, one propping them behind, a shelf the straw sits on
  for (const s of [-1, 1]) part(g, pole(0.035, 0.045, 1.95), y.look.wood, OAK, [s * 0.62, 0, 0.02], [-0.1, 0, s * 0.27], true);
  part(g, pole(0.035, 0.045, 1.85), y.look.wood, DARK_OAK, [0, 0, -0.72], [0.36, 0, 0], true);
  timber(y, g, [1.16, 0.07, 0.2], [0, high - R - 0.03, 0.03], [-0.1, 0, 0]);
  part(g, plain(shapes.torus(0.06, 0.016, 5, 10)), y.look.painted, ROPE, [0, 1.8, -0.15], [1.2, 0, 0]);
  const boss = new Node();
  boss.position.set(0, high, back + 0.17);
  boss.rotation.x = -0.1;
  g.add(boss);
  // (its edge a roll, so it isn't a coin)
  const edge = shapes.lathe([[R - 0.05, -0.1], [R - 0.01, -0.07], [R, 0], [R - 0.01, 0.07], [R - 0.05, 0.1]].map(([r, h]) => new Vec2(r, h)), 40).rotateX(Math.PI / 2);
  part(boss, inCell(edge, 'straw'), y.look.painted, STRAW, [0, 0, 0], [0, 0, 0], true);
  part(boss, inCell(shapes.circle(R - 0.05, 40), 'target'), y.look.painted, 0xffffff, [0, 0, 0.1], [0, 0, k * 2.1]);
  part(boss, inCell(shapes.circle(R - 0.05, 30), 'straw'), y.look.painted, 0xb89a68, [0, 0, -0.1], [0, Math.PI, 0]);
  const shots: [number, number, number][] = k
    ? [[0.03, -0.05, 0x4f7430], [-0.15, 0.13, 0x4f7430], [0.27, 0.17, 0x8c3a2c]]
    : [[-0.03, 0.05, 0x4f7430], [0.07, -0.02, 0x4f7430], [-0.22, -0.17, 0x8c3a2c]];
  for (const [ax, ay, fletch] of shots) {
    arrow(y, boss, [ax, ay, 0.1], [-0.03 - y.rng() * 0.09, (y.rng() - 0.5) * 0.14, y.rng() * TAU], fletch);
  }
  // (the straw as round as it's drawn: a square box round it held an arrow in the air by its corners)
  y.block(boss, shapes.cylinder(R, R, 0.2, 24).rotateX(Math.PI / 2), 'wall');
  // (a body alone kept off the easel's legs: an arrow stood in the air between them)
  y.block(g, shapes.box(1.3, 0.6, 0.86).translate(0, 0.3, -0.25), 'keep');
  litter(y, piece.at[0] - 0.4, piece.at[1], 0.7, 10);
}

function archers(y: Yard): void {
  PLAN.butts.forEach((piece, k) => butt(y, piece, k));
  // (one that went wide into the fence)
  arrow(y, y.root, [YARD.halfX - 0.04, 1.0, -1.82], [-0.06, -Math.PI / 2 - 0.1, 0], 0x8c3a2c);
}

// --- the warriors' side ---------------------------------------------------------------------------------------------

/** A practice shield, its face to +z, its middle at `at`. */
function shield(y: Yard, on: Node, at: At, turn: At, colour: number, casts = false): Node {
  const g = new Node(), r = 0.36;
  g.position.set(...at);
  g.rotation.set(...turn);
  on.add(g);
  part(g, inCell(shapes.circle(r, 24), 'shield'), y.look.painted, colour, [0, 0, 0.02]);
  // (its back bare boards, four of them across it)
  const back = shapes.circle(r, 24), uv = back.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i));
  part(g, inCell(back, 'boards'), y.look.painted, 0xb09a88, [0, 0, -0.012], [0, Math.PI, 0], casts);
  part(g, plain(shapes.torus(r, 0.02, 6, 24)), y.look.painted, IRON, [0, 0, 0.006]);
  part(g, plain(shapes.sphere(0.075, 12, 5, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2)), y.look.painted, 0x55514b, [0, 0, 0.02]);
  for (let k = 0; k < 4; k++) {
    const a = (k + 0.5) / 4 * TAU;
    part(g, plain(shapes.sphere(0.014, 5, 4)), y.look.painted, 0x55514b, [Math.cos(a) * 0.29, Math.sin(a) * 0.29, 0.022]);
  }
  return g;
}

/** Rope wound `turns` times round a post of radius `r`, from `foot` up. */
function rope(y: Yard, on: Node, r: number, foot: number, turns: number, colour = ROPE): void {
  for (let k = 0; k < turns; k++) {
    part(on, plain(shapes.torus(r + 0.008, 0.017, 5, 14).rotateX(Math.PI / 2)), y.look.painted, colour, [0, foot + k * 0.031, 0], [(y.rng() - 0.5) * 0.08, k, (y.rng() - 0.5) * 0.08]);
  }
}

/** A sack of sand hung by its neck from the arm at `at`: sagged to its foot, its cloth drawn into folds where the rope
 *  binds it and flaring over it, a seam down each side, a patch sewn on. */
function sandbag(y: Yard, on: Node, at: At): void {
  const g = new Node(), sides = 32, tall = 0.6;
  g.position.set(at[0], at[1] - 0.98, at[2]);
  g.rotation.set(0.03, 0.5, -0.025);
  on.add(g);
  // its outline from its foot up: the belly low, the neck bound at 0.5, the cloth's mouth over it
  const outline: [number, number][] = [[0.001, 0.012], [0.075, 0.004], [0.13, 0.012], [0.168, 0.045], [0.187, 0.1], [0.19, 0.16], [0.181, 0.225],
    [0.163, 0.29], [0.138, 0.35], [0.106, 0.405], [0.072, 0.45], [0.046, 0.482], [0.036, 0.5], [0.044, 0.52], [0.066, 0.552], [0.082, 0.585], [0.076, tall], [0.03, 0.57]];
  const bag = shapes.lathe(outline.map(([r, h]) => new Vec2(r, h)), sides), p = bag.attributes.position, uv = bag.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), h = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
    // folds, deepest at the neck and gone by the belly; two seams standing proud; the sand settled a little to one side
    const bound = Math.exp(-(((h - 0.5) / 0.115) ** 2)), low = Math.max(0, 1 - h / 0.4);
    const folds = bound * (0.17 * Math.sin(a * 8) + 0.09 * Math.sin(a * 5 + 1.4));
    const seam = 0.025 * Math.exp(-((Math.sin(a) / 0.12) ** 2)) * Math.min(1, h / 0.05);
    const slump = (valueNoise3(Math.cos(a) * 1.3 + 4, h * 5, Math.sin(a) * 1.3, 33) - 0.5) * 0.17 * (1 - bound);
    const by = 1 + folds + seam + slump + 0.05 * low * Math.cos(a - 0.6);
    p.setXYZ(i, x * by, h, z * by * 0.94);
    // (the weave twice round it, there and back, so its ends meet)
    const round = (uv.getX(i) * 4) % 2;
    uv.setXY(i, round > 1 ? 2 - round : round, h / tall);
  }
  bag.computeVertexNormals();
  // (the lathe's last column takes its first's light, or the seam shows as an edge)
  const n = bag.attributes.normal, rows = outline.length;
  for (let j = 0; j < rows; j++) {
    const last = sides * rows + j, sum = new Vec3(n.getX(j) + n.getX(last), n.getY(j) + n.getY(last), n.getZ(j) + n.getZ(last)).normalize();
    for (const i of [j, last]) n.setXYZ(i, sum.x, sum.y, sum.z);
  }
  const shade = new Float32Array(p.count * 3), tint = new Color(0xb89a6c);
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), bound = Math.exp(-(((h - 0.5) / 0.1) ** 2));
    // (dark in the folds, dirty at its foot where it drags and is kicked)
    const lit = (1 - 0.42 * bound * (0.5 - 0.5 * Math.sin(a * 8))) * (0.66 + 0.34 * Math.min(1, h / 0.16)) * (0.9 + 0.2 * valueNoise3(p.getX(i) * 9, h * 9, p.getZ(i) * 9, 12));
    shade.set([tint.r * lit, tint.g * lit, tint.b * lit], i * 3);
  }
  bag.setAttribute('color', new Attribute(shade, 3));
  part(g, inCell(bag, 'sack'), y.look.painted, 0xffffff, [0, 0, 0], [0, 0, 0], true);
  // its rope: three turns round the neck, up to the arm, twice over it
  for (let k = 0; k < 3; k++) part(g, plain(shapes.torus(0.043, 0.0095, 6, 14).rotateX(Math.PI / 2)), y.look.painted, ROPE, [0, 0.484 + k * 0.016, 0], [(k - 1) * 0.12, k, 0.05]);
  part(on, plain(shapes.cylinder(0.011, 0.011, 0.47, 6)), y.look.painted, ROPE, [at[0], at[1] - 0.265, at[2]]);
  for (const s of [-1, 1]) {
    for (const [w, h, d, up, out] of [[0.02, 0.018, 0.13, 0.058, 0], [0.02, 0.018, 0.13, -0.058, 0], [0.02, 0.126, 0.018, 0, 0.06], [0.02, 0.126, 0.018, 0, -0.06]]) {
      part(on, plain(shapes.box(w, h, d)), y.look.painted, ROPE, [at[0] + s * 0.013, at[1] + up, at[2] + out]);
    }
  }
}

function warriors(y: Yard): void {
  // the quintain: struck on the shield, it swings its sandbag round at whoever was slow
  const q = station(y, PLAN.quintain), arm = 1.86;
  part(q, pole(0.075, 0.1, 2.1, 10), y.look.wood, OAK, [0, 0, 0], [0, 0, 0], true);
  for (const turn of [0, Math.PI / 2]) timber(y, q, [1.1, 0.11, 0.14], [0, 0.055, 0], [0, turn, 0], DARK_OAK, true);
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2;
    timber(y, q, [0.07, 0.6, 0.07], [Math.cos(a) * 0.24, 0.31, Math.sin(a) * 0.24], [Math.sin(a) * -0.62, 0, Math.cos(a) * 0.62]);
  }
  timber(y, q, [2.3, 0.1, 0.11], [0, arm, 0], [0, 0, 0.015], PALE, true);
  part(q, plain(shapes.cylinder(0.11, 0.11, 0.04, 12)), y.look.painted, IRON, [0, arm - 0.08, 0]);
  part(q, plain(shapes.cone(0.09, 0.1, 10)), y.look.painted, IRON, [0, 2.14, 0]);
  shield(y, q, [-0.98, arm - 0.38, 0.07], [0, 0, 0], CLASS_CLOTH.warrior, true);
  timber(y, q, [0.07, 0.72, 0.035], [-0.98, arm - 0.3, 0.035]);
  sandbag(y, q, [1.0, arm, 0]);
  y.post(PLAN.quintain.at[0], PLAN.quintain.at[1], 0.4, 2.1, q);
  for (const s of [-1, 1]) {
    // (its arm's ends at a hero's head: he's kept from walking his through them)
    const end = new Vec3(s * 0.98, 0, 0).applyAxisAngle(new Vec3(0, 1, 0), PLAN.quintain.facing);
    // (as wide as what hangs there: the shield 0.38, the sandbag less)
    y.post(PLAN.quintain.at[0] + end.x, PLAN.quintain.at[1] + end.z, s < 0 ? 0.38 : 0.3, 1.9, q);
  }

  // the pell: an oak post hacked at for years, bound where it split, an axe left in it
  // (leant a little, all of it)
  const foot = station(y, PLAN.pell), p = new Node(), r = 0.16;
  p.rotation.set(0.02, 0, -0.02);
  foot.add(p);
  part(p, pole(r, r, 1.8, 14), y.look.wood, OAK, [0, 0, 0], [0, 0, 0], true);
  part(p, plain(shapes.cylinder(r - 0.004, r - 0.004, 0.012, 14)), y.look.painted, 0x9a7446, [0, 1.8, 0]);
  rope(y, p, r - 0.006, 0.62, 5);
  rope(y, p, r - 0.006, 1.4, 4, 0x8c3a28);
  for (let k = 0; k < 16; k++) {
    const a = (y.rng() - 0.5) * 2.6, h = 0.82 + y.rng() * 0.52;
    // (each a fresh wedge standing a hair out of the bark, its dark cut under it)
    const spin: At = [0, a, 0], lean = (y.rng() - 0.5) * 0.9, wide = 0.045 + y.rng() * 0.04;
    const cut = new Node();
    cut.position.set(Math.sin(a) * (r - 0.006), h, Math.cos(a) * (r - 0.006));
    cut.rotation.set(...spin);
    p.add(cut);
    part(cut, plain(shapes.box(wide, 0.022, 0.014)), y.look.painted, FRESH, [0, 0, 0], [0.5, 0, lean]);
    part(cut, plain(shapes.box(wide * 0.94, 0.01, 0.016)), y.look.painted, 0x24170d, [0, -0.013, 0.001], [0.5, 0, lean]);
  }
  const axe = new Node();
  axe.position.set(0.03, 1.28, r - 0.03);
  axe.rotation.set(0.1, 0.35, 0.5);
  p.add(axe);
  // (its head bearded, ground thin to its edge in the wood; its haft through its eye)
  const blade = new Outline([[0.045, 0.028], [-0.03, 0.036], [-0.1, 0.07], [-0.112, 0], [-0.1, -0.085], [-0.05, -0.05], [-0.01, -0.03], [0.045, -0.028]].map(([x, h]) => new Vec2(x, h)));
  const head = shapes.extrude(blade, { depth: 0.036, bevelEnabled: false }).translate(0, 0, -0.018), hp = head.attributes.position;
  for (let i = 0; i < hp.count; i++) hp.setZ(i, hp.getZ(i) * Math.min(1, Math.max(0.06, (hp.getX(i) + 0.112) / 0.1)));
  head.computeVertexNormals();
  part(axe, plain(head.rotateY(-Math.PI / 2)), y.look.painted, 0x777a7c, [0, 0, 0.09]);
  part(axe, pole(0.014, 0.018, 0.6, 8), y.look.wood, PALE, [0, -0.52, 0.09]);
  y.post(PLAN.pell.at[0], PLAN.pell.at[1], 0.22, 1.85, p);
  // (chips round its foot)
  for (let k = 0; k < 14; k++) {
    const a = y.rng() * TAU, out = 0.25 + y.rng() * 0.55;
    part(foot, plain(shapes.box(0.02 + y.rng() * 0.04, 0.008, 0.014)), y.look.painted, 0xa88452, [Math.cos(a) * out, 0.012, Math.sin(a) * out], [0, y.rng() * TAU, 0]);
  }

  // the spare shields, hung on the back fence by their straps
  for (const { id, x } of PLAN.shields) {
    const tilt = (y.rng() - 0.5) * 0.3;
    keepFenceWood(shield(y, y.root, [x, 0.79, YARD.halfZ - 0.09], [0.06, Math.PI, tilt], CLASS_CLOTH[id]));
    part(y.root, plain(shapes.torus(0.05, 0.012, 4, 10)), y.look.painted, LEATHER, [x, 1.01, YARD.halfZ - 0.02], [0, Math.PI / 2, 0]);
  }
}

// --- the bales, the mending table, the tally ------------------------------------------------------------------------

/** A straw bale, a little slumped, tied twice. */
function bale(y: Yard, { at, facing }: YardPiece, foot: number, k: number): void {
  const g = new Node(), [w, h, d] = [1.08, 0.46, 0.56];
  g.position.set(at[0], foot, at[1]);
  g.rotation.y = facing;
  y.root.add(g);
  const box = shapes.roundedBox(w, h, d, 3, 0.07), p = box.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), yy = p.getY(i), z = p.getZ(i), n = 1 + (valueNoise3(x * 4 + k * 9, yy * 4, z * 4, 71) - 0.5) * 0.11;
    // (nipped where the twine draws it in)
    const nip = 1 - 0.045 * Math.exp(-(((Math.abs(x) - 0.27) / 0.05) ** 2));
    p.setXYZ(i, x * n, yy * n * nip, z * n * nip);
  }
  box.computeVertexNormals();
  part(g, inCell(box, 'straw'), y.look.painted, STRAW, [0, h / 2, 0], [0, 0, 0], true);
  for (const x of [-0.27, 0.27]) {
    for (const s of [-1, 1]) {
      part(g, plain(shapes.box(0.014, 0.012, d * 0.96)), y.look.painted, 0x7a5a30, [x, h / 2 + s * h * 0.489, 0]);
      part(g, plain(shapes.box(0.014, h * 0.94, 0.012)), y.look.painted, 0x7a5a30, [x, h / 2, s * d * 0.489]);
    }
  }
  // (stalks standing out of it)
  for (let n = 0; n < 12; n++) {
    const side = y.rng() < 0.5 ? -1 : 1;
    part(g, plain(shapes.box(0.007, 0.007, 0.1 + y.rng() * 0.08)), y.look.painted, 0xe0c074,
      [(y.rng() - 0.5) * w * 0.9, 0.06 + y.rng() * h * 0.8, side * d * 0.5], [(y.rng() - 0.5) * 1.6, (y.rng() - 0.5) * 1.6, 0]);
  }
}

function bales(y: Yard): void {
  PLAN.bales.forEach((piece, k) => {
    bale(y, piece, 0, k);
    const on = station(y, piece);
    y.solid(on, [1.08, 0.46, 0.56], [0, 0.23, 0], false);
  });
  bale(y, { at: [8.72, 6.5], facing: 0.16 }, 0.45, 7);
  y.solid(station(y, { at: [8.72, 6.5], facing: 0.16 }), [1.08, 0.46, 0.56], [0, 0.68, 0], false);
  litter(y, 7.9, 6.0, 1.3, 34);
}

/** An open barrel standing at `at`, `r` across its belly and `h` tall: sixteen oak staves, each a little crowned, their
 *  inside and floor built too (with an outside alone, the grass showed through its far side), four iron hoops riveted
 *  round it. */
function openBarrel(y: Yard, at: At, r: number, h: number): Node {
  const g = new Node(), sides = 16, seg = TAU / sides, thick = 0.024;
  g.position.set(...at);
  g.rotation.y = y.rng() * TAU;
  y.root.add(g);
  const outline: [number, number][] = [[0.8, 0], [0.915, 0.18], [0.985, 0.38], [1, 0.52], [0.975, 0.68], [0.9, 0.86], [0.83, 1]];
  const at01 = (up: number): number => {
    const k = Math.max(1, outline.findIndex(([, b]) => b >= up)), [r0, h0] = outline[k - 1], [r1, h1] = outline[k];
    return r * (r0 + (r1 - r0) * (up - h0) / (h1 - h0));
  };
  const rows = outline.length, across = 4;
  for (let k = 0; k < sides; k++) {
    const tone = 0.86 + y.rng() * 0.24, which = Math.floor(y.rng() * BOARDS);
    const out = shapes.lathe(outline.map(([a, b]) => new Vec2(a * r, b * h)), across, k * seg, seg), p = out.attributes.position;
    for (let i = 0; i <= across; i++) {
      const sink = 1 - 0.018 * Math.abs((2 * i) / across - 1) ** 3;
      for (let j = 0; j < rows; j++) p.setXYZ(i * rows + j, p.getX(i * rows + j) * sink, p.getY(i * rows + j), p.getZ(i * rows + j) * sink);
    }
    out.computeVertexNormals();
    // (damp and dirty at its foot)
    part(g, inCell(tinted(out, (up) => tone * (0.62 + 0.38 * Math.min(1, up / (h * 0.3)))), 'boards', which, BOARDS), y.look.painted, 0xffffff, [0, 0, 0], [0, 0, 0], true);
    // its inside, down to the floor, darker the deeper; its rim's end grain
    const inner = shapes.lathe([...outline].reverse().map(([a, b]) => new Vec2(a * r - thick, b * h)), 1, k * seg, seg);
    part(g, inCell(tinted(inner, (up) => tone * (0.1 + 0.55 * (up / h) ** 2)), 'boards', which, BOARDS), y.look.painted, 0xffffff);
    const rim = shapes.lathe([new Vec2(0.83 * r * 0.985, h), new Vec2(0.83 * r - thick, h)], 1, k * seg, seg), uv = rim.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.1 + uv.getX(i) * 0.8, uv.getY(i) * 0.1);
    part(g, inCell(rim, 'boards', which, BOARDS), y.look.painted, 0xe0c8a8);
  }
  part(g, plain(shapes.circle(0.8 * r, sides).rotateX(-Math.PI / 2)), y.look.painted, 0x1c140c, [0, 0.03, 0]);
  for (const up of [0.07, 0.27, 0.74, 0.93]) {
    const wide = 0.036 / h, lo = up - wide / 2, hi = up + wide / 2, proud = 0.006;
    const band = [[at01(lo) - 0.006, lo], [at01(lo) + proud, lo], [at01(hi) + proud, hi], [at01(hi) - 0.006, hi]].map(([a, b]) => new Vec2(a, b * h));
    const hoop = shapes.lathe(band, 24).toNonIndexed();
    hoop.computeVertexNormals();
    part(g, plain(hoop), y.look.painted, 0x3c3935);
    for (let k = 0; k < 2; k++) {
      part(g, plain(shapes.sphere(0.0075, 6, 4)), y.look.painted, 0x57534d, [Math.cos(up * 9 + k * 0.09) * (at01(up) + proud), up * h, Math.sin(up * 9 + k * 0.09) * (at01(up) + proud)]);
    }
  }
  return g;
}

/** `g` in grey by how high each of its points is. */
function tinted(g: Geometry, by: (up: number) => number): Geometry {
  const p = g.attributes.position, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) out.fill(by(p.getY(i)), i * 3, i * 3 + 3);
  g.setAttribute('color', new Attribute(out, 3));
  return g;
}

/** A wooden practice sword, its point down at the origin. */
function waster(y: Yard, on: Node, at: At, turn: At, long = 0.78, colour = ASH): void {
  const g = new Node();
  g.position.set(...at);
  g.rotation.set(...turn);
  on.add(g);
  // (its blade's edges rounded off, its point blunt)
  part(g, plain(shapes.cylinder(0.031, 0.024, long, 8).scale(1, 1, 0.38)), y.look.painted, colour, [0, long / 2, 0]);
  part(g, plain(shapes.box(0.22, 0.036, 0.036)), y.look.painted, 0x8a6238, [0, long, 0]);
  part(g, plain(shapes.cylinder(0.016, 0.018, 0.17, 7)), y.look.painted, LEATHER, [0, long + 0.1, 0]);
  part(g, plain(shapes.sphere(0.027, 8, 6)), y.look.painted, 0x8a6238, [0, long + 0.2, 0]);
}

function mending(y: Yard): void {
  // a plain trestle table: three boards on two battens, four splayed legs, a rail between them
  const g = station(y, PLAN.table), top = 0.78;
  for (let k = 0; k < 3; k++) board(y, g, [1.62 + (k % 2) * 0.025, 0.045, 0.203], [0, top - 0.022, (k - 1) * 0.207], [0, 0, 0], 0xffffff, true);
  for (const s of [-1, 1]) {
    board(y, g, [0.56, 0.07, 0.08], [s * 0.6, top - 0.08, 0], [0, Math.PI / 2, 0], 0xb8a08c);
    for (const f of [-1, 1]) board(y, g, [0.8, 0.07, 0.07], [s * 0.6, 0.375, f * 0.17], [0, Math.PI / 2, Math.PI / 2 + f * 0.24], 0xb8a08c, true);
  }
  board(y, g, [1.2, 0.06, 0.04], [0, 0.3, 0], [0, 0, 0], 0xb8a08c);
  // on it, one job: a wooden sword and the linen its grip is bound with (nine things lay on it, "a bit overwhelming")
  waster(y, g, [-0.62, top + 0.013, 0.05], [Math.PI / 2, 0, -Math.PI / 2 - 0.1]);
  part(g, plain(shapes.cylinder(0.036, 0.036, 0.1, 14).rotateZ(Math.PI / 2)), y.look.painted, LINEN, [0.5, top + 0.036, 0.13], [0, 0.6, 0]);
  // (a body kept off all of it; an arrow meets its top and its legs, and flies on under it)
  y.block(g, shapes.box(1.7, 0.8, 0.66).translate(0, 0.4, 0), 'keep');
  y.block(g, shapes.box(1.64, 0.1, 0.62).translate(0, top - 0.05, 0), 'wall');
  for (const s of [-1, 1]) for (const f of [-1, 1]) {
    y.block(g, shapes.box(0.8, 0.07, 0.07).rotateZ(Math.PI / 2 + f * 0.24).rotateY(Math.PI / 2).translate(s * 0.6, 0.375, f * 0.17), 'wall');
  }

  // the water barrel, its lid pushed half off it
  const [wx, wz] = PLAN.water, r = 0.33, h = 0.84;
  const barrel = openBarrel(y, [wx, 0, wz], r, h);
  part(y.root, plain(shapes.circle(0.27, 20).rotateX(-Math.PI / 2)), y.look.painted, 0x33474c, [wx, h * 0.86, wz]);
  const lid = new Node();
  lid.position.set(wx - 0.2, h + 0.014, wz + 0.04);
  lid.rotation.y = 0.35;
  y.root.add(lid);
  part(lid, inCell(shapes.cylinder(0.3, 0.3, 0.028, 28), 'boards', 0, 2), y.look.painted, 0xf0e8dc, [0, 0, 0], [0, 0, 0], true);
  board(y, lid, [0.46, 0.026, 0.06], [0, 0.026, 0], [0, 0, 0], 0xc8b09a);
  y.post(wx, wz, r + 0.01, h, barrel);
}

function tally(y: Yard): void {
  const g = station(y, PLAN.tally);
  for (const s of [-1, 1]) timber(y, g, [0.1, 2.0, 0.1], [s * 0.66, 1.0, 0], [0, 0, 0], OAK, true);
  timber(y, g, [1.32, 1.02, 0.05], [0, 1.32, 0], [0, 0, 0], DARK_OAK, true);
  part(g, inCell(shapes.plane(1.12, 0.86), 'board'), y.look.painted, 0xffffff, [0, 1.32, 0.029]);
  for (const s of [-1, 1]) {
    timber(y, g, [1.22, 0.06, 0.045], [0, 1.32 + s * 0.455, 0.04], [0, 0, 0], PALE);
    timber(y, g, [0.06, 0.86, 0.045], [s * 0.585, 1.32, 0.04], [0, 0, 0], PALE);
    // (a little roof of two boards keeps the rain off the chalk)
    timber(y, g, [1.62, 0.035, 0.26], [0, 2.05, s * 0.105], [s * 0.5, 0, 0], s > 0 ? OAK : DARK_OAK, true);
  }
  timber(y, g, [1.1, 0.03, 0.09], [0, 0.85, 0.07], [0, 0, 0], PALE);
  for (const [x, turn] of [[-0.3, 0.3], [-0.22, -0.5], [0.34, 0.9]]) {
    part(g, plain(shapes.cylinder(0.011, 0.011, 0.07, 6).rotateZ(Math.PI / 2)), y.look.painted, 0xffffff, [x, 0.877, 0.08], [0, turn, 0]);
  }
  // (a body kept off all of it; an arrow meets its posts, its board and its roof, and flies on under the board: a box round
  // it all stopped arrows in the air there, and let them through the roof)
  y.block(g, shapes.box(1.4, 1.9, 0.16).translate(0, 0.95, 0), 'keep');
  y.block(g, shapes.box(1.32, 1.02, 0.09).translate(0, 1.32, 0.02), 'wall');
  for (const s of [-1, 1]) {
    y.block(g, shapes.box(0.1, 2, 0.1).translate(s * 0.66, 1, 0), 'wall');
    y.block(g, shapes.box(1.62, 0.035, 0.26).rotateX(s * 0.5).translate(0, 2.05, s * 0.105), 'wall');
  }

  // the barrel of wooden weapons: three swords and a staff
  const [bx, bz] = PLAN.wasters;
  const barrel = openBarrel(y, [bx, 0, bz], 0.31, 0.7);
  for (const [x, z, tx, tz, long] of [[0.1, 0.06, 0.16, -0.2, 0.8], [-0.08, 0.1, 0.24, 0.16, 0.74], [0.02, -0.1, -0.2, -0.05, 0.84]]) {
    waster(y, y.root, [bx + x * 0.4, 0.14, bz + z * 0.4], [tx, x * 9, tz], long, x > 0 ? ASH : 0xa88254);
  }
  part(y.root, plain(shapes.cylinder(0.016, 0.018, 1.6, 8).translate(0, 0.8, 0)), y.look.painted, 0x8a6238, [bx - 0.04, 0.05, bz - 0.06], [-0.1, 0, 0.09]);
  y.post(bx, bz, 0.33, 0.7, barrel);
}

// --- the flags -----------------------------------------------------------------------------------------------------

/** A flag's cloth, hung from its top at the origin, swallow-tailed, flat: the wind moves it (`flagLook`). One sheet, seen
 *  from both sides. */
function flag(): Geometry {
  const { wide: w, long: h } = FLAG, g = shapes.plane(w, h, 6, 16), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), down = (h / 2 - p.getY(i)) / h;
    p.setXYZ(i, x, -down * h + down ** 4 * 0.2 * (1 - Math.abs(x) / (w / 2)), 0);
  }
  return g;
}

function banners(y: Yard): void {
  PLAN.banners.forEach((banner) => {
    const g = station(y, banner), high = 3.5;
    keepFenceWood(part(g, pole(0.035, 0.055, high), y.look.wood, DARK_OAK, [0, 0, 0], [0, 0, 0], true));
    part(g, plain(shapes.cone(0.05, 0.16, 8)), y.look.painted, 0x9c7c3c, [0, high + 0.06, 0]);
    part(g, pole(0.018, 0.018, 0.74, 6), y.look.wood, OAK, [0.37, high - 0.2, 0.06], [0, 0, Math.PI / 2]);
    part(g, plain(shapes.torus(0.05, 0.012, 4, 10).rotateX(Math.PI / 2)), y.look.painted, ROPE, [0, high - 0.2, 0.01]);
    const which = { ranger: 0, warrior: 1, mage: 2 }[banner.id];
    part(g, inCell(flag(), 'banners', which, 3), y.look.flag, CLASS_CLOTH[banner.id], [0, FLAG.top, 0.075]);
    // (lashed to the fence it stands by)
    rope(y, g, 0.055, 0.9, 3);
  });
}

/** The meshes `of` draws, where they stand, kept apart from the group they're merged into: for a ray alone, never drawn.
 *  (The arrows and the aim both flew through the hanging sack, the pell and the barrels: circles that kept a body off, no
 *  surface to stick in.) */
function standing(of: Node): Mesh[] {
  const meshes: Mesh[] = [];
  of.updateWorldMatrix(true, true);
  of.traverse((node) => {
    if (!(node as Mesh).isMesh) return;
    const mesh = new Mesh((node as Mesh).geometry, (node as Mesh).material);
    mesh.matrixAutoUpdate = false;
    mesh.matrixWorld.copy(node.matrixWorld);
    meshes.push(mesh);
  });
  return meshes;
}

/** The dressing built into the yard in slices so boot's "Raising the walls" keeps painting. */
export function* buildSteps(kit: PlaceKit): Generator<void, void, undefined> {
  const root = new Node();
  root.name = DRESSING;
  root.userData.mergeApart = true;
  // (in cells: whole, its 19 thousand triangles went round the yard, and stood by its fence with his back to it a
  // stand on the square drew them all)
  root.userData.mergeCell = DRESSING_CELL.size;
  root.userData.mergeCellLeast = DRESSING_CELL.least;
  root.position.set(YARD.x, 0, YARD.z);
  root.rotation.y = YARD.turn;
  kit.scene.add(root);
  root.updateMatrixWorld(true);
  const look = looks();
  yield;
  const y: Yard = {
    look, rng: mulberry(5150), root,
    solid(on, size, at, stone) {
      const box = new Mesh(shapes.box(...size), kit.M.freeTimber);
      box.position.set(...at);
      on.add(box);
      kit.wall.add(box, stone, 'wall', true);
      on.remove(box);
    },
    block(on, shape, use) {
      const mesh = new Mesh(shape, kit.M.freeTimber);
      on.add(mesh);
      kit.wall.add(mesh, false, use, true);
      on.remove(mesh);
    },
    post(x, z, r, h, of) {
      const [wx, wz] = yardToWorld(x, z);
      kit.obstacles.push({ x: wx, z: wz, r, h, drawn: standing(of), soft: true });
    },
  };
  archers(y);
  yield;
  warriors(y);
  yield;
  bales(y);
  yield;
  mending(y);
  yield;
  tally(y);
  banners(y);
}

/** The dressing built into the yard. */
export function build(kit: PlaceKit): void {
  for (const _ of buildSteps(kit)) { /* run synchronously */ }
}

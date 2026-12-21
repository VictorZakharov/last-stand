// The training yard's dressing (its layout data/yardDressing.ts, its painted sheet world/yardPicture.ts; from Kenneth:
// "lets update the training grounds, add some more details around, be creative"): a place heroes really train in, each
// side of the fence one class's own corner. The archers' two straw targets and the board their toes stand to; the
// mages' standing stone, burnt, split and still faintly lit where they carved it; the warriors' quintain and a hacked
// pell with an axe left in it; a mending table, water, a barrel of wooden weapons and a tally board of who hit what; the
// classes' banners and spare shields; a ring of flush stones to spar in. The middle is left open, and nothing here but
// what stands along the fence is met by a body.
//
// One group merged among itself (`mergeApart`): five materials, so a handful of draws, culled with the yard. Every part's
// colour is its vertices'. Only what's large casts a shadow.
import {
  Attribute, Color, Euler, Geometry, LitMaterial, Material, Mat4, Mesh, Node, Quat, UnlitMaterial, Vec2, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { YARD, yardToWorld, type Spot } from '../../data/village';
import { YARD_DRESSING as PLAN, type YardPiece } from '../../data/yardDressing';
import { valueNoise3 } from '../../core/patterns';
import { seeThrough } from '../../core/seeThrough';
import { pbrMaterialMaps, radialDecal, wood } from '../../core/textures';
import { mulberry, TAU } from '../../util';
import { boxWithUV } from '../props';
import type { PlaceKit } from '../placeKit';
import { carvedRune } from '../trials/runes';
import { inCell, yardPicture } from '../yardPicture';

/** The dressing's group's name: `lab yardlook` counts it and takes it out by it. */
export const DRESSING = 'yard dressing';

const OAK = 0xd8b488, PALE = 0xf6dcb0, DARK_OAK = 0x94704e, FRESH = 0xc09a64;
/** peeled ash, on the sheet's cloth: the wooden weapons, lost against a table of the fence's dark oak */
const ASH = 0xc4a070;
const IRON = 0x34322f, ROPE = 0xb09468, STRAW = 0xdccba2, LINEN = 0xd8ceb8, LEATHER = 0x5e3820;
/** the classes' cloth, brighter than their hall banners' as it hangs in the open */
const CLASS_CLOTH = { ranger: 0x5f8a34, mage: 0x3a78b4, warrior: 0xb03428 } as const;

interface Looks { wood: Material; painted: Material; stone: Material; glow: Material; scorch: Material }

function looks(kit: PlaceKit): Looks {
  return {
    wood: seeThrough(new LitMaterial({ ...pbrMaterialMaps(wood(), 1, 1), vertexColors: true }), 'prop'),
    painted: seeThrough(new LitMaterial({ map: yardPicture(), vertexColors: true, roughness: 0.92 }), 'prop'),
    stone: kit.M.fireStones,
    glow: seeThrough(new UnlitMaterial({ color: new Color(0.1, 0.42, 0.62) }), 'prop'),
    scorch: new UnlitMaterial({
      map: radialDecal('rgba(12,9,8,0.82)', 'rgba(12,9,8,0)', true, 11), transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }),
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
  /** a post's circle at (x, z) of the yard, `h` m high */
  post(x: number, z: number, r: number, h: number): void;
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

/** An arrow stuck in what's at `at`, its shaft standing out along +z before it's turned. */
function arrow(y: Yard, on: Node, at: At, turn: At, fletch: number): void {
  const g = new Node();
  g.position.set(...at);
  g.rotation.set(...turn);
  on.add(g);
  part(g, plain(shapes.cylinder(0.007, 0.007, 0.62, 5).rotateX(Math.PI / 2)), y.look.painted, PALE, [0, 0, 0.29]);
  for (let k = 0; k < 3; k++) {
    part(g, plain(shapes.box(0.003, 0.035, 0.13).translate(0, 0.02, 0)), y.look.painted, fletch, [0, 0, 0.5], [0, 0, (k / 3) * TAU]);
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
  const edge = shapes.lathe([[R - 0.05, -0.1], [R - 0.01, -0.07], [R, 0], [R - 0.01, 0.07], [R - 0.05, 0.1]].map(([r, h]) => new Vec2(r, h)), 30).rotateX(Math.PI / 2);
  part(boss, inCell(edge, 'straw'), y.look.painted, STRAW, [0, 0, 0], [0, 0, 0], true);
  part(boss, inCell(shapes.circle(R - 0.05, 30), 'target'), y.look.painted, 0xffffff, [0, 0, 0.1], [0, 0, k * 2.1]);
  part(boss, inCell(shapes.circle(R - 0.05, 30), 'straw'), y.look.painted, 0xb89a68, [0, 0, -0.1], [0, Math.PI, 0]);
  const shots: [number, number, number][] = k
    ? [[0.03, -0.05, 0xd8d0c0], [-0.13, 0.12, 0x5f8a34], [0.3, 0.2, 0x5f8a34], [0.12, -0.34, 0xb03428]]
    : [[-0.02, 0.04, 0x5f8a34], [0.06, 0.0, 0x5f8a34], [0.02, -0.09, 0xd8d0c0], [-0.24, -0.16, 0xb03428], [0.2, 0.32, 0xd8d0c0]];
  for (const [ax, ay, fletch] of shots) {
    arrow(y, boss, [ax, ay, 0.1], [0.08 + y.rng() * 0.16, (y.rng() - 0.5) * 0.24, 0], fletch);
  }
  y.solid(g, [1.2, 1.2, 0.24], [0, high, 0.04], false);
  // (a body kept off the easel's legs as well)
  y.solid(g, [1.3, 0.6, 0.86], [0, 0.3, -0.25], false);
  litter(y, piece.at[0] - 0.4, piece.at[1], 0.7, 10);
}

function archers(y: Yard): void {
  PLAN.butts.forEach((piece, k) => butt(y, piece, k));
  // (one that fell short, one that went wide into the fence)
  arrow(y, y.root, [7.35, 0.0, -1.75], [-0.5, -Math.PI / 2 + 0.15, 0], 0x5f8a34);
  arrow(y, y.root, [YARD.halfX - 0.04, 1.0, -1.82], [-0.06, -Math.PI / 2 - 0.1, 0], 0xb03428);
  // the board their toes stand to, limewashed, sunk flush in the ground: three lengths, a peg at each end
  const { at: [x, z], long } = PLAN.toeBoard;
  for (let k = 0; k < 3; k++) {
    part(y.root, plain(shapes.box(0.13, 0.04, long / 3 - 0.02, 1, 1, 6)), y.look.painted, 0xb8ae98, [x + (k - 1) * 0.008, 0, z + (k - 1) * long / 3], [0, (k - 1) * 0.008, 0]);
  }
}

// --- the mages' side ------------------------------------------------------------------------------------------------

/** A standing stone: a slab narrowing to a broken top, its face flat for its carving, burnt round its middle. */
function slab(): Geometry {
  const [w, h, d] = [1.0, 2.15, 0.42], g = shapes.box(w, h, d, 9, 18, 3).translate(0, h / 2, 0);
  const p = g.attributes.position, colour = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), yy = p.getY(i), z = p.getZ(i);
    const up = yy / h, face = z > d / 2 - 0.001;
    // (its top broken off aslant, a bite out of one shoulder)
    const top = h - 0.16 - 0.3 * Math.max(0, x / w + 0.25) - 0.12 * valueNoise3(x * 5, 3, z * 5, 7);
    yy = Math.min(yy, up > 0.9 ? top - (1 - up) * 0.3 : yy * (top / h) ** (up * up));
    x *= 1 - 0.2 * up;
    z *= 1 - 0.15 * up;
    // (noise by place alone: the box's faces share no vertices, and each edge must move as one)
    const edge = Math.abs(p.getX(i)) > w / 2 - 0.001 || !face;
    if (edge) {
      x += (valueNoise3(x * 3, yy * 3, z * 3, 5) - 0.5) * 0.12;
      z += face ? 0 : (valueNoise3(x * 3, yy * 3, z * 3, 6) - 0.5) * 0.1;
    }
    p.setXYZ(i, x, yy, z);
    const off = Math.hypot(x / 0.5, (yy - 1.15) / 0.75) + (valueNoise3(x * 6, yy * 6, z * 6, 8) - 0.5) * 0.7;
    const burnt = z > 0 ? Math.max(0, 1 - Math.max(0, off - 0.35) / 0.75) : 0;
    const damp = Math.min(1, 0.5 + yy * 1.6), lit = (0.68 + 0.26 * valueNoise3(x * 9, yy * 9, z * 9, 9)) * damp * (1 - 0.78 * burnt);
    colour.set([lit, lit * 0.98, lit * (0.94 + 0.1 * burnt)], i * 3);
  }
  g.setAttribute('color', new Attribute(colour, 3));
  const flat = g.toNonIndexed(), at = flat.attributes.position, uv = flat.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i) + at.getZ(i), at.getY(i));
  flat.computeVertexNormals();
  return flat;
}

/** A broken lump of stone about `r` across. */
function lump(r: number, seed: number, grey: number): Geometry {
  const g = shapes.icosahedron(r, 1).toNonIndexed(), p = g.attributes.position, colour = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / r, yy = p.getY(i) / r, z = p.getZ(i) / r, by = 0.7 + 0.6 * valueNoise3(x * 1.7, yy * 1.7, z * 1.7, seed);
    p.setXYZ(i, x * r * by * 1.2, Math.max(-0.25, yy * by * 0.75) * r, z * r * by);
    colour.set([grey, grey * 0.98, grey * 0.95], i * 3);
  }
  g.setAttribute('color', new Attribute(colour, 3));
  g.setAttribute('uv', new Attribute(new Float32Array(p.count * 2).map((_, i) => (i % 2 ? p.getY(i >> 1) : p.getX(i >> 1) + p.getZ(i >> 1))), 2));
  g.computeVertexNormals();
  return g;
}

function mages(y: Yard): void {
  const g = station(y, PLAN.stone), face = 0.21;
  part(g, slab(), y.look.stone, 0xffffff, [0, -0.04, 0], [0, 0, 0], true);
  // its carving, on the slab's flat face (which narrows back a little as it rises): a rune in a ring, four round it
  const carving = new Node();
  carving.position.set(0, 0, 0.004);
  carving.rotation.set(0, Math.PI, 0);
  g.add(carving);
  const back = (up: number): number => -(face * (1 - 0.15 * (up / 2.15)) + 0.003);
  const runes = [[0, 0.44, 0, 1.18], [2, 0.15, -0.3, 1.52], [3, 0.15, 0.3, 1.52], [5, 0.15, -0.32, 0.84], [4, 0.15, 0.32, 0.84]];
  for (const [kind, size, x, up] of runes) {
    const { cut, glow } = carvedRune(kind, size, x, up, back(up) - 0.002, 0, 0.35);
    part(carving, cut, y.look.stone, 0xffffff);
    part(carving, glow, y.look.glow, 0xffffff);
  }
  part(g, shapes.torus(0.36, 0.009, 4, 40), y.look.glow, 0xffffff, [0, 1.18, -back(1.18) + 0.004], [-0.015, 0, 0]);
  // a split run down from its broken shoulder to the ring
  const split: Spot[] = [[0.3, 1.82], [0.22, 1.74], [0.25, 1.65], [0.14, 1.57], [0.17, 1.5], [0.09, 1.42]];
  for (let k = 0; k + 1 < split.length; k++) {
    const [ax, ay] = split[k], [bx, by] = split[k + 1], up = (ay + by) / 2;
    part(g, shapes.box(0.022 - k * 0.003, Math.hypot(bx - ax, by - ay) + 0.012, 0.008), y.look.stone, 0x070707,
      [(ax + bx) / 2, up, -back(up) - 0.002], [0, 0, Math.atan2(-(bx - ax), by - ay)]);
  }
  // what's been knocked off it, and the ground burnt before it
  for (const [x, z, r, s] of [[-0.72, 0.42, 0.15, 1], [0.66, 0.6, 0.1, 2], [0.4, 0.95, 0.07, 3], [-0.36, 0.8, 0.06, 4], [0.78, -0.02, 0.18, 5]]) {
    part(g, lump(r, 40 + s, 0.5), y.look.stone, 0xffffff, [x, r * 0.3, z], [0, s * 1.3, 0], r > 0.12);
  }
  for (const [x, z, size, turn] of [[0, 0.75, 2.9, 0], [1.0, 2.3, 1.1, 1.4], [-0.7, 1.9, 0.8, 2.6]]) {
    const burn = part(g, shapes.plane(size, size).rotateX(-Math.PI / 2), y.look.scorch, 0xffffff, [x, 0.02, z], [0, turn, 0]);
    burn.receiveShadow = false;
    burn.renderOrder = -1;
  }
  y.solid(g, [0.95, 2.0, 0.4], [0, 1.0, 0], true);
}

// --- the warriors' side ---------------------------------------------------------------------------------------------

/** A practice shield, its face to +z, its middle at `at`. */
function shield(y: Yard, on: Node, at: At, turn: At, colour: number, casts = false): void {
  const g = new Node(), r = 0.36;
  g.position.set(...at);
  g.rotation.set(...turn);
  on.add(g);
  part(g, inCell(shapes.circle(r, 24), 'shield'), y.look.painted, colour, [0, 0, 0.02]);
  part(g, plain(shapes.circle(r, 24)), y.look.painted, 0x6a4a30, [0, 0, -0.012], [0, Math.PI, 0], casts);
  part(g, plain(shapes.torus(r, 0.02, 6, 24)), y.look.painted, IRON, [0, 0, 0.006]);
  part(g, plain(shapes.sphere(0.075, 12, 5, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2)), y.look.painted, 0x55514b, [0, 0, 0.02]);
  for (let k = 0; k < 4; k++) {
    const a = (k + 0.5) / 4 * TAU;
    part(g, plain(shapes.sphere(0.014, 5, 4)), y.look.painted, 0x55514b, [Math.cos(a) * 0.29, Math.sin(a) * 0.29, 0.022]);
  }
}

/** Rope wound `turns` times round a post of radius `r`, from `foot` up. */
function rope(y: Yard, on: Node, r: number, foot: number, turns: number, colour = ROPE): void {
  for (let k = 0; k < turns; k++) {
    part(on, plain(shapes.torus(r + 0.008, 0.017, 5, 14).rotateX(Math.PI / 2)), y.look.painted, colour, [0, foot + k * 0.031, 0], [(y.rng() - 0.5) * 0.08, k, (y.rng() - 0.5) * 0.08]);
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
  part(q, plain(shapes.cylinder(0.012, 0.012, 0.36, 5)), y.look.painted, ROPE, [1.0, arm - 0.2, 0]);
  const bag = shapes.lathe([[0.012, 0.42], [0.06, 0.4], [0.035, 0.36], [0.125, 0.31], [0.155, 0.2], [0.165, 0.1], [0.135, 0.015], [0.001, 0]].map(([r, h]) => new Vec2(r, h)).reverse(), 12);
  part(q, plain(bag), y.look.painted, 0x8c7852, [1.0, arm - 0.76, 0], [0.04, 0, -0.03], true);
  y.post(PLAN.quintain.at[0], PLAN.quintain.at[1], 0.4, 2.1);
  for (const s of [-1, 1]) {
    // (its arm's ends at a hero's head: he's kept from walking his through them)
    const end = new Vec3(s * 0.98, 0, 0).applyAxisAngle(new Vec3(0, 1, 0), PLAN.quintain.facing);
    y.post(PLAN.quintain.at[0] + end.x, PLAN.quintain.at[1] + end.z, 0.3, 1.9);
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
  axe.position.set(0.05, 1.28, r + 0.05);
  axe.rotation.set(0.1, 0.35, 0.5);
  p.add(axe);
  part(axe, plain(shapes.box(0.018, 0.13, 0.2, 1, 1, 1)), y.look.painted, 0x8c8f92, [0, 0, 0.03]);
  part(axe, plain(shapes.box(0.04, 0.07, 0.07)), y.look.painted, IRON, [0, 0, 0.15]);
  part(axe, pole(0.015, 0.018, 0.62, 6), y.look.wood, PALE, [0, -0.53, 0.15]);
  y.post(PLAN.pell.at[0], PLAN.pell.at[1], 0.22, 1.8);
  // (chips round its foot)
  for (let k = 0; k < 14; k++) {
    const a = y.rng() * TAU, out = 0.25 + y.rng() * 0.55;
    part(foot, plain(shapes.box(0.02 + y.rng() * 0.04, 0.008, 0.014)), y.look.painted, 0xa88452, [Math.cos(a) * out, 0.012, Math.sin(a) * out], [0, y.rng() * TAU, 0]);
  }

  // the spare shields, hung on the back fence by their straps
  for (const { id, x } of PLAN.shields) {
    const tilt = (y.rng() - 0.5) * 0.3;
    shield(y, y.root, [x, 0.79, YARD.halfZ - 0.09], [0.06, Math.PI, tilt], CLASS_CLOTH[id]);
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

/** A tub of staves on its foot, `r` across its belly and `h` tall, open at its top, two hoops round it. */
function tub(y: Yard, on: Node, at: At, r: number, h: number, casts: boolean): void {
  const g = new Node(), sides = 14, seg = TAU / sides;
  g.position.set(...at);
  on.add(g);
  const outline: [number, number][] = [[0.8, 0], [0.95, 0.28], [1, 0.52], [0.95, 0.76], [0.84, 1]];
  for (let k = 0; k < sides; k++) {
    const stave = shapes.lathe([...outline.map(([a, b]) => new Vec2(a * r, b * h)), new Vec2(0.84 * r - 0.025, h), new Vec2(0.84 * r - 0.03, h * 0.6)], 1, k * seg, seg * 0.96);
    const uv = stave.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.1 + k * 0.13, uv.getY(i) * h);
    part(g, stave, y.look.wood, [OAK, 0xc8a274, 0xe6c498, 0xb8946a][Math.floor(y.rng() * 4)], [0, 0, 0], [0, 0, 0], casts);
  }
  part(g, plain(shapes.cylinder(0.92 * r, 0.8 * r, h * 0.7, sides, 1, true).translate(0, h * 0.35, 0)), y.look.painted, 0x1a120a);
  for (const at01 of [0.16, 0.8]) {
    const wide = at01 < 0.5 ? 0.895 : 0.94;
    part(g, plain(shapes.cylinder((wide - 0.0 + (at01 < 0.5 ? 0.02 : -0.015)) * r + 0.007, wide * r + 0.007, 0.035, sides * 2, 1, true)), y.look.painted, 0x4a4641, [0, h * at01, 0]);
  }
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
  const g = station(y, PLAN.table), top = 0.78;
  for (let k = 0; k < 3; k++) timber(y, g, [1.7 + (k % 2) * 0.03, 0.045, 0.2], [0, top - 0.022, (k - 1) * 0.207], [0, 0, 0], [OAK, PALE, 0xc8a274][k], true);
  for (const s of [-1, 1]) {
    for (const f of [-1, 1]) timber(y, g, [0.07, 0.8, 0.07], [s * 0.62, 0.375, f * 0.17], [f * -0.24, 0, 0], DARK_OAK, true);
    timber(y, g, [0.08, 0.07, 0.56], [s * 0.62, top - 0.08, 0], [0, 0, 0], DARK_OAK);
  }
  timber(y, g, [1.24, 0.06, 0.04], [0, 0.36, 0], [0, 0, 0], DARK_OAK);
  // on it: a waster half mended, its rope; a folded cloak; rolled linen; a jar of salve; a mallet
  waster(y, g, [-0.72, top + 0.012, 0.13], [Math.PI / 2, 0, -Math.PI / 2 - 0.12]);
  for (let k = 0; k < 4; k++) part(g, plain(shapes.torus(0.032, 0.009, 4, 9)), y.look.painted, ROPE, [-0.3 + k * 0.018, top + 0.02, 0.17], [0, Math.PI / 2, 0]);
  for (let k = 0; k < 3; k++) {
    part(g, plain(shapes.roundedBox(0.34 - k * 0.015, 0.04, 0.26 - k * 0.012, 2, 0.018)), y.look.painted, k === 1 ? 0x2f5f92 : CLASS_CLOTH.mage, [0.42, top + 0.02 + k * 0.036, -0.1], [0, 0.18 + k * 0.03, 0]);
  }
  for (const [x, z, h] of [[0.68, 0.16, 0], [0.62, 0.22, 0], [0.655, 0.19, 0.062]]) {
    part(g, plain(shapes.cylinder(0.033, 0.033, 0.09, 12).rotateZ(Math.PI / 2)), y.look.painted, LINEN, [x, top + 0.033 + h, z], [0, 0.7, 0]);
  }
  const jar = [[0.001, 0], [0.05, 0], [0.066, 0.05], [0.06, 0.1], [0.042, 0.12], [0.05, 0.135], [0.036, 0.13], [0.03, 0.1]].map(([r, h]) => new Vec2(r, h));
  part(g, plain(shapes.lathe(jar, 14)), y.look.painted, 0x9a5a38, [0.08, top, 0.16]);
  part(g, plain(shapes.cylinder(0.014, 0.016, 0.24, 6).translate(0, 0.12, 0)), y.look.painted, ASH, [-0.1, top + 0.045, -0.16], [Math.PI / 2, 0, -1.1]);
  timber(y, g, [0.08, 0.09, 0.15], [0.12, top + 0.045, -0.05], [0, 0.48, 0], DARK_OAK);
  y.solid(g, [1.75, 0.8, 0.66], [0, 0.4, 0], false);

  // the water barrel, a dipper over its rim, a bucket at its foot
  const [wx, wz] = PLAN.water;
  tub(y, y.root, [wx, 0, wz], 0.33, 0.84, true);
  part(y.root, plain(shapes.circle(0.275, 14).rotateX(-Math.PI / 2)), y.look.painted, 0x16262c, [wx, 0.74, wz]);
  part(y.root, pole(0.01, 0.012, 0.42, 6), y.look.wood, PALE, [wx + 0.05, 0.72, wz + 0.06], [0.7, 0, -0.5]);
  y.post(wx, wz, 0.34, 0.84);
  const bucket = new Node();
  bucket.position.set(wx + 0.56, 0, wz + 0.1);
  y.root.add(bucket);
  tub(y, bucket, [0, 0, 0], 0.17, 0.27, false);
  part(bucket, plain(shapes.torus(0.143, 0.007, 4, 14, Math.PI)), y.look.painted, 0x4a4641, [0, 0.26, 0], [1.15, 0.5, 0]);
  y.post(wx + 0.56, wz + 0.1, 0.18, 0.27);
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
  y.solid(g, [1.4, 1.9, 0.16], [0, 0.95, 0], false);

  // the barrel of wooden weapons: swords, staves, a practice spear with its head wrapped
  const [bx, bz] = PLAN.wasters;
  tub(y, y.root, [bx, 0, bz], 0.31, 0.7, true);
  for (const [x, z, tx, tz, long] of [[0.1, 0.06, 0.16, -0.2, 0.8], [-0.08, 0.1, 0.24, 0.16, 0.74], [0.02, -0.1, -0.2, -0.05, 0.84]]) {
    waster(y, y.root, [bx + x * 0.4, 0.14, bz + z * 0.4], [tx, x * 9, tz], long, x > 0 ? ASH : 0xa88254);
  }
  part(y.root, pole(0.016, 0.018, 1.75, 7), y.look.wood, OAK, [bx - 0.06, 0.05, bz - 0.04], [-0.07, 0, 0.1]);
  part(y.root, pole(0.017, 0.019, 1.6, 7), y.look.wood, PALE, [bx + 0.05, 0.05, bz - 0.07], [-0.11, 0, -0.1]);
  const tip = new Vec3(0, 1.72, 0).applyEuler(new Euler(-0.07, 0, 0.1));
  part(y.root, plain(shapes.sphere(0.045, 8, 6).scale(1, 1.7, 1)), y.look.painted, LINEN, [bx - 0.06 + tip.x, 0.05 + tip.y, bz - 0.04 + tip.z], [-0.07, 0, 0.1]);
  y.post(bx, bz, 0.33, 0.7);
}

// --- the banners and the ring ---------------------------------------------------------------------------------------

/** A hung cloth's face, `w` by `h` from its top at the origin down, swallow-tailed, blown a little; seen from both sides. */
function flag(w: number, h: number, sway: number): Geometry[] {
  return [1, -1].map((side) => {
    const g = shapes.plane(w, h, 6, 12), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), down = (h / 2 - p.getY(i)) / h;
      const notch = down * down * 0.2 * (1 - Math.abs(x) / (w / 2));
      p.setXYZ(i, x * (1 - 0.06 * Math.sin(down * 5)), -down * h + notch,
        (Math.sin(down * 5.2 + x * 3 + sway) * 0.05 + 0.05) * down + side * 0.002);
    }
    if (side < 0) {
      const index = g.index!;
      for (let i = 0; i < index.count; i += 3) {
        const b = index.getX(i + 1);
        index.setX(i + 1, index.getX(i + 2));
        index.setX(i + 2, b);
      }
    }
    g.computeVertexNormals();
    return g;
  });
}

function banners(y: Yard): void {
  PLAN.banners.forEach((banner, k) => {
    const g = station(y, banner), high = 3.5;
    part(g, pole(0.035, 0.055, high), y.look.wood, DARK_OAK, [0, 0, 0], [0, 0, 0], true);
    part(g, plain(shapes.cone(0.05, 0.16, 8)), y.look.painted, 0x9c7c3c, [0, high + 0.06, 0]);
    part(g, pole(0.018, 0.018, 0.74, 6), y.look.wood, OAK, [0.37, high - 0.2, 0.06], [0, 0, Math.PI / 2]);
    part(g, plain(shapes.torus(0.05, 0.012, 4, 10).rotateX(Math.PI / 2)), y.look.painted, ROPE, [0, high - 0.2, 0.01]);
    const which = { ranger: 0, warrior: 1, mage: 2 }[banner.id];
    for (const cloth of flag(0.58, 1.45, k * 2)) {
      part(g, inCell(cloth, 'banners', which, 3), y.look.painted, CLASS_CLOTH[banner.id], [0, high - 0.21, 0.065], [0, 0, 0], false);
    }
    // (lashed to the fence it stands by)
    rope(y, g, 0.055, 0.9, 3);
  });
}

/** The sparring ring: low stones set in the earth, no higher than a coin's edge over it: walked over, never met. */
function ring(y: Yard): void {
  const { at: [x, z], r, stones } = PLAN.ring;
  for (let k = 0; k < stones; k++) {
    const a = ((k + (y.rng() - 0.5) * 0.25) / stones) * TAU, long = 0.3 + y.rng() * 0.12;
    const g = shapes.cylinder(0.5, 0.56, 0.06, 7).toNonIndexed(), p = g.attributes.position, grey = 0.72 + y.rng() * 0.36, corners = 0.7 + y.rng() * 0.3;
    for (let i = 0; i < p.count; i++) {
      const bump = 0.84 + 0.32 * valueNoise3(p.getX(i) * 2.2, 0, p.getZ(i) * 2.2, 90 + k);
      p.setXYZ(i, p.getX(i) * bump * long, p.getY(i), p.getZ(i) * bump * 0.24 * (p.getX(i) > 0 ? corners : 1));
    }
    const colour = new Float32Array(p.count * 3), warm = y.rng() * 0.12;
    for (let i = 0; i < p.count; i++) colour.set([grey, grey * (1 - warm * 0.4), grey * (1 - warm)], i * 3);
    g.setAttribute('color', new Attribute(colour, 3));
    g.computeVertexNormals();
    const lay = new Mat4().compose(new Vec3(x + Math.cos(a) * r, -0.014, z + Math.sin(a) * r),
      new Quat().setFromEuler(new Euler(0, -a + Math.PI / 2 + (y.rng() - 0.5) * 0.2, 0)), new Vec3(1, 1, 1));
    part(y.root, g.applyMatrix4(lay), y.look.stone, 0xffffff);
  }
}

/** The dressing built into the yard. */
export function build(kit: PlaceKit): void {
  const root = new Node();
  root.name = DRESSING;
  root.userData.mergeApart = true;
  root.position.set(YARD.x, 0, YARD.z);
  root.rotation.y = YARD.turn;
  kit.scene.add(root);
  root.updateMatrixWorld(true);
  const look = looks(kit);
  const y: Yard = {
    look, rng: mulberry(5150), root,
    solid(on, size, at, stone) {
      const box = new Mesh(shapes.box(...size), kit.M.freeTimber);
      box.position.set(...at);
      on.add(box);
      kit.wall.add(box, stone, 'wall', true);
      on.remove(box);
    },
    post(x, z, r, h) {
      const [wx, wz] = yardToWorld(x, z);
      kit.obstacles.push({ x: wx, z: wz, r, h });
    },
  };
  archers(y);
  mages(y);
  warriors(y);
  bales(y);
  mending(y);
  tally(y);
  banners(y);
  ring(y);
}

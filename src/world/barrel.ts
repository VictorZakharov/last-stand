// A barrel of the houses' rooms (the tavern's, Odo's shop's; from play, "lets include barrel uplift too.. they are
// dull as well"): it was one smooth lathe under four thin rings. Now it is staves, each its own board a hair apart
// with the dark of the barrel between them, its tone one of a pale honey oak's (`woodTint.ts`), its
// edge a little proud or sunk; flat iron hoops following its bulge, two at each chime and one at each bilge; heads of
// boards set in from its rims, the rims' end grain round them; a lying keg a bung in its belly and a brass tap in its
// head. Each barrel's look is its own by where it stands, the room's stream untouched. Its size is the old one's (0.62
// m across at its belly, 0.8 tall), so the obstacles and what stands on a barrel stay.
// From #989's review (#1003): its hoops read as painted bands, no seam showed between its staves, and it barely stood
// out from the walls in its dark corner. Each stave is now crowned, its edges sunk a few millimetres and shaded darker
// (its vertices' colour), so a dark groove runs down each seam, and each its own shade of a paler oak; each hoop is a
// band standing proud of the staves, its edges catching the light, with rivets, in an iron a shade lighter and less
// rough than the room's. The staves are one material, their shades the vertices', so the barrels draw no more.
import {
  Attribute, Color, Geometry, LitMaterial, Material, mergeGeometries, Mesh, Node, Vec2,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { mulberry } from '../util';
import type { Mats } from './rooms';
import { woodTint } from './woodTint';

/** the staves' shades, each stave one of them: pale honey oak, some a shade deeper or paler, against the floor's and the
 *  walls' browns (in the rooms' oak, the barrels sank into the room, from play; at a third paler than the floor, still
 *  "barely" out of their dark corner, #1003), and the heads a shade darker */
const STAVE_TONES = [0xf4c890, 0xeec088, 0xf8d09a, 0xe8b880, 0xe0b07c].map((hex) => new Color(hex));
const HEAD_TONE = 0xd8a468;
/** the hoops' iron: lighter and less rough than the room's near-black iron, so a band's edges and rivets catch the light
 *  (in the room's, the hoops read as bands painted on, #1003) */
const HOOP_IRON = 0x4e4a46;
const HOOP_ROUGH = 0.45;

/** the barrel's half height, and its radius from its rim to its belly, by height (m) */
const HALF = 0.4;
/** the barrel's half height (m), for what reads a body against it */
export const BARREL_HALF = HALF;
const OUTLINE: readonly [number, number][] = [[0.24, -0.4], [0.272, -0.27], [0.295, -0.13], [0.31, 0], [0.295, 0.13],
  [0.272, 0.27], [0.24, 0.4]];
/** its staves, the share of each one's turn its board fills (the rest the dark between), the steps across each, and how
 *  far its edges are sunk below its middle (m: a crowned stave, so its seams read as grooves, #1003) */
const STAVES = 18;
const BOARD = 0.955;
const STAVE_STEPS = 6;
const CROWN = 0.005;
/** how much darker a stave is at its edges (its colour's share taken off there, eased in over the last steps) */
const SEAM_SHADE = 0.5;
/** how far its heads are set in from its rims (m) */
const CHIME = 0.018;
/** its hoops: where up it each one sits, and how wide it is (m) */
const HOOPS = [-0.355, -0.27, -0.13, 0.13, 0.27, 0.355];
const HOOP_WIDE = 0.032;
/** how far a hoop stands proud of its staves' outline, how far its inside is sunk into them (m), and its rivets: how
 *  many round it, and their heads' radius */
const HOOP_PROUD = 0.008;
const HOOP_IN = 0.003;
const RIVETS = 3;
const RIVET_R = 0.0055;

/** the barrel's radius at height `y` (its outline's, between its points) */
export function barrelRadiusAt(y: number): number {
  return radiusAt(y);
}
function radiusAt(y: number): number {
  for (let k = 1; k < OUTLINE.length; k++) {
    const [r0, y0] = OUTLINE[k - 1], [r1, y1] = OUTLINE[k];
    if (y <= y1) return r0 + (r1 - r0) * (y - y0) / (y1 - y0);
  }
  return OUTLINE[OUTLINE.length - 1][0];
}

/** a seed of where a barrel stands, so each looks its own and the same every boot */
function seedAt(x: number, y: number, z: number): number {
  return Math.floor(Math.abs(x * 7919 + y * 104729 + z * 1299709)) + 17;
}

/** the staves' wood, one a room's oak: its maps, white, its shades the vertices' */
const staveWoods = new WeakMap<LitMaterial, LitMaterial>();
function staveWood(M: Mats): LitMaterial {
  let wood = staveWoods.get(M.oak);
  if (!wood) {
    // (a copy as `woodTint` makes one, its maps shared)
    wood = M.oak.clone();
    wood.color.setHex(0xffffff);
    wood.vertexColors = true;
    staveWoods.set(M.oak, wood);
  }
  return wood;
}

/** The staves: pale honey oak, each its own shade, darker at its edges. */
function staves(rng: () => number): Geometry[] {
  const each = (Math.PI * 2) / STAVES, all: Geometry[] = [];
  for (let k = 0; k < STAVES; k++) {
    // (each board a little proud or sunk, as staves are bent and set by hand)
    const out = 1 + (rng() - 0.5) * 0.02;
    const points = OUTLINE.map(([r, y]) => new Vec2(r * out, y));
    const stave = shapes.lathe(points, STAVE_STEPS, k * each, each * BOARD);
    crowned(stave, points.length);
    // (its slice of the wood's map round the barrel, as the one lathe it was had it: each stave the whole map across its
    // 6 cm, the grain blurred to a flat dark)
    const uv = stave.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (k + uv.getX(i) * BOARD) / STAVES);
    shaded(stave, STAVE_TONES[Math.floor(rng() * STAVE_TONES.length)], points.length);
    all.push(stave);
  }
  return all;
}

/** A stave's colour: its shade, darker toward its edges (the seams) by `SEAM_SHADE`, eased in over its outer steps. */
function shaded(stave: Geometry, tone: Color, rows: number): void {
  const colours = new Float32Array(stave.attributes.position.count * 3), shade = new Color();
  for (let i = 0; i <= STAVE_STEPS; i++) {
    const across = Math.abs((2 * i) / STAVE_STEPS - 1);
    shade.copy(tone).multiplyScalar(1 - SEAM_SHADE * across ** 4);
    for (let j = 0; j < rows; j++) shade.toArray(colours, (i * rows + j) * 3);
  }
  stave.setAttribute('color', new Attribute(colours, 3));
}

/** A stave's lathe (`STAVE_STEPS` across, `rows` up) crowned: each point sunk toward the axis by `CROWN` times the
 *  cube of how far across from its middle it is (flat across its face, turning down at its edges), and its normals made
 *  again from its faces, so its edges turn away and the seam between two staves is a groove. */
function crowned(stave: Geometry, rows: number): void {
  const position = stave.attributes.position;
  for (let i = 0; i <= STAVE_STEPS; i++) {
    const across = (2 * i) / STAVE_STEPS - 1, sink = CROWN * Math.abs(across) ** 3;
    for (let j = 0; j < rows; j++) {
      const k = i * rows + j, x = position.getX(k), z = position.getZ(k), r = Math.hypot(x, z);
      position.setXYZ(k, x * (r - sink) / r, position.getY(k), z * (r - sink) / r);
    }
  }
  stave.computeVertexNormals();
  // (outward, whichever way its faces wind: the lathe's own normals were out from its axis)
  const normal = stave.attributes.normal, middle = Math.floor(STAVE_STEPS / 2) * rows + Math.floor(rows / 2);
  const out = normal.getX(middle) * position.getX(middle) + normal.getZ(middle) * position.getZ(middle);
  if (out >= 0) return;
  for (let k = 0; k < normal.count; k++) normal.setXYZ(k, -normal.getX(k), -normal.getY(k), -normal.getZ(k));
}

/** the dark between the staves: the barrel's outline in behind their sunk edges, a lathe of its own */
function between(): Geometry {
  return shapes.lathe(OUTLINE.map(([r, y]) => new Vec2(r - 0.009, y)), STAVES);
}

/** a hoop at `y`: an iron band standing proud of the staves, as wide as `HOOP_WIDE` and following the bulge, its top
 *  and foot edges square (each side's normal held by a point a hair from its corner), so they catch the light */
function hoop(y: number): Geometry {
  const y0 = y - HOOP_WIDE / 2, y1 = y + HOOP_WIDE / 2, edge = 0.0015;
  const out = (at: number) => radiusAt(at) + HOOP_PROUD, inside = (at: number) => radiusAt(at) - HOOP_IN;
  const profile = [
    new Vec2(inside(y0), y0), new Vec2(out(y0), y0), new Vec2(out(y0 + edge), y0 + edge),
    new Vec2(out(y) + 0.0012, y), new Vec2(out(y1 - edge), y1 - edge), new Vec2(out(y1), y1),
    new Vec2(inside(y1), y1),
  ];
  return shapes.lathe(profile, STAVES * 2);
}

/** a hoop's rivets: round heads on its face, spaced round it from `turn` */
function rivets(y: number, turn: number): Geometry[] {
  const r = radiusAt(y) + HOOP_PROUD + 0.0012;
  return Array.from({ length: RIVETS }, (_, k) => {
    const at = turn + (k / RIVETS) * Math.PI * 2;
    return shapes.sphere(RIVET_R, 6, 4).scale(1, 1, 0.6).rotateY(at).translate(Math.sin(at) * r, y, Math.cos(at) * r);
  });
}

/** a head at the end `end` (1 up, -1 down): a disc set in from the rim, the joints of its boards across it */
function head(end: number): { boards: Geometry; joints: Geometry[] } {
  const y = end * (HALF - CHIME), r = radiusAt(y) - 0.004;
  const boards = shapes.circle(r, 18).rotateX(-end * Math.PI / 2).translate(0, y, 0);
  const joints = [-0.08, 0.08].map((across) => {
    const long = 2 * Math.sqrt(r * r - across * across);
    return shapes.box(0.005, 0.002, long).translate(across, y + end * 0.001, 0);
  });
  return { boards, joints };
}

/** the rims' end grain: a ring round each end, the staves' thickness seen from above */
function rims(): Geometry[] {
  return [-1, 1].map((end) => {
    const r = radiusAt(end * HALF) - 0.009;
    return shapes.torus(r, 0.011, 3, STAVES).rotateX(Math.PI / 2).translate(0, end * (HALF - 0.004), 0);
  });
}

/** a lying keg's fittings: a bung in its belly (at -z: up, as it's laid by a quarter turn about x) and a brass tap low
 *  in its head (`y` up, toward +z: down as it lies) */
function fittings(): { bung: Geometry; tap: Geometry[] } {
  const belly = radiusAt(0);
  const bung = shapes.cylinder(0.022, 0.026, 0.02, 10).rotateX(Math.PI / 2).translate(0, 0, -belly);
  const headY = HALF - CHIME, spout = shapes.cylinder(0.014, 0.016, 0.1, 10).translate(0, headY + 0.05, 0.1);
  const mouth = shapes.cylinder(0.011, 0.014, 0.05, 8).rotateX(Math.PI / 2).translate(0, headY + 0.095, 0.12);
  const key = shapes.box(0.06, 0.012, 0.012).translate(0, headY + 0.07, 0.1);
  return { bung, tap: [spout, mouth, key] };
}

/** One mesh of `parts` merged, casting and taking shadows, added to `into`. */
function addMerged(into: Node, parts: Geometry[], material: Material): void {
  // (each part's own attributes: merged, a lathe's and a box's must match; the staves' colours kept)
  const plain = parts.map((part) => (part.index ? part.toNonIndexed() : part));
  for (const part of plain) for (const name of Object.keys(part.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv' && name !== 'color') part.deleteAttribute(name);
  }
  const mesh = new Mesh(mergeGeometries(plain), material);
  mesh.castShadow = mesh.receiveShadow = true;
  into.add(mesh);
}

/** A barrel on its side or standing at (x, y, z): staves of the rooms' woods, iron hoops, heads of boards; a lying
 *  one a bung and a tap. */
export function barrel(g: Node, M: Mats, x: number, y: number, z: number, lying = false, turn = 0): void {
  const b = new Node();
  // (named, its frame's y its axis: `lab tavern` reads the keeper against it)
  b.name = 'barrel';
  b.position.set(x, y, z);
  b.rotation.set(lying ? Math.PI / 2 : 0, turn, 0);
  if (lying) b.position.y += 0.3;
  g.add(b);
  const rng = mulberry(seedAt(x, y, z));
  // (each barrel turned on its own about its axis, so its staves' tones and its heads' joints aren't all alike)
  const own = new Node();
  own.rotation.y = rng() * Math.PI * 2;
  b.add(own);
  addMerged(own, staves(rng), staveWood(M));
  addMerged(own, [between()], M.dark);
  // (the iron a tint of the room's, as the woods are: one material shared by every barrel)
  const iron = woodTint(M.iron, HOOP_IRON, HOOP_ROUGH);
  addMerged(own, [...HOOPS.map(hoop), ...HOOPS.flatMap((y) => rivets(y, rng() * Math.PI * 2))], iron);
  const ends = [head(-1), head(1)];
  addMerged(own, [...ends.map((end) => end.boards), ...rims()], woodTint(M.oak, HEAD_TONE));
  addMerged(own, ends.flatMap((end) => end.joints), M.dark);
  if (lying) {
    // (its fittings not turned with its staves: the bung up, the tap out of its head)
    const { bung, tap } = fittings();
    addMerged(b, [bung], M.oak);
    addMerged(b, tap, M.brass);
  }
  if (!lying) b.position.y += HALF;
}

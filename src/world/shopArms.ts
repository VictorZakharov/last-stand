// The arms and goods of Odo's Wares made as the real things are (#992, from play: "flat sticks for swords, a line for a
// bow, a cylinder for a quiver"; world/houses/merchant.ts and merchantWares.ts place them): swords and axes made by the
// warrior's own smith (entities/models/weapons.ts: fullered blades, guards, corded grips, wheel pommels; bearded heads
// on shaped hafts), the ranger's own recurve bow (entities/models/bow.ts, braced and at rest), arrows fletched as his
// are, and the rest made here: round shields of painted planks under an iron rim and a riveted boss, a leather quiver
// on its strap, a spear with a leaf blade, sacks of burlap slumped and tied, bolts of cloth rolled, a strongbox bound in
// iron, lanterns with roofs and rings. Each is built along its own frame and settled into the group it's put in
// (`settle`: its meshes flattened into it, made alike and merged by material), so the shop pays a draw a material.
import {
  Box3, boundsOf, CatmullRom3, Color, Curve, DoubleSide, Geometry, Light, LitMaterial, LitParameters, Mat4, Material, Maths, Mesh, Node, Outline, Texture, Triangle, Vec2, Vec3, floats,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { Sculpt, lathe } from '../entities/models/shapes';
import { sword, axe, type WeaponMaterials } from '../entities/models/weapons';
import { Bow, arrowGeometry } from '../entities/models/bow';
import { valueNoise3 } from '../core/patterns';
import { burlap, bowWood, cloth, leather, pbrMaterialMaps, wood } from '../core/textures';
import { mergeChildren } from './stillMerge';
import { box, type Mats } from './rooms';
import { mulberry } from '../util';

export { sword, axe };

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** The materials the arms are made of, made once a shop. */
export interface ArmsMats {
  weapon: WeaponMaterials;
  bow: { riser: Material; limb: Material; grip: Material; string: Material; arrow: Material;
    horn: Material; brass: Material; serving: Material; yarn: Material; inlay: Material };
  /** a shield's planks: the wood's grain under the paint, its colours a plank's vertices' */
  planks: LitMaterial;
  /** a quiver's tanned leather and its dark bands and cap */
  hide: LitMaterial;
  hideDark: LitMaterial;
  /** the sacks' burlap, the cord they're tied with */
  burlap: LitMaterial;
  cord: Material;
  /** the arrows' shafts, heads and feathers in their colours (double-sided, for the feathers) */
  fletched: LitMaterial;
  /** iron for a shield's rim and boss, a chest's straps (the room's) */
  iron: LitMaterial;
  /** forged plate: hammered, a soft sheen, darker than a blade's polish (a smooth bright steel read as chrome) */
  plate: LitMaterial;
}

export function armsMats(M: Mats, steel: Material): ArmsMats {
  // (as few materials as the things need: each is a draw a wall's group, and the room's own stand in where they look
  // alike: the room's leather, iron, oak, brass, paper and wax)
  const std = (o: LitParameters) => new LitMaterial(o);
  const leatherDark = std({ color: 0x3a2416, roughness: 0.85, ...pbrMaterialMaps(leather(), 1) });
  const hide = std({ color: 0x7a4a2a, roughness: 0.8, ...pbrMaterialMaps(leather(), 1) });
  const dark = std({ color: 0x5a5e66, metalness: 0.85, roughness: 0.45 });
  const weapon: WeaponMaterials = {
    steel,
    dark,
    blade: std({ color: 0xd8dce2, metalness: 0.9, roughness: 0.22, envMapIntensity: 1.4 }),
    engraved: steel,
    brass: M.brass,
    wood: M.oak,
    leather: hide,
    leatherDark,
    // (the fuller's floor: a charging skill's glow on the warrior's; dark steel on a sword for sale)
    glow: dark,
  };
  const bowMaps = pbrMaterialMaps(bowWood(), 1, 0.5);
  const fletched = std({ vertexColors: true, roughness: 0.75, metalness: 0.1, side: DoubleSide });
  return {
    weapon,
    // (the ranger's bow's wood as models/ranger.ts makes it; its fittings in the room's materials)
    bow: {
      riser: std({ color: 0x6a4630, roughness: 1, ...bowMaps }),
      limb: std({ color: 0xffffff, vertexColors: true, roughness: 1, ...bowMaps }),
      grip: hide,
      string: M.paper,
      arrow: fletched,
      horn: M.wax,
      brass: M.brass,
      serving: leatherDark,
      yarn: M.leather,
      inlay: M.brass,
    },
    planks: std({ ...relief(pbrMaterialMaps(wood(), 1)), color: 0xffffff, vertexColors: true, roughness: 0.78 }),
    hide,
    hideDark: leatherDark,
    burlap: std({ color: 0xb09468, roughness: 1, ...pbrMaterialMaps(burlap(), 1) }),
    cord: M.leather,
    fletched,
    iron: M.iron,
    // (forged plate, a soft polish: hammered by a map over a lathe's stretched uv it read as black bumps, and a mirror
    // of the dim room as black)
    plate: std({ color: 0x536784, metalness: 0.68, roughness: 0.34, envMapIntensity: 1.1 }),
  };
}

/** a material's maps but its colour's: paint over a grain, the grain's relief and roughness showing through */
function relief<T extends { map?: Texture }>(maps: T): Omit<T, 'map'> {
  const { map: _map, ...rest } = maps;
  void _map;
  return rest;
}

/** a cloth's material for a bolt of it, its weave the heroes' cloth's */
export function clothOf(colour: number): LitMaterial {
  return new LitMaterial({ color: colour, roughness: 0.95, ...pbrMaterialMaps(cloth(), 1) });
}

/** Every mesh under `group` brought into it, its place kept, each geometry made alike (flat, its position, normal
 *  and uv, and colour where its material reads it) and casting, then merged by material (`mergeChildren`). */
export function settle(group: Node): void {
  group.updateMatrixWorld(true);
  const meshes: Mesh[] = [];
  group.traverse((object) => { if ((object as Mesh).isMesh && object !== group) meshes.push(object as Mesh); });
  for (const mesh of meshes) {
    group.attach(mesh);
    const material = mesh.material as LitMaterial;
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    for (const name of Object.keys(geometry.attributes)) {
      const kept = name === 'position' || name === 'normal' || name === 'uv' || (name === 'color' && material.vertexColors);
      if (!kept) geometry.deleteAttribute(name);
    }
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    if (!geometry.attributes.uv) geometry.setAttribute('uv', floats(new Float32Array(geometry.attributes.position.count * 2), 2));
    mesh.geometry = geometry;
    // (only what's big enough to be seen in a shadow casts one: every nail and rivet cast, they went into the room's
    // baked casters too, and the shop's triangles rose by half)
    geometry.computeBoundingSphere();
    mesh.castShadow = geometry.boundingSphere!.radius > CASTS_FROM && !material.side;
    mesh.receiveShadow = true;
  }
  for (const child of [...group.children]) if (!(child as Mesh).isMesh && !(child as Light).isLight) child.removeFromParent();
  mergeChildren(group);
}

/** the least a piece's bounding radius is to cast a shadow (m); a double-sided piece (feathers) never does */
const CASTS_FROM = 0.2;

/** a geometry's every vertex painted `colour` (a `color` attribute) */
function painted(geometry: Geometry, colour: Color): Geometry {
  const count = geometry.attributes.position.count, colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colours.set([colour.r, colour.g, colour.b], i * 3);
  geometry.setAttribute('color', floats(colours, 3));
  return geometry;
}

/** A mesh of `geometry` in `material` added to `parent` at `at`, turned `turn`. */
function put(parent: Node, geometry: Geometry, material: Material, at = V(0, 0, 0),
  turn: [number, number, number] = [0, 0, 0]): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.copy(at);
  mesh.rotation.set(...turn);
  parent.add(mesh);
  return mesh;
}

/** a small domed nail or rivet head, its face along +z */
const nailHead = (r: number): Geometry =>
  shapes.sphere(r, 6, 2, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.6);

// --- pegs ---

/** a peg turned from oak, its foot at the origin, out along +z `long`: a collar at the wall, a knob at its end */
function pegGeometry(long = 0.12): Geometry {
  return lathe([[0.001, 0], [0.012, 0.002], [0.011, 0.02], [0.009, long - 0.02], [0.014, long - 0.012], [0.012, long - 0.002],
    [0.001, long]], 10).rotateX(Math.PI / 2);
}

/** a peg's radius along its shank (m): what a thing resting on it sits on */
const PEG_R = 0.0095;

// --- shields ---

/** How a shield's planks are painted: halves, quarters, stripes of two colours, or one with a ring of the other. */
export type ShieldPaint = 'halves' | 'quarters' | 'stripes' | 'plain';

/** A round shield's look: its radius, its paint and two colours, its boss's metal. */
export interface ShieldLook {
  r: number;
  paint: ShieldPaint;
  colours: [number, number];
  brassBoss?: boolean;
}

/** how thick a shield's planks are, how deep its face is domed, and how wide a plank (m) */
const PLANK_THICK = 0.016, DOME = 0.018, PLANK_WIDE = 0.09;

/** The outline of a plank of a disc of radius `r` between x `a` and `b`, above y 0 (`upper`) or below it. */
function plankOutline(r: number, a: number, b: number, upper: boolean): Outline {
  const steps = 8, side = upper ? 1 : -1, points: Vec2[] = [];
  const at = (x: number) => side * Math.sqrt(Math.max(0, r * r - x * x));
  points.push(new Vec2(a, 0));
  for (let i = 0; i <= steps; i++) {
    const x = a + ((b - a) * i) / steps;
    points.push(new Vec2(x, at(x)));
  }
  points.push(new Vec2(b, 0));
  if (!upper) points.reverse();
  return new Outline(points);
}

/**
 * A round shield facing +z, its back on z 0, its middle at the origin: planks side by side (a hair apart, each a
 * little off the next in tone), domed, painted as `look` says over the wood's grain, worn pale toward the rim; an iron
 * rim clenched over the edge and nailed through, and a domed boss on a flange riveted to the planks.
 */
export function roundShield(A: ArmsMats, look: ShieldLook, seed: number): Node {
  const g = new Node(), r = look.r, rng = mulberry(seed);
  const colours = look.colours.map((c) => new Color(c));
  const count = Math.max(5, Math.round((r * 2) / PLANK_WIDE)), wide = (r * 2) / count;
  for (let k = 0; k < count; k++) {
    const a = -r + k * wide + 0.0015, b = -r + (k + 1) * wide - 0.0015;
    for (const upper of [true, false]) {
      const which = look.paint === 'halves' ? (k < count / 2 ? 0 : 1)
        : look.paint === 'quarters' ? ((k < count / 2) === upper ? 0 : 1)
          : look.paint === 'stripes' ? k % 2 : 0;
      const tone = colours[which].clone().multiplyScalar(0.86 + rng() * 0.22);
      const plank = shapes.extrude(plankOutline(r - 0.004, a, b, upper), { depth: PLANK_THICK, bevelEnabled: false,
        curveSegments: 4 });
      // (domed: each point forward by how near the middle it is; the uv in metres along the grain, up the plank)
      const p = plank.attributes.position, uv = plank.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), d = (x * x + y * y) / (r * r);
        p.setZ(i, p.getZ(i) + DOME * (1 - d));
        uv.setXY(i, x * 1.2 + k * 0.37, y * 1.2);
      }
      plank.computeVertexNormals();
      put(g, painted(plank, tone), A.planks);
    }
  }
  // (the rim: an iron band clenched over the edge, front and back, nailed through every 8 cm or so)
  const front = PLANK_THICK + 0.002, lip = 0.014;
  const rim = lathe([[r - lip, -0.002], [r + 0.003, -0.001], [r + 0.006, PLANK_THICK / 2], [r + 0.003, front], [r - lip, front + 0.001]], 30);
  put(g, rim.rotateX(Math.PI / 2), A.iron);
  const nails = Math.round((Math.PI * 2 * r) / 0.08);
  for (let k = 0; k < nails; k++) {
    const angle = (k / nails) * Math.PI * 2;
    put(g, nailHead(0.0045), A.iron, V(Math.cos(angle) * (r - lip / 2), Math.sin(angle) * (r - lip / 2), front + 0.001));
  }
  // (the boss: a flange and a dome on a short neck, a rivet through the flange at each quarter and between)
  const boss = r * 0.3, z0 = PLANK_THICK + DOME;
  const metal = look.brassBoss ? A.weapon.brass : A.iron;
  const dome = lathe([[boss * 1.04, 0], [boss, 0.004], [boss * 0.72, 0.006], [boss * 0.7, boss * 0.26], [boss * 0.66, boss * 0.42],
    [boss * 0.56, boss * 0.6], [boss * 0.32, boss * 0.74], [0.001, boss * 0.78]], 16);
  put(g, dome.rotateX(Math.PI / 2), metal, V(0, 0, z0 - 0.002));
  for (let k = 0; k < 6; k++) {
    const angle = (k / 6) * Math.PI * 2 + Math.PI / 6;
    put(g, nailHead(0.006), metal, V(Math.cos(angle) * boss * 0.86, Math.sin(angle) * boss * 0.86, z0 + 0.003));
  }
  return g;
}

/** how far either side of straight down the pegs under a hung shield stand (rad) */
const SHIELD_PEGS = 0.62;

/**
 * A round shield hung on a wall (its frame: x along it, +z into the room) at (x, y), turned `turn` about its middle:
 * its back on the wall, its rim resting on two oak pegs under it, either side of straight down, their knobs out past
 * its face. Returns the shield's group (the pegs are its frame's).
 */
export function shieldOnPegs(frame: Node, A: ArmsMats, M: Mats, look: ShieldLook, seed: number, x: number,
  y: number, turn = 0): Node {
  const shield = roundShield(A, look, seed);
  shield.position.set(x, y, 0.002);
  shield.rotation.z = turn;
  frame.add(shield);
  // (each peg's collar under the rim's edge, touching it: its middle the rim's radius and the collar's 1.15 cm out
  // from the shield's middle)
  const out = look.r + 0.006 + 0.0115;
  for (const side of [-1, 1]) {
    const angle = -Math.PI / 2 + side * SHIELD_PEGS;
    put(frame, pegGeometry(0.075), M.oak, V(x + Math.cos(angle) * out, y + Math.sin(angle) * out, 0));
  }
  return shield;
}

// --- swords, axes, a spear ---

/** One of the warrior's own weapons, as his smith makes it (`sword`, `axe` in models/weapons.ts), built along its
 *  grip's +y from where a hand holds it, its flats facing ±z. */
export function smithed(A: ArmsMats, make: typeof sword | typeof axe): Node {
  const g = new Node();
  const w = new Sculpt();
  make(w, g, A.weapon);
  w.build();
  return g;
}

/** a sword's length from where it's held to its point (models/weapons.ts `sword`: its hilt from 0.1 down, its pommel
 *  under 0.13 below, its blade from 0.12 up 0.94) and its pommel's foot */
export const SWORD_POINT = 1.06, SWORD_FOOT = -0.15;

/**
 * Two swords crossed behind a round shield, hung on a wall (its frame: x along it, +z into the room, its face at z
 * 0) at (x, y): the swords' flats on the wall, their hilts out over the shield's top, their points under its foot,
 * the shield on their blades. Returns the display's group.
 */
export function crossedSwords(frame: Node, A: ArmsMats, x: number, y: number, look: ShieldLook): Node {
  const g = new Node();
  g.position.set(x, y, 0);
  frame.add(g);
  const cross = 0.62, mid = (SWORD_POINT + SWORD_FOOT) / 2;
  for (const side of [-1, 1]) {
    const s = smithed(A, sword);
    // (point down, turned off the vertical, its middle on the shield's middle; its flats' half-thickness off the wall)
    s.rotation.set(0, 0, Math.PI + side * cross);
    const along = V(0, mid, 0).applyEuler(s.rotation);
    s.position.set(-along.x, -along.y, 0.019 + (side > 0 ? 0.013 : 0));
    g.add(s);
  }
  const shield = roundShield(A, look, Math.round(x * 100 + y * 10));
  shield.position.z = 0.047;
  g.add(shield);
  return g;
}

/** A spear along +y from its butt: an ash haft with an iron shoe, a socket bound on, and a leaf blade with a midrib. */
export function spear(A: ArmsMats, long = 1.9): Node {
  const g = new Node();
  put(g, lathe([[0.001, 0], [0.016, 0.004], [0.019, 0.06], [0.0185, long * 0.6], [0.017, long - 0.04], [0.001, long]], 10), A.weapon.wood);
  put(g, lathe([[0.001, -0.03], [0.012, -0.024], [0.02, 0.0], [0.0205, 0.06], [0.018, 0.07]], 10), A.iron);
  // (the socket tapering up into the blade, two rings round its foot)
  put(g, lathe([[0.019, long - 0.12], [0.0205, long - 0.11], [0.017, long - 0.02], [0.011, long + 0.04]], 10), A.weapon.dark);
  for (const y of [long - 0.11, long - 0.085]) put(g, shapes.torus(0.021, 0.0028, 5, 14).rotateX(Math.PI / 2), A.iron, V(0, y, 0));
  const leaf: [number, number][] = [[0.001, 0], [0.026, 0.05], [0.038, 0.12], [0.034, 0.18], [0.018, 0.25], [0.001, 0.3]];
  put(g, lathe(leaf, 4).rotateY(Math.PI / 4).scale(1, 1, 0.18), A.weapon.blade, V(0, long + 0.02, 0));
  put(g, lathe([[0.006, 0], [0.007, 0.06], [0.004, 0.22], [0.001, 0.29]], 6).scale(1, 1, 0.8), A.weapon.dark, V(0, long + 0.02, 0));
  return g;
}

/** the rack's pegs: either side of a sword's blade and of an axe's haft (their middles, m), and how far out of their
 *  rail they reach */
const BLADE_PEGS = 0.056, HAFT_PEGS = 0.035, RACK_PEG = 0.12;

/** a weapon hung on two pegs `apart` either side of its middle: how far under its grip (its group's origin) it comes
 *  down onto each, left and right (worked out from the weapon as made, `lowestOf`, over a peg's width) */
function restsAt(steel: Material, weapon: Node, apart: number): [number, number] {
  const g = new Node();
  g.add(weapon);
  const left = lowestOf(g, steel, -apart, PEG_R), right = lowestOf(g, steel, apart, PEG_R);
  weapon.removeFromParent();
  return [left, right];
}

/**
 * The weapon rack against a wall (its frame, facing +z) at x, as an armoury's is: two posts and two rails fixed to
 * the wall, a pair of oak pegs out of the top rail for each weapon, and the lower rail's pegs either side of each
 * blade to keep it from swinging. Three swords hang point down by their guards' quillons on their pegs, two axes by
 * their heads, the haft down between the pegs, each a hand clear of the next, so any one is lifted off and out; a
 * spear stands at its end, its butt in a socket block on the floor and its shaft through an iron hoop off the post.
 * Each is the warrior's smith's own make (`smithed`). Its arms are settled into a group of their own in the frame;
 * each hung weapon is recorded as resting on its pegs (`restRecord`).
 */
export function armsRack(room: Node, frame: Node, M: Mats, A: ArmsMats, x: number): Node {
  const W = 2.2, top = 1.22, low = 0.46, rail = 0.07, railD = 0.035;
  const rack = new Node();
  rack.name = 'rack arms';
  frame.add(rack);
  for (const sx of [-1, 1]) box(rack, 0.08, 1.5, rail, x + sx * (W / 2 - 0.04), 0, rail / 2, M.timber);
  for (const y of [top, low]) box(rack, W - 0.16, 0.07, railD, x, y, rail + railD / 2, M.timber);
  const face = rail + railD, hang = face + RACK_PEG * 0.55;
  const pegsAt = (px: number, y: number, apart: number, lift: readonly [number, number] = [0, 0]) => {
    [-1, 1].forEach((side, i) => put(rack, pegGeometry(RACK_PEG), M.oak, V(px + side * apart, y + lift[i], face)));
  };
  const pegY = top + 0.035;
  // (a sword turned point down rests on its quillons either side of the blade, alike; the lower pegs stand either side
  // of its blade too, with room to lift it off)
  const swordAt = pegY + PEG_R - Math.min(...restsAt(A.weapon.steel, turnedOver(smithed(A, sword)), BLADE_PEGS));
  // (an axe's head comes down further on one side of its haft than the other: each peg under its own side, the two
  // about the rail's middle)
  const [left, right] = restsAt(A.weapon.steel, smithed(A, axe), HAFT_PEGS);
  const axeAt = pegY + PEG_R - (left + right) / 2;
  const axeLift = [(left - right) / 2, (right - left) / 2] as const;
  const hung: [Node, string][] = [];
  [-0.86, -0.52, -0.18].forEach((dx, i) => {
    const s = turnedOver(smithed(A, sword));
    s.position.set(x + dx, swordAt, hang);
    rack.add(s);
    pegsAt(x + dx, pegY, BLADE_PEGS);
    pegsAt(x + dx, low + 0.035, BLADE_PEGS);
    hung.push([s, `a sword on the rack (${i + 1})`]);
  });
  [0.24, 0.64].forEach((dx, i) => {
    const a = smithed(A, axe);
    a.position.set(x + dx, axeAt, hang);
    rack.add(a);
    pegsAt(x + dx, pegY, HAFT_PEGS, axeLift);
    hung.push([a, `an axe on the rack (${i + 1})`]);
  });
  // (the spear: upright at the rack's end, its butt in a block on the floor, its shaft through a hoop on a bar)
  const sx = x + 0.95;
  put(rack, lathe([[0.06, 0], [0.06, 0.05], [0.05, 0.07], [0.028, 0.07], [0.026, 0.035], [0.001, 0.035]], 14), M.timber, V(sx, 0, hang));
  const s = spear(A);
  s.position.set(sx, 0.035 + 0.03, hang);
  rack.add(s);
  put(rack, shapes.box(0.014, 0.018, hang - face), M.iron, V(sx, top + 0.035, (face + hang) / 2 - 0.012));
  put(rack, shapes.torus(0.03, 0.004, 5, 16).rotateX(Math.PI / 2), M.iron, V(sx, top + 0.035, hang));
  for (const [thing, name] of hung) restRecord(room, thing, name, [M.oak]);
  settle(rack);
  return rack;
}

/** The warrior's sword made in materials of its own (`W`: a showpiece's polish and gold), `k` its size, hung point
 *  down by its quillons on two pegs in `peg` at (x, pegY) of `parent` (a board: +z out of it, its face at `face`), the
 *  pegs out of the board, the sword on them clear of its face. Returns the sword's group (its frame the sword's own,
 *  turned over: a gem set on it goes in that frame). */
export function swordOnPegs(parent: Node, W: WeaponMaterials, peg: Material, x: number, pegY: number,
  face: number, k = 1): Node {
  const make = () => {
    const g = new Node(), w = new Sculpt();
    sword(w, g, W);
    w.build();
    g.scale.setScalar(k);
    return turnedOver(g);
  };
  const apart = BLADE_PEGS * k;
  const s = make();
  s.position.set(x, pegY + PEG_R - Math.min(...restsAt(W.steel, make(), apart)), face + 0.035);
  parent.add(s);
  for (const side of [-1, 1]) put(parent, pegGeometry(0.065), peg, V(x + side * apart, pegY, face));
  return s;
}

/** a weapon made along +y turned point down, its flats still facing ±z */
function turnedOver(weapon: Node): Node {
  weapon.rotation.z = Math.PI;
  return weapon;
}

// --- the bow, its arrows and their quiver ---

/** The ranger's own recurve bow (models/bow.ts), braced and at rest, no arrow on its string: its frame the bow's
 *  (+y up its limbs, +z its back, the grip's pivot at the origin). */
export function restingBow(A: ArmsMats): Node {
  const bow = new Bow(A.bow);
  bow.set(0);
  for (const arrow of bow.arrows) arrow.removeFromParent();
  bow.group.updateMatrixWorld(true);
  return bow.group;
}

/**
 * The bow hung level on two pegs on a wall (its frame) at (x, y): its limbs along the wall, its back up, the string
 * under it, the pegs through between the string and the limbs. Returns the display's group.
 */
export function bowOnPegs(frame: Node, A: ArmsMats, M: Mats, x: number, y: number): Node {
  const g = new Node();
  g.position.set(x, y, 0);
  frame.add(g);
  const bow = restingBow(A);
  bow.name = 'resting bow';
  // (its limbs' plane along the wall, then laid level: its back (+z) up, its limbs along the wall)
  bow.rotation.set(0, Math.PI / 2, Math.PI / 2, 'ZYX');
  bow.position.set(0, 0, 0.07);
  g.add(bow);
  // (each peg turned from oak, its foot in the wall, a knob at its end, under the limbs a third of the way out, its top
  // on the limb's belly as the limb lies there)
  for (const side of [-1, 1]) {
    put(g, pegGeometry(), M.oak, V(side * PEG_OUT, lowestOf(g, A.bow.limb, side * PEG_OUT, PEG_R) - PEG_R, 0));
  }
  return g;
}

/** how far out along the bow its pegs stand (m) */
const PEG_OUT = 0.3;

/** The lowest point in `g`'s frame of what's drawn in `material` within `within` of x `x` (where a peg meets a limb,
 *  a guard or an axe's head). */
function lowestOf(g: Node, material: Material, x: number, within = 0.02): number {
  g.updateMatrixWorld(true);
  const toG = g.matrixWorld.clone().invert(), point = new Vec3();
  let lowest = Infinity;
  g.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || mesh.material !== material) return;
    const p = mesh.geometry.attributes.position, toHere = toG.clone().multiply(mesh.matrixWorld);
    for (let i = 0; i < p.count; i++) {
      point.fromBufferAttribute(p, i).applyMatrix4(toHere);
      if (Math.abs(point.x - x) < within) lowest = Math.min(lowest, point.y);
    }
  });
  return Number.isFinite(lowest) ? lowest : 0;
}

/**
 * A quiver of arrows hung by its strap from a peg on a wall (its frame) at (x, y), the peg's middle: a body of tanned
 * leather flaring a little to its mouth, a rolled collar, a hard cap on its foot, two tooled bands riveted round it, a
 * stitched seam down its side; its strap riveted to both bands on one side, its loop up over the peg beside the
 * arrows' feathers and lying on its shank, the quiver hanging under it as its weight leans it; eight fletched arrows
 * standing in it, their feathers and nocks out of its mouth. Returns the display's group (its strap named
 * `quiver strap`).
 */
export function quiver(frame: Node, A: ArmsMats, M: Mats, x: number, y: number): Node {
  const g = new Node();
  g.position.set(x, y, 0);
  frame.add(g);
  put(g, pegGeometry(0.1), M.oak);
  const body = new Node();
  // (its mouth down and to the side of the peg, leant as it hangs: its weight under the peg, its back on the wall)
  const H = 0.6, R = 0.05;
  body.rotation.z = 0.2;
  body.position.set(-0.09, -0.2, 0.065);
  g.add(body);
  put(body, lathe([[0.001, -H], [R * 0.8, -H], [R * 0.86, -H + 0.04], [R * 0.95, -0.2], [R, 0], [R * 1.03, 0.006]], 22), A.hide);
  // (the mouth's rolled collar, its foot's hard cap)
  put(body, shapes.torus(R * 1.02, 0.007, 6, 22).rotateX(Math.PI / 2), A.hideDark, V(0, 0.004, 0));
  put(body, lathe([[0.001, -H - 0.006], [R * 0.84, -H - 0.006], [R * 0.9, -H + 0.004], [R * 0.9, -H + 0.04], [R * 0.86, -H + 0.046]], 22), A.hideDark);
  // (two bands round it, a brass rivet at the front and either side of each)
  const bands = [-0.12, -0.38];
  const bandR = (band: number) => R * (band > -0.2 ? 0.985 : 0.92) + 0.0045;
  for (const band of bands) {
    const r = bandR(band) - 0.0045;
    put(body, lathe([[r + 0.003, band - 0.012], [r + 0.0045, band - 0.008], [r + 0.0045, band + 0.008], [r + 0.003, band + 0.012]], 22), A.hideDark);
    for (const angle of [Math.PI / 2, Math.PI / 2 + 1.1, Math.PI / 2 - 1.1]) {
      put(body, nailHead(0.004), M.brass, V(Math.cos(angle) * (r + 0.004), band, Math.sin(angle) * (r + 0.004)), [0, Math.PI / 2 - angle, 0]);
    }
  }
  // (the seam down its side: a welt and its stitches)
  const seam = Math.PI * 0.18;
  put(body, shapes.box(0.006, H - 0.06, 0.004), A.hideDark, V(Math.cos(seam) * R * 0.97, -H / 2 + 0.01, Math.sin(seam) * R * 0.97), [0, Math.PI / 2 - seam, 0]);
  for (let k = 0; k < 16; k++) {
    const yy = -H + 0.05 + k * 0.027, r = R * (0.86 + 0.14 * (1 + yy / H));
    put(body, shapes.box(0.0016, 0.009, 0.0016), A.cord, V(Math.cos(seam) * (r + 0.002), yy, Math.sin(seam) * (r + 0.002)), [0, Math.PI / 2 - seam, 0.4]);
  }
  // (its strap: riveted to each band's side toward the peg, both runs up to the peg, over its shank and down)
  body.updateMatrix();
  const onBand = (band: number) => V(bandR(band), band, 0).applyMatrix4(body.matrix);
  const upper = onBand(bands[0]), lower = onBand(bands[1]);
  const lift = PEG_R + STRAP.thick / 2, over = V(0, lift, STRAP.at);
  const path = [
    upper, upper.clone().lerp(over, 0.5).add(V(-0.004, 0, 0)), V(-0.014, lift - 0.006, STRAP.at), over,
    V(0.014, lift - 0.006, STRAP.at), lower.clone().lerp(over, 0.55).add(V(0.006, 0, 0)), lower,
  ];
  // (the runs come from the quiver's side, at its middle's depth, to the peg's shank)
  path[0].z = path[6].z = body.position.z;
  path[1].z = path[5].z = (body.position.z + STRAP.at) / 2;
  const strap = put(g, ribbon(new CatmullRom3(path), STRAP.wide, STRAP.thick, 48), A.hide);
  strap.name = 'quiver strap';
  for (const at of [upper, lower]) put(g, nailHead(0.005), M.brass, at.clone().add(V(0.003, 0, 0)), [0, Math.PI / 2, 0]);
  // (eight arrows, their heads down in it, each leaning a little its own way; their nocks a hand out of its mouth)
  const arrow = arrowGeometry(), rng = mulberry(7);
  for (let k = 0; k < 8; k++) {
    const angle = k * 2.4, d = k === 0 ? 0 : 0.022 + (k % 2) * 0.012;
    const lean = 0.03 + rng() * 0.05;
    // (its head (+z) turned down, then leant and spun about the quiver's length)
    const mesh = put(body, arrow, A.fletched, V(Math.cos(angle) * d, ARROW_OUT - 0.48 - rng() * 0.03, Math.sin(angle) * d * 0.8));
    mesh.rotation.set(Math.PI / 2 + Math.sin(angle) * lean, rng() * Math.PI * 2, -Math.cos(angle) * lean, 'YXZ');
  }
  return g;
}

/** the quiver's strap: how wide and thick (m), and how far out along its peg it lies */
const STRAP = { wide: 0.018, thick: 0.004, at: 0.05 };

/** A flat strap `wide` by `thick` along `curve`: its width along z (out of the wall) where it goes over a peg, at its
 *  middle, so it lies flat on the peg's top, turning to lie flat along the wall on its runs down from there (its
 *  width across them in the wall's plane); its ends closed. */
function ribbon(curve: Curve<Vec3>, wide: number, thick: number, steps: number): Geometry {
  const positions: number[] = [], index: number[] = [];
  const out = V(0, 0, 1), across = V(0, 0, 0), flat = V(0, 0, 0), tangent = V(0, 0, 0), normal = V(0, 0, 0), point = V(0, 0, 0);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    curve.getPoint(t, point);
    curve.getTangent(t, tangent);
    // (across the run in the wall's plane, turned to across the peg near the middle)
    flat.crossVectors(tangent, out).normalize();
    const turn = Maths.smoothstep(Math.abs(t - 0.5), 0.05, 0.16);
    across.copy(out).lerp(flat, turn).normalize();
    normal.crossVectors(across, tangent).normalize();
    for (const [w, h] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      positions.push(point.x + across.x * w * wide / 2 + normal.x * h * thick / 2,
        point.y + across.y * w * wide / 2 + normal.y * h * thick / 2,
        point.z + across.z * w * wide / 2 + normal.z * h * thick / 2);
    }
  }
  for (let i = 0; i < steps; i++) {
    for (let side = 0; side < 4; side++) {
      const a = i * 4 + side, b = i * 4 + ((side + 1) % 4), c = a + 4, d = b + 4;
      index.push(a, b, d, a, d, c);
    }
  }
  const last = steps * 4;
  index.push(0, 2, 1, 0, 3, 2, last, last + 1, last + 2, last, last + 2, last + 3);
  const geometry = new Geometry();
  geometry.setAttribute('position', floats(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** how far the arrows' nocks stand out of the quiver's mouth (m: the ranger's stand 28 cm out of his) */
const ARROW_OUT = 0.36;

// --- sacks and cloth ---

/**
 * A sack of grain `r` round, standing on the floor at its origin: burlap filled and slumped, wide at its foot,
 * creased in folds up to a gathered neck tied round with cord, its mouth's frill standing over the tie, the cord's
 * ends hanging. Rumpled by noise of its own `seed`.
 */
export function sack(A: ArmsMats, r: number, seed: number): Node {
  const g = new Node();
  const h = r * 2.5, neck = h * 0.78;
  const profile: [number, number][] = [
    [0.001, 0], [r * 0.9, 0.005], [r * 1.08, r * 0.12], [r * 1.12, r * 0.45], [r * 1.04, h * 0.42], [r * 0.82, h * 0.6],
    [r * 0.42, neck - r * 0.08], [r * 0.2, neck], [r * 0.24, neck + r * 0.06], [r * 0.38, neck + r * 0.22], [r * 0.42, neck + r * 0.3],
  ];
  const geo = lathe(profile, 20);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), angle = Math.atan2(z, x), out = Math.hypot(x, z);
    if (out < 1e-3) continue;
    // (folds gathered toward the neck, a rumple over all of it, the frill's edge torn)
    const toNeck = Maths.smoothstep(y, h * 0.35, neck), frill = Maths.smoothstep(y, neck, neck + r * 0.3);
    const fold = Math.sin(angle * 9 + seed) * (0.08 * toNeck + 0.16 * frill);
    const rumple = (valueNoise3(x * 9, y * 9, z * 9, seed) - 0.5) * 0.12 + (valueNoise3(x * 22, y * 22, z * 22, seed + 1) - 0.5) * 0.04;
    const k = 1 + fold + rumple * (1 - frill * 0.5);
    p.setXYZ(i, x * k, y + (y > 0.01 ? rumple * r * 0.3 : 0), z * k);
    uv.setXY(i, uv.getX(i) * (Math.PI * 2 * r) * 2, uv.getY(i) * h * 2);
  }
  geo.computeVertexNormals();
  put(g, geo, A.burlap);
  // (its mouth's frill closed over, a little under its edge)
  put(g, shapes.circle(r * 0.3, 14).rotateX(-Math.PI / 2), A.burlap, V(0, neck + r * 0.16, 0));
  // (the cord round its neck, twice, and its two ends hanging down its side)
  for (const dy of [-0.004, 0.006]) put(g, shapes.torus(r * 0.22, 0.006, 5, 16).rotateX(Math.PI / 2), A.cord, V(0, neck + dy, 0));
  for (const side of [-1, 1]) {
    const end = new CatmullRom3([V(r * 0.22, neck, 0), V(r * 0.3, neck - r * 0.15, side * 0.02), V(r * 0.42, neck - r * 0.38, side * 0.035)]);
    put(g, shapes.tube(end, 6, 0.005, 4, false), A.cord);
  }
  return g;
}

/**
 * A bolt of cloth `long` along x, `r` round, lying with its middle at its origin: the cloth wound on itself round a
 * wooden core, each end showing its layers as rings round the core, the loose end lying back over the roll.
 */
export function clothBolt(cloth: Material, M: Mats, r: number, long: number): Node {
  const g = new Node();
  put(g, shapes.cylinder(r, r, long, 20, 1, true).rotateZ(Math.PI / 2), cloth);
  // (each end: the wound layers as shallow steps round the core, its hole and the core's end in it)
  const layers: [number, number][] = [[0.014, 0]];
  for (let k = 1; k <= 3; k++) {
    const ring = 0.014 + ((r - 0.014) * k) / 3;
    layers.push([ring - 0.002, k % 2 ? -0.003 : -0.001], [ring, k % 2 ? -0.001 : -0.003]);
  }
  for (const side of [-1, 1]) {
    put(g, lathe(layers.map(([rr, dz]) => [rr, -dz] as [number, number]).reverse(), 14).rotateZ(-side * Math.PI / 2), cloth, V(side * long / 2, 0, 0));
    put(g, shapes.cylinder(0.012, 0.012, 0.02, 10).rotateZ(Math.PI / 2), M.oak, V(side * (long / 2 + 0.006), 0, 0));
  }
  // (the loose end: a flap of the cloth lying over the roll's top and down its front a little)
  const flap = shapes.cylinder(r + 0.002, r + 0.002, long * 0.98, 12, 1, true, Math.PI * 0.1, Math.PI * 0.5).rotateZ(Math.PI / 2);
  put(g, flap, cloth);
  return g;
}

// --- the strongbox ---

/**
 * A strongbox of oak boards `w` by `h` by `d` (its foot at its origin, its front +z): the boards of its sides and
 * its lid's a hair apart, iron straps round it and over its lid, its corners bound, a hasp and a padlock at the
 * front, a ring on each end to carry it by.
 */
export function strongbox(M: Mats, A: ArmsMats, w: number, h: number, d: number): Node {
  // (its boards in the room's oak, paler than its panelling: the panel's dark under the dark iron read as one block)
  const board = M.oak;
  const g = new Node();
  const lid = 0.07, body = h - lid, rows = 3;
  // (the body's boards, three a side, and its floor)
  for (let k = 0; k < rows; k++) {
    const y = (k * body) / rows + 0.002, tall = body / rows - 0.004;
    for (const sz of [-1, 1]) put(g, shapes.box(w, tall, 0.025), board, V(0, y + tall / 2, sz * (d / 2 - 0.0125)));
    for (const sx of [-1, 1]) put(g, shapes.box(0.025, tall, d - 0.05), board, V(sx * (w / 2 - 0.0125), y + tall / 2, 0));
  }
  put(g, shapes.box(w - 0.05, 0.02, d - 0.05), M.timber, V(0, 0.01, 0));
  // (the lid: three boards over an overhang, its front's edge rounded by a strip under it)
  for (let k = 0; k < 3; k++) {
    put(g, shapes.box(w + 0.02, lid - 0.02, (d + 0.02) / 3 - 0.004), board, V(0, body + 0.02 + (lid - 0.02) / 2, -d / 2 - 0.01 + ((k + 0.5) * (d + 0.02)) / 3));
  }
  put(g, shapes.box(w + 0.03, 0.02, d + 0.03), M.timber, V(0, body + 0.01, 0));
  // (the straps: up the front, over the lid, down the back, at each quarter; a band round the body under the lid)
  for (const x of [-w / 3, 0, w / 3]) {
    for (const sz of [-1, 1]) {
      put(g, shapes.box(0.05, body, 0.006), A.iron, V(x, body / 2, sz * (d / 2 + 0.003)));
      put(g, shapes.box(0.05, lid, 0.006), A.iron, V(x, body + lid / 2, sz * (d / 2 + 0.013)));
    }
    put(g, shapes.box(0.05, 0.006, d + 0.032), A.iron, V(x, h + 0.003, 0));
    for (const y of [0.06, body * 0.5, body - 0.04, body + 0.04]) for (const sz of [-1, 1]) {
      put(g, nailHead(0.006), A.iron, V(x, y, sz * (d / 2 + 0.006)), [0, sz > 0 ? 0 : Math.PI, 0]);
    }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    // (each corner bound by an angle of iron up its height)
    put(g, shapes.box(0.006, body, 0.07), A.iron, V(sx * (w / 2 + 0.003), body / 2, sz * (d / 2 - 0.035)));
    put(g, shapes.box(0.07, body, 0.006), A.iron, V(sx * (w / 2 - 0.035), body / 2, sz * (d / 2 + 0.004)));
  }
  // (the hasp down over a staple, the padlock hung through it)
  put(g, shapes.box(0.05, 0.12, 0.008), A.iron, V(0, body - 0.02, d / 2 + 0.01));
  put(g, shapes.box(0.06, 0.07, 0.025), M.brass, V(0, body - 0.13, d / 2 + 0.02));
  put(g, shapes.torus(0.02, 0.005, 6, 12, Math.PI), A.iron, V(0, body - 0.095, d / 2 + 0.02));
  put(g, shapes.cylinder(0.004, 0.004, 0.012, 6).rotateX(Math.PI / 2), A.iron, V(0, body - 0.14, d / 2 + 0.034));
  // (a ring on each end on its staple)
  for (const sx of [-1, 1]) {
    put(g, shapes.torus(0.045, 0.007, 6, 16), A.iron, V(sx * (w / 2 + 0.012), body * 0.62, 0), [0, Math.PI / 2, 0.3]);
    put(g, shapes.box(0.012, 0.03, 0.03), A.iron, V(sx * (w / 2 + 0.008), body * 0.66, 0));
  }
  return g;
}

// --- lanterns ---

/**
 * A lantern's body round (0, 0, 0) its candle's foot: a square base with a lip, four corner posts, a band round its
 * middle, a pyramid roof vented under a cap, a ring on top to hang it by; its panes `pane` (glowing horn, no light of
 * its own) or open. `size` its width.
 */
export function lanternBody(parent: Node, M: Mats, at: Vec3, size = 0.2, pane?: Material): void {
  const half = size / 2, tall = size * 1.35;
  put(parent, shapes.box(size + 0.02, 0.025, size + 0.02), M.iron, at.clone().add(V(0, -0.012, 0)));
  put(parent, shapes.box(size, 0.012, size), M.iron, at.clone().add(V(0, 0.006, 0)));
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    put(parent, shapes.box(0.014, tall, 0.014), M.iron, at.clone().add(V(sx * half, tall / 2, sz * half)));
  }
  for (const y of [tall * 0.5, tall - 0.01]) {
    for (const [w, d, ox, oz] of [[size, 0.008, 0, half], [size, 0.008, 0, -half], [0.008, size, half, 0], [0.008, size, -half, 0]]) {
      put(parent, shapes.box(w, 0.008, d), M.iron, at.clone().add(V(ox, y, oz)));
    }
  }
  if (pane) {
    for (let k = 0; k < 4; k++) {
      const angle = (k * Math.PI) / 2;
      put(parent, shapes.plane(size - 0.012, tall - 0.02), pane, at.clone().add(V(Math.sin(angle) * (half - 0.002), tall / 2, Math.cos(angle) * (half - 0.002))), [0, angle, 0]);
    }
  }
  const roof = shapes.cone(half * 1.55, size * 0.6, 4, 1).rotateY(Math.PI / 4);
  put(parent, roof, M.iron, at.clone().add(V(0, tall + size * 0.3, 0)));
  put(parent, shapes.cylinder(0.018, 0.022, 0.03, 8), M.iron, at.clone().add(V(0, tall + size * 0.6, 0)));
  put(parent, shapes.torus(0.022, 0.005, 6, 14), M.iron, at.clone().add(V(0, tall + size * 0.6 + 0.035, 0)));
}

// --- what hangs on a wall, recorded for tools/lab `shop` ---

/** A thing hung on a wall as recorded (`hangRecord`): its name, its box in the room's frame, its wall's axis, the
 *  wall's face on it, and which way the room is from the wall. */
export interface HungThing {
  name: string;
  box: Box3;
  axis: 'x' | 'z';
  face: number;
  inward: 1 | -1;
  /** its points nearest the wall, one a cell of `HUNG_CELL` across the wall (dev builds: what `lab shop` casts from) */
  points?: Float32Array;
}

/** A thing resting on what holds it (a peg, a shelf, the scrolls under it) as recorded (`restRecord`): its name, the
 *  materials of what holds it, and points of its undersides, one a cell of `REST_CELL` (dev builds). */
export interface RestingThing {
  name: string;
  on: Material[];
  points?: Float32Array;
}

/** the cells a hung thing's and a resting thing's points are kept by (m) */
const HUNG_CELL = 0.02, REST_CELL = 0.005;

/** `thing`'s surface in `room`'s frame, the point furthest along `axis` by `sign` kept in each cell `cell` across the
 *  other two axes: its points nearest a wall, or its lowest. Its triangles' edges are walked a cell at a time, not
 *  its corners alone: a cylinder's corners are at its two ends, and a scroll lying along the one under it, longer than
 *  it, read as resting on nothing. */
function extremes(room: Node, thing: Node, axis: 0 | 1 | 2, sign: 1 | -1, cell: number): Float32Array {
  room.updateMatrixWorld(true);
  const toRoom = room.matrixWorld.clone().invert(), toHere = new Mat4();
  const [u, v] = [0, 1, 2].filter((i) => i !== axis);
  const kept = new Map<string, number[]>();
  const keep = (point: Vec3) => {
    const key = `${Math.floor(point.getComponent(u) / cell)},${Math.floor(point.getComponent(v) / cell)}`;
    const best = kept.get(key);
    if (!best || point.getComponent(axis) * sign > best[axis] * sign) kept.set(key, point.toArray());
  };
  const corners = [new Vec3(), new Vec3(), new Vec3()], along = new Vec3();
  thing.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    toHere.multiplyMatrices(toRoom, mesh.matrixWorld);
    const position = mesh.geometry.attributes.position, index = mesh.geometry.index;
    const count = index ? index.count : position.count;
    for (let t = 0; t + 2 < count; t += 3) {
      corners.forEach((corner, c) => corner.fromBufferAttribute(position, index ? index.getX(t + c) : t + c).applyMatrix4(toHere));
      for (let c = 0; c < 3; c++) {
        const from = corners[c], to = corners[(c + 1) % 3], steps = Math.ceil(from.distanceTo(to) / cell);
        for (let s = 0; s < steps; s++) keep(along.lerpVectors(from, to, s / steps));
      }
    }
  });
  return Float32Array.from([...kept.values()].flat());
}

/** `thing`'s undersides in `room`'s frame: points along the edges of each triangle facing down, a cell `cell` apart,
 *  one kept in each cell of space: where it can rest on something. Its lowest point under each cell of the floor
 *  alone lost a quiver's strap's top, lying on its peg, to its runs hanging under it. */
function undersides(room: Node, thing: Node, cell: number): Float32Array {
  room.updateMatrixWorld(true);
  const toRoom = room.matrixWorld.clone().invert(), toHere = new Mat4();
  const kept = new Map<string, number[]>();
  const corners = [new Vec3(), new Vec3(), new Vec3()], along = new Vec3();
  const triangle = new Triangle(), normal = new Vec3();
  thing.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    toHere.multiplyMatrices(toRoom, mesh.matrixWorld);
    const position = mesh.geometry.attributes.position, index = mesh.geometry.index;
    const count = index ? index.count : position.count;
    for (let t = 0; t + 2 < count; t += 3) {
      corners.forEach((corner, c) => corner.fromBufferAttribute(position, index ? index.getX(t + c) : t + c).applyMatrix4(toHere));
      triangle.set(corners[0], corners[1], corners[2]).getNormal(normal);
      if (normal.y > -0.2) continue;
      for (let c = 0; c < 3; c++) {
        const from = corners[c], to = corners[(c + 1) % 3], steps = Math.max(1, Math.ceil(from.distanceTo(to) / cell));
        for (let s = 0; s < steps; s++) {
          along.lerpVectors(from, to, s / steps);
          kept.set(along.toArray().map((x) => Math.floor(x / cell)).join(','), along.toArray());
        }
      }
    }
  });
  return Float32Array.from([...kept.values()].flat());
}

/** `thing`, resting on what's drawn in `on` (its pegs, a shelf), recorded on the room's group (`userData.rests`)
 *  before it's settled into its frame's merge: `lab shop` reads each down onto what holds it. */
export function restRecord(room: Node, thing: Node, name: string, on: Material[]): void {
  const rests = (room.userData.rests ??= []) as RestingThing[];
  rests.push({ name, on, points: import.meta.env.DEV ? undersides(room, thing, REST_CELL) : undefined });
}

/** `thing`, hung on the room's wall `side` (the room `half` across), recorded on the room's group (`userData.hung`)
 *  with its box as built, before it's settled into its frame's merge: `lab shop` reads each against its wall's face. */
export function hangRecord(room: Node, half: readonly [number, number], thing: Node, name: string,
  side: 'back' | 'front' | 'west' | 'east'): void {
  room.updateMatrixWorld(true);
  const box = boundsOf(thing, new Box3(), true).applyMatrix4(room.matrixWorld.clone().invert());
  const [hx, hz] = half;
  const wall = {
    west: { axis: 'x', face: -hx, inward: 1 }, east: { axis: 'x', face: hx, inward: -1 },
    back: { axis: 'z', face: -hz, inward: 1 }, front: { axis: 'z', face: hz, inward: -1 },
  } as const;
  const hung = (room.userData.hung ??= []) as HungThing[];
  const on = wall[side], axis = on.axis === 'x' ? 0 : 2;
  const points = import.meta.env.DEV ? extremes(room, thing, axis, on.inward > 0 ? -1 : 1, HUNG_CELL) : undefined;
  hung.push({ name, box, ...on, points });
}

// --- armour on its stand ---

/** A dome's shell `r` across and `h` high over its rim at y 0, its edge `EDGE` thick, its inside a face of its own. */
function shell(r: number, h: number, steps = 6, sides = 16): Geometry {
  const outside: [number, number][] = [], inside: [number, number][] = [];
  for (let k = 0; k <= steps; k++) {
    const a = (k / steps) * (Math.PI / 2);
    outside.push([Math.max(0.001, Math.cos(a) * r), Math.sin(a) * h]);
    inside.push([Math.max(0.001, Math.cos(a) * (r - EDGE)), Math.sin(a) * (h - EDGE)]);
  }
  return lathe([...inside.reverse(), ...outside], sides);
}

/** a plate's edge's thickness (m) */
const EDGE = 0.004;

/** a lathe of `profile` round y, its depth front to back `deep` of its width (a body's oval) */
const oval = (profile: [number, number][], deep: number, sides = 22): Geometry => lathe(profile, sides).scale(1, 1, deep);

/**
 * A harness of plate on a stand, its foot at its origin, facing +z: a post on a cross of four feet, a bar across
 * its shoulders; a breastplate with a ridge down its middle and a rolled neck, a fauld of three lames below it, each
 * riveted, a gorget, pauldrons of three lames each over the shoulders, and a bascinet with a visor, its slits and
 * breaths cut, and a mail aventail under it. `mail` hangs a skirt of mail under the fauld (a mannequin's suit). `plain`,
 * its pauldrons are on fewer faces, for where several stand (the castle's).
 */
export function armour(M: Pick<Mats, 'timber' | 'brass' | 'dark'>, A: Pick<ArmsMats, 'plate' | 'iron' | 'hideDark'>, mail?: Material, plain = false): Node {
  const g = new Node(), plate = A.plate;
  const shoulders = 1.36;
  // (the stand: a cross of feet, a post, the bar its shoulders hang on)
  for (const angle of [0, Math.PI / 2]) put(g, shapes.box(0.56, 0.05, 0.06), M.timber, V(0, 0.025, 0), [0, angle + Math.PI / 4, 0]);
  put(g, lathe([[0.04, 0.05], [0.036, 0.12], [0.03, 0.2], [0.028, shoulders]], 10), M.timber);
  put(g, shapes.box(0.42, 0.04, 0.04), M.timber, V(0, shoulders - 0.03, 0));
  // (the breastplate: a waist, a full chest, its top turned in to a rolled neck)
  const chest: [number, number][] = [[0.17, 0.86], [0.165, 0.92], [0.19, 1.04], [0.205, 1.16], [0.2, 1.24], [0.16, 1.32], [0.1, 1.36], [0.085, 1.37]];
  put(g, oval(chest, 0.72, 26), plate);
  // Chased ribs follow the taper of the cuirass. A brass sunburst sits on
  // a dark roundel, so its silhouette survives the firelight on the steel.
  for (const side of [-1, 1]) for (const a of [.32, .56, .8]) {
    const points = chest.slice(1, 7).map(([r, y]) => {
      const angle = side * (a * (.64 + (y - .92) * 1.36));
      return V(Math.sin(angle) * r, y, Math.cos(angle) * r * .72);
    });
    put(g, shapes.tube(new shapes.CatmullRom3(points), 9, .004, 4), a === .8 ? M.brass : A.iron);
  }
  const badge = new Node();
  badge.position.set(0, 1.184, .147);
  g.add(badge);
  put(badge, shapes.cylinder(.065, .067, .014, 24).rotateX(Math.PI / 2), M.dark);
  put(badge, shapes.torus(.064, .004, 4, 24), M.brass, V(0, 0, .007));
  for (let k = 0; k < 12; k++) {
    const a = k * Math.PI / 6;
    const point = shapes.octahedron(1).scale(.009, k % 2 ? .019 : .028, .005);
    put(badge, point, M.brass, V(.031 * Math.sin(a), .031 * Math.cos(a), .009), [0, 0, -a]);
  }
  put(badge, nailHead(.021), M.brass, V(0, 0, .012));
  put(g, oval([[.171, .89], [.173, .896], [.171, .922], [.176, .933]], .74), A.hideDark);
  for (const side of [-1, 1]) {
    put(g, shapes.box(.076, .007, .011), M.brass, V(0, .912 + side * .022, .13));
    put(g, shapes.box(.007, .045, .011), M.brass, V(.036 * side, .912, .13));
  }
  put(g, shapes.box(.042, .006, .008), M.brass, V(-.014, .912, .136));
  put(g, shapes.torus(0.088, 0.008, 6, 22).rotateX(Math.PI / 2).scale(1, 1, 0.75), plate, V(0, 1.37, 0));
  // (the fauld: three lames down from the waist, each a little wider, a rivet at its sides and its front)
  for (let k = 0; k < 3; k++) {
    const top = 0.87 - k * 0.055, r = 0.172 + k * 0.012;
    put(g, oval([[r - 0.004, top - 0.06], [r + 0.004, top - 0.055], [r, top]], 0.74, 22), plate);
    put(g, oval([[r + .005, top - .056], [r + .005, top - .05]], .74), M.brass);
    for (const angle of [Math.PI / 2, Math.PI / 2 + 1.2, Math.PI / 2 - 1.2]) {
      put(g, nailHead(0.005), M.brass, V(Math.cos(angle) * (r + 0.004), top - 0.03, Math.sin(angle) * (r + 0.004) * 0.74), [0, Math.PI / 2 - angle, 0]);
    }
  }
  if (mail) put(g, oval([[0.2, 0.42], [0.2, 0.5], [0.19, 0.7], [0.18, 0.72]], 0.76, 22), mail);
  // (the gorget: two short lames round the neck, inside the helm's foot: at 11 cm across the first came out through
  // the helm's sides under its rim, #932)
  for (let k = 0; k < 2; k++) put(g, oval([[0.104 - k * 0.012, 1.38 + k * 0.03], [0.098 - k * 0.012, 1.41 + k * 0.03]], 0.85, 18), plate);
  // (the pauldrons: three lames each, the largest on top, over the shoulder's end and down the arm, each a shell with
  // its edge's thickness: a cap of one face showed only its rim from below. Each is set down on the breastplate till
  // its rim rests on it (`restsOn`), each lame out from under the one over it: set at heights of their own, they stood
  // 3 to 15 cm over it, the bar and the wall seen through under them, "pieces floating apart from the body", #932)
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const size = 0.115 - k * 0.012, out = 0.17 + k * 0.03, tilt = 0.55 + k * 0.25;
      const y = restsOn(chest, 0.72, size, PAULDRON_DEEP, out, tilt);
      put(g, shell(size, size * 0.6, plain ? 3 : 6, plain ? 12 : 16).scale(1, 1, PAULDRON_DEEP), plate, V(side * out, y, 0), [0, 0, -side * tilt]);
      const trim = shapes.torus(size, .0045, plain ? 3 : 4, plain ? 12 : 18).rotateX(Math.PI / 2).scale(1, 1, PAULDRON_DEEP);
      put(g, trim, M.brass, V(side * out, y, 0), [0, 0, -side * tilt]);
    }
  }
  helm(g, M, A, 1.5);
  if (mail) put(g, oval([[0.125, 1.38], [0.118, 1.41], [0.114, 1.43]], 0.95, 20), mail);
  return g;
}

/** a pauldron's lame's depth front to back, of its width; how far its rim is sunk into the breastplate it rests on (m:
 *  a hair, so no line of light shows between them) */
const PAULDRON_DEEP = 0.85, PAULDRON_SEAT = 0.003;

/**
 * How high a pauldron's lame stands for its rim to rest on a breastplate lathed of `profile` (radius, height), `deep`
 * of its width front to back: the lame a `shell` `size` across, `lameDeep` of that front to back, its middle `out`
 * from the body's middle, tilted `tilt` out from upright (rad). The lowest it can stand with no point of its rim under
 * the plate's face, sunk `PAULDRON_SEAT` into it; what of its rim is out past the plate (over the arm) holds it up
 * nowhere.
 */
function restsOn(profile: readonly [number, number][], deep: number, size: number, lameDeep: number, out: number,
  tilt: number): number {
  let y = -Infinity;
  for (let k = 0; k < 64; k++) {
    const a = (k / 64) * Math.PI * 2, along = size * Math.cos(a);
    const x = out + along * Math.cos(tilt), z = size * lameDeep * Math.sin(a);
    const face = faceAt(profile, Math.hypot(x, z / deep));
    if (face !== null) y = Math.max(y, face + along * Math.sin(tilt) - PAULDRON_SEAT);
  }
  return y;
}

/** The height of a lathed profile's face where it's `r` round, from its top down (the first it meets coming down from
 *  over it); its top's height within its top's round (an open neck), none past its widest. */
function faceAt(profile: readonly [number, number][], r: number): number | null {
  const [topR, topY] = profile[profile.length - 1];
  if (r <= topR) return topY;
  for (let i = profile.length - 1; i > 0; i--) {
    const [r0, y0] = profile[i - 1], [r1, y1] = profile[i];
    if (r0 !== r1 && (r - r0) * (r - r1) <= 0) return y0 + ((r - r0) * (y1 - y0)) / (r1 - r0);
  }
  return null;
}

/** how far the great helm's front ridge stands out of its round (m), and how wide it runs either side (rad) */
const RIDGE = { out: 0.014, wide: 0.24 };

/**
 * A great helm, its brow at `head`, facing +z: a barrel of plate a little narrower side to side, its crown a low dome
 * on a riveted seam, drawn forward to a ridge down its face; two eye slits either side of the ridge under a brass brow
 * band, a cross of breaths on its right cheek, rivets round its foot where its lining is sewn, and a ring at its
 * crown for its crest.
 */
function helm(g: Node, M: Pick<Mats, 'brass' | 'dark'>, A: Pick<ArmsMats, 'plate' | 'iron'>, head: number): void {
  const shape = (sides: number, swell = 0) => {
    const profile: [number, number][] = [[0.116, head - 0.12], [0.12, head - 0.06], [0.121, head + 0.02], [0.119, head + 0.08],
      [0.114, head + 0.12], [0.1, head + 0.15], [0.07, head + 0.168], [0.001, head + 0.175]];
    const geometry = lathe(profile.map(([r, y]) => [r + swell, y] as [number, number]), sides);
    // (the face drawn forward to a ridge down its middle, fading out over the crown)
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), py = p.getY(i), pz = p.getZ(i), angle = Math.atan2(px, pz);
      const ridge = Math.max(0, 1 - Math.abs(angle) / RIDGE.wide) * Maths.smoothstep(head + 0.16, head + 0.1, py);
      const r = Math.hypot(px, pz) + RIDGE.out * ridge;
      p.setXYZ(i, Math.sin(angle) * r * 0.92, py, Math.cos(angle) * r * 1.04);
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  put(g, shape(28), A.plate);
  // (where on its round a point at `angle` (rad off its front) and height `y` stands, `out` proud of it)
  const onIt = (angle: number, y: number, out: number) => {
    const ridge = Math.max(0, 1 - Math.abs(angle) / RIDGE.wide) * Maths.smoothstep(head + 0.16, head + 0.1, y);
    const r = 0.121 + RIDGE.out * ridge + out;
    return V(Math.sin(angle) * r * 0.92, y, Math.cos(angle) * r * 1.04);
  };
  // (the eye slits: a dark band each side of the ridge, a lip of plate over each, the brow band above them)
  const sight = head + 0.035;
  put(g, shapes.box(.012, .188, .008), M.brass, V(0, head - .014, .139));
  put(g, shapes.torus(.118, .004, 4, 28).rotateX(Math.PI / 2).scale(.92, 1, 1.04), M.brass, V(0, head - .115, 0));
  for (const side of [-1, 1]) {
    for (const angle of [.2, .59, .98, 1.37]) {
      put(g, nailHead(.006), M.brass, onIt(side * angle, head + .092, -.002), [0, side * angle, 0]);
    }
  }
  for (const side of [-1, 1]) {
    const slit = shapes.cylinder(0.1225, 0.1225, 0.012, 10, 1, true, side > 0 ? 0.27 : -0.95, 0.68).scale(0.92, 1, 1.04);
    put(g, slit, M.dark, V(0, sight, 0));
    const lip = shapes.cylinder(0.1245, 0.1235, 0.006, 10, 1, true, side > 0 ? 0.27 : -0.95, 0.68).scale(0.92, 1, 1.04);
    put(g, lip, A.plate, V(0, sight + 0.009, 0));
  }
  put(g, shapes.torus(0.122, 0.005, 5, 32).rotateX(Math.PI / 2).scale(0.92, 1, 1.04), M.brass, V(0, head + 0.072, 0));
  // (the breaths: a cross of holes on the right cheek)
  for (const [da, dy] of [[0, 0], [0.12, 0], [-0.12, 0], [0, 0.022], [0, -0.022], [0.12, -0.044], [-0.12, -0.044], [0, -0.044]]) {
    const angle = -0.62 + da, at = onIt(angle, head - 0.045 + dy, 0.0005);
    put(g, shapes.cylinder(0.0035, 0.0035, 0.002, 6).rotateX(Math.PI / 2), M.dark, at, [0, angle, 0]);
  }
  // (rivets round its foot, and along the crown's seam)
  for (let k = 0; k < 14; k++) {
    const angle = (k / 14) * Math.PI * 2 + 0.11;
    put(g, nailHead(0.0042), M.brass, onIt(angle, head - 0.1, -0.002), [0, angle, 0]);
  }
  put(g, shapes.torus(0.1, 0.004, 5, 28).rotateX(Math.PI / 2).scale(0.92, 1, 1.04), A.plate, V(0, head + 0.15, 0));
  put(g, shapes.torus(0.012, 0.0035, 5, 12), M.brass, V(0, head + 0.188, 0));
}

/** where the nasal helm's rim is over its stand's foot (m) */
const HELM_RIM = 0.215;

/** the nasal helm's bowl's outside (radius, height over its rim): a cone drawn up to a point, as a spangenhelm's */
const BOWL: [number, number][] = [[0.092, 0], [0.093, 0.03], [0.088, 0.07], [0.071, 0.108], [0.044, 0.138], [0.016, 0.157], [0.001, 0.161]];

/** a lathe of `profile` from `from` round `sweep` (rad: x = r sin, z = r cos), a helm's depth front to back */
const slice = (profile: [number, number][], segments: number, from: number, sweep: number): Geometry =>
  shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), segments, from, sweep).scale(1, 1, 1.08);

/**
 * A nasal helm on its stand, its foot at the origin, facing +z: a turned stand and a carved wooden head on it; on the
 * head a bowl of smooth steel drawn up to a point, its brow band riveted round, four brass strips up it from the band
 * to a plume holder at its crown, a red plume in it; a nasal down from the band's front, and a cheek guard each side
 * hung from the band on two hinge knuckles. The helm sits on the head: its inside touches the head's crown round its
 * brow. Returns the helm alone too (for `restRecord`).
 */
export function helmOnStand(M: Mats, A: ArmsMats, plume: Material): { stand: Node; helm: Node } {
  const stand = new Node(), helm = new Node(), y0 = HELM_RIM;
  // (the stand: a base, a turned column, a collar; the head carved on its neck, widest where the helm's brow sits)
  put(stand, lathe([[0.001, 0], [0.058, 0], [0.06, 0.012], [0.05, 0.026], [0.03, 0.032], [0.02, 0.04], [0.016, 0.07], [0.02, 0.085],
    [0.03, 0.09], [0.03, 0.1], [0.001, 0.1]], 16), M.oak);
  // (the head as wide as the helm's inside a little over its brow, so the helm sits on it there: at 8.55 cm it stood
  // 6 mm over it, `lab shop`)
  const head: [number, number][] = [[0.001, -0.125], [0.026, -0.125], [0.03, -0.11], [0.034, -0.085], [0.05, -0.07], [0.068, -0.04],
    [0.0815, -0.005], [0.0885, 0.03], [0.087, 0.05], [0.078, 0.08], [0.06, 0.105], [0.035, 0.122], [0.001, 0.13]];
  put(stand, lathe(head, 24).scale(1, 1, 1.08), M.oak, V(0, y0, 0));
  // (the bowl: its outside, its rim's thickness, its inside; a band round its brow)
  const inside = BOWL.map(([r, y]) => [Math.max(0.001, r - 0.0035), Math.max(0, y - 0.0035)] as [number, number]).reverse();
  put(helm, slice([...inside, ...BOWL], 32, 0, Math.PI * 2), A.plate);
  put(helm, slice([[0.0905, -0.002], [0.0965, -0.001], [0.0975, 0.011], [0.097, 0.024], [0.092, 0.025]], 32, 0, Math.PI * 2), A.plate);
  // (rivets round the band, and up each strip)
  for (let n = 0; n < 16; n++) {
    const angle = (n / 16) * Math.PI * 2;
    put(helm, nailHead(0.0035), M.brass, V(Math.sin(angle) * 0.0975, 0.012, Math.cos(angle) * 0.0975 * 1.08), [0, angle, 0]);
  }
  // (four brass strips up the bowl from the band to the crown, each a narrow slice standing a hair proud)
  // (standing proud along the bowl's normal, out at its sides and up at its crown: out alone, they lay in the bowl's
  // nearly flat top, `lab decor --faces`)
  const strip = BOWL.map(([r, y]) => [r + 0.0015, y + 0.0015 * Math.min(1, y / 0.12)] as [number, number]).filter(([, y]) => y > 0.02);
  for (let n = 0; n < 4; n++) {
    const angle = (n / 4) * Math.PI * 2;
    put(helm, slice(strip, 2, angle - 0.09, 0.18), M.brass);
    for (const y of [0.05, 0.095]) {
      const r = radiusOf(BOWL, y) + 0.003;
      put(helm, nailHead(0.003), M.brass, V(Math.sin(angle) * r, y, Math.cos(angle) * r * 1.08), [0, angle, 0]);
    }
  }
  // (the plume holder at the crown: a socket, and a plume of red horsehair arching back from it)
  // (its foot sunk under the bowl's inside: at the bowl's top it lay in the bowl's inside face)
  put(helm, lathe([[0.001, 0.15], [0.011, 0.15], [0.011, 0.155], [0.009, 0.165], [0.008, 0.188], [0.01, 0.192], [0.007, 0.194], [0.001, 0.194]], 10), M.brass);
  for (let n = 0; n < 7; n++) {
    const lean = (n - 3) * 0.05, back = 0.07 + (n % 3) * 0.015;
    const curve = new CatmullRom3([V(0, 0.188, 0), V(lean * 0.4, 0.23, -0.01), V(lean, 0.255, -back * 0.6),
      V(lean * 1.4, 0.24, -back)]);
    put(helm, shapes.tube(curve, 8, 0.0055 - (n % 2) * 0.001, 5, false), plume);
  }
  // (the nasal: a tapering bar down from the band's front over the nose, its top riveted)
  const nasal = new Outline([new Vec2(-0.011, 0.02), new Vec2(0.011, 0.02), new Vec2(0.008, -0.07),
    new Vec2(0, -0.076), new Vec2(-0.008, -0.07)]);
  const bar = shapes.extrude(nasal, { depth: 0.003, bevelEnabled: false });
  put(helm, bar, A.plate, V(0, 0, 0.0975 * 1.08 - 0.0005), [-0.06, 0, 0]);
  put(helm, nailHead(0.0035), M.brass, V(0, 0.012, 0.0975 * 1.08 + 0.003));
  // (the cheek guards, each a curved plate hung from the band at its side and front on two hinge knuckles)
  for (const side of [-1, 1]) {
    const middle = side * 1.05;
    // (traced round from its inner top down its inside and up its outside, so its faces point out: the other way round
    // it was wound inside out, `lab decor --faces`)
    const guard: [number, number][] = [[0.0835, -0.05], [0.077, -0.095], [0.08, -0.095], [0.087, -0.05], [0.0905, 0], [0.0875, 0]];
    put(helm, slice(guard, 8, middle - 0.42, 0.84), A.plate);
    for (const off of [-0.25, 0.25]) {
      const angle = middle + off, r = 0.093;
      const knuckle = shapes.cylinder(0.0045, 0.0045, 0.018, 8).rotateZ(Math.PI / 2);
      put(helm, knuckle, A.iron, V(Math.sin(angle) * r, -0.002, Math.cos(angle) * r * 1.08), [0, angle, 0]);
    }
  }
  helm.position.y = y0;
  stand.add(helm);
  return { stand, helm };
}

/** The radius of a profile at height `y` (between its points). */
function radiusOf(profile: readonly [number, number][], y: number): number {
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1], [r1, y1] = profile[i];
    if (y >= y0 && y <= y1 && y1 > y0) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return profile[profile.length - 1][0];
}

/**
 * A wall lantern and its bracket (rooms.ts `lantern`'s `body`): a plate nailed to the wall, an arm out from it with a
 * scrolled brace under it, the lantern (`lanternBody`, open, its candle the kit's) hung by its ring from a hook at the
 * arm's end.
 */
export function bracketLantern(M: Mats): (g: Node, wall: Vec3, at: Vec3, out: Vec3) => void {
  return (g, wall, at, out) => {
    // (the arm just over the lantern's ring, its hook through it)
    const size = 0.17, ringTop = at.y + size * 1.35 + size * 0.6 + 0.04;
    const turn = Math.atan2(out.x, out.z), armY = ringTop + 0.035;
    const plate = put(g, shapes.box(0.07, 0.24, 0.012), M.iron, wall.clone().add(V(0, 0.16, 0)).addScaledVector(out, 0.006), [0, turn, 0]);
    plate.castShadow = false;
    for (const dy of [0.06, 0.26]) put(g, nailHead(0.007), M.iron, wall.clone().add(V(0, dy, 0)).addScaledVector(out, 0.012), [0, turn, 0]);
    const reach = at.clone().sub(wall).setY(0).length();
    const along = (d: number, y: number) => wall.clone().addScaledVector(out, d).setY(y);
    // (the arm, a flat bar out to its end turned down as a hook; the brace curling up from the plate's foot under it)
    put(g, shapes.tube(new CatmullRom3([along(0.01, armY), along(reach, armY), along(reach + 0.025, armY - 0.02),
      along(reach + 0.012, armY - 0.04)]), 10, 0.007, 4), M.iron);
    put(g, shapes.tube(new CatmullRom3([along(0.01, wall.y + 0.05), along(0.09, wall.y + 0.12),
      along(0.2, armY - 0.03), along(0.24, armY), along(0.2, armY + 0.02), along(0.17, armY - 0.01)]), 16, 0.005, 4), M.iron);
    lanternBody(g, M, at, size);
  };
}

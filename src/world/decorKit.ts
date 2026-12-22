// What Odo's curios (world/decor/<id>.ts, data/decor.ts) are built of: their metals, stones and velvets, made once and
// shared by every piece in both rooms (look-alike materials are one engine material, so a piece shown in the shop or
// the house of records asks for no pipeline the other hasn't), and the helpers their models are made with.
import { Color, Geometry, LitMaterial, Material, Mesh, Node, Quat, Vec2, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import type { Mats } from './rooms';

/**
 * A piece's model built into `g`: facing +z (its front to the room), its foot at y = 0 on the top it stands on, its
 * middle over the origin, within `PIECE_ROOM` (data/decor.ts). Its holder (a case, a stand, a bust, a dish) is part of
 * it, every part resting on the one under it. `M` is the room's materials, for what it shares with the room (its wood).
 */
export type DecorModel = (g: Node, M: Mats) => void;

/** The curios' own materials. */
export interface Fine {
  gold: LitMaterial; silver: LitMaterial; brass: LitMaterial;
  bronze: LitMaterial; pewter: LitMaterial; walnut: LitMaterial;
  steel: LitMaterial;
  marble: LitMaterial; veined: LitMaterial; wax: LitMaterial; pearl: LitMaterial;
  sand: LitMaterial; glass: LitMaterial; leather: LitMaterial;
  velvetRed: LitMaterial; velvetBlue: LitMaterial; velvetGreen: LitMaterial;
  ruby: LitMaterial; sapphire: LitMaterial; emerald: LitMaterial;
  amber: LitMaterial; amethyst: LitMaterial; garnet: LitMaterial;
  moonstone: LitMaterial;
  porcelain: LitMaterial; cobalt: LitMaterial; jade: LitMaterial; ebony: LitMaterial; ivory: LitMaterial;
  slate: LitMaterial; copper: LitMaterial; turquoise: LitMaterial; mirror: LitMaterial; rosewood: LitMaterial;
  fur: LitMaterial; parchment: LitMaterial;
  // (the battlegrounds' artifacts': old bone, the Thornwood's bark and moss, fallen iron, a glowing ichor and runes)
  bone: LitMaterial; thornwood: LitMaterial; moss: LitMaterial; meteor: LitMaterial; ichor: LitMaterial;
  rune: LitMaterial; greenstone: LitMaterial; fossil: LitMaterial;
  // (the finer pieces' painted ones, their colours in their corners (decorCarve.ts): a carved stone's, a bone's, a
  // cloth's or a sail's, a glaze's, a crystal's; and a wrought iron)
  paintedStone: LitMaterial; paintedMatte: LitMaterial; paintedGloss: LitMaterial; crystal: LitMaterial;
  iron: LitMaterial;
  // (silver and gilt engraved or chased: the cuts darker in their corners, satin as the jewellery's so none blooms)
  paintedSilver: LitMaterial; paintedGold: LitMaterial;
}

/** a cut stone: its colour deep in it, a glint off its facets, a little glow of its own so it reads in a dim room (as
 *  the shop's own gems are, world/houses/merchant.ts) */
const stone = (colour: number, glow = 0.2): LitMaterial => new LitMaterial({
  color: colour, roughness: 0.15, metalness: 0.25, flatShading: true,
  emissive: new Color(colour).multiplyScalar(glow), envMapIntensity: 1.4,
});
const metal = (colour: number, roughness: number, metalness = 1): LitMaterial =>
  new LitMaterial({ color: colour, metalness, roughness, envMapIntensity: 1.2 });
const matte = (colour: number, roughness = 0.95): LitMaterial =>
  new LitMaterial({ color: colour, roughness });

let fine: Fine | null = null;
/** The curios' materials, made at the first piece built. */
export function fineMats(): Fine {
  return (fine ??= {
    // (satin, not polished: polished, a candlestick's brass and a tray's gilt bloomed by the room's lamps, from play
    // "overbloom on props", `lab ui --states furnitureGlare`)
    gold: metal(0xe4b850, 0.5),
    silver: metal(0xd0d4dc, 0.5),
    brass: metal(0xbc9250, 0.6, 0.95),
    // (an old bronze, browned, its polish worn to a dull sheen)
    bronze: metal(0x8a5a30, 0.48, 0.9),
    pewter: metal(0x9c9c94, 0.62, 0.8),
    // (a blade's: brushed, not a mirror; in the silver, by the hearth's fire on the mantel, it blew out white)
    steel: metal(0xb8bcc4, 0.42, 0.85),
    walnut: matte(0x6e4426, 0.68),
    marble: new LitMaterial({ color: 0xd8d2c6, roughness: 0.3 }),
    // (a carved marble's: white, its grey veins in its vertex colours, painted by where each part is in the stone; a
    // faint cool fill of its own, as daylight from a window gives white stone, well under anything that blooms: the
    // rooms' firelight and the grade turned any pale colour tan, a cool white's too, 2.06 times as red as blue against
    // a warm white's 2.29; with the fill 1.59, a plain stone white's 2.88, `lab decor`'s tone of the bust)
    // (its ground a grey-white and its fill a third of what it was: near white with the fill as strong, the bust bloomed
    // on the menu's card and in the room, its face lost, from Kenneth's review of #1076)
    veined: new LitMaterial({ color: 0xffffff, roughness: 0.38, vertexColors: true, envMapIntensity: 0.9, emissive: 0x141c24 }),
    wax: matte(0xe6dcc0, 0.7),
    pearl: new LitMaterial({ color: 0xe6ddcc, roughness: 0.34, metalness: 0.1, envMapIntensity: 1 }),
    sand: matte(0xd8b878, 1),
    glass: new LitMaterial({ color: 0xdfe8f0, roughness: 0.04, metalness: 0.1, transparent: true,
      opacity: 0.22, depthWrite: false, envMapIntensity: 1.2 }),
    leather: matte(0x3a1a12, 0.6),
    velvetRed: matte(0x5a1420, 1),
    velvetBlue: matte(0x1a2448, 1),
    velvetGreen: matte(0x14301e, 1),
    ruby: stone(0xd0202c), sapphire: stone(0x2050e0), emerald: stone(0x20b050), amber: stone(0xe08a18, 0.4),
    amethyst: stone(0x9a4ae0), garnet: stone(0x8a0a1a, 0.35),
    moonstone: new LitMaterial({ color: 0xd4dce6, roughness: 0.26, metalness: 0.05,
      emissive: 0x30405a, emissiveIntensity: 0.3 }),
    porcelain: new LitMaterial({ color: 0xeef0f2, roughness: 0.12, metalness: 0.02, envMapIntensity: 1.6 }),
    cobalt: new LitMaterial({ color: 0x1c3a8a, roughness: 0.14, metalness: 0.05, envMapIntensity: 1.6 }),
    jade: new LitMaterial({ color: 0x3a8a62, roughness: 0.25, metalness: 0.05, envMapIntensity: 1.4 }),
    ebony: new LitMaterial({ color: 0x1c1410, roughness: 0.46, metalness: 0.05, envMapIntensity: 1.2 }),
    ivory: new LitMaterial({ color: 0xe9dfc4, roughness: 0.35 }),
    slate: matte(0x4a4c52, 0.7),
    copper: metal(0xb8683c, 0.4, 0.95),
    mirror: new LitMaterial({ color: 0xf6f8fb, metalness: 1, roughness: 0.03, envMapIntensity: 1.6, emissive: new Color(0x3a4048) }),
    rosewood: new LitMaterial({ color: 0x4a1a14, roughness: 0.38, envMapIntensity: 1.2 }),
    fur: matte(0xe8e0d0, 1),
    parchment: matte(0xe6d6a8, 0.9),
    turquoise: new LitMaterial({ color: 0x2aa0a8, roughness: 0.3, envMapIntensity: 1.3 }),
    bone: matte(0xd8ccb0, 0.75),
    thornwood: matte(0x3a281a, 0.9),
    moss: matte(0x46602c, 1),
    // (an iron that fell from the sky: near black, a dull metal sheen)
    meteor: metal(0x34302c, 0.62, 0.75),
    // (what glows of its own: well under anything that blooms, so it reads lit in a dim room and not as a light)
    ichor: new LitMaterial({ color: 0x58e070, roughness: 0.1, metalness: 0.05, emissive: 0x1e8a34, emissiveIntensity: 0.9 }),
    rune: new LitMaterial({ color: 0x70d8f0, roughness: 0.4, emissive: 0x2a90c0, emissiveIntensity: 0.9 }),
    greenstone: new LitMaterial({ color: 0x4a6a52, roughness: 0.45, metalness: 0.05, envMapIntensity: 1.2 }),
    fossil: matte(0xb8a07a, 0.7),
    paintedStone: new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.5, metalness: 0.02, envMapIntensity: 1.1 }),
    paintedMatte: new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.85 }),
    paintedGloss: new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.22, metalness: 0.02, envMapIntensity: 1.5 }),
    // (a crystal's facets each lit apart, a glint off them, and a faint violet of its own so its depth reads in a dim room
    // (as `stone`'s glow), well under any bloom: its colour, deep at the root and pale at the tip, is its corners')
    crystal: new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.06, metalness: 0.15, flatShading: true,
      envMapIntensity: 2.2, emissive: 0x1a0a2c }),
    iron: metal(0x2c2a2a, 0.55, 0.8),
    paintedSilver: new LitMaterial({ color: 0xffffff, vertexColors: true, metalness: 1, roughness: 0.52, envMapIntensity: 0.8 }),
    paintedGold: new LitMaterial({ color: 0xffffff, vertexColors: true, metalness: 1, roughness: 0.52, envMapIntensity: 0.8 }),
  });
}

type P3 = [number, number, number];

/** A mesh of `geo` in `mat` added to `g` at `at`, turned by `rot`, casting and taking shadows. */
export function part(g: Node, geo: Geometry, mat: Material, at: P3 = [0, 0, 0],
  rot: P3 = [0, 0, 0]): Mesh {
  const mesh = new Mesh(geo, mat);
  mesh.position.set(...at);
  mesh.rotation.set(...rot);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** A turned shape (a lathe's profile of [radius, height] points from its foot up), `sides` round. */
export function turned(profile: readonly (readonly [number, number])[], sides = 20): Geometry {
  return shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), sides);
}

/** A box `w` by `h` by `d` standing on its foot at (x, y, z). */
export function slab(g: Node, w: number, h: number, d: number, at: P3, mat: Material): Mesh {
  return part(g, shapes.box(w, h, d), mat, [at[0], at[1] + h / 2, at[2]]);
}

/** A cut stone `r` across its girdle, its table along +y: a brilliant's crown over a deeper pavilion to a point. */
export function gemCut(r: number): Geometry {
  return turned([[0, -r * 0.86], [r, -0.02 * r], [r, 0.02 * r], [r * 0.62, r * 0.36], [0, r * 0.36]], 8).toNonIndexed();
}

/** A stone `r` across set at `at` in a gold collet, its table facing `normal` (out of what it's set in). */
export function setStone(g: Node, r: number, at: Vec3, normal: Vec3,
  stoneMat: Material, setting: Material): void {
  const turn = new Quat().setFromUnitVectors(new Vec3(0, 1, 0), normal.clone().normalize());
  const collet = new Mesh(shapes.cylinder(r * 1.15, r * 0.9, r * 0.5, 10), setting);
  collet.position.copy(at);
  collet.quaternion.copy(turn);
  g.add(collet);
  const gem = new Mesh(gemCut(r), stoneMat);
  gem.position.copy(at).addScaledVector(normal.clone().normalize(), r * 0.22);
  gem.quaternion.copy(turn);
  g.add(gem);
}

/** A rod of radius `r` from point `a` to point `b` in `mat` (a rigging line, a chain's strand, a wire). */
export function line(g: Node, a: P3, b: P3, r: number, mat: Material, sides = 5): Mesh {
  const from = new Vec3(...a), to = new Vec3(...b);
  const along = to.clone().sub(from);
  const rod = new Mesh(shapes.cylinder(r, r, along.length(), sides), mat);
  rod.position.copy(from).addScaledVector(along, 0.5);
  rod.quaternion.copy(new Quat().setFromUnitVectors(new Vec3(0, 1, 0), along.normalize()));
  rod.castShadow = true;
  g.add(rod);
  return rod;
}

/** A flat ring (a two-number place is x and y, z none) of tube radius `r` and radius `R` round a vertical axis through `at`, tilted by `rot` (rad about x, z). */
export function ring(g: Node, R: number, r: number, mat: Material, at: P3 | [number, number], rot: [number, number] = [0, 0],
  sides = 32): Mesh {
  const place: P3 = at.length === 2 ? [at[0], at[1], 0] : at;
  return part(g, shapes.torus(R, r, 6, sides).rotateX(Math.PI / 2), mat, place, [rot[0], 0, rot[1]]);
}

/** A bent rod through `points` (a horn, a coil, a root), its radius at each point `radii`: a tapered cylinder from
 *  each point to the next and a ball at each joint, so it bends round smooth. */
export function swept(g: Node, points: readonly P3[], radii: readonly number[], mat: Material, sides = 10): void {
  for (let k = 0; k + 1 < points.length; k++) {
    const from = new Vec3(...points[k]), to = new Vec3(...points[k + 1]);
    const along = to.clone().sub(from);
    const rod = new Mesh(shapes.cylinder(radii[k + 1], radii[k], along.length(), sides), mat);
    rod.position.copy(from).addScaledVector(along, 0.5);
    rod.quaternion.copy(new Quat().setFromUnitVectors(new Vec3(0, 1, 0), along.normalize()));
    rod.castShadow = rod.receiveShadow = true;
    g.add(rod);
    if (k > 0) part(g, shapes.sphere(radii[k], sides, Math.max(4, sides / 2)), mat, points[k]);
  }
}

// The village's watchtowers (their plan data/watchtowers.ts; climbed and manned by game/watchtowers.ts): four battered
// legs of round timber braced across on every side, a railed platform over the palisade's tips, a shingled roof on
// posts with a pennant, a ladder up the village's side, and the watch's stores between the legs, which leave a body no
// way under. In the houses' materials (world/houseKit.ts), so the four draw with what stands there already.
import { Geometry, Attribute, DoubleSide, LitMaterial, Mat4, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { boxWithUV } from '../propKit';
import { hullOf } from '../hull';
import { Blocks, hungLantern, layTiles, tinted, type HouseMats } from '../houseKit';
import { cask } from '../yardKit';
import { TOWER, TOWERS, WATCH_LAMP, aboard, inTower, ladderAt, type Tower } from '../../data/watchtowers';
import type { PlaceKit } from '../placeKit';
import { STANDS_FREE } from '../wall';
import { watchCloth } from '../../entities/models/watchCrest';

const OAK = 0x7a5a3c, OAK_DARK = 0x5d432c, BOARD = 0x94724c, ROPE = 0xb79c6a, SHINGLES = [0x6b5a48, 0x5e4e3e, 0x77644f, 0x54473a];
const PENNANT = 0x9a2f2a, STRAW = 0xc9a860;
/** how far out a leg's foot stands past the platform's corner (m): a tower as wide at its foot as at its top reads as
 *  a table on stilts */
const BATTER = 0.22;
/** the rail's boards the body is kept in and out by: how thick (m) */
const KEEP = 0.12;

/** A round timber from `a` to `b`, `r` thick, a little thinner at its top. */
function pole(b: Blocks, H: HouseMats, from: Vec3, to: Vec3, r: number, tone: number, casts = true): void {
  const way = new Vec3().subVectors(to, from), long = way.length();
  const mesh = b.mesh(shapes.cylinder(r * 0.88, r, long, 9), H.dressed, tone);
  mesh.position.addVectors(from, to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), way.normalize());
  mesh.castShadow = casts;
}

/** The legs, their braces and the platform with its rail, open for the ladder. */
function frame(b: Blocks, H: HouseMats): void {
  const { half, top, rail, eaves, ladder } = TOWER, inset = half - 0.14, foot = inset + BATTER;
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    pole(b, H, new Vec3(x * foot, -0.1, z * foot), new Vec3(x * inset, top, z * inset), 0.15, OAK);
    pole(b, H, new Vec3(x * inset, top, z * inset), new Vec3(x * inset, eaves, z * inset), 0.085, OAK);
    b.trim(0.52, 0.14, 0.52, x * foot, 0, z * foot, H.dressed, 0x8d8576);
  }
  // (braced across: two bays high at the sides and the back; the ladder's side has rails across alone, clear of a climber)
  const at = (y: number): number => foot + (inset - foot) * (y / top);
  for (const [y0, y1] of [[0.35, 2.35], [2.5, 4.5]]) {
    for (const s of [-1, 1]) {
      const a = at(y0), c = at(y1);
      pole(b, H, new Vec3(s * a, y0, -a), new Vec3(s * c, y1, c), 0.06, OAK_DARK);
      pole(b, H, new Vec3(s * a, y0, a), new Vec3(s * c, y1, -c), 0.06, OAK_DARK);
      pole(b, H, new Vec3(s * a, y0, -a - 0.06), new Vec3(-s * c, y1, -c - 0.06), 0.06, OAK_DARK);
    }
    for (const s of [-1, 1]) for (const across of [true, false]) {
      const m = at(y1) + 0.02;
      pole(b, H, across ? new Vec3(-m, y1 + 0.06, s * m) : new Vec3(s * m, y1 + 0.06, -m), across ? new Vec3(m, y1 + 0.06, s * m) : new Vec3(s * m, y1 + 0.06, m), 0.07, OAK);
    }
  }
  // the platform: joists out past the edge, boards across them each its own shade
  for (const x of [-1.05, -0.35, 0.35, 1.05]) b.box(0.14, 0.16, half * 2 + 0.36, x, top - 0.22, 0, H.dressed, OAK_DARK);
  const boards = 11, wide = (half * 2) / boards;
  for (let k = 0; k < boards; k++) {
    const tone = k % 3 === 0 ? 0x86663f : k % 3 === 1 ? BOARD : 0x9d7b54;
    b.box(half * 2 + 0.06, 0.06, wide - 0.012, 0, top - 0.06, -half + (k + 0.5) * wide, H.dressed, tone);
  }
  // the rail: boards waist high all round, a cap, and the gap the ladder comes up through
  const open = ladder.half + 0.16;
  for (const [y, h] of [[0.14, 0.2], [0.44, 0.2], [0.72, 0.2]]) {
    b.box(half * 2, h, 0.05, 0, top + y, -half + 0.03, H.dressed, y > 0.4 && y < 0.5 ? BOARD : OAK);
    for (const s of [-1, 1]) {
      b.box(0.05, h, half * 2, s * (half - 0.03), top + y, 0, H.dressed, y > 0.4 && y < 0.5 ? BOARD : OAK);
      b.box(half - open, h, 0.05, s * (open + half) / 2, top + y, half - 0.03, H.dressed, OAK);
    }
  }
  b.box(half * 2 + 0.12, 0.07, 0.16, 0, top + rail - 0.07, -half + 0.03, H.dressed, OAK_DARK);
  for (const s of [-1, 1]) {
    b.box(0.16, 0.07, half * 2 + 0.12, s * (half - 0.03), top + rail - 0.07, 0, H.dressed, OAK_DARK);
    b.box(half - open, 0.07, 0.16, s * (open + half) / 2, top + rail - 0.07, half - 0.03, H.dressed, OAK_DARK);
    b.box(0.09, rail + 0.12, 0.09, s * open, top, half - 0.03, H.dressed, OAK);
  }
}

/** The ladder: two poles and a rung every 0.3 m, leant on the platform's edge and on up past it to hold by. */
function ladder(b: Blocks, H: HouseMats): void {
  const { top, ladder: L } = TOWER, z = ladderAt;
  const over = top + 0.95;
  for (const s of [-1, 1]) pole(b, H, new Vec3(s * L.half, 0, z(0)), new Vec3(s * L.half, over, z(over)), 0.042, OAK);
  for (let y = L.rung; y < top - 0.05; y += L.rung) pole(b, H, new Vec3(-L.half, y, z(y)), new Vec3(L.half, y, z(y)), 0.024, ROPE, false);
}

/** One of the roof's four faces, tiled to the peak: laid square and pinched in toward it. */
function roofSide(b: Blocks, H: HouseMats, side: number, seed: number): void {
  const { eaves, rise, half } = TOWER, out = half + 0.42, deep = Math.hypot(out, rise);
  const face = b.at(0, eaves, 0, side * Math.PI / 2);
  const tiles = layTiles({ corner: new Vec3(-out, 0, out), along: new Vec3(1, 0, 0), up: new Vec3(0, rise / deep, -out / deep), long: out * 2, deep },
    { wide: 0.3, course: 0.27, thick: 0.03, tones: SHINGLES }, seed);
  const at = tiles.attributes.position as Attribute;
  for (let k = 0; k < at.count; k++) at.setX(k, at.getX(k) * Math.max(0.02, Math.min(1, at.getZ(k) / out)));
  tiles.computeVertexNormals();
  face.mesh(tiles, H.tiles).castShadow = false;
  // (the boards under them, which cast the roof's shadow and are seen from the platform)
  const board = new Geometry();
  board.setAttribute('position', new Attribute(new Float32Array([-out, 0, out, out, 0, out, 0, rise, 0, out, 0, out, -out, 0, out, 0, rise, 0]), 3));
  board.setAttribute('uv', new Attribute(new Float32Array([0, 0, 3, 0, 1.5, 2, 3, 0, 0, 0, 1.5, 2]), 2));
  board.computeVertexNormals();
  face.mesh(tinted(board, 0x6d5238), H.tiles).position.y = -0.025;
  face.trim(out * 2, 0.09, 0.05, 0, -0.09, out - 0.02, H.tiles, OAK_DARK);
}

/** The pennant at the peak, streaming one way as the wind has it: a still one, seen from the ground 8 m under it. */
function pennant(b: Blocks, H: HouseMats): void {
  const foot = TOWER.eaves + TOWER.rise - 0.1;
  pole(b, H, new Vec3(0, foot, 0), new Vec3(0, foot + 1.25, 0), 0.03, OAK_DARK, false);
  const at: number[] = [], uv: number[] = [], n = 7, long = 0.95, high = 0.42;
  const p = (k: number, edge: number): [number, number, number] => {
    const t = k / n;
    return [t * long, foot + 1.18 - high / 2 - t * 0.12 + edge * (high / 2) * (1 - t * 0.96), Math.sin(t * 5.2) * 0.09 * t];
  };
  for (let k = 0; k < n; k++) for (const face of [0, 1]) {
    const quad = [p(k, -1), p(k + 1, -1), p(k + 1, 1), p(k, -1), p(k + 1, 1), p(k, 1)];
    for (const q of face ? quad.reverse() : quad) { at.push(...q); uv.push(q[0], q[1]); }
  }
  const cloth = new Geometry();
  cloth.setAttribute('position', new Attribute(new Float32Array(at), 3));
  cloth.setAttribute('uv', new Attribute(new Float32Array(uv), 2));
  cloth.computeVertexNormals();
  b.mesh(cloth, H.dressed, PENNANT).castShadow = false;
}

/** The watch's banner (entities/models/watchCrest.ts) hung over the rail on the three sides without a ladder and, a
 *  smaller one, beside the ladder where the green sees it, below the platform's edge, its foot blown a little out: what says whose towers they are from the green. */
function banners(b: Blocks, material: LitMaterial): void {
  const { half, top, rail, ladder } = TOWER, open = ladder.half + 0.16;
  for (let side = 0; side < 4; side++) {
    const wide = side ? 1.05 : 0.8, high = wide * 1.54;
    const cloth = shapes.plane(wide, high, 6, 9), at = cloth.attributes.position as Attribute;
    for (let k = 0; k < at.count; k++) {
      const down = 0.5 - at.getY(k) / high;
      at.setZ(k, 0.05 + down * down * 0.13 + Math.sin(at.getX(k) * 6 + side) * 0.022 * (0.35 + down));
      // (cut to two tails at its foot)
      if (down > 0.99) at.setY(k, at.getY(k) + 0.2 * (1 - Math.abs(at.getX(k)) / (wide / 2)));
    }
    cloth.computeVertexNormals();
    const hung = b.at(0, top + rail - 0.02 - high / 2, 0, side * Math.PI / 2).mesh(cloth, material);
    hung.position.set(side ? 0 : (open + half) / 2 + 0.03, 0, half + 0.03);
    hung.castShadow = false;
  }
}

/** What the watch keeps: arrows in a butt and a coil of rope up on the platform, crates, casks and cordwood between the
 *  legs. */
function stores(b: Blocks, H: HouseMats, seed: number): void {
  const { top, half } = TOWER, inner = half - 0.38;
  const butt = b.at(inner, top, -inner + 0.05);
  cask(butt, H, 0.17, 0.5, seed);
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4, r = 0.09 * Math.sqrt(k / 7), lean = 0.07;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    pole(butt, H, new Vec3(x, 0.2, z), new Vec3(x + Math.cos(a) * lean, 0.82, z + Math.sin(a) * lean), 0.007, ROPE, false);
    butt.trim(0.035, 0.1, 0.008, x + Math.cos(a) * lean, 0.74, z + Math.sin(a) * lean, H.dressed, k % 2 ? 0xe5ddc8 : PENNANT);
  }
  for (let k = 0; k < 3; k++) {
    const coil = b.mesh(shapes.torus(0.16 - k * 0.012, 0.024, 6, 16).rotateX(Math.PI / 2), H.dressed, ROPE);
    coil.position.set(inner - 0.04, top + 0.025 + k * 0.042, 0.35);
    coil.castShadow = false;
  }
  const crate = (w: number, x: number, y: number, z: number, turn: number): void => {
    const c = b.at(x, y, z, turn);
    c.box(w, w, w, 0, 0, 0, H.dressed, BOARD);
    for (const s of [-1, 1]) {
      c.trim(w + 0.03, 0.07, 0.03, 0, s < 0 ? 0.02 : w - 0.09, w / 2 + 0.005, H.dressed, OAK_DARK);
      c.trim(0.07, w, 0.03, s * (w / 2 - 0.035), 0, w / 2 + 0.006, H.dressed, OAK_DARK);
      c.trim(0.03, 0.07, w + 0.03, w / 2 * s, w - 0.09, 0, H.dressed, OAK_DARK);
    }
  };
  crate(0.72, -0.72, 0, 0.55, 0.12);
  crate(0.52, -0.68, 0.72, 0.5, -0.2);
  crate(0.6, -0.8, 0, -0.35, -0.06);
  cask(b.at(0.75, 0, 0.62), H, 0.34, 0.86, seed + 1);
  cask(b.at(0.2, 0, -0.5), H, 0.31, 0.8, seed + 2);
  // cordwood stacked at the back, its cut ends out
  for (let row = 0; row < 4; row++) for (let k = 0; k < 5 - (row % 2); k++) {
    const log = b.mesh(shapes.cylinder(0.105, 0.105, 0.8, 8).rotateX(Math.PI / 2), H.dressed, (row + k) % 3 ? OAK : 0xa98659);
    log.position.set(0.5 + (row % 2) * 0.11 + k * 0.215 - 0.35, 0.11 + row * 0.185, -1.05);
  }
  const straw = b.mesh(shapes.cylinder(0.5, 0.62, 0.05, 11), H.dressed, STRAW);
  straw.position.set(0, 0.025, 0.7);
  straw.castShadow = false;
}

/** The tower's sides, which bodies are kept off from below and kept in by up on it, drawn nowhere. */
function keepOff({ wall }: PlaceKit, tower: Tower): void {
  const { half } = TOWER, turned = new Mat4().makeRotationY(tower.turn).setPosition(tower.x, 0, tower.z);
  for (let side = 0; side < 4; side++) {
    const slab = hullOf(boxWithUV(half * 2 + KEEP, 2.2, KEEP));
    const at = new Mat4().makeRotationY(side * Math.PI / 2).multiply(new Mat4().makeTranslation(0, 1.1, half - KEEP / 2 + 0.02));
    wall.addGeometry(slab.geometry, at.premultiply(turned), false, 'keep', slab.planes, 'watchtower');
  }
  // (its platform hides who walks past under it from above, at the windmill's door most of all: it thins for him as what
  // stands free does; up on a tower himself, nothing of one is before him)
  const deck = hullOf(boxWithUV(half * 2, 0.75, half * 2));
  wall.addGeometry(deck.geometry, new Mat4().makeTranslation(0, TOWER.top + 0.1, 0).premultiply(turned), false, 'beyond', deck.planes, STANDS_FREE,
    undefined, () => aboard.tower !== null);
}

/** what's stood in the village once it's built behind the lobby: the archers' still copies (game/watchtowers.ts), the
 *  animals (game/villageAnimals.ts); the village's own, shown with it */
export const watchPosts: { node: Node | null } = { node: null };

export function build(kit: PlaceKit): void {
  watchPosts.node = new Node();
  watchPosts.node.name = 'watch posts';
  kit.scene.add(watchPosts.node);
  const H = kit.M.house, reach = TOWER.half * Math.SQRT2 + 0.1;
  const cloth = new LitMaterial({ name: 'watchBanner', map: watchCloth('banner'), roughness: 1, side: DoubleSide });
  TOWERS.forEach((tower, k) => {
    const node = new Node();
    node.name = `watchtower ${tower.id}`;
    node.userData.mergeApart = true;
    node.position.set(tower.x, 0, tower.z);
    node.rotation.y = tower.turn;
    kit.scene.add(node);
    const b = new Blocks(node);
    frame(b, H);
    ladder(b, H);
    for (let side = 0; side < 4; side++) roofSide(b, H, side, 900 + k * 4 + side);
    pennant(b, H);
    hungLantern(b, kit.M.lantern, kit.M.lanternIron, WATCH_LAMP.x, WATCH_LAMP.y, WATCH_LAMP.z);
    b.trim(0.06, 0.06, 1.7, WATCH_LAMP.x, WATCH_LAMP.y + 0.34, -0.55, H.dressed, OAK_DARK);
    banners(b, cloth);
    stores(b, H, 40 + k * 5);
    keepOff(kit, tower);
    kit.raise(tower.x - reach, tower.z - reach, tower.x + reach, tower.z + reach, (x, z) => {
      const [ox, oz] = inTower(tower, x, z);
      return Math.max(Math.abs(ox), Math.abs(oz)) <= TOWER.half ? TOWER.top : 0;
    });
  });
}

// What the village's people leave about its greens: a hay cart, a woodpile with the axe in its block, beehives, a
// washing line, crates and sacks, a barrow of pumpkins, a trough, hay bales, the
// watch's archery butt, a henhouse and a kennel (the animals' own: data/villageAnimals.ts). From Kenneth: "add random
// props around the village". Each stands on grass clear of every road, path and door (`ODDMENTS`), moved a little if a
// tree grew there, or left out. In the houses' one grain (world/houseKit.ts), so they add no material.
import { Color, Mesh, Node, Outline, Vec2, Vec3 } from '../../engine/api/index.ts';
import { coarseFromAfar } from '../farCopies';
import * as shapes from '../../engine/api/shapes/index.ts';
import { buildScarecrow } from '../../entities/models/scarecrow';
import { mulberry } from '../../util';
import { Blocks, shaded, type HouseMats } from '../houseKit';
import { planks, spokedWheel } from '../cartKit';
import { BOARDS, STRAW, boarded, hayBale, hayHeap, hung, hutch, sagging, slatted } from '../farmKit';
import { straws } from '../flowers';
import { stackedLogs } from '../tavernYard';
import { well } from '../stoneProps';
import { cask, tub } from '../yardKit';
import { standing } from '../solids';
import { builtAt, insidePalisade } from '../villagePlan';
import type { PlaceKit } from '../placeKit';

const OAK = 0x7a5a3c, DARK = 0x54402c, BOARD = 0x94724c, PALE = 0xb08a5c, IRON = 0x3a3733, ROPE = 0xb79c6a;
const HAY = [0xc9a557, 0xb8954a, 0xd6b56c], STONE = 0x8d8576;

type Build = (b: Blocks, H: HouseMats, seed: number) => void;

/** A round bar between two points. */
export function bar(b: Blocks, H: HouseMats, from: Vec3, to: Vec3, r: number, tone: number, casts = true): void {
  const way = new Vec3().subVectors(to, from), long = way.length();
  const mesh = b.mesh(shapes.cylinder(r, r, long, 7), H.dressed, tone);
  mesh.position.addVectors(from, to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), way.normalize());
  mesh.castShadow = casts;
}
const v = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A pumpkin `r` round: ribbed, dimpled at its crown, darker down its furrows, a ridged stalk and a curl of vine. */
export function pumpkin(b: Blocks, H: HouseMats, r: number, tone: number): void {
  const g = shapes.sphere(r, 40, 14), at = g.attributes.position, ribs = 10;
  for (let k = 0; k < at.count; k++) {
    const x = at.getX(k), y = at.getY(k), z = at.getZ(k), out = Math.hypot(x, z) / r, rib = 0.86 + 0.14 * Math.abs(Math.cos(Math.atan2(z, x) * ribs / 2)) ** 0.6;
    const dip = y > 0 ? 0.24 * Math.exp(-((out / 0.3) ** 2)) : 0.12 * Math.exp(-((out / 0.35) ** 2));
    at.setXYZ(k, x * rib, (y * (0.8 - dip)) + r * 0.74, z * rib);
  }
  g.computeVertexNormals();
  const skin = new Color(tone);
  b.mesh(g, H.dressed, (x, y, z, into) => {
    const furrow = Math.abs(Math.cos(Math.atan2(z, x) * ribs / 2)) ** 0.6;
    return into.copy(skin).multiplyScalar((0.62 + 0.42 * furrow) * (0.72 + 0.28 * Math.min(1, y / r)));
  });
  bar(b, H, v(0, r * 1.18, 0), v(r * 0.05, r * 1.5, 0), r * 0.1, 0x6f7a3c, false);
  bar(b, H, v(r * 0.05, r * 1.48, 0), v(r * 0.24, r * 1.68, r * 0.05), r * 0.08, 0x83894a, false);
}

const hayCart: Build = (b, H, seed) => {
  const bed = 0.72, rng = mulberry(seed + 3), side = b.at(0, 0, 0, Math.PI / 2);
  planks(side, H, 2.3, 1.25, 0.05, bed, 7);
  for (const s of [-1, 1]) {
    for (const [k, y] of [0.1, 0.27, 0.44].entries()) {
      const rail = b.box(0.035, 0.13, 2.3, s * (0.62 + k * 0.02), bed + y, 0, H.dressed, BOARDS[(k + s + 1) % 4]);
      rail.rotation.x = (rng() - 0.5) * 0.008;
      for (const z of [-1.05, 0, 1.05]) b.trim(0.012, 0.016, 0.016, s * (0.644 + k * 0.02), bed + y + 0.06, z, H.dressed, IRON);
    }
    for (const z of [-1.05, 0, 1.05]) bar(b, H, v(s * 0.655, bed - 0.04, z), v(s * 0.72, bed + 0.68, z), 0.032, DARK);
    for (const y of [0.08, 0.25]) b.box(1.25, 0.15, 0.03, 0, bed + y, s * 1.13, H.dressed, y > 0.1 ? OAK : BOARD);
    bar(b, H, v(s * 0.5, bed - 0.03, 1.15), v(s * 0.42, 0.1, 2.75), 0.042, OAK);
    b.box(0.08, 0.09, 2.2, s * 0.42, bed - 0.09, 0, H.dressed, DARK);
    spokedWheel(b.at(s * 0.86, 0.6, -0.15, s * Math.PI / 2), H, 0.6, 10);
  }
  bar(b, H, v(-0.9, 0.6, -0.15), v(0.9, 0.6, -0.15), 0.045, IRON);
  hayHeap(b.at(0, bed + 0.05, 0), H, 1.14, 1.02, 2.08, seed, 900);
  // (straw dropped under it, and the fork left standing in the load)
  b.mesh(straws(60, 0.2, STRAW, (r) => ({ root: v((r() - 0.5) * 2, 0.03, (r() - 0.5) * 3), way: v(r() - 0.5, 0.05, r() - 0.5) }), rng), H.dressed).castShadow = false;
  const fork = b.at(0.2, bed + 0.85, 0.35, 0.4);
  fork.g.rotation.z = -0.3;
  bar(fork, H, v(0, 0, 0), v(0, 1.25, 0), 0.016, PALE);
  for (const x of [-0.07, 0, 0.07]) bar(fork, H, v(0, 0.02, 0), v(x, -0.3, 0.02), 0.008, IRON, false);
};

const woodpile: Build = (b, H) => {
  stackedLogs(b.at(0, 0, -0.35), H, { long: 2.3, rows: 6, r: 0.105, deep: 0.62 });
  // (the block, its bark round it, its top ringed and cut about; the axe left in it)
  const block = b.at(0.35, 0, 0.75);
  block.mesh(shapes.cylinder(0.28, 0.325, 0.48, 18, 1, true), H.dressed, (x, y, z, into) => into.set(0x5a432e)
    .multiplyScalar(0.8 + 0.3 * Math.abs(Math.sin(Math.atan2(x, z) * 9 + y * 5)))).position.y = 0.24;
  const top = shapes.cylinder(0.277, 0.277, 0.012, 26, 1);
  block.mesh(top, H.dressed, 0xc49a68).position.y = 0.48;
  for (const [k, r] of [0.05, 0.1, 0.15, 0.2, 0.245].entries()) {
    const ring = block.mesh(shapes.torus(r, 0.0035, 4, 24).rotateX(Math.PI / 2), H.dressed, k === 4 ? 0x7a5636 : 0xa57d50);
    ring.position.set(0.012, 0.487, 0.008);
    ring.castShadow = false;
  }
  for (const [x, z, turn] of [[0.08, 0.1, 0.5], [-0.09, 0.05, 1.2], [0.02, -0.12, 2.1]]) block.trim(0.12, 0.003, 0.007, x, 0.487, z, H.dressed, 0x5e4128).rotation.y = turn;
  const axe = block.at(-0.03, 0.47, 0, 0.6), blade = new Outline([[-0.05, 0], [0.05, 0], [0.032, 0.09], [0.034, 0.15], [-0.03, 0.15], [-0.026, 0.09]].map(([a, c]) => new Vec2(a, c)));
  axe.g.rotation.z = 0.5;
  const head = axe.mesh(shapes.extrude(blade, { depth: 0.024, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.006, bevelSegments: 1 }), H.metal, 0x8f959b);
  head.position.z = -0.012;
  bar(axe, H, v(-0.05, 0.12, 0), v(0.52, 0.17, 0), 0.016, 0xb98a55);
  for (let k = 0; k < 8; k++) {
    // (split billets lying where they fell, pale inside, barked outside)
    const a = 0.7 + k * 0.83, out = 0.5 + (k % 3) * 0.12, chip = b.at(0.35 + Math.cos(a) * out, 0.045, 0.8 + Math.sin(a) * out * 0.7, a * 1.7);
    const wedge = shapes.cylinder(0.085, 0.085, 0.36, 5, 1, false, 0, Math.PI * 0.6).rotateZ(Math.PI / 2);
    chip.mesh(wedge, H.dressed, (_x, y, z, into) => into.set(Math.hypot(y, z) > 0.075 ? 0x5a432e : 0xcda06b));
  }
};

const beehives: Build = (b, H) => {
  b.box(2.3, 0.07, 0.62, 0, 0.42, 0, H.dressed, BOARD);
  for (const x of [-0.95, 0.95]) for (const z of [-0.2, 0.2]) b.box(0.08, 0.42, 0.08, x, 0, z, H.dressed, DARK);
  for (const [k, x] of [-0.74, 0, 0.74].entries()) {
    const hive = b.at(x, 0.49, 0), rings = 7;
    for (let r = 0; r < rings; r++) {
      const t = r / rings, ring = hive.mesh(shapes.torus(0.24 * Math.sqrt(1 - t * t * 0.86) - 0.02, 0.043, 5, 12).rotateX(Math.PI / 2), H.dressed, r % 2 ? HAY[1] : HAY[2 - (k % 2) * 2]);
      ring.position.y = 0.04 + r * 0.068;
    }
    hive.mesh(shapes.sphere(0.11, 12, 6), H.dressed, HAY[1]).position.y = 0.47;
    hive.trim(0.1, 0.055, 0.03, 0, 0.02, 0.265, H.dressed, 0x2a2018);
  }
};

const washing: Build = (b, H, seed) => {
  const long = 4.4, high = 1.95;
  for (const s of [-1, 1]) {
    bar(b, H, v(s * long / 2, 0, 0), v(s * (long / 2 + 0.06), high + 0.12, 0), 0.05, OAK);
    bar(b, H, v(s * long / 2, high, -0.32), v(s * long / 2, high, 0.32), 0.03, OAK);
  }
  for (const [row, z] of [-0.26, 0.26].entries()) {
    const sag = (x: number): number => high - 0.16 * (1 - (2 * x / long) ** 2);
    for (let k = 0; k < 8; k++) {
      const x0 = -long / 2 + k * long / 8, x1 = x0 + long / 8;
      bar(b, H, v(x0, sag(x0), z), v(x1, sag(x1), z), 0.008, ROPE, false);
    }
    const line = b.at(0, 0, z);
    // (a shirt with its sleeves out, a striped sheet, a pair of breeches' worth of cloth; a tablecloth, a towel, a shift)
    const shirt = (down: number): number => (down < 0.3 ? 1 : 0.52), shift = (down: number): number => 0.55 + 0.45 * down;
    if (row) {
      hung(line, H, sag, -1.4, 0.8, 0.85, 0xb5653f, seed, shirt);
      hung(line, H, sag, 0, 1.15, 1.15, 0xe4dcc6, seed + 1, undefined, 0x8a4a3a);
      hung(line, H, sag, 1.35, 0.62, 0.7, 0x7d8f5a, seed + 2);
    } else {
      hung(line, H, sag, -1.1, 1.3, 1.05, 0xe9e2d0, seed + 3, undefined, 0x5a7690);
      hung(line, H, sag, 0.35, 0.55, 0.6, 0x8fa8bf, seed + 4);
      hung(line, H, sag, 1.45, 0.72, 1.05, 0xe9dcc8, seed + 5, shift);
    }
  }
  const basket = b.at(1.1, 0, 0.75);
  // (woven: rows of withies round its staves, a rolled rim, linen in it)
  for (let k = 0; k < 8; k++) {
    const y = 0.02 + k * 0.032, ring = basket.mesh(shapes.torus(0.2 + k * 0.0085, 0.019, 5, 20).rotateX(Math.PI / 2), H.dressed, (x, _y, z, into) => into.set(HAY[1])
      .multiplyScalar(0.78 + 0.3 * Math.abs(Math.sin(Math.atan2(x, z) * 9 + k * Math.PI / 2))));
    ring.position.y = y;
    ring.castShadow = k === 7;
  }
  basket.mesh(shapes.torus(0.268, 0.024, 6, 22).rotateX(Math.PI / 2), H.dressed, HAY[2]).position.y = 0.27;
  const linen = shapes.sphere(0.24, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), soft = linen.attributes.position;
  for (let k = 0; k < soft.count; k++) {
    const x = soft.getX(k), z = soft.getZ(k);
    soft.setY(k, soft.getY(k) * (0.55 + 0.16 * Math.sin(x * 25 + 1) * Math.sin(z * 21) + 0.1 * Math.sin(x * 41 + z * 30)));
  }
  linen.computeVertexNormals();
  basket.mesh(linen, H.dressed, 0xe9e2d0).position.y = 0.2;
};

/** The patch's scarecrow: the one the ranger raises (entities/models/scarecrow.ts: a sack's stitched face, a patched and
 *  roped coat, straw at the cuffs, a frayed hat), its olive coat a faded blue here. */
export function scarecrow(s: Blocks): void {
  const { root } = buildScarecrow();
  root.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry = mesh.geometry.clone();
    const tones = mesh.geometry.attributes.color;
    for (let k = 0; k < tones.count; k++) {
      const [red, green, blue] = [tones.getX(k), tones.getY(k), tones.getZ(k)];
      if (green > red * 1.2 && green > blue * 1.2) tones.setXYZ(k, red * 0.6, green * 0.74, blue * 4);
    }
  });
  s.g.add(root);
}

const crates: Build = (b, H, seed) => {
  slatted(b.at(-0.42, 0, -0.1, 0.1), H, 0.74, seed);
  slatted(b.at(0.38, 0, -0.2, -0.14), H, 0.62, seed + 1, [PALE, 0xa67f52, 0x9b7448]);
  slatted(b.at(-0.3, 0.7, -0.12, -0.25), H, 0.5, seed + 2, [PALE, 0xa67f52, 0xbd9666]);
  sagging(b.at(0.32, 0, 0.5, 0.5), H, 0.62, 1);
  sagging(b.at(0.8, 0, 0.3, 2), H, 0.55, 3);
  cask(b.at(-0.98, 0, 0.45), H, 0.29, 0.78, seed);
};

const barrow: Build = (b, H) => {
  const tray = b.at(0, 0.42, 0), floor = tray.at(0, 0, 0, Math.PI / 2);
  planks(floor, H, 0.95, 0.6, 0.03, 0, 4);
  for (const s of [-1, 1]) {
    for (const [k, y] of [0.03, 0.15].entries()) tray.box(0.026, 0.115, 0.95, s * (0.305 + k * 0.016), y, 0, H.dressed, BOARDS[k + (s > 0 ? 1 : 0)]).rotation.z = -s * 0.13;
    bar(b, H, v(s * 0.24, 0.4, 0.86), v(s * 0.29, 0.5, -0.72), 0.026, OAK);
    bar(b, H, v(s * 0.29, 0.5, -0.72), v(s * 0.295, 0.515, -1.08), 0.021, 0xa57d50);
    bar(b, H, v(s * 0.27, 0, -0.42), v(s * 0.26, 0.42, -0.32), 0.026, DARK);
    for (const z of [-0.4, 0.4]) tray.trim(0.034, 0.26, 0.045, s * 0.334, 0.01, z, H.dressed, IRON).rotation.z = -s * 0.13;
  }
  bar(b, H, v(-0.26, 0.16, -0.38), v(0.26, 0.16, -0.38), 0.018, DARK);
  for (const [z, high] of [[0.47, 0.27], [-0.47, 0.13]]) tray.box(0.62, high, 0.028, 0, 0.01, z, H.dressed, OAK);
  spokedWheel(b.at(0, 0.24, 0.86, Math.PI / 2), H, 0.24, 6);
  bar(b, H, v(-0.25, 0.24, 0.86), v(0.25, 0.24, 0.86), 0.016, IRON, false);
  for (const s of [-1, 1]) bar(b, H, v(s * 0.225, 0.24, 0.86), v(s * 0.24, 0.4, 0.8), 0.018, DARK, false);
  for (const [x, z, r] of [[-0.12, 0.2, 0.17], [0.14, 0.02, 0.16], [-0.1, -0.24, 0.15], [0.03, 0.05, 0.14]]) {
    pumpkin(tray.at(x, x === 0.03 ? 0.26 : 0.03, z, r * 20), H, r, r > 0.155 ? 0xc7702c : 0xd98a3a);
  }
  pumpkin(b.at(0.68, 0, 0.3), H, 0.2, 0xc7702c);
};

const bales: Build = (b, H, seed) => {
  const rng = mulberry(seed);
  for (const [k, [x, y, z, turn]] of [[-0.5, 0, 0, 0.06], [0.52, 0, 0.08, -0.1], [0.02, 0.46, 0, 0.32], [1.3, 0, 0.75, 1.2]].entries()) hayBale(b.at(x, y, z, turn), H, 0.96, 0.48, 0.56, seed + k);
  b.mesh(straws(90, 0.16, STRAW, (r) => ({ root: v(r() * 2.6 - 1, 0.03, 0.35 + r() * 0.7), way: v(r() - 0.5, 0.06, r() - 0.5) }), rng), H.dressed).castShadow = false;
};

const trough: Build = (b, H) => {
  const rng = mulberry(7), long = 1.7, wide = 0.56, foot = 0.13, high = 0.38;
  for (const s of [-1, 1]) {
    // (two boards a side, leaning out, and boarded ends)
    for (const [k, y] of [0, 0.19].entries()) {
      const tone = new Color(BOARDS[k + (s > 0 ? 1 : 0)]), board = b.box(long, 0.186, 0.04, 0, foot + y, s * (wide / 2 - 0.03 + k * 0.022), H.dressed, (x, up, _z, into) => into.copy(tone)
        .multiplyScalar((k ? 1 : 0.62) * (0.92 + 0.09 * Math.sin(up * 190 + x * 3))));
      board.rotation.x = s * 0.1;
    }
    boarded(b.at(0, 0, 0, s * Math.PI / 2), H, wide - 0.04, foot, long / 2 - 0.05, 3, () => high - 0.03, rng);
    b.box(0.1, 0.2, wide + 0.14, s * 0.58, 0, 0, H.dressed, DARK);
    for (const z of [-1, 1]) b.trim(0.05, high, 0.012, s * 0.58, foot, z * (wide / 2 + 0.018), H.dressed, IRON).rotation.x = z * 0.1;
  }
  b.trim(long - 0.12, 0.27, wide - 0.05, 0, foot + 0.02, 0, H.dressed, 0x2b2a22);
  b.trim(long - 0.13, 0.006, wide - 0.04, 0, foot + high - 0.085, 0, H.metal, 0x3f5d63);
  // (a rim board worn by muzzles, a ladle on the end, hay dropped before it)
  for (const s of [-1, 1]) {
    const rim = b.box(long + 0.05, 0.028, 0.075, 0, foot + high - 0.012, s * (wide / 2 + 0.018), H.dressed, (x, _y, _z, into) => into.setHex(0xa07d55)
      .multiplyScalar(0.84 + 0.16 * Math.abs(Math.sin(x * 4.2)) + 0.05 * Math.sin(x * 60)));
    rim.rotation.x = s * 0.1;
  }
  bar(b, H, v(long / 2 - 0.1, foot + high + 0.02, -0.12), v(long / 2 - 0.34, foot + high + 0.045, 0.32), 0.012, OAK);
  b.mesh(shapes.sphere(0.06, 14, 7, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), H.dressed, 0x8a6240).position.set(long / 2 - 0.09, foot + high + 0.05, -0.15);
  b.mesh(straws(130, 0.24, STRAW, (r) => {
    const turn = r() * Math.PI * 2;
    return { root: v((r() - 0.5) * 1.5, 0.02 + r() * 0.03, 0.42 + r() * 0.3), way: v(Math.cos(turn), 0.08, Math.sin(turn)) };
  }, rng), H.dressed).castShadow = false;
  const pail = b.at(1.2, 0, 0.3, 0.4);
  cask(pail, H, 0.17, 0.3, 5, { inside: 0.07 });
  const water = pail.mesh(shapes.circle(0.135, 18).rotateX(-Math.PI / 2), H.metal, 0x3f5d63);
  water.position.y = 0.235;
  const bail = pail.mesh(shapes.torus(0.15, 0.007, 5, 14, Math.PI), H.dressed, IRON);
  bail.position.y = 0.285;
  bail.rotation.x = 1.15;
};

const butt: Build = (b, H) => {
  for (const s of [-1, 1]) bar(b, H, v(s * 0.55, 0, 0.18), v(s * 0.16, 1.85, -0.12), 0.045, OAK);
  bar(b, H, v(0, 0, -0.75), v(0, 1.75, -0.14), 0.045, OAK);
  bar(b, H, v(-0.5, 0.42, 0.14), v(0.5, 0.42, 0.14), 0.04, OAK);
  const face = new Node();
  face.position.set(0, 1.12, 0.13);
  face.rotation.x = -0.16;
  b.g.add(face);
  const f = new Blocks(face);
  f.mesh(shapes.cylinder(0.62, 0.62, 0.2, 26).rotateX(Math.PI / 2), H.dressed, HAY[1]);
  [[0.56, 0xe9e2d0], [0.42, 0x3d5f86], [0.28, 0xa5342c], [0.13, 0xd9ab3c]].forEach(([r, tone], k) => {
    const ring = f.mesh(shapes.circle(r, 26), H.dressed, tone);
    ring.position.z = 0.103 + k * 0.004;
    ring.castShadow = false;
  });
  for (const [x, y] of [[0.05, 0.03], [-0.22, 0.14], [0.17, -0.3]]) {
    bar(f, H, v(x, y, 0.06), v(x * 1.15, y + 0.07, 0.72), 0.009, PALE, false);
    f.trim(0.05, 0.05, 0.12, x * 1.14, y + 0.035, 0.66, H.dressed, 0xe9e2d0);
  }
};

const henhouse: Build = (b, H, seed) => {
  const up = 0.5, w = 1.35, d = 1.15;
  hutch(b, H, { w, h: 0.78, d, up, door: { x: 0.2, w: 0.3, h: 0.42 }, trim: 0x8d4a34 }, seed);
  for (const x of [-0.58, 0.58]) for (const z of [-0.48, 0.48]) b.box(0.09, up, 0.09, x, 0, z, H.dressed, DARK);
  for (const z of [-0.48, 0.48]) for (const s of [-1, 1]) bar(b, H, v(s * 0.58, 0.18, z), v(s * 0.3, up - 0.03, z), 0.022, DARK);
  // (a ventilated window, the ramp with its slats, the nest box with a lid)
  const vent = b.at(-0.36, up + 0.46, d / 2 + 0.004);
  vent.trim(0.28, 0.2, 0.012, 0, 0, 0, H.dressed, 0x8d4a34);
  for (let k = 0; k < 4; k++) vent.trim(0.23, 0.026, 0.02, 0, 0.022 + k * 0.042, 0.004, H.dressed, k % 2 ? BOARD : OAK).rotation.x = 0.6;
  const ramp = b.at(0.2, 0, 0.6);
  ramp.g.rotation.x = 0.5;
  ramp.g.position.y = up + 0.02;
  for (const s of [-1, 1]) ramp.box(0.145, 0.026, 1.02, s * 0.076, -0.02, 0.5, H.dressed, s > 0 ? BOARD : BOARDS[2]);
  for (let k = 0; k < 7; k++) ramp.trim(0.3, 0.022, 0.026, 0, 0.004, 0.1 + k * 0.14, H.dressed, DARK).rotation.y = Math.sin(k * 5) * 0.03;
  const nest = b.at(-w / 2 - 0.16, up + 0.04, 0);
  boarded(nest.at(0, 0, 0, -Math.PI / 2), H, 0.9, 0, 0.16, 7, () => 0.3, mulberry(seed + 4));
  nest.box(0.3, 0.3, 0.88, 0, 0, 0, H.dressed, OAK);
  const lid = nest.box(0.42, 0.03, 0.98, -0.02, 0.33, 0, H.dressed, 0x8d4a34);
  lid.rotation.z = 0.24;
  for (const z of [-0.3, 0.3]) nest.trim(0.13, 0.008, 0.035, 0.06, 0.375, z, H.dressed, IRON).rotation.z = 0.24;
};

const kennel: Build = (b, H, seed) => {
  hutch(b, H, { w: 0.95, h: 0.6, d: 1.15, up: 0.07, door: { x: 0, w: 0.42, h: 0.5 }, trim: 0x5d6b52 }, seed);
  // (a bone cut out of board over his door; his bowl, and the one he's had)
  const sign = b.at(0, 0.71, 0.585);
  sign.trim(0.17, 0.036, 0.016, 0, 0.012, 0, H.dressed, 0xe5ddc8);
  for (const x of [-0.09, 0.09]) for (const y of [0.012, 0.048]) sign.mesh(shapes.cylinder(0.024, 0.024, 0.016, 12).rotateX(Math.PI / 2), H.dressed, 0xe5ddc8).position.set(x, y, 0);
  const bowl = b.at(0.72, 0, 0.78), ware: [number, number][] = [[0.001, 0.025], [0.1, 0.025], [0.125, 0.075], [0.145, 0.08], [0.155, 0.07], [0.165, 0.02], [0.16, 0], [0.001, 0]];
  bowl.mesh(shapes.lathe(ware.reverse().map(([x, y]) => new Vec2(x, y)), 24), H.dressed, shaded(STONE, 0, 0.08, 0.3));
  bowl.mesh(shapes.circle(0.117, 20).rotateX(-Math.PI / 2), H.metal, 0x41616a).position.y = 0.06;
  const bone = b.at(-0.5, 0.03, 0.88, 0.4);
  bar(bone, H, v(-0.09, 0, 0), v(0.09, 0, 0), 0.017, 0xe5ddc8);
  for (const x of [-0.1, 0.1]) for (const z of [-0.02, 0.02]) bone.mesh(shapes.sphere(0.026, 10, 7), H.dressed, 0xe9e2d0).position.set(x, 0, z);
};

const flowers: Build = (b, H, seed) => tub(b, H, 0.4, 0.5, seed);

/** what stands where (x, z of the village), turned how (rad), found clear of roads, paths and doors by `builtAt` */
export const ODDMENTS: readonly { name: string; build: Build; x: number; z: number; turn: number }[] = [
  { name: 'henhouse', build: henhouse, x: 26.6, z: 22.4, turn: -2.0 },
  { name: 'kennel', build: kennel, x: 13.4, z: 6.6, turn: -1.9 },
  { name: 'hay cart', build: hayCart, x: 18.8, z: 34.4, turn: 2.3 },
  { name: 'hay bales', build: bales, x: -5.4, z: 33.2, turn: 2.9 },
  { name: 'trough', build: trough, x: -5.8, z: 28.8, turn: 0.9 },
  { name: 'woodpile', build: woodpile, x: -33, z: -2.6, turn: 1.3 },
  { name: 'washing line', build: washing, x: -30.4, z: -16, turn: 0.75 },
  { name: 'beehives', build: beehives, x: -16.4, z: -24, turn: 0.5 },
  { name: 'archery butt', build: butt, x: 20.6, z: -26.6, turn: -0.75 },
  { name: 'barrow', build: barrow, x: 8.6, z: -7.6, turn: 0.7 },
  { name: 'crates', build: crates, x: 25.8, z: 10, turn: -1.4 },
  { name: 'crates', build: crates, x: -26.6, z: 19.4, turn: 2.2 },
  { name: 'flower cask', build: flowers, x: -9.6, z: -7, turn: 0 },
  { name: 'flower cask', build: flowers, x: 24.8, z: 17.2, turn: 0 },
  { name: 'well', build: well, x: 13.6, z: -13.4, turn: 0.5 },
];
/** the places tried where a tree stands on a spot (m aside), and how clear of anything standing one must be */
const ASIDE: readonly [number, number][] = [0, 1.4, 2.4, 3.4].flatMap((r) =>
  (r ? [0, 1, 2, 3, 4, 5, 6, 7] : [0]).map((k): [number, number] => [Math.cos(k * Math.PI / 4) * r, Math.sin(k * Math.PI / 4) * r]));
const CLEAR = 2.3;

/** the squares they're merged in, each drawn only where it's in view (m) */
const CELL = 24;

/** where the animals are stood once they're sculpted behind the lobby (game/villageAnimals.ts): the village's own,
 *  shown with it */
export const roamers: { node: Node | null } = { node: null };

export function build(kit: PlaceKit): void {
  roamers.node = new Node();
  roamers.node.name = 'animals';
  kit.scene.add(roamers.node);
  const H = kit.M.house, all = new Node();
  all.name = 'oddments';
  all.userData.mergeApart = true;
  coarseFromAfar(all);
  all.userData.mergeCell = CELL;
  kit.scene.add(all);
  ODDMENTS.forEach(({ name, build: make, x, z, turn }, k) => {
    const at = ASIDE.find(([ax, az]) => !builtAt(x + ax, z + az, 1) && insidePalisade(x + ax, z + az, 1.4) && kit.obstacles.every((o) => Math.hypot(o.x - x - ax, o.z - z - az) > o.r + CLEAR));
    if (!at) return;
    const node = new Node();
    node.name = name;
    node.position.set(x + at[0], 0, z + at[1]);
    node.rotation.y = turn;
    all.add(node);
    make(new Blocks(node), H, 500 + k * 7);
    standing(node, kit.scene, kit.obstacles);
  });
}

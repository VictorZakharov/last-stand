// The marble wardens on the terrace and on the stair. Their poses are cut around
// the weapon or lantern, with the hands, cloak and base all supporting its weight.
import { Attribute, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { taperTube } from '../../entities/models/shapes';
import { TAU } from '../../util';
import { Laid } from './eased';
import { board, fine } from './joinery';
import { add, drum } from './kit';
import type { CastleMats } from './mats';

type Office = 'warden' | 'lantern' | 'shield' | 'stair';
const v = (x: number, y: number, z: number) => new Vec3(x, y, z);

/** a helm (m, from its foot): its skull; its visor below its sight and above it; how far round each comes (radians) */
const SKULL = [[0.098, -0.03], [0.1, 0], [0.113, 0.05], [0.117, 0.12], [0.112, 0.17], [0.096, 0.215], [0.066, 0.25], [0.03, 0.268], [0, 0.272]] as const;
const BEVOR = [[0.1, -0.02], [0.116, -0.008], [0.122, 0.03], [0.127, 0.075], [0.1285, 0.108], [0.124, 0.113]] as const;
const BROW = [[0.124, 0.127], [0.1295, 0.131], [0.13, 0.146], [0.126, 0.152], [0.122, 0.175], [0.117, 0.182]] as const;
const VISOR = { round: 1.28, beak: 0.05, deep: 1.13 };

/** Where the visor's face is at an angle round from the front and a height, `r` its round's radius there: brought out to
 *  a beak under the sight. */
function onVisor(angle: number, r: number, y: number): Vec3 {
  const beak = VISOR.beak * Math.exp(-((angle / 0.5) ** 2)) * Math.exp(-(((y - 0.085) / 0.075) ** 2));
  return v(Math.sin(angle) * r, y, Math.cos(angle) * r * VISOR.deep + beak);
}

/** A closed helm, its foot at y: a visor in two plates hung on it, the sight a gap between them with the dark behind it,
 *  breaths cut through one cheek, and a comb from brow to nape. */
export function helm(node: Node, mats: CastleMats, y: number, crested: boolean): void {
  const one = new Node();
  one.position.y = y;
  node.add(one);
  const turned = (profile: readonly (readonly [number, number])[]) => profile.map(([r, up]) => new Vec2(r, up));
  add(one, shapes.lathe(turned(SKULL), 28).scale(1, 1, VISOR.deep), mats.marble);
  for (const plate of [BEVOR, BROW]) {
    const made = shapes.lathe(turned(plate), 26, -VISOR.round, VISOR.round * 2);
    const { position } = made.attributes;
    for (let k = 0; k < position.count; k++) {
      const [x, up, z] = [position.getX(k), position.getY(k), position.getZ(k)];
      const at = onVisor(Math.atan2(x, z), Math.hypot(x, z), up);
      position.setXYZ(k, at.x, at.y, at.z);
    }
    made.computeVertexNormals();
    add(one, made, mats.marble);
  }
  add(one, shapes.lathe(turned([[0.1195, 0.1], [0.1195, 0.14]]), 20, -1.2, 2.4).scale(1, 1, VISOR.deep), mats.stoneShade).castShadow = false;
  for (let k = 0; k < 8; k++) {
    const angle = 0.36 + (k % 4) * 0.13, up = k < 4 ? 0.055 : 0.028;
    const slot = add(one, shapes.box(0.007, 0.019, 0.004), mats.stoneShade);
    slot.position.copy(onVisor(angle, 0.1215 + up * 0.065, up));
    slot.rotation.y = angle * 0.7;
    slot.castShadow = false;
  }
  for (const side of [-1, 1]) {
    add(one, shapes.cylinder(0.02, 0.024, 0.016, 12).rotateZ(Math.PI / 2), mats.trim, side * 0.122, 0.125, 0.012);
  }
  // (flutes from his brow over to his nape, a neck guard in two lames, and the rivets the visor's hung by)
  for (const side of [-1, 1]) {
    for (const [out, high] of [[0.036, 0.262], [0.072, 0.228]]) {
      // (drawn together at his nape and under the neck guard's edge, or their ends stood there as two eyes)
      const flute = [v(side * out, 0.19, 0.108), v(side * out, high, 0.03), v(side * out, high - 0.012, -0.05), v(side * out * 0.62, 0.15, -0.121),
        v(side * out * 0.4, 0.06, -0.128)];
      fine(add(one, shapes.tube(new shapes.CatmullRom3(flute), 16, 0.0055, 6), mats.trim));
    }
  }
  for (const [low, r] of [[-0.034, 0.142], [-0.004, 0.132]]) {
    const guard = shapes.lathe(turned([[r, low], [r + 0.006, low + 0.003], [r - 0.006, low + 0.018], [0.112, low + 0.05]]), 20, Math.PI - 1.5, 3);
    add(one, guard, low < -0.02 ? mats.trim : mats.marble);
  }
  if (!crested) return;
  const comb = shapes.tube(new shapes.CatmullRom3([v(0, 0.17, 0.128), v(0, 0.262, 0.088), v(0, 0.3, 0), v(0, 0.258, -0.092), v(0, 0.15, -0.134)]), 18, 0.017, 7);
  add(one, comb.scale(0.55, 1, 1), mats.trim);
}

/** A sword stood on its point before him, its hilt under his hands: a fullered blade, a guard drawn down at its ends. */
function restedSword(node: Node, mats: CastleMats, x: number, z: number): void {
  board(node, 0.064, 0.7, 0.018, x, 0.2, z, mats.trim, { ease: 0.007 });
  add(node, shapes.cylinder(0.0452, 0.004, 0.11, 4, 1, true, Math.PI / 4).scale(1, 1, 0.3), mats.trim, x, 0.146, z);
  for (const face of [-1, 1]) board(node, 0.013, 0.52, 0.002, x, 0.36, z + face * 0.0098, mats.stoneShade, { ease: 0 }).castShadow = false;
  const guard = [v(x - 0.152, 0.888, z), v(x - 0.12, 0.905, z), v(x, 0.915, z), v(x + 0.12, 0.905, z), v(x + 0.152, 0.888, z)];
  add(node, shapes.tube(new shapes.CatmullRom3(guard), 14, 0.0165, 7), mats.marble);
  for (const end of [guard[0], guard[4]]) add(node, shapes.sphere(0.024, 9, 7), mats.marble, end.x, end.y, end.z);
  drum(node, 0.021, 0.022, 0.2, x, 0.922, z, mats.trim, 10);
  add(node, shapes.sphere(0.039, 12, 9), mats.marble, x, 1.14, z);
}

const smoothly = (from: number, to: number, at: number): number => {
  const share = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return share * share * (3 - 2 * share);
};
/** `radii` spread evenly along a limb, one read between them */
const along = (radii: readonly number[]) => (share: number): number => {
  const at = Math.min(0.9999, Math.max(0, share)) * (radii.length - 1), k = Math.floor(at);
  return radii[k] + (radii[k + 1] - radii[k]) * (at - k);
};

/** the cloak (m): its hem, where it's laid on his shoulders and where it's gathered at his neck; how far round it comes,
 *  how many folds it falls in and how deep they are at the hem; how thick the stone's left */
const CLOAK = { hem: 0.105, shoulder: 1.2, neck: 1.345, round: 2.05, folds: 9, deep: 0.05, thick: 0.016, across: 132, rows: 18 } as const;

/** The cloak's surface at `u` (-1 to 1 round his back) and `t` (0 at its hem, 1 at his neck), and how deep in a fold it is. */
function draped(u: number, t: number): { at: Vec3; fold: number } {
  const y = CLOAK.hem + (CLOAK.neck - CLOAK.hem) * t;
  const falls = 1 - smoothly(0.2, 0.92, t), gathered = smoothly(CLOAK.shoulder - 0.06, CLOAK.neck, y);
  // (round ridges and sharp valleys, each fold a little off the even, spreading as they come down)
  const phase = CLOAK.folds * Math.PI * 0.5 * (u + 0.085 * Math.sin(u * 4.3 + 0.7) + 0.045 * Math.sin(u * 9.1 + t * 2.4) * falls);
  const fold = Math.abs(Math.sin(phase)) ** 0.75;
  const r = (0.285 + 0.075 * falls + CLOAK.deep * (fold - 0.6) * (0.22 + 0.78 * falls)) * (1 - gathered) + 0.138 * gathered;
  const way = CLOAK.round * u * (1 - 0.12 * gathered);
  return { at: v(Math.sin(way) * r, y + 0.03 * u * u * (1 - t) + 0.006 * fold * falls, -Math.cos(way) * r * (0.8 + 0.14 * gathered) - 0.03 * (1 - gathered)), fold };
}

/** His cloak: a sheet with a back and a front to it, dark down its folds, a corded hem, and a rolled collar held by two
 *  round clasps and the chain between them. */
function cloak(node: Node, mats: CastleMats): void {
  const laid = new Laid();
  const shades: number[] = [];
  const { across, rows } = CLOAK;
  const step = 0.004;
  for (const inside of [0, 1]) {
    let before: number[] = [];
    for (let row = 0; row <= rows; row++) {
      const t = row / rows;
      const line = Array.from({ length: across + 1 }, (_, k) => {
        const u = (k / across) * 2 - 1;
        const { at, fold } = draped(u, t);
        const beside = draped(u + step, t).at.sub(draped(u - step, t).at), above = draped(u, t + step).at.sub(draped(u, t - step).at);
        const way = above.cross(beside).normalize();
        if (way.dot(v(at.x, 0, at.z)) < 0) way.negate();
        const shade = inside ? 0.45 : 0.6 + 0.4 * fold ** 0.6;
        shades.push(shade, shade * 0.985, shade * 0.96);
        return inside ? laid.corner(at.addScaledVector(way, -CLOAK.thick), way.negate(), u * 0.7, t * 0.6) : laid.corner(at, way, u * 0.7, t * 0.6);
      });
      if (row) {
        for (let k = 1; k <= across; k++) {
          const u = ((k - 0.5) / across) * 2 - 1, out = draped(u, t).at.setY(0);
          laid.quad(before[k - 1], before[k], line[k], line[k - 1], inside ? out.negate() : out);
        }
      }
      before = line;
    }
  }
  const sheet = laid.geometry();
  sheet.setAttribute('color', new Attribute(new Float32Array(shades), 3));
  add(node, sheet, mats.fluted);
  // --- its corded hem and its two front edges ---
  const edge = (points: Vec3[], r: number, steps: number) => fine(add(node, shapes.tube(new shapes.CatmullRom3(points), steps, r, 6), mats.marble));
  const hem = (up: number, r: number) => edge(Array.from({ length: 67 }, (_, k) => draped((k / 66) * 2 - 1, up).at), r, 132);
  hem(0.006, 0.0115);
  hem(0.045, 0.006);
  for (const u of [-1, 1]) edge(Array.from({ length: 12 }, (_, k) => draped(u, k / 11).at), 0.0115, 26);
  // --- the collar and its clasps ---
  const collar = Array.from({ length: 17 }, (_, k) => {
    const way = ((k / 16) * 2 - 1) * CLOAK.round * 0.96;
    return v(Math.sin(way) * 0.152, 1.35 - 0.035 * (Math.abs(k - 8) / 8) ** 2, -Math.cos(way) * 0.146);
  });
  add(node, shapes.tube(new shapes.CatmullRom3(collar), 40, 0.024, 9), mats.marble);
  for (const side of [-1, 1]) {
    const clasp = collar[side < 0 ? 0 : 16];
    fine(add(node, shapes.sphere(0.029, 14, 9).scale(1, 1, 0.5), mats.gold, clasp.x, clasp.y - 0.004, clasp.z + 0.021));
    fine(add(node, shapes.torus(0.031, 0.006, 6, 18), mats.marble, clasp.x, clasp.y - 0.004, clasp.z + 0.019));
  }
  const [from, to] = [collar[0], collar[16]];
  const chain = [v(from.x, from.y - 0.02, from.z + 0.03), v(0, from.y - 0.085, from.z + 0.115), v(to.x, to.y - 0.02, to.z + 0.03)];
  fine(add(node, shapes.tube(new shapes.CatmullRom3(chain), 18, 0.0065, 6), mats.gold));
}

/** One leg, a small step ahead of the other: cuisse, winged knee, greave with its calf, and a sabaton in lames. */
function leg(node: Node, mats: CastleMats, side: number): void {
  const x = 0.104 * side, z = 0.051 * side;
  const [hip, knee, ankle] = [v(x * 0.94, 0.72, z * 0.5), v(x, 0.5, z + 0.012), v(x, 0.165, z)];
  add(node, taperTube([hip, knee], along([0.086, 0.084, 0.07]), 6, 16), mats.marble);
  add(node, taperTube([knee, v(x, 0.36, z - 0.012), ankle], along([0.058, 0.069, 0.07, 0.056, 0.05]), 10, 16), mats.marble);
  add(node, shapes.sphere(0.068, 16, 12).scale(1, 1.05, 1), mats.marble, x, 0.503, z + 0.022);
  fine(add(node, shapes.cone(0.02, 0.03, 4).rotateX(Math.PI / 2), mats.marble, x, 0.505, z + 0.094));
  add(node, shapes.sphere(0.052, 12, 9).scale(0.3, 1.1, 1.15), mats.trim, x + side * 0.064, 0.5, z - 0.004);
  for (const [y, r] of [[0.575, 0.0815], [0.437, 0.0695], [0.196, 0.0555]]) {
    fine(add(node, shapes.torus(r, 0.0065, 6, 20).rotateX(Math.PI / 2), mats.trim, x, y, z + (y > 0.5 ? 0.004 : -0.004)));
  }
  fine(add(node, taperTube([v(x, 0.43, z + 0.064), v(x, 0.3, z + 0.058), v(x, 0.19, z + 0.05)], along([0.004, 0.009, 0.004]), 6, 6), mats.marble));
  // --- the sabaton, turned out a little ---
  const foot = new Node();
  foot.position.set(x, 0.092, z);
  foot.rotation.y = side * 0.2;
  node.add(foot);
  add(foot, shapes.sphere(1, 16, 9, 0, TAU, 0, Math.PI / 2).scale(0.056, 0.075, 0.072), mats.marble, 0, 0, -0.008);
  for (let k = 0; k < 4; k++) {
    const lame = shapes.sphere(1, 14, 7, 0, TAU, 0, Math.PI / 2).scale(0.058 - k * 0.0035, 0.062 - k * 0.0095, 0.05);
    add(foot, lame, k % 2 ? mats.trim : mats.marble, 0, 0, 0.045 + k * 0.032);
  }
}

/** One arm from his shoulder to `elbow` and on to `hand`: three lames over the shoulder, a fanned elbow, a flared cuff,
 *  and his fingers round what stands upright through his fist. */
export function arm(node: Node, mats: CastleMats, side: number, elbow: Vec3, hand: Vec3): void {
  const shoulder = v(side * 0.236, 1.2, -0.004);
  for (let k = 0; k < 3; k++) {
    const lame = new Node();
    lame.position.set(side * (0.226 + 0.018 * k), 1.222 - 0.043 * k, 0.002);
    lame.rotation.z = side * -(0.42 + 0.2 * k);
    node.add(lame);
    const [w, h, d] = [0.108 - k * 0.012, 0.085 - k * 0.006, 0.122 - k * 0.01];
    add(lame, shapes.sphere(1, 20, 9, 0, TAU, 0, Math.PI * 0.55).scale(w, h, d), mats.marble);
    const rim = fine(add(lame, shapes.torus(1, 0.075, 6, 26).rotateX(Math.PI / 2), mats.trim, 0, -0.006, 0));
    rim.scale.set(w * 0.99, 0.09, d * 0.99);
  }
  add(node, taperTube([shoulder, elbow], along([0.062, 0.066, 0.056]), 6, 14), mats.marble);
  add(node, taperTube([elbow, elbow.clone().lerp(hand, 0.88)], along([0.055, 0.061, 0.05, 0.041]), 8, 14), mats.marble);
  add(node, shapes.sphere(0.066, 16, 11), mats.marble, elbow.x, elbow.y, elbow.z);
  const fan = add(node, shapes.sphere(0.07, 14, 9).scale(0.28, 1, 1), mats.trim, elbow.x + side * 0.047, elbow.y - 0.004, elbow.z - 0.012);
  fan.rotation.z = side * 0.3;
  // --- the gauntlet: its cuff opens back up the arm ---
  const cuffed = (share: number) => elbow.clone().lerp(hand, share);
  add(node, taperTube([cuffed(0.5), cuffed(0.82)], along([0.071, 0.062, 0.05]), 5, 16), mats.marble);
  fine(add(node, taperTube([cuffed(0.485), cuffed(0.53)], along([0.074, 0.074]), 2, 16), mats.trim));
  const fist = new Node();
  fist.position.copy(hand);
  fist.rotation.y = Math.atan2(hand.x - elbow.x, hand.z - elbow.z);
  node.add(fist);
  add(fist, shapes.roundedBox(0.052, 0.09, 0.07, 3, 0.022), mats.marble, side * 0.027, 0, -0.012);
  for (let k = 0; k < 4; k++) {
    const curled = shapes.torus(0.036 - (k === 0 ? 0.002 : 0), 0.0118, 7, 14, Math.PI * 1.25).rotateX(Math.PI / 2);
    const finger = fine(add(fist, curled, mats.marble, 0, (k - 1.5) * 0.0215, 0.006));
    finger.rotation.y = side > 0 ? 0.35 : Math.PI * 0.64;
  }
  const thumb = [v(side * 0.03, 0.036, -0.03), v(side * -0.012, 0.048, -0.036), v(side * -0.036, 0.034, -0.008)];
  fine(add(fist, taperTube(thumb, along([0.016, 0.0135, 0.0115]), 7, 8), mats.marble));
}

/** His body between neck and thighs: a keeled breastplate and the fauld's lames under it, two tassets, the pleats of his
 *  coat below them, a belt with its boss, and a high gorget. */
export function trunk(node: Node, mats: CastleMats): void {
  const wrapped = (profile: readonly (readonly [number, number])[], depth: number, material = mats.marble) =>
    add(node, shapes.lathe(profile.map(([y, r]) => new Vec2(r, y)), 36).scale(1, 1, depth), material);
  const breast = shapes.lathe([[0.88, 0.166], [0.93, 0.163], [1.0, 0.178], [1.08, 0.208], [1.15, 0.226], [1.21, 0.222], [1.262, 0.187], [1.31, 0.128]]
    .map(([y, r]) => new Vec2(r, y)), 48).scale(1, 1, 0.76);
  const { position } = breast.attributes;
  for (let k = 0; k < position.count; k++) {
    const [x, y, z] = [position.getX(k), position.getY(k), position.getZ(k)];
    if (z <= 0) continue;
    // (a keel down its middle, its deepest over the belly, and a chest either side of it)
    const keel = 0.03 * Math.exp(-((x / 0.035) ** 2)) * smoothly(0.86, 1.02, y) * (1 - smoothly(1.1, 1.27, y));
    position.setZ(k, z + keel + 0.014 * Math.exp(-(((Math.abs(x) - 0.095) / 0.06) ** 2 + ((y - 1.15) / 0.07) ** 2)));
  }
  breast.computeVertexNormals();
  add(node, breast, mats.marble);
  for (const side of [-1, 1]) {
    // (a rolled edge at each armhole, and three flutes fanned over his chest)
    fine(add(node, shapes.tube(new shapes.CatmullRom3([v(side * 0.1, 1.285, 0.105), v(side * 0.168, 1.2, 0.142), v(side * 0.212, 1.09, 0.07)]), 14, 0.01, 7),
      mats.marble));
    for (let k = 0; k < 3; k++) {
      const [x, high] = [side * (0.04 + k * 0.034), 1.2 - k * 0.018];
      const face = (at: number, y: number) => v(at, y, Math.sqrt(Math.max(0, 0.047 - at * at)) * 0.76 * (y > 1.05 ? 1.04 : 0.94) + 0.013);
      fine(add(node, taperTube([face(x * 0.45, 1.0), face(x * 0.8, 1.1), face(x * 1.25, high)], along([0.003, 0.0065, 0.003]), 7, 5), mats.trim));
    }
  }
  wrapped([[1.255, 0.2], [1.268, 0.204], [1.3, 0.166], [1.345, 0.14], [1.392, 0.13], [1.4, 0.136], [1.408, 0.13], [1.4, 0.12]], 0.93);
  for (let k = 0; k < 3; k++) {
    const [y, r] = [0.858 - k * 0.052, 0.176 + k * 0.017];
    wrapped([[y - 0.05, r + 0.012], [y - 0.045, r + 0.02], [y - 0.036, r + 0.013], [y + 0.02, r - 0.002], [y + 0.026, r - 0.02]], 0.82,
      k % 2 ? mats.trim : mats.marble);
  }
  // --- the coat's skirt in pleats, darker between them ---
  const skirt = shapes.lathe([[0.5, 0.232], [0.51, 0.24], [0.56, 0.234], [0.66, 0.215], [0.74, 0.19]].map(([y, r]) => new Vec2(r, y)), 112);
  const shades = new Float32Array(skirt.attributes.position.count * 3);
  for (let k = 0; k < skirt.attributes.position.count; k++) {
    const at = v(skirt.attributes.position.getX(k), skirt.attributes.position.getY(k), skirt.attributes.position.getZ(k));
    const pleat = Math.abs(Math.sin(Math.atan2(at.x, at.z) * 10)) ** 0.7, falls = 1 - smoothly(0.56, 0.76, at.y);
    const out = 1 + (pleat - 0.65) * 0.13 * (0.35 + 0.65 * falls);
    skirt.attributes.position.setXYZ(k, at.x * out, at.y, at.z * out * 0.84);
    shades.fill(0.58 + 0.42 * pleat, k * 3, k * 3 + 3);
  }
  skirt.computeVertexNormals();
  skirt.setAttribute('color', new Attribute(shades, 3));
  add(node, skirt, mats.fluted);
  for (const side of [-1, 1]) {
    const tasset = new Node();
    tasset.position.set(side * 0.098, 0.665, 0.176);
    tasset.rotation.set(-0.2, side * 0.42, side * 0.05);
    node.add(tasset);
    board(tasset, 0.112, 0.15, 0.018, 0, -0.075, 0, mats.marble, { ease: 0.008 });
    board(tasset, 0.112, 0.016, 0.012, 0, -0.07, 0.013, mats.trim, { ease: 0.005 });
    fine(add(tasset, taperTube([v(0, -0.05, 0.009), v(0, 0.07, 0.009)], along([0.005, 0.009, 0.005]), 5, 6), mats.marble));
    for (const x of [-0.036, 0.036]) fine(add(tasset, shapes.sphere(0.0075, 8, 6), mats.gold, x, 0.058, 0.01));
  }
  wrapped([[0.862, 0.186], [0.868, 0.192], [0.892, 0.192], [0.898, 0.186], [0.898, 0.17]], 0.83, mats.gold);
  fine(add(node, shapes.cylinder(0.031, 0.034, 0.014, 18).rotateX(Math.PI / 2), mats.gold, 0, 0.88, 0.163));
  fine(add(node, shapes.sphere(0.014, 10, 7), mats.marble, 0, 0.88, 0.171));
}

/** A warden in marble, armed for his office, on a round foot. */
export function stoneKnight(node: Node, mats: CastleMats, office: Office = 'stair'): void {
  const ivory = mats.marble, grey = mats.trim, edge = mats.gold;
  const shield = office === 'shield', lamp = office === 'lantern', captain = office === 'warden';
  add(node, shapes.lathe([[0.27, 0], [0.27, 0.036], [0.262, 0.046], [0.246, 0.05], [0.24, 0.068], [0.25, 0.078], [0.25, 0.086], [0.242, 0.092], [0, 0.092]]
    .map(([r, y]) => new Vec2(r, y)), 36), grey);
  for (const side of [-1, 1]) {
    leg(node, mats, side);
    const elbow = v(side * 0.29, lamp && side > 0 ? 1.04 : 0.97, 0.045);
    const hand = lamp && side > 0 ? v(0.282, 1.284, 0.27) : shield && side < 0 ? v(-0.212, 0.985, 0.226)
      : v(shield ? 0.172 : lamp ? -0.129 : 0, 1.016 + side * 0.047, 0.27);
    arm(node, mats, side, elbow, hand);
  }
  trunk(node, mats);
  cloak(node, mats);
  helm(node, mats, 1.366, !captain);
  if (captain) {
    drum(node, 0.129, 0.125, 0.036, 0, 1.531, 0, edge, 16);
    for (let i = 0; i < 8; i++) {
      const a = TAU * i / 8;
      add(node, shapes.cone(0.036, i % 2 ? 0.083 : 0.13, 4), edge, 0.11 * Math.sin(a), 1.588, 0.11 * Math.cos(a));
    }
  }
  restedSword(node, mats, shield ? 0.172 : lamp ? -0.129 : 0, 0.27);
  if (shield) {
    const disc = add(node, shapes.cylinder(0.235, 0.235, 0.051, 24).rotateX(Math.PI / 2), grey, -0.2, 0.94, 0.35);
    disc.scale.y = 1.24;
    add(node, shapes.torus(0.218, 0.014, 6, 24), ivory, -0.2, 0.94, 0.379).scale.y = 1.24;
    add(node, shapes.box(0.17, 0.17, 0.029).rotateZ(Math.PI / 4), edge, -0.2, 0.94, 0.39);
    add(node, shapes.sphere(0.045, 14, 9), grey, -0.2, 0.94, 0.41);
  }
  if (lamp) {
    drum(node, 0.095, 0.064, 0.044, 0.282, 1.33, 0.27, edge, 8);
    drum(node, 0.069, 0.069, 0.145, 0.282, 1.374, 0.27, ivory, 8);
    drum(node, 0.016, 0.096, 0.074, 0.282, 1.519, 0.27, grey, 8);
    for (let k = 0; k < 4; k++) {
      const a = TAU * k / 4;
      drum(node, 0.007, 0.007, 0.16, 0.282 + 0.07 * Math.sin(a), 1.37, 0.27 + 0.07 * Math.cos(a), edge, 5);
    }
  }
}

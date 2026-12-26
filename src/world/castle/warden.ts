// The marble wardens on the terrace and on the stair. Their poses are cut around
// the weapon or lantern, with the hands, cloak and base all supporting its weight.
import { Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { board } from './joinery';
import { add, drum, pole } from './kit';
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
function helm(node: Node, mats: CastleMats, y: number, crested: boolean): void {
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

export function stoneKnight(node: Node, mats: CastleMats, office: Office = 'stair'): void {
  const ivory = mats.marble, grey = mats.trim, edge = mats.gold;
  const shield = office === 'shield', lamp = office === 'lantern', captain = office === 'warden';
  const carved = (profile: number[][], depth: number, surface = ivory, sides = 24) => {
    const rings = shapes.lathe(profile.map(([y, r]) => new Vec2(r, y)), sides);
    return add(node, rings.scale(1, 1, depth), surface);
  };
  const pip = (x: number, y: number, z: number, r: number, surface = edge) =>
    add(node, shapes.sphere(r, 7, 5), surface, x, y, z);
  const curl = (points: Vec3[], r: number, surface = ivory) =>
    add(node, shapes.tube(new shapes.CatmullRom3(points), 10, r, 6), surface);
  carved([[0, 0.27], [0.045, 0.27], [0.07, 0.24], [0.084, 0.25], [0.092, 0]], 1, grey, 16);
  // Independent sabatons and greaves with a small step forward.
  for (const side of [-1, 1]) {
    const x = 0.104 * side, z = 0.051 * side;
    add(node, shapes.roundedBox(0.128, 0.089, 0.219, 2, 0.026).rotateY(side * 0.17), ivory, x, 0.129, z + 0.054);
    for (let k = 0; k < 3; k++) add(node, shapes.torus(0.057, 0.008, 4, 10, Math.PI),
      grey, x + side * 0.012, 0.137, z + 0.06 + k * 0.029);
    pole(node, v(x, 0.15, z), v(x, 0.676, z * 0.7), 0.064, ivory, 12);
    pip(x, 0.505, z + 0.033, 0.081, ivory).scale.set(1.03, 1.18, 0.83);
    pole(node, v(x, 0.208, z + 0.062), v(x, 0.472, z + 0.047), 0.012, grey, 5);
    for (const y of [0.18, 0.41]) drum(node, 0.069, 0.067, 0.027, x, y, z * 0.83, grey, 12);
  }
  // Fan folds widen towards the ground. The turned-up outer edge catches the light.
  const cloak = shapes.plane(1, 1, 36, 9), p = cloak.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const u = p.getX(k) * 2, t = p.getY(k) + 0.5, a = -2.08 * u;
    const r = 0.318 - t * 0.109 + 0.022 * Math.cos(10 * Math.PI * u) * (1 - t * 0.6);
    p.setXYZ(k, Math.sin(a) * r, 0.12 + 1.17 * t + 0.035 * u * u, -Math.cos(a) * r * 0.74 - 0.061);
  }
  cloak.computeVertexNormals();
  add(node, cloak, grey);
  carved([[0.54, 0.238], [0.564, 0.248], [0.63, 0.239], [0.9, 0.168], [1.03, 0.176],
    [1.15, 0.237], [1.22, 0.253], [1.29, 0.207], [1.34, 0.107]], 0.78);
  for (let k = -3; k <= 3; k++) {
    const a = k * 0.38;
    pole(node, v(Math.sin(a) * 0.243, 0.57, Math.cos(a) * 0.19),
      v(Math.sin(a) * 0.175, 0.88, Math.cos(a) * 0.135), 0.012, grey, 6);
    pip(Math.sin(a) * 0.238, 0.61, Math.cos(a) * 0.19, 0.009, grey);
  }
  for (const y of [0.822, 0.884, 0.97]) carved([[y, 0.198], [y + 0.014, 0.202], [y + 0.068, 0.175]], 0.81, grey);
  carved([[0.933, 0.194], [0.96, 0.195]], 0.82, edge);
  // Gorget, fluted breast and layered pauldrons.
  carved([[1.253, 0.202], [1.29, 0.165], [1.336, 0.139], [1.383, 0.128]], 0.93, grey);
  for (const side of [-1, 1]) {
    const s = side;
    for (let k = 0; k < 3; k++) {
      const x = s * (0.232 + 0.014 * k), y = 1.236 - 0.047 * k;
      add(node, shapes.sphere(1, 12, 8).scale(0.11, 0.102 - k * 0.009, 0.133), k === 1 ? grey : ivory, x, y, 0);
      pip(x, y, 0.13, 0.012, grey);
    }
    curl([v(0, 1.07, 0.165), v(s * 0.105, 1.151, 0.173), v(s * 0.18, 1.232, 0.124)], 0.015, grey);
    curl([v(0, 1.163, 0.198), v(s * 0.091, 1.19, 0.185), v(s * 0.165, 1.249, 0.126)], 0.009, edge);
    const elbow = v(s * 0.277, lamp && s > 0 ? 1.04 : 0.966, 0.051);
    const hand = lamp && s > 0 ? v(0.282, 1.284, 0.27) : shield && s < 0 ? v(-0.212, 0.985, 0.226)
      : v(shield ? 0.172 : lamp ? -0.129 : s * 0.041, 1.016 + s * 0.043, 0.268);
    pole(node, v(s * 0.259, 1.17, 0.011), elbow, 0.069, grey, 12);
    pip(elbow.x, elbow.y, elbow.z, 0.083, ivory);
    pole(node, elbow, hand, 0.056, ivory, 12);
    const cuff = elbow.clone().lerp(hand, 0.75);
    pole(node, cuff, cuff.clone().lerp(hand, 0.34), 0.067, grey, 10);
    pip(hand.x, hand.y, hand.z, 0.061, ivory);
    for (let k = -1; k <= 1; k++) pip(hand.x, hand.y + 0.023 * k, hand.z + 0.044, 0.018, grey).scale.x = 1.72;
  }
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
    pip(-0.2, 0.94, 0.41, 0.045, grey);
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

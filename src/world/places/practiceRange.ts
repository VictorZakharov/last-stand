// The watch's practice range (data/practiceRange.ts): a round straw butt on its easel, arrows left in it, bales stacked
// behind it to stop what goes wide, and at the lane's other end the log they shoot from behind, with a tub of arrows by
// it and a bow left on its peg. In the houses' one grain (world/houseKit.ts), so it adds no material.
import { Color, Geometry, Node, Vec2, Vec3, floats } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { onRange, RANGE } from '../../data/practiceRange';
import { taperTube } from '../../entities/models/shapes';
import { mulberry } from '../../util';
import { coarseFromAfar } from '../farCopies';
import { STRAW, hayBale } from '../farmKit';
import { straws } from '../flowers';
import { Blocks, type HouseMats } from '../houseKit';
import type { PlaceKit } from '../placeKit';
import { standing } from '../solids';
import { landHeight } from '../villageLand';
import { cask } from '../yardKit';
import { bar } from './oddments';

const OAK = 0x6d5137, DARK = 0x4d3a28, SHAFT = 0x9a7a4e, CORD = 0xa08a5c;
const v = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** the butt: how big round, how thick, and its middle's height (m) */
const BUTT = { r: 0.6, thick: 0.2, high: 1.14 };
/** its rings, painted by hand in what paint there was, out from its middle: chalk, woad, madder, ochre */
const RINGS: readonly [r: number, tone: number][] = [[0.115, 0x9c7b3d], [0.255, 0x743a2d], [0.395, 0x47535a], [0.535, 0xa89d85]];
const straw = new Color(0xa98d58), wetted = new Color(0x6f5a36);

/** The butt's face: coils of straw rope sewn round, the paint worn off their backs and shot away in its middle. */
function painted(x: number, y: number, _z: number, into: Color): Color {
  const out = Math.hypot(x, y) + (valueNoise3(x * 7, y * 7, 3, 4) - 0.5) * 0.02, ring = RINGS.find(([r]) => out < r);
  const coil = 0.5 + 0.5 * Math.cos(out * Math.PI * 2 / 0.047), twist = valueNoise3(Math.atan2(y, x) * out * 40, out * 60, 5, 6);
  into.copy(straw).lerp(wetted, Math.max(0, -y) * 0.6);
  const worn = Math.max(0, Math.min(1, (valueNoise3(x * 11, y * 11, 1, 9) - 0.34) * 2.3 + coil * 0.18 - (out < 0.2 ? 0.3 : 0)));
  if (ring) into.lerp(PAINT.set(ring[1]), 0.2 + 0.62 * worn);
  return into.multiplyScalar((0.7 + 0.28 * coil) * (0.86 + 0.26 * twist));
}
const PAINT = new Color();

/** An arrow standing in what's at (x, y, z) of `b`, along +z before it's turned: three goose feathers, cut slanting and
 *  a little ragged, the cock feather dyed. */
function arrow(b: Blocks, H: HouseMats, [x, y, z]: readonly [number, number, number], tip: number, turn: number, seed: number, long = 0.5): void {
  const g = new Node(), rng = mulberry(seed);
  g.position.set(x, y, z);
  g.rotation.set(tip, turn, 0, 'YXZ');
  b.g.add(g);
  const a = new Blocks(g);
  bar(a, H, v(0, 0, -0.04), v(0, 0, long), 0.0056, SHAFT, false);
  bar(a, H, v(0, 0, long - 0.004), v(0, 0, long + 0.016), 0.0072, 0x33261a, false);
  // (bound on with thread at either end)
  for (const at of [long - 0.17, long - 0.035]) bar(a, H, v(0, 0, at), v(0, 0, at + 0.012), 0.0068, 0x5a3a28, false);
  const roll = rng() * 6.28;
  for (let k = 0; k < 3; k++) {
    const round = roll + k * Math.PI * 2 / 3, dyed = k === 0, at: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [], n = 9, c = Math.cos(round), s = Math.sin(round);
    for (let i = 0; i <= n; i++) {
      // (low where it starts, up in a curve, cut off slanting by the nock; a barb or two parted)
      const t = i / n, high = 0.024 * Math.min(1, t * 1.7) ** 0.7 * (t > 0.9 ? 1 - (t - 0.9) * 5 : 1) * (0.93 + rng() * 0.12), curl = 0.004 * Math.sin(t * 3);
      for (const up of [0.004, 0.004 + high]) {
        at.push(c * up - s * curl * (up > 0.01 ? 1 : 0), s * up + c * curl * (up > 0.01 ? 1 : 0), long - 0.165 + t * 0.14 + (up > 0.01 ? 0.008 : 0));
        normal.push(-s, c, 0);
        uv.push(t, up * 20);
      }
      if (i) { const o = (i - 1) * 2; index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o, o + 2, o + 1, o + 1, o + 2, o + 3); }
    }
    const vane = new Geometry(), tone = new Color(dyed ? 0x74402f : [0x9d968a, 0xaaa294][k % 2]);
    vane.setAttribute('position', floats(at, 3));
    vane.setAttribute('normal', floats(normal, 3));
    vane.setAttribute('uv', floats(uv, 2));
    vane.setIndex(index);
    a.mesh(vane, H.dressed, (px, py, pz, into) => into.copy(tone).multiplyScalar(0.72 + 0.3 * Math.min(1, Math.hypot(px, py) / 0.022) + 0.12 * Math.sin((pz * 9 + Math.hypot(px, py) * 6) * 60))).castShadow = false;
  }
}

/** The butt: a boss of coiled straw on a three legged easel, turned up a little to the mark. */
function butt(b: Blocks, H: HouseMats): void {
  const { r, thick, high } = BUTT;
  for (const s of [-1, 1]) bar(b, H, v(s * 0.58, -0.1, 0.16), v(s * 0.15, 1.92, -0.14), 0.042, OAK);
  bar(b, H, v(0.04, -0.1, -0.78), v(0, 1.86, -0.16), 0.042, DARK);
  bar(b, H, v(-0.56, 0.46, 0.13), v(0.56, 0.46, 0.13), 0.038, OAK);
  // (lashed where they cross)
  b.mesh(shapes.torus(0.075, 0.014, 5, 12).rotateX(1.2), H.dressed, CORD).position.set(0, 1.78, -0.13);
  for (const s of [-1, 1]) b.mesh(shapes.torus(0.05, 0.011, 5, 10).rotateY(0.5), H.dressed, CORD).position.set(s * 0.47, 0.46, 0.115);
  const face = b.at(0, high, 0.13);
  face.g.rotation.x = -0.14;
  const boss = shapes.lathe([[0.001, -thick / 2], [r - 0.06, -thick / 2], [r - 0.012, -0.07], [r, 0], [r - 0.012, 0.07], [r - 0.06, thick / 2]].map(([x, y]) => new Vec2(x, y)), 40).rotateX(Math.PI / 2);
  face.mesh(boss, H.dressed, (x, y, z, into) => into.copy(straw).multiplyScalar(0.62 + 0.3 * valueNoise3(x * 30, y * 30, z * 50, 2) + 0.12 * Math.cos(z * 90)));
  // (its face fine enough for the paint's edges)
  const disc = new Geometry(), at: number[] = [0, 0, 0.004], normal: number[] = [0, 0, 1], uv: number[] = [0, 0], index: number[] = [], rows = 26, round = 72;
  for (let j = 1; j <= rows; j++) for (let k = 0; k < round; k++) {
    const a = k / round * Math.PI * 2, out = (r - 0.05) * j / rows;
    at.push(Math.cos(a) * out, Math.sin(a) * out, 0.004);
    normal.push(0, 0, 1);
    uv.push(Math.cos(a) * out, Math.sin(a) * out);
    const o = 1 + (j - 1) * round, i = o - round, next = (k + 1) % round;
    if (j === 1) index.push(0, 1 + k, 1 + next); else index.push(i + k, o + k, o + next, i + k, o + next, i + next);
  }
  disc.setAttribute('position', floats(at, 3));
  disc.setAttribute('normal', floats(normal, 3));
  disc.setAttribute('uv', floats(uv, 2));
  disc.setIndex(index);
  face.mesh(disc, H.dressed, painted).position.z = thick / 2;
  for (const [k, [x, y, tip, turn]] of [[0.04, 0.05, 0.05, -0.05], [-0.15, 0.13, 0.1, 0.09], [0.2, -0.22, 0.03, -0.1], [-0.05, -0.08, 0.07, 0.03]].entries()) {
    arrow(face, H, [x, y, thick / 2], tip, turn, 40 + k);
    face.mesh(shapes.circle(0.014, 7), H.dressed, 0x33251a).position.set(x, y, thick / 2 + 0.006);
  }
}

/** Bales stacked behind the butt, wider and higher than it: what goes wide stops in them, not in the palisade. */
function backstop(b: Blocks, H: HouseMats): void {
  const w = 1.02, h = 0.48, d = 0.58;
  [[-1.06, 0, 0.03], [0, 0, -0.02], [1.05, 0, 0.05], [-0.55, 1, -0.04], [0.52, 1, 0.03], [0.02, 2, 0.05]].forEach(([x, row, turn], k) => hayBale(b.at(x, row * (h - 0.02) - 0.03, -1.3, turn), H, w, h, d, 700 + k));
  arrow(b, H, [-0.98, 0.33, -1.0], 0.05, 0.05, 61);
  b.mesh(straws(130, 0.16, STRAW, (q) => ({ root: v((q() - 0.5) * 3, 0.02, -1.1 + q() * 1.9), way: v(q() - 0.5, 0.05, q() - 0.5) }), mulberry(31)), H.dressed).castShadow = false;
}

/** The mark: a log laid across the lane, a tub of arrows by it, and a bow hung on a post. */
function mark(b: Blocks, H: HouseMats): void {
  const log = b.mesh(taperTube([v(-0.85, 0, 0.02), v(-0.2, 0.005, -0.01), v(0.4, 0, 0.012), v(0.85, 0.004, 0)], (t) => 0.082 - 0.012 * t, 24, 12), H.dressed, (x, y, z, into) => into.set(0x5d4731)
    .multiplyScalar(0.72 + 0.4 * valueNoise3(x * 5, Math.atan2(y, z) * 3, 2, 7) + (y > 0.055 ? 0.18 : 0)));
  log.position.y = 0.06;
  for (const [x, s] of [[-0.85, -1], [0.85, 1]]) {
    const cut = b.mesh(shapes.circle(s < 0 ? 0.08 : 0.069, 14).rotateY(s * Math.PI / 2), H.dressed, (_x, y, z, into) => into.set(0xa98455).multiplyScalar(0.8 + 0.16 * Math.sin(Math.hypot(y, z) * 260)));
    cut.position.set(x + s * 0.002, 0.063, s < 0 ? 0.02 : 0);
  }
  for (const x of [-0.6, 0.62]) for (const s of [-1, 1]) bar(b, H, v(x, -0.06, s * 0.09), v(x, 0.12, s * 0.09), 0.016, DARK);
  const tub = b.at(1.18, 0, 0.32);
  cask(tub, H, 0.17, 0.46, 9, { inside: 0.1 });
  const rng = mulberry(52);
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4, out = 0.035 + (k % 3) * 0.035;
    arrow(tub, H, [Math.cos(a) * out, 0.12, Math.sin(a) * out], -Math.PI / 2 + (rng() - 0.5) * 0.22, a, 80 + k, 0.62);
  }
  const post = b.at(-1.3, 0, 0.3, 0.35);
  bar(post, H, v(0, -0.2, 0), v(0.02, 1.38, 0), 0.05, OAK);
  bar(post, H, v(0.02, 1.2, 0.02), v(0.02, 1.25, 0.15), 0.013, DARK, false);
  // (a yew bow by its string, unshot)
  const limbs = Array.from({ length: 13 }, (_, k) => { const t = k / 6 - 1; return v(-0.17 * (1 - t * t) - 0.03, 0.92 + t * 0.7, 0.085); });
  post.mesh(taperTube(limbs, (t) => 0.014 - 0.008 * Math.abs(t * 2 - 1), 24, 7), H.dressed, (_x, y, _z, into) => into.set(Math.abs(y - 0.92) < 0.07 ? 0x4a3020 : 0x8a5f35));
  bar(post, H, limbs[0], limbs[12], 0.0025, 0xcabf9f, false);
}

export function build(kit: PlaceKit): void {
  const H = kit.M.house, all = new Node();
  all.name = 'practice range';
  all.userData.mergeApart = true;
  coarseFromAfar(all);
  kit.scene.add(all);
  const [mx, mz] = onRange(0, RANGE.long);
  for (const [name, x, z, make] of [['archery butt', RANGE.x, RANGE.z, butt], ['range backstop', RANGE.x, RANGE.z, backstop], ['shooting mark', mx, mz, mark]] as const) {
    const node = new Node(), floor = landHeight(x, z);
    node.name = name;
    node.position.set(x, floor, z);
    node.rotation.y = RANGE.faces;
    all.add(node);
    make(new Blocks(node), H);
    standing(node, kit.scene, kit.obstacles, { floor, asDrawn: true });
  }
}

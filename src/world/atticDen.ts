// Where Odo hid, at the far end of the Hall's attic: a low partition of boards with a gap in it that a boy could crawl
// through and an old wardrobe shoved across it; behind it his blanket, his wooden knight, the lantern he sat by, what he
// chalked on the boards while he waited, and his father's sea chest with a cloth over what he put there. On the attic's
// own boards, from the window's light to the wardrobe, the chalk arrows he left to find it by. What moves is named:
// world/atticMoves.ts turns the wardrobe on its foot and draws the cloth off (game/atticSearch.ts).
import { DoubleSide, floats, Geometry, LitMaterial, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { DEN, HOUSE } from '../data/houses/attic';
import { clamp, lerp } from '../util';
import { roofOver } from './atticRoof';
import { buildHorn } from './memory/horn';
import { box, drum, keepApart, type Build } from './rooms';
import { armsMats, clothOf, lanternBody, settle, strongbox } from './shopArms';

/** a line of chalk on a flat thing: points (m), as a boy draws it, a ribbon a finger wide */
type Line = readonly (readonly [number, number])[];
function chalkOf(lines: readonly Line[], wide = 0.016): Geometry {
  const at: number[] = [], index: number[] = [];
  for (const line of lines) {
    for (let k = 0; k + 1 < line.length; k++) {
      const [ax, ay] = line[k], [bx, by] = line[k + 1], d = Math.hypot(bx - ax, by - ay) || 1;
      const nx = (-(by - ay) / d) * wide * 0.5, ny = ((bx - ax) / d) * wide * 0.5, n = at.length / 3;
      at.push(ax + nx, ay + ny, 0, ax - nx, ay - ny, 0, bx + nx, by + ny, 0, bx - nx, by - ny, 0);
      index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(at, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const round = (x: number, y: number, r: number, from = 0, to = Math.PI * 2, n = 14): Line =>
  Array.from({ length: n + 1 }, (_, k) => { const a = lerp(from, to, k / n); return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });

/** What he drew: an arrow, a horn, his village with his father at its wall. */
const ARROW: readonly Line[] = [[[0, -0.34], [0.02, -0.1], [0, 0.16]], [[-0.13, 0.02], [0, 0.18], [0.14, 0.03]]];
const HORN: readonly Line[] = [
  [[-0.3, -0.02], [-0.16, -0.1], [0.02, -0.1], [0.17, 0.02], [0.25, 0.2]], [[-0.29, 0.02], [-0.15, -0.045], [0, -0.03], [0.09, 0.07], [0.09, 0.25]],
  [[0.09, 0.25], [0.17, 0.27], [0.25, 0.2]], [[-0.3, -0.02], [-0.29, 0.02]], [[0.31, 0.3], [0.39, 0.4]], [[0.2, 0.36], [0.23, 0.48]], [[0.36, 0.2], [0.48, 0.22]],
];
const house = (x: number, w: number, h: number): Line[] => [[[x, 0], [x, h], [x + w / 2, h * 1.6], [x + w, h], [x + w, 0]], [[x + w * 0.4, 0], [x + w * 0.4, h * 0.5], [x + w * 0.62, h * 0.5], [x + w * 0.62, 0]]];
const person = (x: number, h: number, up = 0): Line[] => [round(x, up + h * 0.86, h * 0.14), [[x, up + h * 0.72], [x, up + h * 0.34], [x - h * 0.15, up]],
  [[x, up + h * 0.34], [x + h * 0.15, up]], [[x - h * 0.22, up + h * 0.52], [x, up + h * 0.62], [x + h * 0.22, up + h * 0.56]]];
const VILLAGE: readonly Line[] = [
  ...house(-0.62, 0.24, 0.17), ...house(-0.31, 0.2, 0.15), ...house(-0.05, 0.28, 0.2),
  [[0.34, 0], [0.34, 0.24], [0.42, 0.24], [0.42, 0.2], [0.5, 0.2], [0.5, 0.24], [0.58, 0.24], [0.58, 0.2], [0.66, 0.2], [0.66, 0.24], [0.72, 0.24], [0.72, 0]],
  ...person(0.52, 0.27, 0.24), ...person(0.24, 0.16), round(-0.45, 0.47, 0.055),
];

/** the cloth, its place on the chest's lid: along, across (m) and its grid */
const CLOTH = { w: 0.92, d: 0.72, nx: 30, nz: 24 };
/** the horn as it lies on the chest: its height over the boards, how it's turned */
export const HORN_LIES = { x: DEN.chest.x - 0.24, y: 0.535, z: DEN.chest.z + 0.03, turn: 0.16 };

/** How high what lies under the cloth stands at (x, z) of the chest's lid (m). */
function under(x: number, z: number): number {
  const u = clamp((x + 0.27) / 0.52, 0, 1), mid = 0.03 - 0.07 * Math.sin(u * Math.PI), r = 0.028 + 0.06 * u * u;
  const off = Math.abs(z - mid) / (r + 0.05);
  const along = clamp((x + 0.36) / 0.1, 0, 1) * clamp((0.37 - x) / 0.09, 0, 1);
  return Math.max(0, 1 - off * off) * (r * 2 + 0.02) * along;
}

/** The cloth over the horn (`k` 0), drawn up and off it toward a hand at its corner (1), written into `g`. `hand`: where
 *  that is, in the cloth's own frame. */
export function drapeCloth(g: Geometry, k: number, hand: Vec3): void {
  const p = g.attributes.position, { w, d, nx, nz } = CLOTH;
  for (let i = 0; i <= nx; i++) {
    for (let m = 0; m <= nz; m++) {
      const x = (i / nx - 0.5) * w, z = (m / nz - 0.5) * d;
      // (lying: over the horn, its edges down over the lid's)
      const outX = Math.max(0, Math.abs(x) - 0.4), outZ = Math.max(0, Math.abs(z) - 0.245);
      const lx = Math.sign(x) * Math.min(Math.abs(x), 0.4 + outX * 0.25), lz = Math.sign(z) * Math.min(Math.abs(z), 0.245 + outZ * 0.22);
      const fold = 0.008 * Math.sin(x * 23 + z * 9) * Math.sin(z * 17 - x * 5);
      const ly = 0.012 + under(x, z) + Math.max(0, fold) - outX * 0.9 - outZ * 0.92 + 0.012 * Math.sin(x * 31) * Math.min(1, outZ * 9);
      // (held: hung from the hand by its corner, a sheet falling open below it in a few deep folds to its far corner.
      // Gathered round in a ring instead, it hung as a cone)
      const far = Math.hypot(w / 2 - x, d / 2 - z), across = Math.atan2(d / 2 - z, w / 2 - x) / (Math.PI / 4) - 1;
      const open = Math.min(1, far * 1.6), wide = 0.03 + 0.24 * open * (1 - 0.35 * far), deep = 0.045 * open * Math.cos(across * 7.5);
      const hx = hand.x + across * wide * 0.4 + deep, hz = hand.z + across * wide * 0.9 - deep * 0.4;
      const hy = hand.y - far * (0.93 - 0.1 * Math.abs(across));
      const e = clamp(k * 1.75 - far * 0.72, 0, 1), s = e * e * (3 - 2 * e);
      p.setXYZ(i * (nz + 1) + m, lerp(lx, hx, s), Math.max(lerp(ly, hy, s) + 0.16 * Math.sin(s * Math.PI), -0.5), lerp(lz, hz, s));
    }
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
}
function clothGeometry(): Geometry {
  const { nx, nz } = CLOTH, g = new Geometry(), index: number[] = [];
  g.setAttribute('position', floats(new Array((nx + 1) * (nz + 1) * 3).fill(0), 3));
  for (let i = 0; i < nx; i++) for (let m = 0; m < nz; m++) {
    const a = i * (nz + 1) + m, b = a + nz + 1;
    index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  g.setIndex(index);
  drapeCloth(g, 0, new Vec3());
  return g;
}

export function atticDen(room: Build): void {
  const { g, M, obstacles } = room, [half] = HOUSE.half, A = armsMats(M, new LitMaterial({ color: 0x8d9098, metalness: 0.8, roughness: 0.5 }));
  const chalk = new LitMaterial({ color: 0xe9e4d6, roughness: 1, side: DoubleSide });
  const part = (name: string, x: number, z: number, turn = 0): Node => {
    const n = new Node();
    n.name = name;
    n.position.set(x, 0, z);
    n.rotation.y = turn;
    g.add(n);
    return n;
  };
  // --- the partition: old boards nailed upright to a rail, a gap in its middle ---
  const wall = part('den boards', 0, DEN.wall);
  for (const side of [-1, 1]) {
    for (let x = DEN.gap + 0.09, k = 0; x < half - 0.1; x += 0.178, k++) {
      const high = Math.min(1.18 + 0.05 * Math.sin(k * 2.7 + side), roofOver(x + 0.09) - 0.12);
      if (high < 0.2) break;
      box(wall, 0.17, high, 0.026, side * x, 0, 0, k % 3 ? M.panel : M.oak);
    }
    box(wall, half - DEN.gap - 0.5, 0.08, 0.05, side * ((half - 0.5 + DEN.gap) / 2), 0.32, -0.035, M.timber);
    box(wall, 0.09, 1.3, 0.09, side * (DEN.gap + 0.01), 0, -0.02, M.timber);
    for (let x = DEN.gap + 0.2; x < half; x += 0.36) obstacles.push({ x: side * x, z: DEN.wall, r: 0.2, h: 1.2 });
  }
  settle(wall);
  // --- the wardrobe across the gap: it turns about its west foot ---
  const { w, h, d } = DEN.wardrobe, hinge = part('den wardrobe', -w / 2, DEN.wall + d / 2 + 0.03), box0 = new Node();
  box0.position.x = w / 2;
  hinge.add(box0);
  box(box0, w - 0.06, h - 0.16, d - 0.05, 0, 0.08, 0, M.panel);
  box(box0, w, 0.1, d, 0, 0, 0, M.timber);
  box(box0, w + 0.07, 0.07, d + 0.05, 0, h - 0.09, 0, M.timber);
  box(box0, w + 0.02, 0.05, d + 0.01, 0, h - 0.14, 0, M.oak);
  for (const side of [-1, 1]) {
    box(box0, 0.07, h - 0.2, 0.05, side * (w / 2 - 0.04), 0.1, d / 2 - 0.02, M.timber);
    box(box0, w / 2 - 0.09, h - 0.3, 0.03, side * (w / 4 - 0.02), 0.14, d / 2 - 0.02, M.oak);
    for (const [y, high] of [[0.24, 0.52], [0.86, 0.68]]) box(box0, w / 2 - 0.26, high, 0.018, side * (w / 4 - 0.02), y, d / 2 + 0.002, M.panel);
    drum(box0, 0.02, 0.016, 0.045, side * 0.06, 0.84, d / 2 + 0.035, M.brass, 10).rotation.x = Math.PI / 2;
  }
  settle(hinge);
  keepApart(hinge);
  // --- his den ---
  const pallet = part('den bed', 1.5, -4.95, 0.08);
  const straw = new Mesh(shapes.roundedBox(0.82, 0.13, 1.55, 4, 0.06), clothOf(0x8d7a50)), blanket = new Mesh(shapes.roundedBox(0.88, 0.035, 1.05, 3, 0.017), clothOf(0x46586c));
  straw.position.set(0, 0.068, 0);
  blanket.position.set(0.02, 0.143, 0.2);
  blanket.rotation.y = 0.1;
  const fold = new Mesh(shapes.roundedBox(0.86, 0.05, 0.16, 3, 0.024), clothOf(0x5d728a));
  fold.position.set(-0.03, 0.166, -0.32);
  fold.rotation.y = 0.1;
  const pillow = new Mesh(shapes.roundedBox(0.44, 0.1, 0.27, 4, 0.05), clothOf(0xa9977a));
  pillow.position.set(0, 0.175, -0.58);
  pallet.add(straw, blanket, fold, pillow);
  settle(pallet);
  obstacles.push({ x: 1.5, z: -4.55, r: 0.45, h: 0.3 }, { x: 1.5, z: -5.3, r: 0.45, h: 0.3 });
  const crate = part('den crate', -1.35, -5.2, 0.3);
  for (let k = 0; k < 4; k++) box(crate, 0.52, 0.098, 0.42, 0, 0.003 + k * 0.103, 0, k % 2 ? M.oak : M.panel);
  // (the lantern he sat by, burnt out, and his knight on guard beside it)
  lanternBody(crate, M, new Vec3(-0.12, 0.6, -0.04), 0.17);
  const knight = new Node();
  knight.position.set(0.14, 0.415, 0.06);
  knight.rotation.y = 0.5;
  drum(knight, 0.034, 0.045, 0.016, 0, 0, 0, M.timber, 14);
  drum(knight, 0.021, 0.034, 0.085, 0, 0.016, 0, M.oak, 12);
  drum(knight, 0.024, 0.021, 0.02, 0, 0.1, 0, M.oak, 12);
  const head = new Mesh(shapes.sphere(0.021, 14, 10), M.oak);
  head.position.set(0, 0.138, 0);
  knight.add(head);
  drum(knight, 0.004, 0.024, 0.03, 0, 0.146, 0, M.iron, 12);
  box(knight, 0.008, 0.11, 0.006, 0.04, 0.05, 0.012, M.timber);
  box(knight, 0.034, 0.045, 0.007, -0.034, 0.045, 0.014, clothOf(0x7a2f28));
  crate.add(knight);
  settle(crate);
  obstacles.push({ x: -1.35, z: -5.2, r: 0.36, h: 0.7 });
  // --- his father's chest, and what lies on it ---
  const chest = strongbox(M, A, 0.88, 0.5, 0.52);
  chest.name = 'den chest';
  chest.position.set(DEN.chest.x, 0, DEN.chest.z);
  g.add(chest);
  settle(chest);
  obstacles.push({ x: DEN.chest.x - 0.22, z: DEN.chest.z, r: 0.32, h: 0.6 }, { x: DEN.chest.x + 0.22, z: DEN.chest.z, r: 0.32, h: 0.6 });
  const horn = buildHorn(true);
  horn.name = 'den horn';
  horn.position.set(HORN_LIES.x, HORN_LIES.y, HORN_LIES.z);
  horn.rotation.set(-Math.PI / 2 + 0.12, 0, HORN_LIES.turn);
  g.add(horn);
  keepApart(horn);
  const cloth = new Mesh(clothGeometry(), new LitMaterial({ color: 0x6f6656, roughness: 0.95, side: DoubleSide }));
  cloth.name = 'den cloth';
  cloth.position.set(DEN.chest.x, 0.5, DEN.chest.z);
  cloth.castShadow = cloth.receiveShadow = true;
  g.add(cloth);
  keepApart(cloth);
  // --- his chalk ---
  const marks = part('den chalk', 0, 0);
  const mark = (lines: readonly Line[], x: number, z: number, turn: number, size = 1): void => {
    const m = new Mesh(chalkOf(lines, 0.018 / size), chalk);
    m.scale.setScalar(size);
    m.rotation.set(-Math.PI / 2, 0, turn);
    m.position.set(x, 0.004, z);
    m.receiveShadow = true;
    marks.add(m);
  };
  mark(HORN, -0.32, 0.55, 0.1, 1.15);
  mark(ARROW, -0.24, -0.45, 0.08);
  mark(ARROW, 0.08, -1.35, -0.12, 0.9);
  mark(ARROW, -0.05, -2.2, 0.06, 0.95);
  const drawn = new Mesh(chalkOf(VILLAGE), chalk);
  drawn.position.set(-0.05, 1.0, -HOUSE.half[1] + 0.012);
  marks.add(drawn);
  // (the days he counted till someone said it was safe)
  const days = new Mesh(chalkOf([...Array.from({ length: 4 }, (_, k): Line => [[k * 0.05, 0], [k * 0.05 + 0.008, 0.13]]), [[-0.03, 0.03], [0.19, 0.11]]], 0.012), chalk);
  days.position.set(0.95, 0.78, -HOUSE.half[1] + 0.012);
  marks.add(days);
}

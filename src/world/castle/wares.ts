// The keep's small things, each built once and stood where a room wants it: candles and what holds them, turned vessels,
// arms on a wall, books and papers, a globe, logs and baskets. A wall's thing has its frame on the wall's face (z = 0,
// the room to +z); a table's stands on `y`. The rugs are rugs.ts', the tapestries hangings.ts', the furniture furniture.ts'.
import { Mesh, Node, Vec2, Vec3, type Geometry, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { flameGeometry } from '../candleKit';
import { Laid, newOutline, sawnOut } from './eased';
import { board, fine, framed, relief, roundFrieze, sidesOf, stud, turned, type Paint } from './joinery';
import { add, drum, pole } from './kit';
import type { CastleMats } from './mats';
import { PAINTED, PAPER_SHEET, type Painted, type ShieldFace } from './papers';
import { patchIn } from './sheet';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
export type Profile = readonly (readonly [number, number])[];

/** A turned vessel from its half profile (radius, height). */
export function vessel(node: Node, profile: Profile, x: number, y: number, z: number, material: Paint, sides = 16): Mesh {
  const widest = profile.reduce((most, [r]) => Math.max(most, r), 0);
  return add(node, shapes.lathe(profile.map(([r, high]) => new Vec2(r, high)), sidesOf(widest, sides)), material, x, y, z);
}
/** half profiles, each turned over its rim and down inside: a jug's, a bowl's, a goblet's, a flask's, a dish's, a mug's */
export const JUG: Profile = [[0, 0], [0.062, 0], [0.066, 0.012], [0.058, 0.022], [0.088, 0.075], [0.094, 0.11], [0.078, 0.165], [0.05, 0.205], [0.048, 0.225],
  [0.062, 0.265], [0.066, 0.27], [0.06, 0.266], [0.04, 0.215], [0, 0.18]];
export const BOWL: Profile = [[0, 0], [0.07, 0], [0.072, 0.012], [0.06, 0.02], [0.11, 0.04], [0.16, 0.078], [0.174, 0.09], [0.168, 0.095], [0.15, 0.078], [0.08, 0.034], [0, 0.028]];
export const CUP: Profile = [[0.036, 0], [0.034, 0.006], [0.01, 0.018], [0.016, 0.038], [0.01, 0.054], [0.034, 0.078], [0.041, 0.1], [0.038, 0.132], [0.034, 0.1], [0, 0.082]];
export const FLASK: Profile = [[0, 0], [0.046, 0], [0.056, 0.02], [0.058, 0.055], [0.042, 0.092], [0.018, 0.12], [0.016, 0.172], [0.024, 0.178], [0.024, 0.188], [0.014, 0.19], [0, 0.18]];
export const DISH: Profile = [[0, 0], [0.075, 0], [0.085, 0.006], [0.122, 0.017], [0.126, 0.021], [0.12, 0.022], [0.082, 0.011], [0, 0.01]];
export const MUG: Profile = [[0, 0], [0.04, 0], [0.042, 0.012], [0.038, 0.018], [0.036, 0.09], [0.039, 0.1], [0.035, 0.1], [0.032, 0.03], [0, 0.026]];

/** A rod bent through `points`. */
export function bent(node: Node, points: readonly Vec3[], r: number, material: Paint, steps = 10, sides = 6): Mesh {
  return fine(add(node, shapes.tube(new shapes.CatmullRom3([...points]), steps, r, sides, false), material));
}

/** A chain from one point to another, its links `link` long and turned in turn. */
export function chain(node: Node, mats: CastleMats, from: Vec3, to: Vec3, link = 0.08): void {
  const along = to.clone().sub(from);
  const hung = framed(node, from.x, from.y, from.z);
  hung.quaternion.setFromUnitVectors(V(0, 1, 0), along.clone().normalize());
  const count = Math.max(1, Math.round(along.length() / (link * 0.8)));
  const step = along.length() / count;
  for (let k = 0; k < count; k++) {
    const one = fine(add(hung, shapes.torus(link * 0.36, link * 0.075, 4, 7), mats.iron, 0, (k + 0.5) * step, 0));
    one.scale.set(0.62, 1.36, 1);
    one.rotation.y = (k % 2) * (Math.PI / 2);
  }
}

/** A jug with its handle, turned `turn`. */
export function jug(node: Node, x: number, y: number, z: number, material: Paint, turn = 0, size = 1): void {
  const one = framed(node, x, y, z, turn);
  one.scale.set(size, size, size);
  vessel(one, JUG, 0, 0, 0, material, 18);
  bent(one, [V(0.056, 0.255, 0), V(0.115, 0.25, 0), V(0.132, 0.19, 0), V(0.118, 0.12, 0), V(0.088, 0.095, 0)], 0.0085, material, 10, 6);
}
/** A mug with its handle. */
export function mug(node: Node, x: number, y: number, z: number, material: Paint, turn = 0): void {
  const one = framed(node, x, y, z, turn);
  vessel(one, MUG, 0, 0, 0, material, 14);
  bent(one, [V(0.036, 0.082, 0), V(0.066, 0.08, 0), V(0.07, 0.045, 0), V(0.037, 0.028, 0)], 0.0055, material, 8, 5);
}

/** A lit candle, its foot at y: its top melted hollow, wax run down it, a flame with a tip. */
export function candle(node: Node, mats: CastleMats, x: number, y: number, z: number, high = 0.16): void {
  const taper: Profile = [[0.026, 0], [0.0195, 0.012], [0.018, high - 0.02], [0.02, high - 0.004], [0.012, high - 0.003], [0, high - 0.008]];
  vessel(node, taper, x, y, z, mats.wax, 8);
  const seed = Math.abs(Math.sin(x * 91.7 + z * 37.3 + y * 13.1));
  for (const [turn, share] of [[seed * TAU, 0.42]]) {
    const long = high * share;
    const run = fine(add(node, shapes.cylinder(0.0034, 0.0042, long, 5), mats.wax, x + Math.cos(turn) * 0.018, y + high - 0.008 - long / 2, z + Math.sin(turn) * 0.018));
    run.receiveShadow = false;
  }
  fine(add(node, flameGeometry(0.0115, 0.056, 0.005 * (seed - 0.5), 5, 5), mats.flame, x, y + high + 0.002, z));
}
/** A dish a candle stands in, over `y`. */
const PAN: Profile = [[0.016, 0], [0.05, 0.013], [0.056, 0.024], [0.03, 0.016], [0.026, 0.03], [0, 0.018]];
function pan(node: Node, x: number, y: number, z: number, material: Paint): void {
  vessel(node, PAN, x, y, z, material, 12);
}

/** A sconce on a wall, its two candles lit (they burn, and light nothing: the place's ten lights are its lamps'). */
export function sconce(node: Node, mats: CastleMats, x: number, y: number): void {
  const plate = newOutline();
  plate.moveTo(0, -0.2);
  plate.quadraticCurveTo(0.03, -0.13, 0.07, -0.12);
  plate.quadraticCurveTo(0.055, 0, 0.082, 0.1);
  plate.quadraticCurveTo(0.03, 0.12, 0, 0.22);
  plate.quadraticCurveTo(-0.03, 0.12, -0.082, 0.1);
  plate.quadraticCurveTo(-0.055, 0, -0.07, -0.12);
  plate.quadraticCurveTo(-0.03, -0.13, 0, -0.2);
  add(node, sawnOut(plate, 0.014, 4), mats.iron, x, y, 0.008);
  vessel(node, [[0.052, 0], [0.05, 0.008], [0.032, 0.014], [0.026, 0.03], [0, 0.036]], x, y, 0.014, mats.gold, 12).rotation.x = Math.PI / 2;
  for (const up of [-0.11, 0.1]) stud(node, x, y + up, 0.014, 0.009, mats.gold);
  for (const side of [-1, 1]) {
    bent(node, [V(x + side * 0.02, y - 0.02, 0.03), V(x + side * 0.07, y - 0.09, 0.09), V(x + side * 0.135, y - 0.075, 0.15), V(x + side * 0.14, y, 0.165)], 0.0095, mats.iron, 9, 6);
    bent(node, [V(x + side * 0.08, y - 0.088, 0.1), V(x + side * 0.1, y - 0.03, 0.11), V(x + side * 0.062, y - 0.012, 0.09), V(x + side * 0.066, y - 0.046, 0.088)], 0.006, mats.iron, 8, 5);
    pan(node, x + side * 0.14, y, 0.165, mats.iron);
    candle(node, mats, x + side * 0.14, y + 0.02, 0.165, 0.14);
  }
}

/** A tall iron stand of five candles on three scrolled feet. */
export function candelabrum(node: Node, mats: CastleMats): void {
  for (let k = 0; k < 3; k++) {
    const angle = (TAU * k) / 3 + Math.PI / 2;
    const at = (r: number, y: number): Vec3 => V(Math.cos(angle) * r, y, Math.sin(angle) * r);
    bent(node, [at(0.02, 0.24), at(0.09, 0.2), at(0.17, 0.06), at(0.25, 0.022), at(0.27, 0.055), at(0.24, 0.066)], 0.013, mats.iron, 12, 6);
  }
  const stem: Profile = [[0.018, 0.12], [0.03, 0.15], [0.03, 0.2], [0.014, 0.24], [0.016, 0.62], [0.034, 0.66], [0.034, 0.69], [0.014, 0.73], [0.015, 1.12], [0.036, 1.17], [0.03, 1.22],
    [0.013, 1.26], [0.013, 1.44], [0.024, 1.47], [0.018, 1.505]];
  vessel(node, stem, 0, 0, 0, mats.iron, 10);
  for (const [y, r] of [[0.675, 0.037], [1.18, 0.039]]) fine(add(node, shapes.torus(r, 0.006, 5, 14).rotateX(Math.PI / 2), mats.gold, 0, y, 0));
  for (let k = 0; k < 5; k++) {
    const x = (k - 2) * 0.155, y = 1.5 - Math.abs(k - 2) * 0.07;
    if (k !== 2) {
      const [side, out] = [Math.sign(x), Math.abs(x)];
      bent(node, [V(0, 1.18, 0), V(side * out * 0.5, 1.13 + out * 0.1, 0), V(side * out * 0.95, 1.24, 0), V(x, y, 0)], 0.009, mats.iron, 10, 6);
    }
    pan(node, x, y, 0, mats.iron);
    candle(node, mats, x, y + 0.02, 0);
  }
}

/** A thing painted flat on the sheet, lying on a table at y, turned `turn`, its corners a little up. */
export function sheetOf(node: Node, mats: CastleMats, what: Painted, wide: number, deep: number, x: number, y: number, z: number, turn = 0): void {
  const { u0, v0, u1, v1 } = patchIn(PAPER_SHEET, PAINTED[what]);
  const made = shapes.plane(wide, deep, 4, 4).rotateX(-Math.PI / 2);
  const { uv, position } = made.attributes;
  for (let k = 0; k < uv.count; k++) {
    const [px, pz] = [(position.getX(k) / wide) * 2, (position.getZ(k) / deep) * 2];
    position.setY(k, 0.012 * (px * px * pz * pz) + 0.004 * px * px);
    uv.setXY(k, u0 + (u1 - u0) * uv.getX(k), v0 + (v1 - v0) * uv.getY(k));
  }
  made.computeVertexNormals();
  const mesh = fine(add(node, made, mats.painted, x, y + 0.002, z));
  mesh.rotation.y = turn;
}

/** A round shield, its face to +z: domed and painted, an iron rim nailed round it and a boss in its middle. */
export function shield(node: Node, mats: CastleMats, x: number, y: number, z: number, r = 0.36, face: ShieldFace = 'star'): void {
  const { u0, v0, u1, v1 } = patchIn(PAPER_SHEET, PAINTED[face]);
  const laid = new Laid();
  const out = V(0, 0, 1);
  const [sides, rings] = [24, 3];
  const domed = (share: number): number => 0.05 * (1 - share * share) * (r / 0.36);
  let inner: number[] = [];
  for (let ring = 0; ring <= rings; ring++) {
    const share = ring / rings;
    const line = Array.from({ length: sides + 1 }, (_, k) => {
      const [cos, sin] = [Math.cos((TAU * k) / sides), Math.sin((TAU * k) / sides)];
      const way = V(cos * share * 0.28, sin * share * 0.28, 1).normalize();
      return laid.corner(V(cos * r * share, sin * r * share, domed(share)), way, (u0 + u1) / 2 + ((u1 - u0) / 2) * cos * share, (v0 + v1) / 2 + ((v1 - v0) / 2) * sin * share);
    });
    if (ring === 1) for (let k = 0; k < sides; k++) laid.triangle(inner[k], line[k], line[k + 1], out);
    else if (ring) for (let k = 0; k < sides; k++) laid.quad(inner[k], line[k], line[k + 1], inner[k + 1], out);
    inner = line;
  }
  add(node, laid.geometry(), mats.painted, x, y, z);
  fine(add(node, shapes.cylinder(r, r, 0.024, sides, 1, true).rotateX(Math.PI / 2), mats.timber, x, y, z - 0.01));
  const rim: Profile = [[r - 0.024, 0.004], [r - 0.02, 0.012], [r + 0.004, 0.01], [r + 0.008, -0.004], [r + 0.002, -0.02]];
  vessel(node, rim, x, y, z, mats.iron, sides + 4).rotation.x = Math.PI / 2;
  const boss = r * 0.3;
  const dome: Profile = [[boss * 1.3, 0], [boss * 1.28, 0.006], [boss * 0.98, 0.01], [boss * 0.92, boss * 0.3], [boss * 0.7, boss * 0.62], [boss * 0.3, boss * 0.82], [0, boss * 0.86]];
  vessel(node, dome, x, y, z + domed(0) - 0.004, mats.steel, 16).rotation.x = Math.PI / 2;
  for (let k = 0; k < 12; k++) {
    const angle = (TAU * k) / 12;
    stud(node, x + Math.cos(angle) * (r - 0.011), y + Math.sin(angle) * (r - 0.011), z + 0.011, 0.007, mats.gold);
    if (k % 2) stud(node, x + Math.cos(angle) * boss * 1.14, y + Math.sin(angle) * boss * 1.14, z + domed(0.3) + 0.002, 0.007, mats.steel);
  }
}

/** A blade ground to an edge both sides, a groove down its middle, its point down: `wide` at its guard, hung from y 0. */
function blade(node: Node, material: Paint, wide: number, long: number, thick: number): void {
  const laid = new Laid();
  const tip = long - wide * 1.5;
  for (const face of [-1, 1]) {
    // (across: the edge, the bevel's top, the groove's floor, and back)
    const across: [number, number][] = [[-1, 0], [-0.36, 1], [0, 0.45], [0.36, 1], [1, 0]];
    let before: number[] = [];
    for (const [down, broad] of [[0, 1], [tip * 0.5, 0.92], [tip, 0.8], [long, 0.02]]) {
      const line = across.map(([side, high], k) => {
        const lean = k === 0 || k === 1 ? -0.4 : k === 2 ? 0 : 0.4;
        return laid.corner(V((side * broad * wide) / 2, -down, face * high * (thick / 2) * (0.3 + broad * 0.7)), V(lean, 0, face).normalize(), side, down * 2);
      });
      if (before.length) for (let k = 1; k < line.length; k++) laid.quad(before[k - 1], before[k], line[k], line[k - 1], V(0, 0, face));
      before = line;
    }
  }
  add(node, laid.geometry(), material);
}

/** A sword against a wall, its middle at (x, y), turned `turn` from hanging point down. */
export function sword(node: Node, mats: CastleMats, x: number, y: number, z: number, turn = 0): void {
  const one = framed(node, x, y, z);
  one.rotation.z = turn;
  const hung = framed(one, 0, 0.2, 0);
  blade(hung, mats.steel, 0.056, 0.82, 0.014);
  const guard = newOutline();
  guard.moveTo(-0.118, -0.012);
  guard.quadraticCurveTo(-0.13, 0.014, -0.108, 0.018);
  guard.quadraticCurveTo(-0.05, 0.004, 0, 0.022);
  guard.quadraticCurveTo(0.05, 0.004, 0.108, 0.018);
  guard.quadraticCurveTo(0.13, 0.014, 0.118, -0.012);
  guard.quadraticCurveTo(0.05, -0.014, 0, -0.02);
  guard.quadraticCurveTo(-0.05, -0.014, -0.118, -0.012);
  add(hung, sawnOut(guard, 0.026, 3), mats.gold, 0, 0, 0);
  const grip: [number, number][] = [];
  for (let k = 0; k <= 12; k++) grip.push([0.0125 + (k % 2) * 0.0022 + Math.sin((k / 12) * Math.PI) * 0.002, 0.016 + k * 0.0112]);
  vessel(hung, grip, 0, 0, 0, mats.leather, 8);
  const wheel: Profile = [[0, -0.012], [0.014, -0.012], [0.028, -0.006], [0.031, 0], [0.028, 0.006], [0.014, 0.012], [0, 0.012]];
  vessel(hung, wheel, 0, 0.178, 0, mats.gold, 14).rotation.x = Math.PI / 2;
}

/** A shut book lying at y, its spine to -x: two boards, a rounded spine with raised bands and its pages between. */
function shutBook(node: Node, mats: CastleMats, wide: number, thick: number, deep: number, y: number, turn: number, x: number, z: number, cover: Paint): void {
  const book = framed(node, x, y, z, turn);
  for (const up of [0, thick - 0.006]) board(book, wide, 0.006, deep, 0, up, 0, cover, { ease: 0.002 });
  fine(board(book, wide - 0.014, thick - 0.012, deep - 0.016, 0.001, 0.006, 0, mats.page));
  const spine = fine(add(book, shapes.cylinder(thick / 2, thick / 2, deep, 7, 1, false, Math.PI, Math.PI).rotateX(Math.PI / 2), cover, -wide / 2, thick / 2, 0));
  spine.scale.x = 0.62;
  for (const along of [-0.3, 0, 0.3]) {
    const band = fine(add(book, shapes.torus(thick / 2 + 0.001, 0.0028, 4, 6, Math.PI).rotateZ(Math.PI / 2), mats.gold, -wide / 2, thick / 2, along * deep));
    band.scale.x = 0.62;
  }
  fine(board(book, wide * 0.5, 0.0012, 0.006, 0.01, thick, deep * 0.28, mats.gold, { ease: 0 }));
  fine(board(book, wide * 0.5, 0.0012, 0.006, 0.01, thick, -deep * 0.28, mats.gold, { ease: 0 }));
}

/** A pile of books lying one on another, each turned a little. */
export function bookPile(node: Node, mats: CastleMats, x: number, y: number, z: number, count: number, seed: number): void {
  const rng = mulberry(seed);
  let up = y;
  for (let k = 0; k < count; k++) {
    const thick = 0.032 + rng() * 0.036;
    const size = 1 - k * 0.025 + rng() * 0.1;
    const cover = [mats.crimson, mats.velvet, mats.leather, mats.leather, mats.leaf][Math.floor(rng() * 5)];
    shutBook(node, mats, 0.19 * size, thick, 0.26 * size, up, (rng() - 0.5) * 0.9, x + (rng() - 0.5) * 0.02, z + (rng() - 0.5) * 0.02, cover);
    up += thick;
  }
}

/** An open book lying at y (read from +z), `wide` across both its pages, a ribbon between them. */
export function openBook(node: Node, mats: CastleMats, wide: number, deep: number, x: number, y: number, z: number, turn = 0): void {
  const book = framed(node, x, y, z, turn);
  board(book, wide + 0.02, 0.006, deep + 0.016, 0, 0, 0, mats.leather, { ease: 0.002 });
  const { u0, v0, u1, v1 } = patchIn(PAPER_SHEET, PAINTED.pages);
  const steps = 7;
  const swell = (share: number): number => 0.007 + 0.03 * Math.sin(Math.min(1, share * 1.35) * Math.PI * 0.72) * (1 - share * 0.55);
  const [pages, edges] = [new Laid(), new Laid()];
  for (const side of [-1, 1]) {
    let before: number[] = [];
    let rimmed: number[][] = [];
    for (let k = 0; k <= steps; k++) {
      const share = k / steps;
      const [px, py] = [side * share * (wide / 2), swell(share)];
      const lean = V(side * (swell(share - 0.05) - swell(share + 0.05)) * 4, 1, 0).normalize();
      const u = (u0 + u1) / 2 + side * share * ((u1 - u0) / 2);
      const line = [pages.corner(V(px, py, -deep / 2), lean, u, v1), pages.corner(V(px, py, deep / 2), lean, u, v0)];
      if (before.length) pages.quad(before[0], before[1], line[1], line[0], V(0, 1, 0));
      before = line;
      const rim = [-1, 1].map((end) => {
        const way = V(0, 0, end);
        return [edges.corner(V(px, 0.005, (end * deep) / 2), way, 0, 0), edges.corner(V(px, py, (end * deep) / 2), way, 0, 0.02)];
      });
      if (rimmed.length) rim.forEach(([foot, head], end) => edges.quad(rimmed[end][0], foot, head, rimmed[end][1], V(0, 0, end ? 1 : -1)));
      rimmed = rim.map((line) => [...line]);
    }
    const far = side * (wide / 2), high = swell(1), way = V(side, 0, 0);
    edges.quad(edges.corner(V(far, 0.005, -deep / 2), way, 0, 0), edges.corner(V(far, 0.005, deep / 2), way, 0, 0), edges.corner(V(far, high, deep / 2), way, 0, 0),
      edges.corner(V(far, high, -deep / 2), way, 0, 0), way);
  }
  add(book, pages.geometry(), mats.painted);
  fine(add(book, edges.geometry(), mats.page));
  bent(book, [V(0.004, 0.012, -deep / 2 + 0.01), V(0.006, 0.013, 0), V(0.004, 0.012, deep / 2), V(0.012, -0.004, deep / 2 + 0.03), V(0.02, -0.03, deep / 2 + 0.034)], 0.003, mats.madder, 8, 4);
}

/** Rolls of parchment lying in a heap, each tied with a ribbon, their ends open. */
export function rolls(node: Node, mats: CastleMats, x: number, y: number, z: number, count: number, long = 0.36): void {
  const floor = Math.ceil(count * 0.6);
  for (let k = 0; k < count; k++) {
    const upper = k >= floor;
    const along = (upper ? k - floor + 0.5 : k) * 0.054;
    const [mx, my, mz] = [x + ((k * 7) % 5 - 2) * 0.009, y + 0.025 + (upper ? 0.045 : 0), z + along];
    const wide = long + (k % 3) * 0.03;
    add(node, shapes.cylinder(0.025, 0.025, wide, 10, 1, true).rotateZ(Math.PI / 2), mats.sack, mx, my, mz);
    for (const end of [-1, 1]) {
      const face = fine(add(node, shapes.ring(0.008, 0.025, 10), mats.page, mx + (end * wide) / 2, my, mz));
      face.rotation.y = (end * Math.PI) / 2;
    }
    fine(add(node, shapes.cylinder(0.0268, 0.0268, 0.016, 10, 1, true).rotateZ(Math.PI / 2), k % 2 ? mats.madder : mats.blanket, mx + (k % 2 ? 0.02 : -0.03), my, mz));
  }
}

/** A log along z: its bark, its sawn ends ringed. */
function log(node: Node, mats: CastleMats, r: number, long: number, sawn: Material): void {
  const sides = 10;
  add(node, shapes.cylinder(r, r, long, sides, 1, true).rotateX(Math.PI / 2), mats.bark);
  for (const end of [-1, 1]) {
    const faces: [Geometry, Material, number][] = [[shapes.circle(r, sides), sawn, 0], [shapes.ring(r * 0.86, r, sides), mats.bark, 0.0015],
      [shapes.ring(r * 0.46, r * 0.52, sides), mats.timber, 0.0015]];
    for (const [shape, material, proud] of faces) {
      fine(add(node, shape, material, 0, 0, end * (long / 2 + proud))).rotation.y = end < 0 ? Math.PI : 0;
    }
  }
}

/** Logs stacked `rows` high against a wall in their rack: two iron bearers on feet, turned up at each end to hold them. */
export function logs(node: Node, mats: CastleMats, wide: number, rows: number): void {
  const across = Math.floor(wide / 0.17);
  const rng = mulberry(across * 7 + rows);
  const [half, bed, head] = [across * 0.085, 0.09, 0.09 + rows * 0.148];
  for (let row = 0; row < rows; row++) {
    for (let k = 0; k < across - (row % 2); k++) {
      const x = (k - (across - 1 - (row % 2)) / 2) * 0.17;
      const [r, long] = [0.075 + rng() * 0.0095, 0.5 + rng() * 0.07];
      const one = framed(node, x, bed + 0.083 + row * 0.148, 0.33 + (rng() - 0.5) * 0.03);
      one.rotation.z = rng() * TAU;
      log(one, mats, r, long, rng() < 0.35 ? mats.timber : mats.planks);
    }
  }
  for (const z of [0.17, 0.49]) {
    pole(node, V(-half - 0.02, bed - 0.014, z), V(half + 0.02, bed - 0.014, z), 0.014, mats.iron, 7);
    for (const side of [-1, 1]) {
      const at = (out: number, y: number): Vec3 => V(side * (half + out), y, z);
      bent(node, [at(0.08, 0), at(0.05, 0.012), at(0.022, 0.07), at(0.02, head * 0.5), at(0.022, head), at(0.05, head + 0.06), at(0.085, head + 0.045), at(0.075, head + 0.012)], 0.013, mats.iron, 16, 7);
    }
  }
  for (const side of [-1, 1]) {
    for (const y of [bed - 0.014, head * 0.62]) pole(node, V(side * (half + 0.021), y, 0.17), V(side * (half + 0.021), y, 0.49), 0.01, mats.iron, 6);
  }
}

/** A wicker basket heaped with `what`, its rim roped and its handles up. */
export function basket(node: Node, mats: CastleMats, x: number, y: number, z: number, what: Paint, size = 1): void {
  const one = framed(node, x, y, z);
  one.scale.set(size, size, size);
  const wall: [number, number][] = [[0, 0], [0.165, 0]];
  for (let k = 0; k <= 8; k++) wall.push([0.17 + k * 0.0088 + (k % 2) * 0.006, 0.012 + k * 0.024]);
  wall.push([0.222, 0.2], [0.17, 0.04]);
  vessel(one, wall, 0, 0, 0, mats.straw, 18);
  fine(add(one, shapes.torus(0.243, 0.013, 6, 22).rotateX(Math.PI / 2), mats.straw, 0, 0.21, 0));
  fine(add(one, shapes.torus(0.174, 0.01, 5, 18).rotateX(Math.PI / 2), mats.straw, 0, 0.014, 0));
  for (const side of [-1, 1]) bent(one, [V(side * 0.245, 0.2, -0.06), V(side * 0.268, 0.268, -0.034), V(side * 0.268, 0.268, 0.034), V(side * 0.245, 0.2, 0.06)], 0.009, mats.straw, 8, 5);
  for (let k = 0; k < 13; k++) {
    const angle = k * 2.4, r = Math.sqrt(k / 13) * 0.175;
    const lump = add(one, shapes.sphere(0.055 + ((k * 5) % 4) * 0.004, 9, 7), what, Math.cos(angle) * r, 0.2 + (k < 5 ? 0.05 : 0), Math.sin(angle) * r);
    lump.rotation.set(k, k * 1.7, 0);
    lump.scale.y = 0.88;
    lump.castShadow = false;
  }
}

/** A globe in its stand: a painted ball tilted in a gilt ring, a carved horizon round it on four turned legs. */
export function globe(node: Node, mats: CastleMats): void {
  const { u0, v0, u1, v1 } = patchIn(PAPER_SHEET, PAINTED.globe);
  const ball = shapes.sphere(0.27, 28, 18);
  const { uv } = ball.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + (u1 - u0) * uv.getX(k), v0 + (v1 - v0) * uv.getY(k));
  add(node, ball, mats.painted, 0, 0.88, 0).rotation.z = 0.4;
  fine(add(node, shapes.torus(0.298, 0.011, 6, 36), mats.gold, 0, 0.88, 0));
  for (const side of [-1, 1]) turned(node, 'knob', 0.018, 0.045, side * -Math.sin(0.4) * 0.27, 0.88 + side * Math.cos(0.4) * 0.27 - (side < 0 ? 0.045 : 0), 0, mats.gold, 8);
  const horizon: Profile = [[0.312, -0.02], [0.372, -0.016], [0.384, 0], [0.376, 0.016], [0.312, 0.018], [0.308, 0], [0.312, -0.02]];
  vessel(node, horizon, 0, 0.88, 0, mats.timber, 32);
  roundFrieze(node, mats, 'braid', 0.386, 0.024, 0.868, 32);
  for (let k = 0; k < 4; k++) {
    const leg = framed(node, 0, 0, 0, (TAU * k) / 4 + Math.PI / 4);
    turned(leg, 'leg', 0.034, 0.83, 0.335, 0.035, 0, mats.timber, 9);
    turned(leg, 'bun', 0.036, 0.036, 0.335, 0, 0, mats.timber, 8);
    fine(board(leg, 0.31, 0.034, 0.026, 0.165, 0.17, 0, mats.timber));
    bent(leg, [V(0.05, 0.19, 0), V(0.03, 0.4, 0), V(0.012, 0.56, 0)], 0.012, mats.gold, 6, 6);
  }
  turned(node, 'finial', 0.055, 0.14, 0, 0.13, 0, mats.timber, 10);
}

/** A candle in a chamberstick for a table: its dish, its socket and its loop. */
export function chamberstick(node: Node, mats: CastleMats, x: number, y: number, z: number, high = 0.14): void {
  pan(node, x, y, z, mats.gold);
  vessel(node, [[0.03, 0], [0.066, 0.002], [0.074, 0.014], [0.07, 0.015], [0.03, 0.006]], x, y, z, mats.gold, 14);
  fine(add(node, shapes.torus(0.016, 0.003, 5, 10), mats.gold, x + 0.086, y + 0.016, z));
  candle(node, mats, x, y + 0.02, z, high);
}

/** A carved box for a table's small things, its lid shut. */
export function casket(node: Node, mats: CastleMats, wide: number, high: number, deep: number, x: number, y: number, z: number, turn = 0): void {
  const box = framed(node, x, y, z, turn);
  board(box, wide, high * 0.62, deep, 0, 0.008, 0, mats.timber);
  board(box, wide + 0.012, high * 0.26, deep + 0.012, 0, 0.008 + high * 0.64, 0, mats.timber);
  relief(box, mats, 'palmette', wide - 0.02, high * 0.5, 0, 0.01 + high * 0.31, deep / 2);
  for (const side of [-1, 1]) for (const end of [-1, 1]) fine(add(box, shapes.sphere(0.012, 7, 5), mats.gold, side * (wide / 2 - 0.014), 0.008, end * (deep / 2 - 0.014)));
  stud(box, 0, high * 0.7, deep / 2 + 0.006, 0.012, mats.gold);
  drum(box, 0.003, 0.003, 0.03, 0, high * 0.86, 0, mats.gold, 6);
}

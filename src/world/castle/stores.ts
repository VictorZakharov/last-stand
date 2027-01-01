// What a castle keeps its stores in, coopered, nailed and sewn: barrels and buckets of staves, crates of boards, sacks tied
// at the neck or stood open. Each stands on y0, its middle at (x, z).
import { Geometry, Mesh, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { Laid, newOutline, sawnOut } from './eased';
import { board, fine, framed, stud, type Paint } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';

/** a cooper's outline: how far out and how high, foot to rim (m) */
type Outline = readonly (readonly [r: number, y: number])[];
/** metres of picture a metre of wood */
const GRAIN = 0.7;

/** Staves stood round an outline, each a flat of its own with its own stretch of grain. */
function staves(outline: Outline, count: number): Geometry {
  const laid = new Laid();
  const half = TAU / count / 2;
  for (let k = 0; k < count; k++) {
    const angle = (TAU * k) / count;
    const way = new Vec3(Math.sin(angle), 0, Math.cos(angle));
    const start = (k * 0.381) % 1;
    let before: [number, number] | null = null;
    outline.forEach(([r, y], row) => {
      const [low, high] = [outline[Math.max(0, row - 1)], outline[Math.min(outline.length - 1, row + 1)]];
      const facing = way.clone().setY((low[0] - high[0]) / Math.max(0.001, high[1] - low[1])).normalize();
      const corners = [-1, 1].map((side) => {
        // (a hair short of the next stave, its edge turned a little away: the joint reads as a line)
        const at = angle + side * half * 0.965;
        const eased = facing.clone().add(new Vec3(Math.cos(angle), 0, -Math.sin(angle)).multiplyScalar(side * 0.28)).normalize();
        return laid.corner(new Vec3(Math.sin(at) * r, y, Math.cos(at) * r), eased, start + side * half * r * GRAIN, start * 3 + y * GRAIN);
      }) as [number, number];
      if (before) laid.quad(before[0], before[1], corners[1], corners[0], way);
      before = corners;
    });
  }
  return laid.geometry();
}

/** How far out a cooper's outline is at a height. */
function outAt(outline: Outline, y: number): number {
  const k = Math.max(1, outline.findIndex(([, high]) => high >= y));
  const [[r0, y0], [r1, y1]] = [outline[k - 1], outline[k]];
  return r0 + ((r1 - r0) * (y - y0)) / Math.max(0.001, y1 - y0);
}

/** What a vessel is coopered with: its staves, its hoops' heights and how broad they are (m), the wood and the iron. */
export interface Coopered { staves?: number; hoops: readonly number[]; broad?: number; wood: Paint; iron: Paint; thick?: number }

/** An open vessel of staves on an outline: hooped, its rim as thick as they are, dark within to `floor`. */
export function coopered(node: Node, mats: Pick<CastleMats, 'dark'>, outline: Outline, x: number, y0: number, z: number,
  { staves: count = 14, hoops, broad = 0.036, wood, iron, thick = 0.018 }: Coopered): Mesh {
  const made = add(node, staves(outline, count), wood, x, y0, z);
  // (what shows between the staves)
  fine(add(node, shapes.lathe(outline.map(([r, y]) => new Vec2(r * 0.975, y)), count), mats.dark, x, y0, z));
  const [r, top] = outline[outline.length - 1];
  add(node, shapes.lathe([[r, top], [r - thick, top], [r - thick * 1.1, top - 0.1]].map(([out, y]) => new Vec2(out, y)), count), wood, x, y0, z);
  for (const y of hoops) {
    const [low, high] = [outAt(outline, y - broad / 2) + 0.004, outAt(outline, y + broad / 2) + 0.004];
    const band = [[low - 0.004, y - broad / 2], [low + 0.005, y - broad / 2], [high + 0.005, y + broad / 2], [high - 0.004, y + broad / 2]];
    fine(add(node, shapes.lathe(band.map(([out, up]) => new Vec2(out, up)), count + 4), iron, x, y0, z));
    const lap = framed(node, x, y0 + y, z, y * 9);
    for (const side of [-1, 1]) stud(lap, side * 0.014, 0, (low + high) / 2 + 0.004, 0.006, iron);
  }
  return made;
}

/** A cask's head let in under its chime: `count` boards side by side, their ends cut to the round, `r` across half of it. */
export function boardedHead(head: Node, mats: Pick<CastleMats, 'planks'>, r: number, count = 5): void {
  for (let k = 0; k < count; k++) {
    const at = ((k - (count - 1) / 2) * r * 2) / count;
    const outline = newOutline();
    const rim = [-1, -0.5, 0, 0.5, 1].map((share) => at + (share * r * 0.98) / count).map((z) => [Math.sqrt(Math.max(0, r * r - z * z)), z] as const);
    outline.moveTo(-rim[0][0], rim[0][1]);
    for (const [half, z] of rim) outline.lineTo(half, z);
    for (const [half, z] of rim.slice().reverse()) outline.lineTo(-half, z);
    fine(add(head, sawnOut(outline, 0.014, 1, 0.002).rotateX(Math.PI / 2), mats.planks));
  }
}

/** A barrel: bellied staves in four hoops, a boarded head let in under its chime, a bung in its side. */
export function barrel(node: Node, mats: CastleMats, x: number, z: number, size = 1, y = 0): void {
  const outline = [[0.245, 0], [0.284, 0.14], [0.313, 0.3], [0.32, 0.43], [0.313, 0.56], [0.284, 0.72], [0.245, 0.86]].map(([r, up]) => [r * size, up * size] as const);
  coopered(node, mats, outline, x, y, z, { hoops: [0.05, 0.2, 0.66, 0.81].map((up) => up * size), broad: 0.045 * size, wood: mats.planks, iron: mats.iron,
    staves: 16 });
  boardedHead(framed(node, x, y + 0.825 * size, z, (x * 3 + z) % 3), mats, 0.232 * size);
  const bung = framed(node, x, y, z, 0.7 + x);
  fine(add(bung, shapes.cylinder(0.022, 0.026, 0.03, 9).rotateX(Math.PI / 2), mats.lime, 0, 0.43 * size, 0.325 * size));
}

/** A bucket: staves, two hoops, water in it, and its bail standing on its ears. */
export function bucket(node: Node, mats: CastleMats, x: number, y: number, z: number, bail?: Node): Node {
  const pail = new Node();
  pail.position.set(x, y, z);
  node.add(pail);
  coopered(pail, mats, [[0.128, 0], [0.145, 0.14], [0.16, 0.27]], 0, 0, 0, { hoops: [0.05, 0.215], broad: 0.026, wood: mats.planks, iron: mats.iron,
    staves: 13, thick: 0.014 });
  // The tipped pail shows its lower staves and the underside of the floor.
  add(pail, shapes.lathe([new Vec2(0, 0.002), new Vec2(0.127, 0.002), new Vec2(0.114, 0.016),
    new Vec2(0, 0.016)], 13), mats.timber);
  add(pail, shapes.lathe([new Vec2(0.145, 0.17), new Vec2(0.132, 0.14), new Vec2(0.114, 0.016)], 13), mats.planks);
  add(pail, shapes.circle(0.142, 14).rotateX(-Math.PI / 2), mats.pool, 0, 0.21, 0).name = 'bucket water';
  for (const side of [-1, 1]) board(pail, 0.016, 0.075, 0.045, side * 0.157, 0.235, 0, mats.timber, { ease: 0.004 });
  add(bail ?? pail, shapes.torus(0.157, 0.006, 5, 14, Math.PI), mats.iron, 0, 0.285, 0);
  fine(add(bail ?? pail, shapes.cylinder(0.014, 0.014, 0.1, 8).rotateZ(Math.PI / 2), mats.planks, 0, 0.442, 0));
  if (bail) for (const s of [-1, 1]) {
    board(pail, 0.016, 0.037, 0.033, s * 0.157, 0.266, 0, mats.iron);
    add(pail, shapes.cylinder(0.012, 0.012, 0.03, 8).rotateZ(Math.PI / 2), mats.iron, s * 0.157, 0.285, 0);
  }
  return pail;
}

/** A crate of boards nailed to its corner battens, a brace across two of its sides, rope beckets at its ends. */
export function crate(node: Node, mats: CastleMats, x: number, y: number, z: number, size: number, turn = 0): void {
  const box = framed(node, x, y, z, turn);
  const [half, thick, wide] = [size / 2, 0.022, 0.075];
  const rows = Math.max(3, Math.round(size / 0.17));
  const tall = size / rows;
  board(box, size - 0.05, size - 0.03, size - 0.05, 0, 0.01, 0, mats.dark, { ease: 0 });
  for (let side = 0; side < 4; side++) {
    const face = framed(box, 0, 0, 0, (side * Math.PI) / 2);
    const long = side % 2 ? size - thick * 2 : size;
    for (let row = 0; row < rows; row++) board(face, long, tall - 0.008, thick, 0, row * tall, half - thick / 2, mats.planks, { ease: 0 });
    for (const end of [-1, 1]) {
      board(face, wide, size, 0.024, end * (half - wide / 2 + (side % 2 ? 0 : 0.012)), 0, half + 0.012, mats.timber, { ease: 0.004 });
      for (const up of [0.5, rows - 0.5]) stud(face, end * (half - wide / 2), up * tall, half + 0.024, 0.008, mats.iron);
    }
    if (side % 2) {
      // (what it's carried by)
      const becket = fine(add(face, shapes.torus(0.075, 0.012, 5, 12, Math.PI), mats.sack, 0, size * 0.68, half + 0.012));
      becket.rotation.set(0.25, 0, Math.PI);
      for (const end of [-1, 1]) fine(add(face, shapes.sphere(0.02, 7, 5), mats.sack, end * 0.075, size * 0.68, half + 0.014));
    } else {
      const across = size - wide * 2;
      const brace = board(face, Math.hypot(across, size - wide * 2) - 0.03, wide * 0.8, 0.018, 0, half - wide * 0.4, half + 0.009, mats.timber, { ease: 0.003 });
      brace.rotation.z = side ? Math.PI / 4 : -Math.PI / 4;
      for (const up of [0, size - wide]) board(face, across, wide, 0.02, 0, up, half + 0.01, mats.timber, { ease: 0.004 });
    }
  }
  const lids = Math.max(3, Math.round(size / 0.18));
  for (let k = 0; k < lids; k++) board(box, size / lids - 0.008, thick, size + 0.03, ((k + 0.5) / lids - 0.5) * size, size, 0, mats.planks, { ease: 0.003 });
}

/** a sack's half outline as it stands filled and tied: how far out, how high */
const FILLED: Outline = [[0.03, 0], [0.22, 0.004], [0.285, 0.05], [0.302, 0.13], [0.292, 0.24], [0.25, 0.36], [0.17, 0.45], [0.085, 0.51], [0.052, 0.55],
  [0.066, 0.585],
  [0.11, 0.65]];

/** Cloth stood round an outline, gathered in pleats as it nears `neck` (m), and slumped. */
function slumped(outline: Outline, neck: number, seed: number, sides = 20): Geometry {
  const laid = new Laid();
  let before: number[] = [];
  outline.forEach(([r, y]) => {
    const pleat = Math.exp(-(((y - neck) / 0.09) ** 2)) * 0.2;
    const line = Array.from({ length: sides + 1 }, (_, k) => {
      const angle = (TAU * k) / sides;
      const lump = 1 + 0.045 * Math.sin(angle * 3 + seed + y * 9) + 0.03 * Math.sin(angle * 5 + seed * 2 - y * 13) + pleat * Math.cos(angle * 10);
      const lean = y * y * 0.12;
      return laid.corner(new Vec3(Math.sin(angle) * r * lump * 1.08 + lean * Math.sin(seed), y, Math.cos(angle) * r * lump * 0.86 + lean * Math.cos(seed)),
        new Vec3(Math.sin(angle), 0, Math.cos(angle)), (k / sides) * 1.9, y * 1.1);
    });
    if (before.length) for (let k = 1; k <= sides; k++) laid.quad(before[k - 1], before[k], line[k], line[k - 1],
      new Vec3(Math.sin((TAU * (k - 0.5)) / sides), 0, Math.cos((TAU * (k - 0.5)) / sides)));
    before = line;
  });
  const made = laid.geometry();
  made.computeVertexNormals();
  return made;
}

/** A sack tied at its neck with a turn of cord, its seam down one side. */
export function sack(node: Node, mats: CastleMats, x: number, y: number, z: number, size: number): void {
  const seed = (x * 7.3 + z * 3.1 + size * 5) % TAU;
  const one = framed(node, x, y, z, seed);
  one.scale.setScalar(size);
  add(one, slumped(FILLED, 0.55, seed), mats.sack);
  const [leanX, leanZ] = [Math.sin(seed) * 0.036, Math.cos(seed) * 0.036];
  for (const up of [0.54, 0.556]) fine(add(one, shapes.torus(0.058, 0.009, 5, 12).rotateX(Math.PI / 2), mats.straw, leanX, up, leanZ));
  // (its mouth bunched shut within the frill: open, the floor showed through it)
  fine(add(one, shapes.circle(0.092, 14).rotateX(-Math.PI / 2), mats.sack, leanX * 1.3, 0.612, leanZ * 1.3));
  for (const side of [-1, 1]) fine(pole(one, new Vec3(leanX, 0.55, leanZ + 0.06), new Vec3(leanX + side * 0.05, 0.45, leanZ + 0.13), 0.006, mats.straw, 5));
}

/** A sack stood open, its mouth rolled down, heaped with what it holds. */
export function openSack(node: Node, mats: CastleMats, x: number, y: number, z: number, size: number, holds: Paint): void {
  const seed = (x * 5.1 + z * 2.3) % TAU;
  const one = framed(node, x, y, z, seed);
  one.scale.setScalar(size);
  add(one, slumped([[0.03, 0], [0.2, 0.004], [0.265, 0.05], [0.285, 0.15], [0.27, 0.28], [0.245, 0.4]], 2, seed), mats.sack);
  const roll = add(one, shapes.torus(0.25, 0.034, 7, 20).rotateX(Math.PI / 2), mats.sack, 0.02 * Math.sin(seed), 0.41, 0.02 * Math.cos(seed));
  roll.scale.set(1.08, 1, 0.86);
  const heap = add(one, shapes.sphere(0.235, 14, 4, 0, TAU, 0, Math.PI / 2), holds, 0.02 * Math.sin(seed), 0.405, 0.02 * Math.cos(seed));
  heap.scale.set(1.06, 0.34, 0.84);
}

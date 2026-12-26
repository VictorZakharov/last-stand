// The keep's joinery and its small things, each built once and stood where a room wants it (dressing.ts below stairs,
// upperRooms.ts above): chairs, stools, chests, presses, beds, tapestries, shields and swords on a wall, and what lies
// on a table. Each takes its node (its frame: its own middle on the floor, or a wall's face at z = 0, the room to +z).
import { Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { add, block, drum, pole } from './kit';
import type { CastleMats } from './mats';
import { rest } from './rest';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
type Material = CastleMats[keyof CastleMats];

/** A lit candle, its foot at y. */
export function candle(node: Node, mats: CastleMats, x: number, y: number, z: number, high = 0.16): void {
  drum(node, 0.018, 0.02, high, x, y, z, mats.wax, 8);
  const flame = add(node, shapes.sphere(0.013, 8, 6), mats.flame, x, y + high + 0.026, z);
  flame.scale.y = 2;
  flame.castShadow = false;
}

/** A turned vessel from its half profile (radius, height). */
export function vessel(node: Node, profile: readonly (readonly [number, number])[], x: number, y: number, z: number, material: Material,
  sides = 16): void {
  add(node, shapes.lathe(profile.map(([r, high]) => new Vec2(r, high)), sides), material, x, y, z);
}
/** a jug's, a bowl's, a cup's and a flask's half profiles */
export const JUG = [[0, 0], [0.07, 0], [0.095, 0.1], [0.05, 0.21], [0.065, 0.27]] as const;
export const BOWL = [[0, 0], [0.08, 0], [0.16, 0.08], [0.17, 0.09], [0.075, 0.015], [0, 0.015]] as const;
export const CUP = [[0, 0], [0.035, 0], [0.012, 0.02], [0.012, 0.06], [0.04, 0.09], [0.036, 0.13]] as const;
export const FLASK = [[0, 0], [0.05, 0], [0.06, 0.05], [0.018, 0.13], [0.018, 0.18], [0.026, 0.19]] as const;

/** A table: its top, a frieze under it, four square legs and their stretchers. */
export function table(node: Node, mats: CastleMats, wide: number, deep: number, high = 0.78): void {
  block(node, wide, 0.06, deep, 0, high - 0.06, 0, mats.planks);
  for (const s of [-1, 1]) {
    block(node, wide - 0.09, 0.017, 0.021, 0, high - 0.052, s * (deep / 2 - 0.006), mats.straw);
    for (const end of [-1, 1]) {
      const x = end * (wide / 2 - 0.13);
      block(node, 0.124, 0.101, 0.021, x, high - 0.163, s * (deep / 2 - 0.071), mats.planks);
      add(node, shapes.box(0.052, 0.052, 0.014).rotateZ(Math.PI / 4), mats.gold, x, high - 0.109, s * (deep / 2 - 0.058));
    }
  }
  block(node, wide - 0.14, 0.1, deep - 0.14, 0, high - 0.16, 0, mats.timber);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) block(node, 0.09, high - 0.16, 0.09, sx * (wide / 2 - 0.13), 0, sz * (deep / 2 - 0.13), mats.timber);
    for (const sz of [-1, 1]) {
      for (const y of [0.045, high - 0.238]) {
        block(node, 0.114, 0.049, 0.114, sx * (wide / 2 - 0.13), y, sz * (deep / 2 - 0.13), mats.planks);
      }
    }
    block(node, 0.05, 0.06, deep - 0.35, sx * (wide / 2 - 0.13), 0.14, 0, mats.timber);
  }
}

/** A round table on its turned foot. */
export function roundTable(node: Node, mats: CastleMats, r: number, high = 0.78): void {
  drum(node, r, r - 0.02, 0.06, 0, high - 0.06, 0, mats.planks, 36);
  for (const offset of [0.045, 0.075]) {
    add(node, shapes.torus(r - offset, 0.007, 4, 48).rotateX(Math.PI / 2), mats.timber, 0, high + 0.001, 0);
  }
  drum(node, r - 0.12, r - 0.14, 0.08, 0, high - 0.14, 0, mats.timber, 28);
  vessel(node, [[0.3, 0], [0.3, 0.06], [0.14, 0.14], [0.19, 0.3], [0.11, 0.46], [0.2, high - 0.14]], 0, 0, 0, mats.timber, 14);
}

/** A high-backed chair, its cushion where `cushion` says. */
export function chair(node: Node, mats: CastleMats, x: number, z: number, turn: number, cushion: Material | null = mats.blue): void {
  const seat = new Node();
  seat.position.set(x, 0, z);
  seat.rotation.y = turn;
  node.add(seat);
  rest(node, { kind: 'chair', height: cushion ? 0.53 : 0.48, yaw: turn,
    slide: turn === 0 ? seat : undefined });
  block(seat, 0.5, 0.06, 0.48, 0, 0.42, 0, mats.planks);
  if (cushion) block(seat, 0.42, 0.05, 0.4, 0, 0.48, 0.02, cushion);
  for (const sx of [-1, 1]) {
    block(seat, 0.06, 0.42, 0.06, sx * 0.21, 0, 0.2, mats.timber);
    block(seat, 0.06, 1.12, 0.06, sx * 0.21, 0, -0.2, mats.timber);
    add(seat, shapes.sphere(0.04, 10, 8), mats.timber, sx * 0.21, 1.14, -0.2);
    block(seat, 0.04, 0.04, 0.34, sx * 0.21, 0.16, 0, mats.timber);
  }
  block(seat, 0.36, 0.42, 0.03, 0, 0.6, -0.2, mats.planks);
  if (cushion) {
    for (const side of [-1, 1]) {
      block(seat, 0.275, 0.322, 0.015, 0, 0.65, -0.2 + side * 0.021, cushion);
      add(seat, shapes.box(0.103, 0.103, 0.014).rotateZ(Math.PI / 4), mats.straw, 0, 0.81, -0.2 + side * 0.031);
      add(seat, shapes.sphere(0.026, 7, 5), mats.gold, 0, 0.81, -0.2 + side * 0.039);
    }
  }
  for (const s of [-1, 1]) {
    for (const y of [0.51, 1.049, 1.109]) drum(seat, 0.046, 0.046, 0.019, s * 0.21, y, -0.2, mats.gold, 9);
    for (const face of [-1, 1]) {
      for (const y of [0.699, 0.81, 0.925]) add(seat, shapes.sphere(0.009, 6, 4), mats.gold, s * 0.109, y, -0.2 + face * 0.029);
      pole(seat, V(s * 0.175, 1.052, -0.2 + face * 0.02), V(0, 1.134, -0.2 + face * 0.02), 0.019, mats.planks);
    }
  }
  add(seat, shapes.box(0.072, 0.072, 0.042).rotateZ(Math.PI / 4), mats.gold, 0, 1.115, -0.2);
  block(seat, 0.36, 0.07, 0.04, 0, 1.02, -0.2, mats.timber);
}

/** A three-legged stool. */
export function stool(node: Node, mats: CastleMats, x: number, z: number, high = 0.46): void {
  if (x === 0 && z === 0 && node.name !== "a rider's stool") rest(node, { kind: 'stool', height: high });
  drum(node, 0.17, 0.165, 0.045, x, high - 0.045, z, mats.planks, 16);
  for (let k = 0; k < 3; k++) {
    const angle = (TAU * k) / 3 + 0.4;
    pole(node, V(x + Math.cos(angle) * 0.18, 0, z + Math.sin(angle) * 0.18), V(x + Math.cos(angle) * 0.09, high - 0.04, z + Math.sin(angle) * 0.09), 0.018,
      mats.timber, 6);
  }
}

/** A round-lidded chest banded in iron, its front to +z. */
export function chest(node: Node, mats: CastleMats, x: number, z: number, wide = 0.95, turn = 0): void {
  const box = new Node();
  box.position.set(x, 0, z);
  box.rotation.y = turn;
  node.add(box);
  block(box, wide, 0.42, 0.5, 0, 0, 0, mats.boards);
  add(box, shapes.cylinder(0.25, 0.25, wide, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), mats.boards, 0, 0.42, 0);
  for (const s of [-1, 1]) block(box, 0.05, 0.43, 0.53, s * wide * 0.36, 0, 0, mats.iron);
  for (const side of [-1, 1]) {
    const strap = side * wide * 0.36;
    add(box, shapes.torus(0.253, 0.016, 5, 16, Math.PI).rotateY(Math.PI / 2), mats.iron, strap, 0.42, 0);
    for (const y of [0.06, 0.35]) add(box, shapes.sphere(0.014, 6, 4), mats.gold, strap, y, 0.267);
  }
  add(box, shapes.torus(0.034, 0.008, 5, 12), mats.iron, 0, 0.348, 0.285);
  block(box, 0.13, 0.15, 0.02, 0, 0.3, 0.262, mats.gold);
}

/** A tall press against a wall: two panelled doors under a cornice. */
export function press(node: Node, mats: CastleMats, wide: number, high: number, deep = 0.55): void {
  block(node, wide, 0.1, deep, 0, 0, deep / 2, mats.timber);
  block(node, wide - 0.06, high - 0.2, deep - 0.05, 0, 0.1, (deep - 0.05) / 2, mats.boards);
  block(node, wide + 0.1, 0.1, deep + 0.06, 0, high - 0.1, (deep + 0.06) / 2, mats.timber);
  for (const side of [-1, 1]) {
    const x = side * (wide - 0.1) / 4;
    block(node, (wide - 0.16) / 2, high - 0.34, 0.03, x, 0.17, deep - 0.04, mats.timber);
    for (const y of [0.25, high / 2 + 0.02]) block(node, (wide - 0.16) / 2 - 0.16, high / 2 - 0.32, 0.03, x, y, deep - 0.025, mats.planks);
    add(node, shapes.sphere(0.025, 10, 8), mats.gold, side * 0.05, high * 0.52, deep - 0.005);
  }
}

/** A plain bed for one, its head to -z, made up under `cover`; boots under its foot where `boots`. */
export function cot(node: Node, mats: CastleMats, cover: Material, boots = false): void {
  rest(node, { kind: 'bed', height: 0.552 });
  block(node, 0.92, 0.16, 1.94, 0, 0.22, 0, mats.timber);
  for (const sx of [-1, 1]) {
    block(node, 0.08, 0.95, 0.08, sx * 0.45, 0, -0.98, mats.timber);
    block(node, 0.08, 0.62, 0.08, sx * 0.45, 0, 0.98, mats.timber);
  }
  for (const sx of [-1, 1]) {
    for (const z of [-0.98, 0.98]) {
      const y = z < 0 ? 0.95 : 0.62;
      drum(node, 0.064, 0.064, 0.034, sx * 0.45, y - 0.044, z, mats.iron, 8);
      add(node, shapes.sphere(0.055, 8, 6), mats.planks, sx * 0.45, y + 0.025, z);
    }
  }
  block(node, 0.84, 0.42, 0.04, 0, 0.42, -0.98, mats.planks);
  block(node, 0.84, 0.16, 0.04, 0, 0.36, 0.98, mats.planks);
  block(node, 0.82, 0.15, 1.88, 0, 0.38, 0, mats.canvas);
  block(node, 0.88, 0.09, 1.3, 0, 0.462, 0.27, cover);
  add(node, shapes.box(0.894, 0.014, 0.26), cover === mats.red ? mats.wine : mats.carpet, 0, 0.558, 0.356);
  for (const z of [0.565, 0.68]) block(node, 0.879, 0.009, 0.034, 0, 0.549, z, mats.straw);
  for (const side of [-1, 1]) {
    block(node, 0.026, 0.008, 0.87, side * 0.36, 0.548, 0.118, mats.canvas);
  }
  block(node, 0.89, 0.095, 0.22, 0, 0.464, -0.4, mats.canvas);
  add(node, shapes.sphere(0.2, 14, 10), mats.canvas, 0, 0.57, -0.72).scale.set(1.5, 0.4, 0.8);
  if (!boots) return;
  for (const s of [-1, 1]) {
    drum(node, 0.06, 0.05, 0.3, s * 0.09, 0.03, 1.2, mats.leather, 10);
    add(node, shapes.sphere(0.055, 10, 8), mats.leather, s * 0.09, 0.045, 1.27).scale.set(0.75, 0.7, 1.7);
  }
}

/** A tapestry on a wall, its rod at `y`: a field in one colour bordered in gold, and what's worked on it. */
export function tapestry(node: Node, mats: CastleMats, x: number, y: number, wide: number, long: number, field: Material, kind: 'hills' | 'riders' | 'star'): void {
  const hung = new Node();
  hung.position.set(x, y, 0.07);
  node.add(hung);
  pole(hung, V(-wide / 2 - 0.12, 0, 0), V(wide / 2 + 0.12, 0, 0), 0.03, mats.timber);
  for (const s of [-1, 1]) add(hung, shapes.sphere(0.05, 10, 8), mats.gold, s * (wide / 2 + 0.14), 0, 0);
  block(hung, wide, long, 0.012, 0, -long - 0.02, 0, field);
  for (const s of [-1, 1]) block(hung, 0.07, long - 0.3, 0.012, s * (wide / 2 - 0.12), -long + 0.13, 0.008, mats.gold);
  for (const up of [-0.2, -long + 0.1]) block(hung, wide - 0.19, 0.07, 0.014, 0, up, 0.009, mats.gold);
  const flat = (shape: ReturnType<typeof shapes.circle>, px: number, py: number, material: Material, z = 0.012): void => {
    add(hung, shape, material, px, py - long / 2, z).castShadow = false;
  };
  const inner = wide / 2 - 0.2;
  if (kind === 'hills') {
    // A panorama in a gilt frame. Apply the whole picture exactly once.
    const picture = shapes.plane(wide - 0.32, long - 0.34, 48, 12);
    const p = picture.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const u = p.getX(k), v = p.getY(k);
      p.setXYZ(k, u, v, 0.025 + 0.016 * Math.sin(14 * u + 0.23 * v));
    }
    picture.computeVertexNormals();
    add(hung, picture, field === mats.water ? mats.valley : mats.pass, 0, -long / 2, 0.004);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const x = s * (0.1 + i * 0.25);
        add(hung, shapes.torus(0.046, 0.009, 5, 10).rotateY(Math.PI / 2), mats.gold, x, -0.018, 0);
        block(hung, 0.061, 0.12, 0.013, x, -0.17, 0.023, mats.red);
      }
      for (let i = 0; i < 21; i++) {
        const x = s * (0.042 + i * 0.084);
        add(hung, shapes.cone(0.026, 0.138, 6).rotateZ(Math.PI), i % 3 ? mats.straw : mats.red, x, -long - 0.079, 0);
      }
    }
  } else if (kind === 'riders') {
    // (nine riders and one before them)
    for (let k = 0; k < 10; k++) {
      const px = k === 9 ? 0 : ((k % 3) - 1) * inner * 0.6;
      const py = k === 9 ? long * 0.27 : long * (0.1 - Math.floor(k / 3) * 0.17);
      const by = k === 9 ? mats.gold : mats.canvas;
      flat(shapes.circle(0.075, 14).scale(1.5, 0.75, 1), px, py, by);
      flat(shapes.circle(0.035, 12), px, py + 0.1, by);
      flat(shapes.plane(0.016, 0.24), px + 0.07, py + 0.12, by, 0.013);
    }
  } else {
    flat(shapes.ring(inner * 0.62, inner * 0.7, 40), 0, 0, mats.gold);
    for (let k = 0; k < 8; k++) {
      const angle = (TAU * k) / 8;
      const r = k % 2 ? inner * 0.32 : inner * 0.52;
      flat(shapes.circle(0.09, 3, angle), Math.cos(angle) * r * 0.75, Math.sin(angle) * r * 0.75, k % 2 ? mats.canvas : mats.gold);
    }
    flat(shapes.circle(inner * 0.2, 24), 0, 0, mats.gold, 0.014);
  }
}

/** A round shield, its face to +z. */
export function shield(node: Node, mats: CastleMats, x: number, y: number, z: number, r = 0.36, face: Material = mats.blue): void {
  add(node, shapes.cylinder(r, r, 0.035, 28).rotateX(Math.PI / 2), face, x, y, z);
  add(node, shapes.torus(r, 0.018, 6, 32), mats.iron, x, y, z + 0.015);
  add(node, shapes.sphere(0.08, 14, 8), mats.steel, x, y, z + 0.02).scale.z = 0.7;
  block(node, 0.035, r * 1.7, 0.012, x, y - r * 0.85, z + 0.018, mats.gold);
}

/** A sword against a wall, its middle at (x, y), turned `turn` from hanging point down. */
export function sword(node: Node, mats: CastleMats, x: number, y: number, z: number, turn = 0): void {
  const one = new Node();
  one.position.set(x, y, z);
  one.rotation.z = turn;
  node.add(one);
  block(one, 0.05, 0.82, 0.012, 0, -0.62, 0, mats.steel);
  block(one, 0.22, 0.032, 0.035, 0, 0.2, 0, mats.gold);
  block(one, 0.032, 0.15, 0.03, 0, 0.232, 0, mats.leather);
  add(one, shapes.sphere(0.03, 10, 8), mats.gold, 0, 0.4, 0);
}

/** A sconce on a wall, its two candles lit (they burn, and light nothing: the place's ten lights are its lamps'). */
export function sconce(node: Node, mats: CastleMats, x: number, y: number): void {
  block(node, 0.12, 0.34, 0.03, x, y - 0.12, 0.015, mats.iron);
  for (const s of [-1, 1]) {
    pole(node, V(x, y - 0.02, 0.03), V(x + s * 0.13, y, 0.17), 0.012, mats.iron, 6);
    drum(node, 0.045, 0.025, 0.03, x + s * 0.13, y, 0.17, mats.iron, 10);
    candle(node, mats, x + s * 0.13, y + 0.03, 0.17, 0.13);
  }
}

/** A tall iron stand of five candles. */
export function candelabrum(node: Node, mats: CastleMats): void {
  drum(node, 0.05, 0.24, 0.08, 0, 0, 0, mats.iron, 6);
  drum(node, 0.022, 0.028, 1.4, 0, 0.08, 0, mats.iron, 8);
  for (let k = 0; k < 5; k++) {
    const x = (k - 2) * 0.15, y = 1.5 - Math.abs(k - 2) * 0.07;
    pole(node, V(0, 1.2, 0), V(x, y, 0), 0.011, mats.iron);
    drum(node, 0.04, 0.03, 0.02, x, y, 0, mats.iron, 10);
    candle(node, mats, x, y + 0.02, 0);
  }
}

/** A pile of books lying one on another, each turned a little. */
export function bookPile(node: Node, mats: CastleMats, x: number, y: number, z: number, count: number, seed: number): void {
  const rng = mulberry(seed);
  let up = y;
  for (let k = 0; k < count; k++) {
    const thick = 0.035 + rng() * 0.04;
    const book = new Node();
    book.position.set(x, up, z);
    book.rotation.y = (rng() - 0.5) * 0.9;
    node.add(book);
    const cover = [mats.red, mats.blue, mats.leather, mats.leaf][Math.floor(rng() * 4)];
    block(book, 0.2, thick, 0.27, 0, 0, 0, cover);
    block(book, 0.19, thick - 0.012, 0.27, 0.012, 0.006, 0.004, mats.page);
    up += thick;
  }
}

/** Rolls of parchment lying in a heap `wide` across. */
export function rolls(node: Node, mats: CastleMats, x: number, y: number, z: number, count: number, long = 0.36): void {
  for (let k = 0; k < count; k++) {
    const row = k >= Math.ceil(count * 0.6) ? 1 : 0;
    const along = (row ? k - Math.ceil(count * 0.6) + 0.5 : k) * 0.052;
    add(node, shapes.cylinder(0.024, 0.024, long + (k % 3) * 0.03, 8).rotateZ(Math.PI / 2), mats.page, x + (k % 2) * 0.02, y + 0.024 + row * 0.043, z + along);
  }
}

/** A rug on the floor at `y`: a field, a border and a lozenge or three. */
export function rug(node: Node, mats: CastleMats, x: number, y: number, z: number, wide: number, deep: number, field: Material, border: Material): void {
  add(node, shapes.box(wide, 0.01, deep), border, x, y + 0.005, z).castShadow = false;
  const cloth = shapes.box(wide - 0.3, 0.014, deep - 0.3);
  const uv = cloth.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(wide / 2)), uv.getY(i) * Math.max(1, Math.round(deep / 2)));
  }
  add(node, cloth, field === mats.red ? mats.wine : mats.carpet, x, y + 0.007, z).castShadow = false;
  // Fine inner border and a knotted fringe on the two short ends.
  const along = wide >= deep;
  const length = Math.max(wide, deep), breadth = Math.min(wide, deep);
  for (const sign of [-1, 1]) {
    const offset = sign * (breadth / 2 - 0.208);
    add(node, shapes.box(along ? length - 0.39 : 0.024, 0.006, along ? 0.024 : length - 0.39), border,
      x + (along ? 0 : offset), y + 0.015, z + (along ? offset : 0)).castShadow = false;
    for (let i = 0; i < 18; i++) {
      const across = (i - 8.5) * (breadth - 0.14) / 18;
      const at = sign * (length / 2 + 0.037);
      add(node, shapes.box(along ? 0.085 : 0.038, 0.006, along ? 0.038 : 0.085), border,
        x + (along ? at : across), y + 0.006, z + (along ? across : at)).castShadow = false;
    }
  }
  const count = Math.max(1, Math.floor(Math.max(wide, deep) / 1.1));
  for (let k = 0; k < count; k++) {
    const at = (k - (count - 1) / 2) * 0.95;
    add(node, shapes.cylinder(0.3, 0.3, 0.018, 4), border, x + (along ? at : 0), y + 0.009, z + (along ? 0 : at)).castShadow = false;
    add(node, shapes.cylinder(0.17, 0.17, 0.022, 4), field, x + (along ? at : 0), y + 0.011, z + (along ? 0 : at)).castShadow = false;
  }
}

/** A stack of split logs, `rows` high against a wall. */
export function logs(node: Node, mats: CastleMats, wide: number, rows: number): void {
  const across = Math.floor(wide / 0.17);
  for (let row = 0; row < rows; row++) {
    for (let k = 0; k < across - (row % 2); k++) {
      const x = (k - (across - 1 - (row % 2)) / 2) * 0.17;
      add(node, shapes.cylinder(0.083, 0.08, 0.5 + ((k + row) % 3) * 0.03, 9).rotateX(Math.PI / 2), k % 3 ? mats.timber : mats.planks, x, 0.085 + row * 0.15, 0.32);
    }
  }
}

/** A wicker basket heaped with `what`. */
export function basket(node: Node, mats: CastleMats, x: number, y: number, z: number, what: Material, size = 1): void {
  vessel(node, [[0, 0], [0.17, 0], [0.24, 0.2], [0.25, 0.22], [0.225, 0.2], [0.16, 0.03]].map(([r, h]) => [r * size, h * size] as const), x, y, z, mats.straw, 14);
  for (let k = 0; k < 9; k++) {
    const angle = k * 2.4, r = Math.sqrt(k / 9) * 0.17 * size;
    add(node, shapes.sphere(0.06 * size, 10, 8), what, x + Math.cos(angle) * r, y + (0.2 + (k < 4 ? 0.05 : 0)) * size, z + Math.sin(angle) * r);
  }
}

/** A globe in its stand, tilted. */
export function globe(node: Node, mats: CastleMats): void {
  vessel(node, [[0.24, 0], [0.24, 0.05], [0.06, 0.12], [0.05, 0.5], [0.1, 0.56]], 0, 0, 0, mats.timber, 12);
  const ball = add(node, shapes.sphere(0.27, 22, 16), mats.water, 0, 0.88, 0);
  ball.rotation.z = 0.4;
  for (const [a, b, r] of [[0.3, 0.4, 0.13], [1.7, 0.1, 0.17], [2.9, 0.7, 0.11], [4.2, -0.2, 0.15], [5.3, 0.3, 0.1]]) {
    const land = add(node, shapes.sphere(r, 10, 8), mats.leaf, Math.cos(a) * Math.cos(b) * 0.155, 0.88 + Math.sin(b) * 0.155, Math.sin(a) * Math.cos(b) * 0.155);
    land.castShadow = false;
  }
  add(node, shapes.torus(0.31, 0.014, 6, 32), mats.gold, 0, 0.88, 0);
  add(node, shapes.torus(0.33, 0.022, 6, 32).rotateX(Math.PI / 2), mats.timber, 0, 0.88, 0);
}

/** A lectern, an open book on its slope (read from +z). */
export function lectern(node: Node, mats: CastleMats): void {
  vessel(node, [[0.25, 0], [0.25, 0.05], [0.07, 0.13], [0.06, 1.0]], 0, 0, 0, mats.timber, 10);
  const slope = new Node();
  slope.position.set(0, 1.08, 0);
  slope.rotation.x = 0.5;
  node.add(slope);
  block(slope, 0.62, 0.04, 0.46, 0, 0, 0, mats.planks);
  block(slope, 0.62, 0.05, 0.04, 0, 0.04, 0.21, mats.timber);
  for (const s of [-1, 1]) add(slope, shapes.box(0.25, 0.03, 0.34), mats.page, s * 0.128, 0.066, -0.02).rotation.z = s * -0.09;
}

/** A bench with a back against a wall (its frame: the wall's face at z = 0), cushioned. */
export function settle(node: Node, mats: CastleMats, wide: number, cushion: Material = mats.blue): void {
  rest(node, { kind: 'bench', height: 0.54, span: wide / 2 - 0.33, depth: 0.27 });
  block(node, wide, 0.42, 0.39, 0, 0, 0.265, mats.boards);
  block(node, wide + 0.06, 0.05, 0.47, 0, 0.42, 0.26, mats.planks);
  block(node, wide - 0.2, 0.07, 0.38, 0, 0.47, 0.27, cushion);
  block(node, wide - 0.02, 1.07, 0.05, 0, 0.3, 0.035, mats.boards);
  block(node, wide + 0.08, 0.07, 0.1, 0, 1.37, 0.055, mats.timber);
  for (const s of [-1, 1]) block(node, 0.07, 0.72, 0.42, s * (wide / 2 + 0.005), 0, 0.255, mats.timber);
}

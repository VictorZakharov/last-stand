// The armour on its stands, no two alike: the garrison's plate over its blue pleats (warden.ts' harness, in steel), a mail
// shirt under a tabard with an iron hat over its coif, and a coat of plates in crimson with a plumed helm.
import { Vec2, Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { feather } from './clothing';
import { gathered } from './drapery';
import { board, boss, fine, framed, stud, turned } from './joinery';
import { add, drum } from './kit';
import type { CastleMats } from './mats';
import { arm, helm, stoneKnight, trunk } from './warden';
import { bent, shield, vessel } from './wares';
import { overARail } from './woollens';

export type Suit = 'plate' | 'mail' | 'brigandine';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** The wardens' harness out of its marble: its plates of steel, its trim gilt, its pleats the garrison's cloth. */
const inSteel = (mats: CastleMats): CastleMats =>
  Object.assign(Object.create(mats) as CastleMats, { marble: mats.steel, trim: mats.wornGold, stoneShade: mats.dark, fluted: mats.pleated });

/** What a suit stands on: a turned post on a stepped foot, a bar through its shoulders. */
function stand(node: Node, mats: CastleMats, high: number, bar = 0.17): void {
  vessel(node, [[0, 0], [0.24, 0], [0.245, 0.028], [0.215, 0.036], [0.2, 0.062], [0.09, 0.076], [0.05, 0.11], [0, 0.11]], 0, 0, 0, mats.timber, 28);
  turned(node, 'post', 0.034, high - 0.1, 0, 0.1, 0, mats.timber, 12);
  fine(add(node, shapes.cylinder(0.018, 0.018, bar * 2, 9).rotateZ(Math.PI / 2), mats.planks, 0, 1.26, 0));
}

function plate(node: Node, mats: CastleMats): void {
  const steel = inSteel(mats);
  stand(node, mats, 0.9);
  trunk(node, steel);
  helm(node, steel, 1.366, true);
  for (const side of [-1, 1]) arm(node, steel, side, V(side * 0.305, 0.965, -0.012), V(side * 0.296, 0.735, 0.062));
}

/** A leather belt about a body `r` by `r * flat` at y, its buckle before it and its end hanging. */
function belt(node: Node, mats: CastleMats, r: number, flat: number, y: number): void {
  const band = vessel(node, [[r - 0.012, -0.018], [r + 0.004, -0.018], [r + 0.007, 0], [r + 0.004, 0.018], [r - 0.012, 0.018]], 0, y, 0, mats.leather, 28);
  band.scale.z = flat;
  const front = r * flat + 0.008;
  fine(add(node, shapes.torus(0.024, 0.005, 5, 14), mats.gold, 0.02, y, front)).scale.y = 1.15;
  fine(board(node, 0.03, 0.17, 0.006, 0.05, y - 0.17, front - 0.002, mats.leather, { ease: 0.001 }));
}

function mail(node: Node, mats: CastleMats): void {
  stand(node, mats, 1.5);
  const [top, long, flat] = [1.355, 0.86, 0.62];
  const wide = (down: number): number => 0.225 * (down < 0.08 ? 0.42 + 0.58 * Math.sqrt(down / 0.08) : 1 - 0.1 * Math.sin((down - 0.1) * 4.2) + 0.16 * down);
  gathered(node, mats.mail, 0, top - long, 0, long, wide, { folds: 7, deep: 0.06, flat, rows: 16 });
  for (const side of [-1, 1]) {
    const sleeve = framed(node, side * 0.165, top - 0.06, 0);
    sleeve.rotation.z = side * 0.3;
    gathered(sleeve, mats.mail, 0, -0.36, 0, 0.38, (down) => (0.07 + 0.022 * down) * Math.min(1, 0.3 + down * 4), { folds: 4, deep: 0.08, flat: 0.85, rows: 8 });
  }
  // --- a tabard over it, the star on its breast ---
  overARail(node, mats.blue, 1.3, 0, 0.152, { wide: 0.33, front: 0.68, back: 0.68, folds: 2, deep: 0.03, seed: 4, hem: mats.straw });
  boss(node, mats, 'star', 0.085, 0, 1.1, 0.185);
  belt(node, mats, 0.232, 0.72, 0.915);
  // --- the coif about a wooden head, the iron hat on it ---
  add(node, shapes.sphere(0.088, 18, 14).scale(0.92, 1.18, 1), mats.planks, 0, 1.535, 0.004);
  const coif = [[0.168, 1.3], [0.15, 1.345], [0.112, 1.4], [0.1, 1.46], [0.104, 1.54], [0.095, 1.62], [0.05, 1.66], [0, 1.668]] as const;
  add(node, shapes.lathe(coif.map(([r, y]) => new Vec2(r, y)), 26, 0.62, TAU - 1.24).scale(1, 1, 1.06), mats.mail);
  vessel(node, [[0.165, 1.3], [0.175, 1.31], [0.125, 1.39], [0.108, 1.425], [0.1, 1.42]], 0, 0, 0, mats.mail, 24);
  const brim = [[0.112, 1.592], [0.19, 1.566], [0.196, 1.571], [0.194, 1.579], [0.132, 1.606], [0.122, 1.622], [0.112, 1.68], [0.078, 1.722], [0.028, 1.744],
    [0, 1.748]] as const;
  vessel(node, brim, 0, 0, 0, mats.steel, 32);
  fine(add(node, shapes.torus(0.119, 0.006, 6, 30).rotateX(Math.PI / 2), mats.gold, 0, 1.63, 0));
  for (let k = 0; k < 10; k++) {
    const angle = (TAU * k) / 10;
    stud(framed(node, 0, 0, 0, angle), 0, 1.645, 0.1185, 0.0055, mats.gold);
  }
  // (his shield leant at its foot)
  const leant = framed(node, 0.1, 0.35, 0.27, 0.22);
  leant.rotation.x = -0.24;
  shield(leant, mats, 0, 0, 0, 0.32, 'quarters');
}

function brigandine(node: Node, mats: CastleMats): void {
  stand(node, mats, 1.5);
  const body = [[0.66, 0.226], [0.7, 0.214], [0.86, 0.182], [0.93, 0.178], [1.03, 0.2], [1.13, 0.222], [1.21, 0.218], [1.27, 0.18], [1.31, 0.13]] as const;
  const depth = 0.76;
  add(node, shapes.lathe(body.map(([y, r]) => new Vec2(r, y)), 36).scale(1, 1, depth), mats.crimson);
  // (the rivets of the plates sewn within, in threes along seven courses)
  const at = (y: number): number => {
    const k = Math.max(1, body.findIndex(([up]) => up >= y));
    const [[low, from], [high, to]] = [body[k - 1], body[k]];
    return from + ((to - from) * (y - low)) / (high - low);
  };
  for (let row = 0; row < 7; row++) {
    const y = 0.735 + row * 0.077, r = at(y);
    for (let k = 0; k < 24; k++) {
      if (k % 3 === 2) continue;
      const angle = (TAU * (k + (row % 2) * 1.5)) / 24;
      fine(add(node, shapes.sphere(0.0062, 6, 4), mats.gold, Math.sin(angle) * r, y, Math.cos(angle) * r * depth));
    }
  }
  // (a skirt of mail under it, its front laced with three straps)
  gathered(node, mats.mail, 0, 0.5, 0, 0.19, (down) => 0.205 + 0.03 * down, { folds: 9, deep: 0.05, flat: depth, rows: 5 });
  belt(node, mats, 0.189, depth, 0.885);
  for (const y of [1.02, 1.1, 1.18]) {
    fine(board(node, 0.1, 0.018, 0.006, 0, y, at(y) * depth + 0.0035, mats.leather, { ease: 0.001 }));
    stud(node, 0.032, y + 0.009, at(y) * depth + 0.0068, 0.008, mats.steel);
  }
  // --- its shoulders of steel, the padded sleeves under them, a collar ---
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const lame = framed(node, side * (0.214 + 0.017 * k), 1.232 - 0.042 * k, 0);
      lame.rotation.z = side * -(0.4 + 0.17 * k);
      const [w, h, d] = [0.112 - k * 0.011, 0.088 - k * 0.006, 0.128 - k * 0.01];
      add(lame, shapes.sphere(1, 20, 9, 0, TAU, 0, Math.PI * 0.55).scale(w, h, d), mats.steel);
      fine(add(lame, shapes.torus(1, 0.05, 5, 24).rotateX(Math.PI / 2), mats.wornGold, 0, -0.006, 0)).scale.set(w, 0.08, d);
    }
    const sleeve = framed(node, side * 0.235, 1.2, 0);
    sleeve.rotation.z = side * 0.17;
    gathered(sleeve, mats.canvas, 0, -0.44, 0, 0.44, (down) => 0.062 - 0.01 * down, { folds: 8, deep: 0.1, rows: 7 });
    vessel(sleeve, [[0.046, -0.012], [0.056, -0.008], [0.056, 0.008], [0.046, 0.012]], 0, -0.43, 0, mats.leather, 14);
  }
  vessel(node, [[0.188, 1.262], [0.196, 1.268], [0.16, 1.3], [0.132, 1.34], [0.122, 1.38], [0.128, 1.388], [0.118, 1.392], [0.11, 1.36]], 0, 0, 0, mats.steel,
    28).scale.z = 0.92;
  // (a mail neck up into its helmet: between the collar and that the wall showed)
  vessel(node, [[0.17, 1.27], [0.158, 1.31], [0.124, 1.37], [0.112, 1.42], [0.112, 1.52]], 0, 0, 0, mats.mail, 26).scale.z = 0.94;
  // --- a sallet drawn out at the nape, its sight cut across, three feathers at its crown ---
  add(node, shapes.sphere(0.08, 16, 12).scale(0.92, 1.15, 1), mats.planks, 0, 1.47, 0);
  const skull = shapes.lathe(([[0.126, 1.452], [0.129, 1.456], [0.124, 1.5], [0.121, 1.56], [0.108, 1.615], [0.076, 1.655], [0.032, 1.674],
    [0, 1.676]] as const).map(([r, y]) => new Vec2(r, y)), 34);
  const { position } = skull.attributes;
  for (let k = 0; k < position.count; k++) {
    const [x, y, z] = [position.getX(k), position.getY(k), position.getZ(k)];
    const low = Math.max(0, (1.54 - y) / 0.09);
    position.setXYZ(k, x, y - (z < 0 ? 0.045 * low * (z / 0.12) ** 2 : 0), z * 1.12 - (z < 0 ? 0.075 * low * low * (z / 0.12) ** 2 : 0));
  }
  skull.computeVertexNormals();
  add(node, skull, mats.steel);
  fine(bent(node, [V(0, 1.55, 0.14), V(0, 1.64, 0.092), V(0, 1.682, 0), V(0, 1.63, -0.105), V(0, 1.52, -0.146)], 0.008, mats.wornGold, 20, 6));
  for (const side of [-1, 1]) {
    fine(bent(node, [V(side * 0.004, 1.522, 0.1385), V(side * 0.058, 1.524, 0.1235), V(side * 0.1, 1.527, 0.08)], 0.0058, mats.dark, 10, 5));
    fine(add(node, shapes.cylinder(0.018, 0.018, 0.014, 12).rotateZ(Math.PI / 2), mats.gold, side * 0.122, 1.54, 0.01));
  }
  // (they stand in a gilt socket: their quills alone are too thin to be seen, and the vanes hung over the crown)
  vessel(node, [[0.026, 0], [0.03, 0.012], [0.019, 0.03], [0.017, 0.07], [0.027, 0.098], [0.022, 0.1], [0, 0.08]], 0, 1.655, -0.045, mats.gold, 12);
  for (const [lean, tint] of [[-0.05, 0], [0.05, 0], [0, 1]] as const) {
    feather(node, mats, [V(lean * 0.2, 1.7, -0.045), V(lean, 1.8 + tint * 0.03, -0.055), V(lean * 1.7, 1.88 + tint * 0.05, -0.15),
      V(lean * 2, 1.84 + tint * 0.05, -0.26), V(lean * 2, 1.74 + tint * 0.04, -0.33)], 0.038);
  }
}

const SUITS: Record<Suit, (node: Node, mats: CastleMats) => void> = { plate, mail, brigandine };

/** A suit of armour on its stand, facing +z. */
export const suit = (node: Node, mats: CastleMats, which: Suit): void => SUITS[which](node, mats);

/** The Marshal's own parade harness, whole, from its sabatons to its comb: steel and gilt, her blue cloak on it and a sword
 *  under its hands, on a step of its own. */
export function paradeHarness(node: Node, mats: CastleMats): void {
  board(node, 0.86, 0.09, 0.86, 0, 0, 0, mats.timber, { ease: 0.014 });
  for (const turn of [0, 1, 2, 3]) {
    const face = framed(node, 0, 0, 0, (turn * Math.PI) / 2);
    fine(board(face, 0.72, 0.05, 0.008, 0, 0.02, 0.432, mats.planks, { ease: 0.003 }));
  }
  drum(node, 0.29, 0.31, 0.03, 0, 0.09, 0, mats.timber, 32);
  stoneKnight(framed(node, 0, 0.118, 0), inSteel(mats), 'stair');
}

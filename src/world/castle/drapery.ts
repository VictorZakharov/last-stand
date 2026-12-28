// The castle's hung cloth: what's gathered round a post or a peg (a bed's curtains, a cloak, a harness's skirt), and a
// scalloped valance with its braid. Still cloth all of it: what stirs is fittings.ts' `banner`.
import { DOORWAY } from '../../data/castleKeep';
import { Attribute, Color, Mesh, Node, Vec3 } from '../../engine/api/index.ts';
import { TAU } from '../../util';
import { Laid } from './eased';
import { fine, framed, type Paint } from './joinery';
import { add, pole } from './kit';
import { DYES } from './livery';
import type { CastleMats } from './mats';

/** how often a cloth's weave repeats (a metre) */
const WOVEN = 1.3;

/** How a gathered cloth hangs: how many folds go round it, how deep they are (of its radius), its rows, how flat it is
 *  front to back, how much of the way round it goes about the way `turn` looks, and the stretch of its fall that's laid
 *  (0 its head, 1 its hem). */
export interface Gathered { folds?: number; deep?: number; rows?: number; flat?: number; round?: number; turn?: number; from?: number; to?: number; dye?: Color }

/** the light on a fold's back and in the hollow by it: shade has no direction here, and unshaded a cloak was a flat board */
const SHADE = { back: 1.08, hollow: 0.34 };

/** `cloth` as it hangs in folds: what it's laid in, and the dye its vertices carry; one that isn't in `DYES` as it is. */
export function inFolds(mats: CastleMats, cloth: Paint): { material: Paint; dye?: Color } {
  const name = (Object.keys(DYES) as (keyof typeof DYES)[]).find((one) => mats[one] === cloth);
  if (!name) return { material: cloth };
  return { material: name === 'velvet' || name === 'crimson' ? mats.velvetFolds : mats.folds, dye: new Color(DYES[name]) };
}

/** `shades` of `dye` as a mesh's colours, one a corner. */
export function shadedIn(dye: Color, shades: readonly number[]): Attribute {
  const colours = new Float32Array(shades.length * 3);
  shades.forEach((shade, k) => colours.set([dye.r * shade, dye.g * shade, dye.b * shade], k * 3));
  return new Attribute(colours, 3);
}
/** the shade of a fold, `out` from its hollow (-1) to its back (1), `open` as far as it's opened there (0 to 1) */
export const foldShade = (out: number, open: number): number => SHADE.back - (SHADE.back - SHADE.hollow) * ((1 - out) / 2) * (0.35 + 0.65 * open);

/** Where a gathered cloth is, `share` of the way across it and `down` its fall, over its hem's height. */
function onGathered(share: number, down: number, radius: (down: number) => number,
  { high, folds = 9, deep = 0.2, flat = 1, round = TAU, turn = 0 }: Gathered & { high: number }): Vec3 {
  const angle = turn + (share - 0.5) * round;
  // (the folds deepen as they fall, and lean a little on each other)
  const fold = Math.cos(share * folds * TAU + down * 0.7) * deep * (0.45 + 0.55 * down);
  const r = radius(down) * (1 + fold);
  return new Vec3(Math.sin(angle) * r, high * (1 - down), Math.cos(angle) * r * flat);
}

/** Cloth gathered round the line up from (x, y0, z), `high` of it: `radius` says how far out it is, 0 its head and 1 its hem. */
export function gathered(node: Node, material: Paint, x: number, y0: number, z: number, high: number, radius: (down: number) => number,
  { folds = 9, deep = 0.2, rows = 9, flat = 1, round = TAU, turn = 0, from = 0, to = 1, dye }: Gathered = {}): Mesh {
  const laid = new Laid();
  // (shaded, a fold takes six corners round: at four, half of them had their backs and hollows between two)
  const across = folds * (dye ? 6 : 4);
  const shades: number[] = [];
  let before: number[] = [];
  for (let row = 0; row <= rows; row++) {
    const down = from + ((to - from) * row) / rows;
    const out = radius(down);
    const line = Array.from({ length: across + 1 }, (_, k) => {
      const share = k / across;
      const angle = turn + (share - 0.5) * round;
      const way = new Vec3(Math.sin(angle), 0, Math.cos(angle));
      if (dye) shades.push(foldShade(Math.cos(share * folds * TAU + down * 0.7), Math.min(1, down * 2.5)));
      return laid.corner(onGathered(share, down, radius, { high, folds, deep, flat, round, turn }), way, share * out * TAU * WOVEN, high * (1 - down) * WOVEN);
    });
    if (before.length) {
      for (let k = 1; k < line.length; k++) {
        const angle = turn + ((k - 0.5) / across - 0.5) * round;
        laid.quad(before[k - 1], before[k], line[k], line[k - 1], new Vec3(Math.sin(angle), 0, Math.cos(angle)));
      }
    }
    before = line;
  }
  const made = laid.geometry();
  made.computeVertexNormals();
  if (dye) made.setAttribute('color', shadedIn(dye, shades));
  return add(node, made, material, x, y0, z);
}

/** A cloth stretched in upright pleats, `wide` by `high` with its foot at y: a screen's leaf. */
export function pleatedPanel(node: Node, mats: CastleMats, cloth: Paint, wide: number, high: number, x: number, y: number, z: number, turn = 0): void {
  const { material, dye = new Color(0xffffff) } = inFolds(mats, cloth);
  const laid = new Laid();
  const pleats = Math.round(wide / 0.05), across = pleats * 4;
  const shades: number[] = [];
  const ahead = new Vec3(0, 0, 1);
  let before: number[] = [];
  for (const up of [1, 0]) {
    const line = Array.from({ length: across + 1 }, (_, k) => {
      const out = Math.cos((k / 4) * TAU);
      shades.push(foldShade(out, 0.7));
      return laid.corner(new Vec3((k / across - 0.5) * wide, up * high, 0.004 * out), ahead, (k / across) * wide * WOVEN * 1.4, up * high * WOVEN);
    });
    for (let k = 1; before.length && k < line.length; k++) laid.quad(before[k - 1], before[k], line[k], line[k - 1], ahead);
    before = line;
  }
  const made = laid.geometry();
  made.computeVertexNormals();
  made.setAttribute('color', shadedIn(dye, shades));
  fine(add(framed(node, x, y, z, turn), made, material));
}

/** A curtain drawn back to a post and tied there: full at its head, drawn in at its cord, let fall under it. */
export function curtain(node: Node, mats: CastleMats, material: Paint, x: number, y0: number, z: number, high: number, r = 0.12): void {
  const tie = 0.56;
  const { material: laidIn, dye } = inFolds(mats, material);
  gathered(node, laidIn, x, y0, z, high, (down) => r * (1.05 - 0.55 * Math.exp(-(((down - tie) / 0.13) ** 2)) + 0.18 * Math.max(0, down - tie)),
    { folds: 8, deep: 0.24, rows: 11, dye });
  gathered(node, mats.gold, x, y0 + high * (1 - tie) - 0.02, z, 0.04, () => r * 0.62, { folds: 8, deep: 0.16, rows: 1 }).castShadow = false;
}

/** A pair of curtains drawn back either side of a doorway on a wall's face (z = 0, the room to +z), their rod over its arch. */
export function portiere(node: Node, mats: CastleMats, cloth: Paint): void {
  const [half, rail] = [DOORWAY.half + 0.42, 3.36];
  pole(node, new Vec3(-half, rail, 0.17), new Vec3(half, rail, 0.17), 0.022, mats.timber, 8);
  for (const side of [-1, 1]) {
    curtain(node, mats, cloth, side * (half - 0.16), 0.03, 0.17, rail - 0.05, 0.14);
    pole(node, new Vec3(side * (half - 0.02), rail - 0.05, 0), new Vec3(side * (half - 0.02), rail, 0.17), 0.012, mats.iron, 6);
  }
}

/** A valance hung from y, `wide` about x and `drop` deep, cut in scallops and braided along them (its face to +z before its
 *  turn); it hangs plumb from an edge that rises `rise` a metre along x. */
export function valance(node: Node, mats: CastleMats, material: Paint, wide: number, drop: number, x: number, y: number, z: number, turn = 0, rise = 0): void {
  const hung = framed(node, x, y, z, turn);
  const scallops = Math.max(2, Math.round(wide / 0.26));
  const across = scallops * 6;
  const [cloth, braid] = [new Laid(), new Laid()];
  const out = new Vec3(0, 0, 1);
  let before: number[] = [];
  let braided: number[] = [];
  for (let k = 0; k <= across; k++) {
    const share = k / across;
    const px = (share - 0.5) * wide;
    const head = px * rise;
    const foot = head - drop * (0.68 + 0.32 * Math.abs(Math.sin(share * scallops * Math.PI)));
    const pz = 0.012 * Math.cos(share * scallops * TAU);
    const line = [cloth.corner(new Vec3(px, head, 0), out, px * WOVEN, 0), cloth.corner(new Vec3(px, foot, pz), out, px * WOVEN, foot * WOVEN)];
    const edge = [braid.corner(new Vec3(px, foot + 0.022, pz + 0.004), out, px * 4, 0.1), braid.corner(new Vec3(px, foot - 0.004, pz + 0.004), out, px * 4, 0)];
    if (k) {
      cloth.quad(before[0], before[1], line[1], line[0], out);
      braid.quad(braided[0], braided[1], edge[1], edge[0], out);
    }
    before = line;
    braided = edge;
  }
  fine(add(hung, cloth.geometry(), material));
  fine(add(hung, braid.geometry(), mats.straw));
}

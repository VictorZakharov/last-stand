// What the Marshal wore to the hall, each on its stand: a laced bodice over its linen, a girdle, a skirt gathered into it
// that falls in pipes of its own widths, open down its front over a paler one, and hanging sleeves. Every piece is a sheet
// bent by one function of where on it a corner is, so its braid is laid by the same one and lies on it. Before, a gown was
// one lathe with a wave round it, and it read as turned from wood.
import { Attribute, Color, Geometry, Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { foldShade, inFolds, shadedIn } from './drapery';
import { boss, fine, type Paint, turned } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';
import { chain, vessel } from './wares';

/** a corner of a sheet: where it is, and how light its fold has it */
interface Corner { at: Vec3; shade: number }
/** a sheet: its corners, `along` and `down` it from 0 to 1 */
type Bent = (along: number, down: number) => Corner;

/** how often the cloth's weave repeats (a metre) */
const WOVEN = 1.3;
/** the linen under a gown, and the braid on it */
const LINEN = new Color(0xcfc3a6);

/** A sheet laid by `bent`, `across` corners by `rows`, lit on the side it turns to its middle line's outside. */
function sheetOf(bent: Bent, across: number, rows: number, dye: Color): Geometry {
  const at: number[] = [], uv: number[] = [], shades: number[] = [], faces: number[] = [];
  for (let row = 0; row <= rows; row++) {
    for (let k = 0; k <= across; k++) {
      const { at: spot, shade } = bent(k / across, row / rows);
      at.push(spot.x, spot.y, spot.z);
      uv.push((k / across) * 1.4 * WOVEN, -spot.y * WOVEN);
      shades.push(shade);
      if (!row || !k) continue;
      const corner = row * (across + 1) + k;
      faces.push(corner - across - 2, corner - 1, corner, corner - across - 2, corner, corner - across - 1);
    }
  }
  const made = new Geometry();
  made.setAttribute('position', new Attribute(new Float32Array(at), 3));
  made.setAttribute('uv', new Attribute(new Float32Array(uv), 2));
  made.setIndex(faces);
  made.computeVertexNormals();
  made.setAttribute('color', shadedIn(dye, shades));
  return made;
}

/** the body she's cut to: its height, half its width, and half its depth before and behind (m) */
const BODY: readonly (readonly [y: number, wide: number, before: number, behind: number])[] = [
  [1.45, 0.058, 0.05, 0.055], [1.42, 0.108, 0.06, 0.066], [1.385, 0.17, 0.076, 0.08], [1.34, 0.183, 0.096, 0.09], [1.25, 0.168, 0.128, 0.098], [1.17, 0.153, 0.122, 0.094],
  [1.1, 0.136, 0.1, 0.086], [1.03, 0.128, 0.09, 0.086],
];
/** the height of her waist */
const WAIST = 1.03;

/** The body's own line at a height, the way `angle` (0 before her, +x a quarter on). */
function onBody(angle: number, y: number, off = 0): Vec3 {
  let k = 1;
  while (k < BODY.length - 1 && BODY[k][0] > y) k++;
  const [over, under] = [BODY[k - 1], BODY[k]];
  const share = Math.min(1, Math.max(0, (over[0] - y) / (over[0] - under[0])));
  const [wide, before, behind] = [1, 2, 3].map((part) => over[part] + (under[part] - over[part]) * share);
  const [side, ahead] = [Math.sin(angle), Math.cos(angle)];
  return new Vec3(side * (wide + off), y, ahead * ((ahead > 0 ? before : behind) + off));
}

/** How the skirt's pipes lie the way `angle`, `down` from the waist: 1 on a pipe's round, -1 in the hollow between two. No
 *  two are of a width, and they lean on each other as they fall. */
function pipes(angle: number, down: number, seed: number): number {
  const phase = angle * 6.5 + 1.1 * Math.sin(angle * 2 + seed) + 0.7 * Math.sin(angle * 3 - seed * 2 + down * 0.8) + down * 0.35 * Math.sin(angle + seed);
  return 2 * Math.abs(Math.cos(phase)) ** 0.85 - 1;
}

/** The skirt at a spot: gathered finely at the waist, opening into its pipes, a hand longer behind her. */
function onSkirt(angle: number, down: number, seed: number, off = 0): Corner {
  const pipe = pipes(angle, down, seed), gathers = Math.cos(angle * 34) * Math.exp(-down * 7);
  const deep = 0.012 + 0.125 * Math.min(1, down * 1.15) ** 1.2;
  const spread = 1 - (1 - down) ** 1.55;
  const [side, ahead] = [Math.sin(angle), Math.cos(angle)];
  const trails = 1 + 0.34 * Math.max(0, -ahead) * down ** 2.2;
  const round = 1 + pipe * deep + gathers * 0.045;
  const wide = (0.128 + 0.262 * spread) * round + off, long = (0.09 + 0.25 * spread) * round * trails + off;
  const hem = 0.022 + 0.012 * (1 - pipe);
  return {
    at: new Vec3(side * wide, WAIST - (WAIST - hem) * down, ahead * long),
    shade: foldShade(pipe * Math.min(1, down * 2.2) + gathers * 0.7, 0.35 + 0.65 * Math.min(1, down * 1.6)),
  };
}

/** A gown in `cloth` on its stand, the way it hangs its own by `seed`. */
export function gown(node: Node, mats: CastleMats, cloth: Paint, seed: number): void {
  vessel(node, [[0, 0], [0.17, 0], [0.175, 0.02], [0.05, 0.03], [0.03, 0.05], [0, 0.05]], 0, 0, 0, mats.timber, 16);
  vessel(node, [[0, 0], [0.05, 0], [0.044, 0.03], [0.036, 0.06], [0.04, 0.075], [0, 0.08]], 0, 1.445, 0, mats.timber, 16);
  turned(node, 'finial', 0.03, 0.09, 0, 1.52, 0, mats.wornGold, 10);
  const { material, dye = new Color(0xffffff) } = inFolds(mats, cloth);
  const { material: linen } = inFolds(mats, mats.blue);
  /** how far round from her front the bodice is open at a height, and the skirt */
  const neck = (y: number): number => 0.1 + 0.62 * Math.max(0, (y - 1.13) / 0.3) ** 0.9;
  const parted = (down: number): number => 0.03 + 0.5 * down ** 0.8;
  const [top, foot] = [1.448, WAIST - 0.01];
  const aRound = (along: number, open: number): number => open + along * (TAU - open * 2);

  // --- the linen in the bodice's opening, and the paler skirt in the other's ---
  add(node, sheetOf((along, down) => {
    const y = 1.44 - down * 0.4, angle = (along - 0.5) * 2.2;
    return { at: onBody(angle, y, -0.005), shade: 0.78 + 0.22 * Math.abs(Math.cos(angle * 22)) };
  }, 40, 8, LINEN), linen);
  add(node, sheetOf((along, down) => {
    const angle = (along - 0.5) * 1.75;
    const { at, shade } = onSkirt(angle, down, seed + 3, -0.022);
    return { at, shade: shade * 0.94 };
  }, 44, 11, LINEN), linen);

  // --- the bodice, its seams a little darker, and the skirt ---
  add(node, sheetOf((along, down) => {
    const y = top + (foot - top) * down, angle = aRound(along, neck(y));
    const seam = Math.exp(-(((Math.abs(angle - Math.PI) - 1.05) / 0.05) ** 2)) + Math.exp(-(((Math.abs(angle - Math.PI) - 2.05) / 0.05) ** 2));
    return { at: onBody(angle, y, 0.004), shade: 1 - seam * 0.28 - (y < 1.08 ? (1.08 - y) * 3 : 0) };
  }, 60, 12, dye), material);
  add(node, sheetOf((along, down) => onSkirt(aRound(along, parted(down)), down, seed), 168, 15, dye), material);

  // --- its braid: round the neck and down both openings, and a band over the hem ---
  const gold = new Color(0xffffff);
  const braid = (bent: (along: number) => Vec3, wide: (along: number) => Vec3, corners: number): void => {
    const laid = sheetOf((along, down) => ({ at: bent(along).add(wide(along).multiplyScalar(down)), shade: 1 }), corners, 1, gold);
    laid.deleteAttribute('color');
    fine(add(node, laid, mats.wornGold));
  };
  for (const side of [-1, 1]) {
    // (each wound to be seen from before her, whichever side of the opening it's on)
    const both = (inner: (along: number) => Vec3, outer: (along: number) => Vec3, corners: number): void =>
      braid(side > 0 ? inner : outer, (along) => (side > 0 ? outer(along).sub(inner(along)) : inner(along).sub(outer(along))), corners);
    const collar = (more: number) => (along: number): Vec3 => {
      const y = foot + 0.02 + (top - foot - 0.02) * along;
      return onBody(side * (neck(y) + more), y, 0.0085);
    };
    const edge = (more: number) => (along: number): Vec3 => {
      const down = 1 - along;
      return onSkirt(side * (parted(down) + more * (1.5 - down)), down, seed, 0.005).at;
    };
    both(collar(-0.01), collar(0.13), 14);
    both(edge(-0.008), edge(0.052), 22);
  }
  const hem = (high: number) => (along: number): Vec3 => onSkirt(aRound(along, parted(1)), 1 - high / WAIST, seed, 0.004).at;
  braid(hem(0.045), (along) => hem(0.012)(along).sub(hem(0.045)(along)), 168);

  // --- her girdle, its clasp and its end hanging to her knee; the lacing over the linen ---
  braid((along) => onBody(along * TAU, WAIST + 0.017, 0.011), () => new Vec3(0, -0.034, 0), 48);
  boss(node, mats, 'star', 0.026, 0, WAIST, 0.106);
  const [hung, low] = [onBody(0.1, WAIST - 0.02, 0.02), onSkirt(0.12, 0.42, seed, 0.03).at];
  chain(node, mats, hung, low, 0.02);
  boss(node, mats, 'rosette', 0.018, low.x, low.y - 0.02, low.z + 0.004);
  for (let k = 0; k < 6; k++) {
    const y = 1.07 + k * 0.03;
    for (const side of [-1, 1]) {
      const [from, to] = [onBody(-side * (neck(y) + 0.02), y, 0.011), onBody(side * (neck(y + 0.03) + 0.02), y + 0.03, 0.012)];
      const cord = fine(add(node, shapes.cylinder(0.0022, 0.0022, from.distanceTo(to), 5).rotateX(Math.PI / 2), mats.wornGold));
      cord.position.copy(from).add(to).multiplyScalar(0.5);
      cord.lookAt(to);
    }
  }
  for (const side of [-1, 1]) sleeve(node, mats, side, dye, material, linen);
}

/** a sleeve's middle line from her shoulder down, and how wide it is there */
const SLEEVE: readonly (readonly [out: number, y: number, z: number, r: number])[] = [
  [0.135, 1.385, 0, 0.06], [0.178, 1.345, 0, 0.074], [0.212, 1.27, 0.002, 0.07], [0.232, 1.17, 0.006, 0.06], [0.243, 1.07, 0.02, 0.058], [0.246, 0.98, 0.042, 0.066], [0.252, 0.88, 0.056, 0.088],
  [0.258, 0.77, 0.06, 0.116], [0.262, 0.66, 0.058, 0.142],
];

/** One hanging sleeve: close to the elbow, creased there, and wide at its cuff, lined, longest at its back. */
function sleeve(node: Node, mats: CastleMats, side: number, dye: Color, material: Paint, linen: Paint): void {
  const last = SLEEVE.length - 1;
  const spot = (along: number, down: number, off: number): Corner => {
    const share = down * last, k = Math.min(last - 1, Math.floor(share)), part = share - k;
    const ease = part * part * (3 - 2 * part);
    const [out, y, z, r] = [0, 1, 2, 3].map((n) => SLEEVE[k][n] + (SLEEVE[k + 1][n] - SLEEVE[k][n]) * ease);
    const angle = along * TAU;
    const crease = Math.exp(-(((down - 0.52) / 0.12) ** 2)) * Math.cos(down * 62 + Math.sin(angle) * 1.6);
    const wide = Math.max(0, down - 0.6) / 0.4, pipe = Math.cos(angle * 5 + 0.8) * wide;
    const round = (r + off) * (1 + crease * 0.05 + pipe * 0.09);
    const [across, ahead] = [Math.sin(angle), Math.cos(angle)];
    // (its cuff hangs lower behind, and none of it goes through her side)
    const drop = wide ** 1.5 * 0.13 * (0.5 - 0.5 * ahead);
    return { at: new Vec3(side * out + across * round * (1 - 0.42 * wide), y - drop, z + ahead * round), shade: 0.98 + crease * 0.12 + pipe * 0.24 - (side * across < 0 ? 0.2 * -side * across : 0) };
  };
  add(node, sheetOf((along, down) => spot(along, down, 0), 30, 26, dye), material);
  add(node, sheetOf((along, down) => {
    const { at, shade } = spot(1 - along, 0.6 + down * 0.4, -0.004);
    return { at, shade: shade * 0.62 };
  }, 30, 7, LINEN), linen);
  const cuff = sheetOf((along, down) => ({ at: spot(along, 0.955 + down * 0.045, 0.004).at, shade: 1 }), 30, 1, dye);
  cuff.deleteAttribute('color');
  fine(add(node, cuff, mats.wornGold));
}

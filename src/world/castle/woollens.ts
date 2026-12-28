// What's woven for the beds and kept in the presses: striped blankets in the castle's two dyes and linen with a blue
// border, all on one sheet; and how such a cloth lies: folded in a pile, over a rail, over a table's edge.
import { valueNoise3 } from '../../core/patterns';
import { Attribute, Node, Vec3, type Geometry, type Mesh } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry } from '../../util';
import { Laid, type Patch } from './eased';
import { fine, framed, type Paint } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';
import { disc, inPlace, patchIn, star, threads, type Pen, type Place, type Sheet } from './sheet';

/** each cloth on the sheet, its foot at the picture's */
const WOVEN = { blue: [0, 0, 384, 512], red: [384, 0, 384, 512], linen: [768, 0, 256, 512] } as const satisfies Record<string, Place>;
export type Woven = keyof typeof WOVEN;

/** a blanket's dyes: its ground, the ground's own check, its bands, the lines beside them and the stars in them */
interface Dyes { ground: string; check: string; band: string; line: string; star: string }
const DYES: Record<'blue' | 'red', Dyes> = {
  blue: { ground: '#2f4a70', check: '#3b587f', band: '#b7a987', line: '#8a3a2c', star: '#27406a' },
  red: { ground: '#7e2f25', check: '#8f3d30', band: '#bba988', line: '#2c4568', star: '#7a2c23' },
};

/** A band across a cloth at `y`, `tall`: pale between two lines, a row of stars and lozenges worked along it. */
function band(pen: Pen, wide: number, y: number, tall: number, { band: pale, line, star: worked }: Dyes): void {
  pen.fillStyle = line;
  pen.fillRect(0, y - tall * 0.32, wide, tall * 0.13);
  pen.fillRect(0, y + tall * 1.19, wide, tall * 0.13);
  pen.fillStyle = pale;
  pen.fillRect(0, y, wide, tall);
  if (tall < 20) return;
  const count = Math.round(wide / (tall * 1.15));
  for (let k = 0; k < count; k++) {
    const x = ((k + 0.5) * wide) / count;
    if (k % 2) star(pen, x, y + tall / 2, tall * 0.4, 8, 0.45, worked, Math.PI / 8);
    else star(pen, x, y + tall / 2, tall * 0.4, 4, 0.5, line);
    disc(pen, x, y + tall / 2, tall * 0.08, pale);
    disc(pen, x + wide / count / 2, y + tall / 2, tall * 0.07, worked);
  }
}

/** A blanket: a checked ground, a broad band and two narrow by its foot and again by its head, its sides whipped. */
function blanket(pen: Pen, wide: number, tall: number, dyes: Dyes): void {
  pen.fillStyle = dyes.ground;
  pen.fillRect(0, 0, wide, tall);
  pen.fillStyle = dyes.check;
  for (let x = 12; x < wide; x += 48) pen.fillRect(x, 0, 6, tall);
  for (let y = 12; y < tall; y += 48) pen.fillRect(0, y, wide, 6);
  for (let x = 39; x < wide; x += 48) for (let y = 39; y < tall; y += 48) star(pen, x, y, 6.5, 4, 0.34, dyes.band);
  for (const y of [tall * 0.8, tall * 0.1]) {
    band(pen, wide, y, 46, dyes);
    band(pen, wide, y - 34, 9, dyes);
    band(pen, wide, y + 71, 9, dyes);
  }
  pen.fillStyle = dyes.band;
  for (let y = 3; y < tall; y += 9) for (const x of [0, wide - 9]) pen.fillRect(x, y, 9, 3.5);
  for (let x = 3; x < wide; x += 9) for (const y of [0, tall - 9]) pen.fillRect(x, y, 3.5, 9);
}

/** Linen: a drawn-thread hem, and a border of blue at its foot and its head. */
function linen(pen: Pen, wide: number, tall: number): void {
  pen.fillStyle = '#c3b99f';
  pen.fillRect(0, 0, wide, tall);
  pen.fillStyle = '#b3a98e';
  for (let x = 0; x < wide; x += 32) pen.fillRect(x, 0, 1.5, tall);
  for (const [from, way] of [[tall, -1], [0, 1]] as const) {
    const line = (off: number, thick: number, dye: string): void => {
      pen.fillStyle = dye;
      pen.fillRect(0, Math.min(from + way * off, from + way * (off + thick)), wide, thick);
    };
    line(12, 5, '#7f765f');
    line(26, 5, '#34527e');
    line(36, 20, '#34527e');
    line(61, 5, '#34527e');
    for (let x = 12; x < wide; x += 23.3) star(pen, x, from + way * 46, 8, 4, 0.4, '#c3b99f');
  }
}

export const WOOLLEN_SHEET: Sheet = {
  wide: 1024, tall: 512, share: 1,
  paint: (pen) => {
    inPlace(pen, WOVEN.blue, (wide, tall) => blanket(pen, wide, tall, DYES.blue));
    inPlace(pen, WOVEN.red, (wide, tall) => blanket(pen, wide, tall, DYES.red));
    inPlace(pen, WOVEN.linen, (wide, tall) => linen(pen, wide, tall));
    threads(pen, 1024, 512, mulberry(9), 2);
  },
};

/** a cloth's part of the sheet: `down` it from its head (0) to its foot (1) */
export const wovenPatch = (cloth: Woven, from = 0, to = 1): Patch => {
  const { u0, u1, v0, v1 } = patchIn(WOOLLEN_SHEET, WOVEN[cloth]);
  return { u0, u1, v0: v1 + (v0 - v1) * to, v1: v1 + (v0 - v1) * from };
};

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** One fold of a cloth: a soft slab with its edges round, `patch` laid across its top with its foot to +z. */
function slab(wide: number, thick: number, deep: number, seed: number, { u0, u1, v0, v1 }: Patch): ReturnType<typeof shapes.box> {
  const made = shapes.box(wide, thick, deep, 9, 3, 7);
  const { position, uv } = made.attributes;
  for (let k = 0; k < position.count; k++) {
    const [across, up, down] = [position.getX(k) / (wide / 2), position.getY(k) / (thick / 2), position.getZ(k) / (deep / 2)];
    const inset = (thick / 2) * (1 - Math.sqrt(Math.max(0, 1 - up * up * 0.96)));
    const [halfX, halfZ] = [wide / 2 - inset, deep / 2 - inset];
    // (its edges a little off the straight, its top never flat)
    const x = across * halfX + 0.004 * (valueNoise3(down * 2.1, seed, across > 0 ? 3 : 7, 5) - 0.5) * across * across;
    const z = down * halfZ + 0.005 * (valueNoise3(across * 2.4, seed + 4, down > 0 ? 3 : 7, 5) - 0.5) * down * down;
    const lift = 0.35 * thick * (valueNoise3(across * 1.7 + 9, down * 1.6, seed * 0.13, 6) - 0.5);
    position.setXYZ(k, x, (up * thick) / 2 + lift - 0.0035 * (across ** 4 + down ** 4), z);
    uv.setXY(k, u0 + (u1 - u0) * (across + 1) / 2, v1 + (v0 - v1) * (down + 1) / 2);
  }
  made.computeVertexNormals();
  return made;
}

/** A cloth folded up on y, its hem to +z: `folds` one over another, none quite square on the last. */
export function foldedUp(node: Node, mats: CastleMats, cloth: Woven, wide: number, deep: number, high: number, folds: number,
  x: number, y: number, z: number, turn = 0): void {
  const pile = framed(node, x, y, z, turn);
  const thick = high / folds;
  // (the hem's end of the cloth on top, so its border shows)
  const patch = wovenPatch(cloth, 0.62, 0.99);
  for (let k = 0; k < folds; k++) {
    const seed = k * 3 + x * 7 + z * 5 + y * 11;
    const one = add(pile, slab(wide * (1 - 0.012 * (k % 3)), thick * 1.06, deep * (1 - 0.014 * ((k * 2) % 3)), seed, patch), mats.woollen, 0, (k + 0.5) * thick, 0);
    one.rotation.y = (((k * 5) % 3) - 1) * 0.012;
    if (k < folds - 1) fine(one);
  }
}

/** a point along a cloth's way over what it's laid on: where, which way is out, and how freely it hangs there (0 to 1) */
interface Way { y: number; z: number; outY: number; outZ: number; hangs: number }
/** how a cloth's laid along its way: `wide`, in `folds`, `deep` where it hangs free, its picture down it; its back shown; `limp`:
 *  its hem falls unevenly, by up to so much (m) */
interface Lie { wide: number; folds: number; deep: number; seed: number; patch: Patch; lined?: boolean; proud?: number; limp?: number;
  /** each corner's place in its fold as it's laid, from the hollow (0) to the back (1) */
  backs?: number[] }

/** A cloth along a way, its x across it. */
function laidAlong(way: readonly Way[], { wide, folds, deep, seed, patch, lined, proud: stands = 0, limp = 0, backs }: Lie): Laid {
  const laid = new Laid();
  const across = Math.max(12, folds * 6);
  let run = 0, before: number[] = [];
  const total = way.slice(1).reduce((sum, { y, z }, k) => sum + Math.hypot(y - way[k].y, z - way[k].z), 0);
  way.forEach(({ y, z, outY, outZ, hangs }, row) => {
    if (row) run += Math.hypot(y - way[row - 1].y, z - way[row - 1].z);
    const share = run / total;
    const out = V(0, outY, outZ).normalize();
    const line = Array.from({ length: across + 1 }, (_, k) => {
      const at = (k / across) * 2 - 1;
      const phase = (at + 0.06 * Math.sin(at * 5 + seed)) * folds * Math.PI;
      const back = Math.sin(phase + 0.7 * Math.sin(seed + at * 3));
      const fold = deep * hangs * (0.62 + 0.38 * back);
      backs?.push(1 - hangs * (1 - back) / 2);
      const crease = 0.006 * (0.2 + 0.8 * hangs) * valueNoise3(at * 4 + seed, y * 9, z * 9 + seed, 8);
      // (drawn in a little where it falls in folds, and never into what it lies on)
      const x = at * (wide / 2) * (1 - 0.05 * hangs) + 0.012 * hangs * Math.cos(phase);
      const proud = fold + crease + stands - (lined ? 0.005 : 0);
      const drop = limp * hangs * hangs * (0.55 * Math.sin(at * 2.3 + seed * 1.7) + 0.3 * back + 0.5 * Math.abs(at) ** 3);
      return laid.corner(V(x, y - drop, z).addScaledVector(out, proud), lined ? out.clone().negate() : out,
        patch.u0 + (patch.u1 - patch.u0) * (k / across), patch.v1 + (patch.v0 - patch.v1) * share);
    });
    if (row) for (let k = 1; k <= across; k++) laid.quad(before[k - 1], before[k], line[k], line[k - 1], lined ? out.clone().negate() : out);
    before = line;
  });
  return laid;
}

/** The way over a round rail of `r` with its middle at (y, 0): up `front` on the +z side, over, and `back` down behind. */
function overRail(y: number, r: number, front: number, back: number): Way[] {
  const steps = (long: number): number => Math.max(5, Math.round(long / 0.075));
  const up = Array.from({ length: steps(front) }, (_, k) => {
    const down = front * (1 - k / steps(front));
    return { y: y - down, z: r, outY: 0, outZ: 1, hangs: Math.min(1, down / 0.55) };
  });
  const over = Array.from({ length: 7 }, (_, k) => {
    const angle = (Math.PI * k) / 6;
    return { y: y + Math.sin(angle) * r, z: Math.cos(angle) * r, outY: Math.sin(angle), outZ: Math.cos(angle), hangs: 0 };
  });
  const down = Array.from({ length: steps(back) }, (_, k) => {
    const fallen = (back * (k + 1)) / steps(back);
    return { y: y - fallen, z: -r, outY: 0, outZ: -1, hangs: Math.min(1, fallen / 0.55) };
  });
  return [...up, ...over, ...down];
}

/** linen hung up whole, a border at either end, and a length cut from between them (`mats.woollen`) */
export const HUNG_LINEN: Patch = patchIn(WOOLLEN_SHEET, WOVEN.linen);
export const PLAIN_LINEN: Patch = {
  ...HUNG_LINEN,
  v0: HUNG_LINEN.v0 + (HUNG_LINEN.v1 - HUNG_LINEN.v0) * 0.24, v1: HUNG_LINEN.v0 + (HUNG_LINEN.v1 - HUNG_LINEN.v0) * 0.76,
};

/** how a cloth's thrown over a rail: how wide, how far down before it and behind it, its folds, how unevenly its hem falls (m) */
export interface Thrown { shaded?: boolean; limp?: number; wide: number; front: number; back: number; folds?: number; deep?: number; seed?: number; patch?: Patch; lining?: Paint; hem?: Paint }

/** A hung cloth's folds darkened where they turn aside and in their hollows: in the shade, where a normal says nothing, they'd be
 *  flat. */
function shadeFolds(made: Geometry, backs: readonly number[]): void {
  const { normal } = made.attributes;
  const colours = new Float32Array(normal.count * 3);
  for (let k = 0; k < normal.count; k++) colours.fill(1.12 - 0.42 * Math.abs(normal.getX(k)) - 0.46 * (1 - backs[k]), k * 3, k * 3 + 3);
  made.setAttribute('color', new Attribute(colours, 3));
}

/** A cloth over a rail along x at (y, z), `r` round. */
export function overARail(node: Node, material: Paint, y: number, z: number, r: number, thrown: Thrown): Mesh {
  const { wide, front, back, folds = 5, deep = 0.04, seed = 1, lining, hem, limp } = thrown;
  const patch = thrown.patch ?? { u0: 0, u1: wide * 1.4, v0: 0, v1: (front + back) * 1.4 };
  const hung = framed(node, 0, 0, z);
  const way = overRail(y, r, front, back);
  const cloth = (lined: boolean, of: Paint): Mesh => {
    const backs: number[] = [];
    const made = laidAlong(way, { wide, folds, deep, seed, patch, lined, limp, backs }).geometry();
    made.computeVertexNormals();
    if (thrown.shaded) shadeFolds(made, backs);
    return add(hung, made, of);
  };
  if (lining) fine(cloth(true, lining));
  for (const strip of hem ? [way.slice(0, 3), way.slice(-3)] : []) {
    const trimmed = laidAlong(strip, { wide: wide + 0.012, folds, deep, seed, patch: { u0: 0, u1: wide * 2, v0: 0, v1: 0.3 }, proud: 0.013, limp }).geometry();
    trimmed.computeVertexNormals();
    fine(add(hung, trimmed, hem!));
  }
  return cloth(false, material);
}

/** A cloth over a table's front edge: flat from `back` to the edge at z, its top at y, then `drop` down before it. */
export function overAnEdge(node: Node, material: Paint, y: number, back: number, z: number, thrown: Omit<Thrown, 'front' | 'back'> & { drop: number }): Mesh {
  const { wide, drop, folds = 4, deep = 0.035, seed = 1, patch } = thrown;
  const flat = Math.max(3, Math.round((z - back) / 0.08)), falls = Math.max(4, Math.round(drop / 0.06));
  const round = 0.018;
  const way: Way[] = [
    ...Array.from({ length: flat }, (_, k) => ({ y: y + 0.001, z: back + ((z - back) * k) / flat, outY: 1, outZ: 0, hangs: 0 })),
    ...Array.from({ length: 4 }, (_, k) => {
      const angle = (Math.PI / 2) * (k / 3);
      return { y: y - round + Math.cos(angle) * (round + 0.001), z: z + Math.sin(angle) * round, outY: Math.cos(angle), outZ: Math.sin(angle), hangs: 0 };
    }),
    ...Array.from({ length: falls }, (_, k) => {
      const fallen = (drop * (k + 1)) / falls;
      return { y: y - round - fallen, z: z + round, outY: 0, outZ: 1, hangs: Math.min(1, fallen / 0.4) };
    }),
  ];
  const made = laidAlong(way, { wide, folds, deep, seed, patch: patch ?? { u0: 0, u1: wide * 1.4, v0: 0, v1: 1.4 } }).geometry();
  made.computeVertexNormals();
  return add(node, made, material);
}

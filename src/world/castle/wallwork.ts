// What the ward's walls are laid with: blocks and drums whose stones are one size wherever they stand, battlements, the
// tables of corbels under a crown, loops to shoot from, and a round-headed opening's dressed stones.
import { Attribute, Geometry, Material, Mesh, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { boxWithUV } from '../propKit';
import { Laid, newOutline, sawnOut } from './eased';
import { board, fine, framed, lifted } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** a battlement: how high and long each merlon is, the gap between two, its thickness, and the parapet it stands on (m) */
export const MERLON = { high: 0.8, long: 0.95, gap: 0.65, thick: 0.42, foot: 0.45 };
/** metres of wall a repeat of its stones covers, as `boxWithUV` lays them (its texel) */
export const TEXEL = 0.5;

/** A round wall's geometry with its stones the same size as a flat one's. */
export function drumStones(top: number, foot: number, high: number, sides = 28, open = false): Geometry {
  const geometry = shapes.cylinder(top, foot, high, sides, 1, open);
  const uv = geometry.attributes.uv;
  // (an even number of repeats: the stone's map is two of them wide, and an odd one showed a seam)
  const around = Math.max(1, Math.round((TAU * foot * TEXEL) / 2)) * 2;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * around, uv.getY(i) * high * TEXEL);
  return geometry;
}

/** A mesh that casts and takes shadows, its middle at (x, y, z). */
export function put(parent: Node, geometry: Geometry, material: Material, x: number, y: number, z: number, turn = 0): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = turn;
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** A box standing on y0. */
export const block = (parent: Node, w: number, h: number, d: number, x: number, y0: number, z: number, material: Material,
  turn = 0): Mesh => put(parent, boxWithUV(w, h, d, TEXEL), material, x, y0 + h / 2, z, turn);

/** A row of merlons along x from `from` to `to`, on their parapet, at depth z and height y. */
export function battlement(parent: Node, from: number, to: number, y: number, z: number, mats: CastleMats, stone: Material): void {
  block(parent, to - from, MERLON.foot, MERLON.thick, (from + to) / 2, y, z, stone);
  const pitch = MERLON.long + MERLON.gap;
  const count = Math.max(1, Math.floor((to - from + MERLON.gap) / pitch));
  const first = (from + to) / 2 - ((count - 1) * pitch) / 2;
  for (let k = 0; k < count; k++) {
    const x = first + k * pitch;
    block(parent, MERLON.long, MERLON.high, MERLON.thick, x, y + MERLON.foot, z, stone);
    block(parent, MERLON.long + 0.1, 0.1, MERLON.thick + 0.12, x, y + MERLON.foot + MERLON.high, z, mats.trim);
  }
}

/** A round-topped opening's surround (x across, y up, its face to +z): blocks up its sides and round its head. */
export function surround(parent: Node, half: number, spring: number, z: number, mats: CastleMats): void {
  // (its stones stand a little into the opening, past the wall's own edge)
  const thick = 0.42, deep = 0.34, lip = 0.02;
  for (const side of [-1, 1]) {
    for (let k = 0; k * 0.5 < spring - 0.05; k++) {
      const high = Math.min(0.5, spring - k * 0.5);
      block(parent, thick + (k % 2) * 0.12, high, deep + (k % 2) * 0.02, side * (half - lip + thick / 2), k * 0.5, z, mats.trim);
    }
  }
  const stones = 11;
  for (let k = 0; k < stones; k++) {
    const angle = (Math.PI * (k + 0.5)) / stones;
    const out = half - lip + thick / 2 + (k === (stones - 1) / 2 ? 0.07 : 0);
    const stone = put(parent, boxWithUV(thick, (Math.PI * (half + thick / 2)) / stones - 0.02, deep + 0.01 + (k % 2) * 0.02, TEXEL), mats.trim,
      Math.cos(angle) * out, spring + Math.sin(angle) * out, z);
    stone.rotation.z = angle;
  }
}

/** The dark of a round-topped opening, a sheet just before the wall's face. */
export function opening(half: number, spring: number): Geometry {
  const path = new shapes.Outline();
  path.moveTo(-half, 0);
  path.lineTo(half, 0);
  path.lineTo(half, spring);
  path.absarc(0, spring, half, 0, Math.PI, false);
  path.lineTo(-half, 0);
  return shapes.flat(path, 20);
}


/** A crown's table of corbels along x, `long` about the middle, its top at y: stepped brackets `deep` out of the wall's face at
 *  z, a small round arch from each to the next. */
export function corbelTable(parent: Node, mats: CastleMats, long: number, y: number, z: number, deep = 0.3): void {
  const bays = Math.max(1, Math.round(long / 0.92));
  const pitch = long / bays;
  const arch = corbelArch(pitch, deep);
  for (let k = 0; k < bays; k++) put(parent, arch, mats.trim, (k + 0.5) * pitch - long / 2, y, z + deep / 2).castShadow = false;
  for (let k = 0; k <= bays; k++) bracket(framed(parent, k * pitch - long / 2, y, z), mats, deep, k > 0 && k < bays ? 1 : 0.985);
}

/** one bay of a corbel table: a band `pitch` wide, a round arch cut up into it */
function corbelArch(pitch: number, deep: number): Geometry {
  const [half, high, r] = [pitch / 2, 0.5, pitch / 2 - 0.12];
  const outline = newOutline();
  outline.moveTo(-half, 0);
  outline.lineTo(-half, -high);
  outline.lineTo(-r, -high);
  outline.lineTo(-r, -high + 0.03);
  outline.absarc(0, -high + 0.03, r, Math.PI, 0, true);
  outline.lineTo(r, -high);
  outline.lineTo(half, -high);
  outline.lineTo(half, 0);
  return sawnOut(outline, deep, 7, 0);
}

/** The stepped bracket under two arches' feet, its top half a metre under y = 0. */
function bracket(node: Node, mats: CastleMats, deep: number, wide = 1): void {
  for (const [w, h, y, share] of [[0.25, 0.13, -0.63, 1.08], [0.22, 0.14, -0.77, 0.74], [0.19, 0.14, -0.91, 0.42]]) {
    fine(board(node, w * wide, h, deep * share + 0.03, 0, y, (deep * share) / 2 - 0.015, mats.trim, { ease: 0, texel: TEXEL }));
  }
}

/** A round crown's corbel table, its wall's face at `r`, its top at y. */
export function roundCorbels(parent: Node, mats: CastleMats, r: number, y: number, deep = 0.3): void {
  const bays = Math.round((TAU * (r + deep)) / 0.98);
  const out = r + deep;
  // (a chord a bay, met at its corners)
  const pitch = 2 * out * Math.tan(Math.PI / bays);
  const arch = corbelArch(pitch, deep);
  for (let k = 0; k < bays; k++) {
    const angle = (TAU * k) / bays;
    const mid = r + deep / 2;
    put(parent, arch, mats.trim, Math.sin(angle) * mid, y - lifted(k, bays), Math.cos(angle) * mid, angle).castShadow = false;
    const foot = angle + Math.PI / bays;
    bracket(framed(parent, Math.sin(foot) * r, y, Math.cos(foot) * r, foot), mats, deep);
  }
}

/** A roll of stone round a tower at y, `out` of its face at `r`. */
export function band(parent: Node, mats: CastleMats, r: number, y: number, out = 0.09, high = 0.2): void {
  const [low, top] = [-high / 2, high / 2];
  const profile = [[0, low], [out * 0.45, low + high * 0.12], [out * 0.5, low + high * 0.3], [out * 0.95, low + high * 0.45],
    [out, low + high * 0.65], [out * 0.8, low + high * 0.82], [0, top]];
  const geometry = shapes.lathe(profile.map(([off, up]) => new Vec2(r + off, up)), 28);
  const { uv } = geometry.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * TAU * r * TEXEL, uv.getY(k) * high);
  put(parent, geometry, mats.trim, 0, y, 0).castShadow = false;
}

/** how far a loop's dressed stones stand off the wall, and the dark at the bottom of its splay (m) */
const LOOP = { proud: 0.1, dark: 0.006, high: 1.16, slit: 0.026, wide: 0.125, arm: 0.2, cross: 0.78 };
/** how much of the light a splay keeps at its lip, and at the slit */
const SPLAY_LIT = { lip: 0.86, slit: 0.2 };

/** A splayed side of a loop: from the stones' face at (x0, y0) in to the slit at (x1, y1), along `run` (m) of it. */
function splay(node: Node, mats: CastleMats, [x0, y0]: readonly [number, number], [x1, y1]: readonly [number, number], run: readonly [number, number]): void {
  const laid = new Laid();
  const far = V(run[0], run[1], 0);
  const [near, deep] = [V(x0, y0, LOOP.proud - 0.004), V(x1, y1, LOOP.dark + 0.002)];
  const out = V(x1 - x0, y1 - y0, 0).normalize().add(V(0, 0, 1)).normalize();
  const corners = [near, deep, deep.clone().add(far), near.clone().add(far)];
  const [a, b, c, d] = corners.map((point) => laid.corner(point, out, point.x * TEXEL, point.y * TEXEL));
  laid.quad(a, b, c, d, out);
  const cut = laid.geometry();
  const shades = [near, deep, deep, near].map((at) => (at === near ? SPLAY_LIT.lip : SPLAY_LIT.slit));
  cut.setAttribute('color', new Attribute(new Float32Array(shades.flatMap((lit) => [lit, lit, lit])), 3));
  fine(add(node, cut, mats.recess));
}

/** A loop to shoot from in a wall's face (z = 0 facing +z), its foot at y: a slit at the bottom of a splay, crossed for a
 *  bow, long and short stones about it, a hood over it and a sill under. */
export function loop(parent: Node, mats: CastleMats, x: number, y: number, z: number, crossed = true): void {
  const node = framed(parent, x, y, z);
  const { high, slit, wide, arm, cross, dark, proud } = LOOP;
  // (what's black is the slit alone: across the splay's whole width it showed through every join of the jambs)
  fine(board(node, slit * 2 + 0.012, high, dark, 0, 0, dark / 2, mats.dark, { ease: 0 }));
  if (crossed) fine(board(node, wide * 2, 0.064, dark, 0, cross - 0.032, dark / 2 + 0.0018, mats.dark, { ease: 0 }));
  const half = 0.075;
  for (const side of [-1, 1]) {
    // (each side in two, the cross's arm between them)
    for (const [from, to] of crossed ? [[0, cross - half], [cross + half, high]] : [[0, high]]) {
      splay(node, mats, [side * wide, from], [side * slit, from], [0, to - from]);
    }
    if (crossed) for (const by of [-1, 1]) splay(node, mats, [side * wide, cross + by * half], [side * wide, cross + by * 0.026], [-side * (wide - slit), 0]);
    // (its jambs, long and short in turn, each a stone in the wall)
    for (let k = 0; k < 4; k++) {
      const [foot, step] = [k * (high / 4), high / 4 - 0.008];
      const long = k % 2 ? arm + 0.09 : arm;
      fine(board(node, long, step, proud * 2, side * (wide + long / 2), foot, 0, mats.trim, { ease: 0.008, texel: TEXEL }));
    }
  }
  // (its hood, two stones leaned together, and its sill)
  for (const side of [-1, 1]) {
    const stone = framed(node, side * (wide + arm) * 0.5, high + 0.075, 0);
    stone.rotation.z = -side * 0.3;
    fine(board(stone, wide + arm + 0.05, 0.12, proud * 2 + 0.07, 0, -0.02, 0, mats.trim, { ease: 0.014, texel: TEXEL }));
  }
  fine(board(node, (wide + arm) * 2 + 0.04, 0.1, proud * 2 + 0.07, 0, -0.108, 0, mats.trim, { ease: 0.018, texel: TEXEL }));
}

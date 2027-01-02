// The path is both the pen's target and the ink on the page. Only the
// prefix already traced by the nib is drawn, including during a conversation.
import { Vec3, type Mesh, type Node } from '../../engine/api/index.ts';
import { clamp, smooth } from '../../util';
import { keepApart } from '../rooms';
import { swell } from './bound';
import { Laid } from './eased';
import { add } from './kit';
import type { CastleMats } from './mats';

// The two working books share a small sloping book hand. Coordinates are
// (across, down), baseline 8. Each new stroke starts with the pen lifted.
type Glyph = readonly (readonly number[])[];
const letters: Record<string, Glyph> = {
  '.': [[1,7.2, 1,8]],
  0: [[2,0, 4,0, 5,2, 5,6, 4,8, 2,8, 1,6, 1,2, 2,0]],
  1: [[0,2, 2,0, 2,8], [0,8, 4,8]],
  2: [[0,2, 1,0, 4,0, 5,2, 4,4, 0,8, 5,8]],
  3: [[0,1, 2,0, 4,0, 5,2, 4,4, 2,4, 4,4, 5,6, 4,8, 1,8, 0,7]],
  4: [[4,8, 4,0, 0,5, 6,5]],
  5: [[5,0, 1,0, 0,4, 3,3, 5,4, 5,7, 4,8, 1,8, 0,7]],
  6: [[5,1, 4,0, 2,0, 0,3, 0,7, 1,8, 4,8, 5,6, 4,4, 1,4, 0,6]],
  7: [[0,0, 5,0, 1,8]],
  8: [[2,4, 0,2, 1,0, 4,0, 5,2, 3,4, 0,6, 1,8, 4,8, 5,6, 2,4]],
  9: [[5,3, 4,0, 1,0, 0,2, 1,4, 4,4, 5,2, 5,6, 3,8, 0,8]],
  B: [[0,8, 0,0, 4,0, 6,2, 4,4, 0,4, 4,4, 6,6, 4,8, 0,8]],
  F: [[0,8, 0,0, 6,0], [0,4, 5,4]],
  G: [[7,2, 6,0, 3,0, 1,2, 0,5, 1,7, 3,8, 6,7, 6,5, 4,5, 7,5]],
  I: [[0,0, 4,0], [2,0, 2,8], [0,8, 4,8]],
  N: [[0,8, 0,0, 6,8, 6,0]],
  O: [[4,0, 2,0, 0,2, 0,6, 2,8, 4,8, 6,6, 6,2, 4,0]],
  R: [[0,8, 0,0, 4,0, 6,2, 4,4, 0,4], [2,4, 6,8]],
  S: [[6,1, 4,0, 1,0, 0,2, 1,3, 5,5, 6,6, 5,8, 1,8, 0,7]],
  W: [[0,0, 2,8, 5,2, 7,8, 9,0]],
  a: [[5,4, 4,3, 2,3, 0,5, 0,7, 1,8, 3,8, 5,5, 5,3, 5,8, 6,8]],
  b: [[0,0, 0,8, 0,5, 2,3, 4,3, 5,4, 5,6, 3,8, 1,8, 0,7]],
  c: [[5,4, 4,3, 2,3, 0,5, 0,7, 1,8, 3,8, 5,7]],
  d: [[5,4, 4,3, 2,3, 0,5, 0,7, 1,8, 3,8, 5,6, 5,0, 5,8, 6,8]],
  e: [[0,6, 4,5, 5,4, 4,3, 2,3, 0,5, 0,7, 1,8, 3,8, 5,7]],
  f: [[0,10, 2,1, 3,0, 5,0], [0,3, 4,3]],
  g: [[5,4, 4,3, 2,3, 0,5, 0,7, 2,8, 4,7, 5,5, 5,3, 5,10, 3,11, 1,10]],
  h: [[0,0, 0,8, 0,5, 2,3, 4,3, 5,4, 5,8, 6,8]],
  i: [[0,3, 0,8, 1,8], [0,0, 0,0.6]],
  k: [[0,0, 0,8], [5,3, 0,6, 2,5, 5,8]],
  l: [[0,0, 0,7, 1,8, 2,8]],
  m: [[0,3, 0,8, 0,5, 2,3, 4,4, 4,8, 4,5, 6,3, 8,4, 8,8, 9,8]],
  n: [[0,3, 0,8, 0,5, 2,3, 4,3, 5,4, 5,8, 6,8]],
  o: [[3,3, 1,4, 0,6, 1,8, 3,8, 5,6, 5,4, 3,3]],
  r: [[0,3, 0,8, 0,5, 2,3, 4,3]],
  s: [[5,4, 4,3, 1,3, 0,4, 1,5, 4,6, 5,7, 4,8, 1,8, 0,7]],
  t: [[2,1, 2,7, 3,8, 5,7], [0,3, 4,3]],
  u: [[0,3, 0,7, 1,8, 3,8, 5,6, 5,3, 5,8, 6,8]],
  w: [[0,3, 1,8, 4,4, 6,8, 8,3]],
};

// Match the seven flat facets of openBook rather than drawing through
// their chord at a high spot in the curve.
function page(x: number): number {
  const k = Math.floor(7 * x);
  return swell(k / 7) + (swell((k + 1) / 7) - swell(k / 7)) * (7 * x - k);
}

const up = new Vec3(0, 1, 0);
const ease = (t: number) => smooth(clamp(t, 0, 1));
export interface Mark { x: number; z: number; lift: number; count: number }

/** Lay down tapered strokes in order, one short segment per millimetre.
 * Travel between strokes uses the same samples without adding triangles. */
export function row(text: string, width: number, down: number, marks: Mark[], laid: Laid, flat = false, left = width * 0.22): void {
  const path: { x: number; z: number; start: boolean }[] = [];
  let cursor = 0;
  for (const letter of text) {
    if (letter === ' ') { cursor += 3; continue; }
    let end = cursor;
    for (const stroke of letters[letter]) {
      for (let k = 0; k < stroke.length; k += 2) {
        const x = cursor + stroke[k], z = stroke[k + 1];
        path.push({ x: x + (8 - z) * 0.16, z, start: !k });
        end = Math.max(end, x);
      }
    }
    cursor = end + 1.9;
  }
  let count = marks.at(-1)?.count ?? 0;
  const unit = width * 0.52 / cursor;
  const tip = new Vec3();
  const corner = (x: number, z: number) =>
    laid.corner(tip.set(x, flat ? 0 : page(x / width) - swell(0), z), up, 0, 0);
  let lastX = 0, lastZ = 0;
  for (const p of path) {
    const x = left + p.x * unit, z = down + (p.z - 7) * 0.0021;
    const dx = x - lastX, dz = z - lastZ, length = Math.hypot(dx, dz);
    if (!lastX) marks.push({ x, z, lift: 0, count });
    else if (length > 0) {
      const steps = Math.ceil(length / 0.001);
      // The nib leaves a heavier downstroke. Overlap the ends at the
      // joints so the hairlines don't break at a tight change of direction.
      const radius = 0.00072 + 0.00055 * Math.abs(dz / length);
      const a = radius * dz / length, b = -radius * dx / length;
      const ox = dx / length * 0.0004, oz = dz / length * 0.0004;
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        const px = lastX + u * dx, pz = lastZ + u * dz;
        if (!p.start) {
          const ax = px - dx / steps - ox, az = pz - dz / steps - oz;
          laid.quad(corner(ax + a, az + b), corner(px + a + ox, pz + b + oz),
            corner(px - a + ox, pz - b + oz), corner(ax - a, az - b), up);
          count += 6;
        }
        marks.push({ x: px, z: pz, lift: p.start ? 0.0018 * Math.sin(Math.PI * u) : 0, count });
      }
    }
    lastX = x;
    lastZ = z;
  }
}

export class LedgerInk {
  private readonly marks: Mark[] = [];
  private readonly second: number;
  private readonly ink: Mesh;
  private readonly heights: Float32Array;

  constructor(room: Node, mats: CastleMats, private readonly spine: Vec3, private readonly width: number,
    lines: readonly [string, string]) {
    const laid = new Laid();
    row(lines[0], width, 0.083, this.marks, laid);
    this.second = this.marks.length;
    row(lines[1], width, 0.109, this.marks, laid);
    // Each group of six vertices is one stroke in writing order. Keep the
    // ink non-indexed so RoomLadder cannot swap in a simplified index and
    // discard the live draw range while the reader approaches the desk.
    const ink = this.ink = add(room, laid.geometry().toNonIndexed(), mats.dark);
    ink.name = 'ledger ink';
    const { position } = ink.geometry.attributes;
    this.heights = Float32Array.from({ length: position.count }, (_, i) => position.getY(i));
    ink.position.copy(spine).y += swell(0) + 0.00065;
    ink.visible = ink.castShadow = false;
    ink.geometry.setDrawRange(0, 0);
    keepApart(ink);
    if (import.meta.env.DEV) ink.userData.lines = lines;
  }

  /** Start only once the pen has left the well. Cross the gutter end of
   * the two lines with the nib clear of the page. */
  write(nib: Vec3, u: number): void {
    const { marks, ink, second, spine, width } = this;
    const back = ease((u - 0.42) / 0.16);
    const index = u <= 0.42 ? Math.round(clamp((u - 0.09) / 0.33, 0, 1) * (second - 1))
      : second + Math.round(clamp((u - 0.58) / 0.35, 0, 1) * (marks.length - second - 1));
    const mark = marks[index];
    let { x, z, lift } = mark;
    if (back > 0 && back < 1) {
      const last = marks[second - 1];
      x += (last.x - x) * (1 - back);
      z += (last.z - z) * (1 - back);
      lift = Math.sin(Math.PI * back) * 0.039;
    }
    lift += 0.029 * (1 - ease(u / 0.088) + ease((u - 0.93) / 0.07));
    nib.set(spine.x + x, spine.y + page(x / width) + lift, spine.z + z);
    ink.visible = mark.count > 0;
    ink.geometry.setDrawRange(0, mark.count);
  }

  /** Follow the right leaf through the turn. Its reverse is unmarked. */
  turn(share: number): void {
    const { ink } = this;
    if (share >= 0.5 && share < 1) {
      ink.visible = false;
      return;
    }
    ink.position.y = this.spine.y + (share === 1 ? swell(0) : 0.008) + 0.00065;
    ink.rotation.z = Math.PI * share;
    ink.visible = share < 0.5 && ink.geometry.drawRange.count > 0;
    if (share === 1) {
      ink.geometry.setDrawRange(0, 0);
      ink.rotation.z = 0;
    }
    const { position } = ink.geometry.attributes;
    const bend = Math.cos(ink.rotation.z);
    for (let i = 0; i < position.count; i++) {
      position.setY(i, bend * this.heights[i]);
    }
    position.needsUpdate = true;
  }
}

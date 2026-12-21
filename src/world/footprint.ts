// What a prop laid along a length keeps off and offers, read from what's drawn of it (#1634's pilot: facts, and what
// follows from them). Its circles (what stops a body, a foe's path and a shot), their height and the seat along its
// top all follow from its drawn extent and where it's laid. Nothing about it is typed twice. A bench made longer, a
// log thicker, a shaft laid at another scale: its circles and seat follow, and no circle can be left short of an end
// or leave a gap between two.
import { Box3, Vec3, type Geometry, type Node } from '../engine/api/index.ts';
import type { Obstacle, PropMark } from '../types';
import type { OutlineTarget } from '../ui/overlay/outline';
import type { Seat } from './seatKit';

/** Where a prop is laid: its place, its turn about y (rad, as `rotation.y`), its foot's height and its scale. */
export interface Laid {
  x: number;
  z: number;
  yaw: number;
  y?: number;
  scale?: readonly [number, number, number];
}

/** How a prop is sat on: how far off its line the hips sit, and how much of each end isn't sat on (m). */
export interface SatOn {
  sit: number;
  ends: number;
  /** the way a body sat on it faces, where only one side is sat on (`Seat.faces`), in its own frame */
  faces?: { x: number; z: number };
}

/** How far past its half-width a circle may reach (1.25): the circles are then 1.5 half-widths apart at most. */
export const OVERREACH = 1.25;

/** The box round these geometries as drawn, at `scale`. */
export function extentOf(geometries: readonly Geometry[], scale: Laid['scale'] = [1, 1, 1]): Box3 {
  const box = new Box3();
  for (const geometry of geometries) {
    geometry.computeBoundingBox();
    if (geometry.boundingBox) box.union(geometry.boundingBox);
  }
  box.min.set(box.min.x * scale[0], box.min.y * scale[1], box.min.z * scale[2]);
  box.max.set(box.max.x * scale[0], box.max.y * scale[1], box.max.z * scale[2]);
  return box;
}

/** A box's long axis, its length and half-width, and its middle, in the prop's own frame. */
interface Span {
  alongX: boolean;
  length: number;
  half: number;
  middle: Vec3;
}

function spanOf(box: Box3): Span {
  const size = box.getSize(new Vec3());
  const alongX = size.x >= size.z;
  const length = alongX ? size.x : size.z;
  const half = (alongX ? size.z : size.x) / 2;
  return { alongX, length, half, middle: box.getCenter(new Vec3()) };
}

/** A point `t` along the span from its middle, in the world, as the prop is laid. */
function laidAt(span: Span, t: number, at: Laid): { x: number; z: number } {
  const lx = span.middle.x + (span.alongX ? t : 0);
  const lz = span.middle.z + (span.alongX ? 0 : t);
  const cos = Math.cos(at.yaw);
  const sin = Math.sin(at.yaw);
  return { x: at.x + lx * cos + lz * sin, z: at.z - lx * sin + lz * cos };
}

/**
 * The circles covering a prop's footprint: as few as cover it whole, evenly along its length, each round its share
 * of the length and its whole width (an odd count where it's marked, the mark on the middle one, drawn along it).
 */
export function circlesOver(extent: Box3, at: Laid, mark?: PropMark['shape']): Obstacle[] {
  const span = spanOf(extent);
  const reach = 2 * span.half * Math.sqrt(OVERREACH * OVERREACH - 1);
  let count = Math.max(1, Math.ceil(span.length / reach));
  if (mark && count % 2 === 0) count++;
  const share = span.length / count;
  const r = Math.hypot(span.half, share / 2);
  const h = extent.max.y + (at.y ?? 0);
  const middle = (count - 1) / 2;
  return Array.from({ length: count }, (_, i) => {
    const circle: Obstacle = { ...laidAt(span, (i - middle) * share, at), r, h };
    if (mark) circle.mark = i === middle ? { shape: mark, along: -at.yaw } : { shape: 'part' };
    return circle;
  });
}

/** The seat along a prop's top: its line the span's middle, all but `ends` of each end. */
export function seatOver(extent: Box3, at: Laid, how: SatOn, circles: Obstacle[], meshes: Node[],
  outline: OutlineTarget[] = meshes.map((root) => ({ root }))): Seat {
  const span = spanOf(extent);
  const half = Math.max(0, span.length / 2 - how.ends);
  const a = laidAt(span, -half, at);
  const b = laidAt(span, half, at);
  const seat: Seat = { ax: a.x, az: a.z, bx: b.x, bz: b.z, sit: how.sit, circles, meshes, outline };
  if (how.faces) {
    const cos = Math.cos(at.yaw);
    const sin = Math.sin(at.yaw);
    seat.faces = { x: how.faces.x * cos + how.faces.z * sin, z: -how.faces.x * sin + how.faces.z * cos };
  }
  return seat;
}

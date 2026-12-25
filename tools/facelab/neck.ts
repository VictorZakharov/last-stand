// Facelab: a hero's neck at rest against a man's. ANSUR II (4,082 men): the neck's girth just below the Adam's apple
// 397.6 mm, at its base 434.6, the head's 574.4; so along its length a neck keeps about 0.69 of the head's girth and
// flares to 0.76 only at its base, over the trapezius (the mage's narrowed upwards from the collar to 0.6 under the
// skull: a cone). Slices across the neck's own axis every 5 mm (neckSlices.ts), rays from outside onto the skin (the
// head's, its ears' and the neck's; clothes only cover it): each slice's girth as a share of the head's, and how much
// of it the clothes cover. And the seam where the head's own skin takes over from the neck's (neckSeam.ts). Run in
// the page by bodyMeasures.mjs.
import { Mesh, Vec3 } from '../../src/engine/api/index.ts';
import type { Model } from '../../src/types';
import { HEAD_MM } from '../../src/entities/models/head';
import { countOf, sumOf, toNearest } from './figures';
import { faceOf } from './meshes';
import { angleOf, girthOf, NeckSlicer, RAYS, type Slice } from './neckSlices';
import { type NeckSeam, readSeam, sectorOf } from './neckSeam';

/** A neck's shape; its girths are shares of the head's. */
export interface NeckShape {
  /** the head's girth (mm): its widest slice of skin from the eyes up */
  head: number;
  /** per slice up the neck: its height above the collar at the back (mm), its girth, the share of it the clothes
   *  cover */
  rows: { y: number; girth: number; covered: number }[];
  /** just above the collar, the narrowest and its height (mm), just under the jaw; the change per 10 mm over the free
   *  neck between them (a cone narrowing upwards is negative) */
  base: number;
  min: number;
  minAt: number;
  top: number;
  taper: number;
  /** where the head's skin takes over from the neck's */
  seam: NeckSeam;
  /** the share of the rays within 40 mm of the collar's top where skin comes out through the clothes (met before them,
   *  their surface within 25 mm under it), and how many by the eighth of the way round they come from */
  through: number;
  throughBy: number[];
  /** the collar's top at the back against a man's C7 vertebra (mm; above it, positive) */
  c7: number;
}

/** a slice and its girth (mm, NaN where a ray met no skin) */
interface Row extends Slice {
  girth: number;
}

/** the head's slices, above its joint, and the neck's, from below its own joint to above the head's (m) */
const HEAD_SLICES = { from: 0.08, to: 0.22, step: 0.004 };
const NECK_SLICES = { from: -0.06, above: 0.06, step: 5 * HEAD_MM };
/** the rays from behind the neck: their angle's cosine is under this */
const BEHIND = -0.5;
/** the jaw comes in where the girth rises over the narrowest by this much */
const JAW_RISE = 1.05;
/** the slices left out of the taper: the base's flare, and the last under the jaw */
const FLARE = 3;
const UNDER_JAW = 1;
/** rows given round the free neck: this many under the collar's top, and this many over the jaw's first */
const ROWS_ROUND = 4;
/** skin come through the clothes is looked for this far from the collar's top (mm) */
const COLLAR_BAND = 40;
/** the C7 vertebra's depth below the top of a man's head (mm; ANSUR II: stature less cervicale height) */
const C7_DOWN = 239;

const mm = (metres: number): number => metres / HEAD_MM;

/** The head's girth (mm): the widest slice of the face's own skin (no ears) from the eyes up. */
function headGirth(slicer: NeckSlicer, headJoint: number): number {
  let widest = 0;
  for (let height = headJoint + HEAD_SLICES.from; height < headJoint + HEAD_SLICES.to; height += HEAD_SLICES.step) {
    widest = Math.max(widest, girthOf(slicer.at(height), (kind) => kind === 'face') || 0);
  }
  return widest;
}

/** The top of the head (the face's own skin), m up the neck's axis. */
function headTop(slicer: NeckSlicer, face: Mesh): number {
  const { position } = face.geometry.attributes;
  const vertex = new Vec3();
  let top = -Infinity;
  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i).applyMatrix4(face.matrixWorld);
    top = Math.max(top, slicer.inNeck(vertex).y);
  }
  return top;
}

/** The slices up the neck from below the collar to above the jaw. */
function neckRows(slicer: NeckSlicer, headJoint: number): Row[] {
  const rows: Row[] = [];
  for (let height = NECK_SLICES.from; height < headJoint + NECK_SLICES.above; height += NECK_SLICES.step) {
    const slice = slicer.at(height);
    rows.push({ ...slice, girth: girthOf(slice) });
  }
  return rows;
}

/** The slices that bound the free neck (their places in the rows). */
interface FreeNeck {
  /** the collar's top at the back: from here up every ray behind the neck is free of clothes (-1: none is) */
  collar: number;
  /** the first slice the clothes cover nowhere, the narrowest, and the last before the jaw comes in */
  base: number;
  narrowest: number;
  top: number;
}

/** The free neck between the collar and the jaw, null when the clothes cover it all. */
function freeNeck(rows: Row[], headJoint: number): FreeNeck | null {
  const freeBehind = (row: Row): boolean =>
    row.covered.every((covered, ray) => !covered || Math.cos(angleOf(ray)) > BEHIND);
  const collar = rows.findIndex((_, i) => rows.slice(i).every(freeBehind));
  const base = rows.findIndex((row, i) =>
    i >= collar && row.covered.every((covered) => !covered) && Number.isFinite(row.girth));
  if (base < 0) return null;
  let narrowest = base;
  for (let i = base; i < rows.length && rows[i].height < headJoint; i++) {
    if (rows[i].girth < rows[narrowest].girth) narrowest = i;
  }
  let top = narrowest;
  while (top + 1 < rows.length && rows[top + 1].girth < rows[narrowest].girth * JAW_RISE) top++;
  return { collar, base, narrowest, top };
}

/** How the girth changes up the free neck above the base's flare (mm a mm): least squares. */
function taperOf(rows: Row[], { base, top }: FreeNeck): number {
  const from = Math.min(top, base + FLARE);
  const to = Math.max(base + FLARE + 1, top - UNDER_JAW);
  const free = rows.slice(from, to).filter((row) => Number.isFinite(row.girth));
  const height = sumOf(free, (row) => mm(row.height)) / free.length;
  const girth = sumOf(free, (row) => row.girth) / free.length;
  const together = sumOf(free, (row) => (mm(row.height) - height) * (row.girth - girth));
  return together / Math.max(1e-9, sumOf(free, (row) => (mm(row.height) - height) ** 2));
}

/** Where skin comes out through the clothes round the collar's top: the share of the rays, and how many a sector. */
function comeThrough(rows: Row[], collarTop: number): { through: number; throughBy: number[] } {
  const band = rows.filter((row) => Math.abs(row.height - collarTop) < COLLAR_BAND * HEAD_MM);
  const throughBy = [0, 0, 0, 0, 0, 0, 0, 0];
  for (const row of band) {
    row.through.forEach((through, ray) => {
      if (through) throughBy[sectorOf(ray)]++;
    });
  }
  const rays = sumOf(throughBy, (count) => count);
  return { through: toNearest(rays / Math.max(1, band.length * RAYS), 1000), throughBy };
}

/** The neck of `model` as it's posed and dressed now, null when he has no face or the clothes cover all of it. */
export function measureNeck(model: Model): NeckShape | null {
  model.root.updateMatrixWorld(true);
  const face = faceOf(model.root);
  if (!face) return null;
  const slicer = new NeckSlicer(model, face);
  const headJoint = slicer.inNeck(model.joints!.head.getWorldPosition(new Vec3())).y;
  const head = headGirth(slicer, headJoint);
  const rows = neckRows(slicer, headJoint);
  const free = freeNeck(rows, headJoint);
  if (!free) return null;
  const collarTop = rows[Math.max(0, free.collar)].height;
  const aboveCollar = (height: number): number => Math.round(mm(height - collarTop));
  const share = (girth: number): number => toNearest(girth / head, 1000);
  return {
    head: Math.round(head),
    rows: rows.slice(Math.max(0, free.collar - ROWS_ROUND), free.top + ROWS_ROUND).map((row) => ({
      y: aboveCollar(row.height),
      girth: share(row.girth),
      covered: toNearest(countOf(row.covered, Boolean) / RAYS, 100),
    })),
    base: share(rows[free.base].girth),
    min: share(rows[free.narrowest].girth),
    minAt: aboveCollar(rows[free.narrowest].height),
    top: share(rows[free.top].girth),
    taper: toNearest(taperOf(rows, free) * 10 / head, 10000),
    seam: readSeam(face, { slices: rows, from: free.base, headJoint, aboveCollar }),
    c7: Math.round(mm(collarTop - headTop(slicer, face)) + C7_DOWN),
    ...comeThrough(rows, collarTop),
  };
}

// Facelab's comparison, the appearance's frame: ours brought down to the reference's own resolution (a small face in
// a full-body shot: finer detail than it has would only mislead) and warped feature by feature onto its landmarks,
// both zoomed 4x (so the morph's triangles don't step), in CIELAB; the eye frame the regions are placed in; and the
// regions themselves. Only a window round the head is zoomed (eye distances each way of the eyes: everything measured
// lies inside it), never the whole reference: a full-body shot zoomed 4x whole was 25 million pixels a picture.

import { triangulate } from '../delaunay';
import { joinPath, readPicture } from '../files';
import { affineFromTriangles, type Affine, mapScale, type Point } from '../geometry';
import { circleMask, type Mask, polygonMask } from '../mask';
import { mean } from '../numeric';
import { crop, Picture, toLab } from '../picture';
import { constant, REPLICATE, rescale, type Sampling, warpAffine, warpBackward } from '../resample';
import { type Box, type Comparison, eyeCentre, GROUPS, OVAL } from './context';

/** how far the reference is zoomed for the morph */
export const ZM = 4;
// the window's reach from the eyes' midpoint, eye distances (the hair's top is looked for 2.5 above, its ends 2.6
// below)
const WINDOW_REACH = 3.2;

/** The appearance's frame: the window's pictures at 4x and the reference's eye frame in them. */
export interface AppearanceFrame {
  /** the window's top left corner in the reference's pixels */
  origin: Point;
  /** the reference's window, zoomed */
  ref4: Picture;
  /** ours at the reference's resolution, zoomed (not warped onto its landmarks) */
  ours4: Picture;
  /** ours warped feature by feature onto the reference's landmarks */
  morphed: Picture;
  labR: Picture;
  labO: Picture;
  /** ours4 in CIELAB */
  labU: Picture;
  /** our hair pass at the reference's resolution (not zoomed) */
  hairSmall: Picture;
  /** the landmarks in the zoomed window's pixels: the reference's and ours aligned */
  LR4: Point[];
  LO4: Point[];
  /** the morph's triangles over the reference's landmarks */
  triangles: Array<[number, number, number]>;
  /** our pictures onto the reference: ours shrunk by `shrink` first, then this map */
  shrink: number;
  shrunkMap: Affine;
  /** the eye frame: its origin (the eyes' midpoint) and axes (to his left, and down), in the zoomed pixels */
  centre: Point;
  ex: Point;
  ey: Point;
  /** the reference's chin below the eye line, eye distances */
  chinV: number;
  /** a point u eye distances to his left and v below the eye line, in the zoomed pixels */
  at: (u: number, v: number) => Point;
  /** an eye distance in the zoomed pixels */
  unit: number;
}

/** the window round the head in the reference's pixels */
function headWindow(c: Comparison): Box {
  const middle: Point = [(c.LR[468][0] + c.LR[473][0]) / 2, (c.LR[468][1] + c.LR[473][1]) / 2];
  const reach = WINDOW_REACH * c.iod;
  return [
    Math.max(0, Math.floor(middle[0] - reach)),
    Math.max(0, Math.floor(middle[1] - reach)),
    Math.min(c.reference.width, Math.ceil(middle[0] + reach)),
    Math.min(c.reference.height, Math.ceil(middle[1] + reach)),
  ];
}

/** one of our pictures at the reference's resolution, in the window (shrunk, then aligned) */
export function oursInWindow(
  frame: Pick<AppearanceFrame, 'shrink' | 'shrunkMap'>, picture: Picture, size: [number, number], sampling: Sampling,
  border = REPLICATE,
): Picture {
  const small = rescale(picture, frame.shrink, sampling);
  return warpAffine(small, frame.shrunkMap, size[0], size[1], sampling === 'area' ? 'linear' : sampling, border);
}

/** a picture zoomed 4x, bicubic */
export const up = (picture: Picture): Picture => rescale(picture, ZM, 'cubic');

/**
 * Our picture warped triangle by triangle from our landmarks (`from`) onto the reference's (`to`), bilinear, each
 * triangle's pixels (its corners rounded) filled from its own affine map, the picture's edge mirrored.
 */
export function morph(
  picture: Picture, from: Point[], to: Point[], triangles: Array<[number, number, number]>,
): Picture {
  const out = picture.clone();
  for (const triangle of triangles) {
    const source = triangle.map((k) => from[k]);
    const target = triangle.map((k) => to[k]);
    const back = affineFromTriangles(target, source);
    const xs = target.map((p) => p[0]);
    const ys = target.map((p) => p[1]);
    const x0 = Math.max(0, Math.floor(Math.min(...xs)));
    const y0 = Math.max(0, Math.floor(Math.min(...ys)));
    const x1 = Math.min(out.width, Math.floor(Math.max(...xs)) + 1);
    const y1 = Math.min(out.height, Math.floor(Math.max(...ys)) + 1);
    if (x1 <= x0 || y1 <= y0) continue;
    const local = polygonMask(x1 - x0, y1 - y0, target.map(([x, y]) => [x - x0, y - y0] as Point));
    // (the patch's pixels, its corner at x0, y0, back to our picture's)
    const fromPatch: Affine = [back[0], back[1], back[0] * x0 + back[1] * y0 + back[2],
      back[3], back[4], back[3] * x0 + back[4] * y0 + back[5]];
    const patch = warpBackward(picture, fromPatch, x1 - x0, y1 - y0, 'linear', { kind: 'reflect' });
    for (let y = 0; y < local.height; y++) {
      for (let x = 0; x < local.width; x++) {
        if (!local.data[y * local.width + x]) continue;
        for (let ch = 0; ch < out.channels; ch++) out.set(x0 + x, y0 + y, ch, patch.at(x, y, ch));
      }
    }
  }
  return out;
}

/** The appearance's frame built: the window, ours shrunk and aligned into it, the morph, CIELAB. */
export function appearanceFrame(c: Comparison): AppearanceFrame {
  const window = headWindow(c);
  const origin: Point = [window[0], window[1]];
  const size: [number, number] = [window[2] - window[0], window[3] - window[1]];
  const shrink = mapScale(c.map);
  // (ours shrunk to the reference's scale, then turned and shifted onto it and into the window)
  const map = c.map;
  const shrunkMap: Affine = [map[0] / shrink, map[1] / shrink, map[2] - origin[0],
    map[3] / shrink, map[4] / shrink, map[5] - origin[1]];
  const placing = { shrink, shrunkMap };
  const oursSmall = oursInWindow(placing, c.ours, size, 'area');
  const hairSmall = oursInWindow(placing, c.hair, size, 'area', constant([0]));
  const ref4 = up(crop(c.reference, window[0], window[1], window[2], window[3]));
  const ours4 = up(oursSmall);
  const LR4 = c.LR.map(([x, y]) => [(x - origin[0]) * ZM, (y - origin[1]) * ZM] as Point);
  const LO4 = c.LOa.map(([x, y]) => [(x - origin[0]) * ZM, (y - origin[1]) * ZM] as Point);
  // (interior landmarks only: the detector's jaw points on ours are the ones it misreads under a beard; the chin is the
  // model's own)
  const keep = c.LR.map((_, i) => i).filter((i) => !GROUPS.jaw.includes(i) || i === 152);
  const triangles = triangulate(keep.map((i) => LR4[i])).map((t) => t.map((k) => keep[k]) as [number, number, number]);
  const morphed = morph(ours4, LO4, LR4, triangles);
  const unit = c.iod * ZM;
  const right = eyeCentre(LR4, 'r');
  const leftEye = eyeCentre(LR4, 'l');
  const centre: Point = [(right[0] + leftEye[0]) / 2, (right[1] + leftEye[1]) / 2];
  const ex: Point = [(leftEye[0] - right[0]) / unit, (leftEye[1] - right[1]) / unit];
  const ey: Point = [-ex[1], ex[0]];
  const at = (u: number, v: number): Point => [centre[0] + (u * ex[0] + v * ey[0]) * unit,
    centre[1] + (u * ex[1] + v * ey[1]) * unit];
  const chin = LR4[152];
  const chinV = ((chin[0] - centre[0]) * ey[0] + (chin[1] - centre[1]) * ey[1]) / unit;
  return {
    origin, ref4, ours4, morphed, labR: toLab(ref4), labO: toLab(morphed), labU: toLab(ours4), hairSmall, LR4, LO4,
    triangles, shrink, shrunkMap, centre, ex, ey, chinV, at, unit,
  };
}

/** One of our other pictures (the clay, the parts) through the same window and morph, or null if it wasn't taken. */
export async function oursThroughFrame(
  c: Comparison, frame: AppearanceFrame, name: string, sampling: Sampling,
): Promise<Picture | null> {
  const picture = await readPicture(joinPath(c.out, name));
  if (!picture) return null;
  const size: [number, number] = [frame.ref4.width / ZM, frame.ref4.height / ZM];
  const border = sampling === 'nearest' ? constant([0, 0, 0]) : REPLICATE;
  return up(oursInWindow(frame, picture, size, sampling, border));
}

/** A box of the reference (its pixels) as a box of the zoomed window. */
export function windowBox(frame: AppearanceFrame, box: Box): Box {
  return [(box[0] - frame.origin[0]) * ZM, (box[1] - frame.origin[1]) * ZM,
    (box[2] - frame.origin[0]) * ZM, (box[3] - frame.origin[1]) * ZM];
}

/** a zoomed window's crop by a box of it (clamped at its top left, as the Python's slices) */
export function cropWindow(picture: Picture, box: Box): Picture {
  return crop(picture, Math.max(0, box[0]), Math.max(0, box[1]), box[2], box[3]);
}

/** the mean distance from a landmark to the next four (an iris's radius: its centre and its rim) */
function irisRadius(L: Point[], centreIndex: number): number {
  const [cx, cy] = L[centreIndex];
  return mean([1, 2, 3, 4].map((k) => Math.hypot(L[centreIndex + k][0] - cx, L[centreIndex + k][1] - cy)));
}

/** His right eye's outline, round from its outer corner. */
export const EYE_R = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7];
/** His left eye's outline, round from its outer corner. */
export const EYE_L = [263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249];
const LOW_R = [33, 7, 163, 144, 145, 153, 154, 155, 133];
const LOW_L = [263, 249, 390, 373, 374, 380, 381, 382, 362];
const LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];

/** The regions the appearance is measured in, on the reference's landmarks in the zoomed window. */
export function regions(frame: AppearanceFrame): Record<string, Mask> {
  const { LR4, at, ey, ex, unit, chinV } = frame;
  const { width, height } = frame.ref4;
  const poly = (points: Point[]) => polygonMask(width, height, points);
  const circle = (centre: Point, radius: number) => circleMask(width, height, centre, radius);
  const pick = (indices: number[]) => indices.map((i) => LR4[i]);
  const band = (indices: number[], down: number) => {
    const shiftedRow = indices.map((i) => [LR4[i][0] + ey[0] * down * unit, LR4[i][1] + ey[1] * down * unit] as Point);
    return [...pick(indices), ...shiftedRow.reverse()];
  };
  const irisR = irisRadius(LR4, 468);
  const irisL = irisRadius(LR4, 473);
  const mix = (a: Point, wa: number, b: Point, wb: number): Point => [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb];
  const middle = (a: Point, b: Point): Point => mix(a, 0.5, b, 0.5);
  const sideways = (p: Point, u: number): Point => [p[0] + ex[0] * u * unit, p[1] + ex[1] * u * unit];
  return {
    forehead: poly([at(-0.35, -0.85), at(0.35, -0.85), at(0.35, -0.55), at(-0.35, -0.55)]),
    'brow R': poly(pick([70, 63, 105, 66, 107, 55, 65, 52, 53, 46])),
    'brow L': poly(pick([300, 293, 334, 296, 336, 285, 295, 282, 283, 276])),
    'iris R': circle(LR4[468], irisR * 0.85),
    'iris L': circle(LR4[473], irisL * 0.85),
    // (the iris's own colour, between the pupil and its rim: an iris can read black with the region's mean right)
    'iris ring R': circle(LR4[468], irisR * 0.85).without(circle(LR4[468], irisR * 0.45)),
    'iris ring L': circle(LR4[473], irisL * 0.85).without(circle(LR4[473], irisL * 0.45)),
    'sclera R': poly(pick(EYE_R)).without(circle(LR4[468], irisR * 1.1)),
    'sclera L': poly(pick(EYE_L)).without(circle(LR4[473], irisL * 1.1)),
    'under eye R': poly(band(LOW_R, 0.14)),
    'under eye L': poly(band(LOW_L, 0.14)),
    // (the lid between the eye and the brow: shaded under a heavy brow, bright on a flat-lit face)
    'upper lid R': poly(pick([33, 246, 161, 160, 159, 158, 157, 173, 133, 55, 65, 52, 53, 46])),
    'upper lid L': poly(pick([263, 466, 388, 387, 386, 385, 384, 398, 362, 285, 295, 282, 283, 276])),
    'cheekbone R': circle(LR4[50], 0.1 * unit),
    'cheekbone L': circle(LR4[280], 0.1 * unit),
    'lower cheek R': circle(middle(LR4[50], LR4[136]), 0.09 * unit),
    'lower cheek L': circle(middle(LR4[280], LR4[365]), 0.09 * unit),
    'nose bridge': circle(LR4[197], 0.06 * unit),
    'nose tip': circle(LR4[4], 0.07 * unit),
    moustache: poly(pick([61, 40, 37, 0, 267, 270, 291, 327, 2, 98])),
    lips: poly(pick(LIPS)),
    chin: poly(pick([91, 181, 84, 17, 314, 405, 321, 400, 377, 152, 148, 176])),
    'jaw R': circle(mix(LR4[136], 0.7, LR4[61], 0.3), 0.08 * unit),
    'jaw L': circle(mix(LR4[365], 0.7, LR4[291], 0.3), 0.08 * unit),
    // (the ears, just outside the face's outline at the tragus: how much they stand out, pale, from the hair round
    // them)
    'ear R': circle(sideways(LR4[234], -0.12), 0.07 * unit),
    'ear L': circle(sideways(LR4[454], 0.12), 0.07 * unit),
    neck: poly([at(-0.22, chinV + 0.12), at(0.22, chinV + 0.12), at(0.22, chinV + 0.35), at(-0.22, chinV + 0.35)]),
  };
}

/** The face's oval of the reference's landmarks, filled in the zoomed window. */
export function ovalMask(frame: AppearanceFrame): Mask {
  return polygonMask(frame.ref4.width, frame.ref4.height, OVAL.map((i) => frame.LR4[i]));
}


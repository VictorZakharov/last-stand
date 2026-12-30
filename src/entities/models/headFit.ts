// What a hero's helm, hat, hood and circlet are shaped round: his head as so many millimetres each way from inside it, one
// for each class. Plain numbers, read off the heads the headwear was first fitted to: his own head is grown
// (person/heroHead.ts), long after his gear is built, and all three of a class's looks wear the same helm.
import type { HeroModel } from './person/who';
import { clamp, lerp } from '../../util.ts';

/** how many ways round from his face to the back of his head, both sides alike, and up from under his jaw to his crown */
const ROUND = 16, UP = 18;
const LOWEST = -0.75, HIGHEST = Math.PI / 2;
/** the height the first of `middle` is at and how far apart they are (mm, his chin at 0) */
const BRIDGE = 100, APART = 10;

interface Fit {
  /** how far his skin is (mm), a row for each way up */
  far: readonly number[];
  /** how far forward it is down the middle of his face, from the bridge of his nose up (mm) */
  middle: readonly number[];
  /** the box round his head and throat (mm) */
  box: { lo: readonly [number, number, number]; hi: readonly [number, number, number] };
}
const FITS: Readonly<Record<HeroModel, Fit>> = {
  warrior: {
    far: [
      110, 106, 97, 88, 83, 79, 78, 78, 81, 85, 87, 94, 102, 111, 119, 125, 127,
      103, 100, 92, 84, 79, 76, 75, 75, 78, 83, 81, 84, 92, 100, 107, 113, 114,
      97, 94, 89, 82, 77, 74, 72, 72, 73, 77, 75, 76, 83, 91, 99, 104, 106,
      95, 91, 86, 80, 75, 72, 70, 70, 71, 71, 69, 70, 76, 84, 92, 97, 100,
      89, 87, 82, 77, 74, 71, 69, 69, 70, 69, 66, 69, 75, 83, 91, 97, 99,
      105, 84, 81, 78, 75, 73, 71, 70, 70, 68, 67, 71, 78, 87, 95, 101, 103,
      103, 83, 82, 80, 79, 76, 73, 71, 70, 69, 70, 75, 83, 91, 98, 103, 105,
      98, 85, 80, 81, 82, 78, 75, 73, 73, 73, 77, 83, 90, 98, 105, 111, 113,
      104, 101, 100, 97, 87, 82, 79, 78, 78, 80, 84, 89, 96, 104, 111, 116, 118,
      104, 103, 101, 97, 91, 87, 84, 83, 83, 85, 89, 94, 101, 108, 115, 119, 121,
      107, 107, 105, 100, 95, 92, 89, 88, 88, 90, 94, 99, 105, 112, 118, 122, 124,
      108, 108, 107, 103, 100, 96, 94, 93, 93, 95, 98, 103, 109, 115, 120, 124, 125,
      106, 106, 105, 103, 101, 100, 98, 98, 98, 100, 103, 107, 112, 117, 121, 124, 125,
      104, 104, 104, 104, 104, 103, 103, 103, 103, 105, 107, 110, 114, 118, 121, 124, 124,
      105, 105, 105, 105, 105, 105, 105, 105, 106, 108, 110, 113, 116, 118, 121, 122, 123,
      108, 108, 108, 108, 108, 108, 108, 109, 110, 111, 113, 114, 116, 118, 120, 121, 121,
      110, 110, 110, 110, 111, 111, 111, 112, 112, 113, 114, 115, 117, 118, 118, 119, 119,
      113, 113, 113, 113, 113, 113, 113, 114, 114, 115, 115, 116, 116, 116, 117, 117, 117,
      115, 115, 115, 115, 115, 115, 115, 115, 115, 115, 115, 115, 115, 115, 115, 115, 115,
    ],
    middle: [114.5, 110, 104.5, 104.5, 105, 101.5, 98, 96, 88.5, 77.5],
    box: { lo: [-76, -68, -108], hi: [76, 228, 122] },
  },
  mage: {
    far: [
      105, 101, 92, 82, 76, 72, 70, 70, 73, 77, 84, 92, 100, 110, 118, 124, 126,
      104, 100, 90, 81, 74, 69, 67, 66, 67, 71, 75, 82, 90, 99, 106, 111, 113,
      95, 93, 87, 79, 73, 68, 64, 62, 63, 66, 69, 73, 81, 90, 97, 103, 104,
      92, 89, 84, 77, 71, 66, 63, 61, 61, 62, 64, 68, 75, 83, 91, 97, 99,
      92, 88, 81, 75, 69, 65, 62, 60, 61, 62, 63, 68, 75, 83, 91, 97, 99,
      105, 84, 80, 76, 71, 68, 65, 63, 63, 64, 65, 70, 78, 87, 96, 102, 104,
      99, 83, 81, 78, 75, 72, 69, 67, 67, 68, 71, 77, 86, 96, 106, 114, 117,
      95, 84, 81, 80, 80, 76, 73, 71, 72, 74, 79, 86, 95, 105, 115, 123, 126,
      104, 101, 99, 95, 85, 80, 76, 75, 77, 80, 85, 91, 99, 107, 116, 122, 125,
      99, 98, 97, 93, 88, 84, 81, 80, 82, 84, 89, 95, 101, 109, 116, 121, 123,
      102, 102, 101, 97, 93, 88, 86, 85, 87, 89, 94, 99, 105, 112, 118, 122, 124,
      107, 107, 105, 102, 97, 94, 91, 91, 92, 95, 98, 103, 109, 115, 120, 124, 125,
      112, 111, 109, 106, 102, 99, 97, 96, 97, 100, 103, 107, 112, 117, 121, 124, 125,
      111, 111, 109, 107, 105, 103, 102, 102, 103, 105, 108, 111, 114, 118, 121, 123, 124,
      110, 110, 110, 109, 108, 107, 106, 106, 108, 109, 112, 114, 116, 119, 121, 122, 123,
      109, 109, 109, 108, 108, 108, 108, 109, 110, 111, 113, 115, 116, 118, 120, 121, 121,
      110, 110, 110, 110, 110, 110, 111, 111, 112, 113, 114, 115, 117, 118, 118, 119, 119,
      113, 113, 113, 113, 113, 113, 113, 114, 114, 115, 115, 116, 116, 116, 117, 117, 117,
      115, 115, 115, 115, 115, 115, 115, 115, 115, 115, 115, 115, 115, 115, 115, 115, 115,
    ],
    middle: [110, 105, 102, 107, 105.5, 96, 93, 91, 88.5, 85],
    box: { lo: [-76, -68, -116], hi: [76, 228, 119] },
  },
  ranger: {
    far: [
      115, 109, 100, 91, 86, 83, 83, 86, 89, 91, 96, 102, 107, 111, 114, 116, 116,
      108, 104, 96, 88, 82, 78, 76, 78, 81, 82, 85, 91, 96, 100, 103, 104, 105,
      96, 93, 91, 85, 80, 75, 73, 72, 74, 75, 76, 81, 86, 91, 95, 97, 98,
      92, 91, 87, 81, 78, 74, 71, 70, 71, 71, 71, 76, 82, 88, 93, 97, 98,
      90, 92, 84, 79, 77, 74, 70, 70, 68, 67, 70, 75, 81, 88, 94, 99, 101,
      102, 86, 84, 81, 78, 75, 72, 72, 69, 68, 69, 73, 81, 89, 97, 102, 105,
      98, 82, 83, 82, 79, 76, 74, 75, 70, 70, 71, 76, 84, 93, 101, 106, 109,
      94, 88, 81, 82, 83, 78, 75, 74, 73, 75, 78, 84, 92, 101, 109, 116, 118,
      101, 99, 98, 95, 85, 80, 77, 76, 77, 80, 84, 91, 98, 107, 115, 121, 123,
      102, 101, 99, 94, 88, 84, 81, 81, 82, 85, 89, 96, 103, 111, 118, 124, 126,
      106, 106, 103, 98, 92, 88, 86, 86, 87, 89, 94, 100, 107, 114, 121, 126, 128,
      108, 108, 107, 103, 98, 94, 92, 91, 92, 95, 99, 104, 111, 117, 123, 127, 129,
      106, 105, 104, 102, 100, 98, 97, 96, 97, 100, 103, 108, 113, 119, 124, 127, 128,
      102, 102, 102, 102, 101, 101, 101, 101, 102, 105, 107, 111, 115, 120, 123, 126, 127,
      102, 102, 102, 102, 102, 102, 103, 104, 105, 107, 110, 113, 117, 120, 122, 124, 125,
      105, 105, 105, 105, 106, 106, 107, 108, 109, 110, 112, 115, 117, 119, 121, 122, 122,
      108, 108, 108, 108, 109, 109, 110, 111, 112, 113, 114, 115, 117, 118, 119, 119, 120,
      111, 111, 111, 111, 112, 112, 112, 113, 113, 114, 114, 115, 116, 116, 117, 117, 117,
      114, 114, 114, 114, 114, 114, 114, 114, 114, 114, 114, 114, 114, 114, 114, 114, 114,
    ],
    middle: [109, 104.5, 101.5, 103.5, 102, 99, 96.5, 95.5, 88.5, 75],
    box: { lo: [-76, -68, -112], hi: [76, 228, 117] },
  },
};

type Point = [x: number, y: number, z: number];
const ramp = (from: number, to: number, at: number): number => {
  const share = clamp((at - from) / (to - from), 0, 1);
  return share * share * (3 - 2 * share);
};
/** The curve through `b` and `c`, `share` of the way from one to the other, their neighbours `a` and `d`. */
const through = (a: number, b: number, c: number, d: number, share: number): number =>
  b + 0.5 * share * (c - a + share * (2 * a - 5 * b + 4 * c - d + share * (3 * (b - c) + d - a)));

/** The point (mm, his face's frame) `lift` off the head of class `model` towards `round` it (0 his face, more his left)
 *  and `up`. What looks down starts low behind his nose, what looks up at the height of his eyes and further back. */
export function pointOff(model: HeroModel, round: number, up: number, lift: number): Point {
  const { far } = FITS[model];
  const at = (side: number, row: number): number => {
    const across = Math.abs(side) > ROUND ? 2 * ROUND - Math.abs(side) : Math.abs(side);
    return far[clamp(row, 0, UP) * (ROUND + 1) + across];
  };
  const side = Math.abs(Math.atan2(Math.sin(round), Math.cos(round))) / Math.PI * ROUND;
  const row = (clamp(up, LOWEST, HIGHEST) - LOWEST) / (HIGHEST - LOWEST) * UP;
  const i = Math.min(ROUND - 1, Math.floor(side)), j = Math.min(UP - 1, Math.floor(row));
  const along = (k: number): number => through(at(i - 1, k), at(i, k), at(i + 1, k), at(i + 2, k), side - i);
  const reach = lift + through(along(j - 1), along(j), along(j + 1), along(j + 2), row - j);
  const higher = ramp(-0.3, 0.4, up), level = Math.cos(up) * reach;
  return [Math.sin(round) * level, lerp(82, 112, higher) + Math.sin(up) * reach, lerp(18, 5, higher) + Math.cos(round) * level];
}

/** How far forward his skin is down the middle of his face at height `y` (mm). */
export function middleAt(model: HeroModel, y: number): number {
  const { middle } = FITS[model], at = clamp((y - BRIDGE) / APART, 0, middle.length - 1);
  const from = Math.min(middle.length - 2, Math.floor(at));
  return lerp(middle[from], middle[from + 1], at - from);
}

/** The box round his head and throat (mm). */
export const boxOf = (model: HeroModel): Fit['box'] => FITS[model].box;

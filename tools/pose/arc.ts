// Whether a heavy weapon keeps to one arc once it flies, read off a cut's steps as drawn: its head's way against the one
// plane it swings in. A Greataxe's plane was tilted as it flew, and its head turned to another way in mid air (from the
// owner: "should not change trajectory in mid flight, cause its heavy right?"), while its speed and its wind-up read as
// they should. Numbers alone, so it runs with no page (test/arc.test.ts).
import type { CutStep } from './power.ts';

type Triple = readonly [number, number, number];

/** How a cut's head flew. */
export interface Arc {
  /** how far its way turned out of the plane it swung in, from one side to the other (degrees) */
  bent: number;
  /** the beats it turned the furthest to either side at */
  between: readonly [number, number];
  /** the plane's tilt: 0 a level cut, 90 one straight down (degrees) */
  tilt: number;
}

/** the head flies while it goes at this share of its fastest or more */
const FLIES = 0.35;
/** the blow is its last fast stretch from here (beat): the way up to the wind-up is no part of its flight */
const SWINGS_FROM = 0.4;
/** ...and past this it is spent, and he draws it up for the next */
const SPENT_BY = 1.5;
/** a blow from overhead (its plane steeper than this, degrees) ends where it lands, by this beat */
const STEEP = 55;
const DOWN_BY = 1.12;
const DEGREES = 180 / Math.PI;
/** the most a heavy head's way may turn out of its plane (degrees) */
export const MOST_BENT = 20;

const less = (a: Triple, b: Triple): Triple => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Triple, b: Triple): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Triple, b: Triple): Triple => [
  a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Triple): Triple => {
  const long = Math.max(1e-9, Math.hypot(...a));
  return [a[0] / long, a[1] / long, a[2] / long];
};

/** The part of a cut its head flies through: from where it gathers speed into the blow till it has slowed after it. */
function flight(steps: readonly CutStep[], until = SPENT_BY): { points: Triple[]; beats: number[] } {
  const place = (step: CutStep): Triple => step.world ?? step.head;
  const speeds = steps.map((step, k) => (k ? Math.hypot(...less(place(step), place(steps[k - 1]))) : 0));
  const swung = steps.map(({ beat }) => beat >= SWINGS_FROM && beat <= until);
  const fastest = Math.max(...speeds.filter((_, k) => swung[k]));
  const fast = steps.flatMap((_, k) => (swung[k] && speeds[k] >= FLIES * fastest ? [k] : []));
  const part = steps.slice(Math.max(0, fast[0] - 1), fast[fast.length - 1] + 1);
  return { points: part.map(place), beats: part.map(({ beat }) => beat) };
}

/** A cut's flight read. None if it's too short to have a plane. */
export function arcOf(steps: readonly CutStep[], until?: number): Arc | undefined {
  if (!steps.some(({ beat }) => beat >= 1)) return undefined;
  const { points, beats } = flight(steps, until);
  if (points.length < 4) return undefined;
  const middle = [0, 1, 2].map((axis) => points.reduce((sum, at) => sum + at[axis], 0) / points.length);
  const centre = middle as unknown as Triple;
  const area = [0, 0, 0];
  for (let k = 1; k < points.length; k++) {
    const swept = cross(less(points[k - 1], centre), less(points[k], centre));
    for (let axis = 0; axis < 3; axis++) area[axis] += swept[axis];
  }
  const plane = unit(area as unknown as Triple);
  const tilt = Math.acos(Math.min(1, Math.abs(plane[1]))) * DEGREES;
  if (until === undefined && tilt > STEEP) return arcOf(steps, DOWN_BY);
  const longest = Math.max(...points.slice(1).map((at, k) => Math.hypot(...less(at, points[k]))));
  const out = points.slice(1).map((at, k) => {
    const way = less(at, points[k]);
    // (checked in the foe, or slowing to its end, it isn't flying)
    if (Math.hypot(...way) / longest < FLIES) return 0;
    return Math.asin(Math.max(-1, Math.min(1, dot(unit(way), plane)))) * DEGREES;
  });
  const [least, most] = [Math.min(...out), Math.max(...out)];
  return {
    bent: most - least,
    between: [beats[out.indexOf(least) + 1], beats[out.indexOf(most) + 1]],
    tilt,
  };
}

/** What is wrong with a flight that reads so. */
export function arcFault({ bent, between }: Arc): string | null {
  if (bent <= MOST_BENT) return null;
  const [from, to] = [Math.min(...between), Math.max(...between)];
  return `its head changes its way in flight (${bent.toFixed(0)} degrees out of its arc, `
    + `beats ${from.toFixed(2)} to ${to.toFixed(2)})`;
}

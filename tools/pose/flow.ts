// How a piece of gear moves in his hand, read moment by moment: whether it jerks, and whether it's waved about on its
// way instead of going there. A still picture shows neither, and an arm solved right at each key says nothing of them.

export type Way = readonly [number, number, number];

/** A piece at a moment (s): its grip (m), the way it points, and how it's kept: in his `hand`, or a place's name. */
export interface Sample {
  t: number;
  grip: Way;
  points: Way;
  where: string;
  /** borne by him alone, neither standing nor lying on anything */
  borne?: boolean;
  /** taken, and still on its way from where it was to his hand */
  coming?: boolean;
}

/** What a stretch in his hand reads as: how far round it went past what it had to (degrees), and its hardest jerk
 *  (metres a second, a second, at its far end) and when. */
export interface Flow {
  from: number;
  to: number;
  waved: number;
  jerk: number;
  at: number;
}

const DEGREES = 180 / Math.PI;
/** how far from the grip its far end is read (m) */
const FAR = 0.6;
/** the moments a speed is read between (steps each way) */
const APART = 3;

const angle = (a: Way, b: Way): number => (
  Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * DEGREES
);

/** Each stretch of `samples` (evenly apart) between two changes of where the piece is, read. */
export function flowsOf(samples: readonly Sample[]): Flow[] {
  const flows: Flow[] = [];
  for (let first = 0; first < samples.length;) {
    let last = first;
    while (last + 1 < samples.length && samples[last + 1].where === samples[first].where) last++;
    if (samples[first].where === 'hand' && last - first > APART * 2) flows.push(flowOf(samples, first, last));
    first = last + 1;
  }
  return flows;
}

function flowOf(samples: readonly Sample[], first: number, last: number): Flow {
  // (coming off his back it turns as it did going there, which isn't waving it)
  const come = samples.findIndex(({ coming }, k) => k >= first && !coming);
  const held = come < 0 ? last : Math.min(come, last);
  let round = 0;
  for (let k = held; k < last; k++) round += angle(samples[k].points, samples[k + 1].points);
  let jerk = 0;
  let at = samples[first].t;
  // (over the letting go and the taking too: a jerk is as often there as in his hand)
  for (let k = Math.max(APART, first); k <= Math.min(last, samples.length - 1 - APART); k++) {
    const pulled = pullAt(samples, k);
    if (pulled > jerk) [jerk, at] = [pulled, samples[k].t];
  }
  const waved = round - angle(samples[held].points, samples[last].points);
  return { from: samples[first].t, to: samples[last].t, waved, jerk, at };
}

/** how slow a piece is that has all but stopped, as a share of how fast it went before and after; and how fast is moving (m/s) */
const STOPPED = 0.5;
const MOVING = 0.35;

/** The moments a piece borne in the air stops on its way and goes on again (s): a heavy one let down in a few moves,
 *  each eased to a stop, looks robotic. */
export function stopsOf(samples: readonly Sample[]): number[] {
  const stops: number[] = [];
  const speeds = samples.map((_, k) => (k ? speedAt(samples, k) : 0));
  let peak = 0;
  let slowest = { at: 0, speed: Infinity };
  samples.forEach(({ t, borne }, k) => {
    if (!borne) {
      [peak, slowest] = [0, { at: t, speed: Infinity }];
      return;
    }
    if (speeds[k] < slowest.speed) slowest = { at: t, speed: speeds[k] };
    if (peak > MOVING && speeds[k] > MOVING && slowest.speed < STOPPED * Math.min(peak, speeds[k])) {
      stops.push(slowest.at);
      peak = 0;
    }
    if (speeds[k] >= peak) [peak, slowest] = [speeds[k], { at: t, speed: speeds[k] }];
  });
  return stops;
}

/** How fast the piece's far end goes at `samples[k]` (m/s). */
function speedAt(samples: readonly Sample[], k: number): number {
  const [before, now] = [samples[k - 1], samples[k]].map(farEnd);
  return Math.hypot(...now.map((v, axis) => v - before[axis])) / (samples[k].t - samples[k - 1].t);
}

/** How hard the piece's far end is pulled at `samples[k]` (m/s²). */
function pullAt(samples: readonly Sample[], k: number): number {
  const [before, now, after] = [samples[k - APART], samples[k], samples[k + APART]].map(farEnd);
  const span = samples[k].t - samples[k - APART].t;
  return Math.hypot(...now.map((v, axis) => before[axis] + after[axis] - 2 * v)) / (span * span);
}

const farEnd = ({ grip, points }: Sample): number[] => grip.map((v, axis) => v + points[axis] * FAR);

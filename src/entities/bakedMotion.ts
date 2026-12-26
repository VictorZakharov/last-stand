// A motion posed in the pose studio, as the game plays it (`sitMotion.ts`): tracks read off the studio's own playing of
// it (`tools/pose/bake.ts`), each a list of moments and the numbers at them. Nothing here knows a hero.

/** numbers at moments: `at` in frames of a sixtieth, `values` one after another, as many at each moment as the track has */
export interface Track { at: number[]; values: number[] }

/** A piece of his gear through a motion. Each place is seven numbers, where its grip is and how it's turned. */
export interface BakedPiece {
  /** how it sits in his hand, as he stood holding it the unmoved turn */
  hand: Track;
  /** where it is on the floor he sits on or by: from the middle of where he sits, +z the way he faces, its floor 0 */
  floor?: Track;
  /** where it is in his chest's frame, or in his hips' where it goes on his belt */
  chest?: Track;
  /** hung in the hook at his hip: where that hook's ring was as it was posed (his hips' frame, m), and how far up the
   *  piece from its grip the ring had it */
  belt?: { ring: [number, number, number]; at: number };
  /** how far the floor has it and how far his chest does, his hand the rest; and how far his fist is on it (0 to 1
   *  each) */
  held: Track;
  /** it leans on what he sits on */
  leans?: boolean;
  /** the stretches of time its lowest point stands or lies on the ground (frames) */
  lands: [number, number][];
}

export interface BakedMotion {
  /** the motion's file (`tools/pose/motions`) and a sum of it: baked again when it changes */
  from: string;
  sum: string;
  /** how long it is, and from when to when he's sat with nothing left to do (frames) */
  frames: number;
  rests: [from: number, to: number];
  /** when he begins to sit and is down, begins to rise and is up (frames) */
  goes: { down: [number, number]; up: [number, number] };
  /** how many times faster he can go at each moment with no piece flung (1 or more) */
  hurry: Track;
  /** how far sat he is */
  sat: Track;
  /** his back bent, turned and leaned (degrees), and his feet and hips (`models/stance.ts`), how many steps he has
   *  taken and how far through the next */
  back?: Track;
  stance?: Track;
  /** each arm's three turns, the last his drawn hand's on his forearm; how far each fist is closed */
  arms: { L: Track; R: Track };
  fists: { L: Track; R: Track };
  /** his left hand on a two-hander too: how the weapon sits in it, and how far it's on it */
  both?: { hand: Track; on: Track };
  /** each empty hand at rest on his thigh: how the thigh sits by it, and how far it's there */
  onLegs?: { L?: { hand: Track; on: Track }; R?: { hand: Track; on: Track } };
  pieces: Partial<Record<'weapon' | 'offhand', BakedPiece>>;
}

/** `track`'s numbers at `frame`, `width` of them, into `out`: straight from one moment to the next. */
export function readTrack({ at, values }: Track, width: number, frame: number, out: number[]): number[] {
  let low = 0, high = at.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (at[middle] < frame) low = middle + 1;
    else high = middle;
  }
  const from = Math.max(0, low - 1);
  const share = low === from || frame >= at[low] ? 1 : Math.max(0, (frame - at[from]) / (at[low] - at[from]));
  for (let k = 0; k < width; k++) {
    const was = values[from * width + k];
    out[k] = was + (values[low * width + k] - was) * share;
  }
  return out;
}

/** When a two-hander is last on the ground (frames): from there on he heaves it; the moment he begins to rise with one
 *  that never is. */
export function heavedFrom({ rests, pieces }: BakedMotion): number {
  return Math.max(rests[1], ...pieces.weapon!.lands.flat());
}

/** How many times faster he goes at `frame` hurried `by` at most, a two-hander off the ground by `heaves`. */
export function hurriedAt(motion: BakedMotion, frame: number, by: number, heaves: number): number {
  const most = motion.both && frame > heavedFrom(motion) ? Math.min(by, heaves) : by;
  return Math.min(most, readTrack(motion.hurry, 1, frame, [])[0]);
}

/** The track through `rows` (one a frame, none where it says nothing) with as few moments as keep every frame within
 *  `least` of it, each number by its own. */
export function trackOf(rows: readonly (readonly number[] | null)[], least: readonly number[]): Track {
  const known = rows.flatMap((row, frame) => (row ? [frame] : []));
  if (!known.length) return { at: [], values: [] };
  const keep = new Set([known[0], known[known.length - 1]]);
  const parts = [[0, known.length - 1]];
  while (parts.length) {
    const [first, last] = parts.pop()!;
    const from = rows[known[first]]!, to = rows[known[last]]!;
    let worst = 1, where = -1;
    for (let k = first + 1; k < last; k++) {
      const share = (known[k] - known[first]) / (known[last] - known[first]);
      const row = rows[known[k]]!;
      for (let i = 0; i < row.length; i++) {
        const off = Math.abs(row[i] - from[i] - (to[i] - from[i]) * share) / least[i];
        if (off > worst) [worst, where] = [off, k];
      }
    }
    if (where < 0) continue;
    keep.add(known[where]);
    parts.push([first, where], [where, last]);
  }
  const at = [...keep].sort((a, b) => a - b);
  return { at, values: at.flatMap((frame) => rows[frame]!.map((value) => Math.round(value * 1e3) / 1e3)) };
}

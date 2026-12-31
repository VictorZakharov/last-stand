// What `lab tavern` reads of the keeper's feet over a fixed set of short hops and turns, each from rest (PC Manager on
// round 5): his feet judged on the same cases every time, where his day's worst walk was whichever a change threw up.
// Each case sends him from a fixed place on the open floor (`tv.hop`), lets him settle and turn there, and reads the
// feet check (`GaitWatch`: crossed across him, too near at all, a planted one swung round in a frame) over it alone,
// named with who placed his feet at its worst (his footwork's phase or his walk, `doing().foot`).
import type { Spot } from '../../../src/data/tavern';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { FEET_ACROSS_LEAST, FEET_LEAST, FOOT_SWINGS_MOST, GaitWatch } from './keeperGait';
import { builtRoom } from './roomFrame';

/** where each case starts on the open floor before the bar (room m), facing along the room (+z) */
export const START: Spot = { x: 1.8, z: 1.2, facing: 0 };
/** a case: its name and where it takes him from the start (m ahead and to his left, and the turn, rad) */
interface Hop { name: string; ahead: number; left: number; turn: number }
/** the cases: hops straight on of three lengths, a quarter and a half turn on the spot, a hop with a quarter turn */
export const HOPS: readonly Hop[] = [
  { name: 'a hop of 0.3 m', ahead: 0.3, left: 0, turn: 0 },
  { name: 'a hop of 0.6 m', ahead: 0.6, left: 0, turn: 0 },
  { name: 'a hop of 1.0 m', ahead: 1.0, left: 0, turn: 0 },
  { name: 'a quarter turn on the spot', ahead: 0, left: 0, turn: Math.PI / 2 },
  { name: 'a half turn on the spot', ahead: 0, left: 0, turn: Math.PI },
  { name: 'a hop of 0.6 m to his left, turned', ahead: 0, left: 0.6, turn: Math.PI / 2 },
];
/** how long a hop and its settling and turn are given (frames), and how long he's seen standing after (frames) */
const HOP_IN = 600, STOOD = 30;

/** What it gives `lab tavern`. */
export interface Hops { lines: string[]; problems: string[] }

/** Steps frames the watch reads: `most` at most, until `done`. */
type Frames = (most: number, done?: () => boolean) => Promise<number>;

/** Each case from the start, its feet read alone. */
export async function keeperHops(tv: TavernKeeper, frames: Frames, forget: () => void): Promise<Hops> {
  const lines: string[] = [], problems: string[] = [];
  const keeper = tv.keeper()!, seats = builtRoom('tavern').seats;
  for (const hop of HOPS) {
    // (to the start first, unread, and stood there a moment: each case from rest)
    tv.hop(START);
    if (await frames(HOP_IN, () => tv.doing().step === 'hop wait') < 0) {
      problems.push(`hops: he never came to the start for ${hop.name} (${tv.doing().job}: ${tv.doing().step})`);
      continue;
    }
    await frames(STOOD);
    forget();
    const left = { x: Math.cos(START.facing), z: -Math.sin(START.facing) };
    const ahead = { x: Math.sin(START.facing), z: Math.cos(START.facing) };
    tv.hop({
      x: START.x + ahead.x * hop.ahead + left.x * hop.left,
      z: START.z + ahead.z * hop.ahead + left.z * hop.left,
      facing: START.facing + hop.turn,
    });
    const gait = new GaitWatch();
    const inPlace = !hop.ahead && !hop.left;
    let last = tv.doing().facing, paused = 0, longest = 0, planted = 0, waiting = 0;
    const start = last;
    let begun = false;
    const done = await frames(HOP_IN, () => {
      const d = tv.doing();
      if (d.job === 'hop' && d.step === 'walk') begun = true;
      if (inPlace && begun) {
        // Ignore the gentle start and finish. The old pivot froze a few degrees short
        // of its goal while waiting for both feet, then started turning again.
        const remaining = d.facing - (START.facing + hop.turn);
        const mid = Math.abs(Math.sin((d.facing - start) / 2)) > 0.04 && Math.abs(Math.sin(remaining / 2)) > 0.025;
        paused = mid && Math.abs(last - d.facing) < 1e-5 ? paused + 1 : 0;
        longest = Math.max(longest, paused);
        last = d.facing;
      }
      // Once a stride ends, count only uninterrupted double support with room between
      // the feet. A foot still catching up or a narrow stance needs time to square up.
      const [a, b] = keeper.legs.feet;
      const room = keeper.root.parent!;
      const delta = room.worldToLocal(a.P.clone()).sub(room.worldToLocal(b.P.clone()));
      const across = delta.x * Math.cos(d.facing) - delta.z * Math.sin(d.facing);
      const settled = d.foot === 'settling his feet' && a.state === 'plant' && b.state === 'plant' && across >= 0.14;
      planted = settled ? planted + 1 : 0;
      waiting = Math.max(waiting, planted);
      gait.read(tv, keeper, seats, `${hop.name}: ${d.step}, ${d.foot}`);
      return begun && d.step === 'hop wait';
    });
    if (done >= 0)
      await frames(STOOD, () => {
        gait.read(tv, keeper, seats, `${hop.name}: stood after, ${tv.doing().foot}`);
        return false;
      });
    const across = -gait.across.value,
      near = -gait.near.value;
    // (and how long his last pivot took: Kenneth's round 6 asked a quarter
    // turn in about 0.35 to 0.45 s, a half 0.6 to 0.7)
    const turned = hop.turn ? ` (his pivot ${tv.doing().pivoted})` : '';
    lines.push(`hops: ${hop.name} waited with both feet down for ${waiting} frame${waiting === 1 ? '' : 's'}`);
    if (waiting > 12) problems.push(`hops: waited ${waiting} frames on planted feet after ${hop.name}`);
    if (inPlace) {
      lines.push(`hops: ${hop.name} stopped mid-turn for ${longest} frames`);
      if (longest > 2) problems.push(`hops: paused mid-turn for ${longest} frames during ${hop.name}`);
    }
    lines.push(
      `hops: ${hop.name}: ${done < 0 ? 'NOT done' : `done in ${(done / 60).toFixed(1)} s`}${
        turned
      }, his feet at least ` +
        `${Number.isFinite(across) ? (across * 100).toFixed(1) : '-'} cm apart across him (${
          gait.across.at || '-'
        }) and ` +
        `${Number.isFinite(near) ? (near * 100).toFixed(1) : '-'} cm apart at all (${
          gait.near.at || '-'
        }), a planted one ` +
        `turned at most ${Math.max(0, gait.swung.value).toFixed(0)}° in a frame (${gait.swung.at || '-'})`
    );
    if (done < 0)
      problems.push(`hops: ${hop.name} never ended (${tv.doing().job}: ${tv.doing().step}, ${tv.doing().foot})`);
    if (across < FEET_ACROSS_LEAST) problems.push(`hops: his feet crossed in ${hop.name}: ${gait.across.at}`);
    if (gait.swung.value > FOOT_SWINGS_MOST) {
      problems.push(`hops: a planted foot swung round in a frame in ${hop.name}: ${gait.swung.at}`);
    }
    if (near < FEET_LEAST) problems.push(`hops: his feet struck each other in ${hop.name}: ${gait.near.at}`);
  }
  forget();
  return { lines, problems };
}

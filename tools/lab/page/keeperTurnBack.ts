// What `lab tavern` reads of the keeper turned back as he walks (Kenneth's round 9: "he stumbles on a chair" as he
// came back): sent off to the hearth from where his tasks left him, called back to the tap by a hero at the bar once
// he's walking at his pace, his way then behind him. How far he goes on along his old heading before he comes back is
// read frame by frame. Walked round in an arc at his slowest bend's pace, he looped out 0.3 m and more, and in the day
// his ankle went 5.7 cm into a stool, the broom he carried 6.6 cm into his thigh, and his hand jumped 6.2 cm a frame.
import { Vec3 } from './sceneApi.ts';
import type { Keeper } from '../../../src/entities/models/keeper';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';

/** the most he may go on along his old heading once his way's turned back (m: braked from his pace he goes on some
 *  9 cm; walked round in an arc, 21 cm and more) */
export const TURN_BACK_MOST = 0.15;
/** the least pace he's called back at (m/s), and the least way he's walked before (m: out round the bar's end into
 *  the room, where the stools are; called back sooner, he was still behind the bar, the tap a step on) */
const CALLED_AT = 0.8, WALKED_LEAST = 3;
/** the least of his way still ahead of him as he's called back (m: half a
 * metre from the hearth he finished his walk) */
const AHEAD_LEAST = 1;
/** the frames given him to finish what he's at (a mug the hero drank from is cleared, washed and shelved first), to
 *  set off at his pace, and to turn back once called */
const FREE_IN = 3000, SET_OFF_IN = 900, BACK_IN = 300;

/** What it gives `lab tavern`. */
export interface TurnedBack { lines: string[]; problems: string[] }

/** His position in the room (m) */
function inRoom(keeper: Keeper): Vec3 {
  const room = keeper.root.parent!;
  return room.worldToLocal(keeper.root.getWorldPosition(new Vec3()));
}

/** where he's set off from: behind the bar, his way to the hearth out round its end (from the small table it's under
 *  `WALKED_LEAST`, and he was called back on its last half metre or never) */
const SET_OFF_FROM = 'cask';

/** Him sent to the hearth and called back by `callBack` (a hero put at the bar, no frame stepped: the frames a stand
 *  settles in went unread, his turn among them, and read across, it was a hand jumping 14 cm) once he walks at his
 *  pace, a frame at a time by `step` (the day's, its watch reading each frame). */
export async function turnBack(step: () => Promise<void>, tv: TavernKeeper, keeper: Keeper,
  callBack: () => void): Promise<TurnedBack> {
  tv.setTask(SET_OFF_FROM);
  const setOff = () => tv.doing().job === SET_OFF_FROM && !tv.doing().walking;
  for (let f = 0; f < FREE_IN && !setOff(); f++) await step();
  tv.setTask('stoke');
  for (let f = 0; f < FREE_IN && tv.doing().job !== 'stoke'; f++) await step();
  let was: Vec3 | null = null;
  let walked = 0, walking = false;
  for (let f = 0; f < SET_OFF_IN && !walking; f++) {
    await step();
    const at = inRoom(keeper);
    if (tv.doing().step !== 'walk') continue;
    walked += was ? at.distanceTo(was) : 0;
    was = at;
    walking = tv.doing().speed > CALLED_AT && walked > WALKED_LEAST && tv.doing().wayLeft > AHEAD_LEAST;
  }
  if (!walking) {
    const doing = tv.doing();
    return {
      lines: [],
      problems: [`turn back: sent to the hearth, he never walked at his pace (${doing.job}: ${doing.step})`],
    };
  }
  const turnedAt = inRoom(keeper),
    where = `${turnedAt.x.toFixed(2)}, ${turnedAt.z.toFixed(2)}`,
    heading = tv.doing().facing,
    pace = tv.doing().speed;
  const ahead = new Vec3(Math.sin(heading), 0, Math.cos(heading));
  callBack();
  let most = 0, back = false;
  for (let f = 0; f < BACK_IN && !back; f++) {
    const on = inRoom(keeper).sub(turnedAt).dot(ahead);
    most = Math.max(most, on);
    back = on < -0.05;
    await step();
  }
  const went =
    `called back at ${where} walking at ${pace.toFixed(2)} m/s, he went on ${
      (most * 100).toFixed(0)
    } cm along his way ` +
    `before he came back (${tv.doing().job}: ${tv.doing().step})`;
  const problems: string[] = [];
  if (!back) problems.push(`turn back: called back walking, he never came back (${went})`);
  else if (most > TURN_BACK_MOST)
    problems.push(`turn back: turned back walking in a loop: ${went}, at most ${TURN_BACK_MOST * 100}`);
  return { lines: [`turn back: ${went}`], problems };
}

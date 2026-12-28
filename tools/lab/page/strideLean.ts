// How far his trunk leans as he attacks on the move, and how it sways as he runs from side to side (`lab stride`),
// hips to head. From the owner, of the Ranger strafing: "he's leaning too much", "he's not running nearly as fast to
// lean like that"; and of a run with A and D pressed in turn: "he will be leaning to each side very often, I dont think
// thats realistic". Judged sideways of the way he faces, as what he leans ahead there is his blow's (the Warrior's 16
// degrees into a cut). His blows throw him to a side as well, up to 26 degrees, so he is judged by what his run leans
// him. Pure, for its tests (test/strideLean.test.mjs).

/** A place, or a way, in the world (m). */
interface Place {
  x: number;
  y: number;
  z: number;
}

/** What is read of him on a frame: where his hips and his head are, and the way he faces (rad). */
export interface LeaningFrame {
  hips: Place;
  head: Place;
  facing: number;
  /** how far his legs lean him to a side (deg), for one whose blows throw his trunk about besides */
  byRun?: number;
}

const DEG = 180 / Math.PI;
/** attacking on the move his trunk leans this far to a side at most (deg): the Warrior strafing leans 9 to 10, his
 *  blow and all; the lean the owner turned down was 13 to 14 */
export const LEAN_MOST = 11;
/** and his run leans him to a side by this at most then (deg), where his blow is told apart: 5 at half a run's speed */
export const RUN_LEAN_MOST = 7;
/** his trunk has turned back once it is this far off the furthest it leant (deg), and a sway of under this is his
 *  stride's own */
const TURNED = 3;
const SWAYS_FROM = 8;
/** he tips from one side to the other at this pace at most (deg a second): the S by the mouse the owner approved goes
 *  at 37, the swerving he turned down at 52 to 70 */
export const SWAY_PACE = 45;
/** frames a second */
const FRAMES = 60;

/** A sway of his trunk, from the furthest it leant to one side to the furthest to the other. */
export interface Sway {
  /** how far (deg) */
  by: number;
  /** how quickly (deg a second) */
  pace: number;
  /** the frame it ends on */
  at: number;
}

/** How far the line from his hips to his head leans off upright: ahead of him, and to his left (deg). */
export function leanOf({ hips, head, facing }: LeaningFrame): { ahead: number; left: number } {
  const x = head.x - hips.x;
  const z = head.z - hips.z;
  const up = head.y - hips.y;
  return {
    ahead: Math.atan2(x * Math.sin(facing) + z * Math.cos(facing), up) * DEG,
    left: Math.atan2(x * Math.cos(facing) - z * Math.sin(facing), up) * DEG,
  };
}

/** How far he leans to a side at most in `frames`, in which of them, and in how many he is past `limit` (deg). */
export function mostAside(
  frames: readonly LeaningFrame[], limit = LEAN_MOST,
): { by: number; at: number; past: number } {
  const all = frames.map((frame) => Math.abs(leanOf(frame).left));
  const by = Math.max(...all);
  return { by, at: all.indexOf(by), past: all.filter((lean) => lean > limit).length };
}

/** His trunk's sways in `frames`, in turn. (What comes before he first leans furthest is the lean of his first turn, no
 *  sway.) */
export function swaysOf(frames: readonly LeaningFrame[]): Sway[] {
  const leans = frames.map((frame) => leanOf(frame).left);
  const furthest: number[] = [];
  let last = 0;
  let way = 0;
  leans.forEach((lean, at) => {
    const gone = lean - leans[last];
    if (gone * way > 0) {
      last = at;
    } else if (Math.abs(gone) > TURNED) {
      if (way) furthest.push(last);
      way = Math.sign(gone);
      last = at;
    }
  });
  return furthest.slice(1).map((at, index) => {
    const from = furthest[index];
    const by = Math.abs(leans[at] - leans[from]);
    return { by, pace: (by * FRAMES) / (at - from), at };
  });
}

/** The line on how his trunk sways in `frames` as he runs from side to side; and whether he tips over quicker than a
 *  body does. (His first sway is said alone: it is out of the one turn he leant into not knowing of the next.) */
export function judgeSways(what: string, frames: readonly LeaningFrame[]): { lines: string[]; faults: string[] } {
  const sways = swaysOf(frames);
  const mean = sways.reduce((sum, { by }) => sum + by, 0) / Math.max(1, sways.length);
  const said = sways.map(({ by, pace }) => `${by.toFixed(0)} at ${pace.toFixed(0)}`).join(', ');
  const quickest = sways.slice(1)
    .filter(({ by, pace }) => by > SWAYS_FROM && pace > SWAY_PACE)
    .sort((one, other) => other.pace - one.pace)[0];
  return {
    lines: [`  his trunk sways ${sways.length} times, ${mean.toFixed(1)} deg each (deg, at deg a second: ${said})`],
    faults: quickest
      ? [`${what}: his trunk swayed ${quickest.by.toFixed(1)} deg across at ${quickest.pace.toFixed(0)} a second, by `
        + `frame ${quickest.at} (${SWAY_PACE} a second at most)`]
      : [],
  };
}

/** A copy of `frames` with his head swung a hand's length to one side and the other every 18 frames: the canary, which
 *  must read as too quick. */
export function swayedOver(frames: readonly LeaningFrame[]): LeaningFrame[] {
  return frames.map(({ hips, head, facing }, at) => {
    const off = 0.2 * Math.sin((Math.PI * at) / 18);
    return {
      hips,
      facing,
      head: { x: head.x + off * Math.cos(facing), y: head.y, z: head.z - off * Math.sin(facing) },
    };
  });
}

/** The line on how far he leans in `frames`; and, attacking (`fighting`), whether it is too far to a side. */
export function judgeLean(
  what: string, frames: readonly LeaningFrame[], fighting: boolean,
): { lines: string[]; faults: string[] } {
  const { by, at, past } = mostAside(frames);
  const ahead = Math.max(...frames.map((frame) => leanOf(frame).ahead));
  const lines = [`  his trunk leans ${by.toFixed(1)} deg to a side at most (at ${at}, over ${LEAN_MOST} in ${past} `
    + `frames), ${ahead.toFixed(1)} ahead`];
  if (fighting && frames.every(({ byRun }) => byRun !== undefined)) {
    const byRun = Math.max(...frames.map((frame) => Math.abs(frame.byRun!)));
    lines.push(`  his run leans him ${byRun.toFixed(1)} deg of it at most, his blow the rest`);
    return {
      lines,
      faults: byRun > RUN_LEAN_MOST
        ? [`${what}: his run leant him ${byRun.toFixed(1)} deg to a side (${RUN_LEAN_MOST} at most attacking)`]
        : [],
    };
  }
  const faults = fighting && past
    ? [`${what}: his trunk leant ${by.toFixed(1)} deg to a side at ${at} (${LEAN_MOST} at most attacking)`]
    : [];
  return { lines, faults };
}

/** A copy of `frames` with his head a hand's length to his left of where it is: the canary, which must read as too
 *  far. */
export function leantOver(frames: readonly LeaningFrame[]): LeaningFrame[] {
  return frames.map(({ hips, head, facing, byRun }) => ({
    hips,
    facing,
    head: { x: head.x + 0.2 * Math.cos(facing), y: head.y, z: head.z - 0.2 * Math.sin(facing) },
    byRun: byRun === undefined ? undefined : byRun + Math.sign(byRun || 1) * Math.atan2(0.2, head.y - hips.y) * DEG,
  }));
}

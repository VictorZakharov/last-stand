// `lab ruinswake --film`: the waking played as a player plays it, begun by E held at the stair with motion on, and
// filmed at its real pace from the key lifted off his palm, down the stair to the lock and turned (shots 2 to 4),
// a screen every few of the clock's frames, made into an mp4 by the command's node side (`node/sceneFilm.mjs`).
// The waking follows its song's clock, the AudioContext's, which runs on the browser's time while the lab steps its
// frames (a picture's read took some of it, and 9 s of the scene filmed as 7.2): it's fed the lab's clock instead
// (`feedWake`), which moves only as frames are stepped, so the film plays at the scene's own pace. Played so, the
// camera follows each shot on its springs (`sceneCamera.ts`), which the check's shots held at their middles never
// do: the key is read on screen in every frame of a shot that follows it (`track`), clear of the frame's edge (at 32
// degrees the camera trailed the key carried down the stair, and lost it past the frame's right edge for a moment). A
// shot that shows the key without following it may have it come in from outside the frame: close on the lock, it
// flies in.
import type { Lab, Pictured, Report } from './lab';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { G } from '../../../src/state';
import * as wake from '../../../src/game/ruinsWake';
import { feedWake, SHOTS, wakeShown, wakingNow } from '../../../src/game/ruinsWake';
import { RUINS_WAKE } from '../../../src/world/trials/stairWake';

/** the film's span (s on the waking's song) and its pictures a second */
export const WAKE_FILM = { from: 4.5, to: 13.5, rate: 15 } as const;
/** the gate's stones flying home and the arch made whole (`--film --stones`) */
const STONES_FILM = { from: 15, to: 23 } as const;
/** how far from the frame's middle to its edge the key may be (a share of the way, across and up) */
const KEY_CLEAR = 0.9;
/** the clock's frames a second */
const FRAME_RATE = 60;

/** The waking's time on its song now, or null while none plays. */
const wakeTime = (): number | null => (wakingNow() ? wakeShown()?.t ?? null : null);

/** A song clock on the lab's clock (the page's `performance.now`), from the waking's time now. */
function labSong(): () => number {
  const from = wakeTime() ?? 0;
  const start = performance.now();
  return () => from + (performance.now() - start) / 1000;
}

/** Where the key is on screen now, from the frame's middle to its edge (1 at the edge), in a shot that follows it. */
function keyOnScreen(): number | null {
  const shown = wakeShown();
  const key = RUINS_WAKE.stair?.wake.key.node;
  if (!shown || !key?.visible || SHOTS[shown.shot]?.track !== 'key') return null;
  const at = key.getWorldPosition(new Vec3()).project(G.camera);
  return Math.max(Math.abs(at.x), Math.abs(at.y));
}

/** The camera's lead on the key, where the tree has it (read through the namespace: main hasn't got it). */
const keyFollow = (): { lead: number } | undefined => (wake as { KEY_FOLLOW?: { lead: number } }).KEY_FOLLOW;

/** The waking filmed, its canary the key's lead taken away: the camera trails it to the frame's edge again. */
export async function filmWake(lab: Lab, begin: () => Promise<void>, unled: boolean, stones: boolean): Promise<Report> {
  const follow = keyFollow();
  const lead = follow?.lead ?? 0;
  if (unled && follow) follow.lead = 0;
  try {
    const read = await filmed(lab, begin, stones ? STONES_FILM : WAKE_FILM);
    if (!unled) return read;
    const caught = read.problems.some((problem) => problem.startsWith('the key off'));
    const said = `canary: the key's lead taken away: ${caught ? 'caught' : 'missed'} (${read.text})`;
    return { text: said, problems: caught ? [] : ['canary missed: the key followed with no lead'], moments: [] };
  } finally {
    if (follow) follow.lead = lead;
  }
}

/** The waking begun by `begin` and filmed over `span` (s on its song): its frames as moments named `wake-<n>`. */
async function filmed(lab: Lab, begin: () => Promise<void>, span: { from: number; to: number }): Promise<Report> {
  const problems: string[] = [];
  const moments: Pictured[] = [];
  await lab.reduceMotion(false);
  await begin();
  if (wakeTime() === null) return { text: 'the waking never began', problems: ['film: E held began no waking'] };
  feedWake(labSong());
  const reachMost = Math.ceil(span.from * FRAME_RATE) + FRAME_RATE;
  await lab.until(() => (wakeTime() ?? 0) >= span.from, reachMost, 'film: the waking never reached its span');
  // (each picture taken as the song reaches its time: `lab.screen` steps a frame of its own, and a picture every
  // four frames was one every five, the film a quarter too fast)
  const offAt: string[] = [];
  let furthest = 0;
  const count = Math.floor((span.to - span.from) * WAKE_FILM.rate) + 1;
  for (let n = 0; n < count; n++) {
    const due = span.from + n / WAKE_FILM.rate;
    await lab.until(() => (wakeTime() ?? due) >= due, FRAME_RATE, 'film: the waking stood still');
    const time = wakeTime();
    if (time === null) break;
    const name = `wake-${String(n).padStart(3, '0')}`;
    const key = keyOnScreen();
    if (key !== null) furthest = Math.max(furthest, key);
    if (key !== null && key > KEY_CLEAR) offAt.push(time.toFixed(2));
    moments.push(await lab.screen(name, [`${time.toFixed(2)} s on the song`]));
  }
  feedWake(null);
  const spanSaid = `${span.from}-${span.to} s`;
  if (moments.length === 0) problems.push(`film: no frame of the waking's ${spanSaid}`);
  if (offAt.length) problems.push(`the key off the frame's middle past ${KEY_CLEAR} at ${offAt.join(', ')} s`);
  const text = `filmed ${moments.length} frames of the waking, ${spanSaid} on its song; the key at most `
    + `${furthest.toFixed(2)} of the way to the frame's edge`;
  return { text, problems, moments };
}

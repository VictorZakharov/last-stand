// The smith at his crates as the player sees him, from above with the north up the screen: how he fetches the spare one
// and sets it on its trestles, at its own pace, or his whole order run through at a few pictures a second. Whether he
// or what he carries goes through anything is read by `test/smithWay.test.mjs`; this is for the eye.
import { stageCamera } from '../../../src/core/renderer';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { stepForge } from '../../../src/game/smith';
import type { Lab, Report } from './lab';
import { canvasOf, readOpaque } from './pixels';

type Send = (name: string, index: number, jpeg: string) => Promise<void>;
interface Smith { doing: string; at: { x: number; z: number }; stands: { x: number; z: number } }

/** where the camera stands from what it looks at (m), and its lens: the game's own view from above, closer */
const ABOVE = { x: 0, y: 6.2, z: 3.9, fov: 44 };
/** what the fetching is watched round: between the stack, the trestles and the cart's tail (m, the village's) */
const CRATES = new Vec3(12.7, 0.5, -17.9);
/** where the hero looks on from: by the stack, off everybody's way */
export const LOOKS_ON: [number, number] = [10.1, -19.2];
/** the film's pictures a second, and the lab's frames to each */
const FILMED = 30;
const STEPS = 60 / FILMED;
/** the most of a film (s) */
const LONGEST = 70;
/** the whole order: how much of it goes by between two pictures (s), and the most of it (s) */
const ORDER = { every: 0.5, longest: 640 };
/** the longest the round is moved on at once (s): asked for more, it goes on by less than it's asked */
const STEP = 0.05;
/** the errands an order is made of, first to last */
const ORDER_BEGINS = 'take';
const ORDER_ENDS = 'crate';

function picture(): string {
  const canvas = canvasOf(readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight }));
  return canvas.toDataURL('image/jpeg', 0.93).split(',')[1];
}

function watch(at: Vec3): void {
  const pos = new Vec3(at.x + ABOVE.x, at.y + ABOVE.y, at.z + ABOVE.z);
  stageCamera({ pos, look: at, fov: ABOVE.fov, glide: Infinity }, true);
}

/** A frame of the game drawn and sent. */
async function shown(lab: Lab, send: Send, name: string, index: number): Promise<void> {
  lab.drawing = true;
  await lab.step(1);
  await send(name, index, picture());
  lab.drawing = false;
}

/** The spare crate fetched, from the donkey let go to him back at his work. */
export async function filmCrate(lab: Lab, smith: Smith, seek: (doing: string) => void, send: Send): Promise<Report> {
  // (each within the reach of one search)
  for (const doing of ['talk', 'goodbye', 'lead', ORDER_ENDS]) seek(doing);
  watch(CRATES);
  let frames = 0;
  for (; frames < LONGEST * FILMED && smith.doing === ORDER_ENDS; frames++) {
    await lab.step(STEPS - 1);
    await shown(lab, send, 'crate', frames);
  }
  stageCamera(null, true);
  const problems = smith.doing === ORDER_ENDS ? [`he was still at the crate after ${LONGEST} s`] : [];
  return { text: `the spare crate fetched in ${(frames / FILMED).toFixed(1)} s, ${frames} pictures`, problems };
}

/** The whole order run through, a picture each half second, the camera over him. */
export async function filmOrder(lab: Lab, smith: Smith, seek: (doing: string) => void, send: Send): Promise<Report> {
  seek(ORDER_BEGINS);
  let begun = false;
  let frames = 0;
  for (; frames < ORDER.longest / ORDER.every; frames++) {
    for (let gone = 0; gone < ORDER.every - 1e-6; gone += STEP) stepForge(STEP);
    begun ||= smith.doing === ORDER_ENDS;
    if (begun && smith.doing !== ORDER_ENDS) break;
    watch(new Vec3(smith.stands.x, 0.5, smith.stands.z));
    await shown(lab, send, 'whole', frames);
  }
  stageCamera(null, true);
  const problems = begun ? [] : [`his order wasn't done after ${ORDER.longest} s`];
  return { text: `the whole order in ${(frames * ORDER.every).toFixed(0)} s, ${frames} pictures`, problems };
}

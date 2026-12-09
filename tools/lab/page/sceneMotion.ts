// What `lab ruinswake` and `lab chamberwake` measure of a cutscene's motion (round 22, Kenneth: "the stones are
// janky... the head must look at what is happening, never away from it"):
// - its smoothness: the cutscene run on its own clock, with the song's clock stood in for by one stepped as the
//   browser steps the AudioContext's (in chunks of `CHUNK`, the frames 1/60 s apart), a flying thing's place read
//   frame after frame; its steps' second differences against its mean step (a smooth curve's are near none, the raw
//   song clock's judder half a step and more);
// - where his head looks: at each shot's middle the angle between his head's forward and the way from it to what
//   the cutscene looks at.
import type { Lab } from './lab';
import { Vec3, type Node } from './sceneApi.ts';
import { G } from '../../../src/state';

/** the AudioContext's clock's step as the browser moves it (s: its render quantum, 128 frames at 48 kHz, rounded up
 *  to a common callback's 10 ms), and the frames read */
export const CHUNK = 0.01, SMOOTH_FRAMES = 70;
/** the most a second difference may be of the mean step (a share): a smooth curve's stays far under it */
export const JUDDER_MOST = 0.25;
/** the widest a head may look off what the cutscene looks at (deg) */
export const LOOK_MOST = 40;

/** A song's clock stepped as the browser's: from `from` (s), by the lab's clock, in chunks. */
export function chunkedSong(from: number): () => number {
  const began = G.time;
  return () => from + Math.floor((G.time - began) / CHUNK) * CHUNK;
}

/** How a thing moved, frame after frame: its mean step (m) and its worst second difference over it (a share). */
export interface Smoothness { mean: number; judder: number; frames: number }

/** `thing` read for `SMOOTH_FRAMES` frames (the cutscene running on its own clock meanwhile), its smoothness. */
export async function smoothnessOf(lab: Lab, thing: () => Node): Promise<Smoothness> {
  const at: Vec3[] = [];
  for (let n = 0; n < SMOOTH_FRAMES; n++) {
    await lab.step(1);
    at.push(thing().getWorldPosition(new Vec3()));
  }
  const steps = at.slice(1).map((p, i) => p.clone().sub(at[i]));
  const mean = steps.reduce((sum, s) => sum + s.length(), 0) / steps.length;
  let worst = 0;
  for (let i = 1; i < steps.length; i++) worst = Math.max(worst, steps[i].clone().sub(steps[i - 1]).length());
  return { mean, judder: mean > 1e-6 ? worst / mean : 0, frames: steps.length };
}

export const smoothSaid = (s: Smoothness): string =>
  `mean step ${(s.mean * 100).toFixed(2)} cm a frame, worst second difference ${(s.judder * 100).toFixed(0)}% of it `
  + `over ${s.frames} frames (at most ${JUDDER_MOST * 100}%)`;

/** The angle between his head's forward and the way from it to `at` (deg), or null with no head. */
export function lookOff(at: Vec3 | null): number | null {
  const head = G.player.model.joints?.head;
  if (!head || !at) return null;
  const from = head.getWorldPosition(new Vec3()), way = at.clone().sub(from).normalize();
  const forward = head.getWorldDirection(new Vec3()).normalize();
  return (Math.acos(Math.max(-1, Math.min(1, forward.dot(way)))) * 180) / Math.PI;
}

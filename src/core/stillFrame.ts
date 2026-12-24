// A paused solo game's frame left as drawn when nothing in it changed: the world stands still under the pause menu
// (`G.paused`, never in co-op, whose world goes on), so a frame whose camera, grade, size, panels and labels are all
// as the last drawn one's would draw the same picture again. The engine's canvas keeps showing what it presented
// last, so the frame's draw is skipped: from the owner, "UI is mostly static content, how can it possibly be slow ?",
// "UI should close to 0 cost". The guide over the pause menu drew the whole village under it, 4.6 ms a frame; a frame
// whose UI alone changed is drawn over the scene the engine kept (Bulwark's `render_over`).
// A frame that left a draw out for a pipeline still compiling is drawn again till one leaves none out.
import { takeOverChanged } from '../engine/frameChanged';

/** Whether a still frame may be left as drawn, and one whose UI alone changed drawn over its kept scene (`over`);
 *  `overKeeps`, a harness's canary, leaves that one as drawn too, its change never shown (`lab guidewalk`). */
export const STILL = { on: true, over: true, overKeeps: false, profileKeeps: false };

/** For a harness (`lab ui --cost`): the frames left as drawn so far, those drawn over a kept scene, and why the last
 *  frame drawn was drawn. */
export const stillCount = { kept: 0, over: 0, why: '' };

/** whether every frame is drawn whole, still or not (`drawEveryFrame`) */
let everyFrame = false;

/** Every frame drawn whole while `on`, still or not: a profile's (`perf/profiler.ts`), which times the frame drawn
 *  again and again with a part of it switched where nothing of the frame's key changes. Taken from the pause menu, a
 *  phone's profile left its frames as drawn, nothing reached the GPU and nothing was stamped: its clock was taken to
 *  have stopped, and the parts timed by drawing and waiting read 3 ms where the GPU took 37 to 42 (AV7M-K08V, the S25
 *  in the hall). `STILL.profileKeeps` is the lab's canary, leaving them as drawn. */
export function drawEveryFrame(on: boolean): void {
  everyFrame = on && !STILL.profileKeeps;
}

/** the last drawn frame's key (`frameKey` in renderer.ts) */
let drawnKey = '';
/** whether the last drawn frame left a draw out (a pipeline compiling) */
let leftOut = true;
/** whether the next frame is drawn whatever (a picture of it wanted) */
let wanted = true;
/** whether the next frame must present to the canvas, preferring the kept scene (`over`) when paused */
let wantedOver = false;

/** The next frame drawn whatever changed (a full redraw). */
export function drawNextFrame(): void {
  wanted = true;
}

/** The next frame presented to the canvas, reusing the kept scene (`over`) when already paused (`bugReport.ts`: avoids
 *  a 17 ms full 3D redraw on Retina Mac just to capture the paused view). Falls back to `whole` when not steady. */
export function drawOverNextFrame(): void {
  wantedOver = true;
}

/** How a frame is drawn: left as the last one (`kept`), only what's over its kept scene drawn again (`over`), or
 *  drawn whole. */
export type FrameDrawn = 'kept' | 'over' | 'whole';

/**
 * How this frame is drawn: left as the last one drawn where the game is `paused`, nothing over the world changed and
 * its `key` is the last drawn one's; with something over the world changed and the rest so, only that drawn again
 * over the scene the engine kept (Bulwark's `render_over`: drawn whole, every page of the guide drew the village
 * under it again, 2 to 3.5 ms of a frame). Asked once a frame, after the panels and labels have sent what changed.
 */
export function frameStill(key: string, paused: boolean): FrameDrawn {
  const over = takeOverChanged();
  const needOver = wantedOver;
  wantedOver = false;
  const steady = STILL.on && !everyFrame && paused && !wanted && !leftOut && key === drawnKey;
  if (steady && !over && !needOver) {
    stillCount.kept++;
    return 'kept';
  }
  if (steady && STILL.over) {
    if (STILL.overKeeps && !needOver) return 'kept';
    stillCount.over++;
    stillCount.why = `drawn over the kept scene: ${over || 'a picture of it wanted'}`;
    return 'over';
  }
  stillCount.why = drawnWhy(paused, over, key);
  wanted = false;
  drawnKey = key;
  return 'whole';
}

/** Why a frame is drawn, the first reason. */
function drawnWhy(paused: boolean, over: string, key: string): string {
  if (!STILL.on) return 'every frame drawn';
  if (!paused) return 'the game goes on';
  if (wanted) return 'a picture of it wanted';
  if (leftOut) return 'the last one left a draw out';
  if (over) return `over the world: ${over}`;
  return key === drawnKey ? '' : `its key changed (${keyChange(drawnKey, key)})`;
}

/** Where two keys first differ, said in a few characters round it. */
function keyChange(was: string, now: string): string {
  let at = 0;
  while (at < was.length && was[at] === now[at]) at++;
  return `at ${at}: ${was.slice(Math.max(0, at - 20), at + 20)} -> ${now.slice(Math.max(0, at - 20), at + 20)}`;
}

/** The frame drawn, `whole` whether no draw of it was left out. */
export function frameDrawn(whole: boolean): void {
  leftOut = !whole;
}

// The village at the browser's pace. Give back the page's frame callbacks and the GPU fence that can skip one.
import { qualityLevel, qualitySetting } from '../../../src/core/quality';
import { RUST } from '../../../src/engine';
import { TUNE } from '../../../src/engine/globals';
import { G } from '../../../src/state';
import { timingRange } from './rustSamples';

/** Measure the most that culling road scenery could save. Leave the crossing live. */
export async function compareBackdrop(): Promise<string[]> {
  const road = G.arena.roomOf('wagon').group;
  const level = qualityLevel();
  const pieces = road.children.filter(node => node.visible);
  if (qualitySetting() === 'auto' || !road.visible || !road.userData.roadBackdrop || !pieces.length)
    throw Error('Use a fixed --boot level and a village with the adjoining road visible');
  const first = await villagePace();
  let without: string;
  try {
    for (const piece of pieces) piece.visible = false;
    without = await villagePace();
    if (pieces.some(node => node.visible) || qualityLevel() !== level)
      throw Error('Road visibility or quality changed during measurement');
  } finally {
    for (const piece of pieces) piece.visible = true;
  }
  return ['  with road' + first, '  without road' + without, '  restored' + await villagePace()];
}

/** Compare pass combinations and repeat the original as a check on drift. */
export async function compareDepths(): Promise<string[]> {
  if (qualitySetting() === 'auto') throw Error('Use a fixed --boot level for a pass comparison');
  const { depthFirst, solidsUncut, firstInScene, fieldsFirst, skinnedFirst } = TUNE;
  const initial = { depthFirst, solidsUncut, firstInScene, fieldsFirst, skinnedFirst };
  const lines: string[] = [];
  const level = qualityLevel();
  try {
    const comparisons = [
      {}, { firstInScene: 1 - firstInScene }, { fieldsFirst: 1 - fieldsFirst },
      { skinnedFirst: 1 - skinnedFirst }, { solidsUncut: 1 - solidsUncut },
      { depthFirst: 1 - depthFirst, solidsUncut: 1 - solidsUncut }, { depthFirst: 1 - depthFirst }, {},
    ];
    for (const changes of comparisons) {
      Object.assign(TUNE, initial, changes);
      const pace = await villagePace();
      if (qualityLevel() !== level || RUST.pipelines.depthRefused || RUST.pipelines.compiling > 0)
        throw Error('An unsettled renderer cannot compare opaque passes');
      lines.push('  ' + JSON.stringify({ ...initial, ...changes }) + pace);
    }
  } finally {
    Object.assign(TUNE, initial);
  }
  return lines;
}

/** Count main scene frames the engine drew, excluding browser refreshes the game's GPU fence let go. */
export async function villagePace(): Promise<string> {
  const bridge = RUST.bridge;
  if (!bridge || !window.__holdFrameFence) throw new Error('rust --realtime needs the engine and frame fence');
  const clock = window.__labClock;
  const draw = bridge.draw;
  const times: number[] = [];
  const levels = new Set<string>();
  const start = clock.realNow();
  // Leave the first three seconds out, including the jump from the lab clock and any work the picture queued.
  const from = start + 3000;
  let last = -1;
  try {
    bridge.draw = function (...args) {
      const result = draw.apply(this, args);
      if (args[0] === G.scene && clock.t !== last) {
        last = clock.t;
        const now = clock.realNow();
        if (now >= from) {
          times.push(now);
          levels.add(qualityLevel());
        }
      }
      return result;
    };
    window.__holdFrameFence(false);
    clock.mode = 'real';
    for (const callback of clock.queue.splice(0)) requestAnimationFrame(callback);
    while (clock.realNow() < from + 5000) await clock.realFrame();
  } finally {
    bridge.draw = draw;
    clock.mode = 'manual';
    window.__holdFrameFence(true);
    // Browser callbacks already scheduled will rejoin the manual queue on the next refresh.
    await clock.realFrame();
  }
  if (times.length < 2 || G.paused) throw new Error('rust --realtime: the active village did not draw');
  const intervals = times.slice(1).map((time, index) => time - times[index]);
  const seconds = (times[times.length - 1] - times[0]) / 1000;
  return `  live scene: ${(intervals.length / seconds).toFixed(1)} FPS (${intervals.length} intervals in `
    + `${seconds.toFixed(2)} s, ${timingRange(intervals)}, ${qualitySetting()} at ${[...levels].join(' then ')})`;
}

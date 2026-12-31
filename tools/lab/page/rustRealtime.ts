// The village at the browser's pace. Give back the page's frame callbacks and the GPU fence that can skip one.
import { qualityLevel, qualitySetting } from '../../../src/core/quality';
import { RUST } from '../../../src/engine';
import { TUNE } from '../../../src/engine/globals';
import type { Node } from '../../../src/engine/api/index.ts';
import { G } from '../../../src/state';
import { timingRange } from './rustSamples';

/** Measure the most that culling road scenery could save. Leave the crossing live. */
export async function compareBackdrop(census = false): Promise<string[]> {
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
  const rows = ['  with road' + first, '  without road' + without];
  if (census) {
    const village = G.arena.groupOf('village');
    const groups: [string, Node[]][] = [
      ['dais', G.scene.children.filter(node => node !== G.player.obj && node.name.startsWith('hero '))],
      ['smith', village.children.filter(node => /^(donkey|donkey cart|swords and men|forge)$/.test(node.name))],
      ['square', village.children.filter(node => /^(Alys|Edwin|Fountain neighbour )/.test(node.name))],
      ['meadow', [G.arena.village.meadow]],
    ];
    for (const [name, nodes] of groups) {
      if (!nodes.some(node => node.visible)) continue;
      rows.push('  without ' + name + await villagePace(nodes));
    }
  }
  rows.push('  restored' + await villagePace());
  return rows;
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
export async function villagePace(omit: Node[] = []): Promise<string> {
  const bridge = RUST.bridge;
  if (!bridge || !window.__holdFrameFence) throw new Error('rust --realtime needs the engine and frame fence');
  const clock = window.__labClock;
  const draw = bridge.draw;
  const times: number[] = [];
  let triangles = 0, draws = 0;
  const levels = new Set<string>();
  const start = clock.realNow();
  // Leave the first three seconds out, including the jump from the lab clock and any work the picture queued.
  const from = start + 3000;
  let last = -1;
  try {
    bridge.draw = function (...args) {
      const skipped = omit.length && args[0] === G.scene ? omit.filter(node => node.visible) : [];
      for (const node of skipped) node.visible = false;
      try {
        return draw.apply(this, args);
      } finally {
        for (const node of skipped) node.visible = true;
        if (args[0] === G.scene && clock.t !== last) {
          last = clock.t;
          const now = clock.realNow();
          if (now >= from) {
            times.push(now);
            triangles += bridge.stats.triangles;
            draws += bridge.stats.draws;
            levels.add(qualityLevel());
          }
        }
      }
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
    + `${seconds.toFixed(2)} s, ${timingRange(intervals)}, ${qualitySetting()} at ${[...levels].join(' then ')}, `
    + `${Math.round(draws / times.length)} draws, ${Math.round(triangles / times.length)} triangles)`;
}

// The swarm's pose bank's clips: the rows each foe kind's bank holds, in order. The engine's kept swarm is told them
// (`SwarmKept.set_clip`: 0 idle, 1 walk, n + 1 the clip a slot's action n plays) and `swarmBank.ts` bakes them.

import { clipInputs } from '../../engine/pkg/runtime/pose';
import type { AnimState } from '../../types';
import { POSE_INPUTS, writePoseInputs } from './pose/inputs';

export const IDLE_FRAMES = 8;
export const WALK_FRAMES = 12;
export const ATTACK_FRAMES = 8;
export const SLAM_FRAMES = 8;
export const THROW_FRAMES = 8;
export const DEAD_FRAMES = 6;
export const IDLE_START = 0;
export const WALK_START = IDLE_START + IDLE_FRAMES;
export const ATTACK_START = WALK_START + WALK_FRAMES;
export const SLAM_START = ATTACK_START + ATTACK_FRAMES;
export const THROW_START = SLAM_START + SLAM_FRAMES;
export const DEAD_START = THROW_START + THROW_FRAMES;
export const TOTAL_ROWS = DEAD_START + DEAD_FRAMES;

/** In the engine's order: idle, walk, then an action's: attack (1), slam (2), throw (3), dead (4). */
export const SWARM_CLIPS = [
  { start: IDLE_START, frames: IDLE_FRAMES, duration: 2.5, loop: true, kind: 'idle' },
  { start: WALK_START, frames: WALK_FRAMES, duration: 1.2, loop: true, kind: 'walk' },
  { start: ATTACK_START, frames: ATTACK_FRAMES, duration: 0.8, loop: false, kind: 'attack' },
  { start: SLAM_START, frames: SLAM_FRAMES, duration: 1.1, loop: false, kind: 'slam' },
  { start: THROW_START, frames: THROW_FRAMES, duration: 0.9, loop: false, kind: 'throw' },
  { start: DEAD_START, frames: DEAD_FRAMES, duration: 0.8, loop: false, kind: 'dead' },
] as const;

// The six clips use identical times and actions on every rig. Build once on first use.
function samples() {
  return clipInputs(SWARM_CLIPS, ({ kind, loop }, t, fraction) => {
    const walking = kind === 'walk';
    const state: AnimState = {
      t, dt: 0.05, phase: walking ? fraction * Math.PI * 2 : 0, move: walking ? 1 : 0,
      action: loop || kind === 'dead' ? null : { name: kind, t: fraction, hit: 0.5 },
      hit: 0, dead: kind === 'dead' ? fraction : -1,
    };
    const inputs = new Float64Array(POSE_INPUTS.length);
    writePoseInputs(state, inputs);
    return { state, inputs };
  });
}

let rows: ReturnType<typeof samples> | undefined;
export const swarmSamples = () => rows ??= samples();

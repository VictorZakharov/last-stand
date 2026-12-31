// The crowd's foes switched between drawn whole (a rig of their own) and a crowd copy, frame by frame: the nearest are
// featured and drawn whole, the rest copies, and a foe that changes way changes look. A foe changing way and back again
// within a few frames is a flicker (from play: "when enemies are swarming around player, it flickers lots").
import type { Enemy } from '../../../src/entities/enemy';

/** a switch back within this many frames of the last counts as a flicker */
const BACK_WITHIN = 10;

/** Readings for enemies switching between rendering modes. */
export interface Swaps {
  /** watched each frame, after the game's own */
  frame(): void;
  lines(): string[];
}

/** Whether a foe is drawn whole this frame (the game's own state, `Enemy.inSwarm`, private). */
function drawnWhole(foe: Enemy): boolean {
  return !(foe as unknown as { inSwarm: boolean }).inSwarm;
}

/** Track changes between full rigs and alternate crowd rendering. */
export function watchSwaps(foes: readonly Enemy[]): Swaps {
  const was = new Map<Enemy, boolean>();
  const lastSwitch = new Map<Enemy, number>();
  const switchesByFrame: number[] = [];
  const whole: number[] = [];
  let frame = 0;
  let back = 0;
  return {
    frame() {
      let switches = 0;
      let wholeNow = 0;
      for (const foe of foes) {
        if (!foe.alive) continue;
        const now = drawnWhole(foe);
        if (now) wholeNow++;
        const before = was.get(foe);
        was.set(foe, now);
        if (before === undefined || before === now) continue;
        switches++;
        const last = lastSwitch.get(foe);
        if (last !== undefined && frame - last <= BACK_WITHIN) back++;
        lastSwitch.set(foe, frame);
      }
      switchesByFrame.push(switches);
      whole.push(wholeNow);
      frame++;
    },
    lines() {
      const total = switchesByFrame.reduce((sum, each) => sum + each, 0);
      const sorted = whole.toSorted((a, b) => a - b);
      return [
        `drawn whole: ${
          sorted[Math.floor(sorted.length / 2)] ?? 0
        } foes in the median frame; switched between whole and ` +
          `a copy ${total} times in ${frame} frames (most ${Math.max(0, ...switchesByFrame)} in a frame), ` +
          `${back} of them back within ${BACK_WITHIN} frames`,
      ];
    },
  };
}

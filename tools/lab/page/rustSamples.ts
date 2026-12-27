// A frame may finish on the GPU several steps later. Match each timestamp to a draw in this run.
import type { FrameStats } from '../../../src/engine/bridge';
import { quantile } from './timing.ts';

interface Clock {
  gpuClock(): { frame: number };
  clockTimes(): [number, number, number][];
}

/** The lab's median and 95th percentile, in milliseconds, with missing samples kept distinct from zero. */
export function timingRange(values: number[]): string {
  if (!values.length) return 'unavailable';
  const sorted = [...values].sort((a, b) => a - b);
  return `p50 ${quantile(sorted, 0.5).toFixed(2)} ms, p95 ${quantile(sorted, 0.95).toFixed(2)} ms`;
}

/** One timed series of lab rust. Overlay-only draws inherit the previous scene's shadow counters. */
export class RustSamples {
  readonly times: number[] = [];
  private pending = new Set<number>();
  private scenes = 0;
  private lamps = 0;
  private movers = 0;

  /** Record the clock before and after a draw. An unchanged stamp means no new timed frame. */
  drew(before: number, after: number, stats: Pick<FrameStats, 'still' | 'lampFaces' | 'moverFaces'>): void {
    if (stats.still) return;
    this.scenes++;
    this.lamps += stats.lampFaces;
    this.movers += stats.moverFaces;
    if (after > 0 && after !== before) this.pending.add(after);
  }

  /** Take each result once. Ignore timestamps from warm-up, overlays and previous measurements. */
  collect(clock: Clock): void {
    for (const [frame, ms] of clock.clockTimes()) {
      if (this.pending.delete(frame) && Number.isFinite(ms) && ms > 0) this.times.push(ms);
    }
  }

  /** Allow the last draws the same thirty browser frames as the in-game profiler, without adding draws. */
  async finish(clock: Clock, next: () => Promise<void>): Promise<void> {
    for (let step = 0; step < 30 && this.pending.size; step++) {
      await next();
      clock.gpuClock();
      this.collect(clock);
    }
  }

  /** Report sample coverage so a throttled or unavailable clock is visible next to the distribution. */
  lines(): string[] {
    const gpu = timingRange(this.times);
    return [
      `  GPU shadow and scene passes: ${gpu} (${this.times.length} timestamps for ${this.scenes} scene frames)`,
      `  shadow faces redrawn in ${this.scenes} scene frames: ${this.lamps} static, ${this.movers} moving`,
    ];
  }
}

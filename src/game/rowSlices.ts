// How much of the hall's other heroes is built between two frames, by how long the frames take, and whether the
// loading screen waits for the last of them.

import { FrameSchedule, work } from '../engine/pkg/runtime/schedule.ts';
import { rustCalls } from '../engine/rustCalls.ts';

/** a slice while the hero in focus is still missing, and the least of one while the engine boots (ms) */
const LOADING_MS = 8;
/** the least of a slice once he stands: a fifth of a 144 Hz frame (ms) */
const LEAST_MS = 1.5;
/** the most of a slice behind the loading screen, whose animations run without the page, and in the open (ms) */
const COVERED_MOST_MS = 30, OPEN_MOST_MS = 6;
const COVERED_SHARE = 0.5, OPEN_SHARE = 0.2;
/** the same in the open where the player looks at an empty row he asked for: the wait matters more than its frames */
const EAGER_MOST_MS = 16, EAGER_SHARE = 0.5;
/** a page that draws a frame in less than a 144 Hz one builds the rest of the row in the open and stays smooth (ms) */
const QUICK_FRAME_MS = 1000 / 144;
/** the frames in which it can show that: the first few after the boot are slow on any page */
const TRIED_FRAMES = 8;

const web = { target: 1000 / 60, reserve: 0, preferred: Infinity, wait: 4 };
const gl = { target: 20, reserve: 11, preferred: 12, wait: 4 };

/** The game names the target and the reserve for one indivisible piece of a model.
 * Bulwark enforces the same deadline for the page and the worker. */
export class LobbyPace {
  private readonly schedule = new FrameSchedule();

  start(at: number, webgl: boolean) {
    work.start(at, (webgl ? gl : web).target);
  }

  begin(start: number, drawn: number, webgl = false): number {
    return this.schedule.begin(start, drawn, webgl ? gl : web, rustCalls()?.FrameBudget);
  }

  left(now: number): number { return this.schedule.left(now); }

  remaining(now: number, opening: boolean): number { return this.schedule.remaining(now, opening); }
}

/** Where a slice of the row is built: what's already up. */
export interface RowMoment {
  /** the hero in focus stands on his plinth */
  focused: boolean;
  /** the loading screen is still on the page */
  covered: boolean;
  /** the engine is still booting */
  booting: boolean;
}

/** The pace of a row's build. A slice is a share of the frame rather than a fixed time: 1.5 ms of a 7 ms frame is a
 *  fifth of it, but of a 40 ms frame hardly anything, and the two heroes left then took 15 s of slow frames where
 *  they take 3 s of quick ones, their silhouettes redrawn through all of it. */
export class RowPace {
  /** how long the next slice goes on (ms) */
  sliceMs = LOADING_MS;
  private readonly eager: boolean;
  private hurried = false;
  private tried = 0;
  private quick = (): void => undefined;

  /** `eager`: the row's opened from the village, no loading screen over it. */
  constructor(eager = false) {
    this.eager = eager;
  }

  /** The loading screen has nothing left to wait for but the row. Resolved, soon, only if frames turn out quick: a
   *  slice this long overruns the screen's next frame, so what's waited is what a frame costs, at any refresh rate. */
  hurry(): Promise<void> {
    this.hurried = true;
    this.tried = 0;
    return new Promise((resolve) => { this.quick = resolve; });
  }

  /** The loading screen waits no longer. */
  unhurried(): void {
    this.hurried = false;
  }

  /** A frame was waited for, `waitedMs` of it. */
  waited(waitedMs: number, { focused, covered, booting }: RowMoment): void {
    if (this.hurried && this.tried++ < TRIED_FRAMES && waitedMs < QUICK_FRAME_MS) this.quick();
    if (this.eager) this.sliceMs = Math.min(EAGER_MOST_MS, Math.max(LEAST_MS, waitedMs * EAGER_SHARE));
    else if (!focused) this.sliceMs = LOADING_MS;
    else if (covered && this.hurried) this.sliceMs = COVERED_MOST_MS;
    else if (covered) {
      this.sliceMs = Math.min(COVERED_MOST_MS, Math.max(booting ? LOADING_MS : LEAST_MS, waitedMs * COVERED_SHARE));
    } else this.sliceMs = Math.min(OPEN_MOST_MS, Math.max(LEAST_MS, waitedMs * OPEN_SHARE));
  }
}

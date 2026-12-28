// How much of the hall's other heroes is built between two frames, by how long the frames take, and whether the
// loading screen waits for the last of them.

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

/** One deadline shared by both lobby builders, after input, simulation and drawing. A refresh
 *  missed by the renderer never buys extra time for the queue. On persistently slower devices,
 *  offer a millisecond every fourth busy frame, deferring a particularly slow draw once.
 *  This also pays down an indivisible piece's debt, so the plinths can't stall indefinitely. */
export class LobbyPace {
  private budget?: import('../engine/pkg/bulwark').FrameBudget;
  private busy = 0;
  private opening = 0;
  private deadline = 0;
  private start = 0;
  private progress = false;

  begin(start: number, drawn: number, webgl = false): number {
    this.start = start;
    const calls = rustCalls();
    if (calls) {
      this.budget ??= new calls.FrameBudget();
      const share = this.budget.begin(start, drawn, webgl ? 20 : 1000 / 60,
        webgl ? 11 : 0, webgl ? 12 : Infinity, 4);
      this.progress = this.budget.forced();
      return share;
    }
    // Before Wasm has loaded the same rule keeps the first loading frames responsive.
    // A generator yields only after its next piece. On the WebGL Crypt route a single
    // warrior step took 10.7 ms on top of a 9.7 ms draw. Both queues share this reserve.
    this.deadline = start + (webgl ? 20 - 11 : 1000 / 60);
    const busy = this.deadline - drawn < 0.25;
    this.busy = busy ? this.busy + 1 : 0;
    // A forced turn on a 15 ms draw was enough to miss even for a smaller piece.
    // Prefer the next short draw, but cap the wait for devices that never see one.
    this.progress = this.busy >= 4 && (!webgl || drawn - start <= 12 || this.busy >= 8);
    if (this.progress) {
      this.busy = 0;
      this.deadline = drawn + 1;
    } else if (busy) this.deadline = drawn;
    return this.deadline - drawn;
  }

  /** Time left for priority work, after any painting for the first hit. */
  left(now: number): number {
    if (this.budget) return this.budget.left(now);
    const left = this.deadline - now;
    return left < 0.25 ? 0 : left;
  }

  /** Time left after the plinths. In the first seconds leave a fast display room to present. */
  remaining(now: number, opening: boolean): number {
    const left = this.left(now);
    if (!left) return 0;
    if (!opening || this.progress) {
      this.opening = 0;
      return left;
    }
    const fast = this.start + 1000 / 144 - 0.5 - now;
    if (fast < 0.25 && ++this.opening < 4) return 0;
    this.opening = 0;
    return Math.min(left, Math.max(0.25, fast));
  }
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

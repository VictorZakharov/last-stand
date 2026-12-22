// The fight's loading bar as it was drawn, frame by frame (ui/readyingSheet.ts): how long it was up and the longest it
// stood still, for a performance report's line (perf/recorder.ts) and the stall harness (`npm run stalls -- --scenario
// boot`). A bar that stops partway reads as a game that has hung (from play: "main issue is that progress bar froze up
// for a couple of sec in the middle, it should not happen").

/** the least of the bar's length that counts as moving: about a pixel of it */
const MOVED = 0.003;
/** what a bar's measure is named among the page's own (tools/stalls/page.mjs reads it) */
const NAMED = 'bar drawn';

/** One bar's life: how long it was up, the longest it stood still and how full it was then. */
export interface BarDrawn { ms: number; still: number; stillAt: number }

/** What a bar's frames say of it. */
export class BarWatch {
  private from = -1;
  private last = 0;
  private movedAt = 0;
  private share = 0;
  private drawn: BarDrawn = { ms: 0, still: 0, stillAt: 0 };

  /** The bar drawn `share` full in the frame at `now` (ms). */
  frame(now: number, share: number): void {
    if (this.from < 0) {
      this.from = this.movedAt = now;
      this.share = share;
      this.drawn = { ms: 0, still: 0, stillAt: 0 };
    }
    this.last = now;
    this.stoodTill(now);
    if (Math.abs(share - this.share) < MOVED) return;
    this.movedAt = now;
    this.share = share;
  }

  /** The bar taken down: what its frames said, or null where none was drawn. `from`, when its first was (ms). */
  down(): (BarDrawn & { from: number }) | null {
    if (this.from < 0) return null;
    const from = this.from;
    this.from = -1;
    return { ...this.drawn, ms: this.last - from, from };
  }

  private stoodTill(now: number): void {
    if (now - this.movedAt <= this.drawn.still) return;
    this.drawn.still = now - this.movedAt;
    this.drawn.stillAt = this.share;
  }
}

const watch = new BarWatch();
let latest: BarDrawn | null = null;

/** The loading bar's frame at `now` (ms), drawn `share` full; null while it isn't up. */
export function barFrame(now: number, share: number | null): void {
  if (share !== null) { watch.frame(now, share); return; }
  const drawn = watch.down();
  if (!drawn) return;
  const { from, ...detail } = drawn;
  latest = detail;
  performance.measure(NAMED, { start: from, end: from + detail.ms, detail });
}

/** The latest bar's longest stand, as a report's mark says it (`, still 1.9 s at 41%`); '' where it never stood. */
export function barStoodSaid(): string {
  if (!latest || latest.still < SAID_FROM_MS) return '';
  return `, still ${(latest.still / 1000).toFixed(1)} s at ${Math.round(100 * latest.stillAt)}%`;
}
/** a stand shorter than this (ms) isn't said */
const SAID_FROM_MS = 400;

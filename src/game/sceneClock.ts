// A cutscene's clock, smoothed (round 22, Kenneth: "the stones of the ruins rebuilding look laggy and not smooth").
// A cutscene follows its song's clock (`musicClock`: the AudioContext's `currentTime`), which the browser moves on in
// its audio callback's chunks (some 10 ms on Windows, less often on a busy page), not each frame: read raw, a frame
// at 60 Hz stepped the scene 0, 10 or 20 ms and at 144 Hz stood it still one frame in two, so every moving thing
// juddered. Here the clock moves on by each frame's own time and is drawn toward the song's a little each frame
// (`PULL`), so it keeps to the beat within a few milliseconds and moves on evenly; a gap past `SNAP` (a stall, a
// seek) is taken at once. `lab ruinswake` and `lab chamberwake` read a flying stone's steps frame by frame against a
// song clock stepped as the browser steps it (`--canary smooth` reads the raw clock, and must judder).

/** how much of the gap to the song's clock is closed a second (1/s), and a gap taken at once (s) */
const PULL = 2.5, SNAP = 0.25;

/** For a harness: the raw clock read (the old way), as `--canary smooth` asks. */
export const SCENE_CLOCK = { raw: false };

/** A cutscene's smoothed clock. */
export class SceneClock {
  private now: number | null = null;

  /** The clock moved on by `dt` (s) and drawn toward `source` (the song's, s; null: none, the frames' own alone). */
  step(dt: number, source: number | null): number {
    if (source === null) return (this.now = (this.now ?? 0) + dt);
    if (SCENE_CLOCK.raw || this.now === null) return (this.now = source);
    const ahead = this.now + dt, gap = source - ahead;
    if (Math.abs(gap) > SNAP) return (this.now = source);
    return (this.now = ahead + gap * Math.min(1, PULL * dt));
  }

  /** Begun again from nothing (a new cutscene). */
  reset(): void {
    this.now = null;
  }
}

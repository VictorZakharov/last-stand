// A talk drawn at every pixel of the screen, whatever the quality level: at Low and Very low the scene has half of them
// each way, and on a phone a face filled the screen with hair in steps and spectacles in dots (from play: "this is very
// low on phones, can we do better ?"). A talk is one quiet room with its fight elsewhere, so there's room for it; where
// a device hasn't it draws fewer, never slower for long.

/** The shares of the screen's pixels each way a talk is tried at, the finest first; past them, the level's own. */
const SHARES = [1, 0.75];
/** The frames a second a share must hold, or this share of what the device had before the talk where that was fewer. */
const HOLDS = { fps: 55, ofBefore: 0.8 };
/** how long after a change its frames aren't judged, then how long each judging takes (s), and the longest frame that is
 *  one (s: a tab come back to isn't) */
const SETTLES = 0.35;
const JUDGED = 0.5;
const LONGEST = 0.5;
/** the frames before a talk that say what the device had */
const KEPT = 40;

const middle = (values: readonly number[]): number => [...values].sort((a, b) => a - b)[values.length >> 1];

/** What share a talk is drawn at, a frame at a time. */
export class TalkSharp {
  /** which of `SHARES` this device holds, as found this visit */
  private at = 0;
  private readonly before: number[] = [];
  private readonly judged: number[] = [];
  private judgedFor = -SETTLES;

  /** A frame of `dt` s, `on` with the camera with someone talked to: the least share it's to be drawn at, 0 for the
   *  level's own. */
  frame(dt: number, on: boolean): number {
    if (!on) {
      if (dt < LONGEST) this.before.push(dt);
      if (this.before.length > KEPT) this.before.shift();
      this.begin();
      return 0;
    }
    this.judgedFor += dt;
    if (this.judgedFor > 0 && dt < LONGEST && this.at < SHARES.length) this.judged.push(dt);
    if (this.judgedFor > JUDGED && this.judged.length) {
      if (1 / middle(this.judged) < this.least()) this.at++;
      this.begin();
      // (each judging after the first follows on at once, where nothing changed)
      this.judgedFor = 0;
    }
    return SHARES[this.at] ?? 0;
  }

  /** tried from the finest again: another level, another screen */
  again(): void {
    this.at = 0;
    this.begin();
  }

  private begin(): void {
    this.judged.length = 0;
    this.judgedFor = -SETTLES;
  }

  private least(): number {
    return this.before.length ? Math.min(HOLDS.fps, HOLDS.ofBefore / middle(this.before)) : HOLDS.fps;
  }
}

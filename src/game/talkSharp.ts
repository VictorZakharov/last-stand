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
// At Low a full-resolution close-up quadruples the scene's pixels. A slow approach is a
// poor target to hold at 80%, especially on the road where the boost can last the whole fight.
const MIN_FPS = 24;
const RECENT = 8;

const middle = (values: readonly number[]): number => [...values].sort((a, b) => a - b)[values.length >> 1];

/** What share a talk is drawn at, a frame at a time. */
export class TalkSharp {
  /** which of `SHARES` this device holds, as found this visit */
  private at = 0;
  private readonly before: number[] = [];
  private readonly judged: number[] = [];
  private judgedFor = -SETTLES;
  private entering = true;
  private struggling = 0;
  private skip = false;

  /** A frame of `dt` s, `on` with the camera with someone talked to: the least share it's to be drawn at, 0 for the
   *  level's own. */
  frame(dt: number, on: boolean): number {
    if (!on) {
      if (dt > 0 && dt < LONGEST) this.before.push(dt);
      if (this.before.length > KEPT) this.before.shift();
      this.entering = true;
      this.begin();
      return 0;
    }
    if (this.entering) {
      this.entering = false;
      this.struggling = 0;
      this.skip = this.before.length >= RECENT && middle(this.before.slice(-RECENT)) > 1 / MIN_FPS;
    }
    if (this.skip || this.at >= SHARES.length) return 0;
    // Three consecutive very slow frames release both the forced resolution and the hold on Auto.
    // One render-target resize or a background tab cannot trigger this on its own.
    this.struggling = dt > 1 / 15 && dt < LONGEST ? this.struggling + 1 : 0;
    if (this.struggling >= 3) {
      this.at = SHARES.length;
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
    this.entering = true;
    this.before.length = 0;
    this.begin();
  }

  private begin(): void {
    this.judged.length = 0;
    this.judgedFor = -SETTLES;
  }

  private least(): number {
    return this.before.length ? Math.max(MIN_FPS, Math.min(HOLDS.fps, HOLDS.ofBefore / middle(this.before))) : HOLDS.fps;
  }
}

/** The escort walks between two outdoor scenes and then back into the player's own view. Keep its measured share
 *  through the 0.85 s camera return. Give Auto the frame budget back in a few steps, since each change resizes
 *  the render targets. The open road and an indoor conversation need their own records of what the device holds. */
export class EscortSharp {
  private readonly measured = new TalkSharp();
  private remaining = 0;

  again(): void {
    this.measured.again();
    this.remaining = 0;
  }

  /** A base of 1 disables the override immediately, including when switching to a manual resolution. */
  frame(dt: number, walking: boolean, base: number, outdoors = false): number {
    if (base >= 1) this.remaining = 0;
    // Once the camera has shown the road, keep that detail while playing
    // there too. The same frame budget test still runs throughout combat.
    else if (walking || (outdoors && this.remaining > 0)) this.remaining = 2.6;
    else this.remaining = Math.max(0, this.remaining - dt);
    // Hold for 1.4 s, then reduce by an eighth every 0.4 s until the level takes over.
    const ceiling = Math.min(1, 0.5 + Math.ceil(this.remaining / 0.4) / 8);
    const share = this.measured.frame(dt, this.remaining > 0 && ceiling > base);
    return share > base ? Math.min(share, ceiling) : 0;
  }
}

// The fight's first frames, drawn under its loading bar. They draw a whole arena and its HUD for the first time, so
// each can take a tenth of a second and more, and the bar used to come down before them: the fight began with a
// hitch. Now it stays up, over the arena hidden whole, till the frames come quickly (`ui/readying.ts` shows it,
// `ui/readyingSheet.ts` counts the frames, `main.ts` holds the first countdown meanwhile).

/** frames drawn before the arena may show: the kit paints a new HUD's words over up to 6 (`ui/kit/kitCounts.ts`) */
const FRAMES_LEAST = 6;
/** a frame this quick (ms) is the fight's own pace, not a first drawing; two in a row and the arena shows */
const QUICK_MS = 34;
const QUICK_IN_A_ROW = 2;
/** the longest it stays (ms, and in frames), for a device whose every frame is slow */
const LONGEST_MS = 700;
const FRAMES_MOST = 20;

/** what the lab holds (`lab fightstart`): `none` begins every run with its arena shown, as it was (its canary), and
 *  `stay` keeps it hidden while it's pictured */
export const COVER_LAB = { none: false, stay: false };

let covered = false;
let begunAt = 0;
let lastAt = 0;
let frames = 0;
let quick = 0;
let changed = (): void => {};

/** `fn` called as the cover comes and goes. */
export function onFightCover(fn: () => void): void { changed = fn; }

/** Whether the arena is still hidden: the first countdown waits, and its frames aren't the device's measure. */
export const fightCovered = (): boolean => covered;

/** A run begun at `now` (ms): its arena hidden from its first frame. */
export function coverFight(now: number): void {
  covered = !COVER_LAB.none;
  begunAt = lastAt = now;
  frames = quick = 0;
  changed();
}

/** The arena shown, as its run is left or its frames are quick. */
export function uncoverFight(): void {
  if (!covered) return;
  covered = false;
  changed();
}

/** A frame about to be drawn at `now` (ms): `frames` of the run are drawn by then, the last begun at `lastAt`. */
export function coverFrame(now: number): void {
  if (!covered || COVER_LAB.stay) return;
  if (frames > 0) quick = now - lastAt <= QUICK_MS ? quick + 1 : 0;
  lastAt = now;
  const settled = frames >= FRAMES_LEAST && quick >= QUICK_IN_A_ROW;
  if (settled || frames >= FRAMES_MOST || now - begunAt >= LONGEST_MS) uncoverFight();
  else frames++;
}

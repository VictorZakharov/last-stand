// `lab holdfilm`: Abandon run played at a slow frame rate and filmed as a player saw it, for a PR's clip: each frame of
// the game's is shown as long as it lasted, with what the hand does and the time written under it (the play is
// `holdPlay.ts`'s, its steps the check's, `uiAbandonHeld.ts`).
import { ABANDON_STEPS, abandonButton, abandoned, pausedInRun } from './uiAbandonHeld';
import { playHold, type Hand } from './holdPlay';
import { cameApart } from './holdJudge';
import { webGpuPixels } from './pixels';
import { boxOf, type Lab, type Pictured, type Report } from './lab';
import { frameRect } from '../../../src/core/renderer';

/** Frame pacing and recording settings for holding Abandon run. */
export interface HoldFilmOptions {
  hand: Hand;
  frameMs: number;
  busy: boolean;
  /** other words to try for its label and for what it says once let go early (the game's by default) */
  label?: string;
  hint?: string;
  /** the clip's frames a second */
  rate: number;
}

/** what's filmed round the button (css px): the menu's top left corner */
const ROUND = { left: 40, top: 30, right: 330, bottom: 40 };
/** the band under it the hand's doings are written in (px of the picture) */
const BAND = 46;
/** frames for other words to be drawn */
const WORDS_FRAMES = 10;
/** how long the play lasts, and its last frame is shown for (ms) */
const LASTS_MS = 5200;
const LINGERS_MS = 900;

/** One frame filmed: when it was drawn (ms), and its picture. */
interface Shot {
  at: number;
  png: string;
}

/** The menu's corner round the button as last drawn, `said` written under it. */
function shoot(box: DOMRect, said: string): string {
  const frame = frameRect();
  const ratio = frame.width / innerWidth;
  const corner = webGpuPixels({
    left: frame.left + Math.max(0, box.left - ROUND.left) * ratio,
    top: frame.top + Math.max(0, box.top - ROUND.top) * ratio,
    width: (box.width + ROUND.left + ROUND.right) * ratio,
    height: (box.height + ROUND.top + ROUND.bottom) * ratio,
  });
  for (let at = 3; at < corner.data.length; at += 4) corner.data[at] = 255;
  const canvas = document.createElement('canvas');
  canvas.width = corner.width;
  canvas.height = corner.height + BAND;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#000';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.putImageData(corner, 0, 0);
  context.fillStyle = '#ffffff';
  context.font = '20px sans-serif';
  context.fillText(said, 14, corner.height + 30);
  return canvas.toDataURL('image/png');
}

/** The shots as a clip's frames, each repeated for as long as it was on the screen. */
function framesOf(shots: Shot[], rate: number): Pictured[] {
  const frames: Pictured[] = [];
  shots.forEach((shot, index) => {
    const until = shots[index + 1]?.at ?? shot.at + LINGERS_MS;
    while (shots[0].at + (frames.length * 1000) / rate < until) {
      const tile = { view: 'film', png: shot.png, width: 0, height: 0 };
      frames.push({ label: `abandon-${frames.length}`, tiles: [tile], notes: [] });
    }
  });
  return frames;
}

/** Film the hold interaction at a reduced frame rate. */
export async function holdFilm(
  lab: Lab, { hand, frameMs, busy, rate, label, hint }: HoldFilmOptions,
): Promise<Report> {
  await pausedInRun(lab, hand);
  const button = abandonButton();
  if (label) button.textContent = label;
  if (hint) button.dataset.hint = hint;
  await lab.step(WORDS_FRAMES);
  const box = boxOf(button);
  const shots: Shot[] = [];
  const seen = (at: number, held: boolean): void => {
    const doing = abandoned() ? 'the run is left' : held ? `${hand} held down` : `${hand} up`;
    shots.push({ at, png: shoot(box, `${(at / 1000).toFixed(1)} s   ${doing}`) });
  };
  const play = { hand, frameMs, busy, steps: ABANDON_STEPS, lasts: LASTS_MS };
  const played = await playHold(lab, button, play, abandoned, seen);
  const { acted, frames } = played;
  const apart = cameApart(played);
  const problems = apart ? [`holdfilm: ${apart}`] : [];
  if (!acted.length) problems.push('holdfilm: held through, the run was never left');
  const when = acted.map((at) => `${at.toFixed(0)} ms in`).join() || 'never';
  const text = `${frames.length} frames of ${frameMs} ms, acted ${when}`;
  return { text, problems, moments: framesOf(shots, rate) };
}

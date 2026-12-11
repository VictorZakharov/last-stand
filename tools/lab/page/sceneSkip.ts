// A cutscene skipped as a player skips it (round 27, `src/game/sceneSkip.ts`): E held through the hold, its prompt
// read as drawn on the way (shown, its fill rising), and before that a press of Space alone, which must skip nothing.
// Shared by every command that plays a cutscene through: `ruinswake`, `chamberwake`, `trialintro`, `trialshots`,
// `discovery`.
import type { Frame, Lab, Pictured } from './lab';
import { SKIP_HOLD } from '../../../src/game/sceneSkip';
import { skipPrompt } from '../../../src/ui/sceneSkipPanel';

/** the frames a hold is given at most: the hold's own at 60 a second and a margin */
const HOLD_FRAMES = Math.ceil(SKIP_HOLD * 60) + 30;
/** frames stepped after a lone press, for a skip to have shown */
const AFTER_PRESS = 6;

/** What a hold to skip did. */
export interface SkipRead {
  /** frames E was held till the scene ended (or `HOLD_FRAMES`, never ended) */
  frames: number;
  /** whether the scene ended */
  ended: boolean;
  /** whether the prompt was drawn while it was held, and the most its fill reached (0 to 1) */
  promptShown: boolean;
  fillMost: number;
  /** the screen as the player saw it once the fill passed half, when asked for */
  picture: Pictured | null;
}

/** E held frame by frame till `playing` says the scene is over, each frame's own input `kept` laid under it; with
 *  `label`, the screen pictured once the prompt's fill passes half. */
export async function holdToSkip(lab: Lab, playing: () => boolean,
  kept: (f: number) => Frame = () => ({}), label?: string): Promise<SkipRead> {
  const read: SkipRead = { frames: 0, ended: false, promptShown: false, fillMost: 0, picture: null };
  while (read.frames < HOLD_FRAMES && playing()) {
    await lab.step(1, (f) => {
      const frame = kept(f);
      return { ...frame, keys: [...(frame.keys ?? []), 'e'] };
    });
    read.frames++;
    const prompt = skipPrompt();
    read.promptShown ||= prompt.shown;
    read.fillMost = Math.max(read.fillMost, prompt.fill);
    if (label && !read.picture && prompt.fill > 0.5) read.picture = await pictureHeld(lab, label);
  }
  read.ended = !playing();
  await lab.step(1, kept);
  return read;
}

/** The screen pictured with E held through the picture's own frames (a picture's frames hold no keys, and let go,
 *  the hold would begin again). */
async function pictureHeld(lab: Lab, label: string): Promise<Pictured> {
  lab.keysHeld.add('e');
  try {
    return await lab.screen(label, ['E held to skip: the prompt at the bottom right, its fill past half']);
  } finally {
    lab.keysHeld.delete('e');
  }
}

/** Space pressed once alone: whether the scene is still playing a few frames after (it must be). */
export async function pressSkipsNothing(lab: Lab, playing: () => boolean): Promise<boolean> {
  await lab.press('Space');
  await lab.step(AFTER_PRESS);
  return playing();
}

/** The lines and problems of a skip: a lone press kept out (`null`: none was tried), then the hold read. */
export function skipSaid(read: SkipRead, pressKept: boolean | null, lines: string[], problems: string[]): void {
  const seconds = (read.frames / 60).toFixed(2);
  const press = pressKept === null ? '' : `a press of Space alone: ${pressKept ? 'skipped nothing' : 'skipped it'}; `;
  lines.push(`${press}E held ${seconds} s: `
    + `${read.ended ? 'skipped' : 'not skipped'}, its prompt ${read.promptShown ? 'shown' : 'never shown'}, `
    + `its fill reaching ${(read.fillMost * 100).toFixed(0)}%`);
  if (pressKept === false) problems.push('a press of Space alone skipped the cutscene (E held is the skip)');
  if (!read.ended) problems.push('E held never skipped the cutscene');
  if (!read.promptShown) problems.push('the skip prompt was never drawn while E was held');
  if (read.ended && read.frames < SKIP_HOLD * 60 * 0.8) problems.push(`E held skipped it in ${seconds} s, short of `
    + `the hold's ${SKIP_HOLD} s`);
  if (read.fillMost < 0.5) problems.push(`the prompt's fill reached only ${(read.fillMost * 100).toFixed(0)}%`);
}
